"""API contract tests on a temporary DuckDB with synthetic data (no network)."""

from __future__ import annotations

import subprocess
import sys
from datetime import date, datetime

import duckdb
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from pipeline import snapshot
from pipeline.api import create_app
from pipeline.config import ALL_TICKERS, VOLATILITY_INDEX_TICKER
from pipeline.features import SECTORS, compute_sector_features
from pipeline.storage import init_schema, log_pipeline_run, upsert_silver
from pipeline.volatility import compute_and_store_volatility

BARS = 600
STRAY_VIX_DATE = "2021-03-06"  # a Saturday

KEYS = {
    "sector-performance": "ticker daily weekly monthly quarterly ytd rsScore rsTrend",
    "relative-strength": "ticker rsRatio rsMA trend rank",
    "volume": "date ticker volume avgVolume volumeRatio volumeZScore anomaly",
    "volatility": "date ticker realizedVol10d realizedVol20d volVsSpy vix volSpread",
    "rotation-scores": "date score sectors",
    "regime/history": "date regime confidence",
    "rotation-signals": (
        "id date fromTicker toTicker strength confidence "
        "volumeConfirmation volatilityConfirmation"
    ),
    "signals": "id date type severity description tickers",
    "corrections": (
        "id startDate endDate drawdown description precedingSignals avgLeadTimeDays"
    ),
}
OPTIONAL_KEYS = {
    "signals": {"leadTimeDays", "confirmed"},
    "corrections": {"breachDate", "recoveryDate", "open"},
}


def _prices() -> pd.DataFrame:
    rng = np.random.default_rng(7)
    dates = pd.bdate_range("2021-01-04", periods=BARS)
    # Calm uptrend with two sharp falls, so SPY has drawdown episodes
    market = rng.normal(0.0006, 0.004, BARS)
    market[250:270] -= 0.008
    market[450:465] -= 0.007
    frames = []
    for ticker in ALL_TICKERS:
        if ticker == VOLATILITY_INDEX_TICKER:
            close = np.clip(18 - 600 * market + rng.normal(0, 1.5, BARS), 10, 60)
            volume = np.zeros(BARS, dtype=int)
        else:
            noise = 0.0 if ticker == "SPY" else rng.normal(0, 0.012, BARS)
            close = 100 * np.exp(np.cumsum(market + noise))
            volume = rng.lognormal(15, 0.35, BARS).astype(int)
        frames.append(
            pd.DataFrame(
                {
                    "date": dates,
                    "ticker": ticker,
                    "open": close,
                    "high": close,
                    "low": close,
                    "close": close,
                    "adj_close": close,
                    "volume": volume,
                }
            )
        )
    stray = frames[-1].iloc[[0]].assign(date=pd.Timestamp(STRAY_VIX_DATE))
    return pd.concat([*frames, stray], ignore_index=True)


def _log_run(conn, run_id: str, finished_at: datetime) -> None:
    log_pipeline_run(
        conn,
        run_id=run_id,
        started_at=finished_at,
        finished_at=finished_at,
        mode="backfill",
        provider="synthetic",
        fetch_from=date(2021, 1, 4),
        fetch_end=date(2023, 12, 31),
        rows_fetched=0,
        etf_rows_upserted=0,
        index_rows_upserted=0,
        vol_rows_stored=0,
        status="success",
    )


def _build_db(path) -> None:
    with duckdb.connect(str(path)) as conn:
        init_schema(conn)
        upsert_silver(conn, _prices())
        compute_and_store_volatility(conn)
        _log_run(conn, "run-1", datetime(2024, 1, 1))


@pytest.fixture(scope="module")
def db_path(tmp_path_factory):
    path = tmp_path_factory.mktemp("api") / "market.duckdb"
    _build_db(path)
    return path


@pytest.fixture(scope="module")
def client(db_path):
    return TestClient(create_app(db_path))


@pytest.fixture(scope="module")
def responses(client):
    out = {}
    for name in [*KEYS, "regime/current"]:
        response = client.get(f"/api/{name}")
        assert response.status_code == 200, (name, response.text)
        out[name] = response.json()
    return out


@pytest.fixture(scope="module")
def frames(db_path):
    with duckdb.connect(str(db_path), read_only=True) as conn:
        return {
            table: conn.execute(f"SELECT * FROM {table}").fetchdf()
            for table in ("silver_etf_ohlcv", "volatility_metrics")
        }


def _dates(payload):
    for item in payload if isinstance(payload, list) else [payload]:
        for key in ("date", "startDate", "endDate", "breachDate", "recoveryDate"):
            if key in item:
                yield item[key]


def test_keys_match_typescript_interfaces(responses):
    for name, required in KEYS.items():
        rows = responses[name]
        assert rows, f"{name} returned no rows to check"
        required_keys = set(required.split())
        for row in rows:
            assert required_keys <= set(row), name
            assert set(row) <= required_keys | OPTIONAL_KEYS.get(name, set()), name
    assert set(responses["regime/current"]) == {
        "date",
        "regime",
        "confidence",
        "description",
    }


def test_no_nulls_or_non_finite_values(responses):
    def walk(value):
        if isinstance(value, dict):
            for item in value.values():
                walk(item)
        elif isinstance(value, list):
            for item in value:
                walk(item)
        else:
            assert value is not None
            if isinstance(value, float):
                assert np.isfinite(value)

    walk(responses)


def test_dates_are_iso_spy_trading_days(responses, frames):
    etf = frames["silver_etf_ohlcv"]
    spy_days = set(etf.loc[etf["ticker"] == "SPY", "date"].dt.strftime("%Y-%m-%d"))
    seen = {day for payload in responses.values() for day in _dates(payload)}
    assert seen <= spy_days
    assert STRAY_VIX_DATE not in seen
    for name in ("volume", "volatility", "rotation-scores", "regime/history"):
        days = [row["date"] for row in responses[name]]
        assert days == sorted(days)
        assert len(set(days)) == snapshot.HISTORY_BARS


def test_only_returns_and_drawdowns_are_scaled_to_percent(responses, frames):
    sector = compute_sector_features(
        frames["silver_etf_ohlcv"], frames["volatility_metrics"]
    )
    latest = sector[sector["date"] == sector["date"].max()].set_index("ticker")
    for row in responses["sector-performance"]:
        source = latest.loc[row["ticker"]]
        for name, column in snapshot.RETURN_FIELDS.items():
            assert row[name] == pytest.approx(source[column] * 100, abs=1e-4)
        assert row["rsScore"] == pytest.approx(source["rs_score"], abs=1e-4)
    for row in responses["relative-strength"]:
        source = latest.loc[row["ticker"]]
        assert row["rsRatio"] == pytest.approx(source["rs_ratio"], abs=1e-4)
        assert row["rsMA"] == pytest.approx(source["rs_ma"], abs=1e-4)
    for row in responses["volatility"][-len(SECTORS) :]:
        source = latest.loc[row["ticker"]]
        assert row["realizedVol20d"] == pytest.approx(
            source["realized_vol_20d"], abs=1e-4
        )
        assert row["volVsSpy"] == pytest.approx(source["vol_vs_spy"], abs=1e-4)
        assert row["vix"] == pytest.approx(source["vix"], abs=1e-4)
    # Episodes need a 5% fall, so percent values are at or below -5
    assert all(row["drawdown"] <= -5 for row in responses["corrections"])
    assert all(0 <= row["confidence"] <= 1 for row in responses["rotation-signals"])


def test_relative_strength_ranks_are_whole_numbers(responses):
    ranks = [row["rank"] for row in responses["relative-strength"]]
    assert ranks == list(range(1, len(SECTORS) + 1))


def test_rank_ties_follow_sector_order():
    latest = pd.DataFrame(
        {
            "ticker": ["XLV", "XLK", "XLF"],
            "rs_ratio": [1.1, 1.1, 1.2],
            "rs_ma": 1.0,
            "rs_trend": "stable",
        }
    )
    ranked = snapshot.relative_strength(latest)
    assert [(r.ticker, r.rank) for r in ranked] == [("XLF", 1), ("XLK", 2), ("XLV", 3)]


@pytest.mark.parametrize("name", ["volume", "volatility"])
def test_ticker_filter(client, name):
    rows = client.get(f"/api/{name}", params={"ticker": "XLK"}).json()
    assert rows and {row["ticker"] for row in rows} == {"XLK"}
    for unknown in ("NOPE", "SPY", "^VIX", "xlk"):
        response = client.get(f"/api/{name}", params={"ticker": unknown})
        assert (response.status_code, response.json()) == (200, [])


def test_outcome_fields_are_omitted_until_resolved():
    names = ["hit", "false_positive", "pending", "in_episode"]
    events = pd.DataFrame(
        {
            "id": names,
            "date": pd.bdate_range("2024-01-02", periods=4),
            "type": "volume_anomaly",
            "severity": "medium",
            "description": "x",
            "tickers": [[]] * 4,
        }
    )
    outcomes = pd.DataFrame(
        {
            "id": names,
            "confirmed": pd.array([True, False, None, None], dtype="boolean"),
            "lead_time_days": pd.array([7, None, None, None], dtype="Int64"),
        }
    )
    dumped = [
        point.model_dump(exclude_none=True)
        for point in snapshot.signal_event_points(events, outcomes)
    ]
    extras = [
        {k: v for k, v in row.items() if k in OPTIONAL_KEYS["signals"]}
        for row in dumped
    ]
    assert extras == [
        {"confirmed": True, "leadTimeDays": 7},
        {"confirmed": False},
        {},
        {},
    ]


def test_correction_without_signals_stays_visible():
    episodes = pd.DataFrame(
        [
            {
                "id": "dd-2024-01-02",
                "start_date": pd.Timestamp("2024-01-02"),
                "breach_date": pd.Timestamp("2024-01-10"),
                "end_date": pd.Timestamp("2024-01-12"),
                "recovery_date": pd.NaT,
                "drawdown": -0.0625,
                "open": True,
                "description": "x",
                "preceding_signals": [],
                "avg_lead_time_days": np.nan,
            }
        ]
    )
    (point,) = snapshot.correction_points(episodes)
    row = point.model_dump(exclude_none=True)
    assert row["avgLeadTimeDays"] == 0
    assert row["precedingSignals"] == []
    assert row["drawdown"] == -6.25
    assert row["open"] is True
    assert "recoveryDate" not in row


def test_preceding_signals_resolve_to_served_events(responses):
    served = {row["id"] for row in responses["signals"]}
    for correction in responses["corrections"]:
        assert set(correction["precedingSignals"]) <= served


@pytest.mark.parametrize("create_schema", [False, True])
def test_missing_or_empty_database_is_503(tmp_path, create_schema):
    path = tmp_path / "market.duckdb"
    if create_schema:
        with duckdb.connect(str(path)) as conn:
            init_schema(conn)
    response = TestClient(create_app(path)).get("/api/sector-performance")
    assert response.status_code == 503
    assert path.exists() == create_schema  # the API never creates a database


def test_cache_rebuilds_only_when_a_run_is_logged(tmp_path, monkeypatch):
    path = tmp_path / "market.duckdb"
    _build_db(path)
    builds = []
    real_build = snapshot.build_snapshot
    monkeypatch.setattr(
        snapshot,
        "build_snapshot",
        lambda *args: builds.append(1) or real_build(*args),
    )
    cache = snapshot.SnapshotCache(path)

    first = cache.get()
    assert cache.get() is first and len(builds) == 1

    with duckdb.connect(str(path)) as conn:
        _log_run(conn, "run-2", datetime(2024, 1, 2))
    assert cache.get() is not first and len(builds) == 2


def test_cache_is_served_while_another_process_holds_the_database(tmp_path):
    path = tmp_path / "market.duckdb"
    _build_db(path)
    warm = snapshot.SnapshotCache(path)
    first = warm.get()

    script = (
        "import duckdb, sys\n"
        "conn = duckdb.connect(sys.argv[1])\n"
        "print('locked', flush=True)\n"
        "sys.stdin.read()\n"
    )
    writer = subprocess.Popen(
        [sys.executable, "-c", script, str(path)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        assert writer.stdout.readline().strip() == "locked"
        assert warm.get() is first
        with pytest.raises(snapshot.SnapshotUnavailable):
            snapshot.SnapshotCache(path).get()
    finally:
        writer.communicate(timeout=30)

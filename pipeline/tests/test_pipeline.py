"""Unit tests for the Sector Rotation Phase 2 data pipeline."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import pytest

from pipeline.config import ALL_TICKERS
from pipeline.providers import NORMALIZED_COLUMNS, PriceProvider, get_provider
from pipeline.run import run_pipeline
from pipeline.storage import init_schema
from pipeline.validate import validate_ohlcv


class FakePriceProvider:
    """Deterministic in-memory PriceProvider for isolated pipeline tests."""

    source_name = "fake"

    def __init__(self, days: int = 30, override_adj_close: float | None = None) -> None:
        self.days = days
        self.override_adj_close = override_adj_close
        self.calls: list[tuple[list[str], str, str]] = []

    def fetch_prices(
        self, tickers: list[str], start: str, end: str
    ) -> pd.DataFrame:
        self.calls.append((list(tickers), start, end))
        base_start = date(2024, 1, 2)
        ingested_at = datetime.now(timezone.utc).replace(tzinfo=None)
        rng = np.random.default_rng(7)
        rows = []

        for i in range(self.days):
            d = base_start + timedelta(days=i)
            for idx, ticker in enumerate(tickers):
                if ticker == "^VIX":
                    vix_val = 15.0 + 0.3 * np.sin(i / 2.0)
                    rows.append(
                        {
                            "date": d,
                            "ticker": ticker,
                            "open": vix_val - 0.3,
                            "high": vix_val + 0.5,
                            "low": vix_val - 0.5,
                            "close": vix_val,
                            "adj_close": vix_val,
                            "volume": pd.NA,
                            "source": self.source_name,
                            "ingested_at": ingested_at,
                        }
                    )
                else:
                    price = (100.0 + idx * 10.0) * (1.0 + 0.008 * np.sin(i / 3.0) + rng.normal(0, 0.003))
                    adj = (
                        self.override_adj_close
                        if (self.override_adj_close is not None and i == 0 and ticker == "XLK")
                        else price * 0.99
                    )
                    rows.append(
                        {
                            "date": d,
                            "ticker": ticker,
                            "open": price * 0.995,
                            "high": price * 1.01,
                            "low": price * 0.985,
                            "close": price,
                            "adj_close": adj,
                            "volume": 5_000_000 + idx * 100_000,
                            "source": self.source_name,
                            "ingested_at": ingested_at,
                        }
                    )

        df = pd.DataFrame(rows, columns=NORMALIZED_COLUMNS)
        df["volume"] = df["volume"].astype("Int64")
        return df


def _make_valid_batch(days: int = 5) -> pd.DataFrame:
    return FakePriceProvider(days=days).fetch_prices(
        ["XLK", "SPY", "^VIX"], "2024-01-02", "2024-01-10"
    )


def test_provider_factory():
    provider = get_provider("yfinance")
    assert isinstance(provider, PriceProvider)
    assert provider.source_name == "yfinance"

    with pytest.raises(ValueError, match="Unknown provider"):
        get_provider("unknown_source")


def test_validate_catches_duplicates_high_low_negative_vol_and_prices():
    df = _make_valid_batch(days=3)

    # 1. Duplicate (date, ticker) key
    dup_df = pd.concat([df, df.iloc[[0]]], ignore_index=True)
    _, rep_dup = validate_ohlcv(dup_df)
    assert not rep_dup.is_valid
    assert any("duplicate" in e.lower() for e in rep_dup.errors)

    # 2. high < low
    hl_df = df.copy()
    hl_df.loc[0, "high"] = 10.0
    hl_df.loc[0, "low"] = 200.0
    _, rep_hl = validate_ohlcv(hl_df)
    assert not rep_hl.is_valid
    assert any("high < low" in e for e in rep_hl.errors)

    # 3. Non-positive price & negative volume
    neg_df = df.copy()
    neg_df.loc[0, "close"] = -5.0
    neg_df.loc[1, "volume"] = -100
    _, rep_neg = validate_ohlcv(neg_df)
    assert not rep_neg.is_valid
    assert any("non-positive" in e for e in rep_neg.errors)
    assert any("negative volume" in e for e in rep_neg.errors)


def test_validate_spy_calendar_gap_and_extreme_move_flag():
    df = _make_valid_batch(days=4)
    # Remove 1 day of XLK -> should trigger SPY calendar gap warning
    df = df[~((df["ticker"] == "XLK") & (df["date"] == date(2024, 1, 3)))].copy()
    # Spike XLK adj_close > +20% on last day -> should trigger extreme move flag
    mask = (df["ticker"] == "XLK") & (df["date"] == date(2024, 1, 5))
    df.loc[mask, "adj_close"] = df.loc[mask, "adj_close"] * 1.25

    _, report = validate_ohlcv(df)
    assert report.is_valid
    assert any("SPY calendar" in w for w in report.warnings)
    assert len(report.extreme_move_flags) == 1
    assert "XLK" in report.extreme_move_flags[0]


def test_in_memory_pipeline_idempotency_and_append_only_bronze(tmp_path: Path):
    conn = duckdb.connect(":memory:")
    init_schema(conn)
    raw_dir = tmp_path / "raw"

    provider1 = FakePriceProvider(days=30)
    res1 = run_pipeline(mode="backfill", conn=conn, provider=provider1, raw_dir=raw_dir)
    assert res1["status"] == "success"

    silver_etf_1 = conn.execute("SELECT COUNT(*) FROM silver_etf_ohlcv").fetchone()[0]
    silver_idx_1 = conn.execute("SELECT COUNT(*) FROM silver_index_prices").fetchone()[0]
    vol_1 = conn.execute("SELECT COUNT(*) FROM volatility_metrics").fetchone()[0]
    bronze_1 = conn.execute("SELECT COUNT(*) FROM bronze_ohlcv").fetchone()[0]

    assert silver_etf_1 == 30 * (len(ALL_TICKERS) - 1)  # 11 ETFs + SPY
    assert silver_idx_1 == 30  # ^VIX only in silver_index_prices
    assert vol_1 > 0
    assert bronze_1 == 30 * len(ALL_TICKERS)

    # Re-run with a late correction on XLK day 0:
    # Silver counts stay identical (idempotent INSERT OR REPLACE), Bronze keeps both versions
    provider2 = FakePriceProvider(days=30, override_adj_close=999.0)
    res2 = run_pipeline(mode="incremental", conn=conn, provider=provider2, raw_dir=raw_dir)
    assert res2["status"] == "success"

    silver_etf_2 = conn.execute("SELECT COUNT(*) FROM silver_etf_ohlcv").fetchone()[0]
    silver_idx_2 = conn.execute("SELECT COUNT(*) FROM silver_index_prices").fetchone()[0]
    bronze_2 = conn.execute("SELECT COUNT(*) FROM bronze_ohlcv").fetchone()[0]

    assert silver_etf_2 == silver_etf_1
    assert silver_idx_2 == silver_idx_1
    assert bronze_2 > bronze_1  # Bronze is append-only

    # Verify late correction updated Silver value in place
    updated = conn.execute(
        "SELECT adj_close FROM silver_etf_ohlcv WHERE ticker='XLK' AND date='2024-01-02'"
    ).fetchone()[0]
    assert updated == 999.0

    # Verify pipeline_runs recorded both runs
    runs = conn.execute("SELECT status FROM pipeline_runs ORDER BY started_at").fetchall()
    assert len(runs) == 2
    assert all(r[0] == "success" for r in runs)

    # Verify Parquet snapshot has 1 file per ticker (no year partitions)
    assert (raw_dir / "XLK.parquet").exists()
    assert (raw_dir / "INDEX_VIX.parquet").exists()

    conn.close()

"""Causality, shift-alignment, and edge-case tests for pipeline/rotation.py.

All fixtures are synthetic and in-memory.
"""

from __future__ import annotations

import ast
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from pipeline.features import (
    SECTORS,
    VOLATILITY_COLUMNS,
    compute_market_features,
    compute_sector_features,
)
from pipeline.rotation import (
    compute_rotation_scores,
    compute_rotation_signals,
    compute_signal_events,
)

DATES = pd.bdate_range("2024-01-02", periods=60)
BASE_SCORE = {t: i * 10.0 for i, t in enumerate(SECTORS)}
K = 20  # bar where the handcrafted move happens


def _wide_inputs() -> dict[str, pd.DataFrame]:
    """Editable date x sector matrices describing a market with no rotation."""

    def fill(value) -> pd.DataFrame:
        return pd.DataFrame(value, index=DATES, columns=SECTORS, dtype=float)

    return {
        "rs_score": fill([[BASE_SCORE[t] for t in SECTORS]] * len(DATES)),
        "rs_ratio": fill(1.0),
        "rs_ma": fill(1.0),
        "volume_z": fill(0.0),
        "vol_vs_spy": fill(1.0),
    }


def _long(wide: dict[str, pd.DataFrame]) -> pd.DataFrame:
    index = pd.MultiIndex.from_product([DATES, SECTORS], names=["date", "ticker"])
    return pd.DataFrame(
        {name: frame.to_numpy().ravel() for name, frame in wide.items()}, index=index
    ).reset_index()


def _move(wide, bars=slice(K, None), frm="XLE", to="XLK", gain=40.0) -> None:
    """Shift rank score from `frm` to `to` and put both on the right side of rs_ma."""
    days = DATES[bars]
    wide["rs_score"].loc[days, to] = BASE_SCORE[to] + gain
    wide["rs_score"].loc[days, frm] = BASE_SCORE[frm] - gain
    wide["rs_ratio"].loc[days, to] = 1.1
    wide["rs_ratio"].loc[days, frm] = 0.9


def _market(vix=15.0, vix_z=0.0) -> pd.DataFrame:
    return pd.DataFrame({"date": DATES, "vix": vix, "vix_z": vix_z})


# ─── Rotation score ─────────────────────────────────────────────────


def test_score_is_zero_without_change_and_100_on_full_reversal():
    wide = _wide_inputs()
    wide["rs_score"].iloc[K:] = [100.0 - BASE_SCORE[t] for t in SECTORS]
    out = compute_rotation_scores(_long(wide))

    assert out.loc[:9, "score"].isna().all()  # 10-bar lookback
    assert (out.loc[10 : K - 1, "score"] == 0).all()
    assert out.loc[K, "score"] == pytest.approx(100.0)
    assert out.loc[K, "XLK"] == 100.0
    assert out.loc[K + 10, "score"] == 0  # reversal is now the baseline


def test_def_spread_and_incomplete_cross_section():
    wide = _wide_inputs()
    wide["rs_score"].iloc[30, SECTORS.index("XLRE")] = np.nan
    out = compute_rotation_scores(_long(wide))

    defensive = np.mean([BASE_SCORE[t] for t in ("XLP", "XLU", "XLV")])
    cyclical = np.mean(
        [BASE_SCORE[t] for t in ("XLK", "XLY", "XLF", "XLI", "XLB", "XLE", "XLC")]
    )
    assert out.loc[0, "def_spread"] == pytest.approx(defensive - cyclical)
    assert pd.isna(out.loc[30, "score"])
    assert out.loc[30, "def_spread"] == out.loc[0, "def_spread"]  # XLRE is in neither


# ─── Rotation signals ───────────────────────────────────────────────


def test_signal_fires_on_the_bar_of_the_move():
    wide = _wide_inputs()
    _move(wide)
    signals = compute_rotation_signals(_long(wide))

    assert len(signals) == 1
    signal = signals.iloc[0]
    assert signal["date"] == DATES[K]
    assert (signal["from_ticker"], signal["to_ticker"]) == ("XLE", "XLK")
    assert signal["strength"] == 40.0
    assert signal["confidence"] == 0.5
    assert signal["id"] == f"rot-{DATES[K]:%Y-%m-%d}-XLE-XLK"


def test_exact_three_place_move_survives_float_rounding():
    wide = _wide_inputs()
    wide["rs_score"]["XLK"] = 0.3 * 100.0
    wide["rs_score"].loc[DATES[K:], "XLK"] = 0.6 * 100.0  # 29.999999999999996
    wide["rs_score"]["XLE"] = 0.8 * 100.0
    wide["rs_score"].loc[DATES[K:], "XLE"] = 0.5 * 100.0
    wide["rs_ratio"].loc[DATES[K:], "XLK"] = 1.1
    wide["rs_ratio"].loc[DATES[K:], "XLE"] = 0.9

    assert len(compute_rotation_signals(_long(wide))) == 1


@pytest.mark.parametrize(
    "case", ["small_move", "gainer_below_ma", "loser_above_ma", "missing_sector"]
)
def test_signal_gates(case):
    wide = _wide_inputs()
    _move(wide, gain=20.0 if case == "small_move" else 40.0)
    if case == "gainer_below_ma":
        wide["rs_ratio"]["XLK"] = 0.9
    if case == "loser_above_ma":
        wide["rs_ratio"]["XLE"] = 1.1
    if case == "missing_sector":
        wide["rs_score"]["XLU"] = np.nan

    assert compute_rotation_signals(_long(wide)).empty


@pytest.mark.parametrize("gap, expected", [(10, 1), (11, 2)])
def test_pair_cooldown_counts_from_last_raw_trigger(gap, expected):
    wide = _wide_inputs()
    ratio_on = [K, K + gap]
    _move(wide)
    # Rank change stays large for 10 bars; rs_ratio gates which bars trigger
    wide["rs_score"].loc[DATES[K + 10 :], "XLK"] = BASE_SCORE["XLK"] + 80
    wide["rs_score"].loc[DATES[K + 10 :], "XLE"] = BASE_SCORE["XLE"] - 80
    wide["rs_ratio"][["XLK", "XLE"]] = 1.0
    for i in ratio_on:
        wide["rs_ratio"].loc[DATES[i], "XLK"] = 1.1
        wide["rs_ratio"].loc[DATES[i], "XLE"] = 0.9

    assert len(compute_rotation_signals(_long(wide))) == expected


@pytest.mark.parametrize(
    "spike_bar, confirmed", [(K - 5, False), (K - 4, True), (K, True), (K + 1, False)]
)
def test_volume_confirmation_window(spike_bar, confirmed):
    wide = _wide_inputs()
    _move(wide)
    wide["volume_z"].loc[DATES[spike_bar], "XLK"] = 2.0
    signal = compute_rotation_signals(_long(wide)).iloc[0]

    assert signal["volume_confirmation"] == confirmed
    assert signal["confidence"] == (0.7 if confirmed else 0.5)


def test_volatility_confirmation_compares_outgoing_sector_with_t_minus_10():
    wide = _wide_inputs()
    _move(wide, gain=60.0)
    wide["vol_vs_spy"].loc[DATES[K], "XLE"] = 1.2
    signal = compute_rotation_signals(_long(wide)).iloc[0]
    assert signal["volatility_confirmation"]
    assert signal["confidence"] == 0.8  # 0.5 + volatility 0.2 + strength 0.1

    wide["vol_vs_spy"].loc[DATES[K - 10], "XLE"] = 1.5
    assert not compute_rotation_signals(_long(wide)).iloc[0]["volatility_confirmation"]


# ─── Signal events ──────────────────────────────────────────────────


def test_volume_and_volatility_events_fire_on_onset_only():
    wide = _wide_inputs()
    wide["volume_z"].loc[DATES[10:13], ["XLK", "XLV", "XLF"]] = 2.5
    wide["volume_z"].loc[DATES[20], SECTORS[:5]] = 3.0
    wide["volume_z"].loc[DATES[30], SECTORS[:5]] = -3.0  # low volume is not counted
    wide["volume_z"].loc[DATES[40], SECTORS[:2]] = 3.0  # only two sectors
    market = _market()
    market.loc[5:7, "vix_z"] = 2.0
    market.loc[50, ["vix", "vix_z"]] = [35.0, 4.0]
    features = _long(wide)
    events = compute_signal_events(features, market, compute_rotation_signals(features))

    assert list(zip(events["date"], events["type"], events["severity"])) == [
        (DATES[5], "volatility_spike", "medium"),
        (DATES[10], "volume_anomaly", "medium"),
        (DATES[20], "volume_anomaly", "high"),
        (DATES[50], "volatility_spike", "high"),
    ]
    assert events.loc[1, "tickers"] == ["XLK", "XLV", "XLF"]


@pytest.mark.parametrize("gain, severity", [(30.0, "low"), (40.0, "medium"), (60.0, "high")])
def test_rotation_event_severity_and_no_hindsight_fields(gain, severity):
    wide = _wide_inputs()
    _move(wide, gain=gain)
    features = _long(wide)
    events = compute_signal_events(features, _market(), compute_rotation_signals(features))

    assert events["severity"].tolist() == [severity]
    assert events.loc[0, "tickers"] == ["XLE", "XLK"]
    assert not {"confirmed", "lead_time_days"} & set(events.columns)


def test_empty_outputs_keep_their_schema():
    features = _long(_wide_inputs())
    signals = compute_rotation_signals(features)
    events = compute_signal_events(features, _market(), signals)

    assert signals.empty and events.empty
    assert str(signals["date"].dtype) == str(events["date"].dtype) == "datetime64[ns]"
    assert signals["volume_confirmation"].dtype == bool


# ─── Causality on the real features -> rotation chain ───────────────


def _random_market(n: int = 600, seed: int = 5):
    rng = np.random.default_rng(seed)
    dates = pd.bdate_range("2022-01-03", periods=n)
    etf = pd.concat(
        [
            pd.DataFrame(
                {
                    "date": dates,
                    "ticker": t,
                    "adj_close": 100 * np.exp(np.cumsum(rng.normal(0, 0.012, n))),
                    "volume": rng.lognormal(14, 0.5, n),
                }
            )
            for t in [*SECTORS, "SPY"]
        ],
        ignore_index=True,
    )
    vix = pd.DataFrame(
        {"date": dates, "ticker": "^VIX", "close": 18 * np.exp(rng.normal(0, 0.15, n))}
    )
    vol = etf.loc[etf["ticker"] != "SPY", ["date", "ticker"]].copy()
    for column in VOLATILITY_COLUMNS:
        vol[column] = rng.uniform(0.5, 2.0, len(vol))
    return dates, etf, vix, vol


def _run(etf, vix, vol) -> list[pd.DataFrame]:
    features = compute_sector_features(etf, vol)
    signals = compute_rotation_signals(features)
    events = compute_signal_events(
        features, compute_market_features(etf, vix), signals
    )
    return [compute_rotation_scores(features), signals, events]


def _upto(frame: pd.DataFrame, end) -> pd.DataFrame:
    return frame[frame["date"] <= end].reset_index(drop=True)


@pytest.mark.parametrize("cut", [70, 150, 300, 450])
def test_truncating_or_perturbing_the_future_never_changes_past_output(cut):
    dates, etf, vix, vol = _random_market()
    end = dates[cut]
    full = _run(etf, vix, vol)
    # Guard against a vacuous comparison
    assert len(full[1]) > 0
    assert set(full[2]["type"]) == {"rotation_detected", "volume_anomaly", "volatility_spike"}

    truncated = _run(*(df[df["date"] <= end] for df in (etf, vix, vol)))
    shocked_etf, shocked_vix = etf.copy(), vix.copy()
    future = shocked_etf["date"] > end
    shocked_etf.loc[future, "adj_close"] *= np.random.default_rng(1).uniform(
        0.3, 3, future.sum()
    )
    shocked_etf.loc[future, "volume"] *= 20
    shocked_vix.loc[shocked_vix["date"] > end, "close"] = 80.0
    shocked = _run(shocked_etf, shocked_vix, vol)

    for original, cut_off, changed in zip(full, truncated, shocked):
        pd.testing.assert_frame_equal(_upto(original, end), _upto(cut_off, end))
        pd.testing.assert_frame_equal(_upto(original, end), _upto(changed, end))


# ─── Simulated dividend jump (run.py:59 known issue) ────────────────


def test_mixed_basis_dividend_jump_creates_a_false_rotation_signal():
    """Three sectors going ex-dividend together, with only recent rows restated."""
    n, k = 260, 150
    dates = pd.bdate_range("2023-06-01", periods=n)
    steps = np.arange(n)

    def run(jumped: list[str], restate_all: bool) -> pd.DataFrame:
        frames = []
        for t in [*SECTORS, "SPY"]:
            price = np.full(n, 100.0)
            if t != "SPY":
                growth = (SECTORS.index(t) - 5) * 0.0001
                price = 100 * np.exp(growth * steps + 1e-6 * steps**2)
            if t in jumped:
                price[0 if restate_all else k :] *= 0.98
            frames.append(
                pd.DataFrame(
                    {"date": dates, "ticker": t, "adj_close": price, "volume": 1e6}
                )
            )
        etf = pd.concat(frames, ignore_index=True)
        vol = etf.loc[etf["ticker"] != "SPY", ["date", "ticker"]].assign(
            **{c: 1.0 for c in VOLATILITY_COLUMNS}
        )
        return compute_rotation_signals(compute_sector_features(etf, vol))

    payers = ["XLU", "XLRE", "XLC"]
    assert run([], restate_all=False).empty
    assert run(payers, restate_all=True).empty

    false_signals = run(payers, restate_all=False)
    assert false_signals["date"].tolist() == [dates[k]]
    assert false_signals.loc[0, "from_ticker"] in payers


# ─── Isolation ──────────────────────────────────────────────────────


@pytest.mark.parametrize("module", ["features.py", "rotation.py"])
def test_causal_modules_never_import_evaluate(module):
    source = (Path(__file__).parents[1] / module).read_text(encoding="utf-8")
    imported = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            imported += [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            imported += [f"{node.module}.{alias.name}" for alias in node.names]

    assert not any("evaluate" in name for name in imported)

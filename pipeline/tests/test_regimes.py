"""Causality, shift-alignment, and edge-case tests for pipeline/regimes.py.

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
from pipeline.regimes import compute_regime_events, compute_regimes
from pipeline.rotation import compute_rotation_scores

WARM = 140  # calm bars before each scenario
DATES = pd.bdate_range("2023-01-02", periods=WARM + 40)

CALM = {"score": 10.0, "def_spread": -10.0, "spy_gap": 0.02, "vix": 15.0}
READINGS = {
    "risk-on": CALM,
    "rotation": {**CALM, "score": 50.0},
    "risk-off": {**CALM, "spy_gap": -0.02, "vix": 25.0},
    "crisis": {**CALM, "spy_gap": -0.05, "vix": 35.0},
}


def _frames(rows: list[dict]) -> tuple[pd.DataFrame, pd.DataFrame]:
    data = pd.DataFrame([CALM] * WARM + rows)
    data["date"] = DATES[: len(data)]
    return data[["date", "score", "def_spread"]], data[["date", "spy_gap", "vix"]]


def _run(rows: list[dict]) -> pd.DataFrame:
    """Regimes for the scenario bars only (index 0 = first scenario bar)."""
    out = compute_regimes(*_frames(rows))
    return out[out["date"] >= DATES[WARM]].reset_index(drop=True)


def _sequence(*labels: str) -> pd.DataFrame:
    return _run([READINGS[label] for label in labels])


# ─── Raw rules and boundaries ───────────────────────────────────────


@pytest.mark.parametrize(
    "override, expected",
    [
        ({}, "risk-on"),
        ({"spy_gap": -0.01, "vix": 30.0}, "crisis"),
        ({"spy_gap": -0.01, "vix": 29.99}, "risk-off"),
        ({"spy_gap": -0.01, "vix": 20.0}, "risk-off"),
        ({"spy_gap": -0.01, "vix": 19.99}, "risk-on"),
        ({"spy_gap": -0.01, "def_spread": 0.5}, "risk-off"),
        ({"spy_gap": 0.0, "vix": 45.0}, "risk-on"),  # not below the average
        ({"score": 10.0}, "risk-on"),  # equal to the threshold is not above it
        ({"score": 10.5}, "rotation"),
        ({"def_spread": 10.0}, "rotation"),  # +20 vs. t-10
        ({"def_spread": 9.9}, "risk-on"),
    ],
)
def test_raw_rules(override, expected):
    assert _run([{**CALM, **override}]).loc[0, "raw_regime"] == expected


def test_float_noise_does_not_cross_a_boundary():
    # A true zero spread stored as a tiny positive value is not "defensive leading"
    noisy_zero = {**CALM, "spy_gap": -0.01, "def_spread": 7e-15}
    assert _run([noisy_zero]).loc[0, "raw_regime"] != "risk-off"
    # An exact +20 change computed as 19.999999999999996 still counts
    almost_twenty = {**CALM, "def_spread": 9.999999999999996}
    assert _run([almost_twenty]).loc[0, "raw_regime"] == "rotation"
    # A score equal to the threshold, off by one ULP, is not above it
    one_ulp = {**CALM, "score": float(np.nextafter(10.0, 11.0))}
    assert _run([one_ulp]).loc[0, "raw_regime"] == "risk-on"


# ─── Shift alignment and warm-up ────────────────────────────────────


def test_rotation_threshold_uses_prior_bars_only():
    rng = np.random.default_rng(2)
    n = 400
    dates = pd.bdate_range("2022-01-03", periods=n)
    score = rng.uniform(0, 100, n)
    scores = pd.DataFrame({"date": dates, "score": score, "def_spread": 0.0})
    market = pd.DataFrame({"date": dates, "spy_gap": 0.01, "vix": 15.0})
    out = compute_regimes(scores, market).set_index("date")

    for t in (126, 200, 251, 252, 399):
        prior = pd.Series(score[max(0, t - 252) : t]).quantile(0.75)
        assert out.loc[dates[t], "rotation_threshold"] == pytest.approx(prior)


def test_no_label_until_126_prior_scores():
    out = compute_regimes(*_frames([]))
    assert out["date"].iloc[0] == DATES[126]
    assert out["confidence"].iloc[0] == 0.1  # only one reading so far
    assert out["confidence"].iloc[9] == 1.0


def test_all_warm_up_input_gives_an_empty_frame_with_schema():
    scores, market = _frames([])
    out = compute_regimes(scores.head(50), market.head(50))
    assert out.empty
    assert str(out["date"].dtype) == "datetime64[ns]"
    assert compute_regime_events(out).empty


# ─── Confirmation, confidence, events ───────────────────────────────


def test_new_regime_needs_three_consecutive_readings():
    out = _sequence(
        "risk-off", "risk-off", "risk-on",  # two readings: no switch
        "risk-off", "risk-off", "risk-off",  # third one switches
    )
    assert out["regime"].tolist() == ["risk-on"] * 5 + ["risk-off"]
    assert "not yet confirmed" in out.loc[0, "description"]
    assert "not yet confirmed" not in out.loc[5, "description"]


def test_mixed_readings_do_not_accumulate():
    out = _sequence("risk-off", "rotation", "risk-off", "rotation", "risk-off")
    assert set(out["regime"]) == {"risk-on"}


def test_crisis_enters_at_once_and_exits_after_three():
    out = _sequence("crisis", "risk-on", "risk-on", "risk-on")
    assert out["regime"].tolist() == ["crisis", "crisis", "crisis", "risk-on"]


def test_missing_input_omits_the_bar_and_resets_the_streak():
    gap = {**READINGS["risk-off"], "vix": np.nan}
    off = READINGS["risk-off"]
    out = _run([off, off, gap, off, off, off])

    assert DATES[WARM + 2] not in set(out["date"])
    assert out["regime"].tolist() == ["risk-on"] * 4 + ["risk-off"]


def test_confidence_is_share_of_last_ten_readings():
    out = _sequence(*["risk-off"] * 4)
    # Bar 2 switches: three of the last ten readings are risk-off
    assert out["confidence"].tolist() == [0.9, 0.8, 0.3, 0.4]


def test_regime_change_events():
    events = compute_regime_events(
        compute_regimes(
            *_frames([READINGS[x] for x in ["crisis"] + ["rotation"] * 3 + ["risk-on"] * 3])
        )
    )
    assert list(zip(events["date"], events["severity"])) == [
        (DATES[WARM], "high"),
        (DATES[WARM + 3], "medium"),
        (DATES[WARM + 6], "low"),
    ]
    assert events.loc[0, "description"] == "Regime changed from risk-on to crisis"
    assert set(events["type"]) == {"regime_change"}
    assert not {"confirmed", "lead_time_days"} & set(events.columns)


# ─── Causality on the real features -> rotation -> regimes chain ────


def _random_inputs(n: int = 700, seed: int = 9):
    rng = np.random.default_rng(seed)
    dates = pd.bdate_range("2021-01-04", periods=n)
    etf = pd.concat(
        [
            pd.DataFrame(
                {
                    "date": dates,
                    "ticker": t,
                    "adj_close": 100 * np.exp(np.cumsum(rng.normal(0, 0.012, n))),
                    "volume": 1e6,
                }
            )
            for t in [*SECTORS, "SPY"]
        ],
        ignore_index=True,
    )
    level = np.zeros(n)  # persistent VIX path so every regime can confirm
    for i in range(1, n):
        level[i] = 0.9 * level[i - 1] + rng.normal(0, 0.15)
    vix = pd.DataFrame({"date": dates, "ticker": "^VIX", "close": 22 * np.exp(level)})
    vol = etf.loc[etf["ticker"] != "SPY", ["date", "ticker"]].assign(
        **{c: 1.0 for c in VOLATILITY_COLUMNS}
    )
    return dates, etf, vix, vol


def _chain(etf, vix, vol) -> list[pd.DataFrame]:
    regimes = compute_regimes(
        compute_rotation_scores(compute_sector_features(etf, vol)),
        compute_market_features(etf, vix),
    )
    return [regimes, compute_regime_events(regimes)]


def _upto(frame: pd.DataFrame, end) -> pd.DataFrame:
    return frame[frame["date"] <= end].reset_index(drop=True)


@pytest.mark.parametrize("cut", [210, 350, 480, 600])
def test_truncating_or_perturbing_the_future_never_changes_past_output(cut):
    dates, etf, vix, vol = _random_inputs()
    end = dates[cut]
    full = _chain(etf, vix, vol)
    # Guard against a vacuous comparison
    assert set(full[0]["regime"]) == {"risk-on", "rotation", "risk-off", "crisis"}

    truncated = _chain(*(df[df["date"] <= end] for df in (etf, vix, vol)))
    shocked_etf, shocked_vix = etf.copy(), vix.copy()
    future = shocked_etf["date"] > end
    shocked_etf.loc[future, "adj_close"] *= np.random.default_rng(1).uniform(
        0.3, 3, future.sum()
    )
    shocked_vix.loc[shocked_vix["date"] > end, "close"] = 80.0
    shocked = _chain(shocked_etf, shocked_vix, vol)

    for original, cut_off, changed in zip(full, truncated, shocked):
        pd.testing.assert_frame_equal(_upto(original, end), _upto(cut_off, end))
        pd.testing.assert_frame_equal(_upto(original, end), _upto(changed, end))


def test_regimes_never_imports_evaluate():
    source = (Path(__file__).parents[1] / "regimes.py").read_text(encoding="utf-8")
    imported = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            imported += [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            imported += [f"{node.module}.{alias.name}" for alias in node.names]

    assert not any("evaluate" in name for name in imported)

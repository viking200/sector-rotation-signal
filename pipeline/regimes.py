"""Phase 3 causal, rule-based market regime classification.

Pure functions (DataFrames in, DataFrames out): no database or network access.

Causality: every row dated t uses only data at or before the close of t. The
rotation threshold compares today's score with prior bars only.

Windows and thresholds are fixed by design and must not be tuned. `confidence` is
the share of recent daily readings that agree with the regime, not a probability.
"""

from __future__ import annotations

import pandas as pd

from pipeline.rotation import EVENT_SCHEMA, FLOAT_GUARD_DECIMALS, _event, _frame

VIX_CRISIS = 30.0
VIX_RISK_OFF = 20.0
HOT_WINDOW = 252
HOT_MIN_PERIODS = 126
HOT_QUANTILE = 0.75
DEF_SPREAD_LOOKBACK = 10
DEF_SPREAD_SHIFT = 20.0
CONFIRM_BARS = 3  # crisis is exempt
CONFIDENCE_BARS = 10

REGIME_SCHEMA = {
    "date": "datetime64[ns]",
    "raw_regime": "string",
    "regime": "string",
    "confidence": "float64",
    "rotation_threshold": "float64",
    "description": "string",
}
SEVERITY = {"crisis": "high", "risk-off": "high", "rotation": "medium", "risk-on": "low"}


def _inputs(rotation_scores: pd.DataFrame, market_features: pd.DataFrame) -> pd.DataFrame:
    data = rotation_scores[["date", "score", "def_spread"]].merge(
        market_features[["date", "spy_gap", "vix"]],
        on="date",
        how="left",
        validate="one_to_one",
    )
    data = data.sort_values("date").reset_index(drop=True)

    score = data["score"].round(FLOAT_GUARD_DECIMALS)
    data["score"] = score
    data["rotation_threshold"] = (
        score.shift(1)
        .rolling(HOT_WINDOW, min_periods=HOT_MIN_PERIODS)
        .quantile(HOT_QUANTILE)
        .round(FLOAT_GUARD_DECIMALS)
    )
    spread = data["def_spread"]
    data["def_spread"] = spread.round(FLOAT_GUARD_DECIMALS)
    data["def_change"] = (spread - spread.shift(DEF_SPREAD_LOOKBACK)).round(
        FLOAT_GUARD_DECIMALS
    )
    return data


def _raw_regime(row) -> str | None:
    """First matching rule; None while any input is missing."""
    inputs = (
        row.score,
        row.rotation_threshold,
        row.def_spread,
        row.def_change,
        row.spy_gap,
        row.vix,
    )
    if any(pd.isna(value) for value in inputs):
        return None
    below_average = row.spy_gap < 0
    if below_average and row.vix >= VIX_CRISIS:
        return "crisis"
    if below_average and (row.vix >= VIX_RISK_OFF or row.def_spread > 0):
        return "risk-off"
    if row.score > row.rotation_threshold or abs(row.def_change) >= DEF_SPREAD_SHIFT:
        return "rotation"
    return "risk-on"


def _describe(row, raw: str, regime: str) -> str:
    text = (
        f"{regime}: VIX {row.vix:.1f}, SPY {row.spy_gap:+.1%} vs. its 50-day average, "
        f"rotation score {row.score:.0f}."
    )
    if raw != regime:
        text += f" Today's reading is {raw}, not yet confirmed."
    return text


def compute_regimes(
    rotation_scores: pd.DataFrame, market_features: pd.DataFrame
) -> pd.DataFrame:
    """One row per labelled date. Dates with any missing input are omitted.

    rotation_scores: date, score, def_spread (from compute_rotation_scores).
    market_features: date, spy_gap, vix (from compute_market_features).

    The first labelled bar takes its raw reading. After that a new regime needs
    CONFIRM_BARS consecutive identical readings; crisis applies at once.
    """
    regime = None
    candidate, streak = None, 0
    history: list[str | None] = []
    records = []

    for row in _inputs(rotation_scores, market_features).itertuples(index=False):
        raw = _raw_regime(row)
        history.append(raw)
        if raw is None:
            candidate, streak = None, 0
            continue

        streak = streak + 1 if raw == candidate else 1
        candidate = raw
        if regime is None or raw == "crisis" or streak >= CONFIRM_BARS:
            regime = raw

        agreeing = history[-CONFIDENCE_BARS:].count(regime)
        records.append(
            {
                "date": row.date,
                "raw_regime": raw,
                "regime": regime,
                "confidence": agreeing / CONFIDENCE_BARS,
                "rotation_threshold": row.rotation_threshold,
                "description": _describe(row, raw, regime),
            }
        )
    return _frame(records, REGIME_SCHEMA)


def compute_regime_events(regimes: pd.DataFrame) -> pd.DataFrame:
    """regime_change events, same schema as compute_signal_events."""
    previous = regimes["regime"].shift(1)
    changed = regimes[previous.notna() & (regimes["regime"] != previous).fillna(False)]
    records = [
        _event(
            "regime_change",
            row.date,
            SEVERITY[row.regime],
            f"Regime changed from {previous[row.Index]} to {row.regime}",
            [],
        )
        for row in changed.itertuples()
    ]
    return _frame(records, EVENT_SCHEMA)

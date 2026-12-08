"""Phase 3 causal rotation score, rotation signals, and signal events.

Pure functions (DataFrames in, DataFrames out): no database or network access.

Causality: every row dated t uses only data at or before the close of t. No output
carries forward-looking fields (lead time, confirmation by outcome).

Windows and thresholds are fixed by design and must not be tuned. `confidence` is
a fixed heuristic, not a probability.
"""

from __future__ import annotations

import pandas as pd

from pipeline.features import SECTORS

CYCLICAL = ["XLK", "XLY", "XLF", "XLI", "XLB", "XLE", "XLC"]
DEFENSIVE = ["XLP", "XLU", "XLV"]  # XLRE is in neither group

DELTA_LOOKBACK = 10
DELTA_THRESHOLD = 30.0
PAIR_COOLDOWN = 10
VOLUME_CONFIRM_BARS = 5  # [t-4 .. t]
VOLUME_Z_CONFIRM = 2.0
VOLUME_EVENT_MIN_SECTORS = 3
VIX_Z_SPIKE = 2.0
VIX_HIGH = 30.0

# Mean absolute rs_score change when 11 ranks fully reverse
MAX_MEAN_DELTA = 600.0 / 11.0

# Float guard, not a tunable: values are rounded to this many decimals before a
# threshold comparison, so an exact 3-place move reads as 30, not 29.999999999999996
FLOAT_GUARD_DECIMALS = 9

SIGNAL_SCHEMA = {
    "id": "string",
    "date": "datetime64[ns]",
    "from_ticker": "string",
    "to_ticker": "string",
    "strength": "float64",
    "confidence": "float64",
    "volume_confirmation": "bool",
    "volatility_confirmation": "bool",
}
EVENT_SCHEMA = {
    "id": "string",
    "date": "datetime64[ns]",
    "type": "string",
    "severity": "string",
    "description": "string",
    "tickers": "object",
}


def _wide(sector_features: pd.DataFrame, column: str) -> pd.DataFrame:
    wide = sector_features.pivot(index="date", columns="ticker", values=column)
    return wide.reindex(columns=SECTORS).sort_index().astype("float64")


def _rank_delta(sector_features: pd.DataFrame) -> pd.DataFrame:
    rs_score = _wide(sector_features, "rs_score")
    return (rs_score - rs_score.shift(DELTA_LOOKBACK)).round(FLOAT_GUARD_DECIMALS)


def _frame(records: list[dict], schema: dict[str, str]) -> pd.DataFrame:
    """Same columns and dtypes whether or not there are any records."""
    return pd.DataFrame(records, columns=list(schema)).astype(schema)


def compute_rotation_scores(sector_features: pd.DataFrame) -> pd.DataFrame:
    """One row per date: score (0-100), def_spread, and abs rank change per sector.

    sector_features: date, ticker, rs_score. score is NaN unless all sectors have
    a rank change; def_spread is NaN unless both groups are complete.
    """
    delta = _rank_delta(sector_features)
    rs_score = _wide(sector_features, "rs_score")
    score = delta.abs().mean(axis=1, skipna=False) / MAX_MEAN_DELTA * 100.0

    out = delta.abs()
    out.insert(0, "score", score.clip(upper=100.0))
    out.insert(
        1,
        "def_spread",
        rs_score[DEFENSIVE].mean(axis=1, skipna=False)
        - rs_score[CYCLICAL].mean(axis=1, skipna=False),
    )
    out.columns.name = None
    return out.reset_index()


def compute_rotation_signals(sector_features: pd.DataFrame) -> pd.DataFrame:
    """At most one signal per date: largest rank loser -> largest rank gainer.

    sector_features: date, ticker, rs_score, rs_ratio, rs_ma, volume_z, vol_vs_spy.
    Ties go to the first ticker in SECTORS order.
    """
    delta = _rank_delta(sector_features)
    rs_ratio = _wide(sector_features, "rs_ratio")
    rs_ma = _wide(sector_features, "rs_ma")
    volume_z = _wide(sector_features, "volume_z")
    vol_vs_spy = _wide(sector_features, "vol_vs_spy")
    volume_spike = (volume_z >= VOLUME_Z_CONFIRM).astype(float)
    volume_recent = volume_spike.rolling(VOLUME_CONFIRM_BARS, min_periods=1).max() > 0
    vol_rising = vol_vs_spy > vol_vs_spy.shift(DELTA_LOOKBACK)

    last_trigger: dict[tuple[str, str], int] = {}
    records = []
    for i, day in enumerate(delta.index):
        row = delta.loc[day]
        if row.isna().any():
            continue
        to, frm = row.idxmax(), row.idxmin()
        triggered = (
            row[to] >= DELTA_THRESHOLD
            and row[frm] <= -DELTA_THRESHOLD
            and rs_ratio.at[day, to] > rs_ma.at[day, to]
            and rs_ratio.at[day, frm] < rs_ma.at[day, frm]
        )
        if not triggered:
            continue
        previous = last_trigger.get((frm, to))
        last_trigger[(frm, to)] = i
        if previous is not None and i - previous <= PAIR_COOLDOWN:
            continue

        strength = min(100.0, max(0.0, float(row[to] - row[frm]) / 2.0))
        volume_ok = bool(volume_recent.at[day, to] or volume_recent.at[day, frm])
        volatility_ok = bool(vol_rising.at[day, frm])
        confidence = 0.5 + 0.2 * volume_ok + 0.2 * volatility_ok + 0.1 * (strength >= 50)
        records.append(
            {
                "id": f"rot-{day:%Y-%m-%d}-{frm}-{to}",
                "date": day,
                "from_ticker": frm,
                "to_ticker": to,
                "strength": strength,
                "confidence": round(confidence, 2),
                "volume_confirmation": volume_ok,
                "volatility_confirmation": volatility_ok,
            }
        )
    return _frame(records, SIGNAL_SCHEMA)


def _onsets(condition: pd.Series) -> pd.Index:
    """Dates where the condition is true at t and was not true at t-1."""
    return condition.index[condition & ~condition.shift(1, fill_value=False)]


def _event(kind: str, day, severity: str, description: str, tickers: list[str]) -> dict:
    return {
        "id": f"evt-{kind}-{day:%Y-%m-%d}",
        "date": day,
        "type": kind,
        "severity": severity,
        "description": description,
        "tickers": tickers,
    }


def compute_signal_events(
    sector_features: pd.DataFrame,
    market_features: pd.DataFrame,
    rotation_signals: pd.DataFrame,
) -> pd.DataFrame:
    """rotation_detected, volume_anomaly, and volatility_spike events, by date.

    regime_change events belong to regimes.py.
    market_features: date, vix, vix_z.
    """
    records = []

    for signal in rotation_signals.itertuples(index=False):
        severity = (
            "low" if signal.strength < 40 else "medium" if signal.strength < 60 else "high"
        )
        records.append(
            _event(
                "rotation_detected",
                signal.date,
                severity,
                f"Relative strength rank shifted from {signal.from_ticker} "
                f"to {signal.to_ticker}",
                [signal.from_ticker, signal.to_ticker],
            )
        )

    spikes = _wide(sector_features, "volume_z") >= VOLUME_Z_CONFIRM
    count = spikes.sum(axis=1)
    for day in _onsets(count >= VOLUME_EVENT_MIN_SECTORS):
        tickers = [t for t in SECTORS if spikes.at[day, t]]
        records.append(
            _event(
                "volume_anomaly",
                day,
                "high" if count[day] >= 5 else "medium",
                f"{len(tickers)} sectors with volume z-score of at least 2",
                tickers,
            )
        )

    market = market_features.set_index("date").sort_index()
    for day in _onsets(market["vix_z"] >= VIX_Z_SPIKE):
        vix = market.at[day, "vix"]
        records.append(
            _event(
                "volatility_spike",
                day,
                "high" if vix >= VIX_HIGH else "medium",
                f"VIX at {vix:.1f}, z-score {market.at[day, 'vix_z']:.1f} "
                "vs. prior 60 days",
                [],
            )
        )

    events = _frame(records, EVENT_SCHEMA)
    return events.sort_values(["date", "type"]).reset_index(drop=True)

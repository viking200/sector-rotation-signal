"""Phase 3 hindsight evaluation of signal events against SPY drawdowns.

Pure functions (DataFrames in, DataFrames out): no database or network access.

DESCRIPTIVE ONLY. These outputs describe how fixed rules lined up with a small
number of past drawdowns. They are not evidence of predictive power, and no
threshold may be tuned against them.

This module looks forward in time on purpose. It is the only place allowed to,
and the only place the drawdown threshold exists. Nothing here may feed back into
features, rotation, or regimes, none of which import this module.

Lead times are trading bars. Drawdowns are fractions (-0.05 = -5%).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from pipeline.config import BENCHMARK_TICKER
from pipeline.rotation import (
    DELTA_LOOKBACK,
    FLOAT_GUARD_DECIMALS,
    VOLUME_EVENT_MIN_SECTORS,
    _frame,
)

MIN_DRAWDOWN = -0.05
HORIZON = 40
PERIOD_SPLIT = pd.Timestamp("2023-01-01")

EVENT_TYPES = ["rotation_detected", "volume_anomaly", "volatility_spike", "regime_change"]
REGIMES = ["risk-on", "rotation", "risk-off", "crisis"]

EPISODE_SCHEMA = {
    "id": "string",
    "start_date": "datetime64[ns]",  # peak
    "breach_date": "datetime64[ns]",
    "end_date": "datetime64[ns]",  # trough
    "recovery_date": "datetime64[ns]",
    "drawdown": "float64",
    "open": "bool",
    "description": "string",
    "preceding_signals": "object",
    "avg_lead_time_days": "float64",
}
OUTCOME_SCHEMA = {
    "id": "string",
    "date": "datetime64[ns]",
    "type": "string",
    "regime": "string",
    "outcome": "string",  # hit | false_positive | pending | in_episode
    "confirmed": "boolean",
    "lead_time_days": "Int64",
    "pre_peak": "boolean",
}
SUMMARY_SCHEMA = {
    "group": "string",
    "period": "string",
    "first_eligible_date": "datetime64[ns]",
    "events": "int64",
    "hits": "int64",
    "false_positives": "int64",
    "pending": "int64",
    "in_episode": "int64",
    "precision": "float64",
    "base_rate": "float64",
    "lift": "float64",
    "episodes": "int64",
    "episodes_caught": "int64",
    "partial_window_episodes": "int64",
    "recall": "float64",
    "pre_peak_hits": "int64",
    "post_peak_hits": "int64",
}


def _spy_series(etf_prices: pd.DataFrame) -> pd.Series:
    spy = etf_prices[etf_prices["ticker"] == BENCHMARK_TICKER]
    series = pd.Series(
        spy["adj_close"].to_numpy(dtype=float),
        index=pd.DatetimeIndex(pd.to_datetime(spy["date"])).as_unit("ns"),
    )
    return series.sort_index().dropna()


def _episodes(spy: pd.Series) -> list[dict]:
    """Spans between SPY highs whose worst close reaches MIN_DRAWDOWN (bar indices)."""
    peak = spy.cummax()
    drawdown = (spy / peak - 1.0).round(FLOAT_GUARD_DECIMALS).to_numpy()
    highs = np.flatnonzero((spy >= peak).to_numpy())
    episodes = []
    for position, start in enumerate(highs):
        recovery = highs[position + 1] if position + 1 < len(highs) else None
        span = drawdown[start : recovery if recovery is not None else len(spy)]
        if span.min() > MIN_DRAWDOWN:
            continue
        episodes.append(
            {
                "peak": int(start),
                "breach": int(start + np.argmax(span <= MIN_DRAWDOWN)),
                "trough": int(start + np.argmin(span)),
                "recovery": None if recovery is None else int(recovery),
                "drawdown": float(span.min()),
            }
        )
    return episodes


def _bar_outcomes(n: int, episodes: list[dict]) -> pd.DataFrame:
    """The single test applied to every bar, so events and base rate always match."""
    outcome = np.full(n, "false_positive", dtype=object)
    lead = np.full(n, np.nan)
    pre_peak = np.full(n, None, dtype=object)
    for t in range(n):
        if any(
            e["breach"] <= t and (e["recovery"] is None or t < e["recovery"])
            for e in episodes
        ):
            outcome[t] = "in_episode"
            continue
        upcoming = next((e for e in episodes if t < e["breach"] <= t + HORIZON), None)
        if upcoming is not None:
            outcome[t] = "hit"
            lead[t] = upcoming["breach"] - t
            pre_peak[t] = t <= upcoming["peak"]
        elif t + HORIZON > n - 1:
            outcome[t] = "pending"
    return pd.DataFrame({"outcome": outcome, "lead": lead, "pre_peak": pre_peak})


def first_eligible_dates(
    sector_features: pd.DataFrame,
    market_features: pd.DataFrame,
    regimes: pd.DataFrame,
) -> dict[str, pd.Timestamp | None]:
    """First date each event type could fire, from input readiness (not from events)."""

    def wide(column: str) -> pd.DataFrame:
        return sector_features.pivot(index="date", columns="ticker", values=column)

    def first(ready: pd.Series):
        return ready.index[ready][0] if ready.any() else None

    rs_score = wide("rs_score").sort_index()
    rank_ready = (rs_score - rs_score.shift(DELTA_LOOKBACK)).notna().all(axis=1)
    ma_ready = wide("rs_ma").sort_index().notna().all(axis=1)
    volume_ready = (
        wide("volume_z").sort_index().notna().sum(axis=1) >= VOLUME_EVENT_MIN_SECTORS
    )
    vix_ready = market_features.set_index("date")["vix_z"].sort_index().notna()
    labelled = regimes["date"].sort_values()

    return {
        "rotation_detected": first(rank_ready & ma_ready),
        "volume_anomaly": first(volume_ready),
        "volatility_spike": first(vix_ready),
        # A change needs an earlier label to differ from
        "regime_change": labelled.iloc[1] if len(labelled) > 1 else None,
    }


def _ratio(numerator: float, denominator: float) -> float:
    return numerator / denominator if denominator else np.nan


def _summary_row(group, period, in_period, eligible_from, events, bars, episodes) -> dict:
    """events: outcomes of one group, with a bar_index column."""
    n = len(bars)
    eligible = np.zeros(n, dtype=bool)
    if eligible_from is not None:
        eligible[eligible_from:] = True
    positions = events["bar_index"].to_numpy(dtype=int)
    selected = events[eligible[positions] & in_period[positions]]
    counts = selected["outcome"].value_counts()
    hits = int(counts.get("hit", 0))
    false_positives = int(counts.get("false_positive", 0))

    outcome = bars["outcome"].to_numpy()
    resolved = eligible & in_period & np.isin(outcome, ["hit", "false_positive"])
    base_rate = _ratio(int((outcome[resolved] == "hit").sum()), int(resolved.sum()))
    precision = _ratio(hits, hits + false_positives)

    # Recall: only drawdowns this group had a chance to warn about
    usable = eligible & (outcome != "in_episode")
    warnings = set(events.loc[events["outcome"] != "in_episode", "bar_index"])
    counted = caught = partial = 0
    for episode in episodes:
        breach = episode["breach"]
        if not in_period[breach]:
            continue
        window = [i for i in range(max(0, breach - HORIZON), breach) if usable[i]]
        if not window:
            continue
        counted += 1
        partial += len(window) < HORIZON
        caught += any(i in warnings for i in window)

    hit_rows = selected[selected["outcome"] == "hit"]
    pre_peak_hits = int(hit_rows["pre_peak"].sum())
    return {
        "group": group,
        "period": period,
        "events": len(selected),
        "hits": hits,
        "false_positives": false_positives,
        "pending": int(counts.get("pending", 0)),
        "in_episode": int(counts.get("in_episode", 0)),
        "precision": precision,
        "base_rate": base_rate,
        "lift": _ratio(precision, base_rate),
        "episodes": counted,
        "episodes_caught": caught,
        "partial_window_episodes": partial,
        "recall": _ratio(caught, counted),
        "pre_peak_hits": pre_peak_hits,
        "post_peak_hits": hits - pre_peak_hits,
    }


def evaluate_signals(
    etf_prices: pd.DataFrame,
    sector_features: pd.DataFrame,
    market_features: pd.DataFrame,
    regimes: pd.DataFrame,
    events: pd.DataFrame,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Return (drawdown episodes, per-event outcomes, summary). Inputs are not modified.

    events: signal events plus regime_change events (id, date, type).

    Summary rows cover each event type, regime_change split by the new regime, and
    the periods all / 2019-2022 / 2023+ (events by their date, drawdowns by breach).
    """
    spy = _spy_series(etf_prices)
    dates = spy.index
    episodes = _episodes(spy)
    bars = _bar_outcomes(len(spy), episodes)

    bar_index = dates.get_indexer(pd.DatetimeIndex(events["date"]))
    if (bar_index < 0).any():
        raise ValueError("Every event date must be a SPY trading date.")

    regime_on = dict(zip(regimes["date"], regimes["regime"]))
    outcome_records = []
    for event, i in zip(events.itertuples(index=False), bar_index):
        bar = bars.iloc[i]
        resolved = bar["outcome"] in ("hit", "false_positive")
        outcome_records.append(
            {
                "id": event.id,
                "date": event.date,
                "type": event.type,
                "regime": regime_on[event.date] if event.type == "regime_change" else None,
                "outcome": bar["outcome"],
                "confirmed": bar["outcome"] == "hit" if resolved else None,
                "lead_time_days": None if np.isnan(bar["lead"]) else int(bar["lead"]),
                "pre_peak": bar["pre_peak"],
            }
        )
    outcomes = _frame(outcome_records, OUTCOME_SCHEMA)
    indexed = outcomes.assign(bar_index=bar_index)

    episode_records = []
    for episode in episodes:
        breach, recovery = episode["breach"], episode["recovery"]
        preceding = indexed[
            (indexed["bar_index"] >= breach - HORIZON)
            & (indexed["bar_index"] < breach)
            & (indexed["outcome"] != "in_episode")
        ]
        peak_date = dates[episode["peak"]]
        episode_records.append(
            {
                "id": f"dd-{peak_date:%Y-%m-%d}",
                "start_date": peak_date,
                "breach_date": dates[breach],
                "end_date": dates[episode["trough"]],
                "recovery_date": None if recovery is None else dates[recovery],
                "drawdown": episode["drawdown"],
                "open": recovery is None,
                "description": (
                    f"SPY fell {-episode['drawdown']:.1%} from its {peak_date:%Y-%m-%d} "
                    "high (hindsight label)"
                ),
                "preceding_signals": preceding["id"].tolist(),
                "avg_lead_time_days": (breach - preceding["bar_index"]).mean(),
            }
        )

    eligible_dates = first_eligible_dates(sector_features, market_features, regimes)
    groups = [(kind, kind, indexed[indexed["type"] == kind]) for kind in EVENT_TYPES]
    changes = indexed[indexed["type"] == "regime_change"]
    groups += [
        (f"regime_change:{name}", "regime_change", changes[changes["regime"] == name])
        for name in REGIMES
    ]
    periods = {
        "all": np.ones(len(dates), dtype=bool),
        "2019-2022": np.asarray(dates < PERIOD_SPLIT),
        "2023+": np.asarray(dates >= PERIOD_SPLIT),
    }

    summary_records = []
    for group, kind, group_events in groups:
        first_date = eligible_dates[kind]
        eligible_from = None if first_date is None else int(dates.searchsorted(first_date))
        for period, in_period in periods.items():
            row = _summary_row(
                group, period, in_period, eligible_from, group_events, bars, episodes
            )
            row["first_eligible_date"] = first_date
            summary_records.append(row)

    return (
        _frame(episode_records, EPISODE_SCHEMA),
        outcomes,
        _frame(summary_records, SUMMARY_SCHEMA),
    )

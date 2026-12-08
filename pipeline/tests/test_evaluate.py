"""Alignment, warm-up, and edge-case tests for pipeline/evaluate.py.

All fixtures are synthetic and in-memory.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from pipeline.evaluate import evaluate_signals, first_eligible_dates
from pipeline.features import (
    SECTORS,
    VOLATILITY_COLUMNS,
    compute_market_features,
    compute_sector_features,
)
from pipeline.regimes import compute_regime_events, compute_regimes
from pipeline.rotation import (
    compute_rotation_scores,
    compute_rotation_signals,
    compute_signal_events,
)

N = 340
DATES = pd.bdate_range("2022-01-03", periods=N)  # index 260 is the first 2023 bar


def _two_drawdowns() -> np.ndarray:
    price = np.full(N, 100.0)
    price[100:105] = [99.0, 97.0, 95.0, 92.0, 96.0]  # -8%, recovers at 105
    price[200] = 95.1  # -4.9%: not a drawdown episode
    price[300:] = 94.0  # -6%, never recovers
    return price


def _evaluate(
    price: np.ndarray,
    events: list[tuple[int, str]],
    *,
    ready: int = 20,
    regime_labels: dict[int, str] | None = None,
):
    """Run the evaluation with every detector eligible from bar `ready`."""
    n = len(price)
    dates = DATES[:n]
    etf = pd.DataFrame({"date": dates, "ticker": "SPY", "adj_close": price})
    index = pd.MultiIndex.from_product([dates, SECTORS], names=["date", "ticker"])
    sector = pd.DataFrame(index=index).reset_index()
    warm = sector["date"] >= dates[ready]
    sector["rs_score"] = np.where(sector["date"] >= dates[ready - 10], 50.0, np.nan)
    sector["rs_ma"] = np.where(warm, 1.0, np.nan)
    sector["volume_z"] = np.where(warm, 0.0, np.nan)
    market = pd.DataFrame(
        {"date": dates, "vix_z": np.where(dates >= dates[ready], 0.0, np.nan)}
    )
    labels = regime_labels or {}
    regimes = pd.DataFrame(
        {
            "date": dates[ready - 1 :],
            "regime": [labels.get(i, "risk-on") for i in range(ready - 1, n)],
        }
    )
    table = pd.DataFrame(
        {
            "id": [f"e{i}" for i, _ in events],
            "date": [dates[i] for i, _ in events],
            "type": [kind for _, kind in events],
        },
        columns=["id", "date", "type"],
    ).astype({"date": "datetime64[ns]"})
    return evaluate_signals(etf, sector, market, regimes, table)


def _row(summary, group="volatility_spike", period="all") -> pd.Series:
    match = summary[(summary["group"] == group) & (summary["period"] == period)]
    return match.iloc[0]


SPIKES = [(i, "volatility_spike") for i in (61, 62, 99, 100, 102, 104, 105, 260, 301)]


# ─── Drawdown episodes ──────────────────────────────────────────────


def test_episode_peak_breach_trough_and_recovery():
    episodes, _, _ = _evaluate(_two_drawdowns(), SPIKES)

    assert len(episodes) == 2
    first, second = episodes.iloc[0], episodes.iloc[1]
    assert [first[c] for c in ("start_date", "breach_date", "end_date", "recovery_date")] == [
        DATES[99], DATES[102], DATES[103], DATES[105],
    ]
    assert first["drawdown"] == pytest.approx(-0.08)
    assert not first["open"]
    assert second["breach_date"] == DATES[300]
    assert second["open"] and pd.isna(second["recovery_date"])
    assert first["preceding_signals"] == ["e62", "e99", "e100"]
    assert first["avg_lead_time_days"] == pytest.approx((40 + 3 + 2) / 3)


@pytest.mark.parametrize(
    "low, count",
    [(95.0, 1), (float(np.nextafter(95.0, 96.0)), 1), (95.001, 0)],
)
def test_five_percent_boundary(low, count):
    price = np.full(N, 100.0)
    price[150] = low
    assert len(_evaluate(price, [])[0]) == count


# ─── Event outcomes ─────────────────────────────────────────────────


def test_outcomes_and_lead_times():
    _, outcomes, _ = _evaluate(_two_drawdowns(), SPIKES)
    by_id = outcomes.set_index("id")

    assert by_id["outcome"].to_dict() == {
        "e61": "false_positive",  # breach is 41 bars ahead
        "e62": "hit",  # exactly 40
        "e99": "hit",
        "e100": "hit",
        "e102": "in_episode",  # the breach bar itself
        "e104": "in_episode",
        "e105": "false_positive",  # recovery bar is eligible again
        "e260": "hit",
        "e301": "in_episode",
    }
    assert by_id.loc[["e62", "e99", "e100"], "lead_time_days"].tolist() == [40, 3, 2]
    assert by_id.loc["e99", "pre_peak"] and not by_id.loc["e100", "pre_peak"]
    assert pd.isna(by_id.loc["e102", "confirmed"])
    assert pd.isna(by_id.loc["e61", "lead_time_days"])


def test_unresolved_horizon_is_pending_not_false():
    _, outcomes, summary = _evaluate(
        np.full(N, 100.0), [(N - 41, "volatility_spike"), (N - 40, "volatility_spike")]
    )
    assert outcomes["outcome"].tolist() == ["false_positive", "pending"]
    assert pd.isna(outcomes.loc[1, "confirmed"])
    row = _row(summary)
    assert (row["false_positives"], row["pending"], row["precision"]) == (1, 1, 0.0)
    assert row["episodes"] == 0 and pd.isna(row["recall"])


# ─── Summary metrics ────────────────────────────────────────────────


def test_precision_base_rate_lift_and_recall():
    row = _row(_evaluate(_two_drawdowns(), SPIKES)[2])

    assert (row["hits"], row["false_positives"], row["in_episode"]) == (4, 2, 3)
    assert row["precision"] == pytest.approx(4 / 6)
    # Eligible resolved bars: 20..101 and 105..299; hits: 62..101 and 260..299
    assert row["base_rate"] == pytest.approx(80 / 277)
    assert row["lift"] == pytest.approx((4 / 6) / (80 / 277))
    assert (row["episodes"], row["episodes_caught"], row["recall"]) == (2, 2, 1.0)
    assert (row["pre_peak_hits"], row["post_peak_hits"]) == (3, 1)


def test_period_split():
    summary = _evaluate(_two_drawdowns(), SPIKES)[2]
    early, late = _row(summary, period="2019-2022"), _row(summary, period="2023+")

    assert (early["hits"], early["episodes"]) == (3, 1)
    assert (late["hits"], late["episodes"]) == (1, 1)


@pytest.mark.parametrize(
    "ready, episodes, partial",
    [(20, 2, 0), (62, 2, 0), (63, 2, 1), (101, 2, 1), (102, 1, 0)],
)
def test_recall_counts_drawdowns_only_after_warm_up(ready, episodes, partial):
    row = _row(_evaluate(_two_drawdowns(), [], ready=ready)[2])

    assert row["first_eligible_date"] == DATES[ready]
    assert (row["episodes"], row["partial_window_episodes"]) == (episodes, partial)
    assert row["recall"] == 0.0


def test_events_inside_an_earlier_drawdown_do_not_count_as_warnings():
    price = _two_drawdowns()
    price[110:] = np.where(np.arange(110, N) >= 112, 94.0, 100.0)
    # The second warning window reaches back into the first drawdown (102..104)
    episodes, _, summary = _evaluate(price, [(103, "volatility_spike")])

    assert _row(summary)["episodes_caught"] == 0
    assert episodes.iloc[1]["preceding_signals"] == []


def test_regime_changes_are_also_split_by_new_regime():
    events = [(90, "regime_change"), (200, "regime_change")]
    summary = _evaluate(
        _two_drawdowns(), events, regime_labels={90: "risk-off", 200: "risk-on"}
    )[2]

    assert _row(summary, "regime_change")["events"] == 2
    assert _row(summary, "regime_change:risk-off")["hits"] == 1
    assert _row(summary, "regime_change:risk-on")["false_positives"] == 1
    assert _row(summary, "regime_change:crisis")["events"] == 0
    assert len(summary) == 8 * 3


def test_off_calendar_event_is_rejected():
    etf = pd.DataFrame({"date": DATES[:3], "ticker": "SPY", "adj_close": 100.0})
    events = pd.DataFrame(
        {"id": ["x"], "date": [pd.Timestamp("2022-01-01")], "type": ["volume_anomaly"]}
    )
    with pytest.raises(ValueError, match="trading date"):
        evaluate_signals(etf, None, None, None, events)


# ─── Full chain: eligibility, stable labels, isolation ──────────────


def _chain(etf, vix, vol):
    sector = compute_sector_features(etf, vol)
    market = compute_market_features(etf, vix)
    regimes = compute_regimes(compute_rotation_scores(sector), market)
    events = pd.concat(
        [
            compute_signal_events(sector, market, compute_rotation_signals(sector)),
            compute_regime_events(regimes),
        ],
        ignore_index=True,
    )
    return etf, sector, market, regimes, events


def _random_inputs(n: int = 700, seed: int = 4):
    rng = np.random.default_rng(seed)
    dates = pd.bdate_range("2021-01-04", periods=n)
    etf = pd.concat(
        [
            pd.DataFrame(
                {
                    "date": dates,
                    "ticker": t,
                    "adj_close": 100 * np.exp(np.cumsum(rng.normal(0, 0.01, n))),
                    "volume": rng.lognormal(14, 0.5, n),
                }
            )
            for t in [*SECTORS, "SPY"]
        ],
        ignore_index=True,
    )
    # Rising market with a recurring swing: several drawdowns that each recover
    steps = np.arange(n)
    etf.loc[etf["ticker"] == "SPY", "adj_close"] = 100 * np.exp(
        0.001 * steps + 0.07 * np.sin(steps / 25.0)
    )
    vix = pd.DataFrame(
        {"date": dates, "ticker": "^VIX", "close": 20 * np.exp(rng.normal(0, 0.2, n))}
    )
    vol = etf.loc[etf["ticker"] != "SPY", ["date", "ticker"]].assign(
        **{c: 1.0 for c in VOLATILITY_COLUMNS}
    )
    return dates, etf, vix, vol


def test_no_event_precedes_its_eligibility_date():
    _, etf, vix, vol = _random_inputs()
    _, sector, market, regimes, events = _chain(etf, vix, vol)
    eligible = first_eligible_dates(sector, market, regimes)

    assert set(events["type"]) == set(eligible)
    for kind, first_date in eligible.items():
        assert events.loc[events["type"] == kind, "date"].min() >= first_date


@pytest.mark.parametrize("cut", [300, 500])
def test_resolved_labels_depend_on_at_most_40_future_bars(cut):
    dates, etf, vix, vol = _random_inputs()
    full_inputs = _chain(etf, vix, vol)
    cut_inputs = _chain(*(df[df["date"] <= dates[cut]] for df in (etf, vix, vol)))
    before = [df.copy() for df in full_inputs]
    full = evaluate_signals(*full_inputs)[1]
    truncated = evaluate_signals(*cut_inputs)[1]
    for original, after in zip(before, full_inputs):
        pd.testing.assert_frame_equal(original, after)  # inputs untouched

    def resolved(outcomes):
        return outcomes[outcomes["date"] <= dates[cut - 40]].reset_index(drop=True)

    assert (resolved(full)["outcome"] == "hit").any()  # not a vacuous comparison
    pd.testing.assert_frame_equal(resolved(full), resolved(truncated))


@pytest.mark.parametrize("module", ["features.py", "rotation.py", "regimes.py"])
def test_drawdown_labels_exist_only_in_evaluate(module):
    source = (Path(__file__).parents[1] / module).read_text(encoding="utf-8").lower()
    assert "drawdown" not in source
    assert "-0.05)" not in source and "= -0.05" not in source
    assert "shift(-" not in source  # no forward-looking shifts

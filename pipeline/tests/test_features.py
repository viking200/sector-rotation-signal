"""Causality, shift-alignment, and edge-case tests for pipeline/features.py.

All fixtures are synthetic and in-memory.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from pipeline.features import (
    SECTORS,
    VOLATILITY_COLUMNS,
    compute_market_features,
    compute_sector_features,
)

N_BARS = 260
DATES = pd.bdate_range("2023-06-01", periods=N_BARS)  # crosses into 2024
TICKERS = [*SECTORS, "SPY"]


def _etf(prices: dict | None = None, volumes: dict | None = None) -> pd.DataFrame:
    """Long ETF frame; flat price 100 / volume 1,000,000 unless overridden."""
    prices, volumes = prices or {}, volumes or {}
    return pd.concat(
        [
            pd.DataFrame(
                {
                    "date": DATES,
                    "ticker": t,
                    "adj_close": prices.get(t, np.full(N_BARS, 100.0)),
                    "volume": volumes.get(t, np.full(N_BARS, 1_000_000.0)),
                }
            )
            for t in TICKERS
        ],
        ignore_index=True,
    )


def _random_etf(seed: int = 11) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    prices = {t: 100 * np.exp(np.cumsum(rng.normal(0, 0.01, N_BARS))) for t in TICKERS}
    volumes = {t: rng.integers(500_000, 2_000_000, N_BARS).astype(float) for t in TICKERS}
    return _etf(prices, volumes)


def _vix(values: np.ndarray | None = None) -> pd.DataFrame:
    if values is None:
        values = 18 + 4 * np.sin(np.arange(N_BARS) / 7.0)
    return pd.DataFrame({"date": DATES, "ticker": "^VIX", "close": values})


def _vol(etf: pd.DataFrame) -> pd.DataFrame:
    vol = etf.loc[etf["ticker"] != "SPY", ["date", "ticker"]].copy()
    for i, column in enumerate(VOLATILITY_COLUMNS):
        vol[column] = float(i + 1)
    return vol


def _sector(etf: pd.DataFrame, ticker: str = "XLK") -> pd.DataFrame:
    out = compute_sector_features(etf, _vol(etf))
    return out[out["ticker"] == ticker].reset_index(drop=True)


def _first_valid(series: pd.Series) -> int:
    return int(series.notna().to_numpy().argmax())


# ─── Causality ──────────────────────────────────────────────────────


@pytest.mark.parametrize("cut", [19, 20, 63, 92, 151, 152, 153, 200])
def test_truncating_the_future_never_changes_past_rows(cut):
    etf, vix = _random_etf(), _vix()
    end = DATES[cut]
    past_etf, past_vix = etf[etf["date"] <= end], vix[vix["date"] <= end]

    full = compute_sector_features(etf, _vol(etf))
    pd.testing.assert_frame_equal(
        compute_sector_features(past_etf, _vol(past_etf)),
        full[full["date"] <= end].reset_index(drop=True),
    )
    market = compute_market_features(etf, vix)
    pd.testing.assert_frame_equal(
        compute_market_features(past_etf, past_vix),
        market[market["date"] <= end].reset_index(drop=True),
    )


def test_perturbing_the_future_never_changes_past_rows():
    etf, vix = _random_etf(), _vix()
    end = DATES[150]
    shocked, shocked_vix = etf.copy(), vix.copy()
    future = shocked["date"] > end
    shocked.loc[future, "adj_close"] *= np.random.default_rng(3).uniform(0.2, 5, future.sum())
    shocked.loc[future, "volume"] *= 50
    shocked_vix.loc[shocked_vix["date"] > end, "close"] = 90.0

    for original, changed in (
        (
            compute_sector_features(etf, _vol(etf)),
            compute_sector_features(shocked, _vol(shocked)),
        ),
        (compute_market_features(etf, vix), compute_market_features(shocked, shocked_vix)),
    ):
        pd.testing.assert_frame_equal(
            original[original["date"] <= end], changed[changed["date"] <= end]
        )


# ─── Shift alignment ────────────────────────────────────────────────


def test_volume_baseline_excludes_today():
    volume = np.tile([900.0, 1100.0], N_BARS // 2)  # mean 1000, population std 100
    volume[40] = 5000.0
    out = _sector(_etf(volumes={"XLK": volume}))

    assert out.loc[40, "avg_volume"] == pytest.approx(1000.0)
    assert out.loc[40, "volume_z"] == pytest.approx(40.0)
    assert out.loc[40, "volume_ratio"] == pytest.approx(5.0)
    assert out.loc[40, "volume_anomaly"]
    # The spike joins the baseline only from t+1 and leaves it after 20 bars
    assert out.loc[41, "avg_volume"] > 1000.0
    assert out.loc[60, "avg_volume"] > 1000.0
    assert out.loc[61, "avg_volume"] == pytest.approx(1000.0)


def test_vix_baseline_excludes_today():
    vix = np.tile([19.0, 21.0], N_BARS // 2)
    vix[100] = 40.0
    out = compute_market_features(_etf(), _vix(vix))

    prior = vix[40:100]
    assert out.loc[100, "vix_z"] == pytest.approx((40.0 - prior.mean()) / prior.std(ddof=1))


def test_warm_up_boundaries():
    etf = _random_etf()
    out = _sector(etf)
    expected = {
        "ret_daily": 1,
        "ret_weekly": 5,
        "avg_volume": 20,
        "volume_z": 20,
        "ret_monthly": 21,
        "ret_quarterly": 63,
        "rs_ratio": 63,
        "rs_score": 63,
        "rs_ma": 82,
        "rs_trend": 92,
    }
    assert {name: _first_valid(out[name]) for name in expected} == expected
    assert not out.loc[:19, "volume_anomaly"].any()

    market = compute_market_features(etf, _vix())
    assert _first_valid(market["spy_gap"]) == 49
    assert _first_valid(market["vix_z"]) == 60


def test_ytd_uses_last_close_of_prior_year():
    price = np.linspace(100.0, 150.0, N_BARS)
    out = _sector(_etf(prices={"XLK": price}))
    first_2024 = int((DATES.year == 2023).sum())

    assert out.loc[: first_2024 - 1, "ret_ytd"].isna().all()
    base = price[first_2024 - 1]
    assert out.loc[first_2024, "ret_ytd"] == pytest.approx(price[first_2024] / base - 1)
    assert out.loc[N_BARS - 1, "ret_ytd"] == pytest.approx(price[-1] / base - 1)


# ─── Edge cases ─────────────────────────────────────────────────────


def test_flat_baseline_gives_zero_z_not_inf():
    volume = np.full(N_BARS, 1_000_000.0)
    volume[40] = 9_000_000.0
    out = _sector(_etf(volumes={"XLK": volume}))

    assert out.loc[40, "volume_z"] == 0.0
    assert not out.loc[40, "volume_anomaly"]
    assert np.isfinite(out.loc[20:, "volume_z"]).all()
    assert (compute_market_features(_etf(), _vix(np.full(N_BARS, 20.0))).loc[60:, "vix_z"] == 0).all()


def test_missing_bar_is_not_filled():
    etf = _random_etf()
    gap = DATES[100]
    etf = etf[~((etf["ticker"] == "XLK") & (etf["date"] == gap))]
    full = compute_sector_features(etf, _vol(etf))
    xlk = full[full["ticker"] == "XLK"].reset_index(drop=True)

    assert len(xlk) == N_BARS  # row kept on the SPY calendar
    assert pd.isna(xlk.loc[100, "volume_z"])
    assert pd.isna(xlk.loc[100, "ret_daily"])
    assert pd.isna(xlk.loc[101, "ret_daily"])
    assert xlk.loc[101:120, "avg_volume"].isna().all()
    # An incomplete cross-section gets no percentile rank for any sector
    assert full.loc[full["date"] == gap, "rs_score"].isna().all()


def test_rs_score_rank_and_trend():
    steps = np.arange(N_BARS)
    # Distinct constant growth rates: XLK slowest ... XLC fastest; SPY flat
    prices = {t: 100 * np.exp((i - 5) * 0.001 * steps) for i, t in enumerate(SECTORS)}
    # Accelerating and decelerating paths drive the trend labels
    prices["XLK"] = 100 * np.exp(-0.00001 * steps**2)
    prices["XLC"] = 100 * np.exp(0.00001 * steps**2)
    etf = _etf(prices=prices)
    last = compute_sector_features(etf, _vol(etf))
    last = last[last["date"] == DATES[-1]].set_index("ticker")

    assert sorted(last["rs_score"]) == pytest.approx(list(range(0, 101, 10)))
    assert last.loc["XLC", "rs_trend"] == "improving"
    assert last.loc["XLK", "rs_trend"] == "declining"
    assert last.loc["XLE", "rs_trend"] == "stable"  # constant rate: rs_ratio is flat


def test_volatility_columns_pass_through_on_date_and_ticker():
    etf = _etf()
    vol = _vol(etf)
    row = (vol["ticker"] == "XLK") & (vol["date"] == DATES[30])
    vol.loc[row, "vol_vs_spy"] = 42.0
    out = compute_sector_features(etf, vol[vol["date"] >= DATES[20]])
    xlk = out[out["ticker"] == "XLK"].reset_index(drop=True)

    assert xlk.loc[30, "vol_vs_spy"] == 42.0
    assert xlk.loc[:19, VOLATILITY_COLUMNS].isna().all().all()


# ─── Simulated dividend / split restatement (run.py:59 known issue) ──


@pytest.mark.parametrize("factor", [0.98, 0.5])  # ~2% dividend, 2:1 split
def test_consistent_restatement_leaves_features_unchanged(factor):
    """A fully re-fetched history rescales every price; ratios must not move."""
    etf = _random_etf()
    restated = etf.copy()
    restated.loc[restated["ticker"] == "XLK", "adj_close"] *= factor

    pd.testing.assert_frame_equal(
        compute_sector_features(etf, _vol(etf)),
        compute_sector_features(restated, _vol(restated)),
    )


@pytest.mark.parametrize("factor", [0.98, 0.5])
def test_mixed_adjustment_basis_creates_false_jump(factor):
    """Pins the blast radius when only recent rows are restated.

    Rows before `k` keep the old basis, rows from `k` carry the new one.
    """
    k = 120
    price = np.full(N_BARS, 100.0)
    price[k:] *= factor
    out = _sector(_etf(prices={"XLK": price}))

    assert out.loc[k, "ret_daily"] == pytest.approx(factor - 1)
    assert (out.loc[k + 1 :, "ret_daily"] == 0).all()
    assert (out.loc[63 : k - 1, "rs_ratio"] == 1).all()
    assert out.loc[k : k + 62, "rs_ratio"].to_numpy() == pytest.approx(factor)
    assert (out.loc[k + 63 :, "rs_ratio"] == 1).all()
    assert (out.loc[k : k + 81, "rs_ma"] < 1).all()
    assert out.loc[k + 82 :, "rs_ma"].to_numpy() == pytest.approx(1.0)
    assert (out.loc[20:, "volume_z"] == 0).all()

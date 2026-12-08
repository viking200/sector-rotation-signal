"""Phase 3 causal features: relative strength, volume anomalies, returns, market state.

Pure functions (DataFrames in, DataFrames out): no database or network access.

Causality: the row for bar t uses only data at or before the close of t. Baselines
that t is compared against are shifted one bar, covering [t-n .. t-1].

Windows and thresholds are fixed by design and must not be tuned.

Returns are fractions (0.01 = 1%).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from pipeline.config import BENCHMARK_TICKER, SECTOR_ETFS, VOLATILITY_INDEX_TICKER

SECTORS: list[str] = list(SECTOR_ETFS)

RS_LOOKBACK = 63
RS_MA_WINDOW = 20
RS_SLOPE_LOOKBACK = 10
RS_SLOPE_THRESHOLD = 0.005
VOLUME_WINDOW = 20
VOLUME_Z_THRESHOLD = 2.0
SPY_MA_WINDOW = 50
VIX_Z_WINDOW = 60
RETURN_HORIZONS = {"ret_daily": 1, "ret_weekly": 5, "ret_monthly": 21, "ret_quarterly": 63}

VOLATILITY_COLUMNS = [
    "realized_vol_10d",
    "realized_vol_20d",
    "vol_vs_spy",
    "vix",
    "vol_spread",
]


def _with_datetime(df: pd.DataFrame) -> pd.DataFrame:
    return df.assign(date=pd.to_datetime(df["date"]).astype("datetime64[ns]"))


def _spy_calendar(etf_prices: pd.DataFrame) -> pd.DatetimeIndex:
    dates = etf_prices.loc[etf_prices["ticker"] == BENCHMARK_TICKER, "date"]
    return pd.DatetimeIndex(dates.sort_values(), name="date")


def _wide(
    df: pd.DataFrame, value: str, calendar: pd.DatetimeIndex, tickers: list[str]
) -> pd.DataFrame:
    """Date x ticker matrix on the SPY calendar. Gaps stay NaN (never filled)."""
    wide = df.pivot(index="date", columns="ticker", values=value)
    return wide.reindex(index=calendar, columns=tickers).astype("float64")


def _zscore(values, mean, std):
    """z against a prior baseline: 0 when the baseline is flat, NaN in warm-up."""
    z = (values - mean) / std.where(std > 0)
    return z.mask((std == 0) & values.notna(), 0.0)


def _ytd_return(prices: pd.DataFrame) -> pd.DataFrame:
    """Return vs. the last close of the prior calendar year (NaN for the first year)."""
    year = prices.index.year
    prior_close = prices.groupby(year).last().shift(1)
    base = prior_close.loc[year].set_axis(prices.index, axis=0)
    return prices / base - 1.0


def compute_sector_features(
    etf_prices: pd.DataFrame, volatility_metrics: pd.DataFrame
) -> pd.DataFrame:
    """Per-sector daily features, one row per (date, ticker) on the SPY calendar.

    etf_prices: date, ticker, adj_close, volume (sector ETFs and SPY).
    volatility_metrics: date, ticker and VOLATILITY_COLUMNS (passed through).
    """
    etf = _with_datetime(etf_prices)
    calendar = _spy_calendar(etf)
    tickers = [*SECTORS, BENCHMARK_TICKER]
    price = _wide(etf, "adj_close", calendar, tickers)
    volume = _wide(etf, "volume", calendar, SECTORS)
    sector_price = price[SECTORS]

    # Relative strength vs. SPY
    relative = sector_price.div(price[BENCHMARK_TICKER], axis=0)
    rs_ratio = relative / relative.shift(RS_LOOKBACK)
    rs_ma = rs_ratio.rolling(RS_MA_WINDOW).mean()
    complete = rs_ratio.notna().all(axis=1)
    rs_score = (rs_ratio.rank(axis=1) - 1) / (len(SECTORS) - 1) * 100.0
    rs_score = rs_score.where(complete, axis=0)
    slope = rs_ma / rs_ma.shift(RS_SLOPE_LOOKBACK) - 1.0
    rs_trend = pd.DataFrame(
        np.select(
            [slope > RS_SLOPE_THRESHOLD, slope < -RS_SLOPE_THRESHOLD, slope.notna()],
            ["improving", "declining", "stable"],
            default=None,
        ),
        index=calendar,
        columns=slope.columns,
    )

    # Volume: baseline is [t-20 .. t-1], population std (matches sample-data.ts)
    prior_volume = volume.shift(1).rolling(VOLUME_WINDOW)
    avg_volume = prior_volume.mean()
    volume_z = _zscore(volume, avg_volume, prior_volume.std(ddof=0))
    volume_ratio = volume / avg_volume.where(avg_volume > 0)

    frames = {
        "rs_ratio": rs_ratio,
        "rs_ma": rs_ma,
        "rs_score": rs_score,
        "rs_trend": rs_trend,
        "volume": volume,
        "avg_volume": avg_volume,
        "volume_ratio": volume_ratio,
        "volume_z": volume_z,
        "volume_anomaly": volume_z.abs() >= VOLUME_Z_THRESHOLD,
    }
    for name, horizon in RETURN_HORIZONS.items():
        frames[name] = sector_price / sector_price.shift(horizon) - 1.0
    frames["ret_ytd"] = _ytd_return(sector_price)

    index = pd.MultiIndex.from_product([calendar, SECTORS], names=["date", "ticker"])
    features = pd.DataFrame(
        {name: frame[SECTORS].to_numpy().ravel() for name, frame in frames.items()},
        index=index,
    ).reset_index()
    # Fixed dtype: otherwise an all-warm-up frame infers a different one
    features["rs_trend"] = features["rs_trend"].astype("string")

    vol = _with_datetime(volatility_metrics)[["date", "ticker", *VOLATILITY_COLUMNS]]
    return features.merge(vol, on=["date", "ticker"], how="left", validate="one_to_one")


def compute_market_features(
    etf_prices: pd.DataFrame, index_prices: pd.DataFrame
) -> pd.DataFrame:
    """Market-level daily features: spy_gap, vix, vix_z on the SPY calendar.

    etf_prices: date, ticker, adj_close (SPY rows are used).
    index_prices: date, ticker, close (^VIX rows are used).
    """
    etf = _with_datetime(etf_prices)
    calendar = _spy_calendar(etf)
    spy = _wide(etf, "adj_close", calendar, [BENCHMARK_TICKER])[BENCHMARK_TICKER]
    vix = _wide(
        _with_datetime(index_prices), "close", calendar, [VOLATILITY_INDEX_TICKER]
    )[VOLATILITY_INDEX_TICKER]

    prior_vix = vix.shift(1).rolling(VIX_Z_WINDOW)
    return pd.DataFrame(
        {
            "spy_gap": spy / spy.rolling(SPY_MA_WINDOW).mean() - 1.0,
            "vix": vix,
            "vix_z": _zscore(vix, prior_vix.mean(), prior_vix.std()),
        },
        index=calendar,
    ).reset_index()

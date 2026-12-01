"""Rolling realized volatility, SPY-relative volatility, and ^VIX spread metrics."""

from __future__ import annotations

import math

import duckdb
import numpy as np
import pandas as pd

from pipeline.config import (
    BENCHMARK_TICKER,
    SECTOR_ETFS,
    TRADING_DAYS_PER_YEAR,
    VOLATILITY_INDEX_TICKER,
)


def compute_and_store_volatility(conn: duckdb.DuckDBPyConnection) -> int:
    """Compute 10d/20d realized vol, SPY-relative vol, and VIX spread into DuckDB."""
    df = conn.execute(
        """
        SELECT date, ticker, close, adj_close
        FROM raw_ohlcv
        ORDER BY ticker, date
        """
    ).fetchdf()

    if df.empty:
        return 0

    df["date"] = pd.to_datetime(df["date"]).dt.date
    df = df.sort_values(["ticker", "date"])

    # Compute daily log returns per ticker from adj_close
    df["log_ret"] = df.groupby("ticker")["adj_close"].transform(
        lambda s: np.log(s / s.shift(1))
    )

    ann_factor = math.sqrt(TRADING_DAYS_PER_YEAR) * 100.0
    df["realized_vol_10d"] = df.groupby("ticker")["log_ret"].transform(
        lambda s: s.rolling(10).std() * ann_factor
    )
    df["realized_vol_20d"] = df.groupby("ticker")["log_ret"].transform(
        lambda s: s.rolling(20).std() * ann_factor
    )

    # Extract SPY 20d realized vol and ^VIX close by date
    spy_vol = (
        df[df["ticker"] == BENCHMARK_TICKER][["date", "realized_vol_20d"]]
        .rename(columns={"realized_vol_20d": "spy_realized_vol_20d"})
    )
    vix = (
        df[df["ticker"] == VOLATILITY_INDEX_TICKER][["date", "close"]]
        .rename(columns={"close": "vix_close"})
    )

    sectors = df[df["ticker"].isin(SECTOR_ETFS.keys())][
        ["date", "ticker", "realized_vol_10d", "realized_vol_20d"]
    ].copy()

    sectors = sectors.merge(spy_vol, on="date", how="left")
    sectors = sectors.merge(vix, on="date", how="left")

    sectors["rel_vol_to_spy"] = (
        sectors["realized_vol_20d"] / sectors["spy_realized_vol_20d"]
    )
    sectors["vol_spread_vix"] = (
        sectors["vix_close"] - sectors["realized_vol_20d"]
    )

    metrics = sectors.dropna(subset=["realized_vol_20d"]).copy()
    if metrics.empty:
        return 0

    conn.register("incoming_vol_metrics", metrics)
    conn.execute(
        """
        INSERT OR REPLACE INTO volatility_metrics
        SELECT
            CAST(date AS DATE),
            CAST(ticker AS VARCHAR),
            CAST(realized_vol_10d AS DOUBLE),
            CAST(realized_vol_20d AS DOUBLE),
            CAST(spy_realized_vol_20d AS DOUBLE),
            CAST(rel_vol_to_spy AS DOUBLE),
            CAST(vix_close AS DOUBLE),
            CAST(vol_spread_vix AS DOUBLE),
            CURRENT_TIMESTAMP
        FROM incoming_vol_metrics
        """
    )
    conn.unregister("incoming_vol_metrics")
    return len(metrics)

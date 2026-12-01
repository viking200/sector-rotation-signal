"""Rolling 10d/20d realized volatility, volVsSpy ratio, and VIX - realized spread."""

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
    """Compute realized_vol_10d, realized_vol_20d, vol_vs_spy, vix, vol_spread."""
    etf_df = conn.execute(
        """
        SELECT date, ticker, adj_close
        FROM silver_etf_ohlcv
        ORDER BY ticker, date
        """
    ).fetchdf()

    vix_df = conn.execute(
        """
        SELECT date, close AS vix
        FROM silver_index_prices
        WHERE ticker = ?
        ORDER BY date
        """,
        [VOLATILITY_INDEX_TICKER],
    ).fetchdf()

    if etf_df.empty:
        return 0

    etf_df["date"] = pd.to_datetime(etf_df["date"]).dt.date
    etf_df = etf_df.sort_values(["ticker", "date"])

    etf_df["log_ret"] = etf_df.groupby("ticker")["adj_close"].transform(
        lambda s: np.log(s / s.shift(1))
    )

    ann_factor = math.sqrt(TRADING_DAYS_PER_YEAR) * 100.0
    etf_df["realized_vol_10d"] = etf_df.groupby("ticker")["log_ret"].transform(
        lambda s: s.rolling(10).std() * ann_factor
    )
    etf_df["realized_vol_20d"] = etf_df.groupby("ticker")["log_ret"].transform(
        lambda s: s.rolling(20).std() * ann_factor
    )

    spy_vol = (
        etf_df[etf_df["ticker"] == BENCHMARK_TICKER][["date", "realized_vol_20d"]]
        .rename(columns={"realized_vol_20d": "spy_realized_vol_20d"})
    )

    if not vix_df.empty:
        vix_df["date"] = pd.to_datetime(vix_df["date"]).dt.date

    sectors = etf_df[etf_df["ticker"].isin(SECTOR_ETFS.keys())][
        ["date", "ticker", "realized_vol_10d", "realized_vol_20d"]
    ].copy()

    sectors = sectors.merge(spy_vol, on="date", how="left")
    if not vix_df.empty:
        sectors = sectors.merge(vix_df, on="date", how="left")
    else:
        sectors["vix"] = pd.NA

    sectors["vol_vs_spy"] = sectors["realized_vol_20d"] / sectors["spy_realized_vol_20d"]
    sectors["vol_spread"] = sectors["vix"] - sectors["realized_vol_20d"]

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
            CAST(vol_vs_spy AS DOUBLE),
            CAST(vix AS DOUBLE),
            CAST(vol_spread AS DOUBLE),
            CURRENT_TIMESTAMP
        FROM incoming_vol_metrics
        """
    )
    conn.unregister("incoming_vol_metrics")
    return len(metrics)

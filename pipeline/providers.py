"""Swappable market data provider interface and implementations."""

from __future__ import annotations

import logging
from typing import Protocol, runtime_checkable

import pandas as pd
import yfinance as yf

logger = logging.getLogger(__name__)

NORMALIZED_COLUMNS = [
    "date",
    "ticker",
    "open",
    "high",
    "low",
    "close",
    "adj_close",
    "volume",
]


@runtime_checkable
class PriceProvider(Protocol):
    """Abstract interface for fetching daily OHLCV market data."""

    def fetch_prices(
        self, tickers: list[str], start: str, end: str
    ) -> pd.DataFrame:
        """Fetch daily OHLCV data for tickers in [start, end).

        Returns a DataFrame with columns:
        date, ticker, open, high, low, close, adj_close, volume
        """
        ...


class YFinanceProvider:
    """Daily EOD market data provider backed by Yahoo Finance (yfinance)."""

    def fetch_prices(
        self, tickers: list[str], start: str, end: str
    ) -> pd.DataFrame:
        frames: list[pd.DataFrame] = []

        for ticker in tickers:
            logger.info("Fetching %s from %s to %s via yfinance", ticker, start, end)
            df = yf.download(
                ticker,
                start=start,
                end=end,
                interval="1d",
                auto_adjust=False,
                progress=False,
                threads=False,
            )

            if df is None or df.empty:
                logger.warning("No data returned for %s", ticker)
                continue

            # Flatten MultiIndex columns if present (yfinance >= 0.2.40)
            if isinstance(df.columns, pd.MultiIndex):
                df.columns = df.columns.get_level_values(0)

            df = df.reset_index()
            df = df.rename(
                columns={
                    "Date": "date",
                    "Open": "open",
                    "High": "high",
                    "Low": "low",
                    "Close": "close",
                    "Adj Close": "adj_close",
                    "Volume": "volume",
                }
            )
            df["ticker"] = ticker

            if "adj_close" not in df.columns:
                df["adj_close"] = df["close"]

            df["date"] = pd.to_datetime(df["date"]).dt.date
            frames.append(df[NORMALIZED_COLUMNS])

        if not frames:
            return pd.DataFrame(columns=NORMALIZED_COLUMNS)

        return pd.concat(frames, ignore_index=True)


def get_provider(name: str = "yfinance") -> PriceProvider:
    """Factory to select a market data provider by name."""
    providers: dict[str, type[PriceProvider]] = {
        "yfinance": YFinanceProvider,
    }
    key = name.lower()
    if key not in providers:
        available = ", ".join(sorted(providers))
        raise ValueError(f"Unknown provider '{name}'. Available: {available}")
    return providers[key]()

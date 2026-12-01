"""Swappable market data provider interface and implementations."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Protocol, runtime_checkable

import pandas as pd
import yfinance as yf

from pipeline.config import VOLATILITY_INDEX_TICKER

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
    "source",
    "ingested_at",
]


@runtime_checkable
class PriceProvider(Protocol):
    """Abstract interface for fetching daily EOD OHLCV market data."""

    source_name: str

    def fetch_prices(
        self, tickers: list[str], start: str, end: str
    ) -> pd.DataFrame:
        """Fetch daily EOD OHLCV data for tickers in [start, end).

        Returns a DataFrame with columns:
        date, ticker, open, high, low, close, adj_close, volume, source, ingested_at
        """
        ...


class YFinanceProvider:
    """Daily EOD market data provider backed by Yahoo Finance (yfinance)."""

    source_name = "yfinance"

    def fetch_prices(
        self, tickers: list[str], start: str, end: str
    ) -> pd.DataFrame:
        frames: list[pd.DataFrame] = []
        ingested_at = datetime.now(timezone.utc).replace(tzinfo=None)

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

            # Flatten MultiIndex columns if present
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

            # ^VIX carries no meaningful volume; normalize 0/missing to pandas Int64 <NA>
            df["volume"] = pd.to_numeric(df["volume"], errors="coerce").astype("Int64")
            if ticker == VOLATILITY_INDEX_TICKER:
                df["volume"] = pd.NA

            df["date"] = pd.to_datetime(df["date"]).dt.date
            df["source"] = self.source_name
            df["ingested_at"] = ingested_at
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

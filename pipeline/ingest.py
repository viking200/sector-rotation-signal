"""Market data ingestion entrypoint using the PriceProvider abstraction."""

from __future__ import annotations

import pandas as pd

from pipeline.providers import PriceProvider


def ingest_prices(
    provider: PriceProvider,
    tickers: list[str],
    start: str,
    end: str,
) -> pd.DataFrame:
    """Fetch raw daily OHLCV prices for the configured ticker universe."""
    return provider.fetch_prices(tickers=tickers, start=start, end=end)

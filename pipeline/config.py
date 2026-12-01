"""Configuration constants for the Sector Rotation data pipeline."""

from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
RAW_PARQUET_DIR = DATA_DIR / "raw"
DUCKDB_PATH = DATA_DIR / "market.duckdb"

# 11 GICS Sector SPDR ETFs
SECTOR_ETFS: dict[str, str] = {
    "XLK": "Technology",
    "XLV": "Healthcare",
    "XLF": "Financials",
    "XLE": "Energy",
    "XLY": "Consumer Discretionary",
    "XLP": "Consumer Staples",
    "XLI": "Industrials",
    "XLB": "Materials",
    "XLU": "Utilities",
    "XLRE": "Real Estate",
    "XLC": "Communication Services",
}

BENCHMARK_TICKER = "SPY"
VOLATILITY_INDEX_TICKER = "^VIX"

ALL_TICKERS: list[str] = [
    *SECTOR_ETFS.keys(),
    BENCHMARK_TICKER,
    VOLATILITY_INDEX_TICKER,
]

DEFAULT_BACKFILL_START = "2019-01-01"
TRADING_DAYS_PER_YEAR = 252

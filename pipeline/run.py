"""CLI entrypoint for the Sector Rotation Phase 2 data pipeline."""

from __future__ import annotations

import argparse
import logging
from datetime import date, timedelta

from pipeline.config import ALL_TICKERS, DEFAULT_BACKFILL_START
from pipeline.ingest import ingest_prices
from pipeline.providers import get_provider
from pipeline.storage import (
    get_connection,
    get_max_date,
    init_schema,
    upsert_ohlcv,
    write_parquet_snapshots,
)
from pipeline.validate import validate_ohlcv
from pipeline.volatility import compute_and_store_volatility

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("pipeline.run")


def run_pipeline(
    mode: str = "incremental",
    start_date: str = DEFAULT_BACKFILL_START,
    provider_name: str = "yfinance",
) -> None:
    """Execute ingest -> validate -> Parquet/DuckDB store -> volatility metrics."""
    conn = get_connection()
    try:
        init_schema(conn)

        today = date.today()
        # yfinance `end` is exclusive, so add 1 day to include today if market closed
        end_str = (today + timedelta(days=1)).isoformat()

        if mode == "backfill":
            fetch_from = start_date
        else:
            last_date = get_max_date(conn)
            if last_date is None:
                logger.info("Database is empty; running initial backfill from %s", start_date)
                fetch_from = start_date
            else:
                fetch_from = (last_date + timedelta(days=1)).isoformat()

        if fetch_from >= end_str:
            logger.info("Database already up to date (last date: %s).", get_max_date(conn))
            return

        provider = get_provider(provider_name)
        raw_df = ingest_prices(provider, ALL_TICKERS, start=fetch_from, end=end_str)

        if raw_df.empty:
            logger.info("No new trading days returned for %s .. %s.", fetch_from, end_str)
            return

        clean_df, report = validate_ohlcv(raw_df)
        for warn in report.warnings:
            logger.warning("Validation warning: %s", warn)

        if not report.is_valid:
            raise RuntimeError(f"Validation failed: {'; '.join(report.errors)}")

        parquet_paths = write_parquet_snapshots(clean_df)
        rows_upserted = upsert_ohlcv(conn, clean_df)
        vol_rows = compute_and_store_volatility(conn)

        logger.info(
            "Pipeline complete: %d OHLCV rows upserted, %d Parquet files updated, %d volatility metric rows stored.",
            rows_upserted,
            len(parquet_paths),
            vol_rows,
        )
    finally:
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Sector Rotation Phase 2 Data Pipeline")
    parser.add_argument(
        "--mode",
        choices=["incremental", "backfill"],
        default="incremental",
        help="Run incremental update or full backfill (default: incremental).",
    )
    parser.add_argument(
        "--start",
        default=DEFAULT_BACKFILL_START,
        help=f"Backfill start date YYYY-MM-DD (default: {DEFAULT_BACKFILL_START}).",
    )
    parser.add_argument(
        "--provider",
        default="yfinance",
        help="Market data provider name (default: yfinance).",
    )
    args = parser.parse_args()
    run_pipeline(mode=args.mode, start_date=args.start, provider_name=args.provider)


if __name__ == "__main__":
    main()

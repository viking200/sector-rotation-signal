"""CLI entrypoint for the Sector Rotation Phase 2 data pipeline."""

from __future__ import annotations

import argparse
import logging
import uuid
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import duckdb
import pandas as pd

from pipeline.config import (
    ALL_TICKERS,
    DEFAULT_BACKFILL_START,
    DUCKDB_PATH,
    RAW_PARQUET_DIR,
)
from pipeline.ingest import ingest_prices
from pipeline.providers import PriceProvider, get_provider
from pipeline.storage import (
    append_bronze_ohlcv,
    append_bronze_parquet,
    get_connection,
    get_max_dates_by_ticker,
    get_spy_calendar,
    init_schema,
    log_pipeline_run,
    upsert_silver,
)
from pipeline.validate import validate_ohlcv
from pipeline.volatility import compute_and_store_volatility

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("pipeline.run")

INCREMENTAL_OVERLAP_DAYS = 5


def _plan_fetch_batches(
    mode: str,
    start_date: str,
    end_date: date,
    max_dates: dict[str, date],
) -> dict[date, list[str]]:
    """Group tickers by fetch_from date, applying a 5-day overlap in incremental mode."""
    batches: dict[date, list[str]] = defaultdict(list)
    backfill_start = date.fromisoformat(start_date)

    for ticker in ALL_TICKERS:
        if mode == "backfill" or ticker not in max_dates:
            fetch_from = backfill_start
        else:
            # Re-pull last ~5 calendar days so late corrections get picked up
            fetch_from = max(
                backfill_start,
                max_dates[ticker] - timedelta(days=INCREMENTAL_OVERLAP_DAYS),
            )

        if fetch_from <= end_date:
            batches[fetch_from].append(ticker)

    return dict(batches)


def run_pipeline(
    mode: str = "incremental",
    start_date: str = DEFAULT_BACKFILL_START,
    provider_name: str = "yfinance",
    *,
    conn: duckdb.DuckDBPyConnection | None = None,
    provider: PriceProvider | None = None,
    raw_dir: Path | None = RAW_PARQUET_DIR,
) -> dict[str, int | str]:
    """Execute ingest -> Bronze (append) -> validate -> Silver (upsert) -> volatility + run log."""
    owns_conn = conn is None
    if conn is None:
        conn = get_connection(DUCKDB_PATH)

    run_id = uuid.uuid4().hex[:12]
    started_at = datetime.now(timezone.utc).replace(tzinfo=None)
    rows_fetched = 0
    etf_upserted = 0
    idx_upserted = 0
    vol_stored = 0
    earliest_fetch: date | None = None
    today = date.today()
    # yfinance end is exclusive; +1 day includes today
    end_exclusive = today + timedelta(days=1)

    try:
        init_schema(conn)

        max_dates = get_max_dates_by_ticker(conn)
        batches = _plan_fetch_batches(mode, start_date, today, max_dates)
        if not batches:
            log_pipeline_run(
                conn,
                run_id=run_id,
                started_at=started_at,
                finished_at=datetime.now(timezone.utc).replace(tzinfo=None),
                mode=mode,
                provider=provider_name,
                fetch_from=None,
                fetch_end=today,
                rows_fetched=0,
                etf_rows_upserted=0,
                index_rows_upserted=0,
                vol_rows_stored=0,
                status="noop",
            )
            return {"status": "noop", "rows_fetched": 0}

        earliest_fetch = min(batches.keys())
        active_provider = provider or get_provider(provider_name)
        effective_provider_name = getattr(active_provider, "source_name", provider_name)

        frames: list[pd.DataFrame] = []
        for batch_start, tickers in sorted(batches.items()):
            df_part = ingest_prices(
                active_provider,
                tickers,
                start=batch_start.isoformat(),
                end=end_exclusive.isoformat(),
            )
            if not df_part.empty:
                frames.append(df_part)

        if not frames:
            log_pipeline_run(
                conn,
                run_id=run_id,
                started_at=started_at,
                finished_at=datetime.now(timezone.utc).replace(tzinfo=None),
                mode=mode,
                provider=effective_provider_name,
                fetch_from=earliest_fetch,
                fetch_end=today,
                rows_fetched=0,
                etf_rows_upserted=0,
                index_rows_upserted=0,
                vol_rows_stored=0,
                status="empty",
            )
            return {"status": "empty", "rows_fetched": 0}

        raw_df = pd.concat(frames, ignore_index=True)
        rows_fetched = len(raw_df)

        # Bronze: always append-only before validation so audit trail preserves raw fetches
        append_bronze_ohlcv(conn, raw_df)
        if raw_dir is not None:
            append_bronze_parquet(raw_df, raw_dir=raw_dir)

        spy_cal = get_spy_calendar(conn)
        clean_df, report = validate_ohlcv(raw_df, spy_calendar=spy_cal)
        for warn in report.warnings:
            logger.warning("Validation warning: %s", warn)

        if not report.is_valid:
            raise RuntimeError(f"Validation failed: {'; '.join(report.errors)}")

        etf_upserted, idx_upserted = upsert_silver(conn, clean_df)
        vol_stored = compute_and_store_volatility(conn)

        log_pipeline_run(
            conn,
            run_id=run_id,
            started_at=started_at,
            finished_at=datetime.now(timezone.utc).replace(tzinfo=None),
            mode=mode,
            provider=effective_provider_name,
            fetch_from=earliest_fetch,
            fetch_end=today,
            rows_fetched=rows_fetched,
            etf_rows_upserted=etf_upserted,
            index_rows_upserted=idx_upserted,
            vol_rows_stored=vol_stored,
            status="success",
        )

        logger.info(
            "Pipeline run %s complete: %d Bronze appended, %d ETF Silver upserted, %d Index Silver upserted, %d vol rows stored.",
            run_id,
            rows_fetched,
            etf_upserted,
            idx_upserted,
            vol_stored,
        )
        return {
            "status": "success",
            "run_id": run_id,
            "rows_fetched": rows_fetched,
            "etf_rows_upserted": etf_upserted,
            "index_rows_upserted": idx_upserted,
            "vol_rows_stored": vol_stored,
        }
    except Exception as exc:
        log_pipeline_run(
            conn,
            run_id=run_id,
            started_at=started_at,
            finished_at=datetime.now(timezone.utc).replace(tzinfo=None),
            mode=mode,
            provider=provider_name,
            fetch_from=earliest_fetch,
            fetch_end=today,
            rows_fetched=rows_fetched,
            etf_rows_upserted=etf_upserted,
            index_rows_upserted=idx_upserted,
            vol_rows_stored=vol_stored,
            status="failed",
            error_message=str(exc),
        )
        raise
    finally:
        if owns_conn:
            conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Sector Rotation Phase 2 Data Pipeline")
    parser.add_argument(
        "--mode",
        choices=["incremental", "backfill"],
        default="incremental",
        help="Run incremental update with 5-day overlap or full backfill.",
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

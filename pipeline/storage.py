"""Local analytical storage: append-only Bronze (Parquet + DuckDB) & Silver DuckDB."""

from __future__ import annotations

from datetime import date, datetime
from pathlib import Path

import duckdb
import pandas as pd

from pipeline.config import (
    BENCHMARK_TICKER,
    DUCKDB_PATH,
    RAW_PARQUET_DIR,
    VOLATILITY_INDEX_TICKER,
)


def _safe_ticker_filename(ticker: str) -> str:
    return ticker.replace("^", "INDEX_").replace("/", "_")


def get_connection(db_path: Path = DUCKDB_PATH) -> duckdb.DuckDBPyConnection:
    """Open (or create) the local DuckDB database connection."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return duckdb.connect(str(db_path))


def init_schema(conn: duckdb.DuckDBPyConnection) -> None:
    """Initialize Bronze, Silver, volatility metrics, and pipeline_runs tables."""
    # Append-only Bronze raw table (keeps audit trail of source & ingested_at)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS bronze_ohlcv (
            date        DATE NOT NULL,
            ticker      VARCHAR NOT NULL,
            open        DOUBLE,
            high        DOUBLE,
            low         DOUBLE,
            close       DOUBLE NOT NULL,
            adj_close   DOUBLE NOT NULL,
            volume      BIGINT,
            source      VARCHAR NOT NULL,
            ingested_at TIMESTAMP NOT NULL
        );
        """
    )

    # Silver ETF table (tradeable ETFs with real volume)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS silver_etf_ohlcv (
            date       DATE NOT NULL,
            ticker     VARCHAR NOT NULL,
            open       DOUBLE,
            high       DOUBLE,
            low        DOUBLE,
            close      DOUBLE NOT NULL,
            adj_close  DOUBLE NOT NULL,
            volume     BIGINT NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (date, ticker)
        );
        """
    )

    # Silver Index table (indices like ^VIX with no volume)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS silver_index_prices (
            date       DATE NOT NULL,
            ticker     VARCHAR NOT NULL,
            open       DOUBLE,
            high       DOUBLE,
            low        DOUBLE,
            close      DOUBLE NOT NULL,
            adj_close  DOUBLE NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (date, ticker)
        );
        """
    )

    # Volatility metrics (aligned with frontend VolatilityDataPoint)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS volatility_metrics (
            date                 DATE NOT NULL,
            ticker               VARCHAR NOT NULL,
            realized_vol_10d     DOUBLE,
            realized_vol_20d     DOUBLE,
            spy_realized_vol_20d DOUBLE,
            vol_vs_spy           DOUBLE,
            vix                  DOUBLE,
            vol_spread           DOUBLE,
            computed_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (date, ticker)
        );
        """
    )

    # Execution audit log
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS pipeline_runs (
            run_id              VARCHAR PRIMARY KEY,
            started_at          TIMESTAMP NOT NULL,
            finished_at         TIMESTAMP,
            mode                VARCHAR NOT NULL,
            provider            VARCHAR NOT NULL,
            fetch_from          DATE,
            fetch_end           DATE,
            rows_fetched        BIGINT DEFAULT 0,
            etf_rows_upserted   BIGINT DEFAULT 0,
            index_rows_upserted BIGINT DEFAULT 0,
            vol_rows_stored     BIGINT DEFAULT 0,
            status              VARCHAR NOT NULL,
            error_message       VARCHAR
        );
        """
    )


def get_max_dates_by_ticker(conn: duckdb.DuckDBPyConnection) -> dict[str, date]:
    """Return the latest stored trading date per ticker across Silver tables."""
    rows = conn.execute(
        """
        SELECT ticker, MAX(date) FROM silver_etf_ohlcv GROUP BY ticker
        UNION ALL
        SELECT ticker, MAX(date) FROM silver_index_prices GROUP BY ticker
        """
    ).fetchall()
    return {str(t): d for t, d in rows if d is not None}


def get_spy_calendar(conn: duckdb.DuckDBPyConnection) -> set[date]:
    """Return all known SPY trading dates stored in Silver."""
    rows = conn.execute(
        "SELECT date FROM silver_etf_ohlcv WHERE ticker = ?",
        [BENCHMARK_TICKER],
    ).fetchall()
    return {r[0] for r in rows}


def append_bronze_ohlcv(conn: duckdb.DuckDBPyConnection, df: pd.DataFrame) -> int:
    """Append raw provider records into append-only Bronze table."""
    if df.empty:
        return 0

    conn.register("incoming_bronze", df)
    conn.execute(
        """
        INSERT INTO bronze_ohlcv
        SELECT
            CAST(date AS DATE),
            CAST(ticker AS VARCHAR),
            CAST(open AS DOUBLE),
            CAST(high AS DOUBLE),
            CAST(low AS DOUBLE),
            CAST(close AS DOUBLE),
            CAST(adj_close AS DOUBLE),
            CAST(volume AS BIGINT),
            CAST(source AS VARCHAR),
            CAST(ingested_at AS TIMESTAMP)
        FROM incoming_bronze
        """
    )
    conn.unregister("incoming_bronze")
    return len(df)


def append_bronze_parquet(
    df: pd.DataFrame, raw_dir: Path = RAW_PARQUET_DIR
) -> list[Path]:
    """Append raw records to per-ticker Bronze Parquet snapshots (1 file per ticker)."""
    if df.empty:
        return []

    raw_dir.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []

    for ticker, group in df.groupby("ticker"):
        path = raw_dir / f"{_safe_ticker_filename(str(ticker))}.parquet"
        new_part = group.copy()
        if path.exists():
            existing = pd.read_parquet(path)
            combined = pd.concat([existing, new_part], ignore_index=True)
        else:
            combined = new_part

        combined = combined.sort_values(["date", "ingested_at"]).reset_index(drop=True)
        combined.to_parquet(path, index=False)
        written.append(path)

    return written


def upsert_silver(
    conn: duckdb.DuckDBPyConnection, df: pd.DataFrame
) -> tuple[int, int]:
    """Upsert validated data into separate ETF and Index Silver tables."""
    if df.empty:
        return 0, 0

    etf_df = df[df["ticker"] != VOLATILITY_INDEX_TICKER].copy()
    idx_df = df[df["ticker"] == VOLATILITY_INDEX_TICKER].copy()

    etf_count = 0
    if not etf_df.empty:
        conn.register("incoming_silver_etf", etf_df)
        conn.execute(
            """
            INSERT OR REPLACE INTO silver_etf_ohlcv
            SELECT
                CAST(date AS DATE),
                CAST(ticker AS VARCHAR),
                CAST(open AS DOUBLE),
                CAST(high AS DOUBLE),
                CAST(low AS DOUBLE),
                CAST(close AS DOUBLE),
                CAST(adj_close AS DOUBLE),
                CAST(volume AS BIGINT),
                CURRENT_TIMESTAMP
            FROM incoming_silver_etf
            """
        )
        conn.unregister("incoming_silver_etf")
        etf_count = len(etf_df)

    idx_count = 0
    if not idx_df.empty:
        conn.register("incoming_silver_idx", idx_df)
        conn.execute(
            """
            INSERT OR REPLACE INTO silver_index_prices
            SELECT
                CAST(date AS DATE),
                CAST(ticker AS VARCHAR),
                CAST(open AS DOUBLE),
                CAST(high AS DOUBLE),
                CAST(low AS DOUBLE),
                CAST(close AS DOUBLE),
                CAST(adj_close AS DOUBLE),
                CURRENT_TIMESTAMP
            FROM incoming_silver_idx
            """
        )
        conn.unregister("incoming_silver_idx")
        idx_count = len(idx_df)

    return etf_count, idx_count


def log_pipeline_run(
    conn: duckdb.DuckDBPyConnection,
    *,
    run_id: str,
    started_at: datetime,
    finished_at: datetime,
    mode: str,
    provider: str,
    fetch_from: date | None,
    fetch_end: date | None,
    rows_fetched: int,
    etf_rows_upserted: int,
    index_rows_upserted: int,
    vol_rows_stored: int,
    status: str,
    error_message: str | None = None,
) -> None:
    """Record a pipeline execution entry in pipeline_runs."""
    conn.execute(
        """
        INSERT OR REPLACE INTO pipeline_runs
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            run_id,
            started_at,
            finished_at,
            mode,
            provider,
            fetch_from,
            fetch_end,
            rows_fetched,
            etf_rows_upserted,
            index_rows_upserted,
            vol_rows_stored,
            status,
            error_message,
        ],
    )

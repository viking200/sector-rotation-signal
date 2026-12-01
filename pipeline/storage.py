"""Local analytical storage using Parquet snapshots and DuckDB."""

from __future__ import annotations

from datetime import date
from pathlib import Path

import duckdb
import pandas as pd

from pipeline.config import DUCKDB_PATH, RAW_PARQUET_DIR


def _safe_ticker_filename(ticker: str) -> str:
    return ticker.replace("^", "INDEX_").replace("/", "_")


def get_connection(db_path: Path = DUCKDB_PATH) -> duckdb.DuckDBPyConnection:
    """Open (or create) the local DuckDB database connection."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return duckdb.connect(str(db_path))


def init_schema(conn: duckdb.DuckDBPyConnection) -> None:
    """Initialize DuckDB tables if they do not exist."""
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS raw_ohlcv (
            date        DATE NOT NULL,
            ticker      VARCHAR NOT NULL,
            open        DOUBLE,
            high        DOUBLE,
            low         DOUBLE,
            close       DOUBLE NOT NULL,
            adj_close   DOUBLE NOT NULL,
            volume      BIGINT NOT NULL,
            ingested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (date, ticker)
        );
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS volatility_metrics (
            date                 DATE NOT NULL,
            ticker               VARCHAR NOT NULL,
            realized_vol_10d     DOUBLE,
            realized_vol_20d     DOUBLE,
            spy_realized_vol_20d DOUBLE,
            rel_vol_to_spy       DOUBLE,
            vix_close            DOUBLE,
            vol_spread_vix       DOUBLE,
            computed_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (date, ticker)
        );
        """
    )


def get_max_date(conn: duckdb.DuckDBPyConnection) -> date | None:
    """Return the most recent trading date stored in raw_ohlcv, or None."""
    rows = conn.execute("SELECT MAX(date) FROM raw_ohlcv").fetchall()
    return rows[0][0] if rows and rows[0][0] is not None else None


def upsert_ohlcv(conn: duckdb.DuckDBPyConnection, df: pd.DataFrame) -> int:
    """Idempotently upsert OHLCV rows into DuckDB using INSERT OR REPLACE."""
    if df.empty:
        return 0

    conn.register("incoming_ohlcv", df)
    conn.execute(
        """
        INSERT OR REPLACE INTO raw_ohlcv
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
        FROM incoming_ohlcv
        """
    )
    conn.unregister("incoming_ohlcv")
    return len(df)


def write_parquet_snapshots(
    df: pd.DataFrame, raw_dir: Path = RAW_PARQUET_DIR
) -> list[Path]:
    """Write portable per-ticker Parquet snapshots, merging with existing data."""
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
            combined = combined.drop_duplicates(subset=["date", "ticker"], keep="last")
        else:
            combined = new_part

        combined = combined.sort_values("date").reset_index(drop=True)
        combined.to_parquet(path, index=False)
        written.append(path)

    return written

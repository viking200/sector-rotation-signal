"""Unit tests for the Sector Rotation Phase 2 data pipeline."""

from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import pytest

from pipeline.providers import NORMALIZED_COLUMNS, PriceProvider, get_provider
from pipeline.storage import (
    get_max_date,
    init_schema,
    upsert_ohlcv,
    write_parquet_snapshots,
)
from pipeline.validate import validate_ohlcv
from pipeline.volatility import compute_and_store_volatility


def _make_sample_ohlcv(days: int = 30) -> pd.DataFrame:
    """Create synthetic OHLCV rows for XLK, SPY, and ^VIX."""
    start = date(2024, 1, 2)
    rows = []
    rng = np.random.default_rng(42)

    for i in range(days):
        d = start + timedelta(days=i)
        for ticker, base, vol in [("XLK", 200.0, 5_000_000), ("SPY", 470.0, 50_000_000)]:
            price = base * (1.0 + 0.01 * np.sin(i / 3.0) + rng.normal(0, 0.005))
            rows.append(
                {
                    "date": d,
                    "ticker": ticker,
                    "open": price * 0.995,
                    "high": price * 1.005,
                    "low": price * 0.99,
                    "close": price,
                    "adj_close": price,
                    "volume": vol,
                }
            )
        rows.append(
            {
                "date": d,
                "ticker": "^VIX",
                "open": 14.0,
                "high": 15.0,
                "low": 13.5,
                "close": 14.5 + 0.2 * np.cos(i),
                "adj_close": 14.5 + 0.2 * np.cos(i),
                "volume": 0,
            }
        )
    return pd.DataFrame(rows, columns=NORMALIZED_COLUMNS)


def test_provider_factory():
    provider = get_provider("yfinance")
    assert isinstance(provider, PriceProvider)

    with pytest.raises(ValueError, match="Unknown provider"):
        get_provider("unknown_source")


def test_validate_ohlcv_cleans_nulls_and_duplicates():
    df = _make_sample_ohlcv(days=5)
    # Add a duplicate with updated close and a null row
    dup = df.iloc[[0]].copy()
    dup["close"] = 999.0
    dup["adj_close"] = 999.0
    bad_null = df.iloc[[1]].copy()
    bad_null["close"] = None

    combined = pd.concat([df, dup, bad_null], ignore_index=True)
    clean, report = validate_ohlcv(combined)

    assert report.is_valid
    assert report.dropped_nulls == 1
    assert report.duplicates_removed == 1
    # Updated duplicate value should be kept
    xlk_first = clean[(clean["ticker"] == "XLK") & (clean["date"] == date(2024, 1, 2))]
    assert xlk_first["close"].iloc[0] == 999.0


def test_validate_ohlcv_rejects_non_positive_prices():
    df = _make_sample_ohlcv(days=3)
    df.loc[0, "close"] = -10.0

    _, report = validate_ohlcv(df)
    assert not report.is_valid
    assert any("non-positive" in e for e in report.errors)


def test_storage_insert_or_replace_and_parquet(tmp_path: Path):
    db_path = tmp_path / "test.duckdb"
    raw_dir = tmp_path / "raw"

    conn = duckdb.connect(str(db_path))
    init_schema(conn)

    df = _make_sample_ohlcv(days=5)
    write_parquet_snapshots(df, raw_dir=raw_dir)
    upsert_ohlcv(conn, df)

    assert get_max_date(conn) == date(2024, 1, 6)
    assert (raw_dir / "XLK.parquet").exists()
    assert (raw_dir / "INDEX_VIX.parquet").exists()

    # Simulate late correction on 2024-01-02 for XLK
    correction = df[(df["ticker"] == "XLK") & (df["date"] == date(2024, 1, 2))].copy()
    correction["adj_close"] = 250.0
    upsert_ohlcv(conn, correction)
    write_parquet_snapshots(correction, raw_dir=raw_dir)

    updated = conn.execute(
        "SELECT adj_close FROM raw_ohlcv WHERE ticker='XLK' AND date='2024-01-02'"
    ).fetchone()
    assert updated is not None and updated[0] == 250.0

    # Ensure total row count did not increase after upsert
    total = conn.execute("SELECT COUNT(*) FROM raw_ohlcv").fetchone()[0]
    assert total == len(df)
    conn.close()


def test_compute_and_store_volatility(tmp_path: Path):
    db_path = tmp_path / "vol.duckdb"
    conn = duckdb.connect(str(db_path))
    init_schema(conn)

    df = _make_sample_ohlcv(days=30)
    upsert_ohlcv(conn, df)

    vol_rows = compute_and_store_volatility(conn)
    assert vol_rows > 0

    sample = conn.execute(
        """
        SELECT realized_vol_10d, realized_vol_20d, spy_realized_vol_20d,
               rel_vol_to_spy, vix_close, vol_spread_vix
        FROM volatility_metrics
        WHERE ticker = 'XLK'
        ORDER BY date DESC
        LIMIT 1
        """
    ).fetchone()

    assert sample is not None
    assert all(val is not None for val in sample)
    assert sample[1] > 0  # realized_vol_20d
    assert sample[3] > 0  # rel_vol_to_spy
    conn.close()

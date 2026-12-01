"""Data validation and quality checks for ingested OHLCV records."""

from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd

from pipeline.config import VOLATILITY_INDEX_TICKER
from pipeline.providers import NORMALIZED_COLUMNS


@dataclass
class ValidationReport:
    """Summary of validation checks and any warnings or errors."""

    rows_in: int = 0
    rows_out: int = 0
    dropped_nulls: int = 0
    duplicates_removed: int = 0
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def is_valid(self) -> bool:
        return len(self.errors) == 0


def validate_ohlcv(df: pd.DataFrame) -> tuple[pd.DataFrame, ValidationReport]:
    """Validate and clean raw OHLCV data before storage."""
    report = ValidationReport(rows_in=len(df))

    missing_cols = [c for c in NORMALIZED_COLUMNS if c not in df.columns]
    if missing_cols:
        report.errors.append(f"Missing required columns: {missing_cols}")
        return df, report

    if df.empty:
        report.warnings.append("Input DataFrame is empty.")
        return df.copy(), report

    clean = df[NORMALIZED_COLUMNS].copy()
    clean["date"] = pd.to_datetime(clean["date"]).dt.date
    for col in ("open", "high", "low", "close", "adj_close"):
        clean[col] = pd.to_numeric(clean[col], errors="coerce")
    clean["volume"] = pd.to_numeric(clean["volume"], errors="coerce")

    # Drop rows missing essential price/volume fields
    before_nulls = len(clean)
    clean = clean.dropna(subset=["date", "ticker", "close", "adj_close", "volume"])
    report.dropped_nulls = before_nulls - len(clean)

    clean["volume"] = clean["volume"].astype("int64")

    # Positivity checks
    bad_prices = clean[(clean["close"] <= 0) | (clean["adj_close"] <= 0)]
    if not bad_prices.empty:
        report.errors.append(
            f"Found {len(bad_prices)} rows with non-positive close/adj_close."
        )

    bad_volume = clean[clean["volume"] < 0]
    if not bad_volume.empty:
        report.errors.append(
            f"Found {len(bad_volume)} rows with negative volume."
        )

    zero_vol_etfs = clean[
        (clean["ticker"] != VOLATILITY_INDEX_TICKER) & (clean["volume"] == 0)
    ]
    if not zero_vol_etfs.empty:
        report.warnings.append(
            f"Found {len(zero_vol_etfs)} ETF rows with zero volume."
        )

    # Deduplicate (date, ticker) keeping latest
    before_dedup = len(clean)
    clean = clean.drop_duplicates(subset=["date", "ticker"], keep="last")
    report.duplicates_removed = before_dedup - len(clean)

    # Continuity warning: check for >5 calendar day gaps per ticker
    for ticker, group in clean.groupby("ticker"):
        dates = pd.to_datetime(group["date"]).sort_values()
        max_gap = dates.diff().dt.days.max()
        if pd.notna(max_gap) and max_gap > 5:
            report.warnings.append(
                f"{ticker}: max calendar gap of {int(max_gap)} days detected."
            )

    clean = clean.sort_values(["date", "ticker"]).reset_index(drop=True)
    report.rows_out = len(clean)
    return clean, report

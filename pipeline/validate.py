"""Data validation and quality checks for ingested OHLCV records."""

from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd

from pipeline.config import BENCHMARK_TICKER, VOLATILITY_INDEX_TICKER
from pipeline.providers import NORMALIZED_COLUMNS


@dataclass
class ValidationReport:
    """Summary of validation checks, outliers, and errors."""

    rows_in: int = 0
    rows_out: int = 0
    dropped_nulls: int = 0
    extreme_move_flags: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def is_valid(self) -> bool:
        return len(self.errors) == 0


def validate_ohlcv(
    df: pd.DataFrame,
    spy_calendar: set | None = None,
) -> tuple[pd.DataFrame, ValidationReport]:
    """Validate Bronze OHLCV records before promotion to Silver tables."""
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
    clean["volume"] = pd.to_numeric(clean["volume"], errors="coerce").astype("Int64")

    # Drop rows missing essential core price fields (volume may be null for indices)
    before_nulls = len(clean)
    clean = clean.dropna(subset=["date", "ticker", "close", "adj_close"])
    report.dropped_nulls = before_nulls - len(clean)

    # 1. No duplicate (date, ticker) keys
    dup_mask = clean.duplicated(subset=["date", "ticker"], keep=False)
    if dup_mask.any():
        dup_count = int(clean.duplicated(subset=["date", "ticker"]).sum())
        report.errors.append(
            f"Found {dup_count} duplicate (date, ticker) key(s) in batch."
        )

    # 2. Positive prices across OHLC & adj_close
    price_cols = ["open", "high", "low", "close", "adj_close"]
    for col in price_cols:
        non_null = clean[col].dropna()
        if (non_null <= 0).any():
            bad_cnt = int((non_null <= 0).sum())
            report.errors.append(f"Found {bad_cnt} rows with non-positive '{col}'.")

    # 3. High >= Low check
    hl = clean.dropna(subset=["high", "low"])
    bad_hl = hl[hl["high"] < hl["low"]]
    if not bad_hl.empty:
        report.errors.append(
            f"Found {len(bad_hl)} rows where high < low."
        )

    # 4. Non-negative volume (and non-null for tradeable ETFs; ^VIX volume is nullable)
    etf_rows = clean[clean["ticker"] != VOLATILITY_INDEX_TICKER]
    if etf_rows["volume"].isna().any():
        report.errors.append(
            f"Found {int(etf_rows['volume'].isna().sum())} ETF rows with null volume."
        )
    non_null_vol = clean["volume"].dropna()
    if (non_null_vol < 0).any():
        report.errors.append(
            f"Found {int((non_null_vol < 0).sum())} rows with negative volume."
        )

    # 5. Date gap comparison against SPY's trading calendar
    ref_dates = set(spy_calendar or [])
    spy_in_batch = set(clean[clean["ticker"] == BENCHMARK_TICKER]["date"].tolist())
    ref_dates |= spy_in_batch

    if ref_dates:
        for ticker, group in clean.groupby("ticker"):
            actual = set(group["date"].tolist())
            t_min = min(actual)
            t_max = max(actual)
            expected = {d for d in ref_dates if t_min <= d <= t_max}
            missing_vs_spy = sorted(expected - actual)
            if missing_vs_spy:
                report.warnings.append(
                    f"{ticker}: missing {len(missing_vs_spy)} trading day(s) vs SPY calendar "
                    f"(first: {missing_vs_spy[0]})."
                )

    # 6. Flag extreme daily moves exceeding ±15% on adj_close
    clean = clean.sort_values(["ticker", "date"]).reset_index(drop=True)
    returns = clean.groupby("ticker")["adj_close"].pct_change()
    extreme = clean[returns.abs() > 0.15]
    for idx, row in extreme.iterrows():
        pct = returns.loc[idx] * 100.0
        flag = f"{row['ticker']} on {row['date']}: {pct:+.2f}% daily move"
        report.extreme_move_flags.append(flag)
        report.warnings.append(f"Extreme move flag: {flag}")

    clean = clean.sort_values(["date", "ticker"]).reset_index(drop=True)
    report.rows_out = len(clean)
    return clean, report

"""Compute-on-request view of Silver data, cached on the latest pipeline run.

Reads DuckDB read-only and writes nothing. Phase 3 stays in fractions; the
conversion to percent happens here and only here (`_percent`).

The cache key is MAX(pipeline_runs.finished_at), so any logged run (including a
failed one) rebuilds it. A database change that logs no run needs a restart.
"""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass
from pathlib import Path

import duckdb
import pandas as pd

from pipeline import evaluate, features, regimes, rotation, schemas
from pipeline.features import SECTORS, VOLATILITY_COLUMNS

logger = logging.getLogger("pipeline.snapshot")

HISTORY_BARS = 120  # SPY trading days served for per-day series
DECIMALS = 4  # presentation rounding only

RETURN_FIELDS = {
    "daily": "ret_daily",
    "weekly": "ret_weekly",
    "monthly": "ret_monthly",
    "quarterly": "ret_quarterly",
    "ytd": "ret_ytd",
}


class SnapshotUnavailable(Exception):
    """No data can be served."""


@dataclass(frozen=True)
class Snapshot:
    sector_performance: list[schemas.SectorPerformance]
    relative_strength: list[schemas.SectorRelativeStrength]
    volume: list[schemas.VolumeDataPoint]
    volatility: list[schemas.VolatilityDataPoint]
    rotation_scores: list[schemas.RotationScore]
    regime_history: list[schemas.RegimeHistory]
    current_regime: schemas.MarketRegime | None
    rotation_signals: list[schemas.RotationSignal]
    signal_events: list[schemas.SignalEvent]
    corrections: list[schemas.CorrectionEvent]


def _num(value) -> float:
    return round(float(value), DECIMALS)


def _percent(fraction) -> float:
    return _num(float(fraction) * 100.0)


def _day(value) -> str:
    return pd.Timestamp(value).strftime("%Y-%m-%d")


def sector_performance(latest: pd.DataFrame) -> list[schemas.SectorPerformance]:
    rows = latest.dropna(subset=[*RETURN_FIELDS.values(), "rs_score", "rs_trend"])
    return [
        schemas.SectorPerformance(
            ticker=row.ticker,
            rsScore=_num(row.rs_score),
            rsTrend=row.rs_trend,
            **{name: _percent(getattr(row, col)) for name, col in RETURN_FIELDS.items()},
        )
        for row in rows.itertuples(index=False)
    ]


def relative_strength(latest: pd.DataFrame) -> list[schemas.SectorRelativeStrength]:
    """Ranked by rs_ratio, highest first; ties keep SECTORS order."""
    rows = latest.dropna(subset=["rs_ratio", "rs_ma", "rs_trend"])
    ordered = sorted(
        rows.itertuples(index=False),
        key=lambda row: (-row.rs_ratio, SECTORS.index(row.ticker)),
    )
    return [
        schemas.SectorRelativeStrength(
            ticker=row.ticker,
            rsRatio=_num(row.rs_ratio),
            rsMA=_num(row.rs_ma),
            trend=row.rs_trend,
            rank=rank,
        )
        for rank, row in enumerate(ordered, start=1)
    ]


def volume_points(recent: pd.DataFrame) -> list[schemas.VolumeDataPoint]:
    rows = recent.dropna(subset=["volume", "avg_volume", "volume_ratio", "volume_z"])
    return [
        schemas.VolumeDataPoint(
            date=_day(row.date),
            ticker=row.ticker,
            volume=int(row.volume),
            avgVolume=_num(row.avg_volume),
            volumeRatio=_num(row.volume_ratio),
            volumeZScore=_num(row.volume_z),
            anomaly=bool(row.volume_anomaly),
        )
        for row in rows.itertuples(index=False)
    ]


def volatility_points(recent: pd.DataFrame) -> list[schemas.VolatilityDataPoint]:
    rows = recent.dropna(subset=VOLATILITY_COLUMNS)
    return [
        schemas.VolatilityDataPoint(
            date=_day(row.date),
            ticker=row.ticker,
            realizedVol10d=_num(row.realized_vol_10d),
            realizedVol20d=_num(row.realized_vol_20d),
            volVsSpy=_num(row.vol_vs_spy),
            vix=_num(row.vix),
            volSpread=_num(row.vol_spread),
        )
        for row in rows.itertuples(index=False)
    ]


def rotation_score_points(scores: pd.DataFrame) -> list[schemas.RotationScore]:
    rows = scores.dropna(subset=["score", *SECTORS])
    return [
        schemas.RotationScore(
            date=_day(row["date"]),
            score=_num(row["score"]),
            sectors={ticker: _num(row[ticker]) for ticker in SECTORS},
        )
        for row in rows.to_dict("records")
    ]


def rotation_signal_points(signals: pd.DataFrame) -> list[schemas.RotationSignal]:
    return [
        schemas.RotationSignal(
            id=row.id,
            date=_day(row.date),
            fromTicker=row.from_ticker,
            toTicker=row.to_ticker,
            strength=_num(row.strength),
            confidence=_num(row.confidence),
            volumeConfirmation=bool(row.volume_confirmation),
            volatilityConfirmation=bool(row.volatility_confirmation),
        )
        for row in signals.itertuples(index=False)
    ]


def signal_event_points(
    events: pd.DataFrame, outcomes: pd.DataFrame
) -> list[schemas.SignalEvent]:
    by_id = {row.id: row for row in outcomes.itertuples(index=False)}
    points = []
    for event in events.sort_values(["date", "type"]).itertuples(index=False):
        outcome = by_id[event.id]
        extra = {}
        if not pd.isna(outcome.confirmed):
            extra["confirmed"] = bool(outcome.confirmed)
        if not pd.isna(outcome.lead_time_days):
            extra["leadTimeDays"] = int(outcome.lead_time_days)
        points.append(
            schemas.SignalEvent(
                id=event.id,
                date=_day(event.date),
                type=event.type,
                severity=event.severity,
                description=event.description,
                tickers=list(event.tickers),
                **extra,
            )
        )
    return points


def correction_points(episodes: pd.DataFrame) -> list[schemas.CorrectionEvent]:
    points = []
    for row in episodes.itertuples(index=False):
        lead = row.avg_lead_time_days
        points.append(
            schemas.CorrectionEvent(
                id=row.id,
                startDate=_day(row.start_date),
                endDate=_day(row.end_date),
                drawdown=_percent(row.drawdown),
                description=row.description,
                precedingSignals=list(row.preceding_signals),
                # A drawdown nothing preceded stays visible; real leads are >= 1
                avgLeadTimeDays=0.0 if pd.isna(lead) else round(float(lead), 1),
                breachDate=_day(row.breach_date),
                recoveryDate=(
                    None if pd.isna(row.recovery_date) else _day(row.recovery_date)
                ),
                open=bool(row.open),
            )
        )
    return points


def build_snapshot(
    etf_prices: pd.DataFrame,
    index_prices: pd.DataFrame,
    volatility_metrics: pd.DataFrame,
) -> Snapshot:
    sector = features.compute_sector_features(etf_prices, volatility_metrics)
    if sector.empty:
        raise SnapshotUnavailable("No SPY trading days in Silver data.")
    market = features.compute_market_features(etf_prices, index_prices)
    scores = rotation.compute_rotation_scores(sector)
    signals = rotation.compute_rotation_signals(sector)
    labelled = regimes.compute_regimes(scores, market)
    events = pd.concat(
        [
            rotation.compute_signal_events(sector, market, signals),
            regimes.compute_regime_events(labelled),
        ],
        ignore_index=True,
    )
    episodes, outcomes, _ = evaluate.evaluate_signals(
        etf_prices, sector, market, labelled, events
    )

    calendar = market["date"]
    cutoff = calendar.iloc[-min(HISTORY_BARS, len(calendar))]
    latest = sector[sector["date"] == calendar.iloc[-1]]
    recent = sector[sector["date"] >= cutoff]

    current = None
    if not labelled.empty:
        row = labelled.iloc[-1]
        current = schemas.MarketRegime(
            date=_day(row["date"]),
            regime=row["regime"],
            confidence=_num(row["confidence"]),
            description=row["description"],
        )

    return Snapshot(
        sector_performance=sector_performance(latest),
        relative_strength=relative_strength(latest),
        volume=volume_points(recent),
        volatility=volatility_points(recent),
        rotation_scores=rotation_score_points(scores[scores["date"] >= cutoff]),
        regime_history=[
            schemas.RegimeHistory(
                date=_day(row.date),
                regime=row.regime,
                confidence=_num(row.confidence),
            )
            for row in labelled[labelled["date"] >= cutoff].itertuples(index=False)
        ],
        current_regime=current,
        rotation_signals=rotation_signal_points(signals),
        signal_events=signal_event_points(events, outcomes),
        corrections=correction_points(episodes),
    )


class SnapshotCache:
    """Holds one Snapshot; the database is open only while it is being read."""

    def __init__(self, db_path: Path) -> None:
        self._db_path = db_path
        self._lock = threading.Lock()
        self._key = None
        self._snapshot: Snapshot | None = None

    def get(self) -> Snapshot:
        with self._lock:
            try:
                loaded = self._load_if_changed()
            except duckdb.Error as exc:
                # Typically the pipeline holding the write lock
                if self._snapshot is not None:
                    logger.warning("Database unreadable, serving cache: %s", exc)
                    return self._snapshot
                logger.warning("Database unreadable: %s", exc)
                raise SnapshotUnavailable("Database is unavailable.") from exc

            if loaded is not None:
                key, frames = loaded
                self._snapshot = build_snapshot(*frames)
                self._key = key
            return self._snapshot

    def _load_if_changed(self):
        """(key, frames) when a rebuild is needed, else None."""
        with duckdb.connect(str(self._db_path), read_only=True) as conn:
            key = conn.execute("SELECT MAX(finished_at) FROM pipeline_runs").fetchone()[0]
            if key is None:
                raise SnapshotUnavailable("No pipeline run has been recorded.")
            if self._snapshot is not None and key == self._key:
                return None
            frames = tuple(
                conn.execute(f"SELECT * FROM {table}").fetchdf()
                for table in (
                    "silver_etf_ohlcv",
                    "silver_index_prices",
                    "volatility_metrics",
                )
            )
        return key, frames

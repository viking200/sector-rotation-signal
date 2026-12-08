"""Pydantic response models mirroring src/data/types.ts.

Field names are camelCase on purpose so they match the TypeScript interfaces
one-to-one. Optional fields are dropped from responses when unset.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict

Trend = Literal["improving", "declining", "stable"]
RegimeType = Literal["risk-on", "rotation", "risk-off", "crisis"]
EventType = Literal[
    "rotation_detected", "regime_change", "volume_anomaly", "volatility_spike"
]
Severity = Literal["low", "medium", "high"]


class ApiModel(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, frozen=True)


class SectorPerformance(ApiModel):
    ticker: str
    daily: float  # percent
    weekly: float  # percent
    monthly: float  # percent
    quarterly: float  # percent
    ytd: float  # percent
    rsScore: float
    rsTrend: Trend


class VolumeDataPoint(ApiModel):
    date: str
    ticker: str
    volume: int
    avgVolume: float
    volumeRatio: float
    volumeZScore: float
    anomaly: bool


class VolatilityDataPoint(ApiModel):
    date: str
    ticker: str
    realizedVol10d: float
    realizedVol20d: float
    volVsSpy: float
    vix: float
    volSpread: float


class RotationSignal(ApiModel):
    id: str
    date: str
    fromTicker: str
    toTicker: str
    strength: float
    confidence: float
    volumeConfirmation: bool
    volatilityConfirmation: bool


class MarketRegime(ApiModel):
    date: str
    regime: RegimeType
    confidence: float
    description: str


class RegimeHistory(ApiModel):
    date: str
    regime: RegimeType
    confidence: float


class SignalEvent(ApiModel):
    id: str
    date: str
    type: EventType
    severity: Severity
    description: str
    tickers: list[str]
    leadTimeDays: int | None = None  # hits only
    confirmed: bool | None = None  # resolved outcomes only


class CorrectionEvent(ApiModel):
    id: str
    startDate: str  # peak
    endDate: str  # trough
    drawdown: float  # percent
    description: str
    precedingSignals: list[str]
    avgLeadTimeDays: float  # 0 when there were no preceding signals
    breachDate: str | None = None
    recoveryDate: str | None = None
    open: bool | None = None


class SectorRelativeStrength(ApiModel):
    ticker: str
    rsRatio: float
    rsMA: float
    trend: Trend
    rank: int


class RotationScore(ApiModel):
    date: str
    score: float
    sectors: dict[str, float]

"""Read-only FastAPI layer: one GET endpoint per DataService method.

Run from the repository root:
    python -m uvicorn pipeline.api:app --port 8000

Evaluation fields (leadTimeDays, confirmed, corrections) are hindsight labels and
descriptive only.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from pipeline import schemas
from pipeline.config import DUCKDB_PATH
from pipeline.snapshot import SnapshotCache, SnapshotUnavailable


def _for_ticker(points: list, ticker: str | None) -> list:
    """Mirrors the TypeScript service: no ticker means all, unknown means []."""
    return [p for p in points if p.ticker == ticker] if ticker else points


def create_app(db_path: Path = DUCKDB_PATH) -> FastAPI:
    app = FastAPI(title="Sector Rotation Signals API")
    cache = SnapshotCache(db_path)

    @app.exception_handler(SnapshotUnavailable)
    def unavailable(_: Request, exc: SnapshotUnavailable) -> JSONResponse:
        return JSONResponse(status_code=503, content={"detail": str(exc)})

    @app.get("/api/sector-performance", response_model=list[schemas.SectorPerformance])
    def sector_performance():
        return cache.get().sector_performance

    @app.get(
        "/api/relative-strength", response_model=list[schemas.SectorRelativeStrength]
    )
    def relative_strength():
        return cache.get().relative_strength

    @app.get("/api/volume", response_model=list[schemas.VolumeDataPoint])
    def volume(ticker: str | None = None):
        return _for_ticker(cache.get().volume, ticker)

    @app.get("/api/volatility", response_model=list[schemas.VolatilityDataPoint])
    def volatility(ticker: str | None = None):
        return _for_ticker(cache.get().volatility, ticker)

    @app.get("/api/rotation-scores", response_model=list[schemas.RotationScore])
    def rotation_scores():
        return cache.get().rotation_scores

    @app.get("/api/regime/current", response_model=schemas.MarketRegime)
    def current_regime():
        regime = cache.get().current_regime
        if regime is None:
            raise HTTPException(503, "Not enough history to classify a regime.")
        return regime

    @app.get("/api/regime/history", response_model=list[schemas.RegimeHistory])
    def regime_history():
        return cache.get().regime_history

    @app.get("/api/rotation-signals", response_model=list[schemas.RotationSignal])
    def rotation_signals():
        return cache.get().rotation_signals

    @app.get(
        "/api/signals",
        response_model=list[schemas.SignalEvent],
        response_model_exclude_none=True,
    )
    def signals():
        return cache.get().signal_events

    @app.get(
        "/api/corrections",
        response_model=list[schemas.CorrectionEvent],
        response_model_exclude_none=True,
    )
    def corrections():
        return cache.get().corrections

    return app


app = create_app()

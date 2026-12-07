# Project Rules

## 1. Commands
- Backend unit tests: `.\pipeline\.venv\Scripts\python.exe -m pytest pipeline\tests -q` (runs isolated tests in `pipeline/tests/test_pipeline.py` configured via `pipeline/pyproject.toml`)
- Frontend type-check, lint, and build check: `npx tsc --noEmit`, `npm run lint`, and `npm run build` (defined in `package.json`)
- **PROHIBITED:** Never run live market data ingestion (`python -m pipeline.run`), invoke `YFinanceProvider.fetch_prices`, delete/rebuild `data/market.duckdb` or `data/raw/*.parquet`, or execute full database backfills (`--mode backfill`) without explicit user permission.

## 2. Frozen Architecture & Contracts
- **Storage & DuckDB Contract (`pipeline/storage.py`, `pipeline/config.py`):**
  - Bronze Parquet snapshots (`data/raw/<ticker>.parquet`, one file per ticker) and `bronze_ohlcv` in `data/market.duckdb` are **append-only** raw audit trails carrying `source` and `ingested_at`.
  - Silver DuckDB tables (`silver_etf_ohlcv` for tradeable ETFs + `SPY`, and `silver_index_prices` for `^VIX`), derived `volatility_metrics`, and `pipeline_runs` use idempotent `INSERT OR REPLACE` upserts keyed on `(date, ticker)` (and `run_id` for `pipeline_runs`).
- **Backend / Frontend Boundary (`pipeline/providers.py`, `src/data/types.ts`, `src/data/data-service.ts`):**
  - Keep the `PriceProvider` Protocol (`fetch_prices(tickers, start, end)`) in `pipeline/providers.py` and the TypeScript `DataService` interface / `createDataService()` factory in `src/data/types.ts` and `src/data/data-service.ts` backward-compatible. Never break existing TypeScript domain interfaces (`SectorPerformance`, `VolumeDataPoint`, `VolatilityDataPoint`, `SectorRelativeStrength`, `RotationSignal`, `SignalEvent`, `MarketRegime`, `RegimeHistory`, `CorrectionEvent`, `RotationScore`) or future FastAPI/Pydantic response models.
  - Keep `ticker` (`XLK`–`XLC`, `SPY`, `^VIX`) as the canonical identity key across DuckDB, Python modules, and TypeScript schemas; resolve human-readable sector labels only in UI components via `src/lib/constants.ts` (`tickerToSector`).
- **Completed Phases (`src/`, `pipeline/`):**
  - Treat the Phase 1 frontend presentation shell (`src/app/`, `src/components/`, `src/data/sample-data.ts`, `src/lib/constants.ts`, `src/lib/chart-config.ts`) and Phase 2 ingestion/validation/storage pipeline (`pipeline/config.py`, `pipeline/providers.py`, `pipeline/ingest.py`, `pipeline/validate.py`, `pipeline/storage.py`, `pipeline/volatility.py`, `pipeline/run.py`) as **frozen** unless fixing a verified bug.

## 3. Domain & Code Invariants
- **Zero Look-Ahead Bias (`pipeline/validate.py`, `pipeline/volatility.py`, `src/data/sample-data.ts`, Phase 3 modules):**
  - All rolling metrics (`realized_vol_10d`, `realized_vol_20d`, `vol_vs_spy`, `vol_spread`, `rsRatio`, `rsScore`), rotation scores, and regime classifications at bar `t` must strictly use data available at or before bar close (`t-1` where prior baselines are required, such as the 20-day `volumeZScore` lookback window `[t-20 .. t-1]` excluding day `t`).
  - Keep `auto_adjust=False` in `pipeline/providers.py` (`raw OHLC` + `adj_close`), and word all spread documentation honestly as **VIX − realized volatility spread** (`vix - sectorRealizedVol`), not options-derived sector implied volatility.
- **Dependency Rule (`pipeline/pyproject.toml`, `package.json`):**
  - Do not add new packages or unpin `yfinance==1.8.0` / `duckdb==2.0.1` in `pipeline/pyproject.toml` or alter `package.json` dependencies unless existing dependencies fail a stated requirement.
- **Scope Rule:**
  - Build only shippable V1 scope (next: Phase 3 feature/signal/evaluation modules in `pipeline/`, then Phase 4 FastAPI + `ApiDataService` integration); flag over-engineering or unrequested abstractions (e.g., Airflow, Docker, streaming feeds) before writing code.

## 4. Workflow & Output
- Read `HANDOFF_STATE.md` before starting any resumption task.
- Output minimal diffs or targeted function edits; do not rewrite untouched files (`pipeline/*.py`, `src/app/**`, `src/components/**`).
- Challenge flawed premises or edge-case risks directly in 2–4 bullets before implementing.

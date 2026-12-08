# Handoff State

## 1. Completed
- **Phase 1 — Frontend Presentation (`src/`) [FROZEN]:** Commits `6e1e84f`..`f1c5b4d`, unified in `69d70a5`. All 6 routes (`/`, `/research`, `/methodology`, `/sectors`, `/signals`, `/about`), interactive Recharts dashboards, `DataService` contracts (`src/data/types.ts`, `src/data/data-service.ts`), `src/data/sample-data.ts`, canonical `ticker` keys (`src/lib/constants.ts`), `src/app/error.tsx`, and `src/app/not-found.tsx` pass `tsc --noEmit`, `npm run lint`, and `npm run build` (10/10 routes).
- **Phase 2 — Ingestion & Storage (`pipeline/`) [FROZEN]:** Commits `1e32836`, `69d70a5`. `config.py`, `providers.py` (`PriceProvider` + `YFinanceProvider`, `yfinance==1.8.0`, `auto_adjust=False`), `ingest.py`, `validate.py`, `storage.py` (append-only `bronze_ohlcv` + `data/raw/*.parquet`; idempotent `INSERT OR REPLACE` `silver_etf_ohlcv`, `silver_index_prices`, `volatility_metrics`, `pipeline_runs`), `volatility.py`, and `run.py` pass `pytest pipeline\tests` (4/4) and backfilled `data/market.duckdb` (`2019-01-02` to `2026-12-01`).
- **Phase 3 — Core Analytical Modules (`pipeline/`):** `features.py`, `rotation.py`, `regimes.py`, `evaluate.py` and their tests (`pipeline/tests/test_{features,rotation,regimes,evaluate}.py`) are approved; `pytest pipeline\tests` passes (100/100). All are pure functions with no persistence or CLI wiring yet.

## 2. In Progress
- **UI status labels (deferred to Phase 4; frontend stays frozen):**
  - `src/lib/constants.ts` (lines 106–107): `Data Pipeline Architecture` and `Market Data Integration` remain `"planned"`.
  - `src/app/about/page.tsx` (lines 49–50) and `src/app/methodology/page.tsx` (lines 27, 41): remain `"in-progress"` / `"In Progress"`.
  - `src/components/home/architecture-section.tsx` (lines 38–46): `Storage` is `"Planned"`, `Data Ingestion` is `"In Progress"`.
## 3. Known Issues / Blockers
- **Drawdown threshold (decided):** minimum `SPY` peak-to-trough drawdown is `-5%`, used only inside `pipeline/evaluate.py`, never in features, signals, or regimes.
- **Step 3.0 (signed off):** thresholds (`63`, `30`, VIX `20`/`30`, `H=40`) are strictly fixed with zero tuning; `evaluate.py` outputs must be documented as descriptive only; Phase 3 modules are pure functions (DataFrames in, DataFrames out).
- **Incremental `adj_close` restatement (open, `run.py`/`storage.py` frozen for now):** `pipeline/run.py:59` re-fetches only a 5-day overlap, but a dividend or split restates the whole adjusted history. Older Silver rows keep the old basis, creating a false return at the overlap boundary that feeds returns, `rsRatio`/`rsScore`, and realized volatility. **Plan:** run a fresh backfill after the third-week December 2026 ETF dividends (needs explicit permission at run time), and fix `run.py` in a separate task rather than relying on one-off backfills.
- **Schema Naming Note:** `src/data/types.ts` (line 99) keeps `SectorRelativeStrength.rsMA` rather than `rsRatioMA`.

## 4. Immediate Next Step
Audit the read-only Phase 3 evaluation of the existing database (descriptive only), then plan Phase 4 (FastAPI + `ApiDataService`). Open Phase 4 items: decide DuckDB persistence for Phase 3 outputs (`storage.py` is frozen), and convert fractional returns and drawdowns to the percent units the frontend uses.

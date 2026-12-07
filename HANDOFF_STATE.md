# Handoff State

## 1. Completed
- **Phase 1 — Frontend Presentation (`src/`) [FROZEN]:** Commits `6e1e84f`..`f1c5b4d`, unified in `69d70a5`. All 6 routes (`/`, `/research`, `/methodology`, `/sectors`, `/signals`, `/about`), interactive Recharts dashboards, `DataService` contracts (`src/data/types.ts`, `src/data/data-service.ts`), `src/data/sample-data.ts`, canonical `ticker` keys (`src/lib/constants.ts`), `src/app/error.tsx`, and `src/app/not-found.tsx` pass `tsc --noEmit`, `npm run lint`, and `npm run build` (10/10 routes).
- **Phase 2 — Ingestion & Storage (`pipeline/`) [FROZEN]:** Commits `1e32836`, `69d70a5`. `config.py`, `providers.py` (`PriceProvider` + `YFinanceProvider`, `yfinance==1.8.0`, `auto_adjust=False`), `ingest.py`, `validate.py`, `storage.py` (append-only `bronze_ohlcv` + `data/raw/*.parquet`; idempotent `INSERT OR REPLACE` `silver_etf_ohlcv`, `silver_index_prices`, `volatility_metrics`, `pipeline_runs`), `volatility.py`, and `run.py` pass `pytest pipeline\tests` (4/4) and backfilled `data/market.duckdb` (`2019-01-02` to `2026-12-01`).

## 2. In Progress
- **`CLAUDE.md` (lines 1–29):** Uncommitted working-tree edit replacing `@AGENTS.md` with project rules and frozen contracts.
- **UI Phase 2 Status Labels (not yet marked complete):**
  - `src/lib/constants.ts` (lines 106–107): `Data Pipeline Architecture` and `Market Data Integration` remain `"planned"`.
  - `src/app/about/page.tsx` (lines 49–50) and `src/app/methodology/page.tsx` (lines 27, 41): remain `"in-progress"` / `"In Progress"`.
  - `src/components/home/architecture-section.tsx` (lines 38–46): `Storage` is `"Planned"`, `Data Ingestion` is `"In Progress"`.
- **Phase 3 Design:** Module split (`features.py`, `rotation.py`, `regimes.py`, `evaluate.py`) proposed only; no Phase 3 files created yet.

## 3. Known Issues / Blockers
- **Uncommitted docs:** `CLAUDE.md` and `HANDOFF_STATE.md` are uncommitted in the working tree.
- **Step 3.0 Sign-Off Needed:** Before writing Phase 3 code, the minimum `SPY` peak-to-trough drawdown threshold (`-5%` vs. `-10%`) and causal regime/signal formulas remain unconfirmed.
- **Schema Naming Note:** `src/data/types.ts` (line 99) keeps `SectorRelativeStrength.rsMA` rather than `rsRatioMA`.

## 4. Immediate Next Step
Review and commit `CLAUDE.md` and `HANDOFF_STATE.md`, confirm the `-5%` vs. `-10%` `SPY` drawdown threshold with the user, and produce Step 3.0 causal pseudocode before creating `pipeline/features.py`.

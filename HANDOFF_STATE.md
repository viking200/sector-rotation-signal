# Handoff State

## 1. Completed
- **Phase 1 — Frontend Presentation (`src/`) [FROZEN]:** Commits `6e1e84f`..`f1c5b4d`, unified in `69d70a5`. All 6 routes (`/`, `/research`, `/methodology`, `/sectors`, `/signals`, `/about`), interactive Recharts dashboards, `DataService` contracts (`src/data/types.ts`, `src/data/data-service.ts`), `src/data/sample-data.ts`, canonical `ticker` keys (`src/lib/constants.ts`), `src/app/error.tsx`, and `src/app/not-found.tsx` pass `tsc --noEmit`, `npm run lint`, and `npm run build` (10/10 routes).
- **Phase 2 — Ingestion & Storage (`pipeline/`) [FROZEN]:** Commits `1e32836`, `69d70a5`. `config.py`, `providers.py` (`PriceProvider` + `YFinanceProvider`, `yfinance==1.8.0`, `auto_adjust=False`), `ingest.py`, `validate.py`, `storage.py` (append-only `bronze_ohlcv` + `data/raw/*.parquet`; idempotent `INSERT OR REPLACE` `silver_etf_ohlcv`, `silver_index_prices`, `volatility_metrics`, `pipeline_runs`), `volatility.py`, and `run.py` pass `pytest pipeline\tests` (4/4) and backfilled `data/market.duckdb` (`2019-01-02` to `2026-12-01`).
- **Phase 3 — Core Analytical Modules (`pipeline/`):** `features.py`, `rotation.py`, `regimes.py`, `evaluate.py` and their tests (`pipeline/tests/test_{features,rotation,regimes,evaluate}.py`) are approved; `pytest pipeline\tests` passes (100/100). All are pure functions with no persistence or CLI wiring yet.

- **Phase 4 — API & Integration:** `pipeline/schemas.py`, `snapshot.py`, `api.py` (read-only, computes from Silver, cached on `MAX(pipeline_runs.finished_at)`) with `pipeline/tests/test_api.py`; `src/data/api-data-service.ts`, enabled by `NEXT_PUBLIC_DATA_SOURCE=api` with a `/api/*` rewrite in `next.config.js`. Sample data stays the default. Status labels and methodology caveats are updated.
  - Run the API: `.\pipeline\.venv\Scripts\python.exe -m uvicorn pipeline.api:app --port 8000`
  - Run both from the Browser pane: `.claude/launch.json` (`api`, `web-api`, `web-sample`).

## 2. In Progress
- Nothing.

## 3. Known Issues / Blockers
- **Dated figures in `src/app/methodology/page.tsx`:** the `caveats` text quotes results through 2026-11-30 (21 of 28, 904 of 1,989). Recheck after any backfill.
- **No formal hypothesis testing** has been performed; About and Research page copy says so. Keep new copy descriptive.
- **Not covered:** hosting the API for a deployed site. Starlette warns that `httpx` in `TestClient` is deprecated in favor of `httpx2`.
- **Drawdown threshold (decided):** minimum `SPY` peak-to-trough drawdown is `-5%`, used only inside `pipeline/evaluate.py`, never in features, signals, or regimes.
- **Step 3.0 (signed off):** thresholds (`63`, `30`, VIX `20`/`30`, `H=40`) are strictly fixed with zero tuning; `evaluate.py` outputs must be documented as descriptive only; Phase 3 modules are pure functions (DataFrames in, DataFrames out).
- **Incremental `adj_close` restatement (open, `run.py`/`storage.py` frozen for now):** `pipeline/run.py:59` re-fetches only a 5-day overlap, but a dividend or split restates the whole adjusted history. Older Silver rows keep the old basis, creating a false return at the overlap boundary that feeds returns, `rsRatio`/`rsScore`, and realized volatility. **Plan:** run a fresh backfill after the third-week December 2026 ETF dividends (needs explicit permission at run time), and fix `run.py` in a separate task rather than relying on one-off backfills.
- **Schema Naming Note:** `src/data/types.ts` (line 99) keeps `SectorRelativeStrength.rsMA` rather than `rsRatioMA`.

## 4. Immediate Next Step
Phase 4 is built (2026-12-08). Next is the post-December backfill and `run.py` fix in section 5.5.

## 5. Phase 4 Contract & Caveats
Frozen-file boundaries from sections 1 and 3 and `CLAUDE.md` still apply.

### 5.1 Units
The pipeline stays in fractions; convert in one place in the API layer.
- **Multiply by 100:** `SectorPerformance.daily`/`weekly`/`monthly`/`quarterly`/`ytd` and `CorrectionEvent.drawdown` (`formatPercent` in `src/lib/utils.ts` appends `%` without scaling).
- **Do not convert:** `realizedVol10d`, `realizedVol20d`, `vix`, `volSpread` (already percent points); `volVsSpy`, `rsRatio`, `rsMA` (ratios); `rsScore`, `strength`, `score`, `RotationScore.sectors` (0-100); `confidence` (0-1).

### 5.2 Response shapes
- One GET endpoint per `DataService` method, returning plain camelCase arrays/objects that match `src/data/types.ts`. An unknown `?ticker=` returns `[]`.
- Dates are `YYYY-MM-DD` on SPY trading days only. Never serve `silver_index_prices` directly (see 5.4).
- No NaN or null in required numeric fields: drop warm-up rows.
- `SignalEvent.leadTimeDays` and `confirmed` are omitted (not null) unless available: `confirmed` only for `hit`/`false_positive` outcomes, `leadTimeDays` only for hits.
- `CorrectionEvent.startDate` = peak, `endDate` = trough. Optional `breachDate`, `recoveryDate`, `open` may be added without breaking the interface.
- `SectorRelativeStrength.rank` needs an integer tie-break (`rank()` averages ties).
- `RotationScore.sectors` = each sector's absolute 10-bar `rsScore` rank change.
- **Persistence (recommended, confirm in Phase 4 planning):** compute Phase 3 outputs on request from Silver and cache on the latest `pipeline_runs.finished_at`; no `storage.py` change.

### 5.3 Metric caveats (document in methodology/UI; do not change rules or thresholds)
- Evaluation outputs are descriptive only.
- **In-episode exclusion:** 904 of 1,989 bars are never scored because episodes run from an all-time high until SPY regains it. The 2022 episode (2022-01-19 to 2023-12-13, 478 bars) hides nested drawdowns, so `2019-2022` omits most of 2022 and `2023+` effectively starts 2023-12-13.
- **Recall and lead time** are near-guaranteed for frequent signals (`rotation_detected` recall 1.0). `avgLeadTimeDays` and `leadTimeDays` need a hindsight label in the UI.
- `volatility_spike`: 21 of 28 hits came after the peak.
- **Open 2026-10-06 drawdown:** trough, drawdown, and average lead time are provisional. `pending = 0` is a side effect of its breach, not an absence of censoring.
- **Two volume rules, both intended:** the `anomaly` flag is `|z| >= 2`; rotation confirmation and `volume_anomaly` events use `z >= 2` only.
- **Rotation cooldown** counts from the last raw trigger, so a pair re-triggering within 10 bars stays silenced.

### 5.4 Data edge cases
- `silver_index_prices` holds `^VIX` rows on non-SPY dates (2026-05-25, 2026-09-07, 2026-11-26) and a partial 2026-12-01 bar. Phase 3 is unaffected (SPY calendar).
- `run.py` can store partial same-day bars if run before the close; `validate.py` does not flag extra dates.
- No gaps today. A future gap would blank `vix_z` for 60 bars or `volume_z` for 20 and reset regime confirmation.
- `pipeline/phase3_eval_snapshot.txt` is untracked and its generating script is not in the repo.

### 5.5 Post-December-2026 backfill and `run.py` fix
1. Confirm the ex-dividend dates (expected: SPY 2026-12-18, sector ETFs 2026-12-21; unverified).
2. On or after 2026-12-22, after the close, with explicit user permission: back up `data/market.duckdb`, then run `.\pipeline\.venv\Scripts\python.exe -m pipeline.run --mode backfill`. The upsert does not delete the stray `^VIX` rows.
3. Rerun the read-only evaluation and compare with the snapshot. Features are price ratios, so results through 2026-11-30 should be almost identical; investigate any real difference.
4. In a separate task, before the March 2027 dividends, fix `run.py`:
   - Compare re-fetched overlap `adj_close/close` with stored values; if changed, re-fetch that ticker's full history.
   - Drop bars for a session that has not closed.
   - Drop index rows on non-SPY dates.

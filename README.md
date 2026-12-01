# Sector Rotation Signals

**Detecting Market Regime Changes Through Volume & Volatility Divergence**

A Data Engineering & Quantitative Research project investigating whether cross-sector capital rotation—measured through relative strength (`rsRatio` / `rsScore`), trading volume z-scores (`volumeZScore`), and the **VIX − realized volatility spread** (`vix - sectorRealizedVol`) alongside sector-to-`SPY` volatility (`volVsSpy`) across the 11 U.S. GICS sector SPDR ETFs—exhibits detectable patterns prior to broader market corrections.

> **Current Status — Phase 1 Complete / Phase 2 In Progress:**
> The Next.js presentation layer (Phase 1) is complete and runs on synthetic demonstration data via [`DataService`](src/data/types.ts). Phase 2 (Python ingestion & local DuckDB/Parquet storage) is currently being built inside [`pipeline/`](pipeline/). Nothing in this project constitutes investment advice.

---

## Research Scope

- **Core Question:** *When do sector rotations precede broader market corrections?*
- **Universe:** 11 GICS Sector SPDR ETFs (`XLK`, `XLV`, `XLF`, `XLE`, `XLY`, `XLP`, `XLI`, `XLB`, `XLU`, `XLRE`, `XLC`) benchmarked against `SPY` and market-level `^VIX`. Identity keys use `ticker` everywhere; display names live in [`src/lib/constants.ts`](src/lib/constants.ts).
- **Market Regimes:** `risk-on`, `rotation`, `risk-off`, and `crisis`.
- **Signals Under Investigation:**
  1. **Relative Strength (`rsRatio` & `rsScore`):** `rsRatio` measures sector price relative to `SPY` (rebased near `1.0`); `rsScore` is the `0–100` cross-sectional percentile rank.
  2. **Volume Divergence (`volumeRatio` & `volumeZScore`):** Rolling 20-day lookback excluding the current day; anomalies are explicitly flagged at `|volumeZScore| >= 2.0`.
  3. **Volatility Divergence (`realizedVol10d`, `realizedVol20d`, `volVsSpy`, `vix`, `volSpread`):** Tracks 10-day and 20-day annualized sector realized volatility, `volVsSpy` (`realizedVol20d / spyRealizedVol20d`), market-level `vix` (`^VIX`), and the **VIX − realized volatility spread** defined as `volSpread = vix - sectorRealizedVol`.

---

## Architecture & Roadmap

The system is designed in four phases with a strict boundary between presentation and analytics:

| Phase | Layer | Stack | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Website & Presentation | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Recharts | Complete |
| **Phase 2** | Ingestion & Storage | Python 3.13, `yfinance` (via `PriceProvider`), Parquet, DuckDB | In Progress |
| **Phase 3** | Feature Engineering | Python, pandas (rolling RS, volume divergence, volatility spreads, rotation score) | Planned |
| **Phase 4** | Detection, Back-testing & API | FastAPI (Pydantic), historical evaluation, `ApiDataService` integration | Planned |

Because all UI data flows through `createDataService()` in [`src/data/data-service.ts`](src/data/data-service.ts), swapping `SampleDataService` for a future `ApiDataService` requires no changes to page components.

---

## Application Routes

- `/` — Project overview, research question, example multi-factor signal, architecture, and phase tracker
- `/research` — Background, sector rotation concepts, regime definitions, hypotheses (`H1`–`H4`), and research questions (`Q1`–`Q5`)
- `/methodology` — Planned 7-stage analytical workflow (ingestion → validation → aggregation → feature engineering → rotation detection → regime classification → historical evaluation)
- `/sectors` — Interactive sector dashboard (performance, relative strength rankings, volume ratios & anomalies, realized/implied volatility, rotation scores)
- `/signals` — Current regime summary, regime confidence history, directional rotation signals, signal timeline, and simulated correction events
- `/about` — Motivation, deliverables, technology stack, and development roadmap

---

## Local Development

### Prerequisites

- **Node.js** (LTS) and **npm** (Frontend)
- **Python 3.11+** (Data Pipeline in `pipeline/`)

### Data Sources (Phase 2)

- **Daily EOD Prices & Volume:** Sourced via a swappable `PriceProvider` interface (`fetch_prices(tickers, start, end)`), initially backed by `yfinance` (`auto_adjust=False`, pinned in `pipeline/pyproject.toml`) for the 11 GICS sector SPDR ETFs (`XLK`–`XLC`), `SPY` (benchmark), and `^VIX` (market volatility index). Designed to swap in Tiingo or Alpha Vantage without changing downstream code.
- **Volatility Metrics:** Combines market-level `vix` (`^VIX`) with 10-day and 20-day rolling realized volatility per sector ETF (`realizedVol10d`, `realizedVol20d`), each sector's volatility ratio relative to `SPY` (`volVsSpy`), and `volSpread = vix - sectorRealizedVol`.
- **Local Caching (Bronze + Silver):** Bronze (`bronze_ohlcv` + per-ticker Parquet files in `data/raw/`) is **append-only** with `ingested_at` and `source` columns for auditability. Silver separates tradeable ETFs (`silver_etf_ohlcv`, positive volume) from indices (`silver_index_prices`, `^VIX`, no volume) and uses idempotent `INSERT OR REPLACE` upserts with a 5-day overlap window to pick up late corrections. Pipeline executions are logged in `pipeline_runs`.

### Commands

```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev

# Type-check & lint
npx tsc --noEmit
npm run lint

# Production build
npm run build
npm run start
```

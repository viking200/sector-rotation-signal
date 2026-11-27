# Sector Rotation Signals

**Detecting Market Regime Changes Through Volume & Volatility Divergence**

A Data Engineering & Quantitative Research project investigating whether cross-sector capital rotation—measured through relative strength, trading volume anomalies, and implied-vs.-realized volatility spreads across the 11 U.S. GICS sector SPDR ETFs—exhibits detectable patterns prior to broader market corrections.

> **Current Status — Phase 1 (Presentation & Research Prototype):**
> All dashboards and charts currently run on synthetic demonstration data via a decoupled [`DataService`](src/data/types.ts) interface. No live market data or backend pipeline is connected yet, and nothing in this project constitutes investment advice.

---

## Research Scope

- **Core Question:** *When do sector rotations precede broader market corrections?*
- **Universe:** 11 GICS Sector SPDR ETFs (`XLK`, `XLV`, `XLF`, `XLE`, `XLY`, `XLP`, `XLI`, `XLB`, `XLU`, `XLRE`, `XLC`) benchmarked against the S&P 500.
- **Market Regimes:** `risk-on`, `rotation`, `risk-off`, and `crisis`.
- **Signals Under Investigation:**
  1. **Relative Strength:** Sector performance relative to the broad market.
  2. **Volume Divergence:** Sector volume ratios (`current / moving average`) and z-score anomalies.
  3. **Volatility Divergence:** Realized vs. implied volatility spreads across cyclical and defensive sectors.

---

## Architecture & Roadmap

The system is designed in four phases with a strict boundary between presentation and analytics:

| Phase | Layer | Stack | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Website & Presentation | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Recharts | In Progress |
| **Phase 2** | Ingestion & Storage | Python, Parquet, DuckDB, Market Data APIs (Yahoo Finance / Alpha Vantage / CBOE) | Planned |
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

- **Node.js** (LTS) and **npm**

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

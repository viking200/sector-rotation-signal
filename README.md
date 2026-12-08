# Sector Rotation Signals

**Detecting Market Regime Changes Through Volume & Volatility Divergence**

A Data Engineering & Quantitative Research project investigating whether cross-sector capital rotation—measured through relative strength (`rsRatio` / `rsScore`), trading volume z-scores (`volumeZScore`), and the **VIX − realized volatility spread** (`vix - sectorRealizedVol`) alongside sector-to-`SPY` volatility (`volVsSpy`) across the 11 U.S. GICS sector SPDR ETFs—exhibits detectable patterns prior to broader market corrections.

> **Status:** The pipeline, analytical modules, read-only API, and website are built. Results are **descriptive only**: no formal hypothesis testing has been performed, and nothing here is financial, investment, or trading advice.

---

## Research Scope

- **Core Question:** *When do sector rotations precede broader market corrections?*
- **Universe:** 11 GICS Sector SPDR ETFs (`XLK`, `XLV`, `XLF`, `XLE`, `XLY`, `XLP`, `XLI`, `XLB`, `XLU`, `XLRE`, `XLC`) benchmarked against `SPY` and market-level `^VIX`. Identity keys use `ticker` everywhere; display names live in [`src/lib/constants.ts`](src/lib/constants.ts).
- **Market Regimes:** `risk-on`, `rotation`, `risk-off`, and `crisis`.
- **Signals Under Investigation:**
  1. **Relative Strength (`rsRatio` & `rsScore`):** `rsRatio` measures sector price relative to `SPY` (rebased near `1.0`); `rsScore` is the `0–100` cross-sectional percentile rank.
  2. **Volume Divergence (`volumeRatio` & `volumeZScore`):** Rolling 20-day lookback excluding the current day; anomalies are flagged at `|volumeZScore| >= 2.0`.
  3. **Volatility Divergence (`realizedVol10d`, `realizedVol20d`, `volVsSpy`, `vix`, `volSpread`):** 10-day and 20-day annualized sector realized volatility, `volVsSpy` (`realizedVol20d / spyRealizedVol20d`), market-level `vix` (`^VIX`), and the **VIX − realized volatility spread**, `volSpread = vix - sectorRealizedVol`. This is not an options-derived sector implied volatility.

### Locked parameters

Windows and thresholds were fixed in advance and are **not tuned against results**. They are locked so that the evaluation stays descriptive and comparable.

| Parameter | Value |
| :--- | :--- |
| Relative strength lookback | 63 trading days |
| Rotation trigger | Rank move of at least 30 points over 10 trading days, for both the loser and the gainer |
| Regime VIX levels | 20 (risk-off), 30 (crisis), applied with `SPY` below its 50-day average |
| Evaluation horizon | 40 trading days |
| Drawdown threshold | −5% `SPY` peak-to-trough |

---

## Architecture

| Layer | Stack | Location |
| :--- | :--- | :--- |
| Ingestion & storage | Python, `yfinance` (via `PriceProvider`), Parquet, DuckDB | [`pipeline/`](pipeline/) |
| Analytics | pandas: features, rotation, regimes, evaluation | [`pipeline/`](pipeline/) |
| API | FastAPI, Pydantic (read-only) | [`pipeline/api.py`](pipeline/api.py) |
| Website | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Recharts | [`src/`](src/) |

All UI data flows through `createDataService()` in [`src/data/data-service.ts`](src/data/data-service.ts), which selects synthetic sample data or the API.

- **Bronze** (`bronze_ohlcv` and per-ticker Parquet files in `data/raw/`) is append-only, with `ingested_at` and `source` columns.
- **Silver** separates tradeable ETFs (`silver_etf_ohlcv`) from indices (`silver_index_prices`) and uses idempotent upserts. Runs are logged in `pipeline_runs`.

Routes: `/`, `/research`, `/methodology`, `/sectors`, `/signals`, `/about`.

---

## Local Setup

Prerequisites: **Node.js** (LTS) with npm, and **Python 3.11+** for `api` mode. Commands are for Windows PowerShell, run from the repository root.

### Sample mode (default)

Synthetic fixtures only. No Python, database, or market data is needed.

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:3000.

### API mode

The dashboards read from the FastAPI backend, which computes results from your local DuckDB file.

Create the Python environment and install the pipeline:

```powershell
python -m venv pipeline\.venv
```

```powershell
.\pipeline\.venv\Scripts\python.exe -m pip install -e ".\pipeline[dev]"
```

Fetch market data into `data/` (first run only; this downloads from Yahoo Finance):

```powershell
.\pipeline\.venv\Scripts\python.exe -m pipeline.run --mode backfill
```

Start the API:

```powershell
.\pipeline\.venv\Scripts\python.exe -m uvicorn pipeline.api:app --port 8000
```

In a second terminal, start the website in `api` mode:

```powershell
$env:NEXT_PUBLIC_DATA_SOURCE = "api"; npm run dev
```

The Next.js server forwards `/api/*` to `http://127.0.0.1:8000`. Set `API_BASE_URL` to use another address.

### Checks

```powershell
.\pipeline\.venv\Scripts\python.exe -m pytest pipeline\tests -q
```

```powershell
npx tsc --noEmit
```

```powershell
npm run lint
```

```powershell
npm run build
```

---

## Data Sources & Usage Boundaries

- End-of-day ETF prices and volume, and the Cboe Volatility Index (`^VIX`), are fetched from **Yahoo Finance** through `yfinance`, for **personal research and portfolio demonstration only**. This project is not affiliated with or endorsed by Yahoo or Cboe. Their terms govern any use of that data.
- No market data is committed to this repository. `data/` is ignored by Git.
- **Public deployments should run in sample mode** (the default), so the dashboards show synthetic fixtures. The research pages also quote a few derived summary statistics from the author's local evaluation.
- **Do not expose the API publicly.** It serves no open, high, low, close, or adjusted close prices for the ETFs, but `/api/volume` returns daily share volume and `/api/volatility` returns daily `^VIX` levels for the recent window, alongside derived metrics.

---

## Ownership & License

The original code, architecture, and UI design in this repository are Copyright © 2026 **Shreyas Gaikwad**, released under the [MIT License](LICENSE).

The license does not cover third-party market data, or third-party libraries and components, which remain under their own terms.

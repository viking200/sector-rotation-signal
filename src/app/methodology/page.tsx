import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Disclosure } from "@/components/ui/disclosure";
import {
  Database,
  ShieldCheck,
  Layers,
  Wrench,
  RefreshCw,
  BarChart3,
  History,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "The analytical workflow for detecting sector rotation signals and classifying market regimes, with its limitations.",
};

const caveats = [
  {
    title: "Descriptive only",
    text: "The evaluation covers a small number of past drawdowns. It is not evidence of predictive power.",
  },
  {
    title: "Coincident vs. early warning",
    text: "Lead time counts trading days before SPY first closed 5% below its high, so a signal can precede that breach yet arrive after the peak. In data through November 30, 2026, 21 of 28 volatility spike hits came after the peak, so that signal reads as coincident rather than early warning.",
  },
  {
    title: "Frequent signals",
    text: "A signal that fires often is almost certain to appear before any drawdown. Rotation detections preceded every scored drawdown, so high recall and long lead times say little on their own.",
  },
  {
    title: "Days that are never scored",
    text: "Signals between a breach and the recovery of the prior high are excluded: 904 of 1,989 trading days through November 30, 2026. The 2022 episode lasts until December 2023 and hides the drawdowns nested inside it.",
  },
  {
    title: "Open drawdowns",
    text: "Until SPY regains its prior high, an episode's trough, depth, and average lead time are provisional.",
  },
];

const pipelineSteps = [
  {
    icon: Database,
    title: "Market Data Ingestion",
    status: "Implemented",
    description:
      "Daily EOD sector ETF OHLCV, SPY benchmark, and ^VIX index data fetched through a swappable PriceProvider interface (backed initially by yfinance).",
    inputs: ["PriceProvider API (yfinance, swappable to Tiingo / Alpha Vantage)"],
    processing: [
      "Incremental daily retrieval with 5-day overlap for late corrections",
      "Append-only Bronze Parquet snapshots per ticker (with ingested_at & source)",
      "Separate Silver tables for ETFs vs. indices in DuckDB (INSERT OR REPLACE)",
    ],
    outputs: ["Bronze raw Parquet & DuckDB", "Clean Silver OHLCV + pipeline_runs log"],
  },
  {
    icon: ShieldCheck,
    title: "Data Validation",
    status: "Implemented",
    description:
      "Systematic checks to ensure data completeness, accuracy, and consistency before promoting records to Silver storage.",
    inputs: ["Bronze raw market data"],
    processing: [
      "No duplicate (date, ticker) keys & high >= low checks",
      "Positive price & non-negative volume validation",
      "Date-gap checks against SPY's trading calendar",
      "Outlier flags for daily moves exceeding ±15%",
    ],
    outputs: ["Validated Silver dataset", "Validation audit & pipeline_runs report"],
  },
  {
    icon: Layers,
    title: "Aggregation",
    status: "Implemented",
    description:
      "Derive multi-horizon returns and rolling inputs from validated daily data for each sector.",
    inputs: ["Validated daily data"],
    processing: [
      "Returns over 1, 5, 21, and 63 trading days, plus year-to-date",
      "Rolling windows from 10 to 63 trading days",
      "Benchmark-relative calculations vs. SPY",
    ],
    outputs: ["Multi-horizon sector returns", "Benchmark-relative series"],
  },
  {
    icon: Wrench,
    title: "Feature Engineering",
    status: "Implemented",
    description:
      "Compute derived features that may capture rotation dynamics, volume divergence, and volatility divergence patterns.",
    inputs: ["Validated daily data", "Sector returns"],
    processing: [
      "Relative strength ratio vs. SPY (rsRatio) & percentile rank (rsScore)",
      "Prior 20-day volume ratio and volume z-score (volumeZScore)",
      "Count of sectors with unusually high volume",
      "10d & 20d realized volatility and SPY-relative ratio (volVsSpy)",
      "VIX − realized volatility spread (vix − sectorRealizedVol)",
      "Sector rotation score (composite metric)",
    ],
    outputs: ["Feature matrix for each trading day"],
  },
  {
    icon: RefreshCw,
    title: "Sector Rotation Detection",
    status: "Implemented",
    description:
      "Identify rotation events from changes in sector relative strength rank, checked against volume and volatility.",
    inputs: ["Feature matrix"],
    processing: [
      "Largest 10-day rank loser to largest gainer, each moving at least 30 points",
      "Volume anomaly flag: |z| ≥ 2.0 (unusually high or low)",
      "Rotation confirmation: z ≥ 2.0 (high only) in either sector within 5 days",
      "Volume event: z ≥ 2.0 in at least 3 sectors on the same day",
      "10-day cooldown per pair, counted from its last raw trigger",
      "Fixed-formula strength and confidence scores",
    ],
    outputs: ["Rotation signal events", "Signal strength scores"],
  },
  {
    icon: BarChart3,
    title: "Regime Classification",
    status: "Implemented",
    description:
      "Classify the market into one of four regimes with fixed rules on the rotation score, defensive vs. cyclical strength, SPY trend, and VIX.",
    inputs: ["Rotation score", "SPY and ^VIX features"],
    processing: [
      "Rule-based classification with fixed, untuned thresholds",
      "A new regime needs 3 consecutive readings; crisis applies at once",
      "Confidence is the share of the last 10 readings that agree, not a probability",
    ],
    outputs: ["Current regime classification", "Confidence score", "Regime history"],
  },
  {
    icon: History,
    title: "Historical Evaluation",
    status: "Implemented",
    description:
      "Describe how the fixed rules lined up with past SPY drawdowns of at least 5%, using hindsight labels.",
    inputs: ["Historical signals", "SPY closing prices"],
    processing: [
      "Match signals within 40 trading days before the −5% breach",
      "Lead time in trading days to the breach (hindsight)",
      "Precision, base rate, and recall by signal type",
    ],
    outputs: [
      "Drawdown episodes with preceding signals",
      "Per-signal outcomes",
      "Summary by signal type and period",
    ],
  },
];

// Fixed values mirrored from pipeline/{features,rotation,regimes,evaluate}.py
const summaryCards = [
  {
    icon: Database,
    stage: "Data pipeline",
    steps: "Stages 01–03",
    figures: ["Daily EOD"],
    detail:
      "Sector ETFs, SPY, and ^VIX through a PriceProvider into Bronze Parquet and DuckDB, then validated Silver tables.",
  },
  {
    icon: RefreshCw,
    stage: "Features & rotation",
    steps: "Stages 04–05",
    figures: ["63 bars", "30 points"],
    detail:
      "63-bar relative strength lookback. A rotation needs a loser and a gainer to each move at least 30 rank points over 10 bars.",
  },
  {
    icon: BarChart3,
    stage: "Regime rules",
    steps: "Stage 06",
    figures: ["VIX 20", "VIX 30"],
    detail:
      "With SPY below its 50-day average, VIX 30 or higher is crisis. VIX 20 or higher, or defensives outranking cyclicals, is risk-off.",
  },
  {
    icon: History,
    stage: "Hindsight evaluation",
    steps: "Stage 07",
    figures: ["H = 40", "−5%"],
    detail:
      "Signals are matched within 40 trading days before SPY first closes 5% below its high.",
  },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <PageHeader
        title="Methodology"
        description="The analytical workflow for processing market data, engineering features, detecting sector rotation, and classifying market regimes."
        badge="Implemented"
      />

      <Section className="py-6 sm:py-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summaryCards.map((card) => (
            <Card key={card.stage}>
              <CardContent className="pt-5">
                <div className="flex items-center gap-2 mb-3">
                  <card.icon className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-semibold">{card.stage}</h2>
                </div>
                <p className="flex flex-wrap gap-x-3 font-mono text-xl font-bold text-primary-strong">
                  {card.figures.map((figure) => (
                    <span key={figure} className="whitespace-nowrap">
                      {figure}
                    </span>
                  ))}
                </p>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  {card.detail}
                </p>
                <p className="mt-3 text-[11px] text-muted-foreground/80">
                  {card.steps}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground leading-relaxed max-w-3xl">
          Each stage below is a processing step that turns raw market data into
          rotation signals and regime classifications, implemented with Python,
          DuckDB, and Parquet. Windows and thresholds were fixed in advance and
          are not tuned against results. In live-data mode, a read-only FastAPI
          layer computes results from the Silver tables and serves them to these
          dashboards.
        </p>
      </Section>

      <Section className="py-6 sm:py-8">
        <h2 className="text-xl font-bold mb-4">Pipeline Stages</h2>
        <div className="space-y-2">
          {pipelineSteps.map((step, i) => (
            <Card key={step.title}>
              <Disclosure
                summaryClassName="px-4 py-3"
                summary={
                  <span className="flex flex-1 items-center gap-3">
                    <step.icon className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-xs font-mono text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="text-sm font-semibold">{step.title}</h3>
                    <Badge variant="secondary" className="ml-auto text-[10px]">
                      {step.status}
                    </Badge>
                  </span>
                }
              >
                <div className="border-t border-border px-4 py-4">
                  <p className="text-sm text-muted-foreground leading-relaxed mb-4 max-w-3xl">
                    {step.description}
                  </p>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {(
                      [
                        ["Inputs", step.inputs],
                        ["Processing", step.processing],
                        ["Outputs", step.outputs],
                      ] as const
                    ).map(([label, items]) => (
                      <div key={label}>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
                          {label}
                        </h4>
                        <ul className="space-y-1">
                          {items.map((item) => (
                            <li key={item} className="text-xs text-muted-foreground flex items-start gap-1.5">
                              <span className="text-primary/40">›</span>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </Disclosure>
            </Card>
          ))}
        </div>
      </Section>

      <Section className="py-6 sm:py-8">
        <h2 className="text-xl font-bold mb-4">Reading the Results</h2>
        <div className="space-y-2">
          {caveats.map((caveat, i) => (
            <Card key={caveat.title}>
              {/* The headline caveat stays open */}
              <Disclosure
                defaultOpen={i === 0}
                summaryClassName="px-4 py-3"
                summary={
                  <h3 className="text-sm font-semibold">{caveat.title}</h3>
                }
              >
                <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground leading-relaxed">
                  {caveat.text}
                </p>
              </Disclosure>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}

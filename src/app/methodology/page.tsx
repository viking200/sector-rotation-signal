import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Database,
  ShieldCheck,
  Layers,
  Wrench,
  RefreshCw,
  BarChart3,
  History,
  ArrowDown,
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

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <PageHeader
        title="Methodology"
        description="The analytical workflow for processing market data, engineering features, detecting sector rotation, and classifying market regimes."
        badge="Implemented"
      />

      <Section>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl mb-10">
          Each stage below is a processing step that turns raw market data into
          rotation signals and regime classifications, implemented with Python,
          DuckDB, and Parquet. Windows and thresholds were fixed in advance and
          are not tuned against results.
        </p>

        {/* Pipeline visualization */}
        <div className="space-y-4">
          {pipelineSteps.map((step, i) => (
            <div key={i}>
              {/* Step card */}
              <Card className="bg-card/50 hover:bg-card/80 transition-colors">
                <CardContent className="pt-6">
                  <div className="flex flex-col lg:flex-row lg:gap-8">
                    {/* Left: Header */}
                    <div className="flex items-start gap-3 mb-4 lg:mb-0 lg:w-1/3 lg:shrink-0">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                        <step.icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-primary/50">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <h3 className="font-semibold">{step.title}</h3>
                        </div>
                        <Badge variant="secondary" className="text-[10px] mt-1">
                          {step.status}
                        </Badge>
                        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    {/* Right: I/O detail */}
                    <div className="grid gap-4 sm:grid-cols-3 lg:flex-1">
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
                          Inputs
                        </h4>
                        <ul className="space-y-1">
                          {step.inputs.map((input, j) => (
                            <li key={j} className="text-xs text-muted-foreground flex items-start gap-1.5">
                              <span className="text-primary/40 mt-1">›</span>
                              {input}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
                          Processing
                        </h4>
                        <ul className="space-y-1">
                          {step.processing.map((proc, j) => (
                            <li key={j} className="text-xs text-muted-foreground flex items-start gap-1.5">
                              <span className="text-primary/40 mt-1">›</span>
                              {proc}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
                          Outputs
                        </h4>
                        <ul className="space-y-1">
                          {step.outputs.map((output, j) => (
                            <li key={j} className="text-xs text-muted-foreground flex items-start gap-1.5">
                              <span className="text-primary/40 mt-1">›</span>
                              {output}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Arrow connector */}
              {i < pipelineSteps.length - 1 && (
                <div className="flex justify-center py-2">
                  <ArrowDown className="h-5 w-5 text-muted-foreground/20" />
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <h2 className="text-xl font-bold mb-4">Reading the Results</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {caveats.map((caveat) => (
            <Card key={caveat.title} className="bg-card/50">
              <CardContent className="pt-5">
                <h3 className="text-sm font-semibold mb-2">{caveat.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {caveat.text}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}

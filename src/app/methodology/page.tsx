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
    "The planned analytical workflow for detecting sector rotation signals and classifying market regimes.",
};

const pipelineSteps = [
  {
    icon: Database,
    title: "Market Data Ingestion",
    status: "Planned",
    description:
      "Daily sector ETF data (price, volume, open interest) from market data APIs. Includes the 11 GICS sector SPDR ETFs and the S&P 500 benchmark.",
    inputs: ["Market data API (Yahoo Finance, Alpha Vantage, or similar)"],
    processing: [
      "Scheduled daily data retrieval",
      "Raw data storage in Parquet format",
      "Data quality validation and anomaly flagging",
    ],
    outputs: ["Raw price/volume dataset", "Data quality report"],
  },
  {
    icon: ShieldCheck,
    title: "Data Validation",
    status: "Planned",
    description:
      "Systematic checks to ensure data completeness, accuracy, and consistency before downstream processing.",
    inputs: ["Raw market data"],
    processing: [
      "Missing data detection and handling",
      "Outlier identification (statistical bounds checking)",
      "Cross-source consistency verification",
      "Corporate action adjustment validation",
    ],
    outputs: ["Validated, clean dataset", "Validation audit log"],
  },
  {
    icon: Layers,
    title: "Aggregation",
    status: "Planned",
    description:
      "Transform raw daily data into multi-timeframe aggregated metrics for each sector, enabling analysis across different time horizons.",
    inputs: ["Validated daily data"],
    processing: [
      "Daily, weekly, monthly aggregation",
      "Rolling window calculations (5, 10, 20, 60 day)",
      "Sector-level volume and price aggregation",
      "Benchmark-relative calculations",
    ],
    outputs: ["Multi-timeframe sector metrics", "Benchmark-relative series"],
  },
  {
    icon: Wrench,
    title: "Feature Engineering",
    status: "Planned",
    description:
      "Compute derived features that may capture rotation dynamics, volume divergence, and volatility divergence patterns.",
    inputs: ["Aggregated sector metrics"],
    processing: [
      "Relative strength index per sector (vs. S&P 500)",
      "Volume ratio (current / historical average)",
      "Cross-sector volume divergence metrics",
      "Realized volatility (rolling standard deviation of returns)",
      "Implied-realized volatility spread",
      "Sector rotation score (composite metric)",
    ],
    outputs: ["Feature matrix for each trading day", "Feature metadata"],
  },
  {
    icon: RefreshCw,
    title: "Sector Rotation Detection",
    status: "Planned",
    description:
      "Identify and quantify rotation events by analyzing changes in sector relative strength, volume patterns, and capital flow indicators.",
    inputs: ["Feature matrix"],
    processing: [
      "Relative strength trend change detection",
      "Volume anomaly detection (z-score based)",
      "Cross-sector flow direction analysis",
      "Signal strength and confidence scoring",
      "Multi-factor confirmation logic",
    ],
    outputs: ["Rotation signal events", "Signal strength scores"],
  },
  {
    icon: BarChart3,
    title: "Regime Classification",
    status: "Planned",
    description:
      "Classify the current market state into one of four regimes based on the aggregate rotation signals and market conditions.",
    inputs: ["Rotation signals", "Feature matrix"],
    processing: [
      "Rule-based regime classification (initial approach)",
      "Threshold calibration using historical data",
      "Confidence scoring for regime assignment",
      "Transition probability estimation",
    ],
    outputs: ["Current regime classification", "Confidence score", "Regime history"],
  },
  {
    icon: History,
    title: "Historical Evaluation",
    status: "Planned",
    description:
      "Back-test the detection system against historical market corrections to evaluate whether the generated signals would have provided meaningful advance notice.",
    inputs: ["Historical signals", "Known correction events"],
    processing: [
      "Signal-to-correction matching",
      "Lead time calculation",
      "True/false positive rate analysis",
      "Signal strength vs. correction magnitude correlation",
      "Out-of-sample validation",
    ],
    outputs: [
      "Detection performance metrics",
      "Lead time distribution",
      "False positive analysis",
    ],
  },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <PageHeader
        title="Methodology"
        description="The planned analytical workflow for processing market data, engineering features, detecting sector rotation, and classifying market regimes."
        badge="Planned Implementation"
      />

      <Section>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl mb-10">
          The analytical pipeline below describes the planned system architecture.
          Each stage represents a processing step that transforms raw market data
          into actionable rotation signals and regime classifications. This pipeline
          is designed for implementation using Python, DuckDB, and Parquet — the
          website currently presents the conceptual framework.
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
    </div>
  );
}

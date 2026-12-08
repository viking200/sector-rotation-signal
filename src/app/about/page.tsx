import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { projectStatus } from "@/lib/constants";
import {
  Target,
  Database,
  Code2,
  Layers,
  CheckCircle2,
  Circle,
  Loader2,
  ArrowRight,
  Lightbulb,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About",
  description:
    "Project motivation, objectives, Data Engineering focus, technology stack, and development roadmap for Sector Rotation Signals.",
};

const techStack = [
  { category: "Frontend", items: ["Next.js", "React", "TypeScript", "Tailwind CSS", "shadcn/ui", "Recharts"] },
  { category: "Data Pipeline", items: ["Python 3.13", "pandas", "DuckDB", "Parquet", "pytest"] },
  { category: "API", items: ["FastAPI", "Pydantic", "REST API"] },
  { category: "Data Sources", items: ["yfinance (PriceProvider)", "^VIX Index", "Tiingo / Alpha Vantage (swappable)"] },
  { category: "Reporting (Planned)", items: ["Interactive dashboards"] },
  { category: "Infrastructure (Planned)", items: ["Vercel (frontend)", "Docker", "Scheduled tasks"] },
];

const roadmap: { phase: string; title: string; status: "completed" | "in-progress" | "planned"; items: string[] }[] = [
  {
    phase: "Phase 1",
    title: "Website & Presentation",
    status: "completed" as const,
    items: [
      "Research-oriented website",
      "Project concept and methodology presentation",
      "Interactive sector analysis with sample data",
      "Signal visualization framework",
    ],
  },
  {
    phase: "Phase 2",
    title: "Data Pipeline",
    status: "completed" as const,
    items: [
      "Swappable PriceProvider ingestion (yfinance)",
      "Validation checks & pipeline_runs audit log",
      "Append-only Bronze & DuckDB Silver tables",
      "Per-ticker Parquet snapshots",
    ],
  },
  {
    phase: "Phase 3",
    title: "Feature Engineering",
    status: "completed" as const,
    items: [
      "Relative strength calculations",
      "Volume divergence metrics",
      "Volatility spread analysis",
      "Composite rotation scoring",
    ],
  },
  {
    phase: "Phase 4",
    title: "Analytics & Integration",
    status: "completed" as const,
    items: [
      "Regime classification engine",
      "Descriptive historical evaluation",
      "FastAPI serving analytical results",
      "Frontend integration with end-of-day data",
    ],
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <PageHeader
        title="About This Project"
        description="Motivation, objectives, engineering approach, and development roadmap for the Sector Rotation Signals research project."
      />

      {/* ─── Motivation ──────────────────────────────────── */}
      <Section className="py-6 sm:py-8" id="motivation">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Lightbulb className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Motivation</h2>
        </div>
        <div className="space-y-4 pl-[52px]">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Financial markets generate enormous volumes of data that are
            increasingly accessible through public APIs. However, turning this
            raw data into meaningful analytical insights requires a robust data
            engineering pipeline — from ingestion and validation through feature
            engineering and analytical modeling.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            This project combines a genuine financial research question — whether
            sector rotation dynamics carry predictive information about market
            regime changes — with a comprehensive data engineering implementation.
            The goal is to build a complete, end-to-end analytical system while
            producing honest research findings (including negative results).
          </p>
        </div>
      </Section>

      {/* ─── Project Objective ───────────────────────────── */}
      <Section className="py-6 sm:py-8" id="objective">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Target className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Project Objective</h2>
        </div>
        <div className="space-y-4 pl-[52px]">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Build and evaluate a data-driven system that processes sector-level
            market data through a structured analytical pipeline to examine
            whether volume and volatility divergence between sectors can serve as
            indicators of impending market regime changes.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="bg-card">
              <CardContent className="pt-4 pb-4">
                <h3 className="text-sm font-semibold mb-2">Research Deliverable</h3>
                <p className="text-xs text-muted-foreground">
                  Descriptive, empirical findings on how sector rotation signals
                  lined up with past market drawdowns, with transparent
                  methodology and honest reporting of limitations. No formal
                  hypothesis testing was performed.
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card">
              <CardContent className="pt-4 pb-4">
                <h3 className="text-sm font-semibold mb-2">Engineering Deliverable</h3>
                <p className="text-xs text-muted-foreground">
                  A complete, production-quality data pipeline demonstrating
                  modern data engineering practices in a real-world financial
                  analysis domain.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </Section>

      {/* ─── Data Engineering Focus ──────────────────────── */}
      <Section className="py-6 sm:py-8" id="engineering">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Database className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Data Engineering Focus</h2>
        </div>
        <div className="pl-[52px]">
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
            While the research question provides domain context, this project is
            primarily a Data Engineering portfolio piece. The pipeline demonstrates:
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              "Automated data ingestion from external APIs",
              "Data quality validation and cleansing",
              "Efficient analytical storage (DuckDB + Parquet)",
              "Feature engineering with domain expertise",
              "Structured analytical processing pipeline",
              "API design and frontend integration",
              "Interactive data visualization",
              "Reproducible, documented methodology",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                <ArrowRight className="h-3.5 w-3.5 text-primary/50 mt-0.5 shrink-0" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── Technology Stack ────────────────────────────── */}
      <Section className="py-6 sm:py-8" id="technology">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Code2 className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Technology Stack</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 pl-[52px]">
          {techStack.map((group, i) => (
            <Card key={i} className="bg-card">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-sm">{group.category}</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item, j) => (
                    <span
                      key={j}
                      className="text-xs font-mono bg-accent px-2 py-0.5 rounded"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>

      {/* ─── Current Status ──────────────────────────────── */}
      <Section className="py-6 sm:py-8" id="status">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Layers className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Current Project Status</h2>
        </div>
        <div className="grid gap-2 md:grid-cols-2 pl-[52px]">
          {projectStatus.phases.map((phase, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2">
              {phase.status === "completed" ? (
                <CheckCircle2 className="h-5 w-5 text-positive shrink-0" />
              ) : phase.status === "in-progress" ? (
                <Loader2 className="h-5 w-5 text-primary animate-spin shrink-0" />
              ) : (
                <Circle className="h-5 w-5 text-muted-foreground/30 shrink-0" />
              )}
              <span
                className={`text-sm ${
                  phase.status === "planned"
                    ? "text-muted-foreground/80"
                    : "text-foreground"
                }`}
              >
                {phase.name}
              </span>
              <Badge
                variant={
                  phase.status === "completed"
                    ? "success"
                    : phase.status === "in-progress"
                    ? "default"
                    : "secondary"
                }
                className="ml-auto shrink-0 text-[10px]"
              >
                {phase.status === "in-progress" ? "In Progress" : phase.status === "completed" ? "Complete" : "Planned"}
              </Badge>
            </div>
          ))}
        </div>
      </Section>

      {/* ─── Roadmap ─────────────────────────────────────── */}
      <Section className="py-6 sm:py-8" id="roadmap">
        <h2 className="text-xl font-bold mb-4">Development Roadmap</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {roadmap.map((phase, i) => (
            <Card key={i} className="bg-card">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">
                    <span className="text-primary/50 font-mono mr-2">{phase.phase}</span>
                    {phase.title}
                  </CardTitle>
                  <Badge
                    variant={phase.status === "completed" ? "success" : phase.status === "in-progress" ? "default" : "secondary"}
                    className="text-[10px]"
                  >
                    {phase.status === "completed" ? "Complete" : phase.status === "in-progress" ? "In Progress" : "Planned"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <ul className="space-y-1.5">
                  {phase.items.map((item, j) => (
                    <li key={j} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <ArrowRight className="h-3 w-3 text-primary/40 mt-0.5 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}

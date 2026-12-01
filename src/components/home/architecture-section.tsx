import { Section } from "@/components/layout/section";
import { Card, CardContent } from "@/components/ui/card";
import {
  Globe,
  Database,
  Cpu,
  BarChart3,
  Server,
  Layout,
} from "lucide-react";

const layers = [
  {
    icon: Layout,
    title: "Presentation",
    tech: "Next.js, React, Tailwind CSS",
    description: "Interactive research website and analytical dashboard",
    status: "Completed",
  },
  {
    icon: Server,
    title: "API Layer",
    tech: "FastAPI (planned)",
    description: "REST API serving analytical results to the frontend",
    status: "Planned",
  },
  {
    icon: Cpu,
    title: "Analytics Engine",
    tech: "Python, pandas (planned)",
    description: "Feature engineering, rotation detection, regime classification",
    status: "Planned",
  },
  {
    icon: Database,
    title: "Storage",
    tech: "DuckDB, Parquet (planned)",
    description: "Efficient analytical storage for time-series market data",
    status: "Planned",
  },
  {
    icon: Globe,
    title: "Data Ingestion",
    tech: "PriceProvider / yfinance",
    description: "Daily EOD ingestion of sector ETF OHLCV, SPY benchmark, and ^VIX",
    status: "In Progress",
  },
  {
    icon: BarChart3,
    title: "Reporting",
    tech: "Power BI (planned)",
    description: "Additional reporting and visualization capabilities",
    status: "Planned",
  },
];

export function ArchitectureSection() {
  return (
    <Section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Project Architecture
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            The full system is being developed in phases. The current focus is on
            establishing the presentation layer, with data engineering
            components to follow.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {layers.map((layer, i) => (
            <Card key={i} className="bg-card/50 hover:bg-card/80 transition-colors">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <layer.icon className="h-5 w-5 text-primary" />
                  </div>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      layer.status === "Completed"
                        ? "bg-emerald-500/10 text-emerald-500"
                        : layer.status === "In Progress"
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {layer.status}
                  </span>
                </div>
                <h3 className="font-semibold mb-1">{layer.title}</h3>
                <p className="text-xs font-mono text-primary/70 mb-2">
                  {layer.tech}
                </p>
                <p className="text-sm text-muted-foreground">
                  {layer.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Section>
  );
}

import { Section } from "@/components/layout/section";
import { ArrowRight, Database, Cog, BarChart3, Bell } from "lucide-react";

const steps = [
  { icon: Database, label: "Market Data", sub: "Sector ETF data" },
  { icon: Cog, label: "Processing", sub: "Validation & aggregation" },
  { icon: BarChart3, label: "Analysis", sub: "Feature engineering" },
  { icon: Bell, label: "Signals", sub: "Regime classification" },
];

export function SystemOverview() {
  return (
    <Section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            How the System Works
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            A planned data pipeline will process market data through multiple
            stages to generate rotation signals and regime classifications.
          </p>
        </div>

        {/* Pipeline flow */}
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-2">
          {steps.map((step, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="flex flex-col items-center gap-2 rounded-lg border border-border/60 bg-card/50 px-6 py-5 min-w-[140px]">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <step.icon className="h-5 w-5 text-primary" />
                </div>
                <span className="text-sm font-semibold">{step.label}</span>
                <span className="text-xs text-muted-foreground">{step.sub}</span>
              </div>
              {i < steps.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 text-muted-foreground/40 sm:block" />
              )}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

"use client";

import { Section } from "@/components/layout/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart } from "@/components/charts/line-chart";
import { SampleDataBadge } from "@/components/charts/sample-data-badge";
import { sampleHomeSignalData } from "@/data/sample-data";
import { SERIES_COLORS } from "@/lib/chart-config";

export function ExampleSignal() {
  return (
    <Section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Example Signal Visualization
          </h2>
            <p className="mt-2 max-w-3xl text-muted-foreground">
              A simplified example of the type of multi-factor signal the system
              aims to produce — showing how relative strength ratio, 20-day
              realized volatility, and volume ratio might move in relation to
              regime changes.
            </p>
          </div>

          <Card className="bg-card">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base font-medium">
                Multi-Factor Signal — Sample Demonstration
              </CardTitle>
              <SampleDataBadge compact />
            </CardHeader>
            <CardContent>
              <LineChart
                data={sampleHomeSignalData}
                dataKeys={[
                  { key: "rsRatio", color: SERIES_COLORS.primary, name: "RS Ratio (vs SPY)", yAxisId: "left" },
                  { key: "volumeRatio", color: SERIES_COLORS.violet, name: "Volume Ratio", yAxisId: "left" },
                  { key: "realizedVol20d", color: SERIES_COLORS.rose, name: "20d Realized Vol (%)", yAxisId: "right" },
                ]}
              height={350}
              showLegend
              yAxisFormatter={(v) => v.toFixed(2)}
              rightYAxisFormatter={(v) => `${v}%`}
            />
            {/* Regime band labels */}
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-positive" />
                Risk-On
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-regime-rotation" />
                Rotation
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-risk" />
                Risk-Off
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-regime-crisis" />
                Crisis
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </Section>
  );
}

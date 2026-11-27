"use client";

import { useState, useEffect } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BarChart } from "@/components/charts/bar-chart";
import { LineChart } from "@/components/charts/line-chart";
import { SampleDataBadge } from "@/components/charts/sample-data-badge";
import { useDataService } from "@/hooks/use-data-service";
import { formatPercent } from "@/lib/utils";
import { sectorColors, sectorAbbreviations } from "@/lib/constants";
import { getSectorColor } from "@/lib/chart-config";
import type {
  SectorPerformance,
  VolumeDataPoint,
  VolatilityDataPoint,
  SectorRelativeStrength,
  RotationScore,
} from "@/data/types";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";

export default function SectorsPage() {
  const dataService = useDataService();
  const [performance, setPerformance] = useState<SectorPerformance[]>([]);
  const [volumeData, setVolumeData] = useState<VolumeDataPoint[]>([]);
  const [volatilityData, setVolatilityData] = useState<VolatilityDataPoint[]>([]);
  const [relativeStrength, setRelativeStrength] = useState<SectorRelativeStrength[]>([]);
  const [rotationScores, setRotationScores] = useState<RotationScore[]>([]);

  useEffect(() => {
    async function loadData() {
      const [perf, vol, volat, rs, rot] = await Promise.all([
        dataService.getSectorPerformance(),
        dataService.getVolumeData(),
        dataService.getVolatilityData(),
        dataService.getRelativeStrength(),
        dataService.getRotationScores(),
      ]);
      setPerformance(perf);
      setVolumeData(vol);
      setVolatilityData(volat);
      setRelativeStrength(rs);
      setRotationScores(rot);
    }
    loadData();
  }, [dataService]);

  const trendIcon = (trend: string) => {
    if (trend === "improving") return <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />;
    if (trend === "declining") return <TrendingDown className="h-3.5 w-3.5 text-red-400" />;
    return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
  };

  // Prepare bar chart data for monthly performance
  const monthlyPerfData = performance.map((s) => ({
    name: sectorAbbreviations[s.sector] || s.sector.slice(0, 4),
    monthly: s.monthly,
  }));

  // Get the latest volume data for each sector
  const latestVolume: Record<string, VolumeDataPoint> = {};
  volumeData.forEach((v) => {
    if (!latestVolume[v.sector] || v.date > latestVolume[v.sector].date) {
      latestVolume[v.sector] = v;
    }
  });

  const latestVolumeEntries = Object.values(latestVolume);
  const volumeBarData = latestVolumeEntries.map((v) => ({
    name: sectorAbbreviations[v.sector] || v.sector.slice(0, 4),
    sector: v.sector,
    volumeRatio: v.volumeRatio,
  }));

  // Prepare volatility comparison
  const latestVolatility: Record<string, VolatilityDataPoint> = {};
  volatilityData.forEach((v) => {
    if (!latestVolatility[v.sector] || v.date > latestVolatility[v.sector].date) {
      latestVolatility[v.sector] = v;
    }
  });

  const volCompareData = Object.values(latestVolatility).map((v) => ({
    name: sectorAbbreviations[v.sector] || v.sector.slice(0, 4),
    realized: v.realizedVol,
    implied: v.impliedVol,
  }));

  // Prepare rotation heatmap
  const latestRotation = rotationScores.length > 0 ? rotationScores[rotationScores.length - 1] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <PageHeader
          title="Sector Analysis"
          description="Interactive sector analysis dashboard using sample data. Explore performance, relative strength, volume, and volatility metrics across GICS sectors."
          badge="Sample Data"
        />
      </div>

      <SampleDataBadge />

      <Section>
        <Tabs defaultValue="performance">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="relative-strength">Relative Strength</TabsTrigger>
            <TabsTrigger value="volume">Volume</TabsTrigger>
            <TabsTrigger value="volatility">Volatility</TabsTrigger>
            <TabsTrigger value="rotation">Rotation</TabsTrigger>
          </TabsList>

          {/* ─── Performance Tab ──────────────────────────────── */}
          <TabsContent value="performance">
            <div className="space-y-6 mt-6">
              {/* Performance chart */}
              <Card className="bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base">Monthly Performance by Sector</CardTitle>
                </CardHeader>
                <CardContent>
                  <BarChart
                    data={monthlyPerfData}
                    dataKey="monthly"
                    xAxisKey="name"
                    height={300}
                    colorByValue
                    yAxisFormatter={(v) => `${v}%`}
                  />
                </CardContent>
              </Card>

              {/* Performance table */}
              <Card className="bg-card/50 overflow-hidden">
                <CardHeader>
                  <CardTitle className="text-base">Sector Performance Summary</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border/40">
                          <th className="text-left font-medium text-muted-foreground px-4 py-3">Sector</th>
                          <th className="text-right font-medium text-muted-foreground px-3 py-3">Daily</th>
                          <th className="text-right font-medium text-muted-foreground px-3 py-3">Weekly</th>
                          <th className="text-right font-medium text-muted-foreground px-3 py-3">Monthly</th>
                          <th className="text-right font-medium text-muted-foreground px-3 py-3">Quarterly</th>
                          <th className="text-right font-medium text-muted-foreground px-3 py-3">YTD</th>
                          <th className="text-right font-medium text-muted-foreground px-3 py-3">RS</th>
                          <th className="text-center font-medium text-muted-foreground px-3 py-3">Trend</th>
                        </tr>
                      </thead>
                      <tbody>
                        {performance.map((s, i) => (
                          <tr key={i} className="border-b border-border/20 hover:bg-accent/30 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: getSectorColor(s.sector) }}
                                />
                                <span className="font-medium text-xs">{s.sector}</span>
                                <span className="text-xs text-muted-foreground font-mono">
                                  {s.ticker}
                                </span>
                              </div>
                            </td>
                            <td className={`text-right px-3 py-3 text-xs font-mono ${s.daily >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {formatPercent(s.daily)}
                            </td>
                            <td className={`text-right px-3 py-3 text-xs font-mono ${s.weekly >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {formatPercent(s.weekly)}
                            </td>
                            <td className={`text-right px-3 py-3 text-xs font-mono ${s.monthly >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {formatPercent(s.monthly)}
                            </td>
                            <td className={`text-right px-3 py-3 text-xs font-mono ${s.quarterly >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {formatPercent(s.quarterly)}
                            </td>
                            <td className={`text-right px-3 py-3 text-xs font-mono ${s.ytd >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {formatPercent(s.ytd)}
                            </td>
                            <td className="text-right px-3 py-3 text-xs font-mono text-foreground">
                              {s.relativeStrength}
                            </td>
                            <td className="text-center px-3 py-3">
                              {trendIcon(s.rsTrend)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ─── Relative Strength Tab ───────────────────────── */}
          <TabsContent value="relative-strength">
            <div className="space-y-6 mt-6">
              <Card className="bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base">Sector Relative Strength Ranking</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {relativeStrength.map((rs, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-xs font-mono text-muted-foreground/50 w-5 text-right">
                          {rs.rank}
                        </span>
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: getSectorColor(rs.sector) }}
                        />
                        <span className="text-sm font-medium w-48 truncate">{rs.sector}</span>
                        <div className="flex-1">
                          <div className="relative h-6 rounded bg-muted/30 overflow-hidden">
                            <div
                              className="absolute inset-y-0 left-0 rounded bg-primary/20"
                              style={{ width: `${Math.min(rs.rs * 50, 100)}%` }}
                            />
                            <div className="absolute inset-y-0 flex items-center px-2">
                              <span className="text-xs font-mono">{rs.rs.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground font-mono w-12 text-right">
                          MA: {rs.rsMA.toFixed(2)}
                        </span>
                        <div className="w-5">{trendIcon(rs.trend)}</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ─── Volume Tab ──────────────────────────────────── */}
          <TabsContent value="volume">
            <div className="space-y-6 mt-6">
              <Card className="bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base">Volume Ratio by Sector (Current / Average)</CardTitle>
                </CardHeader>
                <CardContent>
                  <BarChart
                    data={volumeBarData}
                    dataKey="volumeRatio"
                    xAxisKey="name"
                    height={300}
                    colorByValue={false}
                    colors={volumeBarData.map((v) => getSectorColor(v.sector))}
                    yAxisFormatter={(v) => `${v}x`}
                  />
                </CardContent>
              </Card>

              {/* Volume anomalies */}
              <Card className="bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base">Recent Volume Anomalies</CardTitle>
                </CardHeader>
                <CardContent>
                  {(() => {
                    const recentAnomalies = volumeData
                      .filter((v) => v.anomaly)
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 10);
                    if (recentAnomalies.length === 0) {
                      return <p className="text-sm text-muted-foreground">No volume anomalies detected in sample data.</p>;
                    }
                    return (
                      <div className="space-y-2">
                        {recentAnomalies.map((a, i) => (
                          <div key={i} className="flex items-center justify-between py-2 border-b border-border/20 last:border-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: getSectorColor(a.sector) }}
                              />
                              <span className="text-sm">{a.sector}</span>
                              <span className="text-xs text-muted-foreground">{a.date}</span>
                            </div>
                            <Badge variant={a.volumeRatio > 1.5 ? "warning" : "secondary"} className="text-[10px]">
                              {a.volumeRatio.toFixed(2)}x
                            </Badge>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ─── Volatility Tab ──────────────────────────────── */}
          <TabsContent value="volatility">
            <div className="space-y-6 mt-6">
              <Card className="bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base">Realized vs. Implied Volatility Comparison</CardTitle>
                </CardHeader>
                <CardContent>
                  <BarChart
                    data={volCompareData}
                    bars={[
                      { key: "realized", color: "hsl(199, 89%, 48%)", name: "Realized Vol (%)" },
                      { key: "implied", color: "hsl(30, 80%, 55%)", name: "Implied Vol (%)" },
                    ]}
                    xAxisKey="name"
                    height={300}
                    showLegend
                    yAxisFormatter={(v) => `${v}%`}
                  />
                </CardContent>
              </Card>

              <Card className="bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base">Realized vs. Implied Volatility by Sector</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {Object.values(latestVolatility).map((v, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: getSectorColor(v.sector) }}
                        />
                        <span className="text-xs font-medium w-40 truncate">{v.sector}</span>
                        <div className="flex-1 grid grid-cols-3 gap-4 text-xs font-mono">
                          <div>
                            <span className="text-muted-foreground/50 block text-[10px]">Realized</span>
                            {v.realizedVol.toFixed(1)}%
                          </div>
                          <div>
                            <span className="text-muted-foreground/50 block text-[10px]">Implied</span>
                            {v.impliedVol.toFixed(1)}%
                          </div>
                          <div>
                            <span className="text-muted-foreground/50 block text-[10px]">Spread</span>
                            <span className={v.volSpread > 3 ? "text-amber-400" : ""}>
                              {v.volSpread > 0 ? "+" : ""}{v.volSpread.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ─── Rotation Tab ────────────────────────────────── */}
          <TabsContent value="rotation">
            <div className="space-y-6 mt-6">
              {/* Rotation score time series */}
              <Card className="bg-card/50">
                <CardHeader>
                  <CardTitle className="text-base">Aggregate Rotation Score Over Time</CardTitle>
                </CardHeader>
                <CardContent>
                  <LineChart
                    data={rotationScores.map((r) => ({
                      date: r.date,
                      score: r.score,
                    }))}
                    dataKeys={[
                      { key: "score", color: "hsl(45, 90%, 55%)", name: "Rotation Score" },
                    ]}
                    height={250}
                    yAxisFormatter={(v) => `${v}`}
                  />
                  <p className="text-xs text-muted-foreground mt-3">
                    Higher scores indicate greater rotation activity across sectors.
                    Score range: 0 (minimal rotation) to 100 (extreme rotation).
                  </p>
                </CardContent>
              </Card>

              {/* Sector rotation heatmap */}
              {latestRotation && (
                <Card className="bg-card/50">
                  <CardHeader>
                    <CardTitle className="text-base">Current Sector Rotation Scores</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {Object.entries(latestRotation.sectors).map(([sector, score]) => {
                        const intensity = score / 100;
                        const hue = 160 - intensity * 120; // green(160) to red(40)
                        return (
                          <div
                            key={sector}
                            className="rounded-lg border border-border/30 p-3 text-center"
                            style={{
                              backgroundColor: `hsla(${hue}, 60%, 45%, 0.1)`,
                            }}
                          >
                            <span className="text-xs text-muted-foreground block truncate">
                              {sectorAbbreviations[sector] || sector.slice(0, 4)}
                            </span>
                            <span
                              className="text-lg font-bold font-mono"
                              style={{ color: `hsl(${hue}, 60%, 55%)` }}
                            >
                              {score}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground mt-4">
                      Individual sector scores indicate the degree of rotation activity
                      affecting each sector. Higher values (warmer colors) suggest
                      more significant capital flow changes.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </Section>
    </div>
  );
}

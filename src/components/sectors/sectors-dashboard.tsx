"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart } from "@/components/charts/bar-chart";
import { LineChart } from "@/components/charts/line-chart";
import { AreaChart } from "@/components/charts/area-chart";
import { SampleDataBadge } from "@/components/charts/sample-data-badge";
import { useDataService } from "@/hooks/use-data-service";
import { formatPercent } from "@/lib/utils";
import { sectorAbbreviations } from "@/lib/constants";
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
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

// ─── Sort Types ─────────────────────────────────────────────────────
type SortKey =
  | "sector"
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "ytd"
  | "relativeStrength";
type SortDir = "asc" | "desc";

const SECTORS = Object.keys(sectorAbbreviations);

// ─── Dashboard Loading Skeleton ─────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-96" />
      <div className="space-y-4">
        <Skeleton className="h-[300px] w-full rounded-lg" />
        <Skeleton className="h-[400px] w-full rounded-lg" />
      </div>
    </div>
  );
}

// ─── Sort Header ────────────────────────────────────────────────────
function SortHeader({
  label,
  sortKey: key,
  currentSortKey,
  currentSortDir,
  onSort,
  align = "right",
}: {
  label: string;
  sortKey: SortKey;
  currentSortKey: SortKey;
  currentSortDir: SortDir;
  onSort: (key: SortKey) => void;
  align?: "left" | "right" | "center";
}) {
  const isActive = currentSortKey === key;
  const alignClass =
    align === "left"
      ? "text-left justify-start"
      : align === "center"
      ? "text-center justify-center"
      : "text-right justify-end";

  return (
    <th className={`font-medium text-muted-foreground px-3 py-3 ${align === "left" ? "px-4" : ""}`}>
      <button
        className={`inline-flex items-center gap-1 hover:text-foreground transition-colors ${alignClass} w-full ${
          isActive ? "text-foreground" : ""
        }`}
        onClick={() => onSort(key)}
      >
        {label}
        {isActive ? (
          currentSortDir === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-30" />
        )}
      </button>
    </th>
  );
}

// ─── Sector Selector ────────────────────────────────────────────────
function SectorSelector({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (sector: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 mb-4">
      {SECTORS.map((sector) => {
        const abbr = sectorAbbreviations[sector];
        const isActive = selected === sector;
        return (
          <button
            key={sector}
            onClick={() => onSelect(sector)}
            className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors border ${
              isActive
                ? "bg-primary/15 text-primary border-primary/30"
                : "bg-card/50 text-muted-foreground border-border/40 hover:bg-accent/50 hover:text-foreground"
            }`}
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full mr-1.5"
              style={{ backgroundColor: getSectorColor(sector) }}
            />
            {abbr}
          </button>
        );
      })}
    </div>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────
export function SectorsDashboard() {
  const dataService = useDataService();
  const [performance, setPerformance] = useState<SectorPerformance[]>([]);
  const [volumeData, setVolumeData] = useState<VolumeDataPoint[]>([]);
  const [volatilityData, setVolatilityData] = useState<VolatilityDataPoint[]>(
    []
  );
  const [relativeStrength, setRelativeStrength] = useState<
    SectorRelativeStrength[]
  >([]);
  const [rotationScores, setRotationScores] = useState<RotationScore[]>([]);
  const [loading, setLoading] = useState(true);

  // Sort state
  const [sortKey, setSortKey] = useState<SortKey>("relativeStrength");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Sector drill-down state
  const [volumeSector, setVolumeSector] = useState("Technology");
  const [volatilitySector, setVolatilitySector] = useState("Technology");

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
      setLoading(false);
    }
    loadData();
  }, [dataService]);

  // Sort handler
  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortKey(key);
        setSortDir(key === "sector" ? "asc" : "desc");
      }
    },
    [sortKey]
  );

  // Sorted performance data
  const sortedPerformance = useMemo(() => {
    return [...performance].sort((a, b) => {
      let aVal: string | number;
      let bVal: string | number;
      if (sortKey === "sector") {
        aVal = a.sector;
        bVal = b.sector;
      } else {
        aVal = a[sortKey];
        bVal = b[sortKey];
      }
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDir === "asc"
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }
      return sortDir === "asc"
        ? (aVal as number) - (bVal as number)
        : (bVal as number) - (aVal as number);
    });
  }, [performance, sortKey, sortDir]);

  // Sector-filtered time series
  const sectorVolumeHistory = useMemo(
    () =>
      volumeData
        .filter((v) => v.sector === volumeSector)
        .map((v) => ({
          date: v.date,
          volumeRatio: v.volumeRatio,
        })),
    [volumeData, volumeSector]
  );

  const sectorVolatilityHistory = useMemo(
    () =>
      volatilityData
        .filter((v) => v.sector === volatilitySector)
        .map((v) => ({
          date: v.date,
          realized: v.realizedVol,
          implied: v.impliedVol,
          spread: v.volSpread,
        })),
    [volatilityData, volatilitySector]
  );

  const trendIcon = (trend: string) => {
    if (trend === "improving")
      return <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />;
    if (trend === "declining")
      return <TrendingDown className="h-3.5 w-3.5 text-red-400" />;
    return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  // Prepare chart data
  const monthlyPerfData = performance.map((s) => ({
    name: sectorAbbreviations[s.sector] || s.sector.slice(0, 4),
    monthly: s.monthly,
  }));

  const latestVolume: Record<string, VolumeDataPoint> = {};
  volumeData.forEach((v) => {
    if (!latestVolume[v.sector] || v.date > latestVolume[v.sector].date) {
      latestVolume[v.sector] = v;
    }
  });

  const volumeBarData = Object.values(latestVolume).map((v) => ({
    name: sectorAbbreviations[v.sector] || v.sector.slice(0, 4),
    sector: v.sector,
    volumeRatio: v.volumeRatio,
  }));

  const latestVolatility: Record<string, VolatilityDataPoint> = {};
  volatilityData.forEach((v) => {
    if (
      !latestVolatility[v.sector] ||
      v.date > latestVolatility[v.sector].date
    ) {
      latestVolatility[v.sector] = v;
    }
  });

  const volCompareData = Object.values(latestVolatility).map((v) => ({
    name: sectorAbbreviations[v.sector] || v.sector.slice(0, 4),
    realized: v.realizedVol,
    implied: v.impliedVol,
  }));

  const latestRotation =
    rotationScores.length > 0
      ? rotationScores[rotationScores.length - 1]
      : null;

  return (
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
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-base">
                Monthly Performance by Sector
              </CardTitle>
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

          <Card className="bg-card/50 overflow-hidden">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  Sector Performance Summary
                </CardTitle>
                <span className="text-xs text-muted-foreground/50">
                  Click column headers to sort
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/40">
                      <SortHeader
                        label="Sector"
                        sortKey="sector"
                        currentSortKey={sortKey}
                        currentSortDir={sortDir}
                        onSort={handleSort}
                        align="left"
                      />
                      <SortHeader
                        label="Daily"
                        sortKey="daily"
                        currentSortKey={sortKey}
                        currentSortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortHeader
                        label="Weekly"
                        sortKey="weekly"
                        currentSortKey={sortKey}
                        currentSortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortHeader
                        label="Monthly"
                        sortKey="monthly"
                        currentSortKey={sortKey}
                        currentSortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortHeader
                        label="Quarterly"
                        sortKey="quarterly"
                        currentSortKey={sortKey}
                        currentSortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortHeader
                        label="YTD"
                        sortKey="ytd"
                        currentSortKey={sortKey}
                        currentSortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortHeader
                        label="RS"
                        sortKey="relativeStrength"
                        currentSortKey={sortKey}
                        currentSortDir={sortDir}
                        onSort={handleSort}
                      />
                      <th className="text-center font-medium text-muted-foreground px-3 py-3">
                        Trend
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedPerformance.map((s, i) => (
                      <tr
                        key={i}
                        className="border-b border-border/20 hover:bg-accent/30 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: getSectorColor(s.sector),
                              }}
                            />
                            <span className="font-medium text-xs">
                              {s.sector}
                            </span>
                            <span className="text-xs text-muted-foreground font-mono">
                              {s.ticker}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`text-right px-3 py-3 text-xs font-mono ${
                            s.daily >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {formatPercent(s.daily)}
                        </td>
                        <td
                          className={`text-right px-3 py-3 text-xs font-mono ${
                            s.weekly >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {formatPercent(s.weekly)}
                        </td>
                        <td
                          className={`text-right px-3 py-3 text-xs font-mono ${
                            s.monthly >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {formatPercent(s.monthly)}
                        </td>
                        <td
                          className={`text-right px-3 py-3 text-xs font-mono ${
                            s.quarterly >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {formatPercent(s.quarterly)}
                        </td>
                        <td
                          className={`text-right px-3 py-3 text-xs font-mono ${
                            s.ytd >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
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
              <CardTitle className="text-base">
                Sector Relative Strength Ranking
              </CardTitle>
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
                      style={{
                        backgroundColor: getSectorColor(rs.sector),
                      }}
                    />
                    <span className="text-sm font-medium w-48 truncate">
                      {rs.sector}
                    </span>
                    <div className="flex-1">
                      <div className="relative h-6 rounded bg-muted/30 overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 rounded bg-primary/20"
                          style={{
                            width: `${Math.min(rs.rs * 50, 100)}%`,
                          }}
                        />
                        <div className="absolute inset-y-0 flex items-center px-2">
                          <span className="text-xs font-mono">
                            {rs.rs.toFixed(2)}
                          </span>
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
              <CardTitle className="text-base">
                Volume Ratio by Sector (Current / Average)
              </CardTitle>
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

          {/* Sector volume drill-down */}
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-base">
                Volume Ratio History — {volumeSector}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SectorSelector
                selected={volumeSector}
                onSelect={setVolumeSector}
              />
              <AreaChart
                data={sectorVolumeHistory}
                dataKeys={[
                  {
                    key: "volumeRatio",
                    color: getSectorColor(volumeSector),
                    name: "Volume Ratio",
                  },
                ]}
                height={250}
                yAxisFormatter={(v) => `${v}x`}
              />
              <p className="text-xs text-muted-foreground mt-3">
                120-day volume ratio (current volume / historical average) for{" "}
                {sectorAbbreviations[volumeSector]}. Values above 1.5× or below
                0.6× are flagged as anomalies.
              </p>
            </CardContent>
          </Card>

          {/* Volume anomalies */}
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-base">
                Recent Volume Anomalies
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                const recentAnomalies = volumeData
                  .filter((v) => v.anomaly)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 10);
                if (recentAnomalies.length === 0) {
                  return (
                    <p className="text-sm text-muted-foreground">
                      No volume anomalies detected in sample data.
                    </p>
                  );
                }
                return (
                  <div className="space-y-2">
                    {recentAnomalies.map((a, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between py-2 border-b border-border/20 last:border-0"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: getSectorColor(a.sector),
                            }}
                          />
                          <span className="text-sm">{a.sector}</span>
                          <span className="text-xs text-muted-foreground">
                            {a.date}
                          </span>
                        </div>
                        <Badge
                          variant={
                            a.volumeRatio > 1.5 ? "warning" : "secondary"
                          }
                          className="text-[10px]"
                        >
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
              <CardTitle className="text-base">
                Realized vs. Implied Volatility Comparison
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BarChart
                data={volCompareData}
                bars={[
                  {
                    key: "realized",
                    color: "hsl(199, 89%, 48%)",
                    name: "Realized Vol (%)",
                  },
                  {
                    key: "implied",
                    color: "hsl(30, 80%, 55%)",
                    name: "Implied Vol (%)",
                  },
                ]}
                xAxisKey="name"
                height={300}
                showLegend
                yAxisFormatter={(v) => `${v}%`}
              />
            </CardContent>
          </Card>

          {/* Sector volatility drill-down */}
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-base">
                Volatility History — {volatilitySector}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SectorSelector
                selected={volatilitySector}
                onSelect={setVolatilitySector}
              />
              <LineChart
                data={sectorVolatilityHistory}
                dataKeys={[
                  {
                    key: "realized",
                    color: "hsl(199, 89%, 48%)",
                    name: "Realized Vol",
                    yAxisId: "left",
                  },
                  {
                    key: "implied",
                    color: "hsl(30, 80%, 55%)",
                    name: "Implied Vol",
                    yAxisId: "left",
                  },
                  {
                    key: "spread",
                    color: "hsl(45, 90%, 55%)",
                    name: "Vol Spread",
                    yAxisId: "right",
                    dashed: true,
                  },
                ]}
                height={250}
                showLegend
                yAxisFormatter={(v) => `${v}%`}
                rightYAxisFormatter={(v) => `${v}%`}
              />
              <p className="text-xs text-muted-foreground mt-3">
                120-day realized volatility, implied volatility, and
                implied–realized spread for{" "}
                {sectorAbbreviations[volatilitySector]}. A widening spread may
                indicate rising uncertainty.
              </p>
            </CardContent>
          </Card>

          {/* Per-sector volatility grid */}
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-base">
                Latest Volatility by Sector
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.values(latestVolatility).map((v, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: getSectorColor(v.sector),
                      }}
                    />
                    <span className="text-xs font-medium w-40 truncate">
                      {v.sector}
                    </span>
                    <div className="flex-1 grid grid-cols-3 gap-4 text-xs font-mono">
                      <div>
                        <span className="text-muted-foreground/50 block text-[10px]">
                          Realized
                        </span>
                        {v.realizedVol.toFixed(1)}%
                      </div>
                      <div>
                        <span className="text-muted-foreground/50 block text-[10px]">
                          Implied
                        </span>
                        {v.impliedVol.toFixed(1)}%
                      </div>
                      <div>
                        <span className="text-muted-foreground/50 block text-[10px]">
                          Spread
                        </span>
                        <span
                          className={
                            v.volSpread > 3 ? "text-amber-400" : ""
                          }
                        >
                          {v.volSpread > 0 ? "+" : ""}
                          {v.volSpread.toFixed(1)}%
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
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-base">
                Aggregate Rotation Score Over Time
              </CardTitle>
            </CardHeader>
            <CardContent>
              <LineChart
                data={rotationScores.map((r) => ({
                  date: r.date,
                  score: r.score,
                }))}
                dataKeys={[
                  {
                    key: "score",
                    color: "hsl(45, 90%, 55%)",
                    name: "Rotation Score",
                  },
                ]}
                height={250}
                yAxisFormatter={(v) => `${v}`}
              />
              <p className="text-xs text-muted-foreground mt-3">
                Higher scores indicate greater rotation activity across
                sectors. Score range: 0 (minimal rotation) to 100 (extreme
                rotation).
              </p>
            </CardContent>
          </Card>

          {latestRotation && (
            <Card className="bg-card/50">
              <CardHeader>
                <CardTitle className="text-base">
                  Current Sector Rotation Scores
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {Object.entries(latestRotation.sectors).map(
                    ([sector, score]) => {
                      const intensity = score / 100;
                      const hue = 160 - intensity * 120;
                      return (
                        <div
                          key={sector}
                          className="rounded-lg border border-border/30 p-3 text-center"
                          style={{
                            backgroundColor: `hsla(${hue}, 60%, 45%, 0.1)`,
                          }}
                        >
                          <span className="text-xs text-muted-foreground block truncate">
                            {sectorAbbreviations[sector] ||
                              sector.slice(0, 4)}
                          </span>
                          <span
                            className="text-lg font-bold font-mono"
                            style={{ color: `hsl(${hue}, 60%, 55%)` }}
                          >
                            {score}
                          </span>
                        </div>
                      );
                    }
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-4">
                  Individual sector scores indicate the degree of rotation
                  activity affecting each sector. Higher values (warmer colors)
                  suggest more significant capital flow changes.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </TabsContent>
    </Tabs>
  );
}

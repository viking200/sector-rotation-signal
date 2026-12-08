"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart } from "@/components/charts/bar-chart";
import { LineChart } from "@/components/charts/line-chart";
import { AreaChart } from "@/components/charts/area-chart";
import { DataLoadError, DataNotice } from "@/components/charts/data-notice";
import { useDataService } from "@/hooks/use-data-service";
import { formatPercent } from "@/lib/utils";
import { IS_LIVE_DATA, SECTOR_TICKERS, tickerToSector } from "@/lib/constants";
import { getSectorColor, SERIES_COLORS } from "@/lib/chart-config";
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
  | "ticker"
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "ytd"
  | "rsScore";
type SortDir = "asc" | "desc";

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

// ─── Sector Selector (keyed by ticker) ──────────────────────────────
function SectorSelector({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (ticker: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 mb-4">
      {SECTOR_TICKERS.map((ticker) => {
        const isActive = selected === ticker;
        return (
          <button
            key={ticker}
            onClick={() => onSelect(ticker)}
            title={tickerToSector[ticker]}
            className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors border ${
              isActive
                ? "bg-primary/10 text-primary-strong border-primary/40"
                : "bg-card text-muted-foreground border-border hover:bg-accent/50 hover:text-foreground"
            }`}
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full mr-1.5"
              style={{ backgroundColor: getSectorColor(ticker) }}
            />
            {ticker}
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
  const [failed, setFailed] = useState(false);

  // Sort state
  const [sortKey, setSortKey] = useState<SortKey>("rsScore");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Sector drill-down state (keyed by ticker)
  const [volumeTicker, setVolumeTicker] = useState("XLK");
  const [volatilityTicker, setVolatilityTicker] = useState("XLK");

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
    loadData().catch((error) => {
      console.error(error);
      setFailed(true);
    });
  }, [dataService]);

  // Sort handler
  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortKey(key);
        setSortDir(key === "ticker" ? "asc" : "desc");
      }
    },
    [sortKey]
  );

  // Sorted performance data
  const sortedPerformance = useMemo(() => {
    return [...performance].sort((a, b) => {
      if (sortKey === "ticker") {
        const aName = tickerToSector[a.ticker] || a.ticker;
        const bName = tickerToSector[b.ticker] || b.ticker;
        return sortDir === "asc"
          ? aName.localeCompare(bName)
          : bName.localeCompare(aName);
      }
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      return sortDir === "asc" ? aVal - bVal : bVal - aVal;
    });
  }, [performance, sortKey, sortDir]);

  // Ticker-filtered time series
  const sectorVolumeHistory = useMemo(
    () =>
      volumeData
        .filter((v) => v.ticker === volumeTicker)
        .map((v) => ({
          date: v.date,
          volumeRatio: v.volumeRatio,
          volumeZScore: v.volumeZScore,
        })),
    [volumeData, volumeTicker]
  );

  const sectorVolatilityHistory = useMemo(
    () =>
      volatilityData
        .filter((v) => v.ticker === volatilityTicker)
        .map((v) => ({
          date: v.date,
          realized20d: v.realizedVol20d,
          vix: v.vix,
          volSpread: v.volSpread,
        })),
    [volatilityData, volatilityTicker]
  );

  const trendIcon = (trend: string) => {
    if (trend === "improving")
      return <TrendingUp className="h-3.5 w-3.5 text-positive-strong" />;
    if (trend === "declining")
      return <TrendingDown className="h-3.5 w-3.5 text-risk-strong" />;
    return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
  };

  if (failed) {
    return <DataLoadError />;
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  // Prepare chart data (keyed by ticker)
  const monthlyPerfData = performance.map((s) => ({
    name: s.ticker,
    monthly: s.monthly,
  }));

  const latestVolume: Record<string, VolumeDataPoint> = {};
  volumeData.forEach((v) => {
    if (!latestVolume[v.ticker] || v.date > latestVolume[v.ticker].date) {
      latestVolume[v.ticker] = v;
    }
  });

  const volumeBarData = Object.values(latestVolume).map((v) => ({
    name: v.ticker,
    ticker: v.ticker,
    volumeRatio: v.volumeRatio,
  }));

  const latestVolatility: Record<string, VolatilityDataPoint> = {};
  volatilityData.forEach((v) => {
    if (
      !latestVolatility[v.ticker] ||
      v.date > latestVolatility[v.ticker].date
    ) {
      latestVolatility[v.ticker] = v;
    }
  });

  const volCompareData = Object.values(latestVolatility).map((v) => ({
    name: v.ticker,
    realized10d: v.realizedVol10d,
    realized20d: v.realizedVol20d,
  }));

  const latestRotation =
    rotationScores.length > 0
      ? rotationScores[rotationScores.length - 1]
      : null;

  return (
    <div className="space-y-6">
      <DataNotice asOf={volumeData[volumeData.length - 1]?.date} />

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
            <Card className="bg-card">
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

            <Card className="bg-card overflow-hidden">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    Sector Performance Summary
                  </CardTitle>
                  <span className="text-xs text-muted-foreground/80">
                    Click column headers to sort
                  </span>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <SortHeader
                          label="Sector"
                          sortKey="ticker"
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
                          label="RS Score"
                          sortKey="rsScore"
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
                      {sortedPerformance.map((s) => (
                        <tr
                          key={s.ticker}
                          className="border-b border-border/70 hover:bg-primary/5 motion-safe:transition-colors motion-safe:duration-150"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{
                                  backgroundColor: getSectorColor(s.ticker),
                                }}
                              />
                              <span className="font-medium text-xs">
                                {tickerToSector[s.ticker] || s.ticker}
                              </span>
                              <span className="text-xs text-muted-foreground font-mono">
                                {s.ticker}
                              </span>
                            </div>
                          </td>
                          <td
                            className={`text-right px-3 py-3 text-xs font-mono ${
                              s.daily >= 0
                                ? "text-positive-strong"
                                : "text-risk-strong"
                            }`}
                          >
                            {formatPercent(s.daily)}
                          </td>
                          <td
                            className={`text-right px-3 py-3 text-xs font-mono ${
                              s.weekly >= 0
                                ? "text-positive-strong"
                                : "text-risk-strong"
                            }`}
                          >
                            {formatPercent(s.weekly)}
                          </td>
                          <td
                            className={`text-right px-3 py-3 text-xs font-mono ${
                              s.monthly >= 0
                                ? "text-positive-strong"
                                : "text-risk-strong"
                            }`}
                          >
                            {formatPercent(s.monthly)}
                          </td>
                          <td
                            className={`text-right px-3 py-3 text-xs font-mono ${
                              s.quarterly >= 0
                                ? "text-positive-strong"
                                : "text-risk-strong"
                            }`}
                          >
                            {formatPercent(s.quarterly)}
                          </td>
                          <td
                            className={`text-right px-3 py-3 text-xs font-mono ${
                              s.ytd >= 0
                                ? "text-positive-strong"
                                : "text-risk-strong"
                            }`}
                          >
                            {formatPercent(s.ytd)}
                          </td>
                          <td className="text-right px-3 py-3 text-xs font-mono text-foreground">
                            {s.rsScore}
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
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">
                  Sector Relative Strength Ratio Ranking (vs. SPY)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {relativeStrength.map((rs) => (
                    <div key={rs.ticker} className="flex items-center gap-3">
                      <span className="text-xs font-mono text-muted-foreground/80 w-5 text-right">
                        {rs.rank}
                      </span>
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: getSectorColor(rs.ticker),
                        }}
                      />
                      <span className="text-sm font-medium w-48 truncate">
                        {tickerToSector[rs.ticker] || rs.ticker}{" "}
                        <span className="text-xs font-mono text-muted-foreground">
                          ({rs.ticker})
                        </span>
                      </span>
                      <div className="flex-1">
                        <div className="relative h-6 rounded bg-muted/30 overflow-hidden">
                          <div
                            className="absolute inset-y-0 left-0 rounded bg-primary/20"
                            style={{
                              width: `${Math.min(rs.rsRatio * 50, 100)}%`,
                            }}
                          />
                          <div className="absolute inset-y-0 flex items-center px-2">
                            <span className="text-xs font-mono">
                              {rs.rsRatio.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground font-mono w-16 text-right">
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
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">
                  Volume Ratio by Sector (Current / Prior 20d Average)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChart
                  data={volumeBarData}
                  dataKey="volumeRatio"
                  xAxisKey="name"
                  height={300}
                  colorByValue={false}
                  colors={volumeBarData.map((v) => getSectorColor(v.ticker))}
                  yAxisFormatter={(v) => `${v}x`}
                />
              </CardContent>
            </Card>

            {/* Sector volume drill-down */}
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">
                  Volume Ratio History — {tickerToSector[volumeTicker]} ({volumeTicker})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SectorSelector
                  selected={volumeTicker}
                  onSelect={setVolumeTicker}
                />
                <AreaChart
                  data={sectorVolumeHistory}
                  dataKeys={[
                    {
                      key: "volumeRatio",
                      color: getSectorColor(volumeTicker),
                      name: "Volume Ratio",
                    },
                  ]}
                  height={250}
                  yAxisFormatter={(v) => `${v}x`}
                />
                <p className="text-xs text-muted-foreground mt-3">
                  120-day volume ratio (current volume / prior 20-day mean,
                  excluding today) for {volumeTicker}. Days with{" "}
                  <span className="font-mono">|volumeZScore| ≥ 2.0</span> are
                  flagged as volume anomalies, whether unusually high or low.
                  Signals use a different rule: only high volume (z ≥ 2.0)
                  confirms a rotation or counts toward a volume event.
                </p>
              </CardContent>
            </Card>

            {/* Volume anomalies */}
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">
                  Recent Volume Anomalies (|Z-Score| ≥ 2.0)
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
                        {IS_LIVE_DATA
                          ? "No volume anomalies in the last 120 trading days."
                          : "No volume anomalies detected in sample data."}
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      {recentAnomalies.map((a, i) => (
                        <div
                          key={`${a.ticker}-${a.date}-${i}`}
                          className="flex items-center justify-between py-2 border-b border-border/70 last:border-0"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: getSectorColor(a.ticker),
                              }}
                            />
                            <span className="text-sm">
                              {tickerToSector[a.ticker] || a.ticker}
                            </span>
                            <span className="text-xs font-mono text-muted-foreground">
                              ({a.ticker})
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {a.date}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-muted-foreground">
                              {a.volumeRatio.toFixed(2)}×
                            </span>
                            <Badge
                              variant={
                                a.volumeZScore >= 2.0 ? "warning" : "secondary"
                              }
                              className="text-[10px] font-mono"
                            >
                              z = {a.volumeZScore > 0 ? "+" : ""}
                              {a.volumeZScore.toFixed(2)}
                            </Badge>
                          </div>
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
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">
                  10-Day vs. 20-Day Realized Volatility by Sector
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChart
                  data={volCompareData}
                  bars={[
                    {
                      key: "realized10d",
                      color: SERIES_COLORS.primary,
                      name: "10d Realized Vol (%)",
                    },
                    {
                      key: "realized20d",
                      color: SERIES_COLORS.amber,
                      name: "20d Realized Vol (%)",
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
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">
                  VIX vs. Realized Volatility — {tickerToSector[volatilityTicker]} ({volatilityTicker})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SectorSelector
                  selected={volatilityTicker}
                  onSelect={setVolatilityTicker}
                />
                <LineChart
                  data={sectorVolatilityHistory}
                  dataKeys={[
                    {
                      key: "realized20d",
                      color: SERIES_COLORS.primary,
                      name: "20d Realized Vol",
                      yAxisId: "left",
                    },
                    {
                      key: "vix",
                      color: SERIES_COLORS.amber,
                      name: "Market ^VIX",
                      yAxisId: "left",
                    },
                    {
                      key: "volSpread",
                      color: SERIES_COLORS.violet,
                      name: "VIX − Realized Spread",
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
                  120-day sector 20-day realized volatility, market-level ^VIX,
                  and the spread (VIX − sector realized vol) for{" "}
                  {volatilityTicker}.
                </p>
              </CardContent>
            </Card>

            {/* Per-sector volatility grid */}
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">
                  Latest Volatility Metrics by Sector
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Object.values(latestVolatility).map((v) => (
                    <div key={v.ticker} className="flex items-center gap-3">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: getSectorColor(v.ticker),
                        }}
                      />
                      <span className="text-xs font-medium w-44 truncate">
                        {tickerToSector[v.ticker] || v.ticker}{" "}
                        <span className="font-mono text-muted-foreground">
                          ({v.ticker})
                        </span>
                      </span>
                      <div className="flex-1 grid grid-cols-5 gap-3 text-xs font-mono">
                        <div>
                          <span className="text-muted-foreground/80 block text-[10px]">
                            10d Vol
                          </span>
                          {v.realizedVol10d.toFixed(1)}%
                        </div>
                        <div>
                          <span className="text-muted-foreground/80 block text-[10px]">
                            20d Vol
                          </span>
                          {v.realizedVol20d.toFixed(1)}%
                        </div>
                        <div>
                          <span className="text-muted-foreground/80 block text-[10px]">
                            vs SPY
                          </span>
                          {v.volVsSpy.toFixed(2)}×
                        </div>
                        <div>
                          <span className="text-muted-foreground/80 block text-[10px]">
                            ^VIX
                          </span>
                          {v.vix.toFixed(1)}%
                        </div>
                        <div>
                          <span className="text-muted-foreground/80 block text-[10px]">
                            VIX − Vol
                          </span>
                          <span
                            className={
                              v.volSpread < 0 ? "text-risk-strong" : ""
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
            <Card className="bg-card">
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
                      color: SERIES_COLORS.primary,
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
              <Card className="bg-card">
                <CardHeader>
                  <CardTitle className="text-base">
                    Current Sector Rotation Scores
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {Object.entries(latestRotation.sectors).map(
                      ([ticker, score]) => {
                        const intensity = score / 100;
                        const hue = 160 - intensity * 120;
                        return (
                          <div
                            key={ticker}
                            title={tickerToSector[ticker]}
                            className="rounded-lg border border-border p-3 text-center"
                            style={{
                              backgroundColor: `hsla(${hue}, 70%, 45%, 0.12)`,
                            }}
                          >
                            <span className="text-xs text-muted-foreground block truncate">
                              {ticker}
                            </span>
                            <span
                              className="text-lg font-bold font-mono"
                              style={{ color: `hsl(${hue}, 70%, var(--heat-lightness))` }}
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
    </div>
  );
}

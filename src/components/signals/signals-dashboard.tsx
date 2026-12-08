"use client";

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Disclosure } from "@/components/ui/disclosure";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DataLoadError, DataNotice } from "@/components/charts/data-notice";
import { LineChart } from "@/components/charts/line-chart";
import { useDataService } from "@/hooks/use-data-service";
import { SERIES_COLORS } from "@/lib/chart-config";
import {
  IS_LIVE_DATA,
  regimeColors,
  regimeLabels,
  tickerToSector,
} from "@/lib/constants";
import { formatDate, formatPercent } from "@/lib/utils";
import type {
  MarketRegime,
  RegimeHistory,
  SignalEvent,
  RotationSignal,
  CorrectionEvent,
} from "@/data/types";
import {
  AlertTriangle,
  ArrowRightLeft,
  BarChart3,
  Activity,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";

const PAGE_SIZE = 15;

// ─── Filter Types ───────────────────────────────────────────────────
type SignalTypeFilter = "all" | "rotation_detected" | "regime_change" | "volume_anomaly" | "volatility_spike";
type SeverityFilter = "all" | "high" | "medium" | "low";

const signalTypeLabels: Record<SignalTypeFilter, string> = {
  all: "All",
  rotation_detected: "Rotation",
  regime_change: "Regime Change",
  volume_anomaly: "Volume Anomaly",
  volatility_spike: "Volatility Spike",
};

const severityLabels: Record<SeverityFilter, string> = {
  all: "All",
  high: "High",
  medium: "Medium",
  low: "Low",
};

// ─── Helpers ────────────────────────────────────────────────────────
const severityVariant = (severity: string) => {
  if (severity === "high") return "danger" as const;
  if (severity === "medium") return "warning" as const;
  return "secondary" as const;
};

const typeIcon = (type: string) => {
  switch (type) {
    case "rotation_detected":
      return ArrowRightLeft;
    case "regime_change":
      return Activity;
    case "volume_anomaly":
      return BarChart3;
    case "volatility_spike":
      return AlertTriangle;
    default:
      return Activity;
  }
};

// ─── Filter Chips ───────────────────────────────────────────────────
function FilterChips<T extends string>({
  options,
  labels,
  selected,
  onSelect,
}: {
  options: T[];
  labels: Record<T, string>;
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const isActive = selected === option;
        return (
          <button
            key={option}
            onClick={() => onSelect(option)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors border ${
              isActive
                ? "bg-primary/10 text-primary-strong border-primary/40"
                : "bg-card text-muted-foreground border-border hover:bg-accent/50 hover:text-foreground"
            }`}
          >
            {labels[option]}
          </button>
        );
      })}
    </div>
  );
}

// ─── Show More ──────────────────────────────────────────────────────
function ShowMore({
  shown,
  total,
  onMore,
  onAll,
}: {
  shown: number;
  total: number;
  onMore: () => void;
  onAll: () => void;
}) {
  if (shown >= total) return null;
  const buttonClass =
    "px-3 py-1.5 rounded-md text-xs font-medium border border-border bg-card text-muted-foreground hover:bg-accent/50 hover:text-foreground motion-safe:transition-colors";
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <button onClick={onMore} className={buttonClass}>
        Show more
      </button>
      <button onClick={onAll} className={buttonClass}>
        Show all
      </button>
      <span className="text-xs text-muted-foreground">
        Showing {shown} of {total}
      </span>
    </div>
  );
}

// ─── Count Tile ─────────────────────────────────────────────────────
function CountTile({
  label,
  value,
  note,
}: {
  label: string;
  value: number;
  note: string;
}) {
  return (
    <Card>
      <CardContent className="px-4 py-3">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="block text-2xl font-bold font-mono">{value}</span>
        <span className="block text-[11px] text-muted-foreground/80">
          {note}
        </span>
      </CardContent>
    </Card>
  );
}

// ─── Loading Skeleton ───────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-12 w-full rounded-lg" />
      <Skeleton className="h-[240px] w-full rounded-lg" />
      <Skeleton className="h-20 w-full rounded-lg" />
      <Skeleton className="h-[300px] w-full rounded-lg" />
    </div>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────
export function SignalsDashboard() {
  const dataService = useDataService();
  const [regime, setRegime] = useState<MarketRegime | null>(null);
  const [regimeHistory, setRegimeHistory] = useState<RegimeHistory[]>([]);
  const [signals, setSignals] = useState<SignalEvent[]>([]);
  const [rotationSignals, setRotationSignals] = useState<RotationSignal[]>([]);
  const [corrections, setCorrections] = useState<CorrectionEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [rotationShown, setRotationShown] = useState(PAGE_SIZE);
  const [eventsShown, setEventsShown] = useState(PAGE_SIZE);

  // Filter state
  const [typeFilter, setTypeFilter] = useState<SignalTypeFilter>("all");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");

  useEffect(() => {
    async function loadData() {
      const [r, rh, s, rs, c] = await Promise.all([
        dataService.getCurrentRegime(),
        dataService.getRegimeHistory(),
        dataService.getSignalHistory(),
        dataService.getRotationSignals(),
        dataService.getCorrectionEvents(),
      ]);
      setRegime(r);
      setRegimeHistory(rh);
      setSignals(s);
      setRotationSignals(rs);
      setCorrections(c);
      setLoading(false);
    }
    loadData().catch((error) => {
      console.error(error);
      setFailed(true);
    });
  }, [dataService]);

  // Filtered signals, newest first
  const filteredSignals = useMemo(() => {
    return signals
      .filter((event) => {
        if (typeFilter !== "all" && event.type !== typeFilter) return false;
        if (severityFilter !== "all" && event.severity !== severityFilter) return false;
        return true;
      })
      .reverse();
  }, [signals, typeFilter, severityFilter]);

  const newestRotations = useMemo(
    () => [...rotationSignals].reverse(),
    [rotationSignals]
  );

  if (failed) {
    return <DataLoadError />;
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  const highSeverityCount = signals.filter((s) => s.severity === "high").length;
  const openCorrections = corrections.filter((c) => c.open).length;

  return (
    <div className="space-y-4">
      <DataNotice asOf={regime?.date} />

      {/* ─── Summary strip: current regime + history ──────── */}
      <div className="grid gap-4 lg:grid-cols-5">
        {regime && (
          <Card
            className="bg-card border-l-4 lg:col-span-2"
            style={{ borderLeftColor: regimeColors[regime.regime] }}
          >
            <CardContent className="flex h-full flex-col justify-between gap-4 pt-5">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Current Regime
                </h2>
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: regimeColors[regime.regime] }}
                  />
                  <h3 className="text-2xl font-bold">
                    {regimeLabels[regime.regime]}
                  </h3>
                  <Badge variant="outline" className="text-xs">
                    {(regime.confidence * 100).toFixed(0)}% confidence
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {regime.description}
                </p>
                <p className="text-xs text-muted-foreground/80 mt-2">
                  As of {formatDate(regime.date)}
                  {IS_LIVE_DATA ? "" : " (sample data)"}
                </p>
              </div>
              <div className="flex justify-between gap-4 text-center">
                  {Object.entries(regimeLabels).map(([key, label]) => (
                    <div
                      key={key}
                      className="flex flex-col items-center gap-1"
                    >
                      <span
                        className={`h-3 w-3 rounded-full ${
                          key === regime.regime
                            ? "ring-2 ring-offset-2 ring-offset-background"
                            : "opacity-30"
                        }`}
                        style={{
                          backgroundColor: regimeColors[key],
                          ...(key === regime.regime
                            ? ({
                                "--tw-ring-color": regimeColors[key],
                              } as React.CSSProperties)
                            : {}),
                        }}
                      />
                      <span
                        className={`text-[10px] ${
                          key === regime.regime
                            ? "text-foreground font-medium"
                            : "text-muted-foreground/70"
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="bg-card lg:col-span-3">
          <CardContent className="pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Regime History
            </h2>
            <LineChart
              data={regimeHistory.map((r) => ({
                date: r.date,
                confidence: parseFloat(
                  (r.confidence * 100).toFixed(1)
                ),
              }))}
              dataKeys={[
                {
                  key: "confidence",
                  color: SERIES_COLORS.primary,
                  name: "Regime Confidence %",
                },
              ]}
              height={180}
              yAxisFormatter={(v) => `${v}%`}
            />
            {/* One segment per day, colored by regime */}
            <div
              className="mt-2 ml-[45px] flex h-2 overflow-hidden rounded"
              aria-hidden="true"
            >
              {regimeHistory.map((r) => (
                <span
                  key={r.date}
                  className="flex-1"
                  title={`${r.date}: ${regimeLabels[r.regime]}`}
                  style={{ backgroundColor: regimeColors[r.regime] }}
                />
              ))}
            </div>
            <Disclosure
              className="mt-3"
              summaryClassName="justify-start gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              summary={`Daily regime labels (${regimeHistory.length})`}
            >
              <div className="flex flex-wrap gap-2 mt-3">
                {regimeHistory.map((r, i) => (
                  <div
                    key={i}
                    title={regimeLabels[r.regime]}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${regimeColors[r.regime]} 14%, transparent)`,
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: regimeColors[r.regime] }}
                    />
                    <span className="text-[9px] font-mono text-muted-foreground">
                      {r.date.slice(5)}
                    </span>
                  </div>
                ))}
              </div>
            </Disclosure>
          </CardContent>
        </Card>
      </div>

      {/* ─── Key counts ──────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <CountTile
          label="Rotation signals"
          value={rotationSignals.length}
          note="Full history"
        />
        <CountTile
          label="Signal events"
          value={signals.length}
          note="All categories"
        />
        <CountTile
          label="High-severity events"
          value={highSeverityCount}
          note="Within signal events"
        />
        <CountTile
          label="Correction events"
          value={corrections.length}
          note={`${openCorrections} open (provisional)`}
        />
      </div>

      <Tabs defaultValue="rotation" className="pt-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="rotation">Rotation Signals</TabsTrigger>
          <TabsTrigger value="events">Signal Events</TabsTrigger>
          <TabsTrigger value="corrections">Corrections</TabsTrigger>
        </TabsList>

      {/* ─── Rotation Signals ────────────────────────────── */}
      <TabsContent value="rotation" className="mt-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold tracking-tight">
            Sector Rotation Signals
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Detected rotation events between sectors, with strength and
            confirmation indicators.
          </p>
        </div>
        <div className="space-y-3">
          {newestRotations.slice(0, rotationShown).map((signal) => (
            <Card
              key={signal.id}
              className="bg-card"
            >
              <CardContent className="py-4 px-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ArrowRightLeft className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">
                          {tickerToSector[signal.fromTicker] || signal.fromTicker}{" "}
                          <span className="text-xs font-mono text-muted-foreground">
                            ({signal.fromTicker})
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          →
                        </span>
                        <span className="text-sm font-medium">
                          {tickerToSector[signal.toTicker] || signal.toTicker}{" "}
                          <span className="text-xs font-mono text-muted-foreground">
                            ({signal.toTicker})
                          </span>
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(signal.date)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <div className="text-center">
                      <span className="block text-muted-foreground/80">
                        Strength
                      </span>
                      <span className="font-mono font-bold">
                        {signal.strength}
                      </span>
                    </div>
                    <div className="text-center">
                      <span className="block text-muted-foreground/80">
                        Confidence
                      </span>
                      <span className="font-mono">
                        {(signal.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span
                        className="flex items-center gap-1"
                        title="Volume confirmation"
                      >
                        {signal.volumeConfirmation ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-positive" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground/30" />
                        )}
                        <span className="text-muted-foreground/80">
                          Vol
                        </span>
                      </span>
                      <span
                        className="flex items-center gap-1"
                        title="Volatility confirmation"
                      >
                        {signal.volatilityConfirmation ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-positive" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground/30" />
                        )}
                        <span className="text-muted-foreground/80">
                          σ
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <ShowMore
          shown={rotationShown}
          total={newestRotations.length}
          onMore={() => setRotationShown((n) => n + PAGE_SIZE)}
          onAll={() => setRotationShown(newestRotations.length)}
        />
      </TabsContent>

      {/* ─── Signal History ──────────────────────────────── */}
      <TabsContent value="events" className="mt-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold tracking-tight">
            Signal History
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Timeline of all detected signal events across categories, newest
            first. A volume anomaly event needs high volume (z ≥ 2.0) in at least
            three sectors on the same day. Lead times are hindsight labels.
          </p>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div>
            <span className="text-xs text-muted-foreground/80 uppercase tracking-wider block mb-1.5">
              Type
            </span>
            <FilterChips
              options={
                [
                  "all",
                  "rotation_detected",
                  "regime_change",
                  "volume_anomaly",
                  "volatility_spike",
                ] as SignalTypeFilter[]
              }
              labels={signalTypeLabels}
              selected={typeFilter}
              onSelect={setTypeFilter}
            />
          </div>
          <div>
            <span className="text-xs text-muted-foreground/80 uppercase tracking-wider block mb-1.5">
              Severity
            </span>
            <FilterChips
              options={["all", "high", "medium", "low"] as SeverityFilter[]}
              labels={severityLabels}
              selected={severityFilter}
              onSelect={setSeverityFilter}
            />
          </div>
        </div>

        {filteredSignals.length === 0 ? (
          <Card className="bg-card">
            <CardContent className="py-8 text-center">
              <p className="text-sm text-muted-foreground">
                No signal events match the selected filters.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredSignals.slice(0, eventsShown).map((event) => {
              const Icon = typeIcon(event.type);
              return (
                <Card key={event.id} className="bg-card">
                  <CardContent className="py-4 px-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 shrink-0 mt-0.5">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <Badge
                            variant={severityVariant(event.severity)}
                            className="text-[10px]"
                          >
                            {event.severity}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDate(event.date)}
                          </span>
                          {event.leadTimeDays && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {event.leadTimeDays} trading days before −5% breach
                              (hindsight)
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {event.description}
                        </p>
                        {event.tickers.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {event.tickers.map((ticker) => (
                              <span
                                key={ticker}
                                title={tickerToSector[ticker]}
                                className="text-[10px] font-mono bg-accent px-1.5 py-0.5 rounded"
                              >
                                {ticker}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
        <ShowMore
          shown={eventsShown}
          total={filteredSignals.length}
          onMore={() => setEventsShown((n) => n + PAGE_SIZE)}
          onAll={() => setEventsShown(filteredSignals.length)}
        />
      </TabsContent>

      {/* ─── Historical Corrections ──────────────────────── */}
      <TabsContent value="corrections" className="mt-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold tracking-tight">
            Market Correction Events
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Historical correction events and the signals that preceded them,
            labelled in hindsight. Lead time counts trading days before SPY first
            closed 5% below its high, so a signal can precede that breach yet
            arrive after the peak. This describes the past and is not evidence
            that signals predict corrections.
          </p>
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          {corrections.map((corr) => (
            <Card
              key={corr.id}
              className="bg-card border-l-4 border-l-risk hover:border-l-risk"
            >
              <CardContent className="pt-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm">
                    {corr.description}
                    {corr.open && (
                      <Badge variant="warning" className="ml-2 text-[10px]">
                        Open — provisional
                      </Badge>
                    )}
                  </h3>
                  <Badge variant="danger" className="text-[10px]">
                    {formatPercent(corr.drawdown, 1)}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 text-xs mb-3">
                  <div>
                    <span className="text-muted-foreground/80 block">
                      Period
                    </span>
                    <span className="font-mono">
                      {corr.startDate} → {corr.endDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground/80 block">
                      Avg Lead Time (hindsight)
                    </span>
                    <span className="font-mono flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {corr.precedingSignals.length > 0
                        ? `${corr.avgLeadTimeDays} trading days before breach`
                        : "—"}
                    </span>
                  </div>
                </div>
                {corr.precedingSignals.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No preceding signals
                  </p>
                ) : (
                <Disclosure
                  summaryClassName="justify-start gap-1.5 text-xs font-medium text-primary-strong"
                  summary={
                    <span>
                      <span className="group-open:hidden">Show</span>
                      <span className="hidden group-open:inline">Hide</span>{" "}
                      {corr.precedingSignals.length} preceding signals
                    </span>
                  }
                >
                  <div className="mt-2 space-y-1.5">
                    {corr.precedingSignals.map((id) => {
                      const matched = signals.find((s) => s.id === id);
                      if (!matched) {
                        return (
                          <span
                            key={id}
                            className="inline-block text-[10px] font-mono bg-accent px-1.5 py-0.5 rounded mr-1"
                          >
                            {id}
                          </span>
                        );
                      }
                      return (
                        <div
                          key={id}
                          className="flex items-center gap-2 text-[11px] bg-accent/50 px-2 py-1 rounded"
                        >
                          <span className="font-mono text-primary/70 shrink-0">
                            {id}
                          </span>
                          <span className="text-muted-foreground truncate">
                            {matched.description}
                          </span>
                          <span className="text-muted-foreground/80 font-mono shrink-0 ml-auto">
                            {matched.date}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </Disclosure>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>
      </Tabs>
    </div>
  );
}

"use client";

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SampleDataBadge } from "@/components/charts/sample-data-badge";
import { LineChart } from "@/components/charts/line-chart";
import { useDataService } from "@/hooks/use-data-service";
import { regimeColors, regimeLabels, tickerToSector } from "@/lib/constants";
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
                ? "bg-primary/15 text-primary border-primary/30"
                : "bg-card/50 text-muted-foreground border-border/40 hover:bg-accent/50 hover:text-foreground"
            }`}
          >
            {labels[option]}
          </button>
        );
      })}
    </div>
  );
}

// ─── Loading Skeleton ───────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-24 w-full rounded-lg" />
      <Skeleton className="h-[200px] w-full rounded-lg" />
      <Skeleton className="h-[300px] w-full rounded-lg" />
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
    loadData();
  }, [dataService]);

  // Filtered signals
  const filteredSignals = useMemo(() => {
    return signals.filter((event) => {
      if (typeFilter !== "all" && event.type !== typeFilter) return false;
      if (severityFilter !== "all" && event.severity !== severityFilter) return false;
      return true;
    });
  }, [signals, typeFilter, severityFilter]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <>
      <div className="mt-4 mb-8">
        <SampleDataBadge />
      </div>

      {/* ─── Current Regime ───────────────────────────────── */}
      {regime && (
        <section className="py-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl mb-6">
            Current Regime
          </h2>
          <Card
            className="bg-card/50 border-l-4"
            style={{ borderLeftColor: regimeColors[regime.regime] }}
          >
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{
                        backgroundColor: regimeColors[regime.regime],
                      }}
                    />
                    <h3 className="text-2xl font-bold">
                      {regimeLabels[regime.regime]}
                    </h3>
                    <Badge variant="outline" className="text-xs">
                      {(regime.confidence * 100).toFixed(0)}% confidence
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
                    {regime.description}
                  </p>
                  <p className="text-xs text-muted-foreground/60 mt-2">
                    As of {formatDate(regime.date)} (sample data)
                  </p>
                </div>
                <div className="flex gap-6 text-center">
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
                            : "text-muted-foreground/40"
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ─── Regime History Chart ─────────────────────────── */}
      <section className="py-6">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl mb-6">
          Regime History
        </h2>
        <Card className="bg-card/50">
          <CardContent className="pt-6">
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
                  color: "hsl(210, 100%, 60%)",
                  name: "Regime Confidence %",
                },
              ]}
              height={200}
              yAxisFormatter={(v) => `${v}%`}
            />
            <div className="flex flex-wrap gap-2 mt-4">
              {regimeHistory.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1 rounded px-1.5 py-0.5"
                  style={{
                    backgroundColor: `${regimeColors[r.regime]}20`,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: regimeColors[r.regime],
                    }}
                  />
                  <span className="text-[9px] font-mono text-muted-foreground">
                    {r.date.slice(5)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* ─── Rotation Signals ────────────────────────────── */}
      <section className="py-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Sector Rotation Signals
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Detected rotation events between sectors, with strength and
            confirmation indicators.
          </p>
        </div>
        <div className="space-y-3">
          {rotationSignals.map((signal) => (
            <Card
              key={signal.id}
              className="bg-card/50 hover:bg-card/80 transition-colors"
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
                      <span className="block text-muted-foreground/50">
                        Strength
                      </span>
                      <span className="font-mono font-bold">
                        {signal.strength}
                      </span>
                    </div>
                    <div className="text-center">
                      <span className="block text-muted-foreground/50">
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
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground/30" />
                        )}
                        <span className="text-muted-foreground/50">
                          Vol
                        </span>
                      </span>
                      <span
                        className="flex items-center gap-1"
                        title="Volatility confirmation"
                      >
                        {signal.volatilityConfirmation ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground/30" />
                        )}
                        <span className="text-muted-foreground/50">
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
      </section>

      {/* ─── Signal History ──────────────────────────────── */}
      <section className="py-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Signal History
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Timeline of all detected signal events across categories.
          </p>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div>
            <span className="text-xs text-muted-foreground/60 uppercase tracking-wider block mb-1.5">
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
            <span className="text-xs text-muted-foreground/60 uppercase tracking-wider block mb-1.5">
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
          <Card className="bg-card/50">
            <CardContent className="py-8 text-center">
              <p className="text-sm text-muted-foreground">
                No signal events match the selected filters.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredSignals.map((event) => {
              const Icon = typeIcon(event.type);
              return (
                <Card key={event.id} className="bg-card/50">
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
                              {event.leadTimeDays}d lead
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
      </section>

      {/* ─── Historical Corrections ──────────────────────── */}
      <section className="py-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Market Correction Events
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Historical correction events and their relationship to preceding
            rotation signals.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {corrections.map((corr) => (
            <Card
              key={corr.id}
              className="bg-card/50 border-l-4 border-l-red-500/50"
            >
              <CardContent className="pt-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm">
                    {corr.description}
                  </h3>
                  <Badge variant="danger" className="text-[10px]">
                    {formatPercent(corr.drawdown, 1)}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 text-xs mb-3">
                  <div>
                    <span className="text-muted-foreground/50 block">
                      Period
                    </span>
                    <span className="font-mono">
                      {corr.startDate} → {corr.endDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground/50 block">
                      Avg Lead Time
                    </span>
                    <span className="font-mono flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {corr.avgLeadTimeDays} days
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground/50 block mb-1.5">
                    Preceding Signals
                  </span>
                  <div className="space-y-1.5">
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
                          <span className="text-muted-foreground/60 font-mono shrink-0 ml-auto">
                            {matched.date}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </>
  );
}

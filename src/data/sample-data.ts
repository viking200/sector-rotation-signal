/**
 * SAMPLE DATA — FOR DEMONSTRATION PURPOSES ONLY
 *
 * This data is synthetically generated and does NOT represent actual
 * market conditions, real sector performance, or genuine analytical results.
 * All values are illustrative only.
 */

import { SECTOR_TICKERS } from "@/lib/constants";
import type {
  SectorPerformance,
  VolumeDataPoint,
  VolatilityDataPoint,
  RotationSignal,
  MarketRegime,
  RegimeHistory,
  SignalEvent,
  CorrectionEvent,
  SectorRelativeStrength,
  RotationScore,
} from "./types";

// ─── Helper: generate weekday dates ────────────────────────────────
function generateDates(count: number, startDate = "2023-12-04"): string[] {
  const dates: string[] = [];
  const d = new Date(startDate);
  for (let i = 0; i < count; i++) {
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    dates.push(d.toISOString().split("T")[0]);
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

// Generate 140 days so the returned 120 days each have a full prior 20-day lookback
const allDates140 = generateDates(140, "2023-12-04");
const volumeDates = allDates140.slice(20);

// ─── Sector Performance (keyed by ticker, rsScore = 0-100 percentile rank) ─
export const sampleSectorPerformance: SectorPerformance[] = [
  { ticker: "XLK", daily: 0.42, weekly: 1.85, monthly: 3.12, quarterly: 8.45, ytd: 12.3, rsScore: 91, rsTrend: "improving" },
  { ticker: "XLC", daily: 0.35, weekly: 1.45, monthly: 2.55, quarterly: 7.2, ytd: 10.8, rsScore: 82, rsTrend: "improving" },
  { ticker: "XLF", daily: 0.31, weekly: 1.22, monthly: 2.78, quarterly: 6.1, ytd: 9.4, rsScore: 73, rsTrend: "improving" },
  { ticker: "XLI", daily: 0.22, weekly: 0.95, monthly: 2.15, quarterly: 5.3, ytd: 8.2, rsScore: 64, rsTrend: "improving" },
  { ticker: "XLV", daily: -0.18, weekly: 0.65, monthly: 1.45, quarterly: 3.2, ytd: 5.8, rsScore: 55, rsTrend: "stable" },
  { ticker: "XLY", daily: 0.15, weekly: 0.88, monthly: 1.95, quarterly: 4.5, ytd: 7.1, rsScore: 45, rsTrend: "declining" },
  { ticker: "XLP", daily: 0.08, weekly: 0.32, monthly: 0.85, quarterly: 2.1, ytd: 3.5, rsScore: 36, rsTrend: "stable" },
  { ticker: "XLB", daily: -0.12, weekly: 0.45, monthly: 1.12, quarterly: 2.8, ytd: 4.1, rsScore: 27, rsTrend: "declining" },
  { ticker: "XLU", daily: 0.05, weekly: 0.18, monthly: 0.55, quarterly: 1.5, ytd: 2.8, rsScore: 18, rsTrend: "stable" },
  { ticker: "XLE", daily: -0.55, weekly: -1.42, monthly: -2.15, quarterly: -4.8, ytd: -6.2, rsScore: 9, rsTrend: "declining" },
  { ticker: "XLRE", daily: -0.28, weekly: -0.65, monthly: -1.25, quarterly: -2.1, ytd: -3.4, rsScore: 5, rsTrend: "declining" },
];

// ─── Volume Data (20-day lookback excluding today, |z| >= 2.0 anomaly) ─
function generateVolumeData(ticker: string, baseVolume: number, seed: number): VolumeDataPoint[] {
  const rawVolumes = allDates140.map((_, i) => {
    const noise = Math.sin(seed + i * 0.35) * 0.12 + Math.cos(seed * 2 + i * 0.15) * 0.08;
    // Inject deterministic volume spikes/drops after day 20 to exercise |z| >= 2.0 anomalies
    const burst =
      (i === 52 + seed * 3) || (i === 115 + seed * 2) ? 0.55 :
      (i === 84 + seed * 2) ? -0.45 : 0;
    return Math.round(baseVolume * Math.max(0.35, 1 + noise + burst));
  });

  const points: VolumeDataPoint[] = [];
  for (let i = 20; i < allDates140.length; i++) {
    const window = rawVolumes.slice(i - 20, i); // previous 20 days, excluding today
    const mean = window.reduce((sum, v) => sum + v, 0) / window.length;
    const variance =
      window.reduce((sum, v) => sum + (v - mean) ** 2, 0) / window.length;
    const std = Math.sqrt(variance);

    const volume = rawVolumes[i];
    const avgVolume = Math.round(mean);
    const ratio = volume / mean;
    const zScore = std > 0 ? (volume - mean) / std : 0;

    points.push({
      date: allDates140[i],
      ticker,
      volume,
      avgVolume,
      volumeRatio: parseFloat(ratio.toFixed(3)),
      volumeZScore: parseFloat(zScore.toFixed(2)),
      anomaly: Math.abs(zScore) >= 2.0,
    });
  }
  return points;
}

export const sampleVolumeData: VolumeDataPoint[] = [
  ...generateVolumeData("XLK", 85_000_000, 1),
  ...generateVolumeData("XLV", 62_000_000, 2),
  ...generateVolumeData("XLF", 78_000_000, 3),
  ...generateVolumeData("XLE", 55_000_000, 4),
  ...generateVolumeData("XLY", 45_000_000, 5),
  ...generateVolumeData("XLP", 38_000_000, 6),
  ...generateVolumeData("XLI", 42_000_000, 7),
  ...generateVolumeData("XLB", 28_000_000, 8),
  ...generateVolumeData("XLU", 32_000_000, 9),
  ...generateVolumeData("XLRE", 22_000_000, 10),
  ...generateVolumeData("XLC", 52_000_000, 11),
];

// ─── Volatility Data (realizedVol10d, realizedVol20d, volVsSpy, vix, vix - realizedVol20d) ─
const marketVixSeries = volumeDates.map((_, i) => {
  const spike = i > 85 && i < 102 ? 4.5 : 0;
  return parseFloat((16.5 + Math.sin(i * 0.14) * 2.5 + spike).toFixed(2));
});

const spyVol20dSeries = volumeDates.map((_, i) => {
  const spike = i > 85 && i < 102 ? 3.5 : 0;
  return parseFloat((14.0 + Math.sin(i * 0.18) * 2.0 + spike).toFixed(2));
});

function generateVolatilityData(ticker: string, baseVol: number, seed: number): VolatilityDataPoint[] {
  return volumeDates.map((date, i) => {
    const wave20 = Math.sin(seed + i * 0.2) * 2.5 + Math.cos(seed * 1.5 + i * 0.12) * 1.5;
    const wave10 = Math.sin(seed + i * 0.35) * 3.5 + Math.cos(seed * 1.8 + i * 0.18) * 1.8;
    const spike = i > 88 && i < 100 ? 5 : 0;

    const realizedVol20d = parseFloat(Math.max(5, baseVol + wave20 + spike).toFixed(2));
    const realizedVol10d = parseFloat(Math.max(5, baseVol + wave10 + spike * 1.2).toFixed(2));
    const spyVol = spyVol20dSeries[i];
    const vix = marketVixSeries[i];
    const volVsSpy = parseFloat((realizedVol20d / spyVol).toFixed(2));
    const volSpread = parseFloat((vix - realizedVol20d).toFixed(2));

    return {
      date,
      ticker,
      realizedVol10d,
      realizedVol20d,
      volVsSpy,
      vix,
      volSpread,
    };
  });
}

export const sampleVolatilityData: VolatilityDataPoint[] = [
  ...generateVolatilityData("XLK", 21, 1),
  ...generateVolatilityData("XLV", 14, 2),
  ...generateVolatilityData("XLF", 18, 3),
  ...generateVolatilityData("XLE", 24, 4),
  ...generateVolatilityData("XLY", 20, 5),
  ...generateVolatilityData("XLP", 12, 6),
  ...generateVolatilityData("XLI", 17, 7),
  ...generateVolatilityData("XLB", 20, 8),
  ...generateVolatilityData("XLU", 13, 9),
  ...generateVolatilityData("XLRE", 18, 10),
  ...generateVolatilityData("XLC", 22, 11),
];

// ─── Rotation Signals ──────────────────────────────────────────────
export const sampleRotationSignals: RotationSignal[] = [
  {
    id: "sig-001", date: "2024-04-15",
    fromTicker: "XLK", toTicker: "XLV",
    strength: 72, confidence: 0.78,
    volumeConfirmation: true, volatilityConfirmation: true,
  },
  {
    id: "sig-002", date: "2024-05-02",
    fromTicker: "XLY", toTicker: "XLP",
    strength: 65, confidence: 0.71,
    volumeConfirmation: true, volatilityConfirmation: false,
  },
  {
    id: "sig-003", date: "2024-05-18",
    fromTicker: "XLE", toTicker: "XLU",
    strength: 58, confidence: 0.65,
    volumeConfirmation: false, volatilityConfirmation: true,
  },
  {
    id: "sig-004", date: "2024-06-10",
    fromTicker: "XLF", toTicker: "XLK",
    strength: 81, confidence: 0.85,
    volumeConfirmation: true, volatilityConfirmation: true,
  },
  {
    id: "sig-005", date: "2024-06-22",
    fromTicker: "XLB", toTicker: "XLI",
    strength: 45, confidence: 0.55,
    volumeConfirmation: true, volatilityConfirmation: false,
  },
];

// ─── Current Regime ────────────────────────────────────────────────
export const sampleCurrentRegime: MarketRegime = {
  date: "2024-06-28",
  regime: "rotation",
  confidence: 0.73,
  description:
    "Sample data indicates a hypothetical rotation regime with moderate confidence. Capital appears to be flowing from cyclical to defensive sectors in this simulated scenario.",
};

// ─── Regime History ────────────────────────────────────────────────
export const sampleRegimeHistory: RegimeHistory[] = [
  { date: "2024-01-02", regime: "risk-on", confidence: 0.82 },
  { date: "2024-01-15", regime: "risk-on", confidence: 0.79 },
  { date: "2024-02-01", regime: "risk-on", confidence: 0.75 },
  { date: "2024-02-15", regime: "risk-on", confidence: 0.68 },
  { date: "2024-03-01", regime: "rotation", confidence: 0.55 },
  { date: "2024-03-15", regime: "rotation", confidence: 0.62 },
  { date: "2024-04-01", regime: "rotation", confidence: 0.71 },
  { date: "2024-04-15", regime: "risk-off", confidence: 0.64 },
  { date: "2024-05-01", regime: "risk-off", confidence: 0.72 },
  { date: "2024-05-15", regime: "risk-off", confidence: 0.68 },
  { date: "2024-06-01", regime: "rotation", confidence: 0.58 },
  { date: "2024-06-15", regime: "rotation", confidence: 0.73 },
];

// ─── Signal Events ─────────────────────────────────────────────────
export const sampleSignalEvents: SignalEvent[] = [
  {
    id: "evt-001", date: "2024-03-05", type: "rotation_detected", severity: "medium",
    description: "Sample: Rotation detected from growth to value sectors",
    tickers: ["XLK", "XLF"], leadTimeDays: 12,
  },
  {
    id: "evt-002", date: "2024-03-18", type: "volume_anomaly", severity: "high",
    description: "Sample: Unusual volume z-score divergence across defensive sectors",
    tickers: ["XLU", "XLP", "XLV"],
  },
  {
    id: "evt-003", date: "2024-04-10", type: "volatility_spike", severity: "high",
    description: "Sample: Realized volatility compressing VIX spread in cyclical sectors",
    tickers: ["XLE", "XLB", "XLI"],
  },
  {
    id: "evt-004", date: "2024-04-25", type: "regime_change", severity: "high",
    description: "Sample: Regime transition from risk-on to risk-off detected",
    tickers: [], leadTimeDays: 8,
  },
  {
    id: "evt-005", date: "2024-05-12", type: "rotation_detected", severity: "medium",
    description: "Sample: Continued rotation from cyclical to defensive sectors",
    tickers: ["XLY", "XLP"], leadTimeDays: 15,
  },
  {
    id: "evt-006", date: "2024-06-05", type: "volume_anomaly", severity: "low",
    description: "Sample: Moderate volume z-score divergence in technology sector",
    tickers: ["XLK"],
  },
  {
    id: "evt-007", date: "2024-06-20", type: "regime_change", severity: "medium",
    description: "Sample: Regime shifting back toward rotation phase",
    tickers: [], leadTimeDays: 10,
  },
];

// ─── Correction Events (Historical Sample) ─────────────────────────
export const sampleCorrectionEvents: CorrectionEvent[] = [
  {
    id: "corr-001", startDate: "2024-04-15", endDate: "2024-05-10",
    drawdown: -8.5,
    description: "Sample: Simulated broad market correction",
    precedingSignals: ["evt-001", "evt-002", "evt-003"],
    avgLeadTimeDays: 14,
  },
  {
    id: "corr-002", startDate: "2024-06-25", endDate: "2024-06-28",
    drawdown: -3.2,
    description: "Sample: Simulated minor pullback",
    precedingSignals: ["evt-006", "evt-007"],
    avgLeadTimeDays: 8,
  },
];

// ─── Relative Strength (sector / SPY, rebased near 1.0) ────────────
export const sampleRelativeStrength: SectorRelativeStrength[] = [
  { ticker: "XLK", rsRatio: 1.15, rsMA: 1.12, trend: "improving", rank: 1 },
  { ticker: "XLC", rsRatio: 1.10, rsMA: 1.08, trend: "improving", rank: 2 },
  { ticker: "XLF", rsRatio: 1.05, rsMA: 1.03, trend: "improving", rank: 3 },
  { ticker: "XLI", rsRatio: 1.02, rsMA: 1.01, trend: "improving", rank: 4 },
  { ticker: "XLV", rsRatio: 0.98, rsMA: 0.99, trend: "stable", rank: 5 },
  { ticker: "XLY", rsRatio: 0.95, rsMA: 0.97, trend: "declining", rank: 6 },
  { ticker: "XLP", rsRatio: 0.92, rsMA: 0.93, trend: "stable", rank: 7 },
  { ticker: "XLB", rsRatio: 0.88, rsMA: 0.90, trend: "declining", rank: 8 },
  { ticker: "XLU", rsRatio: 0.85, rsMA: 0.86, trend: "stable", rank: 9 },
  { ticker: "XLE", rsRatio: 0.78, rsMA: 0.82, trend: "declining", rank: 10 },
  { ticker: "XLRE", rsRatio: 0.72, rsMA: 0.75, trend: "declining", rank: 11 },
];

// ─── Rotation Scores (last 24 data points, sectors keyed by ticker) ─
const scoreDates = generateDates(24, "2024-04-01");

export const sampleRotationScores: RotationScore[] = scoreDates.map((date, i) => {
  const baseScore = 35 + Math.sin(i * 0.3) * 20 + Math.cos(i * 0.15) * 10;
  const sectors: Record<string, number> = {};
  SECTOR_TICKERS.forEach((ticker, j) => {
    sectors[ticker] = parseFloat((50 + Math.sin(j + i * 0.2) * 30).toFixed(1));
  });
  return {
    date,
    score: parseFloat(Math.max(0, Math.min(100, baseScore)).toFixed(1)),
    sectors,
  };
});

// ─── Example signal for home page ──────────────────────────────────
export const sampleHomeSignalData = volumeDates.slice(60).map((date, i) => {
  const rsRatio = 1.05 + Math.sin(i * 0.12) * 0.15 - (i > 30 ? 0.008 * (i - 30) : 0);
  const realizedVol20d = 18 + Math.sin(i * 0.2) * 4 + (i > 35 ? 3 : 0);
  const volRatio = 1.0 + Math.sin(i * 0.15) * 0.3 + (i > 30 ? 0.2 : 0);
  return {
    date,
    rsRatio: parseFloat(rsRatio.toFixed(3)),
    realizedVol20d: parseFloat(realizedVol20d.toFixed(1)),
    volumeRatio: parseFloat(volRatio.toFixed(3)),
    regime: i < 20 ? "risk-on" : i < 35 ? "rotation" : i < 50 ? "risk-off" : "rotation",
  };
});

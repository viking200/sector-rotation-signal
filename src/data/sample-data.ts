/**
 * SAMPLE DATA — FOR DEMONSTRATION PURPOSES ONLY
 *
 * This data is synthetically generated and does NOT represent actual
 * market conditions, real sector performance, or genuine analytical results.
 * All values are illustrative only.
 */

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

// ─── Helper: generate dates ────────────────────────────────────────
function generateDates(count: number, startDate = "2024-01-02"): string[] {
  const dates: string[] = [];
  const d = new Date(startDate);
  for (let i = 0; i < count; i++) {
    // Skip weekends
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    dates.push(d.toISOString().split("T")[0]);
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

const SECTORS = [
  "Technology",
  "Healthcare",
  "Financials",
  "Energy",
  "Consumer Discretionary",
  "Consumer Staples",
  "Industrials",
  "Materials",
  "Utilities",
  "Real Estate",
  "Communication Services",
];

const TICKERS = ["XLK", "XLV", "XLF", "XLE", "XLY", "XLP", "XLI", "XLB", "XLU", "XLRE", "XLC"];

// ─── Sector Performance ────────────────────────────────────────────
export const sampleSectorPerformance: SectorPerformance[] = [
  { sector: "Technology", ticker: "XLK", daily: 0.42, weekly: 1.85, monthly: 3.12, quarterly: 8.45, ytd: 12.3, relativeStrength: 72, rsTrend: "improving" },
  { sector: "Healthcare", ticker: "XLV", daily: -0.18, weekly: 0.65, monthly: 1.45, quarterly: 3.2, ytd: 5.8, relativeStrength: 55, rsTrend: "stable" },
  { sector: "Financials", ticker: "XLF", daily: 0.31, weekly: 1.22, monthly: 2.78, quarterly: 6.1, ytd: 9.4, relativeStrength: 64, rsTrend: "improving" },
  { sector: "Energy", ticker: "XLE", daily: -0.55, weekly: -1.42, monthly: -2.15, quarterly: -4.8, ytd: -6.2, relativeStrength: 28, rsTrend: "declining" },
  { sector: "Consumer Discretionary", ticker: "XLY", daily: 0.15, weekly: 0.88, monthly: 1.95, quarterly: 4.5, ytd: 7.1, relativeStrength: 48, rsTrend: "declining" },
  { sector: "Consumer Staples", ticker: "XLP", daily: 0.08, weekly: 0.32, monthly: 0.85, quarterly: 2.1, ytd: 3.5, relativeStrength: 42, rsTrend: "stable" },
  { sector: "Industrials", ticker: "XLI", daily: 0.22, weekly: 0.95, monthly: 2.15, quarterly: 5.3, ytd: 8.2, relativeStrength: 58, rsTrend: "improving" },
  { sector: "Materials", ticker: "XLB", daily: -0.12, weekly: 0.45, monthly: 1.12, quarterly: 2.8, ytd: 4.1, relativeStrength: 38, rsTrend: "declining" },
  { sector: "Utilities", ticker: "XLU", daily: 0.05, weekly: 0.18, monthly: 0.55, quarterly: 1.5, ytd: 2.8, relativeStrength: 35, rsTrend: "stable" },
  { sector: "Real Estate", ticker: "XLRE", daily: -0.28, weekly: -0.65, monthly: -1.25, quarterly: -2.1, ytd: -3.4, relativeStrength: 22, rsTrend: "declining" },
  { sector: "Communication Services", ticker: "XLC", daily: 0.35, weekly: 1.45, monthly: 2.55, quarterly: 7.2, ytd: 10.8, relativeStrength: 68, rsTrend: "improving" },
];

// ─── Volume Data (last 120 trading days) ───────────────────────────
const volumeDates = generateDates(120);

function generateVolumeData(sector: string, baseVolume: number, seed: number): VolumeDataPoint[] {
  return volumeDates.map((date, i) => {
    const noise = Math.sin(seed + i * 0.3) * 0.15 + Math.cos(seed * 2 + i * 0.1) * 0.1;
    const trend = i > 80 ? (Math.sin(i * 0.15) * 0.25) : 0;
    const volume = Math.round(baseVolume * (1 + noise + trend));
    const avgVolume = Math.round(baseVolume * (1 + noise * 0.3));
    const ratio = volume / avgVolume;
    return {
      date,
      sector,
      volume,
      avgVolume,
      volumeRatio: parseFloat(ratio.toFixed(3)),
      anomaly: ratio > 1.5 || ratio < 0.6,
    };
  });
}

export const sampleVolumeData: VolumeDataPoint[] = [
  ...generateVolumeData("Technology", 85_000_000, 1),
  ...generateVolumeData("Healthcare", 62_000_000, 2),
  ...generateVolumeData("Financials", 78_000_000, 3),
  ...generateVolumeData("Energy", 55_000_000, 4),
  ...generateVolumeData("Consumer Discretionary", 45_000_000, 5),
  ...generateVolumeData("Consumer Staples", 38_000_000, 6),
  ...generateVolumeData("Industrials", 42_000_000, 7),
  ...generateVolumeData("Materials", 28_000_000, 8),
  ...generateVolumeData("Utilities", 32_000_000, 9),
  ...generateVolumeData("Real Estate", 22_000_000, 10),
  ...generateVolumeData("Communication Services", 52_000_000, 11),
];

// ─── Volatility Data (last 120 trading days) ───────────────────────
function generateVolatilityData(sector: string, baseVol: number, seed: number): VolatilityDataPoint[] {
  return volumeDates.map((date, i) => {
    const noise = Math.sin(seed + i * 0.2) * 3 + Math.cos(seed * 1.5 + i * 0.15) * 2;
    const spike = i > 90 && i < 100 ? 5 : 0;
    const realized = parseFloat((baseVol + noise + spike).toFixed(2));
    const implied = parseFloat((realized + 2 + Math.sin(i * 0.1) * 1.5).toFixed(2));
    return {
      date,
      sector,
      realizedVol: Math.max(5, realized),
      impliedVol: Math.max(6, implied),
      volSpread: parseFloat((implied - realized).toFixed(2)),
    };
  });
}

export const sampleVolatilityData: VolatilityDataPoint[] = [
  ...generateVolatilityData("Technology", 22, 1),
  ...generateVolatilityData("Healthcare", 18, 2),
  ...generateVolatilityData("Financials", 20, 3),
  ...generateVolatilityData("Energy", 28, 4),
  ...generateVolatilityData("Consumer Discretionary", 21, 5),
  ...generateVolatilityData("Consumer Staples", 14, 6),
  ...generateVolatilityData("Industrials", 19, 7),
  ...generateVolatilityData("Materials", 23, 8),
  ...generateVolatilityData("Utilities", 15, 9),
  ...generateVolatilityData("Real Estate", 20, 10),
  ...generateVolatilityData("Communication Services", 24, 11),
];

// ─── Rotation Signals ──────────────────────────────────────────────
export const sampleRotationSignals: RotationSignal[] = [
  {
    id: "sig-001", date: "2024-04-15",
    fromSector: "Technology", toSector: "Healthcare",
    strength: 72, confidence: 0.78,
    volumeConfirmation: true, volatilityConfirmation: true,
  },
  {
    id: "sig-002", date: "2024-05-02",
    fromSector: "Consumer Discretionary", toSector: "Consumer Staples",
    strength: 65, confidence: 0.71,
    volumeConfirmation: true, volatilityConfirmation: false,
  },
  {
    id: "sig-003", date: "2024-05-18",
    fromSector: "Energy", toSector: "Utilities",
    strength: 58, confidence: 0.65,
    volumeConfirmation: false, volatilityConfirmation: true,
  },
  {
    id: "sig-004", date: "2024-06-10",
    fromSector: "Financials", toSector: "Technology",
    strength: 81, confidence: 0.85,
    volumeConfirmation: true, volatilityConfirmation: true,
  },
  {
    id: "sig-005", date: "2024-06-22",
    fromSector: "Materials", toSector: "Industrials",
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
    sectors: ["Technology", "Financials"], leadTimeDays: 12,
  },
  {
    id: "evt-002", date: "2024-03-18", type: "volume_anomaly", severity: "high",
    description: "Sample: Unusual volume divergence across defensive sectors",
    sectors: ["Utilities", "Consumer Staples", "Healthcare"],
  },
  {
    id: "evt-003", date: "2024-04-10", type: "volatility_spike", severity: "high",
    description: "Sample: Volatility spread widening in cyclical sectors",
    sectors: ["Energy", "Materials", "Industrials"],
  },
  {
    id: "evt-004", date: "2024-04-25", type: "regime_change", severity: "high",
    description: "Sample: Regime transition from risk-on to risk-off detected",
    sectors: [], leadTimeDays: 8,
  },
  {
    id: "evt-005", date: "2024-05-12", type: "rotation_detected", severity: "medium",
    description: "Sample: Continued rotation from cyclical to defensive sectors",
    sectors: ["Consumer Discretionary", "Consumer Staples"], leadTimeDays: 15,
  },
  {
    id: "evt-006", date: "2024-06-05", type: "volume_anomaly", severity: "low",
    description: "Sample: Moderate volume divergence in technology sector",
    sectors: ["Technology"],
  },
  {
    id: "evt-007", date: "2024-06-20", type: "regime_change", severity: "medium",
    description: "Sample: Regime shifting back toward rotation phase",
    sectors: [], leadTimeDays: 10,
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

// ─── Relative Strength ─────────────────────────────────────────────
export const sampleRelativeStrength: SectorRelativeStrength[] = [
  { sector: "Technology", rs: 1.15, rsMA: 1.12, trend: "improving", rank: 1 },
  { sector: "Communication Services", rs: 1.10, rsMA: 1.08, trend: "improving", rank: 2 },
  { sector: "Financials", rs: 1.05, rsMA: 1.03, trend: "improving", rank: 3 },
  { sector: "Industrials", rs: 1.02, rsMA: 1.01, trend: "improving", rank: 4 },
  { sector: "Healthcare", rs: 0.98, rsMA: 0.99, trend: "stable", rank: 5 },
  { sector: "Consumer Discretionary", rs: 0.95, rsMA: 0.97, trend: "declining", rank: 6 },
  { sector: "Consumer Staples", rs: 0.92, rsMA: 0.93, trend: "stable", rank: 7 },
  { sector: "Materials", rs: 0.88, rsMA: 0.90, trend: "declining", rank: 8 },
  { sector: "Utilities", rs: 0.85, rsMA: 0.86, trend: "stable", rank: 9 },
  { sector: "Energy", rs: 0.78, rsMA: 0.82, trend: "declining", rank: 10 },
  { sector: "Real Estate", rs: 0.72, rsMA: 0.75, trend: "declining", rank: 11 },
];

// ─── Rotation Scores (last 24 data points) ─────────────────────────
const scoreDates = generateDates(24, "2024-04-01");

export const sampleRotationScores: RotationScore[] = scoreDates.map((date, i) => {
  const baseScore = 35 + Math.sin(i * 0.3) * 20 + Math.cos(i * 0.15) * 10;
  const sectors: Record<string, number> = {};
  SECTORS.forEach((s, j) => {
    sectors[s] = parseFloat((50 + Math.sin(j + i * 0.2) * 30).toFixed(1));
  });
  return {
    date,
    score: parseFloat(Math.max(0, Math.min(100, baseScore)).toFixed(1)),
    sectors,
  };
});

// ─── Example signal for home page ──────────────────────────────────
export const sampleHomeSignalData = volumeDates.slice(60).map((date, i) => {
  const rs = 1.05 + Math.sin(i * 0.12) * 0.15 - (i > 30 ? 0.008 * (i - 30) : 0);
  const vol = 18 + Math.sin(i * 0.2) * 4 + (i > 35 ? 3 : 0);
  const volRatio = 1.0 + Math.sin(i * 0.15) * 0.3 + (i > 30 ? 0.2 : 0);
  return {
    date,
    relativeStrength: parseFloat(rs.toFixed(3)),
    volatility: parseFloat(vol.toFixed(1)),
    volumeRatio: parseFloat(volRatio.toFixed(3)),
    regime: i < 20 ? "risk-on" : i < 35 ? "rotation" : i < 50 ? "risk-off" : "rotation",
  };
});

// ─── Sector Performance ─────────────────────────────────────────────
export interface SectorPerformance {
  ticker: string;
  daily: number;
  weekly: number;
  monthly: number;
  quarterly: number;
  ytd: number;
  rsScore: number; // 0-100 percentile rank
  rsTrend: "improving" | "declining" | "stable";
}

// ─── Time Series Data ───────────────────────────────────────────────
export interface TimeSeriesPoint {
  date: string;
  value: number;
}

export interface SectorTimeSeries {
  ticker: string;
  data: TimeSeriesPoint[];
}

// ─── Volume Data ────────────────────────────────────────────────────
export interface VolumeDataPoint {
  date: string;
  ticker: string;
  volume: number;
  avgVolume: number;
  volumeRatio: number;
  volumeZScore: number; // 20-day window excluding today
  anomaly: boolean; // |volumeZScore| >= 2.0
}

// ─── Volatility Data ────────────────────────────────────────────────
export interface VolatilityDataPoint {
  date: string;
  ticker: string;
  realizedVol10d: number;
  realizedVol20d: number;
  volVsSpy: number; // ratio: realizedVol20d / spyRealizedVol20d
  vix: number; // market-level ^VIX
  volSpread: number; // vix - realizedVol20d
}

// ─── Rotation Signal ────────────────────────────────────────────────
export interface RotationSignal {
  id: string;
  date: string;
  fromTicker: string;
  toTicker: string;
  strength: number; // 0-100
  confidence: number; // 0-1
  volumeConfirmation: boolean;
  volatilityConfirmation: boolean;
}

// ─── Market Regime ──────────────────────────────────────────────────
export type RegimeType = "risk-on" | "rotation" | "risk-off" | "crisis";

export interface MarketRegime {
  date: string;
  regime: RegimeType;
  confidence: number;
  description: string;
}

export interface RegimeHistory {
  date: string;
  regime: RegimeType;
  confidence: number;
}

// ─── Signal Event ───────────────────────────────────────────────────
export interface SignalEvent {
  id: string;
  date: string;
  type: "rotation_detected" | "regime_change" | "volume_anomaly" | "volatility_spike";
  severity: "low" | "medium" | "high";
  description: string;
  tickers: string[];
  leadTimeDays?: number;
  confirmed?: boolean;
}

// ─── Correction Event ───────────────────────────────────────────────
export interface CorrectionEvent {
  id: string;
  startDate: string;
  endDate: string;
  drawdown: number;
  description: string;
  precedingSignals: string[];
  avgLeadTimeDays: number; // 0 when there were no preceding signals
  breachDate?: string;
  recoveryDate?: string;
  open?: boolean; // not yet recovered: trough and lead time are provisional
}

// ─── Sector Relative Strength ───────────────────────────────────────
export interface SectorRelativeStrength {
  ticker: string;
  rsRatio: number; // sector / SPY rebased near 1.0
  rsMA: number;
  trend: "improving" | "declining" | "stable";
  rank: number;
}

// ─── Rotation Score ─────────────────────────────────────────────────
export interface RotationScore {
  date: string;
  score: number; // 0-100, higher = more rotation
  sectors: Record<string, number>; // keyed by ticker (XLK, XLV, ...)
}

// ─── Data Service Interface ─────────────────────────────────────────
export interface DataService {
  getSectorPerformance(): Promise<SectorPerformance[]>;
  getVolumeData(ticker?: string): Promise<VolumeDataPoint[]>;
  getVolatilityData(ticker?: string): Promise<VolatilityDataPoint[]>;
  getRotationSignals(): Promise<RotationSignal[]>;
  getCurrentRegime(): Promise<MarketRegime>;
  getRegimeHistory(): Promise<RegimeHistory[]>;
  getSignalHistory(): Promise<SignalEvent[]>;
  getCorrectionEvents(): Promise<CorrectionEvent[]>;
  getRelativeStrength(): Promise<SectorRelativeStrength[]>;
  getRotationScores(): Promise<RotationScore[]>;
}

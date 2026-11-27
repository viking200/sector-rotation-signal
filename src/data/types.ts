// ─── Sector Performance ─────────────────────────────────────────────
export interface SectorPerformance {
  sector: string;
  ticker: string;
  daily: number;
  weekly: number;
  monthly: number;
  quarterly: number;
  ytd: number;
  relativeStrength: number;
  rsTrend: "improving" | "declining" | "stable";
}

// ─── Time Series Data ───────────────────────────────────────────────
export interface TimeSeriesPoint {
  date: string;
  value: number;
}

export interface SectorTimeSeries {
  sector: string;
  data: TimeSeriesPoint[];
}

// ─── Volume Data ────────────────────────────────────────────────────
export interface VolumeDataPoint {
  date: string;
  sector: string;
  volume: number;
  avgVolume: number;
  volumeRatio: number;
  anomaly: boolean;
}

// ─── Volatility Data ────────────────────────────────────────────────
export interface VolatilityDataPoint {
  date: string;
  sector: string;
  realizedVol: number;
  impliedVol: number;
  volSpread: number;
}

// ─── Rotation Signal ────────────────────────────────────────────────
export interface RotationSignal {
  id: string;
  date: string;
  fromSector: string;
  toSector: string;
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
  sectors: string[];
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
  avgLeadTimeDays: number;
}

// ─── Sector Relative Strength ───────────────────────────────────────
export interface SectorRelativeStrength {
  sector: string;
  rs: number;
  rsMA: number;
  trend: "improving" | "declining" | "stable";
  rank: number;
}

// ─── Rotation Score ─────────────────────────────────────────────────
export interface RotationScore {
  date: string;
  score: number; // 0-100, higher = more rotation
  sectors: Record<string, number>;
}

// ─── Data Service Interface ─────────────────────────────────────────
export interface DataService {
  getSectorPerformance(): Promise<SectorPerformance[]>;
  getVolumeData(sector?: string): Promise<VolumeDataPoint[]>;
  getVolatilityData(sector?: string): Promise<VolatilityDataPoint[]>;
  getRotationSignals(): Promise<RotationSignal[]>;
  getCurrentRegime(): Promise<MarketRegime>;
  getRegimeHistory(): Promise<RegimeHistory[]>;
  getSignalHistory(): Promise<SignalEvent[]>;
  getCorrectionEvents(): Promise<CorrectionEvent[]>;
  getRelativeStrength(): Promise<SectorRelativeStrength[]>;
  getRotationScores(): Promise<RotationScore[]>;
}

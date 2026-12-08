/**
 * DataService backed by the FastAPI app in pipeline/api.py.
 * Requests are relative; next.config.js proxies /api/* to the API server.
 */

import type {
  DataService,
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

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`/api/${path}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`GET /api/${path} failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

function tickerQuery(ticker?: string): string {
  return ticker ? `?ticker=${encodeURIComponent(ticker)}` : "";
}

export class ApiDataService implements DataService {
  getSectorPerformance() {
    return get<SectorPerformance[]>("sector-performance");
  }

  getVolumeData(ticker?: string) {
    return get<VolumeDataPoint[]>(`volume${tickerQuery(ticker)}`);
  }

  getVolatilityData(ticker?: string) {
    return get<VolatilityDataPoint[]>(`volatility${tickerQuery(ticker)}`);
  }

  getRotationSignals() {
    return get<RotationSignal[]>("rotation-signals");
  }

  getCurrentRegime() {
    return get<MarketRegime>("regime/current");
  }

  getRegimeHistory() {
    return get<RegimeHistory[]>("regime/history");
  }

  getSignalHistory() {
    return get<SignalEvent[]>("signals");
  }

  getCorrectionEvents() {
    return get<CorrectionEvent[]>("corrections");
  }

  getRelativeStrength() {
    return get<SectorRelativeStrength[]>("relative-strength");
  }

  getRotationScores() {
    return get<RotationScore[]>("rotation-scores");
  }
}

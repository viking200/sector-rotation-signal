/**
 * Data Service Abstraction Layer
 *
 * Returns static sample data by default. Set NEXT_PUBLIC_DATA_SOURCE=api to use
 * ApiDataService against the FastAPI app.
 */

import { IS_LIVE_DATA } from "@/lib/constants";
import { ApiDataService } from "./api-data-service";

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

import {
  sampleSectorPerformance,
  sampleVolumeData,
  sampleVolatilityData,
  sampleRotationSignals,
  sampleCurrentRegime,
  sampleRegimeHistory,
  sampleSignalEvents,
  sampleCorrectionEvents,
  sampleRelativeStrength,
  sampleRotationScores,
} from "./sample-data";

class SampleDataService implements DataService {
  async getSectorPerformance(): Promise<SectorPerformance[]> {
    return sampleSectorPerformance;
  }

  async getVolumeData(ticker?: string): Promise<VolumeDataPoint[]> {
    if (ticker) {
      return sampleVolumeData.filter((d) => d.ticker === ticker);
    }
    return sampleVolumeData;
  }

  async getVolatilityData(ticker?: string): Promise<VolatilityDataPoint[]> {
    if (ticker) {
      return sampleVolatilityData.filter((d) => d.ticker === ticker);
    }
    return sampleVolatilityData;
  }

  async getRotationSignals(): Promise<RotationSignal[]> {
    return sampleRotationSignals;
  }

  async getCurrentRegime(): Promise<MarketRegime> {
    return sampleCurrentRegime;
  }

  async getRegimeHistory(): Promise<RegimeHistory[]> {
    return sampleRegimeHistory;
  }

  async getSignalHistory(): Promise<SignalEvent[]> {
    return sampleSignalEvents;
  }

  async getCorrectionEvents(): Promise<CorrectionEvent[]> {
    return sampleCorrectionEvents;
  }

  async getRelativeStrength(): Promise<SectorRelativeStrength[]> {
    return sampleRelativeStrength;
  }

  async getRotationScores(): Promise<RotationScore[]> {
    return sampleRotationScores;
  }
}

export function createDataService(): DataService {
  return IS_LIVE_DATA ? new ApiDataService() : new SampleDataService();
}

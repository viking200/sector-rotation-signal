/**
 * Data Service Abstraction Layer
 *
 * V1: Returns static sample data.
 * Future: Swap SampleDataService → ApiDataService with no UI changes.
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

// Factory — swap implementation here when API is ready
export function createDataService(): DataService {
  // Future: return new ApiDataService(config);
  return new SampleDataService();
}

export interface TemporalAnomaly {
  id: string;
  severity: number;
  timestamp: number;
}

export interface MultiverseConfig {
  instability?: number;
}

export const ANOMALY_DISASTER_KINDS: { kind: 'meteor' | 'supervolcano' | 'temporalStorm'; anomalyIdPrefix: string }[] = [
  { kind: 'meteor', anomalyIdPrefix: 'temporal-anomaly-meteor' },
  { kind: 'supervolcano', anomalyIdPrefix: 'temporal-anomaly-supervolcano' },
  { kind: 'temporalStorm', anomalyIdPrefix: 'temporal-anomaly-temporal-storm' },
];

export class MultiverseIntegration {
  private instability: number;
  private anomalies: TemporalAnomaly[] = [];
  private anomalyCounter = 0;

  constructor(config: MultiverseConfig = {}) {
    this.instability = clamp01(config.instability ?? 0);
  }

  getInstability(): number {
    return this.instability;
  }

  setInstability(instability: number): void {
    this.instability = clamp01(instability);
  }

  getAnomalies(): TemporalAnomaly[] {
    return [...this.anomalies];
  }

  registerDisaster(disaster: { kind: string; severity: number }): TemporalAnomaly | null {
    const match = ANOMALY_DISASTER_KINDS.find((entry) => entry.kind === disaster.kind);
    if (!match) return null;
    const anomaly: TemporalAnomaly = {
      id: `${match.anomalyIdPrefix}-${++this.anomalyCounter}`,
      severity: clamp01(disaster.severity),
      timestamp: Date.now(),
    };
    this.anomalies.push(anomaly);
    // Disasters that spawn anomalies also raise multiverse instability
    this.instability = clamp01(this.instability + disaster.severity * 0.15);
    return anomaly;
  }

  clearAnomalies(): void {
    this.anomalies = [];
  }
}

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

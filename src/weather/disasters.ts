export type DisasterKind = 'earthquake' | 'meteor' | 'supervolcano' | 'solarFlare' | 'temporalStorm';
export type CivilizationTier = 'bronze' | 'iron' | 'medieval' | 'modern' | 'multiversal';

export interface DisasterState {
  kind: DisasterKind;
  severity: number;
  tier: CivilizationTier;
  instability: number;
  durationMs: number;
  remainingMs: number;
}

export interface DisasterSystemConfig {
  tier?: CivilizationTier;
  instability?: number;
}

const TIER_FACTORS: Record<CivilizationTier, number> = {
  bronze: 0.6,
  iron: 0.7,
  medieval: 0.85,
  modern: 1.0,
  multiversal: 1.0,
};

export function computeSeverity(severity: number, tier: CivilizationTier, instability: number): number {
  const tierFactor = TIER_FACTORS[tier] ?? 1;
  const instFactor = clamp01(instability);
  return clamp01(severity * tierFactor * instFactor);
}

export function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

export class DisasterSystem {
  private state: DisasterState | null = null;
  private readonly tier: CivilizationTier;
  private instability: number;

  constructor(config: DisasterSystemConfig = {}) {
    this.tier = config.tier ?? 'modern';
    this.instability = clamp01(config.instability ?? 0);
  }

  getActive(): DisasterState | null {
    return this.state ? { ...this.state } : null;
  }

  setDisaster(kind: DisasterKind, severity: number, durationMs: number): void {
    const effectiveSeverity = computeSeverity(severity, this.tier, this.instability);
    this.state = {
      kind,
      severity: effectiveSeverity,
      tier: this.tier,
      instability: this.instability,
      durationMs,
      remainingMs: durationMs,
    };
    // Each disaster raises multiverse instability
    this.instability = clamp01(this.instability + effectiveSeverity * 0.1);
  }

  clearDisaster(): void {
    this.state = null;
  }

  update(dt: number): DisasterState | null {
    if (!this.state) return null;
    this.state.remainingMs -= dt;
    if (this.state.remainingMs <= 0) {
      const ended = { ...this.state };
      this.state = null;
      return ended;
    }
    return { ...this.state };
  }

  getInstability(): number {
    return this.instability;
  }

  setInstability(instability: number): void {
    this.instability = clamp01(instability);
  }
}

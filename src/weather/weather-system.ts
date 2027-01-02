export type WeatherKind = 'clear' | 'rain' | 'snow' | 'fog' | 'storm';
export type BiomeId = 'temperate' | 'arid' | 'tundra' | 'swamp';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type CivilizationTier = 'bronze' | 'iron' | 'medieval' | 'modern' | 'multiversal';
export type DisasterKind = 'earthquake' | 'meteor' | 'supervolcano' | 'solarFlare' | 'temporalStorm';

export interface WeatherState {
  kind: WeatherKind;
  intensity: number;
  seed: number;
  time: number;
}

export interface WeatherSystemConfig {
  kind?: WeatherKind;
  intensity?: number;
  seed?: number;
}

const ALL_KINDS: WeatherKind[] = ['clear', 'rain', 'snow', 'fog', 'storm'];

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WeatherSystem {
  private rng: () => number;
  private state: WeatherState;
  private initialized = false;

  constructor(config: WeatherSystemConfig = {}) {
    const seed = config.seed ?? (Math.random() * 1e9) | 0;
    this.rng = createSeededRandom(seed);
    this.state = {
      kind: config.kind ?? 'clear',
      intensity: config.intensity ?? 0.5,
      seed,
      time: 0,
    };
  }

  public initialize(): void {
    this.initialized = true;
  }

  getState(): WeatherState {
    return { ...this.state };
  }

  update(dt: number): WeatherState {
    const next: WeatherState = { ...this.state, time: this.state.time + dt };
    // Intensity drifts toward 0.5
    const drift = (0.5 - next.intensity) * Math.min(1, dt / 4000);
    next.intensity = clamp(next.intensity + drift, 0, 1);
    // Occasional weather change for unpredictability
    if (this.rng() < 0.01) {
      const current = next.kind;
      const candidates = ALL_KINDS.filter((k) => k !== current);
      next.kind = candidates[(this.rng() * candidates.length) | 0];
    }
    this.state = next;
    return next;
  }

  setKind(kind: WeatherKind): void {
    this.state.kind = kind;
  }

  getKind(): WeatherKind {
    return this.state.kind;
  }

  getIntensity(): number {
    return this.state.intensity;
  }

  getSeed(): number {
    return this.state.seed;
  }

  getTime(): number {
    return this.state.time;
  }

  private setState(newState: WeatherState): void {
    this.state = newState;
  }

  /**
   * Get current weather state.
   */
  public getExportState(): WeatherState {
    return { ...this.state };
  }

  /**
   * Import weather state.
   */
  public importState(state: WeatherState): void {
    this.state = { ...state };
    this.rng = createSeededRandom(state.seed ?? 0);
  }
}

export function clamp<T extends number>(value: T, min: number, max: number): T {
  return Math.min(Math.max(value, min), max) as T;
}

export function createWeatherSystem(config?: WeatherSystemConfig): WeatherSystem {
  return new WeatherSystem(config);
}

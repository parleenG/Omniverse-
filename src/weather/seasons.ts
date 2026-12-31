export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type BiomeId = 'temperate' | 'arid' | 'tundra' | 'swamp';

export interface SeasonState {
  season: SeasonId;
  progress: number;
  biome: BiomeId;
}

export interface SeasonConfig {
  season?: SeasonId;
  progress?: number;
  biome?: BiomeId;
}

export class SeasonalProgression {
  private state: SeasonState;
  private static readonly SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
  private static readonly SEASON_LENGTH_MS = 1000 * 60 * 60 * 24 * 90; // 90 days

  constructor(config: SeasonConfig = {}) {
    this.state = {
      season: config.season ?? 'spring',
      progress: config.progress ?? 0,
      biome: config.biome ?? 'temperate',
    };
  }

  getState(): SeasonState {
    return { ...this.state };
  }

  update(dt: number): SeasonState {
    let progress = this.state.progress + dt / SeasonalProgression.SEASON_LENGTH_MS;
    let seasonIndex = SeasonalProgression.SEASON_ORDER.indexOf(this.state.season);
    if (progress >= 1) {
      seasonIndex = (seasonIndex + 1) % SeasonalProgression.SEASON_ORDER.length;
      progress = 0;
    }
    this.state = {
      season: SeasonalProgression.SEASON_ORDER[seasonIndex],
      progress,
      biome: this.state.biome,
    };
    return this.state;
  }

  setSeason(season: SeasonId): void {
    this.state.season = season;
  }

  setBiome(biome: BiomeId): void {
    this.state.biome = biome;
  }

  getSeason(): SeasonId {
    return this.state.season;
  }

  getProgress(): number {
    return this.state.progress;
  }

  getBiome(): BiomeId {
    return this.state.biome;
  }
}

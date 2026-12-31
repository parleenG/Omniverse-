import type { WeatherKind } from '../weather-system.js';
export interface WeatherShaderParams {
  kind: WeatherKind;
  intensity: number;
  seed: number;
  time: number;
  uniforms: WeatherUniforms;
}

export interface WeatherUniforms {
  cloudDensity: number;
  precipIntensity: number;
  windSpeed: number;
  visibility: number;
  snowAccumulation: number;
  stormEnergy: number;
}

export interface ShaderConfig {
  kind?: WeatherKind;
  intensity?: number;
  seed?: number;
}

export const SKY_ASPECT_RATIO = { width: 1920, height: 1080 };

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class WeatherShaders {
  private kind: WeatherKind = 'clear';
  private intensity = 0.5;
  private seed = 0;
  private time = 0;

  constructor(config: ShaderConfig = {}) {
    this.kind = config.kind ?? 'clear';
    this.intensity = config.intensity ?? 0.5;
    this.seed = config.seed ?? 0;
    this.time = 0;
  }

  update(dt: number): void {
    this.time += dt;
  }

  setWeather(kind: WeatherKind, intensity: number, seed: number): void {
    this.kind = kind;
    this.intensity = Math.min(Math.max(intensity, 0), 1);
    this.seed = seed;
  }

  params(): WeatherShaderParams {
    const uniforms = this.buildUniforms();
    return {
      kind: this.kind,
      intensity: this.intensity,
      seed: this.seed,
      time: this.time,
      uniforms,
    };
  }

  private buildUniforms(): WeatherUniforms {
    const i = this.intensity;
    const wind = this.kind === 'storm' ? lerp(0.4, 1, i) : lerp(0, 0.3, i);
    return {
      cloudDensity: this.kind === 'fog' ? lerp(0.6, 1, i) : lerp(0.1, 0.5, i),
      precipIntensity: this.kind === 'rain' || this.kind === 'snow' ? i : 0,
      windSpeed: wind,
      visibility: this.kind === 'fog' ? 1 - i : lerp(1, 0.2, i),
      snowAccumulation: this.kind === 'snow' ? i : 0,
      stormEnergy: this.kind === 'storm' ? i : 0,
    };
  }
}

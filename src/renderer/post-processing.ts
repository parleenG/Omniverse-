/**
 * Post-process pipeline: bloom, tone mapping (ACES), color grading, depth of field,
 * motion blur, ambient occlusion, chromatic aberration, film grain.
 */

export interface PostProcessConfig {
  readonly width: number;
  readonly height: number;
  readonly enableBloom: boolean;
  readonly enableToneMapping: boolean;
  readonly enableColorGrading: boolean;
  readonly enableDepthOfField: boolean;
  readonly enableMotionBlur: boolean;
  readonly enableAmbientOcclusion: boolean;
  readonly enableChromaticAberration: boolean;
  readonly enableFilmGrain: boolean;
  readonly hdrFormat: 'RGBA16F' | 'RGBA32F' | 'RGB10A2';
}

export const DEFAULT_POST_PROCESS_CONFIG: PostProcessConfig = {
  width: 1920,
  height: 1080,
  enableBloom: true,
  enableToneMapping: true,
  enableColorGrading: true,
  enableDepthOfField: true,
  enableMotionBlur: true,
  enableAmbientOcclusion: true,
  enableChromaticAberration: false,
  enableFilmGrain: false,
  hdrFormat: 'RGBA16F',
};

export interface BloomConfig {
  readonly enabled: boolean;
  readonly threshold: number;
  readonly intensity: number;
  readonly radius: number;
  readonly iterations: number;
  readonly filter: 'GAUSSIAN' | 'KAWASE' | 'DUAL_FILTER';
  readonly useCompute: boolean;
}

export const DEFAULT_BLOOM_CONFIG: BloomConfig = {
  enabled: true,
  threshold: 1.0,
  intensity: 0.5,
  radius: 8.0,
  iterations: 5,
  filter: 'KAWASE',
  useCompute: true,
};

export interface ToneMappingConfig {
  readonly enabled: boolean;
  readonly mode: 'ACES' | 'REINHARD' | 'UNCHARTED2' | 'LINEAR' | 'NONE';
  readonly exposure: number;
  readonly whitePoint: number;
}

export const DEFAULT_TONE_MAPPING_CONFIG: ToneMappingConfig = {
  enabled: true,
  mode: 'ACES',
  exposure: 1.0,
  whitePoint: 1.0,
};

export interface ColorGradingConfig {
  readonly enabled: boolean;
  readonly temperature: number;
  readonly tint: number;
  readonly contrast: number;
  readonly saturation: number;
  readonly gamma: number;
  readonly lift: readonly [number, number, number];
  readonly gammaGain: readonly [number, number, number];
  readonly gain: readonly [number, number, number];
  readonly lut3dEnabled: boolean;
  readonly lut3dSize: number;
}

export const DEFAULT_COLOR_GRADING_CONFIG: ColorGradingConfig = {
  enabled: true,
  temperature: 0.0,
  tint: 0.0,
  contrast: 1.0,
  saturation: 1.0,
  gamma: 1.0,
  lift: [0.0, 0.0, 0.0],
  gammaGain: [1.0, 1.0, 1.0],
  gain: [1.0, 1.0, 1.0],
  lut3dEnabled: false,
  lut3dSize: 32,
};

export interface DepthOfFieldConfig {
  readonly enabled: boolean;
  readonly mode: 'BOKEH' | 'GAUSSIAN' | 'RING' | 'HEXAGONAL';
  readonly focusDistance: number;
  readonly focusRange: number;
  readonly nearBlurRadius: number;
  readonly farBlurRadius: number;
  readonly maxCoC: number;
  readonly sampleCount: number;
  readonly bokehShape: number;
  readonly bokehRotation: number;
}

export const DEFAULT_DEPTH_OF_FIELD_CONFIG: DepthOfFieldConfig = {
  enabled: true,
  mode: 'BOKEH',
  focusDistance: 10.0,
  focusRange: 5.0,
  nearBlurRadius: 2.0,
  farBlurRadius: 4.0,
  maxCoC: 10.0,
  sampleCount: 16,
  bokehShape: 0.0,
  bokehRotation: 0.0,
};

export interface MotionBlurConfig {
  readonly enabled: boolean;
  readonly mode: 'VELOCITY' | 'CAMERA' | 'HYBRID';
  readonly sampleCount: number;
  readonly maxVelocity: number;
  readonly velocityScale: number;
  readonly jitter: number;
  readonly tileSize: number;
}

export const DEFAULT_MOTION_BLUR_CONFIG: MotionBlurConfig = {
  enabled: true,
  mode: 'HYBRID',
  sampleCount: 16,
  maxVelocity: 100.0,
  velocityScale: 1.0,
  jitter: 0.5,
  tileSize: 32,
};

export interface AmbientOcclusionConfig {
  readonly enabled: boolean;
  readonly mode: 'SSAO' | 'HBAO' | 'GTAO';
  readonly radius: number;
  readonly bias: number;
  readonly intensity: number;
  readonly sampleCount: number;
  readonly denoise: boolean;
  readonly denoiseRadius: number;
  readonly temporalEnabled: boolean;
  readonly temporalWeight: number;
}

export const DEFAULT_AMBIENT_OCCLUSION_CONFIG: AmbientOcclusionConfig = {
  enabled: true,
  mode: 'GTAO',
  radius: 1.0,
  bias: 0.025,
  intensity: 1.0,
  sampleCount: 16,
  denoise: true,
  denoiseRadius: 4,
  temporalEnabled: true,
  temporalWeight: 0.9,
};

export interface ChromaticAberrationConfig {
  readonly enabled: boolean;
  readonly intensity: number;
  readonly offset: readonly [number, number];
}

export const DEFAULT_CHROMATIC_ABERRATION_CONFIG: ChromaticAberrationConfig = {
  enabled: false,
  intensity: 0.5,
  offset: [0.0, 0.0],
};

export interface FilmGrainConfig {
  readonly enabled: boolean;
  readonly intensity: number;
  readonly size: number;
  readonly colored: boolean;
  readonly time: number;
}

export const DEFAULT_FILM_GRAIN_CONFIG: FilmGrainConfig = {
  enabled: false,
  intensity: 0.3,
  size: 1.0,
  colored: false,
  time: 0.0,
};

export interface PostProcessUniforms {
  readonly bloom: BloomUniforms;
  readonly toneMapping: ToneMappingUniforms;
  readonly colorGrading: ColorGradingUniforms;
  readonly depthOfField: DepthOfFieldUniforms;
  readonly motionBlur: MotionBlurUniforms;
  readonly ambientOcclusion: AmbientOcclusionUniforms;
  readonly chromaticAberration: ChromaticAberrationUniforms;
  readonly filmGrain: FilmGrainUniforms;
  readonly time: number;
  readonly deltaTime: number;
  readonly frameIndex: number;
}

export interface BloomUniforms {
  readonly enabled: number;
  readonly threshold: number;
  readonly intensity: number;
  readonly radius: number;
  readonly iterations: number;
  readonly texelSize: readonly [number, number];
}

export interface ToneMappingUniforms {
  readonly enabled: number;
  readonly mode: number;
  readonly exposure: number;
  readonly whitePoint: number;
}

export interface ColorGradingUniforms {
  readonly enabled: number;
  readonly temperature: number;
  readonly tint: number;
  readonly contrast: number;
  readonly saturation: number;
  readonly gamma: number;
  readonly lift: readonly [number, number, number];
  readonly gammaGain: readonly [number, number, number];
  readonly gain: readonly [number, number, number];
}

export interface DepthOfFieldUniforms {
  readonly enabled: number;
  readonly mode: number;
  readonly focusDistance: number;
  readonly focusRange: number;
  readonly nearBlurRadius: number;
  readonly farBlurRadius: number;
  readonly maxCoC: number;
  readonly sampleCount: number;
  readonly bokehShape: number;
  readonly bokehRotation: number;
}

export interface MotionBlurUniforms {
  readonly enabled: number;
  readonly mode: number;
  readonly sampleCount: number;
  readonly maxVelocity: number;
  readonly velocityScale: number;
  readonly jitter: number;
  readonly texelSize: readonly [number, number];
}

export interface AmbientOcclusionUniforms {
  readonly enabled: number;
  readonly mode: number;
  readonly radius: number;
  readonly bias: number;
  readonly intensity: number;
  readonly sampleCount: number;
  readonly denoise: number;
  readonly denoiseRadius: number;
  readonly temporalEnabled: number;
  readonly temporalWeight: number;
  readonly noiseTextureSize: readonly [number, number];
}

export interface ChromaticAberrationUniforms {
  readonly enabled: number;
  readonly intensity: number;
  readonly offset: readonly [number, number];
}

export interface FilmGrainUniforms {
  readonly enabled: number;
  readonly intensity: number;
  readonly size: number;
  readonly colored: number;
  readonly time: number;
  readonly resolution: readonly [number, number];
}

export function createPostProcessUniforms(
  config: PostProcessConfig,
  bloomConfig: BloomConfig,
  toneConfig: ToneMappingConfig,
  colorConfig: ColorGradingConfig,
  dofConfig: DepthOfFieldConfig,
  mbConfig: MotionBlurConfig,
  aoConfig: AmbientOcclusionConfig,
  caConfig: ChromaticAberrationConfig,
  fgConfig: FilmGrainConfig,
  time: number,
  deltaTime: number,
  frameIndex: number
): PostProcessUniforms {
  return {
    bloom: {
      enabled: bloomConfig.enabled ? 1 : 0,
      threshold: bloomConfig.threshold,
      intensity: bloomConfig.intensity,
      radius: bloomConfig.radius,
      iterations: bloomConfig.iterations,
      texelSize: [1.0 / config.width, 1.0 / config.height],
    },
    toneMapping: {
      enabled: toneConfig.enabled ? 1 : 0,
      mode: toneMappingModeToNumber(toneConfig.mode),
      exposure: toneConfig.exposure,
      whitePoint: toneConfig.whitePoint,
    },
    colorGrading: {
      enabled: colorConfig.enabled ? 1 : 0,
      temperature: colorConfig.temperature,
      tint: colorConfig.tint,
      contrast: colorConfig.contrast,
      saturation: colorConfig.saturation,
      gamma: colorConfig.gamma,
      lift: colorConfig.lift,
      gammaGain: colorConfig.gammaGain,
      gain: colorConfig.gain,
    },
    depthOfField: {
      enabled: dofConfig.enabled ? 1 : 0,
      mode: dofModeToNumber(dofConfig.mode),
      focusDistance: dofConfig.focusDistance,
      focusRange: dofConfig.focusRange,
      nearBlurRadius: dofConfig.nearBlurRadius,
      farBlurRadius: dofConfig.farBlurRadius,
      maxCoC: dofConfig.maxCoC,
      sampleCount: dofConfig.sampleCount,
      bokehShape: dofConfig.bokehShape,
      bokehRotation: dofConfig.bokehRotation,
    },
    motionBlur: {
      enabled: mbConfig.enabled ? 1 : 0,
      mode: motionBlurModeToNumber(mbConfig.mode),
      sampleCount: mbConfig.sampleCount,
      maxVelocity: mbConfig.maxVelocity,
      velocityScale: mbConfig.velocityScale,
      jitter: mbConfig.jitter,
      texelSize: [1.0 / config.width, 1.0 / config.height],
    },
    ambientOcclusion: {
      enabled: aoConfig.enabled ? 1 : 0,
      mode: aoModeToNumber(aoConfig.mode),
      radius: aoConfig.radius,
      bias: aoConfig.bias,
      intensity: aoConfig.intensity,
      sampleCount: aoConfig.sampleCount,
      denoise: aoConfig.denoise ? 1 : 0,
      denoiseRadius: aoConfig.denoiseRadius,
      temporalEnabled: aoConfig.temporalEnabled ? 1 : 0,
      temporalWeight: aoConfig.temporalWeight,
      noiseTextureSize: [4.0, 4.0],
    },
    chromaticAberration: {
      enabled: caConfig.enabled ? 1 : 0,
      intensity: caConfig.intensity,
      offset: caConfig.offset,
    },
    filmGrain: {
      enabled: fgConfig.enabled ? 1 : 0,
      intensity: fgConfig.intensity,
      size: fgConfig.size,
      colored: fgConfig.colored ? 1 : 0,
      time: fgConfig.time,
      resolution: [config.width, config.height],
    },
    time,
    deltaTime,
    frameIndex,
  };
}

function toneMappingModeToNumber(mode: ToneMappingConfig['mode']): number {
  switch (mode) {
    case 'ACES': return 0;
    case 'REINHARD': return 1;
    case 'UNCHARTED2': return 2;
    case 'LINEAR': return 3;
    case 'NONE': return 4;
  }
}

function dofModeToNumber(mode: DepthOfFieldConfig['mode']): number {
  switch (mode) {
    case 'BOKEH': return 0;
    case 'GAUSSIAN': return 1;
    case 'RING': return 2;
    case 'HEXAGONAL': return 3;
  }
}

function motionBlurModeToNumber(mode: MotionBlurConfig['mode']): number {
  switch (mode) {
    case 'VELOCITY': return 0;
    case 'CAMERA': return 1;
    case 'HYBRID': return 2;
  }
}

function aoModeToNumber(mode: AmbientOcclusionConfig['mode']): number {
  switch (mode) {
    case 'SSAO': return 0;
    case 'HBAO': return 1;
    case 'GTAO': return 2;
  }
}

export function acesFilmicToneMapping(color: readonly [number, number, number]): readonly [number, number, number] {
  const a = 2.51;
  const b = 0.03;
  const c = 2.43;
  const d = 0.59;
  const e = 0.14;

  return [
    (color[0] * (a * color[0] + b)) / (color[0] * (c * color[0] + d) + e),
    (color[1] * (a * color[1] + b)) / (color[1] * (c * color[1] + d) + e),
    (color[2] * (a * color[2] + b)) / (color[2] * (c * color[2] + d) + e),
  ];
}

export function reinhardToneMapping(color: readonly [number, number, number], whitePoint: number): readonly [number, number, number] {
  const wp2 = whitePoint * whitePoint;
  return [
    (color[0] * (1.0 + color[0] / wp2)) / (1.0 + color[0]),
    (color[1] * (1.0 + color[1] / wp2)) / (1.0 + color[1]),
    (color[2] * (1.0 + color[2] / wp2)) / (1.0 + color[2]),
  ];
}

export function uncharted2ToneMapping(color: readonly [number, number, number]): readonly [number, number, number] {
  const shoulder = 0.15;
  const linearStrength = 0.50;
  const linearAngle = 0.10;
  const toeStrength = 0.20;
  const toeNumerator = 0.02;
  const toeDenominator = 0.30;

  const w = 11.2;

  const whiteScale = 1.0 / ((w * (shoulder * w + linearAngle) + linearStrength) / (w * (shoulder * w + linearAngle) + toeStrength) - toeNumerator / toeDenominator);

  return [
    Math.max(0.0, ((color[0] * (shoulder * color[0] + linearAngle) + linearStrength) / (color[0] * (shoulder * color[0] + linearAngle) + toeStrength) - toeNumerator / toeDenominator) * whiteScale),
    Math.max(0.0, ((color[1] * (shoulder * color[1] + linearAngle) + linearStrength) / (color[1] * (shoulder * color[1] + linearAngle) + toeStrength) - toeNumerator / toeDenominator) * whiteScale),
    Math.max(0.0, ((color[2] * (shoulder * color[2] + linearAngle) + linearStrength) / (color[2] * (shoulder * color[2] + linearAngle) + toeStrength) - toeNumerator / toeDenominator) * whiteScale),
  ];
}

export function applyColorGrading(
  color: readonly [number, number, number],
  config: ColorGradingConfig
): readonly [number, number, number] {
  let r = color[0];
  let g = color[1];
  let b = color[2];

  r = Math.pow(r, config.gamma);
  g = Math.pow(g, config.gamma);
  b = Math.pow(b, config.gamma);

  const temp = config.temperature;
  const tint = config.tint;

  if (temp !== 0.0) {
    const tempFactor = temp * 0.01;
    r *= 1.0 + tempFactor;
    b *= 1.0 - tempFactor;
  }

  if (tint !== 0.0) {
    const tintFactor = tint * 0.01;
    g *= 1.0 + tintFactor;
  }

  r = (r - 0.5) * config.contrast + 0.5;
  g = (g - 0.5) * config.contrast + 0.5;
  b = (b - 0.5) * config.contrast + 0.5;

  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  r = luminance + (r - luminance) * config.saturation;
  g = luminance + (g - luminance) * config.saturation;
  b = luminance + (b - luminance) * config.saturation;

  r = r * config.gain[0] + config.lift[0];
  g = g * config.gain[1] + config.lift[1];
  b = b * config.gain[2] + config.lift[2];

  r = Math.pow(r, 1.0 / config.gamma);
  g = Math.pow(g, 1.0 / config.gamma);
  b = Math.pow(b, 1.0 / config.gamma);

  return [r, g, b];
}

export function generateHaltonSequence(index: number, base: number): number {
  let result = 0.0;
  let f = 1.0 / base;
  let i = index;

  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f /= base;
  }

  return result;
}

export function generatePoissonDiskSamples(count: number): Float32Array {
  const samples = new Float32Array(count * 2);
  const maxAttempts = 30;
  const minDist = 0.1;

  const active: number[] = [];
  const points: [number, number][] = [];

  points.push([0.5, 0.5]);
  active.push(0);

  while (active.length > 0 && points.length < count) {
    const idx = active[Math.floor(Math.random() * active.length)];
    const center = points[idx];
    let found = false;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = minDist + Math.random() * minDist;
      const x = center[0] + Math.cos(angle) * radius;
      const y = center[1] + Math.sin(angle) * radius;

      if (x >= 0.0 && x <= 1.0 && y >= 0.0 && y <= 1.0) {
        let valid = true;
        for (const p of points) {
          const dx = p[0] - x;
          const dy = p[1] - y;
          if (dx * dx + dy * dy < minDist * minDist) {
            valid = false;
            break;
          }
        }

        if (valid) {
          points.push([x, y]);
          active.push(points.length - 1);
          found = true;
          break;
        }
      }
    }

    if (!found) {
      const removeIdx = active.indexOf(idx);
      if (removeIdx !== -1) {
        active.splice(removeIdx, 1);
      }
    }
  }

  for (let i = 0; i < points.length; i++) {
    samples[i * 2] = points[i][0] * 2.0 - 1.0;
    samples[i * 2 + 1] = points[i][1] * 2.0 - 1.0;
  }

  return samples;
}

export function generateBlueNoiseTexture(width: number, height: number): Uint8Array {
  const data = new Uint8Array(width * height * 4);
  const samples = generatePoissonDiskSamples(width * height / 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const sampleIdx = (y * width + x) % (samples.length / 2);
      const s = samples[sampleIdx * 2];
      const t = samples[sampleIdx * 2 + 1];

      const val = Math.floor(((s + 1.0) * 0.5) * 255);
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  return data;
}

export interface HaltonSample {
  readonly index: number;
  readonly base: number;
  readonly value: number;
}

export function generateHaltonSample(index: number, base: number): HaltonSample {
  return {
    index,
    base,
    value: generateHaltonSequence(index, base),
  };
}

export interface PostProcessPass {
  readonly name: string;
  readonly enabled: boolean;
  readonly config: unknown;
  readonly inputTexture: string;
  readonly outputTexture: string;
}

export function createDefaultAmbientOcclusionConfig(): AmbientOcclusionConfig {
  return { ...DEFAULT_AMBIENT_OCCLUSION_CONFIG };
}

export function createDefaultMotionBlurConfig(): MotionBlurConfig {
  return { ...DEFAULT_MOTION_BLUR_CONFIG };
}

export function createDefaultDepthOfFieldConfig(): DepthOfFieldConfig {
  return { ...DEFAULT_DEPTH_OF_FIELD_CONFIG };
}

export function createDefaultBloomConfig(): BloomConfig {
  return { ...DEFAULT_BLOOM_CONFIG };
}

export function createDefaultToneMappingConfig(): ToneMappingConfig {
  return { ...DEFAULT_TONE_MAPPING_CONFIG };
}

export function createDefaultColorGradingConfig(): ColorGradingConfig {
  return { ...DEFAULT_COLOR_GRADING_CONFIG };
}

export function createDefaultChromaticAberrationConfig(): ChromaticAberrationConfig {
  return { ...DEFAULT_CHROMATIC_ABERRATION_CONFIG };
}

export function createDefaultFilmGrainConfig(): FilmGrainConfig {
  return { ...DEFAULT_FILM_GRAIN_CONFIG };
}

export { generatePoissonDiskSamples as generatePoissonDisk };
export { generateBlueNoiseTexture as generateBlueNoise };

export interface PostProcessStats {
  readonly bloomPasses: number;
  readonly toneMappingPasses: number;
  readonly colorGradingPasses: number;
  readonly depthOfFieldPasses: number;
  readonly motionBlurPasses: number;
  readonly ambientOcclusionPasses: number;
  readonly chromaticAberrationPasses: number;
  readonly filmGrainPasses: number;
  readonly totalPasses: number;
  readonly estimatedGpuTimeMs: number;
}

export function calculatePostProcessStats(config: PostProcessConfig): PostProcessStats {
  let passes = 0;
  let gpuTime = 0.0;

  const bloomPasses = config.enableBloom ? DEFAULT_BLOOM_CONFIG.iterations + 2 : 0;
  const tonePasses = config.enableToneMapping ? 1 : 0;
  const colorPasses = config.enableColorGrading ? 1 : 0;
  const dofPasses = config.enableDepthOfField ? 2 : 0;
  const mbPasses = config.enableMotionBlur ? 1 : 0;
  const aoPasses = config.enableAmbientOcclusion ? (DEFAULT_AMBIENT_OCCLUSION_CONFIG.denoise ? 2 : 1) : 0;
  const caPasses = config.enableChromaticAberration ? 1 : 0;
  const fgPasses = config.enableFilmGrain ? 1 : 0;

  passes = bloomPasses + tonePasses + colorPasses + dofPasses + mbPasses + aoPasses + caPasses + fgPasses;

  gpuTime = bloomPasses * 0.3 + tonePasses * 0.1 + colorPasses * 0.1 + dofPasses * 0.5 + mbPasses * 0.2 + aoPasses * 0.8 + caPasses * 0.1 + fgPasses * 0.1;

  return {
    bloomPasses,
    toneMappingPasses: tonePasses,
    colorGradingPasses: colorPasses,
    depthOfFieldPasses: dofPasses,
    motionBlurPasses: mbPasses,
    ambientOcclusionPasses: aoPasses,
    chromaticAberrationPasses: caPasses,
    filmGrainPasses: fgPasses,
    totalPasses: passes,
    estimatedGpuTimeMs: gpuTime,
  };
}
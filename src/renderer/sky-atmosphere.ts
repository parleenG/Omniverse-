/**
 * Realistic sky/atmosphere rendering with Rayleigh + Mie scattering,
 * sun position, time-of-day, volumetric cloud rendering.
 */

export interface AtmosphereConfig {
  readonly planetRadius: number;
  readonly atmosphereRadius: number;
  readonly rayleighScattering: readonly [number, number, number];
  readonly mieScattering: readonly [number, number, number];
  readonly rayleighScaleHeight: number;
  readonly mieScaleHeight: number;
  readonly mieAnisotropy: number;
  readonly groundAlbedo: readonly [number, number, number];
  readonly maxSunZenithAngle: number;
}

export const DEFAULT_ATMOSPHERE_CONFIG: AtmosphereConfig = {
  planetRadius: 6371000.0,
  atmosphereRadius: 6471000.0,
  rayleighScattering: [0.0058, 0.0135, 0.0331],
  mieScattering: [0.003996, 0.003996, 0.003996],
  rayleighScaleHeight: 8000.0,
  mieScaleHeight: 1200.0,
  mieAnisotropy: 0.8,
  groundAlbedo: [0.3, 0.3, 0.3],
  maxSunZenithAngle: 1.57,
};

export interface SkyUniforms {
  readonly planetRadius: number;
  readonly atmosphereRadius: number;
  readonly rayleighScattering: readonly [number, number, number];
  readonly mieScattering: readonly [number, number, number];
  readonly rayleighScaleHeight: number;
  readonly mieScaleHeight: number;
  readonly mieAnisotropy: number;
  readonly groundAlbedo: readonly [number, number, number];
  readonly sunDirection: readonly [number, number, number];
  readonly sunIntensity: number;
  readonly sunAngularRadius: number;
  readonly exposure: number;
  readonly viewMatrix: Float32Array;
  readonly projMatrix: Float32Array;
  readonly cameraPosition: readonly [number, number, number];
}

export interface SunPosition {
  readonly azimuth: number;
  readonly zenith: number;
  readonly direction: readonly [number, number, number];
}

export interface TimeOfDayConfig {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly dayOfYear: number;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezoneOffset: number;
}

export const DEFAULT_TIME_CONFIG: TimeOfDayConfig = {
  hour: 12,
  minute: 0,
  second: 0,
  dayOfYear: 172,
  latitude: 40.0,
  longitude: -74.0,
  timezoneOffset: -5,
};

export interface CloudConfig {
  readonly enabled: boolean;
  readonly coverage: number;
  readonly density: number;
  readonly detailScale: number;
  readonly windSpeed: number;
  readonly windDirection: readonly [number, number];
  readonly cloudBaseHeight: number;
  readonly cloudLayerHeight: number;
  readonly shadowDarkness: number;
  readonly silverLining: number;
}

export const DEFAULT_CLOUD_CONFIG: CloudConfig = {
  enabled: true,
  coverage: 0.5,
  density: 0.5,
  detailScale: 1.0,
  windSpeed: 5.0,
  windDirection: [1.0, 0.0],
  cloudBaseHeight: 2000.0,
  cloudLayerHeight: 3000.0,
  shadowDarkness: 0.6,
  silverLining: 1.2,
};

export interface CloudUniforms {
  readonly enabled: number;
  readonly coverage: number;
  readonly density: number;
  readonly detailScale: number;
  readonly windSpeed: number;
  readonly windDirection: readonly [number, number];
  readonly cloudBaseHeight: number;
  readonly cloudLayerHeight: number;
  readonly shadowDarkness: number;
  readonly silverLining: number;
  readonly time: number;
  readonly sunDirection: readonly [number, number, number];
  readonly noiseTextureSize: readonly [number, number];
  readonly weatherMapSize: readonly [number, number];
}

export function computeSunPosition(config: TimeOfDayConfig): SunPosition {
  const { hour, minute, second, dayOfYear, latitude, longitude, timezoneOffset } = config;

  const decimalHour = hour + minute / 60.0 + second / 3600.0 + timezoneOffset;
  const solarTime = decimalHour + longitude / 15.0;

  const declination = -23.44 * Math.cos(2.0 * Math.PI * (dayOfYear + 10.0) / 365.0) * Math.PI / 180.0;
  const latRad = latitude * Math.PI / 180.0;

  const hourAngle = (solarTime - 12.0) * 15.0 * Math.PI / 180.0;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinDec = Math.sin(declination);
  const cosDec = Math.cos(declination);
  const cosHour = Math.cos(hourAngle);
  const sinHour = Math.sin(hourAngle);

  const sinZenith = sinLat * sinDec + cosLat * cosDec * cosHour;
  const zenith = Math.asin(Math.max(-1.0, Math.min(1.0, sinZenith)));

  let azimuth = Math.atan2(sinHour, cosHour * sinLat - Math.tan(declination) * cosLat);
  if (azimuth < 0) azimuth += 2.0 * Math.PI;

  const x = Math.cos(zenith) * Math.sin(azimuth);
  const y = Math.sin(zenith);
  const z = Math.cos(zenith) * Math.cos(azimuth);

  return {
    azimuth,
    zenith,
    direction: [x, y, z] as const,
  };
}

export function createSkyUniforms(
  atmosphereConfig: AtmosphereConfig,
  sunPosition: SunPosition,
  sunIntensity: number,
  sunAngularRadius: number,
  exposure: number,
  viewMatrix: Float32Array,
  projMatrix: Float32Array,
  cameraPosition: readonly [number, number, number]
): SkyUniforms {
  return {
    planetRadius: atmosphereConfig.planetRadius,
    atmosphereRadius: atmosphereConfig.atmosphereRadius,
    rayleighScattering: atmosphereConfig.rayleighScattering,
    mieScattering: atmosphereConfig.mieScattering,
    rayleighScaleHeight: atmosphereConfig.rayleighScaleHeight,
    mieScaleHeight: atmosphereConfig.mieScaleHeight,
    mieAnisotropy: atmosphereConfig.mieAnisotropy,
    groundAlbedo: atmosphereConfig.groundAlbedo,
    sunDirection: sunPosition.direction,
    sunIntensity,
    sunAngularRadius,
    exposure,
    viewMatrix,
    projMatrix,
    cameraPosition,
  };
}

export function createCloudUniforms(
  cloudConfig: CloudConfig,
  time: number,
  sunDirection: readonly [number, number, number],
  noiseTextureSize: readonly [number, number] = [512, 512],
  weatherMapSize: readonly [number, number] = [256, 256]
): CloudUniforms {
  return {
    enabled: cloudConfig.enabled ? 1 : 0,
    coverage: cloudConfig.coverage,
    density: cloudConfig.density,
    detailScale: cloudConfig.detailScale,
    windSpeed: cloudConfig.windSpeed,
    windDirection: cloudConfig.windDirection,
    cloudBaseHeight: cloudConfig.cloudBaseHeight,
    cloudLayerHeight: cloudConfig.cloudLayerHeight,
    shadowDarkness: cloudConfig.shadowDarkness,
    silverLining: cloudConfig.silverLining,
    time,
    sunDirection,
    noiseTextureSize,
    weatherMapSize,
  };
}

export function generateWorleyNoise3D(width: number, height: number, depth: number, seed: number): Uint8Array {
  const data = new Uint8Array(width * height * depth);
  const random = createSeededRandom(seed);

  const points: [number, number, number][] = [];
  const pointCount = Math.max(8, Math.floor((width * height * depth) / 10000));

  for (let i = 0; i < pointCount; i++) {
    points.push([
      random() * width,
      random() * height,
      random() * depth,
    ]);
  }

  for (let z = 0; z < depth; z++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let minDist = Infinity;

        for (const point of points) {
          const dx = x - point[0];
          const dy = y - point[1];
          const dz = z - point[2];
          const dist = dx * dx + dy * dy + dz * dz;
          if (dist < minDist) minDist = dist;
        }

        const value = Math.min(255, Math.floor(Math.sqrt(minDist) * 2));
        data[z * width * height + y * width + x] = value;
      }
    }
  }

  return data;
}

export function generateFractalBrownianMotion(
  width: number,
  height: number,
  octaves: number,
  persistence: number,
  lacunarity: number,
  seed: number
): Float32Array {
  const data = new Float32Array(width * height);
  const random = createSeededRandom(seed);

  const permutations = new Array(512);
  for (let i = 0; i < 256; i++) {
    permutations[i] = i;
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [permutations[i], permutations[j]] = [permutations[j], permutations[i]];
  }
  for (let i = 0; i < 256; i++) {
    permutations[i + 256] = permutations[i];
  }

  function noise2D(x: number, y: number): number {
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);

    const u = fade(xf);
    const v = fade(yf);

    const aa = permutations[permutations[xi] + yi];
    const ab = permutations[permutations[xi] + yi + 1];
    const ba = permutations[permutations[xi + 1] + yi];
    const bb = permutations[permutations[xi + 1] + yi + 1];

    const gradAA = getGradient(aa);
    const gradAB = getGradient(ab);
    const gradBA = getGradient(ba);
    const gradBB = getGradient(bb);

    const x1 = lerp(gradAA[0] * xf + gradAA[1] * yf, gradBA[0] * (xf - 1) + gradBA[1] * yf, u);
    const x2 = lerp(gradAB[0] * xf + gradAB[1] * (yf - 1), gradBB[0] * (xf - 1) + gradBB[1] * (yf - 1), u);

    return lerp(x1, x2, v);
  }

  function fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  function lerp(a: number, b: number, t: number): number {
    return a + t * (b - a);
  }

  function getGradient(hash: number): [number, number] {
    const h = hash & 7;
    const u = h < 4 ? 1.0 : -1.0;
    const v = h < 4 ? (h === 1 || h === 2 ? 1.0 : -1.0) : (h === 5 || h === 6 ? 1.0 : -1.0);
    return [u, v];
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let amplitude = 1.0;
      let frequency = 1.0;
      let value = 0.0;
      let maxValue = 0.0;

      for (let o = 0; o < octaves; o++) {
        value += amplitude * noise2D(x * frequency / width, y * frequency / height);
        maxValue += amplitude;
        amplitude *= persistence;
        frequency *= lacunarity;
      }

      data[y * width + x] = value / maxValue;
    }
  }

  return data;
}

function createSeededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function computeAtmosphereTransmittance(
  config: AtmosphereConfig,
  viewRay: readonly [number, number, number],
  cameraPos: readonly [number, number, number],
  sampleCount: number = 32
): number {
  let transmittance = 1.0;
  const stepSize = (config.atmosphereRadius - config.planetRadius) / sampleCount;

  for (let i = 0; i < sampleCount; i++) {
    const t = (i + 0.5) * stepSize;
    const samplePos = [
      cameraPos[0] + viewRay[0] * t,
      cameraPos[1] + viewRay[1] * t,
      cameraPos[2] + viewRay[2] * t,
    ];

    const altitude = Math.sqrt(samplePos[0] * samplePos[0] + samplePos[1] * samplePos[1] + samplePos[2] * samplePos[2]) - config.planetRadius;

    if (altitude <= 0) break;

    const rayleighDensity = Math.exp(-altitude / config.rayleighScaleHeight);
    const mieDensity = Math.exp(-altitude / config.mieScaleHeight);

    const extinction = rayleighDensity * (config.rayleighScattering[0] + config.rayleighScattering[1] + config.rayleighScattering[2]) / 3.0
      + mieDensity * (config.mieScattering[0] + config.mieScattering[1] + config.mieScattering[2]) / 3.0;

    transmittance *= Math.exp(-extinction * stepSize);
  }

  return transmittance;
}

export interface AtmosphereStats {
  readonly vertexCount: number;
  readonly indexCount: number;
  readonly textureMemory: number;
  readonly uniformBufferSize: number;
}

export function calculateAtmosphereStats(config: AtmosphereConfig, cloudConfig: CloudConfig): AtmosphereStats {
  const skyDomeVertices = 64 * 32;
  const skyDomeIndices = (64 - 1) * (32 - 1) * 6;

  const cloudTextureSize = 256 * 256 * 4 * 4;
  const weatherMapSize = 256 * 256 * 4;
  const noiseTextureSize = 512 * 512 * 4;

  return {
    vertexCount: skyDomeVertices,
    indexCount: skyDomeIndices,
    textureMemory: cloudTextureSize + weatherMapSize + noiseTextureSize,
    uniformBufferSize: 512,
  };
}

export function computeSunDirection(config: TimeOfDayConfig): SunPosition {
  return computeSunPosition(config);
}

export { generateFractalBrownianMotion as generatePerlinFBM };

export function createDefaultTimeOfDayConfig(): TimeOfDayConfig {
  return { ...DEFAULT_TIME_CONFIG };
}

export function createDefaultCloudConfig(): CloudConfig {
  return { ...DEFAULT_CLOUD_CONFIG };
}
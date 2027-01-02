/**
 * Realistic water rendering with reflections, refractions, foam, and wave simulation.
 */

export interface WaterConfig {
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly maxWaves: number;
  readonly foamThreshold: number;
  readonly foamMaxDistance: number;
  readonly refractionDistortion: number;
  readonly fresnelPower: number;
  readonly fresnelBias: number;
  readonly deepColor: readonly [number, number, number];
  readonly shallowColor: readonly [number, number, number];
  readonly foamColor: readonly [number, number, number];
  readonly specularIntensity: number;
  readonly normalMapScale: number;
  readonly flowSpeed: number;
}

export const DEFAULT_WATER_CONFIG: WaterConfig = {
  width: 1920,
  height: 1080,
  tileSize: 64,
  maxWaves: 4,
  foamThreshold: 0.6,
  foamMaxDistance: 50.0,
  refractionDistortion: 0.1,
  fresnelPower: 5.0,
  fresnelBias: 0.02,
  deepColor: [0.0, 0.1, 0.3],
  shallowColor: [0.1, 0.4, 0.6],
  foamColor: [1.0, 1.0, 1.0],
  specularIntensity: 1.0,
  normalMapScale: 0.02,
  flowSpeed: 1.0,
};

export interface WaterWave {
  readonly amplitude: number;
  readonly wavelength: number;
  readonly direction: readonly [number, number];
  readonly speed: number;
  readonly phase: number;
}

export interface WaterUniforms {
  readonly tileSize: number;
  readonly maxWaves: number;
  readonly foamThreshold: number;
  readonly foamMaxDistance: number;
  readonly refractionDistortion: number;
  readonly fresnelPower: number;
  readonly fresnelBias: number;
  readonly deepColor: readonly [number, number, number];
  readonly shallowColor: readonly [number, number, number];
  readonly foamColor: readonly [number, number, number];
  readonly specularIntensity: number;
  readonly normalMapScale: number;
  readonly flowSpeed: number;
  readonly time: number;
  readonly cameraPosition: readonly [number, number, number];
  readonly sunDirection: readonly [number, number, number];
  readonly sunColor: readonly [number, number, number];
  readonly viewMatrix: Float32Array;
  readonly projMatrix: Float32Array;
  readonly reflectionMatrix: Float32Array;
  readonly refractionMatrix: Float32Array;
}

export interface WaveSimulationConfig {
  readonly gridSize: number;
  readonly gridResolution: number;
  readonly timeStep: number;
  readonly gravity: number;
  readonly damping: number;
  readonly windDirection: readonly [number, number];
  readonly windSpeed: number;
  readonly choppiness: number;
}

export const DEFAULT_WAVE_SIM_CONFIG: WaveSimulationConfig = {
  gridSize: 256.0,
  gridResolution: 128,
  timeStep: 1.0 / 60.0,
  gravity: 9.81,
  damping: 0.01,
  windDirection: [1.0, 0.0],
  windSpeed: 10.0,
  choppiness: 1.5,
};

export interface FoamConfig {
  readonly enabled: boolean;
  readonly textureScale: number;
  readonly textureScrollSpeed: number;
  readonly threshold: number;
  readonly maxDistance: number;
  readonly intensity: number;
  readonly lifetime: number;
  readonly spreadRate: number;
}

export const DEFAULT_FOAM_CONFIG: FoamConfig = {
  enabled: true,
  textureScale: 0.1,
  textureScrollSpeed: 0.5,
  threshold: 0.6,
  maxDistance: 50.0,
  intensity: 1.0,
  lifetime: 2.0,
  spreadRate: 0.5,
};

export interface CausticsConfig {
  readonly enabled: boolean;
  readonly intensity: number;
  readonly scale: number;
  readonly speed: number;
  readonly frames: number;
  readonly frameDuration: number;
}

export const DEFAULT_CAUSTICS_CONFIG: CausticsConfig = {
  enabled: true,
  intensity: 0.5,
  scale: 1.0,
  speed: 0.1,
  frames: 32,
  frameDuration: 1.0 / 30.0,
};

export function createWaterWaves(count: number, seed: number = 12345): readonly WaterWave[] {
  const random = createSeededRandom(seed);
  const waves: WaterWave[] = [];

  for (let i = 0; i < count; i++) {
    const amplitude = 0.1 + random() * 0.5;
    const wavelength = 2.0 + random() * 20.0;
    const angle = random() * Math.PI * 2;
    const direction = [Math.cos(angle), Math.sin(angle)] as const;
    const speed = 0.5 + random() * 2.0;
    const phase = random() * Math.PI * 2;

    waves.push({
      amplitude,
      wavelength,
      direction,
      speed,
      phase,
    });
  }

  return waves;
}

export function evaluateWaves(
  waves: readonly WaterWave[],
  position: readonly [number, number],
  time: number
): { height: number; normal: readonly [number, number, number]; foam: number } {
  let height = 0.0;
  let normalX = 0.0;
  let normalZ = 0.0;
  let foamAccum = 0.0;

  for (const wave of waves) {
    const k = 2.0 * Math.PI / wave.wavelength;
    const omega = Math.sqrt(9.81 * k);
    const dot = position[0] * wave.direction[0] + position[1] * wave.direction[1];
    const phase = k * dot - omega * wave.speed * time + wave.phase;

    const sinPhase = Math.sin(phase);
    const cosPhase = Math.cos(phase);

    height += wave.amplitude * sinPhase;
    normalX += wave.amplitude * k * wave.direction[0] * cosPhase;
    normalZ += wave.amplitude * k * wave.direction[1] * cosPhase;

    const slope = Math.abs(wave.amplitude * k * cosPhase);
    if (slope > 0.5) {
      foamAccum += Math.min(1.0, slope * 0.5);
    }
  }

  const normal = normalize3([-normalX, 1.0, -normalZ]);

  return {
    height,
    normal,
    foam: Math.min(1.0, foamAccum),
  };
}

export function createWaterUniforms(
  config: WaterConfig,
  waves: readonly WaterWave[],
  time: number,
  cameraPosition: readonly [number, number, number],
  sunDirection: readonly [number, number, number],
  sunColor: readonly [number, number, number],
  viewMatrix: Float32Array,
  projMatrix: Float32Array
): WaterUniforms {
  const reflectionMatrix = createReflectionMatrix(cameraPosition, [0.0, 1.0, 0.0], 0.0);
  const refractionMatrix = createRefractionMatrix(cameraPosition, [0.0, 1.0, 0.0], 0.0);

  return {
    tileSize: config.tileSize,
    maxWaves: Math.min(waves.length, config.maxWaves),
    foamThreshold: config.foamThreshold,
    foamMaxDistance: config.foamMaxDistance,
    refractionDistortion: config.refractionDistortion,
    fresnelPower: config.fresnelPower,
    fresnelBias: config.fresnelBias,
    deepColor: config.deepColor,
    shallowColor: config.shallowColor,
    foamColor: config.foamColor,
    specularIntensity: config.specularIntensity,
    normalMapScale: config.normalMapScale,
    flowSpeed: config.flowSpeed,
    time,
    cameraPosition,
    sunDirection,
    sunColor,
    viewMatrix,
    projMatrix,
    reflectionMatrix,
    refractionMatrix,
  };
}

export function createReflectionMatrix(
  cameraPos: readonly [number, number, number],
  planeNormal: readonly [number, number, number],
  planeD: number
): Float32Array {
  const matrix = new Float32Array(16);

  const nx = planeNormal[0];
  const ny = planeNormal[1];
  const nz = planeNormal[2];

  matrix[0] = 1 - 2 * nx * nx;
  matrix[1] = -2 * nx * ny;
  matrix[2] = -2 * nx * nz;
  matrix[3] = 0;
  matrix[4] = -2 * ny * nx;
  matrix[5] = 1 - 2 * ny * ny;
  matrix[6] = -2 * ny * nz;
  matrix[7] = 0;
  matrix[8] = -2 * nz * nx;
  matrix[9] = -2 * nz * ny;
  matrix[10] = 1 - 2 * nz * nz;
  matrix[11] = 0;
  matrix[12] = -2 * nx * planeD;
  matrix[13] = -2 * ny * planeD;
  matrix[14] = -2 * nz * planeD;
  matrix[15] = 1;

  return matrix;
}

export function createRefractionMatrix(
  cameraPos: readonly [number, number, number],
  planeNormal: readonly [number, number, number],
  planeD: number
): Float32Array {
  return createReflectionMatrix(cameraPos, planeNormal, planeD);
}

export function computeFresnel(nDotV: number, power: number, bias: number): number {
  return bias + (1.0 - bias) * Math.pow(1.0 - nDotV, power);
}

export function computeWaterColor(
  depth: number,
  deepColor: readonly [number, number, number],
  shallowColor: readonly [number, number, number],
  maxDepth: number = 20.0
): readonly [number, number, number] {
  const t = Math.min(depth / maxDepth, 1.0);
  return [
    lerp(deepColor[0], shallowColor[0], t),
    lerp(deepColor[1], shallowColor[1], t),
    lerp(deepColor[2], shallowColor[2], t),
  ];
}

export function computeRefractionOffset(
  viewDir: readonly [number, number, number],
  normal: readonly [number, number, number],
  distortion: number,
  ior: number = 1.33
): readonly [number, number] {
  const nDotV = Math.max(dot3(viewDir, normal), 0.0);
  const fresnel = computeFresnel(nDotV, 5.0, 0.02);

  const refractDir = refract3(viewDir, normal, 1.0 / ior);
  if (refractDir[0] === 0 && refractDir[1] === 0 && refractDir[2] === 0) {
    return [0.0, 0.0];
  }

  return [
    refractDir[0] * distortion * fresnel,
    refractDir[2] * distortion * fresnel,
  ];
}

function refract3(
  incident: readonly [number, number, number],
  normal: readonly [number, number, number],
  eta: number
): readonly [number, number, number] {
  const nDotI = dot3(normal, incident);
  const k = 1.0 - eta * eta * (1.0 - nDotI * nDotI);

  if (k < 0.0) {
    return [0.0, 0.0, 0.0];
  }

  return [
    eta * incident[0] - (eta * nDotI + Math.sqrt(k)) * normal[0],
    eta * incident[1] - (eta * nDotI + Math.sqrt(k)) * normal[1],
    eta * incident[2] - (eta * nDotI + Math.sqrt(k)) * normal[2],
  ];
}

export function simulateWaveGrid(
  config: WaveSimulationConfig,
  heightField: Float32Array,
  velocityField: Float32Array,
  deltaTime: number
): { newHeight: Float32Array; newVelocity: Float32Array } {
  const { gridSize, gridResolution, gravity, damping, timeStep } = config;
  const cellSize = gridSize / gridResolution;
  const newHeight = new Float32Array(heightField);
  const newVelocity = new Float32Array(velocityField);

  const windForce = [
    config.windDirection[0] * config.windSpeed * 0.01,
    config.windDirection[1] * config.windSpeed * 0.01,
  ];

  for (let y = 1; y < gridResolution - 1; y++) {
    for (let x = 1; x < gridResolution - 1; x++) {
      const idx = y * gridResolution + x;

      const h = heightField[idx];
      const hLeft = heightField[y * gridResolution + (x - 1)];
      const hRight = heightField[y * gridResolution + (x + 1)];
      const hUp = heightField[(y - 1) * gridResolution + x];
      const hDown = heightField[(y + 1) * gridResolution + x];

      const laplacian = (hLeft + hRight + hUp + hDown - 4.0 * h) / (cellSize * cellSize);

      const vx = velocityField[idx * 2];
      const vy = velocityField[idx * 2 + 1];

      newVelocity[idx * 2] = vx + (gravity * (hRight - hLeft) * 0.5 / cellSize - damping * vx + windForce[0]) * timeStep;
      newVelocity[idx * 2 + 1] = vy + (gravity * (hUp - hDown) * 0.5 / cellSize - damping * vy + windForce[1]) * timeStep;

      newHeight[idx] = h + (newVelocity[idx * 2] * (hRight - hLeft) * 0.5 / cellSize +
                           newVelocity[idx * 2 + 1] * (hUp - hDown) * 0.5 / cellSize) * timeStep;
    }
  }

  return { newHeight, newVelocity };
}

export function generateCausticsTexture(
  config: CausticsConfig,
  frame: number,
  width: number,
  height: number
): Uint8Array {
  const data = new Uint8Array(width * height * 4);
  const time = frame * config.frameDuration * config.speed;
  const scale = config.scale;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x / width - 0.5) * scale;
      const v = (y / height - 0.5) * scale;

      let value = 0.0;
      for (let i = 1; i <= 4; i++) {
        const freq = i * 2.0;
        const amp = 1.0 / i;
        value += amp * Math.sin(freq * (u + time) + freq * v * 0.5) * Math.cos(freq * (v - time * 0.5));
      }

      value = (value + 2.0) / 4.0;
      value = Math.pow(value, 2.0) * config.intensity;

      const val = Math.floor(Math.min(1.0, Math.max(0.0, value)) * 255);
      const idx = (y * width + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  return data;
}

export interface WaterRenderData {
  readonly reflectionMatrix: Float32Array;
  readonly refractionMatrix: Float32Array;
  readonly reflectionTexture: string;
  readonly refractionTexture: string;
  readonly depthTexture: string;
  readonly normalTexture: string;
  readonly foamTexture: string;
  readonly causticsTexture: string;
  readonly waterColor: readonly [number, number, number];
  readonly waterColorShallow: readonly [number, number, number];
  readonly absorptionColor: readonly [number, number, number];
  readonly scatteringColor: readonly [number, number, number];
  readonly surfaceRoughness: number;
  readonly fresnelPower: number;
  readonly foamIntensity: number;
  readonly causticsIntensity: number;
  readonly time: number;
  readonly waveAmplitude: number;
  readonly waveFrequency: number;
  readonly waveDirection: readonly [number, number];
  readonly waveSpeed: number;
}

export { createReflectionMatrix as computeReflectionMatrix };
export { createRefractionMatrix as computeRefractionMatrix };
export { computeRefractionOffset as computeRefractionDirection };

export interface WaterStats {
  readonly vertexCount: number;
  readonly indexCount: number;
  readonly reflectionTextureMemory: number;
  readonly refractionTextureMemory: number;
  readonly normalMapMemory: number;
  readonly foamTextureMemory: number;
  readonly causticsTextureMemory: number;
  readonly waveCount: number;
}

export function calculateWaterStats(config: WaterConfig, waveCount: number): WaterStats {
  const waterTilesX = Math.ceil(config.width / config.tileSize);
  const waterTilesY = Math.ceil(config.height / config.tileSize);
  const vertexCount = (waterTilesX + 1) * (waterTilesY + 1) * 4;
  const indexCount = waterTilesX * waterTilesY * 6;

  const reflectionSize = 1024 * 1024 * 4;
  const refractionSize = 1024 * 1024 * 4;
  const normalMapSize = 1024 * 1024 * 4;
  const foamSize = 512 * 512 * 4;
  const causticsSize = 512 * 512 * 4 * 32;

  return {
    vertexCount,
    indexCount,
    reflectionTextureMemory: reflectionSize,
    refractionTextureMemory: refractionSize,
    normalMapMemory: normalMapSize,
    foamTextureMemory: foamSize,
    causticsTextureMemory: causticsSize,
    waveCount,
  };
}

function createSeededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function normalize3(v: readonly [number, number, number]): readonly [number, number, number] {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (len === 0) return [0.0, 1.0, 0.0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

function dot3(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
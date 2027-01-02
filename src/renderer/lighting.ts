/**
 * Realistic lighting system: directional sun, point lights, spot lights, area lights,
 * shadow maps, contact shadows, cascade shadow maps.
 */

export type LightType = 'DIRECTIONAL' | 'POINT' | 'SPOT' | 'AREA';

export interface LightBase {
  readonly id: string;
  readonly name: string;
  readonly type: LightType;
  readonly color: readonly [number, number, number];
  readonly intensity: number;
  readonly enabled: boolean;
  readonly castShadows: boolean;
  readonly shadowBias: number;
  readonly shadowNormalBias: number;
}

export interface DirectionalLight extends LightBase {
  readonly type: 'DIRECTIONAL';
  readonly direction: readonly [number, number, number];
  readonly cascadeCount: number;
  readonly cascadeSplits: readonly number[];
  readonly cascadeFarPlanes: readonly number[];
}

export interface PointLight extends LightBase {
  readonly type: 'POINT';
  readonly position: readonly [number, number, number];
  readonly range: number;
  readonly constantAttenuation: number;
  readonly linearAttenuation: number;
  readonly quadraticAttenuation: number;
}

export interface SpotLight extends LightBase {
  readonly type: 'SPOT';
  readonly position: readonly [number, number, number];
  readonly direction: readonly [number, number, number];
  readonly range: number;
  readonly innerConeAngle: number;
  readonly outerConeAngle: number;
  readonly constantAttenuation: number;
  readonly linearAttenuation: number;
  readonly quadraticAttenuation: number;
}

export interface AreaLight extends LightBase {
  readonly type: 'AREA';
  readonly position: readonly [number, number, number];
  readonly direction: readonly [number, number, number];
  readonly up: readonly [number, number, number];
  readonly width: number;
  readonly height: number;
  readonly twoSided: boolean;
}

export type Light = DirectionalLight | PointLight | SpotLight | AreaLight;

export interface ShadowMapConfig {
  readonly width: number;
  readonly height: number;
  readonly format: 'DEPTH24' | 'DEPTH32F' | 'RGBA8';
  readonly filter: 'NEAREST' | 'LINEAR' | 'PCF' | 'PCSS';
  readonly samples: number;
}

export const DEFAULT_SHADOW_MAP_CONFIG: ShadowMapConfig = {
  width: 2048,
  height: 2048,
  format: 'DEPTH24',
  filter: 'PCF',
  samples: 16,
};

export interface CascadeShadowConfig {
  readonly cascadeCount: number;
  readonly splits: readonly number[];
  readonly farPlanes: readonly number[];
  readonly fadeDistance: number;
  readonly borderFade: number;
}

export const DEFAULT_CASCADE_CONFIG: CascadeShadowConfig = {
  cascadeCount: 4,
  splits: [0.03, 0.1, 0.3, 1.0],
  farPlanes: [50.0, 150.0, 500.0, 2000.0],
  fadeDistance: 10.0,
  borderFade: 0.05,
};

export interface ContactShadowConfig {
  readonly enabled: boolean;
  readonly samples: number;
  readonly stride: number;
  readonly bias: number;
  readonly thickness: number;
}

export const DEFAULT_CONTACT_SHADOW_CONFIG: ContactShadowConfig = {
  enabled: true,
  samples: 8,
  stride: 2,
  bias: 0.001,
  thickness: 0.01,
};

export interface LightUniforms {
  readonly type: number;
  readonly color: readonly [number, number, number];
  readonly intensity: number;
  readonly position: readonly [number, number, number];
  readonly direction: readonly [number, number, number];
  readonly range: number;
  readonly innerConeAngle: number;
  readonly outerConeAngle: number;
  readonly constantAttenuation: number;
  readonly linearAttenuation: number;
  readonly quadraticAttenuation: number;
  readonly castShadows: number;
  readonly shadowBias: number;
  readonly shadowNormalBias: number;
  readonly shadowMapIndex: number;
  readonly width: number;
  readonly height: number;
  readonly up: readonly [number, number, number];
  readonly twoSided: number;
}

export interface LightingStats {
  readonly directionalLightCount: number;
  readonly pointLightCount: number;
  readonly spotLightCount: number;
  readonly areaLightCount: number;
  readonly shadowCastingLights: number;
  readonly totalShadowMapMemory: number;
}

export function createDirectionalLight(
  id: string,
  name: string,
  direction: readonly [number, number, number],
  color: readonly [number, number, number],
  intensity: number
): DirectionalLight {
  return {
    id,
    name,
    type: 'DIRECTIONAL',
    direction: normalize3(direction),
    color,
    intensity,
    enabled: true,
    castShadows: true,
    shadowBias: 0.005,
    shadowNormalBias: 0.002,
    cascadeCount: 4,
    cascadeSplits: [0.03, 0.1, 0.3, 1.0],
    cascadeFarPlanes: [50.0, 150.0, 500.0, 2000.0],
  };
}

export function createPointLight(
  id: string,
  name: string,
  position: readonly [number, number, number],
  color: readonly [number, number, number],
  intensity: number,
  range: number
): PointLight {
  return {
    id,
    name,
    type: 'POINT',
    position,
    color,
    intensity,
    enabled: true,
    castShadows: false,
    shadowBias: 0.005,
    shadowNormalBias: 0.002,
    range,
    constantAttenuation: 1.0,
    linearAttenuation: 0.045,
    quadraticAttenuation: 0.0075,
  };
}

export function createSpotLight(
  id: string,
  name: string,
  position: readonly [number, number, number],
  direction: readonly [number, number, number],
  color: readonly [number, number, number],
  intensity: number,
  range: number,
  innerAngle: number,
  outerAngle: number
): SpotLight {
  return {
    id,
    name,
    type: 'SPOT',
    position,
    direction: normalize3(direction),
    color,
    intensity,
    enabled: true,
    castShadows: true,
    shadowBias: 0.005,
    shadowNormalBias: 0.002,
    range,
    innerConeAngle: innerAngle,
    outerConeAngle: outerAngle,
    constantAttenuation: 1.0,
    linearAttenuation: 0.045,
    quadraticAttenuation: 0.0075,
  };
}

export function createAreaLight(
  id: string,
  name: string,
  position: readonly [number, number, number],
  direction: readonly [number, number, number],
  up: readonly [number, number, number],
  color: readonly [number, number, number],
  intensity: number,
  width: number,
  height: number
): AreaLight {
  return {
    id,
    name,
    type: 'AREA',
    position,
    direction: normalize3(direction),
    up: normalize3(up),
    color,
    intensity,
    enabled: true,
    castShadows: false,
    shadowBias: 0.005,
    shadowNormalBias: 0.002,
    width,
    height,
    twoSided: false,
  };
}

export function lightToUniforms(light: Light, shadowMapIndex: number = -1): LightUniforms {
  const base = {
    type: lightTypeToNumber(light.type),
    color: light.color,
    intensity: light.intensity,
    position: [0.0, 0.0, 0.0] as const,
    direction: [0.0, 0.0, -1.0] as const,
    range: 0.0,
    innerConeAngle: 0.0,
    outerConeAngle: 0.0,
    constantAttenuation: 1.0,
    linearAttenuation: 0.0,
    quadraticAttenuation: 0.0,
    castShadows: light.castShadows ? 1 : 0,
    shadowBias: light.shadowBias,
    shadowNormalBias: light.shadowNormalBias,
    shadowMapIndex,
    width: 0.0,
    height: 0.0,
    up: [0.0, 1.0, 0.0] as const,
    twoSided: 0,
  };

  switch (light.type) {
    case 'DIRECTIONAL':
      return {
        ...base,
        direction: light.direction,
      };
    case 'POINT':
      return {
        ...base,
        position: light.position,
        range: light.range,
        constantAttenuation: light.constantAttenuation,
        linearAttenuation: light.linearAttenuation,
        quadraticAttenuation: light.quadraticAttenuation,
      };
    case 'SPOT':
      return {
        ...base,
        position: light.position,
        direction: light.direction,
        range: light.range,
        innerConeAngle: Math.cos(light.innerConeAngle * 0.5),
        outerConeAngle: Math.cos(light.outerConeAngle * 0.5),
        constantAttenuation: light.constantAttenuation,
        linearAttenuation: light.linearAttenuation,
        quadraticAttenuation: light.quadraticAttenuation,
      };
    case 'AREA':
      return {
        ...base,
        position: light.position,
        direction: light.direction,
        up: light.up,
        width: light.width,
        height: light.height,
        twoSided: light.twoSided ? 1 : 0,
      };
    default:
      return base;
  }
}

function lightTypeToNumber(type: LightType): number {
  switch (type) {
    case 'DIRECTIONAL': return 0;
    case 'POINT': return 1;
    case 'SPOT': return 2;
    case 'AREA': return 3;
  }
}

export function computeCascadeSplits(near: number, far: number, cascadeCount: number): readonly number[] {
  const splits: number[] = [];
  for (let i = 1; i <= cascadeCount; i++) {
    const ratio = i / cascadeCount;
    splits.push(ratio);
  }
  return splits;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function computeCascadeFarPlanes(
  near: number,
  far: number,
  cascadeCount: number,
  lambda: number = 0.95
): readonly number[] {
  const planes: number[] = [];
  for (let i = 0; i < cascadeCount; i++) {
    const splitRatio = (i + 1) / cascadeCount;
    const uniformDepth = near + (far - near) * splitRatio;
    const logDepth = near * Math.pow(far / near, splitRatio);
    const depth = lerp(uniformDepth, logDepth, lambda);
    planes.push(depth);
  }
  return planes;
}

export function computeShadowMatrix(
  light: DirectionalLight,
  cameraView: readonly number[],
  cameraProj: readonly number[],
  cascadeIndex: number
): Float32Array {
  const viewMatrix = new Float32Array(16);
  const projMatrix = new Float32Array(16);

  const lightDir = light.direction;
  const up: readonly [number, number, number] = Math.abs(lightDir[1]) > 0.99 ? [0.0, 0.0, 1.0] : [0.0, 1.0, 0.0];

  const right = cross3(up, lightDir);
  normalize3InPlace(right);
  const newUp = cross3(lightDir, right);
  normalize3InPlace(newUp);

  const eye: readonly [number, number, number] = [0.0, 0.0, 0.0];
  const center: readonly [number, number, number] = [-lightDir[0], -lightDir[1], -lightDir[2]];

  lookAt(viewMatrix, eye, center, newUp);

  const farPlane = light.cascadeFarPlanes[cascadeIndex] ?? 2000.0;
  ortho(projMatrix, -farPlane, farPlane, -farPlane, farPlane, 0.1, farPlane * 2.0);

  const matrix = new Float32Array(16);
  multiplyMat4(matrix, projMatrix, viewMatrix);

  return matrix;
}

function cross3(a: readonly [number, number, number], b: readonly [number, number, number]): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize3InPlace(v: [number, number, number]): void {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (len > 0) {
    v[0] /= len;
    v[1] /= len;
    v[2] /= len;
  }
}

function lookAt(out: Float32Array, eye: readonly [number, number, number], center: readonly [number, number, number], up: readonly [number, number, number]): void {
  const f: [number, number, number] = [center[0] - eye[0], center[1] - eye[1], center[2] - eye[2]];
  normalize3InPlace(f);

  const s = cross3(f, up);
  normalize3InPlace(s);

  const u = cross3(s, f);

  out[0] = s[0]; out[1] = u[0]; out[2] = -f[0]; out[3] = 0;
  out[4] = s[1]; out[5] = u[1]; out[6] = -f[1]; out[7] = 0;
  out[8] = s[2]; out[9] = u[2]; out[10] = -f[2]; out[11] = 0;
  out[12] = -dot3(s, eye); out[13] = -dot3(u, eye); out[14] = dot3(f, eye); out[15] = 1;
}

function dot3(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function ortho(out: Float32Array, left: number, right: number, bottom: number, top: number, near: number, far: number): void {
  const lr = 1 / (left - right);
  const bt = 1 / (bottom - top);
  const nf = 1 / (near - far);

  out[0] = -2 * lr; out[1] = 0; out[2] = 0; out[3] = 0;
  out[4] = 0; out[5] = -2 * bt; out[6] = 0; out[7] = 0;
  out[8] = 0; out[9] = 0; out[10] = 2 * nf; out[11] = 0;
  out[12] = (left + right) * lr; out[13] = (top + bottom) * bt; out[14] = (far + near) * nf; out[15] = 1;
}

function multiplyMat4(out: Float32Array, a: Float32Array, b: Float32Array): void {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += a[i * 4 + k] * b[k * 4 + j];
      }
      out[i * 4 + j] = sum;
    }
  }
}

export function computeContactShadow(
  depthBuffer: Float32Array,
  screenPos: readonly [number, number, number],
  config: ContactShadowConfig
): number {
  if (!config.enabled) return 1.0;

  const { samples, stride, bias, thickness } = config;
  let shadow = 1.0;
  let hits = 0;

  for (let i = 0; i < samples; i++) {
    const angle = (i / samples) * Math.PI * 2;
    const offsetX = Math.cos(angle) * stride;
    const offsetY = Math.sin(angle) * stride;

    const sampleX = Math.floor(screenPos[0] + offsetX);
    const sampleY = Math.floor(screenPos[1] + offsetY);

    if (sampleX >= 0 && sampleX < 1920 && sampleY >= 0 && sampleY < 1080) {
      const sampleDepth = depthBuffer[sampleY * 1920 + sampleX];
      if (sampleDepth < screenPos[2] - bias) {
        hits++;
      }
    }
  }

  shadow = 1.0 - (hits / samples) * thickness;
  return Math.max(0.0, Math.min(1.0, shadow));
}

export function calculateLightingStats(lights: readonly Light[]): LightingStats {
  let directionalCount = 0;
  let pointCount = 0;
  let spotCount = 0;
  let areaCount = 0;
  let shadowCasting = 0;
  let shadowMemory = 0;

  for (const light of lights) {
    if (!light.enabled) continue;

    switch (light.type) {
      case 'DIRECTIONAL': directionalCount++; break;
      case 'POINT': pointCount++; break;
      case 'SPOT': spotCount++; break;
      case 'AREA': areaCount++; break;
    }

    if (light.castShadows) {
      shadowCasting++;
      shadowMemory += DEFAULT_SHADOW_MAP_CONFIG.width * DEFAULT_SHADOW_MAP_CONFIG.height * 4;
    }
  }

  return {
    directionalLightCount: directionalCount,
    pointLightCount: pointCount,
    spotLightCount: spotCount,
    areaLightCount: areaCount,
    shadowCastingLights: shadowCasting,
    totalShadowMapMemory: shadowMemory,
  };
}

function normalize3(v: readonly [number, number, number]): readonly [number, number, number] {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (len === 0) return [0.0, 0.0, 0.0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

export { createDirectionalLight as createDefaultDirectionalLight };
export { computeContactShadow as computeContactShadowUV };
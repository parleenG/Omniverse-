/**
 * Physically Based Rendering material system for hyper-realistic visuals.
 * Supports metallic/roughness workflow, IBL, environment maps, BRDF LUT.
 */

export interface PBRMaterial {
  readonly id: string;
  readonly name: string;
  readonly baseColor: readonly [number, number, number];
  readonly metallic: number;
  readonly roughness: number;
  readonly ao: number;
  readonly emissive: readonly [number, number, number];
  readonly normalScale: number;
  readonly alphaMode: 'OPAQUE' | 'MASK' | 'BLEND';
  readonly alphaCutoff: number;
  readonly doubleSided: boolean;
  readonly textureMaps: PBRTextureMaps;
}

export interface PBRTextureMaps {
  readonly baseColor?: TextureReference;
  readonly metallicRoughness?: TextureReference;
  readonly normal?: TextureReference;
  readonly occlusion?: TextureReference;
  readonly emissive?: TextureReference;
}

export interface TextureReference {
  readonly uri: string;
  readonly index: number;
  readonly texCoord: number;
  readonly astcMode: '6x6' | '8x8' | 'none';
}

export interface IBLData {
  readonly irradianceMap: TextureReference;
  readonly prefilteredMap: TextureReference;
  readonly brdfLut: TextureReference;
}

export interface BRDFLutConfig {
  readonly size: number;
  readonly format: 'RG16F' | 'RG8';
}

export const DEFAULT_BRDFLUT_CONFIG: BRDFLutConfig = {
  size: 512,
  format: 'RG16F',
};

export interface PBRUniforms {
  readonly baseColorFactor: readonly [number, number, number, number];
  readonly metallicFactor: number;
  readonly roughnessFactor: number;
  readonly aoFactor: number;
  readonly emissiveFactor: readonly [number, number, number];
  readonly normalScale: number;
  readonly alphaCutoff: number;
  readonly hasBaseColorTexture: number;
  readonly hasMetallicRoughnessTexture: number;
  readonly hasNormalTexture: number;
  readonly hasOcclusionTexture: number;
  readonly hasEmissiveTexture: number;
  readonly hasIBL: number;
}

export function createDefaultPBRMaterial(id: string, name: string): PBRMaterial {
  return {
    id,
    name,
    baseColor: [1.0, 1.0, 1.0],
    metallic: 0.0,
    roughness: 1.0,
    ao: 1.0,
    emissive: [0.0, 0.0, 0.0],
    normalScale: 1.0,
    alphaMode: 'OPAQUE',
    alphaCutoff: 0.5,
    doubleSided: false,
    textureMaps: {},
  };
}

export function createPBRUniforms(material: PBRMaterial, hasIBL: boolean): PBRUniforms {
  return {
    baseColorFactor: [...material.baseColor, material.alphaMode === 'OPAQUE' ? 1.0 : 1.0] as const,
    metallicFactor: material.metallic,
    roughnessFactor: material.roughness,
    aoFactor: material.ao,
    emissiveFactor: material.emissive,
    normalScale: material.normalScale,
    alphaCutoff: material.alphaCutoff,
    hasBaseColorTexture: material.textureMaps.baseColor ? 1 : 0,
    hasMetallicRoughnessTexture: material.textureMaps.metallicRoughness ? 1 : 0,
    hasNormalTexture: material.textureMaps.normal ? 1 : 0,
    hasOcclusionTexture: material.textureMaps.occlusion ? 1 : 0,
    hasEmissiveTexture: material.textureMaps.emissive ? 1 : 0,
    hasIBL: hasIBL ? 1 : 0,
  };
}

export function computeBRDF(specularColor: readonly [number, number, number], roughness: number, nDotV: number): readonly [number, number] {
  const c0 = roughness * roughness;
  const c1 = 1.0 - roughness * 0.5;
  const c2 = nDotV * nDotV;
  const c3 = 1.0 - c2;
  const c4 = Math.sqrt(Math.max(0.0, c2 * c2 * (c0 - 1.0) + 1.0));

  const scale = 1.0 / (c0 * c3 + c4);
  const bias = (1.0 - c0) * c3 / (c0 * c3 + c4);

  return [scale, bias];
}

export function computeFresnelSchlick(cosTheta: number, f0: readonly [number, number, number]): readonly [number, number, number] {
  const pow = Math.pow(1.0 - cosTheta, 5.0);
  return [
    f0[0] + (1.0 - f0[0]) * pow,
    f0[1] + (1.0 - f0[1]) * pow,
    f0[2] + (1.0 - f0[2]) * pow,
  ];
}

export function computeGGXNormalDistribution(nDotH: number, roughness: number): number {
  const a = roughness * roughness;
  const a2 = a * a;
  const nDotH2 = nDotH * nDotH;
  const denom = nDotH2 * (a2 - 1.0) + 1.0;
  return a2 / (Math.PI * denom * denom);
}

export function computeSmithGGXCorrelated(nDotV: number, nDotL: number, roughness: number): number {
  const a2 = roughness * roughness;
  const gV = nDotV * Math.sqrt((a2 - 1.0) * nDotV * nDotV + 1.0);
  const gL = nDotL * Math.sqrt((a2 - 1.0) * nDotL * nDotL + 1.0);
  return 0.5 / Math.max(gV + gL, 0.0001);
}

export function evaluateBRDF(
  n: readonly [number, number, number],
  v: readonly [number, number, number],
  l: readonly [number, number, number],
  baseColor: readonly [number, number, number],
  metallic: number,
  roughness: number,
  f0: readonly [number, number, number]
): readonly [number, number, number] {
  const nDotV = Math.max(dot3(n, v), 0.0);
  const nDotL = Math.max(dot3(n, l), 0.0);

  if (nDotV <= 0.0 || nDotL <= 0.0) {
    return [0.0, 0.0, 0.0];
  }

  const h = normalize3([v[0] + l[0], v[1] + l[1], v[2] + l[2]]);
  const nDotH = Math.max(dot3(n, h), 0.0);
  const vDotH = Math.max(dot3(v, h), 0.0);

  const F = computeFresnelSchlick(vDotH, f0);
  const D = computeGGXNormalDistribution(nDotH, roughness);
  const G = computeSmithGGXCorrelated(nDotV, nDotL, roughness);

  const numerator = F[0] * D * G;
  const denominator = 4.0 * nDotV * nDotL;
  const specular = numerator / Math.max(denominator, 0.001);

  const kd = [1.0 - F[0], 1.0 - F[1], 1.0 - F[2]];
  const diffuse = [
    kd[0] * baseColor[0] / Math.PI,
    kd[1] * baseColor[1] / Math.PI,
    kd[2] * baseColor[2] / Math.PI,
  ];

  return [
    diffuse[0] + specular,
    diffuse[1] + specular,
    diffuse[2] + specular,
  ];
}

function dot3(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalize3(v: readonly [number, number, number]): readonly [number, number, number] {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (len === 0) return [0.0, 0.0, 0.0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function generateBRDFLut(config: BRDFLutConfig = DEFAULT_BRDFLUT_CONFIG): Float32Array {
  const { size } = config;
  const data = new Float32Array(size * size * 2);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nDotV = (x + 0.5) / size;
      const roughness = (y + 0.5) / size;

      const [scale, bias] = computeBRDF([1.0, 1.0, 1.0], roughness, nDotV);

      const index = (y * size + x) * 2;
      data[index] = scale;
      data[index + 1] = bias;
    }
  }

  return data;
}

export interface MaterialValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export function validatePBRMaterial(material: PBRMaterial): MaterialValidationResult {
  const errors: string[] = [];

  if (material.metallic < 0.0 || material.metallic > 1.0) {
    errors.push('metallic must be in range [0, 1]');
  }
  if (material.roughness < 0.0 || material.roughness > 1.0) {
    errors.push('roughness must be in range [0, 1]');
  }
  if (material.ao < 0.0 || material.ao > 1.0) {
    errors.push('ao must be in range [0, 1]');
  }
  if (material.normalScale < 0.0) {
    errors.push('normalScale must be >= 0');
  }
  if (material.alphaCutoff < 0.0 || material.alphaCutoff > 1.0) {
    errors.push('alphaCutoff must be in range [0, 1]');
  }

  for (const c of material.baseColor) {
    if (c < 0.0 || c > 1.0) {
      errors.push('baseColor components must be in range [0, 1]');
      break;
    }
  }

  for (const c of material.emissive) {
    if (c < 0.0) {
      errors.push('emissive components must be >= 0');
      break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
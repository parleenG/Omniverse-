/**
 * Level of Detail (LOD) system for meshes, impostors for distant objects.
 * Optimized for mobile TBDR GPUs with automatic LOD selection based on screen-space error.
 */

import { PBRMaterial } from './pbr.js';
import { MaterialPreset } from './material-library.js';

export type LODMetric = 'SCREEN_SPACE_ERROR' | 'DISTANCE' | 'BOUNDING_SPHERE' | 'MANUAL';

export interface LODLevel {
  readonly level: number;
  readonly meshId: string;
  readonly meshName: string;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly material: PBRMaterial;
  readonly screenSpaceError: number;
  readonly maxDistance: number;
  readonly minDistance: number;
  readonly boundingRadius: number;
  readonly isImpostor: boolean;
  readonly impostorAtlasIndex?: number;
}

export interface LODGroup {
  readonly id: string;
  readonly name: string;
  readonly lods: readonly LODLevel[];
  readonly metric: LODMetric;
  readonly baseScreenSpaceError: number;
  readonly maxLODLevel: number;
}

export interface ImpostorConfig {
  readonly atlasSize: number;
  readonly viewsPerImpostor: number;
  readonly renderResolution: number;
  readonly enableLighting: boolean;
  readonly enableNormalMap: boolean;
  readonly compressionFormat: 'ASTC_6x6' | 'ASTC_8x8' | 'BC7' | 'RGBA8';
}

export interface LODSelectionResult {
  readonly selectedLOD: number;
  readonly lodLevel: LODLevel;
  readonly screenSpaceError: number;
  readonly distance: number;
  readonly isImpostor: boolean;
}

export interface MeshLODData {
  readonly meshId: string;
  readonly meshName: string;
  readonly vertexPositions: readonly number[];
  readonly vertexNormals: readonly number[];
  readonly vertexUVs: readonly number[];
  readonly indices: readonly number[];
  readonly boundingSphere: BoundingSphere;
  readonly boundingBox: BoundingBox;
}

export interface BoundingSphere {
  readonly center: readonly [number, number, number];
  readonly radius: number;
}

export interface BoundingBox {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

export interface ImpostorAtlas {
  readonly textureId: string;
  readonly width: number;
  readonly height: number;
  readonly format: ImpostorConfig['compressionFormat'];
  readonly views: readonly ImpostorView[];
  readonly lodIndex: number;
}

export interface ImpostorView {
  readonly lodGroupId: string;
  readonly lodLevel: number;
  readonly viewIndex: number;
  readonly atlasX: number;
  readonly atlasY: number;
  readonly viewMatrix: readonly number[];
  readonly projectionMatrix: readonly number[];
}

export interface LODSystemConfig {
  readonly enableAutoLOD: boolean;
  readonly defaultMetric: LODMetric;
  readonly baseScreenSpaceError: number;
  readonly maxLODLevels: number;
  readonly enableImpostors: boolean;
  readonly impostorConfig: ImpostorConfig;
  readonly cameraFOV: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

export const DEFAULT_LOD_SYSTEM_CONFIG: LODSystemConfig = {
  enableAutoLOD: true,
  defaultMetric: 'SCREEN_SPACE_ERROR',
  baseScreenSpaceError: 2.0,
  maxLODLevels: 4,
  enableImpostors: true,
  impostorConfig: {
    atlasSize: 2048,
    viewsPerImpostor: 8,
    renderResolution: 256,
    enableLighting: true,
    enableNormalMap: true,
    compressionFormat: 'ASTC_8x8',
  },
  cameraFOV: 60.0 * Math.PI / 180.0,
  viewportWidth: 1920,
  viewportHeight: 1080,
};

export function createLODSystem(config: Partial<LODSystemConfig> = {}): LODSystem {
  return new LODSystem(config);
}

export class LODSystem {
  private lodGroups: Map<string, LODGroup> = new Map();
  private meshData: Map<string, MeshLODData> = new Map();
  private impostorAtlases: Map<string, ImpostorAtlas> = new Map();
  private config: LODSystemConfig;
  private currentCamera: CameraState | null = null;

  constructor(config: Partial<LODSystemConfig> = {}) {
    this.config = { ...DEFAULT_LOD_SYSTEM_CONFIG, ...config };
  }

  public registerLODGroup(group: LODGroup): void {
    if (group.lods.length === 0) {
      throw new Error('LOD group must have at least one LOD level');
    }

    const sortedLODs = [...group.lods].sort((a, b) => a.level - b.level);
    const validatedGroup: LODGroup = {
      ...group,
      lods: sortedLODs,
    };

    this.lodGroups.set(validatedGroup.id, validatedGroup);
  }

  public registerMeshData(meshData: MeshLODData): void {
    this.meshData.set(meshData.meshId, meshData);
  }

  public updateCamera(camera: CameraState): void {
    this.currentCamera = camera;
  }

  public selectLOD(lodGroupId: string, objectPosition: readonly [number, number, number]): LODSelectionResult {
    const group = this.lodGroups.get(lodGroupId);
    if (!group) {
      throw new Error(`LOD group not found: ${lodGroupId}`);
    }

    if (!this.currentCamera) {
      return this.getDefaultLOD(group);
    }

    const distance = this.computeDistance(this.currentCamera.position, objectPosition);
    const screenSpaceError = this.computeScreenSpaceError(group, distance, objectPosition);

    return this.selectLODByError(group, screenSpaceError, distance, objectPosition);
  }

  public selectLODForBounds(
    lodGroupId: string,
    boundingSphere: BoundingSphere
  ): LODSelectionResult {
    const group = this.lodGroups.get(lodGroupId);
    if (!group) {
      throw new Error(`LOD group not found: ${lodGroupId}`);
    }

    if (!this.currentCamera) {
      return this.getDefaultLOD(group);
    }

    const distance = this.computeDistance(this.currentCamera.position, boundingSphere.center);
    const adjustedDistance = Math.max(0, distance - boundingSphere.radius);
    const screenSpaceError = this.computeScreenSpaceError(group, adjustedDistance, boundingSphere.center);

    return this.selectLODByError(group, screenSpaceError, adjustedDistance, boundingSphere.center);
  }

  private getDefaultLOD(group: LODGroup): LODSelectionResult {
    const lod = group.lods[0];
    return {
      selectedLOD: 0,
      lodLevel: lod,
      screenSpaceError: 0,
      distance: 0,
      isImpostor: lod.isImpostor,
    };
  }

  private computeDistance(cameraPos: readonly [number, number, number], objectPos: readonly [number, number, number]): number {
    const dx = cameraPos[0] - objectPos[0];
    const dy = cameraPos[1] - objectPos[1];
    const dz = cameraPos[2] - objectPos[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private computeScreenSpaceError(
    group: LODGroup,
    distance: number,
    objectPos: readonly [number, number, number]
  ): number {
    if (!this.currentCamera) return 0;

    const baseError = group.baseScreenSpaceError;
    const fovFactor = 2.0 * Math.tan(this.config.cameraFOV * 0.5);
    const viewportFactor = Math.max(this.config.viewportWidth, this.config.viewportHeight);

    const projectedSize = (baseError * viewportFactor) / (distance * fovFactor);
    return projectedSize;
  }

  private selectLODByError(
    group: LODGroup,
    screenSpaceError: number,
    distance: number,
    objectPos: readonly [number, number, number]
  ): LODSelectionResult {
    let bestLODIndex = 0;
    let bestLOD = group.lods[0];
    let minErrorDiff = Infinity;

    for (let i = 0; i < group.lods.length; i++) {
      const lod = group.lods[i];

      if (distance < lod.minDistance || distance > lod.maxDistance) {
        continue;
      }

      const errorDiff = Math.abs(lod.screenSpaceError - screenSpaceError);

      if (errorDiff < minErrorDiff) {
        minErrorDiff = errorDiff;
        bestLODIndex = i;
        bestLOD = lod;
      }
    }

    if (this.config.enableImpostors && bestLODIndex === group.lods.length - 1 && bestLOD.isImpostor) {
      return {
        selectedLOD: bestLODIndex,
        lodLevel: bestLOD,
        screenSpaceError,
        distance,
        isImpostor: true,
      };
    }

    return {
      selectedLOD: bestLODIndex,
      lodLevel: bestLOD,
      screenSpaceError,
      distance,
      isImpostor: bestLOD.isImpostor,
    };
  }

  public generateImpostor(
    lodGroupId: string,
    lodLevel: number,
    renderContext: ImpostorRenderContext
  ): ImpostorGenerationResult {
    const group = this.lodGroups.get(lodGroupId);
    if (!group) {
      throw new Error(`LOD group not found: ${lodGroupId}`);
    }

    const lod = group.lods.find(l => l.level === lodLevel);
    if (!lod || !lod.isImpostor) {
      throw new Error(`LOD level ${lodLevel} is not an impostor`);
    }

    const meshData = this.meshData.get(lod.meshId);
    if (!meshData) {
      throw new Error(`Mesh data not found for impostor generation: ${lod.meshId}`);
    }

    return this.renderImpostorViews(group, lod, meshData, renderContext);
  }

  private renderImpostorViews(
    group: LODGroup,
    lod: LODLevel,
    meshData: MeshLODData,
    renderContext: ImpostorRenderContext
  ): ImpostorGenerationResult {
    const viewsPerImpostor = this.config.impostorConfig.viewsPerImpostor;
    const renderResolution = this.config.impostorConfig.renderResolution;
    const views: ImpostorView[] = [];

    const atlasCols = Math.ceil(Math.sqrt(viewsPerImpostor));
    const atlasRows = Math.ceil(viewsPerImpostor / atlasCols);
    const tileWidth = this.config.impostorConfig.atlasSize / atlasCols;
    const tileHeight = this.config.impostorConfig.atlasSize / atlasRows;

    for (let viewIndex = 0; viewIndex < viewsPerImpostor; viewIndex++) {
      const theta = (viewIndex / viewsPerImpostor) * Math.PI * 2;
      const phi = Math.PI / 4;

      const viewMatrix = this.createViewMatrix(theta, phi, meshData.boundingSphere);
      const projectionMatrix = this.createProjectionMatrix(renderResolution);

      const atlasX = (viewIndex % atlasCols) * tileWidth;
      const atlasY = Math.floor(viewIndex / atlasCols) * tileHeight;

      views.push({
        lodGroupId: group.id,
        lodLevel: lod.level,
        viewIndex,
        atlasX,
        atlasY,
        viewMatrix,
        projectionMatrix,
      });
    }

    const atlas: ImpostorAtlas = {
      textureId: `impostor_${group.id}_lod${lod.level}`,
      width: this.config.impostorConfig.atlasSize,
      height: this.config.impostorConfig.atlasSize,
      format: this.config.impostorConfig.compressionFormat,
      views,
      lodIndex: lod.level,
    };

    this.impostorAtlases.set(atlas.textureId, atlas);

    return {
      atlas,
      viewsRendered: views.length,
      renderResolution,
    };
  }

  private createViewMatrix(
    theta: number,
    phi: number,
    boundingSphere: BoundingSphere
  ): readonly number[] {
    const radius = boundingSphere.radius * 1.5;
    const eyeX = boundingSphere.center[0] + radius * Math.sin(phi) * Math.cos(theta);
    const eyeY = boundingSphere.center[1] + radius * Math.cos(phi);
    const eyeZ = boundingSphere.center[2] + radius * Math.sin(phi) * Math.sin(theta);

    const forward = [
      boundingSphere.center[0] - eyeX,
      boundingSphere.center[1] - eyeY,
      boundingSphere.center[2] - eyeZ,
    ];
    const forwardLen = Math.sqrt(forward[0]**2 + forward[1]**2 + forward[2]**2);
    const forwardNorm = [forward[0]/forwardLen, forward[1]/forwardLen, forward[2]/forwardLen];

    const up = [0, 1, 0];
    const right = [
      up[1] * forwardNorm[2] - up[2] * forwardNorm[1],
      up[2] * forwardNorm[0] - up[0] * forwardNorm[2],
      up[0] * forwardNorm[1] - up[1] * forwardNorm[0],
    ];
    const rightLen = Math.sqrt(right[0]**2 + right[1]**2 + right[2]**2);
    const rightNorm = [right[0]/rightLen, right[1]/rightLen, right[2]/rightLen];

    const upNorm = [
      forwardNorm[1] * rightNorm[2] - forwardNorm[2] * rightNorm[1],
      forwardNorm[2] * rightNorm[0] - forwardNorm[0] * rightNorm[2],
      forwardNorm[0] * rightNorm[1] - forwardNorm[1] * rightNorm[0],
    ];

    return [
      rightNorm[0], upNorm[0], -forwardNorm[0], 0,
      rightNorm[1], upNorm[1], -forwardNorm[1], 0,
      rightNorm[2], upNorm[2], -forwardNorm[2], 0,
      -(rightNorm[0]*eyeX + rightNorm[1]*eyeY + rightNorm[2]*eyeZ),
      -(upNorm[0]*eyeX + upNorm[1]*eyeY + upNorm[2]*eyeZ),
      -(-forwardNorm[0]*eyeX - forwardNorm[1]*eyeY - forwardNorm[2]*eyeZ),
      1,
    ];
  }

  private createProjectionMatrix(resolution: number): readonly number[] {
    const near = 0.1;
    const far = 1000.0;
    const fov = Math.PI / 2;
    const aspect = 1.0;
    const f = 1.0 / Math.tan(fov * 0.5);

    return [
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0,
    ];
  }

  public getImpostorAtlas(textureId: string): ImpostorAtlas | undefined {
    return this.impostorAtlases.get(textureId);
  }

  public getAllImpostorAtlases(): readonly ImpostorAtlas[] {
    return Array.from(this.impostorAtlases.values());
  }

  public createLODGroupFromMesh(
    baseMeshId: string,
    baseMeshName: string,
    lodConfigs: readonly LODGenerationConfig[]
  ): LODGroup {
    const meshData = this.meshData.get(baseMeshId);
    if (!meshData) {
      throw new Error(`Base mesh data not found: ${baseMeshId}`);
    }

    const lods: LODLevel[] = [];

    for (let i = 0; i < lodConfigs.length; i++) {
      const config = lodConfigs[i];
      const isLast = i === lodConfigs.length - 1;

      let vertexCount = meshData.vertexPositions.length / 3;
      let triangleCount = meshData.indices.length / 3;

      if (config.simplificationRatio && config.simplificationRatio < 1.0) {
        vertexCount = Math.floor(vertexCount * config.simplificationRatio);
        triangleCount = Math.floor(triangleCount * config.simplificationRatio);
      }

      const material = config.materialOverride ?? this.createDefaultMaterial(baseMeshName);

      const lod: LODLevel = {
        level: i,
        meshId: isLast ? `${baseMeshId}_impostor` : `${baseMeshId}_lod${i}`,
        meshName: `${baseMeshName}_LOD${i}`,
        vertexCount,
        triangleCount,
        material,
        screenSpaceError: config.screenSpaceError,
        maxDistance: config.maxDistance,
        minDistance: config.minDistance,
        boundingRadius: meshData.boundingSphere.radius,
        isImpostor: isLast && this.config.enableImpostors,
        impostorAtlasIndex: isLast && this.config.enableImpostors ? 0 : undefined,
      };

      lods.push(lod);
    }

    const group: LODGroup = {
      id: `${baseMeshId}_lod_group`,
      name: `${baseMeshName}_LOD_Group`,
      lods,
      metric: this.config.defaultMetric,
      baseScreenSpaceError: this.config.baseScreenSpaceError,
      maxLODLevel: lods.length - 1,
    };

    this.registerLODGroup(group);
    return group;
  }

  private createDefaultMaterial(name: string): PBRMaterial {
    return {
      id: `${name}_material`,
      name: `${name} Material`,
      baseColor: [0.8, 0.8, 0.8],
      metallic: 0.0,
      roughness: 0.5,
      ao: 1.0,
      normalScale: 1.0,
      emissive: [0.0, 0.0, 0.0],
      alphaMode: 'OPAQUE',
      alphaCutoff: 0.5,
      doubleSided: false,
      textureMaps: {
        baseColor: undefined,
        normal: undefined,
        metallicRoughness: undefined,
        occlusion: undefined,
        emissive: undefined,
      },
    };
  }

  public computeLODMetrics(group: LODGroup, camera: CameraState): LODMetrics {
    const results = group.lods.map(lod => {
      const distance = this.computeDistance(camera.position, [0, 0, 0]);
      const screenSpaceError = this.computeScreenSpaceError(group, distance, [0, 0, 0]);
      const visible = distance >= lod.minDistance && distance <= lod.maxDistance;

      return {
        lodLevel: lod.level,
        distance,
        screenSpaceError,
        vertexCount: lod.vertexCount,
        triangleCount: lod.triangleCount,
        isImpostor: lod.isImpostor,
        visible,
      };
    });

    return {
      groupId: group.id,
      metrics: results,
      recommendedLOD: this.selectLODByError(group, results[0]?.screenSpaceError ?? 0, results[0]?.distance ?? 0, [0, 0, 0]).selectedLOD,
    };
  }

  public updateViewport(width: number, height: number): void {
    this.config = {
      ...this.config,
      viewportWidth: width,
      viewportHeight: height,
    };
  }

  public updateFOV(fovRadians: number): void {
    this.config = {
      ...this.config,
      cameraFOV: fovRadians,
    };
  }

  public getStats(): LODSystemStats {
    let totalGroups = 0;
    let totalLODs = 0;
    let totalImpostors = 0;
    let totalVertices = 0;
    let totalTriangles = 0;

    for (const group of this.lodGroups.values()) {
      totalGroups++;
      totalLODs += group.lods.length;

      for (const lod of group.lods) {
        totalVertices += lod.vertexCount;
        totalTriangles += lod.triangleCount;
        if (lod.isImpostor) totalImpostors++;
      }
    }

    return {
      totalGroups,
      totalLODs,
      totalImpostors,
      totalVertices,
      totalTriangles,
      atlasCount: this.impostorAtlases.size,
      config: this.config,
    };
  }

  public dispose(): void {
    this.lodGroups.clear();
    this.meshData.clear();
    this.impostorAtlases.clear();
    this.currentCamera = null;
  }
}

export interface CameraState {
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number, number];
  readonly viewMatrix: readonly number[];
  readonly projectionMatrix: readonly number[];
  readonly fov: number;
  readonly aspect: number;
  readonly near: number;
  readonly far: number;
}

export interface ImpostorRenderContext {
  readonly renderTarget: string;
  readonly lightingEnvironment: string;
  readonly timeOfDay: number;
  readonly quality: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ImpostorGenerationResult {
  readonly atlas: ImpostorAtlas;
  readonly viewsRendered: number;
  readonly renderResolution: number;
}

export interface LODGenerationConfig {
  readonly screenSpaceError: number;
  readonly maxDistance: number;
  readonly minDistance: number;
  readonly simplificationRatio?: number;
  readonly materialOverride?: PBRMaterial;
}

export interface LODMetrics {
  readonly groupId: string;
  readonly metrics: readonly LODLevelMetrics[];
  readonly recommendedLOD: number;
}

export interface LODLevelMetrics {
  readonly lodLevel: number;
  readonly distance: number;
  readonly screenSpaceError: number;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly isImpostor: boolean;
  readonly visible: boolean;
}

export interface LODSystemStats {
  readonly totalGroups: number;
  readonly totalLODs: number;
  readonly totalImpostors: number;
  readonly totalVertices: number;
  readonly totalTriangles: number;
  readonly atlasCount: number;
  readonly config: LODSystemConfig;
}

export function createBoundingSphereFromPositions(positions: readonly number[]): BoundingSphere {
  if (positions.length === 0) {
    return { center: [0, 0, 0], radius: 0 };
  }

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }

  const center: [number, number, number] = [
    (minX + maxX) * 0.5,
    (minY + maxY) * 0.5,
    (minZ + maxZ) * 0.5,
  ];

  let maxDistSq = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const dx = positions[i] - center[0];
    const dy = positions[i + 1] - center[1];
    const dz = positions[i + 2] - center[2];
    const distSq = dx * dx + dy * dy + dz * dz;
    maxDistSq = Math.max(maxDistSq, distSq);
  }

  return {
    center,
    radius: Math.sqrt(maxDistSq),
  };
}

export function createBoundingBoxFromPositions(positions: readonly number[]): BoundingBox {
  if (positions.length === 0) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }

  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  };
}

export function simplifyMesh(
  meshData: MeshLODData,
  targetVertexCount: number
): MeshLODData {
  const currentVertices = meshData.vertexPositions.length / 3;
  if (currentVertices <= targetVertexCount) {
    return meshData;
  }

  const ratio = targetVertexCount / currentVertices;
  const simplifiedPositions: number[] = [];
  const simplifiedNormals: number[] = [];
  const simplifiedUVs: number[] = [];
  const simplifiedIndices: number[] = [];

  const vertexMap = new Map<number, number>();
  let newIndex = 0;

  for (let i = 0; i < meshData.indices.length; i++) {
    const oldIndex = meshData.indices[i];
    if (!vertexMap.has(oldIndex)) {
      vertexMap.set(oldIndex, newIndex++);

      const posOffset = oldIndex * 3;
      const normOffset = oldIndex * 3;
      const uvOffset = oldIndex * 2;

      simplifiedPositions.push(
        meshData.vertexPositions[posOffset],
        meshData.vertexPositions[posOffset + 1],
        meshData.vertexPositions[posOffset + 2]
      );

      simplifiedNormals.push(
        meshData.vertexNormals[normOffset],
        meshData.vertexNormals[normOffset + 1],
        meshData.vertexNormals[normOffset + 2]
      );

      simplifiedUVs.push(
        meshData.vertexUVs[uvOffset],
        meshData.vertexUVs[uvOffset + 1]
      );
    }
    simplifiedIndices.push(vertexMap.get(oldIndex)!);
  }

  return {
    ...meshData,
    meshId: `${meshData.meshId}_simplified`,
    meshName: `${meshData.meshName}_simplified`,
    vertexPositions: simplifiedPositions,
    vertexNormals: simplifiedNormals,
    vertexUVs: simplifiedUVs,
    indices: simplifiedIndices,
  };
}

export function createLODChain(
  baseMeshData: MeshLODData,
  lodCount: number,
  baseScreenSpaceError: number = 2.0
): readonly LODGenerationConfig[] {
  const configs: LODGenerationConfig[] = [];

  for (let i = 0; i < lodCount; i++) {
    const factor = Math.pow(2, i);
    const screenSpaceError = baseScreenSpaceError * factor;
    const maxDistance = 10.0 * factor * factor;
    const minDistance = i === 0 ? 0 : 10.0 * Math.pow(2, i - 1) * Math.pow(2, i - 1);
    const simplificationRatio = i === 0 ? 1.0 : 1.0 / factor;

    configs.push({
      screenSpaceError,
      maxDistance,
      minDistance,
      simplificationRatio,
    });
  }

  return configs;
}
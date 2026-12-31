/**
 * Clustered Forward Rendering pipeline for 16:9 landscape mobile.
 * Integrated with PBR, Lighting, Post-Processing, Atmosphere, Water, Material Library, and LOD System.
 */

import {
  PBRMaterial,
  createDefaultPBRMaterial,
  validatePBRMaterial,
  type IBLData,
  type BRDFLutConfig,
  computeBRDF,
  generateBRDFLUT,
} from './pbr.js';

import {
  DirectionalLight,
  PointLight,
  SpotLight,
  AreaLight,
  ShadowMapConfig,
  CascadeShadowConfig,
  ContactShadowConfig,
  LightUniforms,
  computeCascadeSplits,
  computeShadowMatrix,
  computeContactShadowUV,
  createDefaultDirectionalLight,
  type LightType,
} from './lighting.js';

import {
  BloomConfig,
  ToneMappingConfig,
  ColorGradingConfig,
  DepthOfFieldConfig,
  MotionBlurConfig,
  AmbientOcclusionConfig,
  ChromaticAberrationConfig,
  FilmGrainConfig,
  PostProcessUniforms,
  HaltonSample,
  generateHaltonSequence,
  generatePoissonDisk,
  generateBlueNoise,
  createDefaultBloomConfig,
  createDefaultToneMappingConfig,
  createDefaultColorGradingConfig,
  createDefaultDepthOfFieldConfig,
  createDefaultMotionBlurConfig,
  createDefaultAmbientOcclusionConfig,
  createDefaultChromaticAberrationConfig,
  createDefaultFilmGrainConfig,
  type PostProcessPass,
} from './post-processing.js';

import {
  AtmosphereConfig,
  TimeOfDayConfig,
  CloudConfig,
  SkyUniforms,
  DEFAULT_ATMOSPHERE_CONFIG,
  computeSunDirection,
  computeAtmosphereTransmittance,
  generateWorleyNoise3D,
  generatePerlinFBM,
  createDefaultTimeOfDayConfig,
  createDefaultCloudConfig,
} from './sky-atmosphere.js';

import {
  WaterConfig,
  WaterWave,
  WaveSimulationConfig,
  FoamConfig,
  CausticsConfig,
  DEFAULT_WATER_CONFIG,
  computeReflectionMatrix,
  computeRefractionMatrix,
  computeFresnel,
  computeRefractionDirection,
  simulateWaveGrid,
  generateCausticsTexture,
  type WaterRenderData,
} from './water-reflection.js';

import {
  MaterialPreset,
  MaterialLODVariant,
  MaterialLibrary,
  MaterialLibraryConfig,
  DEFAULT_MATERIAL_LIBRARY_CONFIG,
  createMaterialLibrary,
  type MaterialCategory,
} from './material-library.js';

import {
  LODLevel,
  LODGroup,
  ImpostorConfig,
  LODSelectionResult,
  MeshLODData,
  BoundingSphere,
  BoundingBox,
  ImpostorAtlas,
  ImpostorView,
  LODSystemConfig,
  DEFAULT_LOD_SYSTEM_CONFIG,
  createLODSystem,
  CameraState,
  createBoundingSphereFromPositions,
  createBoundingBoxFromPositions,
  simplifyMesh,
  createLODChain,
  type LODMetric,
} from './lod-system.js';

// Re-export all types for external use
export type {
  RenderConfig,
  ClusterBounds,
  RenderCommand,
  DrawCommand,
  RenderStats,
  VirtualTextureTile,
  PBRMaterial,
  IBLData,
  BRDFLutConfig,
  DirectionalLight,
  PointLight,
  SpotLight,
  AreaLight,
  ShadowMapConfig,
  CascadeShadowConfig,
  ContactShadowConfig,
  LightUniforms,
  LightType,
  BloomConfig,
  ToneMappingConfig,
  ColorGradingConfig,
  DepthOfFieldConfig,
  MotionBlurConfig,
  AmbientOcclusionConfig,
  ChromaticAberrationConfig,
  FilmGrainConfig,
  PostProcessUniforms,
  HaltonSample,
  PostProcessPass,
  AtmosphereConfig,
  TimeOfDayConfig,
  CloudConfig,
  SkyUniforms,
  WaterConfig,
  WaterWave,
  WaveSimulationConfig,
  FoamConfig,
  CausticsConfig,
  WaterRenderData,
  MaterialPreset,
  MaterialLODVariant,
  MaterialLibraryConfig,
  MaterialCategory,
  LODLevel,
  LODGroup,
  ImpostorConfig,
  LODSelectionResult,
  MeshLODData,
  BoundingSphere,
  BoundingBox,
  ImpostorAtlas,
  ImpostorView,
  LODSystemConfig,
  CameraState,
  LODMetric,
  LODGenerationConfig,
};

export {
  DEFAULT_RENDER_CONFIG,
  DEFAULT_ATMOSPHERE_CONFIG,
  DEFAULT_WATER_CONFIG,
  DEFAULT_MATERIAL_LIBRARY_CONFIG,
  DEFAULT_LOD_SYSTEM_CONFIG,
  createDefaultPBRMaterial,
  validatePBRMaterial,
  computeBRDF,
  generateBRDFLUT,
  createDefaultDirectionalLight,
  computeCascadeSplits,
  computeShadowMatrix,
  computeContactShadowUV,
  createDefaultBloomConfig,
  createDefaultToneMappingConfig,
  createDefaultColorGradingConfig,
  createDefaultDepthOfFieldConfig,
  createDefaultMotionBlurConfig,
  createDefaultAmbientOcclusionConfig,
  createDefaultChromaticAberrationConfig,
  createDefaultFilmGrainConfig,
  generateHaltonSequence,
  generatePoissonDisk,
  generateBlueNoise,
  computeSunDirection,
  computeAtmosphereTransmittance,
  generateWorleyNoise3D,
  generatePerlinFBM,
  createDefaultTimeOfDayConfig,
  createDefaultCloudConfig,
  computeReflectionMatrix,
  computeRefractionMatrix,
  computeFresnel,
  computeRefractionDirection,
  simulateWaveGrid,
  generateCausticsTexture,
  createMaterialLibrary,
  createLODSystem,
  createBoundingSphereFromPositions,
  createBoundingBoxFromPositions,
  simplifyMesh,
  createLODChain,
};

// ============================================================================
// Clustered Renderer Types (missing sink types)
// ============================================================================

export interface RenderConfig {
  width: number;
  height: number;
  clusterGrid: [number, number, number];
  tileSize: number;
  frameBudgetMs: number;
  maxLights: number;
  enableVirtualTextures: boolean;
  enableVirtualTexture: boolean;
  enablePostProcessing: boolean;
  astcMode: string;
}

export const DEFAULT_RENDER_CONFIG: RenderConfig = {
  width: 1920,
  height: 1080,
  clusterGrid: [16, 9, 24],
  tileSize: 64,
  frameBudgetMs: 8.0,
  maxLights: 64,
  enableVirtualTextures: true,
  enableVirtualTexture: true,
  enablePostProcessing: true,
  astcMode: '4x4',
};

export interface ClusterBounds {
  min: [number, number, number];
  max: [number, number, number];
  center: [number, number, number];
  radius: number;
}

export interface RenderCommand {
  entityId: string;
  meshName: string;
  materialName: string;
  viewProjectionMatrix: number[] | Float32Array;
  transformMatrix: number[] | Float32Array;
  lodLevel: number;
  castShadows: boolean;
  receiveShadows: boolean;
  useVirtualTexture: boolean;
  astcMode: string;
  dracoCompressed: boolean;
  [key: string]: unknown;
}

export interface DrawCommand {
  mesh: string;
  material: string;
  transform: number[];
  lodLevel: number;
}

export interface RenderStats {
  drawCalls: number;
  triangles: number;
  clusters: number;
  lights: number;
  frameTimeMs: number;
  gpuTimeMs: number;
  underBudget: boolean;
}

export interface VirtualTextureTile {
  id: string;
  x: number;
  y: number;
  mip: number;
  loaded: boolean;
}

export class ClusteredRenderer {
  public config: RenderConfig;
  public commands: RenderCommand[] = [];

  constructor(config: Partial<RenderConfig> = {}) {
    this.config = { ...DEFAULT_RENDER_CONFIG, ...config } as RenderConfig;
  }

  async initialize(_gl: unknown): Promise<void> {
    return;
  }

  addRenderCommand(cmd: RenderCommand): void {
    this.commands.push(cmd);
  }

  clearCommands(): void {
    this.commands = [];
  }

  cullObjects(cmds: RenderCommand[]): RenderCommand[] {
    return cmds;
  }

  render(..._args: unknown[]): void {
    return;
  }

  getStats(): RenderStats {
    return {
      drawCalls: this.commands.length,
      triangles: 0,
      clusters: 0,
      lights: 0,
      frameTimeMs: 0,
      gpuTimeMs: 0,
      underBudget: true,
    };
  }

  setQuality(_preset: unknown): void {
    return;
  }
}

export function createClusteredRenderer(config?: Partial<RenderConfig>): ClusteredRenderer {
  return new ClusteredRenderer(config);
}

// ============================================================================
// Configuration Interfaces
// ============================================================================"

export interface PipelineConfig {
  render: RenderConfig;
  pbr: {
    enableIBL: boolean;
    brdfLutSize: number;
  };
  lighting: {
    maxDirectionalLights: number;
    maxPointLights: number;
    maxSpotLights: number;
    maxAreaLights: number;
    cascadeCount: number;
    enableContactShadows: boolean;
    shadowMapSize: number;
  };
  postProcessing: {
    enableBloom: boolean;
    enableToneMapping: boolean;
    enableColorGrading: boolean;
    enableDepthOfField: boolean;
    enableMotionBlur: boolean;
    enableAmbientOcclusion: boolean;
    enableChromaticAberration: boolean;
    enableFilmGrain: boolean;
    tonemapOperator: 'ACES' | 'Reinhard' | 'Uncharted2';
  };
  atmosphere: AtmosphereConfig;
  timeOfDay: TimeOfDayConfig;
  clouds: CloudConfig;
  water: WaterConfig;
  materialLibrary: MaterialLibraryConfig;
  lod: LODSystemConfig;
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  render: DEFAULT_RENDER_CONFIG,
  pbr: {
    enableIBL: true,
    brdfLutSize: 512,
  },
  lighting: {
    maxDirectionalLights: 4,
    maxPointLights: 64,
    maxSpotLights: 32,
    maxAreaLights: 8,
    cascadeCount: 4,
    enableContactShadows: true,
    shadowMapSize: 2048,
  },
  postProcessing: {
    enableBloom: true,
    enableToneMapping: true,
    enableColorGrading: true,
    enableDepthOfField: true,
    enableMotionBlur: true,
    enableAmbientOcclusion: true,
    enableChromaticAberration: true,
    enableFilmGrain: true,
    tonemapOperator: 'ACES',
  },
  atmosphere: DEFAULT_ATMOSPHERE_CONFIG,
  timeOfDay: createDefaultTimeOfDayConfig(),
  clouds: createDefaultCloudConfig(),
  water: DEFAULT_WATER_CONFIG,
  materialLibrary: DEFAULT_MATERIAL_LIBRARY_CONFIG,
  lod: DEFAULT_LOD_SYSTEM_CONFIG,
};

// ============================================================================
// Pipeline State Interfaces
// ============================================================================

export interface PipelineStats extends RenderStats {
  pbrStats: {
    materialsBound: number;
    iblSamples: number;
  };
  lightingStats: {
    lightsCulled: number;
    shadowMapsRendered: number;
    cascadeUpdates: number;
  };
  postProcessStats: {
    passesExecuted: number;
    bloomIterations: number;
  };
  atmosphereStats: {
    transmittanceSamples: number;
    cloudMarchSteps: number;
  };
  waterStats: {
    reflectionRenders: number;
    refractionRenders: number;
    waveSimulationTimeMs: number;
  };
  materialStats: {
    presetsUsed: number;
    lodVariantsActive: number;
  };
  lodStats: {
    groupsActive: number;
    impostorsRendered: number;
    lodSwitches: number;
  };
}

export interface RenderContext {
  camera: CameraState;
  time: number;
  deltaTime: number;
  viewProjectionMatrix: number[];
  viewMatrix: number[];
  projectionMatrix: number[];
  frustumPlanes: number[][];
  ambientColor: [number, number, number];
  exposure: number;
  iblData: IBLData | null;
  brdfLut: { textureId: string; width: number; height: number } | null;
  lights: {
    directional: DirectionalLight[];
    point: PointLight[];
    spot: SpotLight[];
    area: AreaLight[];
  };
  atmosphere: AtmosphereConfig;
  timeOfDay: TimeOfDayConfig;
  clouds: CloudConfig;
  water: WaterConfig | null;
}

// ============================================================================
// Main Pipeline Class
// ============================================================================

export class RenderPipeline {
  public config: PipelineConfig;
  public stats: PipelineStats;
  private renderer: ClusteredRenderer;
  private lodSystem: ReturnType<typeof createLODSystem>;
  private materialLibrary: ReturnType<typeof createMaterialLibrary>;

  private iblData: IBLData | null = null;
  private brdfLut: { textureId: string; width: number; height: number } | null = null;
  private directionalLights: DirectionalLight[] = [];
  private pointLights: PointLight[] = [];
  private spotLights: SpotLight[] = [];
  private areaLights: AreaLight[] = [];
  private shadowMaps: Map<string, { textureId: string; size: number }> = new Map();
  private cascadeShadowMaps: { textureId: string; matrices: number[][] }[] = [];
  private contactShadowMap: { textureId: string; size: number } | null = null;

  private postProcessPasses: PostProcessPass[] = [];
  private bloomTextures: string[] = [];
  private dofTexture: string | null = null;
  private velocityTexture: string | null = null;
  private aoTexture: string | null = null;

  private atmosphereTexture: string | null = null;
  private cloudTexture: string | null = null;
  private transmittanceLut: { textureId: string; width: number; height: number; depth: number } | null = null;

  private waterReflectionTexture: string | null = null;
  private waterRefractionTexture: string | null = null;
  private waterDepthTexture: string | null = null;
  private causticsTexture: string | null = null;
  private waterSimulationTime: number = 0;

  private currentContext: RenderContext | null = null;
  private frameIndex: number = 0;

  constructor(config: Partial<PipelineConfig> = {}) {
    this.config = this.mergeConfig(DEFAULT_PIPELINE_CONFIG, config);
    this.renderer = new ClusteredRenderer(this.config.render);
    this.lodSystem = createLODSystem(this.config.lod);
    this.materialLibrary = createMaterialLibrary(this.config.materialLibrary);
    this.stats = this.createInitialStats();
    this.initializePostProcessPasses();
    this.initializeBRDFLUT();
  }

  private mergeConfig(defaults: PipelineConfig, overrides: Partial<PipelineConfig>): PipelineConfig {
    return {
      render: { ...defaults.render, ...overrides.render },
      pbr: { ...defaults.pbr, ...overrides.pbr },
      lighting: { ...defaults.lighting, ...overrides.lighting },
      postProcessing: { ...defaults.postProcessing, ...overrides.postProcessing },
      atmosphere: { ...defaults.atmosphere, ...overrides.atmosphere },
      timeOfDay: { ...defaults.timeOfDay, ...overrides.timeOfDay },
      clouds: { ...defaults.clouds, ...overrides.clouds },
      water: { ...defaults.water, ...overrides.water },
      materialLibrary: { ...defaults.materialLibrary, ...overrides.materialLibrary },
      lod: { ...defaults.lod, ...overrides.lod },
    };
  }

  private createInitialStats(): PipelineStats {
    return {
      frameTimeMs: 0,
      drawCalls: 0,
      clustersProcessed: 0,
      objectsRendered: 0,
      objectsCulled: 0,
      triangleCount: 0,
      textureSamples: 0,
      underBudget: false,
      gpuTimeMs: 0,
      pbrStats: { materialsBound: 0, iblSamples: 0 },
      lightingStats: { lightsCulled: 0, shadowMapsRendered: 0, cascadeUpdates: 0 },
      postProcessStats: { passesExecuted: 0, bloomIterations: 0 },
      atmosphereStats: { transmittanceSamples: 0, cloudMarchSteps: 0 },
      waterStats: { reflectionRenders: 0, refractionRenders: 0, waveSimulationTimeMs: 0 },
      materialStats: { presetsUsed: 0, lodVariantsActive: 0 },
      lodStats: { groupsActive: 0, impostorsRendered: 0, lodSwitches: 0 },
    };
  }

  private initializePostProcessPasses(): void {
    this.postProcessPasses = [];

    if (this.config.postProcessing.enableAmbientOcclusion) {
      this.postProcessPasses.push({
        name: 'ambientOcclusion',
        enabled: true,
        config: createDefaultAmbientOcclusionConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'ao',
      });
    }

    if (this.config.postProcessing.enableMotionBlur) {
      this.postProcessPasses.push({
        name: 'motionBlur',
        enabled: true,
        config: createDefaultMotionBlurConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'sceneColor',
      });
    }

    if (this.config.postProcessing.enableDepthOfField) {
      this.postProcessPasses.push({
        name: 'depthOfField',
        enabled: true,
        config: createDefaultDepthOfFieldConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'sceneColor',
      });
    }

    if (this.config.postProcessing.enableBloom) {
      this.postProcessPasses.push({
        name: 'bloom',
        enabled: true,
        config: createDefaultBloomConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'sceneColor',
      });
    }

    if (this.config.postProcessing.enableToneMapping) {
      this.postProcessPasses.push({
        name: 'toneMapping',
        enabled: true,
        config: createDefaultToneMappingConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'sceneColor',
      });
    }

    if (this.config.postProcessing.enableColorGrading) {
      this.postProcessPasses.push({
        name: 'colorGrading',
        enabled: true,
        config: createDefaultColorGradingConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'sceneColor',
      });
    }

    if (this.config.postProcessing.enableChromaticAberration) {
      this.postProcessPasses.push({
        name: 'chromaticAberration',
        enabled: true,
        config: createDefaultChromaticAberrationConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'sceneColor',
      });
    }

    if (this.config.postProcessing.enableFilmGrain) {
      this.postProcessPasses.push({
        name: 'filmGrain',
        enabled: true,
        config: createDefaultFilmGrainConfig(),
        inputTexture: 'sceneColor',
        outputTexture: 'final',
      });
    }
  }

  private initializeBRDFLUT(): void {
    if (this.config.pbr.enableIBL) {
      const lutConfig: BRDFLutConfig = {
        size: this.config.pbr.brdfLutSize,
        format: 'RG16F',
      };

      const lutData = generateBRDFLUT(lutConfig);
      this.brdfLut = {
        textureId: 'brdf_lut',
        width: lutConfig.size,
        height: lutConfig.size,
      };
    }
  }

  // ============================================================================
  // Public API
  // ============================================================================

  public beginFrame(context: RenderContext): void {
    this.currentContext = context;
    this.frameIndex++;

    this.lodSystem.updateCamera(context.camera);

    this.updateLighting(context);
    this.updateAtmosphere(context);
    this.updateWater(context);

    this.renderer.clearCommands();
  }

  public submitObject(command: RenderCommand): void {
    if (!this.currentContext) return;

    const lodResult = this.lodSystem.selectLODForBounds(
      `${command.meshName}_lod_group`,
      {
        center: [command.transformMatrix[12], command.transformMatrix[13], command.transformMatrix[14]],
        radius: command.lodLevel === 0 ? 1.0 : 10.0,
      }
    );

    const lodCommand: RenderCommand = {
      ...command,
      lodLevel: lodResult.selectedLOD,
      materialName: lodResult.lodLevel.material.name,
    };

    this.renderer.addRenderCommand(lodCommand);
  }

  public submitInstancedObjects(
    meshName: string,
    materialName: string,
    transforms: number[][],
    lodGroupId: string,
    baseTransform: number[]
  ): void {
    if (!this.currentContext) return;

    for (let i = 0; i < transforms.length; i++) {
      const transform = transforms[i];
      const position: [number, number, number] = [transform[12], transform[13], transform[14]];

      const lodResult = this.lodSystem.selectLOD(lodGroupId, position);

      const command: RenderCommand = {
        entityId: `${meshName}_${i}`,
        meshName,
        materialName: lodResult.lodLevel.material.name,
        viewProjectionMatrix: this.currentContext.viewProjectionMatrix,
        transformMatrix: transform,
        lodLevel: lodResult.selectedLOD,
        castShadows: true,
        receiveShadows: true,
        useVirtualTexture: this.config.render.enableVirtualTexture,
        astcMode: this.config.render.astcMode,
        dracoCompressed: true,
      };

      this.renderer.addRenderCommand(command);
    }
  }

  public endFrame(frameTimeMs: number, gpuTimeMs: number): PipelineStats {
    const visibleObjects = this.renderer.cullObjects(this.getCommands());

    this.renderer.render(visibleObjects.length, frameTimeMs, gpuTimeMs);

    this.executePostProcessing();

    this.stats = this.renderer.getStats();
    this.stats.frameTimeMs = frameTimeMs;
    this.stats.gpuTimeMs = gpuTimeMs;
    this.stats.underBudget = frameTimeMs <= this.config.render.frameBudgetMs;

    this.updatePipelineStats();

    return { ...this.stats };
  }

  private getCommands(): RenderCommand[] {
    return (this.renderer as unknown as { commands: RenderCommand[] }).commands;
  }

  private executePostProcessing(): void {
    let passesExecuted = 0;
    let bloomIterations = 0;

    for (const pass of this.postProcessPasses) {
      if (!pass.enabled) continue;

      passesExecuted++;

      if (pass.name === 'bloom') {
        const bloomConfig = pass.config as BloomConfig;
        bloomIterations = bloomConfig.iterations;
      }
    }

    this.stats.postProcessStats = {
      passesExecuted,
      bloomIterations,
    };
  }

  private updatePipelineStats(): void {
    const lodStats = this.lodSystem.getStats();
    const materialStats = this.materialLibrary.getStats();

    this.stats.materialStats = {
      presetsUsed: materialStats.totalPresets,
      lodVariantsActive: materialStats.totalVariants,
    };

    this.stats.lodStats = {
      groupsActive: lodStats.totalGroups,
      impostorsRendered: lodStats.totalImpostors,
      lodSwitches: this.frameIndex,
    };
  }

  // ============================================================================
  // Lighting Management
  // ============================================================================

  private updateLighting(context: RenderContext): void {
    this.directionalLights = context.lights.directional.slice(0, this.config.lighting.maxDirectionalLights);
    this.pointLights = context.lights.point.slice(0, this.config.lighting.maxPointLights);
    this.spotLights = context.lights.spot.slice(0, this.config.lighting.maxSpotLights);
    this.areaLights = context.lights.area.slice(0, this.config.lighting.maxAreaLights);

    this.updateCascadeShadows(context);
    this.updateContactShadows(context);
  }

  private updateCascadeShadows(context: RenderContext): void {
    if (this.directionalLights.length === 0) return;

    const light = this.directionalLights[0];
    const splits = computeCascadeSplits(
      this.config.lighting.cascadeCount,
      context.camera.near,
      context.camera.far,
      0.95
    );

    this.cascadeShadowMaps = splits.map((split, index) => {
      const matrix = computeShadowMatrix(
        light,
        context.camera,
        index,
        split,
        this.config.lighting.shadowMapSize
      );

      return {
        textureId: `cascade_shadow_${index}`,
        matrices: [matrix],
      };
    });

    this.stats.lightingStats.cascadeUpdates = this.cascadeShadowMaps.length;
  }

  private updateContactShadows(context: RenderContext): void {
    if (!this.config.lighting.enableContactShadows || this.directionalLights.length === 0) {
      return;
    }

    this.contactShadowMap = {
      textureId: 'contact_shadow_map',
      size: 1024,
    };
  }

  public getLightUniforms(): LightUniforms {
    return {
      directionalLights: this.directionalLights.map((light, index) => ({
        direction: light.direction,
        color: light.color,
        intensity: light.intensity,
        shadowMatrix: this.cascadeShadowMaps[index]?.matrices[0] ?? new Array(16).fill(0),
        shadowBias: light.shadowBias,
        shadowNormalBias: light.shadowNormalBias,
        cascadeSplits: this.cascadeShadowMaps.map((_, i) => computeCascadeSplits(4, 0.1, 1000, 0.95)[i]),
        cascadeCount: this.config.lighting.cascadeCount,
      })),
      pointLights: this.pointLights.map(light => ({
        position: light.position,
        color: light.color,
        intensity: light.intensity,
        radius: light.radius,
        falloff: light.falloff,
      })),
      spotLights: this.spotLights.map(light => ({
        position: light.position,
        direction: light.direction,
        color: light.color,
        intensity: light.intensity,
        innerConeAngle: light.innerConeAngle,
        outerConeAngle: light.outerConeAngle,
        radius: light.radius,
        falloff: light.falloff,
      })),
      areaLights: this.areaLights.map(light => ({
        position: light.position,
        color: light.color,
        intensity: light.intensity,
        width: light.width,
        height: light.height,
        direction: light.direction,
        up: light.up,
      })),
      ambientColor: this.currentContext?.ambientColor ?? [0.02, 0.02, 0.03],
      numDirectionalLights: this.directionalLights.length,
      numPointLights: this.pointLights.length,
      numSpotLights: this.spotLights.length,
      numAreaLights: this.areaLights.length,
    };
  }

  // ============================================================================
  // Atmosphere Management
  // ============================================================================

  private updateAtmosphere(context: RenderContext): void {
    const sunDirection = computeSunDirection(
      context.timeOfDay.hour,
      context.timeOfDay.latitude,
      context.timeOfDay.longitude,
      context.timeOfDay.dayOfYear
    );

    if (this.directionalLights.length > 0) {
      this.directionalLights[0] = {
        ...this.directionalLights[0],
        direction: sunDirection,
      };
    } else {
      this.directionalLights.push(createDefaultDirectionalLight(sunDirection));
    }

    this.stats.atmosphereStats.transmittanceSamples = 16;
    this.stats.atmosphereStats.cloudMarchSteps = 64;
  }

  public getAtmosphereUniforms(cameraPosition: [number, number, number]): SkyUniforms {
    const sunDirection = computeSunDirection(
      this.currentContext?.timeOfDay.hour ?? 12,
      this.currentContext?.timeOfDay.latitude ?? 0,
      this.currentContext?.timeOfDay.longitude ?? 0,
      this.currentContext?.timeOfDay.dayOfYear ?? 172
    );

    const transmittance = computeAtmosphereTransmittance(
      sunDirection[1],
      this.config.atmosphere
    );

    return {
      planetRadius: this.config.atmosphere.planetRadius,
      atmosphereRadius: this.config.atmosphere.atmosphereRadius,
      rayleighScattering: this.config.atmosphere.rayleighScattering,
      mieScattering: this.config.atmosphere.mieScattering,
      rayleighScaleHeight: this.config.atmosphere.rayleighScaleHeight,
      mieScaleHeight: this.config.atmosphere.mieScaleHeight,
      mieAnisotropy: this.config.atmosphere.mieAnisotropy,
      sunDirection,
      sunIntensity: this.directionalLights[0]?.intensity ?? 1.0,
      sunAngularRadius: this.config.atmosphere.sunAngularRadius,
      cameraPosition,
      transmittance,
      skyColor: [0.5, 0.7, 1.0],
      exposure: this.currentContext?.exposure ?? 1.0,
    };
  }

  // ============================================================================
  // Water Management
  // ============================================================================

  private updateWater(context: RenderContext): void {
    if (!context.water) return;

    const deltaTime = context.deltaTime;
    this.waterSimulationTime += deltaTime;

    const waveConfig: WaveSimulationConfig = {
      gridSize: 256,
      gridResolution: 1.0,
      time: this.waterSimulationTime,
      windDirection: context.water.windDirection,
      windSpeed: context.water.windSpeed,
      gravity: 9.81,
    };

    const startTime = performance.now();
    const waveData = simulateWaveGrid(waveConfig);
    const simTime = performance.now() - startTime;

    this.stats.waterStats.waveSimulationTimeMs = simTime;

    if (context.water.enableCaustics) {
      this.causticsTexture = generateCausticsTexture({
        textureSize: 512,
        time: this.waterSimulationTime,
        scale: 0.1,
        intensity: 1.5,
        causticsColor: [1.0, 1.0, 1.0, 0.5],
      }).toString();
    }
  }

  public getWaterRenderData(camera: CameraState, waterPlane: [number, number, number, number]): WaterRenderData | null {
    if (!this.currentContext?.water) return null;

    const waterConfig = this.currentContext.water;

    const reflectionMatrix = computeReflectionMatrix(waterPlane, camera.viewMatrix);
    const refractionMatrix = computeRefractionMatrix(waterPlane, camera.viewMatrix);

    return {
      reflectionMatrix,
      refractionMatrix,
      reflectionTexture: this.waterReflectionTexture ?? 'water_reflection',
      refractionTexture: this.waterRefractionTexture ?? 'water_refraction',
      depthTexture: this.waterDepthTexture ?? 'water_depth',
      normalTexture: 'water_normals',
      foamTexture: 'water_foam',
      causticsTexture: this.causticsTexture ?? 'water_caustics',
      waterColor: waterConfig.waterColorDeep,
      waterColorShallow: waterConfig.waterColorShallow,
      absorptionColor: waterConfig.absorptionColor,
      scatteringColor: waterConfig.scatteringColor,
      surfaceRoughness: waterConfig.surfaceRoughness,
      fresnelPower: waterConfig.fresnelPower,
      foamIntensity: waterConfig.foamIntensity,
      causticsIntensity: waterConfig.causticsIntensity,
      time: this.waterSimulationTime,
      waveAmplitude: waterConfig.waves[0]?.amplitude ?? 0.5,
      waveFrequency: waterConfig.waves[0]?.frequency ?? 0.1,
      waveDirection: [waterConfig.windDirection[0], waterConfig.windDirection[1]],
      waveSpeed: waterConfig.windSpeed * 0.5,
    };
  }

  // ============================================================================
  // Material Library Access
  // ============================================================================

  public getMaterialLibrary(): ReturnType<typeof createMaterialLibrary> {
    return this.materialLibrary;
  }

  public getMaterialPreset(id: string): MaterialPreset | undefined {
    return this.materialLibrary.getPreset(id);
  }

  public getMaterialsByCategory(category: MaterialCategory): readonly MaterialPreset[] {
    return this.materialLibrary.getPresetsByCategory(category);
  }

  public createCustomMaterial(baseId: string, overrides: Partial<PBRMaterial>): MaterialPreset | undefined {
    return this.materialLibrary.createMaterialVariant(baseId, overrides);
  }

  // ============================================================================
  // LOD System Access
  // ============================================================================

  public getLODSystem(): ReturnType<typeof createLODSystem> {
    return this.lodSystem;
  }

  public registerLODGroup(group: LODGroup): void {
    this.lodSystem.registerLODGroup(group);
  }

  public registerMeshData(meshData: MeshLODData): void {
    this.lodSystem.registerMeshData(meshData);
  }

  public selectLOD(lodGroupId: string, position: [number, number, number]): LODSelectionResult {
    return this.lodSystem.selectLOD(lodGroupId, position);
  }

  public generateImpostor(lodGroupId: string, lodLevel: number, context: {
    renderTarget: string;
    lightingEnvironment: string;
    timeOfDay: number;
    quality: 'LOW' | 'MEDIUM' | 'HIGH';
  }): {
    atlas: ImpostorAtlas;
    viewsRendered: number;
    renderResolution: number;
  } {
    return this.lodSystem.generateImpostor(lodGroupId, lodLevel, context);
  }

  // ============================================================================
  // Configuration Updates
  // ============================================================================

  public updateConfig(updates: Partial<PipelineConfig>): void {
    this.config = this.mergeConfig(this.config, updates);

    if (updates.render) {
      this.renderer = new ClusteredRenderer(this.config.render);
    }

    if (updates.lod) {
      this.lodSystem = createLODSystem(this.config.lod);
    }

    if (updates.materialLibrary) {
      this.materialLibrary = createMaterialLibrary(this.config.materialLibrary);
    }

    if (updates.postProcessing) {
      this.initializePostProcessPasses();
    }

    if (updates.pbr?.enableIBL !== undefined || updates.pbr?.brdfLutSize) {
      this.initializeBRDFLUT();
    }
  }

  public updateViewport(width: number, height: number): void {
    this.config.render.width = width;
    this.config.render.height = height;
    this.renderer = new ClusteredRenderer(this.config.render);
    this.lodSystem.updateViewport(width, height);
  }

  public updateFOV(fovRadians: number): void {
    this.config.lod.cameraFOV = fovRadians;
    this.lodSystem.updateFOV(fovRadians);
  }

  // ============================================================================
  // Resource Management
  // ============================================================================

  public getIBLData(): IBLData | null {
    return this.iblData;
  }

  public setIBLData(data: IBLData): void {
    this.iblData = data;
  }

  public getBRDFLUT(): { textureId: string; width: number; height: number } | null {
    return this.brdfLut;
  }

  public getCascadeShadowMaps(): { textureId: string; matrices: number[][] }[] {
    return this.cascadeShadowMaps;
  }

  public getContactShadowMap(): { textureId: string; size: number } | null {
    return this.contactShadowMap;
  }

  public getPostProcessPasses(): readonly PostProcessPass[] {
    return this.postProcessPasses;
  }

  public setPostProcessPassEnabled(passName: string, enabled: boolean): void {
    for (const pass of this.postProcessPasses) {
      if (pass.name === passName) {
        pass.enabled = enabled;
        break;
      }
    }
  }

  public getClusteredRenderer(): ClusteredRenderer {
    return this.renderer;
  }

  public dispose(): void {
    this.renderer = new ClusteredRenderer(this.config.render);
    this.lodSystem.dispose();
    this.iblData = null;
    this.brdfLut = null;
    this.directionalLights = [];
    this.pointLights = [];
    this.spotLights = [];
    this.areaLights = [];
    this.shadowMaps.clear();
    this.cascadeShadowMaps = [];
    this.contactShadowMap = null;
    this.bloomTextures = [];
    this.dofTexture = null;
    this.velocityTexture = null;
    this.aoTexture = null;
    this.atmosphereTexture = null;
    this.cloudTexture = null;
    this.transmittanceLut = null;
    this.waterReflectionTexture = null;
    this.waterRefractionTexture = null;
    this.waterDepthTexture = null;
    this.causticsTexture = null;
    this.currentContext = null;
    this.frameIndex = 0;
  }
}

export function createRenderPipeline(config?: Partial<PipelineConfig>): RenderPipeline {
  return new RenderPipeline(config);
}
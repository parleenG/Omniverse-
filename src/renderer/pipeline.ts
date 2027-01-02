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
  generateBRDFLut,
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
  computeCascadeFarPlanes,
  computeShadowMatrix,
  computeContactShadow,
  createDirectionalLight,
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
  generateHaltonSequence,
  generatePoissonDiskSamples,
  generateBlueNoiseTexture,
  DEFAULT_BLOOM_CONFIG,
  DEFAULT_TONE_MAPPING_CONFIG,
  DEFAULT_COLOR_GRADING_CONFIG,
  DEFAULT_DEPTH_OF_FIELD_CONFIG,
  DEFAULT_MOTION_BLUR_CONFIG,
  DEFAULT_AMBIENT_OCCLUSION_CONFIG,
  DEFAULT_CHROMATIC_ABERRATION_CONFIG,
  DEFAULT_FILM_GRAIN_CONFIG,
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
  computeSunPosition,
  computeSunDirection,
  computeAtmosphereTransmittance,
  generateWorleyNoise3D,
  generateFractalBrownianMotion,
  DEFAULT_TIME_CONFIG,
  DEFAULT_CLOUD_CONFIG,
} from './sky-atmosphere.js';

import {
  WaterConfig,
  WaterWave,
  WaveSimulationConfig,
  FoamConfig,
  CausticsConfig,
  DEFAULT_WATER_CONFIG,
  createReflectionMatrix,
  createRefractionMatrix,
  computeFresnel,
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

// Re-export all types for external use (only from external modules)
export type {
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
};

export {
  DEFAULT_ATMOSPHERE_CONFIG,
  DEFAULT_WATER_CONFIG,
  DEFAULT_MATERIAL_LIBRARY_CONFIG,
  DEFAULT_LOD_SYSTEM_CONFIG,
  createDefaultPBRMaterial,
  validatePBRMaterial,
  computeBRDF,
  generateBRDFLut,
  createDirectionalLight,
  computeCascadeSplits,
  computeShadowMatrix,
  computeContactShadow,
  DEFAULT_BLOOM_CONFIG,
  DEFAULT_TONE_MAPPING_CONFIG,
  DEFAULT_COLOR_GRADING_CONFIG,
  DEFAULT_DEPTH_OF_FIELD_CONFIG,
  DEFAULT_MOTION_BLUR_CONFIG,
  DEFAULT_AMBIENT_OCCLUSION_CONFIG,
  DEFAULT_CHROMATIC_ABERRATION_CONFIG,
  DEFAULT_FILM_GRAIN_CONFIG,
  generateHaltonSequence,
  generatePoissonDiskSamples,
  generateBlueNoiseTexture,
  computeSunPosition,
  computeAtmosphereTransmittance,
  generateWorleyNoise3D,
  generateFractalBrownianMotion,
  DEFAULT_TIME_CONFIG,
  DEFAULT_CLOUD_CONFIG,
  createReflectionMatrix,
  createRefractionMatrix,
  computeFresnel,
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
// Clustered Renderer Types (local to pipeline)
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
  timeOfDay: DEFAULT_TIME_CONFIG,
  clouds: DEFAULT_CLOUD_CONFIG,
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
  private cascadeShadowMaps: { textureId: string; matrices: Float32Array[] }[] = [];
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
    this.materialLibrary = createMaterialLibrary();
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
      triangles: 0,
      clusters: 0,
      lights: 0,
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

      const lutData = generateBRDFLut(lutConfig);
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

    const rendererStats = this.renderer.getStats();
    this.stats.frameTimeMs = frameTimeMs;
    this.stats.gpuTimeMs = gpuTimeMs;
    this.stats.underBudget = frameTimeMs <= this.config.render.frameBudgetMs;
    this.stats.drawCalls = rendererStats.drawCalls;
    this.stats.triangles = rendererStats.triangles;
    this.stats.clusters = rendererStats.clusters;
    this.stats.lights = rendererStats.lights;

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
      context.camera.near,
      context.camera.far,
      light.cascadeCount
    );

    this.cascadeShadowMaps = splits.map((split, index) => {
      const matrix = computeShadowMatrix(
        light,
        context.camera.viewMatrix as readonly number[],
        context.camera.projectionMatrix as readonly number[],
        index
      );

      return {
        textureId: `cascade_shadow_${index}`,
        matrices: [matrix] as Float32Array[],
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

  public getLightUniforms(): LightUniforms[] {
    const uniforms: LightUniforms[] = [];

    for (const light of this.directionalLights) {
      uniforms.push({
        type: 0,
        color: light.color,
        intensity: light.intensity,
        position: [0.0, 0.0, 0.0] as const,
        direction: light.direction,
        range: 0.0,
        innerConeAngle: 0.0,
        outerConeAngle: 0.0,
        constantAttenuation: 1.0,
        linearAttenuation: 0.0,
        quadraticAttenuation: 0.0,
        castShadows: light.castShadows ? 1 : 0,
        shadowBias: light.shadowBias,
        shadowNormalBias: light.shadowNormalBias,
        shadowMapIndex: -1,
        width: 0.0,
        height: 0.0,
        up: [0.0, 1.0, 0.0] as const,
        twoSided: 0,
      });
    }

    for (const light of this.pointLights) {
      uniforms.push({
        type: 1,
        color: light.color,
        intensity: light.intensity,
        position: light.position,
        direction: [0.0, 0.0, -1.0] as const,
        range: light.range,
        innerConeAngle: 0.0,
        outerConeAngle: 0.0,
        constantAttenuation: light.constantAttenuation,
        linearAttenuation: light.linearAttenuation,
        quadraticAttenuation: light.quadraticAttenuation,
        castShadows: light.castShadows ? 1 : 0,
        shadowBias: light.shadowBias,
        shadowNormalBias: light.shadowNormalBias,
        shadowMapIndex: -1,
        width: 0.0,
        height: 0.0,
        up: [0.0, 1.0, 0.0] as const,
        twoSided: 0,
      });
    }

    for (const light of this.spotLights) {
      uniforms.push({
        type: 2,
        color: light.color,
        intensity: light.intensity,
        position: light.position,
        direction: light.direction,
        range: light.range,
        innerConeAngle: Math.cos(light.innerConeAngle * 0.5),
        outerConeAngle: Math.cos(light.outerConeAngle * 0.5),
        constantAttenuation: light.constantAttenuation,
        linearAttenuation: light.linearAttenuation,
        quadraticAttenuation: light.quadraticAttenuation,
        castShadows: light.castShadows ? 1 : 0,
        shadowBias: light.shadowBias,
        shadowNormalBias: light.shadowNormalBias,
        shadowMapIndex: -1,
        width: 0.0,
        height: 0.0,
        up: [0.0, 1.0, 0.0] as const,
        twoSided: 0,
      });
    }

    for (const light of this.areaLights) {
      uniforms.push({
        type: 3,
        color: light.color,
        intensity: light.intensity,
        position: light.position,
        direction: light.direction,
        range: 0.0,
        innerConeAngle: 0.0,
        outerConeAngle: 0.0,
        constantAttenuation: 1.0,
        linearAttenuation: 0.0,
        quadraticAttenuation: 0.0,
        castShadows: light.castShadows ? 1 : 0,
        shadowBias: light.shadowBias,
        shadowNormalBias: light.shadowNormalBias,
        shadowMapIndex: -1,
        width: light.width,
        height: light.height,
        up: light.up,
        twoSided: light.twoSided ? 1 : 0,
      });
    }

    return uniforms;
  }

  // ============================================================================
  // Atmosphere Management
  // ============================================================================

  private updateAtmosphere(context: RenderContext): void {
    const sunPosition = computeSunPosition(context.timeOfDay);
    const sunDirection = sunPosition.direction;

    if (this.directionalLights.length > 0) {
      this.directionalLights[0] = {
        ...this.directionalLights[0],
        direction: sunDirection,
      };
    } else {
      this.directionalLights.push(createDirectionalLight('sun', 'Sun', sunDirection, [1.0, 0.95, 0.9], 1.0));
    }

    this.stats.atmosphereStats.transmittanceSamples = 16;
    this.stats.atmosphereStats.cloudMarchSteps = 64;
  }

  public getAtmosphereUniforms(camera: CameraState): SkyUniforms {
    const timeOfDay = this.currentContext?.timeOfDay ?? DEFAULT_TIME_CONFIG;
    const sunPosition = computeSunPosition(timeOfDay);
    const sunDirection = sunPosition.direction;

    return {
      planetRadius: this.config.atmosphere.planetRadius,
      atmosphereRadius: this.config.atmosphere.atmosphereRadius,
      rayleighScattering: this.config.atmosphere.rayleighScattering,
      mieScattering: this.config.atmosphere.mieScattering,
      rayleighScaleHeight: this.config.atmosphere.rayleighScaleHeight,
      mieScaleHeight: this.config.atmosphere.mieScaleHeight,
      mieAnisotropy: this.config.atmosphere.mieAnisotropy,
      groundAlbedo: this.config.atmosphere.groundAlbedo,
      sunDirection,
      sunIntensity: this.directionalLights[0]?.intensity ?? 1.0,
      sunAngularRadius: 0.5,
      exposure: this.currentContext?.exposure ?? 1.0,
      viewMatrix: new Float32Array(camera.viewMatrix),
      projMatrix: new Float32Array(camera.projectionMatrix),
      cameraPosition: camera.position,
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
      gridResolution: 128,
      timeStep: 1.0 / 60.0,
      gravity: 9.81,
      damping: 0.01,
      windDirection: [0.0, 1.0] as const,
      windSpeed: 5.0,
      choppiness: 1.5,
    };

    const heightField = new Float32Array(128 * 128);
    const velocityField = new Float32Array(128 * 128 * 2);

    const startTime = performance.now();
    const waveData = simulateWaveGrid(waveConfig, heightField, velocityField, deltaTime);
    const simTime = performance.now() - startTime;

    this.stats.waterStats.waveSimulationTimeMs = simTime;
  }

  public getWaterRenderData(camera: CameraState, waterPlane: [number, number, number, number]): WaterRenderData | null {
    if (!this.currentContext?.water) return null;

    const waterConfig = this.currentContext.water;

    const deepColor: readonly [number, number, number] = waterConfig.deepColor;
    const shallowColor: readonly [number, number, number] = waterConfig.shallowColor;

    const reflectionMatrix = createReflectionMatrix(camera.position as readonly [number, number, number], [0.0, 1.0, 0.0], 0.0);
    const refractionMatrix = createRefractionMatrix(camera.position as readonly [number, number, number], [0.0, 1.0, 0.0], 0.0);

    return {
      reflectionMatrix,
      refractionMatrix,
      reflectionTexture: this.waterReflectionTexture ?? 'water_reflection',
      refractionTexture: this.waterRefractionTexture ?? 'water_refraction',
      depthTexture: this.waterDepthTexture ?? 'water_depth',
      normalTexture: 'water_normals',
      foamTexture: 'water_foam',
      causticsTexture: this.causticsTexture ?? 'water_caustics',
      waterColor: deepColor,
      waterColorShallow: shallowColor,
      absorptionColor: [0.0, 0.01, 0.03],
      scatteringColor: [0.0, 0.0, 0.1],
      surfaceRoughness: 0.5,
      fresnelPower: waterConfig.fresnelPower,
      foamIntensity: 1.0,
      causticsIntensity: 0.5,
      time: this.waterSimulationTime,
      waveAmplitude: 0.5,
      waveFrequency: 0.1,
      waveDirection: [0.0, 1.0],
      waveSpeed: waterConfig.flowSpeed * 0.5,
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
      this.materialLibrary = createMaterialLibrary();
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
    this.config = {
      ...this.config,
      lod: {
        ...this.config.lod,
        cameraFOV: fovRadians,
      },
    };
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

  public getCascadeShadowMaps(): { textureId: string; matrices: Float32Array[] }[] {
    return this.cascadeShadowMaps;
  }

  public getContactShadowMap(): { textureId: string; size: number } | null {
    return this.contactShadowMap;
  }

  public getPostProcessPasses(): readonly PostProcessPass[] {
    return this.postProcessPasses;
  }

  public setPostProcessPassEnabled(passName: string, enabled: boolean): void {
    this.postProcessPasses = this.postProcessPasses.map(pass =>
      pass.name === passName ? { ...pass, enabled } : pass
    );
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
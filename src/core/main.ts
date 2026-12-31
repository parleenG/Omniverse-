/**
 * Omniverse Chronicles - Main Entry Point
 *
 * AAA Open-World 3D Third-Person Mobile Game
 * Multiverse & Simulation-Aware NPCs
 * 16:9 Landscape, 60 FPS, 8ms frame budget
 */

import { GameLoop, createGameLoop, GameLoopConfig, GameLoopCallbacks, PerformanceMetrics } from './game-loop.js';
import { FrameBudgetMonitor, createFrameBudgetMonitor, FrameBudgetConfig, BudgetStatus, QualityPreset } from './frame-budget.js';
import { World, createWorld, WorldConfig } from './ecs/world.js';
import { EntityManager } from './ecs/entity.js';
import { Registry } from './ecs/registry.js';
import { ClusteredRenderer, createClusteredRenderer, RenderConfig, RenderStats } from '../renderer/pipeline.js';
import { TBDRRenderer, createTBDRRenderer, TBDRConfig } from '../renderer/tbdr.js';
import { Character, Stats, Ability, createCharacter } from '../characters/classes.js';
import { ARCHETYPES, ArchetypeId } from '../characters/archetypes.js';
import { Weapon, createWeapon, WEAPONS } from '../combat/weapons.js';
import { ProjectilePool, createProjectilePool, PROJECTILE_CONFIGS } from '../combat/projectiles.js';
import { Hitbox, checkHit } from '../combat/hitbox.js';
import { TimeTravelSystem, createTimeTravelSystem, UniverseState } from '../multiverse/timeline.js';
import { MultiverseSyncManager, createMultiverseSyncManager } from '../multiverse/statesync.js';
import { WeatherSystem, createWeatherSystem, WeatherKind } from '../weather/weather-system.js';
import { NPCConsciousness, createNPCConsciousness, ConsciousnessState } from '../ai/consciousness.js';

// ============================================================================
// Configuration
// ============================================================================

export interface GameConfig {
  /** Render configuration */
  render: Partial<RenderConfig>;
  /** TBDR configuration */
  tbdr: Partial<TBDRConfig>;
  /** Game loop configuration */
  gameLoop: Partial<GameLoopConfig>;
  /** Frame budget configuration */
  frameBudget: Partial<FrameBudgetConfig>;
  /** World configuration */
  world: Partial<WorldConfig>;
  /** Initial universe ID */
  initialUniverseId: string;
  /** Enable debug overlays */
  debug: boolean;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  render: {
    width: 1920,
    height: 1080,
    clusterGrid: [16, 9, 24],
    tileSize: 64,
    frameBudgetMs: 8.0,
    maxLights: 64,
    enableVirtualTextures: true,
    enablePostProcessing: true,
  },
  tbdr: {
    tileWidth: 64,
    tileHeight: 64,
    tilesX: 30,
    tilesY: 17,
    depthSlices: 24,
    vendor: 'auto',
  },
  gameLoop: {
    targetFPS: 60,
    frameBudgetMs: 8.0,
    fixedTimestepMs: 1000 / 60,
    maxSubSteps: 5,
    enableInterpolation: true,
  },
  frameBudget: {
    budgetMs: 8.0,
    warningThresholdPercent: 80,
    criticalThresholdPercent: 100,
    framesOverBudgetForAction: 30,
    autoQualityScaling: true,
  },
  world: {
    maxEntities: 100000,
    enableDifferentialState: true,
    enableEventSourcing: true,
  },
  initialUniverseId: 'prime',
  debug: false,
};

// ============================================================================
// Game State
// ============================================================================

export interface GameState {
  /** Current game phase */
  phase: 'loading' | 'running' | 'paused' | 'menu' | 'cutscene';
  /** Current universe ID */
  universeId: string;
  /** Player entity ID */
  playerEntityId: string | null;
  /** Active archetype */
  activeArchetype: ArchetypeId | null;
  /** Current quality preset */
  qualityPreset: QualityPreset;
  /** Frame budget status */
  budgetStatus: BudgetStatus;
  /** Performance metrics */
  performanceMetrics: PerformanceMetrics;
  /** Render stats */
  renderStats: RenderStats | null;
}

// ============================================================================
// Game Engine Class
// ============================================================================

export class GameEngine {
  private config: GameConfig;
  private state: GameState;
  private gameLoop: GameLoop;
  private frameBudgetMonitor: FrameBudgetMonitor;
  private world: World;
  private renderer: ClusteredRenderer;
  private tbdrRenderer: TBDRRenderer;
  private timeTravelSystem: TimeTravelSystem;
  private multiverseSync: MultiverseSyncManager;
  private weatherSystem: WeatherSystem;
  private playerEntityId: string | null = null;
  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  private gl: WebGL2RenderingContext | WebGPURenderingContext | null = null;
  private isInitialized = false;
  private loadingProgress = 0;
  private assetLoadQueue: Promise<void>[] = [];

  constructor(config: Partial<GameConfig> = {}) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.state = this.createInitialState();

    // Initialize frame budget monitor
    this.frameBudgetMonitor = createFrameBudgetMonitor({
      ...this.config.frameBudget,
      onWarning: (frameTime, budget, consecutive) => this.onFrameBudgetWarning(frameTime, budget, consecutive),
      onCritical: (frameTime, budget, consecutive) => this.onFrameBudgetCritical(frameTime, budget, consecutive),
      onReduceQuality: (level) => this.onReduceQuality(level),
      onIncreaseQuality: (level) => this.onIncreaseQuality(level),
    });

    // Initialize game loop
    this.gameLoop = createGameLoop(this.config.gameLoop, {
      onUpdate: (deltaTime, tick) => this.onUpdate(deltaTime, tick),
      onRender: (interpolationAlpha, deltaTime) => this.onRender(interpolationAlpha, deltaTime),
      onStart: () => this.onGameLoopStart(),
      onStop: () => this.onGameLoopStop(),
      onPauseChange: (isPaused) => this.onPauseChange(isPaused),
    });

    // Initialize core systems
    this.world = createWorld(this.config.world);
    this.renderer = createClusteredRenderer(this.config.render);
    this.tbdrRenderer = createTBDRRenderer(this.config.tbdr);
    this.timeTravelSystem = createTimeTravelSystem(this.config.initialUniverseId);
    this.multiverseSync = createMultiverseSyncManager(this.config.initialUniverseId);
    this.weatherSystem = createWeatherSystem();

    // Set up multiverse sync with world
    this.setupMultiverseSync();

    // Initialize quality preset
    this.state.qualityPreset = this.frameBudgetMonitor.getQualityPreset();
  }

  private createInitialState(): GameState {
    return {
      phase: 'loading',
      universeId: this.config.initialUniverseId,
      playerEntityId: null,
      activeArchetype: null,
      qualityPreset: QUALITY_PRESETS[1], // High
      budgetStatus: {
        currentFrameTimeMs: 0,
        averageFrameTimeMs: 0,
        budgetMs: 8.0,
        usagePercent: 0,
        warningThresholdMs: 6.4,
        criticalThresholdMs: 8.0,
        consecutiveOverBudget: 0,
        totalFramesOverBudget: 0,
        framesSinceOverBudget: 0,
        qualityLevel: 0.85,
        status: 'good',
      },
      performanceMetrics: {
        fps: 0,
        frameTimeMs: 0,
        avgFrameTimeMs: 0,
        minFrameTimeMs: 0,
        maxFrameTimeMs: 0,
        frameTimeVariance: 0,
        framesOverBudget: 0,
        framesOverBudgetPercent: 0,
        memoryUsageMB: 0,
        memoryPressure: 0,
        gcCount: 0,
        tickRate: 0,
      },
      renderStats: null,
    };
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  /**
   * Initialize the game engine
   */
  public async initialize(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<void> {
    if (this.isInitialized) {
      console.warn('GameEngine already initialized');
      return;
    }

    this.canvas = canvas;
    this.state.phase = 'loading';

    try {
      // Initialize WebGL/WebGPU context
      await this.initializeGraphicsContext();

      // Initialize renderer
      await this.renderer.initialize(this.gl!);
      await this.tbdrRenderer.initialize(this.gl!);

      // Load core assets
      await this.loadCoreAssets();

      // Create player entity
      await this.createPlayer();

      // Initialize weather system
      this.weatherSystem.initialize();

      // Start game loop
      this.state.phase = 'running';
      this.gameLoop.start();

      this.isInitialized = true;

      if (this.config.debug) {
        console.log('[GameEngine] Initialized successfully');
      }
    } catch (error) {
      console.error('[GameEngine] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Initialize WebGL2 or WebGPU context
   */
  private async initializeGraphicsContext(): Promise<void> {
    if (!this.canvas) {
      throw new Error('Canvas not provided');
    }

    // Try WebGPU first, fallback to WebGL2
    if ('gpu' in navigator) {
      try {
        const adapter = await (navigator as any).gpu.requestAdapter({
          powerPreference: 'high-performance',
        });
        if (adapter) {
          const device = await adapter.requestDevice();
          const context = this.canvas.getContext('webgpu');
          if (context) {
            context.configure({
              device,
              format: navigator.gpu.getPreferredCanvasFormat(),
              alphaMode: 'premultiplied',
            });
            this.gl = context as any;
            console.log('[GameEngine] Using WebGPU');
            return;
          }
        }
      } catch (e) {
        console.warn('[GameEngine] WebGPU initialization failed, falling back to WebGL2:', e);
      }
    }

    // WebGL2 fallback
    const gl = this.canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: true,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      throw new Error('Failed to create WebGL2 context');
    }

    // Configure WebGL2
    gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('WEBGL_depth_texture');
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clearDepth(1.0);

    this.gl = gl;
    console.log('[GameEngine] Using WebGL2');
  }

  /**
   * Load core assets (shaders, textures, models)
   */
  private async loadCoreAssets(): Promise<void> {
    this.loadingProgress = 0;
    this.assetLoadQueue = [];

    // Load shaders
    this.assetLoadQueue.push(this.loadShaders());

    // Load environment maps
    this.assetLoadQueue.push(this.loadEnvironmentMaps());

    // Load default textures
    this.assetLoadQueue.push(this.loadDefaultTextures());

    // Wait for all assets
    await Promise.all(this.assetLoadQueue);
    this.loadingProgress = 100;
  }

  private async loadShaders(): Promise<void> {
    // Shader loading would happen here
    // For now, simulate async loading
    await new Promise(resolve => setTimeout(resolve, 100));
    this.loadingProgress += 25;
  }

  private async loadEnvironmentMaps(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 100));
    this.loadingProgress += 25;
  }

  private async loadDefaultTextures(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 100));
    this.loadingProgress += 25;
  }

  /**
   * Create player entity with default archetype
   */
  private async createPlayer(): Promise<void> {
    // Create player entity in ECS
    this.playerEntityId = this.world.createEntity('player');
    this.state.playerEntityId = this.playerEntityId;

    // Add core components
    this.world.addComponent(this.playerEntityId, 'Transform', {
      position: [0, 0, 0],
      rotation: [0, 0, 0, 1],
      scale: [1, 1, 1],
    });

    this.world.addComponent(this.playerEntityId, 'Character', {
      archetype: 'anchor', // Default archetype
      stats: {
        health: 100,
        maxHealth: 100,
        energy: 100,
        maxEnergy: 100,
        strength: 10,
        agility: 10,
        intellect: 10,
        willpower: 10,
      },
      level: 1,
      experience: 0,
    });

    this.world.addComponent(this.playerEntityId, 'PlayerController', {
      moveInput: [0, 0],
      lookInput: [0, 0],
      isSprinting: false,
      isCrouching: false,
    });

    this.world.addComponent(this.playerEntityId, 'Camera', {
      fov: 75,
      near: 0.1,
      far: 1000,
      offset: [0, 1.7, 0],
    });

    this.state.activeArchetype = 'anchor';

    if (this.config.debug) {
      console.log('[GameEngine] Player created:', this.playerEntityId);
    }
  }

  /**
   * Set up multiverse synchronization
   */
  private setupMultiverseSync(): void {
    // Register world state provider with multiverse sync
    this.multiverseSync.registerUniverse(this.config.initialUniverseId, {
      getState: () => this.world.exportState(),
      applyPatch: (patch) => this.world.importState(patch),
    });

    // Listen for timeline changes
    this.timeTravelSystem.onTimelineChange = (newUniverseId) => {
      this.onUniverseChange(newUniverseId);
    };
  }

  // ============================================================================
  // Game Loop Callbacks
  // ============================================================================

  private onUpdate(deltaTime: number, tick: number): void {
    const frameStart = performance.now();

    // Update weather system
    this.weatherSystem.update(deltaTime / 1000);

    // Update world simulation
    this.world.tick(deltaTime / 1000);

    // Update time travel system
    this.timeTravelSystem.update(deltaTime / 1000);

    // Update multiverse sync
    this.multiverseSync.update(deltaTime / 1000);

    // Update NPC consciousness
    this.updateNPCs(deltaTime / 1000);

    // Update combat systems
    this.updateCombat(deltaTime / 1000);

    // Record simulation time for frame budget
    const simulationTime = performance.now() - frameStart;
    this.frameBudgetMonitor.recordFrame(0, simulationTime); // Render time added in onRender
  }

  private onRender(interpolationAlpha: number, deltaTime: number): void {
    const renderStart = performance.now();

    if (!this.gl || !this.playerEntityId) return;

    // Get camera data
    const camera = this.world.getComponent(this.playerEntityId, 'Camera');
    const transform = this.world.getComponent(this.playerEntityId, 'Transform');

    if (!camera || !transform) return;

    // Prepare render data
    const renderData = this.prepareRenderData(camera, transform, interpolationAlpha);

    // Render via clustered forward pipeline
    this.renderer.render(renderData);

    // Apply TBDR optimizations
    this.tbdrRenderer.optimizeFrame(renderData);

    // Present frame
    this.presentFrame();

    // Record render time
    const renderTime = performance.now() - renderStart;
    const simTime = this.frameBudgetMonitor.getAverageSimulationTime(1);
    this.frameBudgetMonitor.recordFrame(renderTime, simTime);

    // Update render stats
    this.state.renderStats = this.renderer.getStats();
  }

  private prepareRenderData(camera: any, transform: any, interpolationAlpha: number): any {
    // Interpolate transform for smooth rendering
    const previousTransform = this.world.getComponent(this.playerEntityId!, 'PreviousTransform');
    let viewPosition = transform.position;
    let viewRotation = transform.rotation;

    if (previousTransform && interpolationAlpha < 1.0) {
      viewPosition = this.lerpVec3(previousTransform.position, transform.position, interpolationAlpha);
      viewRotation = this.slerpQuat(previousTransform.rotation, transform.rotation, interpolationAlpha);
    }

    return {
      camera: {
        position: viewPosition,
        rotation: viewRotation,
        projection: this.computeProjectionMatrix(camera),
        view: this.computeViewMatrix(viewPosition, viewRotation),
        frustum: this.computeFrustumPlanes(viewPosition, viewRotation, camera),
      },
      lights: this.collectLights(),
      entities: this.collectRenderableEntities(),
      weather: this.weatherSystem.getRenderData(),
      time: performance.now() / 1000,
      deltaTime: deltaTime / 1000,
    };
  }

  private collectLights(): any[] {
    // Collect lights from world
    return [];
  }

  private collectRenderableEntities(): any[] {
    // Collect entities with renderable components
    return [];
  }

  private computeProjectionMatrix(camera: any): Float32Array {
    const aspect = this.config.render.width! / this.config.render.height!;
    const fov = camera.fov * Math.PI / 180;
    const near = camera.near;
    const far = camera.far;

    const f = 1.0 / Math.tan(fov / 2);
    const matrix = new Float32Array(16);
    matrix[0] = f / aspect;
    matrix[5] = f;
    matrix[10] = (far + near) / (near - far);
    matrix[11] = -1;
    matrix[14] = (2 * far * near) / (near - far);
    matrix[15] = 0;
    return matrix;
  }

  private computeViewMatrix(position: number[], rotation: number[]): Float32Array {
    const matrix = new Float32Array(16);
    // Simplified view matrix computation
    matrix[0] = 1; matrix[5] = 1; matrix[10] = 1; matrix[15] = 1;
    matrix[12] = -position[0];
    matrix[13] = -position[1];
    matrix[14] = -position[2];
    return matrix;
  }

  private computeFrustumPlanes(position: number[], rotation: number[], camera: any): Float32Array {
    return new Float32Array(24); // 6 planes * 4 components
  }

  private lerpVec3(a: number[], b: number[], t: number): number[] {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
  }

  private slerpQuat(a: number[], b: number[], t: number): number[] {
    // Simplified quaternion slerp
    const dot = a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3];
    const theta = Math.acos(Math.max(-1, Math.min(1, dot))) * t;
    const sinTheta = Math.sin(theta);
    const sinTheta0 = Math.sin(Math.acos(Math.max(-1, Math.min(1, dot))) - theta);

    return [
      (a[0] * sinTheta0 + b[0] * sinTheta) / Math.sin(Math.acos(Math.max(-1, Math.min(1, dot)))),
      (a[1] * sinTheta0 + b[1] * sinTheta) / Math.sin(Math.acos(Math.max(-1, Math.min(1, dot)))),
      (a[2] * sinTheta0 + b[2] * sinTheta) / Math.sin(Math.acos(Math.max(-1, Math.min(1, dot)))),
      (a[3] * sinTheta0 + b[3] * sinTheta) / Math.sin(Math.acos(Math.max(-1, Math.min(1, dot)))),
    ];
  }

  private presentFrame(): void {
    // Swap buffers / present
    if (this.gl instanceof WebGL2RenderingContext) {
      // WebGL2: frame presented automatically
    }
  }

  private updateNPCs(deltaTime: number): void {
    // Update all NPC consciousness instances
    // This would iterate over entities with Consciousness component
  }

  private updateCombat(deltaTime: number): void {
    // Update combat systems: projectiles, hitboxes, effects
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  private onGameLoopStart(): void {
    if (this.config.debug) {
      console.log('[GameEngine] Game loop started');
    }
  }

  private onGameLoopStop(): void {
    if (this.config.debug) {
      console.log('[GameEngine] Game loop stopped');
    }
  }

  private onPauseChange(isPaused: boolean): void {
    this.state.phase = isPaused ? 'paused' : 'running';
    if (this.config.debug) {
      console.log('[GameEngine] Pause changed:', isPaused);
    }
  }

  private onFrameBudgetWarning(frameTime: number, budget: number, consecutive: number): void {
    if (this.config.debug) {
      console.warn(`[GameEngine] Frame budget warning: ${frameTime.toFixed(2)}ms > ${budget}ms (${consecutive} consecutive)`);
    }
  }

  private onFrameBudgetCritical(frameTime: number, budget: number, consecutive: number): void {
    if (this.config.debug) {
      console.error(`[GameEngine] Frame budget CRITICAL: ${frameTime.toFixed(2)}ms > ${budget}ms (${consecutive} consecutive)`);
    }
  }

  private onReduceQuality(level: number): void {
    const preset = this.frameBudgetMonitor.getQualityPreset();
    this.state.qualityPreset = preset;
    this.applyQualityPreset(preset);

    if (this.config.debug) {
      console.log('[GameEngine] Quality reduced to:', preset.name);
    }
  }

  private onIncreaseQuality(level: number): void {
    const preset = this.frameBudgetMonitor.getQualityPreset();
    this.state.qualityPreset = preset;
    this.applyQualityPreset(preset);

    if (this.config.debug) {
      console.log('[GameEngine] Quality increased to:', preset.name);
    }
  }

  private applyQualityPreset(preset: QualityPreset): void {
    // Apply quality settings to renderer
    this.renderer.setQuality(preset);

    // Update TBDR config
    this.tbdrRenderer.setQuality(preset);
  }

  private onUniverseChange(newUniverseId: string): void {
    this.state.universeId = newUniverseId;

    // Reload world state for new universe
    const universeState = this.timeTravelSystem.getUniverseState(newUniverseId);
    if (universeState) {
      this.world.importState(universeState);
    }

    if (this.config.debug) {
      console.log('[GameEngine] Universe changed to:', newUniverseId);
    }
  }

  // ============================================================================
  // Public API
  // ============================================================================

  /**
   * Get current game state
   */
  public getState(): Readonly<GameState> {
    this.updateState();
    return { ...this.state };
  }

  private updateState(): void {
    this.state.budgetStatus = this.frameBudgetMonitor.getStatus();
    this.state.performanceMetrics = this.gameLoop.getPerformanceMetrics();
    this.state.qualityPreset = this.frameBudgetMonitor.getQualityPreset();
  }

  /**
   * Change player archetype
   */
  public setPlayerArchetype(archetypeId: ArchetypeId): void {
    if (!this.playerEntityId) return;

    const archetype = ARCHETYPES.find(a => a.id === archetypeId);
    if (!archetype) return;

    this.world.addComponent(this.playerEntityId, 'Character', {
      archetype: archetypeId,
      stats: this.getArchetypeBaseStats(archetypeId),
      level: 1,
      experience: 0,
    });

    this.state.activeArchetype = archetypeId;

    if (this.config.debug) {
      console.log('[GameEngine] Player archetype changed to:', archetypeId);
    }
  }

  private getArchetypeBaseStats(archetypeId: ArchetypeId): Stats {
    const baseStats: Record<ArchetypeId, Stats> = {
      anchor: { health: 150, maxHealth: 150, energy: 80, maxEnergy: 80, strength: 15, agility: 8, intellect: 8, willpower: 12 },
      synthetic: { health: 100, maxHealth: 100, energy: 120, maxEnergy: 120, strength: 12, agility: 14, intellect: 10, willpower: 8 },
      weaver: { health: 80, maxHealth: 80, energy: 150, maxEnergy: 150, strength: 8, agility: 12, intellect: 15, willpower: 10 },
      herald: { health: 110, maxHealth: 110, energy: 100, maxEnergy: 100, strength: 10, agility: 10, intellect: 12, willpower: 14 },
      drifter: { health: 90, maxHealth: 90, energy: 110, maxEnergy: 110, strength: 10, agility: 15, intellect: 10, willpower: 10 },
    };
    return baseStats[archetypeId];
  }

  /**
   * Trigger time travel to a specific tick
   */
  public async timeTravel(targetTick: number, targetUniverseId?: string): Promise<void> {
    const result = this.timeTravelSystem.jumpToTick(targetTick, targetUniverseId);
    if (result.success) {
      this.onUniverseChange(result.universeId!);
    } else {
      throw new Error(result.error || 'Time travel failed');
    }
  }

  /**
   * Create a new timeline branch
   */
  public createTimelineBranch(name: string): string {
    return this.timeTravelSystem.createBranch(name);
  }

  /**
   * Save game state
   */
  public async saveGame(slot: number): Promise<void> {
    const saveData = {
      version: 1,
      timestamp: Date.now(),
      universeId: this.state.universeId,
      playerEntityId: this.playerEntityId,
      activeArchetype: this.state.activeArchetype,
      worldState: this.world.exportState(),
      timelineState: this.timeTravelSystem.exportState(),
      weatherState: this.weatherSystem.exportState(),
      qualityPreset: this.state.qualityPreset.name,
    };

    // Save to storage (IndexedDB, AsyncStorage, etc.)
    await this.saveToStorage(`save_${slot}`, saveData);

    if (this.config.debug) {
      console.log('[GameEngine] Game saved to slot', slot);
    }
  }

  /**
   * Load game state
   */
  public async loadGame(slot: number): Promise<void> {
    const saveData = await this.loadFromStorage(`save_${slot}`);
    if (!saveData) {
      throw new Error('Save not found');
    }

    this.state.universeId = saveData.universeId;
    this.state.activeArchetype = saveData.activeArchetype;

    this.world.importState(saveData.worldState);
    this.timeTravelSystem.importState(saveData.timelineState);
    this.weatherSystem.importState(saveData.weatherState);

    // Recreate player if needed
    if (saveData.playerEntityId) {
      this.playerEntityId = saveData.playerEntityId;
      this.state.playerEntityId = this.playerEntityId;
    }

    this.frameBudgetMonitor.setQualityLevel(this.getQualityLevelFromName(saveData.qualityPreset));

    if (this.config.debug) {
      console.log('[GameEngine] Game loaded from slot', slot);
    }
  }

  private getQualityLevelFromName(name: string): number {
    const preset = QUALITY_PRESETS.find(p => p.name === name);
    return preset ? preset.level : 0.85;
  }

  private async saveToStorage(key: string, data: any): Promise<void> {
    // Implementation depends on platform (IndexedDB, AsyncStorage, FileSystem)
    if (typeof indexedDB !== 'undefined') {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open('OmniverseChronicles', 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('saves');
        };
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(data, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      });
    }
    // Fallback for other platforms
    localStorage.setItem(key, JSON.stringify(data));
  }

  private async loadFromStorage(key: string): Promise<any | null> {
    if (typeof indexedDB !== 'undefined') {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open('OmniverseChronicles', 1);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('saves', 'readonly');
          const getRequest = tx.objectStore('saves').get(key);
          getRequest.onsuccess = () => resolve(getRequest.result || null);
          getRequest.onerror = () => reject(getRequest.error);
        };
        request.onerror = () => reject(request.error);
      });
    }
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  }

  /**
   * Pause the game
   */
  public pause(): void {
    this.gameLoop.pause();
  }

  /**
   * Resume the game
   */
  public resume(): void {
    this.gameLoop.resume();
  }

  /**
   * Stop the game engine
   */
  public stop(): void {
    this.gameLoop.stop();
    this.isInitialized = false;
  }

  /**
   * Check if initialized
   */
  public isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Get loading progress (0-100)
   */
  public getLoadingProgress(): number {
    return this.loadingProgress;
  }

  /**
   * Set debug mode
   */
  public setDebug(enabled: boolean): void {
    this.config.debug = enabled;
  }
}

// ============================================================================
// Quality Presets (re-exported from frame-budget)
// ============================================================================

import { QUALITY_PRESETS } from './frame-budget.js';

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create and initialize the game engine
 */
export async function createGameEngine(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  config?: Partial<GameConfig>
): Promise<GameEngine> {
  const engine = new GameEngine(config);
  await engine.initialize(canvas);
  return engine;
}

export { GameEngine as default };
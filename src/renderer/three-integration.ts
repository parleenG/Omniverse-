/**
 * Three.js Integration Layer
 * Connects the existing renderer architecture with Three.js for actual WebGL rendering.
 * This layer bridges the abstract pipeline with concrete Three.js implementation.
 */

import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass } from 'postprocessing';
import { BloomEffect, FXAAEffect, SMAAEffect } from 'postprocessing';
import { ParticleEmitter, BatchedRenderer } from 'three.quarks';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Re-export Three.js types for external use
export type {
  Scene,
  Camera,
  PerspectiveCamera,
  OrthographicCamera,
  WebGLRenderer,
  Mesh,
  BufferGeometry,
  Material,
  ShaderMaterial,
  Texture,
  CubeTexture,
  WebGLRenderTarget,
  Light,
  DirectionalLight,
  PointLight,
  SpotLight,
  HemisphereLight,
  AmbientLight,
  Vector3,
  Vector2,
  Color,
  Matrix4,
  Quaternion,
  Euler,
  Box3,
  Sphere,
  Plane,
  Raycaster,
  Intersection,
  Clock,
  LoadingManager,
  TextureLoader,
  CubeTextureLoader,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  MeshBasicMaterial,
  InstancedMesh,
  SkinnedMesh,
  AnimationMixer,
  AnimationClip,
  Bone,
  Skeleton,
  Audio,
  AudioListener,
  PositionalAudio,
  AudioLoader,
} from 'three';

export type { EffectComposer, RenderPass, EffectPass } from 'postprocessing';
export type { BloomEffect, FXAAEffect, SMAAEffect } from 'postprocessing';
export type { ParticleEmitter, BatchedRenderer } from 'three.quarks';

// Re-export loaders from three/examples/jsm
export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
export { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
export type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

// AudioBuffer is a Web Audio API type, not from Three.js
export type AudioBuffer = globalThis.AudioBuffer;

// ============================================================================
// Three.js Renderer Wrapper
// ============================================================================

export interface ThreeRendererConfig {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  width: number;
  height: number;
  pixelRatio?: number;
  antialias?: boolean;
  alpha?: boolean;
  preserveDrawingBuffer?: boolean;
  powerPreference?: 'default' | 'high-performance' | 'low-power';
  enablePostProcessing?: boolean;
  enableParticles?: boolean;
  enablePhysics?: boolean;
  enableAudio?: boolean;
  toneMapping?: THREE.ToneMapping;
  toneMappingExposure?: number;
  colorSpace?: THREE.ColorSpace;
  scene?: THREE.Scene;
  camera?: THREE.PerspectiveCamera;
}

export class ThreeRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly clock: THREE.Clock;
  public readonly composer: EffectComposer | null;
  public readonly quarksSystem: BatchedRenderer | null;
  public readonly audioListener: THREE.AudioListener | null;

  private postProcessingEnabled: boolean;
  private particlesEnabled: boolean;
  private animationFrameId: number | null = null;
  private renderCallbacks: ((deltaTime: number, elapsedTime: number) => void)[] = [];
  private resizeCallbacks: ((width: number, height: number) => void)[] = [];

  constructor(config: ThreeRendererConfig) {
    this.postProcessingEnabled = config.enablePostProcessing ?? true;
    this.particlesEnabled = config.enableParticles ?? true;

    // Create Three.js renderer with mobile-optimized settings
    this.renderer = new THREE.WebGLRenderer({
      canvas: config.canvas,
      antialias: config.antialias ?? true,
      alpha: config.alpha ?? false,
      preserveDrawingBuffer: config.preserveDrawingBuffer ?? false,
      powerPreference: config.powerPreference ?? 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });

    // Mobile GPU optimization settings
    this.renderer.setPixelRatio(Math.min(config.pixelRatio ?? window.devicePixelRatio, 2));
    this.renderer.setSize(config.width, config.height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = true;
    this.renderer.toneMapping = config.toneMapping ?? THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = config.toneMappingExposure ?? 1.0;
    this.renderer.outputColorSpace = config.colorSpace ?? THREE.SRGBColorSpace;
    // physicallyCorrectLights was removed in Three.js r155+
    // this.renderer.physicallyCorrectLights = true;

    // Enable ASTC texture compression support detection
    const gl = this.renderer.getContext();
    if (gl) {
      const ext = gl.getExtension('WEBGL_compressed_texture_astc');
      if (ext) {
        console.log('[ThreeRenderer] ASTC texture compression supported');
      }
    }

    // Create scene
    this.scene = config.scene ?? new THREE.Scene();
    if (!config.scene) this.scene.background = new THREE.Color(0x000000);

    // Use the active game scene/camera when supplied, avoiding a disconnected renderer.
    this.camera = config.camera ?? new THREE.PerspectiveCamera(75, config.width / config.height, 0.1, 10000);

    // Create clock for timing
    this.clock = new THREE.Clock();

    // Setup post-processing composer
    this.composer = this.postProcessingEnabled ? this.createComposer(config.width, config.height) : null;

    // Setup particle system (three.quarks) - use BatchedRenderer
    this.quarksSystem = this.particlesEnabled ? new BatchedRenderer() : null;
    if (this.quarksSystem) {
      this.scene.add(this.quarksSystem);
    }

    // Setup audio listener
    this.audioListener = config.enableAudio ? new THREE.AudioListener() : null;
    if (this.audioListener) {
      this.camera.add(this.audioListener);
    }

    // Handle resize
    this.handleResize = this.handleResize.bind(this);
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private createComposer(width: number, height: number): EffectComposer {
    const composer = new EffectComposer(this.renderer, {
      multisampling: 4, // MSAA for mobile
    });

    // Render pass
    const renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(renderPass);

    // Bloom effect (replaces UnrealBloomPass)
    const bloomEffect = new BloomEffect({
      intensity: 0.6,
      mipmapBlur: true,
      luminanceThreshold: 0.8,
      luminanceSmoothing: 0.025,
      resolutionScale: 1.0,
    });

    // FXAA effect for anti-aliasing
    const fxaaEffect = new FXAAEffect();

    // SMAA effect for additional anti-aliasing
    const smaaEffect = new SMAAEffect();

    // Use EffectPass to combine effects (more efficient than multiple ShaderPass)
    const effectPass = new EffectPass(this.camera, bloomEffect, fxaaEffect, smaaEffect);
    composer.addPass(effectPass);

    return composer;
  }

  private handleResize(): void {
    if (typeof window === 'undefined') return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.setSize(width, height);

    for (const callback of this.resizeCallbacks) {
      callback(width, height);
    }
  }

  public setSize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    if (this.composer) {
      this.composer.setSize(width, height);
      // Update FXAA resolution in EffectPass
      const passes = this.composer.passes;
      for (const pass of passes) {
        if (pass instanceof EffectPass) {
          // EffectPass has fullscreenMaterial
          const effectPass = pass as any;
          if (effectPass.fullscreenMaterial && effectPass.fullscreenMaterial.uniforms?.['resolution']) {
            effectPass.fullscreenMaterial.uniforms['resolution'].value.set(1 / width, 1 / height);
          }
        }
      }
    }
  }

  public setPixelRatio(ratio: number): void {
    this.renderer.setPixelRatio(Math.min(ratio, 2));
  }

  // ============================================================================
  // Render Loop
  // ============================================================================

  public start(): void {
    if (this.animationFrameId !== null) return;

    this.clock.start();
    this.animate();
  }

  public stop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.clock.stop();
  }

  private animate = (): void => {
    this.animationFrameId = requestAnimationFrame(this.animate);

    const deltaTime = this.clock.getDelta();
    const elapsedTime = this.clock.getElapsedTime();

    this.renderFrame(deltaTime, elapsedTime);
  };

  /** Render one frame from the active game's external RAF loop. */
  public renderFrame(deltaTime: number, elapsedTime: number): void {
    const safeDelta = Math.min(Math.max(deltaTime, 0), 0.05);
    if (this.quarksSystem) this.quarksSystem.update(safeDelta);
    for (const callback of this.renderCallbacks) callback(safeDelta, elapsedTime);
    if (this.composer && this.postProcessingEnabled) this.composer.render(safeDelta);
    else this.renderer.render(this.scene, this.camera);
  }

  public onRender(callback: (deltaTime: number, elapsedTime: number) => void): () => void {
    this.renderCallbacks.push(callback);
    return () => {
      const index = this.renderCallbacks.indexOf(callback);
      if (index !== -1) this.renderCallbacks.splice(index, 1);
    };
  }

  public onResize(callback: (width: number, height: number) => void): () => void {
    this.resizeCallbacks.push(callback);
    return () => {
      const index = this.resizeCallbacks.indexOf(callback);
      if (index !== -1) this.resizeCallbacks.splice(index, 1);
    };
  }

  // ============================================================================
  // Scene Management
  // ============================================================================

  public addObject(object: THREE.Object3D): void {
    this.scene.add(object);
  }

  public removeObject(object: THREE.Object3D): void {
    this.scene.remove(object);
  }

  public clearScene(): void {
    while (this.scene.children.length > 0) {
      const child = this.scene.children[0];
      this.scene.remove(child);
      this.disposeObject(child);
    }
  }

  private disposeObject(object: THREE.Object3D): void {
    if (object instanceof THREE.Mesh) {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(m => this.disposeMaterial(m));
        } else {
          this.disposeMaterial(object.material);
        }
      }
    }
    for (const child of object.children) {
      this.disposeObject(child);
    }
  }

  private disposeMaterial(material: THREE.Material): void {
    material.dispose();
    // Dispose textures
    for (const key of Object.keys(material)) {
      const value = (material as unknown as Record<string, unknown>)[key];
      if (value instanceof THREE.Texture) {
        value.dispose();
      }
    }
  }

  // ============================================================================
  // Lighting Helpers
  // ============================================================================

  public createDirectionalLight(
    color: number | string = 0xffffff,
    intensity: number = 1,
    position: THREE.Vector3 = new THREE.Vector3(50, 100, 50),
    castShadow: boolean = true
  ): THREE.DirectionalLight {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.copy(position);
    light.castShadow = castShadow;

    if (castShadow) {
      light.shadow.mapSize.width = 2048;
      light.shadow.mapSize.height = 2048;
      light.shadow.camera.near = 0.5;
      light.shadow.camera.far = 500;
      light.shadow.camera.left = -100;
      light.shadow.camera.right = 100;
      light.shadow.camera.top = 100;
      light.shadow.camera.bottom = -100;
      light.shadow.bias = -0.0001;
      light.shadow.normalBias = 0.02;
      light.shadow.radius = 2;
    }

    this.scene.add(light);
    return light;
  }

  public createPointLight(
    color: number | string = 0xffffff,
    intensity: number = 1,
    distance: number = 50,
    decay: number = 2,
    position: THREE.Vector3 = new THREE.Vector3(0, 10, 0),
    castShadow: boolean = false
  ): THREE.PointLight {
    const light = new THREE.PointLight(color, intensity, distance, decay);
    light.position.copy(position);
    light.castShadow = castShadow;

    if (castShadow) {
      light.shadow.mapSize.width = 1024;
      light.shadow.mapSize.height = 1024;
      light.shadow.camera.near = 0.1;
      light.shadow.camera.far = distance;
      light.shadow.bias = -0.0001;
    }

    this.scene.add(light);
    return light;
  }

  public createSpotLight(
    color: number | string = 0xffffff,
    intensity: number = 1,
    distance: number = 50,
    angle: number = Math.PI / 6,
    penumbra: number = 0.1,
    decay: number = 2,
    position: THREE.Vector3 = new THREE.Vector3(0, 20, 0),
    target: THREE.Vector3 = new THREE.Vector3(0, 0, 0),
    castShadow: boolean = false
  ): THREE.SpotLight {
    const light = new THREE.SpotLight(color, intensity, distance, angle, penumbra, decay);
    light.position.copy(position);
    light.target.position.copy(target);
    light.castShadow = castShadow;

    if (castShadow) {
      light.shadow.mapSize.width = 1024;
      light.shadow.mapSize.height = 1024;
      light.shadow.camera.near = 0.1;
      light.shadow.camera.far = distance;
      light.shadow.camera.fov = angle * THREE.MathUtils.RAD2DEG * 2;
      light.shadow.bias = -0.0001;
    }

    this.scene.add(light);
    this.scene.add(light.target);
    return light;
  }

  public createHemisphereLight(
    skyColor: number | string = 0xffffff,
    groundColor: number | string = 0x444444,
    intensity: number = 1
  ): THREE.HemisphereLight {
    const light = new THREE.HemisphereLight(skyColor, groundColor, intensity);
    this.scene.add(light);
    return light;
  }

  public createAmbientLight(
    color: number | string = 0xffffff,
    intensity: number = 0.5
  ): THREE.AmbientLight {
    const light = new THREE.AmbientLight(color, intensity);
    this.scene.add(light);
    return light;
  }

  // ============================================================================
  // Material Helpers
  // ============================================================================

  public createStandardMaterial(params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      roughness: 0.5,
      metalness: 0.0,
      ...params,
    });
  }

  public createPhysicalMaterial(params: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial {
    return new THREE.MeshPhysicalMaterial({
      roughness: 0.5,
      metalness: 0.0,
      clearcoat: 0,
      clearcoatRoughness: 0,
      transmission: 0,
      thickness: 0,
      ior: 1.5,
      ...params,
    });
  }

  // ============================================================================
  // Particle System (three.quarks)
  // ============================================================================

  public createParticleEmitter(effect: ParticleEmitter): ParticleEmitter {
    if (!this.quarksSystem) {
      throw new Error('Particle system not enabled. Enable enableParticles in config.');
    }
    this.quarksSystem.addSystem(effect.system);
    return effect;
  }

  public removeParticleEmitter(emitter: ParticleEmitter): void {
    if (this.quarksSystem) {
      this.quarksSystem.deleteSystem(emitter.system);
    }
  }

  // ============================================================================
  // Audio Helpers
  // ============================================================================

  public createPositionalAudio(buffer: AudioBuffer, refDistance: number = 1, rolloffFactor: number = 1): THREE.PositionalAudio {
    if (!this.audioListener) {
      throw new Error('Audio not enabled. Enable enableAudio in config.');
    }
    const audio = new THREE.PositionalAudio(this.audioListener);
    audio.setBuffer(buffer);
    audio.setRefDistance(refDistance);
    audio.setRolloffFactor(rolloffFactor);
    return audio;
  }

  public createAudio(buffer: AudioBuffer): THREE.Audio {
    if (!this.audioListener) {
      throw new Error('Audio not enabled. Enable enableAudio in config.');
    }
    const audio = new THREE.Audio(this.audioListener);
    audio.setBuffer(buffer);
    return audio;
  }

  // ============================================================================
  // Resource Loading
  // ============================================================================

  private textureLoader: THREE.TextureLoader = new THREE.TextureLoader();
  private cubeTextureLoader: THREE.CubeTextureLoader = new THREE.CubeTextureLoader();
  private gltfLoader: GLTFLoader | null = null;
  private dracoLoader: DRACOLoader | null = null;
  private ktx2Loader: KTX2Loader | null = null;

  public async loadTexture(url: string, options?: { colorSpace?: THREE.ColorSpace; flipY?: boolean }): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      this.textureLoader.load(
        url,
        (texture) => {
          if (options?.colorSpace) texture.colorSpace = options.colorSpace;
          if (options?.flipY !== undefined) texture.flipY = options.flipY;
          texture.needsUpdate = true;
          resolve(texture);
        },
        undefined,
        (error) => reject(error)
      );
    });
  }

  public async loadCubeTexture(urls: string[]): Promise<THREE.CubeTexture> {
    return new Promise((resolve, reject) => {
      this.cubeTextureLoader.load(urls, resolve, undefined, reject);
    });
  }

  public async loadGLTF(url: string, options?: { dracoPath?: string; ktx2Path?: string }): Promise<GLTF> {
    if (!this.gltfLoader) {
      this.gltfLoader = new GLTFLoader();

      if (options?.dracoPath) {
        this.dracoLoader = new DRACOLoader();
        this.dracoLoader.setDecoderPath(options.dracoPath);
        this.gltfLoader.setDRACOLoader(this.dracoLoader);
      }

      if (options?.ktx2Path) {
        this.ktx2Loader = new KTX2Loader();
        this.ktx2Loader.setTranscoderPath(options.ktx2Path);
        this.gltfLoader.setKTX2Loader(this.ktx2Loader);
      }
    }

    return new Promise((resolve, reject) => {
      this.gltfLoader!.load(url, resolve, undefined, reject);
    });
  }

  // ============================================================================
  // Raycasting
  // ============================================================================

  public raycast(screenX: number, screenY: number, objects?: THREE.Object3D[]): THREE.Intersection[] {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(
      (screenX / this.renderer.domElement.clientWidth) * 2 - 1,
      -(screenY / this.renderer.domElement.clientHeight) * 2 + 1
    );
    raycaster.setFromCamera(mouse, this.camera);

    const targets = objects ?? this.scene.children;
    return raycaster.intersectObjects(targets, true);
  }

  public raycastWorld(origin: THREE.Vector3, direction: THREE.Vector3, far: number = 1000, objects?: THREE.Object3D[]): THREE.Intersection[] {
    const raycaster = new THREE.Raycaster(origin, direction.normalize(), 0, far);
    const targets = objects ?? this.scene.children;
    return raycaster.intersectObjects(targets, true);
  }

  // ============================================================================
  // Post-Processing Control
  // ============================================================================

  public setPostProcessingEnabled(enabled: boolean): void {
    this.postProcessingEnabled = enabled;
  }

  public getPostProcessingEnabled(): boolean {
    return this.postProcessingEnabled;
  }

  public setBloomSettings(strength: number, radius: number, threshold: number): void {
    if (!this.composer) return;

    for (const pass of this.composer.passes) {
      if (pass instanceof EffectPass) {
        // EffectPass has effects array, find BloomEffect
        // Note: effects is private, so we need to access it differently
        // For now, we'll use a type assertion
        const effectPass = pass as any;
        if (effectPass.effects) {
          for (const effect of effectPass.effects) {
            if (effect instanceof BloomEffect) {
              effect.intensity = strength;
              // threshold is on luminanceMaterial, not directly on BloomEffect
              effect.luminanceMaterial.threshold = threshold;
              break;
            }
          }
        }
        break;
      }
    }
  }

  public setToneMapping(toneMapping: THREE.ToneMapping, exposure?: number): void {
    this.renderer.toneMapping = toneMapping;
    if (exposure !== undefined) {
      this.renderer.toneMappingExposure = exposure;
    }
  }

  // ============================================================================
  // Debug & Stats
  // ============================================================================

  public getRenderInfo(): THREE.WebGLRenderer['info'] {
    return this.renderer.info;
  }

  public getMemoryInfo(): { geometries: number; textures: number; programs: number } {
    return {
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      programs: this.renderer.info.programs?.length ?? 0,
    };
  }

  // ============================================================================
  // Disposal
  // ============================================================================

  public dispose(): void {
    this.stop();

    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.handleResize);
    }

    this.clearScene();

    if (this.composer) {
      this.composer.dispose();
    }

    if (this.quarksSystem) {
      this.quarksSystem.dispose();
    }

    if (this.dracoLoader) {
      this.dracoLoader.dispose();
    }

    if (this.ktx2Loader) {
      this.ktx2Loader.dispose();
    }

    this.renderer.dispose();
    this.renderCallbacks = [];
    this.resizeCallbacks = [];
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createThreeRenderer(config: ThreeRendererConfig): ThreeRenderer {
  return new ThreeRenderer(config);
}

// ============================================================================
// Mobile Optimization Utilities
// ============================================================================

export interface MobileOptimizationConfig {
  maxPixelRatio: number;
  targetFPS: number;
  frameBudgetMs: number;
  enableDynamicResolution: boolean;
  minResolutionScale: number;
  maxResolutionScale: number;
}

export const DEFAULT_MOBILE_CONFIG: MobileOptimizationConfig = {
  maxPixelRatio: 2,
  targetFPS: 60,
  frameBudgetMs: 16.67,
  enableDynamicResolution: true,
  minResolutionScale: 0.5,
  maxResolutionScale: 1.0,
};

export class MobileOptimizer {
  private renderer: ThreeRenderer;
  private config: MobileOptimizationConfig;
  private currentResolutionScale: number = 1.0;
  private frameTimeHistory: number[] = [];
  private readonly historySize: number = 60;

  constructor(renderer: ThreeRenderer, config: Partial<MobileOptimizationConfig> = {}) {
    this.renderer = renderer;
    this.config = { ...DEFAULT_MOBILE_CONFIG, ...config };
  }

  public update(frameTimeMs: number): void {
    this.frameTimeHistory.push(frameTimeMs);
    if (this.frameTimeHistory.length > this.historySize) {
      this.frameTimeHistory.shift();
    }

    if (!this.config.enableDynamicResolution) return;

    const avgFrameTime = this.frameTimeHistory.reduce((a, b) => a + b, 0) / this.frameTimeHistory.length;

    if (avgFrameTime > this.config.frameBudgetMs * 1.2) {
      // Performance is bad, reduce resolution
      this.currentResolutionScale = Math.max(
        this.currentResolutionScale - 0.05,
        this.config.minResolutionScale
      );
    } else if (avgFrameTime < this.config.frameBudgetMs * 0.8) {
      // Performance is good, increase resolution
      this.currentResolutionScale = Math.min(
        this.currentResolutionScale + 0.02,
        this.config.maxResolutionScale
      );
    }

    this.renderer.setPixelRatio(this.currentResolutionScale * window.devicePixelRatio);
  }

  public getCurrentResolutionScale(): number {
    return this.currentResolutionScale;
  }

  public setResolutionScale(scale: number): void {
    this.currentResolutionScale = THREE.MathUtils.clamp(
      scale,
      this.config.minResolutionScale,
      this.config.maxResolutionScale
    );
    this.renderer.setPixelRatio(this.currentResolutionScale * window.devicePixelRatio);
  }

  public reset(): void {
    this.currentResolutionScale = 1.0;
    this.frameTimeHistory = [];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.config.maxPixelRatio));
  }
}

export function createMobileOptimizer(renderer: ThreeRenderer, config?: Partial<MobileOptimizationConfig>): MobileOptimizer {
  return new MobileOptimizer(renderer, config);
}
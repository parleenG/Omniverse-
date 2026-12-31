/**
 * Frame Budget Monitor for Mobile Rendering
 *
 * Tracks render time against 8ms budget (60 FPS mobile target)
 * Provides real-time alerts, adaptive quality suggestions, and frame pacing
 */

export interface FrameBudgetConfig {
  /** Target frame budget in ms (default: 8ms for mobile) */
  budgetMs: number;
  /** Warning threshold as percentage of budget (default: 80%) */
  warningThresholdPercent: number;
  /** Critical threshold as percentage of budget (default: 100%) */
  criticalThresholdPercent: number;
  /** Number of frames over budget before triggering quality reduction */
  framesOverBudgetForAction: number;
  /** Enable automatic quality scaling */
  autoQualityScaling: boolean;
  /** Callback when budget warning triggered */
  onWarning?: (frameTimeMs: number, budgetMs: number, consecutiveFrames: number) => void;
  /** Callback when budget critical */
  onCritical?: (frameTimeMs: number, budgetMs: number, consecutiveFrames: number) => void;
  /** Callback when quality should be reduced */
  onReduceQuality?: (currentQuality: number) => number;
  /** Callback when quality can be increased */
  onIncreaseQuality?: (currentQuality: number) => number;
}

export const DEFAULT_FRAME_BUDGET_CONFIG: FrameBudgetConfig = {
  budgetMs: 8.0,
  warningThresholdPercent: 80,
  criticalThresholdPercent: 100,
  framesOverBudgetForAction: 30, // ~0.5 seconds at 60 FPS
  autoQualityScaling: true,
};

/** Frame timing data point */
export interface FrameTiming {
  /** Frame index */
  frame: number;
  /** Total frame time (ms) */
  totalMs: number;
  /** Render time (ms) */
  renderMs: number;
  /** Simulation time (ms) */
  simulationMs: number;
  /** Timestamp */
  timestamp: number;
}

/** Budget status */
export interface BudgetStatus {
  /** Current frame time (ms) */
  currentFrameTimeMs: number;
  /** Average frame time (ms) */
  averageFrameTimeMs: number;
  /** Budget (ms) */
  budgetMs: number;
  /** Budget usage percentage (0-100+) */
  usagePercent: number;
  /** Warning threshold (ms) */
  warningThresholdMs: number;
  /** Critical threshold (ms) */
  criticalThresholdMs: number;
  /** Consecutive frames over budget */
  consecutiveOverBudget: number;
  /** Total frames over budget */
  totalFramesOverBudget: number;
  /** Frames since last over-budget */
  framesSinceOverBudget: number;
  /** Current quality level (0-1) */
  qualityLevel: number;
  /** Status: 'good' | 'warning' | 'critical' */
  status: 'good' | 'warning' | 'critical';
}

/** Quality preset */
export interface QualityPreset {
  /** Name */
  name: string;
  /** Quality level (0-1) */
  level: number;
  /** Render scale (0-1) */
  renderScale: number;
  /** Shadow quality */
  shadowQuality: 'off' | 'low' | 'medium' | 'high';
  /** Post-processing enabled */
  postProcessing: boolean;
  /** Bloom enabled */
  bloom: boolean;
  /** Motion blur enabled */
  motionBlur: boolean;
  /** Depth of field enabled */
  depthOfField: boolean;
  /** Particle count multiplier */
  particleMultiplier: number;
  /** LOD bias */
  lodBias: number;
  /** Texture quality */
  textureQuality: 'low' | 'medium' | 'high';
  /** Max lights */
  maxLights: number;
}

export const QUALITY_PRESETS: QualityPreset[] = [
  {
    name: 'Ultra',
    level: 1.0,
    renderScale: 1.0,
    shadowQuality: 'high',
    postProcessing: true,
    bloom: true,
    motionBlur: true,
    depthOfField: true,
    particleMultiplier: 1.0,
    lodBias: 0,
    textureQuality: 'high',
    maxLights: 100,
  },
  {
    name: 'High',
    level: 0.85,
    renderScale: 0.9,
    shadowQuality: 'high',
    postProcessing: true,
    bloom: true,
    motionBlur: true,
    depthOfField: true,
    particleMultiplier: 0.8,
    lodBias: 0,
    textureQuality: 'high',
    maxLights: 64,
  },
  {
    name: 'Medium',
    level: 0.65,
    renderScale: 0.8,
    shadowQuality: 'medium',
    postProcessing: true,
    bloom: true,
    motionBlur: false,
    depthOfField: false,
    particleMultiplier: 0.5,
    lodBias: 1,
    textureQuality: 'medium',
    maxLights: 32,
  },
  {
    name: 'Low',
    level: 0.45,
    renderScale: 0.7,
    shadowQuality: 'low',
    postProcessing: true,
    bloom: false,
    motionBlur: false,
    depthOfField: false,
    particleMultiplier: 0.3,
    lodBias: 2,
    textureQuality: 'low',
    maxLights: 16,
  },
  {
    name: 'Minimum',
    level: 0.25,
    renderScale: 0.5,
    shadowQuality: 'off',
    postProcessing: false,
    bloom: false,
    motionBlur: false,
    depthOfField: false,
    particleMultiplier: 0.1,
    lodBias: 3,
    textureQuality: 'low',
    maxLights: 4,
  },
];

/**
 * Frame budget monitor with adaptive quality scaling
 */
export class FrameBudgetMonitor {
  private config: FrameBudgetConfig;
  private history: FrameTiming[] = [];
  private readonly HISTORY_SIZE = 600; // 10 seconds at 60 FPS
  private frameCount = 0;
  private consecutiveOverBudget = 0;
  private totalFramesOverBudget = 0;
  private framesSinceOverBudget = 0;
  private currentQualityIndex = 1; // Start at 'High'
  private lastQualityChangeFrame = 0;
  private readonly QUALITY_CHANGE_COOLDOWN = 180; // 3 seconds at 60 FPS

  constructor(config: Partial<FrameBudgetConfig> = {}) {
    this.config = { ...DEFAULT_FRAME_BUDGET_CONFIG, ...config };
  }

  /**
   * Record a frame timing
   */
  public recordFrame(renderMs: number, simulationMs: number): void {
    this.frameCount++;

    const frameTiming: FrameTiming = {
      frame: this.frameCount,
      totalMs: renderMs + simulationMs,
      renderMs,
      simulationMs,
      timestamp: performance.now(),
    };

    this.history.push(frameTiming);
    if (this.history.length > this.HISTORY_SIZE) {
      this.history.shift();
    }

    const totalMs = frameTiming.totalMs;
    const budgetMs = this.config.budgetMs;

    if (totalMs > budgetMs) {
      this.consecutiveOverBudget++;
      this.totalFramesOverBudget++;
      this.framesSinceOverBudget = 0;

      // Check thresholds
      const warningThreshold = budgetMs * (this.config.warningThresholdPercent / 100);
      const criticalThreshold = budgetMs * (this.config.criticalThresholdPercent / 100);

      if (totalMs >= criticalThreshold) {
        this.config.onCritical?.(totalMs, budgetMs, this.consecutiveOverBudget);
      } else if (totalMs >= warningThreshold) {
        this.config.onWarning?.(totalMs, budgetMs, this.consecutiveOverBudget);
      }

      // Auto quality scaling
      if (this.config.autoQualityScaling &&
          this.consecutiveOverBudget >= this.config.framesOverBudgetForAction &&
          this.frameCount - this.lastQualityChangeFrame > this.QUALITY_CHANGE_COOLDOWN) {
        this.reduceQuality();
      }
    } else {
      this.consecutiveOverBudget = 0;
      this.framesSinceOverBudget++;

      // Auto quality increase after sustained good performance
      if (this.config.autoQualityScaling &&
          this.framesSinceOverBudget >= this.config.framesOverBudgetForAction * 2 &&
          this.frameCount - this.lastQualityChangeFrame > this.QUALITY_CHANGE_COOLDOWN) {
        this.increaseQuality();
      }
    }
  }

  /**
   * Reduce quality level
   */
  private reduceQuality(): void {
    if (this.currentQualityIndex < QUALITY_PRESETS.length - 1) {
      this.currentQualityIndex++;
      this.lastQualityChangeFrame = this.frameCount;
      const newLevel = QUALITY_PRESETS[this.currentQualityIndex].level;
      this.config.onReduceQuality?.(newLevel);
    }
  }

  /**
   * Increase quality level
   */
  private increaseQuality(): void {
    if (this.currentQualityIndex > 0) {
      this.currentQualityIndex--;
      this.lastQualityChangeFrame = this.frameCount;
      const newLevel = QUALITY_PRESETS[this.currentQualityIndex].level;
      this.config.onIncreaseQuality?.(newLevel);
    }
  }

  /**
   * Get current budget status
   */
  public getStatus(): BudgetStatus {
    const recentFrames = this.history.slice(-60); // Last second
    let avgFrameTime = 0;
    if (recentFrames.length > 0) {
      avgFrameTime = recentFrames.reduce((sum, f) => sum + f.totalMs, 0) / recentFrames.length;
    }

    const currentFrame = this.history[this.history.length - 1];
    const currentFrameTime = currentFrame ? currentFrame.totalMs : 0;
    const budgetMs = this.config.budgetMs;

    let status: 'good' | 'warning' | 'critical' = 'good';
    const usagePercent = (currentFrameTime / budgetMs) * 100;

    if (currentFrameTime >= budgetMs * (this.config.criticalThresholdPercent / 100)) {
      status = 'critical';
    } else if (currentFrameTime >= budgetMs * (this.config.warningThresholdPercent / 100)) {
      status = 'warning';
    }

    return {
      currentFrameTimeMs: currentFrameTime,
      averageFrameTimeMs: avgFrameTime,
      budgetMs,
      usagePercent,
      warningThresholdMs: budgetMs * (this.config.warningThresholdPercent / 100),
      criticalThresholdMs: budgetMs * (this.config.criticalThresholdPercent / 100),
      consecutiveOverBudget: this.consecutiveOverBudget,
      totalFramesOverBudget: this.totalFramesOverBudget,
      framesSinceOverBudget: this.framesSinceOverBudget,
      qualityLevel: QUALITY_PRESETS[this.currentQualityIndex].level,
      status,
    };
  }

  /**
   * Get current quality preset
   */
  public getQualityPreset(): QualityPreset {
    return QUALITY_PRESETS[this.currentQualityIndex];
  }

  /**
   * Set quality preset by index
   */
  public setQualityPreset(index: number): void {
    if (index >= 0 && index < QUALITY_PRESETS.length) {
      this.currentQualityIndex = index;
      this.lastQualityChangeFrame = this.frameCount;
    }
  }

  /**
   * Set quality preset by level
   */
  public setQualityLevel(level: number): void {
    // Find closest preset
    let bestIndex = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < QUALITY_PRESETS.length; i++) {
      const diff = Math.abs(QUALITY_PRESETS[i].level - level);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIndex = i;
      }
    }
    this.setQualityPreset(bestIndex);
  }

  /**
   * Get frame time history
   */
  public getHistory(count?: number): FrameTiming[] {
    if (count === undefined || count >= this.history.length) {
      return [...this.history];
    }
    return this.history.slice(-count);
  }

  /**
   * Get average render time over last N frames
   */
  public getAverageRenderTime(frames: number = 60): number {
    const recent = this.history.slice(-frames);
    if (recent.length === 0) return 0;
    return recent.reduce((sum, f) => sum + f.renderMs, 0) / recent.length;
  }

  /**
   * Get average simulation time over last N frames
   */
  public getAverageSimulationTime(frames: number = 60): number {
    const recent = this.history.slice(-frames);
    if (recent.length === 0) return 0;
    return recent.reduce((sum, f) => sum + f.simulationMs, 0) / recent.length;
  }

  /**
   * Reset monitor
   */
  public reset(): void {
    this.history = [];
    this.frameCount = 0;
    this.consecutiveOverBudget = 0;
    this.totalFramesOverBudget = 0;
    this.framesSinceOverBudget = 0;
    this.currentQualityIndex = 1;
    this.lastQualityChangeFrame = 0;
  }

  /**
   * Update budget configuration
   */
  public updateConfig(config: Partial<FrameBudgetConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Set budget (for dynamic resolution scaling)
   */
  public setBudget(budgetMs: number): void {
    this.config.budgetMs = budgetMs;
  }

  /**
   * Check if we're currently over budget
   */
  public isOverBudget(): boolean {
    const currentFrame = this.history[this.history.length - 1];
    if (!currentFrame) return false;
    return currentFrame.totalMs > this.config.budgetMs;
  }

  /**
   * Get frames over budget percentage
   */
  public getOverBudgetPercent(): number {
    if (this.frameCount === 0) return 0;
    return (this.totalFramesOverBudget / this.frameCount) * 100;
  }
}

/**
 * Create a frame budget monitor
 */
export function createFrameBudgetMonitor(config?: Partial<FrameBudgetConfig>): FrameBudgetMonitor {
  return new FrameBudgetMonitor(config);
}

/**
 * Frame pacer for consistent frame timing
 */
export class FramePacer {
  private targetFrameTime: number;
  private frameStartTime: number = 0;
  private frameCount: number = 0;
  private driftMs: number = 0;

  constructor(targetFPS: number = 60) {
    this.targetFrameTime = 1000 / targetFPS;
  }

  /**
   * Mark frame start
   */
  public beginFrame(): void {
    this.frameStartTime = performance.now();
  }

  /**
   * Wait until target frame time elapsed
   * Returns actual frame time
   */
  public async endFrame(): Promise<number> {
    const elapsed = performance.now() - this.frameStartTime;
    const targetTime = this.targetFrameTime - this.driftMs;

    if (elapsed < targetTime) {
      const sleepTime = targetTime - elapsed;
      await this.sleep(sleepTime);
    }

    const actualFrameTime = performance.now() - this.frameStartTime;
    this.driftMs = actualFrameTime - this.targetFrameTime;
    this.frameCount++;

    return actualFrameTime;
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Set target FPS
   */
  public setTargetFPS(fps: number): void {
    this.targetFrameTime = 1000 / fps;
  }

  /**
   * Get target frame time
   */
  public getTargetFrameTime(): number {
    return this.targetFrameTime;
  }

  /**
   * Get current drift
   */
  public getDrift(): number {
    return this.driftMs;
  }

  /**
   * Reset pacer
   */
  public reset(): void {
    this.driftMs = 0;
    this.frameCount = 0;
  }
}
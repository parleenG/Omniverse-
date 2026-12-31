/**
 * Core Game Loop with Fixed Timestep and Frame Budget Tracking
 *
 * Designed for 60 FPS mobile (16.67ms frame budget, 8ms target for rendering)
 * Features:
 * - Fixed timestep simulation (16.67ms / 60Hz)
 * - Interpolation for smooth rendering between ticks
 * - Frame budget monitoring with warnings
 * - Pause/resume lifecycle handling
 * - Memory pressure detection
 * - Performance metrics collection
 */

export interface GameLoopConfig {
  /** Target FPS (default: 60) */
  targetFPS: number;
  /** Maximum frame time before warning (ms) */
  frameBudgetMs: number;
  /** Fixed timestep in ms (default: 16.67ms for 60Hz) */
  fixedTimestepMs: number;
  /** Maximum sub-steps per frame (spiral of death protection) */
  maxSubSteps: number;
  /** Enable interpolation between ticks */
  enableInterpolation: boolean;
  /** Callback when frame budget exceeded */
  onFrameBudgetExceeded?: (frameTimeMs: number, budgetMs: number) => void;
  /** Callback when memory pressure detected */
  onMemoryPressure?: (memoryUsageMB: number) => void;
}

export const DEFAULT_GAME_LOOP_CONFIG: GameLoopConfig = {
  targetFPS: 60,
  frameBudgetMs: 8.0, // 8ms render budget for mobile
  fixedTimestepMs: 1000 / 60, // 16.666... ms
  maxSubSteps: 5,
  enableInterpolation: true,
};

/** Game loop state */
export interface GameLoopState {
  /** Current simulation tick */
  tick: number;
  /** Accumulator for fixed timestep */
  accumulator: number;
  /** Time of last frame (high-resolution) */
  lastFrameTime: number;
  /** Current frame time (ms) */
  frameTimeMs: number;
  /** Average frame time (exponential moving average) */
  avgFrameTimeMs: number;
  /** Whether the loop is running */
  isRunning: boolean;
  /** Whether the game is paused */
  isPaused: boolean;
  /** Interpolation alpha (0-1) for rendering */
  interpolationAlpha: number;
  /** Total frames rendered */
  frameCount: number;
  /** Frames over budget */
  framesOverBudget: number;
}

/** Performance metrics */
export interface PerformanceMetrics {
  /** Current FPS */
  fps: number;
  /** Frame time (ms) */
  frameTimeMs: number;
  /** Average frame time (ms) */
  avgFrameTimeMs: number;
  /** Min frame time (ms) */
  minFrameTimeMs: number;
  /** Max frame time (ms) */
  maxFrameTimeMs: number;
  /** Frame time variance */
  frameTimeVariance: number;
  /** Frames over budget count */
  framesOverBudget: number;
  /** Frames over budget percentage */
  framesOverBudgetPercent: number;
  /** Memory usage (MB) */
  memoryUsageMB: number;
  /** Memory pressure level (0-1) */
  memoryPressure: number;
  /** GC count (approximate) */
  gcCount: number;
  /** Simulation tick rate */
  tickRate: number;
}

/** Game loop callbacks */
export interface GameLoopCallbacks {
  /** Called at fixed timestep for simulation update */
  onUpdate: (deltaTime: number, tick: number) => void;
  /** Called at variable timestep for rendering */
  onRender: (interpolationAlpha: number, deltaTime: number) => void;
  /** Called when loop starts */
  onStart?: () => void;
  /** Called when loop stops */
  onStop?: () => void;
  /** Called when pause state changes */
  onPauseChange?: (isPaused: boolean) => void;
}

/**
 * Fixed timestep game loop with frame budget tracking
 */
export class GameLoop {
  private config: GameLoopConfig;
  private state: GameLoopState;
  private callbacks: GameLoopCallbacks;
  private animationFrameId: number | null = null;
  private performanceHistory: number[] = [];
  private readonly HISTORY_SIZE = 120; // 2 seconds at 60 FPS
  private memoryCheckInterval: number | null = null;
  private lastGCTime = 0;
  private approximateGCCount = 0;

  constructor(config: Partial<GameLoopConfig> = {}, callbacks: GameLoopCallbacks) {
    this.config = { ...DEFAULT_GAME_LOOP_CONFIG, ...config };
    this.callbacks = callbacks;

    this.state = {
      tick: 0,
      accumulator: 0,
      lastFrameTime: 0,
      frameTimeMs: 0,
      avgFrameTimeMs: this.config.fixedTimestepMs,
      isRunning: false,
      isPaused: false,
      interpolationAlpha: 0,
      frameCount: 0,
      framesOverBudget: 0,
    };
  }

  /**
   * Start the game loop
   */
  public start(): void {
    if (this.state.isRunning) return;

    this.state.isRunning = true;
    this.state.isPaused = false;
    this.state.lastFrameTime = performance.now();
    this.state.accumulator = 0;

    this.callbacks.onStart?.();
    this.startMemoryMonitoring();
    this.tick();
  }

  /**
   * Stop the game loop
   */
  public stop(): void {
    if (!this.state.isRunning) return;

    this.state.isRunning = false;
    this.state.isPaused = false;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    this.stopMemoryMonitoring();
    this.callbacks.onStop?.();
  }

  /**
   * Pause the game loop (simulation stops, but loop continues for UI)
   */
  public pause(): void {
    if (this.state.isPaused) return;
    this.state.isPaused = true;
    this.callbacks.onPauseChange?.(true);
  }

  /**
   * Resume the game loop
   */
  public resume(): void {
    if (!this.state.isPaused) return;
    this.state.isPaused = false;
    this.state.lastFrameTime = performance.now();
    this.state.accumulator = 0; // Reset accumulator to avoid spiral of death
    this.callbacks.onPauseChange?.(false);
  }

  /**
   * Main loop tick - called via requestAnimationFrame
   */
  private tick = (): void => {
    if (!this.state.isRunning) return;

    const currentTime = performance.now();
    let deltaTime = currentTime - this.state.lastFrameTime;
    this.state.lastFrameTime = currentTime;

    // Clamp delta time to prevent spiral of death on tab switch/debugger
    const maxDeltaTime = this.config.fixedTimestepMs * this.config.maxSubSteps;
    if (deltaTime > maxDeltaTime) {
      deltaTime = maxDeltaTime;
    }

    this.state.frameTimeMs = deltaTime;
    this.updatePerformanceHistory(deltaTime);

    if (!this.state.isPaused) {
      // Fixed timestep simulation
      this.state.accumulator += deltaTime;

      let subSteps = 0;
      while (this.state.accumulator >= this.config.fixedTimestepMs && subSteps < this.config.maxSubSteps) {
        this.callbacks.onUpdate(this.config.fixedTimestepMs, this.state.tick);
        this.state.accumulator -= this.config.fixedTimestepMs;
        this.state.tick++;
        subSteps++;
      }

      // Calculate interpolation alpha for rendering
      if (this.config.enableInterpolation) {
        this.state.interpolationAlpha = this.state.accumulator / this.config.fixedTimestepMs;
      } else {
        this.state.interpolationAlpha = 1.0;
      }
    }

    // Variable timestep rendering
    this.callbacks.onRender(this.state.interpolationAlpha, deltaTime);

    this.state.frameCount++;

    // Check frame budget
    this.checkFrameBudget(deltaTime);

    // Schedule next frame
    this.animationFrameId = requestAnimationFrame(this.tick);
  };

  /**
   * Update performance history for metrics
   */
  private updatePerformanceHistory(frameTimeMs: number): void {
    this.performanceHistory.push(frameTimeMs);
    if (this.performanceHistory.length > this.HISTORY_SIZE) {
      this.performanceHistory.shift();
    }

    // Exponential moving average for frame time
    const alpha = 0.1;
    this.state.avgFrameTimeMs = this.state.avgFrameTimeMs * (1 - alpha) + frameTimeMs * alpha;
  }

  /**
   * Check if frame budget was exceeded
   */
  private checkFrameBudget(frameTimeMs: number): void {
    if (frameTimeMs > this.config.frameBudgetMs) {
      this.state.framesOverBudget++;
      this.config.onFrameBudgetExceeded?.(frameTimeMs, this.config.frameBudgetMs);
    }
  }

  /**
   * Start memory monitoring
   */
  private startMemoryMonitoring(): void {
    // Check memory every 5 seconds
    this.memoryCheckInterval = window.setInterval(() => {
      this.checkMemoryPressure();
    }, 5000);

    // Initial check
    this.checkMemoryPressure();
  }

  /**
   * Stop memory monitoring
   */
  private stopMemoryMonitoring(): void {
    if (this.memoryCheckInterval !== null) {
      clearInterval(this.memoryCheckInterval);
      this.memoryCheckInterval = null;
    }
  }

  /**
   * Check memory pressure using performance.memory (Chrome) or approximations
   */
  private checkMemoryPressure(): void {
    let memoryUsageMB = 0;
    let memoryPressure = 0;

    // Use performance.memory if available (Chrome)
    if ('memory' in performance) {
      const mem = (performance as any).memory;
      memoryUsageMB = mem.usedJSHeapSize / (1024 * 1024);
      const heapLimitMB = mem.jsHeapSizeLimit / (1024 * 1024);
      memoryPressure = memoryUsageMB / heapLimitMB;
    } else {
      // Approximate: count objects, estimate
      memoryUsageMB = this.estimateMemoryUsage();
      memoryPressure = Math.min(memoryUsageMB / 500, 1); // Assume 500MB limit
    }

    // Detect GC by heap size drops
    if ('memory' in performance) {
      const mem = (performance as any).memory;
      const currentHeap = mem.usedJSHeapSize;
      if (this.lastGCTime > 0 && currentHeap < this.lastGCTime * 0.8) {
        this.approximateGCCount++;
      }
      this.lastGCTime = currentHeap;
    }

    // Warn if memory pressure high
    if (memoryPressure > 0.8) {
      this.config.onMemoryPressure?.(memoryUsageMB);
    }
  }

  /**
   * Estimate memory usage (fallback when performance.memory not available)
   */
  private estimateMemoryUsage(): number {
    // Rough estimate based on typical game objects
    // This is a placeholder - in production use more sophisticated tracking
    return 50 + this.state.frameCount * 0.001;
  }

  /**
   * Get current game loop state
   */
  public getState(): Readonly<GameLoopState> {
    return { ...this.state };
  }

  /**
   * Get performance metrics
   */
  public getPerformanceMetrics(): PerformanceMetrics {
    const history = this.performanceHistory;
    const count = history.length;

    if (count === 0) {
      return this.createEmptyMetrics();
    }

    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    let sumSquares = 0;

    for (const frameTime of history) {
      min = Math.min(min, frameTime);
      max = Math.max(max, frameTime);
      sum += frameTime;
      sumSquares += frameTime * frameTime;
    }

    const avg = sum / count;
    const variance = sumSquares / count - avg * avg;
    const fps = 1000 / avg;

    return {
      fps,
      frameTimeMs: this.state.frameTimeMs,
      avgFrameTimeMs: avg,
      minFrameTimeMs: min,
      maxFrameTimeMs: max,
      frameTimeVariance: Math.max(0, variance),
      framesOverBudget: this.state.framesOverBudget,
      framesOverBudgetPercent: this.state.frameCount > 0
        ? (this.state.framesOverBudget / this.state.frameCount) * 100
        : 0,
      memoryUsageMB: this.estimateMemoryUsage(),
      memoryPressure: this.estimateMemoryUsage() / 500,
      gcCount: this.approximateGCCount,
      tickRate: this.state.tick / Math.max(1, this.state.frameCount) * this.config.targetFPS,
    };
  }

  private createEmptyMetrics(): PerformanceMetrics {
    return {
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
    };
  }

  /**
   * Reset performance metrics
   */
  public resetMetrics(): void {
    this.performanceHistory = [];
    this.state.framesOverBudget = 0;
    this.state.frameCount = 0;
    this.approximateGCCount = 0;
  }

  /**
   * Set frame budget (for dynamic quality adjustment)
   */
  public setFrameBudget(budgetMs: number): void {
    this.config.frameBudgetMs = budgetMs;
  }

  /**
   * Set target FPS
   */
  public setTargetFPS(fps: number): void {
    this.config.targetFPS = fps;
    this.config.fixedTimestepMs = 1000 / fps;
  }

  /**
   * Force a single simulation step (for testing/debugging)
   */
  public step(): void {
    this.callbacks.onUpdate(this.config.fixedTimestepMs, this.state.tick);
    this.state.tick++;
  }

  /**
   * Check if running
   */
  public isRunning(): boolean {
    return this.state.isRunning;
  }

  /**
   * Check if paused
   */
  public isPaused(): boolean {
    return this.state.isPaused;
  }
}

/**
 * Create a game loop instance
 */
export function createGameLoop(
  config: Partial<GameLoopConfig>,
  callbacks: GameLoopCallbacks
): GameLoop {
  return new GameLoop(config, callbacks);
}
/**
 * Performance Monitor - Comprehensive performance tracking for mobile
 *
 * Tracks FPS, frame times, memory, GPU metrics, and provides
 * detailed performance reports for optimization.
 */

export interface PerformanceMonitorConfig {
  /** Sampling interval in ms (default: 1000) */
  sampleIntervalMs: number;
  /** History size for rolling averages (default: 300 = 5 min at 1s intervals) */
  historySize: number;
  /** Enable GPU timing queries (WebGPU/WebGL2) */
  enableGPUTiming: boolean;
  /** Enable memory tracking */
  enableMemoryTracking: boolean;
  /** Enable battery tracking (if available) */
  enableBatteryTracking: boolean;
  /** Callback on performance warning */
  onWarning?: (metric: string, value: number, threshold: number) => void;
  /** Callback on performance critical */
  onCritical?: (metric: string, value: number, threshold: number) => void;
}

export const DEFAULT_PERFORMANCE_MONITOR_CONFIG: PerformanceMonitorConfig = {
  sampleIntervalMs: 1000,
  historySize: 300,
  enableGPUTiming: true,
  enableMemoryTracking: true,
  enableBatteryTracking: false,
};

/** Performance sample point */
export interface PerformanceSample {
  timestamp: number;
  /** Frame time in ms */
  frameTimeMs: number;
  /** FPS */
  fps: number;
  /** Memory usage in MB */
  memoryUsageMB: number;
  /** Memory pressure (0-1) */
  memoryPressure: number;
  /** GPU time in ms (if available) */
  gpuTimeMs?: number;
  /** CPU time in ms (if available) */
  cpuTimeMs?: number;
  /** Battery level (0-1, if available) */
  batteryLevel?: number;
  /** Battery charging state */
  batteryCharging?: boolean;
  /** Custom metrics */
  custom: Record<string, number>;
}

/** Aggregated performance metrics */
export interface AggregatedMetrics {
  /** Time range */
  startTime: number;
  endTime: number;
  sampleCount: number;

  /** Frame time stats */
  frameTime: {
    min: number;
    max: number;
    avg: number;
    median: number;
    p95: number;
    p99: number;
    stdDev: number;
  };

  /** FPS stats */
  fps: {
    min: number;
    max: number;
    avg: number;
    median: number;
  };

  /** Memory stats */
  memory: {
    min: number;
    max: number;
    avg: number;
    current: number;
    peak: number;
  };

  /** GPU stats */
  gpu?: {
    min: number;
    max: number;
    avg: number;
  };

  /** Battery stats */
  battery?: {
    min: number;
    max: number;
    avg: number;
    drainRate: number; // % per hour
  };

  /** Frame budget compliance */
  frameBudget: {
    budgetMs: number;
    compliancePercent: number;
    framesOverBudget: number;
    totalFrames: number;
  };

  /** Custom metrics aggregation */
  custom: Record<string, { min: number; max: number; avg: number }>;
}

/** Performance report */
export interface PerformanceReport {
  /** Report timestamp */
  timestamp: number;
  /** Duration covered (ms) */
  durationMs: number;
  /** Aggregated metrics */
  metrics: AggregatedMetrics;
  /** Warnings generated */
  warnings: PerformanceWarning[];
  /** Overall score (0-100) */
  score: number;
  /** Summary */
  summary: string;
}

/** Performance warning */
export interface PerformanceWarning {
  metric: string;
  value: number;
  threshold: number;
  severity: 'warning' | 'critical';
  timestamp: number;
  message: string;
}

/** Performance budget configuration */
export interface PerformanceBudget {
  /** Max frame time (ms) */
  maxFrameTimeMs: number;
  /** Min FPS */
  minFPS: number;
  /** Max memory (MB) */
  maxMemoryMB: number;
  /** Max GPU time (ms) */
  maxGPUTimeMs: number;
  /** Max frame time variance */
  maxFrameVariance: number;
  /** Min frame budget compliance % */
  minCompliancePercent: number;
}

export const DEFAULT_PERFORMANCE_BUDGET: PerformanceBudget = {
  maxFrameTimeMs: 16.67, // 60 FPS
  minFPS: 55,
  maxMemoryMB: 500,
  maxGPUTimeMs: 8.0,
  maxFrameVariance: 2.0,
  minCompliancePercent: 95,
};

/**
 * Comprehensive performance monitor
 */
export class PerformanceMonitor {
  private config: PerformanceMonitorConfig;
  private budget: PerformanceBudget;
  private samples: PerformanceSample[] = [];
  private warnings: PerformanceWarning[] = [];
  private customMetrics: Map<string, number[]> = new Map();
  private samplingInterval: number | null = null;
  private lastFrameTime = 0;
  private frameCount = 0;
  private frameTimeSum = 0;
  private gpuTimer: GPUTimer | null = null;
  private batteryManager: BatteryManager | null = null;
  private isRunning = false;

  constructor(
    config: Partial<PerformanceMonitorConfig> = {},
    budget: Partial<PerformanceBudget> = {}
  ) {
    this.config = { ...DEFAULT_PERFORMANCE_MONITOR_CONFIG, ...config };
    this.budget = { ...DEFAULT_PERFORMANCE_BUDGET, ...budget };

    // Initialize GPU timer if enabled
    if (this.config.enableGPUTiming) {
      this.gpuTimer = new GPUTimer();
    }

    // Initialize battery manager if enabled
    if (this.config.enableBatteryTracking) {
      this.batteryManager = new BatteryManager();
    }
  }

  /**
   * Start performance monitoring
   */
  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;

    // Start sampling
    this.samplingInterval = window.setInterval(() => {
      this.takeSample();
    }, this.config.sampleIntervalMs);

    // Start GPU timer
    this.gpuTimer?.start();

    // Start battery monitoring
    this.batteryManager?.start();
  }

  /**
   * Stop performance monitoring
   */
  public stop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;

    if (this.samplingInterval !== null) {
      clearInterval(this.samplingInterval);
      this.samplingInterval = null;
    }

    this.gpuTimer?.stop();
    this.batteryManager?.stop();
  }

  /**
   * Record a frame time (call each frame)
   */
  public recordFrame(frameTimeMs: number): void {
    this.lastFrameTime = frameTimeMs;
    this.frameCount++;
    this.frameTimeSum += frameTimeMs;
  }

  /**
   * Record custom metric
   */
  public recordMetric(name: string, value: number): void {
    if (!this.customMetrics.has(name)) {
      this.customMetrics.set(name, []);
    }
    const arr = this.customMetrics.get(name)!;
    arr.push(value);
    if (arr.length > this.config.historySize) {
      arr.shift();
    }
  }

  /**
   * Take a performance sample
   */
  private takeSample(): void {
    const now = performance.now();
    const memoryInfo = this.getMemoryInfo();
    const gpuTime = this.gpuTimer?.getLastTime();
    const batteryInfo = this.batteryManager?.getInfo();

    // Calculate current FPS
    const fps = this.frameTimeSum > 0 ? (this.frameCount * 1000) / this.frameTimeSum : 0;

    const sample: PerformanceSample = {
      timestamp: now,
      frameTimeMs: this.lastFrameTime,
      fps,
      memoryUsageMB: memoryInfo.used,
      memoryPressure: memoryInfo.pressure,
      gpuTimeMs: gpuTime,
      batteryLevel: batteryInfo?.level,
      batteryCharging: batteryInfo?.charging,
      custom: {},
    };

    // Add custom metrics
    for (const [name, values] of this.customMetrics) {
      if (values.length > 0) {
        sample.custom[name] = values[values.length - 1];
      }
    }

    this.samples.push(sample);
    if (this.samples.length > this.config.historySize) {
      this.samples.shift();
    }

    // Reset frame counters for next interval
    this.frameCount = 0;
    this.frameTimeSum = 0;

    // Check budgets
    this.checkBudgets(sample);
  }

  /**
   * Get memory information
   */
  private getMemoryInfo(): { used: number; pressure: number } {
    if (!this.config.enableMemoryTracking) {
      return { used: 0, pressure: 0 };
    }

    if ('memory' in performance) {
      const mem = (performance as any).memory;
      const used = mem.usedJSHeapSize / (1024 * 1024);
      const limit = mem.jsHeapSizeLimit / (1024 * 1024);
      return { used, pressure: used / limit };
    }

    // Fallback estimation
    return { used: 50, pressure: 0.1 };
  }

  /**
   * Check performance budgets
   */
  private checkBudgets(sample: PerformanceSample): void {
    // Frame time
    if (sample.frameTimeMs > this.budget.maxFrameTimeMs) {
      this.addWarning({
        metric: 'frameTime',
        value: sample.frameTimeMs,
        threshold: this.budget.maxFrameTimeMs,
        severity: sample.frameTimeMs > this.budget.maxFrameTimeMs * 1.5 ? 'critical' : 'warning',
        timestamp: sample.timestamp,
        message: `Frame time ${sample.frameTimeMs.toFixed(2)}ms exceeds budget ${this.budget.maxFrameTimeMs}ms`,
      });
    }

    // FPS
    if (sample.fps > 0 && sample.fps < this.budget.minFPS) {
      this.addWarning({
        metric: 'fps',
        value: sample.fps,
        threshold: this.budget.minFPS,
        severity: sample.fps < this.budget.minFPS * 0.9 ? 'critical' : 'warning',
        timestamp: sample.timestamp,
        message: `FPS ${sample.fps.toFixed(1)} below minimum ${this.budget.minFPS}`,
      });
    }

    // Memory
    if (sample.memoryUsageMB > this.budget.maxMemoryMB) {
      this.addWarning({
        metric: 'memory',
        value: sample.memoryUsageMB,
        threshold: this.budget.maxMemoryMB,
        severity: sample.memoryUsageMB > this.budget.maxMemoryMB * 1.2 ? 'critical' : 'warning',
        timestamp: sample.timestamp,
        message: `Memory ${sample.memoryUsageMB.toFixed(1)}MB exceeds budget ${this.budget.maxMemoryMB}MB`,
      });
    }

    // GPU time
    if (sample.gpuTimeMs !== undefined && sample.gpuTimeMs > this.budget.maxGPUTimeMs) {
      this.addWarning({
        metric: 'gpuTime',
        value: sample.gpuTimeMs,
        threshold: this.budget.maxGPUTimeMs,
        severity: sample.gpuTimeMs > this.budget.maxGPUTimeMs * 1.5 ? 'critical' : 'warning',
        timestamp: sample.timestamp,
        message: `GPU time ${sample.gpuTimeMs.toFixed(2)}ms exceeds budget ${this.budget.maxGPUTimeMs}ms`,
      });
    }
  }

  /**
   * Add a warning
   */
  private addWarning(warning: PerformanceWarning): void {
    this.warnings.push(warning);
    if (this.warnings.length > 1000) {
      this.warnings.shift();
    }

    if (warning.severity === 'critical') {
      this.config.onCritical?.(warning.metric, warning.value, warning.threshold);
    } else {
      this.config.onWarning?.(warning.metric, warning.value, warning.threshold);
    }
  }

  /**
   * Get aggregated metrics over time range
   */
  public getAggregatedMetrics(startTime?: number, endTime?: number): AggregatedMetrics {
    const filtered = this.filterSamples(startTime, endTime);

    if (filtered.length === 0) {
      return this.createEmptyAggregated();
    }

    const frameTimes = filtered.map(s => s.frameTimeMs).sort((a, b) => a - b);
    const fpsValues = filtered.map(s => s.fps).filter(f => f > 0).sort((a, b) => a - b);
    const memoryValues = filtered.map(s => s.memoryUsageMB).sort((a, b) => a - b);
    const gpuValues = filtered.map(s => s.gpuTimeMs).filter((v): v is number => v !== undefined).sort((a, b) => a - b);
    const batteryValues = filtered.map(s => s.batteryLevel).filter((v): v is number => v !== undefined);

    return {
      startTime: filtered[0].timestamp,
      endTime: filtered[filtered.length - 1].timestamp,
      sampleCount: filtered.length,
      frameTime: this.calculateStats(frameTimes),
      fps: this.calculateFPSStats(fpsValues),
      memory: {
        min: memoryValues[0] || 0,
        max: memoryValues[memoryValues.length - 1] || 0,
        avg: memoryValues.reduce((a, b) => a + b, 0) / memoryValues.length,
        current: filtered[filtered.length - 1].memoryUsageMB,
        peak: memoryValues[memoryValues.length - 1] || 0,
      },
      gpu: gpuValues.length > 0 ? this.calculateStats(gpuValues) : undefined,
      battery: batteryValues.length > 1 ? this.calculateBatteryStats(batteryValues, filtered) : undefined,
      frameBudget: this.calculateFrameBudgetCompliance(filtered),
      custom: this.calculateCustomStats(),
    };
  }

  private filterSamples(startTime?: number, endTime?: number): PerformanceSample[] {
    return this.samples.filter(s => {
      if (startTime && s.timestamp < startTime) return false;
      if (endTime && s.timestamp > endTime) return false;
      return true;
    });
  }

  private calculateStats(values: number[]): AggregatedMetrics['frameTime'] {
    if (values.length === 0) {
      return { min: 0, max: 0, avg: 0, median: 0, p95: 0, p99: 0, stdDev: 0 };
    }

    const sum = values.reduce((a, b) => a + b, 0);
    const avg = sum / values.length;
    const median = values[Math.floor(values.length / 2)];
    const p95 = values[Math.floor(values.length * 0.95)];
    const p99 = values[Math.floor(values.length * 0.99)];

    const variance = values.reduce((a, b) => a + (b - avg) ** 2, 0) / values.length;
    const stdDev = Math.sqrt(variance);

    return {
      min: values[0],
      max: values[values.length - 1],
      avg,
      median,
      p95,
      p99,
      stdDev,
    };
  }

  private calculateFPSStats(values: number[]): AggregatedMetrics['fps'] {
    if (values.length === 0) {
      return { min: 0, max: 0, avg: 0, median: 0 };
    }
    return {
      min: values[0],
      max: values[values.length - 1],
      avg: values.reduce((a, b) => a + b, 0) / values.length,
      median: values[Math.floor(values.length / 2)],
    };
  }

  private calculateBatteryStats(
    values: number[],
    samples: PerformanceSample[]
  ): AggregatedMetrics['battery'] {
    const min = values[0];
    const max = values[values.length - 1];
    const avg = values.reduce((a, b) => a + b, 0) / values.length;

    // Calculate drain rate (% per hour)
    const firstSample = samples[0];
    const lastSample = samples[samples.length - 1];
    const timeDiffHours = (lastSample.timestamp - firstSample.timestamp) / (1000 * 60 * 60);
    const levelDiff = firstSample.batteryLevel! - lastSample.batteryLevel!;
    const drainRate = timeDiffHours > 0 ? levelDiff / timeDiffHours : 0;

    return { min, max, avg, drainRate: Math.max(0, drainRate) };
  }

  private calculateFrameBudgetCompliance(samples: PerformanceSample[]): AggregatedMetrics['frameBudget'] {
    const budgetMs = this.budget.maxFrameTimeMs;
    let framesOverBudget = 0;
    for (const sample of samples) {
      if (sample.frameTimeMs > budgetMs) framesOverBudget++;
    }
    return {
      budgetMs,
      compliancePercent: samples.length > 0
        ? ((samples.length - framesOverBudget) / samples.length) * 100
        : 100,
      framesOverBudget,
      totalFrames: samples.length,
    };
  }

  private calculateCustomStats(): AggregatedMetrics['custom'] {
    const result: AggregatedMetrics['custom'] = {};
    for (const [name, values] of this.customMetrics) {
      if (values.length > 0) {
        const sorted = [...values].sort((a, b) => a - b);
        result[name] = {
          min: sorted[0],
          max: sorted[sorted.length - 1],
          avg: sorted.reduce((a, b) => a + b, 0) / sorted.length,
        };
      }
    }
    return result;
  }

  private createEmptyAggregated(): AggregatedMetrics {
    return {
      startTime: 0,
      endTime: 0,
      sampleCount: 0,
      frameTime: { min: 0, max: 0, avg: 0, median: 0, p95: 0, p99: 0, stdDev: 0 },
      fps: { min: 0, max: 0, avg: 0, median: 0 },
      memory: { min: 0, max: 0, avg: 0, current: 0, peak: 0 },
      frameBudget: { budgetMs: this.budget.maxFrameTimeMs, compliancePercent: 100, framesOverBudget: 0, totalFrames: 0 },
      custom: {},
    };
  }

  /**
   * Generate a performance report
   */
  public generateReport(durationMs?: number): PerformanceReport {
    const endTime = performance.now();
    const startTime = durationMs ? endTime - durationMs : this.samples[0]?.timestamp || endTime;

    const metrics = this.getAggregatedMetrics(startTime, endTime);
    const relevantWarnings = this.warnings.filter(w => w.timestamp >= startTime && w.timestamp <= endTime);

    // Calculate overall score (0-100)
    let score = 100;
    score -= Math.max(0, (100 - metrics.frameBudget.compliancePercent) * 2); // Frame budget compliance
    score -= Math.max(0, (metrics.frameTime.p99 - this.budget.maxFrameTimeMs) * 5); // Frame time
    score -= Math.max(0, (this.budget.minFPS - metrics.fps.avg) * 2); // FPS
    score -= Math.max(0, (metrics.memory.peak - this.budget.maxMemoryMB) * 0.1); // Memory
    if (metrics.gpu) {
      score -= Math.max(0, (metrics.gpu.avg - this.budget.maxGPUTimeMs) * 5); // GPU
    }
    score = Math.max(0, Math.min(100, Math.round(score)));

    // Generate summary
    const summary = this.generateSummary(metrics, relevantWarnings, score);

    return {
      timestamp: endTime,
      durationMs: endTime - startTime,
      metrics,
      warnings: relevantWarnings,
      score,
      summary,
    };
  }

  private generateSummary(
    metrics: AggregatedMetrics,
    warnings: PerformanceWarning[],
    score: number
  ): string {
    const parts: string[] = [];

    parts.push(`Overall Score: ${score}/100`);
    parts.push(`Avg FPS: ${metrics.fps.avg.toFixed(1)} (min: ${metrics.fps.min.toFixed(1)})`);
    parts.push(`Frame Time: avg ${metrics.frameTime.avg.toFixed(2)}ms, p99 ${metrics.frameTime.p99.toFixed(2)}ms`);
    parts.push(`Frame Budget Compliance: ${metrics.frameBudget.compliancePercent.toFixed(1)}%`);
    parts.push(`Memory: avg ${metrics.memory.avg.toFixed(1)}MB, peak ${metrics.memory.peak.toFixed(1)}MB`);

    if (metrics.gpu) {
      parts.push(`GPU Time: avg ${metrics.gpu.avg.toFixed(2)}ms`);
    }

    if (metrics.battery) {
      parts.push(`Battery Drain: ${metrics.battery.drainRate.toFixed(1)}%/hr`);
    }

    if (warnings.length > 0) {
      const critical = warnings.filter(w => w.severity === 'critical').length;
      const warningCount = warnings.filter(w => w.severity === 'warning').length;
      parts.push(`Warnings: ${critical} critical, ${warningCount} warnings`);
    }

    return parts.join(' | ');
  }

  /**
   * Get recent samples
   */
  public getSamples(count?: number): PerformanceSample[] {
    if (count === undefined || count >= this.samples.length) {
      return [...this.samples];
    }
    return this.samples.slice(-count);
  }

  /**
   * Get warnings
   */
  public getWarnings(since?: number): PerformanceWarning[] {
    if (!since) return [...this.warnings];
    return this.warnings.filter(w => w.timestamp >= since);
  }

  /**
   * Clear history
   */
  public clear(): void {
    this.samples = [];
    this.warnings = [];
    this.customMetrics.clear();
  }

  /**
   * Update budget
   */
  public updateBudget(budget: Partial<PerformanceBudget>): void {
    this.budget = { ...this.budget, ...budget };
  }

  /**
   * Export data for analysis
   */
  public exportData(): string {
    return JSON.stringify({
      config: this.config,
      budget: this.budget,
      samples: this.samples,
      warnings: this.warnings,
      customMetrics: Object.fromEntries(this.customMetrics),
    }, null, 2);
  }
}

/**
 * GPU Timer for measuring GPU frame time
 */
class GPUTimer {
  private gl: WebGL2RenderingContext | null = null;
  private queries: WebGLQuery[] = [];
  private currentQuery: WebGLQuery | null = null;
  private lastTime = 0;
  private queryIndex = 0;
  private readonly MAX_QUERIES = 3;

  start(): void {
    // Would initialize with WebGL2 context
    // For now, placeholder
  }

  stop(): void {
    this.queries = [];
  }

  beginFrame(gl: WebGL2RenderingContext): void {
    this.gl = gl;
    if (this.queries.length < this.MAX_QUERIES) {
      const query = gl.createQuery();
      if (query) this.queries.push(query);
    }
    this.currentQuery = this.queries[this.queryIndex];
    if (this.currentQuery) {
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if (ext) {
        gl.beginQuery(ext.TIME_ELAPSED_EXT, this.currentQuery);
      }
    }
  }

  endFrame(): void {
    if (this.gl && this.currentQuery) {
      const ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if (ext) {
        this.gl.endQuery(ext.TIME_ELAPSED_EXT);
      }
      this.queryIndex = (this.queryIndex + 1) % this.MAX_QUERIES;
    }
  }

  private readonly TIME_ELAPSED_EXT = 0x8F44;

  getLastTime(): number | undefined {
    if (!this.gl || !this.currentQuery) return undefined;

    const available = this.gl.getQueryParameter(this.currentQuery, this.gl.QUERY_RESULT_AVAILABLE);
    if (available) {
      const time = this.gl.getQueryParameter(this.currentQuery, this.gl.QUERY_RESULT);
      this.lastTime = time / 1_000_000; // Convert nanoseconds to ms
      return this.lastTime;
    }
    return this.lastTime > 0 ? this.lastTime : undefined;
  }
}

/**
 * Battery Manager for tracking battery status
 */
class BatteryManager {
  private battery: any = null;
  private level = 1;
  private charging = false;
  private startLevel = 1;
  private startTime = 0;

  async start(): Promise<void> {
    if ('getBattery' in navigator) {
      try {
        this.battery = await (navigator as any).getBattery();
        this.level = this.battery.level;
        this.charging = this.battery.charging;
        this.startLevel = this.level;
        this.startTime = performance.now();

        this.battery.addEventListener('levelchange', () => {
          this.level = this.battery.level;
        });
        this.battery.addEventListener('chargingchange', () => {
          this.charging = this.battery.charging;
        });
      } catch (e) {
        console.warn('Battery API not available:', e);
      }
    }
  }

  stop(): void {
    if (this.battery) {
      this.battery.removeEventListener('levelchange', () => {});
      this.battery.removeEventListener('chargingchange', () => {});
      this.battery = null;
    }
  }

  getInfo(): { level: number; charging: boolean } | null {
    if (!this.battery) return null;
    return { level: this.level, charging: this.charging };
  }
}

/**
 * Create a performance monitor instance
 */
export function createPerformanceMonitor(
  config?: Partial<PerformanceMonitorConfig>,
  budget?: Partial<PerformanceBudget>
): PerformanceMonitor {
  return new PerformanceMonitor(config, budget);
}

/**
 * Performance profiler for detailed function-level timing
 */
export class PerformanceProfiler {
  private marks: Map<string, number> = new Map();
  private measures: Map<string, number[]> = new Map();
  private enabled = true;

  /**
   * Mark a point in time
   */
  public mark(name: string): void {
    if (!this.enabled) return;
    this.marks.set(name, performance.now());
  }

  /**
   * Measure time between two marks
   */
  public measure(name: string, startMark: string, endMark?: string): number | null {
    if (!this.enabled) return null;

    const startTime = this.marks.get(startMark);
    if (startTime === undefined) return null;

    const endTime = endMark ? this.marks.get(endMark) : performance.now();
    if (endTime === undefined) return null;

    const duration = endTime - startTime;

    if (!this.measures.has(name)) {
      this.measures.set(name, []);
    }
    this.measures.get(name)!.push(duration);

    return duration;
  }

  /**
   * Get statistics for a measure
   */
  public getStats(name: string): { count: number; avg: number; min: number; max: number; total: number } | null {
    const values = this.measures.get(name);
    if (!values || values.length === 0) return null;

    const sum = values.reduce((a, b) => a + b, 0);
    return {
      count: values.length,
      avg: sum / values.length,
      min: Math.min(...values),
      max: Math.max(...values),
      total: sum,
    };
  }

  /**
   * Get all measures
   */
  public getAllStats(): Record<string, { count: number; avg: number; min: number; max: number; total: number }> {
    const result: Record<string, any> = {};
    for (const [name] of this.measures) {
      result[name] = this.getStats(name);
    }
    return result;
  }

  /**
   * Clear all data
   */
  public clear(): void {
    this.marks.clear();
    this.measures.clear();
  }

  /**
   * Enable/disable profiler
   */
  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }
}

/**
 * Global profiler instance
 */
export const globalProfiler = new PerformanceProfiler();
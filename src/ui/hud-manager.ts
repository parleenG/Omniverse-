/**
 * HUD Manager - Heads-up display orchestration.
 *
 * Provides health/energy bars, quest log, and multiverse timeline visualizer
 * state for the immediate-mode UI overlay.
 */

export interface HUDVector2 {
  x: number;
  y: number;
}

export interface HealthBarState {
  id: string;
  label: string;
  current: number;
  max: number;
  predictedDamage: number;
  visible: boolean;
}

export interface ResourceBarState {
  id: string;
  label: string;
  current: number;
  max: number;
  color: string;
  visible: boolean;
}

export interface QuestLogEntry {
  questId: string;
  title: string;
  status: 'active' | 'completed' | 'failed';
  objectives: Array<{
    id: string;
    description: string;
    current: number;
    target: number;
    complete: boolean;
  }>;
}

export interface TimelineNode {
  id: string;
  tick: number;
  isPrime: boolean;
  civilizationTier: number;
  children: string[];
}

export interface MultiverseTimelineState {
  currentTimelineId: string;
  nodes: TimelineNode[];
  paradoxCount: number;
}

export interface HUDManagerConfig {
  safeAreaInsets: { top: number; right: number; bottom: number; left: number };
  scale: number;
}

export const DEFAULT_HUD_MANAGER_CONFIG: HUDManagerConfig = {
  safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
  scale: 1,
};

export class HUDManager {
  private config: HUDManagerConfig;
  private healthBars: Map<string, HealthBarState> = new Map();
  private resourceBars: Map<string, ResourceBarState> = new Map();
  private questLog: QuestLogEntry[] = [];
  private timeline: MultiverseTimelineState = {
    currentTimelineId: 'prime',
    nodes: [],
    paradoxCount: 0,
  };
  private visible = true;

  constructor(config: Partial<HUDManagerConfig> = {}) {
    this.config = { ...DEFAULT_HUD_MANAGER_CONFIG, ...config };
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public upsertHealthBar(state: HealthBarState): void {
    this.healthBars.set(state.id, { ...state });
  }

  public getHealthBar(id: string): HealthBarState | undefined {
    const bar = this.healthBars.get(id);
    return bar ? { ...bar } : undefined;
  }

  public updateHealth(id: string, current: number, predictedDamage = 0): void {
    const bar = this.healthBars.get(id);
    if (!bar) return;
    bar.current = Math.max(0, Math.min(bar.max, current));
    bar.predictedDamage = Math.max(0, predictedDamage);
  }

  public upsertResourceBar(state: ResourceBarState): void {
    this.resourceBars.set(state.id, { ...state });
  }

  public getResourceBar(id: string): ResourceBarState | undefined {
    const bar = this.resourceBars.get(id);
    return bar ? { ...bar } : undefined;
  }

  public setQuestLog(entries: QuestLogEntry[]): void {
    this.questLog = entries.map((entry) => ({
      ...entry,
      objectives: entry.objectives.map((objective) => ({ ...objective })),
    }));
  }

  public getQuestLog(): QuestLogEntry[] {
    return this.questLog.map((entry) => ({
      ...entry,
      objectives: entry.objectives.map((objective) => ({ ...objective })),
    }));
  }

  public setTimeline(state: MultiverseTimelineState): void {
    this.timeline = {
      currentTimelineId: state.currentTimelineId,
      nodes: state.nodes.map((node) => ({ ...node, children: [...node.children] })),
      paradoxCount: state.paradoxCount,
    };
  }

  public getTimeline(): MultiverseTimelineState {
    return {
      currentTimelineId: this.timeline.currentTimelineId,
      nodes: this.timeline.nodes.map((node) => ({ ...node, children: [...node.children] })),
      paradoxCount: this.timeline.paradoxCount,
    };
  }

  public getHealthBars(): HealthBarState[] {
    return Array.from(this.healthBars.values()).map((bar) => ({ ...bar }));
  }

  public getResourceBars(): ResourceBarState[] {
    return Array.from(this.resourceBars.values()).map((bar) => ({ ...bar }));
  }

  public getConfig(): HUDManagerConfig {
    return { ...this.config, safeAreaInsets: { ...this.config.safeAreaInsets } };
  }
}

export function createHUDManager(config?: Partial<HUDManagerConfig>): HUDManager {
  return new HUDManager(config);
}
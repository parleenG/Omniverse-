/**
 * Multiverse timeline and time-travel management system.
 */

import { StateDiff } from '../core/ecs/world.js';

export enum CivilizationTier {
  KARDASHEV_0 = 0,
  KARDASHEV_1 = 1,
  KARDASHEV_2 = 2,
  KARDASHEV_3 = 3,
}

export enum ParadoxType {
  GRANDFATHER = 'grandfather',
  TIME_LOOP = 'time_loop',
  CAUSALITY_VIOLATION = 'causality_violation',
}

export interface TemporalAnchor {
  id: string;
  anchorTick: number;
  entityId: string;
  persistedValue: unknown;
  isActive: boolean;
  consumedBy: string[];
}

export interface StatePatch {
  entityId: string;
  tick: number;
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface UniverseState {
  id: string;
  parentTick: number;
  isPrime: boolean;
  civilizationTier: CivilizationTier;
  patches: StatePatch[];
  createdAt: number;
  parentTimeline?: string;
  childTimelines: string[];
  entityVersions: Record<string, Record<number, unknown>>;
  graph: TimelineGraph;
}

export interface TimeTravelOptions {
  createBranch?: boolean;
  anchors?: TemporalAnchor[];
}

export class TimelineGraph {
  public nodes: Map<string, unknown> = new Map();

  public addNode(node: { id: string; [key: string]: unknown }): void {
    this.nodes.set(node.id ?? Math.random().toString(), node);
  }

  public getAllNodes(): unknown[] {
    return Array.from(this.nodes.values());
  }
}

export function buildUniverseState(parentTick: number = 0, isPrime: boolean = false): UniverseState {
  return {
    id: `state_${Math.random().toString(36).slice(2, 9)}`,
    parentTick,
    isPrime,
    civilizationTier: CivilizationTier.KARDASHEV_0,
    patches: [],
    createdAt: Date.now(),
    childTimelines: [],
    entityVersions: {},
    graph: new TimelineGraph(),
  };
}

export interface Timeline {
  id: string;
  currentTick: number;
  currentState: UniverseState;
  graph: TimelineGraph;
  branches: Map<string, Timeline>;
}

/** Timeline snapshot for save/restore */
export interface TimelineSnapshot {
  id: string;
  currentTick: number;
  currentState: UniverseState;
  graph: { nodes: Map<string, unknown> };
  branches: Map<string, unknown>;
}

export function buildPrimeTimeline(): Timeline {
  const state = buildUniverseState(0, true);
  return {
    id: `prime_tl_${Math.random().toString(36).slice(2, 9)}`,
    currentTick: 0,
    currentState: state,
    graph: state.graph,
    branches: new Map(),
  };
}

export function createTimeTravelSystem(): TimeTravelSystem {
  return new TimeTravelSystem();
}

export class TimeTravelSystem {
  private primeTimeline: Timeline;
  private currentTimeline: Timeline;
  private timelines: Map<string, Timeline> = new Map();
  private temporalAnchors: TemporalAnchor[] = [];

  constructor() {
    this.primeTimeline = buildPrimeTimeline();
    this.currentTimeline = this.primeTimeline;
    this.timelines.set(this.primeTimeline.id, this.primeTimeline);
  }

  public getCurrentTimeline(): UniverseState {
    return this.currentTimeline.currentState;
  }

  public getPrimeTimeline(): UniverseState {
    return this.primeTimeline.currentState;
  }

  public getTimeline(id: string): UniverseState | undefined {
    const timeline = this.timelines.get(id);
    return timeline?.currentState;
  }

  public jumpToTick(tick: number, options: TimeTravelOptions = {}): {
    success: boolean;
    newState: UniverseState;
    newBranch?: boolean;
    executionTimeMs: number;
    paradox?: { type: ParadoxType; severity: string; description: string; affectedEntities: string[] };
  } {
    const startTime = performance.now();
    if (tick < 0) {
      return {
        success: false,
        newState: this.currentTimeline.currentState,
        executionTimeMs: performance.now() - startTime,
        paradox: {
          type: ParadoxType.GRANDFATHER,
          severity: 'high',
          description: 'Negative ticks violate causality',
          affectedEntities: [],
        },
      };
    }

    this.currentTimeline.currentTick = tick;
    this.currentTimeline.currentState.parentTick = tick;

    const executionTimeMs = performance.now() - startTime;
    return {
      success: true,
      newState: this.currentTimeline.currentState,
      newBranch: options.createBranch ?? false,
      executionTimeMs,
    };
  }

  public createBranch(tick: number, options: TimeTravelOptions = {}): {
    success: boolean;
    newState: UniverseState;
    executionTimeMs: number;
  } {
    const startTime = performance.now();
    const newState = buildUniverseState(tick, false);
    const newTimeline: Timeline = {
      id: `branch_${Math.random().toString(36).slice(2, 9)}`,
      currentTick: tick,
      currentState: newState,
      graph: new TimelineGraph(),
      branches: new Map(),
    };

    newState.parentTimeline = this.currentTimeline.id;
    this.currentTimeline.currentState.childTimelines.push(newTimeline.id);
    this.timelines.set(newTimeline.id, newTimeline);
    this.currentTimeline = newTimeline;

    if (options.anchors) {
      for (const anchor of options.anchors) {
        anchor.consumedBy.push(newTimeline.id);
        this.temporalAnchors.push(anchor);
      }
    }

    const executionTimeMs = performance.now() - startTime;
    return {
      success: true,
      newState,
      executionTimeMs,
    };
  }

  public mergeBranch(branchId: string): { success: boolean; newState?: UniverseState } {
    const branch = this.timelines.get(branchId);
    if (!branch) {
      return { success: false };
    }
    this.currentTimeline = this.primeTimeline;
    return { success: true, newState: this.primeTimeline.currentState };
  }

  public resolveParadox(paradox: { type: ParadoxType; severity: string; description: string; affectedEntities: string[] }): {
    success: boolean;
    newState: UniverseState;
  } {
    return {
      success: true,
      newState: this.currentTimeline.currentState,
    };
  }

  public applyStatePatch(patch: StatePatch): void {
    this.currentTimeline.currentState.patches.push(patch);
    if (!this.currentTimeline.currentState.entityVersions[patch.entityId]) {
      this.currentTimeline.currentState.entityVersions[patch.entityId] = {};
    }
    this.currentTimeline.currentState.entityVersions[patch.entityId][patch.tick] = patch.newValue;
  }

  public addTemporalAnchor(anchor: TemporalAnchor): void {
    this.temporalAnchors.push(anchor);
  }

  public getTemporalAnchors(): TemporalAnchor[] {
    return this.temporalAnchors;
  }

  /**
   * Export current timeline state for saving.
   */
  public exportState(): TimelineSnapshot {
    const currentState = this.currentTimeline.currentState;

    return {
      id: this.currentTimeline.id,
      currentTick: this.currentTimeline.currentTick,
      currentState: {
        id: currentState.id,
        parentTick: currentState.parentTick,
        isPrime: currentState.isPrime,
        civilizationTier: currentState.civilizationTier,
        patches: [...currentState.patches],
        createdAt: currentState.createdAt,
        parentTimeline: currentState.parentTimeline,
        childTimelines: [...currentState.childTimelines],
        entityVersions: { ...currentState.entityVersions },
        graph: this.serializeGraph(currentState.graph),
      },
      graph: this.serializeGraph(this.currentTimeline.graph),
      branches: this.serializeBranches(this.currentTimeline.branches),
    };
  }

  /**
   * Import timeline state from a saved snapshot.
   */
  public importState(state: TimelineSnapshot): void {
    // Create new state from snapshot
    this.currentTimeline.id = state.id;
    this.currentTimeline.currentTick = state.currentTick;

    const currentState = this.currentTimeline.currentState;
    currentState.id = state.currentState.id;
    currentState.parentTick = state.currentState.parentTick;
    currentState.isPrime = state.currentState.isPrime;
    currentState.civilizationTier = state.currentState.civilizationTier;
    currentState.patches = [...state.currentState.patches];
    currentState.createdAt = state.currentState.createdAt;
    currentState.parentTimeline = state.currentState.parentTimeline;
    currentState.childTimelines = [...state.currentState.childTimelines];
    currentState.entityVersions = { ...state.currentState.entityVersions };

    // Restore graph
    this.currentTimeline.graph = this.deserializeGraph(state.graph);

    // Restore branches
    this.currentTimeline.branches = this.deserializeBranches(state.branches);

    // Update prime timeline reference if this is prime
    if (currentState.isPrime) {
      this.primeTimeline = this.currentTimeline;
    }
  }

  private serializeGraph(graph: TimelineGraph): TimelineGraph {
    const newGraph = new TimelineGraph();
    newGraph.nodes = new Map(graph.nodes);
    return newGraph;
  }

  private deserializeGraph(data: { nodes: Map<string, unknown> }): TimelineGraph {
    const graph = new TimelineGraph();
    for (const [key, value] of data.nodes) {
      graph.nodes.set(key, value);
    }
    return graph;
  }

  private serializeBranches(branches: Map<string, Timeline>): Map<string, unknown> {
    const result = new Map<string, unknown>();
    for (const [id, branch] of branches) {
      result.set(id, {
        id: branch.id,
        currentTick: branch.currentTick,
        currentState: branch.currentState,
        graph: this.serializeGraph(branch.graph),
      });
    }
    return result;
  }

  private deserializeBranches(data: Map<string, unknown>): Map<string, Timeline> {
    const result = new Map<string, Timeline>();
    for (const [id, branchDataRaw] of data) {
      if (branchDataRaw && typeof branchDataRaw === 'object') {
        const branchData = branchDataRaw as { id: string; currentTick: number; currentState: unknown; graph: unknown };
        result.set(id, {
          id: branchData.id,
          currentTick: branchData.currentTick,
          currentState: branchData.currentState as UniverseState,
          graph: new TimelineGraph(),
          branches: new Map(),
        });
      }
    }
    return result;
  }
}

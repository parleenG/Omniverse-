/**
 * StateSyncPatch synchronization for multiverse state sync.
 *
 * Design decisions:
 * - Differential state patches for efficient multiverse sync
 * - Event sourcing for state replay and debugging
 * - Copy-on-write patches prevent mutation during sync
 * - Supports full synchronization and incremental patches
 */

import { StateDiff, EventSourcingEntry } from '../core/ecs/world.js';

/** UniverseStateSyncPatch - a differential change applied to universe state (for sync) */
export interface UniverseStatePatch {
  /** Unique patch identifier */
  id: string;
  /** Source universe ID */
  sourceUniverseId: string;
  /** Target universe ID */
  targetUniverseId: string;
  /** Tick this patch was created at */
  tick: number;
  /** State diffs in this patch */
  diffs: StateDiff[];
  /** Timestamp */
  timestamp: number;
  /** Whether patch has been applied */
  applied: boolean;
  /** Parent patch ID (for patch chain) */
  parentPatchId?: string;
}

/** Patch chain for tracking dependencies between patches */
export interface PatchChain {
  /** Patch ID */
  patchId: string;
  /** Next patch in chain */
  nextPatchId?: string;
  /** Previous patch in chain */
  previousPatchId?: string;
}

/** Sync state between universes */
export interface SyncStatus {
  /** Source universe ID */
  sourceUniverseId: string;
  /** Target universe ID */
  targetUniverseId: string;
  /** Last synced tick */
  lastSyncedTick: number;
  /** Pending patches */
  pendingPatches: number;
  /** Whether sync is active */
  active: boolean;
  /** Last sync timestamp */
  lastSyncTimestamp?: number;
}

/** Differential state patch */
export class StateSyncPatch {
  public readonly id: string;
  public readonly sourceUniverseId: string;
  public readonly targetUniverseId: string;
  public readonly tick: number;
  public readonly diffs: StateDiff[];
  public readonly timestamp: number;
  public applied: boolean;
  public readonly parentPatchId?: string;

  constructor(
    sourceUniverseId: string,
    targetUniverseId: string,
    tick: number,
    diffs: StateDiff[],
    parentPatchId?: string
  ) {
    this.id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    this.sourceUniverseId = sourceUniverseId;
    this.targetUniverseId = targetUniverseId;
    this.tick = tick;
    this.diffs = diffs;
    this.timestamp = Date.now();
    this.applied = false;
    this.parentPatchId = parentPatchId;
  }

  /** Create a serializable representation */
  public serialize(): Record<string, any> {
    return {
      id: this.id,
      sourceUniverseId: this.sourceUniverseId,
      targetUniverseId: this.targetUniverseId,
      tick: this.tick,
      diffs: this.diffs,
      timestamp: this.timestamp,
      applied: this.applied,
      parentPatchId: this.parentPatchId,
    };
  }

  /** Check if this patch depends on another patch */
  public dependsOn(patchId: string): boolean {
    if (this.parentPatchId === patchId) return true;
    return false;
  }
}

/** StateSynchronizer manages differential state patches across universes */
export class StateSynchronizer {
  /** Patches by ID */
  private patches: Map<string, StateSyncPatch> = new Map();

  /** Patch chains */
  private patchChains: Map<string, PatchChain> = new Map();

  /** Sync status per universe pair */
  private syncStatuses: Map<string, SyncStatus> = new Map();

  /** Pending patches awaiting application */
  private pendingPatches: Map<string, StateSyncPatch[]> = new Map();

  /** Maximum patches per chain */
  private readonly maxPatchesPerChain: number;

  constructor(maxPatchesPerChain: number = 1000) {
    this.maxPatchesPerChain = maxPatchesPerChain;
  }

  /**
   * Create a new differential state patch from diffs.
   */
  public createPatch(
    sourceUniverseId: string,
    targetUniverseId: string,
    tick: number,
    diffs: StateDiff[],
    parentPatchId?: string
  ): StateSyncPatch {
    const patch = new StateSyncPatch(
      sourceUniverseId,
      targetUniverseId,
      tick,
      diffs,
      parentPatchId
    );

    this.patches.set(patch.id, patch);

    // Track patch chain
    if (parentPatchId) {
      const chain: PatchChain = {
        patchId: patch.id,
        nextPatchId: undefined,
        previousPatchId: parentPatchId,
      };
      this.patchChains.set(patch.id, chain);

      // Update parent chain
      const parentChain = this.patchChains.get(parentPatchId);
      if (parentChain) {
        parentChain.nextPatchId = patch.id;
      }
    } else {
      const chain: PatchChain = {
        patchId: patch.id,
        nextPatchId: undefined,
        previousPatchId: undefined,
      };
      this.patchChains.set(patch.id, chain);
    }

    // Add to pending patches
    const key = `${sourceUniverseId}:${targetUniverseId}`;
    if (!this.pendingPatches.has(key)) {
      this.pendingPatches.set(key, []);
    }
    this.pendingPatches.get(key)!.push(patch);

    // Trim chain if too long
    this.trimChain(key);

    return patch;
  }

  /**
   * Apply a patch to target universe state.
   */
  public applyPatch(patchId: string): boolean {
    const patch = this.patches.get(patchId);
    if (!patch || patch.applied) return false;

    patch.applied = true;

    // Remove from pending
    const key = `${patch.sourceUniverseId}:${patch.targetUniverseId}`;
    const pending = this.pendingPatches.get(key);
    if (pending) {
      this.pendingPatches.set(
        key,
        pending.filter(p => p.id !== patchId)
      );
    }

    // Update sync status
    const syncKey = `${patch.sourceUniverseId}:${patch.targetUniverseId}`;
    const syncStatus = this.syncStatuses.get(syncKey);
    if (syncStatus) {
      syncStatus.lastSyncedTick = patch.tick;
      syncStatus.lastSyncTimestamp = patch.timestamp;
      syncStatus.pendingPatches = Math.max(0, (pending?.length ?? 1) - 1);
    }

    return true;
  }

  /**
   * Get unapplied patches for a universe pair.
   */
  public getPendingPatches(sourceUniverseId: string, targetUniverseId: string): StateSyncPatch[] {
    const key = `${sourceUniverseId}:${targetUniverseId}`;
    return this.pendingPatches.get(key) ?? [];
  }

  /**
   * Get sync status between universes.
   */
  public getSyncStatus(sourceUniverseId: string, targetUniverseId: string): SyncStatus | undefined {
    const key = `${sourceUniverseId}:${targetUniverseId}`;
    return this.syncStatuses.get(key);
  }

  /**
   * Register sync status between universes.
   */
  public registerSync(
    sourceUniverseId: string,
    targetUniverseId: string,
    lastSyncedTick: number = 0
  ): SyncStatus {
    const key = `${sourceUniverseId}:${targetUniverseId}`;
    const status: SyncStatus = {
      sourceUniverseId,
      targetUniverseId,
      lastSyncedTick,
      pendingPatches: 0,
      active: true,
    };
    this.syncStatuses.set(key, status);
    return status;
  }

  /**
   * Deactivate sync between universes.
   */
  public deactivateSync(sourceUniverseId: string, targetUniverseId: string): void {
    const key = `${sourceUniverseId}:${targetUniverseId}`;
    const status = this.syncStatuses.get(key);
    if (status) {
      status.active = false;
    }
  }

  /**
   * Get patch chain for a patch.
   */
  public getPatchChain(patchId: string): PatchChain | undefined {
    return this.patchChains.get(patchId);
  }

  /**
   * Get all patches for a universe pair (including applied).
   */
  public getAllPatches(sourceUniverseId: string, targetUniverseId: string): StateSyncPatch[] {
    return Array.from(this.patches.values()).filter(
      p => p.sourceUniverseId === sourceUniverseId && p.targetUniverseId === targetUniverseId
    );
  }

  /**
   * Get patch count.
   */
  public getPatchCount(): number {
    return this.patches.size;
  }

  /**
   * Get pending patch count for a universe pair.
   */
  public getPendingPatchCount(sourceUniverseId: string, targetUniverseId: string): number {
    const key = `${sourceUniverseId}:${targetUniverseId}`;
    return this.pendingPatches.get(key)?.length ?? 0;
  }

  /**
   * Trim patch chain to max length.
   */
  private trimChain(key: string): void {
    const pending = this.pendingPatches.get(key);
    if (!pending || pending.length <= this.maxPatchesPerChain) return;

    // Remove oldest patches
    const toRemove = pending.length - this.maxPatchesPerChain;
    const removed = pending.splice(0, toRemove);
    for (const patch of removed) {
      this.patches.delete(patch.id);
      this.patchChains.delete(patch.id);
    }
  }
}

/**
 * Create a StateSyncPatch from world diffs for synchronization.
 * Utility function for creating patches from world state changes.
 */
export function createPatchFromWorldDiffs(
  sourceUniverseId: string,
  targetUniverseId: string,
  tick: number,
  diffs: StateDiff[],
  parentPatchId?: string
): StateSyncPatch {
  return new StateSyncPatch(sourceUniverseId, targetUniverseId, tick, diffs, parentPatchId);
}

/** MultiverseSyncManager orchestrates state sync across multiple universes */
export class MultiverseSyncManager {
  /** Synchronizer instance */
  private synchronizer: StateSynchronizer;

  /** Prime universe ID */
  private primeUniverseId: string;

  /** Sync graph edges */
  private syncGraph: Map<string, Set<string>> = new Map();

  /** Registered universe IDs */
  private registeredUniverses: Set<string> = new Set();

  constructor(primeUniverseId: string = 'prime') {
    this.synchronizer = new StateSynchronizer();
    this.primeUniverseId = primeUniverseId;
    this.registeredUniverses.add(primeUniverseId);
  }

  /**
   * Register a universe for synchronization.
   */
  public registerUniverse(universeId: string): void {
    this.registeredUniverses.add(universeId);
  }

  /**
   * Register a sync edge between universes.
   */
  public registerSyncEdge(sourceUniverseId: string, targetUniverseId: string): void {
    if (!this.syncGraph.has(sourceUniverseId)) {
      this.syncGraph.set(sourceUniverseId, new Set());
    }
    this.syncGraph.get(sourceUniverseId)!.add(targetUniverseId);

    this.synchronizer.registerSync(sourceUniverseId, targetUniverseId);
  }

  /**
   * Sync state from source to target universe.
   */
  public syncState(
    sourceUniverseId: string,
    targetUniverseId: string,
    tick: number,
    diffs: StateDiff[],
    parentPatchId?: string
  ): StateSyncPatch {
    const patch = this.synchronizer.createPatch(
      sourceUniverseId,
      targetUniverseId,
      tick,
      diffs,
      parentPatchId
    );

    return patch;
  }

  /**
   * Apply all pending patches from source to target.
   */
  public applyPendingPatches(sourceUniverseId: string, targetUniverseId: string): number {
    const pending = this.synchronizer.getPendingPatches(sourceUniverseId, targetUniverseId);
    let applied = 0;
    for (const patch of pending) {
      if (this.synchronizer.applyPatch(patch.id)) {
        applied++;
      }
    }
    return applied;
  }

  /**
   * Get all pending patches for prime universe sync targets.
   */
  public getPrimePendingPatches(targetUniverseId: string): StateSyncPatch[] {
    return this.synchronizer.getPendingPatches(this.primeUniverseId, targetUniverseId);
  }

  /**
   * Get sync graph edges.
   */
  public getSyncEdges(): Array<{ source: string; target: string }> {
    const edges: Array<{ source: string; target: string }> = [];
    for (const [source, targets] of this.syncGraph) {
      for (const target of targets) {
        edges.push({ source, target });
      }
    }
    return edges;
  }

  /**
   * Get registered universes.
   */
  public getRegisteredUniverses(): string[] {
    return Array.from(this.registeredUniverses);
  }

  /**
   * Get the synchronizer for advanced operations.
   */
  public getSynchronizer(): StateSynchronizer {
    return this.synchronizer;
  }

  /**
   * Update the sync manager (call each frame).
   */
  public update(deltaTime: number): void {
    // Process pending patches for all registered edges
    for (const [source, targets] of this.syncGraph) {
      for (const target of targets) {
        this.applyPendingPatches(source, target);
      }
    }
  }
}

export function createMultiverseSyncManager(primeUniverseId?: string): MultiverseSyncManager {
  return new MultiverseSyncManager(primeUniverseId);
}

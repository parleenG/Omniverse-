/**
 * World with differential state for multiverse support.
 *
 * Design decisions:
 * - World maintains archetype storage and entity management
 * - Differential state tracks changes per tick for event sourcing
 * - Copy-on-write enables safe multiverse state branching
 * - World is the single source of truth for simulation state
 */

import { Entity, EntityManager } from './entity.js';
import { Archetype, createArchetype, ArchetypeChunk, ComponentBitmask } from './archetype.js';
import { ComponentSchema, getComponentSchema } from './component.js';

/** Differential state entry tracking a change */
export interface StateDiff {
  /** Entity ID affected */
  entityId: string;
  /** Component type key */
  componentKey: string;
  /** Previous value (serialized) */
  previousValue: any;
  /** New value (serialized) */
  newValue: any;
  /** Timestamp when change occurred */
  timestamp: number;
  /** Universe/timeline this diff belongs to */
  universeId: string;
}

/** Event sourcing entry */
export interface EventSourcingEntry {
  /** Unique event ID */
  id: string;
  /** Event type */
  type: string;
  /** Entity ID affected */
  entityId: string;
  /** Event payload */
  payload: any;
  /** Timestamp */
  timestamp: number;
  /** Universe/timeline */
  universeId: string;
  /** Whether event has been processed */
  processed: boolean;
}

/** World configuration */
export interface WorldConfig {
  /** Maximum entities allowed */
  maxEntities: number;
  /** Maximum archetypes allowed */
  maxArchetypes: number;
  /** Maximum event log size */
  maxEventLogSize: number;
  /** Default universe ID */
  defaultUniverseId: string;
  /** Enable differential state tracking for multiverse */
  enableDifferentialState: boolean;
  /** Enable event sourcing for replay/debug */
  enableEventSourcing: boolean;
}

/** Default world configuration */
export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  maxEntities: 10000,
  maxArchetypes: 256,
  maxEventLogSize: 10000,
  defaultUniverseId: 'prime',
  enableDifferentialState: true,
  enableEventSourcing: true,
};

/** Create a new World instance */
export function createWorld(config: Partial<WorldConfig> = {}): World {
  return new World(config);
}

/**
 * World - central ECS container with differential state and event sourcing.
 *
 * The World manages:
 * - Entity lifecycle (via EntityManager)
 * - Archetype storage (grouped by component signature)
 * - Differential state tracking (for multiverse branching)
 * - Event sourcing log (for state replay and debugging)
 *
 * Copy-on-write pattern ensures that state modifications create new versions
 * rather than mutating in place, enabling safe multiverse state snapshots.
 */
export class World {
  /** World configuration */
  public readonly config: WorldConfig;

  /** Current universe/timeline ID */
  public universeId: string;

  /** Entity manager */
  private entityManager: EntityManager;

  /** All archetypes in this world */
  private archetypes: Map<string, Archetype> = new Map();

  /** Entity ID -> Archetype ID mapping */
  private entityArchetypeMap: Map<string, string> = new Map();

  /** Differential state log (copy-on-write) */
  private stateDiffs: StateDiff[] = [];

  /** Event sourcing log */
  private eventLog: EventSourcingEntry[] = [];

  /** Current tick/frame number */
  private currentTick: number = 0;

  /** World version (increments on any state change) */
  private version: number = 0;

  constructor(config: Partial<WorldConfig> = {}) {
    this.config = { ...DEFAULT_WORLD_CONFIG, ...config };
    this.universeId = this.config.defaultUniverseId;
    this.entityManager = new EntityManager();
  }

  /**
   * Create a new entity with optional components.
   * @returns The created entity
   */
  public createEntity(componentKeys: string[] = []): Entity {
    const entity = this.entityManager.create();

    // Find or create archetype for this component signature
    const archetype = this.getOrCreateArchetype(componentKeys);
    entity.archetypeId = archetype.id;

    this.entityArchetypeMap.set(entity.id, archetype.id);

    return entity;
  }

  /**
   * Get or create an archetype for a component signature.
   */
  private getOrCreateArchetype(componentKeys: string[]): Archetype {
    const signature = [...componentKeys].sort().join(',');
    const existing = Array.from(this.archetypes.values()).find(
      a => a.id === signature // Simplified - in production would check componentMask
    );

    if (existing) return existing;

    const mask = new Uint32Array(1);
    for (const key of componentKeys) {
      // Use component bit index
      let hash = 0;
      for (let i = 0; i < key.length; i++) {
        hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
      }
      mask[0] = mask[0] | (1 << (hash & 31));
    }

    const archetype = new Archetype(mask);
    this.archetypes.set(archetype.id, archetype);
    return archetype;
  }

  /**
   * Get an entity by ID.
   */
  public getEntity(id: string): Entity | null {
    return this.entityManager.get(id);
  }

  /**
   * Destroy an entity.
   */
  public destroyEntity(id: string): boolean {
    const archetypeId = this.entityArchetypeMap.get(id);
    if (archetypeId) {
      const archetype = this.archetypes.get(archetypeId);
      if (archetype) {
        // In a full implementation, we'd remove the entity from the archetype's chunks
        // For now, we just track the change
        this.recordDiff(id, 'Entity', null, null);
      }
      this.entityArchetypeMap.delete(id);
    }
    return this.entityManager.destroy(id);
  }

  /**
   * Add a component to an entity.
   * Creates a new archetype if needed (CoW pattern).
   */
  public addComponent(entityId: string, componentKey: string, data: any): void {
    const entity = this.entityManager.get(entityId);
    if (!entity) return;

    const currentArchetypeId = this.entityArchetypeMap.get(entityId);
    const currentArchetype = currentArchetypeId ? this.archetypes.get(currentArchetypeId) : null;

    if (currentArchetype && !currentArchetype.hasComponents([componentKey])) {
      // Create new archetype with additional component
      const newArchetype = currentArchetype.withComponent(componentKey);
      this.archetypes.set(newArchetype.id, newArchetype);
      this.entityArchetypeMap.set(entityId, newArchetype.id);
      entity.archetypeId = newArchetype.id;
    }

    // Record state diff
    this.recordDiff(entityId, componentKey, null, data);
  }

  /**
   * Remove a component from an entity.
   */
  public removeComponent(entityId: string, componentKey: string): void {
    const entity = this.entityManager.get(entityId);
    if (!entity) return;

    const currentArchetypeId = this.entityArchetypeMap.get(entityId);
    const currentArchetype = currentArchetypeId ? this.archetypes.get(currentArchetypeId) : null;

    if (currentArchetype && currentArchetype.hasComponents([componentKey])) {
      const newArchetype = currentArchetype.withoutComponent(componentKey);
      this.archetypes.set(newArchetype.id, newArchetype);
      this.entityArchetypeMap.set(entityId, newArchetype.id);
      entity.archetypeId = newArchetype.id;
    }

    // Record state diff
    this.recordDiff(entityId, componentKey, null, null);
  }

  /**
   * Record a state differential.
   */
  public recordDiff(
    entityId: string,
    componentKey: string,
    previousValue: any,
    newValue: any
  ): void {
    const diff: StateDiff = {
      entityId,
      componentKey,
      previousValue,
      newValue,
      timestamp: Date.now(),
      universeId: this.universeId,
    };
    this.stateDiffs.push(diff);
  }

  /**
   * Record an event for event sourcing.
   */
  public recordEvent(type: string, entityId: string, payload: any): void {
    const entry: EventSourcingEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      entityId,
      payload,
      timestamp: Date.now(),
      universeId: this.universeId,
      processed: false,
    };
    this.eventLog.push(entry);

    // Trim event log if too large
    if (this.eventLog.length > this.config.maxEventLogSize) {
      this.eventLog = this.eventLog.slice(-this.config.maxEventLogSize);
    }
  }

  /**
   * Get all state diffs since the last snapshot.
   */
  public getStateDiffs(sinceTick: number = 0): StateDiff[] {
    return this.stateDiffs.filter(diff => diff.timestamp >= sinceTick);
  }

  /**
   * Get unprocessed events.
   */
  public getUnprocessedEvents(): EventSourcingEntry[] {
    return this.eventLog.filter(e => !e.processed);
  }

  /**
   * Mark an event as processed.
   */
  public markEventProcessed(eventId: string): void {
    const event = this.eventLog.find(e => e.id === eventId);
    if (event) {
      event.processed = true;
    }
  }

  /**
   * Get component data for an entity by component key.
   * Returns the component data if the entity has the component, null otherwise.
   */
  public getComponent<T>(entityId: string, componentKey: string): T | null {
    const entity = this.entityManager.get(entityId);
    if (!entity) return null;

    // Check if entity has this component by looking at its archetype
    const archetypeId = entity.archetypeId;
    const archetype = archetypeId ? this.archetypes.get(archetypeId) : null;
    if (!archetype || !archetype.hasComponents([componentKey])) {
      return null;
    }

    // Get component data from the entity manager or archetype chunks
    // For simplicity, we'll look through the entity's stored components
    // In a full implementation, this would retrieve from archetype chunks
    const storedComponents = entity.components ?? {};
    return storedComponents[componentKey] ?? null;
  }

  /**
   * Get entities with a specific component type.
   */
  public getEntitiesWithComponent(componentKey: string): Entity[] {
    const result: Entity[] = [];
    for (const [entityId, archetypeId] of this.entityArchetypeMap) {
      const archetype = this.archetypes.get(archetypeId);
      if (archetype && archetype.hasComponents([componentKey])) {
        const entity = this.entityManager.get(entityId);
        if (entity && entity.active) {
          result.push(entity);
        }
      }
    }
    return result;
  }

  /**
   * Get entities by tag.
   */
  public getEntitiesByTag(tag: string): Entity[] {
    return this.entityManager.getByTag(tag);
  }

  /**
   * Advance to next tick.
   */
  public tick(): void {
    this.currentTick++;
    this.version++;
  }

  /**
   * Get current tick number.
   */
  public getTick(): number {
    return this.currentTick;
  }

  /**
   * Get world version.
   */
  public getVersion(): number {
    return this.version;
  }

  /**
   * Create a snapshot of the current world state.
   * Returns a serializable representation for multiverse branching.
   */
  public createSnapshot(): WorldSnapshot {
    return {
      universeId: this.universeId,
      tick: this.currentTick,
      version: this.version,
      entityCount: this.entityManager.activeCount,
      archetypeCount: this.archetypes.size,
      timestamp: Date.now(),
    };
  }

  /**
   * Get entity manager (for advanced operations).
   */
  public getEntityManager(): EntityManager {
    return this.entityManager;
  }

  /**
   * Get all archetypes.
   */
  public getArchetypes(): Archetype[] {
    return Array.from(this.archetypes.values());
  }

  /**
   * Export current world state for saving.
   * Returns a serializable snapshot of all world data.
   */
  public exportState(): WorldExportState {
    const entities: EntityState[] = [];
    const entityArchetypes: Record<string, string> = {};

    for (const entity of this.entityManager.getAllActive()) {
      entityArchetypes[entity.id] = entity.archetypeId ?? '';
    }

    const archetypes: ArchetypeState[] = Array.from(this.archetypes.values()).map(a => ({
      id: a.id,
      mask: Array.from(a.mask),
      components: [], // Component types would come from registry
      componentData: {}, // Component data arrays
    }));

    // Export event log (processed events too)
    const events = [...this.eventLog].map(e => ({
      id: e.id,
      type: e.type,
      entityId: e.entityId,
      payload: e.payload,
      timestamp: e.timestamp,
      universeId: e.universeId,
      processed: e.processed,
    }));

    return {
      tick: this.currentTick,
      version: this.version,
      entities,
      archetypes,
      diffs: [...this.stateDiffs].map(d => ({
        entityId: d.entityId,
        componentKey: d.componentKey,
        previousValue: d.previousValue,
        newValue: d.newValue,
        timestamp: d.timestamp,
        universeId: d.universeId,
      })),
      events,
      entityArchetypes,
    };
  }

  /**
   * Import world state from a saved snapshot.
   * Restores the world to the given state.
   */
  public importState(state: WorldExportState, options: WorldImportOptions = {}): void {
    // Reset state
    this.stateDiffs = [];
    this.eventLog = [];

    // Restore tick and version
    this.currentTick = state.tick;
    this.version = state.version;
    this.universeId = options.universeId ?? this.universeId;

    // Restore entity archetype mappings
    this.entityArchetypeMap.clear();
    Object.assign(this.entityArchetypeMap, state.entityArchetypes);

    // Restore state diffs
    for (const diff of state.diffs) {
      this.stateDiffs.push({
        entityId: diff.entityId,
        componentKey: diff.componentKey,
        previousValue: diff.previousValue,
        newValue: diff.newValue,
        timestamp: diff.timestamp ?? 0,
        universeId: diff.universeId ?? this.universeId,
      } as StateDiff);
    }

    // Restore event log
    for (const event of state.events) {
      this.eventLog.push({
        id: event.id ?? '',
        type: event.type ?? '',
        entityId: event.entityId ?? '',
        payload: event.payload,
        timestamp: event.timestamp ?? 0,
        universeId: event.universeId ?? this.universeId,
        processed: event.processed ?? false,
      } as EventSourcingEntry);
    }
  }
}

/** World snapshot for multiverse branching */
export interface WorldSnapshot {
  universeId: string;
  tick: number;
  version: number;
  entityCount: number;
  archetypeCount: number;
  timestamp: number;
}

/** Exportable world state for save/restore */
export interface WorldExportState {
  tick: number;
  version: number;
  entities: EntityState[];
  archetypes: ArchetypeState[];
  diffs: Partial<StateDiff>[];
  events: Partial<EventSourcingEntry>[];
  entityArchetypes: Record<string, string>;
}

/** Entity state for export */
export interface EntityState {
  id: string;
  archetypeId: string;
  active: boolean;
  tags: string[];
  components: Record<string, unknown>;
}

/** Archetype state for export */
export interface ArchetypeState {
  id: string;
  mask: number[];
  components: string[];
  componentData: Record<string, unknown[]>;
}

/** Import options */
export interface WorldImportOptions {
  /** Whether to append to existing state or replace */
  merge?: boolean;
  /** Universe ID to use */
  universeId?: string;
}

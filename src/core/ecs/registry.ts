/**
 * Registry manages entity lifecycles and component storage.
 * Entities are lightweight identifiers; components provide the data.
 * All modifications return new instances (immutability).
 */

import { Entity, ExportState } from './entity.js';
export class Registry {
  /** All entities by ID */
  private entities: Map<string, Entity> = new Map();

  /** Entity ID counter for version generation */
  private nextEntityNum: number = 0;

  /** Qualified ID -> Entity mapping for stale reference resolution */
  private qualifiedIdMap: Map<string, Entity> = new Map();

  /**
   * Create a new entity.
   * @param descriptor - Optional entity descriptor with ID, components, tags
   * @returns The created Entity instance
   */
  public create(descriptor?: {
    id?: string;
    tags?: string[];
    parentId?: string | null;
  }): Entity {
    const id = descriptor?.id ?? `entity_${this.nextEntityNum++}`;
    const entity = new Entity(id);

    if (descriptor?.tags) {
      for (const tag of descriptor.tags) {
        entity.addTag(tag);
      }
    }

    if (descriptor?.parentId !== undefined) {
      entity.parentId = descriptor.parentId;
    }

    this.entities.set(id, entity);

    // Register with qualified ID
    const qualifiedId = entity.getQualifiedId();
    this.qualifiedIdMap.set(qualifiedId, entity);

    return entity;
  }

  /**
   * Get an entity by its ID.
   * @param id - Entity ID
   * @returns The Entity or null if not found
   */
  public get(id: string): Entity | null {
    return this.entities.get(id) ?? null;
  }

  /**
   * Get an entity by its qualified ID (id@version).
   * Returns null if the version doesn't match (stale reference).
   */
  public getByQualifiedId(qualifiedId: string): Entity | null {
    return this.qualifiedIdMap.get(qualifiedId) ?? null;
  }

  /**
   * Destroy an entity, removing it from all tracking structures.
   * Increments the version so stale references can be detected.
   */
  public destroy(id: string): boolean {
    const entity = this.entities.get(id);
    if (!entity) return false;

    // Bump version before removal for stale reference detection
    const destroyed = new Entity(id, entity.version + 1, null);
    destroyed.active = false;

    this.entities.delete(id);
    this.qualifiedIdMap.delete(entity.getQualifiedId());
    this.qualifiedIdMap.set(destroyed.getQualifiedId(), destroyed);

    return true;
  }

  /**
   * Check if an entity exists and is active.
   */
  public exists(id: string): boolean {
    const entity = this.entities.get(id);
    return entity !== undefined && entity.active;
  }

  /**
   * Get all active entities.
   */
  public getAllActive(): Entity[] {
    return Array.from(this.entities.values()).filter(e => e.active);
  }

  /**
   * Get entities by tag.
   */
  public getByTag(tag: string): Entity[] {
    return Array.from(this.entities.values()).filter(e => e.active && e.hasTag(tag));
  }

  /**
   * Set the archetype for an entity.
   * Creates a new entity instance (immutability).
   */
  public setArchetype(id: string, archetypeId: string): Entity | null {
    const entity = this.entities.get(id);
    if (!entity) return null;

    const updated = entity.clone();
    updated.archetypeId = archetypeId;

    this.entities.set(id, updated);
    this.qualifiedIdMap.set(updated.getQualifiedId(), updated);

    return updated;
  }

  /**
   * Get total entity count (including inactive).
   */
  public get count(): number {
    return this.entities.size;
  }

  /**
   * Get active entity count.
   */
  public get activeCount(): number {
    return Array.from(this.entities.values()).filter(e => e.active).length;
  }

  /**
   * Export all entity data as a serializable state snapshot.
   * Used for differential state and event sourcing (multiverse).
   */
  public exportState(): import('./entity.js').ExportState {
    return {
      entities: Array.from(this.entities.values()).map(entity => ({
        id: entity.id,
        version: entity.version,
        archetypeId: entity.archetypeId,
        tags: Array.from(entity.tags),
        active: entity.active,
        parentId: entity.parentId,
      })),
    };
  }

  /**
   * Import entity state from a differential state snapshot.
   * Returns new entities without mutating existing ones.
   */
  public importState(state: import('./entity.js').ExportState): void {
    // Clear existing entities and recreate from state
    this.entities.clear();
    this.qualifiedIdMap.clear();
    this.nextEntityNum = 0;

    for (const entityState of state.entities) {
      const entity = new Entity(entityState.id, entityState.version);
      entity.archetypeId = entityState.archetypeId;
      entity.tags = new Set(entityState.tags);
      entity.active = entityState.active;
      entity.parentId = entityState.parentId;

      this.entities.set(entity.id, entity);

      const qualifiedId = entity.getQualifiedId();
      this.qualifiedIdMap.set(qualifiedId, entity);
    }
  }
}
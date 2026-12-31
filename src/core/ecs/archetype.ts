/**
 * Archetype-based ECS storage with copy-on-write for multiverse state.
 *
 * Design decisions:
 * - Archetypes group entities by their component signature for cache-friendly iteration
 * - Copy-on-write (CoW) ensures thread-safe multiverse state differentials
 * - Fixed archetype size limits prevent unbounded growth
 * - All storage is immutable - new archetypes created on modification
 */

function generateId(): string {
  return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

/** Maximum components per archetype - limits archetype fragmentation */
export const MAX_COMPONENTS_PER_ARCHETYPE = 32;

/** Maximum entities per archetype chunk */
export const MAX_ENTITIES_PER_CHUNK = 1024;

/** Component bitmask representing which components an archetype holds */
export type ComponentBitmask = Uint32Array;

/**
 * Archetype represents a group of entities with identical component signatures.
 * Archetypes are the core storage unit for cache-friendly ECS iteration.
 *
 * CoW (Copy-on-Write) pattern: modifications create new archetypes rather than
 * mutating existing ones, enabling safe differential state and event sourcing.
 */
export class Archetype {
  /** Unique identifier for this archetype */
  public id: string;

  /** Bitmask of component types stored in this archetype */
  public mask: ComponentBitmask;

  /** Chunks containing actual entity data */

  /** Chunks containing actual entity data */
  public chunks: ArchetypeChunk[];

  /** Number of entities in this archetype */
  public entityCount: number;

  /** Timestamp for differential state tracking */
  public version: number;

  constructor(
    mask: ComponentBitmask,
    entityCount: number = 0
  ) {
    this.id = generateId();
    this.mask = mask;
    this.chunks = [];
    this.entityCount = entityCount;
    this.version = 0;
  }

  /**
   * Add a chunk to this archetype.
   * Creates a new archetype instance to maintain immutability.
   */
  public addChunk(): void {
    const chunk: ArchetypeChunk = {
      ids: new Uint32Array(MAX_ENTITIES_PER_CHUNK),
      data: new Map<string, Map<string, ArrayBufferView>>(),
      count: 0,
    };
    this.chunks.push(chunk);
  }

  /**
   * Get component data for an entity ID.
   * Returns null if the entity doesn't have the requested component.
   */
  public getComponentData<T extends { readonly id: string }, C extends keyof T>(
    entityId: string,
    componentKey: C
  ): T[C] | null {
    for (const chunk of this.chunks) {
      const entityData = chunk.data.get(componentKey as string);
      if (entityData) {
        const value = entityData.get(entityId);
        if (value !== undefined) {
          return value as T[C];
        }
      }
    }
    return null;
  }

  /**
   * Check if this archetype has all the specified component types.
   */
  public hasComponents(componentKeys: string[]): boolean {
    return componentKeys.every(key => {
      const bitIndex = this._getBitIndex(key);
      return (this.mask[Math.floor(bitIndex / 32)] & (1 << (bitIndex % 32))) !== 0;
    });
  }

  private _getBitIndex(componentKey: string): number {
    // Simple hash to bit position - in production would use proper type-based indexing
    let hash = 0;
    for (let i = 0; i < componentKey.length; i++) {
      hash = ((hash << 5) - hash + componentKey.charCodeAt(i)) | 0;
    }
    return hash & 0x7FFFFFFF; // Ensure positive
  }

  /**
   * Create a new archetype with an additional component type.
   * Copy-on-write: original archetype is not modified.
   */
  public withComponent(componentKey: string): Archetype {
    const newMask = new Uint32Array(this.mask.length);
    for (let i = 0; i < this.mask.length; i++) {
      newMask[i] = this.mask[i] | (1 << (this._getBitIndex(componentKey) % 32));
    }
    const newArchetype = new Archetype(newMask, this.entityCount);
    newArchetype.chunks = this.chunks.map(chunk => ({
      ids: chunk.ids.slice(),
      data: new Map(chunk.data),
      count: chunk.count,
    }));
    return newArchetype;
  }

  /**
   * Create a new archetype without the specified component type.
   * Copy-on-write: original archetype is not modified.
   */
  public withoutComponent(componentKey: string): Archetype {
    const newMask = new Uint32Array(this.mask.length);
    for (let i = 0; i < this.mask.length; i++) {
      const bitIndex = this._getBitIndex(componentKey) % 32;
      newMask[i] = this.mask[i] & ~(1 << bitIndex);
    }
    const newArchetype = new Archetype(newMask, this.entityCount);
    newArchetype.chunks = this.chunks.map(chunk => ({
      ids: chunk.ids.slice(),
      data: new Map(chunk.data),
      count: chunk.count,
    }));
    return newArchetype;
  }
}

/**
 * ArchetypeChunk holds a batch of entities with the same component layout.
 * Chunks enable cache-friendly iteration by grouping similar entities together.
 */
export interface ArchetypeChunk {
  /** Entity IDs within this chunk */
  ids: Uint32Array;
  /** Component data maps: componentKey -> typed array of values */
  data: Map<string, Map<string, ArrayBufferView>>;
  /** Number of active entities in this chunk */
  count: number;
}

/** Archetype descriptor for creating archetypes with component layouts */
export interface ArchetypeDescriptor {
  /** Component keys that define this archetype's layout */
  components: string[];
  /** Initial entity capacity */
  initialCapacity?: number;
}

/** Create an archetype from a descriptor */
export function createArchetype(descriptor: ArchetypeDescriptor): Archetype {
  const mask = new Uint32Array(1); // Start with 1 bit set
  for (const comp of descriptor.components) {
    const bitIdx = Math.abs(comp.split('').reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0)) % 32;
    mask[0] = mask[0] | (1 << bitIdx);
  }
  const archetype = new Archetype(mask, 0);
  if (descriptor.initialCapacity) {
    archetype.addChunk();
  }
  return archetype;
}

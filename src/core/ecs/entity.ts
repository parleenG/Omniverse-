/**
 * Entity management for the Omniverse Chronicles ECS.
 *
 * Entities are lightweight identifiers composed of an ID and version.
 * The version component enables safe entity recycling and stale reference detection.
 */

function generateId(): string {
  return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

/** Exportable state for differential state and event sourcing */
export interface EntityState {
  id: string;
  version: number;
  archetypeId: string | null;
  tags: string[];
  active: boolean;
  parentId: string | null;
}

export interface ExportState {
  entities: EntityState[];
}

/** Component type registry - maps component names to constructor functions */
export type ComponentConstructor<T = any> = new (...args: any[]) => T;

/** Component type definition */
export interface ComponentType<T = any> {
  /** Constructor for the component */
  constructor: ComponentConstructor<T>;
  /** Unique name/key for the component type */
  key: string;
  /** Component size in bytes (for memory budgeting) */
  size?: number;
}

/** Component storage map: entityId -> component data */
export interface ComponentStore<T = any> {
  /** Map of entity ID to component instance */
  entities: Map<string, T>;
  /** Component type key */
  key: string;
}

/** Entity identifier with version for safe recycling */
export interface EntityId {
  /** Unique entity identifier */
  id: string;
  /** Version - increments each time an ID is recycled */
  version: number;
  /** Archetype this entity belongs to */
  archetypeId: string;
}

/** Entity descriptor for creation */
export interface EntityDescriptor {
  /** Optional explicit ID */
  id?: string;
  /** Initial components to attach */
  components?: Record<string, any>;
  /** Tags for categorization */
  tags?: string[];
  /** Parent entity ID (for hierarchy) */
  parentId?: string | null;
}

/**
 * Entity class - lightweight identifier container.
 * Entities themselves contain no data; components provide the data.
 */
export class Entity {
  /** Unique identifier for this entity */
  public id: string;

  /** Current version for stale reference detection */
  public version: number;

  /** Archetype this entity belongs to */
  public archetypeId: string | null;

  /** Tags for categorization and querying */
  public tags: Set<string>;

  /** Whether this entity is active in the world */
  public active: boolean;

  /** Parent entity for hierarchy support */
  public parentId: string | null;

  /** Component data stored on the entity */
  public components: Record<string, any> = {};

  constructor(
    id: string = generateId(),
    version: number = 1,
    archetypeId: string | null = null
  ) {
    this.id = id;
    this.version = version;
    this.archetypeId = archetypeId;
    this.tags = new Set<string>();
    this.active = true;
    this.parentId = null;
  }

  /**
   * Get a full entity identifier (id@version) for cross-system references.
   */
  public getQualifiedId(): string {
    return `${this.id}@${this.version}`;
  }

  /**
   * Check if this entity belongs to a specific archetype.
   */
  public belongsToArchetype(archetypeId: string): boolean {
    return this.archetypeId === archetypeId;
  }

  /**
   * Add a tag to this entity.
   */
  public addTag(tag: string): void {
    this.tags.add(tag);
  }

  /**
   * Remove a tag from this entity.
   */
  public removeTag(tag: string): void {
    this.tags.delete(tag);
  }

  /**
   * Check if entity has a specific tag.
   */
  public hasTag(tag: string): boolean {
    return this.tags.has(tag);
  }

  /**
   * Get a component from this entity.
   */
  public getComponent<T = any>(key: string): T | undefined {
    return this.components[key] as T | undefined;
  }

  /**
   * Create an immutable copy of this entity with updated properties.
   */
  public clone(): Entity {
    const copy = new Entity(this.id, this.version, this.archetypeId);
    copy.tags = new Set(this.tags);
    copy.active = this.active;
    copy.parentId = this.parentId;
    return copy;
  }
}

/**
 * EntityManager handles entity lifecycle: creation, destruction, and lookup.
 * Entities are never mutated in-place - modifications return new instances.
 */
export class EntityManager {
  /** All entities by ID */
  private entities: Map<string, Entity> = new Map();

  /** Entity ID counter for generation */
  private nextEntityNum: number = 0;

  /** Qualified ID -> Entity mapping for stale reference resolution */
  private qualifiedIdMap: Map<string, Entity> = new Map();

  /** Registered component schemas */
  private registeredSchemas: Map<string, any> = new Map();

  /**
   * Register a component schema.
   * This is a no-op in this ECS but provided for API compatibility.
   */
  public registerSchema(schema: any): void {
    this.registeredSchemas.set(schema.typeKey || schema.key || 'unknown', schema);
  }

  /**
   * Create a new entity.
   * @param descriptor - Optional entity descriptor with ID, components, tags
   * @returns The created Entity instance
   */
  public create(descriptor: EntityDescriptor = {}): Entity {
    const id = descriptor.id ?? generateId();
    const entity = new Entity(id, 1);

    if (descriptor.tags) {
      for (const tag of descriptor.tags) {
        entity.addTag(tag);
      }
    }

    if (descriptor.parentId !== undefined) {
      entity.parentId = descriptor.parentId;
    }

    this.entities.set(id, entity);
    this.qualifiedIdMap.set(entity.getQualifiedId(), entity);

    return entity;
  }

  /**
   * Get an entity by its ID.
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
}

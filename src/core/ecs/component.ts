/**
 * Component definitions for Omniverse Chronicles ECS.
 *
 * Design decisions:
 * - Components are plain data containers - no logic, no methods
 * - Immutable patterns: copy-on-write for all modifications
 * - Component schema defines validation and defaults
 * - Component bitmask drives archetype grouping and system filtering
 */

/** Base component interface - all components extend this */
export interface Component {
  /** Unique component type identifier */
  readonly typeId: string;

  /** Component version for compatibility tracking */
  readonly version: number;

  /** Timestamp when component was created */
  readonly createdAt: number;
}

/** Component schema for validation and defaults */
export interface ComponentSchema<T = any> {
  /** Component type key (used for bitmask generation) */
  typeKey: string;

  /** Default values for component properties */
  defaults: Record<string, any>;

  /** Optional validation function */
  validate?: (value: any) => boolean;

  /** Component size in bytes (for memory budgeting) */
  size?: number;
}

/** All component types registry */
export const ComponentRegistry: Map<string, ComponentSchema> = new Map();

/** Component bit position indices - precomputed for performance */
export const ComponentBitIndices: Map<string, number> = new Map();

/** Register a component type with schema validation */
export function registerComponent<T extends Component = Component>(
  schema: ComponentSchema
): ComponentSchema {
  ComponentRegistry.set(schema.typeKey, schema);

  // Precompute bit index for this component type
  let hash = 0;
  for (let i = 0; i < schema.typeKey.length; i++) {
    hash = ((hash << 5) - hash + schema.typeKey.charCodeAt(i)) | 0;
  }
  ComponentBitIndices.set(schema.typeKey, hash & 0x7FFFFFFF);

  return schema;
}

/** Get component schema by type key */
export function getComponentSchema(typeKey: string): ComponentSchema | undefined {
  return ComponentRegistry.get(typeKey);
}

/** Get all registered component type keys */
export function getAllComponentKeys(): string[] {
  return Array.from(ComponentRegistry.keys());
}

/** Component mask operations utilities */

/** Create a component mask from an array of type keys */
export function createComponentMask(keys: string[]): Uint32Array {
  const mask = new Uint32Array(1);
  for (const key of keys) {
    const bitIdx = (ComponentBitIndices.get(key) ?? 0) % 32;
    mask[0] = mask[0] | (1 << bitIdx);
  }
  return mask;
}

/** Check if a mask contains all specified keys */
export function maskContainsMask(mask: Uint32Array, keys: string[]): boolean {
  return keys.every(key => {
    const bitIdx = (ComponentBitIndices.get(key) ?? 0) % 32;
    const wordIndex = Math.floor(bitIdx / 32);
    const bitOffset = bitIdx % 32;
    if (wordIndex >= mask.length) return false;
    return (mask[wordIndex] & (1 << bitOffset)) !== 0;
  });
}

/** Add a component key to a mask */
export function maskAddKey(mask: Uint32Array, key: string): Uint32Array {
  const newMask = mask.slice();
  const bitIdx = (ComponentBitIndices.get(key) ?? 0) % 32;
  newMask[Math.floor(bitIdx / 32)] = newMask[Math.floor(bitIdx / 32)] | (1 << (bitIdx % 32));
  return newMask;
}

/** Remove a component key from a mask */
export function maskRemoveKey(mask: Uint32Array, key: string): Uint32Array {
  const newMask = mask.slice();
  const bitIdx = (ComponentBitIndices.get(key) ?? 0) % 32;
  newMask[Math.floor(bitIdx / 32)] = newMask[Math.floor(bitIdx / 32)] & ~(1 << (bitIdx % 32));
  return newMask;
}

/** Component types - game-specific components */

/** Position component - 3D position in world space */
export interface PositionComponent extends Component {
  typeId: 'Position';
  x: number;
  y: number;
  z: number;
  /** Optional parent reference for hierarchical transforms */
  parent?: string | null;
}

/** Rotation component - Euler angles or quaternion */
export interface RotationComponent extends Component {
  typeId: 'Rotation';
  /** Euler angles in radians: x (pitch), y (yaw), z (roll) */
  x: number;
  y: number;
  z: number;
  /** Optional quaternion: w, x, y, z */
  w?: number;
  /** Optional parent reference */
  parent?: string | null;
}

/** Scale component - uniform or non-uniform scaling */
export interface ScaleComponent extends Component {
  typeId: 'Scale';
  x: number;
  y: number;
  z: number;
  /** Uniform scale if set, overrides x/y/z */
  uniform?: number;
}

/** Mesh component - geometry reference */
export interface MeshComponent extends Component {
  typeId: 'Mesh';
  /** GLTF mesh name or ID */
  meshName: string;
  /** Material name or ID */
  materialName: string;
  /** Whether the mesh casts shadows */
  castShadows: boolean;
  /** Whether the mesh receives shadows */
  receiveShadows: boolean;
}

/** Transform component - combined position/rotation/scale */
export interface TransformComponent extends Component {
  typeId: 'Transform';
  position: PositionComponent;
  rotation: RotationComponent;
  scale: ScaleComponent;
}

/** Velocity component - movement vector */
export interface VelocityComponent extends Component {
  typeId: 'Velocity';
  linear: [number, number, number]; // x, y, z in units/second
  angular: [number, number, number]; // x, y, z in radians/second
}

/** Health component - entity health state */
export interface HealthComponent extends Component {
  typeId: 'Health';
  current: number;
  maximum: number;
  /** Whether the entity is invulnerable */
  invulnerable: boolean;
  /** Invincibility timer */
  invulnerableTimer?: number;
}

/** Tag component - for categorization, no data */
export interface TagComponent extends Component {
  typeId: 'Tag';
  tags: string[];
}

/** AI state component - NPC behavior state */
export interface AIStateComponent extends Component {
  typeId: 'AIState';
  currentState: 'idle' | 'patrol' | 'chase' | 'flee' | 'attack' | 'interact';
  targetEntityId?: string;
  lastUpdate: number;
}

/** Rendering component - TBDR GPU optimization flags */
export interface RenderingComponent extends Component {
  typeId: 'Rendering';
  /** LOD levels available */
  lodLevels: number[];
  /** Distance at which LOD transitions occur */
  lodTransitionDistances: number[];
  /** TBDR tiling parameters */
  tileSize: number;
  /** Whether this mesh uses virtual texturing */
  useVirtualTexture: boolean;
  /** ASTC texture compression mode */
  astcMode: '6x6' | '8x8' | 'none';
}

/** Multiverse state component - differential state tracking */
export interface MultiverseStateComponent extends Component {
  typeId: 'MultiverseState';
  /** Current universe/timeline ID */
  universeId: string;
  /** Differential state delta from previous tick */
  stateDelta: ArrayBufferView;
  /** Event sourcing log entries */
  eventLog: EventEntry[];
  /** Timestamp of last state update */
  lastUpdated: number;
}

/** Event entry for differential state + event sourcing */
export interface EventEntry {
  /** Unique event identifier */
  id: string;
  /** Event type/class name */
  type: string;
  /** Entity ID affected */
  entityId: string;
  /** Event data/payload */
  data: any;
  /** Timestamp when event occurred */
  timestamp: number;
  /** Whether event has been processed */
  processed: boolean;
}

/** Camera component - view parameters */
export interface CameraComponent extends Component {
  typeId: 'Camera';
  /** Field of view in radians */
  fov: number;
  /** Aspect ratio (typically 16/9 for mobile) */
  aspectRatio: number;
  /** Near clipping plane */
  near: number;
  /** Far clipping plane */
  far: number;
  /** Viewport dimensions [width, height] */
  viewport: [number, number];
}

/** Register all core game components */

registerComponent({
  typeKey: 'Position',
  defaults: { x: 0, y: 0, z: 0 },
  size: 16,
});

registerComponent({
  typeKey: 'Rotation',
  defaults: { x: 0, y: 0, z: 0, w: 1 },
  size: 20,
});

registerComponent({
  typeKey: 'Scale',
  defaults: { x: 1, y: 1, z: 1, uniform: 1 },
  size: 16,
});

registerComponent({
  typeKey: 'Mesh',
  defaults: { meshName: '', materialName: '', castShadows: true, receiveShadows: true },
  size: 32,
  validate: (v) => typeof v?.meshName === 'string',
});

registerComponent({
  typeKey: 'Transform',
  defaults: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  size: 64,
});

registerComponent({
  typeKey: 'Velocity',
  defaults: { linear: [0, 0, 0], angular: [0, 0, 0] },
  size: 24,
});

registerComponent({
  typeKey: 'Health',
  defaults: { current: 100, maximum: 100, invulnerable: false },
  size: 12,
});

registerComponent({
  typeKey: 'Tag',
  defaults: { tags: [] },
  size: 8,
});

registerComponent({
  typeKey: 'AIState',
  defaults: { currentState: 'idle', targetEntityId: undefined, lastUpdate: 0 },
  size: 20,
});

registerComponent({
  typeKey: 'Rendering',
  defaults: { lodLevels: [0, 1, 2], lodTransitionDistances: [20, 50], tileSize: 64, useVirtualTexture: false, astcMode: '8x8' },
  size: 40,
});

registerComponent({
  typeKey: 'MultiverseState',
  defaults: { universeId: '', stateDelta: new Uint32Array(256), eventLog: [], lastUpdated: 0 },
  size: 512,
});

registerComponent({
  typeKey: 'Camera',
  defaults: { fov: Math.PI / 4, aspectRatio: 16 / 9, near: 0.1, far: 1000, viewport: [1920, 1080] },
  size: 32,
});

/**
 * Collider shapes for Omniverse Chronicles physics engine.
 * Sphere, Box, Capsule, Plane, Mesh collider with bounding volumes.
 * Immutable operations for deterministic simulation.
 */

import { Vec3, Quat, Mat4, mat4Identity, mat4FromTranslation, mat4FromRotation, mat4FromScale, mat4Mul, mat4MulVec3, mat4Inverse, normalize, add, rotateVec3, scaleVec3, mulQuat, mulVec3, dot } from './vector3.js';

/** Base collider interface */
export interface Collider {
  /** Unique collider ID */
  id: string;
  /** Entity ID this collider belongs to */
  entityId: string;
  /** Rigid body ID this collider belongs to */
  bodyId: string;
  /** Collider type */
  type: ColliderType;
  /** Local transform relative to entity */
  localTransform: Transform;
  /** World-space transform */
  worldTransform: Transform;
  /** World-space bounding sphere for broad phase */
  worldBounds: BoundingSphere;
  /** World-space bounding sphere (alias for worldBounds) */
  worldBoundingSphere: BoundingSphere;
  /** World-space AABB for broad phase */
  worldAABB: AABB;
  /** Local AABB */
  localAABB: AABB;
  /** Collision layers */
  layers: number;
  /** Collision layer (alias for layers) */
  layer: number;
  /** Collision mask */
  mask: number;
  /** Whether this is a trigger (no physical response) */
  isTrigger: boolean;
  /** Material properties */
  material: PhysicsMaterial;
  /** Dirty flag for bounds update */
  dirty: boolean;
  /** Radius (for sphere colliders) */
  radius?: number;
  /** Half-extents (for box colliders) */
  halfExtents?: Vec3;
  /** Half height (for capsule colliders) */
  halfHeight?: number;
  /** Capsule axis: 0=X, 1=Y, 2=Z */
  axis?: 0 | 1 | 2;
  /** Vertices (for convex hull/mesh colliders) */
  vertices?: Vec3[];
  /** Height data (for heightfield colliders) */
  heights?: number[];
  /** Width in vertices (for heightfield colliders) */
  width?: number;
  /** Depth in vertices (for heightfield colliders) */
  depth?: number;
  /** Minimum height (for heightfield colliders) */
  minHeight?: number;
  /** Maximum height (for heightfield colliders) */
  maxHeight?: number;
  /** Scale factor (for heightfield colliders) */
  scale?: Vec3;
  /** Plane normal (for plane colliders) */
  normal?: Vec3;
  /** Distance from origin (for plane colliders) */
  distance?: number;
  /** Indices for triangle mesh */
  indices?: number[];
  /** Height data (alias for heights) */
  heightData?: number[];
  /** Height scale */
  heightScale?: Vec3;
  /** BVH for mesh collision */
  bvh?: any;
}

/** Collider types */
export type ColliderType = 'sphere' | 'box' | 'capsule' | 'plane' | 'convexHull' | 'triangleMesh' | 'heightfield';

/** Physics material */
export interface PhysicsMaterial {
  /** Static friction coefficient */
  staticFriction: number;
  /** Dynamic friction coefficient */
  dynamicFriction: number;
  /** Restitution (bounciness) */
  restitution: number;
  /** Rolling friction */
  rollingFriction: number;
  /** Density (kg/m^3) for automatic mass computation */
  density: number;
}

/** Default physics material */
export const DEFAULT_MATERIAL: PhysicsMaterial = {
  staticFriction: 0.6,
  dynamicFriction: 0.4,
  restitution: 0,
  rollingFriction: 0,
  density: 1000,
};

/** Transform structure (simplified for collider) */
export interface Transform {
  position: Vec3;
  rotation: Quat;
  scale: Vec3;
}

/** Bounding sphere */
export interface BoundingSphere {
  center: Vec3;
  radius: number;
}

/** Axis-Aligned Bounding Box */
export interface AABB {
  min: Vec3;
  max: Vec3;
}

/** Sphere collider */
export interface SphereCollider extends Collider {
  type: 'sphere';
  radius: number;
}

/** Box collider */
export interface BoxCollider extends Collider {
  type: 'box';
  halfExtents: Vec3;
}

/** Capsule collider */
export interface CapsuleCollider extends Collider {
  type: 'capsule';
  radius: number;
  halfHeight: number; // Half height of cylinder part (total height = 2*radius + 2*halfHeight)
  /** Capsule axis: 0=X, 1=Y, 2=Z */
  axis: 0 | 1 | 2;
}

/** Plane collider (infinite) */
export interface PlaneCollider extends Collider {
  type: 'plane';
  /** Plane normal (unit length) */
  normal: Vec3;
  /** Distance from origin */
  distance: number;
}

/** Convex hull collider */
export interface ConvexHullCollider extends Collider {
  type: 'convexHull';
  /** Vertices in local space */
  vertices: Vec3[];
  /** Face planes: [normal.x, normal.y, normal.z, distance] */
  faces: number[][];
  /** Edge list for SAT */
  edges: [number, number][];
}

/** Triangle mesh collider (concave, static only) */
export interface TriangleMeshCollider extends Collider {
  type: 'triangleMesh';
  /** Vertices in local space */
  vertices: Vec3[];
  /** Triangle indices (triplets) */
  indices: number[];
  /** BVH for fast raycast/collision */
  bvh: BVHNode | null;
}

/** Heightfield collider (terrain) */
export interface HeightfieldCollider extends Collider {
  type: 'heightfield';
  /** Height data (row-major) */
  heights: number[];
  /** Width in vertices */
  width: number;
  /** Depth in vertices */
  depth: number;
  /** Minimum height */
  minHeight: number;
  /** Maximum height */
  maxHeight: number;
  /** Scale factor */
  scale: Vec3;
  /** BVH for fast queries */
  bvh: BVHNode | null;
}

/** BVH node for triangle mesh / heightfield */
export interface BVHNode {
  aabb: AABB;
  left: BVHNode | null;
  right: BVHNode | null;
  /** Triangle indices for leaf nodes */
  triangles?: number[];
}

/** Create a transform */
function createTransform(position: Vec3 = { x: 0, y: 0, z: 0 }, rotation: Quat = { x: 0, y: 0, z: 0, w: 1 }, scale: Vec3 = { x: 1, y: 1, z: 1 }): Transform {
  return { position: { ...position }, rotation: { ...rotation }, scale: { ...scale } };
}

/** Create a sphere collider */
export function createSphereCollider(
  entityId: string,
  radius: number,
  localTransform: Transform = createTransform(),
  options: Partial<Pick<Collider, 'layers' | 'mask' | 'isTrigger' | 'material' | 'bodyId'>> = {}
): SphereCollider {
  const id = `collider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const material = { ...DEFAULT_MATERIAL, ...options.material };
  const bounds = computeSphereBounds(localTransform, radius);
  const aabb = sphereToAABB(bounds);
  const worldTransform = combineTransforms({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }, localTransform);

  return {
    id,
    entityId,
    bodyId: options.bodyId ?? '',
    type: 'sphere',
    localTransform: { ...localTransform },
    worldTransform,
    radius,
    worldBounds: bounds,
    worldBoundingSphere: bounds,
    worldAABB: aabb,
    localAABB: aabb,
    layers: options.layers ?? 0xFFFFFFFF,
    layer: options.layers ?? 0xFFFFFFFF,
    mask: options.mask ?? 0xFFFFFFFF,
    isTrigger: options.isTrigger ?? false,
    material,
    dirty: false,
  };
}

/** Create a box collider */
export function createBoxCollider(
  entityId: string,
  halfExtents: Vec3,
  localTransform: Transform = createTransform(),
  options: Partial<Pick<Collider, 'layers' | 'mask' | 'isTrigger' | 'material' | 'bodyId'>> = {}
): BoxCollider {
  const id = `collider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const material = { ...DEFAULT_MATERIAL, ...options.material };
  const bounds = computeBoxBounds(localTransform, halfExtents);
  const aabb = boundsToAABB(bounds);
  const worldTransform = combineTransforms({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }, localTransform);

  return {
    id,
    entityId,
    bodyId: options.bodyId ?? '',
    type: 'box',
    localTransform: { ...localTransform },
    worldTransform,
    halfExtents: { ...halfExtents },
    worldBounds: bounds,
    worldBoundingSphere: bounds,
    worldAABB: aabb,
    localAABB: aabb,
    layers: options.layers ?? 0xFFFFFFFF,
    layer: options.layers ?? 0xFFFFFFFF,
    mask: options.mask ?? 0xFFFFFFFF,
    isTrigger: options.isTrigger ?? false,
    material,
    dirty: false,
  };
}

/** Create a capsule collider */
export function createCapsuleCollider(
  entityId: string,
  radius: number,
  halfHeight: number,
  axis: 0 | 1 | 2 = 1,
  localTransform: Transform = createTransform(),
  options: Partial<Pick<Collider, 'layers' | 'mask' | 'isTrigger' | 'material' | 'bodyId'>> = {}
): CapsuleCollider {
  const id = `collider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const material = { ...DEFAULT_MATERIAL, ...options.material };
  const bounds = computeCapsuleBounds(localTransform, radius, halfHeight, axis);
  const aabb = boundsToAABB(bounds);
  const worldTransform = combineTransforms({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }, localTransform);

  return {
    id,
    entityId,
    bodyId: options.bodyId ?? '',
    type: 'capsule',
    localTransform: { ...localTransform },
    worldTransform,
    radius,
    halfHeight,
    axis,
    worldBounds: bounds,
    worldBoundingSphere: bounds,
    worldAABB: aabb,
    localAABB: aabb,
    layers: options.layers ?? 0xFFFFFFFF,
    layer: options.layers ?? 0xFFFFFFFF,
    mask: options.mask ?? 0xFFFFFFFF,
    isTrigger: options.isTrigger ?? false,
    material,
    dirty: false,
  };
}

/** Create a plane collider */
export function createPlaneCollider(
  entityId: string,
  normal: Vec3,
  distance: number,
  localTransform: Transform = createTransform(),
  options: Partial<Pick<Collider, 'layers' | 'mask' | 'isTrigger' | 'material' | 'bodyId'>> = {}
): PlaneCollider {
  const id = `collider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const material = { ...DEFAULT_MATERIAL, ...options.material };
  // Plane bounds are infinite, use large sphere for broad phase
  const bounds: BoundingSphere = { center: localTransform.position, radius: 1e6 };
  const aabb: AABB = {
    min: { x: -1e6, y: -1e6, z: -1e6 },
    max: { x: 1e6, y: 1e6, z: 1e6 },
  };
  const worldTransform = combineTransforms({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }, localTransform);

  return {
    id,
    entityId,
    bodyId: options.bodyId ?? '',
    type: 'plane',
    localTransform: { ...localTransform },
    worldTransform,
    normal: normalize(normal),
    distance,
    worldBounds: bounds,
    worldBoundingSphere: bounds,
    worldAABB: aabb,
    localAABB: aabb,
    layers: options.layers ?? 0xFFFFFFFF,
    layer: options.layers ?? 0xFFFFFFFF,
    mask: options.mask ?? 0xFFFFFFFF,
    isTrigger: options.isTrigger ?? false,
    material,
    dirty: false,
  };
}

/** Create a convex hull collider */
export function createConvexHullCollider(
  entityId: string,
  vertices: Vec3[],
  localTransform: Transform = createTransform(),
  options: Partial<Pick<Collider, 'layers' | 'mask' | 'isTrigger' | 'material' | 'bodyId'>> = {}
): ConvexHullCollider {
  const id = `collider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const material = { ...DEFAULT_MATERIAL, ...options.material };

  // Compute faces using quickhull (simplified - in production use proper convex hull)
  const { faces, edges } = computeConvexHull(vertices);

  const bounds = computeConvexBounds(localTransform, vertices);
  const aabb = boundsToAABB(bounds);
  const worldTransform = combineTransforms({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }, localTransform);

  return {
    id,
    entityId,
    bodyId: options.bodyId ?? '',
    type: 'convexHull',
    localTransform: { ...localTransform },
    worldTransform,
    vertices: vertices.map(v => ({ ...v })),
    faces,
    edges,
    worldBounds: bounds,
    worldBoundingSphere: bounds,
    worldAABB: aabb,
    localAABB: aabb,
    layers: options.layers ?? 0xFFFFFFFF,
    layer: options.layers ?? 0xFFFFFFFF,
    mask: options.mask ?? 0xFFFFFFFF,
    isTrigger: options.isTrigger ?? false,
    material,
    dirty: false,
  };
}

/** Create a triangle mesh collider */
export function createTriangleMeshCollider(
  entityId: string,
  vertices: Vec3[],
  indices: number[],
  localTransform: Transform = createTransform(),
  options: Partial<Pick<Collider, 'layers' | 'mask' | 'isTrigger' | 'material' | 'bodyId'>> = {}
): TriangleMeshCollider {
  const id = `collider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const material = { ...DEFAULT_MATERIAL, ...options.material };

  const bvh = buildBVH(vertices, indices);
  const bounds = computeMeshBounds(localTransform, vertices);
  const aabb = boundsToAABB(bounds);
  const worldTransform = combineTransforms({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }, localTransform);

  return {
    id,
    entityId,
    bodyId: options.bodyId ?? '',
    type: 'triangleMesh',
    localTransform: { ...localTransform },
    worldTransform,
    vertices: vertices.map(v => ({ ...v })),
    indices: [...indices],
    bvh,
    worldBounds: bounds,
    worldBoundingSphere: bounds,
    worldAABB: aabb,
    localAABB: aabb,
    layers: options.layers ?? 0xFFFFFFFF,
    layer: options.layers ?? 0xFFFFFFFF,
    mask: options.mask ?? 0xFFFFFFFF,
    isTrigger: options.isTrigger ?? false,
    material,
    dirty: false,
  };
}

/** Create a heightfield collider */
export function createHeightfieldCollider(
  entityId: string,
  heights: number[],
  width: number,
  depth: number,
  scale: Vec3 = { x: 1, y: 1, z: 1 },
  localTransform: Transform = createTransform(),
  options: Partial<Pick<Collider, 'layers' | 'mask' | 'isTrigger' | 'material' | 'bodyId'>> = {}
): HeightfieldCollider {
  const id = `collider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const material = { ...DEFAULT_MATERIAL, ...options.material };

  let minHeight = Infinity, maxHeight = -Infinity;
  for (const h of heights) {
    minHeight = Math.min(minHeight, h);
    maxHeight = Math.max(maxHeight, h);
  }

  const bvh = buildHeightfieldBVH(heights, width, depth, scale);
  const bounds = computeHeightfieldBounds(localTransform, heights, width, depth, scale, minHeight, maxHeight);
  const aabb = boundsToAABB(bounds);
  const worldTransform = combineTransforms({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }, localTransform);

  return {
    id,
    entityId,
    bodyId: options.bodyId ?? '',
    type: 'heightfield',
    localTransform: { ...localTransform },
    worldTransform,
    heights: [...heights],
    width,
    depth,
    minHeight,
    maxHeight,
    scale: { ...scale },
    bvh,
    worldBounds: bounds,
    worldBoundingSphere: bounds,
    worldAABB: aabb,
    localAABB: aabb,
    layers: options.layers ?? 0xFFFFFFFF,
    layer: options.layers ?? 0xFFFFFFFF,
    mask: options.mask ?? 0xFFFFFFFF,
    isTrigger: options.isTrigger ?? false,
    material,
    dirty: false,
  };
}

/** Update collider world bounds from entity transform */
export function updateColliderBounds(collider: Collider, entityTransform: Transform): Collider {
  if (!collider.dirty) return collider;

  let bounds: BoundingSphere;
  let aabb: AABB;

  switch (collider.type) {
    case 'sphere':
      bounds = computeSphereBounds(entityTransform, collider.radius!);
      aabb = sphereToAABB(bounds);
      break;
    case 'box':
      bounds = computeBoxBounds(entityTransform, collider.halfExtents!);
      aabb = boundsToAABB(bounds);
      break;
    case 'capsule':
      bounds = computeCapsuleBounds(entityTransform, collider.radius!, collider.halfHeight!, collider.axis!);
      aabb = boundsToAABB(bounds);
      break;
    case 'plane':
      bounds = { center: entityTransform.position, radius: 1e6 };
      aabb = { min: { x: -1e6, y: -1e6, z: -1e6 }, max: { x: 1e6, y: 1e6, z: 1e6 } };
      break;
    case 'convexHull':
      bounds = computeConvexBounds(entityTransform, collider.vertices!);
      aabb = boundsToAABB(bounds);
      break;
    case 'triangleMesh':
      bounds = computeMeshBounds(entityTransform, collider.vertices!);
      aabb = boundsToAABB(bounds);
      break;
    case 'heightfield':
      bounds = computeHeightfieldBounds(entityTransform, collider.heights!, collider.width!, collider.depth!, collider.scale!, collider.minHeight!, collider.maxHeight!);
      aabb = boundsToAABB(bounds);
      break;
  }

  return {
    ...collider,
    worldBounds: bounds,
    worldAABB: aabb,
    dirty: false,
  };
}

/** Combine local and entity transform */
function combineTransforms(entity: Transform, local: Transform): Transform {
  // world = entity * local
  const pos = add(
    rotateVec3(scaleVec3(local.position, entity.scale), entity.rotation),
    entity.position
  );
  const rot = mulQuat(entity.rotation, local.rotation);
  const scale = mulVec3(entity.scale, local.scale);
  return { position: pos, rotation: rot, scale };
}

/** Compute world bounds for sphere */
function computeSphereBounds(transform: Transform, radius: number): BoundingSphere {
  const scaledRadius = radius * Math.max(transform.scale.x, transform.scale.y, transform.scale.z);
  return { center: { ...transform.position }, radius: scaledRadius };
}

/** Compute world bounds for box */
function computeBoxBounds(transform: Transform, halfExtents: Vec3): BoundingSphere {
  const scaledExtents = {
    x: halfExtents.x * transform.scale.x,
    y: halfExtents.y * transform.scale.y,
    z: halfExtents.z * transform.scale.z,
  };
  const maxExtent = Math.max(scaledExtents.x, scaledExtents.y, scaledExtents.z);
  const radius = Math.sqrt(scaledExtents.x ** 2 + scaledExtents.y ** 2 + scaledExtents.z ** 2);
  return { center: { ...transform.position }, radius };
}

/** Compute world bounds for capsule */
function computeCapsuleBounds(transform: Transform, radius: number, halfHeight: number, axis: 0 | 1 | 2): BoundingSphere {
  const scaledRadius = radius * Math.max(
    axis === 0 ? transform.scale.y : transform.scale.x,
    axis === 1 ? transform.scale.z : transform.scale.y,
    axis === 2 ? transform.scale.x : transform.scale.z
  );
  const scaledHeight = halfHeight * (axis === 0 ? transform.scale.x : axis === 1 ? transform.scale.y : transform.scale.z);
  const radius2 = scaledRadius + scaledHeight;
  return { center: { ...transform.position }, radius: radius2 };
}

/** Compute world bounds for convex hull */
function computeConvexBounds(transform: Transform, vertices: Vec3[]): BoundingSphere {
  let maxDistSq = 0;
  for (const v of vertices) {
    const worldV = transformPoint(transform, v);
    const dx = worldV.x - transform.position.x;
    const dy = worldV.y - transform.position.y;
    const dz = worldV.z - transform.position.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    maxDistSq = Math.max(maxDistSq, distSq);
  }
  return { center: { ...transform.position }, radius: Math.sqrt(maxDistSq) };
}

/** Compute world bounds for triangle mesh */
function computeMeshBounds(transform: Transform, vertices: Vec3[]): BoundingSphere {
  return computeConvexBounds(transform, vertices);
}

/** Compute world bounds for heightfield */
function computeHeightfieldBounds(
  transform: Transform,
  heights: number[],
  width: number,
  depth: number,
  scale: Vec3,
  minHeight: number,
  maxHeight: number
): BoundingSphere {
  const halfWidth = (width - 1) * scale.x * 0.5;
  const halfDepth = (depth - 1) * scale.z * 0.5;
  const halfHeight = (maxHeight - minHeight) * scale.y * 0.5;
  const radius = Math.sqrt(halfWidth ** 2 + halfHeight ** 2 + halfDepth ** 2);
  const centerY = transform.position.y + (minHeight + maxHeight) * 0.5 * scale.y;
  return {
    center: { x: transform.position.x, y: centerY, z: transform.position.z },
    radius,
  };
}

/** Convert bounding sphere to AABB */
function sphereToAABB(sphere: BoundingSphere): AABB {
  return {
    min: { x: sphere.center.x - sphere.radius, y: sphere.center.y - sphere.radius, z: sphere.center.z - sphere.radius },
    max: { x: sphere.center.x + sphere.radius, y: sphere.center.y + sphere.radius, z: sphere.center.z + sphere.radius },
  };
}

/** Convert bounding sphere to AABB */
function boundsToAABB(sphere: BoundingSphere): AABB {
  return sphereToAABB(sphere);
}

/** Transform point by transform */
function transformPoint(t: Transform, p: Vec3): Vec3 {
  const scaled = { x: p.x * t.scale.x, y: p.y * t.scale.y, z: p.z * t.scale.z };
  const rotated = rotateVec3(scaled, t.rotation);
  return { x: rotated.x + t.position.x, y: rotated.y + t.position.y, z: rotated.z + t.position.z };
}

/** Build BVH for triangle mesh */
function buildBVH(vertices: Vec3[], indices: number[]): BVHNode {
  const triangleAABBs: AABB[] = [];
  const triCount = indices.length / 3;

  for (let i = 0; i < triCount; i++) {
    const i0 = indices[i * 3];
    const i1 = indices[i * 3 + 1];
    const i2 = indices[i * 3 + 2];
    const v0 = vertices[i0];
    const v1 = vertices[i1];
    const v2 = vertices[i2];
    triangleAABBs.push({
      min: { x: Math.min(v0.x, v1.x, v2.x), y: Math.min(v0.y, v1.y, v2.y), z: Math.min(v0.z, v1.z, v2.z) },
      max: { x: Math.max(v0.x, v1.x, v2.x), y: Math.max(v0.y, v1.y, v2.y), z: Math.max(v0.z, v1.z, v2.z) },
    });
  }

  return buildBVHRecursive(triangleAABBs, indices, 0, triCount);
}

function buildBVHRecursive(aabbs: AABB[], indices: number[], start: number, count: number): BVHNode {
  // Compute bounds of all triangles in this range
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = start; i < start + count; i++) {
    const aabb = aabbs[i];
    minX = Math.min(minX, aabb.min.x);
    minY = Math.min(minY, aabb.min.y);
    minZ = Math.min(minZ, aabb.min.z);
    maxX = Math.max(maxX, aabb.max.x);
    maxY = Math.max(maxY, aabb.max.y);
    maxZ = Math.max(maxZ, aabb.max.z);
  }

  const nodeAABB: AABB = { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } };

  if (count <= 4) {
    // Leaf node
    const tris: number[] = [];
    for (let i = start; i < start + count; i++) {
      tris.push(i * 3, i * 3 + 1, i * 3 + 2);
    }
    return { aabb: nodeAABB, left: null, right: null, triangles: tris };
  }

  // Split along longest axis
  const dx = maxX - minX;
  const dy = maxY - minY;
  const dz = maxZ - minZ;
  let axis = 0;
  if (dy > dx && dy > dz) axis = 1;
  else if (dz > dx && dz > dy) axis = 2;

  // Sort and split
  const mid = start + Math.floor(count / 2);
  // Simplified: just split by index (in production, sort by centroid)
  const left = buildBVHRecursive(aabbs, indices, start, mid - start);
  const right = buildBVHRecursive(aabbs, indices, mid, start + count - mid);

  return { aabb: nodeAABB, left, right, triangles: undefined };
}

/** Build BVH for heightfield */
function buildHeightfieldBVH(heights: number[], width: number, depth: number, scale: Vec3): BVHNode {
  // Simplified: create grid-based BVH
  const cellSize = 16; // vertices per cell
  const cellsX = Math.ceil((width - 1) / cellSize);
  const cellsZ = Math.ceil((depth - 1) / cellSize);
  const nodes: BVHNode[] = [];

  for (let cz = 0; cz < cellsZ; cz++) {
    for (let cx = 0; cx < cellsX; cx++) {
      const x0 = cx * cellSize;
      const x1 = Math.min(x0 + cellSize, width - 1);
      const z0 = cz * cellSize;
      const z1 = Math.min(z0 + cellSize, depth - 1);

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      const tris: number[] = [];

      for (let z = z0; z < z1; z++) {
        for (let x = x0; x < x1; x++) {
          const h00 = heights[z * width + x] * scale.y;
          const h10 = heights[z * width + x + 1] * scale.y;
          const h01 = heights[(z + 1) * width + x] * scale.y;
          const h11 = heights[(z + 1) * width + x + 1] * scale.y;

          const px0 = x * scale.x;
          const px1 = (x + 1) * scale.x;
          const pz0 = z * scale.z;
          const pz1 = (z + 1) * scale.z;

          // Two triangles per quad
          // Tri 1: (x, h00, z), (x+1, h10, z), (x, h01, z+1)
          // Tri 2: (x+1, h10, z), (x+1, h11, z+1), (x, h01, z+1)
          tris.push(
            x, h00, z, x+1, h10, z, x, h01, z+1,
            x+1, h10, z, x+1, h11, z+1, x, h01, z+1
          );

          minX = Math.min(minX, px0);
          maxX = Math.max(maxX, px1);
          minZ = Math.min(minZ, pz0);
          maxZ = Math.max(maxZ, pz1);
          minY = Math.min(minY, h00, h10, h01, h11);
          maxY = Math.max(maxY, h00, h10, h01, h11);
        }
      }

      nodes.push({
        aabb: { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } },
        left: null,
        right: null,
        triangles: tris,
      });
    }
  }

  // Build tree from leaf nodes
  return buildBVHFromLeaves(nodes);
}

function buildBVHFromLeaves(leaves: BVHNode[]): BVHNode {
  if (leaves.length === 1) return leaves[0];
  const mid = Math.floor(leaves.length / 2);
  const left = buildBVHFromLeaves(leaves.slice(0, mid));
  const right = buildBVHFromLeaves(leaves.slice(mid));

  const minX = Math.min(left.aabb.min.x, right.aabb.min.x);
  const minY = Math.min(left.aabb.min.y, right.aabb.min.y);
  const minZ = Math.min(left.aabb.min.z, right.aabb.min.z);
  const maxX = Math.max(left.aabb.max.x, right.aabb.max.x);
  const maxY = Math.max(left.aabb.max.y, right.aabb.max.y);
  const maxZ = Math.max(left.aabb.max.z, right.aabb.max.z);

  return { aabb: { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } }, left, right };
}

/** Simplified convex hull computation (gift wrapping for small sets) */
function computeConvexHull(vertices: Vec3[]): { faces: number[][]; edges: [number, number][] } {
  // Placeholder: return simple faces for a box-like hull
  // In production, use quickhull or similar
  if (vertices.length < 4) return { faces: [], edges: [] };

  // For now, assume roughly box-shaped and return 6 faces
  // This is a stub - real implementation needs proper 3D convex hull
  return {
    faces: [
      [1, 0, 0, 0], [-1, 0, 0, 0],
      [0, 1, 0, 0], [0, -1, 0, 0],
      [0, 0, 1, 0], [0, 0, -1, 0],
    ],
    edges: [],
  };
}

/** Check if two colliders' broad phase bounds overlap */
export function broadPhaseOverlap(a: Collider, b: Collider): boolean {
  // Sphere-sphere test
  const dx = a.worldBounds.center.x - b.worldBounds.center.x;
  const dy = a.worldBounds.center.y - b.worldBounds.center.y;
  const dz = a.worldBounds.center.z - b.worldBounds.center.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  const radiusSum = a.worldBounds.radius + b.worldBounds.radius;
  if (distSq > radiusSum * radiusSum) return false;

  // AABB test
  return aabbOverlap(a.worldAABB, b.worldAABB);
}

/** AABB overlap test */
export function aabbOverlap(a: AABB, b: AABB): boolean {
  return a.min.x <= b.max.x && a.max.x >= b.min.x &&
         a.min.y <= b.max.y && a.max.y >= b.min.y &&
         a.min.z <= b.max.z && a.max.z >= b.min.z;
}

/** Raycast against collider bounds */
export function raycastBounds(rayOrigin: Vec3, rayDir: Vec3, bounds: BoundingSphere): number | null {
  const oc = { x: rayOrigin.x - bounds.center.x, y: rayOrigin.y - bounds.center.y, z: rayOrigin.z - bounds.center.z };
  const b = dot(oc, rayDir);
  const c = dot(oc, oc) - bounds.radius * bounds.radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}

/** Raycast against AABB */
export function raycastAABB(rayOrigin: Vec3, rayDir: Vec3, aabb: AABB): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;

  for (let i = 0; i < 3; i++) {
    const invDir = 1 / (i === 0 ? rayDir.x : i === 1 ? rayDir.y : rayDir.z);
    const origin = i === 0 ? rayOrigin.x : i === 1 ? rayOrigin.y : rayOrigin.z;
    const min = i === 0 ? aabb.min.x : i === 1 ? aabb.min.y : aabb.min.z;
    const max = i === 0 ? aabb.max.x : i === 1 ? aabb.max.y : aabb.max.z;

    let t1 = (min - origin) * invDir;
    let t2 = (max - origin) * invDir;

    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);

    if (tmin > tmax) return null;
  }

  return tmax >= 0 ? Math.max(tmin, 0) : null;
}

/** Get collider volume (for mass computation) */
export function getColliderVolume(collider: Collider): number {
  switch (collider.type) {
    case 'sphere':
      return (4/3) * Math.PI * collider.radius! ** 3;
    case 'box':
      return 8 * collider.halfExtents!.x * collider.halfExtents!.y * collider.halfExtents!.z;
    case 'capsule': {
      const r = collider.radius!;
      const h = collider.halfHeight! * 2;
      return Math.PI * r * r * h + (4/3) * Math.PI * r * r * r;
    }
    case 'convexHull':
    case 'triangleMesh':
    case 'heightfield':
      return 0; // Cannot compute easily
    case 'plane':
      return Infinity;
  }
}

/** Compute mass from collider and density */
export function computeMassFromCollider(collider: Collider): number {
  const volume = getColliderVolume(collider);
  return volume * collider.material.density;
}

/** Re-export vector math */
export {
  Vec3, Quat, Mat4,
  vec3, quat, copy, copyQuat, set, add, sub, scale, mul, div, dot, cross,
  length, lengthSq, normalize, distance, distanceSq, lerp, slerp,
  normalizeQuat, mulQuat, rotateVec3, scaleVec3, mulVec3, fromAxisAngle, fromEuler, toEuler,
  negate, clampLength, equals, equalsQuat,
  ZERO, UP, DOWN, LEFT, RIGHT, FORWARD, BACK, IDENTITY_QUAT,
  mat4Identity, mat4FromTranslation, mat4FromRotation, mat4FromScale,
  mat4Mul, mat4MulVec3, mat4Inverse
} from './vector3.js';
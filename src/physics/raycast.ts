/**
 * Raycast, Sweep, and Overlap Queries for Omniverse Chronicles physics engine.
 * Deterministic, immutable operations with broad phase acceleration.
 */

import { Vec3, Quat, Mat3, dot, length, normalize, sub, add, scale, cross, distanceSq, rotateVec3, mat3MulVec3, mat3FromQuat } from './vector3.js';
import { Collider, AABB, BoundingSphere } from './collider.js';
import { RigidBody } from './rigid-body.js';
import { PhysicsWorldState } from './physics-world.js';

/** Raycast hit result */
export interface RaycastHit {
  /** Whether hit occurred */
  hit: boolean;
  /** Hit point in world space */
  point: Vec3;
  /** Hit normal in world space (pointing towards ray origin) */
  normal: Vec3;
  /** Distance from ray origin to hit point */
  distance: number;
  /** Body ID that was hit */
  bodyId: string;
  /** Collider ID that was hit */
  colliderId: string;
  /** UV coordinates at hit point (for meshes) */
  uv?: { u: number; v: number };
  /** Face index (for triangle meshes) */
  faceIndex?: number;
}

/** Raycast query options */
export interface RaycastOptions {
  /** Maximum distance */
  maxDistance: number;
  /** Layer mask to filter colliders */
  layerMask: number;
  /** Whether to hit backfaces */
  hitBackfaces: boolean;
  /** Whether to hit triggers */
  hitTriggers: boolean;
  /** Ignore specific body */
  ignoreBodyId?: string;
  /** Ignore specific collider */
  ignoreColliderId?: string;
}

/** Default raycast options */
export const DEFAULT_RAYCAST_OPTIONS: RaycastOptions = {
  maxDistance: Infinity,
  layerMask: 0xFFFFFFFF,
  hitBackfaces: false,
  hitTriggers: false,
};

/** Sweep test result */
export interface SweepHit {
  /** Whether hit occurred */
  hit: boolean;
  /** Hit point in world space */
  point: Vec3;
  /** Hit normal in world space */
  normal: Vec3;
  /** Distance from sweep start to hit */
  distance: number;
  /** Body ID that was hit */
  bodyId: string;
  /** Collider ID that was hit */
  colliderId: string;
  /** Time of impact (0-1 along sweep) */
  toi: number;
}

/** Sweep test options */
export interface SweepOptions {
  /** Maximum distance */
  maxDistance: number;
  /** Layer mask */
  layerMask: number;
  /** Ignore specific body */
  ignoreBodyId?: string;
  /** Ignore specific collider */
  ignoreColliderId?: string;
}

/** Overlap test result */
export interface OverlapHit {
  /** Body ID */
  bodyId: string;
  /** Collider ID */
  colliderId: string;
  /** Overlap depth (approximate) */
  depth: number;
  /** Direction to separate (approximate) */
  normal: Vec3;
}

/** Overlap test options */
export interface OverlapOptions {
  /** Layer mask */
  layerMask: number;
  /** Ignore specific body */
  ignoreBodyId?: string;
  /** Ignore specific collider */
  ignoreColliderId?: string;
  /** Maximum results */
  maxResults: number;
}

/** Default overlap options */
export const DEFAULT_OVERLAP_OPTIONS: OverlapOptions = {
  layerMask: 0xFFFFFFFF,
  maxResults: 32,
};

/** Shape cast (sweep) types */
export type SweepShape =
  | { type: 'sphere'; radius: number }
  | { type: 'box'; halfExtents: Vec3 }
  | { type: 'capsule'; radius: number; halfHeight: number; axis: 0 | 1 | 2 }
  | { type: 'cylinder'; radius: number; halfHeight: number; axis: 0 | 1 | 2 };

/** Raycast against a single collider */
export function raycastCollider(
  rayOrigin: Vec3,
  rayDir: Vec3,
  collider: Collider,
  body: RigidBody,
  options: RaycastOptions
): RaycastHit | null {
  // Quick bounds check
  const sphere = collider.worldBoundingSphere;
  const oc = sub(rayOrigin, sphere.center);
  const b = dot(oc, rayDir);
  const c = dot(oc, oc) - sphere.radius * sphere.radius;

  if (c > 0 && b > 0) return null; // Ray pointing away from sphere

  const disc = b * b - c;
  if (disc < 0) return null;

  // Narrow phase based on collider type
  switch (collider.type) {
    case 'sphere':
      return raycastSphere(rayOrigin, rayDir, collider, body, options);
    case 'box':
      return raycastBox(rayOrigin, rayDir, collider, body, options);
    case 'capsule':
      return raycastCapsule(rayOrigin, rayDir, collider, body, options);
    case 'plane':
      return raycastPlane(rayOrigin, rayDir, collider, body, options);
    case 'convexHull':
    case 'triangleMesh':
    case 'heightfield':
      return raycastMesh(rayOrigin, rayDir, collider, body, options);
    default:
      return null;
  }
}

/** Raycast against sphere */
function raycastSphere(
  rayOrigin: Vec3,
  rayDir: Vec3,
  collider: Collider,
  body: RigidBody,
  options: RaycastOptions
): RaycastHit | null {
  const center = collider.worldTransform.position;
  const radius = collider.radius!;

  const oc = sub(rayOrigin, center);
  const b = dot(oc, rayDir);
  const c = dot(oc, oc) - radius * radius;

  if (c > 0 && b > 0) return null;

  const disc = b * b - c;
  if (disc < 0) return null;

  let t = -b - Math.sqrt(disc);
  if (t < 0) {
    t = -b + Math.sqrt(disc);
    if (t < 0 || !options.hitBackfaces) return null;
  }

  if (t > options.maxDistance) return null;

  const point = add(rayOrigin, scale(rayDir, t));
  const normal = normalize(sub(point, center));

  return {
    hit: true,
    point,
    normal,
    distance: t,
    bodyId: body.id,
    colliderId: collider.id,
  };
}

/** Raycast against box */
function raycastBox(
  rayOrigin: Vec3,
  rayDir: Vec3,
  collider: Collider,
  body: RigidBody,
  options: RaycastOptions
): RaycastHit | null {
  const halfExtents = collider.halfExtents!;
  const center = collider.worldTransform.position;
  const rotation = collider.worldTransform.rotation;

  // Transform ray to box local space
  const invRot = { x: -rotation.x, y: -rotation.y, z: -rotation.z, w: rotation.w };
  const localOrigin = rotateVec3(sub(rayOrigin, center), invRot);
  const localDir = rotateVec3(rayDir, invRot);

  // Slab method
  let tMin = -Infinity;
  let tMax = Infinity;
  let normalAxis = 0;
  let normalSign = 0;

  for (let i = 0; i < 3; i++) {
    const dir = i === 0 ? localDir.x : i === 1 ? localDir.y : localDir.z;
    const origin = i === 0 ? localOrigin.x : i === 1 ? localOrigin.y : localOrigin.z;
    const extent = i === 0 ? halfExtents.x : i === 1 ? halfExtents.y : halfExtents.z;

    if (Math.abs(dir) < 1e-10) {
      // Ray parallel to slab
      if (origin < -extent || origin > extent) return null;
      continue;
    }

    const t1 = (-extent - origin) / dir;
    const t2 = (extent - origin) / dir;

    const tNear = Math.min(t1, t2);
    const tFar = Math.max(t1, t2);

    if (tNear > tMin) {
      tMin = tNear;
      normalAxis = i;
      normalSign = t1 > t2 ? -1 : 1;
    }
    if (tFar < tMax) {
      tMax = tFar;
    }

    if (tMin > tMax || tMax < 0) return null;
  }

  const t = tMin >= 0 ? tMin : tMax;
  if (t < 0 || t > options.maxDistance) return null;

  const point = add(rayOrigin, scale(rayDir, t));
  const localHit = add(localOrigin, scale(localDir, t));

  // Determine normal from hit face
  let localNormal: Vec3 = { x: 0, y: 0, z: 0 };
  const eps = 1e-4;
  if (Math.abs(localHit.x - halfExtents.x) < eps) localNormal = { x: 1, y: 0, z: 0 };
  else if (Math.abs(localHit.x + halfExtents.x) < eps) localNormal = { x: -1, y: 0, z: 0 };
  else if (Math.abs(localHit.y - halfExtents.y) < eps) localNormal = { x: 0, y: 1, z: 0 };
  else if (Math.abs(localHit.y + halfExtents.y) < eps) localNormal = { x: 0, y: -1, z: 0 };
  else if (Math.abs(localHit.z - halfExtents.z) < eps) localNormal = { x: 0, y: 0, z: 1 };
  else if (Math.abs(localHit.z + halfExtents.z) < eps) localNormal = { x: 0, y: 0, z: -1 };

  const normal = rotateVec3(localNormal, rotation);

  if (!options.hitBackfaces && dot(normal, rayDir) > 0) return null;

  return {
    hit: true,
    point,
    normal,
    distance: t,
    bodyId: body.id,
    colliderId: collider.id,
  };
}

/** Raycast against capsule */
function raycastCapsule(
  rayOrigin: Vec3,
  rayDir: Vec3,
  collider: Collider,
  body: RigidBody,
  options: RaycastOptions
): RaycastHit | null {
  const radius = collider.radius!;
  const halfHeight = collider.halfHeight!;
  const axis = collider.axis!;
  const center = collider.worldTransform.position;
  const rotation = collider.worldTransform.rotation;

  // Transform ray to capsule local space
  const invRot = { x: -rotation.x, y: -rotation.y, z: -rotation.z, w: rotation.w };
  const localOrigin = rotateVec3(sub(rayOrigin, center), invRot);
  const localDir = rotateVec3(rayDir, invRot);

  // Capsule axis
  const axisVec: Vec3 = axis === 0 ? { x: 1, y: 0, z: 0 } : axis === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };

  // Project ray onto plane perpendicular to axis
  const dirParallel = dot(localDir, axisVec);
  const dirPerp = sub(localDir, scale(axisVec, dirParallel));
  const originParallel = dot(localOrigin, axisVec);
  const originPerp = sub(localOrigin, scale(axisVec, originParallel));

  // Check cylinder part
  const perpLenSq = dot(dirPerp, dirPerp);
  let tHit = Infinity;
  let hitNormal: Vec3 = { x: 0, y: 0, z: 0 };
  let hitType = 0; // 0 = cylinder, 1 = top cap, 2 = bottom cap

  if (perpLenSq > 1e-10) {
    const a = perpLenSq;
    const b = 2 * dot(originPerp, dirPerp);
    const c = dot(originPerp, originPerp) - radius * radius;

    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sqrtDisc = Math.sqrt(disc);
      const t1 = (-b - sqrtDisc) / (2 * a);
      const t2 = (-b + sqrtDisc) / (2 * a);

      for (const t of [t1, t2]) {
        if (t >= 0 && t < tHit) {
          const hitParallel = originParallel + dirParallel * t;
          if (hitParallel >= -halfHeight && hitParallel <= halfHeight) {
            tHit = t;
            hitType = 0;
            const hitPerp = add(originPerp, scale(dirPerp, t));
            hitNormal = normalize(hitPerp);
          }
        }
      }
    }
  }

  // Check top cap
  if (dirParallel !== 0) {
    const tTop = (halfHeight - originParallel) / dirParallel;
    if (tTop >= 0 && tTop < tHit) {
      const hitPerp = add(originPerp, scale(dirPerp, tTop));
      if (dot(hitPerp, hitPerp) <= radius * radius) {
        tHit = tTop;
        hitType = 1;
        hitNormal = axisVec;
      }
    }

    // Check bottom cap
    const tBottom = (-halfHeight - originParallel) / dirParallel;
    if (tBottom >= 0 && tBottom < tHit) {
      const hitPerp = add(originPerp, scale(dirPerp, tBottom));
      if (dot(hitPerp, hitPerp) <= radius * radius) {
        tHit = tBottom;
        hitType = 2;
        hitNormal = { x: -axisVec.x, y: -axisVec.y, z: -axisVec.z };
      }
    }
  }

  if (tHit === Infinity || tHit > options.maxDistance) return null;

  const point = add(rayOrigin, scale(rayDir, tHit));
  const normal = rotateVec3(hitNormal, rotation);

  if (!options.hitBackfaces && dot(normal, rayDir) > 0) return null;

  return {
    hit: true,
    point,
    normal,
    distance: tHit,
    bodyId: body.id,
    colliderId: collider.id,
  };
}

/** Raycast against plane */
function raycastPlane(
  rayOrigin: Vec3,
  rayDir: Vec3,
  collider: Collider,
  body: RigidBody,
  options: RaycastOptions
): RaycastHit | null {
  const worldNormal = rotateVec3(collider.normal!, collider.worldTransform.rotation);
  const worldDistance = collider.distance! + dot(worldNormal, collider.worldTransform.position);

  const denom = dot(worldNormal, rayDir);

  if (Math.abs(denom) < 1e-10) return null; // Parallel

  const t = (worldDistance - dot(worldNormal, rayOrigin)) / denom;

  if (t < 0 || t > options.maxDistance) return null;

  if (!options.hitBackfaces && denom > 0) return null;

  const point = add(rayOrigin, scale(rayDir, t));
  const normal = denom < 0 ? worldNormal : { x: -worldNormal.x, y: -worldNormal.y, z: -worldNormal.z };

  return {
    hit: true,
    point,
    normal,
    distance: t,
    bodyId: body.id,
    colliderId: collider.id,
  };
}

/** Raycast against mesh (convex hull, triangle mesh, heightfield) */
function raycastMesh(
  rayOrigin: Vec3,
  rayDir: Vec3,
  collider: Collider,
  body: RigidBody,
  options: RaycastOptions
): RaycastHit | null {
  // Simplified - would use BVH traversal in production
  if (!collider.bvh) return null;

  // BVH traversal (simplified)
  let bestHit: RaycastHit | null = null;
  let bestDist = options.maxDistance;

  // For convex hull, use GJK raycast
  if (collider.type === 'convexHull') {
    // Simplified: treat as box for now
    return raycastBox(rayOrigin, rayDir, {
      ...collider,
      halfExtents: { x: 1, y: 1, z: 1 },
      type: 'box',
    } as any, body, options);
  }

  // Triangle mesh / heightfield - traverse BVH
  // This is a placeholder - real implementation would traverse BVH and test triangles
  return bestHit;
}

/** Raycast against world */
export function raycast(
  world: PhysicsWorldState,
  origin: Vec3,
  direction: Vec3,
  options: Partial<RaycastOptions> = {}
): RaycastHit | null {
  const opts = { ...DEFAULT_RAYCAST_OPTIONS, ...options };
  const dir = normalize(direction);

  let bestHit: RaycastHit | null = null;
  let bestDist = opts.maxDistance;

  // Broad phase culling (simplified - iterate all)
  for (const [, collider] of world.colliders) {
    if ((collider.layer & opts.layerMask) === 0) continue;
    if (opts.ignoreColliderId && collider.id === opts.ignoreColliderId) continue;

    const body = world.bodies.get(collider.bodyId);
    if (!body) continue;
    if (opts.ignoreBodyId && body.id === opts.ignoreBodyId) continue;
    if (!opts.hitTriggers && collider.isTrigger) continue;

    const hit = raycastCollider(origin, dir, collider, body, opts);
    if (hit && hit.distance < bestDist) {
      bestHit = hit;
      bestDist = hit.distance;
    }
  }

  return bestHit;
}

/** Raycast all hits */
export function raycastAll(
  world: PhysicsWorldState,
  origin: Vec3,
  direction: Vec3,
  options: Partial<RaycastOptions> = {}
): RaycastHit[] {
  const opts = { ...DEFAULT_RAYCAST_OPTIONS, ...options };
  const dir = normalize(direction);

  const hits: RaycastHit[] = [];

  for (const [, collider] of world.colliders) {
    if ((collider.layer & opts.layerMask) === 0) continue;
    if (opts.ignoreColliderId && collider.id === opts.ignoreColliderId) continue;

    const body = world.bodies.get(collider.bodyId);
    if (!body) continue;
    if (opts.ignoreBodyId && body.id === opts.ignoreBodyId) continue;
    if (!opts.hitTriggers && collider.isTrigger) continue;

    const hit = raycastCollider(origin, dir, collider, body, opts);
    if (hit) {
      hits.push(hit);
    }
  }

  // Sort by distance
  hits.sort((a, b) => a.distance - b.distance);
  return hits;
}

/** Sweep test (shape cast) */
export function sweep(
  world: PhysicsWorldState,
  shape: SweepShape,
  startTransform: { position: Vec3; rotation: Quat },
  endTransform: { position: Vec3; rotation: Quat },
  options: Partial<SweepOptions> = {}
): SweepHit | null {
  const opts = { maxDistance: Infinity, layerMask: 0xFFFFFFFF, ...options };

  // Simplified sweep - use raycast for now
  // Real implementation would do conservative advancement or MPR sweep
  const displacement = sub(endTransform.position, startTransform.position);
  const distance = length(displacement);

  if (distance < 1e-6) return null;

  const dir = normalize(displacement);

  // Use raycast from start position
  const rayHit = raycast(world, startTransform.position, dir, {
    maxDistance: distance,
    layerMask: opts.layerMask,
    ignoreBodyId: opts.ignoreBodyId,
    ignoreColliderId: opts.ignoreColliderId,
  });

  if (!rayHit) return null;

  // Adjust for shape size
  let shapeRadius = 0;
  switch (shape.type) {
    case 'sphere': shapeRadius = shape.radius; break;
    case 'box':
      shapeRadius = Math.sqrt(shape.halfExtents.x ** 2 + shape.halfExtents.y ** 2 + shape.halfExtents.z ** 2);
      break;
    case 'capsule': shapeRadius = shape.radius + shape.halfHeight; break;
    case 'cylinder': shapeRadius = Math.sqrt(shape.radius ** 2 + shape.halfHeight ** 2); break;
  }

  const adjustedDist = Math.max(0, rayHit.distance - shapeRadius);

  return {
    hit: true,
    point: rayHit.point,
    normal: rayHit.normal,
    distance: adjustedDist,
    bodyId: rayHit.bodyId,
    colliderId: rayHit.colliderId,
    toi: adjustedDist / distance,
  };
}

/** Sweep all hits */
export function sweepAll(
  world: PhysicsWorldState,
  shape: SweepShape,
  startTransform: { position: Vec3; rotation: Quat },
  endTransform: { position: Vec3; rotation: Quat },
  options: Partial<SweepOptions> = {}
): SweepHit[] {
  const opts = { maxDistance: Infinity, layerMask: 0xFFFFFFFF, ...options };

  const displacement = sub(endTransform.position, startTransform.position);
  const distance = length(displacement);

  if (distance < 1e-6) return [];

  const dir = normalize(displacement);

  const rayHits = raycastAll(world, startTransform.position, dir, {
    maxDistance: distance,
    layerMask: opts.layerMask,
    ignoreBodyId: opts.ignoreBodyId,
    ignoreColliderId: opts.ignoreColliderId,
  });

  // Adjust for shape size
  let shapeRadius = 0;
  switch (shape.type) {
    case 'sphere': shapeRadius = shape.radius; break;
    case 'box':
      shapeRadius = Math.sqrt(shape.halfExtents.x ** 2 + shape.halfExtents.y ** 2 + shape.halfExtents.z ** 2);
      break;
    case 'capsule': shapeRadius = shape.radius + shape.halfHeight; break;
    case 'cylinder': shapeRadius = Math.sqrt(shape.radius ** 2 + shape.halfHeight ** 2); break;
  }

  return rayHits.map(hit => ({
    hit: true,
    point: hit.point,
    normal: hit.normal,
    distance: Math.max(0, hit.distance - shapeRadius),
    bodyId: hit.bodyId,
    colliderId: hit.colliderId,
    toi: Math.max(0, hit.distance - shapeRadius) / distance,
  }));
}

/** Overlap test (sphere) */
export function overlapSphere(
  world: PhysicsWorldState,
  center: Vec3,
  radius: number,
  options: Partial<OverlapOptions> = {}
): OverlapHit[] {
  const opts = { ...DEFAULT_OVERLAP_OPTIONS, ...options };
  const hits: OverlapHit[] = [];

  for (const [, collider] of world.colliders) {
    if ((collider.layer & opts.layerMask) === 0) continue;
    if (opts.ignoreColliderId && collider.id === opts.ignoreColliderId) continue;

    const body = world.bodies.get(collider.bodyId);
    if (!body) continue;
    if (opts.ignoreBodyId && body.id === opts.ignoreBodyId) continue;

    // Quick bounds check
    const dist = distanceSq(center, collider.worldBoundingSphere.center);
    const maxDist = radius + collider.worldBoundingSphere.radius;
    if (dist > maxDist * maxDist) continue;

    // Narrow phase
    const hit = testOverlapSphereCollider(center, radius, collider, body);
    if (hit) {
      hits.push(hit);
      if (hits.length >= opts.maxResults) break;
    }
  }

  return hits;
}

/** Overlap test (box) */
export function overlapBox(
  world: PhysicsWorldState,
  center: Vec3,
  halfExtents: Vec3,
  rotation: Quat,
  options: Partial<OverlapOptions> = {}
): OverlapHit[] {
  const opts = { ...DEFAULT_OVERLAP_OPTIONS, ...options };
  const hits: OverlapHit[] = [];

  for (const [, collider] of world.colliders) {
    if ((collider.layer & opts.layerMask) === 0) continue;
    if (opts.ignoreColliderId && collider.id === opts.ignoreColliderId) continue;

    const body = world.bodies.get(collider.bodyId);
    if (!body) continue;
    if (opts.ignoreBodyId && body.id === opts.ignoreBodyId) continue;

    // Quick bounds check
    const dist = distanceSq(center, collider.worldBoundingSphere.center);
    const boxRadius = Math.sqrt(halfExtents.x ** 2 + halfExtents.y ** 2 + halfExtents.z ** 2);
    const maxDist = boxRadius + collider.worldBoundingSphere.radius;
    if (dist > maxDist * maxDist) continue;

    // Narrow phase
    const hit = testOverlapBoxCollider(center, halfExtents, rotation, collider, body);
    if (hit) {
      hits.push(hit);
      if (hits.length >= opts.maxResults) break;
    }
  }

  return hits;
}

/** Overlap test (capsule) */
export function overlapCapsule(
  world: PhysicsWorldState,
  center: Vec3,
  radius: number,
  halfHeight: number,
  axis: 0 | 1 | 2,
  rotation: Quat,
  options: Partial<OverlapOptions> = {}
): OverlapHit[] {
  const opts = { ...DEFAULT_OVERLAP_OPTIONS, ...options };
  const hits: OverlapHit[] = [];

  // Approximate as sphere for broad phase
  const approxRadius = radius + halfHeight;

  for (const [, collider] of world.colliders) {
    if ((collider.layer & opts.layerMask) === 0) continue;
    if (opts.ignoreColliderId && collider.id === opts.ignoreColliderId) continue;

    const body = world.bodies.get(collider.bodyId);
    if (!body) continue;
    if (opts.ignoreBodyId && body.id === opts.ignoreBodyId) continue;

    const dist = distanceSq(center, collider.worldBoundingSphere.center);
    const maxDist = approxRadius + collider.worldBoundingSphere.radius;
    if (dist > maxDist * maxDist) continue;

    const hit = testOverlapCapsuleCollider(center, radius, halfHeight, axis, rotation, collider, body);
    if (hit) {
      hits.push(hit);
      if (hits.length >= opts.maxResults) break;
    }
  }

  return hits;
}

/** Test sphere vs collider overlap */
function testOverlapSphereCollider(
  center: Vec3,
  radius: number,
  collider: Collider,
  body: RigidBody
): OverlapHit | null {
  switch (collider.type) {
    case 'sphere': {
      const dist = distanceSq(center, collider.worldTransform.position);
      const r = radius + collider.radius!;
      if (dist >= r * r) return null;
      const d = Math.sqrt(dist);
      const normal = d > 0 ? normalize(sub(collider.worldTransform.position, center)) : { x: 1, y: 0, z: 0 };
      return { bodyId: body.id, colliderId: collider.id, depth: r - d, normal };
    }
    case 'box': {
      // Transform sphere to box local space
      const invRot = { x: -collider.worldTransform.rotation.x, y: -collider.worldTransform.rotation.y, z: -collider.worldTransform.rotation.z, w: collider.worldTransform.rotation.w };
      const localCenter = rotateVec3(sub(center, collider.worldTransform.position), invRot);
      const halfExtents = collider.halfExtents!;

      const closest = {
        x: Math.max(-halfExtents.x, Math.min(halfExtents.x, localCenter.x)),
        y: Math.max(-halfExtents.y, Math.min(halfExtents.y, localCenter.y)),
        z: Math.max(-halfExtents.z, Math.min(halfExtents.z, localCenter.z)),
      };

      const diff = sub(localCenter, closest);
      const distSq = dot(diff, diff);
      if (distSq >= radius * radius) return null;

      const dist = Math.sqrt(distSq);
      let localNormal: Vec3;
      if (dist > 0) {
        localNormal = { x: diff.x / dist, y: diff.y / dist, z: diff.z / dist };
      } else {
        // Center inside box
        const absX = Math.abs(localCenter.x);
        const absY = Math.abs(localCenter.y);
        const absZ = Math.abs(localCenter.z);
        const dx = halfExtents.x - absX;
        const dy = halfExtents.y - absY;
        const dz = halfExtents.z - absZ;

        if (dx <= dy && dx <= dz) localNormal = { x: localCenter.x > 0 ? 1 : -1, y: 0, z: 0 };
        else if (dy <= dz) localNormal = { x: 0, y: localCenter.y > 0 ? 1 : -1, z: 0 };
        else localNormal = { x: 0, y: 0, z: localCenter.z > 0 ? 1 : -1 };
      }

      const normal = rotateVec3(localNormal, collider.worldTransform.rotation);
      return { bodyId: body.id, colliderId: collider.id, depth: radius - dist, normal };
    }
    case 'capsule': {
      // Simplified capsule-sphere test
      const axisVec: Vec3 = collider.axis === 0 ? { x: 1, y: 0, z: 0 } : collider.axis === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
      const worldAxis = rotateVec3(axisVec, collider.worldTransform.rotation);
      const capCenter = collider.worldTransform.position;
      const capHalfHeight = collider.halfHeight!;

      // Project sphere center onto capsule axis
      const toCenter = sub(center, capCenter);
      const proj = dot(toCenter, worldAxis);
      const clampedProj = Math.max(-capHalfHeight, Math.min(capHalfHeight, proj));
      const closestPoint = add(capCenter, scale(worldAxis, clampedProj));

      const dist = distanceSq(center, closestPoint);
      const r = radius + collider.radius!;
      if (dist >= r * r) return null;

      const d = Math.sqrt(dist);
      const normal = d > 0 ? normalize(sub(center, closestPoint)) : worldAxis;
      return { bodyId: body.id, colliderId: collider.id, depth: r - d, normal };
    }
    default:
      return null;
  }
}

/** Test box vs collider overlap */
function testOverlapBoxCollider(
  center: Vec3,
  halfExtents: Vec3,
  rotation: Quat,
  collider: Collider,
  body: RigidBody
): OverlapHit | null {
  // Simplified - use SAT
  if (collider.type === 'box') {
    // Box vs box SAT (simplified)
    const result = satBoxBox(halfExtents, rotation, center, collider.halfExtents!, collider.worldTransform.rotation, collider.worldTransform.position);
    if (result) {
      return { bodyId: body.id, colliderId: collider.id, depth: result.depth, normal: result.normal };
    }
  } else if (collider.type === 'sphere') {
    // Reverse sphere-box
    const hit = testOverlapSphereCollider(collider.worldTransform.position, collider.radius!, {
      ...collider,
      type: 'box',
      halfExtents,
      worldTransform: { position: center, rotation },
    } as any, body);
    if (hit) {
      return { ...hit, normal: { x: -hit.normal.x, y: -hit.normal.y, z: -hit.normal.z } };
    }
  }
  return null;
}

/** Test capsule vs collider overlap */
function testOverlapCapsuleCollider(
  center: Vec3,
  radius: number,
  halfHeight: number,
  axis: 0 | 1 | 2,
  rotation: Quat,
  collider: Collider,
  body: RigidBody
): OverlapHit | null {
  // Simplified - approximate as sphere
  const approxRadius = radius + halfHeight;
  const hit = testOverlapSphereCollider(center, approxRadius, collider, body);
  if (hit) {
    return { ...hit, depth: hit.depth * 0.5 }; // Rough approximation
  }
  return null;
}

/** SAT for box-box */
function satBoxBox(
  halfA: Vec3, rotA: Quat, posA: Vec3,
  halfB: Vec3, rotB: Quat, posB: Vec3
): { normal: Vec3; depth: number } | null {
  const axes: Vec3[] = [];
  const rotMatA = mat3FromQuat(rotA);
  const rotMatB = mat3FromQuat(rotB);

  axes.push(mat3MulVec3(rotMatA, { x: 1, y: 0, z: 0 }));
  axes.push(mat3MulVec3(rotMatA, { x: 0, y: 1, z: 0 }));
  axes.push(mat3MulVec3(rotMatA, { x: 0, y: 0, z: 1 }));
  axes.push(mat3MulVec3(rotMatB, { x: 1, y: 0, z: 0 }));
  axes.push(mat3MulVec3(rotMatB, { x: 0, y: 1, z: 0 }));
  axes.push(mat3MulVec3(rotMatB, { x: 0, y: 0, z: 1 }));

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const axisA = mat3MulVec3(rotMatA, i === 0 ? { x: 1, y: 0, z: 0 } : i === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 });
      const axisB = mat3MulVec3(rotMatB, j === 0 ? { x: 1, y: 0, z: 0 } : j === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 });
      const crossProd = cross(axisA, axisB);
      const len = length(crossProd);
      if (len > 1e-6) axes.push({ x: crossProd.x / len, y: crossProd.y / len, z: crossProd.z / len });
    }
  }

  const centerDiff = sub(posB, posA);
  let minOverlap = Infinity;
  let bestAxis: Vec3 = { x: 0, y: 0, z: 0 };

  for (const axis of axes) {
    const projA = projectBox(halfA, rotMatA, axis);
    const projB = projectBox(halfB, rotMatB, axis);
    const centerProj = dot(centerDiff, axis);

    const minA = -projA, maxA = projA;
    const minB = centerProj - projB, maxB = centerProj + projB;

    if (maxA < minB || maxB < minA) return null;

    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }

  if (dot(bestAxis, centerDiff) < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y, z: -bestAxis.z };
  }

  return { normal: bestAxis, depth: minOverlap };
}

function projectBox(half: Vec3, rot: Mat3, axis: Vec3): number {
  const ax = Math.abs(dot(axis, mat3MulVec3(rot, { x: 1, y: 0, z: 0 }))) * half.x;
  const ay = Math.abs(dot(axis, mat3MulVec3(rot, { x: 0, y: 1, z: 0 }))) * half.y;
  const az = Math.abs(dot(axis, mat3MulVec3(rot, { x: 0, y: 0, z: 1 }))) * half.z;
  return ax + ay + az;
}

/** Re-export vector math */
export {
  Vec3, Quat, Mat3,
  dot, cross, length, normalize, sub, add, scale, distanceSq,
  mat3FromQuat, mat3MulVec3, rotateVec3,
} from './vector3.js';
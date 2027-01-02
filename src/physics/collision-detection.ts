/**
 * Collision Detection for Omniverse Chronicles physics engine.
 * Broad phase: Spatial Hash / Sweep and Prune (SAP)
 * Narrow phase: GJK + EPA for convex, SAT for boxes
 * Deterministic, immutable operations.
 */

import { Vec3, Quat, Mat3, mat3FromQuat, mat3MulVec3, rotateVec3, dot, cross, length, normalize, sub, add, scale, mul, distanceSq } from './vector3.js';
import { Collider, AABB, BoundingSphere, broadPhaseOverlap, aabbOverlap } from './collider.js';

/** Collision pair for broad phase */
export interface CollisionPair {
  colliderA: string;
  colliderB: string;
}

/** Narrow phase collision result */
export interface CollisionResult {
  colliderA: string;
  colliderB: string;
  /** Contact points (world space) */
  contacts: ContactPoint[];
  /** Whether colliding */
  colliding: boolean;
  /** Minimum translation vector to separate */
  mtv?: Vec3;
}

/** Single contact point */
export interface ContactPoint {
  /** Point on body A (world space) */
  pointA: Vec3;
  /** Point on body B (world space) */
  pointB: Vec3;
  /** Contact normal (from A to B) */
  normal: Vec3;
  /** Penetration depth */
  depth: number;
  /** Feature ID for persistent contact */
  featureId: number;
  /** Body A ID */
  bodyA: string;
  /** Body B ID */
  bodyB: string;
}

/** Broad phase interface */
export interface BroadPhase {
  /** Add a collider to the broad phase */
  add(collider: Collider): void;
  /** Remove a collider from the broad phase */
  remove(colliderId: string): void;
  /** Update collider bounds */
  update(collider: Collider): void;
  /** Get potential collision pairs */
  getPairs(): CollisionPair[];
  /** Clear all colliders */
  clear(): void;
}

/** Spatial Hash broad phase (good for uniform distribution) */
export class SpatialHashBroadPhase implements BroadPhase {
  private cells: Map<string, Set<string>> = new Map();
  private colliders: Map<string, Collider> = new Map();
  private cellSize: number;

  constructor(cellSize: number = 10) {
    this.cellSize = cellSize;
  }

  private getCellKey(x: number, y: number, z: number): string {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    return `${cx},${cy},${cz}`;
  }

  private getCellsForAABB(aabb: AABB): string[] {
    const keys: string[] = [];
    const minX = Math.floor(aabb.min.x / this.cellSize);
    const maxX = Math.floor(aabb.max.x / this.cellSize);
    const minY = Math.floor(aabb.min.y / this.cellSize);
    const maxY = Math.floor(aabb.max.y / this.cellSize);
    const minZ = Math.floor(aabb.min.z / this.cellSize);
    const maxZ = Math.floor(aabb.max.z / this.cellSize);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          keys.push(`${x},${y},${z}`);
        }
      }
    }
    return keys;
  }

  add(collider: Collider): void {
    this.colliders.set(collider.id, collider);
    const cells = this.getCellsForAABB(collider.worldAABB);
    for (const key of cells) {
      let set = this.cells.get(key);
      if (!set) {
        set = new Set();
        this.cells.set(key, set);
      }
      set.add(collider.id);
    }
  }

  remove(colliderId: string): void {
    const collider = this.colliders.get(colliderId);
    if (!collider) return;

    const cells = this.getCellsForAABB(collider.worldAABB);
    for (const key of cells) {
      const set = this.cells.get(key);
      if (set) {
        set.delete(colliderId);
        if (set.size === 0) this.cells.delete(key);
      }
    }
    this.colliders.delete(colliderId);
  }

  update(collider: Collider): void {
    this.remove(collider.id);
    this.add(collider);
  }

  getPairs(): CollisionPair[] {
    const pairs: CollisionPair[] = [];
    const seenPairs = new Set<string>();

    for (const [, cellColliders] of this.cells) {
      const colliderArray = Array.from(cellColliders);
      for (let i = 0; i < colliderArray.length; i++) {
        for (let j = i + 1; j < colliderArray.length; j++) {
          const idA = colliderArray[i];
          const idB = colliderArray[j];
          const key = idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
          if (seenPairs.has(key)) continue;

          const colA = this.colliders.get(idA);
          const colB = this.colliders.get(idB);
          if (colA && colB && broadPhaseOverlap(colA, colB)) {
            pairs.push({ colliderA: idA, colliderB: idB });
            seenPairs.add(key);
          }
        }
      }
    }

    return pairs;
  }

  clear(): void {
    this.cells.clear();
    this.colliders.clear();
  }

  setCellSize(size: number): void {
    this.cellSize = size;
    // Rebuild
    const allColliders = Array.from(this.colliders.values());
    this.clear();
    for (const c of allColliders) this.add(c);
  }
}

/** Sweep and Prune broad phase (good for temporal coherence) */
export class SAPBroadPhase implements BroadPhase {
  private colliders: Map<string, Collider> = new Map();
  private axes: { x: SAPEntry[]; y: SAPEntry[]; z: SAPEntry[] } = { x: [], y: [], z: [] };
  private dirty: boolean = true;

  private getAxisArray(axis: 'x' | 'y' | 'z'): SAPEntry[] {
    return this.axes[axis];
  }

  add(collider: Collider): void {
    this.colliders.set(collider.id, collider);
    this.dirty = true;
  }

  remove(colliderId: string): void {
    this.colliders.delete(colliderId);
    this.dirty = true;
  }

  update(collider: Collider): void {
    this.colliders.set(collider.id, collider);
    this.dirty = true;
  }

  private rebuild(): void {
    this.axes = { x: [], y: [], z: [] };
    for (const collider of this.colliders.values()) {
      const aabb = collider.worldAABB;
      this.axes.x.push({ id: collider.id, min: aabb.min.x, max: aabb.max.x });
      this.axes.y.push({ id: collider.id, min: aabb.min.y, max: aabb.max.y });
      this.axes.z.push({ id: collider.id, min: aabb.min.z, max: aabb.max.z });
    }
    // Sort by min
    this.axes.x.sort((a, b) => a.min - b.min);
    this.axes.y.sort((a, b) => a.min - b.min);
    this.axes.z.sort((a, b) => a.min - b.min);
    this.dirty = false;
  }

  getPairs(): CollisionPair[] {
    if (this.dirty) this.rebuild();

    const pairs: CollisionPair[] = [];
    const seenPairs = new Set<string>();

    // Sweep each axis
    for (const axis of ['x', 'y', 'z'] as const) {
      const entries = this.axes[axis];
      for (let i = 0; i < entries.length; i++) {
        const a = entries[i];
        for (let j = i + 1; j < entries.length; j++) {
          const b = entries[j];
          if (a.max < b.min) break; // No overlap on this axis

          const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
          if (seenPairs.has(key)) continue;

          const colA = this.colliders.get(a.id);
          const colB = this.colliders.get(b.id);
          if (colA && colB && broadPhaseOverlap(colA, colB)) {
            pairs.push({ colliderA: a.id, colliderB: b.id });
            seenPairs.add(key);
          }
        }
      }
    }

    return pairs;
  }

  clear(): void {
    this.colliders.clear();
    this.axes = { x: [], y: [], z: [] };
    this.dirty = true;
  }
}

interface SAPEntry {
  id: string;
  min: number;
  max: number;
}

/** GJK Support function result */
interface SupportResult {
  point: Vec3;
  index: number;
}

/** GJK Simplex for EPA */
interface Simplex {
  points: SupportPoint[];
  count: number;
}

/** Support point with Minkowski difference info */
interface SupportPoint {
  a: Vec3;      // Point on shape A
  b: Vec3;      // Point on shape B
  minkowski: Vec3; // a - b
  indexA: number;
  indexB: number;
}

/** Convex shape interface for GJK */
export interface ConvexShape {
  /** Get support point in direction */
  getSupport(dir: Vec3): SupportResult;
  /** Get vertex by index */
  getVertex(index: number): Vec3;
  /** Get vertex count */
  getVertexCount(): number;
  /** Get center */
  getCenter(): Vec3;
}

/** Box shape for GJK/SAT */
export function createBoxShape(halfExtents: Vec3, transform: { position: Vec3; rotation: Quat }): ConvexShape {
  const vertices: Vec3[] = [
    { x: -halfExtents.x, y: -halfExtents.y, z: -halfExtents.z },
    { x: halfExtents.x, y: -halfExtents.y, z: -halfExtents.z },
    { x: halfExtents.x, y: halfExtents.y, z: -halfExtents.z },
    { x: -halfExtents.x, y: halfExtents.y, z: -halfExtents.z },
    { x: -halfExtents.x, y: -halfExtents.y, z: halfExtents.z },
    { x: halfExtents.x, y: -halfExtents.y, z: halfExtents.z },
    { x: halfExtents.x, y: halfExtents.y, z: halfExtents.z },
    { x: -halfExtents.x, y: halfExtents.y, z: halfExtents.z },
  ];

  const rotMat = mat3FromQuat(transform.rotation);

  return {
    getSupport(dir: Vec3) {
      // Transform direction to local space
      const localDir = { x: 0, y: 0, z: 0 };
      // Inverse rotation
      const invRot = { x: -transform.rotation.x, y: -transform.rotation.y, z: -transform.rotation.z, w: transform.rotation.w };
      const localDirRot = rotateVec3(dir, invRot);

      let maxDot = -Infinity;
      let maxIndex = 0;
      for (let i = 0; i < 8; i++) {
        const dot = localDirRot.x * vertices[i].x + localDirRot.y * vertices[i].y + localDirRot.z * vertices[i].z;
        if (dot > maxDot) {
          maxDot = dot;
          maxIndex = i;
        }
      }

      // Transform back to world
      const worldPoint = add(
        transform.position,
        rotateVec3(scaleVec3(vertices[maxIndex], { x: 1, y: 1, z: 1 }), transform.rotation)
      );
      return { point: worldPoint, index: maxIndex };
    },
    getVertex(index: number) {
      const v = vertices[index];
      return add(
        transform.position,
        rotateVec3(scaleVec3(v, { x: 1, y: 1, z: 1 }), transform.rotation)
      );
    },
    getVertexCount() { return 8; },
    getCenter() { return transform.position; },
  };
}

/** Sphere shape for GJK */
export function createSphereShape(radius: number, center: Vec3): ConvexShape {
  return {
    getSupport(dir: Vec3) {
      const n = normalize(dir);
      return {
        point: { x: center.x + n.x * radius, y: center.y + n.y * radius, z: center.z + n.z * radius },
        index: 0,
      };
    },
    getVertex() { return center; },
    getVertexCount() { return 1; },
    getCenter() { return center; },
  };
}

/** Capsule shape for GJK */
export function createCapsuleShape(radius: number, halfHeight: number, axis: 0 | 1 | 2, transform: { position: Vec3; rotation: Quat }): ConvexShape {
  const vertices: Vec3[] = [];
  // Build capsule vertices
  const axisVec: Vec3 = axis === 0 ? { x: 1, y: 0, z: 0 } : axis === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
  const capOffset = scale(axisVec, halfHeight);
  const rotMat = mat3FromQuat(transform.rotation);
  const worldAxis = rotateVec3(axisVec, transform.rotation);

  return {
    getSupport(dir: Vec3) {
      const localDir = rotateVec3(dir, { x: -transform.rotation.x, y: -transform.rotation.y, z: -transform.rotation.z, w: transform.rotation.w });
      let localPoint: Vec3;

      if (axis === 1) {
        // Y-axis capsule
        localPoint = { x: 0, y: localDir.y > 0 ? halfHeight : -halfHeight, z: 0 };
      } else if (axis === 0) {
        localPoint = { x: localDir.x > 0 ? halfHeight : -halfHeight, y: 0, z: 0 };
      } else {
        localPoint = { x: 0, y: 0, z: localDir.z > 0 ? halfHeight : -halfHeight };
      }

      // Add radius in direction perpendicular to axis
      const perp = normalize(sub(localDir, scale(axisVec, dot(localDir, axisVec))));
      if (length(perp) > 0) {
        localPoint = add(localPoint, scale(perp, radius));
      }

      const worldPoint = add(transform.position, rotateVec3(localPoint, transform.rotation));
      return { point: worldPoint, index: 0 };
    },
    getVertex() { return transform.position; },
    getVertexCount() { return 1; },
    getCenter() { return transform.position; },
  };
}

/** GJK Algorithm - returns simplex if intersecting, null if not */
export function gjk(shapeA: ConvexShape, shapeB: ConvexShape, maxIterations = 32): Simplex | null {
  // Initial direction: from B center to A center
  const centerA = shapeA.getCenter();
  const centerB = shapeB.getCenter();
  let dir = normalize(sub(centerA, centerB));
  if (length(dir) === 0) dir = { x: 1, y: 0, z: 0 };

  const simplex: Simplex = { points: [], count: 0 };

  // Get first support point
  const supA = shapeA.getSupport(dir);
  const supB = shapeB.getSupport({ x: -dir.x, y: -dir.y, z: -dir.z });
  const point = {
    a: supA.point,
    b: supB.point,
    minkowski: sub(supA.point, supB.point),
    indexA: supA.index,
    indexB: supB.index,
  };
  simplex.points.push(point);
  simplex.count = 1;

  // New direction towards origin
  dir = { x: -point.minkowski.x, y: -point.minkowski.y, z: -point.minkowski.z };

  for (let iter = 0; iter < maxIterations; iter++) {
    const supA = shapeA.getSupport(dir);
    const supB = shapeB.getSupport({ x: -dir.x, y: -dir.y, z: -dir.z });
    const newPoint = {
      a: supA.point,
      b: supB.point,
      minkowski: sub(supA.point, supB.point),
      indexA: supA.index,
      indexB: supB.index,
    };

    // Check if we're making progress towards origin
    if (dot(newPoint.minkowski, dir) <= 0) {
      return null; // No intersection
    }

    simplex.points.push(newPoint);
    simplex.count++;

    if (doSimplex(simplex, dir)) {
      return simplex; // Intersection found
    }
  }

  return simplex; // Return simplex for EPA
}

/** Process simplex for GJK */
function doSimplex(simplex: Simplex, dir: Vec3): boolean {
  const points = simplex.points;
  const count = simplex.count;

  if (count === 2) {
    return lineSimplex(points, dir);
  } else if (count === 3) {
    return triangleSimplex(points, dir);
  } else if (count === 4) {
    return tetrahedronSimplex(points, dir);
  }
  return false;
}

/** Line simplex (2 points) */
function lineSimplex(points: SupportPoint[], dir: Vec3): boolean {
  const a = points[1].minkowski;
  const b = points[0].minkowski;
  const ab = sub(b, a);
  const ao = { x: -a.x, y: -a.y, z: -a.z };

  if (dot(ab, ao) > 0) {
    // Origin in AB region
    dir.x = cross(cross(ab, ao), ab).x;
    dir.y = cross(cross(ab, ao), ab).y;
    dir.z = cross(cross(ab, ao), ab).z;
  } else {
    // Origin in A region
    points[0] = points[1];
    points.length = 1;
    dir.x = ao.x;
    dir.y = ao.y;
    dir.z = ao.z;
  }
  return false;
}

/** Triangle simplex (3 points) */
function triangleSimplex(points: SupportPoint[], dir: Vec3): boolean {
  const a = points[2].minkowski;
  const b = points[1].minkowski;
  const c = points[0].minkowski;

  const ab = sub(b, a);
  const ac = sub(c, a);
  const ao = { x: -a.x, y: -a.y, z: -a.z };

  const abc = cross(ab, ac);

  // Test AB perpendicular
  const abp = cross(abc, ab);
  if (dot(abp, ao) > 0) {
    // Origin in AB region
    points[0] = points[2];
    points[1] = points[1];
    points.length = 2;
    dir.x = cross(cross(ab, ao), ab).x;
    dir.y = cross(cross(ab, ao), ab).y;
    dir.z = cross(cross(ab, ao), ab).z;
    return false;
  }

  // Test AC perpendicular
  const acp = cross(ac, abc);
  if (dot(acp, ao) > 0) {
    // Origin in AC region
    points[0] = points[2];
    points[1] = points[0];
    points.length = 2;
    dir.x = cross(cross(ac, ao), ac).x;
    dir.y = cross(cross(ac, ao), ac).y;
    dir.z = cross(cross(ac, ao), ac).z;
    return false;
  }

  // Test ABC region
  if (dot(abc, ao) > 0) {
    // Origin in front of triangle
    dir.x = abc.x;
    dir.y = abc.y;
    dir.z = abc.z;
  } else {
    // Origin behind triangle - swap winding
    [points[0], points[1]] = [points[1], points[0]];
    dir.x = -abc.x;
    dir.y = -abc.y;
    dir.z = -abc.z;
  }
  return false;
}

/** Tetrahedron simplex (4 points) */
function tetrahedronSimplex(points: SupportPoint[], dir: Vec3): boolean {
  const a = points[3].minkowski;
  const b = points[2].minkowski;
  const c = points[1].minkowski;
  const d = points[0].minkowski;

  const ao = { x: -a.x, y: -a.y, z: -a.z };
  const ab = sub(b, a);
  const ac = sub(c, a);
  const ad = sub(d, a);

  const abc = cross(ab, ac);
  const acd = cross(ac, ad);
  const adb = cross(ad, ab);

  // Test ABC
  if (dot(abc, ao) > 0) {
    points[0] = points[3];
    points[1] = points[2];
    points[2] = points[1];
    points.length = 3;
    return triangleSimplex(points, dir);
  }

  // Test ACD
  if (dot(acd, ao) > 0) {
    points[0] = points[3];
    points[1] = points[1];
    points[2] = points[2];
    points.length = 3;
    return triangleSimplex(points, dir);
  }

  // Test ADB
  if (dot(adb, ao) > 0) {
    points[0] = points[3];
    points[1] = points[2];
    points[2] = points[0];
    points.length = 3;
    return triangleSimplex(points, dir);
  }

  // Inside tetrahedron - intersection!
  return true;
}

/** EPA - Expanding Polytope Algorithm to find penetration depth */
export function epa(shapeA: ConvexShape, shapeB: ConvexShape, simplex: Simplex): { normal: Vec3; depth: number; pointA: Vec3; pointB: Vec3 } | null {
  const faces: EPAFace[] = [];

  // Build initial faces from simplex
  const p = simplex.points;
  if (p.length < 4) return null;

  // Create faces of tetrahedron (with correct winding)
  addFace(faces, p[0], p[1], p[2], p[3]);
  addFace(faces, p[0], p[2], p[3], p[1]);
  addFace(faces, p[0], p[3], p[1], p[2]);
  addFace(faces, p[1], p[3], p[2], p[0]);

  for (let iter = 0; iter < 64; iter++) {
    // Find face closest to origin
    let minDist = Infinity;
    let minFaceIndex = -1;

    for (let i = 0; i < faces.length; i++) {
      if (!faces[i].valid) continue;
      const dist = dot(faces[i].normal, faces[i].a.minkowski);
      if (dist < minDist) {
        minDist = dist;
        minFaceIndex = i;
      }
    }

    if (minFaceIndex === -1) return null;

    const face = faces[minFaceIndex];
    const searchDir = face.normal;

    // Get new support point
    const supA = shapeA.getSupport(searchDir);
    const supB = shapeB.getSupport({ x: -searchDir.x, y: -searchDir.y, z: -searchDir.z });
    const newPoint: SupportPoint = {
      a: supA.point,
      b: supB.point,
      minkowski: sub(supA.point, supB.point),
      indexA: supA.index,
      indexB: supB.index,
    };

    // Check if we're done
    const newDist = dot(searchDir, newPoint.minkowski);
    if (newDist - minDist < 0.001) {
      // Converged
      const contactA = face.a.a; // Approximate
      const contactB = face.a.b;
      return {
        normal: { ...face.normal },
        depth: minDist,
        pointA: contactA,
        pointB: contactB,
      };
    }

    // Find horizon edges
    const horizon: [SupportPoint, SupportPoint][] = [];
    markFaces(faces, minFaceIndex, newPoint, horizon);

    if (horizon.length === 0) return null;

    // Create new faces from horizon
    face.valid = false;
    for (const [a, b] of horizon) {
      addFace(faces, a, b, newPoint, face.a);
    }
  }

  return null;
}

interface EPAFace {
  a: SupportPoint;
  b: SupportPoint;
  c: SupportPoint;
  normal: Vec3;
  valid: boolean;
}

function addFace(faces: EPAFace[], a: SupportPoint, b: SupportPoint, c: SupportPoint, opposite: SupportPoint) {
  const ab = sub(b.minkowski, a.minkowski);
  const ac = sub(c.minkowski, a.minkowski);
  const normal = normalize(cross(ab, ac));

  // Ensure normal points outward (away from opposite point)
  const ao = sub(opposite.minkowski, a.minkowski);
  if (dot(normal, ao) > 0) {
    // Flip winding
    [b, c] = [c, b];
    normal.x = -normal.x;
    normal.y = -normal.y;
    normal.z = -normal.z;
  }

  faces.push({ a, b, c, normal, valid: true });
}

function markFaces(faces: EPAFace[], startIndex: number, point: SupportPoint, horizon: [SupportPoint, SupportPoint][]) {
  const stack = [startIndex];
  const visited = new Set<number>();

  while (stack.length > 0) {
    const idx = stack.pop()!;
    if (visited.has(idx)) continue;
    visited.add(idx);

    const face = faces[idx];
    if (!face.valid) continue;

    const dist = dot(face.normal, point.minkowski);
    if (dist > 0) {
      // Face is visible from point - part of horizon
      face.valid = false;

      // Find adjacent faces (simplified - share two vertices)
      // In production, use proper half-edge structure
      for (let i = 0; i < faces.length; i++) {
        if (i === idx || !faces[i].valid) continue;
        if (shareEdge(face, faces[i])) {
          stack.push(i);
        }
      }
    } else {
      // Face is not visible - edge is on horizon
      addHorizonEdges(face, point, horizon);
    }
  }
}

function shareEdge(f1: EPAFace, f2: EPAFace): boolean {
  const verts1 = [f1.a, f1.b, f1.c];
  const verts2 = [f2.a, f2.b, f2.c];
  let shared = 0;
  for (const v1 of verts1) {
    for (const v2 of verts2) {
      if (v1.indexA === v2.indexA && v1.indexB === v2.indexB) shared++;
    }
  }
  return shared === 2;
}

function addHorizonEdges(face: EPAFace, point: SupportPoint, horizon: [SupportPoint, SupportPoint][]) {
  const edges = [
    [face.a, face.b],
    [face.b, face.c],
    [face.c, face.a],
  ];

  for (const [a, b] of edges) {
    // Check if reverse edge already exists
    let found = false;
    for (let i = 0; i < horizon.length; i++) {
      if (horizon[i][0].indexA === b.indexA && horizon[i][0].indexB === b.indexB &&
          horizon[i][1].indexA === a.indexA && horizon[i][1].indexB === a.indexB) {
        horizon.splice(i, 1);
        found = true;
        break;
      }
    }
    if (!found) {
      horizon.push([a, b]);
    }
  }
}

/** SAT for box-box collision */
export function satBoxBox(
  halfA: Vec3, rotA: Quat, posA: Vec3,
  halfB: Vec3, rotB: Quat, posB: Vec3
): { colliding: boolean; normal: Vec3; depth: number; pointA: Vec3; pointB: Vec3 } | null {
  const axes: Vec3[] = [];

  // Get world axes for both boxes
  const rotMatA = mat3FromQuat(rotA);
  const rotMatB = mat3FromQuat(rotB);

  // A's axes
  axes.push(mat3MulVec3(rotMatA, { x: 1, y: 0, z: 0 }));
  axes.push(mat3MulVec3(rotMatA, { x: 0, y: 1, z: 0 }));
  axes.push(mat3MulVec3(rotMatA, { x: 0, y: 0, z: 1 }));

  // B's axes
  axes.push(mat3MulVec3(rotMatB, { x: 1, y: 0, z: 0 }));
  axes.push(mat3MulVec3(rotMatB, { x: 0, y: 1, z: 0 }));
  axes.push(mat3MulVec3(rotMatB, { x: 0, y: 0, z: 1 }));

  // Cross products of edges (9 axes)
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const axisA = mat3MulVec3(rotMatA, i === 0 ? { x: 1, y: 0, z: 0 } : i === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 });
      const axisB = mat3MulVec3(rotMatB, j === 0 ? { x: 1, y: 0, z: 0 } : j === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 });
      const crossProd = cross(axisA, axisB);
      const len = length(crossProd);
      if (len > 1e-6) {
        axes.push({ x: crossProd.x / len, y: crossProd.y / len, z: crossProd.z / len });
      }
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

    if (maxA < minB || maxB < minA) {
      return null; // Separating axis found
    }

    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }

  // Ensure normal points from A to B
  if (dot(bestAxis, centerDiff) < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y, z: -bestAxis.z };
  }

  // Compute contact points (simplified - use face centers)
  const contactA = projectPointOnBox(posA, rotA, halfA, posB);
  const contactB = projectPointOnBox(posB, rotB, halfB, posA);

  return {
    colliding: true,
    normal: bestAxis,
    depth: minOverlap,
    pointA: contactA,
    pointB: contactB,
  };
}

/** Project box onto axis */
function projectBox(half: Vec3, rot: Mat3, axis: Vec3): number {
  const ax = Math.abs(dot(axis, mat3MulVec3(rot, { x: 1, y: 0, z: 0 }))) * half.x;
  const ay = Math.abs(dot(axis, mat3MulVec3(rot, { x: 0, y: 1, z: 0 }))) * half.y;
  const az = Math.abs(dot(axis, mat3MulVec3(rot, { x: 0, y: 0, z: 1 }))) * half.z;
  return ax + ay + az;
}

/** Project point onto box surface */
function projectPointOnBox(boxPos: Vec3, boxRot: Quat, half: Vec3, point: Vec3): Vec3 {
  const local = rotateVec3(sub(point, boxPos), { x: -boxRot.x, y: -boxRot.y, z: -boxRot.z, w: boxRot.w });
  const clamped = {
    x: Math.max(-half.x, Math.min(half.x, local.x)),
    y: Math.max(-half.y, Math.min(half.y, local.y)),
    z: Math.max(-half.z, Math.min(half.z, local.z)),
  };
  return add(boxPos, rotateVec3(clamped, boxRot));
}

/** Narrow phase collision detection */
export function narrowPhase(
  colliderA: Collider,
  colliderB: Collider,
  transformA: { position: Vec3; rotation: Quat; scale: Vec3 },
  transformB: { position: Vec3; rotation: Quat; scale: Vec3 }
): CollisionResult | null {
  // Quick broad phase check
  if (!broadPhaseOverlap(colliderA, colliderB)) return null;

  // Dispatch based on collider types
  const typeA = colliderA.type;
  const typeB = colliderB.type;

  // Sphere-sphere
  if (typeA === 'sphere' && typeB === 'sphere') {
    return sphereSphere(colliderA as any, colliderB as any, transformA, transformB);
  }

  // Sphere-box / Box-sphere
  if ((typeA === 'sphere' && typeB === 'box') || (typeA === 'box' && typeB === 'sphere')) {
    const sphere = typeA === 'sphere' ? colliderA : colliderB;
    const box = typeA === 'box' ? colliderA : colliderB;
    const sphereTransform = typeA === 'sphere' ? transformA : transformB;
    const boxTransform = typeA === 'box' ? transformA : transformB;
    const result = sphereBox(sphere as any, box as any, sphereTransform, boxTransform);
    if (result && typeA === 'box') {
      // Swap contacts
      return {
        ...result,
        contacts: result.contacts.map(c => ({
          ...c,
          pointA: c.pointB,
          pointB: c.pointA,
          normal: { x: -c.normal.x, y: -c.normal.y, z: -c.normal.z },
        })),
      };
    }
    return result;
  }

  // Box-box (use SAT)
  if (typeA === 'box' && typeB === 'box') {
    return boxBox(colliderA as any, colliderB as any, transformA, transformB);
  }

  // Capsule-capsule / capsule-sphere / capsule-box (use GJK)
  if (typeA === 'capsule' || typeB === 'capsule' || typeA === 'convexHull' || typeB === 'convexHull') {
    return gjkCollision(colliderA, colliderB, transformA, transformB);
  }

  // Plane collisions
  if (typeA === 'plane' || typeB === 'plane') {
    return planeCollision(colliderA, colliderB, transformA, transformB);
  }

  // Default: GJK for convex shapes
  if (isConvex(typeA) && isConvex(typeB)) {
    return gjkCollision(colliderA, colliderB, transformA, transformB);
  }

  return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
}

/** Sphere-sphere collision */
function sphereSphere(
  a: Collider, b: Collider,
  ta: { position: Vec3 }, tb: { position: Vec3 }
): CollisionResult {
  const centerA = ta.position;
  const centerB = tb.position;
  const dx = centerB.x - centerA.x;
  const dy = centerB.y - centerA.y;
  const bodyAId = a.bodyId;
  const bodyBId = b.bodyId;
  const dz = centerB.z - centerA.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  const radiusSum = a.radius! + b.radius!;

  if (distSq >= radiusSum * radiusSum) {
    return { colliderA: a.id, colliderB: b.id, contacts: [], colliding: false };
  }

  const dist = Math.sqrt(distSq);
  const normal = dist > 0 ? { x: dx / dist, y: dy / dist, z: dz / dist } : { x: 1, y: 0, z: 0 };
  const depth = radiusSum - dist;

  const pointA = { x: centerA.x + normal.x * a.radius!, y: centerA.y + normal.y * a.radius!, z: centerA.z + normal.z * a.radius! };
  const pointB = { x: centerB.x - normal.x * b.radius!, y: centerB.y - normal.y * b.radius!, z: centerB.z - normal.z * b.radius! };

  return {
    colliderA: a.id,
    colliderB: b.id,
    contacts: [{
      pointA,
      pointB,
      normal,
      depth,
      featureId: 0,
      bodyA: a.bodyId,
      bodyB: b.bodyId,
    }],
    colliding: true,
  };
}

/** Sphere-box collision */
function sphereBox(
  sphere: Collider,
  box: Collider,
  sphereTransform: { position: Vec3; rotation: Quat },
  boxTransform: { position: Vec3; rotation: Quat }
): CollisionResult {
  // Transform sphere center to box local space
  const localSphere = rotateVec3(
    sub(sphereTransform.position, boxTransform.position),
    { x: -boxTransform.rotation.x, y: -boxTransform.rotation.y, z: -boxTransform.rotation.z, w: boxTransform.rotation.w }
  );

  // Clamp to box extents
  const closest = {
    x: Math.max(-box.halfExtents!.x, Math.min(box.halfExtents!.x, localSphere.x)),
    y: Math.max(-box.halfExtents!.y, Math.min(box.halfExtents!.y, localSphere.y)),
    z: Math.max(-box.halfExtents!.z, Math.min(box.halfExtents!.z, localSphere.z)),
  };

  // Check distance
  const dx = localSphere.x - closest.x;
  const dy = localSphere.y - closest.y;
  const dz = localSphere.z - closest.z;
  const distSq = dx * dx + dy * dy + dz * dz;

  if (distSq >= sphere.radius! * sphere.radius!) {
    return { colliderA: sphere.id, colliderB: box.id, contacts: [], colliding: false };
  }

  const dist = Math.sqrt(distSq);
  let normal: Vec3;
  let depth: number;
  let pointA: Vec3;
  let pointB: Vec3;

  if (dist > 0) {
    const localNormal = { x: dx / dist, y: dy / dist, z: dz / dist };
    normal = rotateVec3(localNormal, boxTransform.rotation);
    depth = sphere.radius! - dist;
    pointA = {
      x: sphereTransform.position.x - normal.x * sphere.radius!,
      y: sphereTransform.position.y - normal.y * sphere.radius!,
      z: sphereTransform.position.z - normal.z * sphere.radius!,
    };
    pointB = add(boxTransform.position, rotateVec3(closest, boxTransform.rotation));
  } else {
    // Sphere center inside box - find closest face
    const absX = Math.abs(localSphere.x);
    const absY = Math.abs(localSphere.y);
    const absZ = Math.abs(localSphere.z);

    if (box.halfExtents!.x - absX <= box.halfExtents!.y - absY && box.halfExtents!.x - absX <= box.halfExtents!.z - absZ) {
      normal = rotateVec3({ x: localSphere.x > 0 ? 1 : -1, y: 0, z: 0 }, boxTransform.rotation);
      depth = sphere.radius! + box.halfExtents!.x - absX;
      pointB = add(boxTransform.position, rotateVec3({ x: localSphere.x > 0 ? box.halfExtents!.x : -box.halfExtents!.x, y: localSphere.y, z: localSphere.z }, boxTransform.rotation));
    } else if (box.halfExtents!.y - absY <= box.halfExtents!.z - absZ) {
      normal = rotateVec3({ x: 0, y: localSphere.y > 0 ? 1 : -1, z: 0 }, boxTransform.rotation);
      depth = sphere.radius! + box.halfExtents!.y - absY;
      pointB = add(boxTransform.position, rotateVec3({ x: localSphere.x, y: localSphere.y > 0 ? box.halfExtents!.y : -box.halfExtents!.y, z: localSphere.z }, boxTransform.rotation));
    } else {
      normal = rotateVec3({ x: 0, y: 0, z: localSphere.z > 0 ? 1 : -1 }, boxTransform.rotation);
      depth = sphere.radius! + box.halfExtents!.z - absZ;
      pointB = add(boxTransform.position, rotateVec3({ x: localSphere.x, y: localSphere.y, z: localSphere.z > 0 ? box.halfExtents!.z : -box.halfExtents!.z }, boxTransform.rotation));
    }
    pointA = {
      x: sphereTransform.position.x - normal.x * sphere.radius!,
      y: sphereTransform.position.y - normal.y * sphere.radius!,
      z: sphereTransform.position.z - normal.z * sphere.radius!,
    };
  }

  return {
    colliderA: sphere.id,
    colliderB: box.id,
    contacts: [{ pointA, pointB, normal, depth, featureId: 0, bodyA: sphere.bodyId, bodyB: box.bodyId }],
    colliding: true,
  };
}

/** Box-box collision using SAT */
function boxBox(
  a: Collider,
  b: Collider,
  ta: { position: Vec3; rotation: Quat },
  tb: { position: Vec3; rotation: Quat }
): CollisionResult {
  const result = satBoxBox(a.halfExtents!, ta.rotation, ta.position, b.halfExtents!, tb.rotation, tb.position);
  if (!result) {
    return { colliderA: a.id, colliderB: b.id, contacts: [], colliding: false };
  }
  return {
    colliderA: a.id,
    colliderB: b.id,
    contacts: [{
      pointA: result.pointA,
      pointB: result.pointB,
      normal: result.normal,
      depth: result.depth,
      featureId: 0,
      bodyA: a.bodyId,
      bodyB: b.bodyId,
    }],
    colliding: true,
  };
}

/** GJK-based collision for convex shapes */
function gjkCollision(
  colliderA: Collider,
  colliderB: Collider,
  transformA: { position: Vec3; rotation: Quat; scale: Vec3 },
  transformB: { position: Vec3; rotation: Quat; scale: Vec3 }
): CollisionResult {
  const shapeA = colliderToConvexShape(colliderA, transformA);
  const shapeB = colliderToConvexShape(colliderB, transformB);

  if (!shapeA || !shapeB) {
    return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
  }

  const simplex = gjk(shapeA, shapeB);
  if (!simplex) {
    return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
  }

  const epaResult = epa(shapeA, shapeB, simplex);
  if (!epaResult) {
    return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
  }

  return {
    colliderA: colliderA.id,
    colliderB: colliderB.id,
    contacts: [{
      pointA: epaResult.pointA,
      pointB: epaResult.pointB,
      normal: epaResult.normal,
      depth: epaResult.depth,
      featureId: 0,
      bodyA: colliderA.bodyId,
      bodyB: colliderB.bodyId,
    }],
    colliding: true,
  };
}

/** Convert collider to convex shape for GJK */
function colliderToConvexShape(
  collider: Collider,
  transform: { position: Vec3; rotation: Quat; scale: Vec3 }
): ConvexShape | null {
  const worldTransform = {
    position: transform.position,
    rotation: transform.rotation,
  };

  switch (collider.type) {
    case 'sphere':
      return createSphereShape(collider.radius!, transform.position);
    case 'box':
      return createBoxShape(collider.halfExtents!, worldTransform);
    case 'capsule':
      return createCapsuleShape(collider.radius!, collider.halfHeight!, collider.axis!, worldTransform);
    case 'convexHull':
      // Simplified - treat as box for now
      return createBoxShape(
        { x: 1, y: 1, z: 1 },
        worldTransform
      );
    default:
      return null;
  }
}

/** Plane collision */
function planeCollision(
  colliderA: Collider,
  colliderB: Collider,
  transformA: { position: Vec3; rotation: Quat },
  transformB: { position: Vec3; rotation: Quat }
): CollisionResult {
  const plane = colliderA.type === 'plane' ? colliderA : colliderB;
  const other = colliderA.type === 'plane' ? colliderB : colliderA;
  const planeTransform = colliderA.type === 'plane' ? transformA : transformB;
  const otherTransform = colliderA.type === 'plane' ? transformB : transformA;

  // Transform plane to world - plane colliders have normal/distance in their data
  const worldNormal = rotateVec3(plane.normal!, planeTransform.rotation);
  const worldDistance = plane.distance! + dot(worldNormal, planeTransform.position);

  // For simplicity, check other's center against plane
  const otherCenter = otherTransform.position;
  const dist = dot(worldNormal, otherCenter) - worldDistance;

  if (dist > getShapeRadius(other)) {
    return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
  }

  const normal = colliderA.type === 'plane' ? worldNormal : { x: -worldNormal.x, y: -worldNormal.y, z: -worldNormal.z };
  const depth = getShapeRadius(other) - dist;
  const pointA = { x: otherCenter.x - normal.x * getShapeRadius(other), y: otherCenter.y - normal.y * getShapeRadius(other), z: otherCenter.z - normal.z * getShapeRadius(other) };
  const pointB = { x: otherCenter.x + normal.x * dist, y: otherCenter.y + normal.y * dist, z: otherCenter.z + normal.z * dist };

  return {
    colliderA: colliderA.id,
    colliderB: colliderB.id,
    contacts: [{ pointA, pointB, normal, depth, featureId: 0, bodyA: colliderA.bodyId, bodyB: colliderB.bodyId }],
    colliding: true,
  };
}

function getShapeRadius(collider: Collider): number {
  switch (collider.type) {
    case 'sphere': return collider.radius ?? 1;
    case 'box': return Math.sqrt((collider.halfExtents?.x ?? 1) ** 2 + (collider.halfExtents?.y ?? 1) ** 2 + (collider.halfExtents?.z ?? 1) ** 2);
    case 'capsule': return (collider.radius ?? 1) + (collider.halfHeight ?? 1);
    default: return 1;
  }
}

function isConvex(type: string): boolean {
  return ['sphere', 'box', 'capsule', 'convexHull'].includes(type);
}

/** Scale vector (utility) */
function scaleVec3(v: Vec3, s: Vec3): Vec3 {
  return { x: v.x * s.x, y: v.y * s.y, z: v.z * s.z };
}

/** Re-export vector math */
export {
  Vec3, Quat, Mat3,
  dot, cross, length, normalize, sub, add, scale, mul, distanceSq,
  mat3FromQuat, mat3MulVec3, rotateVec3,
} from './vector3.js';
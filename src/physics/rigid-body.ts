/**
 * Rigid Body component for Omniverse Chronicles physics engine.
 * Mass, velocity, angular velocity, forces, torque, inertia tensor.
 * Immutable operations for deterministic fixed-timestep simulation.
 */

import { Vec3, Quat, Mat3, mat3Identity, mat3FromQuat, mat3Mul, mat3MulVec3, mat3Inverse, mat3Transpose, cross, normalizeQuat } from './vector3.js';
import { ComponentSchema } from '../core/ecs/component.js';

export interface RigidBody {
  /** Unique body ID */
  id: string;
  /** Entity ID this body belongs to */
  entityId: string;
  /** World-space position of the center of mass */
  position: Vec3;
  /** World-space rotation (quaternion) */
  rotation: Quat;
  /** Mass in kg (0 = static/infinite mass) */
  mass: number;
  /** Inverse mass (1/mass, 0 for static) */
  invMass: number;
  /** Linear velocity in world space (units/second) */
  linearVelocity: Vec3;
  /** Angular velocity in world space (radians/second) */
  angularVelocity: Vec3;
  /** Accumulated force this frame */
  force: Vec3;
  /** Accumulated torque this frame */
  torque: Vec3;
  /** Inertia tensor in local space (3x3 matrix) */
  localInertia: Mat3;
  /** Inverse inertia tensor in local space */
  localInvInertia: Mat3;
  /** Inertia tensor in world space (recomputed each frame) */
  worldInertia: Mat3;
  /** Inverse inertia tensor in world space */
  worldInvInertia: Mat3;
  /** Linear damping factor (0-1) */
  linearDamping: number;
  /** Angular damping factor (0-1) */
  angularDamping: number;
  /** Gravity scale multiplier */
  gravityScale: number;
  /** Whether body is kinematic (moved manually, not by forces) */
  kinematic: boolean;
  /** Whether body can sleep */
  allowSleep: boolean;
  /** Sleep threshold for linear velocity */
  sleepLinearThreshold: number;
  /** Sleep threshold for angular velocity */
  sleepAngularThreshold: number;
  /** Time since last significant movement */
  sleepTimer: number;
  /** Whether body is currently sleeping */
  sleeping: boolean;
  /** Whether body is static (infinite mass) */
  isStatic: boolean;
  /** Whether body is kinematic (alias for kinematic) */
  isKinematic: boolean;
  /** Whether body is sleeping (alias for sleeping) */
  isSleeping: boolean;
  /** Collision layers this body belongs to */
  collisionLayers: number;
  /** Collision layers this body collides with */
  collisionMask: number;
  /** Restitution (bounciness) 0-1 */
  restitution: number;
  /** Friction coefficient 0-1 */
  friction: number;
  /** Rolling friction coefficient */
  rollingFriction: number;
  /** CCD (Continuous Collision Detection) enabled */
  ccdEnabled: boolean;
  /** CCD motion threshold */
  ccdMotionThreshold: number;
  /** CCD swept sphere radius */
  ccdSweptSphereRadius: number;
  /** Inverse inertia tensor in world space (alias for worldInvInertia) */
  invInertiaWorld: Mat3;
  /** Physics material */
  material?: { friction: number; restitution: number };
}

/** Rigid body configuration for creation */
export interface RigidBodyConfig {
  entityId: string;
  /** Initial world-space position (defaults to origin) */
  position?: Vec3;
  /** Initial world-space rotation (defaults to identity) */
  rotation?: Quat;
  mass?: number;
  linearVelocity?: Vec3;
  angularVelocity?: Vec3;
  linearDamping?: number;
  angularDamping?: number;
  gravityScale?: number;
  kinematic?: boolean;
  allowSleep?: boolean;
  collisionLayers?: number;
  collisionMask?: number;
  restitution?: number;
  friction?: number;
  rollingFriction?: number;
  ccdEnabled?: boolean;
  ccdMotionThreshold?: number;
  ccdSweptSphereRadius?: number;
  /** Shape for inertia tensor computation */
  shape?: ColliderShape;
}

/** Collider shapes for inertia computation */
export type ColliderShape =
  | { type: 'sphere'; radius: number }
  | { type: 'box'; halfExtents: Vec3 }
  | { type: 'capsule'; radius: number; height: number }
  | { type: 'cylinder'; radius: number; height: number }
  | { type: 'convexHull'; points: Vec3[] }
  | { type: 'compound'; shapes: ColliderShape[]; offsets: Vec3[]; rotations: Quat[] };

/** Default rigid body config */
const DEFAULT_CONFIG: Required<Omit<RigidBodyConfig, 'entityId' | 'shape'>> = {
  mass: 1,
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  linearVelocity: { x: 0, y: 0, z: 0 },
  angularVelocity: { x: 0, y: 0, z: 0 },
  linearDamping: 0.01,
  angularDamping: 0.01,
  gravityScale: 1,
  kinematic: false,
  allowSleep: true,
  collisionLayers: 0xFFFFFFFF,
  collisionMask: 0xFFFFFFFF,
  restitution: 0,
  friction: 0.5,
  rollingFriction: 0,
  ccdEnabled: false,
  ccdMotionThreshold: 0,
  ccdSweptSphereRadius: 0,
};

/** Create a new rigid body */
export function createRigidBody(config: RigidBodyConfig): RigidBody {
  const c = { ...DEFAULT_CONFIG, ...config };
  const mass = c.kinematic ? 0 : Math.max(0, c.mass);
  const invMass = mass > 0 ? 1 / mass : 0;

  const position = c.position ?? { x: 0, y: 0, z: 0 };
  const rotation = c.rotation ?? { x: 0, y: 0, z: 0, w: 1 };

  // Compute inertia tensor from shape
  let localInertia = mat3Identity();
  let localInvInertia = mat3Identity();

  if (config.shape && mass > 0) {
    localInertia = computeInertiaTensor(config.shape, mass);
    localInvInertia = mat3Inverse(localInertia);
  }

  return {
    id: `body_${config.entityId}`,
    entityId: config.entityId,
    mass,
    invMass,
    position: { ...position },
    rotation: { ...rotation },
    linearVelocity: { ...c.linearVelocity },
    angularVelocity: { ...c.angularVelocity },
    force: { x: 0, y: 0, z: 0 },
    torque: { x: 0, y: 0, z: 0 },
    localInertia,
    localInvInertia,
    worldInertia: mat3Identity(),
    worldInvInertia: mat3Identity(),
    invInertiaWorld: mat3Identity(),
    linearDamping: c.linearDamping,
    angularDamping: c.angularDamping,
    gravityScale: c.gravityScale,
    kinematic: c.kinematic,
    isKinematic: c.kinematic,
    allowSleep: c.allowSleep,
    sleepLinearThreshold: 0.01,
    sleepAngularThreshold: 0.01,
    sleepTimer: 0,
    sleeping: false,
    isSleeping: false,
    isStatic: mass === 0,
    collisionLayers: c.collisionLayers,
    collisionMask: c.collisionMask,
    restitution: c.restitution,
    friction: c.friction,
    rollingFriction: c.rollingFriction,
    ccdEnabled: c.ccdEnabled,
    ccdMotionThreshold: c.ccdMotionThreshold,
    ccdSweptSphereRadius: c.ccdSweptSphereRadius,
    material: { friction: c.friction, restitution: c.restitution },
  };
}

/** Compute inertia tensor for common shapes */
export function computeInertiaTensor(shape: ColliderShape, mass: number): Mat3 {
  switch (shape.type) {
    case 'sphere': {
      const r = shape.radius;
      const i = 0.4 * mass * r * r;
      return { m: [i, 0, 0, 0, i, 0, 0, 0, i] };
    }
    case 'box': {
      const { x, y, z } = shape.halfExtents;
      const ix = (1/3) * mass * (y*y + z*z);
      const iy = (1/3) * mass * (x*x + z*z);
      const iz = (1/3) * mass * (x*x + y*y);
      return { m: [ix, 0, 0, 0, iy, 0, 0, 0, iz] };
    }
    case 'capsule': {
      const r = shape.radius;
      const h = shape.height;
      const ix = mass * (0.4 * r * r + 0.08333 * h * h);
      const iy = mass * (0.4 * r * r + 0.08333 * h * h);
      const iz = mass * 0.4 * r * r;
      return { m: [ix, 0, 0, 0, iy, 0, 0, 0, iz] };
    }
    case 'cylinder': {
      const r = shape.radius;
      const h = shape.height;
      const ix = mass * (0.25 * r * r + (1/12) * h * h);
      const iy = mass * (0.25 * r * r + (1/12) * h * h);
      const iz = mass * 0.5 * r * r;
      return { m: [ix, 0, 0, 0, iy, 0, 0, 0, iz] };
    }
    case 'convexHull': {
      // Approximate as box for convex hull
      return computeInertiaTensor(approximateHullAsBox(shape.points, mass), mass);
    }
    case 'compound': {
      return computeCompoundInertia(shape, mass);
    }
  }
}

/** Approximate convex hull as bounding box */
function approximateHullAsBox(points: Vec3[], mass: number): { type: 'box'; halfExtents: Vec3 } {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  return {
    type: 'box',
    halfExtents: {
      x: (maxX - minX) * 0.5,
      y: (maxY - minY) * 0.5,
      z: (maxZ - minZ) * 0.5,
    }
  };
}

/** Compute compound shape inertia using parallel axis theorem */
function computeCompoundInertia(shape: Extract<ColliderShape, { type: 'compound' }>, totalMass: number): Mat3 {
  // Distribute mass proportionally by volume (simplified)
  const count = shape.shapes.length;
  const massPerShape = totalMass / count;
  let totalInertia = mat3Identity();

  for (let i = 0; i < count; i++) {
    const childInertia = computeInertiaTensor(shape.shapes[i], massPerShape);
    const offset = shape.offsets[i] || { x: 0, y: 0, z: 0 };
    const rotation = shape.rotations[i] || { x: 0, y: 0, z: 0, w: 1 };

    // Rotate inertia to world space
    const rotMat = mat3FromQuat(rotation);
    const rotatedInertia = mat3Mul(mat3Mul(rotMat, childInertia), mat3Transpose(rotMat));

    // Parallel axis theorem: I = I_cm + m * (d^2 * E - d ⊗ d)
    const d2 = offset.x * offset.x + offset.y * offset.y + offset.z * offset.z;
    const parallelAxis: Mat3 = {
      m: [
        massPerShape * (d2 - offset.x * offset.x), -massPerShape * offset.x * offset.y, -massPerShape * offset.x * offset.z,
        -massPerShape * offset.y * offset.x, massPerShape * (d2 - offset.y * offset.y), -massPerShape * offset.y * offset.z,
        -massPerShape * offset.z * offset.x, -massPerShape * offset.z * offset.y, massPerShape * (d2 - offset.z * offset.z)
      ]
    };

    // Add to total
    totalInertia = {
      m: rotatedInertia.m.map((v, i) => v + parallelAxis.m[i]) as Mat3['m']
    };
  }

  return totalInertia;
}

/** Apply force at center of mass (immutable) */
export function applyForce(body: RigidBody, force: Vec3): RigidBody {
  if (body.kinematic || body.sleeping) return body;
  return {
    ...body,
    force: { x: body.force.x + force.x, y: body.force.y + force.y, z: body.force.z + force.z },
  };
}

/** Apply force at world point (immutable) - generates torque */
export function applyForceAtPoint(body: RigidBody, force: Vec3, worldPoint: Vec3, com: Vec3): RigidBody {
  if (body.kinematic || body.sleeping) return body;
  const r = { x: worldPoint.x - com.x, y: worldPoint.y - com.y, z: worldPoint.z - com.z };
  const torque = cross(r, force);
  return {
    ...body,
    force: { x: body.force.x + force.x, y: body.force.y + force.y, z: body.force.z + force.z },
    torque: { x: body.torque.x + torque.x, y: body.torque.y + torque.y, z: body.torque.z + torque.z },
  };
}

/** Apply torque directly (immutable) */
export function applyTorque(body: RigidBody, torque: Vec3): RigidBody {
  if (body.kinematic || body.sleeping) return body;
  return {
    ...body,
    torque: { x: body.torque.x + torque.x, y: body.torque.y + torque.y, z: body.torque.z + torque.z },
  };
}

/** Apply impulse at center of mass (immutable) */
export function applyImpulse(body: RigidBody, impulse: Vec3): RigidBody {
  if (body.kinematic || body.sleeping || body.invMass === 0) return body;
  return {
    ...body,
    linearVelocity: {
      x: body.linearVelocity.x + impulse.x * body.invMass,
      y: body.linearVelocity.y + impulse.y * body.invMass,
      z: body.linearVelocity.z + impulse.z * body.invMass,
    },
    sleeping: false,
    sleepTimer: 0,
  };
}

/** Apply impulse at world point (immutable) */
export function applyImpulseAtPoint(body: RigidBody, impulse: Vec3, worldPoint: Vec3, com: Vec3): RigidBody {
  if (body.kinematic || body.sleeping || body.invMass === 0) return body;
  const r = { x: worldPoint.x - com.x, y: worldPoint.y - com.y, z: worldPoint.z - com.z };
  const torque = cross(r, impulse);
  const angVel = mat3MulVec3(body.worldInvInertia, torque);
  return {
    ...body,
    linearVelocity: {
      x: body.linearVelocity.x + impulse.x * body.invMass,
      y: body.linearVelocity.y + impulse.y * body.invMass,
      z: body.linearVelocity.z + impulse.z * body.invMass,
    },
    angularVelocity: {
      x: body.angularVelocity.x + angVel.x,
      y: body.angularVelocity.y + angVel.y,
      z: body.angularVelocity.z + angVel.z,
    },
    sleeping: false,
    sleepTimer: 0,
  };
}

/** Clear accumulated forces (immutable) */
export function clearForces(body: RigidBody): RigidBody {
  return {
    ...body,
    force: { x: 0, y: 0, z: 0 },
    torque: { x: 0, y: 0, z: 0 },
  };
}

/** Integrate velocities (semi-implicit Euler) */
export function integrateVelocity(body: RigidBody, gravity: Vec3, dt: number): RigidBody {
  if (body.kinematic || body.sleeping || body.invMass === 0) return body;

  // Linear acceleration = force * invMass + gravity * gravityScale
  const accel = {
    x: body.force.x * body.invMass + gravity.x * body.gravityScale,
    y: body.force.y * body.invMass + gravity.y * body.gravityScale,
    z: body.force.z * body.invMass + gravity.z * body.gravityScale,
  };

  // Semi-implicit Euler: v += a * dt
  const newLinearVel = {
    x: body.linearVelocity.x + accel.x * dt,
    y: body.linearVelocity.y + accel.y * dt,
    z: body.linearVelocity.z + accel.z * dt,
  };

  // Angular acceleration = invInertia * torque
  const angAccel = mat3MulVec3(body.worldInvInertia, body.torque);
  const newAngularVel = {
    x: body.angularVelocity.x + angAccel.x * dt,
    y: body.angularVelocity.y + angAccel.y * dt,
    z: body.angularVelocity.z + angAccel.z * dt,
  };

  // Apply damping
  const linDamp = Math.max(0, 1 - body.linearDamping * dt);
  const angDamp = Math.max(0, 1 - body.angularDamping * dt);

  return {
    ...body,
    linearVelocity: {
      x: newLinearVel.x * linDamp,
      y: newLinearVel.y * linDamp,
      z: newLinearVel.z * linDamp,
    },
    angularVelocity: {
      x: newAngularVel.x * angDamp,
      y: newAngularVel.y * angDamp,
      z: newAngularVel.z * angDamp,
    },
  };
}

/** Integrate position from velocity */
export function integratePosition(body: RigidBody, dt: number): { position: Vec3; rotation: Quat } {
  if (body.kinematic || body.sleeping) {
    return { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  }

  const newPos = {
    x: body.linearVelocity.x * dt,
    y: body.linearVelocity.y * dt,
    z: body.linearVelocity.z * dt,
  };

  // Quaternion derivative: q' = 0.5 * q * ω
  const wx = body.angularVelocity.x;
  const wy = body.angularVelocity.y;
  const wz = body.angularVelocity.z;
  const qx = body.rotation.x * 0.5;
  const qy = body.rotation.y * 0.5;
  const qz = body.rotation.z * 0.5;
  const qw = body.rotation.w * 0.5;

  const dq = {
    x: qw * wx + qy * wz - qz * wy,
    y: qw * wy - qx * wz + qz * wx,
    z: qw * wz + qx * wy - qy * wx,
    w: -qx * wx - qy * wy - qz * wz,
  };

  const newRot = {
    x: body.rotation.x + dq.x * dt,
    y: body.rotation.y + dq.y * dt,
    z: body.rotation.z + dq.z * dt,
    w: body.rotation.w + dq.w * dt,
  };

  return { position: newPos, rotation: normalizeQuat(newRot) };
}

/** Update world-space inertia tensor from rotation */
export function updateWorldInertia(body: RigidBody, rotation: Quat): RigidBody {
  if (body.invMass === 0) return body;
  const rotMat = mat3FromQuat(rotation);
  const worldInertia = mat3Mul(mat3Mul(rotMat, body.localInertia), mat3Transpose(rotMat));
  const worldInvInertia = mat3Inverse(worldInertia);
  return { ...body, worldInertia, worldInvInertia };
}

/** Update sleep state */
export function updateSleepState(body: RigidBody, dt: number): RigidBody {
  if (!body.allowSleep || body.kinematic) return body;

  const linVelSq = body.linearVelocity.x ** 2 + body.linearVelocity.y ** 2 + body.linearVelocity.z ** 2;
  const angVelSq = body.angularVelocity.x ** 2 + body.angularVelocity.y ** 2 + body.angularVelocity.z ** 2;

  const linThresh = body.sleepLinearThreshold ** 2;
  const angThresh = body.sleepAngularThreshold ** 2;

  if (linVelSq < linThresh && angVelSq < angThresh) {
    const newTimer = body.sleepTimer + dt;
    if (newTimer > 0.5) { // Sleep after 0.5 seconds of inactivity
      return { ...body, sleeping: true, sleepTimer: newTimer, linearVelocity: { x: 0, y: 0, z: 0 }, angularVelocity: { x: 0, y: 0, z: 0 } };
    }
    return { ...body, sleepTimer: newTimer };
  }

  return { ...body, sleeping: false, sleepTimer: 0 };
}

/** Wake up a sleeping body */
export function wakeUp(body: RigidBody): RigidBody {
  if (!body.sleeping) return body;
  return { ...body, sleeping: false, sleepTimer: 0 };
}

/** Check if body should collide with another based on layers */
export function shouldCollide(a: RigidBody, b: RigidBody): boolean {
  return (a.collisionLayers & b.collisionMask) !== 0 && (b.collisionLayers & a.collisionMask) !== 0;
}

/** Get kinetic energy */
export function getKineticEnergy(body: RigidBody): number {
  const lin = 0.5 * body.mass * (body.linearVelocity.x ** 2 + body.linearVelocity.y ** 2 + body.linearVelocity.z ** 2);
  const angVel = mat3MulVec3(body.worldInertia, body.angularVelocity);
  const ang = 0.5 * (body.angularVelocity.x * angVel.x + body.angularVelocity.y * angVel.y + body.angularVelocity.z * angVel.z);
  return lin + ang;
}

/** Set mass (recomputes inertia) */
export function setMass(body: RigidBody, mass: number, shape?: ColliderShape): RigidBody {
  const newMass = body.kinematic ? 0 : Math.max(0, mass);
  const invMass = newMass > 0 ? 1 / newMass : 0;

  let localInertia = mat3Identity();
  let localInvInertia = mat3Identity();

  if (shape && newMass > 0) {
    localInertia = computeInertiaTensor(shape, newMass);
    localInvInertia = mat3Inverse(localInertia);
  }

  return { ...body, mass: newMass, invMass, localInertia, localInvInertia };
}

/** Set kinematic state */
export function setKinematic(body: RigidBody, kinematic: boolean): RigidBody {
  if (body.kinematic === kinematic) return body;
  const newMass = kinematic ? 0 : body.mass;
  const invMass = kinematic ? 0 : body.invMass;
  return { ...body, kinematic, mass: newMass, invMass, sleeping: false };
}

/** RigidBody component schema for ECS */
export const RIGID_BODY_SCHEMA: ComponentSchema<RigidBody> = {
  typeKey: 'RigidBody',
  defaults: {} as RigidBody,
};

/** Collider component schema for ECS */
export const COLLIDER_SCHEMA: ComponentSchema<Collider> = {
  typeKey: 'Collider',
  defaults: {} as Collider,
};

/** Transform component schema for ECS */
export const TRANSFORM_SCHEMA: ComponentSchema<Transform> = {
  typeKey: 'Transform',
  defaults: {} as Transform,
};

/** Transform structure for rigid body */
export interface Transform {
  position: Vec3;
  rotation: Quat;
  scale: Vec3;
}

/** Collider interface for rigid-body */
export interface Collider {
  id: string;
  entityId: string;
  bodyId: string;
  type: ColliderType;
  localTransform: Transform;
  worldTransform: Transform;
  worldBounds: BoundingSphere;
  worldBoundingSphere: BoundingSphere;
  worldAABB: AABB;
  localAABB: AABB;
  layers: number;
  layer: number;
  mask: number;
  isTrigger: boolean;
  material: PhysicsMaterial;
  dirty: boolean;
  radius?: number;
  halfExtents?: Vec3;
  halfHeight?: number;
  axis?: 0 | 1 | 2;
  vertices?: Vec3[];
  heights?: number[];
  width?: number;
  depth?: number;
  minHeight?: number;
  maxHeight?: number;
  scale?: Vec3;
  normal?: Vec3;
  distance?: number;
  indices?: number[];
  heightData?: number[];
  heightScale?: Vec3;
  bvh?: any;
}

/** Collider types */
export type ColliderType = 'sphere' | 'box' | 'capsule' | 'plane' | 'convexHull' | 'triangleMesh' | 'heightfield';

/** Physics material */
export interface PhysicsMaterial {
  staticFriction: number;
  dynamicFriction: number;
  restitution: number;
  rollingFriction: number;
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

/** RigidBody component interface for ECS */
export interface RigidBodyComponent extends RigidBody {}

/** Collider component interface for ECS */
export interface ColliderComponent extends Collider {}

/** Transform component interface for ECS */
export interface TransformComponent extends Transform {}

/** Re-export vector math */
export {
  Vec3, Quat, Mat3,
  copy, add, sub, scale, mul, div, dot, cross, length, lengthSq, normalize,
  distance, distanceSq, lerp, slerp, normalizeQuat, mulQuat, rotateVec3,
  fromAxisAngle, fromEuler, toEuler, negate, clampLength,
  equals, equalsQuat,
  ZERO, UP, DOWN, LEFT, RIGHT, FORWARD, BACK, IDENTITY_QUAT,
  mat3Identity, mat3FromQuat, mat3Mul, mat3MulVec3, mat3Inverse, mat3Transpose
} from './vector3.js';
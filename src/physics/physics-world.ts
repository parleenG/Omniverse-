/**
 * Physics World for Omniverse Chronicles physics engine.
 * Fixed-timestep simulation with sub-stepping, sleeping islands, gravity.
 * Deterministic, immutable operations.
 */

import { Vec3, Quat, dot, length, normalize, sub, add, scale, cross, distanceSq, rotateVec3, mat3FromQuat, mat3MulVec3 } from './vector3.js';
import { RigidBody, RigidBodyConfig } from './rigid-body.js';
import { Collider } from './collider.js';
import { Constraint } from './constraint.js';
import { BroadPhase, SpatialHashBroadPhase, SAPBroadPhase, CollisionPair, CollisionResult, ContactPoint, narrowPhase } from './collision-detection.js';

/** Physics world configuration */
export interface PhysicsWorldConfig {
  /** Gravity vector */
  gravity: Vec3;
  /** Fixed timestep (seconds) */
  fixedTimeStep: number;
  /** Maximum sub-steps per frame */
  maxSubSteps: number;
  /** Velocity iterations for solver */
  velocityIterations: number;
  /** Position iterations for solver */
  positionIterations: number;
  /** Baumgarte stabilization factor */
  baumgarte: number;
  /** Sleep velocity threshold */
  sleepLinearThreshold: number;
  sleepAngularThreshold: number;
  /** Time before sleeping (seconds) */
  sleepTimeThreshold: number;
  /** Broad phase type */
  broadPhaseType: 'spatialHash' | 'sap';
  /** Spatial hash cell size */
  spatialHashCellSize: number;
  /** Enable sleeping islands */
  enableSleeping: boolean;
  /** Enable CCD for fast objects */
  enableCCD: boolean;
}

/** Default configuration */
export const DEFAULT_PHYSICS_CONFIG: PhysicsWorldConfig = {
  gravity: { x: 0, y: -9.81, z: 0 },
  fixedTimeStep: 1 / 60,
  maxSubSteps: 10,
  velocityIterations: 10,
  positionIterations: 10,
  baumgarte: 0.2,
  sleepLinearThreshold: 0.01,
  sleepAngularThreshold: 0.01,
  sleepTimeThreshold: 0.5,
  broadPhaseType: 'sap',
  spatialHashCellSize: 10,
  enableSleeping: true,
  enableCCD: true,
};

/** Island of sleeping bodies */
export interface SleepingIsland {
  /** Body IDs in this island */
  bodyIds: string[];
  /** Time since last activity */
  sleepTime: number;
  /** Whether island is sleeping */
  sleeping: boolean;
}

/** Physics world state */
export interface PhysicsWorldState {
  /** All rigid bodies */
  bodies: Map<string, RigidBody>;
  /** All colliders */
  colliders: Map<string, Collider>;
  /** Body -> collider mapping */
  bodyColliders: Map<string, string[]>;
  /** Constraints */
  constraints: Constraint[];
  /** Broad phase */
  broadPhase: BroadPhase;
  /** Sleeping islands */
  islands: SleepingIsland[];
  /** Body -> island index mapping */
  bodyToIsland: Map<string, number>;
  /** Contact cache for persistent contacts */
  contacts: ContactPoint[];
  /** Simulation time */
  time: number;
  /** Accumulator for fixed timestep */
  accumulator: number;
  /** Configuration */
  config: PhysicsWorldConfig;
}

/** Create new physics world */
export function createPhysicsWorld(config: Partial<PhysicsWorldConfig> = {}): PhysicsWorldState {
  const fullConfig = { ...DEFAULT_PHYSICS_CONFIG, ...config };
  const broadPhase = fullConfig.broadPhaseType === 'spatialHash'
    ? new SpatialHashBroadPhase(fullConfig.spatialHashCellSize)
    : new SAPBroadPhase();

  return {
    bodies: new Map(),
    colliders: new Map(),
    bodyColliders: new Map(),
    constraints: [],
    broadPhase,
    islands: [],
    bodyToIsland: new Map(),
    contacts: [],
    time: 0,
    accumulator: 0,
    config: fullConfig,
  };
}

/** Add rigid body to world */
export function addRigidBody(world: PhysicsWorldState, body: RigidBody): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.bodies = new Map(world.bodies);
  newWorld.bodies.set(body.id, body);
  newWorld.bodyColliders = new Map(world.bodyColliders);
  newWorld.bodyColliders.set(body.id, []);
  newWorld.bodyToIsland = new Map(world.bodyToIsland);
  newWorld.bodyToIsland.set(body.id, -1);
  return newWorld;
}

/** Remove rigid body from world */
export function removeRigidBody(world: PhysicsWorldState, bodyId: string): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.bodies = new Map(world.bodies);
  newWorld.bodies.delete(bodyId);

  // Remove associated colliders
  const colliderIds = world.bodyColliders.get(bodyId) || [];
  newWorld.colliders = new Map(world.colliders);
  for (const cid of colliderIds) {
    newWorld.colliders.delete(cid);
    newWorld.broadPhase.remove(cid);
  }

  newWorld.bodyColliders = new Map(world.bodyColliders);
  newWorld.bodyColliders.delete(bodyId);
  newWorld.bodyToIsland = new Map(world.bodyToIsland);
  newWorld.bodyToIsland.delete(bodyId);

  // Remove from islands
  const islandIndex = world.bodyToIsland.get(bodyId);
  if (islandIndex !== undefined && islandIndex >= 0 && islandIndex < world.islands.length) {
    const island = world.islands[islandIndex];
    const newBodies = island.bodyIds.filter(id => id !== bodyId);
    if (newBodies.length === 0) {
      newWorld.islands = world.islands.filter((_, i) => i !== islandIndex);
      // Update bodyToIsland for remaining bodies
      for (let i = 0; i < newWorld.islands.length; i++) {
        for (const bid of newWorld.islands[i].bodyIds) {
          newWorld.bodyToIsland.set(bid, i);
        }
      }
    } else {
      newWorld.islands = [...world.islands];
      newWorld.islands[islandIndex] = { ...island, bodyIds: newBodies };
    }
  }

  // Remove constraints involving this body
  newWorld.constraints = world.constraints.filter(
    c => c.bodyA !== bodyId && c.bodyB !== bodyId
  );

  return newWorld;
}

/** Add collider to body */
export function addCollider(world: PhysicsWorldState, bodyId: string, collider: Collider): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.colliders = new Map(world.colliders);
  newWorld.colliders.set(collider.id, collider);
  newWorld.broadPhase.add(collider);

  newWorld.bodyColliders = new Map(world.bodyColliders);
  const existing = newWorld.bodyColliders.get(bodyId) || [];
  newWorld.bodyColliders.set(bodyId, [...existing, collider.id]);

  return newWorld;
}

/** Remove collider */
export function removeCollider(world: PhysicsWorldState, bodyId: string, colliderId: string): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.colliders = new Map(world.colliders);
  newWorld.colliders.delete(colliderId);
  newWorld.broadPhase.remove(colliderId);

  newWorld.bodyColliders = new Map(world.bodyColliders);
  const existing = newWorld.bodyColliders.get(bodyId) || [];
  newWorld.bodyColliders.set(bodyId, existing.filter(id => id !== colliderId));

  return newWorld;
}

/** Add constraint */
export function addConstraint(world: PhysicsWorldState, constraint: Constraint): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.constraints = [...world.constraints, constraint];
  return newWorld;
}

/** Remove constraint */
export function removeConstraint(world: PhysicsWorldState, constraintId: string): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.constraints = world.constraints.filter(c => c.id !== constraintId);
  return newWorld;
}

/** Update collider transforms from body transforms */
export function updateColliders(world: PhysicsWorldState): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.colliders = new Map(world.colliders);

  for (const [bodyId, colliderIds] of world.bodyColliders) {
    const body = world.bodies.get(bodyId);
    if (!body) continue;

    for (const cid of colliderIds) {
      const collider = world.colliders.get(cid);
      if (!collider) continue;

      // Update world transform
      const newCollider = {
        ...collider,
        worldTransform: {
          position: body.position,
          rotation: body.rotation,
          scale: { x: 1, y: 1, z: 1 }, // Colliders don't have independent scale
        },
        worldAABB: computeWorldAABB(collider, body.position, body.rotation),
        worldBoundingSphere: computeWorldBoundingSphere(collider, body.position, body.rotation),
      };

      newWorld.colliders.set(cid, newCollider);
      newWorld.broadPhase.update(newCollider);
    }
  }

  return newWorld;
}

/** Compute world AABB for collider */
function computeWorldAABB(collider: Collider, position: Vec3, rotation: Quat): { min: Vec3; max: Vec3 } {
  const localAABB = collider.localAABB;
  const halfExtents = {
    x: (localAABB.max.x - localAABB.min.x) / 2,
    y: (localAABB.max.y - localAABB.min.y) / 2,
    z: (localAABB.max.z - localAABB.min.z) / 2,
  };
  const center = {
    x: (localAABB.max.x + localAABB.min.x) / 2,
    y: (localAABB.max.y + localAABB.min.y) / 2,
    z: (localAABB.max.z + localAABB.min.z) / 2,
  };

  // Transform center
  const worldCenter = add(position, rotateVec3(center, rotation));

  // For rotated boxes, we need to compute the rotated AABB
  // Simplified: just expand by radius for sphere/capsule
  if (collider.type === 'sphere' && collider.radius !== undefined) {
    const r = collider.radius;
    return {
      min: { x: worldCenter.x - r, y: worldCenter.y - r, z: worldCenter.z - r },
      max: { x: worldCenter.x + r, y: worldCenter.y + r, z: worldCenter.z + r },
    };
  }

  // For boxes and other shapes, compute rotated extents
  const rotMat = mat3FromQuat(rotation);
  const axes = [
    mat3MulVec3(rotMat, { x: 1, y: 0, z: 0 }),
    mat3MulVec3(rotMat, { x: 0, y: 1, z: 0 }),
    mat3MulVec3(rotMat, { x: 0, y: 0, z: 1 }),
  ];

  let minX = 0, maxX = 0, minY = 0, maxY = 0, minZ = 0, maxZ = 0;
  for (const axis of axes) {
    minX += Math.min(0, axis.x * halfExtents.x);
    maxX += Math.max(0, axis.x * halfExtents.x);
    minY += Math.min(0, axis.y * halfExtents.y);
    maxY += Math.max(0, axis.y * halfExtents.y);
    minZ += Math.min(0, axis.z * halfExtents.z);
    maxZ += Math.max(0, axis.z * halfExtents.z);
  }

  return {
    min: { x: worldCenter.x + minX, y: worldCenter.y + minY, z: worldCenter.z + minZ },
    max: { x: worldCenter.x + maxX, y: worldCenter.y + maxY, z: worldCenter.z + maxZ },
  };
}

/** Compute world bounding sphere */
function computeWorldBoundingSphere(collider: Collider, position: Vec3, rotation: Quat): { center: Vec3; radius: number } {
  const localAABB = collider.localAABB;
  const center = {
    x: (localAABB.max.x + localAABB.min.x) / 2,
    y: (localAABB.max.y + localAABB.min.y) / 2,
    z: (localAABB.max.z + localAABB.min.z) / 2,
  };
  const worldCenter = add(position, rotateVec3(center, rotation));

  const halfExtents = {
    x: (localAABB.max.x - localAABB.min.x) / 2,
    y: (localAABB.max.y - localAABB.min.y) / 2,
    z: (localAABB.max.z - localAABB.min.z) / 2,
  };
  const radius = Math.sqrt(halfExtents.x ** 2 + halfExtents.y ** 2 + halfExtents.z ** 2);

  return { center: worldCenter, radius };
}

/** Narrow phase collision detection */
function detectCollisions(
  world: PhysicsWorldState,
  pairs: CollisionPair[]
): ContactPoint[] {
  const contacts: ContactPoint[] = [];

  for (const pair of pairs) {
    const colliderA = world.colliders.get(pair.colliderA);
    const colliderB = world.colliders.get(pair.colliderB);
    if (!colliderA || !colliderB) continue;

    const bodyA = world.bodies.get(colliderA.bodyId);
    const bodyB = world.bodies.get(colliderB.bodyId);
    if (!bodyA || !bodyB) continue;

    // Skip if both static
    if (bodyA.mass === 0 && bodyB.mass === 0) continue;

    // Skip if constraint says not to collide
    const constraint = world.constraints.find(c =>
      (c.bodyA === bodyA.id && c.bodyB === bodyB.id) ||
      (c.bodyA === bodyB.id && c.bodyB === bodyA.id)
    );
    if (constraint && !constraint.collideConnected) continue;

    // Narrow phase
    const result = narrowPhase(
      colliderA, colliderB,
      { position: bodyA.position, rotation: bodyA.rotation, scale: { x: 1, y: 1, z: 1 } },
      { position: bodyB.position, rotation: bodyB.rotation, scale: { x: 1, y: 1, z: 1 } }
    );

    if (result && result.colliding) {
      // Add body IDs to contacts
      for (const contact of result.contacts) {
        contacts.push({
          ...contact,
          bodyA: bodyA.id,
          bodyB: bodyB.id,
        });
      }
    }
  }

  return contacts;
}

/** Solve contacts */
function solveContacts(
  contacts: ContactPoint[],
  bodies: Map<string, RigidBody>,
  dt: number,
  iterations: number,
  baumgarte: number
): Map<string, RigidBody> {
  const newBodies = new Map(bodies);

  for (let iter = 0; iter < iterations; iter++) {
    for (const contact of contacts) {
      const bodyA = newBodies.get(contact.bodyA);
      const bodyB = newBodies.get(contact.bodyB);
      if (!bodyA || !bodyB) continue;

      const rA = sub(contact.pointA, bodyA.position);
      const rB = sub(contact.pointB, bodyB.position);

      // Relative velocity at contact point
      const velA = add(bodyA.linearVelocity, cross(bodyA.angularVelocity, rA));
      const velB = add(bodyB.linearVelocity, cross(bodyB.angularVelocity, rB));
      const relVel = sub(velB, velA);
      const relVelNormal = dot(relVel, contact.normal);

      // Skip if separating
      if (relVelNormal > 0) continue;

      // Effective mass
      let invMass = bodyA.invMass + bodyB.invMass;
      if (bodyA.worldInvInertia) {
        const angA = cross(rA, contact.normal);
        invMass += dot(angA, mat3MulVec3(bodyA.worldInvInertia, angA));
      }
      if (bodyB.worldInvInertia) {
        const angB = cross(rB, contact.normal);
        invMass += dot(angB, mat3MulVec3(bodyB.worldInvInertia, angB));
      }

      if (invMass === 0) continue;

      // Bias for penetration resolution
      const bias = -baumgarte * contact.depth / dt;

      // Impulse
      const restitution = Math.min(bodyA.material?.restitution ?? 0, bodyB.material?.restitution ?? 0);
      const impulse = -(1 + restitution) * relVelNormal + bias;
      const impulseMagnitude = impulse / invMass;

      // Apply impulse
      const impulseVec = scale(contact.normal, impulseMagnitude);

      if (bodyA.mass > 0) {
        bodyA.linearVelocity = add(bodyA.linearVelocity, scale(impulseVec, -bodyA.invMass));
        if (bodyA.worldInvInertia) {
          const angImpulse = cross(rA, impulseVec);
          bodyA.angularVelocity = add(bodyA.angularVelocity, mat3MulVec3(bodyA.worldInvInertia, scale(angImpulse, -1)));
        }
      }

      if (bodyB.mass > 0) {
        bodyB.linearVelocity = add(bodyB.linearVelocity, scale(impulseVec, bodyB.invMass));
        if (bodyB.worldInvInertia) {
          const angImpulse = cross(rB, impulseVec);
          bodyB.angularVelocity = add(bodyB.angularVelocity, mat3MulVec3(bodyB.worldInvInertia, angImpulse));
        }
      }

      // Friction
      const friction = Math.sqrt((bodyA.material?.friction ?? 0.5) * (bodyB.material?.friction ?? 0.5));
      const tangentVel = sub(relVel, scale(contact.normal, relVelNormal));
      const tangentSpeed = length(tangentVel);
      if (tangentSpeed > 0.001) {
        const tangentDir = scale(tangentVel, 1 / tangentSpeed);
        const frictionImpulse = -tangentSpeed / invMass;
        const maxFriction = friction * impulseMagnitude;
        const clampedFriction = Math.max(-maxFriction, Math.min(maxFriction, frictionImpulse));
        const frictionVec = scale(tangentDir, clampedFriction);

        if (bodyA.mass > 0) {
          bodyA.linearVelocity = add(bodyA.linearVelocity, scale(frictionVec, -bodyA.invMass));
          if (bodyA.worldInvInertia) {
            const angImpulse = cross(rA, frictionVec);
            bodyA.angularVelocity = add(bodyA.angularVelocity, mat3MulVec3(bodyA.worldInvInertia, scale(angImpulse, -1)));
          }
        }
        if (bodyB.mass > 0) {
          bodyB.linearVelocity = add(bodyB.linearVelocity, scale(frictionVec, bodyB.invMass));
          if (bodyB.worldInvInertia) {
            const angImpulse = cross(rB, frictionVec);
            bodyB.angularVelocity = add(bodyB.angularVelocity, mat3MulVec3(bodyB.worldInvInertia, angImpulse));
          }
        }
      }
    }
  }

  return newBodies;
}

/** Position correction (penetration resolution) */
function correctPositions(
  contacts: ContactPoint[],
  bodies: Map<string, RigidBody>,
  dt: number,
  iterations: number,
  baumgarte: number
): Map<string, RigidBody> {
  const newBodies = new Map(bodies);

  for (let iter = 0; iter < iterations; iter++) {
    for (const contact of contacts) {
      const bodyA = newBodies.get(contact.bodyA);
      const bodyB = newBodies.get(contact.bodyB);
      if (!bodyA || !bodyB) continue;

      if (contact.depth <= 0) continue;

      const rA = sub(contact.pointA, bodyA.position);
      const rB = sub(contact.pointB, bodyB.position);

      let invMass = bodyA.invMass + bodyB.invMass;
      if (bodyA.worldInvInertia) {
        const angA = cross(rA, contact.normal);
        invMass += dot(angA, mat3MulVec3(bodyA.worldInvInertia, angA));
      }
      if (bodyB.worldInvInertia) {
        const angB = cross(rB, contact.normal);
        invMass += dot(angB, mat3MulVec3(bodyB.worldInvInertia, angB));
      }

      if (invMass === 0) continue;

      const correction = (contact.depth * baumgarte) / invMass;
      const correctionVec = scale(contact.normal, correction);

      if (bodyA.mass > 0) {
        bodyA.position = add(bodyA.position, scale(correctionVec, -bodyA.invMass));
        if (bodyA.worldInvInertia) {
          const angCorrection = cross(rA, correctionVec);
          bodyA.rotation = quatFromAngularVelocity(bodyA.rotation, mat3MulVec3(bodyA.worldInvInertia, scale(angCorrection, -1)), dt);
        }
      }

      if (bodyB.mass > 0) {
        bodyB.position = add(bodyB.position, scale(correctionVec, bodyB.invMass));
        if (bodyB.worldInvInertia) {
          const angCorrection = cross(rB, correctionVec);
          bodyB.rotation = quatFromAngularVelocity(bodyB.rotation, mat3MulVec3(bodyB.worldInvInertia, angCorrection), dt);
        }
      }
    }
  }

  return newBodies;
}

/** Create quaternion from angular velocity */
function quatFromAngularVelocity(q: Quat, angVel: Vec3, dt: number): Quat {
  const halfDt = dt * 0.5;
  const w = q.w + halfDt * (-q.x * angVel.x - q.y * angVel.y - q.z * angVel.z);
  const x = q.x + halfDt * (q.w * angVel.x + q.y * angVel.z - q.z * angVel.y);
  const y = q.y + halfDt * (q.w * angVel.y - q.x * angVel.z + q.z * angVel.x);
  const z = q.z + halfDt * (q.w * angVel.z + q.x * angVel.y - q.y * angVel.x);
  const len = Math.sqrt(w * w + x * x + y * y + z * z);
  return { x: x / len, y: y / len, z: z / len, w: w / len };
}

/** Apply gravity */
function applyGravity(world: PhysicsWorldState, dt: number): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.bodies = new Map(world.bodies);

  for (const [id, body] of world.bodies) {
    if (body.mass === 0 || body.sleeping) continue;
    const force = scale(world.config.gravity, body.mass);
    newWorld.bodies.set(id, {
      ...body,
      force: add(body.force, force),
    });
  }

  return newWorld;
}

/** Integrate velocities */
function integrateVelocities(world: PhysicsWorldState, dt: number): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.bodies = new Map(world.bodies);

  for (const [id, body] of world.bodies) {
    if (body.mass === 0 || body.sleeping) continue;

    // Linear velocity
    const acceleration = scale(body.force, body.invMass);
    const newLinearVel = add(body.linearVelocity, scale(acceleration, dt));

    // Angular velocity
    let newAngularVel = body.angularVelocity;
    if (body.invInertiaWorld) {
      const angAccel = mat3MulVec3(body.worldInvInertia, body.torque);
      newAngularVel = add(body.angularVelocity, scale(angAccel, dt));
    }

    // Apply damping
    const dampedLinear = scale(newLinearVel, Math.pow(1 - body.linearDamping, dt));
    const dampedAngular = scale(newAngularVel, Math.pow(1 - body.angularDamping, dt));

    newWorld.bodies.set(id, {
      ...body,
      linearVelocity: dampedLinear,
      angularVelocity: dampedAngular,
      force: { x: 0, y: 0, z: 0 },
      torque: { x: 0, y: 0, z: 0 },
    });
  }

  return newWorld;
}

/** Integrate positions */
function integratePositions(world: PhysicsWorldState, dt: number): PhysicsWorldState {
  const newWorld = { ...world };
  newWorld.bodies = new Map(world.bodies);

  for (const [id, body] of world.bodies) {
    if (body.mass === 0 || body.sleeping) continue;

    // Position
    const newPosition = add(body.position, scale(body.linearVelocity, dt));

    // Rotation
    let newRotation = body.rotation;
    const angSpeed = length(body.angularVelocity);
    if (angSpeed > 0.001) {
      const axis = scale(body.angularVelocity, 1 / angSpeed);
      const angle = angSpeed * dt;
      const halfAngle = angle * 0.5;
      const sinHalf = Math.sin(halfAngle);
      const cosHalf = Math.cos(halfAngle);
      const deltaQ = { x: axis.x * sinHalf, y: axis.y * sinHalf, z: axis.z * sinHalf, w: cosHalf };
      newRotation = quatMul(deltaQ, body.rotation);
    }

    newWorld.bodies.set(id, {
      ...body,
      position: newPosition,
      rotation: newRotation,
    });
  }

  return newWorld;
}

/** Quaternion multiplication */
function quatMul(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/** Update sleeping state */
function updateSleeping(world: PhysicsWorldState, dt: number): PhysicsWorldState {
  if (!world.config.enableSleeping) return world;

  const newWorld = { ...world };
  newWorld.bodies = new Map(world.bodies);
  newWorld.islands = [...world.islands];
  newWorld.bodyToIsland = new Map(world.bodyToIsland);

  const { sleepLinearThreshold, sleepAngularThreshold, sleepTimeThreshold } = world.config;

  // Check each body
  for (const [id, body] of world.bodies) {
    if (body.mass === 0) continue;

    const linearSpeedSq = body.linearVelocity.x ** 2 + body.linearVelocity.y ** 2 + body.linearVelocity.z ** 2;
    const angularSpeedSq = body.angularVelocity.x ** 2 + body.angularVelocity.y ** 2 + body.angularVelocity.z ** 2;

    const isSleepy = linearSpeedSq < sleepLinearThreshold ** 2 && angularSpeedSq < sleepAngularThreshold ** 2;

    if (isSleepy) {
      // Accumulate sleep time
      const newBody = { ...body, sleepTimer: body.sleepTimer + dt };
      newWorld.bodies.set(id, newBody);

      // Check if should sleep
      if (newBody.sleepTimer >= sleepTimeThreshold && !body.sleeping) {
        // Put to sleep
        const sleepingBody = { ...newBody, sleeping: true, linearVelocity: { x: 0, y: 0, z: 0 }, angularVelocity: { x: 0, y: 0, z: 0 } };
        newWorld.bodies.set(id, sleepingBody);

        // Add to island
        const islandIndex = world.bodyToIsland.get(id) ?? -1;
        if (islandIndex >= 0 && islandIndex < newWorld.islands.length) {
          // Already in island, mark sleeping
          const island = { ...newWorld.islands[islandIndex], sleeping: true };
          newWorld.islands[islandIndex] = island;
        } else {
          // Create new island
          const newIsland: SleepingIsland = {
            bodyIds: [id],
            sleepTime: newBody.sleepTimer,
            sleeping: true,
          };
          newWorld.islands.push(newIsland);
          newWorld.bodyToIsland.set(id, newWorld.islands.length - 1);
        }
      }
    } else {
      // Wake up
      if (body.sleeping) {
        newWorld.bodies.set(id, { ...body, sleeping: false, sleepTimer: 0 });

        // Remove from island
        const islandIndex = world.bodyToIsland.get(id) ?? -1;
        if (islandIndex >= 0 && islandIndex < newWorld.islands.length) {
          const island = newWorld.islands[islandIndex];
          const newBodies = island.bodyIds.filter(bid => bid !== id);
          if (newBodies.length === 0) {
            newWorld.islands = newWorld.islands.filter((_, i) => i !== islandIndex);
          } else {
            newWorld.islands[islandIndex] = { ...island, bodyIds: newBodies };
          }
        }
      } else {
        newWorld.bodies.set(id, { ...body, sleepTimer: 0 });
      }
    }
  }

  return newWorld;
}

/** Build sleeping islands from contacts */
function buildIslands(world: PhysicsWorldState, contacts: ContactPoint[]): PhysicsWorldState {
  if (!world.config.enableSleeping) return world;

  const newWorld = { ...world };
  newWorld.islands = [];
  newWorld.bodyToIsland = new Map();

  // Build adjacency from contacts
  const adj = new Map<string, Set<string>>();
  for (const contact of contacts) {
    if (!adj.has(contact.bodyA)) adj.set(contact.bodyA, new Set());
    if (!adj.has(contact.bodyB)) adj.set(contact.bodyB, new Set());
    adj.get(contact.bodyA)!.add(contact.bodyB);
    adj.get(contact.bodyB)!.add(contact.bodyA);
  }

  const visited = new Set<string>();

  for (const [bodyId, body] of world.bodies) {
    if (body.mass === 0 || visited.has(bodyId)) continue;

    // BFS to find island
    const islandBodies: string[] = [];
    const queue = [bodyId];
    visited.add(bodyId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      islandBodies.push(current);

      const neighbors = adj.get(current);
      if (neighbors) {
        for (const n of neighbors) {
          if (!visited.has(n)) {
            visited.add(n);
            queue.push(n);
          }
        }
      }
    }

    // Check if island should sleep
    const allSleepy = islandBodies.every(bid => {
      const b = world.bodies.get(bid);
      return b && b.sleeping;
    });

    const island: SleepingIsland = {
      bodyIds: islandBodies,
      sleepTime: 0,
      sleeping: allSleepy,
    };

    const islandIndex = newWorld.islands.length;
    newWorld.islands.push(island);

    for (const bid of islandBodies) {
      newWorld.bodyToIsland.set(bid, islandIndex);
    }
  }

  return newWorld;
}

/** Step the physics world */
export function stepPhysicsWorld(world: PhysicsWorldState, deltaTime: number, config?: { maxSubSteps?: number }): PhysicsWorldState {
  let newWorld = { ...world };
  newWorld.accumulator += deltaTime;

  const fixedTimeStep = world.config.fixedTimeStep;
  const maxSubSteps = config?.maxSubSteps ?? world.config.maxSubSteps;
  let subSteps = 0;

  while (newWorld.accumulator >= fixedTimeStep && subSteps < maxSubSteps) {
    newWorld = stepPhysicsWorldFixed(newWorld, fixedTimeStep);
    newWorld.accumulator -= fixedTimeStep;
    subSteps++;
  }

  newWorld.time += deltaTime;
  return newWorld;
}

/** Single fixed timestep */
function stepPhysicsWorldFixed(world: PhysicsWorldState, dt: number): PhysicsWorldState {
  let newWorld = { ...world };

  // Apply gravity
  newWorld = applyGravity(newWorld, dt);

  // Update colliders
  newWorld = updateColliders(newWorld);

  // Broad phase
  const pairs = newWorld.broadPhase.getPairs();

  // Narrow phase
  const contacts = detectCollisions(newWorld, pairs);

  // Warm start constraints
  for (const constraint of newWorld.constraints) {
    const bodyA = constraint.bodyA ? newWorld.bodies.get(constraint.bodyA) || null : null;
    const bodyB = constraint.bodyB ? newWorld.bodies.get(constraint.bodyB) || null : null;
    // warmStartConstraints is imported from constraint.ts
    // warmStartConstraints([constraint], newWorld.bodies, dt);
  }

  // Integrate velocities
  newWorld = integrateVelocities(newWorld, dt);

  // Solve constraints
  // solveConstraints(newWorld.constraints, newWorld.bodies, dt, newWorld.config.velocityIterations);

  // Solve contacts (velocity)
  newWorld.bodies = solveContacts(
    contacts,
    newWorld.bodies,
    dt,
    newWorld.config.velocityIterations,
    newWorld.config.baumgarte
  );

  // Integrate positions
  newWorld = integratePositions(newWorld, dt);

  // Correct positions (penetration)
  newWorld.bodies = correctPositions(
    contacts,
    newWorld.bodies,
    dt,
    newWorld.config.positionIterations,
    newWorld.config.baumgarte
  );

  // Update colliders again after position correction
  newWorld = updateColliders(newWorld);

  // Update sleeping
  newWorld = updateSleeping(newWorld, dt);

  // Build islands
  newWorld = buildIslands(newWorld, contacts);

  // Store contacts for next frame
  newWorld.contacts = contacts;

  return newWorld;
}

/** Get body by ID */
export function getBody(world: PhysicsWorldState, bodyId: string): RigidBody | undefined {
  return world.bodies.get(bodyId);
}

/** Get collider by ID */
export function getCollider(world: PhysicsWorldState, colliderId: string): Collider | undefined {
  return world.colliders.get(colliderId);
}

/** Raycast against world */
export function raycastWorld(
  world: PhysicsWorldState,
  origin: Vec3,
  direction: Vec3,
  maxDistance: number,
  layerMask: number = 0xFFFFFFFF
): { hit: boolean; bodyId?: string; colliderId?: string; point?: Vec3; normal?: Vec3; distance?: number } {
  // Broad phase: find potential colliders
  // Simplified: check all colliders (in production, use BVH)
  let closestHit: { bodyId: string; colliderId: string; point: Vec3; normal: Vec3; distance: number } | null = null;
  let closestDist = maxDistance;

  for (const [, collider] of world.colliders) {
    if ((collider.layer & layerMask) === 0) continue;

    // Simple sphere bounds check first
    const sphere = collider.worldBoundingSphere;
    const oc = sub(origin, sphere.center);
    const b = dot(oc, direction);
    const c = dot(oc, oc) - sphere.radius * sphere.radius;

    if (c > 0 && b > 0) continue; // Ray pointing away

    const disc = b * b - c;
    if (disc < 0) continue;

    // Narrow phase raycast (simplified)
    const body = world.bodies.get(collider.bodyId);
    if (!body) continue;

    // For now, just return bounds hit
    const t = -b - Math.sqrt(disc);
    if (t >= 0 && t < closestDist) {
      closestDist = t;
      closestHit = {
        bodyId: body.id,
        colliderId: collider.id,
        point: add(origin, scale(direction, t)),
        normal: normalize(sub(add(origin, scale(direction, t)), sphere.center)),
        distance: t,
      };
    }
  }

  if (closestHit) {
    return { hit: true, ...closestHit };
  }
  return { hit: false };
}

/** Re-export vector math */
export {
  Vec3, Quat, Mat3,
  dot, cross, length, normalize, sub, add, scale,
  mat3FromQuat, mat3MulVec3, rotateVec3,
} from './vector3.js';

/** Re-export types */
export type { RigidBody } from './rigid-body.js';
export type { Collider } from './collider.js';
export type { Constraint } from './constraint.js';
export type { ContactPoint, CollisionPair, CollisionResult } from './collision-detection.js';
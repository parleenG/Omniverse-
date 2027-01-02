/**
 * Physics ECS System for Omniverse Chronicles.
 * Integrates the physics engine with the ECS World using differential state tracking.
 */

import { World } from '../core/ecs/world.js';
import { ComponentSchema, getComponentSchema } from '../core/ecs/component.js';
import { Vec3, Quat, mat3MulVec3 } from './vector3.js';
import { RigidBody, RIGID_BODY_SCHEMA, COLLIDER_SCHEMA, TRANSFORM_SCHEMA, TransformComponent, Collider as RigidBodyCollider, BoundingSphere, AABB } from './rigid-body.js';
import { Collider } from './collider.js';
import { PhysicsWorldState, PhysicsWorldConfig, DEFAULT_PHYSICS_CONFIG, stepPhysicsWorld, createPhysicsWorld } from './physics-world.js';
import { Transform } from './transform.js';

/** Physics system configuration */
export interface PhysicsSystemConfig extends Partial<PhysicsWorldConfig> {
  /** Whether to automatically sync physics state to ECS transforms */
  autoSync: boolean;
  /** Layers that should be synced to ECS (bitmask) */
  syncLayers: number;
  /** Maximum number of physics sub-steps per frame */
  maxSubSteps: number;
}

/** Default physics system configuration */
export const DEFAULT_PHYSICS_SYSTEM_CONFIG: PhysicsSystemConfig = {
  ...DEFAULT_PHYSICS_CONFIG,
  autoSync: true,
  syncLayers: 0xFFFFFFFF,
  maxSubSteps: 10,
} as const;

/** Component keys for physics */
export const PHYSICS_COMPONENT_KEYS = {
  RIGID_BODY: 'RigidBody',
  COLLIDER: 'Collider',
  TRANSFORM: 'Transform',
  CHARACTER_CONTROLLER: 'CharacterController',
} as const;

/** Physics system state */
export interface PhysicsSystemState {
  /** Physics simulation world */
  physicsWorld: PhysicsWorldState;
  /** Entity ID -> RigidBody ID mapping */
  entityToBody: Map<string, string>;
  /** Entity ID -> Collider ID mapping */
  entityToCollider: Map<string, string[]>;
  /** Bodies that need transform sync */
  dirtyBodies: Set<string>;
  /** Current simulation tick */
  tick: number;
  /** Accumulated time for fixed timestep */
  accumulator: number;
  /** Whether system is initialized */
  initialized: boolean;
}

/**
 * Physics ECS System.
 * Manages the physics simulation and syncs with ECS components.
 */
export class PhysicsSystem {
  public readonly config: PhysicsSystemConfig;
  public readonly state: PhysicsSystemState;

  private ecsWorld: World | null = null;
  private lastFrameTime: number = 0;

  constructor(config: Partial<PhysicsSystemConfig> = {}) {
    this.config = { ...DEFAULT_PHYSICS_SYSTEM_CONFIG, ...config };
    this.state = {
      physicsWorld: createPhysicsWorld(this.config),
      entityToBody: new Map(),
      entityToCollider: new Map(),
      dirtyBodies: new Set(),
      tick: 0,
      accumulator: 0,
      initialized: false,
    };
  }

  /**
   * Initialize the physics system with an ECS World.
   * Registers physics component schemas.
   */
  public initialize(ecsWorld: World): void {
    if (this.state.initialized) return;

    this.ecsWorld = ecsWorld;

    // Register physics component schemas
    ecsWorld.getEntityManager().registerSchema(RIGID_BODY_SCHEMA);
    ecsWorld.getEntityManager().registerSchema(COLLIDER_SCHEMA);
    ecsWorld.getEntityManager().registerSchema(TRANSFORM_SCHEMA);

    // Build initial physics state from existing entities
    this.rebuildFromECS();

    this.state.initialized = true;
  }

  /**
   * Rebuild physics world from current ECS state.
   * Called on initialization and when entities are added/removed.
   */
  public rebuildFromECS(): void {
    if (!this.ecsWorld) return;

    // Clear physics world
    this.state.physicsWorld = createPhysicsWorld(this.config);
    this.state.entityToBody.clear();
    this.state.entityToCollider.clear();
    this.state.dirtyBodies.clear();

    // Find all entities with RigidBody component
    const rigidBodyEntities = this.ecsWorld.getEntitiesWithComponent(PHYSICS_COMPONENT_KEYS.RIGID_BODY);

    for (const entity of rigidBodyEntities) {
      this.addEntityToPhysics(entity.id);
    }
  }

  /**
   * Add an entity to the physics simulation.
   */
  public addEntityToPhysics(entityId: string): void {
    if (!this.ecsWorld) return;

    const entity = this.ecsWorld.getEntity(entityId);
    if (!entity) return;

    // Get rigid body component data
    const rigidBodyData = entity.getComponent?.(PHYSICS_COMPONENT_KEYS.RIGID_BODY);
    if (!rigidBodyData) return;

    // Get transform component for initial position/rotation
    const transformData = entity.getComponent?.(PHYSICS_COMPONENT_KEYS.TRANSFORM);
    const position = transformData?.position ?? { x: 0, y: 0, z: 0 };
    const rotation = transformData?.rotation ?? { x: 0, y: 0, z: 0, w: 1 };

    // Create rigid body in physics world
    const body: RigidBody = {
      id: `body_${entityId}`,
      entityId,
      mass: rigidBodyData.mass ?? 1,
      invMass: rigidBodyData.mass && rigidBodyData.mass > 0 ? 1 / rigidBodyData.mass : 0,
      position,
      rotation,
      linearVelocity: rigidBodyData.linearVelocity ?? { x: 0, y: 0, z: 0 },
      angularVelocity: rigidBodyData.angularVelocity ?? { x: 0, y: 0, z: 0 },
      force: { x: 0, y: 0, z: 0 },
      torque: { x: 0, y: 0, z: 0 },
      localInertia: { m: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
      localInvInertia: { m: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
      worldInertia: { m: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
      worldInvInertia: { m: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
      invInertiaWorld: { m: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
      linearDamping: rigidBodyData.linearDamping ?? 0.01,
      angularDamping: rigidBodyData.angularDamping ?? 0.01,
      gravityScale: rigidBodyData.gravityScale ?? 1,
      ccdEnabled: rigidBodyData.ccdEnabled ?? false,
      ccdMotionThreshold: rigidBodyData.ccdMotionThreshold ?? 0.005,
      ccdSweptSphereRadius: rigidBodyData.ccdSweptSphereRadius ?? 0.0,
      sleepLinearThreshold: rigidBodyData.sleepLinearThreshold ?? 0.01,
      sleepAngularThreshold: rigidBodyData.sleepAngularThreshold ?? 0.01,
      sleepTimer: 0,
      sleeping: rigidBodyData.isSleeping ?? false,
      isStatic: rigidBodyData.isStatic ?? false,
      isKinematic: rigidBodyData.isKinematic ?? false,
      isSleeping: rigidBodyData.isSleeping ?? false,
      kinematic: rigidBodyData.isKinematic ?? false,
      allowSleep: true,
      collisionLayers: rigidBodyData.layers ?? 1,
      collisionMask: rigidBodyData.mask ?? 0xFFFFFFFF,
      restitution: rigidBodyData.restitution ?? 0.0,
      friction: rigidBodyData.friction ?? 0.6,
      rollingFriction: rigidBodyData.rollingFriction ?? 0.0,
      material: { friction: rigidBodyData.friction ?? 0.6, restitution: rigidBodyData.restitution ?? 0.0 },
    };

    this.state.physicsWorld.bodies.set(body.id, body);
    this.state.entityToBody.set(entityId, body.id);

    // Add colliders
    const colliderEntities = this.ecsWorld.getEntitiesWithComponent(PHYSICS_COMPONENT_KEYS.COLLIDER);
    const colliders: string[] = [];

    for (const colliderEntity of colliderEntities) {
      // Check if this collider belongs to this rigid body
      // In a full implementation, we'd have a parent-child relationship
      // For now, we'll associate colliders on the same entity
      if (colliderEntity.id === entityId) {
        const colliderData = colliderEntity.getComponent?.(PHYSICS_COMPONENT_KEYS.COLLIDER);
        if (colliderData) {
          const collider: Collider = {
            id: `collider_${colliderEntity.id}`,
            bodyId: body.id,
            entityId: colliderEntity.id,
            type: colliderData.type,
            isTrigger: colliderData.isTrigger ?? false,
            layers: colliderData.layer ?? 1,
            layer: colliderData.layer ?? 1,
            mask: colliderData.mask ?? 0xFFFFFFFF,
            radius: colliderData.radius,
            halfExtents: colliderData.halfExtents,
            halfHeight: colliderData.halfHeight,
            axis: colliderData.axis,
            normal: colliderData.normal ?? { x: 0, y: 1, z: 0 },
            distance: colliderData.distance ?? 0,
            vertices: colliderData.vertices,
            indices: colliderData.indices,
            heightData: colliderData.heightData,
            heightScale: colliderData.heightScale,
            localTransform: colliderData.localTransform ?? { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
            worldTransform: { position, rotation, scale: { x: 1, y: 1, z: 1 } },
            worldAABB: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } },
            worldBoundingSphere: { center: position, radius: 0 },
            worldBounds: { center: position, radius: 0 },
            localAABB: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } },
            bvh: colliderData.bvh,
            material: { staticFriction: 0.6, dynamicFriction: 0.4, restitution: colliderData.restitution ?? 0.0, rollingFriction: 0, density: 1000 },
            dirty: false,
          };

          this.state.physicsWorld.colliders.set(collider.id, collider);
          colliders.push(collider.id);
        }
      }
    }

    this.state.entityToCollider.set(entityId, colliders);
  }

  /**
   * Remove an entity from the physics simulation.
   */
  public removeEntityFromPhysics(entityId: string): void {
    const bodyId = this.state.entityToBody.get(entityId);
    if (bodyId) {
      this.state.physicsWorld.bodies.delete(bodyId);
      this.state.entityToBody.delete(entityId);
    }

    const colliderIds = this.state.entityToCollider.get(entityId);
    if (colliderIds) {
      for (const colliderId of colliderIds) {
        this.state.physicsWorld.colliders.delete(colliderId);
      }
      this.state.entityToCollider.delete(entityId);
    }
  }

  /**
   * Update the physics simulation by the given delta time.
   * Uses fixed timestep with sub-stepping.
   */
  public update(deltaTime: number): void {
    if (!this.ecsWorld || !this.state.initialized) return;

    // Accumulate time
    this.state.accumulator += deltaTime;

    // Fixed timestep
    const fixedDt = this.config.fixedTimeStep ?? (1 / 60);
    const maxSubSteps = this.config.maxSubSteps ?? 10;
    let subSteps = 0;

    while (this.state.accumulator >= fixedDt && subSteps < maxSubSteps) {
      this.stepPhysics(fixedDt);
      this.state.accumulator -= fixedDt;
      subSteps++;
    }

    // Sync physics state back to ECS (interpolation)
    if (this.config.autoSync) {
      this.syncToECS(this.state.accumulator / fixedDt);
    }

    this.state.tick++;
  }

  /**
   * Step the physics simulation by one fixed timestep.
   */
  private stepPhysics(dt: number): void {
    // Apply forces from ECS components before stepping
    this.applyForcesFromECS();

    // Step physics world
    this.state.physicsWorld = stepPhysicsWorld(this.state.physicsWorld, dt, this.config);

    // Mark bodies as dirty for sync
    for (const [entityId, bodyId] of this.state.entityToBody) {
      const body = this.state.physicsWorld.bodies.get(bodyId);
      if (body && !body.isSleeping) {
        this.state.dirtyBodies.add(entityId);
      }
    }
  }

  /**
   * Apply forces/torques from ECS components to physics bodies.
   */
  private applyForcesFromECS(): void {
    if (!this.ecsWorld) return;

    for (const [entityId, bodyId] of this.state.entityToBody) {
      const entity = this.ecsWorld.getEntity(entityId);
      if (!entity) continue;

      const body = this.state.physicsWorld.bodies.get(bodyId);
      if (!body) continue;

      // Check for force/torque components
      // In a full implementation, we'd have separate Force/Torque components
      // For now, forces are applied directly to the body
    }
  }

  /**
   * Sync physics state back to ECS transform components.
   * Uses interpolation factor for smooth rendering.
   */
  private syncToECS(alpha: number): void {
    if (!this.ecsWorld) return;

    for (const entityId of this.state.dirtyBodies) {
      const bodyId = this.state.entityToBody.get(entityId);
      if (!bodyId) continue;

      const body = this.state.physicsWorld.bodies.get(bodyId);
      if (!body) continue;

      const entity = this.ecsWorld.getEntity(entityId);
      if (!entity) continue;

      // Get current transform from ECS
      const currentTransform = entity.getComponent?.(PHYSICS_COMPONENT_KEYS.TRANSFORM);

      // Interpolate position and rotation for smooth rendering
      let position: Vec3;
      let rotation: Quat;

      if (currentTransform) {
        position = {
          x: currentTransform.position.x + (body.position.x - currentTransform.position.x) * alpha,
          y: currentTransform.position.y + (body.position.y - currentTransform.position.y) * alpha,
          z: currentTransform.position.z + (body.position.z - currentTransform.position.z) * alpha,
        };

        // Slerp rotation
        const currentRot = currentTransform.rotation;
        const targetRot = body.rotation;
        let cosTheta = currentRot.x * targetRot.x + currentRot.y * targetRot.y + currentRot.z * targetRot.z + currentRot.w * targetRot.w;
        let q1 = targetRot;
        if (cosTheta < 0) {
          q1 = { x: -targetRot.x, y: -targetRot.y, z: -targetRot.z, w: -targetRot.w };
          cosTheta = -cosTheta;
        }
        if (cosTheta > 0.9995) {
          rotation = {
            x: currentRot.x + (q1.x - currentRot.x) * alpha,
            y: currentRot.y + (q1.y - currentRot.y) * alpha,
            z: currentRot.z + (q1.z - currentRot.z) * alpha,
            w: currentRot.w + (q1.w - currentRot.w) * alpha,
          };
          const len = Math.sqrt(rotation.x * rotation.x + rotation.y * rotation.y + rotation.z * rotation.z + rotation.w * rotation.w);
          rotation = { x: rotation.x / len, y: rotation.y / len, z: rotation.z / len, w: rotation.w / len };
        } else {
          const theta = Math.acos(cosTheta);
          const sinTheta = Math.sin(theta);
          const w1 = Math.sin((1 - alpha) * theta) / sinTheta;
          const w2 = Math.sin(alpha * theta) / sinTheta;
          rotation = {
            x: currentRot.x * w1 + q1.x * w2,
            y: currentRot.y * w1 + q1.y * w2,
            z: currentRot.z * w1 + q1.z * w2,
            w: currentRot.w * w1 + q1.w * w2,
          };
        }
      } else {
        position = body.position;
        rotation = body.rotation;
      }

      // Create new transform component (immutable update)
      const newTransform: Transform = {
        ...currentTransform,
        position,
        rotation,
        scale: currentTransform?.scale ?? { x: 1, y: 1, z: 1 },
        // Mark as changed for differential state tracking
        _physicsSynced: true,
        _physicsTick: this.state.tick,
      } as Transform;

      // Update ECS component immutably
      this.ecsWorld.addComponent(entityId, PHYSICS_COMPONENT_KEYS.TRANSFORM, newTransform);
    }

    this.state.dirtyBodies.clear();
  }

  /**
   * Apply an impulse to a physics body via ECS entity.
   */
  public applyImpulse(entityId: string, impulse: Vec3, worldPoint?: Vec3): void {
    const bodyId = this.state.entityToBody.get(entityId);
    if (!bodyId) return;

    const body = this.state.physicsWorld.bodies.get(bodyId);
    if (!body || body.isStatic || body.isKinematic) return;

    // Apply impulse to linear velocity
    body.linearVelocity = {
      x: body.linearVelocity.x + impulse.x * body.invMass,
      y: body.linearVelocity.y + impulse.y * body.invMass,
      z: body.linearVelocity.z + impulse.z * body.invMass,
    };

    // Apply angular impulse if world point provided
    if (worldPoint) {
      const r = { x: worldPoint.x - body.position.x, y: worldPoint.y - body.position.y, z: worldPoint.z - body.position.z };
      const torque = {
        x: r.y * impulse.z - r.z * impulse.y,
        y: r.z * impulse.x - r.x * impulse.z,
        z: r.x * impulse.y - r.y * impulse.x,
      };
      const angAccel = body.worldInvInertia ? mat3MulVec3(body.worldInvInertia, torque) : { x: 0, y: 0, z: 0 };
      body.angularVelocity = {
        x: body.angularVelocity.x + angAccel.x,
        y: body.angularVelocity.y + angAccel.y,
        z: body.angularVelocity.z + angAccel.z,
      };
    }

    // Wake up body
    body.isSleeping = false;
    body.sleepTimer = 0;
    this.state.dirtyBodies.add(entityId);
  }

  /**
   * Apply a force to a physics body (accumulates until next step).
   */
  public applyForce(entityId: string, force: Vec3, worldPoint?: Vec3): void {
    const bodyId = this.state.entityToBody.get(entityId);
    if (!bodyId) return;

    const body = this.state.physicsWorld.bodies.get(bodyId);
    if (!body || body.isStatic || body.isKinematic) return;

    body.force = {
      x: body.force.x + force.x,
      y: body.force.y + force.y,
      z: body.force.z + force.z,
    };

    if (worldPoint) {
      const r = { x: worldPoint.x - body.position.x, y: worldPoint.y - body.position.y, z: worldPoint.z - body.position.z };
      const torque = {
        x: r.y * force.z - r.z * force.y,
        y: r.z * force.x - r.x * force.z,
        z: r.x * force.y - r.y * force.x,
      };
      body.torque = {
        x: body.torque.x + torque.x,
        y: body.torque.y + torque.y,
        z: body.torque.z + torque.z,
      };
    }

    // Wake up body
    body.isSleeping = false;
    body.sleepTimer = 0;
  }

  /**
   * Set body velocity directly.
   */
  public setVelocity(entityId: string, linear: Vec3, angular?: Vec3): void {
    const bodyId = this.state.entityToBody.get(entityId);
    if (!bodyId) return;

    const body = this.state.physicsWorld.bodies.get(bodyId);
    if (!body) return;

    body.linearVelocity = linear;
    if (angular) {
      body.angularVelocity = angular;
    }

    body.isSleeping = false;
    body.sleepTimer = 0;
    this.state.dirtyBodies.add(entityId);
  }

  /**
   * Teleport a body to a new position/rotation (kinematic movement).
   */
  public setTransform(entityId: string, position: Vec3, rotation: Quat): void {
    const bodyId = this.state.entityToBody.get(entityId);
    if (!bodyId) return;

    const body = this.state.physicsWorld.bodies.get(bodyId);
    if (!body) return;

    body.position = position;
    body.rotation = rotation;

    // Update collider world transforms
    const colliderIds = this.state.entityToCollider.get(entityId);
    if (colliderIds) {
      for (const colliderId of colliderIds) {
        const collider = this.state.physicsWorld.colliders.get(colliderId);
        if (collider) {
          collider.worldTransform = {
            position,
            rotation,
            scale: collider.worldTransform.scale,
          };
        }
      }
    }

    this.state.dirtyBodies.add(entityId);
  }

  /**
   * Perform a raycast from the physics world.
   */
  public raycast(origin: Vec3, direction: Vec3, maxDistance: number, layerMask: number = 0xFFFFFFFF): import('./raycast.js').RaycastHit | null {
    const { raycast } = require('./raycast.js');
    return raycast(this.state.physicsWorld, origin, direction, { maxDistance, layerMask });
  }

  /**
   * Perform an overlap test.
   */
  public overlapSphere(center: Vec3, radius: number, layerMask: number = 0xFFFFFFFF): import('./raycast.js').OverlapHit[] {
    const { overlapSphere } = require('./raycast.js');
    return overlapSphere(this.state.physicsWorld, center, radius, { layerMask });
  }

  /**
   * Get the physics body ID for an entity.
   */
  public getBodyId(entityId: string): string | undefined {
    return this.state.entityToBody.get(entityId);
  }

  /**
   * Get the physics body for an entity.
   */
  public getBody(entityId: string): RigidBody | undefined {
    const bodyId = this.state.entityToBody.get(entityId);
    if (!bodyId) return undefined;
    return this.state.physicsWorld.bodies.get(bodyId);
  }

  /**
   * Check if an entity is sleeping.
   */
  public isSleeping(entityId: string): boolean {
    const body = this.getBody(entityId);
    return body?.isSleeping ?? false;
  }

  /**
   * Wake up an entity.
   */
  public wakeUp(entityId: string): void {
    const body = this.getBody(entityId);
    if (body) {
      body.isSleeping = false;
      body.sleepTimer = 0;
      this.state.dirtyBodies.add(entityId);
    }
  }

  /**
   * Put an entity to sleep.
   */
  public sleep(entityId: string): void {
    const body = this.getBody(entityId);
    if (body) {
      body.isSleeping = true;
      body.linearVelocity = { x: 0, y: 0, z: 0 };
      body.angularVelocity = { x: 0, y: 0, z: 0 };
      body.force = { x: 0, y: 0, z: 0 };
      body.torque = { x: 0, y: 0, z: 0 };
    }
  }

  /**
   * Get the physics world state for debugging/inspection.
   */
  public getPhysicsWorld(): PhysicsWorldState {
    return this.state.physicsWorld;
  }

  /**
   * Get current simulation tick.
   */
  public getTick(): number {
    return this.state.tick;
  }

  /**
   * Set gravity for the physics world.
   */
  public setGravity(gravity: Vec3): void {
    this.state.physicsWorld.config.gravity = gravity;
    this.config.gravity = gravity;
  }

  /**
   * Add a constraint between two entities.
   */
  public addConstraint(
    entityIdA: string,
    entityIdB: string | null,
    constraintType: 'hinge' | 'ballSocket' | 'slider' | 'fixed',
    options: any
  ): string | null {
    const bodyIdA = this.state.entityToBody.get(entityIdA);
    const bodyIdB = entityIdB ? this.state.entityToBody.get(entityIdB) : null;

    if (!bodyIdA || (entityIdB && !bodyIdB)) return null;

    // Import constraint creation
    const { createConstraint } = require('./constraint.js');

    const constraint = createConstraint(
      constraintType,
      bodyIdA,
      bodyIdB ?? 'world',
      options
    );

    this.state.physicsWorld.constraints.push(constraint);
    return constraint.id;
  }

  /**
   * Remove a constraint.
   */
  public removeConstraint(constraintId: string): boolean {
    const index = this.state.physicsWorld.constraints.findIndex(c => c.id === constraintId);
    if (index >= 0) {
      this.state.physicsWorld.constraints.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Shutdown the physics system.
   */
  public shutdown(): void {
    this.ecsWorld = null;
    this.state.initialized = false;
  }
}

/**
 * Create a physics system instance.
 */
export function createPhysicsSystem(config?: Partial<PhysicsSystemConfig>): PhysicsSystem {
  return new PhysicsSystem(config);
}

/**
 * Component schemas for physics integration.
 */
export const PHYSICS_SYSTEM_SCHEMAS = {
  RigidBody: RIGID_BODY_SCHEMA,
  Collider: COLLIDER_SCHEMA,
  Transform: TRANSFORM_SCHEMA,
} as const;
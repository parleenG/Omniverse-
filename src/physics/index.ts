/**
 * Physics Engine for Omniverse Chronicles.
 * Complete physics simulation with ECS integration.
 *
 * Modules:
 * - vector3: 3D math (Vec3, Quat, Mat3, Mat4)
 * - transform: Transform component with hierarchy support
 * - rigid-body: Rigid body dynamics with forces, torque, inertia
 * - collider: Collision shapes (sphere, box, capsule, plane, convexHull, triangleMesh, heightfield)
 * - collision-detection: Broad phase (SAP, SpatialHash) + narrow phase (GJK+EPA, SAT)
 * - constraint: Joint constraints (hinge, ball-socket, slider, fixed)
 * - physics-world: Fixed-timestep simulation with sleeping islands
 * - character-controller: Capsule-based character movement
 * - raycast: Raycast, sweep, and overlap queries
 * - physics-system: ECS integration with differential state tracking
 */

// Core math - explicit re-exports to avoid conflicts
export {
  Vec3, Quat, Mat3, Mat4,
  copy, copyQuat, add, sub, scale, scaleVec3, mul, mulVec3, div, dot, cross,
  length, lengthSq, normalize, distance, distanceSq, lerp, slerp,
  normalizeQuat, mulQuat, rotateVec3, fromAxisAngle, fromEuler, toEuler,
  negate, clampLength, equals, equalsQuat,
  ZERO, UP, DOWN, LEFT, RIGHT, FORWARD, BACK, IDENTITY_QUAT,
  mat3Identity, mat3FromQuat, mat3Mul, mat3MulVec3, mat3Inverse, mat3Transpose,
  mat4Identity, mat4FromTranslation, mat4FromRotation, mat4FromScale, mat4Mul, mat4MulVec3, mat4Inverse,
  SCRATCH, SCRATCH_QUAT, vec3, quat, set,
} from './vector3.js';

// Spatial representation
export {
  Transform,
  createTransform, fromComponents, setPosition, setRotation, setScale, setParent,
  translateLocal, translateWorld, rotateLocal, rotateWorld,
  scaleUniform, scaleNonUniform,
  getWorldPosition, getWorldRotation, getWorldScale,
  getWorldMatrix, getInverseWorldMatrix,
  transformPoint, transformVector, inverseTransformPoint, inverseTransformVector,
  lookAt, lerpTransform, decompose, equals as equalsTransform,
} from './transform.js';

// Dynamics - explicit re-exports to avoid conflicts with collider.js
export {
  RigidBody,
  RigidBodyConfig,
  RIGID_BODY_SCHEMA,
  COLLIDER_SCHEMA,
  TRANSFORM_SCHEMA,
  Transform as RigidBodyTransform,
  Collider as RigidBodyCollider,
  ColliderType,
  PhysicsMaterial,
  DEFAULT_MATERIAL,
  BoundingSphere,
  AABB,
  RigidBodyComponent,
  ColliderComponent,
  TransformComponent,
  createRigidBody,
  setMass,
  setKinematic,
  applyForce,
  applyTorque,
  applyImpulse,
  integrateVelocity,
  integratePosition,
  updateSleepState,
  wakeUp,
  shouldCollide,
  getKineticEnergy,
  computeInertiaTensor,
} from './rigid-body.js';

// Collision shapes
export * from './collider.js';

// Collision detection pipeline
export * from './collision-detection.js';

// Constraints
export * from './constraint.js';

// Simulation world
export * from './physics-world.js';

// Character controller
export * from './character-controller.js';

// Queries
export * from './raycast.js';

// ECS Integration
export * from './physics-system.js';
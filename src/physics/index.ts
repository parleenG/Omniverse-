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

// Core math
export * from './vector3.js';

// Spatial representation
export * from './transform.js';

// Dynamics
export * from './rigid-body.js';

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
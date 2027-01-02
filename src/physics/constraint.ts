/**
 * Constraints for Omniverse Chronicles physics engine.
 * Implements: Hinge, Ball-Socket, Slider, Fixed constraints
 * Uses sequential impulse solver with Baumgarte stabilization.
 * Deterministic, immutable operations.
 */

import { Vec3, Quat, Mat3, dot, cross, length, normalize, sub, add, scale, mul, mat3FromQuat, mat3MulVec3, rotateVec3 } from './vector3.js';
import { RigidBody } from './rigid-body.js';

/** Constraint types */
export type ConstraintType = 'hinge' | 'ballSocket' | 'slider' | 'fixed';

/** Base constraint configuration */
export interface ConstraintConfig {
  /** Unique constraint ID */
  id: string;
  /** Constraint type */
  type: ConstraintType;
  /** Body A (or null for static world) */
  bodyA: string | null;
  /** Body B (or null for static world) */
  bodyB: string | null;
  /** Local anchor on body A */
  localAnchorA: Vec3;
  /** Local anchor on body B */
  localAnchorB: Vec3;
  /** Collision between connected bodies */
  collideConnected: boolean;
  /** Constraint priority for solving order */
  priority: number;
}

/** Base constraint interface */
export interface Constraint extends ConstraintConfig {
  /** Number of degrees of freedom removed (constraint equations) */
  dof: number;
  /** Current impulse accumulator */
  impulse: number[];
  /** Bias for Baumgarte stabilization */
  bias: number;
  /** Softness (for soft constraints) */
  softness: number;
  /** Max force (0 = unlimited) */
  maxForce: number;
}

/** Hinge constraint - 1 DOF (rotation around axis) */
export interface HingeConstraint extends Constraint {
  type: 'hinge';
  /** Hinge axis in body A local space */
  axisA: Vec3;
  /** Hinge axis in body B local space */
  axisB: Vec3;
  /** Motor settings */
  motor: HingeMotor;
  /** Limits in radians */
  limits: HingeLimits;
  /** Current hinge angle */
  angle: number;
}

export interface HingeMotor {
  enabled: boolean;
  targetVelocity: number;  // rad/s
  maxForce: number;
}

export interface HingeLimits {
  enabled: boolean;
  lower: number;  // radians
  upper: number;  // radians
}

/** Ball-Socket constraint - 3 DOF (point-to-point) */
export interface BallSocketConstraint extends Constraint {
  type: 'ballSocket';
  /** Cone limit axis in body A local space */
  coneAxisA?: Vec3;
  /** Cone limit angle in radians */
  coneAngle?: number;
  /** Twist limit angle in radians */
  twistAngle?: number;
}

/** Slider constraint - 1 DOF translation + 1 DOF rotation (along axis) */
export interface SliderConstraint extends Constraint {
  type: 'slider';
  /** Slider axis in body A local space */
  axisA: Vec3;
  /** Slider axis in body B local space */
  axisB: Vec3;
  /** Linear limits */
  linearLimits: SliderLimits;
  /** Angular limits (rotation around axis) */
  angularLimits: SliderLimits;
  /** Motor for linear motion */
  linearMotor: SliderMotor;
  /** Motor for angular motion */
  angularMotor: SliderMotor;
  /** Current linear position */
  linearPos: number;
  /** Current angular position */
  angularPos: number;
}

export interface SliderLimits {
  enabled: boolean;
  lower: number;
  upper: number;
}

export interface SliderMotor {
  enabled: boolean;
  targetVelocity: number;
  maxForce: number;
}

/** Fixed constraint - 6 DOF (welds bodies together) */
export interface FixedConstraint extends Constraint {
  type: 'fixed';
  /** Reference frame offset (body B relative to body A) */
  frameB: {
    position: Vec3;
    rotation: Quat;
  };
}

/** Constraint solver state */
export interface SolverState {
  /** Velocity iterates */
  velocities: Map<string, { linear: Vec3; angular: Vec3 }>;
  /** Position iterates for warm starting */
  positions: Map<string, { position: Vec3; rotation: Quat }>;
}

/** Jacobian entry for constraint */
interface Jacobian {
  /** Linear velocity coefficient for body A */
  linearA: Vec3;
  /** Angular velocity coefficient for body A */
  angularA: Vec3;
  /** Linear velocity coefficient for body B */
  linearB: Vec3;
  /** Angular velocity coefficient for body B */
  angularB: Vec3;
}

/** Constraint row (single equation) */
interface ConstraintRow {
  jacobian: Jacobian;
  /** Effective mass (1 / (J * M^-1 * J^T)) */
  effectiveMass: number;
  /** Bias term for position correction */
  bias: number;
  /** Softness (for soft constraints) */
  softness: number;
  /** Lower impulse limit */
  lowerLimit: number;
  /** Upper impulse limit */
  upperLimit: number;
  /** Current accumulated impulse */
  impulse: number;
}

/** Create hinge constraint */
export function createHingeConstraint(config: {
  id: string;
  bodyA: string | null;
  bodyB: string | null;
  localAnchorA: Vec3;
  localAnchorB: Vec3;
  axisA: Vec3;
  axisB: Vec3;
  motor?: Partial<HingeMotor>;
  limits?: Partial<HingeLimits>;
  collideConnected?: boolean;
  priority?: number;
  maxForce?: number;
  softness?: number;
}): HingeConstraint {
  return {
    id: config.id,
    type: 'hinge',
    bodyA: config.bodyA,
    bodyB: config.bodyB,
    localAnchorA: config.localAnchorA,
    localAnchorB: config.localAnchorB,
    axisA: normalize(config.axisA),
    axisB: normalize(config.axisB),
    collideConnected: config.collideConnected ?? false,
    priority: config.priority ?? 0,
    dof: 5, // 5 constraints (3 linear + 2 angular)
    impulse: new Array(5).fill(0),
    bias: 0,
    softness: config.softness ?? 0,
    maxForce: config.maxForce ?? 0,
    motor: {
      enabled: config.motor?.enabled ?? false,
      targetVelocity: config.motor?.targetVelocity ?? 0,
      maxForce: config.motor?.maxForce ?? 0,
    },
    limits: {
      enabled: config.limits?.enabled ?? false,
      lower: config.limits?.lower ?? -Math.PI,
      upper: config.limits?.upper ?? Math.PI,
    },
    angle: 0,
  };
}

/** Create ball-socket constraint */
export function createBallSocketConstraint(config: {
  id: string;
  bodyA: string | null;
  bodyB: string | null;
  localAnchorA: Vec3;
  localAnchorB: Vec3;
  coneAxisA?: Vec3;
  coneAngle?: number;
  twistAngle?: number;
  collideConnected?: boolean;
  priority?: number;
  maxForce?: number;
  softness?: number;
}): BallSocketConstraint {
  return {
    id: config.id,
    type: 'ballSocket',
    bodyA: config.bodyA,
    bodyB: config.bodyB,
    localAnchorA: config.localAnchorA,
    localAnchorB: config.localAnchorB,
    collideConnected: config.collideConnected ?? false,
    priority: config.priority ?? 0,
    dof: 3,
    impulse: new Array(3).fill(0),
    bias: 0,
    softness: config.softness ?? 0,
    maxForce: config.maxForce ?? 0,
    coneAxisA: config.coneAxisA ? normalize(config.coneAxisA) : undefined,
    coneAngle: config.coneAngle,
    twistAngle: config.twistAngle,
  };
}

/** Create slider constraint */
export function createSliderConstraint(config: {
  id: string;
  bodyA: string | null;
  bodyB: string | null;
  localAnchorA: Vec3;
  localAnchorB: Vec3;
  axisA: Vec3;
  axisB: Vec3;
  linearLimits?: Partial<SliderLimits>;
  angularLimits?: Partial<SliderLimits>;
  linearMotor?: Partial<SliderMotor>;
  angularMotor?: Partial<SliderMotor>;
  collideConnected?: boolean;
  priority?: number;
  maxForce?: number;
  softness?: number;
}): SliderConstraint {
  return {
    id: config.id,
    type: 'slider',
    bodyA: config.bodyA,
    bodyB: config.bodyB,
    localAnchorA: config.localAnchorA,
    localAnchorB: config.localAnchorB,
    axisA: normalize(config.axisA),
    axisB: normalize(config.axisB),
    collideConnected: config.collideConnected ?? false,
    priority: config.priority ?? 0,
    dof: 4, // 2 linear (perpendicular to axis) + 2 angular (perpendicular to axis)
    impulse: new Array(4).fill(0),
    bias: 0,
    softness: config.softness ?? 0,
    maxForce: config.maxForce ?? 0,
    linearLimits: {
      enabled: config.linearLimits?.enabled ?? false,
      lower: config.linearLimits?.lower ?? -Infinity,
      upper: config.linearLimits?.upper ?? Infinity,
    },
    angularLimits: {
      enabled: config.angularLimits?.enabled ?? false,
      lower: config.angularLimits?.lower ?? -Math.PI,
      upper: config.angularLimits?.upper ?? Math.PI,
    },
    linearMotor: {
      enabled: config.linearMotor?.enabled ?? false,
      targetVelocity: config.linearMotor?.targetVelocity ?? 0,
      maxForce: config.linearMotor?.maxForce ?? 0,
    },
    angularMotor: {
      enabled: config.angularMotor?.enabled ?? false,
      targetVelocity: config.angularMotor?.targetVelocity ?? 0,
      maxForce: config.angularMotor?.maxForce ?? 0,
    },
    linearPos: 0,
    angularPos: 0,
  };
}

/** Create fixed constraint */
export function createFixedConstraint(config: {
  id: string;
  bodyA: string | null;
  bodyB: string | null;
  localAnchorA: Vec3;
  localAnchorB: Vec3;
  frameB?: { position: Vec3; rotation: Quat };
  collideConnected?: boolean;
  priority?: number;
  maxForce?: number;
  softness?: number;
}): FixedConstraint {
  return {
    id: config.id,
    type: 'fixed',
    bodyA: config.bodyA,
    bodyB: config.bodyB,
    localAnchorA: config.localAnchorA,
    localAnchorB: config.localAnchorB,
    collideConnected: config.collideConnected ?? false,
    priority: config.priority ?? 0,
    dof: 6,
    impulse: new Array(6).fill(0),
    bias: 0,
    softness: config.softness ?? 0,
    maxForce: config.maxForce ?? 0,
    frameB: config.frameB ?? { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  };
}

/** Get world anchor point for a body */
function getWorldAnchor(body: RigidBody | null, localAnchor: Vec3): Vec3 {
  if (!body) return localAnchor;
  const rotated = rotateVec3(localAnchor, body.rotation);
  return add(body.position, rotated);
}

/** Get world axis for a body */
function getWorldAxis(body: RigidBody | null, localAxis: Vec3): Vec3 {
  if (!body) return localAxis;
  return rotateVec3(localAxis, body.rotation);
}

/** Build Jacobian for point-to-point constraint (3 DOF) */
function buildPointJacobian(
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  rA: Vec3,
  rB: Vec3
): Jacobian[] {
  const jacobians: Jacobian[] = [];

  // 3 linear constraints
  for (let i = 0; i < 3; i++) {
    const axis: Vec3 = i === 0 ? { x: 1, y: 0, z: 0 } : i === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };

    jacobians.push({
      linearA: axis,
      angularA: cross(rA, axis),
      linearB: { x: -axis.x, y: -axis.y, z: -axis.z },
      angularB: cross(axis, rB),
    });
  }

  return jacobians;
}

/** Build Jacobian for hinge constraint (5 DOF) */
function buildHingeJacobians(
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  rA: Vec3,
  rB: Vec3,
  axisA: Vec3,
  axisB: Vec3
): Jacobian[] {
  const jacobians: Jacobian[] = [];

  // 3 linear constraints (point-to-point)
  jacobians.push(...buildPointJacobian(bodyA, bodyB, rA, rB));

  // 2 angular constraints (perpendicular to hinge axis)
  // Find two vectors perpendicular to axis
  const perp1 = findPerpendicular(axisA);
  const perp2 = cross(axisA, perp1);

  for (const perp of [perp1, perp2]) {
    jacobians.push({
      linearA: { x: 0, y: 0, z: 0 },
      angularA: perp,
      linearB: { x: 0, y: 0, z: 0 },
      angularB: { x: -perp.x, y: -perp.y, z: -perp.z },
    });
  }

  return jacobians;
}

/** Build Jacobian for slider constraint (4 DOF) */
function buildSliderJacobians(
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  rA: Vec3,
  rB: Vec3,
  axisA: Vec3,
  axisB: Vec3
): Jacobian[] {
  const jacobians: Jacobian[] = [];

  // 2 linear constraints (perpendicular to slider axis)
  const perp1 = findPerpendicular(axisA);
  const perp2 = cross(axisA, perp1);

  for (const perp of [perp1, perp2]) {
    jacobians.push({
      linearA: perp,
      angularA: cross(rA, perp),
      linearB: { x: -perp.x, y: -perp.y, z: -perp.z },
      angularB: cross(perp, rB),
    });
  }

  // 2 angular constraints (perpendicular to slider axis)
  for (const perp of [perp1, perp2]) {
    jacobians.push({
      linearA: { x: 0, y: 0, z: 0 },
      angularA: perp,
      linearB: { x: 0, y: 0, z: 0 },
      angularB: { x: -perp.x, y: -perp.y, z: -perp.z },
    });
  }

  return jacobians;
}

/** Build Jacobian for fixed constraint (6 DOF) */
function buildFixedJacobians(
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  rA: Vec3,
  rB: Vec3
): Jacobian[] {
  const jacobians: Jacobian[] = [];

  // 3 linear
  jacobians.push(...buildPointJacobian(bodyA, bodyB, rA, rB));

  // 3 angular
  for (let i = 0; i < 3; i++) {
    const axis: Vec3 = i === 0 ? { x: 1, y: 0, z: 0 } : i === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
    jacobians.push({
      linearA: { x: 0, y: 0, z: 0 },
      angularA: axis,
      linearB: { x: 0, y: 0, z: 0 },
      angularB: { x: -axis.x, y: -axis.y, z: -axis.z },
    });
  }

  return jacobians;
}

/** Find a perpendicular vector to the given vector */
function findPerpendicular(v: Vec3): Vec3 {
  // Choose the axis with smallest absolute component
  const absX = Math.abs(v.x);
  const absY = Math.abs(v.y);
  const absZ = Math.abs(v.z);

  let perp: Vec3;
  if (absX < absY && absX < absZ) {
    perp = { x: 0, y: -v.z, z: v.y };
  } else if (absY < absZ) {
    perp = { x: v.z, y: 0, z: -v.x };
  } else {
    perp = { x: -v.y, y: v.x, z: 0 };
  }
  return normalize(perp);
}

/** Compute effective mass for a Jacobian row */
function computeEffectiveMass(
  jac: Jacobian,
  bodyA: RigidBody | null,
  bodyB: RigidBody | null
): number {
  let mass = 0;

  if (bodyA) {
    mass += bodyA.invMass;
    const angVel = cross(jac.angularA, bodyA.worldInvInertia ? mat3MulVec3(bodyA.worldInvInertia, jac.angularA) : { x: 0, y: 0, z: 0 });
    mass += dot(jac.angularA, angVel);
  }

  if (bodyB) {
    mass += bodyB.invMass;
    const angVel = cross(jac.angularB, bodyB.worldInvInertia ? mat3MulVec3(bodyB.worldInvInertia, jac.angularB) : { x: 0, y: 0, z: 0 });
    mass += dot(jac.angularB, angVel);
  }

  return mass > 0 ? 1 / mass : 0;
}

/** Compute bias for position correction (Baumgarte) */
function computeBias(
  jac: Jacobian,
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  error: number,
  dt: number,
  baumgarte: number = 0.2
): number {
  // Bias = -baumgarte * error / dt
  return -baumgarte * error / dt;
}

/** Prepare constraint for solving */
export function prepareConstraint(
  constraint: Constraint,
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  dt: number
): ConstraintRow[] {
  const rows: ConstraintRow[] = [];
  const anchorA = getWorldAnchor(bodyA, constraint.localAnchorA);
  const anchorB = getWorldAnchor(bodyB, constraint.localAnchorB);

  const rA = bodyA ? sub(anchorA, bodyA.position) : { x: 0, y: 0, z: 0 };
  const rB = bodyB ? sub(anchorB, bodyB.position) : { x: 0, y: 0, z: 0 };

  let jacobians: Jacobian[];

  switch (constraint.type) {
    case 'hinge': {
      const hc = constraint as HingeConstraint;
      const axisA = getWorldAxis(bodyA, hc.axisA);
      const axisB = getWorldAxis(bodyB, hc.axisB);
      jacobians = buildHingeJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
      break;
    }
    case 'ballSocket':
      jacobians = buildPointJacobian(bodyA, bodyB, rA, rB);
      break;
    case 'slider': {
      const sc = constraint as SliderConstraint;
      const axisA = getWorldAxis(bodyA, sc.axisA);
      const axisB = getWorldAxis(bodyB, sc.axisB);
      jacobians = buildSliderJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
      break;
    }
    case 'fixed':
      jacobians = buildFixedJacobians(bodyA, bodyB, rA, rB);
      break;
    default:
      return rows;
  }

  // Compute position error for each row
  for (let i = 0; i < jacobians.length; i++) {
    const jac = jacobians[i];
    const effectiveMass = computeEffectiveMass(jac, bodyA, bodyB);

    // Compute position error
    let error = 0;
    if (constraint.type === 'hinge' && i >= 3) {
      // Angular constraints for hinge
      const hc = constraint as HingeConstraint;
      const axisA = getWorldAxis(bodyA, hc.axisA);
      const axisB = getWorldAxis(bodyB, hc.axisB);
      const perp = i === 3 ? findPerpendicular(axisA) : cross(axisA, findPerpendicular(axisA));
      // Error is angle between projected axes
      error = Math.asin(Math.min(1, Math.max(-1, dot(cross(axisA, axisB), perp))));
    } else if (constraint.type === 'slider' && i < 2) {
      // Linear perpendicular constraints
      error = dot(sub(anchorB, anchorA), jac.linearA);
    } else if (constraint.type === 'slider' && i >= 2) {
      // Angular perpendicular constraints
      const sc = constraint as SliderConstraint;
      const axisA = getWorldAxis(bodyA, sc.axisA);
      const axisB = getWorldAxis(bodyB, sc.axisB);
      const perp = i === 2 ? findPerpendicular(axisA) : cross(axisA, findPerpendicular(axisA));
      error = Math.asin(Math.min(1, Math.max(-1, dot(cross(axisA, axisB), perp))));
    } else if (constraint.type === 'fixed' && i >= 3) {
      // Angular constraints for fixed
      // Simplified: just align orientations
      error = 0; // Would need quaternion difference
    } else {
      // Point-to-point linear error
      error = dot(sub(anchorB, anchorA), jac.linearA);
    }

    const bias = computeBias(jac, bodyA, bodyB, error, dt);

    rows.push({
      jacobian: jac,
      effectiveMass,
      bias,
      softness: constraint.softness,
      lowerLimit: -constraint.maxForce * dt,
      upperLimit: constraint.maxForce * dt,
      impulse: constraint.impulse[i] || 0,
    });
  }

  return rows;
}

/** Solve a single constraint row */
function solveRow(
  row: ConstraintRow,
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  velocities: Map<string, { linear: Vec3; angular: Vec3 }>
): number {
  const velA = bodyA ? velocities.get(bodyA.entityId)! : { linear: { x: 0, y: 0, z: 0 }, angular: { x: 0, y: 0, z: 0 } };
  const velB = bodyB ? velocities.get(bodyB.entityId)! : { linear: { x: 0, y: 0, z: 0 }, angular: { x: 0, y: 0, z: 0 } };

  // J * v
  const jv =
    dot(row.jacobian.linearA, velA.linear) +
    dot(row.jacobian.angularA, velA.angular) +
    dot(row.jacobian.linearB, velB.linear) +
    dot(row.jacobian.angularB, velB.angular);

  // Compute impulse
  let impulse = row.effectiveMass * (-jv + row.bias);

  // Apply softness
  if (row.softness > 0) {
    impulse /= (1 + row.softness * row.effectiveMass);
  }

  // Clamp impulse
  const oldImpulse = row.impulse;
  row.impulse = Math.max(row.lowerLimit, Math.min(row.upperLimit, oldImpulse + impulse));
  impulse = row.impulse - oldImpulse;

  // Apply impulse to velocities
  if (bodyA && impulse !== 0) {
    velA.linear = add(velA.linear, scale(row.jacobian.linearA, impulse * bodyA.invMass));
    if (bodyA.worldInvInertia) {
      const angImpulse = scale(row.jacobian.angularA, impulse);
      velA.angular = add(velA.angular, mat3MulVec3(bodyA.worldInvInertia, angImpulse));
    }
  }

  if (bodyB && impulse !== 0) {
    velB.linear = add(velB.linear, scale(row.jacobian.linearB, impulse * bodyB.invMass));
    if (bodyB.worldInvInertia) {
      const angImpulse = scale(row.jacobian.angularB, impulse);
      velB.angular = add(velB.angular, mat3MulVec3(bodyB.worldInvInertia, angImpulse));
    }
  }

  return impulse;
}

/** Solve all constraints */
export function solveConstraints(
  constraints: Constraint[],
  bodies: Map<string, RigidBody>,
  dt: number,
  iterations: number = 10
): Map<string, { linear: Vec3; angular: Vec3 }> {
  // Initialize velocities from bodies
  const velocities = new Map<string, { linear: Vec3; angular: Vec3 }>();
  for (const [id, body] of bodies) {
    velocities.set(id, {
      linear: { ...body.linearVelocity },
      angular: { ...body.angularVelocity },
    });
  }

  // Prepare constraint rows
  const allRows: { constraint: Constraint; rows: ConstraintRow[] }[] = [];
  for (const constraint of constraints) {
    const bodyA = constraint.bodyA ? bodies.get(constraint.bodyA) || null : null;
    const bodyB = constraint.bodyB ? bodies.get(constraint.bodyB) || null : null;

    // Skip if both bodies are static or missing
    if ((!bodyA || bodyA.mass === 0) && (!bodyB || bodyB.mass === 0)) continue;

    const rows = prepareConstraint(constraint, bodyA, bodyB, dt);
    if (rows.length > 0) {
      allRows.push({ constraint, rows });
    }
  }

  // Iterative solving
  for (let iter = 0; iter < iterations; iter++) {
    for (const { constraint, rows } of allRows) {
      const bodyA = constraint.bodyA ? bodies.get(constraint.bodyA) || null : null;
      const bodyB = constraint.bodyB ? bodies.get(constraint.bodyB) || null : null;

      for (const row of rows) {
        solveRow(row, bodyA, bodyB, velocities);
      }

      // Update constraint impulse array
      constraint.impulse = rows.map(r => r.impulse);
    }
  }

  return velocities;
}

/** Apply solved velocities to bodies */
export function applyConstraintVelocities(
  bodies: Map<string, RigidBody>,
  velocities: Map<string, { linear: Vec3; angular: Vec3 }>
): Map<string, RigidBody> {
  const newBodies = new Map(bodies);

  for (const [id, vel] of velocities) {
    const body = newBodies.get(id);
    if (body) {
      newBodies.set(id, {
        ...body,
        linearVelocity: vel.linear,
        angularVelocity: vel.angular,
      });
    }
  }

  return newBodies;
}

/** Warm start constraints (apply previous impulses) */
export function warmStartConstraints(
  constraints: Constraint[],
  bodies: Map<string, RigidBody>,
  dt: number
): void {
  for (const constraint of constraints) {
    const bodyA = constraint.bodyA ? bodies.get(constraint.bodyA) || null : null;
    const bodyB = constraint.bodyB ? bodies.get(constraint.bodyB) || null : null;

    if ((!bodyA || bodyA.mass === 0) && (!bodyB || bodyB.mass === 0)) continue;

    const anchorA = getWorldAnchor(bodyA, constraint.localAnchorA);
    const anchorB = getWorldAnchor(bodyB, constraint.localAnchorB);
    const rA = bodyA ? sub(anchorA, bodyA.position) : { x: 0, y: 0, z: 0 };
    const rB = bodyB ? sub(anchorB, bodyB.position) : { x: 0, y: 0, z: 0 };

    let jacobians: Jacobian[];
    switch (constraint.type) {
      case 'hinge': {
        const hc = constraint as HingeConstraint;
        const axisA = getWorldAxis(bodyA, hc.axisA);
        const axisB = getWorldAxis(bodyB, hc.axisB);
        jacobians = buildHingeJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
        break;
      }
      case 'ballSocket':
        jacobians = buildPointJacobian(bodyA, bodyB, rA, rB);
        break;
      case 'slider': {
        const sc = constraint as SliderConstraint;
        const axisA = getWorldAxis(bodyA, sc.axisA);
        const axisB = getWorldAxis(bodyB, sc.axisB);
        jacobians = buildSliderJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
        break;
      }
      case 'fixed':
        jacobians = buildFixedJacobians(bodyA, bodyB, rA, rB);
        break;
      default:
        continue;
    }

    for (let i = 0; i < jacobians.length && i < constraint.impulse.length; i++) {
      const impulse = constraint.impulse[i];
      if (impulse === 0) continue;

      const jac = jacobians[i];
      if (bodyA) {
        bodyA.linearVelocity = add(bodyA.linearVelocity, scale(jac.linearA, impulse * bodyA.invMass));
        if (bodyA.worldInvInertia) {
          bodyA.angularVelocity = add(bodyA.angularVelocity, mat3MulVec3(bodyA.worldInvInertia, scale(jac.angularA, impulse)));
        }
      }
      if (bodyB) {
        bodyB.linearVelocity = add(bodyB.linearVelocity, scale(jac.linearB, impulse * bodyB.invMass));
        if (bodyB.worldInvInertia) {
          bodyB.angularVelocity = add(bodyB.angularVelocity, mat3MulVec3(bodyB.worldInvInertia, scale(jac.angularB, impulse)));
        }
      }
    }
  }
}

/** Update hinge angle from body orientations */
export function updateHingeAngle(constraint: HingeConstraint, bodyA: RigidBody | null, bodyB: RigidBody | null): number {
  if (!bodyA || !bodyB) return constraint.angle;

  const axisA = getWorldAxis(bodyA, constraint.axisA);
  const axisB = getWorldAxis(bodyB, constraint.axisB);

  // Find reference vectors perpendicular to axis
  const refA = findPerpendicular(axisA);
  const refB = findPerpendicular(axisB);

  // Project reference vectors onto plane perpendicular to axis
  const projA = normalize(sub(refA, scale(axisA, dot(refA, axisA))));
  const projB = normalize(sub(refB, scale(axisB, dot(refB, axisB))));

  if (length(projA) < 0.001 || length(projB) < 0.001) return constraint.angle;

  // Compute angle
  const dotProd = Math.max(-1, Math.min(1, dot(projA, projB)));
  let angle = Math.acos(dotProd);

  // Determine sign
  const crossProd = cross(projA, projB);
  if (dot(crossProd, axisA) < 0) angle = -angle;

  return angle;
}

/** Apply hinge motor */
export function applyHingeMotor(
  constraint: HingeConstraint,
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  dt: number
): void {
  if (!constraint.motor.enabled || !bodyA || !bodyB) return;

  const axisA = getWorldAxis(bodyA, constraint.axisA);
  const axisB = getWorldAxis(bodyB, constraint.axisB);

  // Relative angular velocity around hinge axis
  const relAngVel = dot(sub(bodyB.angularVelocity, bodyA.angularVelocity), axisA);

  // Motor force
  const targetVel = constraint.motor.targetVelocity;
  const maxForce = constraint.motor.maxForce;
  const error = targetVel - relAngVel;

  // Simple PD motor
  const kp = 1000;
  const kd = 100;
  let force = kp * error * dt - kd * relAngVel * dt;

  force = Math.max(-maxForce, Math.min(maxForce, force));

  // Apply torque
  if (bodyA.mass > 0) {
    const torque = scale(axisA, force);
    bodyA.angularVelocity = add(bodyA.angularVelocity, mat3MulVec3(bodyA.worldInvInertia!, torque));
  }
  if (bodyB.mass > 0) {
    const torque = scale(axisA, -force);
    bodyB.angularVelocity = add(bodyB.angularVelocity, mat3MulVec3(bodyB.worldInvInertia!, torque));
  }
}

/** Apply slider motor */
export function applySliderMotor(
  constraint: SliderConstraint,
  bodyA: RigidBody | null,
  bodyB: RigidBody | null,
  dt: number
): void {
  if (!bodyA || !bodyB) return;

  const axisA = getWorldAxis(bodyA, constraint.axisA);
  const axisB = getWorldAxis(bodyB, constraint.axisB);

  // Linear motor
  if (constraint.linearMotor.enabled) {
    const relLinVel = dot(sub(bodyB.linearVelocity, bodyA.linearVelocity), axisA);
    const error = constraint.linearMotor.targetVelocity - relLinVel;
    const maxForce = constraint.linearMotor.maxForce;
    let force = error * 1000 * dt;
    force = Math.max(-maxForce, Math.min(maxForce, force));

    if (bodyA.mass > 0) bodyA.linearVelocity = add(bodyA.linearVelocity, scale(axisA, force * bodyA.invMass));
    if (bodyB.mass > 0) bodyB.linearVelocity = add(bodyB.linearVelocity, scale(axisA, -force * bodyB.invMass));
  }

  // Angular motor
  if (constraint.angularMotor.enabled) {
    const relAngVel = dot(sub(bodyB.angularVelocity, bodyA.angularVelocity), axisA);
    const error = constraint.angularMotor.targetVelocity - relAngVel;
    const maxForce = constraint.angularMotor.maxForce;
    let force = error * 1000 * dt;
    force = Math.max(-maxForce, Math.min(maxForce, force));

    if (bodyA.mass > 0) {
      const torque = scale(axisA, force);
      bodyA.angularVelocity = add(bodyA.angularVelocity, mat3MulVec3(bodyA.worldInvInertia!, torque));
    }
    if (bodyB.mass > 0) {
      const torque = scale(axisA, -force);
      bodyB.angularVelocity = add(bodyB.angularVelocity, mat3MulVec3(bodyB.worldInvInertia!, torque));
    }
  }
}

/** Re-export vector math */
export {
  Vec3, Quat, Mat3,
  dot, cross, length, normalize, sub, add, scale, mul,
  mat3FromQuat, mat3MulVec3, rotateVec3,
} from './vector3.js';
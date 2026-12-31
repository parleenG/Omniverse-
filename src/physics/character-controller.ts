/**
 * Character Controller for Omniverse Chronicles physics engine.
 * Capsule-based character with slope limiting, step height, ground detection.
 * Deterministic, immutable operations.
 */

import { Vec3, Quat, dot, length, normalize, sub, add, scale, cross, distanceSq } from './vector3.js';
import { RigidBody } from './rigid-body.js';
import { Collider } from './collider.js';
import { raycastWorld, PhysicsWorldState } from './physics-world.js';

/** Character controller configuration */
export interface CharacterControllerConfig {
  /** Character capsule radius */
  radius: number;
  /** Character capsule half-height (excluding hemispheres) */
  halfHeight: number;
  /** Maximum slope angle (radians) character can walk up */
  maxSlopeAngle: number;
  /** Maximum step height character can climb */
  stepHeight: number;
  /** Maximum step down height */
  stepDownHeight: number;
  /** Jump velocity */
  jumpVelocity: number;
  /** Gravity multiplier */
  gravityScale: number;
  /** Air control factor (0-1) */
  airControl: number;
  /** Ground friction */
  groundFriction: number;
  /** Maximum ground speed */
  maxGroundSpeed: number;
  /** Maximum air speed */
  maxAirSpeed: number;
  /** Acceleration time to max speed (seconds) */
  accelerationTime: number;
  /** Deceleration time (seconds) */
  decelerationTime: number;
  /** Layer mask for ground detection */
  groundLayerMask: number;
  /** Contact offset for ground detection */
  groundCheckDistance: number;
  /** Enable sliding on steep slopes */
  slideOnSlopes: boolean;
  /** Minimum dot product for ground (cos of max angle) */
  minGroundDot: number;
}

/** Default character controller config */
export const DEFAULT_CHARACTER_CONFIG: CharacterControllerConfig = {
  radius: 0.5,
  halfHeight: 1.0,
  maxSlopeAngle: Math.PI / 3, // 60 degrees
  stepHeight: 0.3,
  stepDownHeight: 0.5,
  jumpVelocity: 8.0,
  gravityScale: 1.0,
  airControl: 0.1,
  groundFriction: 10.0,
  maxGroundSpeed: 6.0,
  maxAirSpeed: 4.0,
  accelerationTime: 0.1,
  decelerationTime: 0.05,
  groundLayerMask: 0xFFFFFFFF,
  groundCheckDistance: 0.1,
  slideOnSlopes: true,
  minGroundDot: 0.5, // cos(60°)
};

/** Character controller state */
export interface CharacterControllerState {
  /** Unique ID */
  id: string;
  /** Current position */
  position: Vec3;
  /** Current velocity */
  velocity: Vec3;
  /** Current rotation (yaw only for character) */
  rotation: Quat;
  /** Whether character is on ground */
  grounded: boolean;
  /** Ground normal */
  groundNormal: Vec3;
  /** Ground body ID */
  groundBodyId: string | null;
  /** Time since last ground contact */
  groundTime: number;
  /** Whether jumping */
  jumping: boolean;
  /** Jump cooldown timer */
  jumpCooldown: number;
  /** Input direction (normalized) */
  inputDirection: Vec3;
  /** Input jump pressed */
  inputJump: boolean;
  /** Configuration */
  config: CharacterControllerConfig;
  /** Collider ID in physics world */
  colliderId: string | null;
  /** Body ID in physics world */
  bodyId: string | null;
}

/** Character controller result after step */
export interface CharacterControllerResult {
  /** New state */
  state: CharacterControllerState;
  /** Whether position changed */
  moved: boolean;
  /** Whether jumped this frame */
  jumped: boolean;
  /** Ground hit info */
  groundHit: GroundHitInfo | null;
  /** Wall hits for sliding */
  wallHits: WallHitInfo[];
}

/** Ground hit information */
export interface GroundHitInfo {
  /** Hit point */
  point: Vec3;
  /** Hit normal */
  normal: Vec3;
  /** Distance to ground */
  distance: number;
  /** Body ID */
  bodyId: string;
  /** Collider ID */
  colliderId: string;
  /** Whether walkable */
  walkable: boolean;
}

/** Wall hit information */
export interface WallHitInfo {
  /** Hit point */
  point: Vec3;
  /** Hit normal */
  normal: Vec3;
  /** Distance */
  distance: number;
  /** Body ID */
  bodyId: string;
}

/** Create character controller */
export function createCharacterController(
  id: string,
  position: Vec3,
  config: Partial<CharacterControllerConfig> = {}
): CharacterControllerState {
  const fullConfig = { ...DEFAULT_CHARACTER_CONFIG, ...config };
  fullConfig.minGroundDot = Math.cos(fullConfig.maxSlopeAngle);

  return {
    id,
    position,
    velocity: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    grounded: false,
    groundNormal: { x: 0, y: 1, z: 0 },
    groundBodyId: null,
    groundTime: 0,
    jumping: false,
    jumpCooldown: 0,
    inputDirection: { x: 0, y: 0, z: 0 },
    inputJump: false,
    config: fullConfig,
    colliderId: null,
    bodyId: null,
  };
}

/** Set input for character */
export function setCharacterInput(
  state: CharacterControllerState,
  input: { direction?: Vec3; jump?: boolean }
): CharacterControllerState {
  return {
    ...state,
    inputDirection: input.direction ? normalize(input.direction) : state.inputDirection,
    inputJump: input.jump ?? state.inputJump,
  };
}

/** Step character controller */
export function stepCharacterController(
  state: CharacterControllerState,
  world: PhysicsWorldState,
  dt: number
): CharacterControllerResult {
  let currentState = { ...state };
  const config = currentState.config;

  // Update jump cooldown
  if (currentState.jumpCooldown > 0) {
    currentState = { ...currentState, jumpCooldown: currentState.jumpCooldown - dt };
  }

  // Ground check
  const groundHit = checkGround(currentState, world);
  const wasGrounded = currentState.grounded;

  if (groundHit) {
    currentState = {
      ...currentState,
      grounded: true,
      groundNormal: groundHit.normal,
      groundBodyId: groundHit.bodyId,
      groundTime: currentState.groundTime + dt,
    };
  } else {
    currentState = {
      ...currentState,
      grounded: false,
      groundNormal: { x: 0, y: 1, z: 0 },
      groundBodyId: null,
      groundTime: 0,
    };
  }

  // Handle jumping
  let jumped = false;
  if (currentState.inputJump && currentState.grounded && currentState.jumpCooldown <= 0) {
    currentState = {
      ...currentState,
      velocity: { x: currentState.velocity.x, y: config.jumpVelocity, z: currentState.velocity.z },
      grounded: false,
      jumping: true,
      jumpCooldown: 0.1,
    };
    jumped = true;
  } else if (!currentState.inputJump) {
    currentState = { ...currentState, jumping: false };
  }

  // Compute target velocity
  const targetVelocity = computeTargetVelocity(currentState, config);

  // Accelerate towards target
  currentState = accelerate(currentState, targetVelocity, dt, config);

  // Apply gravity
  if (!currentState.grounded) {
    currentState = applyGravity(currentState, world.config.gravity, dt, config);
  }

  // Move character (capsule cast)
  const moveResult = moveCharacter(currentState, world, dt);
  currentState = moveResult.state;

  // Handle slope sliding
  if (currentState.grounded && config.slideOnSlopes) {
    currentState = handleSlopeSliding(currentState, config);
  }

  // Step up/down
  currentState = handleStepping(currentState, world, dt);

  // Final ground check
  const finalGroundHit = checkGround(currentState, world);
  if (finalGroundHit) {
    currentState = {
      ...currentState,
      grounded: true,
      groundNormal: finalGroundHit.normal,
      groundBodyId: finalGroundHit.bodyId,
    };
  }

  // Wall hits for sliding
  const wallHits = findWallHits(currentState, world);

  return {
    state: currentState,
    moved: distanceSq(currentState.position, state.position) > 0.0001,
    jumped,
    groundHit: finalGroundHit,
    wallHits,
  };
}

/** Compute target velocity from input */
function computeTargetVelocity(state: CharacterControllerState, config: CharacterControllerConfig): Vec3 {
  if (length(state.inputDirection) === 0) {
    return { x: 0, y: state.velocity.y, z: 0 };
  }

  const maxSpeed = state.grounded ? config.maxGroundSpeed : config.maxAirSpeed;
  const horizontal = { x: state.inputDirection.x, y: 0, z: state.inputDirection.z };
  const horizontalLen = length(horizontal);

  if (horizontalLen === 0) {
    return { x: 0, y: state.velocity.y, z: 0 };
  }

  const horizontalNorm = scale(horizontal, 1 / horizontalLen);
  const targetHorizontal = scale(horizontalNorm, maxSpeed);

  return {
    x: targetHorizontal.x,
    y: state.velocity.y,
    z: targetHorizontal.z,
  };
}

/** Accelerate towards target velocity */
function accelerate(
  state: CharacterControllerState,
  target: Vec3,
  dt: number,
  config: CharacterControllerConfig
): CharacterControllerState {
  const isGrounded = state.grounded;
  const accelTime = isGrounded ? config.accelerationTime : config.accelerationTime / config.airControl;
  const decelTime = isGrounded ? config.decelerationTime : config.decelerationTime / config.airControl;

  const targetHoriz = { x: target.x, y: 0, z: target.z };
  const currentHoriz = { x: state.velocity.x, y: 0, z: state.velocity.z };

  const targetSpeed = length(targetHoriz);
  const currentSpeed = length(currentHoriz);

  let newHoriz: Vec3;

  if (targetSpeed === 0) {
    // Decelerate
    if (currentSpeed > 0) {
      const decelRate = currentSpeed / decelTime;
      const newSpeed = Math.max(0, currentSpeed - decelRate * dt);
      const dir = scale(currentHoriz, 1 / currentSpeed);
      newHoriz = scale(dir, newSpeed);
    } else {
      newHoriz = { x: 0, y: 0, z: 0 };
    }
  } else {
    // Accelerate towards target
    const accelRate = targetSpeed / accelTime;
    const toTarget = sub(targetHoriz, currentHoriz);
    const toTargetLen = length(toTarget);

    if (toTargetLen > 0) {
      const dir = scale(toTarget, 1 / toTargetLen);
      const maxChange = accelRate * dt;
      const change = Math.min(maxChange, toTargetLen);
      newHoriz = add(currentHoriz, scale(dir, change));
    } else {
      newHoriz = currentHoriz;
    }
  }

  return {
    ...state,
    velocity: { x: newHoriz.x, y: state.velocity.y, z: newHoriz.z },
  };
}

/** Apply gravity */
function applyGravity(
  state: CharacterControllerState,
  gravity: Vec3,
  dt: number,
  config: CharacterControllerConfig
): CharacterControllerState {
  const gravityForce = scale(gravity, config.gravityScale);
  return {
    ...state,
    velocity: add(state.velocity, scale(gravityForce, dt)),
  };
}

/** Check ground using raycast and capsule cast */
function checkGround(
  state: CharacterControllerState,
  world: PhysicsWorldState
): GroundHitInfo | null {
  const config = state.config;
  const capsuleBottom = add(state.position, { x: 0, y: -config.halfHeight, z: 0 });
  const rayOrigin = add(capsuleBottom, { x: 0, y: config.groundCheckDistance, z: 0 });
  const rayDir = { x: 0, y: -1, z: 0 };
  const maxDist = config.groundCheckDistance + config.radius + 0.01;

  // Raycast down
  const rayHit = raycastWorld(world, rayOrigin, rayDir, maxDist, config.groundLayerMask);

  if (rayHit.hit && rayHit.normal) {
    const walkable = dot(rayHit.normal, { x: 0, y: 1, z: 0 }) >= config.minGroundDot;
    return {
      point: rayHit.point!,
      normal: rayHit.normal,
      distance: rayHit.distance!,
      bodyId: rayHit.bodyId!,
      colliderId: rayHit.colliderId!,
      walkable,
    };
  }

  // Capsule cast for better ground detection on edges
  // (simplified - would use proper capsule cast in production)
  return null;
}

/** Move character using capsule sweep */
function moveCharacter(
  state: CharacterControllerState,
  world: PhysicsWorldState,
  dt: number
): { state: CharacterControllerState; hit: boolean; normal?: Vec3 } {
  const config = state.config;
  const displacement = scale(state.velocity, dt);
  const moveDist = length(displacement);

  if (moveDist < 0.0001) {
    return { state, hit: false };
  }

  const moveDir = normalize(displacement);
  const startTop = add(state.position, { x: 0, y: config.halfHeight, z: 0 });
  const startBottom = add(state.position, { x: 0, y: -config.halfHeight, z: 0 });
  const endTop = add(startTop, displacement);
  const endBottom = add(startBottom, displacement);

  // Sweep capsule - simplified to raycast for now
  // In production, use proper capsule cast against broad phase
  const sweepHit = raycastWorld(
    world,
    state.position,
    moveDir,
    moveDist + config.radius,
    config.groundLayerMask
  );

  let newPosition = state.position;
  let hit = false;
  let hitNormal: Vec3 | undefined;

  if (sweepHit.hit && sweepHit.distance !== undefined && sweepHit.distance < moveDist + config.radius) {
    // Hit something - slide along wall
    hit = true;
    hitNormal = sweepHit.normal;

    // Project displacement onto wall plane
    const slideDist = Math.max(0, sweepHit.distance - config.radius);
    newPosition = add(state.position, scale(moveDir, slideDist));

    // Slide remaining distance along wall
    const remaining = moveDist - slideDist;
    if (remaining > 0.001 && hitNormal) {
      const slideDir = normalize(sub(moveDir, scale(hitNormal, dot(moveDir, hitNormal))));
      if (length(slideDir) > 0.001) {
        const slideHit = raycastWorld(world, newPosition, slideDir, remaining, config.groundLayerMask);
        if (slideHit.hit && slideHit.distance !== undefined && slideHit.distance < remaining) {
          newPosition = add(newPosition, scale(slideDir, slideHit.distance));
        } else {
          newPosition = add(newPosition, scale(slideDir, remaining));
        }
      }
    }
  } else {
    newPosition = add(state.position, displacement);
  }

  // Clamp to ground if grounded
  let finalPosition = newPosition;
  if (state.grounded) {
    const groundHit = checkGround({ ...state, position: newPosition }, world);
    if (groundHit && groundHit.walkable) {
      finalPosition = { x: newPosition.x, y: groundHit.point.y + config.halfHeight, z: newPosition.z };
    }
  }

  return {
    state: { ...state, position: finalPosition },
    hit,
    normal: hitNormal,
  };
}

/** Handle slope sliding */
function handleSlopeSliding(
  state: CharacterControllerState,
  config: CharacterControllerConfig
): CharacterControllerState {
  const groundDot = dot(state.groundNormal, { x: 0, y: 1, z: 0 });

  if (groundDot < config.minGroundDot && groundDot > 0) {
    // Sliding on slope
    const slideDir = normalize(sub(
      { x: 0, y: 1, z: 0 },
      scale(state.groundNormal, groundDot)
    ));

    const slideAccel = 9.81 * (1 - groundDot) * 0.5;
    const slideVel = scale(slideDir, slideAccel);

    return {
      ...state,
      velocity: add(state.velocity, scale(slideVel, 1/60)), // Approximate dt
    };
  }

  return state;
}

/** Handle step up/down */
function handleStepping(
  state: CharacterControllerState,
  world: PhysicsWorldState,
  dt: number
): CharacterControllerState {
  const config = state.config;

  if (!state.grounded) return state;

  // Check for step up in movement direction
  const horizVel = { x: state.velocity.x, y: 0, z: state.velocity.z };
  const speed = length(horizVel);

  if (speed < 0.1) return state;

  const moveDir = normalize(horizVel);
  const checkDist = config.radius + 0.1;

  // Raycast at foot level for step up
  const footOrigin = add(state.position, { x: 0, y: -config.halfHeight + 0.05, z: 0 });
  const stepUpHit = raycastWorld(world, footOrigin, moveDir, checkDist, config.groundLayerMask);

  if (stepUpHit.hit && stepUpHit.point) {
    const stepHeight = stepUpHit.point.y - (state.position.y - config.halfHeight);

    if (stepHeight > 0.05 && stepHeight <= config.stepHeight) {
      // Try to step up
      const topOrigin = add(state.position, { x: 0, y: config.halfHeight - stepHeight + 0.05, z: 0 });
      const topHit = raycastWorld(world, topOrigin, moveDir, checkDist, config.groundLayerMask);

      if (!topHit.hit) {
        // Clear above - can step up
        const newPos = { x: state.position.x, y: state.position.y + stepHeight, z: state.position.z };
        return { ...state, position: newPos };
      }
    }
  }

  // Check for step down
  const downOrigin = add(state.position, { x: 0, y: -config.halfHeight + 0.1, z: 0 });
  const downDir = { x: 0, y: -1, z: 0 };
  const downHit = raycastWorld(world, downOrigin, downDir, config.stepDownHeight, config.groundLayerMask);

  if (!downHit.hit) {
    // No ground ahead - check if we should step down
    const forwardDownOrigin = add(state.position, { x: 0, y: -config.halfHeight + config.stepDownHeight, z: 0 });
    const forwardDownHit = raycastWorld(world, forwardDownOrigin, moveDir, checkDist, config.groundLayerMask);

    if (forwardDownHit.hit && forwardDownHit.point) {
      const dropHeight = (state.position.y - config.halfHeight) - forwardDownHit.point.y;
      if (dropHeight > 0.05 && dropHeight <= config.stepDownHeight) {
        const newPos = { x: state.position.x, y: forwardDownHit.point.y + config.halfHeight, z: state.position.z };
        return { ...state, position: newPos };
      }
    }
  }

  return state;
}

/** Find wall hits for sliding */
function findWallHits(
  state: CharacterControllerState,
  world: PhysicsWorldState
): WallHitInfo[] {
  const config = state.config;
  const hits: WallHitInfo[] = [];

  // Check around capsule at waist height
  const waistHeight = state.position.y;
  const directions = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
  ];

  for (const dir of directions) {
    const origin = add(state.position, { x: 0, y: 0, z: 0 });
    const hit = raycastWorld(world, origin, dir, config.radius + 0.1, config.groundLayerMask);

    if (hit.hit && hit.point && hit.normal) {
      hits.push({
        point: hit.point,
        normal: hit.normal,
        distance: hit.distance!,
        bodyId: hit.bodyId!,
      });
    }
  }

  return hits;
}

/** Update character rotation to face movement direction */
export function updateCharacterRotation(
  state: CharacterControllerState,
  dt: number,
  turnSpeed: number = 10
): CharacterControllerState {
  const horizVel = { x: state.velocity.x, y: 0, z: state.velocity.z };
  const speed = length(horizVel);

  if (speed < 0.1) return state;

  const targetDir = normalize(horizVel);
  const targetYaw = Math.atan2(targetDir.x, targetDir.z);

  // Current yaw
  const currentYaw = Math.atan2(
    2 * (state.rotation.w * state.rotation.y + state.rotation.x * state.rotation.z),
    1 - 2 * (state.rotation.y * state.rotation.y + state.rotation.z * state.rotation.z)
  );

  // Smooth rotation
  let deltaYaw = targetYaw - currentYaw;
  while (deltaYaw > Math.PI) deltaYaw -= 2 * Math.PI;
  while (deltaYaw < -Math.PI) deltaYaw += 2 * Math.PI;

  const maxDelta = turnSpeed * dt;
  const clampedDelta = Math.max(-maxDelta, Math.min(maxDelta, deltaYaw));
  const newYaw = currentYaw + clampedDelta;

  // Convert yaw to quaternion
  const halfYaw = newYaw * 0.5;
  const newRotation = {
    x: 0,
    y: Math.sin(halfYaw),
    z: 0,
    w: Math.cos(halfYaw),
  };

  return { ...state, rotation: newRotation };
}

/** Sync character with physics body */
export function syncWithPhysicsBody(
  state: CharacterControllerState,
  body: RigidBody
): CharacterControllerState {
  return {
    ...state,
    position: body.position,
    velocity: body.linearVelocity,
    rotation: body.rotation,
  };
}

/** Apply character velocity to physics body */
export function applyToPhysicsBody(
  state: CharacterControllerState,
  body: RigidBody
): RigidBody {
  return {
    ...body,
    position: state.position,
    linearVelocity: state.velocity,
    rotation: state.rotation,
    angularVelocity: { x: 0, y: 0, z: 0 }, // Character doesn't rotate physically
  };
}

/** Re-export vector math */
export {
  Vec3, Quat,
  dot, length, normalize, sub, add, scale, cross, distanceSq,
} from './vector3.js';
/**
 * Virtual Joystick for touch input.
 *
 * Two joysticks: left for movement, right for camera look.
 * Designed for accessibility with adjustable touch targets.
 *
 * Deterministic, immutable operations.
 */

import { vec3, length, normalize } from '../physics/vector3.js';

/** Two-finger virtual joystick state */
export interface VirtualJoystickState {
  /** X axis (-1 to 1) */
  x: number;
  /** Y axis (-1 to 1) */
  y: number;
  /** Whether the joystick is active (finger is within the dead zone area) */
  active: boolean;
  /** Finger identifier */
  pointerId: number;
  /** Angle in radians from vertical/horizontal */
  angle: number;
  /** Magnitude 0-1 */
  magnitude: number;
}

/** Virtual joystick hit area configuration */
export interface JoystickConfig {
  /** Radius of the outer circle in pixels */
  outerRadius: number;
  /** Radius of the inner dead zone in pixels */
  innerRadius: number;
  /** Base touch target radius scaled by accessibility */
  touchRadius: number;
  /** Margin from edges in pixels */
  margin: number;
}

export const DEFAULT_JOYSTICK_CONFIG: JoystickConfig = {
  outerRadius: 80,
  innerRadius: 30,
  touchRadius: 60,
  margin: 20,
};

/** Create a new virtual joystick state */
export function createVirtualJoystickState(): VirtualJoystickState {
  return { x: 0, y: 0, active: false, pointerId: -1, angle: 0, magnitude: 0 };
}

/** Compute joystick delta from finger position relative to center */
export function computeJoystickDelta(
  fingerX: number,
  fingerY: number,
  centerX: number,
  centerY: number,
  config: JoystickConfig = DEFAULT_JOYSTICK_CONFIG
): { x: number; y: number; angle: number; magnitude: number } {
  const dx = fingerX - centerX;
  const dy = fingerY - centerY;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const maxRadius = config.outerRadius;

  let clampedX = 0;
  let clampedY = 0;
  let angle = 0;
  let magnitude = 0;

  if (dist > config.innerRadius && dist <= maxRadius) {
    const clampedDist = Math.min(dist, maxRadius);
    const signX = dx >= 0 ? 1 : -1;
    const signY = dy >= 0 ? 1 : -1;
    const normDist = clampedDist / maxRadius;
    clampedX = signX * normDist;
    clampedY = -signY * normDist; // Invert Y for screen coords
    angle = Math.atan2(dy, dx);
    magnitude = normDist;
  } else if (dist <= config.innerRadius) {
    // Dead zone - return origin
    clampedX = 0;
    clampedY = 0;
    magnitude = 0;
  } else {
    // Outside outer radius - clamp to outer radius
    const signX = dx >= 0 ? 1 : -1;
    const signY = dy >= 0 ? 1 : -1;
    clampedX = signX * (maxRadius / maxRadius);
    clampedY = -signY * (maxRadius / maxRadius);
    angle = Math.atan2(dy, dx);
    magnitude = 1.0;
  }

  return { x: clampedX, y: clampedY, angle, magnitude };
}

/** Apply joystick delta to an existing state (immutable) */
export function applyJoystickDelta(
  state: VirtualJoystickState,
  deltaX: number,
  deltaY: number,
  config: JoystickConfig = DEFAULT_JOYSTICK_CONFIG
): VirtualJoystickState {
  const { x, y, magnitude, angle } = computeJoystickDeltaFromChanges(
    state.x, state.y, deltaX, deltaY, config
  );
  return { x, y, active: magnitude > 0, pointerId: state.pointerId, angle, magnitude };
}

/** Compute joystick from delta changes */
function computeJoystickDeltaFromChanges(
  oldX: number,
  oldY: number,
  deltaX: number,
  deltaY: number,
  config: JoystickConfig
): { x: number; y: number; angle: number; magnitude: number } {
  let newX = oldX + deltaX;
  let newY = oldY + deltaY;

  const maxRadius = config.outerRadius;
  const dist = Math.sqrt(newX * newX + newY * newY);

  if (dist > maxRadius) {
    const scaleFactor = maxRadius / dist;
    newX *= scaleFactor;
    newY *= scaleFactor;
  }

  const signX = newX >= 0 ? 1 : -1;
  const signY = newY >= 0 ? 1 : -1;
  const normDist = Math.min(dist / maxRadius, 1.0);
  const magnitude = normDist;
  const clampedX = signX * normDist;
  const clampedY = -signY * normDist; // Invert Y for screen coords
  const a = Math.atan2(newY, newX);

  return { x: clampedX, y: clampedY, angle: a, magnitude };
}

/** Set joystick position (e.g., from touch move event) - immutable */
export function setJoystickPosition(
  fingerX: number,
  fingerY: number,
  centerX: number,
  centerY: number,
  radius: number,
  config: JoystickConfig = DEFAULT_JOYSTICK_CONFIG
): VirtualJoystickState {
  const delta = computeJoystickDelta(fingerX, fingerY, centerX, centerY, config);
  return createVirtualJoystickState().x !== 0 || createVirtualJoystickState().y !== 0
    ? { x: delta.x, y: delta.y, active: true, pointerId: -1, angle: delta.angle, magnitude: delta.magnitude }
    : createVirtualJoystickState();
}

/** Return joystick to center (reset) - immutable */
export function resetJoystick(): VirtualJoystickState {
  return createVirtualJoystickState();
}

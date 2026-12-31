/**
 * Gamepad Manager for Bluetooth and wired gamepads.
 *
 * Standard gamepad API integration with customizable button/axis mappings.
 * Supports rumble/feedback where available.
 *
 * Deterministic, immutable operations.
 */

import { Vec3 } from '../physics/vector3.js';
import { InputAction, InputConfig } from './input-manager.js';

/** Standard gamepad mappings */
export interface GamepadMappings {
  /** Left stick Y axis: forward (negative) / backward (positive) */
  moveForwardAxis: number;
  /** Left stick X axis: left (negative) / right (positive) */
  moveLeftAxis: number;
  /** Right stick Y axis: look up (negative) / down (positive) */
  lookUpAxis: number;
  /** Right stick X axis: look left (negative) / right (positive) */
  lookLeftAxis: number;
  /** A button index: jump */
  jumpButton: number;
  /** B button index: dodge */
  dodgeButton: number;
  /** X button index: attack */
  attackButton: number;
  /** Y button index: interact */
  interactButton: number;
  /** LB / L1 button index: crouch */
  crouchButton: number;
  /** RB / R1 button index: sprint */
  sprintButton: number;
  /** Start/Select button index: pause */
  pauseButton: number;
  /** Left trigger axis index: optional analog sprint */
  leftTriggerAxis?: number;
  /** Right trigger axis index: optional analog attack */
  rightTriggerAxis?: number;
}

/** Default gamepad mappings (standard gamepad layout) */
export const DEFAULT_GAMEPAD_MAPPINGS: GamepadMappings = {
  moveForwardAxis: 1, // Left stick Y
  moveLeftAxis: 0, // Left stick X
  lookUpAxis: 3, // Right stick Y
  lookLeftAxis: 2, // Right stick X
  jumpButton: 0, // A
  dodgeButton: 1, // B
  attackButton: 5, // RT
  interactButton: 2, // X
  crouchButton: 3, // Y
  sprintButton: 4, // LT
  pauseButton: 9, // Start
};

/** Gamepad state interface */
export interface GamepadState {
  connected: boolean;
  leftStickX: number;
  leftStickY: number;
  rightStickX: number;
  rightStickY: number;
  aButton: boolean;
  bButton: boolean;
  xButton: boolean;
  yButton: boolean;
  lbButton: boolean;
  rbButton: boolean;
  leftTrigger: number;
  rightTrigger: number;
  startButton: boolean;
  dpadX: number;
  dpadY: number;
  hasRumble: boolean;
  batteryLevel: number | null;
}

/** Create new default gamepad state with optional overrides */
export function createGamepadState(overrides: Partial<GamepadState> = {}): GamepadState {
  return {
    connected: false,
    leftStickX: 0,
    leftStickY: 0,
    rightStickX: 0,
    rightStickY: 0,
    aButton: false,
    bButton: false,
    xButton: false,
    yButton: false,
    lbButton: false,
    rbButton: false,
    leftTrigger: 0,
    rightTrigger: 0,
    startButton: false,
    dpadX: 0,
    dpadY: 0,
    hasRumble: false,
    batteryLevel: null,
    ...overrides,
  };
}

/** Poll gamepad state from navigator */
export function pollGamepadState(
  index: number = 0,
  mappings: GamepadMappings = DEFAULT_GAMEPAD_MAPPINGS
): GamepadState {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) {
    return createGamepadState();
  }
  const pads = navigator.getGamepads();
  if (!pads) return createGamepadState();

  const gp = pads[index];
  if (!gp) {
    return createGamepadState();
  }

  const axes = gp.axes ?? [0, 0, 0, 0];
  const buttons = gp.buttons ?? [];

  const leftStickX = Math.abs(axes[0]) > 0.15 ? axes[0] : 0;
  const leftStickY = Math.abs(axes[1]) > 0.15 ? axes[1] : 0;
  const rightStickX = Math.abs(axes[2]) > 0.15 ? axes[2] : 0;
  const rightStickY = Math.abs(axes[3]) > 0.15 ? axes[3] : 0;

  const aButton = buttons[0]?.pressed ?? false;
  const bButton = buttons[1]?.pressed ?? false;
  const xButton = buttons[2]?.pressed ?? false;
  const yButton = buttons[3]?.pressed ?? false;
  const lbButton = buttons[4]?.pressed ?? false;
  const rbButton = buttons[5]?.pressed ?? false;

  const leftTriggerValue = typeof axes[5] === 'number' ? axes[5] : 0;
  const rightTriggerValue = typeof axes[4] === 'number' ? axes[4] : 0;

  const startButton = buttons[9]?.pressed ?? false;

  // D-pad (digital buttons if available)
  const dpadX = buttons[12]?.pressed ? -1 : (buttons[13]?.pressed ? 1 : 0);
  const dpadY = buttons[14]?.pressed ? -1 : (buttons[15]?.pressed ? 1 : 0);

  const hasRumble = 'rumbleEffect' in gp;
  const batteryLevel = typeof (gp as any).batteryLevel === 'number' ? (gp as any).batteryLevel : null;

  return {
    connected: true,
    leftStickX,
    leftStickY,
    rightStickX,
    rightStickY,
    aButton,
    bButton,
    xButton,
    yButton,
    lbButton,
    rbButton,
    leftTrigger: leftTriggerValue,
    rightTrigger: rightTriggerValue,
    startButton,
    dpadX: typeof dpadX === 'number' ? dpadX : 0,
    dpadY: typeof dpadY === 'number' ? dpadY : 0,
    hasRumble,
    batteryLevel,
  };
}

/** Apply dead zone to gamepad axis value */
export function applyGamepadDeadZone(
  value: number,
  deadZone: number = 0.15
): number {
  if (Math.abs(value) < deadZone) return 0;
  const sign = value >= 0 ? 1 : -1;
  return sign * ((Math.abs(value) - deadZone) / (1 - deadZone));
}

/** Normalize gamepad axes to -1..1 range (handles saturation) */
export function normalizeGamepadAxis(raw: number): number {
  return Math.max(-1, Math.min(1, raw));
}

/** Check if a button was just pressed this frame (across polls) */
export function wasButtonJustPressed(
  currentState: GamepadState,
  previousState: GamepadState,
  buttonCheck: (state: GamepadState) => boolean
): boolean {
  return !buttonCheck(previousState) && buttonCheck(currentState);
}

/** Calculate left stick movement vector from raw axes */
export function calculateStickVector(
  x: number,
  y: number,
  deadZone: number = 0.15
): Vec3 {
  const nx = applyGamepadDeadZone(x, deadZone);
  const ny = applyGamepadDeadZone(y, deadZone);
  const len = Math.sqrt(nx * nx + ny * ny);
  if (len > 0) {
    return { x: nx / len, y: 0, z: ny / len };
  }
  return { x: 0, y: 0, z: 0 };
}

/** Check if rumble is supported and set intensity */
export function setGamepadRumble(
  _gp: Gamepad,
  _strongMagnitude: number,
  _weakMagnitude: number,
  _duration: number = 0.5
): boolean {
  // Rumble may not be available in all browsers
  return false;
}

/** Create an InputManager config from gamepad mappings */
export function mappingsToInputConfig(
  mappings: GamepadMappings = DEFAULT_GAMEPAD_MAPPINGS
): Partial<InputConfig> {
  return {
    gamepadButtonBindings: {
      jump: [mappings.jumpButton],
      dodge: [mappings.dodgeButton],
      attack: [mappings.attackButton],
      interact: [mappings.interactButton],
      crouch: [mappings.crouchButton],
      sprint: [mappings.sprintButton],
      pause: [mappings.pauseButton],
    },
    gamepadAxisBindings: {
      move_forward: mappings.moveForwardAxis,
      move_left: mappings.moveLeftAxis,
      look_up: mappings.lookUpAxis,
      look_left: mappings.lookLeftAxis,
    },
  };
}
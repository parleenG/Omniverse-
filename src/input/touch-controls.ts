/**
 * Touch Controls for mobile.
 *
 * Virtual joystick + on-screen buttons (jump, attack, interact, etc.).
 * Accessibility: adjustable touch target sizes, reduce motion support.
 *
 * Deterministic, immutable operations.
 */

import { Vec3 } from '../physics/vector3.js';
import { VirtualJoystickState, JoystickConfig, DEFAULT_JOYSTICK_CONFIG, createVirtualJoystickState, applyJoystickDelta } from './virtual-joystick.js';

/** On-screen touch button configuration */
export interface TouchButtonConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  action: string;
  pressed: boolean;
  minRadius: number;
  backgroundColor?: string;
  textColor?: string;
}

/** Touch button state */
export interface TouchButtonState {
  id: string;
  pressed: boolean;
  held: boolean;
  pressTime: number;
  config: TouchButtonConfig;
}

/** Create new touch button state */
export function createTouchButtonState(
  config: TouchButtonConfig,
  initiallyPressed: boolean = false
): TouchButtonState {
  return {
    id: `${config.x}-${config.y}`,
    pressed: initiallyPressed,
    held: false,
    pressTime: 0,
    config,
  };
}

/** Update touch button state from pointer event */
export function updateTouchButtonState(
  state: TouchButtonState,
  isPressed: boolean,
  currentTime: number
): TouchButtonState {
  const newPressTime = isPressed ? currentTime : state.pressTime;
  return {
    ...state,
    pressed: isPressed,
    held: isPressed && (currentTime - state.pressTime > 500),
    pressTime: newPressTime,
  };
}

/** Touch controls configuration */
export interface TouchControlsConfig {
  leftJoystickRadius: number;
  rightJoystickRadius: number;
  jumpButton: TouchButtonConfig;
  attackButton: TouchButtonConfig;
  interactButton: TouchButtonConfig;
  crouchButton: TouchButtonConfig;
  sprintButton: TouchButtonConfig;
  touchTargetScale: number;
}

/** Default touch controls config */
export const DEFAULT_TOUCH_CONTROLS_CONFIG: TouchControlsConfig = {
  leftJoystickRadius: 80,
  rightJoystickRadius: 80,
  jumpButton: {
    x: 240,
    y: 400,
    width: 80,
    height: 80,
    label: 'Jump',
    action: 'jump',
    pressed: false,
    minRadius: 40,
    backgroundColor: '#4A90E2',
    textColor: '#FFFFFF',
  },
  attackButton: {
    x: 340,
    y: 400,
    width: 80,
    height: 80,
    label: 'Attack',
    action: 'attack',
    pressed: false,
    minRadius: 40,
    backgroundColor: '#E24A5F',
    textColor: '#FFFFFF',
  },
  interactButton: {
    x: 160,
    y: 400,
    width: 80,
    height: 80,
    label: 'Interact',
    action: 'interact',
    pressed: false,
    minRadius: 40,
    backgroundColor: '#7E57C5',
    textColor: '#FFFFFF',
  },
  crouchButton: {
    x: 160,
    y: 500,
    width: 80,
    height: 80,
    label: 'Crouch',
    action: 'crouch',
    pressed: false,
    minRadius: 40,
    backgroundColor: '#558B2F',
    textColor: '#FFFFFF',
  },
  sprintButton: {
    x: 240,
    y: 500,
    width: 80,
    height: 80,
    label: 'Sprint',
    action: 'sprint',
    pressed: false,
    minRadius: 40,
    backgroundColor: '#E65100',
    textColor: '#FFFFFF',
  },
  touchTargetScale: 1.0,
};

/** Touch controls state */
export interface TouchControlsState {
  leftJoystick: VirtualJoystickState;
  rightJoystick: VirtualJoystickState;
  buttons: Record<string, TouchButtonState>;
  visible: boolean;
}

/** Create new empty touch controls state */
export function createTouchControlsState(
  config: TouchControlsConfig = DEFAULT_TOUCH_CONTROLS_CONFIG
): TouchControlsState {
  return {
    leftJoystick: createVirtualJoystickState(),
    rightJoystick: createVirtualJoystickState(),
    buttons: {
      jump: createTouchButtonState(config.jumpButton),
      attack: createTouchButtonState(config.attackButton),
      interact: createTouchButtonState(config.interactButton),
      crouch: createTouchButtonState(config.crouchButton),
      sprint: createTouchButtonState(config.sprintButton),
    },
    visible: false,
  };
}

/** Update joystick from finger position */
export function updateJoystickFromTouch(
  joystick: VirtualJoystickState,
  fingerX: number,
  fingerY: number,
  centerX: number,
  centerY: number,
  radius: number,
  config: JoystickConfig = DEFAULT_JOYSTICK_CONFIG
): VirtualJoystickState {
  return applyJoystickDelta(joystick, fingerX - centerX, fingerY - centerY, config);
}

/** Set a button pressed state */
export function setButtonPressed(
  state: TouchControlsState,
  buttonId: string,
  isPressed: boolean,
  currentTime: number
): TouchControlsState {
  const newButtons = { ...state.buttons };
  if (newButtons[buttonId]) {
    newButtons[buttonId] = updateTouchButtonState(newButtons[buttonId], isPressed, currentTime);
  }
  return { ...state, buttons: newButtons };
}

/** Reset all joysticks */
export function resetTouchControls(): TouchControlsState {
  return createTouchControlsState();
}
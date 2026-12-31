/**
 * Input Manager for Omniverse Chronicles.
 *
 * Unified input system handling keyboard, mouse, gamepad, and touch controls.
 * Produces a single immutable InputState per frame that integrates with the
 * character controller via setCharacterInput().
 *
 * Deterministic, immutable operations.
 */

import { Vec3, vec3, length, normalize } from '../physics/vector3.js';
import { setCharacterInput } from '../physics/character-controller.js';

/** Recognized input actions */
export type InputAction =
  | 'move_forward'
  | 'move_backward'
  | 'move_left'
  | 'move_right'
  | 'look_up'
  | 'look_down'
  | 'look_left'
  | 'look_right'
  | 'jump'
  | 'attack'
  | 'interact'
  | 'dodge'
  | 'sprint'
  | 'crouch'
  | 'pause';

/** Unified input state for a single frame */
export interface InputState {
  /** Movement direction in local space (normalized) */
  movement: Vec3;
  /** Camera look delta (yaw, pitch) - x = yaw, y = pitch, z = unused */
  look: Vec3;
  /** Action flags */
  jump: boolean;
  attack: boolean;
  interact: boolean;
  dodge: boolean;
  sprint: boolean;
  crouch: boolean;
  pause: boolean;
  /** Raw touch points (for UI hit-testing) */
  touches: TouchPoint[];
  /** Whether any input is active */
  active: boolean;
}

export interface TouchPoint {
  id: number;
  x: number;
  y: number;
  radius: number;
  pressed: boolean;
}

export interface InputConfig {
  /** Dead zone for gamepad sticks (0-1) */
  gamepadDeadZone: number;
  /** Mouse sensitivity */
  mouseSensitivity: number;
  /** Touch sensitivity */
  touchSensitivity: number;
  /** Touch target size multiplier (accessibility) */
  touchTargetScale: number;
  /** Whether to use pointer lock for mouse */
  usePointerLock: boolean;
  /** Keyboard key bindings: action -> key code */
  keyBindings: Partial<Record<InputAction, string[]>>;
  /** Gamepad button bindings: action -> button index */
  gamepadButtonBindings: Partial<Record<InputAction, number[]>>;
  /** Gamepad axis bindings: action -> axis index */
  gamepadAxisBindings: Partial<Record<InputAction, number>>;
}

export const DEFAULT_INPUT_CONFIG: InputConfig = {
  gamepadDeadZone: 0.15,
  mouseSensitivity: 0.002,
  touchSensitivity: 0.005,
  touchTargetScale: 1.0,
  usePointerLock: true,
  keyBindings: {
    move_forward: ['KeyW', 'ArrowUp'],
    move_backward: ['KeyS', 'ArrowDown'],
    move_left: ['KeyA', 'ArrowLeft'],
    move_right: ['KeyD', 'ArrowRight'],
    look_up: [],
    look_down: [],
    look_left: [],
    look_right: [],
    jump: ['Space'],
    attack: ['Mouse0'],
    interact: ['KeyE'],
    dodge: ['ShiftLeft'],
    sprint: ['ShiftRight'],
    crouch: ['KeyC'],
    pause: ['Escape'],
  },
  gamepadButtonBindings: {
    jump: [0],
    attack: [7],
    interact: [2],
    dodge: [1],
    sprint: [6],
    crouch: [3],
    pause: [9],
  },
  gamepadAxisBindings: {
    move_forward: 1,
    move_left: 0,
    look_up: 3,
    look_left: 2,
  },
};

export const ZERO_INPUT_STATE: InputState = {
  movement: { x: 0, y: 0, z: 0 },
  look: { x: 0, y: 0, z: 0 },
  jump: false,
  attack: false,
  interact: false,
  dodge: false,
  sprint: false,
  crouch: false,
  pause: false,
  touches: [],
  active: false,
};

/** Create a new input state */
export function createInputState(overrides: Partial<InputState> = {}): InputState {
  return {
    ...ZERO_INPUT_STATE,
    ...overrides,
    movement: overrides.movement ? { ...overrides.movement } : { x: 0, y: 0, z: 0 },
    look: overrides.look ? { ...overrides.look } : { x: 0, y: 0, z: 0 },
    touches: overrides.touches ? [...overrides.touches] : [],
  };
}

/** InputManager aggregates input from all sources */
export class InputManager {
  public config: InputConfig;
  public element: HTMLElement | null = null;
  private _state: InputState;

  public keysDown: Set<string> = new Set();
  public keysPressed: Set<string> = new Set();
  public keysReleased: Set<string> = new Set();

  private _mouseDeltaX = 0;
  private _mouseDeltaY = 0;
  private mouseButtons: Set<number> = new Set();
  private pointerLocked = false;

  public gamepads: (Gamepad | null)[] = [];
  public gamepadConnected = false;

  public touches: Map<number, TouchPoint> = new Map();
  private virtualJoystickLeft: { x: number; y: number; active: boolean } = { x: 0, y: 0, active: false };
  private virtualJoystickRight: { x: number; y: number; active: boolean } = { x: 0, y: 0, active: false };

  public listeners: Array<{ target: EventTarget; type: string; handler: EventListener }> = [];

  constructor(config: Partial<InputConfig> = {}) {
    this.config = { ...DEFAULT_INPUT_CONFIG, ...config };
    this._state = createInputState();
  }

  /** Attach input listeners to a DOM element */
  attach(element: HTMLElement): void {
    this.detach();
    this.element = element;

    const keyDown = (e: KeyboardEvent): void => {
      if (!this.keysDown.has(e.code)) this.keysPressed.add(e.code);
      this.keysDown.add(e.code);
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
      }
    };
    const keyUp = (e: KeyboardEvent): void => {
      this.keysDown.delete(e.code);
      this.keysReleased.add(e.code);
    };
    const mouseMove = (e: MouseEvent): void => {
      this._mouseDeltaX += e.movementX;
      this._mouseDeltaY += e.movementY;
    };
    const mouseDown = (e: MouseEvent): void => {
      this.mouseButtons.add(e.button);
    };
    const mouseUp = (e: MouseEvent): void => {
      this.mouseButtons.delete(e.button);
    };
    const pointerLockChange = (): void => {
      this.pointerLocked = document.pointerLockElement === this.element;
    };
    const click = (): void => {
      if (this.config.usePointerLock && this.element && !this.pointerLocked) {
        this.element.requestPointerLock?.();
      }
    };
    const touchStart = (e: TouchEvent): void => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        this.touches.set(t.identifier, {
          id: t.identifier,
          x: t.clientX,
          y: t.clientY,
          radius: 40 * this.config.touchTargetScale,
          pressed: true,
        });
      }
      e.preventDefault();
    };
    const touchMove = (e: TouchEvent): void => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const existing = this.touches.get(t.identifier);
        if (existing) {
          this.touches.set(t.identifier, { ...existing, x: t.clientX, y: t.clientY });
        }
      }
      e.preventDefault();
    };
    const touchEnd = (e: TouchEvent): void => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        this.touches.delete(t.identifier);
      }
      e.preventDefault();
    };
    const gamepadConnected = (e: GamepadEvent): void => {
      this.gamepads[e.gamepad.index] = e.gamepad;
      this.gamepadConnected = true;
    };
    const gamepadDisconnected = (e: GamepadEvent): void => {
      this.gamepads[e.gamepad.index] = null;
      this.gamepadConnected = this.gamepads.some((g) => g !== null);
    };

    const reg = (target: EventTarget, type: string, handler: EventListener, opts?: AddEventListenerOptions): void => {
      target.addEventListener(type, handler, opts);
      this.listeners.push({ target, type, handler });
    };

    reg(window, 'keydown', keyDown as EventListener);
    reg(window, 'keyup', keyUp as EventListener);
    reg(element, 'mousemove', mouseMove as EventListener);
    reg(element, 'mousedown', mouseDown as EventListener);
    reg(element, 'mouseup', mouseUp as EventListener);
    reg(document, 'pointerlockchange', pointerLockChange as EventListener);
    reg(element, 'click', click as EventListener);
    reg(element, 'touchstart', touchStart as EventListener, { passive: false });
    reg(element, 'touchmove', touchMove as EventListener, { passive: false });
    reg(element, 'touchend', touchEnd as EventListener, { passive: false });
    reg(window, 'gamepadconnected', gamepadConnected as EventListener);
    reg(window, 'gamepaddisconnected', gamepadDisconnected as EventListener);

    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        if (pads[i]) {
          this.gamepads[i] = pads[i];
          this.gamepadConnected = true;
        }
      }
    }
  }

  /** Detach all listeners */
  detach(): void {
    for (const { target, type, handler } of this.listeners) {
      target.removeEventListener(type, handler);
    }
    this.listeners = [];
    this.element = null;
    this.pointerLocked = false;
  }

  /** Poll gamepads (must be called each frame) */
  pollGamepads(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]) this.gamepads[i] = pads[i];
    }
  }

  /** Update input state for this frame. Returns new immutable InputState. */
  update(dt: number): InputState {
    this.pollGamepads();
    const cfg = this.config;

    let mx = 0, mz = 0;
    if (this.isActionDown('move_forward')) mz -= 1;
    if (this.isActionDown('move_backward')) mz += 1;
    if (this.isActionDown('move_left')) mx -= 1;
    if (this.isActionDown('move_right')) mx += 1;

    if (this.gamepadConnected) {
      const gp = this.gamepads.find((g) => g !== null);
      if (gp) {
        const lx = this.applyDeadZone(gp.axes[0] ?? 0, cfg.gamepadDeadZone);
        const ly = this.applyDeadZone(gp.axes[1] ?? 0, cfg.gamepadDeadZone);
        mx += lx;
        mz += ly;
      }
    }

    if (this.virtualJoystickLeft.active) {
      mx += this.virtualJoystickLeft.x;
      mz += this.virtualJoystickLeft.y;
    }

    const mlen = Math.sqrt(mx * mx + mz * mz);
    if (mlen > 1) {
      mx /= mlen;
      mz /= mlen;
    }

    let lx = this._mouseDeltaX * cfg.mouseSensitivity;
    let ly = this._mouseDeltaY * cfg.mouseSensitivity;
    this._mouseDeltaX = 0;
    this._mouseDeltaY = 0;

    if (this.gamepadConnected) {
      const gp = this.gamepads.find((g) => g !== null);
      if (gp) {
        const rx = this.applyDeadZone(gp.axes[2] ?? 0, cfg.gamepadDeadZone);
        const ry = this.applyDeadZone(gp.axes[3] ?? 0, cfg.gamepadDeadZone);
        lx += rx * 0.05;
        ly += ry * 0.05;
      }
    }

    if (this.virtualJoystickRight.active) {
      lx += this.virtualJoystickRight.x * cfg.touchSensitivity;
      ly += this.virtualJoystickRight.y * cfg.touchSensitivity;
    }

    const jump = this.isActionDown('jump') || this.isGamepadButton('jump');
    const attack = this.isActionDown('attack') || this.isGamepadButton('attack');
    const interact = this.isActionDown('interact') || this.isGamepadButton('interact');
    const dodge = this.isActionDown('dodge') || this.isGamepadButton('dodge');
    const sprint = this.isActionDown('sprint') || this.isGamepadButton('sprint');
    const crouch = this.isActionDown('crouch') || this.isGamepadButton('crouch');
    const pause = this.isActionPressed('pause') || this.isGamepadButtonPressed('pause');

    const touchPoints: TouchPoint[] = [];
    for (const tp of Array.from(this.touches.values())) touchPoints.push({ ...tp });

    const movement: Vec3 = { x: mx, y: 0, z: mz };
    const look: Vec3 = { x: ly, y: lx, z: 0 };

    const active = mlen > 0.01 || Math.abs(lx) > 0.001 || Math.abs(ly) > 0.001 ||
      jump || attack || interact || dodge || sprint || crouch || pause || touchPoints.length > 0;

    this._state = createInputState({
      movement,
      look,
      jump,
      attack,
      interact,
      dodge,
      sprint,
      crouch,
      pause,
      touches: touchPoints,
      active,
    });

    this.keysPressed.clear();
    this.keysReleased.clear();

    return this._state;
  }

  /** Get current input state (immutable) */
  getInputState(): InputState {
    return this._state;
  }

  /** Apply input to a character controller state */
  async applyToCharacter(state: import('../physics/character-controller.js').CharacterControllerState): Promise<import('../physics/character-controller.js').CharacterControllerState> {
    const { setCharacterInput } = await import('../physics/character-controller.js');
    return setCharacterInput(state, { direction: this._state.movement, jump: this._state.jump });
  }

  private isActionDown(action: InputAction): boolean {
    const keys = this.config.keyBindings[action] ?? [];
    return keys.some((k) => this.keysDown.has(k));
  }
  private isActionPressed(action: InputAction): boolean {
    const keys = this.config.keyBindings[action] ?? [];
    return keys.some((k) => this.keysPressed.has(k));
  }

  private isGamepadButton(action: InputAction): boolean {
    const idxs = this.config.gamepadButtonBindings[action] ?? [];
    const gp = this.gamepads.find((g) => g !== null);
    if (!gp) return false;
    return idxs.some((i) => (gp.buttons[i]?.pressed ?? false));
  }
  private isGamepadButtonPressed(action: InputAction): boolean {
    return this.isGamepadButton(action);
  }

  private applyDeadZone(value: number, deadZone: number): number {
    if (Math.abs(value) < deadZone) return 0;
    const sign = value >= 0 ? 1 : -1;
    return sign * ((Math.abs(value) - deadZone) / (1 - deadZone));
  }

  remapKey(action: InputAction, keys: string[]): void {
    this.config.keyBindings = { ...this.config.keyBindings, [action]: keys };
  }
  remapGamepadButton(action: InputAction, buttons: number[]): void {
    this.config.gamepadButtonBindings = { ...this.config.gamepadButtonBindings, [action]: buttons };
  }

  setTouchTargetScale(scale: number): void {
    this.config.touchTargetScale = Math.max(0.5, Math.min(3.0, scale));
  }

  setVirtualJoystickLeft(x: number, y: number, active: boolean): void {
    this.virtualJoystickLeft = { x, y, active };
  }
  setVirtualJoystickRight(x: number, y: number, active: boolean): void {
    this.virtualJoystickRight = { x, y, active };
  }

  getConfig(): Readonly<InputConfig> {
    return this.config;
  }
}

/** Create an InputManager instance */
export function createInputManager(config?: Partial<InputConfig>): InputManager {
  return new InputManager(config);
}

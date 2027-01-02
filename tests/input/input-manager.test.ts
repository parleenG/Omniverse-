import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  InputManager,
  InputState,
  InputConfig,
  DEFAULT_INPUT_CONFIG,
  createInputState,
  createInputManager,
  ZERO_INPUT_STATE,
  TouchPoint,
} from '../../src/input/input-manager.js';
import { vec3 } from '../../src/physics/vector3.js';
import { CharacterControllerState, createCharacterController, setCharacterInput } from '../../src/physics/character-controller.js';

describe('InputManager', () => {
  describe('createInputManager', () => {
    test('creates instance with default config', () => {
      const manager = createInputManager();
      const state = manager.getInputState();
      assert.deepStrictEqual(state, ZERO_INPUT_STATE);
    });

    test('creates instance with custom config', () => {
      const customConfig: Partial<InputConfig> = {
        mouseSensitivity: 0.01,
        gamepadDeadZone: 0.2,
      };
      const manager = createInputManager(customConfig);
      const config = manager.getConfig();
      assert.equal(config.mouseSensitivity, 0.01);
      assert.equal(config.gamepadDeadZone, 0.2);
    });
  });

  describe('createInputState', () => {
    test('creates state with defaults', () => {
      const state = createInputState();
      assert.deepStrictEqual(state, ZERO_INPUT_STATE);
    });

    test('creates state with overrides', () => {
      const movement = vec3(1, 0, 0);
      const touches: TouchPoint[] = [{ id: 0, x: 100, y: 200, radius: 40, pressed: true }];
      const state = createInputState({
        movement,
        jump: true,
        touches,
        active: true,
      });
      assert.deepStrictEqual(state.movement, { x: 1, y: 0, z: 0 });
      assert.equal(state.jump, true);
      assert.equal(state.active, true);
      assert.equal(state.touches.length, 1);
    });

    test('creates a copy of touches array', () => {
      const touches: TouchPoint[] = [{ id: 0, x: 100, y: 200, radius: 40, pressed: true }];
      const state1 = createInputState({ touches });
      const state2 = createInputState({ touches: state1.touches });
      assert.notStrictEqual(state1.touches, state2.touches);
    });
  });

  describe('update', () => {
    test('returns zero state when no input', () => {
      const manager = new InputManager();
      const state = manager.update(0.016); // 60 FPS
      assert.deepStrictEqual(state, ZERO_INPUT_STATE);
    });

    test('detects keyboard movement keys', () => {
      const manager = createInputManager();
      const mockKeyDown = (code: string) =>
        Object.getPrototypeOf(manager).addEventListener?.('keydown', { keydown: (e: KeyboardEvent) => e.code === code });

      // Simulate key press
      const keySet = new Set<string>();
      keySet.add('KeyW');

      // Access internal keysDown through reflection for testing
      const keysDown = new Set<string>(keySet);
      (manager as any).keysDown = keysDown;

      const state = manager.update(0.016);
      assert.ok(state.movement.z < 0); // Forward movement is negative z
    });

    test('normalizes diagonal movement', () => {
      const manager = createInputManager();

      // Set diagonal keys: forward + right
      const keysDown = new Set<string>(['KeyW', 'KeyD']);
      (manager as any).keysDown = keysDown;

      const state = manager.update(0.016);

      // Should be normalized to length 1
      const len = Math.sqrt(state.movement.x ** 2 + state.movement.z ** 2);
      assert.ok(Math.abs(len - 1) < 0.001);
    });

    test('applies dead zone to gamepad input', () => {
      const manager = createInputManager({ gamepadDeadZone: 0.2 });

      // Mock gamepad with small input (should be dead-zoned)
      const mockGamepad = {
        axes: [0.1, 0.1, 0, 0],
        buttons: [],
        connected: true,
        id: '',
        index: 0,
        mapping: '',
        timestamp: 0,
        hapticActuators: [],
        vibrationActuator: null,
      } as unknown as Gamepad;

      // Set up gamepadConnected state
      (manager as any).gamepadConnected = true;
      (manager as any).gamepads = [mockGamepad];

      const state = manager.update(0.016);

      // Dead zone should zero out small inputs
      assert.equal(state.movement.x, 0);
      assert.equal(state.movement.z, 0);
    });

    test('processes large gamepad input after dead zone', () => {
      const manager = createInputManager({ gamepadDeadZone: 0.15 });

      // Mock gamepad with large input
      const mockGamepad = {
        axes: [0.5, 0.8, 0, 0],
        buttons: [],
        connected: true,
        id: '',
        index: 0,
        mapping: '',
        timestamp: 0,
        hapticActuators: [],
        vibrationActuator: null,
      } as unknown as Gamepad;

      (manager as any).gamepadConnected = true;
      (manager as any).gamepads = [mockGamepad];

      const state = manager.update(0.016);

      // Should have input after dead zone
      assert.ok(Math.abs(state.movement.x) > 0 || Math.abs(state.movement.z) > 0);
    });

    test('clears pressed keys after update', () => {
      const manager = createInputManager();

      // Set key as both down and pressed
      (manager as any).keysDown = new Set(['KeyW']);
      (manager as any).keysPressed = new Set(['KeyW']);

      manager.update(0.016);

      assert.equal((manager as any).keysPressed.size, 0);
    });

    test('sets active flag when input present', () => {
      const manager = createInputManager();
      (manager as any).keysDown = new Set(['KeyW']);

      const state = manager.update(0.016);
      assert.equal(state.active, true);
    });

    test('returns movement in local space', () => {
      const manager = createInputManager();

      // Set multiple keys
      (manager as any).keysDown = new Set(['KeyW', 'KeyA']);
      (manager as any).keysPressed = new Set();

      const state = manager.update(0.016);

      // Both forward and left should be negative in local space
      assert.ok(state.movement.z < 0); // Forward
      assert.ok(state.movement.x < 0); // Left
    });
  });

  describe('applyToCharacter', () => {
    test('applies input to character controller state', async () => {
      const manager = createInputManager();

      // Set input
      (manager as any).keysDown = new Set(['KeyW', 'Space']);
      (manager as any).keysPressed = new Set();
      manager.update(0.016);

      // Create character state
      const charState = createCharacterController('test-char', { x: 0, y: 0, z: 0 });

      // Apply input
      const newState = await manager.applyToCharacter(charState);

      assert.ok(newState.inputDirection.z < 0); // Forward movement
      assert.equal(newState.inputJump, true);
    });

    test('preserves original state immutability', async () => {
      const manager = createInputManager();
      (manager as any).keysDown = new Set(['KeyW']);
      manager.update(0.016);

      const charState = createCharacterController('test-char', { x: 0, y: 0, z: 0 });
      const originalDirection = charState.inputDirection;

      await manager.applyToCharacter(charState);

      // Original should be unchanged (direction was copied, not mutated)
      assert.equal(charState.inputDirection.x, originalDirection.x);
      assert.equal(charState.inputDirection.z, originalDirection.z);
    });
  });

  describe('remapKey', () => {
    test('remaps keys for an action', () => {
      const manager = createInputManager();
      manager.remapKey('jump', ['Enter']);

      // Clear existing keys
      (manager as any).keysDown = new Set();

      // New key should work
      (manager as any).keysDown.add('Enter');
      const state = manager.update(0.016);

      // Need to check via internal method
      const isJumpDown = (manager as any).isActionDown('jump');
      assert.equal(isJumpDown, true);
    });

    test('supports multiple keys per action', () => {
      const manager = createInputManager();
      manager.remapKey('jump', ['Space', 'Enter']);

      (manager as any).keysDown = new Set(['Enter']);
      const result = (manager as any).isActionDown('jump');
      assert.equal(result, true);
    });
  });

  describe('remapGamepadButton', () => {
    test('remaps gamepad buttons', () => {
      const manager = createInputManager();
      manager.remapGamepadButton('jump', [1, 2]);

      const idxs = (manager as any).config.gamepadButtonBindings.jump;
      assert.deepStrictEqual(idxs, [1, 2]);
    });
  });

  describe('setTouchTargetScale', () => {
    test('sets touch target scale', () => {
      const manager = createInputManager();
      manager.setTouchTargetScale(1.5);

      const config = manager.getConfig();
      assert.equal(config.touchTargetScale, 1.5);
    });

    test('clamps to minimum value', () => {
      const manager = createInputManager();
      manager.setTouchTargetScale(0.1);

      const config = manager.getConfig();
      assert.equal(config.touchTargetScale, 0.5);
    });

    test('clamps to maximum value', () => {
      const manager = createInputManager();
      manager.setTouchTargetScale(5.0);

      const config = manager.getConfig();
      assert.equal(config.touchTargetScale, 3.0);
    });
  });

  describe('virtual joystick', () => {
    test('accepts virtual joystick left input', () => {
      const manager = createInputManager();
      manager.setVirtualJoystickLeft(0.5, -0.8, true);

      const state = manager.update(0.016);
      assert.ok(Math.abs(state.movement.z) > 0.7);
    });

    test('accepts virtual joystick right input for look', () => {
      const manager = createInputManager({ touchSensitivity: 1.0 });
      manager.setVirtualJoystickRight(0.3, 0, true);

      const state = manager.update(0.016);
      assert.ok(Math.abs(state.look.x) > 0.2);
    });

    test('virtual joystick inactive when not set', () => {
      const manager = createInputManager();

      const state = manager.update(0.016);
      assert.equal(state.movement.x, 0);
      assert.equal(state.movement.z, 0);
    });
  });

  describe('attach/detach', () => {
    test('clears listeners on detach', () => {
      const manager = createInputManager();

      // Create a mock element
      const mockElement = {} as HTMLElement;
      manager.attach(mockElement);

      const listenerCount = (manager as any).listeners.length;
      assert.ok(listenerCount > 0);

      manager.detach();

      assert.equal((manager as any).listeners.length, 0);
      assert.equal((manager as any).element, null);
    });
  });

  describe('gamepad button detection', () => {
    test('detects pressed gamepad buttons', () => {
      const manager = createInputManager();

      const mockGamepad = {
        axes: [0, 0, 0, 0],
        buttons: [
          { pressed: false },
          { pressed: true }, // Button 1 = dodge
          { pressed: false },
          { pressed: true }, // Button 3 = crouch
        ],
        connected: true,
        id: '',
        index: 0,
        mapping: '',
        timestamp: 0,
        hapticActuators: [],
        vibrationActuator: null,
      } as unknown as Gamepad;

      (manager as any).gamepadConnected = true;
      (manager as any).gamepads = [mockGamepad];

      const isDodge = (manager as any).isGamepadButton('dodge');
      const isCrouch = (manager as any).isGamepadButton('crouch');

      assert.equal(isDodge, true);
      assert.equal(isCrouch, true);
    });

    test('returns false when no gamepad connected', () => {
      const manager = createInputManager();
      (manager as any).gamepadConnected = false;

      const result = (manager as any).isGamepadButton('jump');
      assert.equal(result, false);
    });
  });
});

describe('DEFAULT_INPUT_CONFIG', () => {
  test('has default key bindings', () => {
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.keyBindings.move_forward, ['KeyW', 'ArrowUp']);
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.keyBindings.move_backward, ['KeyS', 'ArrowDown']);
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.keyBindings.move_left, ['KeyA', 'ArrowLeft']);
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.keyBindings.move_right, ['KeyD', 'ArrowRight']);
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.keyBindings.jump, ['Space']);
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.keyBindings.attack, ['Mouse0']);
  });

  test('has default gamepad button bindings', () => {
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.gamepadButtonBindings.jump, [0]);
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.gamepadButtonBindings.attack, [7]);
    assert.deepStrictEqual(DEFAULT_INPUT_CONFIG.gamepadButtonBindings.dodge, [1]);
  });

  test('has default axis bindings', () => {
    assert.equal(DEFAULT_INPUT_CONFIG.gamepadAxisBindings.move_forward, 1);
    assert.equal(DEFAULT_INPUT_CONFIG.gamepadAxisBindings.move_left, 0);
  });

  test('has reasonable defaults', () => {
    assert.ok(DEFAULT_INPUT_CONFIG.gamepadDeadZone >= 0 && DEFAULT_INPUT_CONFIG.gamepadDeadZone <= 1);
    assert.ok(DEFAULT_INPUT_CONFIG.mouseSensitivity > 0);
    assert.ok(DEFAULT_INPUT_CONFIG.touchSensitivity > 0);
    assert.ok(DEFAULT_INPUT_CONFIG.touchTargetScale > 0);
  });
});

describe('ZERO_INPUT_STATE', () => {
  test('is a valid zero state', () => {
    assert.deepStrictEqual(ZERO_INPUT_STATE.movement, { x: 0, y: 0, z: 0 });
    assert.deepStrictEqual(ZERO_INPUT_STATE.look, { x: 0, y: 0, z: 0 });
    assert.equal(ZERO_INPUT_STATE.jump, false);
    assert.equal(ZERO_INPUT_STATE.attack, false);
    assert.equal(ZERO_INPUT_STATE.active, false);
    assert.deepStrictEqual(ZERO_INPUT_STATE.touches, []);
  });
});

describe('Input state immutability', () => {
  test('update returns new state object', () => {
    const manager = createInputManager();
    const state1 = manager.update(0.016);
    const state2 = manager.update(0.016);

    assert.notStrictEqual(state1, state2);
  });

  test('touch array is copied', () => {
    const manager = createInputManager();

    // Set a touch
    const touches: TouchPoint[] = [{ id: 0, x: 100, y: 200, radius: 40, pressed: true }];
    (manager as any).touches = new Map([[0, touches[0]]]);

    const state1 = manager.update(0.016);
    const state2 = manager.update(0.016);

    // Each state should have its own touches array
    assert.notStrictEqual(state1.touches, state2.touches);
  });
});
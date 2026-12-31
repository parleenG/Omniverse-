import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  GamepadMappings,
  DEFAULT_GAMEPAD_MAPPINGS,
  GamepadState,
  createGamepadState,
  applyGamepadDeadZone,
  normalizeGamepadAxis,
  wasButtonJustPressed,
  calculateStickVector,
  setGamepadRumble,
  mappingsToInputConfig,
} from '../../src/input/gamepad-manager.js';

describe('GamepadMappings', () => {
  test('DEFAULT_GAMEPAD_MAPPINGS has correct values', () => {
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.moveForwardAxis, 1); // Left stick Y
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.moveLeftAxis, 0); // Left stick X
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.lookUpAxis, 3); // Right stick Y
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.lookLeftAxis, 2); // Right stick X
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.jumpButton, 0); // A
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.dodgeButton, 1); // B
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.attackButton, 5); // RT
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.interactButton, 2); // X
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.crouchButton, 3); // Y
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.sprintButton, 4); // LT
    assert.equal(DEFAULT_GAMEPAD_MAPPINGS.pauseButton, 9); // Start
  });
});

describe('GamepadState', () => {
  test('createGamepadState returns default disconnected state', () => {
    const state = createGamepadState();
    assert.equal(state.connected, false);
    assert.equal(state.leftStickX, 0);
    assert.equal(state.leftStickY, 0);
    assert.equal(state.rightStickX, 0);
    assert.equal(state.rightStickY, 0);
    assert.equal(state.aButton, false);
    assert.equal(state.bButton, false);
    assert.equal(state.xButton, false);
    assert.equal(state.yButton, false);
    assert.equal(state.lbButton, false);
    assert.equal(state.rbButton, false);
    assert.equal(state.leftTrigger, 0);
    assert.equal(state.rightTrigger, 0);
    assert.equal(state.startButton, false);
    assert.equal(state.dpadX, 0);
    assert.equal(state.dpadY, 0);
    assert.equal(state.hasRumble, false);
    assert.equal(state.batteryLevel, null);
  });

  test('accepts partial overrides', () => {
    const state = createGamepadState({
      connected: true,
      aButton: true,
      leftStickX: 0.5,
    });

    assert.equal(state.connected, true);
    assert.equal(state.aButton, true);
    assert.equal(state.leftStickX, 0.5);
    assert.equal(state.bButton, false); // unchanged
  });
});

describe('applyGamepadDeadZone', () => {
  test('returns 0 for values within dead zone', () => {
    assert.equal(applyGamepadDeadZone(0.1, 0.15), 0);
    assert.equal(applyGamepadDeadZone(-0.1, 0.15), 0);
    assert.equal(applyGamepadDeadZone(0, 0.15), 0);
  });

  test('preserves 0', () => {
    assert.equal(applyGamepadDeadZone(0, 0), 0);
    assert.equal(applyGamepadDeadZone(0, 0.15), 0);
  });

  test('returns normalized value for inputs above dead zone', () => {
    const result = applyGamepadDeadZone(0.5, 0.15);
    const expected = (0.5 - 0.15) / (1 - 0.15);
    assert.ok(Math.abs(result - expected) < 0.001);
  });

  test('correctly handles negative values', () => {
    const result = applyGamepadDeadZone(-0.5, 0.15);
    const expected = -((0.5 - 0.15) / (1 - 0.15));
    assert.ok(Math.abs(result - expected) < 0.001);
  });

  test('scales value to full range when at max', () => {
    const result = applyGamepadDeadZone(1, 0.15);
    assert.equal(result, 1);
  });
});

describe('normalizeGamepadAxis', () => {
  test('clamps values to -1..1 range', () => {
    assert.equal(normalizeGamepadAxis(2), 1);
    assert.equal(normalizeGamepadAxis(-2), -1);
    assert.equal(normalizeGamepadAxis(0.5), 0.5);
    assert.equal(normalizeGamepadAxis(-0.5), -0.5);
    assert.equal(normalizeGamepadAxis(1), 1);
    assert.equal(normalizeGamepadAxis(-1), -1);
  });
});

describe('wasButtonJustPressed', () => {
  test('returns true when button transitions from up to down', () => {
    const prev: GamepadState = createGamepadState({ aButton: false });
    const curr: GamepadState = createGamepadState({ aButton: true });

    const check = (s: GamepadState) => s.aButton;
    const result = wasButtonJustPressed(curr, prev, check);
    assert.equal(result, true);
  });

  test('returns false when button stays down', () => {
    const prev: GamepadState = createGamepadState({ aButton: true });
    const curr: GamepadState = createGamepadState({ aButton: true });

    const check = (s: GamepadState) => s.aButton;
    const result = wasButtonJustPressed(curr, prev, check);
    assert.equal(result, false);
  });

  test('returns false when button was up and stays up', () => {
    const prev: GamepadState = createGamepadState({ aButton: false });
    const curr: GamepadState = createGamepadState({ aButton: false });

    const check = (s: GamepadState) => s.aButton;
    const result = wasButtonJustPressed(curr, prev, check);
    assert.equal(result, false);
  });
});

describe('calculateStickVector', () => {
  test('returns zero vector for zero input', () => {
    const vec = calculateStickVector(0, 0);
    assert.equal(vec.x, 0);
    assert.equal(vec.y, 0);
    assert.equal(vec.z, 0);
  });

  test('returns normalized vector for diagonal input', () => {
    const vec = calculateStickVector(0.707, 0.707, 0.15);
    const len = Math.sqrt(vec.x ** 2 + vec.z ** 2);
    assert.ok(Math.abs(len - 1) < 0.01);
  });

  test('applies dead zone', () => {
    const vec = calculateStickVector(0.1, 0.1, 0.15);
    assert.equal(vec.x, 0);
    assert.equal(vec.z, 0);
  });

  test('returns proper direction for input', () => {
    const vec = calculateStickVector(1, 0, 0.15);
    assert.equal(vec.x, 1);
    assert.equal(vec.z, 0);
  });
});

describe('setGamepadRumble', () => {
  test('returns false (rumble not supported in test env)', () => {
    const result = setGamepadRumble({} as Gamepad, 0.5, 0.5, 100);
    assert.equal(result, false);
  });
});

describe('mappingsToInputConfig', () => {
  test('converts default mappings to input config', () => {
    const config = mappingsToInputConfig();

    assert.ok(config.gamepadButtonBindings);
    assert.equal(config.gamepadButtonBindings?.jump, [0]);
    assert.equal(config.gamepadButtonBindings?.dodge, [1]);
    assert.equal(config.gamepadButtonBindings?.attack, [5]);
    assert.equal(config.gamepadButtonBindings?.interact, [2]);
    assert.equal(config.gamepadButtonBindings?.crouch, [3]);
    assert.equal(config.gamepadButtonBindings?.sprint, [4]);
    assert.equal(config.gamepadButtonBindings?.pause, [9]);

    assert.ok(config.gamepadAxisBindings);
    assert.equal(config.gamepadAxisBindings?.move_forward, 1);
    assert.equal(config.gamepadAxisBindings?.move_left, 0);
    assert.equal(config.gamepadAxisBindings?.look_up, 3);
    assert.equal(config.gamepadAxisBindings?.look_left, 2);
  });

  test('accepts custom mappings', () => {
    const customMappings: GamepadMappings = {
      moveForwardAxis: 0,
      moveLeftAxis: 1,
      lookUpAxis: 2,
      lookLeftAxis: 3,
      jumpButton: 1,
      dodgeButton: 2,
      attackButton: 3,
      interactButton: 4,
      crouchButton: 5,
      sprintButton: 6,
      pauseButton: 7,
    };

    const config = mappingsToInputConfig(customMappings);
    assert.equal(config.gamepadButtonBindings?.jump, [1]);
    assert.equal(config.gamepadAxisBindings?.move_forward, 0);
  });
});
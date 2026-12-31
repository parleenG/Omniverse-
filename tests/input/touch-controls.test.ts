import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  TouchButtonConfig,
  TouchButtonState,
  TouchControlsConfig,
  DEFAULT_TOUCH_CONTROLS_CONFIG,
  TouchControlsState,
  createTouchButtonState,
  updateTouchButtonState,
  createTouchControlsState,
  updateJoystickFromTouch,
  setButtonPressed,
  resetTouchControls,
} from '../../src/input/touch-controls.js';
import { VirtualJoystickState } from '../../src/input/virtual-joystick.js';

describe('TouchButtonConfig', () => {
  test('has required fields', () => {
    const config: TouchButtonConfig = {
      x: 100,
      y: 200,
      width: 80,
      height: 80,
      label: 'Test',
      action: 'test',
      pressed: false,
      minRadius: 40,
    };
    assert.equal(config.x, 100);
    assert.equal(config.y, 200);
  });
});

describe('TouchButtonState', () => {
  test('createTouchButtonState creates state with defaults', () => {
    const config: TouchButtonConfig = {
      x: 100,
      y: 200,
      width: 80,
      height: 80,
      label: 'Test',
      action: 'test',
      pressed: false,
      minRadius: 40,
    };

    const state = createTouchButtonState(config);
    assert.equal(state.id, '100-200');
    assert.equal(state.pressed, false);
    assert.equal(state.held, false);
    assert.equal(state.pressTime, 0);
    assert.equal(state.config, config);
  });

  test('createTouchButtonState with initiallyPressed', () => {
    const config: TouchButtonConfig = {
      x: 100,
      y: 200,
      width: 80,
      height: 80,
      label: 'Test',
      action: 'test',
      pressed: false,
      minRadius: 40,
    };

    const state = createTouchButtonState(config, true);
    assert.equal(state.pressed, true);
  });
});

describe('updateTouchButtonState', () => {
  test('updates pressed state to true', () => {
    const config: TouchButtonConfig = {
      x: 100,
      y: 200,
      width: 80,
      height: 80,
      label: 'Test',
      action: 'test',
      pressed: false,
      minRadius: 40,
    };
    const state = createTouchButtonState(config);

    const newState = updateTouchButtonState(state, true, 1000);
    assert.equal(newState.pressed, true);
    assert.equal(newState.pressTime, 1000);
    assert.equal(newState.held, false);
  });

  test('updates pressed state to false', () => {
    const config: TouchButtonConfig = {
      x: 100,
      y: 200,
      width: 80,
      height: 80,
      label: 'Test',
      action: 'test',
      pressed: true,
      minRadius: 40,
    };
    const state = createTouchButtonState(config, true);

    const newState = updateTouchButtonState(state, false, 2000);
    assert.equal(newState.pressed, false);
    assert.equal(newState.pressTime, 1000); // unchanged
    assert.equal(newState.held, false);
  });

  test('sets held after 500ms', () => {
    const config: TouchButtonConfig = {
      x: 100,
      y: 200,
      width: 80,
      height: 80,
      label: 'Test',
      action: 'test',
      pressed: true,
      minRadius: 40,
    };
    const state = createTouchButtonState(config, true);
    state.pressTime = 1000;

    const newState = updateTouchButtonState(state, true, 1600); // 600ms elapsed
    assert.equal(newState.held, true);
  });

  test('returns new state object (immutable)', () => {
    const config: TouchButtonConfig = {
      x: 100,
      y: 200,
      width: 80,
      height: 80,
      label: 'Test',
      action: 'test',
      pressed: false,
      minRadius: 40,
    };
    const state = createTouchButtonState(config);

    const newState = updateTouchButtonState(state, true, 1000);
    assert.notStrictEqual(state, newState);
  });
});

describe('DEFAULT_TOUCH_CONTROLS_CONFIG', () => {
  test('has jump button config', () => {
    const jump = DEFAULT_TOUCH_CONTROLS_CONFIG.jumpButton;
    assert.equal(jump.action, 'jump');
    assert.equal(jump.label, 'Jump');
    assert.equal(jump.width, 80);
    assert.equal(jump.height, 80);
    assert.equal(jump.minRadius, 40);
  });

  test('has attack button config', () => {
    const attack = DEFAULT_TOUCH_CONTROLS_CONFIG.attackButton;
    assert.equal(attack.action, 'attack');
    assert.equal(attack.label, 'Attack');
  });

  test('has interact button config', () => {
    const interact = DEFAULT_TOUCH_CONTROLS_CONFIG.interactButton;
    assert.equal(interact.action, 'interact');
    assert.equal(interact.label, 'Interact');
  });

  test('has crouch button config', () => {
    const crouch = DEFAULT_TOUCH_CONTROLS_CONFIG.crouchButton;
    assert.equal(crouch.action, 'crouch');
    assert.equal(crouch.label, 'Crouch');
  });

  test('has sprint button config', () => {
    const sprint = DEFAULT_TOUCH_CONTROLS_CONFIG.sprintButton;
    assert.equal(sprint.action, 'sprint');
    assert.equal(sprint.label, 'Sprint');
  });

  test('has touch target scale', () => {
    assert.equal(DEFAULT_TOUCH_CONTROLS_CONFIG.touchTargetScale, 1.0);
  });
});

describe('TouchControlsState', () => {
  test('createTouchControlsState creates full state', () => {
    const state = createTouchControlsState();

    assert.ok(state.leftJoystick);
    assert.ok(state.rightJoystick);
    assert.ok(state.buttons);
    assert.ok(state.buttons.jump);
    assert.ok(state.buttons.attack);
    assert.ok(state.buttons.interact);
    assert.ok(state.buttons.crouch);
    assert.ok(state.buttons.sprint);
    assert.equal(state.visible, false);
  });

  test('createTouchControlsState with custom config', () => {
    const customConfig: Partial<TouchControlsConfig> = {
      touchTargetScale: 1.5,
    };
    const state = createTouchControlsState({ ...DEFAULT_TOUCH_CONTROLS_CONFIG, ...customConfig });

    assert.ok(state.buttons.jump.config.minRadius === 40); // base radius
    assert.equal(state.visible, false);
  });
});

describe('updateJoystickFromTouch', () => {
  test('updates joystick from finger position', () => {
    const joystick: VirtualJoystickState = {
      x: 0,
      y: 0,
      active: false,
      pointerId: 0,
      angle: 0,
      magnitude: 0,
    };

    const newJoystick = updateJoystickFromTouch(joystick, 120, 120, 100, 100, 80);

    assert.ok(newJoystick.active);
    assert.ok(Math.abs(newJoystick.x) > 0 || Math.abs(newJoystick.y) > 0);
    assert.equal(newJoystick.pointerId, 0);
  });

  test('returns new state object (immutable)', () => {
    const joystick: VirtualJoystickState = {
      x: 0,
      y: 0,
      active: false,
      pointerId: 0,
      angle: 0,
      magnitude: 0,
    };

    const newJoystick = updateJoystickFromTouch(joystick, 120, 120, 100, 100, 80);
    assert.notStrictEqual(joystick, newJoystick);
  });
});

describe('setButtonPressed', () => {
  test('sets button pressed state', () => {
    const state = createTouchControlsState();

    const newState = setButtonPressed(state, 'jump', true, 1000);

    assert.equal(newState.buttons.jump.pressed, true);
    assert.equal(newState.buttons.jump.pressTime, 1000);
  });

  test('sets button released state', () => {
    const state = createTouchControlsState();
    const withPress = setButtonPressed(state, 'jump', true, 1000);

    const newState = setButtonPressed(withPress, 'jump', false, 2000);

    assert.equal(newState.buttons.jump.pressed, false);
    assert.equal(newState.buttons.jump.pressTime, 1000); // unchanged
  });

  test('does not modify original state (immutable)', () => {
    const state = createTouchControlsState();
    const newState = setButtonPressed(state, 'jump', true, 1000);

    assert.notStrictEqual(state, newState);
    assert.notStrictEqual(state.buttons, newState.buttons);
  });

  test('does nothing for non-existent button', () => {
    const state = createTouchControlsState();
    const newState = setButtonPressed(state, 'nonexistent', true, 1000);

    assert.equal(newState, state); // same object if no change
  });
});

describe('resetTouchControls', () => {
  test('returns fresh state', () => {
    const state = createTouchControlsState();
    const withPress = setButtonPressed(state, 'jump', true, 1000);

    const resetState = resetTouchControls();

    assert.equal(resetState.buttons.jump.pressed, false);
    assert.equal(resetState.visible, false);
  });
});
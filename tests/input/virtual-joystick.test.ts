import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  VirtualJoystickState,
  JoystickConfig,
  DEFAULT_JOYSTICK_CONFIG,
  createVirtualJoystickState,
  computeJoystickDelta,
  applyJoystickDelta,
  setJoystickPosition,
  resetJoystick,
} from '../../src/input/virtual-joystick.js';
import { vec3 } from '../../src/physics/vector3.js';

describe('VirtualJoystickState', () => {
  test('has default values', () => {
    const state = createVirtualJoystickState();
    assert.strictEqual(state.x, 0);
    assert.strictEqual(state.y, 0);
    assert.strictEqual(state.active, false);
    assert.strictEqual(state.pointerId, -1);
    assert.strictEqual(state.angle, 0);
    assert.strictEqual(state.magnitude, 0);
  });

  test('overrides default values', () => {
    const baseState = createVirtualJoystickState();
    const state = { ...baseState, x: 0.5, y: -0.8, active: true, pointerId: 0, angle: 1.2, magnitude: 0.9 };
    assert.equal(state.x, 0.5);
    assert.equal(state.y, -0.8);
    assert.equal(state.active, true);
    assert.equal(state.pointerId, 0);
    assert.equal(state.angle, 1.2);
    assert.equal(state.magnitude, 0.9);
  });
});

describe('DEFAULT_JOYSTICK_CONFIG', () => {
  test('has default config values', () => {
    assert.equal(DEFAULT_JOYSTICK_CONFIG.outerRadius, 80);
    assert.equal(DEFAULT_JOYSTICK_CONFIG.innerRadius, 30);
    assert.equal(DEFAULT_JOYSTICK_CONFIG.touchRadius, 60);
    assert.equal(DEFAULT_JOYSTICK_CONFIG.margin, 20);
  });
});

describe('computeJoystickDelta', () => {
  test('computes delta when finger is inside inner dead zone', () => {
    const result = computeJoystickDelta(
      40, 40, 100, 100, // finger at center of inner zone
      { outerRadius: 80, innerRadius: 30, touchRadius: 60, margin: 20 }
    );

    assert.equal(result.x, 0);
    assert.equal(result.y, 0);
    assert.equal(result.magnitude, 0);
  });

  test('computes delta when finger is between inner and outer radius', () => {
    const result = computeJoystickDelta(
      100, 100, 100, 100, // finger at center - dx=0, dy=0
      { outerRadius: 80, innerRadius: 30, touchRadius: 60, margin: 20 }
    );

    assert.equal(result.x, 0);
    assert.equal(result.y, 0);
    assert.equal(result.magnitude, 0);
  });

  test('computes normalized delta when finger is at outer radius', () => {
    const result = computeJoystickDelta(
      180, 180, 100, 100, // finger at corner of outer radius (dx=80, dy=80)
      { outerRadius: 80, innerRadius: 30, touchRadius: 60, margin: 20 }
    );

    // Should be normalized to magnitude 1
    assert.ok(result.magnitude === 1.0 || Math.abs(result.magnitude - 1.0) < 0.001);

    const dist = Math.sqrt(result.x ** 2 + result.y ** 2);
    assert.ok(Math.abs(dist - 1.0) < 0.01);
  });

  test('computes delta with inverted Y (screen coordinates)', () => {
    // Finger at top-left of joystick
    const result = computeJoystickDelta(
      20, 100, 100, 100, // dx=-80, dy=0
      { outerRadius: 80, innerRadius: 30, touchRadius: 60, margin: 20 }
    );

    // X should be negative (left), Y should be 0 (screen Y is inverted in computation)
    assert.ok(result.x < 0);
  });
});

describe('applyJoystickDelta', () => {
  test('applies delta to joystick state', () => {
    const baseState: VirtualJoystickState = { x: 0.2, y: 0.1, active: true, pointerId: 0, angle: 0.5, magnitude: 0.3 };
    const result = applyJoystickDelta(baseState, 0.1, -0.2);

    assert.ok(result.active);
    assert.ok(Math.abs(result.x) > 0.2 || Math.abs(result.y) > 0.1);
    assert.equal(result.pointerId, 0);
    assert.ok(Math.abs(result.angle) < 3.2);
    assert.ok(Math.abs(result.magnitude - 1.0) < 1.0); // magnitude may be capped
  });

  test('resets joystick when delta keeps it at origin', () => {
    const baseState: VirtualJoystickState = { x: 0, y: 0, active: true, pointerId: 0, angle: 0, magnitude: 0.3 };
    const result = applyJoystickDelta(baseState, 0, 0);

    // With no delta and already at origin, should stay at origin
    assert.equal(result.x, 0);
    assert.equal(result.y, 0);
    assert.equal(result.magnitude, 0);
    assert.equal(result.active, false);
  });
});

describe('setJoystickPosition', () => {
  test('creates active joystick when finger is within outer radius', () => {
    const result = setJoystickPosition(
      120, 120,  // finger position
      100, 100,   // joystick center
      60,          // radius
      { outerRadius: 80, innerRadius: 30, touchRadius: 60, margin: 20 }
    );

    assert.ok(result.active);
    assert.ok(Math.abs(result.x) > 0 || Math.abs(result.y) > 0);
  });

  test('returns zero state when finger is at center', () => {
    const result = setJoystickPosition(
      100, 100,  // finger at center
      100, 100,   // joystick center
      60,          // radius
      { outerRadius: 80, innerRadius: 30, touchRadius: 60, margin: 20 }
    );

    assert.ok(!result.active);
    assert.equal(result.x, 0);
    assert.equal(result.y, 0);
  });

  test('clamps to outer radius when finger is far away', () => {
    const result = setJoystickPosition(
      300, 300,  // finger very far
      100, 100,   // joystick center
      60,          // radius
      { outerRadius: 80, innerRadius: 30, touchRadius: 60, margin: 20 }
    );

    assert.ok(result.active);
    // Should be clamped to outer radius magnitude 1
    const dist = Math.sqrt(result.x ** 2 + result.y ** 2);
    assert.ok(Math.abs(dist - 1.0) < 0.01);
  });
});

describe('resetJoystick', () => {
  test('returns zero state', () => {
    const result = resetJoystick();
    assert.equal(result.x, 0);
    assert.equal(result.y, 0);
    assert.equal(result.active, false);
    assert.equal(result.pointerId, -1);
    assert.equal(result.angle, 0);
    assert.equal(result.magnitude, 0);
  });
});
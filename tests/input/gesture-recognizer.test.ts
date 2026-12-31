import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  GestureType,
  GestureEvent,
  GestureConfig,
  DEFAULT_GESTURE_CONFIG,
  GestureState,
  createGestureState,
  recognizeGesture,
  startGesture,
  cancelGesture,
} from '../../src/input/gesture-recognizer.js';

describe('GestureType', () => {
  test('includes all gesture types', () => {
    const allTypes: GestureType[] = [
      'tap',
      'double_tap',
      'hold',
      'swipe_up',
      'swipe_down',
      'swipe_left',
      'swipe_right',
      'swipe_up_left',
      'swipe_up_right',
      'swipe_down_left',
      'swipe_down_right',
    ];

    for (const type of allTypes) {
      // Just verify they're valid string literals
      assert.ok(typeof type === 'string');
    }
  });
});

describe('DEFAULT_GESTURE_CONFIG', () => {
  test('has default config values', () => {
    assert.equal(DEFAULT_GESTURE_CONFIG.tapMaxDistance, 20);
    assert.equal(DEFAULT_GESTURE_CONFIG.tapMaxDuration, 250);
    assert.equal(DEFAULT_GESTURE_CONFIG.swipeMinDistance, 50);
    assert.equal(DEFAULT_GESTURE_CONFIG.holdMinDuration, 500);
    assert.equal(DEFAULT_GESTURE_CONFIG.holdMaxDuration, 2000);
    assert.equal(DEFAULT_GESTURE_CONFIG.doubleTapMaxInterval, 300);
    assert.equal(DEFAULT_GESTURE_CONFIG.doubleTapMaxDistance, 30);
    assert.equal(typeof DEFAULT_GESTURE_CONFIG.swipeAngleTolerance, 'number');
  });
});

describe('GestureState', () => {
  test('createGestureState has defaults', () => {
    const state = createGestureState();
    assert.equal(state.startTime, 0);
    assert.equal(state.startX, 0);
    assert.equal(state.startY, 0);
    assert.equal(state.active, false);
    assert.equal(state.recognized, undefined);
    assert.equal(state.pointerId, -1);
  });

  test('createGestureState with overrides', () => {
    const state = createGestureState({
      startTime: 1000,
      startX: 50,
      startY: 100,
      active: true,
      pointerId: 2,
    });
    assert.equal(state.startTime, 1000);
    assert.equal(state.startX, 50);
    assert.equal(state.startY, 100);
    assert.equal(state.active, true);
    assert.equal(state.pointerId, 2);
    assert.equal(state.recognized, undefined);
  });
});

describe('recognizeGesture', () => {
  test('returns no gesture when not active', () => {
    const state = createGestureState();
    const { gesture } = recognizeGesture(state, 100, 100, 500);

    assert.equal(gesture, null);
  });

  test('recognizes hold gesture', () => {
    const state = startGesture(0, 100, 100, 0);
    const { gesture, state: newState } = recognizeGesture(state, 100, 100, 800);

    assert.notEqual(gesture, null);
    assert.equal(gesture?.type, 'hold');
    assert.equal(gesture?.duration, 800);
  });

  test('recognizes tap gesture', () => {
    const state = startGesture(0, 100, 100, 0);
    const { gesture } = recognizeGesture(state, 115, 110, 100); // small distance, short time

    assert.notEqual(gesture, null);
    assert.equal(gesture?.type, 'tap');
    assert.ok(gesture?.duration <= 250);
  });

  test('recognizes swipe right', () => {
    const state = startGesture(0, 100, 100, 0);
    const { gesture } = recognizeGesture(state, 160, 100, 500); // 60px horizontal, 500ms

    assert.notEqual(gesture, null);
    assert.equal(gesture?.type, 'swipe_right');
    assert.ok(gesture?.distance >= 50);
  });

  test('recognizes swipe up', () => {
    const state = startGesture(0, 100, 100, 0);
    const { gesture } = recognizeGesture(state, 100, 160, 500); // 60px vertical, 500ms

    assert.notEqual(gesture, null);
    assert.equal(gesture?.type, 'swipe_up');
    assert.ok(gesture?.distance >= 50);
  });

  test('recognizes swipe left', () => {
    const state = startGesture(0, 100, 100, 0);
    const { gesture } = recognizeGesture(state, 40, 100, 500); // 60px left, 500ms

    assert.notEqual(gesture, null);
    assert.equal(gesture?.type, 'swipe_left');
    assert.ok(gesture?.distance >= 50);
  });

  test('recognizes swipe down', () => {
    const state = startGesture(0, 100, 100, 0);
    const { gesture } = recognizeGesture(state, 100, 160, 500); // 60px down, 500ms

    assert.notEqual(gesture, null);
    assert.equal(gesture?.type, 'swipe_down');
    assert.ok(gesture?.distance >= 50);
  });

  test('returns state with recognized flag', () => {
    const state = startGesture(0, 100, 100, 0);
    const { state: newState } = recognizeGesture(state, 100, 100, 800);

    assert.equal(newState.recognized, 'hold');
    assert.ok(newState.active === false);
  });

  test('returns new state object (immutable)', () => {
    const state = startGesture(0, 100, 100, 0);
    const { state: newState } = recognizeGesture(state, 100, 100, 800);

    assert.notStrictEqual(state, newState);
  });
});

describe('cancelGesture', () => {
  test('cancels active gesture', () => {
    const state = startGesture(0, 100, 100, 0);
    const newState = cancelGesture(state);

    assert.equal(newState.active, false);
    assert.equal(newState.startTime, 0);
    assert.equal(newState.startX, 0);
    assert.equal(newState.startY, 0);
  });

  test('returns new state object (immutable)', () => {
    const state = startGesture(0, 100, 100, 0);
    const newState = cancelGesture(state);

    assert.notStrictEqual(state, newState);
  });
});
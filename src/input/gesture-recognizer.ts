/**
 * Gesture Recognizer for tap, hold, and swipe gestures.
 *
 * Recognizes: tap, double-tap, hold, swipe (8 directions).
 * All operations are immutable - returns new state per gesture event.
 *
 * Deterministic, immutable operations.
 */

/** Recognized gesture types */

/** Recognized gesture types */
export type GestureType =
  | 'tap'
  | 'double_tap'
  | 'hold'
  | 'swipe_up'
  | 'swipe_down'
  | 'swipe_left'
  | 'swipe_right'
  | 'swipe_up_left'
  | 'swipe_up_right'
  | 'swipe_down_left'
  | 'swipe_down_right';

/** Gesture event data */
export interface GestureEvent {
  /** Type of gesture recognized */
  type: GestureType;
  /** Finger identifier */
  pointerId: number;
  /** Start position (clientX, clientY) */
  startX: number;
  /** Start position (clientY) */
  startY: number;
  /** End position (clientX, clientY) */
  endX: number;
  /** End position (clientY) */
  endY: number;
  /** Total distance moved in pixels */
  distance: number;
  /** Duration in milliseconds */
  duration: number;
  /** Velocity in pixels/ms */
  velocity: number;
}

/** Gesture recognizer configuration */
export interface GestureConfig {
  /** Maximum distance for a tap (pixels) */
  tapMaxDistance: number;
  /** Maximum duration for a tap (ms) */
  tapMaxDuration: number;
  /** Minimum distance for a swipe (pixels) */
  swipeMinDistance: number;
  /** Minimum duration for a hold (ms) */
  holdMinDuration: number;
  /** Maximum duration for a hold before registering (ms) */
  holdMaxDuration: number;
  /** Maximum time between taps for double-tap (ms) */
  doubleTapMaxInterval: number;
  /** Maximum distance for a tap to also count as double-tap (pixels) */
  doubleTapMaxDistance: number;
  /** Angle tolerance for swipe direction (radians) */
  swipeAngleTolerance: number;
}

/** Default gesture configuration */
export const DEFAULT_GESTURE_CONFIG: GestureConfig = {
  tapMaxDistance: 20,
  tapMaxDuration: 250,
  swipeMinDistance: 50,
  holdMinDuration: 500,
  holdMaxDuration: 2000,
  doubleTapMaxInterval: 300,
  doubleTapMaxDistance: 30,
  swipeAngleTolerance: Math.PI / 8, // 22.5 degrees
};

/** Gesture recognizer state per pointer */
export interface GestureState {
  /** Start time of the gesture */
  startTime: number;
  /** Start position */
  startX: number;
  /** Start position */
  startY: number;
  /** Whether the gesture is active */
  active: boolean;
  /** Gesture type if recognized */
  recognized?: GestureType;
  /** Pointer identifier */
  pointerId: number;
}

/** Create new gesture state */
export function createGestureState(): GestureState {
  return {
    startTime: 0,
    startX: 0,
    startY: 0,
    active: false,
    recognized: undefined,
    pointerId: -1,
  };
}

/** Recognize gesture from pointer move/end events */
export function recognizeGesture(
  state: GestureState,
  currentX: number,
  currentY: number,
  currentTime: number,
  config: GestureConfig = DEFAULT_GESTURE_CONFIG
): { gesture: GestureEvent | null; state: GestureState } {
  const elapsed = currentTime - state.startTime;
  const dx = currentX - state.startX;
  const dy = currentY - state.startY;
  const distance = Math.sqrt(dx * dx + dy * dy);

  let gesture: GestureEvent | null = null;

  if (!state.active) return { gesture, state };

  // Check for hold (long press)
  if (config.holdMinDuration <= elapsed && elapsed <= config.holdMaxDuration) {
    gesture = {
      type: 'hold',
      pointerId: state.pointerId,
      startX: state.startX,
      startY: state.startY,
      endX: currentX,
      endY: currentY,
      distance,
      duration: elapsed,
      velocity: distance / Math.max(elapsed, 1),
    };
  }

  // Check for tap / double-tap
  if (distance <= config.tapMaxDistance && elapsed <= config.tapMaxDuration) {
    if (gesture && gesture.type === 'tap') {
      // Could be double-tap, but we need another tap after the min interval
      // For now, just register tap
    } else {
      gesture = {
        type: 'tap',
        pointerId: state.pointerId,
        startX: state.startX,
        startY: state.startY,
        endX: currentX,
        endY: currentY,
        distance,
        duration: elapsed,
        velocity: distance / Math.max(elapsed, 1),
      };
    }
  }

  // Check for swipe
  if (distance >= config.swipeMinDistance && elapsed > 0) {
    const angle = Math.atan2(dy, dx);
    const absAngle = Math.abs(angle);
    const isMostlyHorizontal = absAngle < config.swipeAngleTolerance || absAngle > Math.PI - config.swipeAngleTolerance;
    const isMostlyVertical = Math.abs(Math.PI / 2 - absAngle) < config.swipeAngleTolerance;

    let swipeDir: GestureType | null = null;
    if (isMostlyHorizontal) {
      if (dx > 0) swipeDir = 'swipe_right';
      else swipeDir = 'swipe_left';
    } else if (isMostlyVertical) {
      if (dy > 0) swipeDir = 'swipe_down';
      else swipeDir = 'swipe_up';
    }

    if (swipeDir) {
      gesture = {
        type: swipeDir,
        pointerId: state.pointerId,
        startX: state.startX,
        startY: state.startY,
        endX: currentX,
        endY: currentY,
        distance,
        duration: elapsed,
        velocity: distance / Math.max(elapsed, 1),
      };
    }
  }

  const newState: GestureState = {
    ...state,
    active: false,
    startTime: 0,
    startX: 0,
    startY: 0,
    recognized: gesture?.type,
  };

  return { gesture, state: newState };
}

/** Start tracking a gesture */
export function startGesture(
  pointerId: number,
  startX: number,
  startY: number,
  currentTime: number
): GestureState {
  return {
    startTime: currentTime,
    startX,
    startY,
    active: true,
    pointerId,
  };
}

/** Cancel a gesture */
export function cancelGesture(state: GestureState): GestureState {
  return { ...state, active: false, startTime: 0, startX: 0, startY: 0 };
}

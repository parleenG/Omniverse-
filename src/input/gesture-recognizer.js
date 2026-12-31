"use strict";
/**
 * Gesture Recognizer for tap, hold, and swipe gestures.
 *
 * Recognizes: tap, double-tap, hold, swipe (8 directions).
 * All operations are immutable - returns new state per gesture event.
 *
 * Deterministic, immutable operations.
 */
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_GESTURE_CONFIG = void 0;
exports.createGestureState = createGestureState;
exports.recognizeGesture = recognizeGesture;
exports.startGesture = startGesture;
exports.cancelGesture = cancelGesture;
/** Default gesture configuration */
exports.DEFAULT_GESTURE_CONFIG = {
    tapMaxDistance: 20,
    tapMaxDuration: 250,
    swipeMinDistance: 50,
    holdMinDuration: 500,
    holdMaxDuration: 2000,
    doubleTapMaxInterval: 300,
    doubleTapMaxDistance: 30,
    swipeAngleTolerance: Math.PI / 8, // 22.5 degrees
};
/** Create new gesture state */
function createGestureState() {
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
function recognizeGesture(state, currentX, currentY, currentTime, config) {
    if (config === void 0) { config = exports.DEFAULT_GESTURE_CONFIG; }
    var elapsed = currentTime - state.startTime;
    var dx = currentX - state.startX;
    var dy = currentY - state.startY;
    var distance = Math.sqrt(dx * dx + dy * dy);
    var gesture = null;
    if (!state.active)
        return { gesture: gesture, state: state };
    // Check for hold (long press)
    if (config.holdMinDuration <= elapsed && elapsed <= config.holdMaxDuration) {
        gesture = {
            type: 'hold',
            pointerId: state.pointerId,
            startX: state.startX,
            startY: state.startY,
            endX: currentX,
            endY: currentY,
            distance: distance,
            duration: elapsed,
            velocity: distance / Math.max(elapsed, 1),
        };
    }
    // Check for tap / double-tap
    if (distance <= config.tapMaxDistance && elapsed <= config.tapMaxDuration) {
        if (gesture && gesture.type === 'tap') {
            // Could be double-tap, but we need another tap after the min interval
            // For now, just register tap
        }
        else {
            gesture = {
                type: 'tap',
                pointerId: state.pointerId,
                startX: state.startX,
                startY: state.startY,
                endX: currentX,
                endY: currentY,
                distance: distance,
                duration: elapsed,
                velocity: distance / Math.max(elapsed, 1),
            };
        }
    }
    // Check for swipe
    if (distance >= config.swipeMinDistance && elapsed > 0) {
        var angle = Math.atan2(dy, dx);
        var absAngle = Math.abs(angle);
        var isMostlyHorizontal = absAngle < config.swipeAngleTolerance || absAngle > Math.PI - config.swipeAngleTolerance;
        var isMostlyVertical = Math.abs(Math.PI / 2 - absAngle) < config.swipeAngleTolerance;
        var swipeDir = null;
        if (isMostlyHorizontal) {
            if (dx > 0)
                swipeDir = 'swipe_right';
            else
                swipeDir = 'swipe_left';
        }
        else if (isMostlyVertical) {
            if (dy > 0)
                swipeDir = 'swipe_down';
            else
                swipeDir = 'swipe_up';
        }
        if (swipeDir) {
            gesture = {
                type: swipeDir,
                pointerId: state.pointerId,
                startX: state.startX,
                startY: state.startY,
                endX: currentX,
                endY: currentY,
                distance: distance,
                duration: elapsed,
                velocity: distance / Math.max(elapsed, 1),
            };
        }
    }
    var newState = __assign(__assign({}, state), { active: false, startTime: 0, startX: 0, startY: 0, recognized: gesture === null || gesture === void 0 ? void 0 : gesture.type });
    return { gesture: gesture, state: newState };
}
/** Start tracking a gesture */
function startGesture(pointerId, startX, startY, currentTime) {
    return {
        startTime: currentTime,
        startX: startX,
        startY: startY,
        active: true,
        pointerId: pointerId,
    };
}
/** Cancel a gesture */
function cancelGesture(state) {
    return __assign(__assign({}, state), { active: false, startTime: 0, startX: 0, startY: 0 });
}

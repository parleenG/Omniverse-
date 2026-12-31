"use strict";
/**
 * Virtual Joystick for touch input.
 *
 * Two joysticks: left for movement, right for camera look.
 * Designed for accessibility with adjustable touch targets.
 *
 * Deterministic, immutable operations.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_JOYSTICK_CONFIG = void 0;
exports.createVirtualJoystickState = createVirtualJoystickState;
exports.computeJoystickDelta = computeJoystickDelta;
exports.applyJoystickDelta = applyJoystickDelta;
exports.setJoystickPosition = setJoystickPosition;
exports.resetJoystick = resetJoystick;
exports.DEFAULT_JOYSTICK_CONFIG = {
    outerRadius: 80,
    innerRadius: 30,
    touchRadius: 60,
    margin: 20,
};
/** Create a new virtual joystick state */
function createVirtualJoystickState() {
    return { x: 0, y: 0, active: false, pointerId: -1, angle: 0, magnitude: 0 };
}
/** Compute joystick delta from finger position relative to center */
function computeJoystickDelta(fingerX, fingerY, centerX, centerY, config) {
    if (config === void 0) { config = exports.DEFAULT_JOYSTICK_CONFIG; }
    var dx = fingerX - centerX;
    var dy = fingerY - centerY;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var maxRadius = config.outerRadius;
    var clampedX = 0;
    var clampedY = 0;
    var angle = 0;
    var magnitude = 0;
    if (dist > config.innerRadius && dist <= maxRadius) {
        var clampedDist = Math.min(dist, maxRadius);
        var signX = dx >= 0 ? 1 : -1;
        var signY = dy >= 0 ? 1 : -1;
        var normDist = clampedDist / maxRadius;
        clampedX = signX * normDist;
        clampedY = -signY * normDist; // Invert Y for screen coords
        angle = Math.atan2(dy, dx);
        magnitude = normDist;
    }
    else if (dist <= config.innerRadius) {
        // Dead zone - return origin
        clampedX = 0;
        clampedY = 0;
        magnitude = 0;
    }
    else {
        // Outside outer radius - clamp to outer radius
        var signX = dx >= 0 ? 1 : -1;
        var signY = dy >= 0 ? 1 : -1;
        clampedX = signX * (maxRadius / maxRadius);
        clampedY = -signY * (maxRadius / maxRadius);
        angle = Math.atan2(dy, dx);
        magnitude = 1.0;
    }
    return { x: clampedX, y: clampedY, angle: angle, magnitude: magnitude };
}
/** Apply joystick delta to an existing state (immutable) */
function applyJoystickDelta(state, deltaX, deltaY, config) {
    if (config === void 0) { config = exports.DEFAULT_JOYSTICK_CONFIG; }
    var _a = computeJoystickDeltaFromChanges(state.x, state.y, deltaX, deltaY, config), x = _a.x, y = _a.y, magnitude = _a.magnitude, angle = _a.angle;
    return { x: x, y: y, active: magnitude > 0, pointerId: state.pointerId, angle: angle, magnitude: magnitude };
}
/** Compute joystick from delta changes */
function computeJoystickDeltaFromChanges(oldX, oldY, deltaX, deltaY, config) {
    var newX = oldX + deltaX;
    var newY = oldY + deltaY;
    var maxRadius = config.outerRadius;
    var dist = Math.sqrt(newX * newX + newY * newY);
    if (dist > maxRadius) {
        var scaleFactor = maxRadius / dist;
        newX *= scaleFactor;
        newY *= scaleFactor;
    }
    var signX = newX >= 0 ? 1 : -1;
    var signY = newY >= 0 ? 1 : -1;
    var normDist = Math.min(dist / maxRadius, 1.0);
    var magnitude = normDist;
    var clampedX = signX * normDist;
    var clampedY = -signY * normDist; // Invert Y for screen coords
    var a = Math.atan2(newY, newX);
    return { x: clampedX, y: clampedY, angle: a, magnitude: magnitude };
}
/** Set joystick position (e.g., from touch move event) - immutable */
function setJoystickPosition(fingerX, fingerY, centerX, centerY, radius, config) {
    if (config === void 0) { config = exports.DEFAULT_JOYSTICK_CONFIG; }
    var delta = computeJoystickDelta(fingerX, fingerY, centerX, centerY, config);
    return createVirtualJoystickState().x !== 0 || createVirtualJoystickState().y !== 0
        ? { x: delta.x, y: delta.y, active: true, pointerId: -1, angle: delta.angle, magnitude: delta.magnitude }
        : createVirtualJoystickState();
}
/** Return joystick to center (reset) - immutable */
function resetJoystick() {
    return createVirtualJoystickState();
}

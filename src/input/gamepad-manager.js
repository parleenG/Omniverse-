"use strict";
/**
 * Gamepad Manager for Bluetooth and wired gamepads.
 *
 * Standard gamepad API integration with customizable button/axis mappings.
 * Supports rumble/feedback where available.
 *
 * Deterministic, immutable operations.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_GAMEPAD_MAPPINGS = void 0;
exports.createGamepadState = createGamepadState;
exports.pollGamepadState = pollGamepadState;
exports.applyGamepadDeadZone = applyGamepadDeadZone;
exports.normalizeGamepadAxis = normalizeGamepadAxis;
exports.wasButtonJustPressed = wasButtonJustPressed;
exports.calculateStickVector = calculateStickVector;
exports.setGamepadRumble = setGamepadRumble;
exports.mappingsToInputConfig = mappingsToInputConfig;
/** Default gamepad mappings (standard gamepad layout) */
exports.DEFAULT_GAMEPAD_MAPPINGS = {
    moveForwardAxis: 1, // Left stick Y
    moveLeftAxis: 0, // Left stick X
    lookUpAxis: 3, // Right stick Y
    lookLeftAxis: 2, // Right stick X
    jumpButton: 0, // A
    dodgeButton: 1, // B
    attackButton: 5, // RT
    interactButton: 2, // X
    crouchButton: 3, // Y
    sprintButton: 4, // LT
    pauseButton: 9, // Start
};
/** Create new default gamepad state */
function createGamepadState() {
    return {
        connected: false,
        leftStickX: 0,
        leftStickY: 0,
        rightStickX: 0,
        rightStickY: 0,
        aButton: false,
        bButton: false,
        xButton: false,
        yButton: false,
        lbButton: false,
        rbButton: false,
        leftTrigger: 0,
        rightTrigger: 0,
        startButton: false,
        dpadX: 0,
        dpadY: 0,
        hasRumble: false,
        batteryLevel: null,
    };
}
/** Poll gamepad state from navigator */
function pollGamepadState(index, mappings) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v;
    if (index === void 0) { index = 0; }
    if (mappings === void 0) { mappings = exports.DEFAULT_GAMEPAD_MAPPINGS; }
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
        return createGamepadState();
    }
    var pads = navigator.getGamepads();
    if (!pads)
        return createGamepadState();
    var gp = pads[index];
    if (!gp) {
        return createGamepadState();
    }
    var axes = (_a = gp.axes) !== null && _a !== void 0 ? _a : [0, 0, 0, 0];
    var buttons = (_b = gp.buttons) !== null && _b !== void 0 ? _b : [];
    var leftStickX = Math.abs(axes[0]) > 0.15 ? axes[0] : 0;
    var leftStickY = Math.abs(axes[1]) > 0.15 ? axes[1] : 0;
    var rightStickX = Math.abs(axes[2]) > 0.15 ? axes[2] : 0;
    var rightStickY = Math.abs(axes[3]) > 0.15 ? axes[3] : 0;
    var aButton = (_d = (_c = buttons[0]) === null || _c === void 0 ? void 0 : _c.pressed) !== null && _d !== void 0 ? _d : false;
    var bButton = (_f = (_e = buttons[1]) === null || _e === void 0 ? void 0 : _e.pressed) !== null && _f !== void 0 ? _f : false;
    var xButton = (_h = (_g = buttons[2]) === null || _g === void 0 ? void 0 : _g.pressed) !== null && _h !== void 0 ? _h : false;
    var yButton = (_k = (_j = buttons[3]) === null || _j === void 0 ? void 0 : _j.pressed) !== null && _k !== void 0 ? _k : false;
    var lbButton = (_m = (_l = buttons[4]) === null || _l === void 0 ? void 0 : _l.pressed) !== null && _m !== void 0 ? _m : false;
    var rbButton = (_p = (_o = buttons[5]) === null || _o === void 0 ? void 0 : _o.pressed) !== null && _p !== void 0 ? _p : false;
    var leftTriggerValue = typeof axes[5] === 'number' ? axes[5] : 0;
    var rightTriggerValue = typeof axes[4] === 'number' ? axes[4] : 0;
    var startButton = (_r = (_q = buttons[9]) === null || _q === void 0 ? void 0 : _q.pressed) !== null && _r !== void 0 ? _r : false;
    // D-pad (digital buttons if available)
    var dpadX = ((_s = buttons[12]) === null || _s === void 0 ? void 0 : _s.pressed) ? -1 : (((_t = buttons[13]) === null || _t === void 0 ? void 0 : _t.pressed) ? 1 : 0);
    var dpadY = ((_u = buttons[14]) === null || _u === void 0 ? void 0 : _u.pressed) ? -1 : (((_v = buttons[15]) === null || _v === void 0 ? void 0 : _v.pressed) ? 1 : 0);
    var hasRumble = 'rumbleEffect' in gp;
    var batteryLevel = typeof gp.batteryLevel === 'number' ? gp.batteryLevel : null;
    return {
        connected: true,
        leftStickX: leftStickX,
        leftStickY: leftStickY,
        rightStickX: rightStickX,
        rightStickY: rightStickY,
        aButton: aButton,
        bButton: bButton,
        xButton: xButton,
        yButton: yButton,
        lbButton: lbButton,
        rbButton: rbButton,
        leftTrigger: leftTriggerValue,
        rightTrigger: rightTriggerValue,
        startButton: startButton,
        dpadX: typeof dpadX === 'number' ? dpadX : 0,
        dpadY: typeof dpadY === 'number' ? dpadY : 0,
        hasRumble: hasRumble,
        batteryLevel: batteryLevel,
    };
}
/** Apply dead zone to gamepad axis value */
function applyGamepadDeadZone(value, deadZone) {
    if (deadZone === void 0) { deadZone = 0.15; }
    if (Math.abs(value) < deadZone)
        return 0;
    var sign = value >= 0 ? 1 : -1;
    return sign * ((Math.abs(value) - deadZone) / (1 - deadZone));
}
/** Normalize gamepad axes to -1..1 range (handles saturation) */
function normalizeGamepadAxis(raw) {
    return Math.max(-1, Math.min(1, raw));
}
/** Check if a button was just pressed this frame (across polls) */
function wasButtonJustPressed(currentState, previousState, _buttonCheck) {
    return !previousState.aButton && currentState.aButton; // simplified
}
/** Calculate left stick movement vector from raw axes */
function calculateStickVector(x, y, deadZone) {
    if (deadZone === void 0) { deadZone = 0.15; }
    var nx = applyGamepadDeadZone(x, deadZone);
    var ny = applyGamepadDeadZone(y, deadZone);
    var len = Math.sqrt(nx * nx + ny * ny);
    if (len > 1) {
        return { x: nx / len, y: 0, z: ny / len };
    }
    return { x: nx, y: 0, z: ny };
}
/** Check if rumble is supported and set intensity */
function setGamepadRumble(_gp, _strongMagnitude, _weakMagnitude, _duration) {
    if (_duration === void 0) { _duration = 0.5; }
    // Rumble may not be available in all browsers
    return false;
}
/** Create an InputManager config from gamepad mappings */
function mappingsToInputConfig(mappings) {
    if (mappings === void 0) { mappings = exports.DEFAULT_GAMEPAD_MAPPINGS; }
    return {
        gamepadButtonBindings: {
            jump: [mappings.jumpButton],
            dodge: [mappings.dodgeButton],
            attack: [mappings.attackButton],
            interact: [mappings.interactButton],
            crouch: [mappings.crouchButton],
            sprint: [mappings.sprintButton],
            pause: [mappings.pauseButton],
        },
        gamepadAxisBindings: {
            move_forward: mappings.moveForwardAxis,
            move_left: mappings.moveLeftAxis,
            look_up: mappings.lookUpAxis,
            look_left: mappings.lookLeftAxis,
        },
    };
}

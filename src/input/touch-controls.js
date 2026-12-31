"use strict";
/**
 * Touch Controls for mobile.
 *
 * Virtual joystick + on-screen buttons (jump, attack, interact, etc.).
 * Accessibility: adjustable touch target sizes, reduce motion support.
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
exports.DEFAULT_TOUCH_CONTROLS_CONFIG = void 0;
exports.createTouchButtonState = createTouchButtonState;
exports.updateTouchButtonState = updateTouchButtonState;
exports.createTouchControlsState = createTouchControlsState;
exports.updateJoystickFromTouch = updateJoystickFromTouch;
exports.setButtonPressed = setButtonPressed;
exports.resetTouchControls = resetTouchControls;
var virtual_joystick_js_1 = require("./virtual-joystick.js");
/** Create new touch button state */
function createTouchButtonState(config, initiallyPressed) {
    if (initiallyPressed === void 0) { initiallyPressed = false; }
    return {
        id: "".concat(config.x, "-").concat(config.y),
        pressed: initiallyPressed,
        held: false,
        pressTime: 0,
        config: config,
    };
}
/** Update touch button state from pointer event */
function updateTouchButtonState(state, isPressed, currentTime) {
    return __assign(__assign({}, state), { pressed: isPressed, held: state.pressed ? (currentTime - state.pressTime > 500) : false, pressTime: isPressed ? currentTime : state.pressTime });
}
/** Default touch controls config */
exports.DEFAULT_TOUCH_CONTROLS_CONFIG = {
    leftJoystickRadius: 80,
    rightJoystickRadius: 80,
    jumpButton: {
        x: 240,
        y: 400,
        width: 80,
        height: 80,
        label: 'Jump',
        action: 'jump',
        pressed: false,
        minRadius: 40,
        backgroundColor: '#4A90E2',
        textColor: '#FFFFFF',
    },
    attackButton: {
        x: 340,
        y: 400,
        width: 80,
        height: 80,
        label: 'Attack',
        action: 'attack',
        pressed: false,
        minRadius: 40,
        backgroundColor: '#E24A5F',
        textColor: '#FFFFFF',
    },
    interactButton: {
        x: 160,
        y: 400,
        width: 80,
        height: 80,
        label: 'Interact',
        action: 'interact',
        pressed: false,
        minRadius: 40,
        backgroundColor: '#7E57C5',
        textColor: '#FFFFFF',
    },
    crouchButton: {
        x: 160,
        y: 500,
        width: 80,
        height: 80,
        label: 'Crouch',
        action: 'crouch',
        pressed: false,
        minRadius: 40,
        backgroundColor: '#558B2F',
        textColor: '#FFFFFF',
    },
    sprintButton: {
        x: 240,
        y: 500,
        width: 80,
        height: 80,
        label: 'Sprint',
        action: 'sprint',
        pressed: false,
        minRadius: 40,
        backgroundColor: '#E65100',
        textColor: '#FFFFFF',
    },
    touchTargetScale: 1.0,
};
/** Create new empty touch controls state */
function createTouchControlsState(config) {
    if (config === void 0) { config = exports.DEFAULT_TOUCH_CONTROLS_CONFIG; }
    return {
        leftJoystick: (0, virtual_joystick_js_1.createVirtualJoystickState)(),
        rightJoystick: (0, virtual_joystick_js_1.createVirtualJoystickState)(),
        buttons: {
            jump: createTouchButtonState(config.jumpButton),
            attack: createTouchButtonState(config.attackButton),
            interact: createTouchButtonState(config.interactButton),
            crouch: createTouchButtonState(config.crouchButton),
            sprint: createTouchButtonState(config.sprintButton),
        },
        visible: false,
    };
}
/** Update joystick from finger position */
function updateJoystickFromTouch(joystick, fingerX, fingerY, centerX, centerY, radius, config) {
    if (config === void 0) { config = virtual_joystick_js_1.DEFAULT_JOYSTICK_CONFIG; }
    return (0, virtual_joystick_js_1.applyJoystickDelta)(joystick, fingerX - centerX, fingerY - centerY, config);
}
/** Set a button pressed state */
function setButtonPressed(state, buttonId, isPressed, currentTime) {
    var newButtons = __assign({}, state.buttons);
    if (newButtons[buttonId]) {
        newButtons[buttonId] = updateTouchButtonState(newButtons[buttonId], isPressed, currentTime);
    }
    return __assign(__assign({}, state), { buttons: newButtons });
}
/** Reset all joysticks */
function resetTouchControls() {
    return createTouchControlsState();
}

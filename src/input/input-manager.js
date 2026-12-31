"use strict";
/**
 * Input Manager for Omniverse Chronicles.
 *
 * Unified input system handling keyboard, mouse, gamepad, and touch controls.
 * Produces a single immutable InputState per frame that integrates with the
 * character controller via setCharacterInput().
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
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InputManager = exports.ZERO_INPUT_STATE = exports.DEFAULT_INPUT_CONFIG = void 0;
exports.createInputState = createInputState;
exports.createInputManager = createInputManager;
exports.DEFAULT_INPUT_CONFIG = {
    gamepadDeadZone: 0.15,
    mouseSensitivity: 0.002,
    touchSensitivity: 0.005,
    touchTargetScale: 1.0,
    usePointerLock: true,
    keyBindings: {
        move_forward: ['KeyW', 'ArrowUp'],
        move_backward: ['KeyS', 'ArrowDown'],
        move_left: ['KeyA', 'ArrowLeft'],
        move_right: ['KeyD', 'ArrowRight'],
        look_up: [],
        look_down: [],
        look_left: [],
        look_right: [],
        jump: ['Space'],
        attack: ['Mouse0'],
        interact: ['KeyE'],
        dodge: ['ShiftLeft'],
        sprint: ['ShiftRight'],
        crouch: ['KeyC'],
        pause: ['Escape'],
    },
    gamepadButtonBindings: {
        jump: [0],
        attack: [7],
        interact: [2],
        dodge: [1],
        sprint: [6],
        crouch: [3],
        pause: [9],
    },
    gamepadAxisBindings: {
        move_forward: 1,
        move_left: 0,
        look_up: 3,
        look_left: 2,
    },
};
exports.ZERO_INPUT_STATE = {
    movement: { x: 0, y: 0, z: 0 },
    look: { x: 0, y: 0, z: 0 },
    jump: false,
    attack: false,
    interact: false,
    dodge: false,
    sprint: false,
    crouch: false,
    pause: false,
    touches: [],
    active: false,
};
/** Create a new input state */
function createInputState(overrides) {
    if (overrides === void 0) { overrides = {}; }
    return __assign(__assign(__assign({}, exports.ZERO_INPUT_STATE), overrides), { movement: overrides.movement ? __assign({}, overrides.movement) : { x: 0, y: 0, z: 0 }, look: overrides.look ? __assign({}, overrides.look) : { x: 0, y: 0, z: 0 }, touches: overrides.touches ? __spreadArray([], overrides.touches, true) : [] });
}
/** InputManager aggregates input from all sources */
var InputManager = /** @class */ (function () {
    function InputManager(config) {
        if (config === void 0) { config = {}; }
        this.element = null;
        this.keysDown = new Set();
        this.keysPressed = new Set();
        this.keysReleased = new Set();
        this.mouseDeltaX = 0;
        this.mouseDeltaY = 0;
        this.mouseButtons = new Set();
        this.pointerLocked = false;
        this.gamepads = [];
        this.gamepadConnected = false;
        this.touches = new Map();
        this.virtualJoystickLeft = { x: 0, y: 0, active: false };
        this.virtualJoystickRight = { x: 0, y: 0, active: false };
        this.listeners = [];
        this.config = __assign(__assign({}, exports.DEFAULT_INPUT_CONFIG), config);
        this.state = createInputState();
    }
    /** Attach input listeners to a DOM element */
    InputManager.prototype.attach = function (element) {
        var _this = this;
        this.detach();
        this.element = element;
        var keyDown = function (e) {
            if (!_this.keysDown.has(e.code))
                _this.keysPressed.add(e.code);
            _this.keysDown.add(e.code);
            if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
                e.preventDefault();
            }
        };
        var keyUp = function (e) {
            _this.keysDown.delete(e.code);
            _this.keysReleased.add(e.code);
        };
        var mouseMove = function (e) {
            _this.mouseDeltaX += e.movementX;
            _this.mouseDeltaY += e.movementY;
        };
        var mouseDown = function (e) {
            _this.mouseButtons.add(e.button);
        };
        var mouseUp = function (e) {
            _this.mouseButtons.delete(e.button);
        };
        var pointerLockChange = function () {
            _this.pointerLocked = document.pointerLockElement === _this.element;
        };
        var click = function () {
            var _a, _b;
            if (_this.config.usePointerLock && _this.element && !_this.pointerLocked) {
                (_b = (_a = _this.element).requestPointerLock) === null || _b === void 0 ? void 0 : _b.call(_a);
            }
        };
        var touchStart = function (e) {
            for (var i = 0; i < e.changedTouches.length; i++) {
                var t = e.changedTouches[i];
                _this.touches.set(t.identifier, {
                    id: t.identifier,
                    x: t.clientX,
                    y: t.clientY,
                    radius: 40 * _this.config.touchTargetScale,
                    pressed: true,
                });
            }
            e.preventDefault();
        };
        var touchMove = function (e) {
            for (var i = 0; i < e.changedTouches.length; i++) {
                var t = e.changedTouches[i];
                var existing = _this.touches.get(t.identifier);
                if (existing) {
                    _this.touches.set(t.identifier, __assign(__assign({}, existing), { x: t.clientX, y: t.clientY }));
                }
            }
            e.preventDefault();
        };
        var touchEnd = function (e) {
            for (var i = 0; i < e.changedTouches.length; i++) {
                var t = e.changedTouches[i];
                _this.touches.delete(t.identifier);
            }
            e.preventDefault();
        };
        var gamepadConnected = function (e) {
            _this.gamepads[e.gamepad.index] = e.gamepad;
            _this.gamepadConnected = true;
        };
        var gamepadDisconnected = function (e) {
            _this.gamepads[e.gamepad.index] = null;
            _this.gamepadConnected = _this.gamepads.some(function (g) { return g !== null; });
        };
        var reg = function (target, type, handler, opts) {
            target.addEventListener(type, handler, opts);
            _this.listeners.push({ target: target, type: type, handler: handler });
        };
        reg(window, 'keydown', keyDown);
        reg(window, 'keyup', keyUp);
        reg(element, 'mousemove', mouseMove);
        reg(element, 'mousedown', mouseDown);
        reg(element, 'mouseup', mouseUp);
        reg(document, 'pointerlockchange', pointerLockChange);
        reg(element, 'click', click);
        reg(element, 'touchstart', touchStart, { passive: false });
        reg(element, 'touchmove', touchMove, { passive: false });
        reg(element, 'touchend', touchEnd, { passive: false });
        reg(window, 'gamepadconnected', gamepadConnected);
        reg(window, 'gamepaddisconnected', gamepadDisconnected);
        if (navigator.getGamepads) {
            var pads = navigator.getGamepads();
            for (var i = 0; i < pads.length; i++) {
                if (pads[i]) {
                    this.gamepads[i] = pads[i];
                    this.gamepadConnected = true;
                }
            }
        }
    };
    /** Detach all listeners */
    InputManager.prototype.detach = function () {
        for (var _i = 0, _a = this.listeners; _i < _a.length; _i++) {
            var _b = _a[_i], target = _b.target, type = _b.type, handler = _b.handler;
            target.removeEventListener(type, handler);
        }
        this.listeners = [];
        this.element = null;
        this.pointerLocked = false;
    };
    /** Poll gamepads (must be called each frame) */
    InputManager.prototype.pollGamepads = function () {
        if (!navigator.getGamepads)
            return;
        var pads = navigator.getGamepads();
        for (var i = 0; i < pads.length; i++) {
            if (pads[i])
                this.gamepads[i] = pads[i];
        }
    };
    /** Update input state for this frame. Returns new immutable InputState. */
    InputManager.prototype.update = function (dt) {
        var _a, _b, _c, _d;
        this.pollGamepads();
        var cfg = this.config;
        var mx = 0, mz = 0;
        if (this.isActionDown('move_forward'))
            mz -= 1;
        if (this.isActionDown('move_backward'))
            mz += 1;
        if (this.isActionDown('move_left'))
            mx -= 1;
        if (this.isActionDown('move_right'))
            mx += 1;
        if (this.gamepadConnected) {
            var gp = this.gamepads.find(function (g) { return g !== null; });
            if (gp) {
                var lx_1 = this.applyDeadZone((_a = gp.axes[0]) !== null && _a !== void 0 ? _a : 0, cfg.gamepadDeadZone);
                var ly_1 = this.applyDeadZone((_b = gp.axes[1]) !== null && _b !== void 0 ? _b : 0, cfg.gamepadDeadZone);
                mx += lx_1;
                mz += ly_1;
            }
        }
        if (this.virtualJoystickLeft.active) {
            mx += this.virtualJoystickLeft.x;
            mz += this.virtualJoystickLeft.y;
        }
        var mlen = Math.sqrt(mx * mx + mz * mz);
        if (mlen > 1) {
            mx /= mlen;
            mz /= mlen;
        }
        var lx = this.mouseDeltaX * cfg.mouseSensitivity;
        var ly = this.mouseDeltaY * cfg.mouseSensitivity;
        this.mouseDeltaX = 0;
        this.mouseDeltaY = 0;
        if (this.gamepadConnected) {
            var gp = this.gamepads.find(function (g) { return g !== null; });
            if (gp) {
                var rx = this.applyDeadZone((_c = gp.axes[2]) !== null && _c !== void 0 ? _c : 0, cfg.gamepadDeadZone);
                var ry = this.applyDeadZone((_d = gp.axes[3]) !== null && _d !== void 0 ? _d : 0, cfg.gamepadDeadZone);
                lx += rx * 0.05;
                ly += ry * 0.05;
            }
        }
        if (this.virtualJoystickRight.active) {
            lx += this.virtualJoystickRight.x * cfg.touchSensitivity;
            ly += this.virtualJoystickRight.y * cfg.touchSensitivity;
        }
        var jump = this.isActionDown('jump') || this.isGamepadButton('jump');
        var attack = this.isActionDown('attack') || this.isGamepadButton('attack');
        var interact = this.isActionDown('interact') || this.isGamepadButton('interact');
        var dodge = this.isActionDown('dodge') || this.isGamepadButton('dodge');
        var sprint = this.isActionDown('sprint') || this.isGamepadButton('sprint');
        var crouch = this.isActionDown('crouch') || this.isGamepadButton('crouch');
        var pause = this.isActionPressed('pause') || this.isGamepadButtonPressed('pause');
        var touchPoints = [];
        for (var _i = 0, _e = Array.from(this.touches.values()); _i < _e.length; _i++) {
            var tp = _e[_i];
            touchPoints.push(__assign({}, tp));
        }
        var movement = { x: mx, y: 0, z: mz };
        var look = { x: ly, y: lx, z: 0 };
        var active = mlen > 0.01 || Math.abs(lx) > 0.001 || Math.abs(ly) > 0.001 ||
            jump || attack || interact || dodge || sprint || crouch || pause || touchPoints.length > 0;
        this.state = createInputState({
            movement: movement,
            look: look,
            jump: jump,
            attack: attack,
            interact: interact,
            dodge: dodge,
            sprint: sprint,
            crouch: crouch,
            pause: pause,
            touches: touchPoints,
            active: active,
        });
        this.keysPressed.clear();
        this.keysReleased.clear();
        return this.state;
    };
    /** Get current input state (immutable) */
    InputManager.prototype.getInputState = function () {
        return this.state;
    };
    /** Apply input to a character controller state */
    InputManager.prototype.applyToCharacter = function (state) {
        var mod = require('../physics/character-controller.js');
        return mod.setCharacterInput(state, { direction: this.state.movement, jump: this.state.jump });
    };
    InputManager.prototype.isActionDown = function (action) {
        var _this = this;
        var _a;
        var keys = (_a = this.config.keyBindings[action]) !== null && _a !== void 0 ? _a : [];
        return keys.some(function (k) { return _this.keysDown.has(k); });
    };
    InputManager.prototype.isActionPressed = function (action) {
        var _this = this;
        var _a;
        var keys = (_a = this.config.keyBindings[action]) !== null && _a !== void 0 ? _a : [];
        return keys.some(function (k) { return _this.keysPressed.has(k); });
    };
    InputManager.prototype.isGamepadButton = function (action) {
        var _a;
        var idxs = (_a = this.config.gamepadButtonBindings[action]) !== null && _a !== void 0 ? _a : [];
        var gp = this.gamepads.find(function (g) { return g !== null; });
        if (!gp)
            return false;
        return idxs.some(function (i) { var _a, _b; return ((_b = (_a = gp.buttons[i]) === null || _a === void 0 ? void 0 : _a.pressed) !== null && _b !== void 0 ? _b : false); });
    };
    InputManager.prototype.isGamepadButtonPressed = function (action) {
        return this.isGamepadButton(action);
    };
    InputManager.prototype.applyDeadZone = function (value, deadZone) {
        if (Math.abs(value) < deadZone)
            return 0;
        var sign = value >= 0 ? 1 : -1;
        return sign * ((Math.abs(value) - deadZone) / (1 - deadZone));
    };
    InputManager.prototype.remapKey = function (action, keys) {
        var _a;
        this.config.keyBindings = __assign(__assign({}, this.config.keyBindings), (_a = {}, _a[action] = keys, _a));
    };
    InputManager.prototype.remapGamepadButton = function (action, buttons) {
        var _a;
        this.config.gamepadButtonBindings = __assign(__assign({}, this.config.gamepadButtonBindings), (_a = {}, _a[action] = buttons, _a));
    };
    InputManager.prototype.setTouchTargetScale = function (scale) {
        this.config.touchTargetScale = Math.max(0.5, Math.min(3.0, scale));
    };
    InputManager.prototype.setVirtualJoystickLeft = function (x, y, active) {
        this.virtualJoystickLeft = { x: x, y: y, active: active };
    };
    InputManager.prototype.setVirtualJoystickRight = function (x, y, active) {
        this.virtualJoystickRight = { x: x, y: y, active: active };
    };
    InputManager.prototype.getConfig = function () {
        return this.config;
    };
    return InputManager;
}());
exports.InputManager = InputManager;
/** Create an InputManager instance */
function createInputManager(config) {
    return new InputManager(config);
}

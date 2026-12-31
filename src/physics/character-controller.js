"use strict";
/**
 * Character Controller for Omniverse Chronicles physics engine.
 * Capsule-based character with slope limiting, step height, ground detection.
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
exports.distanceSq = exports.cross = exports.scale = exports.add = exports.sub = exports.normalize = exports.length = exports.dot = exports.DEFAULT_CHARACTER_CONFIG = void 0;
exports.createCharacterController = createCharacterController;
exports.setCharacterInput = setCharacterInput;
exports.stepCharacterController = stepCharacterController;
exports.updateCharacterRotation = updateCharacterRotation;
exports.syncWithPhysicsBody = syncWithPhysicsBody;
exports.applyToPhysicsBody = applyToPhysicsBody;
var vector3_js_1 = require("./vector3.js");
var physics_world_js_1 = require("./physics-world.js");
/** Default character controller config */
exports.DEFAULT_CHARACTER_CONFIG = {
    radius: 0.5,
    halfHeight: 1.0,
    maxSlopeAngle: Math.PI / 3, // 60 degrees
    stepHeight: 0.3,
    stepDownHeight: 0.5,
    jumpVelocity: 8.0,
    gravityScale: 1.0,
    airControl: 0.1,
    groundFriction: 10.0,
    maxGroundSpeed: 6.0,
    maxAirSpeed: 4.0,
    accelerationTime: 0.1,
    decelerationTime: 0.05,
    groundLayerMask: 0xFFFFFFFF,
    groundCheckDistance: 0.1,
    slideOnSlopes: true,
    minGroundDot: 0.5, // cos(60°)
};
/** Create character controller */
function createCharacterController(id, position, config) {
    if (config === void 0) { config = {}; }
    var fullConfig = __assign(__assign({}, exports.DEFAULT_CHARACTER_CONFIG), config);
    fullConfig.minGroundDot = Math.cos(fullConfig.maxSlopeAngle);
    return {
        id: id,
        position: position,
        velocity: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        grounded: false,
        groundNormal: { x: 0, y: 1, z: 0 },
        groundBodyId: null,
        groundTime: 0,
        jumping: false,
        jumpCooldown: 0,
        inputDirection: { x: 0, y: 0, z: 0 },
        inputJump: false,
        config: fullConfig,
        colliderId: null,
        bodyId: null,
    };
}
/** Set input for character */
function setCharacterInput(state, input) {
    var _a;
    return __assign(__assign({}, state), { inputDirection: input.direction ? (0, vector3_js_1.normalize)(input.direction) : state.inputDirection, inputJump: (_a = input.jump) !== null && _a !== void 0 ? _a : state.inputJump });
}
/** Step character controller */
function stepCharacterController(state, world, dt) {
    var currentState = __assign({}, state);
    var config = currentState.config;
    // Update jump cooldown
    if (currentState.jumpCooldown > 0) {
        currentState = __assign(__assign({}, currentState), { jumpCooldown: currentState.jumpCooldown - dt });
    }
    // Ground check
    var groundHit = checkGround(currentState, world);
    var wasGrounded = currentState.grounded;
    if (groundHit) {
        currentState = __assign(__assign({}, currentState), { grounded: true, groundNormal: groundHit.normal, groundBodyId: groundHit.bodyId, groundTime: currentState.groundTime + dt });
    }
    else {
        currentState = __assign(__assign({}, currentState), { grounded: false, groundNormal: { x: 0, y: 1, z: 0 }, groundBodyId: null, groundTime: 0 });
    }
    // Handle jumping
    var jumped = false;
    if (currentState.inputJump && currentState.grounded && currentState.jumpCooldown <= 0) {
        currentState = __assign(__assign({}, currentState), { velocity: { x: currentState.velocity.x, y: config.jumpVelocity, z: currentState.velocity.z }, grounded: false, jumping: true, jumpCooldown: 0.1 });
        jumped = true;
    }
    else if (!currentState.inputJump) {
        currentState = __assign(__assign({}, currentState), { jumping: false });
    }
    // Compute target velocity
    var targetVelocity = computeTargetVelocity(currentState, config);
    // Accelerate towards target
    currentState = accelerate(currentState, targetVelocity, dt, config);
    // Apply gravity
    if (!currentState.grounded) {
        currentState = applyGravity(currentState, world.config.gravity, dt, config);
    }
    // Move character (capsule cast)
    var moveResult = moveCharacter(currentState, world, dt);
    currentState = moveResult.state;
    // Handle slope sliding
    if (currentState.grounded && config.slideOnSlopes) {
        currentState = handleSlopeSliding(currentState, config);
    }
    // Step up/down
    currentState = handleStepping(currentState, world, dt);
    // Final ground check
    var finalGroundHit = checkGround(currentState, world);
    if (finalGroundHit) {
        currentState = __assign(__assign({}, currentState), { grounded: true, groundNormal: finalGroundHit.normal, groundBodyId: finalGroundHit.bodyId });
    }
    // Wall hits for sliding
    var wallHits = findWallHits(currentState, world);
    return {
        state: currentState,
        moved: (0, vector3_js_1.distanceSq)(currentState.position, state.position) > 0.0001,
        jumped: jumped,
        groundHit: finalGroundHit,
        wallHits: wallHits,
    };
}
/** Compute target velocity from input */
function computeTargetVelocity(state, config) {
    if ((0, vector3_js_1.length)(state.inputDirection) === 0) {
        return { x: 0, y: state.velocity.y, z: 0 };
    }
    var maxSpeed = state.grounded ? config.maxGroundSpeed : config.maxAirSpeed;
    var horizontal = { x: state.inputDirection.x, y: 0, z: state.inputDirection.z };
    var horizontalLen = (0, vector3_js_1.length)(horizontal);
    if (horizontalLen === 0) {
        return { x: 0, y: state.velocity.y, z: 0 };
    }
    var horizontalNorm = (0, vector3_js_1.scale)(horizontal, 1 / horizontalLen);
    var targetHorizontal = (0, vector3_js_1.scale)(horizontalNorm, maxSpeed);
    return {
        x: targetHorizontal.x,
        y: state.velocity.y,
        z: targetHorizontal.z,
    };
}
/** Accelerate towards target velocity */
function accelerate(state, target, dt, config) {
    var isGrounded = state.grounded;
    var accelTime = isGrounded ? config.accelerationTime : config.accelerationTime / config.airControl;
    var decelTime = isGrounded ? config.decelerationTime : config.decelerationTime / config.airControl;
    var targetHoriz = { x: target.x, y: 0, z: target.z };
    var currentHoriz = { x: state.velocity.x, y: 0, z: state.velocity.z };
    var targetSpeed = (0, vector3_js_1.length)(targetHoriz);
    var currentSpeed = (0, vector3_js_1.length)(currentHoriz);
    var newHoriz;
    if (targetSpeed === 0) {
        // Decelerate
        if (currentSpeed > 0) {
            var decelRate = currentSpeed / decelTime;
            var newSpeed = Math.max(0, currentSpeed - decelRate * dt);
            var dir = (0, vector3_js_1.scale)(currentHoriz, 1 / currentSpeed);
            newHoriz = (0, vector3_js_1.scale)(dir, newSpeed);
        }
        else {
            newHoriz = { x: 0, y: 0, z: 0 };
        }
    }
    else {
        // Accelerate towards target
        var accelRate = targetSpeed / accelTime;
        var toTarget = (0, vector3_js_1.sub)(targetHoriz, currentHoriz);
        var toTargetLen = (0, vector3_js_1.length)(toTarget);
        if (toTargetLen > 0) {
            var dir = (0, vector3_js_1.scale)(toTarget, 1 / toTargetLen);
            var maxChange = accelRate * dt;
            var change = Math.min(maxChange, toTargetLen);
            newHoriz = (0, vector3_js_1.add)(currentHoriz, (0, vector3_js_1.scale)(dir, change));
        }
        else {
            newHoriz = currentHoriz;
        }
    }
    return __assign(__assign({}, state), { velocity: { x: newHoriz.x, y: state.velocity.y, z: newHoriz.z } });
}
/** Apply gravity */
function applyGravity(state, gravity, dt, config) {
    var gravityForce = (0, vector3_js_1.scale)(gravity, config.gravityScale);
    return __assign(__assign({}, state), { velocity: (0, vector3_js_1.add)(state.velocity, (0, vector3_js_1.scale)(gravityForce, dt)) });
}
/** Check ground using raycast and capsule cast */
function checkGround(state, world) {
    var config = state.config;
    var capsuleBottom = (0, vector3_js_1.add)(state.position, { x: 0, y: -config.halfHeight, z: 0 });
    var rayOrigin = (0, vector3_js_1.add)(capsuleBottom, { x: 0, y: config.groundCheckDistance, z: 0 });
    var rayDir = { x: 0, y: -1, z: 0 };
    var maxDist = config.groundCheckDistance + config.radius + 0.01;
    // Raycast down
    var rayHit = (0, physics_world_js_1.raycastWorld)(world, rayOrigin, rayDir, maxDist, config.groundLayerMask);
    if (rayHit.hit && rayHit.normal) {
        var walkable = (0, vector3_js_1.dot)(rayHit.normal, { x: 0, y: 1, z: 0 }) >= config.minGroundDot;
        return {
            point: rayHit.point,
            normal: rayHit.normal,
            distance: rayHit.distance,
            bodyId: rayHit.bodyId,
            colliderId: rayHit.colliderId,
            walkable: walkable,
        };
    }
    // Capsule cast for better ground detection on edges
    // (simplified - would use proper capsule cast in production)
    return null;
}
/** Move character using capsule sweep */
function moveCharacter(state, world, dt) {
    var config = state.config;
    var displacement = (0, vector3_js_1.scale)(state.velocity, dt);
    var moveDist = (0, vector3_js_1.length)(displacement);
    if (moveDist < 0.0001) {
        return { state: state, hit: false };
    }
    var moveDir = (0, vector3_js_1.normalize)(displacement);
    var startTop = (0, vector3_js_1.add)(state.position, { x: 0, y: config.halfHeight, z: 0 });
    var startBottom = (0, vector3_js_1.add)(state.position, { x: 0, y: -config.halfHeight, z: 0 });
    var endTop = (0, vector3_js_1.add)(startTop, displacement);
    var endBottom = (0, vector3_js_1.add)(startBottom, displacement);
    // Sweep capsule - simplified to raycast for now
    // In production, use proper capsule cast against broad phase
    var sweepHit = (0, physics_world_js_1.raycastWorld)(world, state.position, moveDir, moveDist + config.radius, config.groundLayerMask);
    var newPosition = state.position;
    var hit = false;
    var hitNormal;
    if (sweepHit.hit && sweepHit.distance !== undefined && sweepHit.distance < moveDist + config.radius) {
        // Hit something - slide along wall
        hit = true;
        hitNormal = sweepHit.normal;
        // Project displacement onto wall plane
        var slideDist = Math.max(0, sweepHit.distance - config.radius);
        newPosition = (0, vector3_js_1.add)(state.position, (0, vector3_js_1.scale)(moveDir, slideDist));
        // Slide remaining distance along wall
        var remaining = moveDist - slideDist;
        if (remaining > 0.001 && hitNormal) {
            var slideDir = (0, vector3_js_1.normalize)((0, vector3_js_1.sub)(moveDir, (0, vector3_js_1.scale)(hitNormal, (0, vector3_js_1.dot)(moveDir, hitNormal))));
            if ((0, vector3_js_1.length)(slideDir) > 0.001) {
                var slideHit = (0, physics_world_js_1.raycastWorld)(world, newPosition, slideDir, remaining, config.groundLayerMask);
                if (slideHit.hit && slideHit.distance !== undefined && slideHit.distance < remaining) {
                    newPosition = (0, vector3_js_1.add)(newPosition, (0, vector3_js_1.scale)(slideDir, slideHit.distance));
                }
                else {
                    newPosition = (0, vector3_js_1.add)(newPosition, (0, vector3_js_1.scale)(slideDir, remaining));
                }
            }
        }
    }
    else {
        newPosition = (0, vector3_js_1.add)(state.position, displacement);
    }
    // Clamp to ground if grounded
    var finalPosition = newPosition;
    if (state.grounded) {
        var groundHit = checkGround(__assign(__assign({}, state), { position: newPosition }), world);
        if (groundHit && groundHit.walkable) {
            finalPosition = { x: newPosition.x, y: groundHit.point.y + config.halfHeight, z: newPosition.z };
        }
    }
    return {
        state: __assign(__assign({}, state), { position: finalPosition }),
        hit: hit,
        normal: hitNormal,
    };
}
/** Handle slope sliding */
function handleSlopeSliding(state, config) {
    var groundDot = (0, vector3_js_1.dot)(state.groundNormal, { x: 0, y: 1, z: 0 });
    if (groundDot < config.minGroundDot && groundDot > 0) {
        // Sliding on slope
        var slideDir = (0, vector3_js_1.normalize)((0, vector3_js_1.sub)({ x: 0, y: 1, z: 0 }, (0, vector3_js_1.scale)(state.groundNormal, groundDot)));
        var slideAccel = 9.81 * (1 - groundDot) * 0.5;
        var slideVel = (0, vector3_js_1.scale)(slideDir, slideAccel);
        return __assign(__assign({}, state), { velocity: (0, vector3_js_1.add)(state.velocity, (0, vector3_js_1.scale)(slideVel, 1 / 60)) });
    }
    return state;
}
/** Handle step up/down */
function handleStepping(state, world, dt) {
    var config = state.config;
    if (!state.grounded)
        return state;
    // Check for step up in movement direction
    var horizVel = { x: state.velocity.x, y: 0, z: state.velocity.z };
    var speed = (0, vector3_js_1.length)(horizVel);
    if (speed < 0.1)
        return state;
    var moveDir = (0, vector3_js_1.normalize)(horizVel);
    var checkDist = config.radius + 0.1;
    // Raycast at foot level for step up
    var footOrigin = (0, vector3_js_1.add)(state.position, { x: 0, y: -config.halfHeight + 0.05, z: 0 });
    var stepUpHit = (0, physics_world_js_1.raycastWorld)(world, footOrigin, moveDir, checkDist, config.groundLayerMask);
    if (stepUpHit.hit && stepUpHit.point) {
        var stepHeight = stepUpHit.point.y - (state.position.y - config.halfHeight);
        if (stepHeight > 0.05 && stepHeight <= config.stepHeight) {
            // Try to step up
            var topOrigin = (0, vector3_js_1.add)(state.position, { x: 0, y: config.halfHeight - stepHeight + 0.05, z: 0 });
            var topHit = (0, physics_world_js_1.raycastWorld)(world, topOrigin, moveDir, checkDist, config.groundLayerMask);
            if (!topHit.hit) {
                // Clear above - can step up
                var newPos = { x: state.position.x, y: state.position.y + stepHeight, z: state.position.z };
                return __assign(__assign({}, state), { position: newPos });
            }
        }
    }
    // Check for step down
    var downOrigin = (0, vector3_js_1.add)(state.position, { x: 0, y: -config.halfHeight + 0.1, z: 0 });
    var downDir = { x: 0, y: -1, z: 0 };
    var downHit = (0, physics_world_js_1.raycastWorld)(world, downOrigin, downDir, config.stepDownHeight, config.groundLayerMask);
    if (!downHit.hit) {
        // No ground ahead - check if we should step down
        var forwardDownOrigin = (0, vector3_js_1.add)(state.position, { x: 0, y: -config.halfHeight + config.stepDownHeight, z: 0 });
        var forwardDownHit = (0, physics_world_js_1.raycastWorld)(world, forwardDownOrigin, moveDir, checkDist, config.groundLayerMask);
        if (forwardDownHit.hit && forwardDownHit.point) {
            var dropHeight = (state.position.y - config.halfHeight) - forwardDownHit.point.y;
            if (dropHeight > 0.05 && dropHeight <= config.stepDownHeight) {
                var newPos = { x: state.position.x, y: forwardDownHit.point.y + config.halfHeight, z: state.position.z };
                return __assign(__assign({}, state), { position: newPos });
            }
        }
    }
    return state;
}
/** Find wall hits for sliding */
function findWallHits(state, world) {
    var config = state.config;
    var hits = [];
    // Check around capsule at waist height
    var waistHeight = state.position.y;
    var directions = [
        { x: 1, y: 0, z: 0 },
        { x: -1, y: 0, z: 0 },
        { x: 0, y: 0, z: 1 },
        { x: 0, y: 0, z: -1 },
    ];
    for (var _i = 0, directions_1 = directions; _i < directions_1.length; _i++) {
        var dir = directions_1[_i];
        var origin_1 = (0, vector3_js_1.add)(state.position, { x: 0, y: 0, z: 0 });
        var hit = (0, physics_world_js_1.raycastWorld)(world, origin_1, dir, config.radius + 0.1, config.groundLayerMask);
        if (hit.hit && hit.point && hit.normal) {
            hits.push({
                point: hit.point,
                normal: hit.normal,
                distance: hit.distance,
                bodyId: hit.bodyId,
            });
        }
    }
    return hits;
}
/** Update character rotation to face movement direction */
function updateCharacterRotation(state, dt, turnSpeed) {
    if (turnSpeed === void 0) { turnSpeed = 10; }
    var horizVel = { x: state.velocity.x, y: 0, z: state.velocity.z };
    var speed = (0, vector3_js_1.length)(horizVel);
    if (speed < 0.1)
        return state;
    var targetDir = (0, vector3_js_1.normalize)(horizVel);
    var targetYaw = Math.atan2(targetDir.x, targetDir.z);
    // Current yaw
    var currentYaw = Math.atan2(2 * (state.rotation.w * state.rotation.y + state.rotation.x * state.rotation.z), 1 - 2 * (state.rotation.y * state.rotation.y + state.rotation.z * state.rotation.z));
    // Smooth rotation
    var deltaYaw = targetYaw - currentYaw;
    while (deltaYaw > Math.PI)
        deltaYaw -= 2 * Math.PI;
    while (deltaYaw < -Math.PI)
        deltaYaw += 2 * Math.PI;
    var maxDelta = turnSpeed * dt;
    var clampedDelta = Math.max(-maxDelta, Math.min(maxDelta, deltaYaw));
    var newYaw = currentYaw + clampedDelta;
    // Convert yaw to quaternion
    var halfYaw = newYaw * 0.5;
    var newRotation = {
        x: 0,
        y: Math.sin(halfYaw),
        z: 0,
        w: Math.cos(halfYaw),
    };
    return __assign(__assign({}, state), { rotation: newRotation });
}
/** Sync character with physics body */
function syncWithPhysicsBody(state, body) {
    return __assign(__assign({}, state), { position: body.position, velocity: body.linearVelocity, rotation: body.rotation });
}
/** Apply character velocity to physics body */
function applyToPhysicsBody(state, body) {
    return __assign(__assign({}, body), { position: state.position, linearVelocity: state.velocity, rotation: state.rotation, angularVelocity: { x: 0, y: 0, z: 0 } });
}
/** Re-export vector math */
var vector3_js_2 = require("./vector3.js");
Object.defineProperty(exports, "dot", { enumerable: true, get: function () { return vector3_js_2.dot; } });
Object.defineProperty(exports, "length", { enumerable: true, get: function () { return vector3_js_2.length; } });
Object.defineProperty(exports, "normalize", { enumerable: true, get: function () { return vector3_js_2.normalize; } });
Object.defineProperty(exports, "sub", { enumerable: true, get: function () { return vector3_js_2.sub; } });
Object.defineProperty(exports, "add", { enumerable: true, get: function () { return vector3_js_2.add; } });
Object.defineProperty(exports, "scale", { enumerable: true, get: function () { return vector3_js_2.scale; } });
Object.defineProperty(exports, "cross", { enumerable: true, get: function () { return vector3_js_2.cross; } });
Object.defineProperty(exports, "distanceSq", { enumerable: true, get: function () { return vector3_js_2.distanceSq; } });

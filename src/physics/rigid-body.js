"use strict";
/**
 * Rigid Body component for Omniverse Chronicles physics engine.
 * Mass, velocity, angular velocity, forces, torque, inertia tensor.
 * Immutable operations for deterministic fixed-timestep simulation.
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
exports.mat3Transpose = exports.mat3Inverse = exports.mat3MulVec3 = exports.mat3Mul = exports.mat3FromQuat = exports.mat3Identity = exports.IDENTITY_QUAT = exports.BACK = exports.FORWARD = exports.RIGHT = exports.LEFT = exports.DOWN = exports.UP = exports.ZERO = exports.equalsQuat = exports.equals = exports.clampLength = exports.negate = exports.toEuler = exports.fromEuler = exports.fromAxisAngle = exports.rotateVec3 = exports.mulQuat = exports.normalizeQuat = exports.slerp = exports.lerp = exports.distanceSq = exports.distance = exports.normalize = exports.lengthSq = exports.length = exports.cross = exports.dot = exports.div = exports.mul = exports.scale = exports.sub = exports.add = exports.copy = void 0;
exports.createRigidBody = createRigidBody;
exports.computeInertiaTensor = computeInertiaTensor;
exports.applyForce = applyForce;
exports.applyForceAtPoint = applyForceAtPoint;
exports.applyTorque = applyTorque;
exports.applyImpulse = applyImpulse;
exports.applyImpulseAtPoint = applyImpulseAtPoint;
exports.clearForces = clearForces;
exports.integrateVelocity = integrateVelocity;
exports.integratePosition = integratePosition;
exports.updateWorldInertia = updateWorldInertia;
exports.updateSleepState = updateSleepState;
exports.wakeUp = wakeUp;
exports.shouldCollide = shouldCollide;
exports.getKineticEnergy = getKineticEnergy;
exports.setMass = setMass;
exports.setKinematic = setKinematic;
var vector3_js_1 = require("./vector3.js");
/** Default rigid body config */
var DEFAULT_CONFIG = {
    mass: 1,
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    linearVelocity: { x: 0, y: 0, z: 0 },
    angularVelocity: { x: 0, y: 0, z: 0 },
    linearDamping: 0.01,
    angularDamping: 0.01,
    gravityScale: 1,
    kinematic: false,
    allowSleep: true,
    collisionLayers: 0xFFFFFFFF,
    collisionMask: 0xFFFFFFFF,
    restitution: 0,
    friction: 0.5,
    rollingFriction: 0,
    ccdEnabled: false,
    ccdMotionThreshold: 0,
    ccdSweptSphereRadius: 0,
};
/** Create a new rigid body */
function createRigidBody(config) {
    var _a, _b;
    var c = __assign(__assign({}, DEFAULT_CONFIG), config);
    var mass = c.kinematic ? 0 : Math.max(0, c.mass);
    var invMass = mass > 0 ? 1 / mass : 0;
    var position = (_a = c.position) !== null && _a !== void 0 ? _a : { x: 0, y: 0, z: 0 };
    var rotation = (_b = c.rotation) !== null && _b !== void 0 ? _b : { x: 0, y: 0, z: 0, w: 1 };
    // Compute inertia tensor from shape
    var localInertia = (0, vector3_js_1.mat3Identity)();
    var localInvInertia = (0, vector3_js_1.mat3Identity)();
    if (config.shape && mass > 0) {
        localInertia = computeInertiaTensor(config.shape, mass);
        localInvInertia = (0, vector3_js_1.mat3Inverse)(localInertia);
    }
    return {
        entityId: config.entityId,
        mass: mass,
        invMass: invMass,
        position: __assign({}, position),
        rotation: __assign({}, rotation),
        linearVelocity: __assign({}, c.linearVelocity),
        angularVelocity: __assign({}, c.angularVelocity),
        force: { x: 0, y: 0, z: 0 },
        torque: { x: 0, y: 0, z: 0 },
        localInertia: localInertia,
        localInvInertia: localInvInertia,
        worldInertia: (0, vector3_js_1.mat3Identity)(),
        worldInvInertia: (0, vector3_js_1.mat3Identity)(),
        linearDamping: c.linearDamping,
        angularDamping: c.angularDamping,
        gravityScale: c.gravityScale,
        kinematic: c.kinematic,
        allowSleep: c.allowSleep,
        sleepLinearThreshold: 0.01,
        sleepAngularThreshold: 0.01,
        sleepTimer: 0,
        sleeping: false,
        collisionLayers: c.collisionLayers,
        collisionMask: c.collisionMask,
        restitution: c.restitution,
        friction: c.friction,
        rollingFriction: c.rollingFriction,
        ccdEnabled: c.ccdEnabled,
        ccdMotionThreshold: c.ccdMotionThreshold,
        ccdSweptSphereRadius: c.ccdSweptSphereRadius,
    };
}
/** Compute inertia tensor for common shapes */
function computeInertiaTensor(shape, mass) {
    switch (shape.type) {
        case 'sphere': {
            var r = shape.radius;
            var i = 0.4 * mass * r * r;
            return { m: [i, 0, 0, 0, i, 0, 0, 0, i] };
        }
        case 'box': {
            var _a = shape.halfExtents, x = _a.x, y = _a.y, z = _a.z;
            var ix = (1 / 3) * mass * (y * y + z * z);
            var iy = (1 / 3) * mass * (x * x + z * z);
            var iz = (1 / 3) * mass * (x * x + y * y);
            return { m: [ix, 0, 0, 0, iy, 0, 0, 0, iz] };
        }
        case 'capsule': {
            var r = shape.radius;
            var h = shape.height;
            var ix = mass * (0.4 * r * r + 0.08333 * h * h);
            var iy = mass * (0.4 * r * r + 0.08333 * h * h);
            var iz = mass * 0.4 * r * r;
            return { m: [ix, 0, 0, 0, iy, 0, 0, 0, iz] };
        }
        case 'cylinder': {
            var r = shape.radius;
            var h = shape.height;
            var ix = mass * (0.25 * r * r + (1 / 12) * h * h);
            var iy = mass * (0.25 * r * r + (1 / 12) * h * h);
            var iz = mass * 0.5 * r * r;
            return { m: [ix, 0, 0, 0, iy, 0, 0, 0, iz] };
        }
        case 'convexHull': {
            // Approximate as box for convex hull
            return computeInertiaTensor(approximateHullAsBox(shape.points, mass), mass);
        }
        case 'compound': {
            return computeCompoundInertia(shape, mass);
        }
    }
}
/** Approximate convex hull as bounding box */
function approximateHullAsBox(points, mass) {
    var minX = Infinity, minY = Infinity, minZ = Infinity;
    var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (var _i = 0, points_1 = points; _i < points_1.length; _i++) {
        var p = points_1[_i];
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
        minZ = Math.min(minZ, p.z);
        maxZ = Math.max(maxZ, p.z);
    }
    return {
        type: 'box',
        halfExtents: {
            x: (maxX - minX) * 0.5,
            y: (maxY - minY) * 0.5,
            z: (maxZ - minZ) * 0.5,
        }
    };
}
/** Compute compound shape inertia using parallel axis theorem */
function computeCompoundInertia(shape, totalMass) {
    // Distribute mass proportionally by volume (simplified)
    var count = shape.shapes.length;
    var massPerShape = totalMass / count;
    var totalInertia = (0, vector3_js_1.mat3Identity)();
    var _loop_1 = function (i) {
        var childInertia = computeInertiaTensor(shape.shapes[i], massPerShape);
        var offset = shape.offsets[i] || { x: 0, y: 0, z: 0 };
        var rotation = shape.rotations[i] || { x: 0, y: 0, z: 0, w: 1 };
        // Rotate inertia to world space
        var rotMat = (0, vector3_js_1.mat3FromQuat)(rotation);
        var rotatedInertia = (0, vector3_js_1.mat3Mul)((0, vector3_js_1.mat3Mul)(rotMat, childInertia), (0, vector3_js_1.mat3Transpose)(rotMat));
        // Parallel axis theorem: I = I_cm + m * (d^2 * E - d ⊗ d)
        var d2 = offset.x * offset.x + offset.y * offset.y + offset.z * offset.z;
        var parallelAxis = {
            m: [
                massPerShape * (d2 - offset.x * offset.x), -massPerShape * offset.x * offset.y, -massPerShape * offset.x * offset.z,
                -massPerShape * offset.y * offset.x, massPerShape * (d2 - offset.y * offset.y), -massPerShape * offset.y * offset.z,
                -massPerShape * offset.z * offset.x, -massPerShape * offset.z * offset.y, massPerShape * (d2 - offset.z * offset.z)
            ]
        };
        // Add to total
        totalInertia = {
            m: rotatedInertia.m.map(function (v, i) { return v + parallelAxis.m[i]; })
        };
    };
    for (var i = 0; i < count; i++) {
        _loop_1(i);
    }
    return totalInertia;
}
/** Apply force at center of mass (immutable) */
function applyForce(body, force) {
    if (body.kinematic || body.sleeping)
        return body;
    return __assign(__assign({}, body), { force: { x: body.force.x + force.x, y: body.force.y + force.y, z: body.force.z + force.z } });
}
/** Apply force at world point (immutable) - generates torque */
function applyForceAtPoint(body, force, worldPoint, com) {
    if (body.kinematic || body.sleeping)
        return body;
    var r = { x: worldPoint.x - com.x, y: worldPoint.y - com.y, z: worldPoint.z - com.z };
    var torque = (0, vector3_js_1.cross)(r, force);
    return __assign(__assign({}, body), { force: { x: body.force.x + force.x, y: body.force.y + force.y, z: body.force.z + force.z }, torque: { x: body.torque.x + torque.x, y: body.torque.y + torque.y, z: body.torque.z + torque.z } });
}
/** Apply torque directly (immutable) */
function applyTorque(body, torque) {
    if (body.kinematic || body.sleeping)
        return body;
    return __assign(__assign({}, body), { torque: { x: body.torque.x + torque.x, y: body.torque.y + torque.y, z: body.torque.z + torque.z } });
}
/** Apply impulse at center of mass (immutable) */
function applyImpulse(body, impulse) {
    if (body.kinematic || body.sleeping || body.invMass === 0)
        return body;
    return __assign(__assign({}, body), { linearVelocity: {
            x: body.linearVelocity.x + impulse.x * body.invMass,
            y: body.linearVelocity.y + impulse.y * body.invMass,
            z: body.linearVelocity.z + impulse.z * body.invMass,
        }, sleeping: false, sleepTimer: 0 });
}
/** Apply impulse at world point (immutable) */
function applyImpulseAtPoint(body, impulse, worldPoint, com) {
    if (body.kinematic || body.sleeping || body.invMass === 0)
        return body;
    var r = { x: worldPoint.x - com.x, y: worldPoint.y - com.y, z: worldPoint.z - com.z };
    var torque = (0, vector3_js_1.cross)(r, impulse);
    var angVel = (0, vector3_js_1.mat3MulVec3)(body.worldInvInertia, torque);
    return __assign(__assign({}, body), { linearVelocity: {
            x: body.linearVelocity.x + impulse.x * body.invMass,
            y: body.linearVelocity.y + impulse.y * body.invMass,
            z: body.linearVelocity.z + impulse.z * body.invMass,
        }, angularVelocity: {
            x: body.angularVelocity.x + angVel.x,
            y: body.angularVelocity.y + angVel.y,
            z: body.angularVelocity.z + angVel.z,
        }, sleeping: false, sleepTimer: 0 });
}
/** Clear accumulated forces (immutable) */
function clearForces(body) {
    return __assign(__assign({}, body), { force: { x: 0, y: 0, z: 0 }, torque: { x: 0, y: 0, z: 0 } });
}
/** Integrate velocities (semi-implicit Euler) */
function integrateVelocity(body, gravity, dt) {
    if (body.kinematic || body.sleeping || body.invMass === 0)
        return body;
    // Linear acceleration = force * invMass + gravity * gravityScale
    var accel = {
        x: body.force.x * body.invMass + gravity.x * body.gravityScale,
        y: body.force.y * body.invMass + gravity.y * body.gravityScale,
        z: body.force.z * body.invMass + gravity.z * body.gravityScale,
    };
    // Semi-implicit Euler: v += a * dt
    var newLinearVel = {
        x: body.linearVelocity.x + accel.x * dt,
        y: body.linearVelocity.y + accel.y * dt,
        z: body.linearVelocity.z + accel.z * dt,
    };
    // Angular acceleration = invInertia * torque
    var angAccel = (0, vector3_js_1.mat3MulVec3)(body.worldInvInertia, body.torque);
    var newAngularVel = {
        x: body.angularVelocity.x + angAccel.x * dt,
        y: body.angularVelocity.y + angAccel.y * dt,
        z: body.angularVelocity.z + angAccel.z * dt,
    };
    // Apply damping
    var linDamp = Math.max(0, 1 - body.linearDamping * dt);
    var angDamp = Math.max(0, 1 - body.angularDamping * dt);
    return __assign(__assign({}, body), { linearVelocity: {
            x: newLinearVel.x * linDamp,
            y: newLinearVel.y * linDamp,
            z: newLinearVel.z * linDamp,
        }, angularVelocity: {
            x: newAngularVel.x * angDamp,
            y: newAngularVel.y * angDamp,
            z: newAngularVel.z * angDamp,
        } });
}
/** Integrate position from velocity */
function integratePosition(body, dt) {
    if (body.kinematic || body.sleeping) {
        return { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
    }
    var newPos = {
        x: body.linearVelocity.x * dt,
        y: body.linearVelocity.y * dt,
        z: body.linearVelocity.z * dt,
    };
    // Quaternion derivative: q' = 0.5 * q * ω
    var wx = body.angularVelocity.x;
    var wy = body.angularVelocity.y;
    var wz = body.angularVelocity.z;
    var qx = body.rotation.x * 0.5;
    var qy = body.rotation.y * 0.5;
    var qz = body.rotation.z * 0.5;
    var qw = body.rotation.w * 0.5;
    var dq = {
        x: qw * wx + qy * wz - qz * wy,
        y: qw * wy - qx * wz + qz * wx,
        z: qw * wz + qx * wy - qy * wx,
        w: -qx * wx - qy * wy - qz * wz,
    };
    var newRot = {
        x: body.rotation.x + dq.x * dt,
        y: body.rotation.y + dq.y * dt,
        z: body.rotation.z + dq.z * dt,
        w: body.rotation.w + dq.w * dt,
    };
    return { position: newPos, rotation: (0, vector3_js_1.normalizeQuat)(newRot) };
}
/** Update world-space inertia tensor from rotation */
function updateWorldInertia(body, rotation) {
    if (body.invMass === 0)
        return body;
    var rotMat = (0, vector3_js_1.mat3FromQuat)(rotation);
    var worldInertia = (0, vector3_js_1.mat3Mul)((0, vector3_js_1.mat3Mul)(rotMat, body.localInertia), (0, vector3_js_1.mat3Transpose)(rotMat));
    var worldInvInertia = (0, vector3_js_1.mat3Inverse)(worldInertia);
    return __assign(__assign({}, body), { worldInertia: worldInertia, worldInvInertia: worldInvInertia });
}
/** Update sleep state */
function updateSleepState(body, dt) {
    if (!body.allowSleep || body.kinematic)
        return body;
    var linVelSq = Math.pow(body.linearVelocity.x, 2) + Math.pow(body.linearVelocity.y, 2) + Math.pow(body.linearVelocity.z, 2);
    var angVelSq = Math.pow(body.angularVelocity.x, 2) + Math.pow(body.angularVelocity.y, 2) + Math.pow(body.angularVelocity.z, 2);
    var linThresh = Math.pow(body.sleepLinearThreshold, 2);
    var angThresh = Math.pow(body.sleepAngularThreshold, 2);
    if (linVelSq < linThresh && angVelSq < angThresh) {
        var newTimer = body.sleepTimer + dt;
        if (newTimer > 0.5) { // Sleep after 0.5 seconds of inactivity
            return __assign(__assign({}, body), { sleeping: true, sleepTimer: newTimer, linearVelocity: { x: 0, y: 0, z: 0 }, angularVelocity: { x: 0, y: 0, z: 0 } });
        }
        return __assign(__assign({}, body), { sleepTimer: newTimer });
    }
    return __assign(__assign({}, body), { sleeping: false, sleepTimer: 0 });
}
/** Wake up a sleeping body */
function wakeUp(body) {
    if (!body.sleeping)
        return body;
    return __assign(__assign({}, body), { sleeping: false, sleepTimer: 0 });
}
/** Check if body should collide with another based on layers */
function shouldCollide(a, b) {
    return (a.collisionLayers & b.collisionMask) !== 0 && (b.collisionLayers & a.collisionMask) !== 0;
}
/** Get kinetic energy */
function getKineticEnergy(body) {
    var lin = 0.5 * body.mass * (Math.pow(body.linearVelocity.x, 2) + Math.pow(body.linearVelocity.y, 2) + Math.pow(body.linearVelocity.z, 2));
    var angVel = (0, vector3_js_1.mat3MulVec3)(body.worldInertia, body.angularVelocity);
    var ang = 0.5 * (body.angularVelocity.x * angVel.x + body.angularVelocity.y * angVel.y + body.angularVelocity.z * angVel.z);
    return lin + ang;
}
/** Set mass (recomputes inertia) */
function setMass(body, mass, shape) {
    var newMass = body.kinematic ? 0 : Math.max(0, mass);
    var invMass = newMass > 0 ? 1 / newMass : 0;
    var localInertia = (0, vector3_js_1.mat3Identity)();
    var localInvInertia = (0, vector3_js_1.mat3Identity)();
    if (shape && newMass > 0) {
        localInertia = computeInertiaTensor(shape, newMass);
        localInvInertia = (0, vector3_js_1.mat3Inverse)(localInertia);
    }
    return __assign(__assign({}, body), { mass: newMass, invMass: invMass, localInertia: localInertia, localInvInertia: localInvInertia });
}
/** Set kinematic state */
function setKinematic(body, kinematic) {
    if (body.kinematic === kinematic)
        return body;
    var newMass = kinematic ? 0 : body.mass;
    var invMass = kinematic ? 0 : body.invMass;
    return __assign(__assign({}, body), { kinematic: kinematic, mass: newMass, invMass: invMass, sleeping: false });
}
/** Re-export vector math */
var vector3_js_2 = require("./vector3.js");
Object.defineProperty(exports, "copy", { enumerable: true, get: function () { return vector3_js_2.copy; } });
Object.defineProperty(exports, "add", { enumerable: true, get: function () { return vector3_js_2.add; } });
Object.defineProperty(exports, "sub", { enumerable: true, get: function () { return vector3_js_2.sub; } });
Object.defineProperty(exports, "scale", { enumerable: true, get: function () { return vector3_js_2.scale; } });
Object.defineProperty(exports, "mul", { enumerable: true, get: function () { return vector3_js_2.mul; } });
Object.defineProperty(exports, "div", { enumerable: true, get: function () { return vector3_js_2.div; } });
Object.defineProperty(exports, "dot", { enumerable: true, get: function () { return vector3_js_2.dot; } });
Object.defineProperty(exports, "cross", { enumerable: true, get: function () { return vector3_js_2.cross; } });
Object.defineProperty(exports, "length", { enumerable: true, get: function () { return vector3_js_2.length; } });
Object.defineProperty(exports, "lengthSq", { enumerable: true, get: function () { return vector3_js_2.lengthSq; } });
Object.defineProperty(exports, "normalize", { enumerable: true, get: function () { return vector3_js_2.normalize; } });
Object.defineProperty(exports, "distance", { enumerable: true, get: function () { return vector3_js_2.distance; } });
Object.defineProperty(exports, "distanceSq", { enumerable: true, get: function () { return vector3_js_2.distanceSq; } });
Object.defineProperty(exports, "lerp", { enumerable: true, get: function () { return vector3_js_2.lerp; } });
Object.defineProperty(exports, "slerp", { enumerable: true, get: function () { return vector3_js_2.slerp; } });
Object.defineProperty(exports, "normalizeQuat", { enumerable: true, get: function () { return vector3_js_2.normalizeQuat; } });
Object.defineProperty(exports, "mulQuat", { enumerable: true, get: function () { return vector3_js_2.mulQuat; } });
Object.defineProperty(exports, "rotateVec3", { enumerable: true, get: function () { return vector3_js_2.rotateVec3; } });
Object.defineProperty(exports, "fromAxisAngle", { enumerable: true, get: function () { return vector3_js_2.fromAxisAngle; } });
Object.defineProperty(exports, "fromEuler", { enumerable: true, get: function () { return vector3_js_2.fromEuler; } });
Object.defineProperty(exports, "toEuler", { enumerable: true, get: function () { return vector3_js_2.toEuler; } });
Object.defineProperty(exports, "negate", { enumerable: true, get: function () { return vector3_js_2.negate; } });
Object.defineProperty(exports, "clampLength", { enumerable: true, get: function () { return vector3_js_2.clampLength; } });
Object.defineProperty(exports, "equals", { enumerable: true, get: function () { return vector3_js_2.equals; } });
Object.defineProperty(exports, "equalsQuat", { enumerable: true, get: function () { return vector3_js_2.equalsQuat; } });
Object.defineProperty(exports, "ZERO", { enumerable: true, get: function () { return vector3_js_2.ZERO; } });
Object.defineProperty(exports, "UP", { enumerable: true, get: function () { return vector3_js_2.UP; } });
Object.defineProperty(exports, "DOWN", { enumerable: true, get: function () { return vector3_js_2.DOWN; } });
Object.defineProperty(exports, "LEFT", { enumerable: true, get: function () { return vector3_js_2.LEFT; } });
Object.defineProperty(exports, "RIGHT", { enumerable: true, get: function () { return vector3_js_2.RIGHT; } });
Object.defineProperty(exports, "FORWARD", { enumerable: true, get: function () { return vector3_js_2.FORWARD; } });
Object.defineProperty(exports, "BACK", { enumerable: true, get: function () { return vector3_js_2.BACK; } });
Object.defineProperty(exports, "IDENTITY_QUAT", { enumerable: true, get: function () { return vector3_js_2.IDENTITY_QUAT; } });
Object.defineProperty(exports, "mat3Identity", { enumerable: true, get: function () { return vector3_js_2.mat3Identity; } });
Object.defineProperty(exports, "mat3FromQuat", { enumerable: true, get: function () { return vector3_js_2.mat3FromQuat; } });
Object.defineProperty(exports, "mat3Mul", { enumerable: true, get: function () { return vector3_js_2.mat3Mul; } });
Object.defineProperty(exports, "mat3MulVec3", { enumerable: true, get: function () { return vector3_js_2.mat3MulVec3; } });
Object.defineProperty(exports, "mat3Inverse", { enumerable: true, get: function () { return vector3_js_2.mat3Inverse; } });
Object.defineProperty(exports, "mat3Transpose", { enumerable: true, get: function () { return vector3_js_2.mat3Transpose; } });

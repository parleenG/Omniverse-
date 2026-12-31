"use strict";
/**
 * Constraints for Omniverse Chronicles physics engine.
 * Implements: Hinge, Ball-Socket, Slider, Fixed constraints
 * Uses sequential impulse solver with Baumgarte stabilization.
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
exports.rotateVec3 = exports.mat3MulVec3 = exports.mat3FromQuat = exports.mul = exports.scale = exports.add = exports.sub = exports.normalize = exports.length = exports.cross = exports.dot = void 0;
exports.createHingeConstraint = createHingeConstraint;
exports.createBallSocketConstraint = createBallSocketConstraint;
exports.createSliderConstraint = createSliderConstraint;
exports.createFixedConstraint = createFixedConstraint;
exports.prepareConstraint = prepareConstraint;
exports.solveConstraints = solveConstraints;
exports.applyConstraintVelocities = applyConstraintVelocities;
exports.warmStartConstraints = warmStartConstraints;
exports.updateHingeAngle = updateHingeAngle;
exports.applyHingeMotor = applyHingeMotor;
exports.applySliderMotor = applySliderMotor;
var vector3_js_1 = require("./vector3.js");
/** Create hinge constraint */
function createHingeConstraint(config) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r;
    return {
        id: config.id,
        type: 'hinge',
        bodyA: config.bodyA,
        bodyB: config.bodyB,
        localAnchorA: config.localAnchorA,
        localAnchorB: config.localAnchorB,
        axisA: (0, vector3_js_1.normalize)(config.axisA),
        axisB: (0, vector3_js_1.normalize)(config.axisB),
        collideConnected: (_a = config.collideConnected) !== null && _a !== void 0 ? _a : false,
        priority: (_b = config.priority) !== null && _b !== void 0 ? _b : 0,
        dof: 5, // 5 constraints (3 linear + 2 angular)
        impulse: new Array(5).fill(0),
        bias: 0,
        softness: (_c = config.softness) !== null && _c !== void 0 ? _c : 0,
        maxForce: (_d = config.maxForce) !== null && _d !== void 0 ? _d : 0,
        motor: {
            enabled: (_f = (_e = config.motor) === null || _e === void 0 ? void 0 : _e.enabled) !== null && _f !== void 0 ? _f : false,
            targetVelocity: (_h = (_g = config.motor) === null || _g === void 0 ? void 0 : _g.targetVelocity) !== null && _h !== void 0 ? _h : 0,
            maxForce: (_k = (_j = config.motor) === null || _j === void 0 ? void 0 : _j.maxForce) !== null && _k !== void 0 ? _k : 0,
        },
        limits: {
            enabled: (_m = (_l = config.limits) === null || _l === void 0 ? void 0 : _l.enabled) !== null && _m !== void 0 ? _m : false,
            lower: (_p = (_o = config.limits) === null || _o === void 0 ? void 0 : _o.lower) !== null && _p !== void 0 ? _p : -Math.PI,
            upper: (_r = (_q = config.limits) === null || _q === void 0 ? void 0 : _q.upper) !== null && _r !== void 0 ? _r : Math.PI,
        },
        angle: 0,
    };
}
/** Create ball-socket constraint */
function createBallSocketConstraint(config) {
    var _a, _b, _c, _d;
    return {
        id: config.id,
        type: 'ballSocket',
        bodyA: config.bodyA,
        bodyB: config.bodyB,
        localAnchorA: config.localAnchorA,
        localAnchorB: config.localAnchorB,
        collideConnected: (_a = config.collideConnected) !== null && _a !== void 0 ? _a : false,
        priority: (_b = config.priority) !== null && _b !== void 0 ? _b : 0,
        dof: 3,
        impulse: new Array(3).fill(0),
        bias: 0,
        softness: (_c = config.softness) !== null && _c !== void 0 ? _c : 0,
        maxForce: (_d = config.maxForce) !== null && _d !== void 0 ? _d : 0,
        coneAxisA: config.coneAxisA ? (0, vector3_js_1.normalize)(config.coneAxisA) : undefined,
        coneAngle: config.coneAngle,
        twistAngle: config.twistAngle,
    };
}
/** Create slider constraint */
function createSliderConstraint(config) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3;
    return {
        id: config.id,
        type: 'slider',
        bodyA: config.bodyA,
        bodyB: config.bodyB,
        localAnchorA: config.localAnchorA,
        localAnchorB: config.localAnchorB,
        axisA: (0, vector3_js_1.normalize)(config.axisA),
        axisB: (0, vector3_js_1.normalize)(config.axisB),
        collideConnected: (_a = config.collideConnected) !== null && _a !== void 0 ? _a : false,
        priority: (_b = config.priority) !== null && _b !== void 0 ? _b : 0,
        dof: 4, // 2 linear (perpendicular to axis) + 2 angular (perpendicular to axis)
        impulse: new Array(4).fill(0),
        bias: 0,
        softness: (_c = config.softness) !== null && _c !== void 0 ? _c : 0,
        maxForce: (_d = config.maxForce) !== null && _d !== void 0 ? _d : 0,
        linearLimits: {
            enabled: (_f = (_e = config.linearLimits) === null || _e === void 0 ? void 0 : _e.enabled) !== null && _f !== void 0 ? _f : false,
            lower: (_h = (_g = config.linearLimits) === null || _g === void 0 ? void 0 : _g.lower) !== null && _h !== void 0 ? _h : -Infinity,
            upper: (_k = (_j = config.linearLimits) === null || _j === void 0 ? void 0 : _j.upper) !== null && _k !== void 0 ? _k : Infinity,
        },
        angularLimits: {
            enabled: (_m = (_l = config.angularLimits) === null || _l === void 0 ? void 0 : _l.enabled) !== null && _m !== void 0 ? _m : false,
            lower: (_p = (_o = config.angularLimits) === null || _o === void 0 ? void 0 : _o.lower) !== null && _p !== void 0 ? _p : -Math.PI,
            upper: (_r = (_q = config.angularLimits) === null || _q === void 0 ? void 0 : _q.upper) !== null && _r !== void 0 ? _r : Math.PI,
        },
        linearMotor: {
            enabled: (_t = (_s = config.linearMotor) === null || _s === void 0 ? void 0 : _s.enabled) !== null && _t !== void 0 ? _t : false,
            targetVelocity: (_v = (_u = config.linearMotor) === null || _u === void 0 ? void 0 : _u.targetVelocity) !== null && _v !== void 0 ? _v : 0,
            maxForce: (_x = (_w = config.linearMotor) === null || _w === void 0 ? void 0 : _w.maxForce) !== null && _x !== void 0 ? _x : 0,
        },
        angularMotor: {
            enabled: (_z = (_y = config.angularMotor) === null || _y === void 0 ? void 0 : _y.enabled) !== null && _z !== void 0 ? _z : false,
            targetVelocity: (_1 = (_0 = config.angularMotor) === null || _0 === void 0 ? void 0 : _0.targetVelocity) !== null && _1 !== void 0 ? _1 : 0,
            maxForce: (_3 = (_2 = config.angularMotor) === null || _2 === void 0 ? void 0 : _2.maxForce) !== null && _3 !== void 0 ? _3 : 0,
        },
        linearPos: 0,
        angularPos: 0,
    };
}
/** Create fixed constraint */
function createFixedConstraint(config) {
    var _a, _b, _c, _d, _e;
    return {
        id: config.id,
        type: 'fixed',
        bodyA: config.bodyA,
        bodyB: config.bodyB,
        localAnchorA: config.localAnchorA,
        localAnchorB: config.localAnchorB,
        collideConnected: (_a = config.collideConnected) !== null && _a !== void 0 ? _a : false,
        priority: (_b = config.priority) !== null && _b !== void 0 ? _b : 0,
        dof: 6,
        impulse: new Array(6).fill(0),
        bias: 0,
        softness: (_c = config.softness) !== null && _c !== void 0 ? _c : 0,
        maxForce: (_d = config.maxForce) !== null && _d !== void 0 ? _d : 0,
        frameB: (_e = config.frameB) !== null && _e !== void 0 ? _e : { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
}
/** Get world anchor point for a body */
function getWorldAnchor(body, localAnchor) {
    if (!body)
        return localAnchor;
    var rotated = (0, vector3_js_1.rotateVec3)(localAnchor, body.rotation);
    return (0, vector3_js_1.add)(body.position, rotated);
}
/** Get world axis for a body */
function getWorldAxis(body, localAxis) {
    if (!body)
        return localAxis;
    return (0, vector3_js_1.rotateVec3)(localAxis, body.rotation);
}
/** Build Jacobian for point-to-point constraint (3 DOF) */
function buildPointJacobian(bodyA, bodyB, rA, rB) {
    var jacobians = [];
    // 3 linear constraints
    for (var i = 0; i < 3; i++) {
        var axis = i === 0 ? { x: 1, y: 0, z: 0 } : i === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
        jacobians.push({
            linearA: axis,
            angularA: (0, vector3_js_1.cross)(rA, axis),
            linearB: { x: -axis.x, y: -axis.y, z: -axis.z },
            angularB: (0, vector3_js_1.cross)(axis, rB),
        });
    }
    return jacobians;
}
/** Build Jacobian for hinge constraint (5 DOF) */
function buildHingeJacobians(bodyA, bodyB, rA, rB, axisA, axisB) {
    var jacobians = [];
    // 3 linear constraints (point-to-point)
    jacobians.push.apply(jacobians, buildPointJacobian(bodyA, bodyB, rA, rB));
    // 2 angular constraints (perpendicular to hinge axis)
    // Find two vectors perpendicular to axis
    var perp1 = findPerpendicular(axisA);
    var perp2 = (0, vector3_js_1.cross)(axisA, perp1);
    for (var _i = 0, _a = [perp1, perp2]; _i < _a.length; _i++) {
        var perp = _a[_i];
        jacobians.push({
            linearA: { x: 0, y: 0, z: 0 },
            angularA: perp,
            linearB: { x: 0, y: 0, z: 0 },
            angularB: { x: -perp.x, y: -perp.y, z: -perp.z },
        });
    }
    return jacobians;
}
/** Build Jacobian for slider constraint (4 DOF) */
function buildSliderJacobians(bodyA, bodyB, rA, rB, axisA, axisB) {
    var jacobians = [];
    // 2 linear constraints (perpendicular to slider axis)
    var perp1 = findPerpendicular(axisA);
    var perp2 = (0, vector3_js_1.cross)(axisA, perp1);
    for (var _i = 0, _a = [perp1, perp2]; _i < _a.length; _i++) {
        var perp = _a[_i];
        jacobians.push({
            linearA: perp,
            angularA: (0, vector3_js_1.cross)(rA, perp),
            linearB: { x: -perp.x, y: -perp.y, z: -perp.z },
            angularB: (0, vector3_js_1.cross)(perp, rB),
        });
    }
    // 2 angular constraints (perpendicular to slider axis)
    for (var _b = 0, _c = [perp1, perp2]; _b < _c.length; _b++) {
        var perp = _c[_b];
        jacobians.push({
            linearA: { x: 0, y: 0, z: 0 },
            angularA: perp,
            linearB: { x: 0, y: 0, z: 0 },
            angularB: { x: -perp.x, y: -perp.y, z: -perp.z },
        });
    }
    return jacobians;
}
/** Build Jacobian for fixed constraint (6 DOF) */
function buildFixedJacobians(bodyA, bodyB, rA, rB) {
    var jacobians = [];
    // 3 linear
    jacobians.push.apply(jacobians, buildPointJacobian(bodyA, bodyB, rA, rB));
    // 3 angular
    for (var i = 0; i < 3; i++) {
        var axis = i === 0 ? { x: 1, y: 0, z: 0 } : i === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
        jacobians.push({
            linearA: { x: 0, y: 0, z: 0 },
            angularA: axis,
            linearB: { x: 0, y: 0, z: 0 },
            angularB: { x: -axis.x, y: -axis.y, z: -axis.z },
        });
    }
    return jacobians;
}
/** Find a perpendicular vector to the given vector */
function findPerpendicular(v) {
    // Choose the axis with smallest absolute component
    var absX = Math.abs(v.x);
    var absY = Math.abs(v.y);
    var absZ = Math.abs(v.z);
    var perp;
    if (absX < absY && absX < absZ) {
        perp = { x: 0, y: -v.z, z: v.y };
    }
    else if (absY < absZ) {
        perp = { x: v.z, y: 0, z: -v.x };
    }
    else {
        perp = { x: -v.y, y: v.x, z: 0 };
    }
    return (0, vector3_js_1.normalize)(perp);
}
/** Compute effective mass for a Jacobian row */
function computeEffectiveMass(jac, bodyA, bodyB) {
    var mass = 0;
    if (bodyA) {
        mass += bodyA.invMass;
        var angVel = (0, vector3_js_1.cross)(jac.angularA, bodyA.invInertiaWorld ? (0, vector3_js_1.mat3MulVec3)(bodyA.invInertiaWorld, jac.angularA) : { x: 0, y: 0, z: 0 });
        mass += (0, vector3_js_1.dot)(jac.angularA, angVel);
    }
    if (bodyB) {
        mass += bodyB.invMass;
        var angVel = (0, vector3_js_1.cross)(jac.angularB, bodyB.invInertiaWorld ? (0, vector3_js_1.mat3MulVec3)(bodyB.invInertiaWorld, jac.angularB) : { x: 0, y: 0, z: 0 });
        mass += (0, vector3_js_1.dot)(jac.angularB, angVel);
    }
    return mass > 0 ? 1 / mass : 0;
}
/** Compute bias for position correction (Baumgarte) */
function computeBias(jac, bodyA, bodyB, error, dt, baumgarte) {
    if (baumgarte === void 0) { baumgarte = 0.2; }
    // Bias = -baumgarte * error / dt
    return -baumgarte * error / dt;
}
/** Prepare constraint for solving */
function prepareConstraint(constraint, bodyA, bodyB, dt) {
    var rows = [];
    var anchorA = getWorldAnchor(bodyA, constraint.localAnchorA);
    var anchorB = getWorldAnchor(bodyB, constraint.localAnchorB);
    var rA = bodyA ? (0, vector3_js_1.sub)(anchorA, bodyA.position) : { x: 0, y: 0, z: 0 };
    var rB = bodyB ? (0, vector3_js_1.sub)(anchorB, bodyB.position) : { x: 0, y: 0, z: 0 };
    var jacobians;
    switch (constraint.type) {
        case 'hinge': {
            var hc = constraint;
            var axisA = getWorldAxis(bodyA, hc.axisA);
            var axisB = getWorldAxis(bodyB, hc.axisB);
            jacobians = buildHingeJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
            break;
        }
        case 'ballSocket':
            jacobians = buildPointJacobian(bodyA, bodyB, rA, rB);
            break;
        case 'slider': {
            var sc = constraint;
            var axisA = getWorldAxis(bodyA, sc.axisA);
            var axisB = getWorldAxis(bodyB, sc.axisB);
            jacobians = buildSliderJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
            break;
        }
        case 'fixed':
            jacobians = buildFixedJacobians(bodyA, bodyB, rA, rB);
            break;
        default:
            return rows;
    }
    // Compute position error for each row
    for (var i = 0; i < jacobians.length; i++) {
        var jac = jacobians[i];
        var effectiveMass = computeEffectiveMass(jac, bodyA, bodyB);
        // Compute position error
        var error = 0;
        if (constraint.type === 'hinge' && i >= 3) {
            // Angular constraints for hinge
            var hc = constraint;
            var axisA = getWorldAxis(bodyA, hc.axisA);
            var axisB = getWorldAxis(bodyB, hc.axisB);
            var perp = i === 3 ? findPerpendicular(axisA) : (0, vector3_js_1.cross)(axisA, findPerpendicular(axisA));
            // Error is angle between projected axes
            error = Math.asin(Math.min(1, Math.max(-1, (0, vector3_js_1.dot)((0, vector3_js_1.cross)(axisA, axisB), perp))));
        }
        else if (constraint.type === 'slider' && i < 2) {
            // Linear perpendicular constraints
            error = (0, vector3_js_1.dot)((0, vector3_js_1.sub)(anchorB, anchorA), jac.linearA);
        }
        else if (constraint.type === 'slider' && i >= 2) {
            // Angular perpendicular constraints
            var sc = constraint;
            var axisA = getWorldAxis(bodyA, sc.axisA);
            var axisB = getWorldAxis(bodyB, sc.axisB);
            var perp = i === 2 ? findPerpendicular(axisA) : (0, vector3_js_1.cross)(axisA, findPerpendicular(axisA));
            error = Math.asin(Math.min(1, Math.max(-1, (0, vector3_js_1.dot)((0, vector3_js_1.cross)(axisA, axisB), perp))));
        }
        else if (constraint.type === 'fixed' && i >= 3) {
            // Angular constraints for fixed
            // Simplified: just align orientations
            error = 0; // Would need quaternion difference
        }
        else {
            // Point-to-point linear error
            error = (0, vector3_js_1.dot)((0, vector3_js_1.sub)(anchorB, anchorA), jac.linearA);
        }
        var bias = computeBias(jac, bodyA, bodyB, error, dt);
        rows.push({
            jacobian: jac,
            effectiveMass: effectiveMass,
            bias: bias,
            softness: constraint.softness,
            lowerLimit: -constraint.maxForce * dt,
            upperLimit: constraint.maxForce * dt,
            impulse: constraint.impulse[i] || 0,
        });
    }
    return rows;
}
/** Solve a single constraint row */
function solveRow(row, bodyA, bodyB, velocities) {
    var velA = bodyA ? velocities.get(bodyA.id) : { linear: { x: 0, y: 0, z: 0 }, angular: { x: 0, y: 0, z: 0 } };
    var velB = bodyB ? velocities.get(bodyB.id) : { linear: { x: 0, y: 0, z: 0 }, angular: { x: 0, y: 0, z: 0 } };
    // J * v
    var jv = (0, vector3_js_1.dot)(row.jacobian.linearA, velA.linear) +
        (0, vector3_js_1.dot)(row.jacobian.angularA, velA.angular) +
        (0, vector3_js_1.dot)(row.jacobian.linearB, velB.linear) +
        (0, vector3_js_1.dot)(row.jacobian.angularB, velB.angular);
    // Compute impulse
    var impulse = row.effectiveMass * (-jv + row.bias);
    // Apply softness
    if (row.softness > 0) {
        impulse /= (1 + row.softness * row.effectiveMass);
    }
    // Clamp impulse
    var oldImpulse = row.impulse;
    row.impulse = Math.max(row.lowerLimit, Math.min(row.upperLimit, oldImpulse + impulse));
    impulse = row.impulse - oldImpulse;
    // Apply impulse to velocities
    if (bodyA && impulse !== 0) {
        velA.linear = (0, vector3_js_1.add)(velA.linear, (0, vector3_js_1.scale)(row.jacobian.linearA, impulse * bodyA.invMass));
        if (bodyA.invInertiaWorld) {
            var angImpulse = (0, vector3_js_1.mul)(row.jacobian.angularA, impulse);
            velA.angular = (0, vector3_js_1.add)(velA.angular, (0, vector3_js_1.mat3MulVec3)(bodyA.invInertiaWorld, angImpulse));
        }
    }
    if (bodyB && impulse !== 0) {
        velB.linear = (0, vector3_js_1.add)(velB.linear, (0, vector3_js_1.scale)(row.jacobian.linearB, impulse * bodyB.invMass));
        if (bodyB.invInertiaWorld) {
            var angImpulse = (0, vector3_js_1.mul)(row.jacobian.angularB, impulse);
            velB.angular = (0, vector3_js_1.add)(velB.angular, (0, vector3_js_1.mat3MulVec3)(bodyB.invInertiaWorld, angImpulse));
        }
    }
    return impulse;
}
/** Solve all constraints */
function solveConstraints(constraints, bodies, dt, iterations) {
    if (iterations === void 0) { iterations = 10; }
    // Initialize velocities from bodies
    var velocities = new Map();
    for (var _i = 0, bodies_1 = bodies; _i < bodies_1.length; _i++) {
        var _a = bodies_1[_i], id = _a[0], body = _a[1];
        velocities.set(id, {
            linear: __assign({}, body.linearVelocity),
            angular: __assign({}, body.angularVelocity),
        });
    }
    // Prepare constraint rows
    var allRows = [];
    for (var _b = 0, constraints_1 = constraints; _b < constraints_1.length; _b++) {
        var constraint = constraints_1[_b];
        var bodyA = constraint.bodyA ? bodies.get(constraint.bodyA) || null : null;
        var bodyB = constraint.bodyB ? bodies.get(constraint.bodyB) || null : null;
        // Skip if both bodies are static or missing
        if ((!bodyA || bodyA.mass === 0) && (!bodyB || bodyB.mass === 0))
            continue;
        var rows = prepareConstraint(constraint, bodyA, bodyB, dt);
        if (rows.length > 0) {
            allRows.push({ constraint: constraint, rows: rows });
        }
    }
    // Iterative solving
    for (var iter = 0; iter < iterations; iter++) {
        for (var _c = 0, allRows_1 = allRows; _c < allRows_1.length; _c++) {
            var _d = allRows_1[_c], constraint = _d.constraint, rows = _d.rows;
            var bodyA = constraint.bodyA ? bodies.get(constraint.bodyA) || null : null;
            var bodyB = constraint.bodyB ? bodies.get(constraint.bodyB) || null : null;
            for (var _e = 0, rows_1 = rows; _e < rows_1.length; _e++) {
                var row = rows_1[_e];
                solveRow(row, bodyA, bodyB, velocities);
            }
            // Update constraint impulse array
            constraint.impulse = rows.map(function (r) { return r.impulse; });
        }
    }
    return velocities;
}
/** Apply solved velocities to bodies */
function applyConstraintVelocities(bodies, velocities) {
    var newBodies = new Map(bodies);
    for (var _i = 0, velocities_1 = velocities; _i < velocities_1.length; _i++) {
        var _a = velocities_1[_i], id = _a[0], vel = _a[1];
        var body = newBodies.get(id);
        if (body) {
            newBodies.set(id, __assign(__assign({}, body), { linearVelocity: vel.linear, angularVelocity: vel.angular }));
        }
    }
    return newBodies;
}
/** Warm start constraints (apply previous impulses) */
function warmStartConstraints(constraints, bodies, dt) {
    for (var _i = 0, constraints_2 = constraints; _i < constraints_2.length; _i++) {
        var constraint = constraints_2[_i];
        var bodyA = constraint.bodyA ? bodies.get(constraint.bodyA) || null : null;
        var bodyB = constraint.bodyB ? bodies.get(constraint.bodyB) || null : null;
        if ((!bodyA || bodyA.mass === 0) && (!bodyB || bodyB.mass === 0))
            continue;
        var anchorA = getWorldAnchor(bodyA, constraint.localAnchorA);
        var anchorB = getWorldAnchor(bodyB, constraint.localAnchorB);
        var rA = bodyA ? (0, vector3_js_1.sub)(anchorA, bodyA.position) : { x: 0, y: 0, z: 0 };
        var rB = bodyB ? (0, vector3_js_1.sub)(anchorB, bodyB.position) : { x: 0, y: 0, z: 0 };
        var jacobians = void 0;
        switch (constraint.type) {
            case 'hinge': {
                var hc = constraint;
                var axisA = getWorldAxis(bodyA, hc.axisA);
                var axisB = getWorldAxis(bodyB, hc.axisB);
                jacobians = buildHingeJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
                break;
            }
            case 'ballSocket':
                jacobians = buildPointJacobian(bodyA, bodyB, rA, rB);
                break;
            case 'slider': {
                var sc = constraint;
                var axisA = getWorldAxis(bodyA, sc.axisA);
                var axisB = getWorldAxis(bodyB, sc.axisB);
                jacobians = buildSliderJacobians(bodyA, bodyB, rA, rB, axisA, axisB);
                break;
            }
            case 'fixed':
                jacobians = buildFixedJacobians(bodyA, bodyB, rA, rB);
                break;
            default:
                continue;
        }
        for (var i = 0; i < jacobians.length && i < constraint.impulse.length; i++) {
            var impulse = constraint.impulse[i];
            if (impulse === 0)
                continue;
            var jac = jacobians[i];
            if (bodyA) {
                bodyA.linearVelocity = (0, vector3_js_1.add)(bodyA.linearVelocity, (0, vector3_js_1.scale)(jac.linearA, impulse * bodyA.invMass));
                if (bodyA.invInertiaWorld) {
                    bodyA.angularVelocity = (0, vector3_js_1.add)(bodyA.angularVelocity, (0, vector3_js_1.mat3MulVec3)(bodyA.invInertiaWorld, (0, vector3_js_1.mul)(jac.angularA, impulse)));
                }
            }
            if (bodyB) {
                bodyB.linearVelocity = (0, vector3_js_1.add)(bodyB.linearVelocity, (0, vector3_js_1.scale)(jac.linearB, impulse * bodyB.invMass));
                if (bodyB.invInertiaWorld) {
                    bodyB.angularVelocity = (0, vector3_js_1.add)(bodyB.angularVelocity, (0, vector3_js_1.mat3MulVec3)(bodyB.invInertiaWorld, (0, vector3_js_1.mul)(jac.angularB, impulse)));
                }
            }
        }
    }
}
/** Update hinge angle from body orientations */
function updateHingeAngle(constraint, bodyA, bodyB) {
    if (!bodyA || !bodyB)
        return constraint.angle;
    var axisA = getWorldAxis(bodyA, constraint.axisA);
    var axisB = getWorldAxis(bodyB, constraint.axisB);
    // Find reference vectors perpendicular to axis
    var refA = findPerpendicular(axisA);
    var refB = findPerpendicular(axisB);
    // Project reference vectors onto plane perpendicular to axis
    var projA = (0, vector3_js_1.normalize)((0, vector3_js_1.sub)(refA, (0, vector3_js_1.scale)(axisA, (0, vector3_js_1.dot)(refA, axisA))));
    var projB = (0, vector3_js_1.normalize)((0, vector3_js_1.sub)(refB, (0, vector3_js_1.scale)(axisB, (0, vector3_js_1.dot)(refB, axisB))));
    if ((0, vector3_js_1.length)(projA) < 0.001 || (0, vector3_js_1.length)(projB) < 0.001)
        return constraint.angle;
    // Compute angle
    var dotProd = Math.max(-1, Math.min(1, (0, vector3_js_1.dot)(projA, projB)));
    var angle = Math.acos(dotProd);
    // Determine sign
    var crossProd = (0, vector3_js_1.cross)(projA, projB);
    if ((0, vector3_js_1.dot)(crossProd, axisA) < 0)
        angle = -angle;
    return angle;
}
/** Apply hinge motor */
function applyHingeMotor(constraint, bodyA, bodyB, dt) {
    if (!constraint.motor.enabled || !bodyA || !bodyB)
        return;
    var axisA = getWorldAxis(bodyA, constraint.axisA);
    var axisB = getWorldAxis(bodyB, constraint.axisB);
    // Relative angular velocity around hinge axis
    var relAngVel = (0, vector3_js_1.dot)((0, vector3_js_1.sub)(bodyB.angularVelocity, bodyA.angularVelocity), axisA);
    // Motor force
    var targetVel = constraint.motor.targetVelocity;
    var maxForce = constraint.motor.maxForce;
    var error = targetVel - relAngVel;
    // Simple PD motor
    var kp = 1000;
    var kd = 100;
    var force = kp * error * dt - kd * relAngVel * dt;
    force = Math.max(-maxForce, Math.min(maxForce, force));
    // Apply torque
    if (bodyA.mass > 0) {
        var torque = (0, vector3_js_1.scale)(axisA, force);
        bodyA.angularVelocity = (0, vector3_js_1.add)(bodyA.angularVelocity, (0, vector3_js_1.mat3MulVec3)(bodyA.invInertiaWorld, torque));
    }
    if (bodyB.mass > 0) {
        var torque = (0, vector3_js_1.scale)(axisA, -force);
        bodyB.angularVelocity = (0, vector3_js_1.add)(bodyB.angularVelocity, (0, vector3_js_1.mat3MulVec3)(bodyB.invInertiaWorld, torque));
    }
}
/** Apply slider motor */
function applySliderMotor(constraint, bodyA, bodyB, dt) {
    if (!bodyA || !bodyB)
        return;
    var axisA = getWorldAxis(bodyA, constraint.axisA);
    var axisB = getWorldAxis(bodyB, constraint.axisB);
    // Linear motor
    if (constraint.linearMotor.enabled) {
        var relLinVel = (0, vector3_js_1.dot)((0, vector3_js_1.sub)(bodyB.linearVelocity, bodyA.linearVelocity), axisA);
        var error = constraint.linearMotor.targetVelocity - relLinVel;
        var maxForce = constraint.linearMotor.maxForce;
        var force = error * 1000 * dt;
        force = Math.max(-maxForce, Math.min(maxForce, force));
        if (bodyA.mass > 0)
            bodyA.linearVelocity = (0, vector3_js_1.add)(bodyA.linearVelocity, (0, vector3_js_1.scale)(axisA, force * bodyA.invMass));
        if (bodyB.mass > 0)
            bodyB.linearVelocity = (0, vector3_js_1.add)(bodyB.linearVelocity, (0, vector3_js_1.scale)(axisA, -force * bodyB.invMass));
    }
    // Angular motor
    if (constraint.angularMotor.enabled) {
        var relAngVel = (0, vector3_js_1.dot)((0, vector3_js_1.sub)(bodyB.angularVelocity, bodyA.angularVelocity), axisA);
        var error = constraint.angularMotor.targetVelocity - relAngVel;
        var maxForce = constraint.angularMotor.maxForce;
        var force = error * 1000 * dt;
        force = Math.max(-maxForce, Math.min(maxForce, force));
        if (bodyA.mass > 0) {
            var torque = (0, vector3_js_1.scale)(axisA, force);
            bodyA.angularVelocity = (0, vector3_js_1.add)(bodyA.angularVelocity, (0, vector3_js_1.mat3MulVec3)(bodyA.invInertiaWorld, torque));
        }
        if (bodyB.mass > 0) {
            var torque = (0, vector3_js_1.scale)(axisA, -force);
            bodyB.angularVelocity = (0, vector3_js_1.add)(bodyB.angularVelocity, (0, vector3_js_1.mat3MulVec3)(bodyB.invInertiaWorld, torque));
        }
    }
}
/** Re-export vector math */
var vector3_js_2 = require("./vector3.js");
Object.defineProperty(exports, "dot", { enumerable: true, get: function () { return vector3_js_2.dot; } });
Object.defineProperty(exports, "cross", { enumerable: true, get: function () { return vector3_js_2.cross; } });
Object.defineProperty(exports, "length", { enumerable: true, get: function () { return vector3_js_2.length; } });
Object.defineProperty(exports, "normalize", { enumerable: true, get: function () { return vector3_js_2.normalize; } });
Object.defineProperty(exports, "sub", { enumerable: true, get: function () { return vector3_js_2.sub; } });
Object.defineProperty(exports, "add", { enumerable: true, get: function () { return vector3_js_2.add; } });
Object.defineProperty(exports, "scale", { enumerable: true, get: function () { return vector3_js_2.scale; } });
Object.defineProperty(exports, "mul", { enumerable: true, get: function () { return vector3_js_2.mul; } });
Object.defineProperty(exports, "mat3FromQuat", { enumerable: true, get: function () { return vector3_js_2.mat3FromQuat; } });
Object.defineProperty(exports, "mat3MulVec3", { enumerable: true, get: function () { return vector3_js_2.mat3MulVec3; } });
Object.defineProperty(exports, "rotateVec3", { enumerable: true, get: function () { return vector3_js_2.rotateVec3; } });

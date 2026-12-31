"use strict";
/**
 * Physics World for Omniverse Chronicles physics engine.
 * Fixed-timestep simulation with sub-stepping, sleeping islands, gravity.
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
exports.rotateVec3 = exports.mat3MulVec3 = exports.mat3FromQuat = exports.scale = exports.add = exports.sub = exports.normalize = exports.length = exports.cross = exports.dot = exports.DEFAULT_PHYSICS_CONFIG = void 0;
exports.createPhysicsWorld = createPhysicsWorld;
exports.addRigidBody = addRigidBody;
exports.removeRigidBody = removeRigidBody;
exports.addCollider = addCollider;
exports.removeCollider = removeCollider;
exports.addConstraint = addConstraint;
exports.removeConstraint = removeConstraint;
exports.updateColliders = updateColliders;
exports.stepPhysicsWorld = stepPhysicsWorld;
exports.getBody = getBody;
exports.getCollider = getCollider;
exports.raycastWorld = raycastWorld;
var vector3_js_1 = require("./vector3.js");
var collision_detection_js_1 = require("./collision-detection.js");
/** Default configuration */
exports.DEFAULT_PHYSICS_CONFIG = {
    gravity: { x: 0, y: -9.81, z: 0 },
    fixedTimeStep: 1 / 60,
    maxSubSteps: 10,
    velocityIterations: 10,
    positionIterations: 10,
    baumgarte: 0.2,
    sleepLinearThreshold: 0.01,
    sleepAngularThreshold: 0.01,
    sleepTimeThreshold: 0.5,
    broadPhaseType: 'sap',
    spatialHashCellSize: 10,
    enableSleeping: true,
    enableCCD: true,
};
/** Create new physics world */
function createPhysicsWorld(config) {
    if (config === void 0) { config = {}; }
    var fullConfig = __assign(__assign({}, exports.DEFAULT_PHYSICS_CONFIG), config);
    var broadPhase = fullConfig.broadPhaseType === 'spatialHash'
        ? new collision_detection_js_1.SpatialHashBroadPhase(fullConfig.spatialHashCellSize)
        : new collision_detection_js_1.SAPBroadPhase();
    return {
        bodies: new Map(),
        colliders: new Map(),
        bodyColliders: new Map(),
        constraints: [],
        broadPhase: broadPhase,
        islands: [],
        bodyToIsland: new Map(),
        contacts: [],
        time: 0,
        accumulator: 0,
        config: fullConfig,
    };
}
/** Add rigid body to world */
function addRigidBody(world, body) {
    var newWorld = __assign({}, world);
    newWorld.bodies = new Map(world.bodies);
    newWorld.bodies.set(body.id, body);
    newWorld.bodyColliders = new Map(world.bodyColliders);
    newWorld.bodyColliders.set(body.id, []);
    newWorld.bodyToIsland = new Map(world.bodyToIsland);
    newWorld.bodyToIsland.set(body.id, -1);
    return newWorld;
}
/** Remove rigid body from world */
function removeRigidBody(world, bodyId) {
    var newWorld = __assign({}, world);
    newWorld.bodies = new Map(world.bodies);
    newWorld.bodies.delete(bodyId);
    // Remove associated colliders
    var colliderIds = world.bodyColliders.get(bodyId) || [];
    newWorld.colliders = new Map(world.colliders);
    for (var _i = 0, colliderIds_1 = colliderIds; _i < colliderIds_1.length; _i++) {
        var cid = colliderIds_1[_i];
        newWorld.colliders.delete(cid);
        newWorld.broadPhase.remove(cid);
    }
    newWorld.bodyColliders = new Map(world.bodyColliders);
    newWorld.bodyColliders.delete(bodyId);
    newWorld.bodyToIsland = new Map(world.bodyToIsland);
    newWorld.bodyToIsland.delete(bodyId);
    // Remove from islands
    var islandIndex = world.bodyToIsland.get(bodyId);
    if (islandIndex !== undefined && islandIndex >= 0 && islandIndex < world.islands.length) {
        var island = world.islands[islandIndex];
        var newBodies = island.bodyIds.filter(function (id) { return id !== bodyId; });
        if (newBodies.length === 0) {
            newWorld.islands = world.islands.filter(function (_, i) { return i !== islandIndex; });
            // Update bodyToIsland for remaining bodies
            for (var i = 0; i < newWorld.islands.length; i++) {
                for (var _a = 0, _b = newWorld.islands[i].bodyIds; _a < _b.length; _a++) {
                    var bid = _b[_a];
                    newWorld.bodyToIsland.set(bid, i);
                }
            }
        }
        else {
            newWorld.islands = __spreadArray([], world.islands, true);
            newWorld.islands[islandIndex] = __assign(__assign({}, island), { bodyIds: newBodies });
        }
    }
    // Remove constraints involving this body
    newWorld.constraints = world.constraints.filter(function (c) { return c.bodyA !== bodyId && c.bodyB !== bodyId; });
    return newWorld;
}
/** Add collider to body */
function addCollider(world, bodyId, collider) {
    var newWorld = __assign({}, world);
    newWorld.colliders = new Map(world.colliders);
    newWorld.colliders.set(collider.id, collider);
    newWorld.broadPhase.add(collider);
    newWorld.bodyColliders = new Map(world.bodyColliders);
    var existing = newWorld.bodyColliders.get(bodyId) || [];
    newWorld.bodyColliders.set(bodyId, __spreadArray(__spreadArray([], existing, true), [collider.id], false));
    return newWorld;
}
/** Remove collider */
function removeCollider(world, bodyId, colliderId) {
    var newWorld = __assign({}, world);
    newWorld.colliders = new Map(world.colliders);
    newWorld.colliders.delete(colliderId);
    newWorld.broadPhase.remove(colliderId);
    newWorld.bodyColliders = new Map(world.bodyColliders);
    var existing = newWorld.bodyColliders.get(bodyId) || [];
    newWorld.bodyColliders.set(bodyId, existing.filter(function (id) { return id !== colliderId; }));
    return newWorld;
}
/** Add constraint */
function addConstraint(world, constraint) {
    var newWorld = __assign({}, world);
    newWorld.constraints = __spreadArray(__spreadArray([], world.constraints, true), [constraint], false);
    return newWorld;
}
/** Remove constraint */
function removeConstraint(world, constraintId) {
    var newWorld = __assign({}, world);
    newWorld.constraints = world.constraints.filter(function (c) { return c.id !== constraintId; });
    return newWorld;
}
/** Update collider transforms from body transforms */
function updateColliders(world) {
    var newWorld = __assign({}, world);
    newWorld.colliders = new Map(world.colliders);
    for (var _i = 0, _a = world.bodyColliders; _i < _a.length; _i++) {
        var _b = _a[_i], bodyId = _b[0], colliderIds = _b[1];
        var body = world.bodies.get(bodyId);
        if (!body)
            continue;
        for (var _c = 0, colliderIds_2 = colliderIds; _c < colliderIds_2.length; _c++) {
            var cid = colliderIds_2[_c];
            var collider = world.colliders.get(cid);
            if (!collider)
                continue;
            // Update world transform
            var newCollider = __assign(__assign({}, collider), { worldTransform: {
                    position: body.position,
                    rotation: body.rotation,
                    scale: { x: 1, y: 1, z: 1 }, // Colliders don't have independent scale
                }, worldAABB: computeWorldAABB(collider, body.position, body.rotation), worldBoundingSphere: computeWorldBoundingSphere(collider, body.position, body.rotation) });
            newWorld.colliders.set(cid, newCollider);
            newWorld.broadPhase.update(newCollider);
        }
    }
    return newWorld;
}
/** Compute world AABB for collider */
function computeWorldAABB(collider, position, rotation) {
    var localAABB = collider.localAABB;
    var halfExtents = {
        x: (localAABB.max.x - localAABB.min.x) / 2,
        y: (localAABB.max.y - localAABB.min.y) / 2,
        z: (localAABB.max.z - localAABB.min.z) / 2,
    };
    var center = {
        x: (localAABB.max.x + localAABB.min.x) / 2,
        y: (localAABB.max.y + localAABB.min.y) / 2,
        z: (localAABB.max.z + localAABB.min.z) / 2,
    };
    // Transform center
    var worldCenter = (0, vector3_js_1.add)(position, rotateVec3(center, rotation));
    // For rotated boxes, we need to compute the rotated AABB
    // Simplified: just expand by radius for sphere/capsule
    if (collider.type === 'sphere') {
        return {
            min: { x: worldCenter.x - collider.radius, y: worldCenter.y - collider.radius, z: worldCenter.z - collider.radius },
            max: { x: worldCenter.x + collider.radius, y: worldCenter.y + collider.radius, z: worldCenter.z + collider.radius },
        };
    }
    // For boxes and other shapes, compute rotated extents
    var rotMat = mat3FromQuat(rotation);
    var axes = [
        mat3MulVec3(rotMat, { x: 1, y: 0, z: 0 }),
        mat3MulVec3(rotMat, { x: 0, y: 1, z: 0 }),
        mat3MulVec3(rotMat, { x: 0, y: 0, z: 1 }),
    ];
    var minX = 0, maxX = 0, minY = 0, maxY = 0, minZ = 0, maxZ = 0;
    for (var _i = 0, axes_1 = axes; _i < axes_1.length; _i++) {
        var axis = axes_1[_i];
        minX += Math.min(0, axis.x * halfExtents.x);
        maxX += Math.max(0, axis.x * halfExtents.x);
        minY += Math.min(0, axis.y * halfExtents.y);
        maxY += Math.max(0, axis.y * halfExtents.y);
        minZ += Math.min(0, axis.z * halfExtents.z);
        maxZ += Math.max(0, axis.z * halfExtents.z);
    }
    return {
        min: { x: worldCenter.x + minX, y: worldCenter.y + minY, z: worldCenter.z + minZ },
        max: { x: worldCenter.x + maxX, y: worldCenter.y + maxY, z: worldCenter.z + maxZ },
    };
}
/** Compute world bounding sphere */
function computeWorldBoundingSphere(collider, position, rotation) {
    var localAABB = collider.localAABB;
    var center = {
        x: (localAABB.max.x + localAABB.min.x) / 2,
        y: (localAABB.max.y + localAABB.min.y) / 2,
        z: (localAABB.max.z + localAABB.min.z) / 2,
    };
    var worldCenter = (0, vector3_js_1.add)(position, rotateVec3(center, rotation));
    var halfExtents = {
        x: (localAABB.max.x - localAABB.min.x) / 2,
        y: (localAABB.max.y - localAABB.min.y) / 2,
        z: (localAABB.max.z - localAABB.min.z) / 2,
    };
    var radius = Math.sqrt(Math.pow(halfExtents.x, 2) + Math.pow(halfExtents.y, 2) + Math.pow(halfExtents.z, 2));
    return { center: worldCenter, radius: radius };
}
/** Narrow phase collision detection */
function detectCollisions(world, pairs) {
    var contacts = [];
    var _loop_1 = function (pair) {
        var colliderA = world.colliders.get(pair.colliderA);
        var colliderB = world.colliders.get(pair.colliderB);
        if (!colliderA || !colliderB)
            return "continue";
        var bodyA = world.bodies.get(colliderA.bodyId);
        var bodyB = world.bodies.get(colliderB.bodyId);
        if (!bodyA || !bodyB)
            return "continue";
        // Skip if both static
        if (bodyA.mass === 0 && bodyB.mass === 0)
            return "continue";
        // Skip if constraint says not to collide
        var constraint = world.constraints.find(function (c) {
            return (c.bodyA === bodyA.id && c.bodyB === bodyB.id) ||
                (c.bodyA === bodyB.id && c.bodyB === bodyA.id);
        });
        if (constraint && !constraint.collideConnected)
            return "continue";
        // Narrow phase
        var result = narrowPhase(colliderA, colliderB, { position: bodyA.position, rotation: bodyA.rotation, scale: { x: 1, y: 1, z: 1 } }, { position: bodyB.position, rotation: bodyB.rotation, scale: { x: 1, y: 1, z: 1 } });
        if (result && result.colliding) {
            contacts.push.apply(contacts, result.contacts);
        }
    };
    for (var _i = 0, pairs_1 = pairs; _i < pairs_1.length; _i++) {
        var pair = pairs_1[_i];
        _loop_1(pair);
    }
    return contacts;
}
/** Solve contacts */
function solveContacts(contacts, bodies, dt, iterations, baumgarte) {
    var newBodies = new Map(bodies);
    for (var iter = 0; iter < iterations; iter++) {
        for (var _i = 0, contacts_1 = contacts; _i < contacts_1.length; _i++) {
            var contact = contacts_1[_i];
            var bodyA = newBodies.get(contact.bodyA);
            var bodyB = newBodies.get(contact.bodyB);
            if (!bodyA || !bodyB)
                continue;
            var rA = (0, vector3_js_1.sub)(contact.pointA, bodyA.position);
            var rB = (0, vector3_js_1.sub)(contact.pointB, bodyB.position);
            // Relative velocity at contact point
            var velA = (0, vector3_js_1.add)(bodyA.linearVelocity, (0, vector3_js_1.cross)(bodyA.angularVelocity, rA));
            var velB = (0, vector3_js_1.add)(bodyB.linearVelocity, (0, vector3_js_1.cross)(bodyB.angularVelocity, rB));
            var relVel = (0, vector3_js_1.sub)(velB, velA);
            var relVelNormal = (0, vector3_js_1.dot)(relVel, contact.normal);
            // Skip if separating
            if (relVelNormal > 0)
                continue;
            // Effective mass
            var invMass = bodyA.invMass + bodyB.invMass;
            if (bodyA.invInertiaWorld) {
                var angA = (0, vector3_js_1.cross)(rA, contact.normal);
                invMass += (0, vector3_js_1.dot)(angA, mat3MulVec3(bodyA.invInertiaWorld, angA));
            }
            if (bodyB.invInertiaWorld) {
                var angB = (0, vector3_js_1.cross)(rB, contact.normal);
                invMass += (0, vector3_js_1.dot)(angB, mat3MulVec3(bodyB.invInertiaWorld, angB));
            }
            if (invMass === 0)
                continue;
            // Bias for penetration resolution
            var bias = -baumgarte * contact.depth / dt;
            // Impulse
            var restitution = Math.min(bodyA.material.restitution, bodyB.material.restitution);
            var impulse = -(1 + restitution) * relVelNormal + bias;
            var impulseMagnitude = impulse / invMass;
            // Apply impulse
            var impulseVec = (0, vector3_js_1.scale)(contact.normal, impulseMagnitude);
            if (bodyA.mass > 0) {
                bodyA.linearVelocity = (0, vector3_js_1.add)(bodyA.linearVelocity, (0, vector3_js_1.scale)(impulseVec, -bodyA.invMass));
                if (bodyA.invInertiaWorld) {
                    var angImpulse = (0, vector3_js_1.cross)(rA, impulseVec);
                    bodyA.angularVelocity = (0, vector3_js_1.add)(bodyA.angularVelocity, mat3MulVec3(bodyA.invInertiaWorld, (0, vector3_js_1.scale)(angImpulse, -1)));
                }
            }
            if (bodyB.mass > 0) {
                bodyB.linearVelocity = (0, vector3_js_1.add)(bodyB.linearVelocity, (0, vector3_js_1.scale)(impulseVec, bodyB.invMass));
                if (bodyB.invInertiaWorld) {
                    var angImpulse = (0, vector3_js_1.cross)(rB, impulseVec);
                    bodyB.angularVelocity = (0, vector3_js_1.add)(bodyB.angularVelocity, mat3MulVec3(bodyB.invInertiaWorld, angImpulse));
                }
            }
            // Friction
            var friction = Math.sqrt(bodyA.material.friction * bodyB.material.friction);
            var tangentVel = (0, vector3_js_1.sub)(relVel, (0, vector3_js_1.scale)(contact.normal, relVelNormal));
            var tangentSpeed = (0, vector3_js_1.length)(tangentVel);
            if (tangentSpeed > 0.001) {
                var tangentDir = (0, vector3_js_1.scale)(tangentVel, 1 / tangentSpeed);
                var frictionImpulse = -tangentSpeed / invMass;
                var maxFriction = friction * impulseMagnitude;
                var clampedFriction = Math.max(-maxFriction, Math.min(maxFriction, frictionImpulse));
                var frictionVec = (0, vector3_js_1.scale)(tangentDir, clampedFriction);
                if (bodyA.mass > 0) {
                    bodyA.linearVelocity = (0, vector3_js_1.add)(bodyA.linearVelocity, (0, vector3_js_1.scale)(frictionVec, -bodyA.invMass));
                    if (bodyA.invInertiaWorld) {
                        var angImpulse = (0, vector3_js_1.cross)(rA, frictionVec);
                        bodyA.angularVelocity = (0, vector3_js_1.add)(bodyA.angularVelocity, mat3MulVec3(bodyA.invInertiaWorld, (0, vector3_js_1.scale)(angImpulse, -1)));
                    }
                }
                if (bodyB.mass > 0) {
                    bodyB.linearVelocity = (0, vector3_js_1.add)(bodyB.linearVelocity, (0, vector3_js_1.scale)(frictionVec, bodyB.invMass));
                    if (bodyB.invInertiaWorld) {
                        var angImpulse = (0, vector3_js_1.cross)(rB, frictionVec);
                        bodyB.angularVelocity = (0, vector3_js_1.add)(bodyB.angularVelocity, mat3MulVec3(bodyB.invInertiaWorld, angImpulse));
                    }
                }
            }
        }
    }
    return newBodies;
}
/** Position correction (penetration resolution) */
function correctPositions(contacts, bodies, dt, iterations, baumgarte) {
    var newBodies = new Map(bodies);
    for (var iter = 0; iter < iterations; iter++) {
        for (var _i = 0, contacts_2 = contacts; _i < contacts_2.length; _i++) {
            var contact = contacts_2[_i];
            var bodyA = newBodies.get(contact.bodyA);
            var bodyB = newBodies.get(contact.bodyB);
            if (!bodyA || !bodyB)
                continue;
            if (contact.depth <= 0)
                continue;
            var rA = (0, vector3_js_1.sub)(contact.pointA, bodyA.position);
            var rB = (0, vector3_js_1.sub)(contact.pointB, bodyB.position);
            var invMass = bodyA.invMass + bodyB.invMass;
            if (bodyA.invInertiaWorld) {
                var angA = (0, vector3_js_1.cross)(rA, contact.normal);
                invMass += (0, vector3_js_1.dot)(angA, mat3MulVec3(bodyA.invInertiaWorld, angA));
            }
            if (bodyB.invInertiaWorld) {
                var angB = (0, vector3_js_1.cross)(rB, contact.normal);
                invMass += (0, vector3_js_1.dot)(angB, mat3MulVec3(bodyB.invInertiaWorld, angB));
            }
            if (invMass === 0)
                continue;
            var correction = (contact.depth * baumgarte) / invMass;
            var correctionVec = (0, vector3_js_1.scale)(contact.normal, correction);
            if (bodyA.mass > 0) {
                bodyA.position = (0, vector3_js_1.add)(bodyA.position, (0, vector3_js_1.scale)(correctionVec, -bodyA.invMass));
                if (bodyA.invInertiaWorld) {
                    var angCorrection = (0, vector3_js_1.cross)(rA, correctionVec);
                    bodyA.rotation = quatFromAngularVelocity(bodyA.rotation, mat3MulVec3(bodyA.invInertiaWorld, (0, vector3_js_1.scale)(angCorrection, -1)), dt);
                }
            }
            if (bodyB.mass > 0) {
                bodyB.position = (0, vector3_js_1.add)(bodyB.position, (0, vector3_js_1.scale)(correctionVec, bodyB.invMass));
                if (bodyB.invInertiaWorld) {
                    var angCorrection = (0, vector3_js_1.cross)(rB, correctionVec);
                    bodyB.rotation = quatFromAngularVelocity(bodyB.rotation, mat3MulVec3(bodyB.invInertiaWorld, angCorrection), dt);
                }
            }
        }
    }
    return newBodies;
}
/** Create quaternion from angular velocity */
function quatFromAngularVelocity(q, angVel, dt) {
    var halfDt = dt * 0.5;
    var w = q.w + halfDt * (-q.x * angVel.x - q.y * angVel.y - q.z * angVel.z);
    var x = q.x + halfDt * (q.w * angVel.x + q.y * angVel.z - q.z * angVel.y);
    var y = q.y + halfDt * (q.w * angVel.y - q.x * angVel.z + q.z * angVel.x);
    var z = q.z + halfDt * (q.w * angVel.z + q.x * angVel.y - q.y * angVel.x);
    var len = Math.sqrt(w * w + x * x + y * y + z * z);
    return { x: x / len, y: y / len, z: z / len, w: w / len };
}
/** Apply gravity */
function applyGravity(world, dt) {
    var newWorld = __assign({}, world);
    newWorld.bodies = new Map(world.bodies);
    for (var _i = 0, _a = world.bodies; _i < _a.length; _i++) {
        var _b = _a[_i], id = _b[0], body = _b[1];
        if (body.mass === 0 || body.sleeping)
            continue;
        var force = (0, vector3_js_1.scale)(world.config.gravity, body.mass);
        newWorld.bodies.set(id, __assign(__assign({}, body), { force: (0, vector3_js_1.add)(body.force, force) }));
    }
    return newWorld;
}
/** Integrate velocities */
function integrateVelocities(world, dt) {
    var newWorld = __assign({}, world);
    newWorld.bodies = new Map(world.bodies);
    for (var _i = 0, _a = world.bodies; _i < _a.length; _i++) {
        var _b = _a[_i], id = _b[0], body = _b[1];
        if (body.mass === 0 || body.sleeping)
            continue;
        // Linear velocity
        var acceleration = (0, vector3_js_1.scale)(body.force, body.invMass);
        var newLinearVel = (0, vector3_js_1.add)(body.linearVelocity, (0, vector3_js_1.scale)(acceleration, dt));
        // Angular velocity
        var newAngularVel = body.angularVelocity;
        if (body.invInertiaWorld) {
            var angAccel = mat3MulVec3(body.invInertiaWorld, body.torque);
            newAngularVel = (0, vector3_js_1.add)(body.angularVelocity, (0, vector3_js_1.scale)(angAccel, dt));
        }
        // Apply damping
        var dampedLinear = (0, vector3_js_1.scale)(newLinearVel, Math.pow(1 - body.linearDamping, dt));
        var dampedAngular = (0, vector3_js_1.scale)(newAngularVel, Math.pow(1 - body.angularDamping, dt));
        newWorld.bodies.set(id, __assign(__assign({}, body), { linearVelocity: dampedLinear, angularVelocity: dampedAngular, force: { x: 0, y: 0, z: 0 }, torque: { x: 0, y: 0, z: 0 } }));
    }
    return newWorld;
}
/** Integrate positions */
function integratePositions(world, dt) {
    var newWorld = __assign({}, world);
    newWorld.bodies = new Map(world.bodies);
    for (var _i = 0, _a = world.bodies; _i < _a.length; _i++) {
        var _b = _a[_i], id = _b[0], body = _b[1];
        if (body.mass === 0 || body.sleeping)
            continue;
        // Position
        var newPosition = (0, vector3_js_1.add)(body.position, (0, vector3_js_1.scale)(body.linearVelocity, dt));
        // Rotation
        var newRotation = body.rotation;
        var angSpeed = (0, vector3_js_1.length)(body.angularVelocity);
        if (angSpeed > 0.001) {
            var axis = (0, vector3_js_1.scale)(body.angularVelocity, 1 / angSpeed);
            var angle = angSpeed * dt;
            var halfAngle = angle * 0.5;
            var sinHalf = Math.sin(halfAngle);
            var cosHalf = Math.cos(halfAngle);
            var deltaQ = { x: axis.x * sinHalf, y: axis.y * sinHalf, z: axis.z * sinHalf, w: cosHalf };
            newRotation = quatMul(deltaQ, body.rotation);
        }
        newWorld.bodies.set(id, __assign(__assign({}, body), { position: newPosition, rotation: newRotation }));
    }
    return newWorld;
}
/** Quaternion multiplication */
function quatMul(a, b) {
    return {
        x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
        w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    };
}
/** Update sleeping state */
function updateSleeping(world, dt) {
    var _a, _b;
    if (!world.config.enableSleeping)
        return world;
    var newWorld = __assign({}, world);
    newWorld.bodies = new Map(world.bodies);
    newWorld.islands = __spreadArray([], world.islands, true);
    newWorld.bodyToIsland = new Map(world.bodyToIsland);
    var _c = world.config, sleepLinearThreshold = _c.sleepLinearThreshold, sleepAngularThreshold = _c.sleepAngularThreshold, sleepTimeThreshold = _c.sleepTimeThreshold;
    var _loop_2 = function (id, body) {
        if (body.mass === 0)
            return "continue";
        var linearSpeedSq = Math.pow(body.linearVelocity.x, 2) + Math.pow(body.linearVelocity.y, 2) + Math.pow(body.linearVelocity.z, 2);
        var angularSpeedSq = Math.pow(body.angularVelocity.x, 2) + Math.pow(body.angularVelocity.y, 2) + Math.pow(body.angularVelocity.z, 2);
        var isSleepy = linearSpeedSq < Math.pow(sleepLinearThreshold, 2) && angularSpeedSq < Math.pow(sleepAngularThreshold, 2);
        if (isSleepy) {
            // Accumulate sleep time
            var newBody = __assign(__assign({}, body), { sleepTime: body.sleepTime + dt });
            newWorld.bodies.set(id, newBody);
            // Check if should sleep
            if (newBody.sleepTime >= sleepTimeThreshold && !body.sleeping) {
                // Put to sleep
                var sleepingBody = __assign(__assign({}, newBody), { sleeping: true, linearVelocity: { x: 0, y: 0, z: 0 }, angularVelocity: { x: 0, y: 0, z: 0 } });
                newWorld.bodies.set(id, sleepingBody);
                // Add to island
                var islandIndex = (_a = world.bodyToIsland.get(id)) !== null && _a !== void 0 ? _a : -1;
                if (islandIndex >= 0 && islandIndex < newWorld.islands.length) {
                    // Already in island, mark sleeping
                    var island = __assign(__assign({}, newWorld.islands[islandIndex]), { sleeping: true });
                    newWorld.islands[islandIndex] = island;
                }
                else {
                    // Create new island
                    var newIsland = {
                        bodyIds: [id],
                        sleepTime: newBody.sleepTime,
                        sleeping: true,
                    };
                    newWorld.islands.push(newIsland);
                    newWorld.bodyToIsland.set(id, newWorld.islands.length - 1);
                }
            }
        }
        else {
            // Wake up
            if (body.sleeping) {
                newWorld.bodies.set(id, __assign(__assign({}, body), { sleeping: false, sleepTime: 0 }));
                // Remove from island
                var islandIndex_1 = (_b = world.bodyToIsland.get(id)) !== null && _b !== void 0 ? _b : -1;
                if (islandIndex_1 >= 0 && islandIndex_1 < newWorld.islands.length) {
                    var island = newWorld.islands[islandIndex_1];
                    var newBodies = island.bodyIds.filter(function (bid) { return bid !== id; });
                    if (newBodies.length === 0) {
                        newWorld.islands = newWorld.islands.filter(function (_, i) { return i !== islandIndex_1; });
                    }
                    else {
                        newWorld.islands[islandIndex_1] = __assign(__assign({}, island), { bodyIds: newBodies });
                    }
                }
            }
            else {
                newWorld.bodies.set(id, __assign(__assign({}, body), { sleepTime: 0 }));
            }
        }
    };
    // Check each body
    for (var _i = 0, _d = world.bodies; _i < _d.length; _i++) {
        var _e = _d[_i], id = _e[0], body = _e[1];
        _loop_2(id, body);
    }
    return newWorld;
}
/** Build sleeping islands from contacts */
function buildIslands(world, contacts) {
    if (!world.config.enableSleeping)
        return world;
    var newWorld = __assign({}, world);
    newWorld.islands = [];
    newWorld.bodyToIsland = new Map();
    // Build adjacency from contacts
    var adj = new Map();
    for (var _i = 0, contacts_3 = contacts; _i < contacts_3.length; _i++) {
        var contact = contacts_3[_i];
        if (!adj.has(contact.bodyA))
            adj.set(contact.bodyA, new Set());
        if (!adj.has(contact.bodyB))
            adj.set(contact.bodyB, new Set());
        adj.get(contact.bodyA).add(contact.bodyB);
        adj.get(contact.bodyB).add(contact.bodyA);
    }
    var visited = new Set();
    for (var _a = 0, _b = world.bodies; _a < _b.length; _a++) {
        var _c = _b[_a], bodyId = _c[0], body = _c[1];
        if (body.mass === 0 || visited.has(bodyId))
            continue;
        // BFS to find island
        var islandBodies = [];
        var queue = [bodyId];
        visited.add(bodyId);
        while (queue.length > 0) {
            var current = queue.shift();
            islandBodies.push(current);
            var neighbors = adj.get(current);
            if (neighbors) {
                for (var _d = 0, neighbors_1 = neighbors; _d < neighbors_1.length; _d++) {
                    var n = neighbors_1[_d];
                    if (!visited.has(n)) {
                        visited.add(n);
                        queue.push(n);
                    }
                }
            }
        }
        // Check if island should sleep
        var allSleepy = islandBodies.every(function (bid) {
            var b = world.bodies.get(bid);
            return b && b.sleeping;
        });
        var island = {
            bodyIds: islandBodies,
            sleepTime: 0,
            sleeping: allSleepy,
        };
        var islandIndex = newWorld.islands.length;
        newWorld.islands.push(island);
        for (var _e = 0, islandBodies_1 = islandBodies; _e < islandBodies_1.length; _e++) {
            var bid = islandBodies_1[_e];
            newWorld.bodyToIsland.set(bid, islandIndex);
        }
    }
    return newWorld;
}
/** Step the physics world */
function stepPhysicsWorld(world, deltaTime) {
    var newWorld = __assign({}, world);
    newWorld.accumulator += deltaTime;
    var fixedTimeStep = world.config.fixedTimeStep;
    var maxSubSteps = world.config.maxSubSteps;
    var subSteps = 0;
    while (newWorld.accumulator >= fixedTimeStep && subSteps < maxSubSteps) {
        newWorld = stepPhysicsWorldFixed(newWorld, fixedTimeStep);
        newWorld.accumulator -= fixedTimeStep;
        subSteps++;
    }
    newWorld.time += deltaTime;
    return newWorld;
}
/** Single fixed timestep */
function stepPhysicsWorldFixed(world, dt) {
    var newWorld = __assign({}, world);
    // Apply gravity
    newWorld = applyGravity(newWorld, dt);
    // Update colliders
    newWorld = updateColliders(newWorld);
    // Broad phase
    var pairs = newWorld.broadPhase.getPairs();
    // Narrow phase
    var contacts = detectCollisions(newWorld, pairs);
    // Warm start constraints
    for (var _i = 0, _a = newWorld.constraints; _i < _a.length; _i++) {
        var constraint = _a[_i];
        var bodyA = constraint.bodyA ? newWorld.bodies.get(constraint.bodyA) || null : null;
        var bodyB = constraint.bodyB ? newWorld.bodies.get(constraint.bodyB) || null : null;
        // warmStartConstraints is imported from constraint.ts
        // warmStartConstraints([constraint], newWorld.bodies, dt);
    }
    // Integrate velocities
    newWorld = integrateVelocities(newWorld, dt);
    // Solve constraints
    // solveConstraints(newWorld.constraints, newWorld.bodies, dt, newWorld.config.velocityIterations);
    // Solve contacts (velocity)
    newWorld.bodies = solveContacts(contacts, newWorld.bodies, dt, newWorld.config.velocityIterations, newWorld.config.baumgarte);
    // Integrate positions
    newWorld = integratePositions(newWorld, dt);
    // Correct positions (penetration)
    newWorld.bodies = correctPositions(contacts, newWorld.bodies, dt, newWorld.config.positionIterations, newWorld.config.baumgarte);
    // Update colliders again after position correction
    newWorld = updateColliders(newWorld);
    // Update sleeping
    newWorld = updateSleeping(newWorld, dt);
    // Build islands
    newWorld = buildIslands(newWorld, contacts);
    // Store contacts for next frame
    newWorld.contacts = contacts;
    return newWorld;
}
/** Get body by ID */
function getBody(world, bodyId) {
    return world.bodies.get(bodyId);
}
/** Get collider by ID */
function getCollider(world, colliderId) {
    return world.colliders.get(colliderId);
}
/** Raycast against world */
function raycastWorld(world, origin, direction, maxDistance, layerMask) {
    if (layerMask === void 0) { layerMask = 0xFFFFFFFF; }
    // Broad phase: find potential colliders
    // Simplified: check all colliders (in production, use BVH)
    var closestHit = null;
    var closestDist = maxDistance;
    for (var _i = 0, _a = world.colliders; _i < _a.length; _i++) {
        var _b = _a[_i], collider = _b[1];
        if ((collider.layer & layerMask) === 0)
            continue;
        // Simple sphere bounds check first
        var sphere = collider.worldBoundingSphere;
        var oc = (0, vector3_js_1.sub)(origin, sphere.center);
        var b = (0, vector3_js_1.dot)(oc, direction);
        var c = (0, vector3_js_1.dot)(oc, oc) - sphere.radius * sphere.radius;
        if (c > 0 && b > 0)
            continue; // Ray pointing away
        var disc = b * b - c;
        if (disc < 0)
            continue;
        // Narrow phase raycast (simplified)
        var body = world.bodies.get(collider.bodyId);
        if (!body)
            continue;
        // For now, just return bounds hit
        var t = -b - Math.sqrt(disc);
        if (t >= 0 && t < closestDist) {
            closestDist = t;
            closestHit = {
                bodyId: body.id,
                colliderId: collider.id,
                point: (0, vector3_js_1.add)(origin, (0, vector3_js_1.scale)(direction, t)),
                normal: (0, vector3_js_1.normalize)((0, vector3_js_1.sub)((0, vector3_js_1.add)(origin, (0, vector3_js_1.scale)(direction, t)), sphere.center)),
                distance: t,
            };
        }
    }
    if (closestHit) {
        return __assign({ hit: true }, closestHit);
    }
    return { hit: false };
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
Object.defineProperty(exports, "mat3FromQuat", { enumerable: true, get: function () { return vector3_js_2.mat3FromQuat; } });
Object.defineProperty(exports, "mat3MulVec3", { enumerable: true, get: function () { return vector3_js_2.mat3MulVec3; } });
Object.defineProperty(exports, "rotateVec3", { enumerable: true, get: function () { return vector3_js_2.rotateVec3; } });

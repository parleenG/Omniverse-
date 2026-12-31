"use strict";
/**
 * Collision Detection for Omniverse Chronicles physics engine.
 * Broad phase: Spatial Hash / Sweep and Prune (SAP)
 * Narrow phase: GJK + EPA for convex, SAT for boxes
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
exports.rotateVec3 = exports.mat3MulVec3 = exports.mat3FromQuat = exports.distanceSq = exports.mul = exports.scale = exports.add = exports.sub = exports.normalize = exports.length = exports.cross = exports.dot = exports.SAPBroadPhase = exports.SpatialHashBroadPhase = void 0;
exports.createBoxShape = createBoxShape;
exports.createSphereShape = createSphereShape;
exports.createCapsuleShape = createCapsuleShape;
exports.gjk = gjk;
exports.epa = epa;
exports.satBoxBox = satBoxBox;
exports.narrowPhase = narrowPhase;
var vector3_js_1 = require("./vector3.js");
var collider_js_1 = require("./collider.js");
/** Spatial Hash broad phase (good for uniform distribution) */
var SpatialHashBroadPhase = /** @class */ (function () {
    function SpatialHashBroadPhase(cellSize) {
        if (cellSize === void 0) { cellSize = 10; }
        this.cells = new Map();
        this.colliders = new Map();
        this.cellSize = cellSize;
    }
    SpatialHashBroadPhase.prototype.getCellKey = function (x, y, z) {
        var cx = Math.floor(x / this.cellSize);
        var cy = Math.floor(y / this.cellSize);
        var cz = Math.floor(z / this.cellSize);
        return "".concat(cx, ",").concat(cy, ",").concat(cz);
    };
    SpatialHashBroadPhase.prototype.getCellsForAABB = function (aabb) {
        var keys = [];
        var minX = Math.floor(aabb.min.x / this.cellSize);
        var maxX = Math.floor(aabb.max.x / this.cellSize);
        var minY = Math.floor(aabb.min.y / this.cellSize);
        var maxY = Math.floor(aabb.max.y / this.cellSize);
        var minZ = Math.floor(aabb.min.z / this.cellSize);
        var maxZ = Math.floor(aabb.max.z / this.cellSize);
        for (var x = minX; x <= maxX; x++) {
            for (var y = minY; y <= maxY; y++) {
                for (var z = minZ; z <= maxZ; z++) {
                    keys.push("".concat(x, ",").concat(y, ",").concat(z));
                }
            }
        }
        return keys;
    };
    SpatialHashBroadPhase.prototype.add = function (collider) {
        this.colliders.set(collider.id, collider);
        var cells = this.getCellsForAABB(collider.worldAABB);
        for (var _i = 0, cells_1 = cells; _i < cells_1.length; _i++) {
            var key = cells_1[_i];
            var set = this.cells.get(key);
            if (!set) {
                set = new Set();
                this.cells.set(key, set);
            }
            set.add(collider.id);
        }
    };
    SpatialHashBroadPhase.prototype.remove = function (colliderId) {
        var collider = this.colliders.get(colliderId);
        if (!collider)
            return;
        var cells = this.getCellsForAABB(collider.worldAABB);
        for (var _i = 0, cells_2 = cells; _i < cells_2.length; _i++) {
            var key = cells_2[_i];
            var set = this.cells.get(key);
            if (set) {
                set.delete(colliderId);
                if (set.size === 0)
                    this.cells.delete(key);
            }
        }
        this.colliders.delete(colliderId);
    };
    SpatialHashBroadPhase.prototype.update = function (collider) {
        this.remove(collider.id);
        this.add(collider);
    };
    SpatialHashBroadPhase.prototype.getPairs = function () {
        var pairs = [];
        var seenPairs = new Set();
        for (var _i = 0, _a = this.cells; _i < _a.length; _i++) {
            var _b = _a[_i], cellColliders = _b[1];
            var colliderArray = Array.from(cellColliders);
            for (var i = 0; i < colliderArray.length; i++) {
                for (var j = i + 1; j < colliderArray.length; j++) {
                    var idA = colliderArray[i];
                    var idB = colliderArray[j];
                    var key = idA < idB ? "".concat(idA, "|").concat(idB) : "".concat(idB, "|").concat(idA);
                    if (seenPairs.has(key))
                        continue;
                    var colA = this.colliders.get(idA);
                    var colB = this.colliders.get(idB);
                    if (colA && colB && (0, collider_js_1.broadPhaseOverlap)(colA, colB)) {
                        pairs.push({ colliderA: idA, colliderB: idB });
                        seenPairs.add(key);
                    }
                }
            }
        }
        return pairs;
    };
    SpatialHashBroadPhase.prototype.clear = function () {
        this.cells.clear();
        this.colliders.clear();
    };
    SpatialHashBroadPhase.prototype.setCellSize = function (size) {
        this.cellSize = size;
        // Rebuild
        var allColliders = Array.from(this.colliders.values());
        this.clear();
        for (var _i = 0, allColliders_1 = allColliders; _i < allColliders_1.length; _i++) {
            var c = allColliders_1[_i];
            this.add(c);
        }
    };
    return SpatialHashBroadPhase;
}());
exports.SpatialHashBroadPhase = SpatialHashBroadPhase;
/** Sweep and Prune broad phase (good for temporal coherence) */
var SAPBroadPhase = /** @class */ (function () {
    function SAPBroadPhase() {
        this.colliders = new Map();
        this.axes = { x: [], y: [], z: [] };
        this.dirty = true;
    }
    SAPBroadPhase.prototype.getAxisArray = function (axis) {
        return this.axes[axis];
    };
    SAPBroadPhase.prototype.add = function (collider) {
        this.colliders.set(collider.id, collider);
        this.dirty = true;
    };
    SAPBroadPhase.prototype.remove = function (colliderId) {
        this.colliders.delete(colliderId);
        this.dirty = true;
    };
    SAPBroadPhase.prototype.update = function (collider) {
        this.colliders.set(collider.id, collider);
        this.dirty = true;
    };
    SAPBroadPhase.prototype.rebuild = function () {
        this.axes = { x: [], y: [], z: [] };
        for (var _i = 0, _a = this.colliders.values(); _i < _a.length; _i++) {
            var collider = _a[_i];
            var aabb = collider.worldAABB;
            this.axes.x.push({ id: collider.id, min: aabb.min.x, max: aabb.max.x });
            this.axes.y.push({ id: collider.id, min: aabb.min.y, max: aabb.max.y });
            this.axes.z.push({ id: collider.id, min: aabb.min.z, max: aabb.max.z });
        }
        // Sort by min
        this.axes.x.sort(function (a, b) { return a.min - b.min; });
        this.axes.y.sort(function (a, b) { return a.min - b.min; });
        this.axes.z.sort(function (a, b) { return a.min - b.min; });
        this.dirty = false;
    };
    SAPBroadPhase.prototype.getPairs = function () {
        if (this.dirty)
            this.rebuild();
        var pairs = [];
        var seenPairs = new Set();
        // Sweep each axis
        for (var _i = 0, _a = ['x', 'y', 'z']; _i < _a.length; _i++) {
            var axis = _a[_i];
            var entries = this.axes[axis];
            for (var i = 0; i < entries.length; i++) {
                var a = entries[i];
                for (var j = i + 1; j < entries.length; j++) {
                    var b = entries[j];
                    if (a.max < b.min)
                        break; // No overlap on this axis
                    var key = a.id < b.id ? "".concat(a.id, "|").concat(b.id) : "".concat(b.id, "|").concat(a.id);
                    if (seenPairs.has(key))
                        continue;
                    var colA = this.colliders.get(a.id);
                    var colB = this.colliders.get(b.id);
                    if (colA && colB && (0, collider_js_1.broadPhaseOverlap)(colA, colB)) {
                        pairs.push({ colliderA: a.id, colliderB: b.id });
                        seenPairs.add(key);
                    }
                }
            }
        }
        return pairs;
    };
    SAPBroadPhase.prototype.clear = function () {
        this.colliders.clear();
        this.axes = { x: [], y: [], z: [] };
        this.dirty = true;
    };
    return SAPBroadPhase;
}());
exports.SAPBroadPhase = SAPBroadPhase;
/** Box shape for GJK/SAT */
function createBoxShape(halfExtents, transform) {
    var vertices = [
        { x: -halfExtents.x, y: -halfExtents.y, z: -halfExtents.z },
        { x: halfExtents.x, y: -halfExtents.y, z: -halfExtents.z },
        { x: halfExtents.x, y: halfExtents.y, z: -halfExtents.z },
        { x: -halfExtents.x, y: halfExtents.y, z: -halfExtents.z },
        { x: -halfExtents.x, y: -halfExtents.y, z: halfExtents.z },
        { x: halfExtents.x, y: -halfExtents.y, z: halfExtents.z },
        { x: halfExtents.x, y: halfExtents.y, z: halfExtents.z },
        { x: -halfExtents.x, y: halfExtents.y, z: halfExtents.z },
    ];
    var rotMat = (0, vector3_js_1.mat3FromQuat)(transform.rotation);
    return {
        getSupport: function (dir) {
            // Transform direction to local space
            var localDir = { x: 0, y: 0, z: 0 };
            // Inverse rotation
            var invRot = { x: -transform.rotation.x, y: -transform.rotation.y, z: -transform.rotation.z, w: transform.rotation.w };
            var localDirRot = rotateVec3(dir, invRot);
            var maxDot = -Infinity;
            var maxIndex = 0;
            for (var i = 0; i < 8; i++) {
                var dot_1 = localDirRot.x * vertices[i].x + localDirRot.y * vertices[i].y + localDirRot.z * vertices[i].z;
                if (dot_1 > maxDot) {
                    maxDot = dot_1;
                    maxIndex = i;
                }
            }
            // Transform back to world
            var worldPoint = (0, vector3_js_1.add)(transform.position, rotateVec3(scaleVec3(vertices[maxIndex], { x: 1, y: 1, z: 1 }), transform.rotation));
            return { point: worldPoint, index: maxIndex };
        },
        getVertex: function (index) {
            var v = vertices[index];
            return (0, vector3_js_1.add)(transform.position, rotateVec3(scaleVec3(v, { x: 1, y: 1, z: 1 }), transform.rotation));
        },
        getVertexCount: function () { return 8; },
        getCenter: function () { return transform.position; },
    };
}
/** Sphere shape for GJK */
function createSphereShape(radius, center) {
    return {
        getSupport: function (dir) {
            var n = (0, vector3_js_1.normalize)(dir);
            return {
                point: { x: center.x + n.x * radius, y: center.y + n.y * radius, z: center.z + n.z * radius },
                index: 0,
            };
        },
        getVertex: function () { return center; },
        getVertexCount: function () { return 1; },
        getCenter: function () { return center; },
    };
}
/** Capsule shape for GJK */
function createCapsuleShape(radius, halfHeight, axis, transform) {
    var vertices = [];
    // Build capsule vertices
    var axisVec = axis === 0 ? { x: 1, y: 0, z: 0 } : axis === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
    var capOffset = (0, vector3_js_1.scale)(axisVec, halfHeight);
    var rotMat = (0, vector3_js_1.mat3FromQuat)(transform.rotation);
    var worldAxis = rotateVec3(axisVec, transform.rotation);
    return {
        getSupport: function (dir) {
            var localDir = rotateVec3(dir, { x: -transform.rotation.x, y: -transform.rotation.y, z: -transform.rotation.z, w: transform.rotation.w });
            var localPoint;
            if (axis === 1) {
                // Y-axis capsule
                localPoint = { x: 0, y: localDir.y > 0 ? halfHeight : -halfHeight, z: 0 };
            }
            else if (axis === 0) {
                localPoint = { x: localDir.x > 0 ? halfHeight : -halfHeight, y: 0, z: 0 };
            }
            else {
                localPoint = { x: 0, y: 0, z: localDir.z > 0 ? halfHeight : -halfHeight };
            }
            // Add radius in direction perpendicular to axis
            var perp = (0, vector3_js_1.normalize)((0, vector3_js_1.sub)(localDir, (0, vector3_js_1.scale)(axisVec, (0, vector3_js_1.dot)(localDir, axisVec))));
            if ((0, vector3_js_1.length)(perp) > 0) {
                localPoint = (0, vector3_js_1.add)(localPoint, (0, vector3_js_1.scale)(perp, radius));
            }
            var worldPoint = (0, vector3_js_1.add)(transform.position, rotateVec3(localPoint, transform.rotation));
            return { point: worldPoint, index: 0 };
        },
        getVertex: function () { return transform.position; },
        getVertexCount: function () { return 1; },
        getCenter: function () { return transform.position; },
    };
}
/** GJK Algorithm - returns simplex if intersecting, null if not */
function gjk(shapeA, shapeB, maxIterations) {
    if (maxIterations === void 0) { maxIterations = 32; }
    // Initial direction: from B center to A center
    var centerA = shapeA.getCenter();
    var centerB = shapeB.getCenter();
    var dir = (0, vector3_js_1.normalize)((0, vector3_js_1.sub)(centerA, centerB));
    if ((0, vector3_js_1.length)(dir) === 0)
        dir = { x: 1, y: 0, z: 0 };
    var simplex = { points: [], count: 0 };
    // Get first support point
    var supA = shapeA.getSupport(dir);
    var supB = shapeB.getSupport({ x: -dir.x, y: -dir.y, z: -dir.z });
    var point = {
        a: supA.point,
        b: supB.point,
        minkowski: (0, vector3_js_1.sub)(supA.point, supB.point),
        indexA: supA.index,
        indexB: supB.index,
    };
    simplex.points.push(point);
    simplex.count = 1;
    // New direction towards origin
    dir = { x: -point.minkowski.x, y: -point.minkowski.y, z: -point.minkowski.z };
    for (var iter = 0; iter < maxIterations; iter++) {
        var supA_1 = shapeA.getSupport(dir);
        var supB_1 = shapeB.getSupport({ x: -dir.x, y: -dir.y, z: -dir.z });
        var newPoint = {
            a: supA_1.point,
            b: supB_1.point,
            minkowski: (0, vector3_js_1.sub)(supA_1.point, supB_1.point),
            indexA: supA_1.index,
            indexB: supB_1.index,
        };
        // Check if we're making progress towards origin
        if ((0, vector3_js_1.dot)(newPoint.minkowski, dir) <= 0) {
            return null; // No intersection
        }
        simplex.points.push(newPoint);
        simplex.count++;
        if (doSimplex(simplex, dir)) {
            return simplex; // Intersection found
        }
    }
    return simplex; // Return simplex for EPA
}
/** Process simplex for GJK */
function doSimplex(simplex, dir) {
    var points = simplex.points;
    var count = simplex.count;
    if (count === 2) {
        return lineSimplex(points, dir);
    }
    else if (count === 3) {
        return triangleSimplex(points, dir);
    }
    else if (count === 4) {
        return tetrahedronSimplex(points, dir);
    }
    return false;
}
/** Line simplex (2 points) */
function lineSimplex(points, dir) {
    var a = points[1].minkowski;
    var b = points[0].minkowski;
    var ab = (0, vector3_js_1.sub)(b, a);
    var ao = { x: -a.x, y: -a.y, z: -a.z };
    if ((0, vector3_js_1.dot)(ab, ao) > 0) {
        // Origin in AB region
        dir.x = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ab, ao), ab).x;
        dir.y = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ab, ao), ab).y;
        dir.z = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ab, ao), ab).z;
    }
    else {
        // Origin in A region
        points[0] = points[1];
        points.length = 1;
        dir.x = ao.x;
        dir.y = ao.y;
        dir.z = ao.z;
    }
    return false;
}
/** Triangle simplex (3 points) */
function triangleSimplex(points, dir) {
    var _a;
    var a = points[2].minkowski;
    var b = points[1].minkowski;
    var c = points[0].minkowski;
    var ab = (0, vector3_js_1.sub)(b, a);
    var ac = (0, vector3_js_1.sub)(c, a);
    var ao = { x: -a.x, y: -a.y, z: -a.z };
    var abc = (0, vector3_js_1.cross)(ab, ac);
    // Test AB perpendicular
    var abp = (0, vector3_js_1.cross)(abc, ab);
    if ((0, vector3_js_1.dot)(abp, ao) > 0) {
        // Origin in AB region
        points[0] = points[2];
        points[1] = points[1];
        points.length = 2;
        dir.x = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ab, ao), ab).x;
        dir.y = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ab, ao), ab).y;
        dir.z = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ab, ao), ab).z;
        return false;
    }
    // Test AC perpendicular
    var acp = (0, vector3_js_1.cross)(ac, abc);
    if ((0, vector3_js_1.dot)(acp, ao) > 0) {
        // Origin in AC region
        points[0] = points[2];
        points[1] = points[0];
        points.length = 2;
        dir.x = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ac, ao), ac).x;
        dir.y = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ac, ao), ac).y;
        dir.z = (0, vector3_js_1.cross)((0, vector3_js_1.cross)(ac, ao), ac).z;
        return false;
    }
    // Test ABC region
    if ((0, vector3_js_1.dot)(abc, ao) > 0) {
        // Origin in front of triangle
        dir.x = abc.x;
        dir.y = abc.y;
        dir.z = abc.z;
    }
    else {
        // Origin behind triangle - swap winding
        _a = [points[1], points[0]], points[0] = _a[0], points[1] = _a[1];
        dir.x = -abc.x;
        dir.y = -abc.y;
        dir.z = -abc.z;
    }
    return false;
}
/** Tetrahedron simplex (4 points) */
function tetrahedronSimplex(points, dir) {
    var a = points[3].minkowski;
    var b = points[2].minkowski;
    var c = points[1].minkowski;
    var d = points[0].minkowski;
    var ao = { x: -a.x, y: -a.y, z: -a.z };
    var ab = (0, vector3_js_1.sub)(b, a);
    var ac = (0, vector3_js_1.sub)(c, a);
    var ad = (0, vector3_js_1.sub)(d, a);
    var abc = (0, vector3_js_1.cross)(ab, ac);
    var acd = (0, vector3_js_1.cross)(ac, ad);
    var adb = (0, vector3_js_1.cross)(ad, ab);
    // Test ABC
    if ((0, vector3_js_1.dot)(abc, ao) > 0) {
        points[0] = points[3];
        points[1] = points[2];
        points[2] = points[1];
        points.length = 3;
        return triangleSimplex(points, dir);
    }
    // Test ACD
    if ((0, vector3_js_1.dot)(acd, ao) > 0) {
        points[0] = points[3];
        points[1] = points[1];
        points[2] = points[2];
        points.length = 3;
        return triangleSimplex(points, dir);
    }
    // Test ADB
    if ((0, vector3_js_1.dot)(adb, ao) > 0) {
        points[0] = points[3];
        points[1] = points[2];
        points[2] = points[0];
        points.length = 3;
        return triangleSimplex(points, dir);
    }
    // Inside tetrahedron - intersection!
    return true;
}
/** EPA - Expanding Polytope Algorithm to find penetration depth */
function epa(shapeA, shapeB, simplex) {
    var faces = [];
    // Build initial faces from simplex
    var p = simplex.points;
    if (p.length < 4)
        return null;
    // Create faces of tetrahedron (with correct winding)
    addFace(faces, p[0], p[1], p[2], p[3]);
    addFace(faces, p[0], p[2], p[3], p[1]);
    addFace(faces, p[0], p[3], p[1], p[2]);
    addFace(faces, p[1], p[3], p[2], p[0]);
    for (var iter = 0; iter < 64; iter++) {
        // Find face closest to origin
        var minDist = Infinity;
        var minFaceIndex = -1;
        for (var i = 0; i < faces.length; i++) {
            if (!faces[i].valid)
                continue;
            var dist = (0, vector3_js_1.dot)(faces[i].normal, faces[i].a.minkowski);
            if (dist < minDist) {
                minDist = dist;
                minFaceIndex = i;
            }
        }
        if (minFaceIndex === -1)
            return null;
        var face = faces[minFaceIndex];
        var searchDir = face.normal;
        // Get new support point
        var supA = shapeA.getSupport(searchDir);
        var supB = shapeB.getSupport({ x: -searchDir.x, y: -searchDir.y, z: -searchDir.z });
        var newPoint = {
            a: supA.point,
            b: supB.point,
            minkowski: (0, vector3_js_1.sub)(supA.point, supB.point),
            indexA: supA.index,
            indexB: supB.index,
        };
        // Check if we're done
        var newDist = (0, vector3_js_1.dot)(searchDir, newPoint.minkowski);
        if (newDist - minDist < 0.001) {
            // Converged
            var contactA = face.a.a; // Approximate
            var contactB = face.a.b;
            return {
                normal: __assign({}, face.normal),
                depth: minDist,
                pointA: contactA,
                pointB: contactB,
            };
        }
        // Find horizon edges
        var horizon = [];
        markFaces(faces, minFaceIndex, newPoint, horizon);
        if (horizon.length === 0)
            return null;
        // Create new faces from horizon
        face.valid = false;
        for (var _i = 0, horizon_1 = horizon; _i < horizon_1.length; _i++) {
            var _a = horizon_1[_i], a = _a[0], b = _a[1];
            addFace(faces, a, b, newPoint, face.a);
        }
    }
    return null;
}
function addFace(faces, a, b, c, opposite) {
    var _a;
    var ab = (0, vector3_js_1.sub)(b.minkowski, a.minkowski);
    var ac = (0, vector3_js_1.sub)(c.minkowski, a.minkowski);
    var normal = (0, vector3_js_1.normalize)((0, vector3_js_1.cross)(ab, ac));
    // Ensure normal points outward (away from opposite point)
    var ao = (0, vector3_js_1.sub)(opposite.minkowski, a.minkowski);
    if ((0, vector3_js_1.dot)(normal, ao) > 0) {
        // Flip winding
        _a = [c, b], b = _a[0], c = _a[1];
        normal.x = -normal.x;
        normal.y = -normal.y;
        normal.z = -normal.z;
    }
    faces.push({ a: a, b: b, c: c, normal: normal, valid: true });
}
function markFaces(faces, startIndex, point, horizon) {
    var stack = [startIndex];
    var visited = new Set();
    while (stack.length > 0) {
        var idx = stack.pop();
        if (visited.has(idx))
            continue;
        visited.add(idx);
        var face = faces[idx];
        if (!face.valid)
            continue;
        var dist = (0, vector3_js_1.dot)(face.normal, point.minkowski);
        if (dist > 0) {
            // Face is visible from point - part of horizon
            face.valid = false;
            // Find adjacent faces (simplified - share two vertices)
            // In production, use proper half-edge structure
            for (var i = 0; i < faces.length; i++) {
                if (i === idx || !faces[i].valid)
                    continue;
                if (shareEdge(face, faces[i])) {
                    stack.push(i);
                }
            }
        }
        else {
            // Face is not visible - edge is on horizon
            addHorizonEdges(face, point, horizon);
        }
    }
}
function shareEdge(f1, f2) {
    var verts1 = [f1.a, f1.b, f1.c];
    var verts2 = [f2.a, f2.b, f2.c];
    var shared = 0;
    for (var _i = 0, verts1_1 = verts1; _i < verts1_1.length; _i++) {
        var v1 = verts1_1[_i];
        for (var _a = 0, verts2_1 = verts2; _a < verts2_1.length; _a++) {
            var v2 = verts2_1[_a];
            if (v1.indexA === v2.indexA && v1.indexB === v2.indexB)
                shared++;
        }
    }
    return shared === 2;
}
function addHorizonEdges(face, point, horizon) {
    var edges = [
        [face.a, face.b],
        [face.b, face.c],
        [face.c, face.a],
    ];
    for (var _i = 0, edges_1 = edges; _i < edges_1.length; _i++) {
        var _a = edges_1[_i], a = _a[0], b = _a[1];
        // Check if reverse edge already exists
        var found = false;
        for (var i = 0; i < horizon.length; i++) {
            if (horizon[i][0].indexA === b.indexA && horizon[i][0].indexB === b.indexB &&
                horizon[i][1].indexA === a.indexA && horizon[i][1].indexB === a.indexB) {
                horizon.splice(i, 1);
                found = true;
                break;
            }
        }
        if (!found) {
            horizon.push([a, b]);
        }
    }
}
/** SAT for box-box collision */
function satBoxBox(halfA, rotA, posA, halfB, rotB, posB) {
    var axes = [];
    // Get world axes for both boxes
    var rotMatA = (0, vector3_js_1.mat3FromQuat)(rotA);
    var rotMatB = (0, vector3_js_1.mat3FromQuat)(rotB);
    // A's axes
    axes.push((0, vector3_js_1.mat3MulVec3)(rotMatA, { x: 1, y: 0, z: 0 }));
    axes.push((0, vector3_js_1.mat3MulVec3)(rotMatA, { x: 0, y: 1, z: 0 }));
    axes.push((0, vector3_js_1.mat3MulVec3)(rotMatA, { x: 0, y: 0, z: 1 }));
    // B's axes
    axes.push((0, vector3_js_1.mat3MulVec3)(rotMatB, { x: 1, y: 0, z: 0 }));
    axes.push((0, vector3_js_1.mat3MulVec3)(rotMatB, { x: 0, y: 1, z: 0 }));
    axes.push((0, vector3_js_1.mat3MulVec3)(rotMatB, { x: 0, y: 0, z: 1 }));
    // Cross products of edges (9 axes)
    for (var i = 0; i < 3; i++) {
        for (var j = 0; j < 3; j++) {
            var axisA = (0, vector3_js_1.mat3MulVec3)(rotMatA, i === 0 ? { x: 1, y: 0, z: 0 } : i === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 });
            var axisB = (0, vector3_js_1.mat3MulVec3)(rotMatB, j === 0 ? { x: 1, y: 0, z: 0 } : j === 1 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 });
            var crossProd = (0, vector3_js_1.cross)(axisA, axisB);
            var len = (0, vector3_js_1.length)(crossProd);
            if (len > 1e-6) {
                axes.push({ x: crossProd.x / len, y: crossProd.y / len, z: crossProd.z / len });
            }
        }
    }
    var centerDiff = (0, vector3_js_1.sub)(posB, posA);
    var minOverlap = Infinity;
    var bestAxis = { x: 0, y: 0, z: 0 };
    for (var _i = 0, axes_1 = axes; _i < axes_1.length; _i++) {
        var axis = axes_1[_i];
        var projA = projectBox(halfA, rotMatA, axis);
        var projB = projectBox(halfB, rotMatB, axis);
        var centerProj = (0, vector3_js_1.dot)(centerDiff, axis);
        var minA = -projA, maxA = projA;
        var minB = centerProj - projB, maxB = centerProj + projB;
        if (maxA < minB || maxB < minA) {
            return null; // Separating axis found
        }
        var overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
        if (overlap < minOverlap) {
            minOverlap = overlap;
            bestAxis = axis;
        }
    }
    // Ensure normal points from A to B
    if ((0, vector3_js_1.dot)(bestAxis, centerDiff) < 0) {
        bestAxis = { x: -bestAxis.x, y: -bestAxis.y, z: -bestAxis.z };
    }
    // Compute contact points (simplified - use face centers)
    var contactA = projectPointOnBox(posA, rotA, halfA, posB);
    var contactB = projectPointOnBox(posB, rotB, halfB, posA);
    return {
        colliding: true,
        normal: bestAxis,
        depth: minOverlap,
        pointA: contactA,
        pointB: contactB,
    };
}
/** Project box onto axis */
function projectBox(half, rot, axis) {
    var ax = Math.abs((0, vector3_js_1.dot)(axis, (0, vector3_js_1.mat3MulVec3)(rot, { x: 1, y: 0, z: 0 }))) * half.x;
    var ay = Math.abs((0, vector3_js_1.dot)(axis, (0, vector3_js_1.mat3MulVec3)(rot, { x: 0, y: 1, z: 0 }))) * half.y;
    var az = Math.abs((0, vector3_js_1.dot)(axis, (0, vector3_js_1.mat3MulVec3)(rot, { x: 0, y: 0, z: 1 }))) * half.z;
    return ax + ay + az;
}
/** Project point onto box surface */
function projectPointOnBox(boxPos, boxRot, half, point) {
    var local = rotateVec3((0, vector3_js_1.sub)(point, boxPos), { x: -boxRot.x, y: -boxRot.y, z: -boxRot.z, w: boxRot.w });
    var clamped = {
        x: Math.max(-half.x, Math.min(half.x, local.x)),
        y: Math.max(-half.y, Math.min(half.y, local.y)),
        z: Math.max(-half.z, Math.min(half.z, local.z)),
    };
    return (0, vector3_js_1.add)(boxPos, rotateVec3(clamped, boxRot));
}
/** Narrow phase collision detection */
function narrowPhase(colliderA, colliderB, transformA, transformB) {
    // Quick broad phase check
    if (!(0, collider_js_1.broadPhaseOverlap)(colliderA, colliderB))
        return null;
    // Dispatch based on collider types
    var typeA = colliderA.type;
    var typeB = colliderB.type;
    // Sphere-sphere
    if (typeA === 'sphere' && typeB === 'sphere') {
        return sphereSphere(colliderA, colliderB, transformA, transformB);
    }
    // Sphere-box / Box-sphere
    if ((typeA === 'sphere' && typeB === 'box') || (typeA === 'box' && typeB === 'sphere')) {
        var sphere = typeA === 'sphere' ? colliderA : colliderB;
        var box = typeA === 'box' ? colliderA : colliderB;
        var sphereTransform = typeA === 'sphere' ? transformA : transformB;
        var boxTransform = typeA === 'box' ? transformA : transformB;
        var result = sphereBox(sphere, box, sphereTransform, boxTransform);
        if (result && typeA === 'box') {
            // Swap contacts
            return __assign(__assign({}, result), { contacts: result.contacts.map(function (c) { return (__assign(__assign({}, c), { pointA: c.pointB, pointB: c.pointA, normal: { x: -c.normal.x, y: -c.normal.y, z: -c.normal.z } })); }) });
        }
        return result;
    }
    // Box-box (use SAT)
    if (typeA === 'box' && typeB === 'box') {
        return boxBox(colliderA, colliderB, transformA, transformB);
    }
    // Capsule-capsule / capsule-sphere / capsule-box (use GJK)
    if (typeA === 'capsule' || typeB === 'capsule' || typeA === 'convexHull' || typeB === 'convexHull') {
        return gjkCollision(colliderA, colliderB, transformA, transformB);
    }
    // Plane collisions
    if (typeA === 'plane' || typeB === 'plane') {
        return planeCollision(colliderA, colliderB, transformA, transformB);
    }
    // Default: GJK for convex shapes
    if (isConvex(typeA) && isConvex(typeB)) {
        return gjkCollision(colliderA, colliderB, transformA, transformB);
    }
    return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
}
/** Sphere-sphere collision */
function sphereSphere(a, b, ta, tb) {
    var centerA = ta.position;
    var centerB = tb.position;
    var dx = centerB.x - centerA.x;
    var dy = centerB.y - centerA.y;
    var dz = centerB.z - centerA.z;
    var distSq = dx * dx + dy * dy + dz * dz;
    var radiusSum = a.radius + b.radius;
    if (distSq >= radiusSum * radiusSum) {
        return { colliderA: a.id, colliderB: b.id, contacts: [], colliding: false };
    }
    var dist = Math.sqrt(distSq);
    var normal = dist > 0 ? { x: dx / dist, y: dy / dist, z: dz / dist } : { x: 1, y: 0, z: 0 };
    var depth = radiusSum - dist;
    var pointA = { x: centerA.x + normal.x * a.radius, y: centerA.y + normal.y * a.radius, z: centerA.z + normal.z * a.radius };
    var pointB = { x: centerB.x - normal.x * b.radius, y: centerB.y - normal.y * b.radius, z: centerB.z - normal.z * b.radius };
    return {
        colliderA: a.id,
        colliderB: b.id,
        contacts: [{
                pointA: pointA,
                pointB: pointB,
                normal: normal,
                depth: depth,
                featureId: 0,
            }],
        colliding: true,
    };
}
/** Sphere-box collision */
function sphereBox(sphere, box, sphereTransform, boxTransform) {
    // Transform sphere center to box local space
    var localSphere = rotateVec3((0, vector3_js_1.sub)(sphereTransform.position, boxTransform.position), { x: -boxTransform.rotation.x, y: -boxTransform.rotation.y, z: -boxTransform.rotation.z, w: boxTransform.rotation.w });
    // Clamp to box extents
    var closest = {
        x: Math.max(-box.halfExtents.x, Math.min(box.halfExtents.x, localSphere.x)),
        y: Math.max(-box.halfExtents.y, Math.min(box.halfExtents.y, localSphere.y)),
        z: Math.max(-box.halfExtents.z, Math.min(box.halfExtents.z, localSphere.z)),
    };
    // Check distance
    var dx = localSphere.x - closest.x;
    var dy = localSphere.y - closest.y;
    var dz = localSphere.z - closest.z;
    var distSq = dx * dx + dy * dy + dz * dz;
    if (distSq >= sphere.radius * sphere.radius) {
        return { colliderA: sphere.id, colliderB: box.id, contacts: [], colliding: false };
    }
    var dist = Math.sqrt(distSq);
    var normal;
    var depth;
    var pointA;
    var pointB;
    if (dist > 0) {
        var localNormal = { x: dx / dist, y: dy / dist, z: dz / dist };
        normal = rotateVec3(localNormal, boxTransform.rotation);
        depth = sphere.radius - dist;
        pointA = {
            x: sphereTransform.position.x - normal.x * sphere.radius,
            y: sphereTransform.position.y - normal.y * sphere.radius,
            z: sphereTransform.position.z - normal.z * sphere.radius,
        };
        pointB = (0, vector3_js_1.add)(boxTransform.position, rotateVec3(closest, boxTransform.rotation));
    }
    else {
        // Sphere center inside box - find closest face
        var absX = Math.abs(localSphere.x);
        var absY = Math.abs(localSphere.y);
        var absZ = Math.abs(localSphere.z);
        if (box.halfExtents.x - absX <= box.halfExtents.y - absY && box.halfExtents.x - absX <= box.halfExtents.z - absZ) {
            normal = rotateVec3({ x: localSphere.x > 0 ? 1 : -1, y: 0, z: 0 }, boxTransform.rotation);
            depth = sphere.radius + box.halfExtents.x - absX;
            pointB = (0, vector3_js_1.add)(boxTransform.position, rotateVec3({ x: localSphere.x > 0 ? box.halfExtents.x : -box.halfExtents.x, y: localSphere.y, z: localSphere.z }, boxTransform.rotation));
        }
        else if (box.halfExtents.y - absY <= box.halfExtents.z - absZ) {
            normal = rotateVec3({ x: 0, y: localSphere.y > 0 ? 1 : -1, z: 0 }, boxTransform.rotation);
            depth = sphere.radius + box.halfExtents.y - absY;
            pointB = (0, vector3_js_1.add)(boxTransform.position, rotateVec3({ x: localSphere.x, y: localSphere.y > 0 ? box.halfExtents.y : -box.halfExtents.y, z: localSphere.z }, boxTransform.rotation));
        }
        else {
            normal = rotateVec3({ x: 0, y: 0, z: localSphere.z > 0 ? 1 : -1 }, boxTransform.rotation);
            depth = sphere.radius + box.halfExtents.z - absZ;
            pointB = (0, vector3_js_1.add)(boxTransform.position, rotateVec3({ x: localSphere.x, y: localSphere.y, z: localSphere.z > 0 ? box.halfExtents.z : -box.halfExtents.z }, boxTransform.rotation));
        }
        pointA = {
            x: sphereTransform.position.x - normal.x * sphere.radius,
            y: sphereTransform.position.y - normal.y * sphere.radius,
            z: sphereTransform.position.z - normal.z * sphere.radius,
        };
    }
    return {
        colliderA: sphere.id,
        colliderB: box.id,
        contacts: [{ pointA: pointA, pointB: pointB, normal: normal, depth: depth, featureId: 0 }],
        colliding: true,
    };
}
/** Box-box collision using SAT */
function boxBox(a, b, ta, tb) {
    var result = satBoxBox(a.halfExtents, ta.rotation, ta.position, b.halfExtents, tb.rotation, tb.position);
    if (!result) {
        return { colliderA: a.id, colliderB: b.id, contacts: [], colliding: false };
    }
    return {
        colliderA: a.id,
        colliderB: b.id,
        contacts: [{
                pointA: result.pointA,
                pointB: result.pointB,
                normal: result.normal,
                depth: result.depth,
                featureId: 0,
            }],
        colliding: true,
    };
}
/** GJK-based collision for convex shapes */
function gjkCollision(colliderA, colliderB, transformA, transformB) {
    var shapeA = colliderToConvexShape(colliderA, transformA);
    var shapeB = colliderToConvexShape(colliderB, transformB);
    if (!shapeA || !shapeB) {
        return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
    }
    var simplex = gjk(shapeA, shapeB);
    if (!simplex) {
        return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
    }
    var epaResult = epa(shapeA, shapeB, simplex);
    if (!epaResult) {
        return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
    }
    return {
        colliderA: colliderA.id,
        colliderB: colliderB.id,
        contacts: [{
                pointA: epaResult.pointA,
                pointB: epaResult.pointB,
                normal: epaResult.normal,
                depth: epaResult.depth,
                featureId: 0,
            }],
        colliding: true,
    };
}
/** Convert collider to convex shape for GJK */
function colliderToConvexShape(collider, transform) {
    var worldTransform = {
        position: transform.position,
        rotation: transform.rotation,
    };
    switch (collider.type) {
        case 'sphere':
            return createSphereShape(collider.radius, transform.position);
        case 'box':
            return createBoxShape(collider.halfExtents, worldTransform);
        case 'capsule':
            return createCapsuleShape(collider.radius, collider.halfHeight, collider.axis, worldTransform);
        case 'convexHull':
            // Simplified - treat as box for now
            return createBoxShape({ x: 1, y: 1, z: 1 }, worldTransform);
        default:
            return null;
    }
}
/** Plane collision */
function planeCollision(colliderA, colliderB, transformA, transformB) {
    var plane = colliderA.type === 'plane' ? colliderA : colliderB;
    var other = colliderA.type === 'plane' ? colliderB : colliderA;
    var planeTransform = colliderA.type === 'plane' ? transformA : transformB;
    var otherTransform = colliderA.type === 'plane' ? transformB : transformA;
    // Transform plane to world
    var worldNormal = rotateVec3(plane.normal, planeTransform.rotation);
    var worldDistance = plane.distance + (0, vector3_js_1.dot)(worldNormal, planeTransform.position);
    // For simplicity, check other's center against plane
    var otherCenter = otherTransform.position;
    var dist = (0, vector3_js_1.dot)(worldNormal, otherCenter) - worldDistance;
    if (dist > getShapeRadius(other)) {
        return { colliderA: colliderA.id, colliderB: colliderB.id, contacts: [], colliding: false };
    }
    var normal = colliderA.type === 'plane' ? worldNormal : { x: -worldNormal.x, y: -worldNormal.y, z: -worldNormal.z };
    var depth = getShapeRadius(other) - dist;
    var pointA = { x: otherCenter.x - normal.x * getShapeRadius(other), y: otherCenter.y - normal.y * getShapeRadius(other), z: otherCenter.z - normal.z * getShapeRadius(other) };
    var pointB = { x: otherCenter.x + normal.x * dist, y: otherCenter.y + normal.y * dist, z: otherCenter.z + normal.z * dist };
    return {
        colliderA: colliderA.id,
        colliderB: colliderB.id,
        contacts: [{ pointA: pointA, pointB: pointB, normal: normal, depth: depth, featureId: 0 }],
        colliding: true,
    };
}
function getShapeRadius(collider) {
    switch (collider.type) {
        case 'sphere': return collider.radius;
        case 'box': return Math.sqrt(Math.pow(collider.halfExtents.x, 2) + Math.pow(collider.halfExtents.y, 2) + Math.pow(collider.halfExtents.z, 2));
        case 'capsule': return collider.radius + collider.halfHeight;
        default: return 1;
    }
}
function isConvex(type) {
    return ['sphere', 'box', 'capsule', 'convexHull'].includes(type);
}
/** Scale vector (utility) */
function scaleVec3(v, s) {
    return { x: v.x * s.x, y: v.y * s.y, z: v.z * s.z };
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
Object.defineProperty(exports, "distanceSq", { enumerable: true, get: function () { return vector3_js_2.distanceSq; } });
Object.defineProperty(exports, "mat3FromQuat", { enumerable: true, get: function () { return vector3_js_2.mat3FromQuat; } });
Object.defineProperty(exports, "mat3MulVec3", { enumerable: true, get: function () { return vector3_js_2.mat3MulVec3; } });
Object.defineProperty(exports, "rotateVec3", { enumerable: true, get: function () { return vector3_js_2.rotateVec3; } });

"use strict";
/**
 * Collider shapes for Omniverse Chronicles physics engine.
 * Sphere, Box, Capsule, Plane, Mesh collider with bounding volumes.
 * Immutable operations for deterministic simulation.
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
exports.mat4Inverse = exports.mat4MulVec3 = exports.mat4Mul = exports.mat4FromScale = exports.mat4FromRotation = exports.mat4FromTranslation = exports.mat4Identity = exports.IDENTITY_QUAT = exports.BACK = exports.FORWARD = exports.RIGHT = exports.LEFT = exports.DOWN = exports.UP = exports.ZERO = exports.equalsQuat = exports.equals = exports.clampLength = exports.negate = exports.toEuler = exports.fromEuler = exports.fromAxisAngle = exports.mulVec3 = exports.scaleVec3 = exports.rotateVec3 = exports.mulQuat = exports.normalizeQuat = exports.slerp = exports.lerp = exports.distanceSq = exports.distance = exports.normalize = exports.lengthSq = exports.length = exports.cross = exports.dot = exports.div = exports.mul = exports.scale = exports.sub = exports.add = exports.set = exports.copyQuat = exports.copy = exports.quat = exports.vec3 = exports.DEFAULT_MATERIAL = void 0;
exports.createSphereCollider = createSphereCollider;
exports.createBoxCollider = createBoxCollider;
exports.createCapsuleCollider = createCapsuleCollider;
exports.createPlaneCollider = createPlaneCollider;
exports.createConvexHullCollider = createConvexHullCollider;
exports.createTriangleMeshCollider = createTriangleMeshCollider;
exports.createHeightfieldCollider = createHeightfieldCollider;
exports.updateColliderBounds = updateColliderBounds;
exports.broadPhaseOverlap = broadPhaseOverlap;
exports.aabbOverlap = aabbOverlap;
exports.raycastBounds = raycastBounds;
exports.raycastAABB = raycastAABB;
exports.getColliderVolume = getColliderVolume;
exports.computeMassFromCollider = computeMassFromCollider;
var vector3_js_1 = require("./vector3.js");
/** Default physics material */
exports.DEFAULT_MATERIAL = {
    staticFriction: 0.6,
    dynamicFriction: 0.4,
    restitution: 0,
    rollingFriction: 0,
    density: 1000,
};
/** Create a transform */
function createTransform(position, rotation, scale) {
    if (position === void 0) { position = { x: 0, y: 0, z: 0 }; }
    if (rotation === void 0) { rotation = { x: 0, y: 0, z: 0, w: 1 }; }
    if (scale === void 0) { scale = { x: 1, y: 1, z: 1 }; }
    return { position: __assign({}, position), rotation: __assign({}, rotation), scale: __assign({}, scale) };
}
/** Create a sphere collider */
function createSphereCollider(entityId, radius, localTransform, options) {
    var _a, _b, _c;
    if (localTransform === void 0) { localTransform = createTransform(); }
    if (options === void 0) { options = {}; }
    var id = "collider_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    var material = __assign(__assign({}, exports.DEFAULT_MATERIAL), options.material);
    var bounds = computeSphereBounds(localTransform, radius);
    var aabb = sphereToAABB(bounds);
    return {
        id: id,
        entityId: entityId,
        type: 'sphere',
        localTransform: __assign({}, localTransform),
        radius: radius,
        worldBounds: bounds,
        worldAABB: aabb,
        layers: (_a = options.layers) !== null && _a !== void 0 ? _a : 0xFFFFFFFF,
        mask: (_b = options.mask) !== null && _b !== void 0 ? _b : 0xFFFFFFFF,
        isTrigger: (_c = options.isTrigger) !== null && _c !== void 0 ? _c : false,
        material: material,
        dirty: false,
    };
}
/** Create a box collider */
function createBoxCollider(entityId, halfExtents, localTransform, options) {
    var _a, _b, _c;
    if (localTransform === void 0) { localTransform = createTransform(); }
    if (options === void 0) { options = {}; }
    var id = "collider_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    var material = __assign(__assign({}, exports.DEFAULT_MATERIAL), options.material);
    var bounds = computeBoxBounds(localTransform, halfExtents);
    var aabb = boundsToAABB(bounds);
    return {
        id: id,
        entityId: entityId,
        type: 'box',
        localTransform: __assign({}, localTransform),
        halfExtents: __assign({}, halfExtents),
        worldBounds: bounds,
        worldAABB: aabb,
        layers: (_a = options.layers) !== null && _a !== void 0 ? _a : 0xFFFFFFFF,
        mask: (_b = options.mask) !== null && _b !== void 0 ? _b : 0xFFFFFFFF,
        isTrigger: (_c = options.isTrigger) !== null && _c !== void 0 ? _c : false,
        material: material,
        dirty: false,
    };
}
/** Create a capsule collider */
function createCapsuleCollider(entityId, radius, halfHeight, axis, localTransform, options) {
    var _a, _b, _c;
    if (axis === void 0) { axis = 1; }
    if (localTransform === void 0) { localTransform = createTransform(); }
    if (options === void 0) { options = {}; }
    var id = "collider_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    var material = __assign(__assign({}, exports.DEFAULT_MATERIAL), options.material);
    var bounds = computeCapsuleBounds(localTransform, radius, halfHeight, axis);
    var aabb = boundsToAABB(bounds);
    return {
        id: id,
        entityId: entityId,
        type: 'capsule',
        localTransform: __assign({}, localTransform),
        radius: radius,
        halfHeight: halfHeight,
        axis: axis,
        worldBounds: bounds,
        worldAABB: aabb,
        layers: (_a = options.layers) !== null && _a !== void 0 ? _a : 0xFFFFFFFF,
        mask: (_b = options.mask) !== null && _b !== void 0 ? _b : 0xFFFFFFFF,
        isTrigger: (_c = options.isTrigger) !== null && _c !== void 0 ? _c : false,
        material: material,
        dirty: false,
    };
}
/** Create a plane collider */
function createPlaneCollider(entityId, normal, distance, localTransform, options) {
    var _a, _b, _c;
    if (localTransform === void 0) { localTransform = createTransform(); }
    if (options === void 0) { options = {}; }
    var id = "collider_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    var material = __assign(__assign({}, exports.DEFAULT_MATERIAL), options.material);
    // Plane bounds are infinite, use large sphere for broad phase
    var bounds = { center: localTransform.position, radius: 1e6 };
    var aabb = {
        min: { x: -1e6, y: -1e6, z: -1e6 },
        max: { x: 1e6, y: 1e6, z: 1e6 },
    };
    return {
        id: id,
        entityId: entityId,
        type: 'plane',
        localTransform: __assign({}, localTransform),
        normal: (0, vector3_js_1.normalize)(normal),
        distance: distance,
        worldBounds: bounds,
        worldAABB: aabb,
        layers: (_a = options.layers) !== null && _a !== void 0 ? _a : 0xFFFFFFFF,
        mask: (_b = options.mask) !== null && _b !== void 0 ? _b : 0xFFFFFFFF,
        isTrigger: (_c = options.isTrigger) !== null && _c !== void 0 ? _c : false,
        material: material,
        dirty: false,
    };
}
/** Create a convex hull collider */
function createConvexHullCollider(entityId, vertices, localTransform, options) {
    var _a, _b, _c;
    if (localTransform === void 0) { localTransform = createTransform(); }
    if (options === void 0) { options = {}; }
    var id = "collider_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    var material = __assign(__assign({}, exports.DEFAULT_MATERIAL), options.material);
    // Compute faces using quickhull (simplified - in production use proper convex hull)
    var _d = computeConvexHull(vertices), faces = _d.faces, edges = _d.edges;
    var bounds = computeConvexBounds(localTransform, vertices);
    var aabb = boundsToAABB(bounds);
    return {
        id: id,
        entityId: entityId,
        type: 'convexHull',
        localTransform: __assign({}, localTransform),
        vertices: vertices.map(function (v) { return (__assign({}, v)); }),
        faces: faces,
        edges: edges,
        worldBounds: bounds,
        worldAABB: aabb,
        layers: (_a = options.layers) !== null && _a !== void 0 ? _a : 0xFFFFFFFF,
        mask: (_b = options.mask) !== null && _b !== void 0 ? _b : 0xFFFFFFFF,
        isTrigger: (_c = options.isTrigger) !== null && _c !== void 0 ? _c : false,
        material: material,
        dirty: false,
    };
}
/** Create a triangle mesh collider */
function createTriangleMeshCollider(entityId, vertices, indices, localTransform, options) {
    var _a, _b, _c;
    if (localTransform === void 0) { localTransform = createTransform(); }
    if (options === void 0) { options = {}; }
    var id = "collider_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    var material = __assign(__assign({}, exports.DEFAULT_MATERIAL), options.material);
    var bvh = buildBVH(vertices, indices);
    var bounds = computeMeshBounds(localTransform, vertices);
    var aabb = boundsToAABB(bounds);
    return {
        id: id,
        entityId: entityId,
        type: 'triangleMesh',
        localTransform: __assign({}, localTransform),
        vertices: vertices.map(function (v) { return (__assign({}, v)); }),
        indices: __spreadArray([], indices, true),
        bvh: bvh,
        worldBounds: bounds,
        worldAABB: aabb,
        layers: (_a = options.layers) !== null && _a !== void 0 ? _a : 0xFFFFFFFF,
        mask: (_b = options.mask) !== null && _b !== void 0 ? _b : 0xFFFFFFFF,
        isTrigger: (_c = options.isTrigger) !== null && _c !== void 0 ? _c : false,
        material: material,
        dirty: false,
    };
}
/** Create a heightfield collider */
function createHeightfieldCollider(entityId, heights, width, depth, scale, localTransform, options) {
    var _a, _b, _c;
    if (scale === void 0) { scale = { x: 1, y: 1, z: 1 }; }
    if (localTransform === void 0) { localTransform = createTransform(); }
    if (options === void 0) { options = {}; }
    var id = "collider_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    var material = __assign(__assign({}, exports.DEFAULT_MATERIAL), options.material);
    var minHeight = Infinity, maxHeight = -Infinity;
    for (var _i = 0, heights_1 = heights; _i < heights_1.length; _i++) {
        var h = heights_1[_i];
        minHeight = Math.min(minHeight, h);
        maxHeight = Math.max(maxHeight, h);
    }
    var bvh = buildHeightfieldBVH(heights, width, depth, scale);
    var bounds = computeHeightfieldBounds(localTransform, heights, width, depth, scale, minHeight, maxHeight);
    var aabb = boundsToAABB(bounds);
    return {
        id: id,
        entityId: entityId,
        type: 'heightfield',
        localTransform: __assign({}, localTransform),
        heights: __spreadArray([], heights, true),
        width: width,
        depth: depth,
        minHeight: minHeight,
        maxHeight: maxHeight,
        scale: __assign({}, scale),
        bvh: bvh,
        worldBounds: bounds,
        worldAABB: aabb,
        layers: (_a = options.layers) !== null && _a !== void 0 ? _a : 0xFFFFFFFF,
        mask: (_b = options.mask) !== null && _b !== void 0 ? _b : 0xFFFFFFFF,
        isTrigger: (_c = options.isTrigger) !== null && _c !== void 0 ? _c : false,
        material: material,
        dirty: false,
    };
}
/** Update collider world bounds from entity transform */
function updateColliderBounds(collider, entityTransform) {
    if (!collider.dirty)
        return collider;
    var bounds;
    var aabb;
    switch (collider.type) {
        case 'sphere':
            bounds = computeSphereBounds(entityTransform, collider.radius);
            aabb = sphereToAABB(bounds);
            break;
        case 'box':
            bounds = computeBoxBounds(entityTransform, collider.halfExtents);
            aabb = boundsToAABB(bounds);
            break;
        case 'capsule':
            bounds = computeCapsuleBounds(entityTransform, collider.radius, collider.halfHeight, collider.axis);
            aabb = boundsToAABB(bounds);
            break;
        case 'plane':
            bounds = { center: entityTransform.position, radius: 1e6 };
            aabb = { min: { x: -1e6, y: -1e6, z: -1e6 }, max: { x: 1e6, y: 1e6, z: 1e6 } };
            break;
        case 'convexHull':
            bounds = computeConvexBounds(entityTransform, collider.vertices);
            aabb = boundsToAABB(bounds);
            break;
        case 'triangleMesh':
            bounds = computeMeshBounds(entityTransform, collider.vertices);
            aabb = boundsToAABB(bounds);
            break;
        case 'heightfield':
            bounds = computeHeightfieldBounds(entityTransform, collider.heights, collider.width, collider.depth, collider.scale, collider.minHeight, collider.maxHeight);
            aabb = boundsToAABB(bounds);
            break;
    }
    return __assign(__assign({}, collider), { worldBounds: bounds, worldAABB: aabb, dirty: false });
}
/** Combine local and entity transform */
function combineTransforms(entity, local) {
    // world = entity * local
    var pos = (0, vector3_js_1.add)((0, vector3_js_1.rotateVec3)((0, vector3_js_1.scaleVec3)(local.position, entity.scale), entity.rotation), entity.position);
    var rot = (0, vector3_js_1.mulQuat)(entity.rotation, local.rotation);
    var scale = (0, vector3_js_1.mulVec3)(entity.scale, local.scale);
    return { position: pos, rotation: rot, scale: scale };
}
/** Compute world bounds for sphere */
function computeSphereBounds(transform, radius) {
    var scaledRadius = radius * Math.max(transform.scale.x, transform.scale.y, transform.scale.z);
    return { center: __assign({}, transform.position), radius: scaledRadius };
}
/** Compute world bounds for box */
function computeBoxBounds(transform, halfExtents) {
    var scaledExtents = {
        x: halfExtents.x * transform.scale.x,
        y: halfExtents.y * transform.scale.y,
        z: halfExtents.z * transform.scale.z,
    };
    var maxExtent = Math.max(scaledExtents.x, scaledExtents.y, scaledExtents.z);
    var radius = Math.sqrt(Math.pow(scaledExtents.x, 2) + Math.pow(scaledExtents.y, 2) + Math.pow(scaledExtents.z, 2));
    return { center: __assign({}, transform.position), radius: radius };
}
/** Compute world bounds for capsule */
function computeCapsuleBounds(transform, radius, halfHeight, axis) {
    var scaledRadius = radius * Math.max(axis === 0 ? transform.scale.y : transform.scale.x, axis === 1 ? transform.scale.z : transform.scale.y, axis === 2 ? transform.scale.x : transform.scale.z);
    var scaledHeight = halfHeight * (axis === 0 ? transform.scale.x : axis === 1 ? transform.scale.y : transform.scale.z);
    var radius2 = scaledRadius + scaledHeight;
    return { center: __assign({}, transform.position), radius: radius2 };
}
/** Compute world bounds for convex hull */
function computeConvexBounds(transform, vertices) {
    var maxDistSq = 0;
    for (var _i = 0, vertices_1 = vertices; _i < vertices_1.length; _i++) {
        var v = vertices_1[_i];
        var worldV = transformPoint(transform, v);
        var dx = worldV.x - transform.position.x;
        var dy = worldV.y - transform.position.y;
        var dz = worldV.z - transform.position.z;
        var distSq = dx * dx + dy * dy + dz * dz;
        maxDistSq = Math.max(maxDistSq, distSq);
    }
    return { center: __assign({}, transform.position), radius: Math.sqrt(maxDistSq) };
}
/** Compute world bounds for triangle mesh */
function computeMeshBounds(transform, vertices) {
    return computeConvexBounds(transform, vertices);
}
/** Compute world bounds for heightfield */
function computeHeightfieldBounds(transform, heights, width, depth, scale, minHeight, maxHeight) {
    var halfWidth = (width - 1) * scale.x * 0.5;
    var halfDepth = (depth - 1) * scale.z * 0.5;
    var halfHeight = (maxHeight - minHeight) * scale.y * 0.5;
    var radius = Math.sqrt(Math.pow(halfWidth, 2) + Math.pow(halfHeight, 2) + Math.pow(halfDepth, 2));
    var centerY = transform.position.y + (minHeight + maxHeight) * 0.5 * scale.y;
    return {
        center: { x: transform.position.x, y: centerY, z: transform.position.z },
        radius: radius,
    };
}
/** Convert bounding sphere to AABB */
function sphereToAABB(sphere) {
    return {
        min: { x: sphere.center.x - sphere.radius, y: sphere.center.y - sphere.radius, z: sphere.center.z - sphere.radius },
        max: { x: sphere.center.x + sphere.radius, y: sphere.center.y + sphere.radius, z: sphere.center.z + sphere.radius },
    };
}
/** Convert bounding sphere to AABB */
function boundsToAABB(sphere) {
    return sphereToAABB(sphere);
}
/** Transform point by transform */
function transformPoint(t, p) {
    var scaled = { x: p.x * t.scale.x, y: p.y * t.scale.y, z: p.z * t.scale.z };
    var rotated = (0, vector3_js_1.rotateVec3)(scaled, t.rotation);
    return { x: rotated.x + t.position.x, y: rotated.y + t.position.y, z: rotated.z + t.position.z };
}
/** Build BVH for triangle mesh */
function buildBVH(vertices, indices) {
    var triangleAABBs = [];
    var triCount = indices.length / 3;
    for (var i = 0; i < triCount; i++) {
        var i0 = indices[i * 3];
        var i1 = indices[i * 3 + 1];
        var i2 = indices[i * 3 + 2];
        var v0 = vertices[i0];
        var v1 = vertices[i1];
        var v2 = vertices[i2];
        triangleAABBs.push({
            min: { x: Math.min(v0.x, v1.x, v2.x), y: Math.min(v0.y, v1.y, v2.y), z: Math.min(v0.z, v1.z, v2.z) },
            max: { x: Math.max(v0.x, v1.x, v2.x), y: Math.max(v0.y, v1.y, v2.y), z: Math.max(v0.z, v1.z, v2.z) },
        });
    }
    return buildBVHRecursive(triangleAABBs, indices, 0, triCount);
}
function buildBVHRecursive(aabbs, indices, start, count) {
    // Compute bounds of all triangles in this range
    var minX = Infinity, minY = Infinity, minZ = Infinity;
    var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (var i = start; i < start + count; i++) {
        var aabb = aabbs[i];
        minX = Math.min(minX, aabb.min.x);
        minY = Math.min(minY, aabb.min.y);
        minZ = Math.min(minZ, aabb.min.z);
        maxX = Math.max(maxX, aabb.max.x);
        maxY = Math.max(maxY, aabb.max.y);
        maxZ = Math.max(maxZ, aabb.max.z);
    }
    var nodeAABB = { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } };
    if (count <= 4) {
        // Leaf node
        var tris = [];
        for (var i = start; i < start + count; i++) {
            tris.push(i * 3, i * 3 + 1, i * 3 + 2);
        }
        return { aabb: nodeAABB, left: null, right: null, triangles: tris };
    }
    // Split along longest axis
    var dx = maxX - minX;
    var dy = maxY - minY;
    var dz = maxZ - minZ;
    var axis = 0;
    if (dy > dx && dy > dz)
        axis = 1;
    else if (dz > dx && dz > dy)
        axis = 2;
    // Sort and split
    var mid = start + Math.floor(count / 2);
    // Simplified: just split by index (in production, sort by centroid)
    var left = buildBVHRecursive(aabbs, indices, start, mid - start);
    var right = buildBVHRecursive(aabbs, indices, mid, start + count - mid);
    return { aabb: nodeAABB, left: left, right: right, triangles: undefined };
}
/** Build BVH for heightfield */
function buildHeightfieldBVH(heights, width, depth, scale) {
    // Simplified: create grid-based BVH
    var cellSize = 16; // vertices per cell
    var cellsX = Math.ceil((width - 1) / cellSize);
    var cellsZ = Math.ceil((depth - 1) / cellSize);
    var nodes = [];
    for (var cz = 0; cz < cellsZ; cz++) {
        for (var cx = 0; cx < cellsX; cx++) {
            var x0 = cx * cellSize;
            var x1 = Math.min(x0 + cellSize, width - 1);
            var z0 = cz * cellSize;
            var z1 = Math.min(z0 + cellSize, depth - 1);
            var minX = Infinity, minY = Infinity, minZ = Infinity;
            var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
            var tris = [];
            for (var z = z0; z < z1; z++) {
                for (var x = x0; x < x1; x++) {
                    var h00 = heights[z * width + x] * scale.y;
                    var h10 = heights[z * width + x + 1] * scale.y;
                    var h01 = heights[(z + 1) * width + x] * scale.y;
                    var h11 = heights[(z + 1) * width + x + 1] * scale.y;
                    var px0 = x * scale.x;
                    var px1 = (x + 1) * scale.x;
                    var pz0 = z * scale.z;
                    var pz1 = (z + 1) * scale.z;
                    // Two triangles per quad
                    tris.push(
                    // Tri 1
                    x, y, z, x + 1, y, z, x, y, z + 1, 
                    // Tri 2
                    x + 1, y, z, x + 1, y, z + 1, x, y, z + 1);
                    minX = Math.min(minX, px0);
                    maxX = Math.max(maxX, px1);
                    minZ = Math.min(minZ, pz0);
                    maxZ = Math.max(maxZ, pz1);
                    minY = Math.min(minY, h00, h10, h01, h11);
                    maxY = Math.max(maxY, h00, h10, h01, h11);
                }
            }
            nodes.push({
                aabb: { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } },
                left: null,
                right: null,
                triangles: tris,
            });
        }
    }
    // Build tree from leaf nodes
    return buildBVHFromLeaves(nodes);
}
function buildBVHFromLeaves(leaves) {
    if (leaves.length === 1)
        return leaves[0];
    var mid = Math.floor(leaves.length / 2);
    var left = buildBVHFromLeaves(leaves.slice(0, mid));
    var right = buildBVHFromLeaves(leaves.slice(mid));
    var minX = Math.min(left.aabb.min.x, right.aabb.min.x);
    var minY = Math.min(left.aabb.min.y, right.aabb.min.y);
    var minZ = Math.min(left.aabb.min.z, right.aabb.min.z);
    var maxX = Math.max(left.aabb.max.x, right.aabb.max.x);
    var maxY = Math.max(left.aabb.max.y, right.aabb.max.y);
    var maxZ = Math.max(left.aabb.max.z, right.aabb.max.z);
    return { aabb: { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } }, left: left, right: right };
}
/** Simplified convex hull computation (gift wrapping for small sets) */
function computeConvexHull(vertices) {
    // Placeholder: return simple faces for a box-like hull
    // In production, use quickhull or similar
    if (vertices.length < 4)
        return { faces: [], edges: [] };
    // For now, assume roughly box-shaped and return 6 faces
    // This is a stub - real implementation needs proper 3D convex hull
    return {
        faces: [
            [1, 0, 0, 0], [-1, 0, 0, 0],
            [0, 1, 0, 0], [0, -1, 0, 0],
            [0, 0, 1, 0], [0, 0, -1, 0],
        ],
        edges: [],
    };
}
/** Check if two colliders' broad phase bounds overlap */
function broadPhaseOverlap(a, b) {
    // Sphere-sphere test
    var dx = a.worldBounds.center.x - b.worldBounds.center.x;
    var dy = a.worldBounds.center.y - b.worldBounds.center.y;
    var dz = a.worldBounds.center.z - b.worldBounds.center.z;
    var distSq = dx * dx + dy * dy + dz * dz;
    var radiusSum = a.worldBounds.radius + b.worldBounds.radius;
    if (distSq > radiusSum * radiusSum)
        return false;
    // AABB test
    return aabbOverlap(a.worldAABB, b.worldAABB);
}
/** AABB overlap test */
function aabbOverlap(a, b) {
    return a.min.x <= b.max.x && a.max.x >= b.min.x &&
        a.min.y <= b.max.y && a.max.y >= b.min.y &&
        a.min.z <= b.max.z && a.max.z >= b.min.z;
}
/** Raycast against collider bounds */
function raycastBounds(rayOrigin, rayDir, bounds) {
    var oc = { x: rayOrigin.x - bounds.center.x, y: rayOrigin.y - bounds.center.y, z: rayOrigin.z - bounds.center.z };
    var b = (0, vector3_js_1.dot)(oc, rayDir);
    var c = (0, vector3_js_1.dot)(oc, oc) - bounds.radius * bounds.radius;
    var disc = b * b - c;
    if (disc < 0)
        return null;
    var t = -b - Math.sqrt(disc);
    return t >= 0 ? t : null;
}
/** Raycast against AABB */
function raycastAABB(rayOrigin, rayDir, aabb) {
    var _a;
    var tmin = -Infinity;
    var tmax = Infinity;
    for (var i = 0; i < 3; i++) {
        var invDir = 1 / (i === 0 ? rayDir.x : i === 1 ? rayDir.y : rayDir.z);
        var origin_1 = i === 0 ? rayOrigin.x : i === 1 ? rayOrigin.y : rayOrigin.z;
        var min = i === 0 ? aabb.min.x : i === 1 ? aabb.min.y : aabb.min.z;
        var max = i === 0 ? aabb.max.x : i === 1 ? aabb.max.y : aabb.max.z;
        var t1 = (min - origin_1) * invDir;
        var t2 = (max - origin_1) * invDir;
        if (t1 > t2)
            _a = [t2, t1], t1 = _a[0], t2 = _a[1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax)
            return null;
    }
    return tmax >= 0 ? Math.max(tmin, 0) : null;
}
/** Get collider volume (for mass computation) */
function getColliderVolume(collider) {
    switch (collider.type) {
        case 'sphere':
            return (4 / 3) * Math.PI * Math.pow(collider.radius, 3);
        case 'box':
            return 8 * collider.halfExtents.x * collider.halfExtents.y * collider.halfExtents.z;
        case 'capsule': {
            var r = collider.radius;
            var h = collider.halfHeight * 2;
            return Math.PI * r * r * h + (4 / 3) * Math.PI * r * r * r;
        }
        case 'convexHull':
        case 'triangleMesh':
        case 'heightfield':
            return 0; // Cannot compute easily
        case 'plane':
            return Infinity;
    }
}
/** Compute mass from collider and density */
function computeMassFromCollider(collider) {
    var volume = getColliderVolume(collider);
    return volume * collider.material.density;
}
/** Re-export vector math */
var vector3_js_2 = require("./vector3.js");
Object.defineProperty(exports, "vec3", { enumerable: true, get: function () { return vector3_js_2.vec3; } });
Object.defineProperty(exports, "quat", { enumerable: true, get: function () { return vector3_js_2.quat; } });
Object.defineProperty(exports, "copy", { enumerable: true, get: function () { return vector3_js_2.copy; } });
Object.defineProperty(exports, "copyQuat", { enumerable: true, get: function () { return vector3_js_2.copyQuat; } });
Object.defineProperty(exports, "set", { enumerable: true, get: function () { return vector3_js_2.set; } });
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
Object.defineProperty(exports, "scaleVec3", { enumerable: true, get: function () { return vector3_js_2.scaleVec3; } });
Object.defineProperty(exports, "mulVec3", { enumerable: true, get: function () { return vector3_js_2.mulVec3; } });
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
Object.defineProperty(exports, "mat4Identity", { enumerable: true, get: function () { return vector3_js_2.mat4Identity; } });
Object.defineProperty(exports, "mat4FromTranslation", { enumerable: true, get: function () { return vector3_js_2.mat4FromTranslation; } });
Object.defineProperty(exports, "mat4FromRotation", { enumerable: true, get: function () { return vector3_js_2.mat4FromRotation; } });
Object.defineProperty(exports, "mat4FromScale", { enumerable: true, get: function () { return vector3_js_2.mat4FromScale; } });
Object.defineProperty(exports, "mat4Mul", { enumerable: true, get: function () { return vector3_js_2.mat4Mul; } });
Object.defineProperty(exports, "mat4MulVec3", { enumerable: true, get: function () { return vector3_js_2.mat4MulVec3; } });
Object.defineProperty(exports, "mat4Inverse", { enumerable: true, get: function () { return vector3_js_2.mat4Inverse; } });

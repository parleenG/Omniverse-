"use strict";
/**
 * 3D Vector math for Omniverse Chronicles physics engine.
 * Deterministic, immutable operations for fixed-timestep simulation.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.IDENTITY_QUAT = exports.BACK = exports.FORWARD = exports.RIGHT = exports.LEFT = exports.DOWN = exports.UP = exports.ZERO = exports.SCRATCH_QUAT = exports.SCRATCH = void 0;
exports.vec3 = vec3;
exports.quat = quat;
exports.copy = copy;
exports.copyQuat = copyQuat;
exports.set = set;
exports.add = add;
exports.sub = sub;
exports.scale = scale;
exports.mul = mul;
exports.mulVec3 = mulVec3;
exports.scaleVec3 = scaleVec3;
exports.div = div;
exports.dot = dot;
exports.cross = cross;
exports.length = length;
exports.lengthSq = lengthSq;
exports.normalize = normalize;
exports.distance = distance;
exports.distanceSq = distanceSq;
exports.lerp = lerp;
exports.slerp = slerp;
exports.normalizeQuat = normalizeQuat;
exports.mulQuat = mulQuat;
exports.rotateVec3 = rotateVec3;
exports.fromAxisAngle = fromAxisAngle;
exports.fromEuler = fromEuler;
exports.toEuler = toEuler;
exports.negate = negate;
exports.clampLength = clampLength;
exports.equals = equals;
exports.equalsQuat = equalsQuat;
exports.mat3Identity = mat3Identity;
exports.mat3FromQuat = mat3FromQuat;
exports.mat3Mul = mat3Mul;
exports.mat3MulVec3 = mat3MulVec3;
exports.mat3Transpose = mat3Transpose;
exports.mat3Inverse = mat3Inverse;
exports.mat4Identity = mat4Identity;
exports.mat4FromTranslation = mat4FromTranslation;
exports.mat4FromRotation = mat4FromRotation;
exports.mat4FromScale = mat4FromScale;
exports.mat4Mul = mat4Mul;
exports.mat4MulVec3 = mat4MulVec3;
exports.mat4Inverse = mat4Inverse;
/** Pre-allocated scratch vectors to avoid GC pressure in hot paths */
exports.SCRATCH = { x: 0, y: 0, z: 0 };
exports.SCRATCH_QUAT = { x: 0, y: 0, z: 0, w: 1 };
/** Create a new Vec3 */
function vec3(x, y, z) {
    if (x === void 0) { x = 0; }
    if (y === void 0) { y = 0; }
    if (z === void 0) { z = 0; }
    return { x: x, y: y, z: z };
}
/** Create a new Quat (identity by default) */
function quat(x, y, z, w) {
    if (x === void 0) { x = 0; }
    if (y === void 0) { y = 0; }
    if (z === void 0) { z = 0; }
    if (w === void 0) { w = 1; }
    return { x: x, y: y, z: z, w: w };
}
/** Copy a vector (immutable) */
function copy(v) {
    return { x: v.x, y: v.y, z: v.z };
}
/** Copy a quaternion (immutable) */
function copyQuat(q) {
    return { x: q.x, y: q.y, z: q.z, w: q.w };
}
/** Set vector components (immutable) */
function set(out, x, y, z) {
    return { x: x, y: y, z: z };
}
/** Add two vectors (immutable) */
function add(a, b) {
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
/** Subtract b from a (immutable) */
function sub(a, b) {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
/** Scale vector by scalar (immutable) */
function scale(v, s) {
    return { x: v.x * s, y: v.y * s, z: v.z * s };
}
/** Multiply vectors component-wise (immutable) */
function mul(a, b) {
    return { x: a.x * b.x, y: a.y * b.y, z: a.z * b.z };
}
function mulVec3(a, b) {
    return { x: a.x * b.x, y: a.y * b.y, z: a.z * b.z };
}
function scaleVec3(v, s) {
    return { x: v.x * s.x, y: v.y * s.y, z: v.z * s.z };
}
/** Divide vectors component-wise (immutable) */
function div(a, b) {
    return { x: a.x / b.x, y: a.y / b.y, z: a.z / b.z };
}
/** Dot product */
function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}
/** Cross product (immutable) */
function cross(a, b) {
    return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x,
    };
}
/** Vector length */
function length(v) {
    return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}
/** Squared length (avoids sqrt) */
function lengthSq(v) {
    return v.x * v.x + v.y * v.y + v.z * v.z;
}
/** Normalize vector (immutable) */
function normalize(v) {
    var len = length(v);
    if (len === 0)
        return { x: 0, y: 0, z: 0 };
    var inv = 1 / len;
    return { x: v.x * inv, y: v.y * inv, z: v.z * inv };
}
/** Distance between two points */
function distance(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    var dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy);
}
/** Squared distance */
function distanceSq(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    var dz = a.z - b.z;
    return dx * dx + dy * dy + dz * dz;
}
/** Linear interpolation (immutable) */
function lerp(a, b, t) {
    return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
    };
}
/** Spherical linear interpolation for quaternions (immutable) */
function slerp(a, b, t) {
    var cosTheta = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
    var q1 = copyQuat(b);
    if (cosTheta < 0) {
        q1 = { x: -b.x, y: -b.y, z: -b.z, w: -b.w };
        cosTheta = -cosTheta;
    }
    if (cosTheta > 0.9995) {
        return normalizeQuat(lerpQuat(a, q1, t));
    }
    var theta = Math.acos(cosTheta);
    var sinTheta = Math.sin(theta);
    var w1 = Math.sin((1 - t) * theta) / sinTheta;
    var w2 = Math.sin(t * theta) / sinTheta;
    return {
        x: a.x * w1 + q1.x * w2,
        y: a.y * w1 + q1.y * w2,
        z: a.z * w1 + q1.z * w2,
        w: a.w * w1 + q1.w * w2,
    };
}
/** Lerp for quaternions (used in slerp fallback) */
function lerpQuat(a, b, t) {
    return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
        w: a.w + (b.w - a.w) * t,
    };
}
/** Normalize quaternion (immutable) */
function normalizeQuat(q) {
    var len = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
    if (len === 0)
        return { x: 0, y: 0, z: 0, w: 1 };
    var inv = 1 / len;
    return { x: q.x * inv, y: q.y * inv, z: q.z * inv, w: q.w * inv };
}
/** Multiply quaternions (immutable) - rotation composition: b * a */
function mulQuat(a, b) {
    return {
        x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
        w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    };
}
/** Rotate vector by quaternion (immutable) */
function rotateVec3(v, q) {
    var qx = q.x * 2;
    var qy = q.y * 2;
    var qz = q.z * 2;
    var qxx = q.x * qx;
    var qyy = q.y * qy;
    var qzz = q.z * qz;
    var qxy = q.x * qy;
    var qxz = q.x * qz;
    var qyz = q.y * qz;
    var qwx = q.w * qx;
    var qwy = q.w * qy;
    var qwz = q.w * qz;
    return {
        x: v.x * (1 - qyy - qzz) + v.y * (qxy - qwz) + v.z * (qxz + qwy),
        y: v.x * (qxy + qwz) + v.y * (1 - qxx - qzz) + v.z * (qyz - qwx),
        z: v.x * (qxz - qwy) + v.y * (qyz + qwx) + v.z * (1 - qxx - qyy),
    };
}
/** Create quaternion from axis-angle (immutable) */
function fromAxisAngle(axis, angle) {
    var half = angle * 0.5;
    var s = Math.sin(half);
    var n = normalize(axis);
    return {
        x: n.x * s,
        y: n.y * s,
        z: n.z * s,
        w: Math.cos(half),
    };
}
/** Create quaternion from Euler angles (YXZ order, radians) (immutable) */
function fromEuler(x, y, z) {
    var cx = Math.cos(x * 0.5);
    var sx = Math.sin(x * 0.5);
    var cy = Math.cos(y * 0.5);
    var sy = Math.sin(y * 0.5);
    var cz = Math.cos(z * 0.5);
    var sz = Math.sin(z * 0.5);
    return {
        x: sx * cy * cz + cx * sy * sz,
        y: cx * sy * cz - sx * cy * sz,
        z: cx * cy * sz + sx * sy * cz,
        w: cx * cy * cz - sx * sy * sz,
    };
}
/** Get Euler angles from quaternion (YXZ order) */
function toEuler(q) {
    var sinr = 2 * (q.w * q.x + q.y * q.z);
    var cosr = 1 - 2 * (q.x * q.x + q.y * q.y);
    var x = Math.atan2(sinr, cosr);
    var sinp = 2 * (q.w * q.y - q.z * q.x);
    var y = Math.abs(sinp) >= 1 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);
    var siny = 2 * (q.w * q.z + q.x * q.y);
    var cosy = 1 - 2 * (q.y * q.y + q.z * q.z);
    var z = Math.atan2(siny, cosy);
    return { x: x, y: y, z: z };
}
/** Negate vector (immutable) */
function negate(v) {
    return { x: -v.x, y: -v.y, z: -v.z };
}
/** Clamp vector length (immutable) */
function clampLength(v, min, max) {
    var lenSq = lengthSq(v);
    if (lenSq === 0)
        return { x: 0, y: 0, z: 0 };
    var len = Math.sqrt(lenSq);
    if (len < min)
        return scale(normalize(v), min);
    if (len > max)
        return scale(normalize(v), max);
    return copy(v);
}
/** Check if vectors are approximately equal */
function equals(a, b, epsilon) {
    if (epsilon === void 0) { epsilon = 1e-6; }
    return Math.abs(a.x - b.x) < epsilon &&
        Math.abs(a.y - b.y) < epsilon &&
        Math.abs(a.z - b.z) < epsilon;
}
/** Check if quaternions are approximately equal */
function equalsQuat(a, b, epsilon) {
    if (epsilon === void 0) { epsilon = 1e-6; }
    return Math.abs(a.x - b.x) < epsilon &&
        Math.abs(a.y - b.y) < epsilon &&
        Math.abs(a.z - b.z) < epsilon &&
        Math.abs(a.w - b.w) < epsilon;
}
/** Zero vector */
exports.ZERO = { x: 0, y: 0, z: 0 };
/** Unit vectors */
exports.UP = { x: 0, y: 1, z: 0 };
exports.DOWN = { x: 0, y: -1, z: 0 };
exports.LEFT = { x: -1, y: 0, z: 0 };
exports.RIGHT = { x: 1, y: 0, z: 0 };
exports.FORWARD = { x: 0, y: 0, z: -1 };
exports.BACK = { x: 0, y: 0, z: 1 };
/** Identity quaternion */
exports.IDENTITY_QUAT = { x: 0, y: 0, z: 0, w: 1 };
/** 3x3 Matrix operations for inertia tensors */
function mat3Identity() {
    return {
        m: [1, 0, 0, 0, 1, 0, 0, 0, 1]
    };
}
function mat3FromQuat(q) {
    var x2 = q.x * 2;
    var y2 = q.y * 2;
    var z2 = q.z * 2;
    var xx = q.x * x2;
    var xy = q.x * y2;
    var xz = q.x * z2;
    var yy = q.y * y2;
    var yz = q.y * z2;
    var zz = q.z * z2;
    var wx = q.w * x2;
    var wy = q.w * y2;
    var wz = q.w * z2;
    return {
        m: [
            1 - yy - zz, xy + wz, xz - wy,
            xy - wz, 1 - xx - zz, yz + wx,
            xz + wy, yz - wx, 1 - xx - yy
        ]
    };
}
function mat3Mul(a, b) {
    var am = a.m, bm = b.m;
    return {
        m: [
            am[0] * bm[0] + am[1] * bm[3] + am[2] * bm[6],
            am[0] * bm[1] + am[1] * bm[4] + am[2] * bm[7],
            am[0] * bm[2] + am[1] * bm[5] + am[2] * bm[8],
            am[3] * bm[0] + am[4] * bm[3] + am[5] * bm[6],
            am[3] * bm[1] + am[4] * bm[4] + am[5] * bm[7],
            am[3] * bm[2] + am[4] * bm[5] + am[5] * bm[8],
            am[6] * bm[0] + am[7] * bm[3] + am[8] * bm[6],
            am[6] * bm[1] + am[7] * bm[4] + am[8] * bm[7],
            am[6] * bm[2] + am[7] * bm[5] + am[8] * bm[8]
        ]
    };
}
function mat3MulVec3(m, v) {
    var mm = m.m;
    return {
        x: mm[0] * v.x + mm[1] * v.y + mm[2] * v.z,
        y: mm[3] * v.x + mm[4] * v.y + mm[5] * v.z,
        z: mm[6] * v.x + mm[7] * v.y + mm[8] * v.z
    };
}
function mat3Transpose(m) {
    var mm = m.m;
    return {
        m: [mm[0], mm[3], mm[6], mm[1], mm[4], mm[7], mm[2], mm[5], mm[8]]
    };
}
function mat3Inverse(m) {
    var mm = m.m;
    var a = mm[0], b = mm[1], c = mm[2];
    var d = mm[3], e = mm[4], f = mm[5];
    var g = mm[6], h = mm[7], i = mm[8];
    var det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (Math.abs(det) < 1e-10)
        return mat3Identity();
    var invDet = 1 / det;
    return {
        m: [
            (e * i - f * h) * invDet,
            (c * h - b * i) * invDet,
            (b * f - c * e) * invDet,
            (f * g - d * i) * invDet,
            (a * i - c * g) * invDet,
            (c * d - a * f) * invDet,
            (d * h - e * g) * invDet,
            (b * g - a * h) * invDet,
            (a * e - b * d) * invDet
        ]
    };
}
/** 4x4 Matrix operations for transforms */
function mat4Identity() {
    return { m: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) };
}
function mat4FromTranslation(t) {
    return { m: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t.x, t.y, t.z, 1]) };
}
function mat4FromRotation(q) {
    var x2 = q.x * 2, y2 = q.y * 2, z2 = q.z * 2;
    var xx = q.x * x2, xy = q.x * y2, xz = q.x * z2;
    var yy = q.y * y2, yz = q.y * z2, zz = q.z * z2;
    var wx = q.w * x2, wy = q.w * y2, wz = q.w * z2;
    return { m: new Float32Array([
            1 - yy - zz, xy + wz, xz - wy, 0,
            xy - wz, 1 - xx - zz, yz + wx, 0,
            xz + wy, yz - wx, 1 - xx - yy, 0,
            0, 0, 0, 1
        ]) };
}
function mat4FromScale(s) {
    return { m: new Float32Array([s.x, 0, 0, 0, 0, s.y, 0, 0, 0, 0, s.z, 0, 0, 0, 0, 1]) };
}
function mat4Mul(a, b) {
    var am = a.m, bm = b.m, out = new Float32Array(16);
    for (var i = 0; i < 4; i++) {
        for (var j = 0; j < 4; j++) {
            var sum = 0;
            for (var k = 0; k < 4; k++) {
                sum += am[i * 4 + k] * bm[k * 4 + j];
            }
            out[i * 4 + j] = sum;
        }
    }
    return { m: out };
}
function mat4MulVec3(m, v) {
    var mm = m.m;
    var w = mm[3] * v.x + mm[7] * v.y + mm[11] * v.z + mm[15];
    return {
        x: (mm[0] * v.x + mm[4] * v.y + mm[8] * v.z + mm[12]) / w,
        y: (mm[1] * v.x + mm[5] * v.y + mm[9] * v.z + mm[13]) / w,
        z: (mm[2] * v.x + mm[6] * v.y + mm[10] * v.z + mm[14]) / w
    };
}
function mat4Inverse(m) {
    var mm = m.m, out = new Float32Array(16);
    var a00 = mm[0], a01 = mm[1], a02 = mm[2], a03 = mm[3];
    var a10 = mm[4], a11 = mm[5], a12 = mm[6], a13 = mm[7];
    var a20 = mm[8], a21 = mm[9], a22 = mm[10], a23 = mm[11];
    var a30 = mm[12], a31 = mm[13], a32 = mm[14], a33 = mm[15];
    var b00 = a00 * a11 - a01 * a10;
    var b01 = a00 * a12 - a02 * a10;
    var b02 = a00 * a13 - a03 * a10;
    var b03 = a01 * a12 - a02 * a11;
    var b04 = a01 * a13 - a03 * a11;
    var b05 = a02 * a13 - a03 * a12;
    var b06 = a20 * a31 - a21 * a30;
    var b07 = a20 * a32 - a22 * a30;
    var b08 = a20 * a33 - a23 * a30;
    var b09 = a21 * a32 - a22 * a31;
    var b10 = a21 * a33 - a23 * a31;
    var b11 = a22 * a33 - a23 * a32;
    var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det)
        return mat4Identity();
    var invDet = 1 / det;
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * invDet;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * invDet;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * invDet;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * invDet;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * invDet;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * invDet;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * invDet;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * invDet;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * invDet;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * invDet;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * invDet;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * invDet;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * invDet;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * invDet;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * invDet;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * invDet;
    return { m: out };
}

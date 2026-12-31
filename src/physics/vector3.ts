/**
 * 3D Vector math for Omniverse Chronicles physics engine.
 * Deterministic, immutable operations for fixed-timestep simulation.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface Mat3 {
  m: [number, number, number, number, number, number, number, number, number];
}

export interface Mat4 {
  m: Float32Array;
}

/** Pre-allocated scratch vectors to avoid GC pressure in hot paths */
export const SCRATCH: Vec3 = { x: 0, y: 0, z: 0 };
export const SCRATCH_QUAT: Quat = { x: 0, y: 0, z: 0, w: 1 };

/** Create a new Vec3 */
export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

/** Create a new Quat (identity by default) */
export function quat(x = 0, y = 0, z = 0, w = 1): Quat {
  return { x, y, z, w };
}

/** Copy a vector (immutable) */
export function copy(v: Vec3): Vec3 {
  return { x: v.x, y: v.y, z: v.z };
}

/** Copy a quaternion (immutable) */
export function copyQuat(q: Quat): Quat {
  return { x: q.x, y: q.y, z: q.z, w: q.w };
}

/** Set vector components (immutable) */
export function set(out: Vec3, x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

/** Add two vectors (immutable) */
export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

/** Subtract b from a (immutable) */
export function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

/** Scale vector by scalar (immutable) */
export function scale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

/** Multiply vectors component-wise (immutable) */
export function mul(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x * b.x, y: a.y * b.y, z: a.z * b.z };
}

export function mulVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x * b.x, y: a.y * b.y, z: a.z * b.z };
}

export function scaleVec3(v: Vec3, s: Vec3): Vec3 {
  return { x: v.x * s.x, y: v.y * s.y, z: v.z * s.z };
}

/** Divide vectors component-wise (immutable) */
export function div(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x / b.x, y: a.y / b.y, z: a.z / b.z };
}

/** Dot product */
export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Cross product (immutable) */
export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/** Vector length */
export function length(v: Vec3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

/** Squared length (avoids sqrt) */
export function lengthSq(v: Vec3): number {
  return v.x * v.x + v.y * v.y + v.z * v.z;
}

/** Normalize vector (immutable) */
export function normalize(v: Vec3): Vec3 {
  const len = length(v);
  if (len === 0) return { x: 0, y: 0, z: 0 };
  const inv = 1 / len;
  return { x: v.x * inv, y: v.y * inv, z: v.z * inv };
}

/** Distance between two points */
export function distance(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Squared distance */
export function distanceSq(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

/** Linear interpolation (immutable) */
export function lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

/** Spherical linear interpolation for quaternions (immutable) */
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let cosTheta = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  let q1 = copyQuat(b);

  if (cosTheta < 0) {
    q1 = { x: -b.x, y: -b.y, z: -b.z, w: -b.w };
    cosTheta = -cosTheta;
  }

  if (cosTheta > 0.9995) {
    return normalizeQuat(lerpQuat(a, q1, t));
  }

  const theta = Math.acos(cosTheta);
  const sinTheta = Math.sin(theta);
  const w1 = Math.sin((1 - t) * theta) / sinTheta;
  const w2 = Math.sin(t * theta) / sinTheta;

  return {
    x: a.x * w1 + q1.x * w2,
    y: a.y * w1 + q1.y * w2,
    z: a.z * w1 + q1.z * w2,
    w: a.w * w1 + q1.w * w2,
  };
}

/** Lerp for quaternions (used in slerp fallback) */
function lerpQuat(a: Quat, b: Quat, t: number): Quat {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    w: a.w + (b.w - a.w) * t,
  };
}

/** Normalize quaternion (immutable) */
export function normalizeQuat(q: Quat): Quat {
  const len = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
  if (len === 0) return { x: 0, y: 0, z: 0, w: 1 };
  const inv = 1 / len;
  return { x: q.x * inv, y: q.y * inv, z: q.z * inv, w: q.w * inv };
}

/** Multiply quaternions (immutable) - rotation composition: b * a */
export function mulQuat(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/** Rotate vector by quaternion (immutable) */
export function rotateVec3(v: Vec3, q: Quat): Vec3 {
  const qx = q.x * 2;
  const qy = q.y * 2;
  const qz = q.z * 2;
  const qxx = q.x * qx;
  const qyy = q.y * qy;
  const qzz = q.z * qz;
  const qxy = q.x * qy;
  const qxz = q.x * qz;
  const qyz = q.y * qz;
  const qwx = q.w * qx;
  const qwy = q.w * qy;
  const qwz = q.w * qz;

  return {
    x: v.x * (1 - qyy - qzz) + v.y * (qxy - qwz) + v.z * (qxz + qwy),
    y: v.x * (qxy + qwz) + v.y * (1 - qxx - qzz) + v.z * (qyz - qwx),
    z: v.x * (qxz - qwy) + v.y * (qyz + qwx) + v.z * (1 - qxx - qyy),
  };
}

/** Create quaternion from axis-angle (immutable) */
export function fromAxisAngle(axis: Vec3, angle: number): Quat {
  const half = angle * 0.5;
  const s = Math.sin(half);
  const n = normalize(axis);
  return {
    x: n.x * s,
    y: n.y * s,
    z: n.z * s,
    w: Math.cos(half),
  };
}

/** Create quaternion from Euler angles (YXZ order, radians) (immutable) */
export function fromEuler(x: number, y: number, z: number): Quat {
  const cx = Math.cos(x * 0.5);
  const sx = Math.sin(x * 0.5);
  const cy = Math.cos(y * 0.5);
  const sy = Math.sin(y * 0.5);
  const cz = Math.cos(z * 0.5);
  const sz = Math.sin(z * 0.5);

  return {
    x: sx * cy * cz + cx * sy * sz,
    y: cx * sy * cz - sx * cy * sz,
    z: cx * cy * sz + sx * sy * cz,
    w: cx * cy * cz - sx * sy * sz,
  };
}

/** Get Euler angles from quaternion (YXZ order) */
export function toEuler(q: Quat): Vec3 {
  const sinr = 2 * (q.w * q.x + q.y * q.z);
  const cosr = 1 - 2 * (q.x * q.x + q.y * q.y);
  const x = Math.atan2(sinr, cosr);

  const sinp = 2 * (q.w * q.y - q.z * q.x);
  const y = Math.abs(sinp) >= 1 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);

  const siny = 2 * (q.w * q.z + q.x * q.y);
  const cosy = 1 - 2 * (q.y * q.y + q.z * q.z);
  const z = Math.atan2(siny, cosy);

  return { x, y, z };
}

/** Negate vector (immutable) */
export function negate(v: Vec3): Vec3 {
  return { x: -v.x, y: -v.y, z: -v.z };
}

/** Clamp vector length (immutable) */
export function clampLength(v: Vec3, min: number, max: number): Vec3 {
  const lenSq = lengthSq(v);
  if (lenSq === 0) return { x: 0, y: 0, z: 0 };
  const len = Math.sqrt(lenSq);
  if (len < min) return scale(normalize(v), min);
  if (len > max) return scale(normalize(v), max);
  return copy(v);
}

/** Check if vectors are approximately equal */
export function equals(a: Vec3, b: Vec3, epsilon = 1e-6): boolean {
  return Math.abs(a.x - b.x) < epsilon &&
         Math.abs(a.y - b.y) < epsilon &&
         Math.abs(a.z - b.z) < epsilon;
}

/** Check if quaternions are approximately equal */
export function equalsQuat(a: Quat, b: Quat, epsilon = 1e-6): boolean {
  return Math.abs(a.x - b.x) < epsilon &&
         Math.abs(a.y - b.y) < epsilon &&
         Math.abs(a.z - b.z) < epsilon &&
         Math.abs(a.w - b.w) < epsilon;
}

/** Zero vector */
export const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

/** Unit vectors */
export const UP: Vec3 = { x: 0, y: 1, z: 0 };
export const DOWN: Vec3 = { x: 0, y: -1, z: 0 };
export const LEFT: Vec3 = { x: -1, y: 0, z: 0 };
export const RIGHT: Vec3 = { x: 1, y: 0, z: 0 };
export const FORWARD: Vec3 = { x: 0, y: 0, z: -1 };
export const BACK: Vec3 = { x: 0, y: 0, z: 1 };

/** Identity quaternion */
export const IDENTITY_QUAT: Quat = { x: 0, y: 0, z: 0, w: 1 };

/** 3x3 Matrix operations for inertia tensors */
export function mat3Identity(): Mat3 {
  return {
    m: [1, 0, 0, 0, 1, 0, 0, 0, 1]
  };
}

export function mat3FromQuat(q: Quat): Mat3 {
  const x2 = q.x * 2;
  const y2 = q.y * 2;
  const z2 = q.z * 2;
  const xx = q.x * x2;
  const xy = q.x * y2;
  const xz = q.x * z2;
  const yy = q.y * y2;
  const yz = q.y * z2;
  const zz = q.z * z2;
  const wx = q.w * x2;
  const wy = q.w * y2;
  const wz = q.w * z2;

  return {
    m: [
      1 - yy - zz, xy + wz, xz - wy,
      xy - wz, 1 - xx - zz, yz + wx,
      xz + wy, yz - wx, 1 - xx - yy
    ]
  };
}

export function mat3Mul(a: Mat3, b: Mat3): Mat3 {
  const am = a.m, bm = b.m;
  return {
    m: [
      am[0]*bm[0] + am[1]*bm[3] + am[2]*bm[6],
      am[0]*bm[1] + am[1]*bm[4] + am[2]*bm[7],
      am[0]*bm[2] + am[1]*bm[5] + am[2]*bm[8],
      am[3]*bm[0] + am[4]*bm[3] + am[5]*bm[6],
      am[3]*bm[1] + am[4]*bm[4] + am[5]*bm[7],
      am[3]*bm[2] + am[4]*bm[5] + am[5]*bm[8],
      am[6]*bm[0] + am[7]*bm[3] + am[8]*bm[6],
      am[6]*bm[1] + am[7]*bm[4] + am[8]*bm[7],
      am[6]*bm[2] + am[7]*bm[5] + am[8]*bm[8]
    ]
  };
}

export function mat3MulVec3(m: Mat3, v: Vec3): Vec3 {
  const mm = m.m;
  return {
    x: mm[0]*v.x + mm[1]*v.y + mm[2]*v.z,
    y: mm[3]*v.x + mm[4]*v.y + mm[5]*v.z,
    z: mm[6]*v.x + mm[7]*v.y + mm[8]*v.z
  };
}

export function mat3Transpose(m: Mat3): Mat3 {
  const mm = m.m;
  return {
    m: [mm[0], mm[3], mm[6], mm[1], mm[4], mm[7], mm[2], mm[5], mm[8]]
  };
}

export function mat3Inverse(m: Mat3): Mat3 {
  const mm = m.m;
  const a = mm[0], b = mm[1], c = mm[2];
  const d = mm[3], e = mm[4], f = mm[5];
  const g = mm[6], h = mm[7], i = mm[8];

  const det = a*(e*i - f*h) - b*(d*i - f*g) + c*(d*h - e*g);
  if (Math.abs(det) < 1e-10) return mat3Identity();

  const invDet = 1 / det;
  return {
    m: [
      (e*i - f*h) * invDet,
      (c*h - b*i) * invDet,
      (b*f - c*e) * invDet,
      (f*g - d*i) * invDet,
      (a*i - c*g) * invDet,
      (c*d - a*f) * invDet,
      (d*h - e*g) * invDet,
      (b*g - a*h) * invDet,
      (a*e - b*d) * invDet
    ]
  };
}

/** 4x4 Matrix operations for transforms */
export function mat4Identity(): Mat4 {
  return { m: new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]) };
}

export function mat4FromTranslation(t: Vec3): Mat4 {
  return { m: new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, t.x,t.y,t.z,1]) };
}

export function mat4FromRotation(q: Quat): Mat4 {
  const x2 = q.x * 2, y2 = q.y * 2, z2 = q.z * 2;
  const xx = q.x * x2, xy = q.x * y2, xz = q.x * z2;
  const yy = q.y * y2, yz = q.y * z2, zz = q.z * z2;
  const wx = q.w * x2, wy = q.w * y2, wz = q.w * z2;

  return { m: new Float32Array([
    1 - yy - zz, xy + wz, xz - wy, 0,
    xy - wz, 1 - xx - zz, yz + wx, 0,
    xz + wy, yz - wx, 1 - xx - yy, 0,
    0, 0, 0, 1
  ])};
}

export function mat4FromScale(s: Vec3): Mat4 {
  return { m: new Float32Array([s.x,0,0,0, 0,s.y,0,0, 0,0,s.z,0, 0,0,0,1]) };
}

export function mat4Mul(a: Mat4, b: Mat4): Mat4 {
  const am = a.m, bm = b.m, out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += am[i * 4 + k] * bm[k * 4 + j];
      }
      out[i * 4 + j] = sum;
    }
  }
  return { m: out };
}

export function mat4MulVec3(m: Mat4, v: Vec3): Vec3 {
  const mm = m.m;
  const w = mm[3] * v.x + mm[7] * v.y + mm[11] * v.z + mm[15];
  return {
    x: (mm[0] * v.x + mm[4] * v.y + mm[8] * v.z + mm[12]) / w,
    y: (mm[1] * v.x + mm[5] * v.y + mm[9] * v.z + mm[13]) / w,
    z: (mm[2] * v.x + mm[6] * v.y + mm[10] * v.z + mm[14]) / w
  };
}

export function mat4Inverse(m: Mat4): Mat4 {
  const mm = m.m, out = new Float32Array(16);
  const a00 = mm[0], a01 = mm[1], a02 = mm[2], a03 = mm[3];
  const a10 = mm[4], a11 = mm[5], a12 = mm[6], a13 = mm[7];
  const a20 = mm[8], a21 = mm[9], a22 = mm[10], a23 = mm[11];
  const a30 = mm[12], a31 = mm[13], a32 = mm[14], a33 = mm[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return mat4Identity();
  const invDet = 1 / det;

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
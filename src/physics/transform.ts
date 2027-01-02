/**
 * 3D Transform for Omniverse Chronicles physics engine.
 * Handles position, rotation, scale with local/world space conversions.
 * Immutable operations for deterministic simulation.
 */

import { Vec3, Quat, Mat4, mat4Identity, mat4FromTranslation, mat4FromRotation, mat4FromScale, mat4Mul, mat4MulVec3, mat4Inverse, rotateVec3, mulQuat, sub, normalize, cross, add, scale, lerp, slerp, equals as equalsVec3, equalsQuat } from './vector3.js';

export interface Transform {
  position: Vec3;
  rotation: Quat;
  scale: Vec3;
  /** Cached world matrix (dirty when local transform changes) */
  worldMatrix: Mat4;
  /** Cached inverse world matrix */
  inverseWorldMatrix: Mat4;
  /** Whether world matrix needs recomputation */
  dirty: boolean;
  /** Parent transform for hierarchy */
  parent?: Transform | null;
}

/** Create a new transform (identity) */
export function createTransform(): Transform {
  return {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
    worldMatrix: mat4Identity(),
    inverseWorldMatrix: mat4Identity(),
    dirty: true,
    parent: null,
  };
}

/** Create transform from position, rotation, scale */
export function fromComponents(position: Vec3, rotation: Quat, scale: Vec3): Transform {
  return {
    position: { ...position },
    rotation: { ...rotation },
    scale: { ...scale },
    worldMatrix: mat4Identity(),
    inverseWorldMatrix: mat4Identity(),
    dirty: true,
    parent: null,
  };
}

/** Set position (immutable) */
export function setPosition(t: Transform, position: Vec3): Transform {
  return {
    ...t,
    position: { ...position },
    dirty: true,
  };
}

/** Set rotation (immutable) */
export function setRotation(t: Transform, rotation: Quat): Transform {
  return {
    ...t,
    rotation: { ...rotation },
    dirty: true,
  };
}

/** Set scale (immutable) */
export function setScale(t: Transform, scale: Vec3): Transform {
  return {
    ...t,
    scale: { ...scale },
    dirty: true,
  };
}

/** Set parent (immutable) */
export function setParent(t: Transform, parent: Transform | null): Transform {
  return {
    ...t,
    parent,
    dirty: true,
  };
}

/** Translate in local space (immutable) */
export function translateLocal(t: Transform, offset: Vec3): Transform {
  const rotated = rotateVec3(offset, t.rotation);
  return {
    ...t,
    position: {
      x: t.position.x + rotated.x,
      y: t.position.y + rotated.y,
      z: t.position.z + rotated.z,
    },
    dirty: true,
  };
}

/** Translate in world space (immutable) */
export function translateWorld(t: Transform, offset: Vec3): Transform {
  return {
    ...t,
    position: {
      x: t.position.x + offset.x,
      y: t.position.y + offset.y,
      z: t.position.z + offset.z,
    },
    dirty: true,
  };
}

/** Rotate in local space (immutable) */
export function rotateLocal(t: Transform, rotation: Quat): Transform {
  return {
    ...t,
    rotation: mulQuat(t.rotation, rotation),
    dirty: true,
  };
}

/** Rotate in world space (immutable) */
export function rotateWorld(t: Transform, rotation: Quat): Transform {
  return {
    ...t,
    rotation: mulQuat(rotation, t.rotation),
    dirty: true,
  };
}

/** Scale uniformly (immutable) */
export function scaleUniform(t: Transform, factor: number): Transform {
  return {
    ...t,
    scale: {
      x: t.scale.x * factor,
      y: t.scale.y * factor,
      z: t.scale.z * factor,
    },
    dirty: true,
  };
}

/** Scale non-uniformly (immutable) */
export function scaleNonUniform(t: Transform, scale: Vec3): Transform {
  return {
    ...t,
    scale: {
      x: t.scale.x * scale.x,
      y: t.scale.y * scale.y,
      z: t.scale.z * scale.z,
    },
    dirty: true,
  };
}

/** Get world position (computes from parent hierarchy) */
export function getWorldPosition(t: Transform): Vec3 {
  if (!t.parent) return { ...t.position };
  const parentWorld = getWorldMatrix(t.parent);
  return mat4MulVec3(parentWorld, t.position);
}

/** Get world rotation */
export function getWorldRotation(t: Transform): Quat {
  if (!t.parent) return { ...t.rotation };
  const parentWorldRot = getWorldRotation(t.parent);
  return mulQuat(parentWorldRot, t.rotation);
}

/** Get world scale */
export function getWorldScale(t: Transform): Vec3 {
  if (!t.parent) return { ...t.scale };
  const parentWorldScale = getWorldScale(t.parent);
  return {
    x: t.scale.x * parentWorldScale.x,
    y: t.scale.y * parentWorldScale.y,
    z: t.scale.z * parentWorldScale.z,
  };
}

/** Get local-to-world matrix */
export function getWorldMatrix(t: Transform): Mat4 {
  if (!t.dirty && !t.parent) return t.worldMatrix;

  // Build local matrix
  const translation = mat4FromTranslation(t.position);
  const rotation = mat4FromRotation(t.rotation);
  const scale = mat4FromScale(t.scale);

  let local = mat4Mul(rotation, scale);
  local = mat4Mul(translation, local);

  if (t.parent) {
    const parentWorld = getWorldMatrix(t.parent);
    const world = mat4Mul(parentWorld, local);
    return world;
  }

  return local;
}

/** Get world-to-local matrix */
export function getInverseWorldMatrix(t: Transform): Mat4 {
  if (!t.dirty) return t.inverseWorldMatrix;
  const world = getWorldMatrix(t);
  return mat4Inverse(world);
}

/** Transform point from local to world space */
export function transformPoint(t: Transform, point: Vec3): Vec3 {
  const world = getWorldMatrix(t);
  return mat4MulVec3(world, point);
}

/** Transform vector from local to world space (no translation) */
export function transformVector(t: Transform, vector: Vec3): Vec3 {
  const world = getWorldMatrix(t);
  const rotated = mat4MulVec3(world, vector);
  const origin = mat4MulVec3(world, { x: 0, y: 0, z: 0 });
  return {
    x: rotated.x - origin.x,
    y: rotated.y - origin.y,
    z: rotated.z - origin.z,
  };
}

/** Transform point from world to local space */
export function inverseTransformPoint(t: Transform, point: Vec3): Vec3 {
  const invWorld = getInverseWorldMatrix(t);
  return mat4MulVec3(invWorld, point);
}

/** Transform vector from world to local space */
export function inverseTransformVector(t: Transform, vector: Vec3): Vec3 {
  const invWorld = getInverseWorldMatrix(t);
  const rotated = mat4MulVec3(invWorld, vector);
  const origin = mat4MulVec3(invWorld, { x: 0, y: 0, z: 0 });
  return {
    x: rotated.x - origin.x,
    y: rotated.y - origin.y,
    z: rotated.z - origin.z,
  };
}

/** Look at target in world space */
export function lookAt(t: Transform, target: Vec3, up: Vec3 = { x: 0, y: 1, z: 0 }): Transform {
  const worldPos = getWorldPosition(t);
  const forward = normalize(sub(target, worldPos));
  const right = normalize(cross(up, forward));
  const newUp = cross(forward, right);

  const rotation = fromRotationMatrix({
    m: new Float32Array([
      right.x, right.y, right.z, 0,
      newUp.x, newUp.y, newUp.z, 0,
      forward.x, forward.y, forward.z, 0,
      0, 0, 0, 1
    ])
  });

  return setRotation(t, rotation);
}

/** Create quaternion from rotation matrix (3x3 upper-left of 4x4) */
function fromRotationMatrix(m: Mat4): Quat {
  const mm = m.m;
  const trace = mm[0] + mm[5] + mm[10];
  let x, y, z, w;

  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    w = 0.25 / s;
    x = (mm[9] - mm[6]) * s;
    y = (mm[2] - mm[8]) * s;
    z = (mm[4] - mm[1]) * s;
  } else if (mm[0] > mm[5] && mm[0] > mm[10]) {
    const s = 2.0 * Math.sqrt(1.0 + mm[0] - mm[5] - mm[10]);
    w = (mm[9] - mm[6]) / s;
    x = 0.25 * s;
    y = (mm[1] + mm[4]) / s;
    z = (mm[2] + mm[8]) / s;
  } else if (mm[5] > mm[10]) {
    const s = 2.0 * Math.sqrt(1.0 + mm[5] - mm[0] - mm[10]);
    w = (mm[2] - mm[8]) / s;
    x = (mm[1] + mm[4]) / s;
    y = 0.25 * s;
    z = (mm[6] + mm[9]) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + mm[10] - mm[0] - mm[5]);
    w = (mm[4] - mm[1]) / s;
    x = (mm[2] + mm[8]) / s;
    y = (mm[6] + mm[9]) / s;
    z = 0.25 * s;
  }

  return { x, y, z, w };
}

/** Interpolate between two transforms */
export function lerpTransform(a: Transform, b: Transform, t: number): Transform {
  return {
    position: lerp(a.position, b.position, t),
    rotation: slerp(a.rotation, b.rotation, t),
    scale: lerp(a.scale, b.scale, t),
    worldMatrix: mat4Identity(),
    inverseWorldMatrix: mat4Identity(),
    dirty: true,
    parent: null,
  };
}

/** Decompose world matrix into position, rotation, scale */
export function decompose(matrix: Mat4): { position: Vec3; rotation: Quat; scale: Vec3 } {
  const mm = matrix.m;

  // Extract translation
  const position = { x: mm[12], y: mm[13], z: mm[14] };

  // Extract scale
  const scaleX = Math.sqrt(mm[0]*mm[0] + mm[1]*mm[1] + mm[2]*mm[2]);
  const scaleY = Math.sqrt(mm[4]*mm[4] + mm[5]*mm[5] + mm[6]*mm[6]);
  const scaleZ = Math.sqrt(mm[8]*mm[8] + mm[9]*mm[9] + mm[10]*mm[10]);
  const scale = { x: scaleX, y: scaleY, z: scaleZ };

  // Extract rotation (remove scale from matrix)
  const invScaleX = scaleX !== 0 ? 1 / scaleX : 0;
  const invScaleY = scaleY !== 0 ? 1 / scaleY : 0;
  const invScaleZ = scaleZ !== 0 ? 1 / scaleZ : 0;

  const rotation = fromRotationMatrix({
    m: new Float32Array([
      mm[0] * invScaleX, mm[1] * invScaleX, mm[2] * invScaleX, 0,
      mm[4] * invScaleY, mm[5] * invScaleY, mm[6] * invScaleY, 0,
      mm[8] * invScaleZ, mm[9] * invScaleZ, mm[10] * invScaleZ, 0,
      0, 0, 0, 1
    ])
  });

  return { position, rotation, scale };
}

/** Check if two transforms are approximately equal */
export function equals(a: Transform, b: Transform, epsilon = 1e-6): boolean {
  return equalsVec3(a.position, b.position, epsilon) &&
         equalsQuat(a.rotation, b.rotation, epsilon) &&
         equalsVec3(a.scale, b.scale, epsilon);
}

// Re-export vector math for convenience
export {
  Vec3, Quat, Mat4,
  vec3, quat, copy, copyQuat, set, add, sub, scale, mul, div,
  dot, cross, length, lengthSq, normalize, distance, distanceSq,
  lerp, slerp, normalizeQuat, mulQuat, rotateVec3,
  fromAxisAngle, fromEuler, toEuler, negate, clampLength,
  equals as equalsVec3, equalsQuat,
  ZERO, UP, DOWN, LEFT, RIGHT, FORWARD, BACK, IDENTITY_QUAT
} from './vector3.js';
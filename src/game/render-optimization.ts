import * as THREE from 'three';

/**
 * Opts renderable objects into Three.js view-frustum culling.
 * This affects draw submission only: it never changes simulation, collision,
 * resource collection, mission timers, or object visibility state.
 */
export function enableFrustumCulling(root: THREE.Object3D): number {
  let renderables = 0;
  root.traverse(object => {
    const renderable = object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line;
    if (!renderable) return;
    object.frustumCulled = true;
    const geometry = (object as THREE.Mesh).geometry;
    if (geometry && !geometry.boundingSphere) geometry.computeBoundingSphere();
    renderables++;
  });
  return renderables;
}

/** Keep frequently repeated scene objects batched where their geometry/material is shared. */
export function markInstancedRenderables(root: THREE.Object3D): number {
  let instances = 0;
  root.traverse(object => {
    if (object instanceof THREE.InstancedMesh) {
      object.frustumCulled = true;
      if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
      instances++;
    }
  });
  return instances;
}

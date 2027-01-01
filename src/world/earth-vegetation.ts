import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { EarthQualityProfile } from './earth-quality.ts';
import { heightAt } from './terrain.ts';

/**
 * CC0 authored tree model. The source asset is deliberately modest in triangle
 * count so it can be instanced on mobile; it is a geometry upgrade, not a claim
 * that the asset itself is photoreal.
 */
export const EARTH_TREE_MODEL_URL =
  'https://cdn.3dassets.dev/assets/28324/v1/model.glb';
export const EARTH_TREE_ASSET_LICENSE = 'CC0 1.0 Universal';
export const EARTH_TREE_ASSET_SOURCE =
  'https://3dassets.dev/assets/dense-temperate-forest-flora-ash-old-0214e9a7';
export const EARTH_TREE_NEAR_LOD_DISTANCE = 72;

const fract = (n: number) => n - Math.floor(n);
function hash(x: number, z: number): number {
  return fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
}

function setDistanceLod(
  material: THREE.Material,
  mode: 'near' | 'far',
  distance: number
): void {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uFoliageWindTime = { value: material.userData.windTime as number ?? 0 };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\\nuniform float uFoliageWindTime;\\nvarying vec3 vEarthTreeWorldPosition;'
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
        float earthTreeWind = sin(uFoliageWindTime * 1.1 + position.y * 0.3 + instanceMatrix[3].x * 0.035);
        transformed.x += earthTreeWind * 0.035 * max(position.y, 0.0);
        transformed.z += cos(uFoliageWindTime * 0.85 + instanceMatrix[3].z * 0.03) * 0.016 * max(position.y, 0.0);`
    );
    material.userData.windUniform = shader.uniforms.uFoliageWindTime;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vEarthTreeWorldPosition;'
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvEarthTreeWorldPosition = worldPosition.xyz;'
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vEarthTreeWorldPosition;'
    );
    const condition = mode === 'near' ? '>' : '<=';
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `if (distance(vEarthTreeWorldPosition, cameraPosition) ${condition} ${distance.toFixed(1)}) discard;\n#include <color_fragment>`
    );
  };
  const oldKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => oldKey() + ':earth-tree-' + mode + '-' + distance;
  material.needsUpdate = true;
}

function makeTreePlacements(limit: number): Array<{
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  scale: THREE.Vector3;
}> {
  const candidates: Array<{x:number;z:number;y:number;priority:number}> = [];
  for (let x = -190; x <= 190; x += 12) {
    for (let z = -190; z <= 190; z += 12) {
      const px = x + (hash(x, z) - 0.5) * 8;
      const pz = z + (hash(z, x) - 0.5) * 8;
      if (Math.abs(px + pz * 0.22) < 42 || hash(px, pz) < 0.34) continue;
      const y = heightAt(px, pz);
      if (y < 1.5) continue;
      candidates.push({x:px,z:pz,y,priority:hash(px+41,pz-17)});
    }
  }
  candidates.sort((a,b)=>a.priority-b.priority);
  const result: Array<{position:THREE.Vector3;rotation:THREE.Quaternion;scale:THREE.Vector3}> = [];
  for (const candidate of candidates.slice(0,limit)) {
    const s = 0.48 + hash(candidate.z, candidate.x) * 0.28;
    const rotation = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0,1,0), hash(candidate.x+3,candidate.z)*Math.PI*2
    );
    result.push({
      position:new THREE.Vector3(candidate.x,candidate.y,candidate.z),
      rotation,
      scale:new THREE.Vector3(s,s,s)
    });
  }
  return result;
}

/**
 * Loads one authored CC0 tree, converts each source mesh into an InstancedMesh,
 * and adds it as the near LOD. Existing clustered foliage remains the far LOD
 * and is hidden inside the transition distance by a shader discard.
 */
export async function addAuthoredEarthTreeLod(
  foliageGroup: THREE.Group,
  quality?: EarthQualityProfile
): Promise<number> {
  try {
    const gltf = await new GLTFLoader().loadAsync(EARTH_TREE_MODEL_URL);
    gltf.scene.updateMatrixWorld(true);
    const limit = Math.min(quality?.foliageInstances ?? 420, 180);
    const placements = makeTreePlacements(limit);
    if (placements.length === 0) return 0;

    const authored = new THREE.Group();
    authored.name = 'AUTHORED CC0 EARTH TREES · NEAR LOD';
    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.geometry) return;
      const geometry = object.geometry.clone();
      geometry.applyMatrix4(object.matrixWorld);
      geometry.computeBoundingSphere();
      const sourceMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material];

      // Multi-material GLBs are uncommon for this asset; retain their groups
      // and material array so the source's bark/foliage separation survives.
      const materials = sourceMaterials.map((source) => {
        const clone = source.clone();
        setDistanceLod(clone, 'near', EARTH_TREE_NEAR_LOD_DISTANCE);
        return clone;
      });
      const instanced = new THREE.InstancedMesh(
        geometry,
        Array.isArray(object.material) ? materials : materials[0],
        placements.length
      );
      instanced.name = 'Authored ash tree instances';
      instanced.castShadow = true;
      instanced.receiveShadow = true;
      const matrix = new THREE.Matrix4();
      placements.forEach((placement, index) => {
        matrix.compose(placement.position, placement.rotation, placement.scale);
        instanced.setMatrixAt(index, matrix);
      });
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingSphere();
      authored.add(instanced);
    });

    if (authored.children.length === 0) return 0;
    foliageGroup.traverse((object) => {
      if (!(object instanceof THREE.InstancedMesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => setDistanceLod(material, 'far', EARTH_TREE_NEAR_LOD_DISTANCE));
    });
    foliageGroup.add(authored);
    return placements.length;
  } catch (error) {
    console.warn('[Earth] Authored tree asset unavailable; clustered foliage LOD remains active.', error);
    return 0;
  }
}

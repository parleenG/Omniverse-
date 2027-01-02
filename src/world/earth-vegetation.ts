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
export const EARTH_TREE_NEAR_LOD_DISTANCE = 100;

export const EARTH_TREE_SPECIES = [
  { name: 'Ash · old', url: EARTH_TREE_MODEL_URL, source: EARTH_TREE_ASSET_SOURCE, count: 58, seed: 1, min: 0.48, max: 0.68 },
  { name: 'Rowan · old', url: 'https://cdn.3dassets.dev/assets/28328/v1/model.glb', source: 'https://3dassets.dev/assets/dense-temperate-forest-flora-rowan-old-3d2af553', count: 42, seed: 2, min: 0.72, max: 0.98 },
  { name: 'Norway spruce · mature', url: 'https://cdn.3dassets.dev/assets/28348/v1/model.glb', source: 'https://3dassets.dev/assets/dense-temperate-forest-flora-spruce-mature-7726aba9', count: 42, seed: 3, min: 0.48, max: 0.7 },
  { name: 'Hazel · mature', url: 'https://cdn.3dassets.dev/assets/28330/v1/model.glb', source: 'https://3dassets.dev/assets/dense-temperate-forest-flora-hazel-mature-5dfa8343', count: 38, seed: 4, min: 0.72, max: 1.02 }
] as const;

export function isFarLodTreeBatch(object: THREE.Object3D): object is THREE.InstancedMesh {
  return object instanceof THREE.InstancedMesh && object.name.startsWith('Far LOD');
}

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

function makeTreePlacements(limit: number, seed = 0, minScale = 0.48, maxScale = 0.76): Array<{
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  scale: THREE.Vector3;
}> {
  const candidates: Array<{x:number;z:number;y:number;priority:number}> = [];
  for (let x = -190; x <= 190; x += 8) {
    for (let z = -190; z <= 190; z += 8) {
      const px = x + (hash(x + seed * 17, z - seed * 11) - 0.5) * 6;
      const pz = z + (hash(z + seed * 13, x - seed * 7) - 0.5) * 6;
      if (Math.abs(px + pz * 0.22) < 42 || hash(px + seed, pz - seed) < 0.34) continue;
      const y = heightAt(px, pz);
      if (y < 1.5) continue;
      candidates.push({x:px,z:pz,y,priority:hash(px+41+seed*3,pz-17-seed*5)});
    }
  }
  candidates.sort((a,b)=>a.priority-b.priority);
  const result: Array<{position:THREE.Vector3;rotation:THREE.Quaternion;scale:THREE.Vector3}> = [];
  for (const candidate of candidates.slice(0,limit)) {
    const s = minScale + hash(candidate.z + seed, candidate.x - seed) * (maxScale - minScale);
    const rotation = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0,1,0), hash(candidate.x+3+seed,candidate.z)*Math.PI*2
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
 * Loads a small family of authored CC0 woodland species. Every species is
 * instanced independently, retaining the source GLB's embedded PBR materials.
 * Individual failures are isolated so a missing CDN asset never blocks the
 * remaining trees or the procedural far LOD. The authored near field is kept
 * deliberately dense so the player does not see a sparse ring of hero trees.
 */
export async function addAuthoredEarthTreeLod(
  foliageGroup: THREE.Group,
  quality?: EarthQualityProfile
): Promise<number> {
  const budget = Math.min(quality?.foliageInstances ?? 420, 540);
  const species = EARTH_TREE_SPECIES;
  const totalRequested = species.reduce((sum, item) => sum + item.count, 0);
  const scale = budget / totalRequested;
  let totalPlaced = 0;
  const loader = new GLTFLoader();

  await Promise.all(species.map(async (item) => {
    try {
      const gltf = await loader.loadAsync(item.url);
      gltf.scene.updateMatrixWorld(true);
      const count = Math.max(1, Math.round(item.count * scale));
      const placements = makeTreePlacements(count, item.seed, item.min, item.max);
      if (placements.length === 0) return;

      const speciesGroup = new THREE.Group();
      speciesGroup.name = `AUTHORED CC0 TREE · ${item.name.toUpperCase()} · NEAR LOD`;
      gltf.scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || !object.geometry) return;
        const geometry = object.geometry.clone();
        geometry.applyMatrix4(object.matrixWorld);
        geometry.computeBoundingSphere();
        const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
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
        instanced.name = `${item.name} instances`;
        instanced.castShadow = true;
        instanced.receiveShadow = true;
        const matrix = new THREE.Matrix4();
        placements.forEach((placement, index) => {
          matrix.compose(placement.position, placement.rotation, placement.scale);
          instanced.setMatrixAt(index, matrix);
        });
        instanced.instanceMatrix.needsUpdate = true;
        instanced.computeBoundingSphere();
        speciesGroup.add(instanced);
      });
      if (speciesGroup.children.length > 0) {
        foliageGroup.add(speciesGroup);
        totalPlaced += placements.length;
      }
      console.info(`[Earth] Loaded ${item.name} from ${item.source}`);
    } catch (error) {
      console.warn(`[Earth] ${item.name} asset unavailable; other vegetation LODs remain active.`, error);
    }
  }));

  if (totalPlaced > 0) {
    foliageGroup.traverse((object) => {
      if (!isFarLodTreeBatch(object)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => setDistanceLod(material, 'far', EARTH_TREE_NEAR_LOD_DISTANCE));
    });
  }
  return totalPlaced;
}

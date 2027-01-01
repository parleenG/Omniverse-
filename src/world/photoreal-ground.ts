import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

/**
 * Replaces the procedural placeholder ground maps with a real, photoscanned
 * Poly Haven PBR material. The low-resolution set is intentional for Android;
 * the procedural maps remain as an immediate/offline fallback.
 *
 * Asset: Poly Haven "Forest Ground 01" (CC0).
 */
export const POLYHAVEN_FOREST_GROUND_ASSETS = Object.freeze([
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_diff_1k.jpg',
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_nor_gl_1k.jpg',
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_rough_1k.jpg'
] as const);

export const POLYHAVEN_ROCK_GROUND_ASSETS = Object.freeze([
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_ground/rock_ground_diff_1k.jpg',
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_ground/rock_ground_rough_1k.jpg'
] as const);

export async function applyPolyHavenForestGround(
  material: THREE.MeshStandardMaterial,
  anisotropy = 2
): Promise<boolean> {
  const loader = new THREE.TextureLoader();
  try {
    const [albedo, normal, roughness] = await Promise.all([
      loader.loadAsync(POLYHAVEN_FOREST_GROUND_ASSETS[0]),
      loader.loadAsync(POLYHAVEN_FOREST_GROUND_ASSETS[1]),
      loader.loadAsync(POLYHAVEN_FOREST_GROUND_ASSETS[2])
    ]);
    for (const texture of [albedo, normal, roughness]) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(52.5, 52.5);
      texture.anisotropy = Math.max(1, anisotropy);
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
    }
    albedo.colorSpace = THREE.SRGBColorSpace;
    normal.colorSpace = THREE.NoColorSpace;
    roughness.colorSpace = THREE.NoColorSpace;
    material.map = albedo;
    material.normalMap = normal;
    material.normalScale.set(0.72, 0.72);
    material.roughnessMap = roughness;
    material.roughness = 1;
    material.userData.visualAssetSource = 'Poly Haven / Forest Ground 01 / CC0';
    material.needsUpdate = true;
  } catch (error) {
    console.warn('[Earth] Forest ground PBR maps unavailable; using procedural fallback.', error);
    return false;
  }

  // Rock maps are an optional second layer: a failed rock download must not
  // discard the successfully loaded forest-ground PBR set.
  try {
    const [rockAlbedo, rockRoughness] = await Promise.all([
      loader.loadAsync(POLYHAVEN_ROCK_GROUND_ASSETS[0]),
      loader.loadAsync(POLYHAVEN_ROCK_GROUND_ASSETS[1])
    ]);
    for (const texture of [rockAlbedo, rockRoughness]) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = Math.max(1, anisotropy);
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
    }
    rockAlbedo.colorSpace = THREE.SRGBColorSpace;
    rockRoughness.colorSpace = THREE.NoColorSpace;
    material.userData.earthRockAlbedo = rockAlbedo;
    material.userData.earthRockRoughness = rockRoughness;
    const albedoUniform = material.userData.earthRockAlbedoUniform as { value: THREE.Texture } | undefined;
    const roughnessUniform = material.userData.earthRockRoughnessUniform as { value: THREE.Texture } | undefined;
    if (albedoUniform) albedoUniform.value = rockAlbedo;
    if (roughnessUniform) roughnessUniform.value = rockRoughness;
    material.userData.visualAssetSource = 'Poly Haven / Forest Ground 01 + Rock Ground / CC0';
    material.needsUpdate = true;
  } catch (error) {
    console.warn('[Earth] Rock overlay unavailable; retaining forest-ground PBR.', error);
  }
  return true;
}


export const POLYHAVEN_FOREST_HDRI =
  'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/autumn_forest_01_1k.hdr';

/**
 * Loads a small real-world HDR capture into PMREM for image-based lighting.
 * The existing sky dome remains the visible background; this environment map
 * supplies reflections and ambient image-based lighting to PBR materials.
 */
export async function applyPolyHavenForestLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer
): Promise<boolean> {
  try {
    const hdr = await new RGBELoader().loadAsync(POLYHAVEN_FOREST_HDRI);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromEquirectangular(hdr).texture;
    scene.environment = environment;
    scene.environmentIntensity = 0.72;
    hdr.dispose();
    pmrem.dispose();
    return true;
  } catch (error) {
    console.warn('[Earth] HDR environment unavailable; using analytic lighting.', error);
    return false;
  }
}

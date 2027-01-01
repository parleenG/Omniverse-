import * as THREE from 'three';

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

export async function applyPolyHavenForestGround(
  material: THREE.MeshStandardMaterial,
  anisotropy = 2
): Promise<boolean> {
  const root = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/';
  const loader = new THREE.TextureLoader();
  try {
    const [albedo, normal, roughness] = await Promise.all([
      loader.loadAsync(POLYHAVEN_FOREST_GROUND_ASSETS[0]),
      loader.loadAsync(POLYHAVEN_FOREST_GROUND_ASSETS[1]),
      loader.loadAsync(POLYHAVEN_FOREST_GROUND_ASSETS[2])
    ]);

    for (const texture of [albedo, normal, roughness]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(18, 18);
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
    material.needsUpdate = true;
    material.userData.visualAssetSource = 'Poly Haven / Forest Ground 01 / CC0';
    return true;
  } catch (error) {
    // Keep the existing procedural material if the player is offline or the
    // public asset host is unavailable.
    console.warn('[Earth] Photoscanned ground maps unavailable; using fallback.', error);
    return false;
  }
}

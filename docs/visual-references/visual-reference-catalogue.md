# Omniverse Chronicles — Visual Reference Catalogue

This is a curated, rights-aware reference library for the Three.js Android-first game. It is not a license to bulk-download everything: each candidate must be checked for its current license, source attribution requirements, file size, texture format, and runtime cost before shipping.

## Visual target

Build a grounded, naturalistic third-person frontier on Earth:
- Forest floor with layered leaf litter, damp soil, gravel, moss and exposed roots.
- Distinct tree silhouettes and canopy layers; avoid repeated billboard-looking crowns.
- Dappled sunlight, soft ambient fill, believable shadow contact and atmospheric depth.
- Water with restrained reflections, shoreline variation and readable depth.
- Character materials with roughness/metalness variation, silhouette clarity and grounded contact shadows.
- Preserve readable mobile performance with instancing, LOD, compressed textures and bounded shadow/reflection updates.

## Ground and surface materials — CC0

- [Poly Haven — Forest Ground 01](https://polyhaven.com/a/forrest_ground_01): scanned forest floor; use albedo, OpenGL normal and roughness maps. Existing runtime integration uses the 1K JPG set as a remote visual proof; bundle compressed local copies before offline release.
- [Poly Haven — Forest Ground 04](https://polyhaven.com/a/forest_ground_04): dry soil, gravel and stones; reference for path edges and exposed earth.
- [Poly Haven — Rock Ground](https://polyhaven.com/a/rock_ground): rough broken rock and gravel; suitable reference for steep slope and exposed-rock material zones.
- [Poly Haven — Rock Ground 02](https://polyhaven.com/a/rock_ground_02): weathered rocky ground with loose stones and moss patches.
- [ambientCG — Ground 085](https://ambientcg.com/view?id=Ground085): photogrammetric dirt/forest/rock material.
- [ambientCG — Ground 078](https://ambientcg.com/view?id=Ground078): forest path and rocky soil.
- [ambientCG — Rock 064](https://ambientcg.com/view?id=Rock064): mossy, irregular stone surface.
- [ambientCG — Bark 014](https://ambientcg.com/view?id=Bark014): scanned fir/tree bark surface.
- [ambientCG — Bark 016](https://ambientcg.com/view?id=Bark016): mossy bark surface.

## Vegetation, rocks and forest debris — CC0

- [Poly Haven — Pine Tree 01](https://polyhaven.com/a/pine_tree_01): detailed conifer reference; source is high-poly and must be reduced/LOD'd for mobile.
- [Poly Haven — Fir Tree 01](https://polyhaven.com/a/fir_tree_01): tall fir silhouette and branch layering.
- [Poly Haven — Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01): six moss-covered rock forms; use as shape/material reference and build mobile LODs.
- [Poly Haven — Tree Stump 01](https://polyhaven.com/a/tree_stump_01): decayed stump, exposed roots and moss.
- [Poly Haven — Dead Tree Trunk](https://polyhaven.com/a/dead_tree_trunk): fallen timber and weathered bark.
- [3D Assets — Dense Temperate Forest Flora](https://3dassets.dev/assets/dense-temperate-forest-flora-hazel-mature-5dfa8343): lightweight CC0 glTF woodland kit; individual species are small and appropriate for instancing.
- [3D Assets — Hazel Mature](https://3dassets.dev/assets/dense-temperate-forest-flora-hazel-mature-5dfa8343): current species source used by authored near LOD.
- [itch.io — Low-Poly Nature Starter Pack](https://ventureoperations44.itch.io/low-poly-nature-starter-pack): CC0 low-poly props only; style does not match the photorealistic target, so use only for prototype placeholders or collision/layout tests.

## Forest lighting and atmosphere — CC0 HDRI references

- [Poly Haven — Autumn Forest 01](https://polyhaven.com/a/autumn_forest_01): current low-resolution image-based lighting reference.
- [Poly Haven — Niederwihl Forest](https://polyhaven.com/a/niederwihl_forest): overcast forest clearing, mossy ground and soft diffuse light.
- [Poly Haven — Hochsal Forest](https://polyhaven.com/a/hochsal_forest): overcast autumn clearing and leaf-strewn path.
- [Poly Haven — Epping Forest 02](https://polyhaven.com/a/epping_forest_02): sunlit woodland with soft directional shadows.
- [Poly Haven — Forest Slope](https://polyhaven.com/a/forest_slope): dappled sunlight through tall conifers.
- [Poly Haven — Mossy Forest](https://polyhaven.com/a/mossy_forest): shaded green forest, wet rocks and stream.
- [Poly Haven — Xanderklinge](https://polyhaven.com/a/xanderklinge): rocky stream, fallen logs and waterfall context.
- [ambientCG — Day Environment HDRI 113](https://ambientcg.com/view?id=DayEnvironmentHDRI113): forest-park environment map, CC0.

## Rendering and implementation references

- [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html): glTF asset loading.
- [Three.js KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html): GPU texture compression and transcoding.
- [Three.js WebGPU procedural terrain](https://threejs.org/examples/webgpu_tsl_procedural_terrain.html): material blending and procedural terrain reference; not a reason to switch the active WebGL renderer without Android validation.
- [Three.js WebGPU compute water](https://threejs.org/examples/webgpu_compute_water.html): water simulation research reference; do not copy desktop-scale compute costs blindly.
- [Three.js WebGPU glTF transmission](https://threejs.org/examples/webgpu_loader_gltf_transmission.html): glTF material/transmission reference.

## Mobile delivery rules

1. Prefer 1K/2K textures for the mobile baseline; evaluate 4K only for hero close-ups.
2. Convert texture sets to KTX2/Basis where the supported device pipeline is verified.
3. Bundle required runtime assets locally for offline play; remote URLs are temporary development fallbacks only.
4. Use instancing for repeated foliage/rocks, species-specific LOD, frustum culling and conservative shadow casting.
5. Avoid full-resolution 8K HDRIs and multi-million-triangle meshes on Android.
6. Keep WebGLRenderer as the current baseline; migrate materials to TSL/WebGPU only after a separate Android compatibility and frame-time test.
7. Record asset page, author, license, selected resolution, local filename, and any conversion in an asset manifest before shipping.

## Current implementation notes

- Earth terrain currently uses Poly Haven Forest Ground 01 maps with procedural fallback and a rock-ground overlay.
- Earth environment lighting currently attempts a 1K Autumn Forest 01 HDRI and retains analytic lighting if loading fails.
- Authored near-field tree LOD uses CC0 Dense Temperate Forest Flora models; procedural instanced foliage remains the far-field fallback.
- Forest floor scatter currently uses instanced grass, ferns, stones and fallen logs.
- The near/far tree transition is 100 metres and is covered by the foliage test.
- Latest rendering shader source patch corrected escaped newline sequences in terrain and authored-tree shader injection. CI verification is pending for that patch.
- Visual fidelity and frame-time still require a live Android browser/device capture; CI success alone is not a visual acceptance test.

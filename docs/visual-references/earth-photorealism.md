# Earth Visual Reference Library

This document records the real asset and rendering references guiding System 01. Prefer scanned PBR materials and authored glTF assets over primitive placeholders. Keep mobile memory and draw-call budgets explicit.

## Photoscanned assets

- [Poly Haven — Forest Ground 01](https://polyhaven.com/a/forrest_ground_01): real forest-floor scan with diffuse, OpenGL normal and roughness maps. CC0. The current runtime integration uses the 1K JPG set so the first pass stays mobile-conscious.
- [Poly Haven — Pine Tree 01](https://polyhaven.com/a/pine_tree_01): authored tree model with bark, trunk and twig texture sets. CC0. Reference only for now: the full-resolution download is very large and its published model is high-poly; do not ship the 8K / 17M-triangle source directly to Android.
- [Poly Haven — Autumn Forest 01 HDRI](https://polyhaven.com/a/autumn_forest_01): real forest lighting capture. CC0. The current runtime attempts the 1K HDR variant and falls back to analytic lighting if it cannot load.\n- [Poly Haven — Niederwihl Forest](https://polyhaven.com/a/niederwihl_forest): overcast forest lighting reference. CC0.\n- [Poly Haven — Forest Slope](https://polyhaven.com/a/forest_slope): dappled conifer light reference. CC0.\n- [Poly Haven — Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01): mossy stone forms for mobile LOD reference. CC0.

See the expanded [Visual Reference Catalogue](./visual-reference-catalogue.md) for additional CC0 ground materials, bark, rocks, woodland props, HDRIs and mobile delivery rules.\n\n## Three.js rendering references

- [WebGPU procedural terrain](https://threejs.org/examples/webgpu_tsl_procedural_terrain.html): TSL-based terrain displacement, material blending and lighting.
- [WebGPU compute water](https://threejs.org/examples/webgpu_compute_water.html): GPU water simulation reference; use as a visual/technical reference, not a requirement to run the full simulation on mobile.
- [WebGPU glTF transmission](https://threejs.org/examples/webgpu_loader_gltf_transmission.html): glTF material and transmission reference.
- [GLTFLoader documentation](https://threejs.org/docs/pages/GLTFLoader.html): glTF 2.0 loading and supported material extensions.
- [KTX2Loader documentation](https://threejs.org/docs/pages/KTX2Loader.html): GPU-compressed texture delivery for later asset-pipeline optimization.

## Renderer decision

The active runtime still uses Three.js WebGLRenderer. Do not swap it to WebGPURenderer as a cosmetic change: the current scene contains ShaderMaterial and onBeforeCompile customizations, while the WebGPU path should use TSL/node materials and must be validated on the target Android browser. Migrate one material family at a time, keep a WebGL2 fallback, and compare actual device frame times before making WebGPU the default.

## Current implementation status

- [x] Poly Haven Forest Ground 01 1K diffuse, OpenGL normal and roughness maps are loaded asynchronously onto the shared Earth terrain material.
- [x] Procedural generated maps remain in place as the immediate/offline fallback.
- [x] Add authored CC0 glTF tree species as instanced near-field LODs, with procedural instanced far-field fallback. Near-field radius: 100m; medium mobile authored-tree budget: up to 420 instances.
- [ ] Validate tree asset CDN availability and inspect actual Android screenshots; tune density and draw distance from device evidence.
- [ ] Integrate a mobile-sized HDR environment map and tune exposure / shadow balance.
- [ ] Replace water's artistic reflection approximation with a bounded reflection/refraction solution.
- [ ] Inspect screenshots and frame-time on the actual Android device in landscape.

- [x] Correct terrain and authored-tree shader injection strings to emit actual line breaks instead of literal backslash-n sequences.\n- [ ] Verify the shader patch in CI and on the target Android browser.\n\n## Licensing and delivery rules

Poly Haven assets are CC0. Record each source page and chosen resolution in the asset manifest. Prefer locally bundled, compressed assets for the eventual offline build; the current remote texture load is a visual proof-of-integration and still requires a local asset-pack step before offline acceptance.

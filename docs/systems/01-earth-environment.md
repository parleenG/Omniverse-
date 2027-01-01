# System 01 — Earth Environment

**System status:** Existing prototype; visual enhancement in progress  
**Priority:** Phase 0 — visual world first  
**Primary runtime:** Three.js / WebGL  
**Primary integration:** `src/main.ts` creates and owns the Earth scene group.

## 1. Purpose and boundaries

The Earth environment is the player's initial ground-level world and the visual baseline for planetary exploration. It owns the local terrain, lake, foliage, atmospheric sky dome and scene lighting.

This document covers the **Earth surface environment**. It does not own the separate orbital Earth model in the celestial atlas, spherical exoplanet surfaces, spacecraft, station, player movement, resource economy or campaign state. Those systems have separate documents.

## 2. Source-of-truth files

| File | Responsibility |
|---|---|
| `src/main.ts` | Creates `EARTH FRONTIER`, attaches terrain/water/foliage/sky, configures scene renderer and lighting, and owns the main render loop. |
| `src/world/earth-quality.ts` | Low/medium/high budgets for terrain segments, shadow maps, anisotropy, foliage instances and pixel ratio. |
| `src/world/terrain.ts` | Deterministic height field, generated ground albedo/normal maps, tiled biome terrain, animated cloud-shadow cue, depth-tinted lake/shader shoreline and instanced far-LOD foliage. |
| `src/world/earth-vegetation.ts` | Loads four authored CC0 tree species (ash, rowan, Norway spruce and hazel), creates near-range InstancedMesh batches, and applies camera-distance LOD shader gates. |\n| `src/world/forest-floor.ts` | Adds deterministic instanced grass, ferns, stones and fallen timber, plus grass wind animation. |
| `src/world/earth-sky.ts` | Atmospheric sky dome, sun/horizon/zenith colors and animated procedural cloud uniforms. |\n| `src/world/earth-atmosphere-effects.ts` | Deterministic, bounded floating-pollen point simulation and subtle art-directed sun shafts. |
| `src/style.css` | Full-screen canvas layout and responsive HUD overlays; not responsible for 3D environment geometry. |
| `tests/earth-sky.test.mjs` | Node test for the sky dome mesh, shader material and render-state configuration. |

Related but separately owned:
- `src/multiverse/atlas.ts` — orbital Earth model and its orbital cloud deck. Do not confuse this with the ground-level Earth scene.
- `src/world/planetary-visuals.ts` — reusable atmosphere/cloud layers for spherical planetary surface scenes, not the Earth frontier terrain.

## 3. Current implementation

### 3.1 Terrain

- A 420 × 420 world is split into a 4 × 4 grid of terrain cells.
- Each cell is a 55-segment plane grid, displaced using `heightAt(x, z)`.
- Height combines broad noise, ridge structure, local detail and a valley term.
- The shared ground material retains generated CanvasTexture maps as an immediate/offline fallback, then asynchronously loads the 1K photoscanned Poly Haven **Forest Ground 01** albedo, OpenGL normal and roughness maps (CC0). A second CC0 **Rock Ground** albedo/roughness set is blended into steep slopes by a world-normal mask in the terrain shader. The two PBR sets use bounded 1K textures and mobile anisotropy limits; the rock set does not add another terrain mesh or draw call. The rock overlay loads independently, so a missing rock asset does not discard the forest-ground maps. Vertex tint continues to grade grass, dry ground and alpine elevation bands.
- `src/main.ts` also requests Poly Haven's 1K **Autumn Forest 01** HDRI and converts it through `PMREMGenerator` into `scene.environment`, so physical materials receive image-based lighting/reflections. The existing analytic sky dome remains the visible sky. If the HDRI cannot load, analytic lighting remains active.
- Source manifest: `src/world/photoreal-ground.ts`; focused contract test: `tests/photoreal-ground.test.mjs`.
- Terrain cells have computed normals/bounds, receive shadows and are frustum-cullable.\n- `createEarthAtmosphereEffects` adds a deterministic pollen field sized to the active quality profile (73 points on low, 118 on medium, 174 on high) and three subtle art-directed sun shafts. `updateEarthAtmosphereEffects` integrates the particles through one dynamic position buffer; the particle field is a single draw call.

**Important:** This is a procedural prototype landscape. It is not a scanned or authored photorealistic terrain dataset. Texture generation uses the browser Canvas API and must be tested in a browser runtime.

### 3.2 Lake / water

- A 300 × 90 subdivided plane is displaced with low-amplitude geometric waves.
- A generated 128 × 128 DataTexture supplies wave-normal detail.
- The physical material uses a water-like IOR (1.333), clearcoat, low roughness, transparency and a blue-green base color. A throttled 64px CubeCamera probe captures the local forest/terrain around the lake every 90 rendered frames and supplies a local reflection map after its first capture. Until that first capture, the water uses the scene HDRI; the HDRI continues to light other materials. The probe hides the lake during capture to avoid self-reflection and adds six low-resolution scene renders only at the capture interval.
- The lake is a scene feature named `Frontier lake`.
- The lake geometry carries a shallow-to-deep vertex-color gradient, transitioning from lighter coastal water to darker central water without another mesh or texture. Existing terrain, forest-floor and authored-tree layers already use procedural geometry and GPU `InstancedMesh` batches; the scene renderer already uses PBR-compatible materials, ACES Filmic tone mapping and exposure 1.08.
- A lightweight fragment-shader shoreline treatment adds irregular, time-varying foam cues along the lake perimeter. It uses one time uniform and the existing draw call; it is an artistic edge approximation, not a physical shoreline simulation.
- `updateWater(water, elapsedSeconds, renderer, scene)` scrolls the existing repeating normal map, advances the shoreline shader uniform using absolute elapsed time and refreshes the local reflection probe at its bounded frame interval. It does not rebuild geometry or add water meshes.
- `src/main.ts` retains the returned lake mesh and calls the update from the existing animation loop.
- CI run `53133681409` completed successfully for the terrain PBR blend and local water reflection commit: dependency install, TypeScript typecheck, all 68 Node tests and production build passed.

**Known gap:** The geometry itself remains static. The normal-map flow gives a moving surface-detail cue; shoreline foam remains an artistic approximation. The local reflection probe is a cubemap, not a planar reflection, and is deliberately low resolution and infrequently refreshed for mobile performance. There is no refraction or physically simulated wave field, and reflection quality/performance still needs inspection on the target Android device.

### 3.3 Foliage

- The far range uses two InstancedMesh batches: branching trunks and a merged, multi-cluster broadleaf canopy. This replaces the previous single-cone tree silhouette.
- The near range asynchronously loads four authored CC0 GLB species (old ash, old rowan, mature Norway spruce and mature hazel) from 3DAssets.dev and converts their source meshes into InstancedMesh batches.
- Near and far ranges use a camera-distance shader gate at 72 world units, so only one vegetation representation is shaded for a given tree distance. The authored near range is capped at 180 instances on the current mobile profile; the far range retains the existing quality-profile cap.
- Placement is deterministic from the local hash/noise functions and terrain height. The lake/central valley exclusion remains in place.
- Per-instance color variation is applied to the far-range trunk and canopy instances.
- Both LOD ranges use low-amplitude shader wind, driven by a small number of elapsed-time uniforms rather than per-tree CPU updates.
- If the authored asset fails to load or the device is offline, the clustered far-range vegetation remains visible.

**Known gap:** The authored tree is a lightweight game asset, not a photoreal scanned hero tree. The current system has one authored species, no biome-specific tree palette, no grass/fern ground scatter and no billboard impostor beyond the far clustered mesh. Android visual quality and frame-time still require device inspection.

### 3.4 Sky and lighting

- `createEarthSkyDome()` builds a large back-sided sphere with a shader gradient for lower sky, horizon and zenith.
- A directional sun disc and broad halo are calculated from a configurable sun direction.
- The same sky draw call now adds a procedural, animated cloud field using two low-cost value-noise scales. Cloud coverage also slightly grades the sky color; the animation is driven by the main loop through `updateEarthWeather`.
- The dome disables depth writes/tests and fog, renders early and disables frustum culling.
- The main scene currently uses a HemisphereLight and a DirectionalLight, ACES filmic tone mapping, sRGB output and PCF soft shadows. `getEarthQualityProfile('low' | 'medium' | 'high')` supplies bounded quality budgets; the runtime currently selects medium on coarse/mobile devices and high otherwise.
- Mobile renderer settings reduce antialiasing and cap device-pixel ratio; shadow-map size is also reduced on coarse/mobile input devices.

**Known gap:** The sky shader is a lightweight artistic gradient with a procedural cloud cue, not a physically based atmospheric scattering model. Terrain receives a separate, subtle procedural moving-shadow breakup rather than physically projected shadows matched to the sky cloud field; the current coverage variation is a presentation layer rather than a full weather simulation.

## 4. Runtime assembly and ownership

The active Earth group is created in `src/main.ts` as `EARTH FRONTIER`. The main scene selects an `EarthQualityProfile` and attaches:
1. `createTerrain(earthWorld)`
2. `createWater(earthWorld)`
3. `createFoliage(earthWorld)` — returns a foliage group containing instanced far-range trunks and clustered canopies. `addAuthoredEarthTreeLod(group, earthQuality)` asynchronously adds the authored near-range tree instances.
4. `createEarthSkyDome()` — updated through `updateEarthWeather` in the same animation loop.

The player and local resource pickups are also attached to this group, but they are not owned by the environment renderer. Keep world rendering and gameplay state separate when changing this system.

The active render loop is in `src/main.ts`. Any new animated Earth visual must be updated there through a bounded delta-time update; avoid creating a second independent animation loop.

## 5. Dependencies and contracts

- Three.js is the only 3D runtime dependency.
- The scene uses world-space X/Z for the frontier terrain and Y for elevation.
- `heightAt(x, z)` is shared with player placement and other Earth gameplay placement. Do not change its scale, sign or coordinate convention without checking all callers.
- `createTerrain`, `createWater` and `createFoliage` mutate the supplied scene group and return the terrain group, water mesh and foliage group respectively. `addAuthoredEarthTreeLod` mutates that foliage group asynchronously; preserve this contract when changing the environment.
- Textures are generated locally; no network, account or remote asset request is required.

## 6. Tests and validation

Current focused automated tests:
- `tests/earth-sky.test.mjs` verifies the sky dome is a Mesh with ShaderMaterial, expected name, disabled depth writing, disabled frustum culling and sun-direction shader input.
- `tests/earth-water.test.mjs` verifies the lake's physical material, repeating DataTexture normal map, scene attachment, deterministic time-driven offset, shallow/deep vertex-color coverage, shoreline/Fresnel shader injection, local CubeCamera reflection target, throttled capture cadence and invalid-time handling.
- `tests/earth-terrain.test.mjs` verifies deterministic terrain color grading across grass, rock and alpine conditions, slope-driven rocky PBR shader blending, plus the cloud-shadow shader injection and update.
- `tests/earth-quality.test.mjs` verifies low/medium/high budgets and immutable profiles.
- CI run `53128051202` completed successfully for the Earth water shader test fix: dependency install, TypeScript typecheck, all Node tests and production build passed.
- `tests/earth-foliage.test.mjs` verifies clustered canopy/trunk instancing, wind uniform updates, invalid-time handling, CC0 asset source and the bounded LOD transition.
- CI run `53126627011` completed successfully for the foliage-wind test commit: dependency install, TypeScript typecheck, Node tests and production build all passed.

Current validation limitations:
- There is no dedicated Node test for CanvasTexture ground albedo/normal generation or the browser TextureLoader's successful download of the two remote PBR sets, because those paths require browser APIs and network access.
- There is no visual regression screenshot test for terrain, water, foliage, clouds or lighting. These shader and material changes have code-level coverage, but their visual appearance still needs Android inspection.
- CI typecheck/test/build does not prove the scene looks correct on Android.
- No verified Android-device frame-time, memory, thermal or battery measurements exist yet.

Run the repository checks from the project root:
```bash
npm run typecheck
npm test
npm run build
```

## 7. Performance constraints

- Preserve terrain cell boundaries and frustum culling; avoid merging the entire terrain into one unbounded mesh.
- Preserve instancing for foliage. Do not replace hundreds of trees with hundreds of independent draw calls.
- Keep texture dimensions and shadow-map budgets explicit and quality-tier aware.
- Avoid expensive per-pixel ray marching, multiple full-screen passes or high-frequency transparent layers on the mobile baseline.
- Any wind, water or cloud animation should use a small number of uniforms and a clamped delta time.
- The runtime selects medium quality on mobile and high quality otherwise; low is available as a profile but is not yet user-selectable in the HUD.
- Profile on an actual Android device before raising geometry, texture, shadow or post-processing budgets.

## 8. Known gaps and implementation queue

The Earth environment is still not photorealistic end-to-end. It now combines photoscanned forest and rock PBR maps, a 1K HDRI, four authored CC0 tree species, procedural forest-floor scatter and a low-resolution local lake reflection probe. The visual acceptance gate remains open until the complete scene is inspected on the target Android device. The current render path uses ACES Filmic tone mapping, PBR materials, procedural terrain/foliage geometry and GPU instancing. These are already active foundations, not newly added placeholders.

1. [x] Add deterministic time-driven normal-map flow to the lake while retaining its existing physical material and geometry.
2. [x] Replace the ground placeholder texture at runtime with Poly Haven Forest Ground 01 1K albedo/normal/roughness maps, retaining procedural fallback.
3. [x] Add a second CC0 Rock Ground albedo/roughness set and slope-driven shader blending without another terrain mesh or draw call.
4. [x] Add a shallow-to-deep lake color gradient, low-cost animated shoreline foam and a 64px local reflection probe refreshed every 90 frames; refraction remains open.
5. [x] Add low-amplitude shader wind to instanced foliage without increasing its draw-call count.
6. [x] Add a procedural animated cloud field, subtle atmospheric grading and a low-cost moving cloud-shadow breakup on terrain; physically projected cloud shadows and a full weather simulation remain open.
7. [x] Add elevation- and slope-driven grass/dryland/rock/alpine vertex transitions while retaining the existing bounded texture sizes.
8. [x] Establish low/medium/high quality profiles for terrain density, shadow maps, anisotropy, foliage instance count and pixel-ratio caps.
9. [x] Add four authored CC0 tree species for near-range instancing with a clustered far-range LOD fallback.
10. [ ] Capture and inspect the actual Earth scene on Android at the target landscape viewport.

11. [x] Add a quality-scaled pollen particle simulation and subtle art-directed atmospheric sun shafts.
12. [ ] Consider a planar water reflection only after measuring the current cubemap probe on-device; planar capture adds a full scene render and may be too expensive on mobile.
13. [ ] Evaluate foliage subsurface scattering with a measured shader cost; current foliage remains standard PBR with wind.
14. [ ] Add character inverse kinematics when articulated character rigs and animation are implemented.
15. [ ] Add per-object motion blur only with a motion-vector/depth pipeline and device performance budget.
16. [ ] Replace the art-directed sun shafts with true volumetric scattering only if a low-cost implementation passes mobile profiling.

Do not mark visual acceptance complete solely because the code compiles. Record automated-test evidence and device evidence separately.

## 9. Safe change procedure

For every Earth-environment task:
1. Read this document and the current source files before editing.
2. Change only this system and its necessary integration points.
3. Add or update a focused test where the behavior can be tested without a browser; add a browser/device validation note where it cannot.
4. Update this document's implementation, known gaps and validation sections in the same change sequence.
5. Run typecheck, the complete Node test suite and production build.
6. Inspect the latest GitHub Actions result for the exact commit.
7. Only then move to the next system document in `docs/systems/README.md`.

## 10. Acceptance gate

System 01 can be considered visually complete only when:
- Terrain, water, foliage, sky and lighting have coherent art direction and stable mobile quality profiles.
- No major visual layer causes unacceptable frame-time or memory spikes on the target Android device.
- The environment has been inspected in a real Android browser at landscape resolution.
- Known limitations are documented and no unsupported photorealism claim is made.

A successful build is necessary, but it is not this system's acceptance gate.


## 11. Forest-floor scatter upgrade

The forest-floor pass adds four deterministic, instanced layers beneath the tree canopy:
- **Grass clumps:** five tapered blades per clump, double-sided PBR material and low-amplitude wind deformation.
- **Fern clusters:** seven fronds per cluster with individual leaflets, using a single instanced batch.
- **Scattered stones:** varied low-poly rock silhouettes with per-instance scale and tint.
- **Fallen timber:** instanced horizontal logs to break up the uniform ground plane.

Implementation: `src/world/forest-floor.ts`. The module adds four InstancedMesh batches to the existing Earth foliage group, so it does not create one draw call per plant or require another animation loop. Existing `updateFoliageWind` traverses the parent group and advances the grass wind uniform. Counts are scaled by the selected foliage quality profile and all placements are deterministic from the terrain height field.

Focused test: `tests/forest-floor.test.mjs`. This validates the four instanced batches, non-empty geometry, and the grass wind uniform. It does not validate the appearance on a physical phone.

**Visual limitation:** This is a procedural geometry scatter pass, not scanned vegetation. Grass and fern shapes are still stylized; rocks and logs are lightweight geometry. This upgrade improves ground-plane density and silhouette variety, but does not by itself make the environment photorealistic. The Android visual/performance acceptance gate remains open.


## 12. Multi-species authored tree LOD

The near-range tree layer now loads four separate CC0 GLB species from the Dense Temperate Forest Flora pack: old ash, old rowan, mature Norway spruce and mature hazel. Their embedded glTF materials and textures are retained. Each species receives its own deterministic placement seed and scale range; all four share a maximum combined budget of 180 tree instances on the mobile baseline. The existing clustered canopy remains the far-range fallback.

Asset catalogue: [Dense Temperate Forest Flora](https://3dassets.dev/packs/dense-temperate-forest-flora). The pack contains 125 separate GLB assets and is published under CC0 1.0 Universal. Individual model URLs and source pages are declared in `EARTH_TREE_SPECIES` in `src/world/earth-vegetation.ts`.

Focused coverage in `tests/earth-foliage.test.mjs` verifies the four-species manifest, CC0 source host, and aggregate 180-instance budget. It does not download or render the remote GLBs in CI. Runtime loading remains asynchronous and failure-isolated: if one model cannot load, other species and the far LOD continue to work.

**Fidelity note:** this pack is explicitly faceted low-poly geometry, not photogrammetry or photoreal hero vegetation. The change improves species diversity and silhouette variation while retaining a low mobile triangle budget. It does not close the visual acceptance gate.

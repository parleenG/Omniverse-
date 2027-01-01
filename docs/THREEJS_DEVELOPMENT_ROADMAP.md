# Three.js Development Roadmap

## Rendering principles
- WebGL2 remains the compatibility baseline for Android browsers.
- Optional WebGPU paths must be feature-detected and must never block startup.
- Keep quality tiers (Low / Balanced / High) with adaptive device-pixel ratio and frame-time monitoring.
- Prefer instancing, chunk visibility, level of detail, pooled objects and bounded shadow maps.
- Use physically based materials, environment lighting and authored texture sets where licensing permits.

## Milestones
1. **Environment vertical slice** — terrain, vegetation, water, atmosphere, day/night, mobile controls. (Initial implementation committed.)
2. **Visual fidelity pass** — terrain material layers, normal/roughness maps, sky scattering, cloud layers, shoreline foam, color grading and shadow tuning.
3. **World streaming** — deterministic terrain chunks, LOD rings, biome transitions and asynchronous asset loading.
4. **Character foundation** — animated player rig, third-person controller, robust terrain collision and physics.
5. **World simulation** — weather fronts, seasons, wildlife, ambient audio and interactive points of interest.
6. **Multiverse layer** — planet selection, spherical planet rendering, orbital views, stars, nebulae, black holes and wormhole transitions.
7. **Narrative and persistence** — quest state, dialogue, timeline consequences, offline saves and accessibility.
8. **Delivery** — installable PWA first; evaluate Android packaging only after browser performance and controls are stable.

## Acceptance gates
- Every milestone must pass TypeScript and production builds.
- Test at mobile viewport sizes and low/medium device budgets.
- Do not label a visual feature photorealistic until inspected in a rendered build on target hardware.
- No paid asset, hosting, GPU or service dependency without explicit approval.

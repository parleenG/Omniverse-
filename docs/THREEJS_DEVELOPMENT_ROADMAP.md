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


## Current exploration-layer implementation (January 2027)

The active `threejs-mobile` branch now contains a first playable planetary-exploration prototype:

- **Spherical worlds:** procedural vertex-displaced spheres with distinct palette-driven biomes for lunar highlands, frozen oceans, methane tundra, volcanic badlands, alien forests, twilight plains, red deserts and ice shelves.
- **Landing and takeoff:** a landing window appears only after the ship is manually piloted into close approach. Surface worlds are entered from that state; takeoff returns the ship to the selected world's orbital vicinity.
- **Surface expeditions:** local resource nodes can be scanned/collected while walking over the spherical surface. Surface finds award research.
- **Deep-space navigation:** additional planetary destinations, three star-system markers and three spiral-galaxy point-cloud destinations are available in the destination selector.
- **Civilization progression:** research points advance the player from Type 0 through Type X. Higher tiers increase ship propulsion speed in this prototype.
- **Timeline events:** selecting the Paradox era opens a Chrono-Storm choice with two branching outcomes and different research rewards.

### Prototype boundaries still open

- The spherical biome surfaces are procedural geometry and color fields, not photorealistic, streamed planetary terrain. Surface movement is a simple spherical traversal controller; it is not yet a full character animation/physics system.
- Surface resource collection currently updates research only; world-specific crafting recipes and return-to-world resource respawning remain to be implemented. Inventory, research, tier unlocks, timeline branch and collected-node state now persist locally in browser storage.
- Star-system and galaxy destinations are navigable atlas targets, but they are not yet physically scaled multi-star simulations. Star-system planets are represented by separate selectable worlds.
- Civilization tiers currently provide research progression and a propulsion bonus, not autonomous cities, production chains, diplomacy or megastructure construction.
- Timeline choices currently create a small branch-state outcome and research reward; persistent quest consequences and fully distinct alternate-world scenes remain future work.
- Gas giants and non-planetary destinations are intentionally not landable in this prototype.

The GitHub Actions workflow validates dependency installation, TypeScript typechecking and the Vite production build. It does not replace Android-device runtime testing.


## January 2027 — planetary fidelity and flight-mechanics pass

The exploration prototype has advanced with another implementation pass:

- **Biome geology:** higher-density spherical terrain now uses seeded multi-frequency elevation, lunar impact basins and raised crater rims, volcanic ridge channels, frozen-ocean fissures and biome-dependent surface coloration.
- **Surface dressing:** instanced rock formations are distributed over worlds; alien-forest worlds receive instanced trunks and canopies, while volcanic worlds include glowing vent features. Instancing keeps repeated geometry draw calls low for mobile hardware.
- **Ship handling:** starship movement now uses acceleration, inertial coasting, velocity caps, boost and braking instead of direct position-only movement. Touchscreen BOOST/BRAKE controls and keyboard Shift/Space support are included.
- **Fuel loop:** thrust consumes fuel, boost consumes it faster, takeoff has a fuel cost, and collecting isotope deposits on a planetary surface restores fuel. Fuel is saved locally with exploration progress.
- **Transition controls:** flight controls return after takeoff; landing suspends them while the player is on the surface.

### Remaining validation

Automated CI is still the source of truth for TypeScript and production build status after the latest commits. Real Android browser performance, touch ergonomics, camera comfort, and gameplay pacing still require device testing. Surface elevation is procedural and currently does not yet deform the character's exact walking altitude; that is a next-pass physics task.

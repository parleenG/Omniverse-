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


## January 1, 2027 — exploration systems expansion

Additional work now in the active branch:

- **Terrain-following surface traversal:** one deterministic biome elevation sampler is shared by terrain generation, player altitude, resource deposits, rocks, forest instances, vents and civilization structure placement. The explorer now follows the actual procedural surface height rather than a perfect sphere.
- **More star-system content:** Alpha Centauri, TRAPPIST and Kepler now contain nine additional selectable planetary bodies. Their positions orbit their parent stars, and the flight target follows each moving world while the player is in transit.
- **Rare planetary materials:** expeditions add Xenocrystal, Isotope and Biofibre to the persistent inventory. Isotopes also replenish ship fuel.
- **Modular ship upgrades:** the shipyard offers three upgrade tracks, each with three tiers: engine (acceleration and top speed), fuel tank (capacity and refill) and scanner (collection radius). Advanced tiers require rare resources from planetary expeditions.
- **Economy:** constructing the first ship consumes its blueprint materials; subsequent upgrades consume their displayed inventory costs.
- **Flight handling:** boost and brake are available as touch controls; Shift and Space work as keyboard alternatives. Takeoff climbs farther from the surface before the next landing window can appear.

### Still not complete

- No full Android APK/AAB has been built or installed on-device.
- Terrain is deterministic procedural geometry with stylized instanced props, not photogrammetry or streamed high-resolution planetary tiles.
- There is no complete atmospheric flight model, orbital insertion simulation, gravity well, collision/damage model, oxygen/suit system, or animated landing cinematic yet.
- Star systems are schematic local scenes and galaxy markers are navigation destinations, not physically accurate astronomical scale simulations.
- Type 0–X infrastructure is a visual progression system; autonomous populations, production, diplomacy and megastructure economies are not implemented.
- Timeline branching persists the chosen branch and anomaly state, but full quest graphs and independently explorable alternate histories remain future work.

Automated validation runs dependency installation, TypeScript typechecking and the Vite production build. Android runtime and performance validation must still be performed on a physical device.


## January 1, 2027 — advanced expedition loop and timeline variants

- Surface deposits now enter the persistent inventory as **Xenocrystal, Isotope and Biofibre**. Isotope collection also restores ship fuel.
- The three ship upgrade paths have three tiers each. Their final tiers require rare materials from moon and exoplanet expeditions, so players must leave Earth to fully upgrade the ship.
- Ship construction consumes its starter blueprint materials. Upgrades consume their listed inventory costs.
- Past and future eras now have distinct environmental palettes and physical landmarks. The selected era is restored from local save data.
- Paradox choices update the stable/echo branch, alter the world appearance, manifest a timeline landmark and award research. The selected branch is persisted.
- The takeoff climb-out now places the ship outside the immediate landing threshold and gives it an initial upward velocity.

The timeline branches remain a foundation rather than a complete branching campaign: quest chains, NPC state, alternate historical events and branch-specific planetary layouts are still future implementation work.


### Save-state integrity update

The built starship is now persisted as part of the local save. On reload, the ship model is reconstructed and the player returns to the Earth shipyard with inventory, fuel, engine/fuel/scanner tiers, civilization structures, collected deposits and timeline branch intact. Ship position and active flight trajectory are not yet persisted; sessions resume at the home-world staging area.

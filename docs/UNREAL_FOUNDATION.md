# Unreal Engine Foundation

## Project status

This branch introduces a native Unreal Engine C++ project alongside the original TypeScript prototype. The existing prototype remains untouched on `main`.

- Project: `OmniverseChronicles.uproject`
- Engine association: Unreal Engine 5.8
- Target: Android-first, landscape, third-person open world
- Initial runtime: native game module, default game mode, third-person character, spring-arm camera
- Input baseline: keyboard/gamepad mappings plus Unreal's default on-screen mobile virtual joystick interface configured in `Config/DefaultInput.ini`; custom dual-stick HUD, action buttons, and touch-camera tuning remain future work

## Rendering strategy

The Android baseline must prioritize broad device compatibility and stable frame pacing. Do not make Nanite, Lumen, hardware ray tracing, or desktop-only renderer features mandatory. Build visual quality through mobile-compatible geometry, physically based materials, carefully authored lighting, atmospheric depth, foliage/terrain LODs, and controlled post-processing.

## First playable milestone

1. Open and compile the project in the target Unreal Engine version.
2. Create and commit a minimal test map and required project assets.
3. Add a third-person mesh/animation set with valid licensing.
4. Replace/tune the default virtual joystick interface with the game's landscape-oriented touch HUD, action buttons, and camera gestures; validate on Android.
5. Establish device scalability tiers and profile on representative Android hardware.
6. Build the first photorealistic environment slice before expanding world systems.

## Validation boundary

The source files have been added to GitHub, and the default Unreal mobile virtual joystick interface is configured. This is only an input configuration baseline: it is not a custom game HUD and has not been validated on a device. The project has not yet been compiled or launched in Unreal Editor. A successful GitHub commit is not evidence of a successful Unreal build. Strata's supported engine version and project conversion/build compatibility must be confirmed during the first cloud build.


## Universe architecture milestone

The runtime now includes `UOCUniverseDirector`, a `UWorldSubsystem` that generates deterministic, seed-based sector catalogues. Each generated sector can contain a star, multiple planets, and low-frequency black-hole and wormhole records. Planet records carry procedural seeds, parent-star IDs, and optional civilization tiers. Wormhole records now include deterministic destination-sector coordinates and can resolve that sector on demand through `ResolveWormhole`.

`UOCExplorationSaveGame` and `UOCExplorationSaveSubsystem` provide a versioned local save slot for the active universe seed, discovered IDs, completed lead IDs, journal entries and player transform. The native player restores its saved transform and autosaves it every 30 seconds; `UOCEarthExperience::MarkDiscovered` now persists discovery state and journal entries. `AOCDiscoveryBeacon` actors are spawned for undiscovered points in the starting region; they ground themselves against the generated terrain and record the discovery when the explorer approaches. `AOCExpeditionBeaconManager` maintains a saved batch of procedural story leads and replenishes the world when all current leads are completed.

The game's Type 0-10 civilization scale is a fictional progression system for worldbuilding; it is not a scientifically established extension of the Kardashev scale.

### Scale and streaming rules

- Keep the universe catalogue lightweight: store coordinates and descriptors, not a loaded actor for every celestial body.
- Generate sectors deterministically from the universe seed and sector coordinate.
- Load detailed planetary surfaces, orbital scenes, and local simulation only when the player approaches or selects a destination.
- Use floating-origin / local-coordinate rebasing before implementing interstellar traversal at large distances.
- Treat wormholes as explicit travel links and black holes as specialized high-risk destinations, not ordinary planets.

This remains a data-first universe catalogue. A separate `AOCPlanetSurfaceStreamer` actor now builds deterministic terrain chunks around the active pawn and unloads chunks outside the local radius. The chunks are planar heightfields, not curved spherical planets; galaxy rendering, spacecraft, floating-origin travel, and full celestial-body simulation are not implemented.


### Native planetary terrain streaming

`AOCPlanetSurfaceStreamer` is an optional Unreal runtime actor that generates a 3×3 local chunk window by default, recenters it around the player, and destroys stale chunks. Each chunk uses deterministic Perlin-based terrain, vertex-colour biome bands, generated tangents, and optional collision. It creates at most one missing chunk per 0.35-second streaming tick rather than constructing the full window in one update, reducing the initial procedural-mesh burst. Mobile-oriented defaults are radius 1 and 32 quads per chunk; tree, rock, and ground-cover instance counts are configurable, with foliage collision disabled by default. Per-chunk Hierarchical Instanced Static Mesh slots support deterministic scatter and stale-chunk cleanup. Chunk size, resolution, radius, seed, height amplitude, material, foliage assets, instance budgets, and collision generation are editor-configurable.

`AOCGameMode::bUseStreamedPlanetTerrain` selects this surface streamer at startup when enabled; it is disabled by default so the existing finite Earth valley remains the initial experience. This is an integration switch for testing off-world terrain, not yet a seamless Earth-to-orbit-to-planet travel flow. The streamer has not been compiled or profiled in Unreal Editor.

## Earth exploration experience

The native Unreal branch now includes `UOCEarthExperience`, a world subsystem that deterministically generates Earth-region discovery catalogues and timed world-event seeds. It is designed to feed streamed gameplay rather than spawn every destination at once.

### Earth activities and discoveries

- Biome-linked exploration: temperate forests, tropical regions, deserts, oceans, alpine zones, wetlands, tundra, volcanic regions, and urban areas.
- Discoverable destinations: ancient ruins, hidden cave networks, deep-ocean trenches, wildlife sanctuaries, lost cities, research observatories, crash sites, underground networks, volcanic calderas, aurora fields, alien artifacts, and orbital elevators.
- Region events: wildlife migrations, meteor showers, solar storms, severe weather, archaeological breakthroughs, unidentified signals, power failures, ecosystem recovery, and unstable anomalies.
- Each discovery has a stable ID, deterministic seed, recommended level, biome, local position, and optional equipment requirement.
- Discovery state can be marked and queried; Earth discovery state now connects to the local save subsystem.

### Player-facing Earth activities to build on this foundation

1. **Expedition loop:** scan a region, identify leads, prepare equipment, travel, investigate, document findings, and unlock follow-up locations.
2. **Living ecosystems:** animal migration, predator/prey behavior, nesting seasons, plant growth, ecological recovery, and conservation choices.
3. **Traversal variety:** climbing, cave navigation, underwater diving, gliding, vehicle exploration, and later orbital ascent.
4. **Mystery chains:** connect ruins, signals, crash sites, and artifacts into multi-stage investigations with optional story outcomes.
5. **Dynamic world:** weather windows, day/night-only discoveries, seasonal events, temporary anomalies, and changing access routes.
6. **Meaningful progression:** field tools, research knowledge, vehicle modules, exploration permits, and a player-built global discovery archive.
7. **Social-scale landmarks:** settlements, markets, safe hubs, research stations, abandoned infrastructure, and large-scale engineering projects.

These are gameplay directions, not all completed features. The current subsystem creates data records and event seeds; it does not yet render the landmarks, implement animal AI, create quest chains, or provide the equipment/vehicle systems.


## Visual, physics, and story direction

See [`VISUAL_PHYSICS_STORY_DESIGN.md`](VISUAL_PHYSICS_STORY_DESIGN.md) for the rendering tiers, optional desktop hardware ray tracing strategy, Chaos physics acceptance criteria, proposed story campaign, and candidate exploration systems. Android is configured for landscape orientation; 16:9 is the reference composition while viewport framing remains adaptive to device aspect ratios.

### Day/night lighting pass

- `AOCWorldEnvironment` now owns separate movable sun and moon directional lights. The sun follows the existing time-of-day curve; a restrained cool moon fill fades in as daylight falls and can be disabled independently for lower mobile scalability tiers.
- The moon is not registered as an atmosphere sun light, avoiding a second atmosphere-sun contribution. The current pass is a lighting foundation, not a physically accurate lunar ephemeris or a validated night-sky presentation.
- Runtime appearance, exposure stability, shadow cost, and Android GPU performance still require an Unreal Editor build and device profiling.

- Exposed `MoonlightIntensity`, `DayAmbientIntensity`, and `NightAmbientIntensity` as editor-tunable properties. The skylight fill now follows the same day/night blend without enabling real-time scene capture, preserving a lower-cost mobile baseline.
- These are lighting controls, not proof of final exposure or material response; the default map still needs authored assets and in-engine validation.
- Clear, overcast, foggy, and rain presets now adjust atmospheric fog and scale direct/ambient light. This is an atmospheric lighting response only: it does not yet create volumetric clouds, rain particles, wet-surface materials, wind-driven foliage, or weather audio.

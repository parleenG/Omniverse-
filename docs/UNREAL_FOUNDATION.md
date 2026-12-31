# Unreal Engine Foundation

## Project status

This branch introduces a native Unreal Engine C++ project alongside the original TypeScript prototype. The existing prototype remains untouched on `main`.

- Project: `OmniverseChronicles.uproject`
- Engine association: Unreal Engine 5.8
- Target: Android-first, landscape, third-person open world
- Initial runtime: native game module, default game mode, third-person character, spring-arm camera
- Input baseline: keyboard and gamepad mappings for development; mobile touch UI is a subsequent milestone

## Rendering strategy

The Android baseline must prioritize broad device compatibility and stable frame pacing. Do not make Nanite, Lumen, hardware ray tracing, or desktop-only renderer features mandatory. Build visual quality through mobile-compatible geometry, physically based materials, carefully authored lighting, atmospheric depth, foliage/terrain LODs, and controlled post-processing.

## First playable milestone

1. Open and compile the project in the target Unreal Engine version.
2. Create and commit a minimal test map and required project assets.
3. Add a third-person mesh/animation set with valid licensing.
4. Implement landscape-oriented touch controls and Android input.
5. Establish device scalability tiers and profile on representative Android hardware.
6. Build the first photorealistic environment slice before expanding world systems.

## Validation boundary

The source files have been added to GitHub, but this project has not yet been compiled or launched in Unreal Editor. A successful GitHub commit is not evidence of a successful Unreal build. Strata's supported engine version and project conversion/build compatibility must be confirmed during the first cloud build.


## Universe architecture milestone

The runtime now includes `UOCUniverseDirector`, a `UWorldSubsystem` that generates deterministic, seed-based sector catalogues. Each generated sector can contain a star, multiple planets, and low-frequency black-hole and wormhole records. Planet records carry procedural seeds, parent-star IDs, and optional civilization tiers.

The game's Type 0-10 civilization scale is a fictional progression system for worldbuilding; it is not a scientifically established extension of the Kardashev scale.

### Scale and streaming rules

- Keep the universe catalogue lightweight: store coordinates and descriptors, not a loaded actor for every celestial body.
- Generate sectors deterministically from the universe seed and sector coordinate.
- Load detailed planetary surfaces, orbital scenes, and local simulation only when the player approaches or selects a destination.
- Use floating-origin / local-coordinate rebasing before implementing interstellar traversal at large distances.
- Treat wormholes as explicit travel links and black holes as specialized high-risk destinations, not ordinary planets.

This is the data foundation only. It does not yet render a galaxy map, stream planet surfaces, implement spacecraft, or make every celestial body physically explorable.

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

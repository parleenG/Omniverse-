# Omniverse Chronicles

A third-person open-world exploration game with a persistent, never-ending story and an Earth-to-multiverse setting.

## Active development branch

All current work is isolated on `unreal-foundation`. The `main` branch is not modified.

## Engine strategy

- **Primary production target:** Unreal Engine 5.8 for the full game pipeline, high-fidelity environment authoring, Chaos physics, world streaming and scalable platform builds.
- **Mobile/browser experiment:** Three.js + Vite in `WebEnvironment/`. This is a real source implementation of the first Earth exploration slice, not yet a proven replacement for Unreal.

## Earth exploration slice

Current browser implementation includes:
- Seeded procedural hills, ridges, biome colour variation and tiled procedural ground detail.
- Animated river ribbon, riverbanks and a small cascade landmark.
- Instanced tree canopy, rocks and meadow ground cover with lower mobile density.
- Distant mountain horizon, day/night lighting, moon and night stars.
- Procedural cloud banks, rain particles, overcast and mist weather.
- Third-person explorer, follow camera, jump, keyboard movement, touch joystick and touch camera.
- Nine authored landmarks, wildlife ambience, proximity-based discovery and a persistent local field journal.
- Discovery-driven story stages: The Living Archive, The Listening Forest, Beneath the Current, The Empty City, A Shared Sky and Beyond the Blue.
- Sixteen deterministic universes with distinct generation laws, on-demand adjacent galaxy-sector charting, nebula/system previews, black-hole and wormhole anomalies, cross-sector navigation and wormhole-based universe transit.
- Playable non-combat survey craft flight with steering, altitude control, boost, planetary scans and local save state.
- Proximity-gated landing on solid worlds, endlessly streamed planetary terrain chunks, biome-specific atmospheric effects, third-person surface exploration and persistent sector-based survey discoveries.
- Endless deterministic surface survey signals, civilization observations and a cross-world discovery ledger in the Field Journal.

## Run and build

```bash
npm install
npm run dev:web
```

```bash
npm run build:web
npm run test:web
```

The web prototype is designed for landscape orientation. Mobile rendering uses a conservative pixel-ratio and instance budget.

## Story mode

See `docs/NEVER_ENDING_STORY_MODE.md` for the never-ending story architecture, exploration loops, procedural investigations and universe-scale expansion. There is no final campaign-ending state.

## Production asset plan

See `docs/ENVIRONMENT_ASSET_MANIFEST.md` for the CC0 asset shortlist and mobile texture/LOD policy. The repository does not yet contain the scanned production models or full PBR texture sets; the current scene still uses procedural fallback geometry and materials.

## Unreal environment foundation

The Unreal project contains seeded procedural terrain, a river surface, biome-aware foliage placement hooks, a dynamic day/night and weather actor, a TPS player foundation, Editor-side material generation scripts, an optional `AOCPlanetSurfaceStreamer` actor, deterministic wormhole-sector resolution in `UOCUniverseDirector`, a local save subsystem for discoveries, journal entries, completed leads, universe seed and player position, and `UOCNarrativeDirector` with `AOCExpeditionBeaconManager` for persistent, repeatable exploration-lead batches that advance as leads are completed. The native starting region spawns proximity-based discovery beacons that write to the Field Journal. `AOCGameMode::bUseStreamedPlanetTerrain` can select the streamed planar surface at startup; the default remains the finite Earth valley.

## Verification boundary

The source and a GitHub Actions build/test workflow are committed. Recent Actions attempts fail before runner allocation (`runner_id: 0`, no steps), so no source tests or browser build have executed successfully in CI. No physical Android test has been performed. The Unreal project has not been compiled or visually validated in Unreal Editor. The current Three.js environment is a substantial playable-source prototype, not a finished photorealistic production level.

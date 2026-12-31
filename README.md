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
- Five authored landmarks, wildlife ambience, proximity-based discovery and a persistent local field journal.
- Discovery-driven story stages: The Living Archive, The Listening Forest, Beneath the Current, The Empty City, A Shared Sky and Beyond the Blue.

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

See `docs/NEVER_ENDING_STORY_MODE.md` for the persistent narrative director, recurring characters, exploration loops, procedural investigations and universe-scale expansion. There is no final campaign-ending state.

## Production asset plan

See `docs/ENVIRONMENT_ASSET_MANIFEST.md` for the CC0 asset shortlist and mobile texture/LOD policy. The repository does not yet contain the scanned production models or full PBR texture sets; the current scene still uses procedural fallback geometry and materials.

## Unreal environment foundation

The Unreal project contains seeded procedural terrain, a river surface, biome-aware foliage placement hooks, a dynamic day/night and weather actor, a TPS player foundation and Editor-side material generation scripts.

## Verification boundary

The source and a GitHub Actions build/test workflow are committed, but no successful CI run or physical Android test has been confirmed in this development session. The Unreal project has not been compiled or visually validated in Unreal Editor. The current Three.js environment is a substantial playable-source prototype, not a finished photorealistic production level.

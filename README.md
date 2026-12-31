# Omniverse Chronicles

A third-person open-world exploration game with a persistent, never-ending story and an Earth-to-multiverse setting.

## Active development branch

All current work is isolated on `unreal-foundation`. The `main` branch is not modified.

## Engine strategy

- **Primary production target:** Unreal Engine 5.8, selected for the full game pipeline, high-fidelity environment authoring, physics, world streaming and scalable platform builds.
- **Mobile experiment:** Three.js + Vite browser prototype in `WebEnvironment/`. This tests a low-friction Android launch path and a lighter rendering budget; it is not yet a replacement for Unreal.

## Three.js environment prototype

The prototype includes procedural terrain, a meandering river, instanced vegetation/rocks, day-night lighting, fog, cloud layers, rain, a third-person explorer, keyboard controls and mobile touch controls.

Run locally:
```bash
npm install
npm run dev:web
```

Build:
```bash
npm run build:web
```

See:
- `WebEnvironment/README.md`
- `WebEnvironment/QUALITY_TIERS.md`
- `docs/THREEJS_MOBILE_EVALUATION.md`
- `docs/ENVIRONMENT_PIPELINE.md`

## Unreal environment foundation

The Unreal project contains seeded procedural terrain, a river ribbon, biome-aware foliage placement hooks, a dynamic day/night and weather actor, a TPS player foundation and Editor-side material generation scripts.

## Current verification boundary

The Three.js source and build workflow have been committed, but no successful CI run or physical Android test has been confirmed in this development session. The Unreal project has not been compiled or visually validated in Unreal Editor. Procedural fallback vegetation is not photoreal scanned foliage; production assets, PBR terrain textures, streaming/LOD and device profiling remain required.

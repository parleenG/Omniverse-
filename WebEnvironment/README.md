# Three.js Earth Environment Prototype

This is an isolated browser/mobile rendering experiment. It does not replace the Unreal Engine project.

## Run
- Install repository dependencies with `npm install`.
- Start with `npm run dev:web`.
- Build static output with `npm run build:web`.

## Implemented in this prototype
- 16:9-oriented full-screen third-person scene with responsive viewport.
- Seeded procedural terrain with hills, ridges, biome colour variation and a meandering river valley.
- Animated time-of-day lighting, atmospheric fog and selectable clear/overcast/mist presentation.
- Instanced tree canopy/trunk and rock scatter with density reduced for touch devices.
- Third-person explorer, follow camera, keyboard movement, touch joystick, touch look and jump.
- Optional local GLB loading slots under `public/assets/environment`.

## Asset policy
The procedural fallback meshes are deliberately lightweight placeholders, not photorealistic scanned assets. For production visual quality, import properly licensed GLB assets and PBR textures. Poly Haven publishes CC0 assets; keep the downloaded asset's original license/source record beside each imported file. The runtime does not fetch third-party models automatically.

## Important limitations
- Terrain generation is a visual prototype; it is not a planet-scale streamed world.
- The water ribbon is not fluid simulation.
- Character movement uses a simple height-field ground constraint, not a full rigid-body physics engine.
- Foliage fallback is stylized geometry, not scanned photogrammetry.
- No Android device benchmark, browser compatibility matrix, build or visual QA has been completed yet.
- Three.js/WebGL2 can provide an accessible mobile path, but this prototype does not establish parity with Unreal Engine 5's high-end rendering.
- Use Unreal as the primary high-fidelity game target until measured mobile results prove otherwise.

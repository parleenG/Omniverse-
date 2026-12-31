# Three.js Earth Environment

A mobile-first third-person exploration slice for Omniverse Chronicles. This remains an alternative browser implementation; Unreal Engine 5 stays the primary production target until measured Android results justify a change.

## Run

```bash
npm install
npm run dev:web
```

Build and test:

```bash
npm run build:web
npm run test:web
```

## Controls
- Desktop: WASD/arrow keys to move, mouse drag to look, Space to jump, E to investigate.
- Touch: left joystick to move, right-side drag zone to look, arrow button to jump, on-screen Investigate prompt to discover sites.
- Use the weather button to cycle clear, overcast, rain and mist.
- Use the time button to pause/resume the day-night cycle.
- Open Field Journal to review discoveries saved on this device.

## Current environment systems
- Deterministic procedural terrain, vertex-colour biomes and tiled detail texture.
- Meandering river ribbon with animated surface movement and riverbank edging.
- Instanced trees, rocks and meadow ground cover.
- Distant mountain silhouette, moon and night stars.
- Dynamic sun, fog, cloud bank, rain and mist.
- Nine authored landmarks with distinct architecture and story fragments.
- Ambient wildlife groups, proximity-based discovery, story stage progression and local save persistence.
- Optional local GLB slots at `public/assets/environment/tree_01.glb` and `rock_01.glb`.

## Known limitations
- Foliage and rocks are still procedural fallback geometry; no scanned model pack has been imported.
- Terrain is a single finite mesh, not planet-scale streamed terrain.
- River movement is a visual shader effect, not fluid simulation.
- Character grounding is a simplified height-field controller, not a full rigid-body character system.
- Wildlife is ambient placeholder behaviour, not a full ecology simulation.
- Story discovery is a first-slice implementation; the full narrative director and character memory systems are documented but not implemented.
- No physical Android performance test, browser compatibility test or successful CI result has yet been verified.

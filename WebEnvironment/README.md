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
- Open Field Journal to review Earth discoveries saved on this device.
- Open Cosmos Atlas, choose a universe and galaxy, select a star system, then launch the survey craft.
- Spaceflight: WASD/arrow keys steer, Space/E rise, Q descends, Shift boosts; touch controls are on-screen.
- Use the in-flight destination selector to jump between systems in recently charted galaxy sectors; sectors containing a wormhole anomaly can transit to the next universe in the multiverse catalogue.
- Approach a solid planet and use LAND when the proximity indicator enables it. Gas giants are catalogued but cannot be landed on.
- Planet surface: WASD/arrows move, mouse or touch drag looks, Space jumps; approach signal markers and investigate. Use Return to Orbit to resume flight.

## Space and planetary exploration
- Sixteen deterministic fictional universes, each with a 3×3×3 neighbourhood of galaxy sectors in the initial catalogue.
- Each universe applies its own deterministic generation rules for gravity scale, preferred planet kinds, civilization frequency and wormhole/black-hole rates. Sectors contain generated star systems, planetary bodies, fictional civilization tiers and optional spacetime anomalies.
- Cosmos Atlas displays system catalogues and animated 3D system previews with nebula fields and visualized wormhole and black-hole anomalies; chart adjacent sectors repeatedly to extend the galaxy map on demand, then jump between charted systems across the active universe.
- Survey craft flight is a playable non-combat navigation mode with steering, altitude control, boost, target range and proximity-gated scans.
- Solid planets transition into a third-person surface scene with deterministic terrain chunks streamed around the explorer, biome tinting, instanced vegetation/rocks, ambient biome-tinted glider fauna and endlessly streamed, sector-specific investigation signals.
- Surface survey records persist locally by planet ID; new survey sites stream in as the explorer crosses terrain chunks and feed the cross-world discovery ledger in the Field Journal.
- Flight position and survey scans persist per star system; charted galaxy sectors and the last selected universe/sector persist; planetary position and survey records persist per planet. Planetary terrain chunks stream indefinitely across a procedural plane, but the world is not yet a curved spherical surface with poles, orbital-scale geography or global biomes.

## Current Earth environment systems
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
- The Earth valley remains a single finite mesh; off-world planetary terrain uses streamed chunk meshes.
- River movement is a visual shader effect, not fluid simulation.
- Character grounding is a simplified height-field controller, not a full rigid-body character system.
- Wildlife is ambient placeholder behaviour, not a full ecology simulation.
- Story discovery now includes repeatable expedition leads and endless sector-based survey signals; recurring character memory, a full dependency-aware quest graph and persistent ecology simulation remain future work.
- Planetary surfaces stream across an effectively unbounded plane, not a seamless spherical planet; spherical curvature, poles, global geography and orbital-to-ground continuity remain future work.
- Spaceflight uses stylised procedural geometry and simplified navigation physics, not spacecraft simulation.
- No physical Android performance test or browser compatibility test has yet been verified; CI must complete before treating the browser build as validated.

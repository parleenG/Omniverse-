# Omniverse Chronicles — Three.js Mobile

**Active development branch:** `threejs-mobile`  
**Runtime:** Three.js + TypeScript + Vite + WebGL  
**Product:** Offline-first, strictly single-player exploration game  
**Target:** Android mobile browsers first, landscape play

Omniverse Chronicles is an ambitious solo space-exploration game in active development. The current repository contains a playable prototype and several connected progression systems; it is not yet a finished or release-ready AAA game.

## Current playable systems

- Procedural Earth environment and spherical planetary surfaces with distinct biomes.
- Celestial atlas with planets, moons, exoplanets, star-system and galaxy markers, wormhole and black hole scenes.
- Manual spacecraft flight with acceleration, inertia, boost, braking, fuel, simplified atmospheric approach, landing and takeoff.
- Earth and planetary resource gathering, environmental exposure, cargo limits and reserve fuel canisters.
- Engineer-led shipyard with selectable/configurable blueprints, material deposits, construction progress and owned-ship switching.
- Civilization research progression and basic planetary production facilities.
- Player orbital station with docking, refuelling, repair, sample storage and research modules.
- Local browser save for prototype campaign progress, fleet, resources, surveys, timeline choices and station state.
- Basic timeline-era visuals and persistent paradox branch choice.
- Persistent first-expedition objective tracker with exact starter material requirements and stage-aware engineer guidance.
- Save-data validation for inventory, blueprint deposits, fleet, station, timeline and collection state, with visible local-save failure feedback.
- Mobile touch controls, adaptive renderer resolution and performance telemetry.

## Development status

See [the repository audit and execution plan](docs/PROJECT_AUDIT_AND_EXECUTION_PLAN.md) for the verified implementation inventory, gaps, dependency-ordered phases and acceptance gates.

The current CI pipeline runs dependency installation, TypeScript typechecking, deterministic station/workshop/blueprint/tutorial/save tests, a Vite HTTP server smoke test and a production build. Legacy TypeScript tests remain excluded while their older modules are migrated. CI does not validate the complete game loop or physical Android-device performance.

## Run locally

```bash
npm install
npm run dev
```

Open the Vite URL in a modern browser. Run checks with:

```bash
npm run typecheck
npm test
npm run build
```

## Product guardrails

- Single-player only. No multiplayer, co-op, matchmaking, PvP or player networking.
- Core campaign progression must work offline and must not require an account.
- Three.js is the active engine/runtime. Unreal work remains isolated on `unreal-foundation`.
- Space travel is manually piloted; planets are not reached through teleport buttons.
- Engineers construct selected ship blueprints after the player submits materials.
- Resource intelligence reveals broad regions and directions, not exact deposit locations.
- No paid asset, subscription, hosted GPU or paid build dependency without explicit approval.

## Known release gaps

The campaign, NPC dialogue, mission progression, physics, visual asset quality, audio, save recovery, accessibility, automated gameplay E2E coverage, Android runtime testing and installable release pipeline are still incomplete. Procedural visuals are prototypes and must not be described as photorealistic without target-device inspection.

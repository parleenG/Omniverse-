# System Documentation

Visual asset and renderer reference library: [`docs/visual-references/earth-photorealism.md`](../visual-references/earth-photorealism.md). Index

**Project:** Omniverse Chronicles  
**Active branch:** `threejs-mobile`  
**Runtime:** Three.js + TypeScript + Vite + WebGL  
**Product constraints:** Android-first, offline-first, single-player

This directory is the system-level engineering handbook. Each subsystem gets its own document describing its purpose, source-of-truth files, public interfaces, runtime flow, dependencies, persistence, tests, performance constraints, known gaps and safe change procedure.

## Working rules

1. Work on one system at a time. Finish its implementation, tests, documentation and CI verification before moving to the next system.
2. Read the existing implementation before changing it. Extend the current architecture; do not recreate an existing system.
3. Keep documentation aligned with code. Update the relevant system document in the same work sequence as code changes.
4. Mark a capability **implemented**, **prototype**, **planned** or **unverified** accurately. A passing unit test is not proof of a complete playable feature or Android performance.
5. Do not silently change system contracts or cross-system interfaces. Record the impact in the relevant documents.
6. Preserve offline-first and single-player scope. No multiplayer, co-op, matchmaking, PvP or player networking.
7. Keep the active work on `threejs-mobile`. Do not modify `main` or `unreal-foundation`.
8. Do not introduce paid assets, services, subscriptions or hosted build dependencies without explicit approval.

## System document register

All 18 dedicated files now exist. System 01 is fully documented from the current source. Systems 02–18 are structured scaffolds: their source paths, interfaces, implementation state and acceptance criteria must be audited and filled in when each becomes the active system. A scaffold is not an implementation claim.

| Order | System | Dedicated document | Status |
|---:|---|---|---|
| 01 | Earth environment: terrain, water, foliage, sky and lighting | [01-earth-environment.md](01-earth-environment.md) | Code milestone implemented and CI passing; Android visual/performance acceptance gate open |
| 02 | Planetary surfaces, biomes, resources and local atmosphere | [02-planetary-surfaces.md](02-planetary-surfaces.md) | Scaffold; audit after System 01 |
| 03 | Celestial atlas: stars, planets, moons, nebulae, black holes and wormholes | [03-celestial-atlas.md](03-celestial-atlas.md) | Scaffold; audit when active |
| 04 | Renderer: materials, lighting, shadows, post-processing and quality tiers | [04-renderer-and-quality.md](04-renderer-and-quality.md) | Scaffold; audit when active |
| 05 | Spacecraft models, materials, cockpit and visual effects | [05-spacecraft-visuals.md](05-spacecraft-visuals.md) | Scaffold; audit when active |
| 06 | Orbital station visuals, modules and docking presentation | [06-orbital-station.md](06-orbital-station.md) | Scaffold; audit when active |
| 07 | Player flight, landing, takeoff and navigation | [07-flight-and-navigation.md](07-flight-and-navigation.md) | Scaffold; audit when active |
| 08 | Touch controls, input mapping and camera | [08-input-and-camera.md](08-input-and-camera.md) | Scaffold; audit when active |
| 09 | Resource placement, scanning and collection | [09-resources-and-scanning.md](09-resources-and-scanning.md) | Scaffold; audit when active |
| 10 | Ship blueprints, workshop, deposits and construction | [10-shipyard-and-fleet.md](10-shipyard-and-fleet.md) | Scaffold; audit when active |
| 11 | Civilization research, facilities and production | [11-civilization-progression.md](11-civilization-progression.md) | Scaffold; audit when active |
| 12 | Local saves, schema migration and recovery | [12-save-and-persistence.md](12-save-and-persistence.md) | Scaffold; audit when active |
| 13 | First expedition, quests, story and timeline | [13-campaign-and-story.md](13-campaign-and-story.md) | Scaffold; audit when active |
| 14 | Weather, seasons and environmental events | [14-weather-and-environment.md](14-weather-and-environment.md) | Scaffold; audit when active |
| 15 | Physics, collision, character movement and interaction | [15-physics-and-collision.md](15-physics-and-collision.md) | Scaffold; audit when active |
| 16 | HUD, menus, panels and accessibility | [16-ui-and-accessibility.md](16-ui-and-accessibility.md) | Scaffold; audit when active |
| 17 | Audio, feedback and presentation | [17-audio-and-feedback.md](17-audio-and-feedback.md) | Scaffold; audit when active |
| 18 | Build, CI, browser testing and Android release | [18-build-and-release.md](18-build-and-release.md) | Scaffold; audit when active |

## Project-level references

- [Repository README](../../README.md) — project overview, current prototype capabilities and local commands.
- [Architecture blueprint](../../ARCHITECTURE_BLUEPRINT.md) — original broad architecture reference; check this against the active Three.js implementation before relying on it.
- [Repository audit and execution plan](../PROJECT_AUDIT_AND_EXECUTION_PLAN.md) — current implementation inventory, gaps, phase priorities and exit gates.
- [Three.js development roadmap](../THREEJS_DEVELOPMENT_ROADMAP.md) — engine-specific development direction.
- [Single-player gameplay contract](../SINGLE_PLAYER_GAMEPLAY_CONTRACT.md) — non-negotiable product rules.

## Current execution focus

The visual-world milestone remains Phase 0 and is the active priority. System 01 (Earth environment) is the only active system. Systems 02–18 have dedicated documentation scaffolds but must not be implemented in parallel. Finish System 01's visual tasks, tests, documentation and CI verification before moving to System 02. Android visual inspection remains a separate required validation gate.

# System Documentation Index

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

The files below are created in dependency order. A document is added when that system is taken up for its focused implementation pass; it must be based on the actual source, not assumptions.

| Order | System | Dedicated document | Status |
|---:|---|---|---|
| 01 | Earth environment: terrain, water, foliage, sky and lighting | [01-earth-environment.md](01-earth-environment.md) | Documented; lake animation and instanced foliage wind added, CI passed |
| 02 | Planetary surfaces, biomes, resources and local atmosphere | [02-planetary-surfaces.md](02-planetary-surfaces.md) | Next |
| 03 | Celestial atlas: stars, planets, moons, nebulae, black holes and wormholes | [03-celestial-atlas.md](03-celestial-atlas.md) | Queued |
| 04 | Renderer: materials, lighting, shadows, post-processing and quality tiers | [04-renderer-and-quality.md](04-renderer-and-quality.md) | Queued |
| 05 | Spacecraft models, materials, cockpit and visual effects | [05-spacecraft-visuals.md](05-spacecraft-visuals.md) | Queued |
| 06 | Orbital station visuals, modules and docking presentation | [06-orbital-station.md](06-orbital-station.md) | Queued |
| 07 | Player flight, landing, takeoff and navigation | [07-flight-and-navigation.md](07-flight-and-navigation.md) | Queued |
| 08 | Touch controls, input mapping and camera | [08-input-and-camera.md](08-input-and-camera.md) | Queued |
| 09 | Resource placement, scanning and collection | [09-resources-and-scanning.md](09-resources-and-scanning.md) | Queued |
| 10 | Ship blueprints, workshop, deposits and construction | [10-shipyard-and-fleet.md](10-shipyard-and-fleet.md) | Queued |
| 11 | Civilization research, facilities and production | [11-civilization-progression.md](11-civilization-progression.md) | Queued |
| 12 | Local saves, schema migration and recovery | [12-save-and-persistence.md](12-save-and-persistence.md) | Queued |
| 13 | First expedition, quests, story and timeline | [13-campaign-and-story.md](13-campaign-and-story.md) | Queued |
| 14 | Weather, seasons and environmental events | [14-weather-and-environment.md](14-weather-and-environment.md) | Queued |
| 15 | Physics, collision, character movement and interaction | [15-physics-and-collision.md](15-physics-and-collision.md) | Queued |
| 16 | HUD, menus, panels and accessibility | [16-ui-and-accessibility.md](16-ui-and-accessibility.md) | Queued |
| 17 | Audio, feedback and presentation | [17-audio-and-feedback.md](17-audio-and-feedback.md) | Queued |
| 18 | Build, CI, browser testing and Android release | [18-build-and-release.md](18-build-and-release.md) | Queued |

## Project-level references

- [Repository README](../../README.md) — project overview, current prototype capabilities and local commands.
- [Architecture blueprint](../../ARCHITECTURE_BLUEPRINT.md) — original broad architecture reference; check this against the active Three.js implementation before relying on it.
- [Repository audit and execution plan](../PROJECT_AUDIT_AND_EXECUTION_PLAN.md) — current implementation inventory, gaps, phase priorities and exit gates.
- [Three.js development roadmap](../THREEJS_DEVELOPMENT_ROADMAP.md) — engine-specific development direction.
- [Single-player gameplay contract](../SINGLE_PLAYER_GAMEPLAY_CONTRACT.md) — non-negotiable product rules.

## Current execution focus

The visual-world milestone remains Phase 0 and is the active priority. System 01 (Earth environment) is the first focused documentation and implementation unit. Do not move to another system until its current change set has tests and a successful CI result. Android visual inspection remains a separate required validation gate.

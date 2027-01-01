# Omniverse Chronicles — Repository Audit & Execution Plan

**Audit baseline:** 2027-01-01  
**Active branch:** `threejs-mobile`  
**Engine/runtime:** Three.js 0.182 + TypeScript + Vite + WebGL, Android-browser-first  
**Product mode:** Offline-first, strictly single-player  
**Status:** Active prototype; not release-ready

This document is the execution source of truth for the active Three.js branch. The older `implementation-task-list.json` is a historical concept backlog: it assumes Expo/React Native, cloud saves, raid mechanics and other scope that does not match the current product contract. Do not implement those items literally without a deliberate architecture decision. In particular, no multiplayer, cloud-save dependency, matchmaking, co-op, PvP, lobby, or player-to-player systems.

## 1. Audit snapshot

### Implemented foundations (prototype-level)
- Three.js scene, WebGL renderer, Vite build, adaptive device-pixel ratio and FPS/render telemetry.
- Procedural Earth environment, spherical biome surfaces, terrain sampling, instanced props and basic visibility/LOD optimizations.
- Celestial atlas with solar-system bodies, moons, fictional exoplanets, star-system markers, galaxy markers, nebula, black hole and wormhole.
- Manual ship flight with thrust, inertia, boost/brake, fuel, simplified atmospheric drag, landing/takeoff transitions and destination selection.
- Earth resource collection, rare planetary resources, cargo limits, reserve fuel canisters, suit exposure and repairs.
- Engineer-led blueprint workshop, configurable ship stats, 120 generated blueprint variants across 12 families, construction deposits/progress and owned fleet switching.
- Civilization research tiers, basic planetary facilities and passive production.
- Local browser save for the active prototype, surveys, timeline choice, ship/fleet and station state.
- Timeline era palettes and a small persistent paradox branch choice.
- Player orbital station with CORE, FUEL_DEPOT, REPAIR_BAY, CARGO_VAULT and SCIENCE_LAB modules; docking and service actions.
- A single-player/offline-first gameplay contract.

### Incompletely integrated or prototype-only
- Station services and docking have code paths but lack automated gameplay tests and device validation.
- Ship flight is an arcade approximation: no robust orbital mechanics, gravity wells, full collision/damage model, thermal simulation or flight autopilot.
- Planet surfaces are procedural and stylized; no high-resolution streamed terrain or authored photoreal asset sets.
- The atlas is schematic, not astronomical scale; galaxy travel and star systems are destination markers rather than complete navigable simulations.
- Civilization tiers/facilities do not yet simulate autonomous populations, logistics, diplomacy, colonies or megastructures.
- Story/dialogue/quest modules exist, but the active playable scene does not yet run a complete campaign with NPC dialogue, quest objectives, consequences and authored mission progression.
- Combat, character archetypes, AI consciousness, weather, ECS, advanced rendering and IndexedDB save modules exist as separate/legacy systems; they are not proven integrated into the active game loop.
- Active prototype save uses browser localStorage. The separate IndexedDB save subsystem is not the active save path.
- No complete settings/accessibility flow, audio pipeline, tutorial, pause flow or full inventory management experience.
- No automated end-to-end tests of the actual game loop.

### Validation gaps
- Current GitHub Actions checks dependency install, TypeScript typecheck and Vite production build only.
- TypeScript `include` currently checks `src/main.ts`, `src/game/**/*.ts` and `src/world/**/*.ts`; much of the legacy source tree is not covered.
- The repository contains a small set of Node tests, but package scripts do not currently expose a unified test command and the tests do not cover the new station/shipyard/exploration loop.
- No verified Android browser playtest, frame-time profiling, memory profiling, APK/AAB, Play Store package or signed release build exists.
- A green CI run must never be described as proof of gameplay correctness or Android compatibility.

## 2. Corrected last task — orbital station
- [x] Reconcile station placement with the Earth takeoff orbital lane. The takeoff target is Earth position + 38 world units; the animation loop had been resetting the station to +12. Corrected the loop to +38 in commit `14b0e8c`.
- [x] Add deterministic automated tests for station construction gates/costs and service rules: docking thresholds, refuelling, repair eligibility/cost thresholds, cargo storage capacity, retrieval limits and research conversion.
- [ ] Validate docking/undocking transitions, service gating, station visibility and save/restore in browser E2E.
- [ ] Verify station guidance and controls at Android touch viewport sizes.

## 3. Dependency-ordered execution phases

### Phase A — Stabilize the existing playable loop
**Goal:** Make the current prototype internally consistent before adding breadth.

- [ ] Extract station economy/service rules into testable pure functions.
- [ ] Add unit tests for station module prerequisites, resource costs, fuel cap, repair gating, cargo capacity and sample conversion.
- [x] Add deterministic catalogue tests for all 120 blueprint variants, unique IDs, material requirements, progression/stat bounds and broad-region material intel. Full workshop deposit/timer/fleet-switch restoration tests remain open.
- [x] Validate restored inventory, workshop deposits, station modules/storage, infrastructure, collection indices, blueprint identifiers, ship configurations, fleet records and timeline enums; add sanitization tests. Save schema v2 is now explicit, with v1 fallback migration on load; the HUD reports successful saves and storage-full/unavailable failures.
- [x] Guard active localStorage reads/writes against malformed JSON and restricted-storage exceptions; add unit tests for corrupt/missing saves and unavailable storage.
- [ ] Fix coordinate-space inconsistencies between atlas, Earth surface, ship, station and destination navigation.
- [x] Add a single test command and CI test job; retain typecheck and production build. The current Node-native command runs the verified `.mjs` tests. The legacy `.ts` suite was re-evaluated with a TypeScript loader and still has type-only import/runtime-export mismatches and behavioral failures; it remains outside the release test command until those legacy modules are migrated and corrected.
- [x] Add a Vite HTTP smoke test for the game shell and main module delivery. Browser interaction coverage for shipyard open/close, build, launch, land, collect, takeoff, dock, service and reload remains open.

**Exit gate:** All deterministic economy/state tests pass; critical loop smoke tests pass; no known coordinate or persistence blocker.

### Phase B — Complete the single-player campaign loop
**Goal:** Give the player a coherent reason to explore and progress.

- [x] Add a persistent first-expedition objective tracker covering the exact starter material mix, engineer construction, manual launch, planetary landing, rare-sample collection and return to Earth. Stage-aware engineer guidance now reinforces each objective; a richer voiced tutorial, contextual control highlights and skip/replay controls remain open.
- [ ] Build a mission/contract runtime for exploration, surveying, delivery, station construction and story events.
- [ ] Integrate quest objectives with actual collection, landing, dialogue, construction and timeline events.
- [ ] Add authored NPC engineer dialogue and station service feedback (local deterministic content; no remote LLM dependency).
- [ ] Add a campaign journal, active objective tracker and clear reward feedback.
- [ ] Add world-specific resource respawn/renewal rules and clear regional search intel (area/direction only, never exact deposit coordinates).
- [ ] Add progression gates that ensure the player can reach the materials needed for the next ship without soft-locking.
- [x] Persist and normalize first-expedition objective progress alongside fleet, station and timeline state. Broader campaign/NPC/quest graph persistence remains open.

**Exit gate:** A new player can complete a guided first expedition, return, upgrade, unlock a new destination and continue the campaign after reload.

### Phase C — Deepen flight, exploration and world simulation
**Goal:** Turn destination markers into meaningful exploration.

- [ ] Replace the approximate round-trip fuel estimate with route/thrust-aware fuel budgeting and a clear return-safety warning.
- [ ] Improve flight model with acceleration curves, braking, destination-relative velocity, gravity assist and safe orbital approach.
- [ ] Add meaningful collision response and hull damage; distinguish entry heat telemetry from actual damage.
- [ ] Add surface traversal collision, slope handling, fall/impact response and consistent player altitude on spherical terrain.
- [ ] Add a small number of authored, polished landing zones and points of interest before expanding procedural scale.
- [ ] Add locally simulated wildlife/NPC activity and environmental events with bounded mobile CPU budgets.
- [ ] Expand the station into a solo progression hub; introduce additional NPC-run outposts only when the first station loop is stable.
- [ ] Add colony/industrial gameplay as a focused resource chain, not a complex spreadsheet simulator.

**Exit gate:** Repeated expeditions are mechanically reliable, legible and persist correctly.

### Phase D — Visual and audio production
**Goal:** Raise visual quality without breaking Android performance.

- [ ] Establish quality tiers and a reproducible mobile performance benchmark scene.
- [ ] Add authored PBR material sets, normal/roughness maps, environment lighting and consistent color management.
- [ ] Improve sky/atmosphere, cloud layers, water, terrain transitions, shadows and post-processing using WebGL-compatible paths.
- [ ] Add chunked terrain/LOD streaming and profile before introducing expensive effects.
- [ ] Add character rig/animation and a consistent ship asset pipeline.
- [ ] Add original ambient audio, UI feedback and adaptive music with user-controlled volume settings.
- [ ] Profile GPU/CPU frame time, memory, thermal behavior and battery impact on real Android hardware.

**Exit gate:** Visual improvements are measured on target hardware; quality tiers remain stable under realistic mobile budgets. Do not claim photorealism until the rendered build has been inspected on-device.

### Phase E — UX, accessibility and reliability
**Goal:** Make the game understandable and robust.

- [ ] Add title screen, new campaign, continue, pause, settings and save-slot management.
- [ ] Add remappable touch controls, adjustable sensitivity, scalable touch targets and readable HUD options.
- [ ] Add audio/subtitle/accessibility settings and safe-area/landscape handling.
- [ ] Add autosave indicators, save recovery and graceful storage quota handling.
- [ ] Add offline/PWA install support and cache/version update strategy.
- [ ] Add privacy/security review; no secrets or mandatory account/network requirement.

**Exit gate:** New/returning players can navigate all essential menus and play offline without losing campaign data.

### Phase F — Release engineering
**Goal:** Deliver a verified mobile product, not just a source repository.

- [ ] Add unit, integration, browser E2E and performance regression suites.
- [ ] Expand CI to run all relevant checks and report exact coverage.
- [ ] Test supported Android browsers and representative low/mid-range hardware.
- [ ] Resolve crashes, memory leaks, touch issues and thermal/performance regressions.
- [ ] Produce an installable PWA first. Evaluate a native Android wrapper only after the browser build is stable and without requiring paid services.
- [ ] Build and test any APK/AAB on a verified Android-capable build path; document signing and install steps.
- [ ] Prepare release notes, privacy disclosures, known limitations and rollback plan.

**Exit gate:** Reproducible build, tested install/update path, all critical E2E flows passing and no known release-blocking defects.

## 4. Scope guardrails
- Single-player only; NPCs and simulated civilizations provide world activity.
- Offline-first; core campaign progression must not depend on servers or accounts.
- Three.js + TypeScript + Vite is the active engine/runtime. Do not reintroduce Unreal or switch to Expo/React Native without an explicit architecture review.
- Manual spacecraft travel is a core pillar; do not replace it with planet teleport buttons.
- Blueprint selection and material submission remain player-friendly; engineers perform construction.
- Material intel reveals broad regions and directions, never exact resource spawn coordinates.
- No paid assets, subscriptions, hosted GPUs, cloud build credits or external services without explicit approval.
- Keep `main` and `unreal-foundation` untouched; all active development stays on `threejs-mobile`.

## 5. Current work queue
1. Complete browser-level station docking/service and save-restore validation (Phase A).
2. Add a focused test harness and cover station + shipyard economy (Phase A).
3. Audit and harden the active local save path (Phase A).
4. Integrate a real first expedition/tutorial + mission runtime (Phase B).
5. Build out campaign progression and story content (Phase B).
6. Improve flight/surface simulation (Phase C).
7. Improve art, audio and mobile profiling (Phase D).
8. Complete UX/accessibility/offline delivery (Phase E).
9. Release validation and Android install path (Phase F).

This plan is intentionally honest: “complete the whole game” means completing and validating every exit gate above. A source-code feature, a successful CI build and a tested playable release are three different states.

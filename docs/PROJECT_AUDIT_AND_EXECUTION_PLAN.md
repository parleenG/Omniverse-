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

### Phase 0 — Complete the visual world first (highest priority)
**Goal:** Build the full Three.js visual presentation of the game before returning to campaign breadth or secondary gameplay systems.

- [x] Add a reusable Fresnel atmosphere shell and procedural animated cloud deck to planetary surface scenes.
- [x] Replace flat-only atlas planet colors with generated, mipmapped albedo textures; add banded procedural variation for gas giants and differentiated Earth/rocky-world palettes.
- [x] Add layered Earth terrain albedo, procedural normal detail and per-instance foliage/bark color variation.
- [x] Add a lightweight atmospheric sky dome with horizon/zenith gradient and solar scattering.
- [x] Add a detailed lake surface with generated wave-normal detail, geometric ripples and physical water response.
- [x] Add a separately animated procedural orbital cloud deck to the Earth atlas model.
- [ ] Finish Earth into a high-detail environment: surface weather systems, cloud-shadow approximation and cinematic lighting.
- [x] Add animated procedural turbulent accretion-disk shading to the black-hole visual.
- [x] Add a radial band-and-gap shader for Saturn's ring system.
- [x] Add three animated procedural nebula cloud layers and separate near/mid/distant starfield depth layers with subtle parallax.
- [x] Replace the flat wormhole center with an animated radial-flow event-horizon shader.
- [ ] Continue atlas upgrades with higher-detail authored planet maps, animated gas-giant cloud bands and richer moon/system presentation; inspect nebula and portal composition on Android.
- [x] Add biome-cached PBR normal/roughness maps, higher-density spherical terrain chunks and clearcoat variation for icy/volcanic planetary surfaces.
- [ ] Finish every explorable spherical world with richer authored rock/ice/volcanic formations, vegetation and atmospheric color grading.
- [x] Upgrade current spacecraft hull clearcoat, cockpit glazing, framed canopy, metallic engine casings, nozzle rings and additive exhaust plume visuals.
- [ ] Build out high-detail ship families and interiors, including distinct cockpit layouts, landing gear, thrusters, paneling and station asset detail.
- [ ] Add a coherent lighting, shadow, reflection and post-processing stack using WebGL-compatible mobile paths.
- [ ] Establish mobile/desktop visual quality tiers, shader fallbacks, LOD budgets and repeatable frame-time measurements.
- [ ] Inspect the actual rendered scene on Android before describing the result as photorealistic; use original or properly licensed assets only.

**Exit gate:** Earth, all explorable planets, ships, stations and deep-space scenes have a coherent high-detail art direction and stable quality tiers. The visual milestone is not complete merely because atmosphere/cloud shaders compile.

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

### Phase D — Audio production and visual polish
**Goal:** Finish presentation details after Phase 0's visual-world exit gate.

- [ ] Add original ambient audio, UI feedback and adaptive music with user-controlled volume settings.
- [ ] Refine character rig/animation and final ship animation after core visual assets are established.
- [ ] Profile GPU/CPU frame time, memory, thermal behavior and battery impact on real Android hardware.

**Exit gate:** Audio and final presentation are integrated and measured on target Android hardware.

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
1. **Complete the full Three.js visual-world milestone (Phase 0).** This is the current top priority and must precede campaign expansion and secondary gameplay work.
2. Upgrade Earth and all spherical planet surfaces with high-detail materials, terrain, atmosphere, clouds and lighting (Phase 0).
3. Upgrade the celestial atlas, spaceships, cockpits, orbital stations and deep-space effects (Phase 0).
4. Establish mobile visual quality tiers, LOD/shader fallbacks and real Android profiling (Phase 0).
5. Resume browser gameplay validation, fleet/workshop persistence and remaining loop hardening (Phase A).
6. Complete campaign and mission progression (Phase B).
7. Deepen flight and surface simulation (Phase C).
8. Complete audio, final animation polish and Android profiling (Phase D).
9. Complete UX/accessibility/offline delivery and release validation (Phases E–F).

This plan is intentionally honest: “complete the whole game” means completing and validating every exit gate above. A source-code feature, a successful CI build and a tested playable release are three different states.

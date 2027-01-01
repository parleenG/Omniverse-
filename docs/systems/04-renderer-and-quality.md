# System 04 — Renderer and Quality

**Documentation status:** Scaffold only — implementation audit not yet completed  
**Execution rule:** This system will be audited and implemented only when it becomes the active system in `docs/systems/README.md`.

## 1. Purpose and scope

WebGL renderer configuration, materials, lighting, shadows, post-processing, adaptive resolution, quality tiers and performance budgets.

This file is a dedicated documentation home so implementation knowledge does not become scattered across unrelated notes. The description above defines the intended scope, not a claim that every capability is implemented.

## 2. Source-of-truth files

**Not yet audited.** Before changing this system, inspect the active `threejs-mobile` branch and record the exact source files, exported functions/classes, runtime entry points and ownership boundaries here. Do not infer source paths from folder names alone.

## 3. Current implementation status

**Not yet audited.** Record each capability as one of:
- Implemented and integrated
- Implemented but not integrated
- Prototype / partial
- Planned
- Unverified on target Android hardware

Separate code presence from runtime integration and device validation.

## 4. Runtime flow and interfaces

**Not yet audited.** Document how this system is created, updated, consumed and disposed. Record public contracts and cross-system dependencies before editing.

## 5. State and persistence

**Not yet audited.** Identify whether this system owns persistent state, which save schema fields it uses, and how invalid or missing data is handled. Do not add remote persistence or account requirements.

## 6. Tests and validation

**Not yet audited.** List existing tests and what they actually prove. Identify missing unit, integration, browser and Android-device coverage. A green CI build is not proof of complete gameplay or device performance.

## 7. Performance and platform constraints

- Android-first; Three.js + TypeScript + Vite + WebGL is the active runtime.
- Offline-first; no mandatory account or network dependency.
- Single-player only; do not add multiplayer, co-op, PvP, matchmaking or player networking.
- Keep memory, draw calls, shader complexity, CPU work and thermal cost bounded for mobile hardware.
- Do not add paid assets, subscriptions, hosted GPUs or paid build services without explicit approval.

Add system-specific budgets only after measuring the current implementation.

## 8. Known gaps and next work

**Not yet audited.** Record verified gaps and order work by dependencies. Work on one system at a time; do not start another system before the active system's focused change, tests, documentation and CI verification are complete.

## 9. Safe change procedure

1. Read this document and inspect the current source before editing.
2. Preserve existing behavior and public interfaces unless a deliberate migration is documented.
3. Make a focused change within this system and necessary integration points only.
4. Add/update tests and update this document alongside code.
5. Run `npm run typecheck`, `npm test` and `npm run build`.
6. Verify GitHub Actions for the exact commit.
7. Record any required Android visual or gameplay inspection separately.

## 10. Acceptance gate

**Not yet defined.** Define measurable system-specific acceptance criteria after auditing the actual implementation and intended player-facing behavior. Do not mark this system complete based only on source code compiling.

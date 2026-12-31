# Omniverse Chronicles - Complete Architecture Blueprint

**Version:** 1.0.0  
**Target Platforms:** iOS, Android, Web (WebGPU)  
**Render Target:** 16:9 Landscape, 1920x1080  
**Performance Target:** 60 FPS, 8ms frame budget on mobile  
**Test Coverage Target:** 80% minimum

---

## 1. Module Map & File Organization

### Core Systems (src/core/)
```
src/core/
├── main.ts                      # Game entry point (NEW)
├── game-loop.ts                 # Fixed timestep game loop (NEW)
├── frame-budget.ts              # 8ms frame budget monitor (NEW)
├── performance-monitor.ts       # FPS, memory, GPU stats (NEW)
├── state-machine.ts             # Game state management (NEW)
├── integration/                 # Cross-system integration layer (NEW)
│   ├── system-bus.ts           # Event bus for system communication
│   ├── system-registry.ts      # System registration & lifecycle
│   └── integration-hooks.ts    # Pre/post update hooks
├── ecs/
│   ├── registry.ts             # Entity registry (EXISTING)
│   ├── entity.ts               # Entity class (EXISTING)
│   ├── archetype.ts            # Archetype with CoW (EXISTING)
│   ├── world.ts                # World with diff + event sourcing (EXISTING)
│   └── component.ts            # Component schemas (EXISTING)
├── math/                       # Math utilities (NEW)
│   ├── vector3.ts
│   ├── quaternion.ts
│   ├── matrix4.ts
│   └── bounds.ts
└── utils/
    ├── serialization.ts        # MessagePack serialization (NEW)
    ├── logger.ts               # Structured logging (NEW)
    ├── profiler.ts             # CPU/GPU profiling (NEW)
    └── asset-loader.ts         # Asset loading pipeline (NEW)
```

### Renderer (src/renderer/)
```
src/renderer/
├── pipeline.ts                  # ClusteredRenderer (EXISTING)
├── tbdr.ts                      # TBDRRenderer (EXISTING)
├── pbr-material.ts              # PBR metallic/roughness (NEW)
├── ibl.ts                       # Image-based lighting (NEW)
├── environment-map.ts           # Prefiltered cubemaps (NEW)
├── brdf-lut.ts                  # BRDF lookup texture (NEW)
├── light-culling.ts             # Clustered light culling (NEW)
├── clustered-shading.ts         # Forward+ shading (NEW)
├── volumetric-fog.ts            # Volumetric fog (NEW)
├── decal-system.ts              # Deferred decals (NEW)
├── virtual-texture.ts           # Virtual texture streaming (NEW)
├── texture-streaming.ts         # Mip-level streaming (NEW)
├── astc-compressor.ts           # ASTC 6x6/8x8 (NEW)
├── texture-feedback.ts          # Resident tile tracking (NEW)
├── post-process.ts              # Post-processing pipeline (NEW)
├── taa.ts                       # Temporal anti-aliasing (NEW)
├── bloom.ts                     # Bloom effect (NEW)
├── dof.ts                       # Depth of field (NEW)
├── motion-blur.ts               # Velocity buffer blur (NEW)
├── color-grading.ts             # ACES + LUT grading (NEW)
├── mesh-shader.ts               # Mesh shader pipeline (NEW)
├── gpu-culling.ts               # GPU frustum/occlusion culling (NEW)
├── draw-command-gen.ts          # Indirect draw commands (NEW)
├── lod-system.ts                # GPU LOD selection (NEW)
├── sky-atmosphere.ts            # Atmosphere rendering (EXISTING)
├── water-reflection.ts          # Water rendering (EXISTING)
├── lighting.ts                  # Light components (EXISTING)
└── render-contract.ts           # 16:9 render contract (NEW)
```

### Input System (src/input/)
```
src/input/
├── input-manager.ts             # Central input coordinator (NEW)
├── touch-controls.ts            # Touch handling (NEW)
├── virtual-joystick.ts          # Virtual joysticks (NEW)
├── gesture-recognizer.ts        # Tap/hold/swipe/pinch (NEW)
├── gamepad-manager.ts           # Bluetooth gamepad API (NEW)
└── input-mapper.ts              # Remapping & accessibility (NEW)
```

### Audio System (src/audio/)
```
src/audio/
├── audio-engine.ts              # Core audio context (NEW)
├── audio-context.ts             # Web Audio API wrapper (NEW)
├── buffer-manager.ts            # Streaming buffers (NEW)
├── mobile-audio-unlock.ts       # iOS Safari unlock (NEW)
├── spatial-audio.ts             # Spatial coordinator (NEW)
├── hrtf-renderer.ts             # Binaural HRTF (NEW)
├── occlusion-system.ts          # Ray-traced occlusion (NEW)
├── reverb-zones.ts              # Room reverb (NEW)
├── adaptive-music.ts            # Music director (NEW)
├── music-layer.ts               # Vertical layering (NEW)
├── transition-manager.ts        # Crossfade transitions (NEW)
├── intensity-tracker.ts         # Gameplay intensity (NEW)
├── asset-pipeline.ts            # Opus/Ogg compression (NEW)
├── codec-selector.ts            # Platform codec selection (NEW)
└── streaming-manifest.ts        # Progressive loading (NEW)
```

### UI/HUD System (src/ui/)
```
src/ui/
├── component.ts                 # Component base class (NEW)
├── virtual-dom.ts               # VDOM diffing (NEW)
├── state-manager.ts             # Reactive state (NEW)
├── layout-engine.ts             # Flexbox + safe areas (NEW)
├── style-system.ts              # Theme tokens (NEW)
├── accessibility/
│   ├── screen-reader.ts         # ARIA/VoiceOver/TalkBack (NEW)
│   ├── contrast-mode.ts         # High contrast (NEW)
│   ├── text-scaling.ts          # Dynamic type (NEW)
│   ├── reduced-motion.ts        # prefers-reduced-motion (NEW)
│   └── color-blind.ts           # CVD modes (NEW)
├── hud/
│   ├── health-bar.ts            # Health/energy bars (NEW)
│   ├── ability-wheel.ts         # Cooldown wheel (NEW)
│   ├── minimap.ts               # POI minimap (NEW)
│   ├── compass.ts               # Objective compass (NEW)
│   ├── multiverse-indicator.ts  # Instability meter (NEW)
│   └── resource-bars.ts         # Mana/stamina/etc (NEW)
├── menu/
│   ├── pause-menu.ts            # Pause overlay (NEW)
│   ├── inventory-screen.ts      # Inventory grid (NEW)
│   ├── skill-tree.ts            # Skill visualization (NEW)
│   ├── settings-screen.ts       # Options menu (NEW)
│   └── navigation-manager.ts    # Focus management (NEW)
└── save/
    ├── save-slot-ui.ts          # Slot selection (NEW)
    ├── save-thumbnail.ts        # Scene capture (NEW)
    ├── quick-save.ts            # F5/F9 quick save (NEW)
    └── load-screen.ts           # Loading UI (NEW)
```

### Save/Load System (src/save/)
```
src/save/
├── serializer.ts                # MessagePack serialization (NEW)
├── schema-versioning.ts         # Migration framework (NEW)
├── migration-runner.ts          # Auto-migration v1→vN (NEW)
├── integrity-check.ts           # CRC32 verification (NEW)
├── storage-adapter.ts           # Unified storage API (NEW)
├── indexeddb-adapter.ts         # Web storage (NEW)
├── async-storage-adapter.ts     # React Native (NEW)
├── filesystem-adapter.ts        # Desktop/File System API (NEW)
├── encryption.ts                # AES-256-GCM (NEW)
├── quota-manager.ts             # LRU eviction (NEW)
├── cloud-sync.ts                # Firebase/Supabase (NEW)
├── conflict-resolver.ts         # Vector clocks + merge (NEW)
├── offline-queue.ts             # Retry/backoff (NEW)
└── sync-scheduler.ts            # Background sync (NEW)
```

### Story/Narrative System (src/story/)
```
src/story/
├── narrative-script.ts          # YAML script parser (NEW)
├── dialogue-tree.ts             # Branching dialogue (NEW)
├── condition-evaluator.ts       # Variable/flag conditions (NEW)
├── variable-store.ts            # Persistent variables (NEW)
├── narrative-director.ts        # Scene flow manager (NEW)
├── quest-system.ts              # Quest manager (NEW)
├── quest-definition.ts          # Quest data structure (NEW)
├── objective-tracker.ts         # Objective completion (NEW)
├── multiverse-quest.ts          # Timeline-specific quests (NEW)
├── reward-manager.ts            # XP/items/abilities (NEW)
├── cutscene-system.ts           # Cutscene director (NEW)
├── camera-path.ts               # Spline camera paths (NEW)
├── animation-trigger.ts         # Character animation sync (NEW)
├── cutscene-player.ts           # Playback controller (NEW)
├── companion-system.ts          # Companion manager (NEW)
├── affinity-tracker.ts          # -100 to 100 affinity (NEW)
├── relationship-dialogue.ts     # Unlockable dialogue (NEW)
└── companion-abilities.ts       # Combat synergies (NEW)
```

### Characters (src/characters/)
```
src/characters/
├── archetypes.ts                # 5 archetypes (EXISTING)
├── classes.ts                   # Character class + abilities (EXISTING)
├── progression/
│   ├── xp-system.ts             # Experience curves (NEW)
│   ├── level-curve.ts           # Configurable curves (NEW)
│   ├── prestige.ts              # Prestige tiers (NEW)
│   └── stat-allocation.ts       # Player stat choices (NEW)
├── equipment/
│   ├── equipment-system.ts      # Slot management (NEW)
│   ├── item-generator.ts        # Procedural items (NEW)
│   ├── affix-system.ts          # Affix pools (NEW)
│   ├── set-bonuses.ts           # 2/4/6 piece sets (NEW)
│   ├── socketing.ts             # Gem socketing (NEW)
│   └── transmog.ts              # Appearance separate (NEW)
└── progression/
    ├── skill-tree.ts            # 3 branches/archetype (NEW)
    ├── skill-node.ts            # Prerequisites (NEW)
    ├── specialization.ts        # Branch selection (NEW)
    ├── respec.ts                # Currency cost respec (NEW)
    ├── ultimate-abilities.ts    # Capstone abilities (NEW)
    ├── archetype-evolution.ts   # Hybrid archetypes (NEW)
    ├── multiclass.ts            # Prestige 3+ multiclass (NEW)
    ├── evolution-quests.ts      # Evolution questlines (NEW)
    └── timeline-variants.ts     # Prime vs branch variants (NEW)
```

### Combat System (src/combat/)
```
src/combat/
├── weapons.ts                   # Weapon definitions (EXISTING)
├── projectiles.ts               # Projectile pooling (EXISTING)
├── hitbox.ts                    # Hitbox intersection (EXISTING)
├── combat-manager.ts            # Unified resolution (NEW)
├── damage-calculator.ts         # Damage formula (NEW)
├── hit-detection.ts             # Physics + hitbox (NEW)
├── combat-log.ts                # Debug/replay log (NEW)
├── damage-numbers.ts            # Floating numbers (NEW)
├── combo-system.ts              # Light/heavy chains (NEW)
├── chain-definitions.ts         # 4-hit chains/weapon (NEW)
├── perfect-dodge.ts             # Iframe + slowmo (NEW)
├── parry-system.ts              # Stun + counter (NEW)
├── finisher.ts                  # Low-health execute (NEW)
├── status-effects.ts            # DOT/HOT/CC (NEW)
├── elemental-types.ts           # 8 elements (NEW)
├── reaction-system.ts           # Elemental reactions (NEW)
├── effect-stacking.ts           # Refresh/extend/stack (NEW)
├── boss-encounter.ts            # Multi-phase bosses (NEW)
├── boss-phases.ts               # Phase transitions (NEW)
├── mechanic-system.ts           # Soak/spread/stack (NEW)
├── enrage-timer.ts              # Soft/hard enrage (NEW)
└── raid-rewards.ts              # Weekly lockout + bonus (NEW)
```

### Multiverse System (src/multiverse/)
```
src/multiverse/
├── timeline.ts                  # TimelineGraph + TimeTravel (EXISTING)
├── statesync.ts                 # StateSynchronizer (EXISTING)
├── universe-state.ts            # UniverseState patching (NEW)
├── paradox-resolver.ts          # Paradox types (NEW)
├── branch-manager.ts            # Branch creation/merge (NEW)
├── anchor-system.ts             # Temporal anchors (NEW)
└── instability-tracker.ts       # 0-100% instability (NEW)
```

### Physics System (src/physics/)
```
src/physics/
├── physics-world.ts             # Rapier/Jolt integration (NEW)
├── rigid-body.ts                # RigidBodyComponent (NEW)
├── collider.ts                  # ColliderComponent (NEW)
├── character-controller.ts      # Kinematic controller (NEW)
├── joint.ts                     # Joint constraints (NEW)
├── ecs-sync.ts                  # Physics → Transform sync (NEW)
├── soft-body.ts                 # XPBD soft bodies (NEW)
├── cloth.ts                     # Cloth simulation (NEW)
├── xpbd-solver.ts               # XPBD solver (NEW)
├── gpu-compute-shader.ts        # GPU particles (NEW)
├── fluid-sph.ts                 # SPH fluid (NEW)
├── destruction.ts               # Voronoi fracture (NEW)
├── fracture-patterns.ts         # Chunk caching (NEW)
├── debris-system.ts             # Debris lifetime (NEW)
├── particle-system.ts           # 100k+ GPU particles (NEW)
├── vehicle.ts                   # 4-wheel vehicles (NEW)
├── wheel-suspension.ts          # Raycast suspension (NEW)
├── mount-controller.ts          # Mount animations (NEW)
└── drivetrain.ts                # Differential + drift (NEW)
```

### AI/Consciousness System (src/ai/)
```
src/ai/
├── consciousness.ts             # NPCConsciousness (EXISTING)
├── llm-integration.ts           # On-device LLM (NEW)
├── personality-vector.ts        # Big 5 + sim traits (NEW)
├── dialogue-generator.ts        # Dynamic dialogue (NEW)
├── anomaly-processor.ts         # Consciousness shifts (NEW)
├── memory-consolidation.ts      # Sleep consolidation (NEW)
├── npc-scheduler.ts             # 24-hour routines (NEW)
├── needs-system.ts              # Hunger/rest/social (NEW)
├── social-graph.ts              # Relationship weights (NEW)
├── faction-system.ts            # Reputation/territory (NEW)
├── timeline-divergence.ts       # Cross-timeline state (NEW)
├── companion-ai.ts              # Companion coordinator (NEW)
├── command-wheel.ts             # Attack/defend/hold (NEW)
├── tactical-analyzer.ts         # Priority targeting (NEW)
├── synergy-learner.ts           # Player pattern learning (NEW)
├── companion-voice.ts           # Voice barks (NEW)
├── multiverse-memory.ts         # Cross-branch memories (NEW)
├── paradox-resolver.ts          # Timeline echoes (NEW)
├── consciousness-transfer.ts    # Merge transfer (NEW)
└── timeline-echoes.ts           # Divergent NPCs (NEW)
```

### Weather/Environment (src/weather/)
```
src/weather/
├── weather-system.ts            # Base system (EXISTING)
├── seasons.ts                   # SeasonState (EXISTING)
├── disasters.ts                 # DisasterKind (EXISTING)
├── multiverse-integration.ts    # Multiverse sync (EXISTING)
├── shaders/weather-shaders.ts   # Weather shaders (EXISTING)
├── physical-weather.ts          # Physical simulation (NEW)
├── cloud-simulation.ts          # Cloud formation (NEW)
├── precipitation.ts             # Particle precipitation (NEW)
├── wind-field.ts                # Wind affecting physics (NEW)
├── temperature.ts               # Survival mechanics (NEW)
├── disaster-impact.ts           # World persistence (NEW)
├── earthquake.ts                # Ground shake (NEW)
├── meteor.ts                    # Impact crater (NEW)
├── volcano.ts                   # Lava flows (NEW)
├── solar-flare.ts               # EMP + aurora (NEW)
├── temporal-storm.ts            # Timeline bleed (NEW)
├── seasonal-biomes.ts           # Biome transitions (NEW)
├── flora-fauna.ts               # Migration/hibernation (NEW)
├── resource-cycles.ts           # Seasonal resources (NEW)
├── seasonal-events.ts           # Festivals (NEW)
├── instability-weather.ts       # Instability effects (NEW)
├── reality-glitches.ts          # Visual/logic corruption (NEW)
├── anomaly-spawner.ts           # Rifts/echoes/loops (NEW)
└── multiverse-forecast.ts       # Player forecast UI (NEW)
```

### Native Modules (src/native/)
```
src/native/
├── physics-module.ts            # TurboModule physics (NEW)
├── audio-module.ts              # JSI audio (NEW)
├── rendering-module.ts          # TurboModule render (NEW)
├── jsi-bridge.ts                # Shared C++ bridge (NEW)
├── android/
│   └── src/main/cpp/physics.cpp # Native physics (NEW)
└── ios/
    └── PhysicsModule.mm         # iOS native (NEW)
```

### OTA Updates (src/ota/)
```
src/ota/
├── update-manager.ts            # EAS Update client (NEW)
├── version-policy.ts            # Runtime version (NEW)
└── rollback-handler.ts          # One-click rollback (NEW)
```

### Performance (src/performance/)
```
src/performance/
├── bundle-analyzer.ts           # Bundle size analysis (NEW)
├── startup-trace.ts             # Startup profiling (NEW)
└── metro.config.js              # Metro config (NEW)
```

### Tests (tests/)
```
tests/
├── setup.ts                     # Vitest setup (NEW)
├── e2e/
│   └── mobile-setup.ts          # Playwright mobile (NEW)
├── unit/
│   ├── ecs/
│   │   ├── entity.test.ts
│   │   ├── world.test.ts
│   │   └── archetype.test.ts
│   ├── math/
│   │   ├── vector.test.ts
│   │   └── quaternion.test.ts
│   ├── utils/
│   │   └── serialization.test.ts
│   ├── combat/
│   │   ├── damage.test.ts
│   │   ├── status-effects.test.ts
│   │   └── combo.test.ts
│   ├── progression/
│   │   ├── xp.test.ts
│   │   └── skill-tree.test.ts
│   ├── ai/
│   │   ├── consciousness.test.ts
│   │   └── scheduler.test.ts
│   ├── renderer/
│   │   ├── pipeline.test.ts
│   │   └── tbdr.test.ts
│   ├── physics/
│   │   ├── rigid-body.test.ts
│   │   └── vehicle.test.ts
│   ├── audio/
│   │   ├── spatial.test.ts
│   │   └── adaptive-music.test.ts
│   └── weather/
│       ├── system.test.ts
│       └── disasters.test.ts
├── integration/
│   ├── combat-physics.test.ts
│   ├── ai-combat.test.ts
│   ├── weather-rendering.test.ts
│   ├── save-load.test.ts
│   ├── story-progression.test.ts
│   └── multiverse-sync.test.ts
├── e2e/
│   ├── new-game.spec.ts
│   ├── tutorial.spec.ts
│   ├── combat-flow.spec.ts
│   ├── save-load.spec.ts
│   ├── multiverse-jump.spec.ts
│   ├── boss-encounter.spec.ts
│   └── settings-accessibility.spec.ts
└── performance/
    ├── frame-time.bench.ts
    ├── memory.bench.ts
    ├── startup.bench.ts
    ├── battery.bench.ts
    └── regression.test.ts
```

### Documentation (docs/)
```
docs/
├── architecture/
│   ├── overview.md              # Architecture overview
│   └── adr/
│       ├── index.md
│       ├── 001-ecs-architecture.md
│       ├── 002-rendering-pipeline.md
│       ├── 003-multiverse-design.md
│       ├── 004-physics-integration.md
│       ├── 005-ai-consciousness.md
│       └── 006-mobile-optimization.md
├── api/
│   └── README.md                # TypeDoc generated
└── onboarding.md                # New dev guide
```

### Build & CI (Root)
```
├── package.json                 # EXISTING (needs updates)
├── tsconfig.json                # EXISTING
├── tsconfig.build.json          # NEW (build config)
├── vitest.config.ts             # NEW
├── playwright.config.ts         # NEW
├── eas.json                     # NEW (EAS Build)
├── app.config.ts                # NEW (Expo config)
├── app.config.production.ts     # NEW
├── credentials.json.template    # NEW
├── metro.config.js              # NEW
├── .eslintrc.json               # NEW
├── .prettierrc                  # NEW
├── .github/
│   └── workflows/
│       ├── ci.yml               # PR checks
│       ├── nightly.yml          # Nightly device farm
│       ├── release.yml          # Store submission
│       ├── eas-build.yml        # EAS integration
│       └── quality-gate.yml     # Code quality
└── security/
    ├── owasp-checklist.md
    └── penetration-report.md
```

---

## 2. System Dependencies (DAG)

```
PHASE 0: Foundation
├── task-001: TypeScript config ← NONE
├── task-002: Test infra ← task-001
├── task-003: Main entry + game loop ← task-001
├── task-004: Input system ← task-003

PHASE 1: Rendering
├── task-101: PBR materials ← NONE
├── task-102: Clustered lighting ← task-101
├── task-103: Virtual textures ← task-101
├── task-104: Post-processing ← task-102
└── task-105: GPU-driven ← task-102, task-103

PHASE 2: Audio
├── task-201: Audio engine ← NONE
├── task-202: Spatial audio ← task-201
├── task-203: Adaptive music ← task-201
└── task-204: Asset pipeline ← task-201

PHASE 3: UI/HUD
├── task-301: UI framework ← NONE
├── task-302: HUD components ← task-301
├── task-303: Menu system ← task-301
└── task-304: Accessibility ← task-301

PHASE 4: Save/Load
├── task-401: Serialization ← NONE
├── task-402: Storage adapters ← task-401
├── task-403: Cloud sync ← task-402
└── task-404: Save UI ← task-303, task-402

PHASE 5: Story
├── task-501: Narrative runtime ← NONE
├── task-502: Quest system ← task-501
├── task-503: Cutscenes ← task-501, task-101
└── task-504: Companions ← task-501, task-1001

PHASE 6: Mobile Build
├── task-601: EAS Config ← NONE
├── task-602: Native modules ← task-601
├── task-603: OTA Updates ← task-601
├── task-604: CI/CD ← task-601
└── task-605: Bundle optimization ← task-602

PHASE 7: Physics
├── task-701: Physics engine ← NONE
├── task-702: Soft body ← task-701
├── task-703: Fluids/destruction ← task-701, task-103
└── task-704: Vehicles ← task-701

PHASE 8: Character Progression
├── task-801: XP/Levels ← NONE
├── task-802: Equipment ← task-801
├── task-803: Skill trees ← task-801
└── task-804: Evolution ← task-803, task-502

PHASE 9: Combat Integration
├── task-901: Combat manager ← NONE
├── task-902: Combo system ← task-901
├── task-903: Status effects ← task-901
└── task-904: Bosses ← task-902, task-903, task-1001

PHASE 10: AI/Consciousness
├── task-1001: LLM integration ← NONE
├── task-1002: NPC simulation ← task-1001
├── task-1003: Companion AI ← task-1001, task-902
└── task-1004: Multiverse NPC ← task-1002, task-504

PHASE 11: Weather/Disasters
├── task-1101: Physical weather ← NONE
├── task-1102: Disasters ← task-1101, task-703
├── task-1103: Seasons ← task-1101
└── task-1104: Multiverse weather ← task-1102, task-1004

PHASE 12: Testing
├── task-1201: Unit core ← NONE
├── task-1202: Unit gameplay ← NONE
├── task-1203: Unit render/physics ← NONE
├── task-1204: Integration ← task-1201,1202,1203
├── task-1205: E2E ← task-1204
└── task-1206: Benchmarks ← task-1201

PHASE 13: Quality Gate
├── task-1301: Auto quality ← NONE
├── task-1302: Security audit ← NONE
├── task-1303: Architecture docs ← NONE
└── task-1304: Release readiness ← task-603, task-1302
```

---

## 3. Integration Points

### Core Integration Layer (src/core/integration/)

**SystemBus** - Event-driven communication:
```typescript
interface SystemEvent {
  type: string;
  payload: unknown;
  timestamp: number;
  source: string;
}

class SystemBus {
  subscribe(type: string, handler: (event: SystemEvent) => void): () => void;
  publish(event: SystemEvent): void;
  publishSync(type: string, payload: unknown): void;
}
```

**Integration Hooks** - Lifecycle coordination:
```typescript
interface IntegrationHooks {
  onPreUpdate(deltaTime: number): void;
  onPostUpdate(deltaTime: number): void;
  onFixedUpdate(fixedDeltaTime: number): void;
  onRender(renderContext: RenderContext): void;
  onSave(saveContext: SaveContext): void;
  onLoad(loadContext: LoadContext): void;
  onStateChange(from: GameState, to: GameState): void;
}
```

### Key Cross-System Data Flows

| From System | To System | Data | Frequency |
|-------------|-----------|------|-----------|
| Input → ECS | Movement, actions | InputState | 60Hz |
| ECS → Physics | Transform updates | Position/Rotation | 60Hz (fixed) |
| Physics → ECS | Collision results | Hit events, impulses | On collision |
| ECS → Combat | Attack requests | Ability/Weapon data | On input |
| Combat → ECS | Damage/Status | Damage numbers, effects | On hit |
| ECS → AI | Perception data | Visible entities, sounds | 10Hz |
| AI → ECS | Decisions | Movement, ability use | 10Hz |
| Weather → Renderer | Atmosphere params | Fog, precipitation, wind | On change |
| Weather → Physics | Wind forces | Wind field vectors | 30Hz |
| Multiverse → All | Branch state | UniverseStatePatch | On jump/merge |
| Save → All | Serialization | Full world snapshot | Manual/Auto |
| Story → ECS | Quest flags | Narrative variables | On trigger |
| Audio → All | Intensity | Gameplay intensity | On change |

---

## 4. Game State Machine

```typescript
enum GameState {
  BOOTSTRAP = 'bootstrap',           // Engine init, asset loading
  MAIN_MENU = 'main_menu',           // Title screen, settings
  CHARACTER_CREATE = 'character_create', // Archetype selection
  LOADING = 'loading',               // World streaming
  GAMEPLAY = 'gameplay',             // Normal play
  PAUSED = 'paused',                 // Pause menu overlay
  CUTSCENE = 'cutscene',             // Scripted sequence
  DIALOGUE = 'dialogue',             // NPC conversation
  INVENTORY = 'inventory',           // Full-screen inventory
  SKILL_TREE = 'skill_tree',         # Skill allocation
  MAP = 'map',                       # World map
  SETTINGS = 'settings',             # Options menu
  SAVE_LOAD = 'save_load',           # Slot management
  MULTIVERSE_MAP = 'multiverse_map', # Timeline visualization
  GAME_OVER = 'game_over',           # Death screen
  CRASH_HANDLER = 'crash_handler'    # Error recovery
}

interface StateTransition {
  from: GameState;
  to: GameState;
  allowed: boolean;
  guard?: (context: StateContext) => boolean;
  onEnter?: (context: StateContext) => Promise<void>;
  onExit?: (context: StateContext) => Promise<void>;
}

const STATE_TRANSITIONS: StateTransition[] = [
  { from: BOOTSTRAP, to: MAIN_MENU, allowed: true },
  { from: MAIN_MENU, to: CHARACTER_CREATE, allowed: true },
  { from: MAIN_MENU, to: LOADING, allowed: true, guard: hasSaveData },
  { from: CHARACTER_CREATE, to: LOADING, allowed: true },
  { from: LOADING, to: GAMEPLAY, allowed: true },
  { from: GAMEPLAY, to: PAUSED, allowed: true },
  { from: PAUSED, to: GAMEPLAY, allowed: true },
  { from: PAUSED, to: MAIN_MENU, allowed: true },
  { from: PAUSED, to: SETTINGS, allowed: true },
  { from: PAUSED, to: SAVE_LOAD, allowed: true },
  { from: PAUSED, to: INVENTORY, allowed: true },
  { from: PAUSED, to: SKILL_TREE, allowed: true },
  { from: PAUSED, to: MAP, allowed: true },
  { from: PAUSED, to: MULTIVERSE_MAP, allowed: true },
  { from: GAMEPLAY, to: CUTSCENE, allowed: true },
  { from: GAMEPLAY, to: DIALOGUE, allowed: true },
  { from: GAMEPLAY, to: GAME_OVER, allowed: true },
  { from: CUTSCENE, to: GAMEPLAY, allowed: true },
  { from: DIALOGUE, to: GAMEPLAY, allowed: true },
  { from: INVENTORY, to: GAMEPLAY, allowed: true },
  { from: SKILL_TREE, to: GAMEPLAY, allowed: true },
  { from: MAP, to: GAMEPLAY, allowed: true },
  { from: MULTIVERSE_MAP, to: GAMEPLAY, allowed: true },
  { from: SETTINGS, to: PAUSED, allowed: true },
  { from: SAVE_LOAD, to: PAUSED, allowed: true },
  { from: GAME_OVER, to: MAIN_MENU, allowed: true },
  { from: GAME_OVER, to: LOADING, allowed: true, guard: hasQuickSave },
  { from: ANY, to: CRASH_HANDLER, allowed: true },  // On unhandled error
];
```

---

## 5. 16:9 Landscape Render Contract

### RenderConfig (Locked for 16:9 Mobile)
```typescript
interface RenderContract {
  // Resolution & Aspect
  readonly targetResolution: { width: 1920; height: 1080 };
  readonly aspectRatio: 16/9;
  readonly safeAreaInsets: { top: 44; bottom: 34; left: 0; right: 0 }; // iPhone notch
  
  // Cluster Grid (TBDR aligned)
  readonly clusterGrid: { x: 16; y: 9; z: 24 };  // 16x9x24 = 3456 clusters
  readonly tileSize: 64;                          // 64x64 TBDR tiles
  readonly tilesX: 30;                            // 1920/64 = 30
  readonly tilesY: 17;                            // 1080/64 = 17
  
  // Frame Budget
  readonly frameBudgetMs: 8;                      // 60 FPS = 16.67ms, 8ms render budget
  readonly physicsBudgetMs: 4;                    // 4ms physics
  readonly aiBudgetMs: 2;                         // 2ms AI
  readonly gameplayBudgetMs: 2;                   // 2ms gameplay
  readonly uiBudgetMs: 1;                         // 1ms UI
  
  // Texture Compression (Mobile GPU)
  readonly colorFormat: 'ASTC_8x8';               // ASTC 8x8 (fallback 6x6)
  readonly normalFormat: 'ASTC_6x6';
  readonly hdrFormat: 'ASTC_8x8_HDR';
  readonly depthFormat: 'D24S8';
  
  // Geometry
  readonly geometryCompression: 'Draco';
  readonly maxDrawCalls: 150;                     // Mobile target
  readonly maxTriangles: 500000;                  // Per frame
  readonly maxLights: 128;                        // Clustered forward+
  
  // Quality Tiers (Dynamic scaling)
  readonly qualityTiers: {
    ultra: { resolutionScale: 1.0; shadowQuality: 2; lodBias: 0; };
    high: { resolutionScale: 1.0; shadowQuality: 1; lodBias: 0.5; };
    medium: { resolutionScale: 0.85; shadowQuality: 1; lodBias: 1.0; };
    low: { resolutionScale: 0.7; shadowQuality: 0; lodBias: 1.5; };
  };
  
  // Vendor Optimizations
  readonly vendorOptimizations: {
    mali: { tileSize: 64; preferFP16: true; useAFRC: true; };
    adreno: { tileSize: 64; preferFP16: true; useUBWC: true; };
    apple: { tileSize: 32; preferFP16: true; useTileShaders: true; };
    generic: { tileSize: 64; preferFP16: false; };
  };
}
```

### Render Pass Order (8ms Budget)
```
1. Shadow Map Pass           ~1.5ms  (Cascaded 4 splits, 1024^2)
2. Depth Pre-pass            ~0.5ms  (Early-Z, no color)
3. G-Buffer / Cluster Build  ~1.0ms  (Cluster light assignment)
4. Forward+ Lighting         ~2.5ms  (Clustered shading, 128 lights)
5. Sky/Atmosphere            ~0.3ms  (Procedural sky)
6. Transparent/Water         ~0.5ms  (Sorted transparency)
7. Volumetric Fog            ~0.5ms  (Ray-march + temporal)
8. Decals                    ~0.2ms  (Deferred decals)
9. Post-Process Chain        ~1.0ms  (TAA → Bloom → DOF → MotionBlur → ColorGrade)
10. UI/HUD Overlay           ~0.5ms  (Immediate mode UI)
TOTAL:                       ~8.5ms  (with 0.5ms headroom)
```

---

## 6. Build Pipeline Configuration

### EAS Build Profiles (eas.json)
```json
{
  "cli": { "version": ">= 5.0.0" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "ios": { "resourceClass": "m1-medium" },
      "android": { "image": "ubuntu-22.04-jdk-17-ndk-r26b", "buildType": "apk" },
      "env": { "NODE_ENV": "development" }
    },
    "preview": {
      "distribution": "internal",
      "ios": { "resourceClass": "m1-medium", "enterpriseProvisioning": "ad-hoc" },
      "android": { "buildType": "aab" },
      "env": { "NODE_ENV": "staging" }
    },
    "production": {
      "ios": { "resourceClass": "m1-medium" },
      "android": { "buildType": "aab", "keystore": "eas-secrets" },
      "env": { "NODE_ENV": "production" }
    }
  },
  "submit": {
    "production": {
      "ios": { "appleId": "eas-secrets", "ascAppId": "eas-secrets" },
      "android": { "serviceAccountKeyPath": "eas-secrets", "track": "production" }
    }
  }
}
```

### App Config (app.config.ts)
```typescript
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Omniverse Chronicles",
  slug: "omniverse-chronicles",
  version: "1.0.0",
  orientation: "landscape",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  splash: {
    image: "./assets/splash.png",
    resizeMode: "cover",
    backgroundColor: "#0a0a0f"
  },
  updates: {
    fallbackToCacheTimeout: 0,
    url: "https://u.expo.dev/xxx"
  },
  runtimeVersion: { policy: "appVersion" },
  ios: {
    bundleIdentifier: "com.omniverse.chronicles",
    buildNumber: "1",
    supportsTablet: true,
    requireFullScreen: true,
    infoPlist: {
      UIRequiresFullScreen: true,
      UIBackgroundModes: ["audio"],
      NSCameraUsageDescription: "AR features require camera access",
      NSLocationWhenInUseUsageDescription: "Location for multiplayer",
      NSMicrophoneUsageDescription: "Voice chat in multiplayer"
    },
    associatedDomains: ["applinks:omniversechronicles.com"]
  },
  android: {
    package: "com.omniverse.chronicles",
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#0a0a0f"
    },
    permissions: [
      "INTERNET",
      "ACCESS_NETWORK_STATE",
      "WAKE_LOCK",
      "FOREGROUND_SERVICE",
      "FOREGROUND_SERVICE_MEDIA_PLAYBACK"
    ],
    intentFilters: [{
      action: "VIEW",
      data: { scheme: "https", host: "omniversechronicles.com" },
      category: ["BROWSABLE", "DEFAULT"]
    }]
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/favicon.png"
  },
  plugins: [
    "expo-router",
    ["expo-audio", { audioMode: "mix" }],
    ["expo-screen-orientation", { initialOrientation: "LANDSCAPE" }],
    "./plugins/with-native-modules.ts"
  ],
  extra: {
    eas: { projectId: "xxx" }
  }
});
```

### Metro Config (metro.config.js)
```javascript
const { getDefaultConfig } = require('expo/metro-config');

module.exports = (async () => {
  const config = await getDefaultConfig(__dirname);
  
  config.transformer = {
    ...config.transformer,
    unstable_allowRequireContext: true,
    minifierConfig: {
      compress: {
        drop_console: true,
        pure_funcs: ['console.log', 'console.info', 'console.debug']
      }
    }
  };
  
  config.resolver = {
    ...config.resolver,
    sourceExts: ['ts', 'tsx', 'js', 'jsx', 'json', 'wasm'],
    assetExts: [...config.resolver.assetExts, 'glb', 'gltf', 'draco', 'astc', 'ktx2']
  };
  
  config.serializer = {
    ...config.serializer,
    getModulesRunBeforeMainModule: () => ['./src/polyfills.ts']
  };
  
  return config;
})();
```

### CI/CD Workflows

**.github/workflows/ci.yml** - PR Validation
```yaml
name: CI
on: [pull_request]
jobs:
  typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npm run typecheck
  
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npx eslint src --ext .ts,.tsx
      - run: npx prettier --check src
  
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npm test -- --coverage
      - uses: codecov/codecov-action@v3
  
  build-web:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npm run build:web
      - uses: actions/upload-artifact@v4
        with: { name: web-build, path: dist/web }
```

**.github/workflows/nightly.yml** - Device Farm E2E
```yaml
name: Nightly
on:
  schedule: [{ cron: '0 2 * * *' }]
  workflow_dispatch:
jobs:
  eas-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: expo/expo-github-action@v8
      - run: eas build --profile preview --platform all --non-interactive
  
  e2e-ios:
    needs: eas-build
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - run: eas build:run --profile preview --platform ios
      - run: npx playwright test --project=ios-iphone15
  
  e2e-android:
    needs: eas-build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: eas build:run --profile preview --platform android
      - run: npx playwright test --project=android-pixel8
```

---

## 7. Task List with Effort Estimates

### Phase 0: Foundation (5 tasks, 30h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 001 | TypeScript strict config & build pipeline | 4h | CRITICAL |
| 002 | Vitest + Playwright test infrastructure | 6h | CRITICAL |
| 003 | Main entry point & game loop | 8h | CRITICAL |
| 004 | Mobile input system (touch + gamepad) | 12h | HIGH |

### Phase 1: Rendering (5 tasks, 84h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 101 | PBR materials + IBL | 16h | HIGH |
| 102 | Clustered forward+ lighting | 20h | HIGH |
| 103 | Virtual texture streaming + ASTC | 16h | HIGH |
| 104 | Post-processing pipeline | 14h | MEDIUM |
| 105 | GPU-driven rendering + mesh shaders | 18h | MEDIUM |

### Phase 2: Audio (4 tasks, 38h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 201 | Core audio engine | 8h | HIGH |
| 202 | Spatial audio + HRTF | 14h | HIGH |
| 203 | Adaptive music system | 10h | MEDIUM |
| 204 | Audio asset pipeline | 6h | MEDIUM |

### Phase 3: UI/HUD (4 tasks, 54h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 301 | UI framework (React-like) | 16h | HIGH |
| 302 | HUD components | 12h | HIGH |
| 303 | Menu system | 16h | HIGH |
| 304 | Accessibility (WCAG 2.2 AA) | 10h | HIGH |

### Phase 4: Save/Load (4 tasks, 44h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 401 | Serialization + schema versioning | 10h | HIGH |
| 402 | Platform storage abstraction | 12h | HIGH |
| 403 | Cloud save + conflict resolution | 14h | MEDIUM |
| 404 | Save/load UI | 8h | MEDIUM |

### Phase 5: Story (4 tasks, 56h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 501 | Narrative runtime + dialogue trees | 14h | HIGH |
| 502 | Quest system + multiverse branching | 16h | HIGH |
| 503 | Cutscene system | 12h | MEDIUM |
| 504 | Companion relationships | 14h | MEDIUM |

### Phase 6: Mobile Build (5 tasks, 58h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 601 | EAS Build configuration | 8h | CRITICAL |
| 602 | Native modules (TurboModule/JSI) | 24h | HIGH |
| 603 | EAS Update OTA | 8h | HIGH |
| 604 | CI/CD GitHub Actions + EAS | 10h | HIGH |
| 605 | Bundle optimization | 8h | MEDIUM |

### Phase 7: Physics (4 tasks, 68h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 701 | Physics engine + ECS integration | 16h | HIGH |
| 702 | Soft body + cloth (XPBD) | 18h | MEDIUM |
| 703 | Fluids + destruction | 20h | MEDIUM |
| 704 | Vehicle + mount physics | 14h | LOW |

### Phase 8: Character Progression (4 tasks, 52h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 801 | XP/Levels/Prestige | 10h | HIGH |
| 802 | Equipment system | 16h | HIGH |
| 803 | Skill trees + specialization | 14h | HIGH |
| 804 | Archetype evolution + multiclass | 12h | MEDIUM |

### Phase 9: Combat Integration (4 tasks, 62h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 901 | Unified combat manager | 14h | HIGH |
| 902 | Combo/chain system | 16h | HIGH |
| 903 | Status effects + elemental reactions | 14h | HIGH |
| 904 | Boss encounters + raid mechanics | 18h | MEDIUM |

### Phase 10: AI/Consciousness (4 tasks, 68h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 1001 | LLM integration + personality | 20h | HIGH |
| 1002 | NPC scheduling + world sim | 18h | HIGH |
| 1003 | Companion tactical AI | 16h | MEDIUM |
| 1004 | Multiverse NPC persistence | 14h | MEDIUM |

### Phase 11: Weather/Disasters (4 tasks, 62h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 1101 | Physical weather simulation | 16h | HIGH |
| 1102 | Disaster system | 20h | HIGH |
| 1103 | Seasonal progression | 14h | MEDIUM |
| 1104 | Multiverse instability weather | 12h | MEDIUM |

### Phase 12: Test Suite (6 tasks, 100h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 1201 | Unit: Core systems | 12h | HIGH |
| 1202 | Unit: Gameplay systems | 16h | HIGH |
| 1203 | Unit: Render/Physics/Audio/Weather | 16h | HIGH |
| 1204 | Integration tests | 20h | HIGH |
| 1205 | E2E critical flows | 24h | CRITICAL |
| 1206 | Performance benchmarks | 12h | HIGH |

### Phase 13: Quality Gate (4 tasks, 36h)
| Task | Title | Effort | Priority |
|------|-------|--------|----------|
| 1301 | Automated quality checks | 6h | CRITICAL |
| 1302 | Security review + pentest | 12h | CRITICAL |
| 1303 | Architecture docs + ADRs | 10h | HIGH |
| 1304 | Release readiness | 8h | CRITICAL |

### Total: 678 hours (~17 weeks @ 40h/week)

---

## 8. Critical Path (Minimum Viable Release)

```
task-001 → task-002 → task-003 → task-101 → task-102 → task-201 → task-202
    → task-301 → task-302 → task-303 → task-304 → task-401 → task-402
    → task-501 → task-502 → task-701 → task-801 → task-802 → task-803
    → task-901 → task-902 → task-903 → task-1001 → task-1002
    → task-1101 → task-1102 → task-601 → task-602 → task-603
    → task-1205 → task-1301 → task-1302 → task-1304
```

**Critical Path Duration:** ~340 hours (~8.5 weeks)

---

## 9. Milestones

| Milestone | Target Phase | Description | Key Tasks |
|-----------|-------------|-------------|-----------|
| M1: Core Engine | Phase 0 | Game loop, ECS, input, basic render at 60 FPS | 003, 004 |
| M2: Photorealistic Rendering | Phase 1 | PBR, clustered lighting, virtual textures, post-FX | 101-104 |
| M3: Audio & UI Complete | Phase 2-3 | Spatial audio, adaptive music, full HUD, menus, a11y | 202, 203, 302-304 |
| M4: Gameplay Integrated | Phase 4-11 | Save/load, story, progression, combat, physics, AI, weather | 403, 502, 803, 903, 1002, 1102 |
| M5: Mobile Pipeline | Phase 6 | EAS builds, native modules, OTA, CI/CD | 601-604 |
| M6: Test Coverage 80%+ | Phase 12 | Unit, integration, E2E, benchmarks all green | 1201-1206 |
| M7: Release Candidate | Phase 13 | Quality gates, security audit, store ready | 1301-1304 |

---

## 10. Risk Assessment & Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Mobile GPU fragmentation (Mali/Adreno/Apple) | High | High | Vendor-specific render paths, dynamic quality scaling |
| 8ms frame budget on low-end devices | Critical | Medium | Aggressive LOD, draw call budgeting, frame pacing |
| On-device LLM performance | High | Medium | Quantized models (4-bit), fallback to template dialogue |
| EAS Build native module complexity | High | High | Early prototype TurboModules, fallback to JS |
| Multiverse state sync complexity | High | Medium | Incremental implementation, extensive testing |
| App Store review rejection (simulation themes) | Medium | Low | Content review, age rating preparation |
| Bundle size > 20MB | High | Medium | Code splitting, lazy loading, Hermes bytecode |
| Cross-platform save compatibility | Medium | Medium | Schema versioning, migration testing matrix |

---

## 11. Immediate Next Steps (Week 1)

1. **Day 1-2:** Run `task-001` - Configure strict TypeScript, ESLint, Prettier, build validation
2. **Day 2-3:** Run `task-002` - Set up Vitest + Playwright with mobile emulation
3. **Day 3-5:** Run `task-003` - Implement `src/core/main.ts`, `game-loop.ts`, `frame-budget.ts`
4. **Day 5-7:** Run `task-004` - Begin input system (touch + virtual joystick)

**Definition of Done for Week 1:**
- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm test` runs unit tests
- [ ] `npm run test:e2e` runs Playwright on mobile emulators
- [ ] Game starts, runs at 60 FPS with frame budget monitor
- [ ] Touch controls responsive on iPhone 15 / Pixel 8 emulation
- [ ] CI pipeline validates PRs

---

*Blueprint generated: 2026-12-31*  
*Total estimated effort: 678 hours across 13 phases, 65 tasks*  
*Critical path: 340 hours (8.5 weeks) to Release Candidate*
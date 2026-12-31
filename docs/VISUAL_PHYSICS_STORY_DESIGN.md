# Visual Fidelity, Physics, and Story Mode Design

Status: proposal and implementation specification. These ideas are candidates for approval; they are not represented as completed gameplay.

## Product direction

Omniverse Chronicles is a third-person, exploration-led science-fiction adventure. The first production milestone is a believable Earth environment with physically grounded interaction. The presentation target is landscape 16:9, with a 1920x1080 reference composition and adaptive viewport handling for other device aspect ratios.

## Rendering architecture

### Quality tiers

- **Cinematic / high-end desktop:** optional hardware ray tracing for supported reflections, shadows, and Lumen features; high-resolution assets; dense foliage; advanced post processing; high-quality water and volumetrics.
- **High-end mobile:** mobile deferred rendering where supported, carefully budgeted dynamic lights, screen-space effects, reflection captures, optimized water, LOD/HLOD, temporal or spatial anti-aliasing as supported.
- **Broad-compatibility mobile:** mobile forward rendering, baked/precomputed lighting where appropriate, reflection captures, simplified materials, reduced foliage density, conservative post processing.

Hardware ray tracing must be an optional desktop capability tier, not a project-wide requirement. Unreal's documented mobile forward/deferred feature tables list hardware ray tracing as unsupported on standard mobile rendering paths. Runtime capability checks and scalability settings must select the appropriate path. Never assume that a Vulkan-capable phone also supports desktop hardware ray tracing.

### Visual targets

- Geological terrain silhouettes with erosion-inspired ridges, believable slopes, valleys, plateaus and coastal transitions.
- Layered PBR terrain: albedo, normal, roughness, ambient occlusion and height/blend data; vertex colors must be consumed by an assigned material rather than assumed to render by themselves.
- Biome transitions driven by altitude, moisture, temperature and slope.
- Ground cover, shrubs, trees, rocks and fallen branches distributed with deterministic PCG-style rules, density masks, collision budgets and distance LODs.
- Water bodies with shoreline transitions, depth tint, roughness variation, reflection strategy appropriate to the tier, and underwater fog.
- Sky atmosphere, cloud layers, sun/sky lighting, exposure control, fog and weather transitions.
- Rain-wet materials, puddles, wind-driven vegetation, snow accumulation as a later scalable feature.
- Natural landmarks and human traces: trails, bridges, cabins, observatories, abandoned infrastructure and settlements.
- Cinematic camera composition must not crop essential gameplay information on wider or taller screens.

### 16:9 and adaptive framing

Landscape is the default mobile orientation. 16:9 is the reference capture and design ratio, not a forced crop on every device. Keep essential HUD and interaction targets inside a safe frame; use camera FOV and UI anchors that adapt to 16:10, 19.5:9 and other supported ratios. Test both 1920x1080 captures and real device dimensions.

## Physics foundation

Use Unreal Chaos as the authoritative runtime physics layer where practical. Avoid fake scripted motion when a physical interaction is expected.

1. **Character grounding:** swept movement, slope limits, step height, friction, stable landings, fall response and moving-platform support.
2. **Rigid-body interaction:** mass, center of mass, collision profiles, restitution, friction and constraints for movable props.
3. **Material response:** surface types for soil, rock, wood, metal, ice, sand and water-adjacent surfaces; footstep, impact and traction responses.
4. **Environmental forces:** wind volumes, buoyancy experiments, drag, gravity volumes for special locations and controlled impulses.
5. **Destruction:** limited, authored breakable props and debris budgets; avoid global destruction simulation.
6. **Water interaction:** buoyancy and drag for selected objects, splash events and swimming movement; full fluid simulation is not a baseline mobile requirement.
7. **Vehicles:** later milestone using Chaos Vehicles, with suspension, tire friction, braking and terrain response.
8. **Performance:** substepping only where needed, sleep inactive bodies, use simple collision for distant objects, and profile physics cost on target devices.

Physics acceptance tests should cover collision stability, tunnelling at expected speeds, slope traversal, object stacking, mass differences, frame-rate variation, and deterministic gameplay-critical outcomes. Networked determinism is not assumed.

## Story mode: proposed campaign

### Core premise — The Quiet Signal

A global network of remote environmental observatories detects a repeating signal embedded in natural phenomena: auroras, seismic harmonics, deep-ocean currents and atmospheric radio noise. The player is an independent field researcher asked to investigate the anomalies. The mystery gradually reveals that Earth contains a dormant planetary-scale archive left by an unknown precursor culture. The archive is not a weapon; it is a record of worlds that faced ecological and technological turning points.

The player must decide what knowledge to publish, preserve, share with communities, or leave undisturbed. The central conflict is about trust, stewardship, scientific uncertainty and the consequences of discovery.

### Campaign structure

- **Prologue — First Light:** tutorial expedition at a remote observatory; learn movement, scanning, photography, field notes and environmental navigation.
- **Chapter 1 — The Listening Forest:** investigate unusual patterns in a protected forest; meet local researchers and wildlife stewards; discover the first archive marker.
- **Chapter 2 — Beneath the Current:** travel to a coastal research vessel and underwater site; learn diving, buoyancy, pressure-safe exploration and marine observation.
- **Chapter 3 — The Mountain Memory:** follow an aurora-linked signal into an alpine region; navigate weather windows, caves and high-altitude routes.
- **Chapter 4 — The Empty City:** explore an abandoned settlement and reconstruct its history through environmental storytelling, records and restored infrastructure.
- **Chapter 5 — A Shared Sky:** connect observatories across continents; coordinate a global research effort and make choices about access to the archive.
- **Finale — The Living Archive:** enter a vast natural-technology interface and choose how its knowledge is stewarded. Outcomes depend on evidence gathered, communities helped and ecological decisions.

### Story systems

- Branching dialogue with explicit evidence and trust variables.
- Environmental storytelling through architecture, journals, recordings, recovered instruments and landscape changes.
- Optional investigations that alter which facts the player can establish.
- Companion researchers with distinct expertise, motivations and relationship arcs based on trust and collaboration, not romance.
- A field journal that separates verified evidence, hypotheses and unresolved questions.
- Main missions, optional expeditions, regional stories and emergent world events.
- Multiple endings based on stewardship, openness, preservation and collaboration.
- Accessibility options: subtitles, text scaling, navigation assists, remappable controls and reduced camera motion.

## Additional candidate game ideas

These are optional concepts for later approval and prioritization:

1. **Living Planet:** ecosystems change over in-game years; migration, vegetation recovery and climate patterns respond to player decisions.
2. **Expedition Builder:** plan a route, select equipment, manage vehicle cargo and establish temporary field camps.
3. **Photographic Discovery:** identify species, geological formations and atmospheric phenomena using a field camera and evidence tags.
4. **Naturalist Companion:** an AI-assisted in-world field guide that explains discovered flora, fauna and geology using authored lore.
5. **Restoration Projects:** help communities restore wetlands, forests, observatories, bridges and abandoned research facilities.
6. **Lost Infrastructure:** investigate old transit tunnels, hydroelectric stations, research domes and remote communication arrays.
7. **Dynamic Settlements:** settlements have schedules, services, local needs and changing conditions rather than static quest kiosks.
8. **Extreme Environment Expeditions:** explore deserts, glaciers, caves, volcanic landscapes and deep ocean sites with appropriate non-combat traversal systems.
9. **Skywatch Events:** meteor showers, eclipses, auroras, rare cloud formations and planetary alignments create time-limited observation opportunities.
10. **Geology in Motion:** landslides, erosion, river rerouting and coastal change are represented through authored, performance-bounded events.
11. **World Heritage Archive:** collect maps, oral histories, scientific records and cultural artefacts with respectful fictional-world context.
12. **Research Network:** connect remote observatories and unlock shared discoveries across regions.
13. **Player Observatory:** customize a home base with instruments, maps, exhibits and expedition planning tools.
14. **Procedural Cave Networks:** hand-authored landmark chambers connected by seed-driven passages with navigation and geology puzzles.
15. **Ocean Frontier:** surface sailing, underwater exploration, reefs, trenches and marine conservation missions.
16. **Orbital Perspective:** after the Earth campaign, visit a low-orbit station to observe weather, lights and planetary-scale phenomena.
17. **Civilization Atlas:** later universe expansion records fictional civilizations through architecture, science, art and environmental adaptation.
18. **Time Capsule Sites:** reconstruct snapshots of historical eras at selected locations without changing the entire open world.
19. **Community Consequence:** decisions affect local trust, conservation status, access routes and settlement resilience.
20. **Quiet Exploration Mode:** no mission pressure; free roam, photography, weather observation and discovery collection.

## Production gates

1. **Environment slice:** one polished landscape region with terrain material, vegetation, water, sky, weather and a stable 16:9 composition.
2. **Physics slice:** character grounding plus a small set of interactive physical props and environmental forces.
3. **Exploration slice:** field journal, scanner, discovery markers and one complete investigation.
4. **Story vertical slice:** Prologue and Chapter 1 with dialogue, objectives, environmental storytelling and one meaningful choice.
5. **Expansion:** additional biomes and chapters only after profiling, usability tests and content pipeline validation.

## Validation and limits

- No hardware ray tracing support is assumed for Android.
- No claim of photorealism is valid until actual Unreal materials, meshes, lighting and environment assets are assigned and visually tested.
- No claim of physics correctness is valid until Chaos interactions are compiled and tested in-engine.
- The current procedural terrain is a blockout foundation; it still needs a vertex-color-aware material, authored/PCG environment assets, water geometry and a tested map.
- All story and feature concepts above are proposals until separately approved and implemented.

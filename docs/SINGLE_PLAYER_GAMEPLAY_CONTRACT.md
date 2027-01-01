# Omniverse Chronicles — Single-Player Gameplay Contract

## Product mode
Omniverse Chronicles is a strictly single-player, offline-first exploration game.

- One human player controls one persistent campaign.
- NPC engineers, explorers, civilizations, automated facilities and world events are simulated locally as game systems.
- The player owns and progresses their own ships, stations, discoveries, resources, research and timeline choices.
- No multiplayer, co-op, PvP, matchmaking, lobby, player presence, chat, shared-world synchronization or player-to-player trading systems are part of the product.

## Runtime architecture
- The active client is Three.js + TypeScript + Vite, targeting Android mobile browsers first.
- Campaign state is stored locally on the device. Core exploration and progression must not require an account or network connection.
- External network access may be used for optional updates or content delivery only if introduced deliberately; it must never become a dependency for core single-player progression.
- NPC and civilization activity must be driven by local simulation, authored rules and deterministic state—not remote players.

## Gameplay pillars
1. Explore Earth and gather materials.
2. Work with NPC engineers to commission ships from discovered blueprints.
3. Pilot ships manually through space; do not teleport between planets.
4. Explore planetary surfaces, manage environmental hazards and collect rare resources.
5. Return to stations or planetary facilities to refuel, repair, store cargo and research.
6. Progress civilization technology, unlock new destinations and build a persistent personal fleet.
7. Discover story events, alternate timelines and the wider multiverse through solo campaign choices.

## Acceptance criteria for future features
A feature is in scope only if it strengthens the solo campaign, world simulation, exploration, narrative, progression, accessibility or mobile performance. Reject multiplayer-only requirements and avoid adding network services merely to simulate activity that can be handled locally.

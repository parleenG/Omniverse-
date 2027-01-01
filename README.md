# Omniverse Chronicles — Three.js Mobile

Mobile-first browser-rendered 3D exploration prototype. This branch is the active Three.js track; Unreal work remains isolated on `unreal-foundation`.

## Current vertical slice
- Procedural heightfield terrain with layered noise and elevation colour blending.
- Procedural ground texture, instanced forest, lake surface, atmospheric fog and moving sun.
- Third-person follow camera, keyboard movement, touch joystick and touch-look.
- Adaptive renderer resolution for mobile devices.

## Run
```bash
npm install
npm run dev
```
Open the Vite URL in a modern mobile browser. Build with `npm run build`.

## Performance
WebGL is the baseline for Android compatibility. Device pixel ratio is capped and vegetation is instanced.

## Limitations
This is an initial playable environment prototype, not a finished AAA game. Character animation, robust collision/physics, authored PBR asset sets, advanced water, streaming biomes, save data, quests and Android packaging remain future work. Visual fidelity must be evaluated on target devices before claiming photorealism.


TypeScript checks are intentionally scoped to the active Three.js entry points while the previous experimental systems are migrated or retired.

The active scene owns a non-null fog reference for strict TypeScript compatibility.

Fog colour is shared directly with the scene background to satisfy strict nullability checks.

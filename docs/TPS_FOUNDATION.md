# Third-Person Shooter Foundation

## Player camera and combat baseline

The native player pawn is a third-person character with a spring-arm follow camera. The camera uses a right-shoulder offset, collision probing, and smoothing to reduce camera clipping and abrupt movement.

### Implemented in source

- Over-the-shoulder follow camera with a wider exploration field of view.
- Aim state: shortens the camera boom, shifts the shoulder framing, narrows field of view, turns the character toward controller yaw, and reduces movement speed.
- Hitscan fire input: traces from the active player view and applies Unreal point damage to the first visibility-channel hit actor.
- Jump, movement, mouse look, and gamepad axis mappings.
- Keyboard/gamepad input mappings: WASD/left stick movement, mouse/right stick camera, right mouse/left trigger aim, left mouse/right trigger fire.

### Current limitations

This is a gameplay foundation, not a complete weapon system. It has no weapon meshes, muzzle effects, recoil, spread, reload/ammunition, projectile simulation, hit markers, animation montages, target AI, or mobile touch HUD yet. The fire trace is a basic single-hit hitscan implementation. It has not been compiled or tested in Unreal Editor.

## TPS environment requirements

Environment composition must support third-person readability and combat traversal:

- Maintain navigable cover spacing and multiple approach routes through terrain.
- Keep vegetation and ground clutter below the character's visual silhouette at combat-relevant distances.
- Use readable near/mid/far terrain material transitions and avoid excessive visual noise around the aiming reticle.
- Design slopes, rocks, trees, and structures with collision and camera clearance in mind.
- Build the first environment slice as a continuous outdoor region with a clear player-scale reference, then add water, foliage, weather, and landmarks.

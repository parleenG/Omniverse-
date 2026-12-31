# Third-Person Exploration Foundation

## Player camera and traversal baseline

The native player pawn is a third-person character with a spring-arm follow camera. The camera uses a right-shoulder offset, collision probing, and smoothing to reduce camera clipping and abrupt movement.

### Implemented in source

- Over-the-shoulder follow camera with a wider exploration field of view.
- Aim state: shortens the camera boom, shifts the shoulder framing, narrows field of view, turns the character toward controller yaw, and reduces movement speed.
- Jump, movement, mouse look, and gamepad axis mappings.
- Keyboard/gamepad input mappings: WASD/left stick movement, mouse/right stick camera, right mouse/left trigger focus mode.
- Player transform restore and 30-second autosave through the exploration save subsystem.

### Current limitations

This is a traversal foundation, not a complete character controller. A combat trace and its input mappings were removed so the current loop remains focused on exploration, scanning and discovery. The native pawn now has a visible engine-basic-mesh explorer mannequin with a lightweight procedural walk swing. It still needs a production skeletal rig, authored locomotion animation set, climbing/swimming traversal, mobile touch HUD and in-engine validation. It has not been compiled or tested in Unreal Editor.

## TPS environment requirements

Environment composition must support third-person readability and exploration traversal:

- Maintain multiple navigable routes through terrain and clear sightlines to landmarks.
- Keep vegetation and ground clutter below the character's visual silhouette at exploration distances.
- Use readable near/mid/far terrain material transitions and avoid excessive visual noise around discovery markers.
- Design slopes, rocks, trees and structures with collision and camera clearance in mind.
- Build the first environment slice as a continuous outdoor region with a clear player-scale reference, then add water, foliage, weather, and landmarks.

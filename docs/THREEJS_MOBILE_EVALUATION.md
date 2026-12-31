# Three.js Mobile Evaluation

## Decision
Keep Unreal Engine 5 as the primary game engine. Develop the Three.js implementation as a separate, low-friction mobile/browser environment prototype on the same development branch. Do not migrate the production game until real-device tests demonstrate a better result.

## Why
- Three.js is distributed through the browser and is easier to launch on Android without installing an editor or shipping a native engine runtime.
- Three.js uses WebGL 2 through `WebGLRenderer`; WebGPU support is evolving and browser/device support remains variable. The prototype therefore uses the established WebGL2 path.
- Unreal provides a more complete high-end game pipeline for world streaming, landscape tooling, physics, material authoring, cinematic lighting, profiling and asset production.
- Neither engine guarantees photorealism by itself. Photorealism depends on scanned assets, PBR materials, lighting, terrain detail, animation, post-processing and art direction.
- A mobile browser environment should prioritize bounded draw calls, instancing, conservative shadows, texture budgets and adaptive resolution.

## Prototype acceptance tests
1. Open the environment in Android Chrome in landscape orientation.
2. Confirm first frame and stable input after refresh.
3. Verify touch movement, camera look, jump, terrain grounding and resize.
4. Record average FPS, 1% low FPS, GPU/CPU frame time, memory and thermal behaviour for a 10-minute session.
5. Repeat at low, medium and high quality presets.
6. Compare the same authored environment and asset set against the Unreal Android build on the same device.
7. Retain Three.js only as the primary route if it meets the target frame-time, visual-quality, stability and feature-parity requirements.

## Known prototype gaps
- Real scanned tree, rock, grass, terrain and HDR assets still need to be imported.
- The current vegetation is procedural fallback geometry.
- The river is a geometric visual surface, not a fluid simulation.
- The terrain is one finite mesh; world partitioning, clipmaps/chunks and LOD are not yet implemented.
- The character uses simplified height-field movement rather than a production physics/collision stack.
- No compilation, Android run, screenshot capture or performance benchmark has been executed in this workflow.

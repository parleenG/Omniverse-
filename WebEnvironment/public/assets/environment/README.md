# Local Environment Asset Drop

Place optimized GLB assets here using these exact optional names:
- `tree_01.glb`
- `rock_01.glb`

The browser scene attempts to load these files locally. If they are absent, the procedural fallback scene remains active.

Before adding assets:
1. Verify the source license and preserve the original asset URL and author in `docs/ENVIRONMENT_ASSET_MANIFEST.md`.
2. Prefer CC0 sources such as Poly Haven.
3. Reduce tree geometry into at least three LODs and use 1K/2K texture maps for mobile.
4. Compress GLB geometry and textures; do not commit multi-hundred-megabyte 8K source bundles to the mobile runtime.
5. Test foliage alpha masking, normals, scale and pivot in the browser scene.

No external model is bundled in this directory yet.

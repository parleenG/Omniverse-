# Environment Asset Manifest and Integration Plan

## Licensing rule
Prefer original Poly Haven assets and verify each asset's current page before shipping. Poly Haven states that its library assets are CC0 and may be used commercially. Keep a local source manifest for provenance even when attribution is not required.

## Candidate assets

| Asset | Use | Source and production note |
|---|---|---|
| Tree Small 02 | Broadleaf tree hero asset | [Poly Haven](https://polyhaven.com/a/tree_small_02). The high-resolution source is extremely heavy; the web build should use a reduced mesh and 1K/2K textures, then instance the optimized LODs. |
| Fir Tree 01 | Conifer forest variation | [Poly Haven](https://polyhaven.com/a/fir_tree_01). The full source package is very large; do not ship the full-resolution package to mobile. Extract a reduced LOD and compressed textures only. |
| Rock Moss Set 01 | Mossy rock clusters and riverbank dressing | [Poly Haven](https://polyhaven.com/a/rock_moss_set_01). Use merged low-poly variants and distance LODs. |
| Moss 01 | Forest floor and wet ground detail | [Poly Haven](https://polyhaven.com/a/moss_01). Use small geometry clusters sparingly and prefer material/texture detail at distance. |
| Forest Ground 01 | Forest soil, leaf litter and undergrowth PBR surface | [Poly Haven](https://polyhaven.com/a/forrest_ground_01). Use 1K or 2K map sets on mobile; reserve 4K for high-end desktop close-ups. |
| Rock Ground | Exposed rock and gravel biome | [Poly Haven](https://polyhaven.com/a/rock_ground). Use tiled 1K/2K PBR maps and blend by slope/elevation. |

## Mobile import budgets
- Tree LOD0 should be reserved for close hero trees; use LOD1/LOD2 for the majority of the forest.
- Use instanced rendering for repeated trees, rocks, grass and debris.
- Keep individual mobile texture maps at 1K where possible, 2K only for hero surfaces.
- Compress color maps to GPU-friendly formats in the production pipeline; keep normal and roughness maps linear.
- Avoid full 8K/16K asset bundles in the browser build.
- Keep asset loading local and versioned; do not make the runtime depend on a third-party asset host.

## Current integration status
No scanned Poly Haven model or PBR map has been imported into the repository yet. The current browser environment uses procedural fallback meshes and a procedural detail texture. This manifest is a verified candidate shortlist and an optimization policy, not a claim that these external assets are already in the game.

## References
- [Poly Haven asset license](https://polyhaven.com/license)
- [Tree Small 02](https://polyhaven.com/a/tree_small_02)
- [Fir Tree 01](https://polyhaven.com/a/fir_tree_01)
- [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01)
- [Moss 01](https://polyhaven.com/a/moss_01)
- [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01)
- [Rock Ground](https://polyhaven.com/a/rock_ground)

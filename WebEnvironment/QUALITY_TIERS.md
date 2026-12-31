# Browser Environment Quality Tiers

The current prototype selects a conservative mobile profile when a coarse pointer is detected.

| Tier | Target | Rendering budget |
|---|---|---|
| Mobile Low | Entry Android devices | 700 tree instances, 450 rock instances, pixel ratio capped at 1.35, no real-time shadows, WebGL2 |
| Desktop | Laptop/desktop browser | 1,600 tree instances, 1,000 rock instances, pixel ratio capped at 1.8, directional shadow map |
| Future Mobile High | To be enabled only after device profiling | Higher vegetation density, selective shadows, larger texture budget |

## Production requirements
- Replace device heuristics with a user-selectable quality setting and measured GPU capability checks.
- Add terrain chunking, distance-based vegetation density, frustum culling and texture mip budgets.
- Add a reduced-motion mode and thermal-aware quality fallback.
- Record average FPS, 1% lows, frame time, memory and temperature on physical Android devices.
- Do not label a tier as supported until it has passed a repeatable 10-minute device test.

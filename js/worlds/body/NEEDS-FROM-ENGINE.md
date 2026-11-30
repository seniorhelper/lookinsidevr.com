# Body world: engine notes (v3)

What the body world now exports for the v3 engine (all guarded, so a v2 engine still runs it):
- `missions` (3 find missions with tags `valve`, `wbc`, `organ`, and one quiz mission), `badge`, `stops[i].quiz` on all 10 stops.
- `avatar(ctx)`: the rider's own red blood cell (about 2.8k triangles, 1 draw call). It is centred 0.2 m below the seat origin, disc flat, so the "Behind me" boom looks down onto it. If the seat origin is not at eye height, tell the body session the right offset.
- `ctx.game.target(...)` is called once per target at the end of `build`: 4 heart valves, 6 organ landmarks, 6 white blood cells.

Requests:
1. **Moving targets.** The 6 white blood cell targets are empty `Object3D`s that the world moves every frame and hides (`visible = false`) while the cell is out of range. Please read `matrixWorld` each frame for picking, and skip targets whose `visible` is false.
2. **Target count vs lap.** One lap passes all 4 heart valves, bone marrow, lungs and one organ branch, so every mission can be finished in one lap. No change needed unless missions must name a `seg`.
3. **Foveation.** This world is dark and soft, so `renderer.xr.setFoveation(1)` is fine here (REALISM-AND-GPU-WEBXR.md 1.3).
4. Carried over: the cull tick counts `dt` (capped at 0.05 s), so on very slow machines culling refreshes rarely. The body recomputes its visibility inside each cullable test.
5. Carried over: a world-space fork panel pinned at the fork would be a nice option later.

GPU notes for the headset pass: the body now uses ONE real light (the key light) plus a hand-written headlamp term, no sheen anywhere, clearcoat only on the heart wall, leaflets, cords and blood cells. If GPU is still over 80 % in the heart, the first cuts are: `clearcoat: 0` on `M.heart` (world.js), then fewer far red cells (`TOTAL` in blood.js).

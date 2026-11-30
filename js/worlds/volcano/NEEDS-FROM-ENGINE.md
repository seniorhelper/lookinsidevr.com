# Volcano world: requests for the engine (js/app.js)

Status 2026-11-30 (v3). Earlier requests (empty particles, `stops[i].u`, `far`) were done by the engine in v2.

1. **Fog colour:** world.js drives `scene.fog.color`, `scene.fog.density` and `scene.background` every frame (mood keyframes along the ride). Please keep never resetting them per frame when `ownsScene` is true.
2. **Avatar not checked in the real "Behind me" view:** the volcano worktree's `js/app.js` has no v3 view switch yet. The pod (`avatar.js`, 3 draws, about 6.4k triangles) was rendered on its own only. Origin = rider's eyes, -Z forward; hull centre 0.45 m below the eyes. Please check it in the boom view, especially in the lava tube (lowest ceiling) and the vent tunnel, and set `scale` / `boom` if the boom pokes through.
3. **Targets:** registered through `ctx.game.target` (guarded) with Object3D anchors inside culled groups and short `range` values (12-25 m in caves, 45-90 m for the lava lake, fountain and ocean entry, which are open). Please confirm `range` and `radius` are read per target.
4. **`ctx.onQuality`:** not used yet. If the governor steps down here, the cheapest cut is the steam sprites (one instanced draw, about 600 octagon quads).
5. **Pass 2 (v3-volcano2):** `build` is now async (it loads five baked PNGs from `/assets/volcano/`, about 4 MB, made by `tools/bake_tex.py`). Outdoors the local point light is re-used as the moon (still 2 dynamic lights). Missions/targets could not be checked in this worktree: its `js/app.js` has no `ctx.game`.

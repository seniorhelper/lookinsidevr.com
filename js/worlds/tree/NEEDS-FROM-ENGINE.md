# Tree world: requests for the engine session

1. **`particles: []` crashes the engine.** `js/app.js` ~line 249 does `const d0 = WORLD.particles[0]` and reads `d0.type` for the "my cell" view, so a world with no engine particles throws and falls back to classic. WORLD-API.md recommends `[]`. Fix: guard `d0` (skip `myCell` or use a default drop). Workaround in tree: one small `drop` set (10 drops).
2. **Point-size scale for GPU particles in XR.** Worlds that use `THREE.Points` need the per-eye projection scale (`eyeHeightPx / (2*tan(fov/2))`). Tree guesses 900 px in XR. A `ctx.pointScale` getter would help.
3. **Optional `ctx.pmrem`** would be reused if present (tree creates its own PMREMGenerator otherwise).

## v3 (2026-11-30)
4. **Targets without geometry.** Several tree targets are empty `Object3D` anchors placed on a real prop that is part of a merged or instanced mesh (a pit field, one growth ring, one lichen). Please gaze-pick targets by a sphere of `radius` around the object's world position, not by raycasting its geometry. `endodermis`, `guard cells` and the butterfly are real meshes/groups (the butterfly moves every frame).
5. **Avatar ctx.** `avatar(ctx)` reads `ctx.THREE` and, if present, `ctx.ENV.uTime` (for the caustic shimmer). The droplet sits 0.66 m under the seat origin (eye), about 1.1 m long, tail toward +Z. `update(dt, t, speed)` only scales meshes and moves 7 instances (no allocation).
6. **enclosed(u)** is valid only after `build` ran (returns false before).

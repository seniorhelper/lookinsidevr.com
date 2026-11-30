# Tree world: requests for the engine session

1. **`particles: []` crashes the engine.** `js/app.js` ~line 249 does `const d0 = WORLD.particles[0]` and reads `d0.type` for the "my cell" view, so a world with no engine particles throws and falls back to classic. WORLD-API.md recommends `[]`. Fix: guard `d0` (skip `myCell` or use a default drop). Workaround in tree: one small `drop` set (10 drops).
2. **Point-size scale for GPU particles in XR.** Worlds that use `THREE.Points` need the per-eye projection scale (`eyeHeightPx / (2*tan(fov/2))`). Tree guesses 900 px in XR. A `ctx.pointScale` getter would help.
3. **Optional `ctx.pmrem`** would be reused if present (tree creates its own PMREMGenerator otherwise).

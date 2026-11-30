# Volcano world: requests for the engine (js/app.js)

1. **`particles: []` crashes the engine** (app.js ~line 249: `WORLD.particles[0].type` for the "my cell" marker).
   Workaround in world.js: one tiny 8-ember particle set. Please guard `d0` (skip myCell when there are no particles).
2. **Tone mapping:** the volcano sets `renderer.toneMapping = ACESFilmicToneMapping` (exposure 1.05) in `build()`.
   UI panels (MeshBasic/Shader with `toneMapped` default true) will get slightly dimmer. Suggest `toneMapped:false` on UI materials.
3. **Fog colour:** world.js drives `scene.fog.color`, `scene.fog.density` and `scene.background` every frame (mood keyframes along the ride).
   If the engine ever resets these per frame, please skip that when `ownsScene` is true.
4. **Stops are evenly spaced in arc length** (`u = (i + 0.5) / n`). The volcano path was hand-tuned so each stop lands in its set
   (`tools/pathcheck.mjs`). A per-stop `u` override from the world (e.g. `stops[i].u`) would make this much easier.
5. Camera `far = 400` limits the crater vista; the world fits inside it (sky dome r=370). A world-settable far would help.

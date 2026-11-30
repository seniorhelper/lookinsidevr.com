# Body world: requests for the engine session

1. **Allow `particles: []`.** `app.js` reads `WORLD.particles[0]` for the "see my cell" view (`d0`), so an empty list crashes.
   Body works around it with one tiny hidden 20-count rbc set (1 wasted draw call). Please guard `d0` (or let worlds supply their own "my cell" mesh).
2. **`applyQuality()` can set `mesh.count` above the allocated instance count** when `particles` setting is off and `count * 0.4 < 8`
   (`Math.max(8, ...)`), which then reads `items[i]` undefined in `updateParticles`. Clamp to `ps.full`.
3. **Heartbeat phase.** Body syncs its wall swell and valves to `t / 0.857`. If the engine exposes `ctx.beat` (beats since start, same clock as the
   heartbeat sound), body already uses it: `typeof ctx.beat === 'number'` (note: needs to be a getter or updated value on ctx).
4. **Tone mapping.** Body sets `renderer.toneMapping = ACESFilmic`, exposure 0.95 in `build()` unless `ctx.toneMappingSet` is true.
5. **Debug hook.** With `?dev=1` body exposes `window.__body = { camera, rig, scene, ... }` so the headless tool can aim the camera.
6. **Build time.** Geometry + procedural textures take about 1.1-1.6 s on desktop (23 shader programs). On Quest this may approach 3-4 s;
   an async build with `ctx.progress` would let body spread texture generation over frames.

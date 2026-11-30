# Phone world: requests for the engine session

1. **Empty `particles` crashes the engine.** `app.js` reads `WORLD.particles[0].type` (my-cell preview) and `applyQuality()` forces `count = max(8, ...)`, so `particles: []` throws in `updateParticles`. Workaround in phone: one invisible 8-item particle set. Please guard both (skip my-cell and the particle loop when the list is empty).
2. **Tone mapping:** phone sets `renderer.toneMapping = ACESFilmic` and changes `toneMappingExposure` per set. UI panels already use `toneMapped:false`, so they are unaffected. If the engine adds ACES globally, keep exposure writable by worlds.
3. **Fog per set:** phone rewrites `scene.fog.color/density`, `scene.background` (points at `scene.fog.color`) and `ENV.uFog/uFogD` every frame. Please do not cache fog colour elsewhere.
4. **Stops are evenly spaced** (`u = (i + 0.5) / n`). Phone solves its route so stops land on set pieces. An optional `stops[i].u` override from the world would remove the need for the solver.
5. Shared CDP port: several helpers were told to use `--remote-debugging-port=9771`, so headless tabs collide. Phone uses 9781.

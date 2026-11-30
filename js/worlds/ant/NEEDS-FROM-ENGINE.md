# Ant world: requests for the engine helper

Resolved by the v2-realism engine (merged): `particles: []` is safe (fake dust specks removed), async `build` with `ctx.progress`,
`ctx.pmrem`, ACES when `ownsScene` (`exposure: 0.82` set in world.js), `stops[i].u`, `far`.

Still open / nice to have:
1. **Fog/background:** the ant world changes `scene.fog.color`, `scene.fog.density`, `scene.background` and `ENV.uFog`/`uFogD` as the rider's depth changes (smoothly). Please keep letting worlds animate them.
2. **Assets:** the world now loads `/assets/ant/*.bin` and `*.png` (about 11 MB) during `build`. If the engine adds a service worker or preload list, include `assets/ant/`.
3. **MSAA in XR:** ant hair uses `alphaToCoverage`. It needs a multisampled XR framebuffer to look soft; without MSAA the strands are still tapered geometry, just harder edged.

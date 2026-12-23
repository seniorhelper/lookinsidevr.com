# Guinea pig world: requests for the engine helper

The world is module-only (`js/worlds/guineapig/world.js`, no classic entry needed). It loads by `?w=guineapig` through the
engine's dynamic import, so registration in `js/worlds.js` is only needed for the world list / menus.

1. **Sound hook (wish, not a blocker):** Fluffles "wheeks hello" at stop 2 and popcorns at stops 5 and 10. The world has
   no way to make a sound through the engine's audio graph (master gain, mute, the user's gesture). A tiny hook such as
   `ctx.sfx(freq, dur, vol, type, slide)` wrapping the engine's `tone()` would let the world play a short synthesized
   rising whistle (two notes, ~0.3 s each, quiet). Until then the world plays no sound of its own.
2. **Fog/background:** like the ant world, this world animates `scene.fog.color`, `scene.fog.density`, `scene.background`,
   `ENV.uFog`/`uFogD` and `renderer.toneMappingExposure` every frame (kitchen -> tunnel -> grassland -> dusk). Please keep
   letting worlds own them.
3. **Culling at start:** the world sets `.visible` on its cullables once at the end of `build` (kitchen on, grassland off).
   The two sets swap only at the middle of each tunnel's dog-leg, where neither tunnel mouth can be seen.
4. **`far: 1500`:** the hawk flies about 300 to 450 m away up the sun line during the lookout stop; the sky dome is drawn at the far plane.
5. **View "Behind me":** the rider's own golden guinea pig is about 6 m long, so the world sets `boom: [9.5, 2.6]`. In the
   tunnels (radius 3.2 m) the boom camera sits near the tunnel roof; please check `scale`/`boom` handling if the engine
   changes how the boom is clamped.

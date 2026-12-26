# Ant world: requests for the engine helper

Resolved by the v2-realism engine (merged): `particles: []` is safe, async `build` with `ctx.progress`, `ctx.pmrem`, ACES when
`ownsScene` (`exposure: 0.82` set in world.js), `stops[i].u`, `far`.

## Open for v3
1. **Fog/background/sky:** the ant world animates `scene.fog.color`, `scene.fog.density`, `scene.background`, `ENV.uFog`/`uFogD`
   every frame from "how far the roof has closed over the rider" (smooth along the route). Please keep letting worlds own them.
2. **Culling at start:** the world sets `.visible` on its cullables once at the end of `build` (surface on, underground off).
   The engine's 0.3 s cull timer then takes over. If the engine ever starts a ride somewhere else than u = 0 (resume, `__liv.at`),
   run the cull tests once right away so the wrong set is never drawn for a few frames.
3. **Rider pitch on slopes:** the rig only yaws. The descent now keeps the eye one ant-height over the tunnel floor, and Ruby
   and the rider's own ant pitch with the slope, but the camera itself stays level (comfort). If the engine adds an optional
   gentle rig pitch (a few degrees, eased), the entrance ramp (about 20 degrees) is the place it would read best.
4. **Avatar placement:** `avatar(ctx).obj` expects its origin at the rider's eye point (the point that follows the path) with
   -z forward, like the rig. The model is offset inside the group (feet 0.55 below the origin). `update(dt, t, speed)` wants
   the ride speed in m/s. `scale: 1.2` puts the "Behind me" boom about 1.9 m back and 0.6 m up, which fits inside the tunnels
   (roof is about 1.2 m over the eye).
5. **Game targets:** the world registers plain `Object3D` anchors (world position + `radius`) placed on the real props, because
   the props are instanced. Tags used: `seed` (4), `brood` (4: two egg piles, larvae, pupae), `queen` (1), plus `midden`, `dew`
   and `digger` as explore-only facts.
6. **Assets:** the world loads `/assets/ant/*.bin` and `*.png` (about 13 MB) during `build`. If the engine adds a service worker
   or preload list, include `assets/ant/`.
7. **MSAA in XR:** ant hair uses `alphaToCoverage` and needs a multisampled XR framebuffer to look soft. Strands are never
   drawn thinner than about 1.5 px (they fade instead), so without MSAA they are harder edged but do not shimmer.
8. **Lights:** the world keeps 2 dynamic lights (sun + rider lantern) + hemisphere and only changes their intensity, so no
   shader recompiles happen on the descent.
9. **Asset rebuild warning (not an engine item):** `tools-ant/ant_build.py` still winds every body part inside-out
   (`Part.mesh_data` faces), which made the ants see-through. The shipped `assets/ant/*_lod*.bin` and `ant_hair.bin` were corrected
   after export. Before any rebuild: reverse the face order (and face UVs) in `mesh_data`, then set `normalScale` in
   `ant.js` back to (1, 1). Check: the signed volume of each mesh must be positive.
10. **Caching:** the corrected `.bin` files keep their old names. At release, make sure `/assets/ant/` is revalidated or
    version-stamped, or a returning rider can get the old meshes with the new code.

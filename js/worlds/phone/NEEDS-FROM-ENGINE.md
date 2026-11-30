# Phone world: requests for the engine session

Done by the engine already (thanks): empty `particles` guard, `stops[i].u`, keeping exposure writable, fog animated by worlds.

Open (v3, 2026-11-30):
1. Phone builds its whole world under one root group scaled by `WS = 0.6` (layout units -> metres), so `path()` is already in metres. Nothing to do, but if the engine ever walks `scene.children` to find world meshes, look inside `phoneRoot`.
2. Phone sets `renderer.toneMappingExposure` every frame (per-set mood). Please keep it writable in v3.
3. `enclosed(u)` is supplied (inside the package, the die hall and the battery roll).
4. Find targets are `Object3D` markers parented to set meshes that the world culls, so a hidden set's targets are not pickable (the v3 `shown()` check covers this). Radii are in metres.
5. Please keep `__liv.info()` returning `renderer.info.render` (calls, triangles); the phone QA script records it per stop.

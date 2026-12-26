# Beehive: what the engine can call

`build(ctx)` returns `{ update, cullables, interact }`. The same object is at `window.__hive.act`. Points and directions are `THREE.Vector3` in world space (not rig space).

## Touch: `interact.poke(point, radius = 1.3)`
Call it when a fingertip, a controller tip or a clicked ray lands on something. 1 unit is 8.7 mm; a bee is about 1.5 units long. 1 to 1.5 suits a finger, 3 suits a wave of the hand.
- Bees in reach hop up, buzz (played here through `ctx.sfx`) and settle again. The queen, her court, the dancer and her followers are never disturbed.
- An open honey cell ripples. A capped brood cell turns glassy for 6.5 seconds and shows the pupa.
- Returns `{ bees, cell }` or null. `cell` is `{ comb, kind, label, pos }` with kind honey, honeycap, capped, larva, egg, pollen or empty.
- Calls closer than 0.3 s together are ignored, so it is safe to call every frame while a finger is in the comb.

## Point: `interact.pointAt(origin, direction, range = 14)`
Call it each frame (or every third) with the hand, controller or gaze ray. The bee nearest the ray is lit softly. Returns null or `{ kind, job, text, pos, bee }`: `job` is a short title ("Guard bee"), `text` one line, `pos` a point above her back that follows her (good for a small label). The same object comes back while the same bee is pointed at. Call `interact.clearPoint()` when the ray goes away.

`interact.cellUnder(point)` names a cell without touching it.

## Follow the dancer: `interact.dancer` (stop 4)
- `trail(true | false)`: fades a soft line of light in or out along her straight run.
- `from`, `to`: ends of the run in world space. `angleDeg`: angle from straight up the comb, clockwise positive. `normal`: away from the comb.
- `position(out)`: where she is now. `waggling`: true while she is in the straight run.
- Idea: ask the rider to trace the run with a hand from `from` to `to`, then point the way the flowers lie.

## Worth staying for: `interact.highlights`
A list of `{ id, label, pos, from, radius, seconds, live }`. `pos` is what to look at, `from` a good place for the eye, `seconds` a suggested stay, `live(out)` (or null) the moving target now. Ids: dance, nursery, queen, honey, builders, door. The ride should wait while the rider is looking at one, and no panel should stand between `from` and `pos`.

## Rebuilding the bees
`cd js/worlds/hive/tools`, then `sh blender-run.sh build_bees.py <work folder>` (about a minute, takes and releases the shared Blender lock), then `python pack_bees.py <work folder>`. Paint: `python paint_wood.py <folder with the 2k scan>`. Pictures: `node shots.mjs <base> <out folder> all gpu`. Numbers: `node measure.mjs <base>`.

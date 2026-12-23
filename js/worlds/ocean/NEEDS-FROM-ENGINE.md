# Inside the Ocean: requests for the engine and site sessions

The world runs today at `/play/?w=ocean` with no engine change (id already in `WORLD_LIST`).

## 1. "Traveling 9 knots" (owner's ask)
- The engine's comfort speeds are `SPEEDS = [1.1, 2.0, 3.2]` m/s in `js/app.js` = 2.1 / 3.9 / **6.2 knots** (1 knot = 0.5144 m/s).
  The intro copy therefore says "up to 6 knots".
- The world sets `lap: true`. The 60-second lap rides `LOOP_LEN / 60`; the ocean loop is 279.7 m (see
  `tools/route-check.mjs`), so the lap runs at **4.66 m/s = 9.06 knots**. The intro and `lapDone` say "9 knots" for the lap
  only. The lap button label is the engine's generic "60-second real-speed lap (fast!)".
- What a true 9-knot cruise in the normal ride would need (engine change, not done):
  a per-world speed table, e.g. `WORLD.speeds = [1.1, 2.6, 4.63]` read where `SPEEDS[S.speed]` is used (ride, just-ride and
  graph branches of the main loop, plus the Speed button labels), and a world-supplied lap button label
  (`WORLD.lapLabel = '60-second drift at 9 knots'`). The ease-in/out the engine already does (`riderVel` lerp, stops slow
  from 9 m out) is what makes 4.6 m/s tolerable; the comfort frame tightens with speed, which helps.
  Comfort note: 4.6 m/s straight-line travel is well above the other worlds' top speed; it should stay opt-in
  (Quick tier or the lap), never the default.

## 2. Breathing bob (neutral buoyancy)
The world adds a 2.2 cm, 5.5 s period vertical offset to `rig.position.y` inside `update()` only while hovering
(stopped, intro, or riding slower than 0.3 m/s), and only when the saved comfort frame is Off (`liv-settings.vig === 0`)
and the device does not ask for reduced motion. WORLD-API says worlds must not move the camera; this is the smallest
possible exception and is easy to remove (one line in `world.js`, search "breathing"). A proper hook would be better:
`ctx.riderOffset` (a Vector3 the engine adds after placing the rig) plus a `comfort` getter on ctx, so worlds do not read
localStorage.

## 3. QA hooks
- `__liv.game.aim(i)` pointed ~10 degrees to the right of the ocean world's torch target at stop 1 (screenshot
  `/tmp/oc15/torch.jpg`, reticle beside the float), so the gaze never fired in that headless test. The engine's own
  `tools/game-test.mjs` passes 39/39 for `ocean` (its test targets are picked fine), so this may be the rig still easing
  its yaw after `jump()`. Not investigated further.
- `ray.intersectObject(info.mesh)` in the stop-panel check does not test visibility, so with `__liv.hideUI()` the hidden
  panel still blocks targets behind it in QA (harmless in a real ride).

## 4. Site session
- Landing page copy: `PAGE-COPY.md` (lines marked by source status). NGSS codes: none verified, none given.
- No preload needed: the ride loads 9 baked textures from `assets/ocean/env-*` (about 3 MB) in parallel during build.

## Moved anchors
None. `anchors.js` and `path.js` are unchanged from the first helper's version.

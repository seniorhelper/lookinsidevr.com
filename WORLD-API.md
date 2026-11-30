# LookInsideVR v2 — world module contract

Goal of v2: each ride must feel like *being inside a real place*, not a tube. Realistic materials, real lighting, layered effects, varied sets (open spaces, squeezes, big reveals). "Not generic." Target: a first-time rider says "wow" in the first 10 seconds.

## Ownership (who may edit what)
| Area | Owner session |
|---|---|
| `js/app.js`, `js/decor.js`, `js/worlds.js`, `css/`, HTML pages, `play/`, `js/fx/` | **Engine** session only |
| `js/worlds/<id>/` (and `assets/<id>/`) | the **<id> world** session only |
| `WORLD-API.md` | Engine (others propose changes in their report) |

Never edit outside your area. If you need an engine change, write it in `js/worlds/<id>/NEEDS-FROM-ENGINE.md` and work around it locally.

World ids: `phone`, `volcano`, `body`, `tree`, `ant` (new: red ant colony).

## How the engine loads you
`/play/?w=<id>` → engine does `import('./worlds/<id>/world.js')` and merges `default` over the classic v1 entry in `js/worlds.js` (if any). `?classic=1` forces the old v1 tube. If your file is missing, the classic world runs. If your `build` throws, the engine logs the error and reloads with `?classic=1`. A world with no classic entry (`ant`) and no module shows a "This world is still being built" card instead of falling back to another world's facts.

## What `js/worlds/<id>/world.js` exports
```js
export default {
  // --- meta (required for 'ant'; others may override v1 values from js/worlds.js) ---
  id, name, short, page, blurb, introTitle, introBody, introFun, guide, audio, uiAccent, gradient, map,
  stops: [ { title, facts: [...], gen?, pal? , radius? }, ... ],   // verified facts only, kid-friendly
  path: () => [[x,y,z], ...],         // closed loop control points; engine builds a CatmullRom curve. Rider moves along it.
  tubeRadius, chamberRadius,          // still used by engine for UI placement / picking scale
  fog, fogDensity,                    // engine sets scene.fog + background from these
  particles: [],                      // leave [] if you do your own particles (recommended)

  ownsScene: true,                    // engine skips the v1 tube/chambers/events; you build everything
  exposure: 1,                        // optional: renderer.toneMappingExposure (ACES filmic), default 1
  async build(ctx) { ... return { update(dt, t, u, riderVel, state) {}, cullables: [{ obj, test: u => bool }] }; }   // may be sync or async
};
```
`ctx` = `{ THREE, scene, camera, rig, renderer, curve, L, R, frameAt(u,out), mkF(), wrap(u), arcDist(ua,ub), stops (with .u 0..1 along path), ENV, softMat, params, quality (getter 0.3..1), pmrem, progress(f), tick() }`.

### Loading (build may be async)
- `build` may return a Promise; the engine `await`s it. While it runs, the start card shows a calm "Building your world… NN%" bar (no flashing, no spinner) and the Play / Enter VR buttons stay disabled.
- Call `ctx.progress(fraction)` (0..1, never goes backwards) as you finish big steps, e.g. after each procedural texture.
- The page only repaints when you yield: `await ctx.tick()` between heavy steps (resolves on the next animation frame, or after 50 ms if frames are paused).
- Keep total build under ~4 s on Quest 3. If `build` throws, the rider gets the classic world instead (see above).

### Renderer defaults (v2 only)
- When `ownsScene: true`: `renderer.outputColorSpace = SRGBColorSpace`, `renderer.toneMapping = ACESFilmicToneMapping`, `renderer.toneMappingExposure = WORLD.exposure ?? 1`. Author colours and light intensities for ACES (bright things roll off softly; you will usually need stronger lights than with no tone mapping).
- Classic v1 worlds keep `NoToneMapping`, because their MeshBasic/Points decor would shift colour under ACES. The engine UI (panels, buttons, guide, reticle, comfort frame) is not tone mapped in either mode.
- `ctx.pmrem` is a ready `THREE.PMREMGenerator(renderer)`. Typical use: build a small env scene, `scene.environment = ctx.pmrem.fromScene(envScene, 0.04).texture`, then dispose the env scene. Do it once in `build`, never per frame.
- Custom `ShaderMaterial`s are only tone mapped if your fragment shader includes `#include <tonemapping_fragment>` (put it before `#include <colorspace_fragment>`). Add it so they match your standard materials.
- More ctx (getters, safe at any time): `ctx.riderS` (metres along the path), `ctx.beat` (heartbeats since start, same 0.857 s clock as the heartbeat sound, runs even with sound off), `ctx.pointScale` (pixels per unit for `Points` size, per eye in XR), `ctx.toneMappingSet` (true: the engine already set ACES; you may still change `renderer.toneMappingExposure` any time).
- Optional world fields: `stops[i].u` (0..1, ascending) places a stop exactly instead of even spacing; `far` sets the camera draw distance (default 400 m).
- Fog: the engine sets `scene.fog`, `scene.background` and `ENV.uFog/uFogD` once at start and never again, so worlds may animate them freely.
- `particles: []` is safe (the engine no longer needs a particle def for its "see my self" model). `ctx.quality` is readable during `build`.
- `stops[i].u` = where along the path each stop sits. Build your big set pieces there.
- `frameAt(u, f)` gives position + tangent/normal/binormal at u. `L` = path length in meters.
- `update` is called every frame. **No allocation per frame** (no `new` in update), no per-frame canvas redraws.
- `cullables`: engine toggles `.visible` every 0.3 s. Keep a generous margin (≥ 90 m) so nothing pops in view; use fog to hide the edge.

Engine keeps: seat/recenter, gaze + dwell buttons, menus, info panels, toasts, map, guide, audio, comfort frame, speed, stops logic. Don't rebuild those.
- Pop-up rules the engine enforces (don't fight them): every toast closes by itself within 10 s; the info panel shows only in `intro`/`stop`, settings only in `settings`; a waiting panel glides back in front of the rider if they look away for 1.5 s; the comfort frame draws under the UI. Keep your own meshes from hiding UI: UI uses `renderOrder` 10-20 with `depthTest: false`, so avoid `renderOrder` above 9 on scene objects.
- `map.stops` should have one entry per stop. `update` is wrapped in try/catch: an exception logs once and the ride keeps going, but your world stops animating, so test it.

## Route graph: choose your path (optional)
A world can swap its single loop (`path`) for a graph of segments. Worlds without `segments` behave exactly as before.
```js
segments: [ { id: 'lheart', points: [[x,y,z], ...], junction: 'arch', label: 'Left heart' },   // ends at a fork
            { id: 'brain',  points: [...], next: 'svc' },                                     // ends by joining another segment
            { id: 'marrow', points: [...], next: 'ivcLow', start: true } ],                    // ride starts here (else segment 0)
junctions: { arch: { title: 'The aortic arch: choose your path', default: 2, rotate: true,
                     choices: [ { seg: 'brain', label: 'Brain', teaser: 'Up the carotid artery' }, ... ] } },   // 2-4 choices
stops: [ { seg: 'brain', at: 50, title, facts, fun, kicker? }, ... ],   // at = metres from the segment start (or t: 0..1)
map: { draw(ctx, w, h, sel), pos(segId, t, out), panel: [wM, hM], px: [w, h] }
```
- Each segment is its own open centripetal CatmullRom through `points`. A segment ends at the first point of whatever follows, so share that point. Forks and merges read best with the joining tangents within about 40 degrees.
- **Forks:** 16 m before the end of a `junction` segment, the rider slows and holds 3 m short of the fork. A panel floats in front with one big gaze-dwell button per branch (organ plus a one-line teaser), ordered left to right the way the branches really leave. The default auto-picks after 10 s, so nobody gets stuck. The countdown pauses while paused or in settings, and the panel comes back after settings close. With `rotate` (the default), "default" means the first branch not yet ridden this session, so a hands-free rider sees something new each lap. The 60-second lap always takes `default` and never stops; its speed is the default loop length / 60.
- **No snap:** when the rider moves onto the next segment, position and heading blend from the old end direction onto the new curve over 5-12 m.
- `ctx.route` (graph worlds only):
  - `segs` (`{ id, k, len, off, curve, next, pred, junction, P }`), `index` (id → k), `junctions`, `chosen` (junction → k).
  - Getters `seg`, `s` and `prev`, plus `next(k)` and `frame(k, s, out)`.
  - `rel(d, out)` → `{k, s}` and `relFrame(d, out)` give the point d metres ahead of the rider (behind if d < 0) along the route actually being ridden. Use these for particles and effects.
  - `ctx.frameAt(u)`, `L` and `stops[i].u` still work on a global coordinate (segments laid end to end). Culling and effects should use `ctx.route` instead.
- **Map:** `draw` runs only when the segment or the choices change (`sel = { seg, prev, next, chosen }`). The engine slides a glowing YOU ARE HERE marker mesh over the chart every frame, at `pos(segId, t)` (0..1 of the canvas), so there are no per-frame canvas redraws. Draw at high resolution (`px`).
- **QA:** `__liv.goSeg(id, metres)`, `__liv.route()` (segment, chosen, open choice, choices, default, loop length), and `__liv.ui().choice` / `.seg`. `tools/popup-test.mjs` rides every fork, picks a branch by gaze, opens settings mid-choice and checks the auto-pick. Set `LIV_CDP_PORT` to choose the debug port.

## Realism bar (what "pro" means here)
- **Materials:** `MeshStandardMaterial` / `MeshPhysicalMaterial` (clearcoat for wet tissue/solder, sheen for fibres, roughness + normal maps). Textures generated by you (canvas/procedural at load, or baked in Blender to PNG/KTX2 in `assets/<id>/`). **Original assets only, no downloads.**
- **Lighting:** one strong key light + coloured fill + environment map (`PMREMGenerator` from a scene you make). Bake ambient occlusion into vertex colours or textures. Fake god rays with additive cones. Emissive + additive sprite glow for hot/bright things.
- **Sets, not tunnels:** at least 3 distinct spaces per world with different scale, light and mood (open vista → tight squeeze → huge reveal).
- **Effects:** layered — steam, embers, dust motes, drips, heat shimmer, caustics, depending on world. GPU particles (one `InstancedMesh` or `Points` per effect).
- Read first: `C:\Users\zachw\Desktop\SKILLS\VR-GAMES\STUDIO-INTROS-AND-VFX.md` (section 3 cheap VFX, 5.3 Blender bake) and `FPS-AND-PERFORMANCE.md`.

## Hard budgets (Quest 3 at 90 Hz)
- App frame ≤ 8 ms (budget 11.1). Draw calls ≤ 120 visible. Triangles ≤ 400k visible. Textures ≤ 120 MB GPU total, max 2048², use mipmaps.
- Transparent overdraw: keep additive sprites small and few near the camera.
- No shadow maps on dynamic lights (bake instead). At most 2 dynamic lights + hemisphere/env.
- Flash safety: nothing brightens/darkens across a large part of view more than **2 times per second**. No strobing patterns (fast checkerboards / stripes) — this caused a "flashing wall" report in v1.
- Comfort: rider speed is controlled by the engine. Don't move the camera yourself. Big objects moving toward the rider must be slow.

## Test before reporting
1. Local server from repo root: `python -m http.server 8765` then open `http://localhost:8765/play/?w=<id>` in the browser preview; also `?fps=1`.
   Headless checks: `node tools/page-check.mjs http://localhost:8765 tools/shots /play/?w=<id>` (console errors + screenshot) and `node tools/popup-test.mjs http://localhost:8765 <id> ""` (walks every stop and menu by gaze dwell).
2. Zero console errors. Screenshot each set (use `window.__liv.jump(i)`), look at them, and judge honestly against the realism bar.
3. Record `__liv.info()` (calls, triangles) at every stop.
4. Headset testing is coordinated by the main session — do not use adb.

---

# v3 additions (2026-11-30) — "next level"

## Measured on Quest 3 (v2 ant, full ride)
90 FPS held (FPS=89–91/90), App 5–8.5 ms, **GPU 77–97 %**, a few stale frames during the descent. GPU is the limit, not CPU. Every world must leave headroom: target **GPU ≤ 80 %** at its heaviest stop. Cheapest GPU wins first: smaller/fewer transparent layers near the eye, cheaper fragment shaders on large surfaces, fewer overdraw-heavy sprites, mip-mapped textures, no full-screen transparent shells.

## Rider feedback from the headset (fix in every world, not only ant)
- **"Floating" on descents:** the rider must feel carried by something (ground, wall, current). Keep the eye height steady over the floor (ant: ~6 mm ant scale, i.e. the rider rides an ant's back close to the soil), bank and pitch gently with the slope, and put contact cues near the eye (floor texture passing below, particles kicked up).
- **Sky visible from underground:** when a set is enclosed, nothing open must show through: close all geometry seams, fade fog/background to the enclosed colour before the opening leaves view, cull the sky dome when inside.
- **Twitching / glitching objects (flash-safety bug):** no z-fighting (coplanar faces, decals: use `polygonOffset` or lift ≥ 1 mm in world scale), no LOD or mesh swaps within 30 m of the rider, no per-frame visibility toggling, no instance matrix updates that jump (animate smoothly, interpolate, never teleport an instance while in view), no shadow-acne-like noise on large surfaces, no high-frequency normal/texture detail that shimmers (use mipmaps + anisotropy, avoid sub-pixel bright speckles). Check by riding with `?fps=1` and watching for anything that pops or shimmers.

## Game layer (engine provides; worlds opt in)
At the start card the rider chooses **Explore** (default, calm, unchanged) or **Mission** (a learning game). Mission adds goals, gaze-to-find targets, a short quiz at stops, a score and a badge at the end. Progress is saved in `localStorage` (no accounts, no network).

World fields:
```js
missions: [ { id:'eggs', title:'Find 3 egg piles', kind:'find', tag:'egg', count:3 },
            { id:'quiz', title:'Answer 4 questions', kind:'quiz', count:4 } ],   // 2-4 per world, kid-friendly, short
badge: { title: 'Junior Myrmecologist', line: 'You explored a whole red ant colony.' },
stops: [ { ..., quiz: { q: 'What do ants smell with?', choices: ['Antennae','Legs','Eyes'], answer: 0, why: 'Ant antennae carry thousands of smell sensors.' } } ]
```
In `build`, register things the rider can find by looking at them:
```js
ctx.game.target(object3d, { tag:'egg', label:'Egg pile', fact:'The queen lays all the eggs in the colony.', radius:0.4 })
```
- Engine makes targets gaze-pickable (dwell 0.8 s). In Mission mode: soft ring + counter + fact toast. In Explore mode: the fact toast only, no score, never pauses the ride.
- `ctx.game` exists only from v3 engine; guard with `if (ctx.game)` so older engines still run.
- Highlights must be gentle (no flash, ≤ 2 brightness changes per second, no strobing).
- Facts in targets and quizzes follow the same rule as stops: verified, kid-friendly, sourced in the world's FACTS/NOTES file.

## See yourself (engine provides; worlds supply the model)
Settings + HUD get a **View** button: **My eyes** (default) / **Behind me**. "Behind me" places the camera on a rigid boom 1.6 m behind and 0.5 m above the seat (scaled to the world), attached to the rig, so it moves exactly with the ride (no lag, no extra motion = comfortable). The rider then sees their avatar.
```js
avatar(ctx) { const g = new ctx.THREE.Group(); /* the rider: an ant, a blood cell pod, a water droplet... */ return { obj: g, update(dt, t, speed) {} }; }
```
Engine parents `obj` to the seat; visible only in "Behind me". If a world has no `avatar`, the engine shows its default ride pod. Keep the avatar ≤ 15k triangles, ≤ 3 draw calls, and make it the hero of the world (ant: the red ant you ride / are).

## Optional world fields added in v3
`scale` (metres per rider-eye unit, used for boom size; default 1), `enclosed(u)` → bool (engine hides UI sky effects; worlds use for their own fog).

## Testing (v3)
- **One headless Chrome at a time on this PC (6 GB RAM).** Before launching one, create the lock file `C:\Users\zachw\Sites\lookinsidevr-wt\CHROME-LOCK` containing your helper name; if it exists, wait and retry every 60 s (max 20 min, then report). Delete it when your Chrome exits. Always `--mute-audio`. Never leave Chrome or http.server running when you finish.
- Each worktree serves its own folder on its own port (engine 8771, site 8772, ant 8773, body 8774, tree 8775, phone 8776, volcano 8777).

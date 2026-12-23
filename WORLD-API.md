# LookInsideVR — world module contract (engine v6)

Goal of v2: each ride must feel like *being inside a real place*, not a tube. Realistic materials, real lighting, layered effects, varied sets (open spaces, squeezes, big reveals). "Not generic." Target: a first-time rider says "wow" in the first 10 seconds.

## Ownership (who may edit what)
| Area | Owner session |
|---|---|
| `js/app.js`, `js/decor.js`, `js/worlds.js`, `js/game/`, `js/fx/`, `play/`, `css/play.css`, `tools/` | **Engine** session only |
| root HTML pages, landing pages, `css/site.css` | **Site** session only |
| `js/worlds/<id>/` (and `assets/<id>/`) | the **<id> world** session only |
| `WORLD-API.md` | Engine (others propose changes in their report) |

Never edit outside your area. If you need an engine change, write it in `js/worlds/<id>/NEEDS-FROM-ENGINE.md` and work around it locally.

World ids: `phone`, `volcano`, `body`, `tree`, `ant`, `bee`, `engine`, `atom`, `hurricane`, `guineapig`, `reef`, `ocean`, `garden`, `cave` (v4: beehive, car engine, atom, hurricane; v5: guinea pig home, page `/inside-a-guinea-pig-home/`; ocean reef, page `/inside-the-ocean/`; all module only, no classic entry). The engine's list of accepted ids is `WORLD_LIST` in `js/worlds.js`: a new world must be added there (engine helper) before `/play/?w=<id>` will load it.

## How the engine loads you
`/play/?w=<id>` → engine does `import('./worlds/<id>/world.js')` and merges `default` over the classic v1 entry in `js/worlds.js` (if any). `?classic=1` forces the old v1 tube. If your file is missing, the classic world runs. If your `build` throws, the engine logs the error and reloads with `?classic=1`. A world with no classic entry (`ant`, `bee`, `engine`, `atom`, `hurricane`, `guineapig`) and no module shows a "This world is still being built" card instead of falling back to another world's facts. If the module exists but throws while loading (for example a syntax error), the card says "This world could not load" instead; the reason is logged as a console warning `[liv] no v2 module for <id>`. An id that is not in `WORLD_LIST` shows "World not found".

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
`ctx` = `{ THREE, scene, camera, rig, renderer, curve, L, R, frameAt(u,out), mkF(), wrap(u), arcDist(ua,ub), stops (with .u 0..1 along path), ENV, softMat, params, quality (getter 0.3..1), pmrem, progress(f), tick(), game, onQuality(fn), view }` (the last three are v3, see the v3 section).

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
- `cullables`: engine toggles `.visible` every 0.3 s of real time. Keep a generous margin (≥ 90 m) so nothing pops in view; use fog to hide the edge.

Engine keeps: seat/recenter, gaze + dwell buttons, menus, info panels, toasts, map, guide, audio, comfort frame, speed, stops logic. Don't rebuild those.
- Pop-up rules the engine enforces (don't fight them): every toast closes by itself within 10 s; the info panel shows only in `intro`/`stop`, settings only in `settings`, a Mission question only in `quiz`, the badge panel only in `badge`; the map closes itself (see v3); a waiting panel glides back in front of the rider if they look away for 1.5 s; the comfort frame draws under the UI. Keep your own meshes from hiding UI: UI uses `renderOrder` 10-20 with `depthTest: false`, so avoid `renderOrder` above 9 on scene objects.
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
- **Materials:** `MeshStandardMaterial` / `MeshPhysicalMaterial` (clearcoat for wet tissue/solder, sheen for fibres, roughness + normal maps). Textures generated by you (canvas/procedural at load, or baked in Blender to PNG/KTX2 in `assets/<id>/`). **Original work, or assets under CC0, MIT or CC BY 4.0 with a row in the world's ASSET-CREDITS.md.**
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

## Game layer (engine v3 provides; worlds opt in)
The rider picks **Explore** (default: the calm ride, unchanged) or **Mission** (a learning game) on the start card, or with the `Mode` button on the in-headset intro panel. `?mode=mission` preselects Mission. Mission adds goals, gaze-to-find targets, one question when leaving a stop, a small score strip and a badge panel. Progress is saved in `localStorage` key `liv-game` (best score, badge, runs per world; no accounts, no network).

World fields (all optional):
```js
missions: [ { id:'eggs', title:'Find 3 egg piles', kind:'find', tag:'egg', count:3, short:'Eggs' },
            { id:'quiz', title:'Answer 4 questions', kind:'quiz', count:4 },
            { id:'tour', title:'Visit every stop',   kind:'visit' } ],              // 2-4 per world (the engine uses the first 4)
badge: { title: 'Junior Myrmecologist', line: 'You explored a whole red ant colony.' },
stops: [ { ..., quiz: { q: 'What do ants smell with?', choices: ['Antennae','Legs','Eyes'], answer: 0, why: 'Ant antennae carry thousands of smell sensors.' } } ]
```
In `build`, register things the rider can find by looking at them:
```js
if (ctx.game) ctx.game.target(object3d, { tag:'egg', label:'Egg pile', fact:'The queen lays all the eggs in the colony.', radius:0.4, range:30, onFind(first) {} })
```
- **`ctx.game`** = `{ target(obj, opts), mode ('explore' | 'mission'), score }`. It exists only on a v3 engine, so guard with `if (ctx.game)`. `target` returns nothing; use `onFind(first)` to react (`first` is true the first time it is found in a Mission run).
- **Targets.** `obj` is an `Object3D` (its world position is the centre, read every frame, so it may move) or a plain `{x,y,z}` world point. `radius` (default 0.4) is the pick sphere in world units; `range` (default 30) is how close the rider must be. A target whose object or any parent is hidden (for example by your cullables) cannot be picked and shows no ring. There is **no occlusion test**: keep `range` short enough that a target is not picked through a wall. Far targets get aim help (never smaller than about 2.6 degrees).
- **Picking.** A steady gaze of 0.8 s (the reticle ring fills). Buttons always win over targets. Targets can be picked while riding and while stopped (not through the stop panel), never during the intro, a fork choice, settings, a question or the badge panel. After a pick the same target rests for 15 s.
- **Mission mode:** the nearest 5 unfound targets in range carry a soft ring (eases in and out, slow 0.25 Hz shimmer of about 6 %, drawn with depth test so walls hide it). A find gives a chime, the ring blooms green and fades over 0.9 s, and a fact toast shows `label · n of count` plus the fact (closes by itself in 7 s). Score: find 10, right answer 20, stop visited 5, mission complete 50.
- **Explore mode:** looking at a target shows its fact toast and nothing else: no rings, no score, no state change, the ride never pauses.
- **Questions.** In Mission mode, pressing Continue (or Done) at a stop that has `quiz` shows the question first: 2-4 big gaze buttons (3 recommended; keep each answer under about 24 characters and the question under about 90), then "Correct!" or "Not quite. The answer is: ..." with the `why` line and a Continue button. After an answer the ride moves on by itself after 14 s. A wrong answer scores nothing and the question is asked again the next time the rider visits that stop. A `Skip question` button is always there. Mission mode always stops at stops, even with Tour style "Just ride".
- **Missions.** All of a world's missions run at once. `find` counts targets with that `tag`; `quiz` counts right answers; `visit` counts different stops visited. Counts are trimmed to what the world really has (a `find` mission with no matching targets is dropped). If the world gives no usable missions the engine builds them: a quiz mission when stops have `quiz` (up to 4), a find mission for each of the two most common target tags (up to 3 each), and "Visit every stop" only when there is nothing else (graph worlds: the stops on the default loop).
- **Score strip.** A small dark pill sits just above the glance-down menu (star + score + `short n/count` per mission). It is redrawn only when something changes.
- **Badge panel.** Shown when the rider leaves a stop after (a) every mission is complete: "Badge earned", your `badge` title and line (default: "<short> Explorer"), or (b) one lap without finishing (loop worlds: every stop visited; graph worlds: 90 % of the default loop ridden): "Lap complete" with the checklist. Buttons: `Keep riding`, `Play again` (new run). It closes by itself after 45 s.
- Your world's `update` receives `state === 'stop'` during a question or the badge panel, so existing stop logic keeps working.
- Facts in targets and questions follow the same rule as stops: verified, kid-friendly, sourced in the world's FACTS/NOTES file.

## See yourself (engine v3 provides; worlds supply the model)
The glance-down menu has a **View** button and settings has a **View** row: **My eyes** (default on every visit) / **Behind me**. "Behind me" moves the rider's eyes onto a rigid boom, by default 1.6 m behind and 0.5 m above the seat, times `scale`. The boom is a parent of the seat and of all UI inside the rig, so it moves exactly with the ride (no lag, no added motion), head turning still works, and menus stay in front of the eyes. The switch fades to dark (0.35 s), holds 0.12 s, fades back (0.35 s), then rests 0.8 s before another switch is accepted, so it can never flash.
```js
avatar(ctx) { const g = new ctx.THREE.Group(); /* the rider: an ant, a blood cell pod, a water droplet... */ return { obj: g, update(dt, t, speed) {} }; }
scale: 1,            // optional: multiplies the default boom and the default pod (use < 1 for tight tunnels)
boom: [1.6, 0.5],    // optional: [metres back, metres up], overrides the default boom
```
- The engine parents `obj` to the rig at the rider's seat. **Origin = the rider's eyes in "My eyes", -Z = ride direction, +Y = up.** The rig only yaws with the route (it never pitches or rolls); pitch your avatar yourself in `update` if you want it to follow slopes.
- `obj` is visible only in "Behind me"; `update` is called only then. `avatar` runs once, right after `build` (same `ctx`). Returning a bare `Object3D` is fine. If `avatar` is missing or throws, the engine shows its default ride pod (`js/fx/pod.js`: glass-topped pod with the rider inside, 4 draw calls, about 3k triangles).
- Budget: at most 15k triangles and 3 draw calls. Make it the hero of the world.
- `ctx.view` is `'eyes'` or `'behind'`. In "Behind me", `camera` is on the boom, so effects that follow `camera` follow the boom; things parented to `ctx.rig` stay at the rider.
- Check your tightest space in "Behind me": the boom can poke through a low ceiling or a sharp bend. Fix with `scale` or `boom`.

## Other v3 engine behaviour worlds should know
- **Map can never trap the rider.** The map has its own `Close map` gaze button, closes when a stop panel, fork choice, settings, question or badge panel opens, closes on Continue, and closes by itself 20 s after it was opened.
- **Culling tick** now runs every 0.3 s of real time (it used to count the capped `dt`, so slow machines refreshed late). Workarounds that recompute visibility inside a cullable test still work but are no longer needed.
- **Quality governor.** In VR, if the smoothed frame time stays more than 18 % over the display's frame budget for 3 s, `ctx.quality` steps down one notch (1, 0.8, 0.6, 0.45, 0.3). It may step back up once after 30 good seconds; if it has to drop again it stays down for the session, so quality never see-saws. At the lowest notch it asks the headset for 72 Hz once, if supported. `ctx.onQuality(fn)` calls `fn(quality)` on every change: scale particle counts and effect layers there, smoothly, never geometry within 30 m. (The 90 to 72 Hz step changed in v6, see the end.) `?noadapt=1` turns it off; `?gov=1` runs it on a desktop for testing.
- **XR rendering (checked in the three r160 source the site ships):** with WebXR layers (Meta Quest Browser) the eye buffers are a projection layer rendered through a **4x multisampled** target because the renderer is created with `antialias: true`, so `alphaToCoverage` hair gets soft edges. **Fixed foveation is 1 (maximum)**: three stores it and applies it to the layer inside `setSession`; the engine sets it before the session starts and again right after.
- **`?perf=1`** shows a small head-locked readout (works in the headset): fps, smoothed frame ms, worst frame of the last half second, app (JavaScript + draw submission) ms, quality, draw calls, triangles, textures, geometries, shader programs. In VR, calls and triangles are both eyes together. `?fov=0..1` and `?xrscale=0.5..1.5` change foveation and eye-buffer scale for measuring only (use them to tell fragment-bound from vertex-bound).
- **Comfort frame.** The edge vignette was never drawn before v3 (a comment had swallowed the line that attached it). It works now, draws only the outer band of the view (no fill cost in the centre), eases in and out, and defaults to **Off** so the ride looks the way it was approved on the headset. The 60-second lap still forces it on. Riders can pick Light or Strong in settings.
- **UI polish:** panels and toasts ease in over 0.25 s; buttons grow smoothly on hover; button text is drawn at twice the old resolution; the reticle sits at the depth of whatever is under it; all panel textures are uploaded before the ride starts (no hitch at the first stop).
- **Preload.** `js/app.js` holds a short preload list for `assets/ant/` (meshes as fetch, textures as image) so the 11 MB starts downloading while modules load. If the ant world renames or adds an asset file, tell the engine helper (a stale name shows as a 404 console error).
- **Play page security.** `play/index.html` has a Content-Security-Policy: scripts, styles, images, media and fetches from this site only (`data:`/`blob:` images, `blob:` media and workers allowed). Worlds must not load anything from another host, must not create `<style>` tags or `style="..."` attributes (set `element.style.x` from script instead), and must not use `eval` or `new Function`. The policy carries the sha256 of the inline import map: after touching that tag run `node tools/csp-hash.mjs --write`.
- Scene graph: `scene > rig > view (boom) > seat > camera`, UI also under `view`. `ctx.rig` is unchanged for worlds.

## Optional world fields added in v3
`missions`, `badge`, `stops[i].quiz`, `avatar(ctx)`, `scale`, `boom` (all described above). `enclosed(u)` is reserved: the engine does not read it yet.

## GPU headroom: what the engine checked and changed (v3)
- Headset numbers at the top of this section are from the v2 ride. **v3 has not been measured on a headset yet.** Ride with `?perf=1` and OVR Metrics, then try `?xrscale=0.9` once: a big GPU drop means fragment-bound (cut overdraw and shader cost), no drop means vertex-bound (cut triangles).
- Already at the cheapest safe settings, confirmed in source: foveation 1, 4x MSAA through the layer path, no post-processing, no shadow maps from the engine.
- Engine fill cost is now lower than v2 in the normal ride: no "see my self" mesh, the comfort frame draws no centre pixels and is off by default, panels exist only while stopped. The always-on UI is the 7-button menu strip, the reticle and (Mission) the score pill and up to 5 thin rings.
- The governor above protects frame rate when a world is too heavy, but it cannot make a heavy fragment shader cheap. Worlds still own the 80 % GPU target.

## Draw numbers measured in v3 (headless Chrome, software GL, 1280x800, one eye, stop panel and menu included)
Budget is 120 calls and 400k triangles. In VR both eyes are drawn, so `?perf=1` shows about double.

| World | At intro | Per stop (calls / triangles) |
|---|---|---|
| ant | 50 / 379k | 48/375k, 49/374k, **63/413k (stop 3 is over the 400k budget)**, 48/232k, 41/198k, 57/360k, 53/191k |
| body | 38 / 270k | 40/272k, 67/321k, 58/263k, 75/352k, 86/355k, 72/317k, 65/298k, 64/262k, 48/180k, 62/210k |
| tree | 33 / 218k | not measured per stop |
| phone | 47 / 285k | not measured per stop |
| volcano | 36 / 119k | not measured per stop |

Frame times on software GL say nothing about the headset and are not listed. App (JavaScript) time in these runs was 2 to 3 ms per frame.

## Testing (v3)
- **One headless Chrome at a time on this PC (6 GB RAM).** Use `node tools/with-lock.mjs <helper-name> <command...>`: it waits for `C:\Users\zachw\Sites\lookinsidevr-wt\CHROME-LOCK` (retry every 60 s, gives up after 20 min), runs the command and always removes the lock. Chrome is always launched with `--mute-audio`. Never leave Chrome or http.server running when you finish.
- Each worktree serves its own folder on its own port (engine 8771, site 8772, ant 8773, body 8774, tree 8775, phone 8776, volcano 8777). Set `LIV_CDP_PORT` to your own debug port.
- `node tools/page-check.mjs <base> <shotDir> "/play/?w=<id>"`: console errors and Content-Security-Policy violations (both must be zero) plus a screenshot.
- `node tools/popup-test.mjs <base> <id> ""` (use `LIV_W=640 LIV_H=400` on software GL; below about 4 fps its gaze checks time out): every stop, menu, fork, the map rules above and the View button, all by gaze dwell.
- `node tools/game-test.mjs <base> <id> <shotDir>`: Mission mode end to end (it adds its own test targets and questions through `__liv.game`, nothing is left in the world), Explore stays calm, View fade, `?perf=1`, per-stop draw numbers, CSP.
- QA hooks added in v3: `__liv.setView(0|1)`, `__liv.setMode('mission'|'explore')`, `__liv.perf()`, `__liv.game.state()`, `__liv.game.addTarget(metresAhead, opts)`, `__liv.game.setQuiz(stopIndex, quiz)`, `__liv.game.aim(targetIndex)`, and `__liv.ui()` now also reports `quiz`, `badge`, `mode`, `view`, `mapLife`.

---

# v5 engine notes (2026-12-20)

- **Cache key.** `play/index.html` loads `/js/app.js?v=6.0` and the engine imports `worlds.js`, `decor.js`, `game/game.js`, `fx/pod.js` and `worlds/<id>/world.js` with the same `?v=6.0`, so a new release never mixes an old engine file with a new one. Bump every `?v=` together (index.html: stylesheet, modulepreload links, app.js; app.js: five imports plus the world import; pod.js: its decor.js import). A module reached under two URLs runs twice, so **worlds must not import engine files** (`decor.js`, `app.js`, ...): use `ctx` instead. Files a world imports from its own folder are not versioned by the engine.
- **Start card = pause.** Opening the start card (Menu button, Escape, leaving VR) pauses the ride and stops speech; Play / Enter VR / Escape resumes only a pause the card made. Keyboard: Space pauses while riding, Escape opens or closes the card. The Play button stays disabled until the world is ready.
- **Hidden tab / headset off.** The sound is suspended while the tab is hidden or the XR session is not visible, and resumed when it is back. Taking the headset off pauses the ride (as before); when the rider is back a toast says how to carry on.
- **Flat view.** On tall (portrait) screens the camera widens so the panels fit side to side (vertical FOV up to 105 degrees); very wide screens narrow a little (horizontal FOV at most about 104 degrees); desktop 16:10 is unchanged at 72. Taps on touch screens also try points 14 px around the finger. Worlds that read `camera.fov` should read it each frame (tree already does).
- **Explore stays calm.** In Explore a looked-at target never replaces a toast that is still up, and at most one fact every few seconds is offered. Mission finds are unchanged.
- **Reduced motion.** A first-time rider whose device asks for reduced motion starts with the Light comfort frame (settings still change it; saved settings win).
- **No WebGL.** The start card says so plainly instead of failing silently.
- **Next ride.** The start card and the badge panel suggest the next world in `WORLD_LIST` order.
- **QA hooks:** `__liv.onScreen(label)` (share of a button inside the flat view; `onScreen(label, 'px')` gives its pixel box), `__liv.game.isolate()` (sets the world's own missions, questions and targets aside so `tools/game-test.mjs` can count only its own). New tool `tools/flat-test.mjs <base> <worlds> [shotDir]`: phone portrait/landscape and desktop sizes, start card fit and 44 px targets, Menu/Escape/Space pause rules, near-miss touch, resize, console and CSP.

---

# v6 engine notes (2026-12-23)

## World sounds: `ctx.sfx`
Soft sounds on the engine's own audio graph. Mute (settings: Sound Off), a hidden tab, headset off, and "no sound before the rider presses a button" are all handled for you. Every call is safe at any time, including in `build`.
```js
ctx.sfx.tone({ freq: 700, points: [[0.12, 1500], [0.3, 2600]], dur: 0.4, vol: 0.06, harmonics: [1, 0.35, 0.12], vibrato: [28, 25], at: obj, range: 25 });
ctx.sfx.noise({ freq: 1800, to: 600, q: 0.8, filter: 'bandpass', dur: 0.5, vol: 0.04, at: obj });     // rustle, splash, breath
ctx.sfx.sample('/assets/<id>/chirp.mp3', { vol: 0.2, rate: 1, at: obj });                              // a short file, once
const amb = ctx.sfx.loop('/assets/<id>/ambience.mp3', { vol: 0.15, fadeIn: 4 });                       // looped ambience; may be called in build
amb.volume(0.05, 3); amb.stop(2); amb.playing;                                                          // new volume over 3 s; fade out over 2 s
ctx.sfx.preload('/assets/<id>/chirp.mp3'); ctx.sfx.ready;                                               // ready: true once sound can be heard
```
- `points`: `[seconds, hertz]` pitch steps, glided. `harmonics`: loudness of the 1st, 2nd, 3rd... partial. `vibrato`: `[times per second, cents]`. Also `type` (`sine`, `triangle`, ...), `attack`, `release`, `delay` (seconds).
- `at` (an Object3D or `{x,y,z}`) with `range` (default 30 m): quieter with distance, silent at `range`, panned left or right of the rider's head. A loop with `at` keeps following.
- One-shots return `false` when nothing could be played (no press yet, too far, 12 sounds already running). Nothing is saved up for later. Loops wait and start with the ride.
- `vol` is capped at 0.4 and every sound has at least a 12 ms attack, so nothing can startle. Good values: 0.03 to 0.1 for effects, 0.08 to 0.2 for ambience.
- Files must be on this site (an address on another site is refused). Loops are cross-faded over their own start once at load, so an mp3 has no gap. Keep loops at 20 to 60 s, mono or stereo at 96 to 128 kbit/s: decoded sound takes about 11 MB a minute per channel.
- Call one-shots on an event, never every frame. Allocation is fine on an event.
- `audio: { whooshVol: 0.3, droneVol: 0 }` (0 to 1, default 1) turns down the engine's built-in wind and hum when a world brings its own ambience.

## Warm-up
After `build`, still behind the loading bar (its last tenth), the engine uploads every texture it finds on materials, builds every shader, and draws the whole scene once at 4 x 4 pixels with everything shown. So nothing is first used mid-ride. What it cannot see: textures or meshes you create later, uniforms you swap in later, and lights. **Never show, hide, add or remove a light during the ride:** three.js rebuilds every lit shader when the number of lights changes. Fade the light's intensity instead. `?nowarm=1` turns the warm-up off for comparison.

## Frame rate in the headset
- 90 Hz is requested when the headset offers it. If frames stay 18 % late for 3 s, quality steps down one notch; if that is not enough the display goes to a steady 72 Hz; after that quality steps down further.
- Eye-buffer scale (1.0, 0.9 or 0.8) and display rate are chosen once, before a session starts, from what this device managed in this world last time (`localStorage` key `liv-xr`). One struggling session lowers a setting; two clean ones of 90 s or more raise it. The resolution never changes during a ride.
- Ride movement uses the headset's frame time stamp, rounded to whole refreshes, so motion is even.

## Two looks of one ride
`WORLD_LIST` entries with `look` (`reef` = Realistic, `ocean` = Cartoon) are the same ride. The start card and settings show a switch; menus list the ride once, in the look last chosen (`localStorage` key `liv-ocean-look`), else the realistic one.

## Test tools added
Browser runs on the shared machine: `flock -w 1500 /home/claude/chrome.flock timeout 290 <command>`, with `LIV_CDP_PORT` set to your own port.
- **`node tools/ride-guard.mjs <base> <id> [outDir]`: run it on every world before you report.** It rides the whole path and every stop on a fixed clock and fails on: FLASH (more than 2 flashes a second over 8 % of the view), JUMP (sudden change of the whole view), ZFIGHT (two surfaces in one place), FLICKER (shimmer, jumpy animation), NEAR (anything within 0.6 m of the eye in any direction, with distance and object), NEAR-COVER (things within 1.5 m filling over half the view). It also lists HITCH: anything first used mid-ride. Name your meshes, the report uses the names. Under 4 minutes for paths up to about 300 m; for longer ones run `LIV_GUARD='{"part":"1/2"}'` and `'{"part":"2/2"}'`. If the output says OUT OF TIME, the rest was not checked. Check one stretch with `LIV_GUARD='{"from":0.2,"to":0.3,"stops":false}'`.
- `node tools/xr-test.mjs <base> <id,id> [shotDir]`: a real WebXR session on an emulated Quest 3 (npm `iwer`, MIT, test only; path in `LIV_IWER`).
- `node tools/sound-look-test.mjs <base>`: `ctx.sfx`, the Sound setting and the look switch.
- `__liv.qa`: `hold(true)` stops the clock, `step(seconds, metresPerSecond, draw)` runs one frame of that exact length, `begin()`, `stop(i)`, plus the scene, camera, rig and renderer.

# Inside a Beehive: requests for the engine and site sessions

The world runs today at `/play/?w=bee` with no engine change: `js/app.js` imports `js/worlds/bee/world.js` by id, and
the world sets every meta field the engine reads (including the v1 fallbacks `pattern`, `radial`, `rim`, `accent`,
`events`, which the engine only uses when `ownsScene` is false).

## Site session (not done here, outside this folder)
1. Landing page `/inside-a-beehive/` from `PAGE-COPY.md`, a card on the home page, `sitemap.xml` and `llms.txt` entries.
2. Add `bee` to the world id list in `WORLD-API.md` ("World ids").

## Engine session (optional)
1. No preload list is needed: every texture and mesh is generated in code at load (no files in `assets/bee/`).
2. Please run the GPU checks this session could not: `tools/page-check.mjs`, `tools/popup-test.mjs` and
   `tools/game-test.mjs` with `?w=bee`, plus a headset ride with `?perf=1` (see the risks in the report: comb fill
   inside the hive, wing-blur overdraw, sunlight mask shader patch).
3. Heads-up on one shader patch: `fx.js` `maskSun()` copies `THREE.ShaderChunk.lights_fragment_begin` and appends a
   sunlight mask after `getDirectionalLightInfo( directionalLight, directLight );`. It matches the r160 build in
   `/vendor/three`. If three is upgraded and that line changes, the mask silently does nothing and sunlight would
   light the inside of the hive box (no crash). Re-check this if the vendored three version changes.

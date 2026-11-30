# Ant world: requests for the engine helper

1. **particles: [] crashes the engine.** `app.js` reads `WORLD.particles[0]` (`d0.type`) for the "See my self" mesh. With an empty array this throws. Workaround in place: the ant world passes one tiny, sparse dust set (8 specks, 1 cm). Please guard `d0` (skip `myCell` when there are no particles), then I can set `particles: []`.
2. **No `ant` entry in `js/worlds.js`, so the module merges over `body`.** I override every field I know of (`lap: false`, `lapDone`, `events: []`, `pattern`, `pulse`, `hemi`, `lamp`, `rim`, `membrane`, `accent`, `gradient`, `map`, `audio`, `guide`). If you add new body-only fields, please default them or check `WORLD.id`.
3. **Landing page slug:** world.js uses `page: '/inside-an-ant-colony/'`. Copy for the page is in `PAGE-COPY.md`.
4. **Fog/background:** the ant world changes `scene.fog.color`, `scene.fog.density`, `scene.background` (when it is a Color) and `ENV.uFog`/`uFogD` every time the rider's depth changes (smoothly, over metres of travel). If the engine starts setting these per frame, please let worlds opt out.
5. **Tone mapping:** if you switch to ACES, the world multiplies sun/hemi/lantern intensity by 1.5 when `renderer.toneMapping` is set at build time. The sky dome and dew drop are raw ShaderMaterials (no tone mapping).
6. **ctx.pmrem / ctx.progress** are used if present (guarded).
7. Nice to have: `ctx.riderS` (metres) in `update`, so the guide can be placed without `u * L` rounding.

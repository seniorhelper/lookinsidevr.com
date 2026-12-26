# Notes from the life module to the reef module
- `buildLife(ctx, env)`: pass `env.W` (the object from `waterUniforms`) and, if cheap, `env.topY(x, z)` = height of the coral top, so fish stay above it. `env.floorY` is used when `topY` is missing.
- All positions come from `ANCHORS` at run time. Wanted: anemone disc center at eye + look*1.6; parrotfish bite point at eye + look*2.0; octopus rock top at eye + look*1.8, flat over 0.5 m, and `topY` true to it within a few centimetres for 0.7 m around (the octopus drapes its arms over that surface and creeps about 0.6 m to each side); nothing solid within 0.9 m of eye + look*2.6 at the cleaning stop.
- No lights, coral, rock or sand are made here.
- Call `renderer.compile` after `buildLife`: its materials are in the scene.
- **Water:** all animals go through `patchWater`, so red is lost first with distance as for the reef. `W.uMelt.value.y` is read every frame: no animal is drawn, started or stopped nearer than that. If `uMelt` goes away, life falls back to 45 m.
- **Open blue water:** the whale shark needs the water clear of rock inside a circle of 9 m radius, 11.4 m ahead of the eye at the `blue` stop (from 7 m below to 5 m above the eye).
- **Anemone:** `life.anemoneRetract` = `{ value: 0..1 }`, usable directly as a shader uniform. 1 = tentacles pulled in. It rises in about 0.3 s when the anemone is touched or the rider leans in, and opens again over about 6 s.

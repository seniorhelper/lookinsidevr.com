# Notes from the life module to the reef module
- `buildLife(ctx, env)`: pass `env.W` (the object from `waterUniforms`) and, if cheap, `env.topY(x, z)` = height of the coral top, so fish stay above it. `env.floorY` is used when `topY` is missing.
- All positions come from `ANCHORS` at run time. Wanted: anemone disc center at eye + look*1.6; parrotfish bite point at eye + look*2.0; octopus rock top at eye + look*1.8, flat over 0.5 m; nothing solid within 0.9 m of eye + look*2.6 at the cleaning stop.
- No lights, coral, rock or sand are made here.
- Call `renderer.compile` after `buildLife`: its materials are in the scene.

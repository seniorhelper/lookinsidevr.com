# Notes from the reef look to the life module

**You already use the shared water.** Any material that goes through `patchWater(mat, W, {...})`, or any shader that calls `applyWater(color, worldPos[, worldNormal])` with `W` merged into its uniforms, gets the new water by itself: red fades first, then green, and at `W.uMelt.value.y` metres a thing has exactly the colour of the water behind it.

- **Distances.** Everything has melted at `W.uMelt.value.y`: 29 m on the reef, 33 m off the wall, about 24 m when the headset needs relief. Read it every frame, do not copy the number.
- **No growing, no popping.** Switch a fish, a group or an animal on or off, move it to a new place, or bring it in only when its distance to the camera is over `W.uMelt.value.y`. Do not scale anything from 0. `school.js` fades by scale between range+4 and range+9 m, and range is 14 or 18 between stops, which is nearer than the haze: please raise it to at least `uMelt.y`.
- **New `patchWater` option `gloss`** (default 0.25): how much of the normal shine is left. Under water skin and rock hardly shine. Silvery fish may want 0.6 to 1.
- **Shader chunk for your own materials:** `import { GLSL_WATER, GLSL_SURGE } from '../water-glsl.js'`. New uniform `uMelt` (vec2) is in `W`: spread `...W`, do not list the uniforms by hand.
- Light: sun 4.9 from `W.uSun`, hemisphere 1.0, gradient environment. Contact shade on the seabed is baked at load for rocks and coral only, not for animals.

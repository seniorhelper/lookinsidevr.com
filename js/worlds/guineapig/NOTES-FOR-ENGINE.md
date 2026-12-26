# Guinea Pig Home: touch, treats and sounds (for whoever wires hands, controllers, gaze and mouse)

`build()` returns `{ update, poke, pointAt, onSound }`. `poke` and `pointAt` follow WORLD-API.md "Touch and point"; the engine's
existing calls are enough, nothing new is needed. No memory is allocated in either.

## poke(point, radius)
Checked in this order; the first match wins.

| Touched | What happens |
|---|---|
| a hay strand or dandelion leaf lying in front of him (stops 3 and 4) | he reaches down, takes it in his front teeth, lifts his head and chews it in |
| Fluffles (head 1.4 m, body 2 m, plus `radius`) | petting: he leans toward the hand, half closes his eyes, ears back a little, sound `purr`. Lasts 1.5 s after the last touch |
| the hay pile | the stems shake for about a second, sound `rustle`, and he is offered the next strand if he is there |
| the greens | the same with a leaf |
| the carrier | sound `tap`; at stop 2 he leans out of the doorway to look, then settles back after about 4 s |

In the grassland (imagination trip) only petting works. The wild cavies do not react to touch, on purpose.

## pointAt(origin, dir, held)
- Pointing near his head: he turns to look at whoever points.
- `held` on his head: the same as petting. `held` on a strand or leaf: he takes it.

## onSound(fn)
`world.onSound((name, at) => handled)`. Names: `purr`, `wheek`, `munch`, `rustle`, `tap`. `at` is a Vector3 or Object3D.
Return true when a recorded sound was played. Otherwise the ride makes a soft synthesized one with `ctx.sfx`.

## For tests
`window.__gp`: `fl` (Fluffles: `fl.yawn()`, `fl.wheek(n)`, `fl.hop()`, `fl.open` = how far the mouth is open, 0 to 1), `snacks`, `sound`.

## Following him
`world.fluffles(out)` copies his head position into `out`. Stops 1, 2, 3, 4 and 10 use it as `subject` (stops.js).

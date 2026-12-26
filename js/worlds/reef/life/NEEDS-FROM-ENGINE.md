# What the life module offers the engine
`buildLife()` returns `life`; the reef world keeps it, and it is also `window.__reef.life`. Everything below is safe to call at any time and on any frame.

## Touch, point, gaze
- `life.poke(point, radius = 0.8)`: `point` = `{x, y, z}` in world metres. For a hand in the water call it with the fingertip and a radius of 0.3 to 0.5; it may be called every frame while the hand moves.
- `life.pointAt(origin, direction)`: a ray in world space (controller or finger; for gaze only on a pinch, trigger or click, or everything the rider looks at runs away).
- What happens: small fish burst away and drift back together in about 3 s, and the fright runs through the school; clownfish dash into their anemone and it pulls in its tentacles; garden eels sink and come back one by one; the octopus blanches, jets off and creeps home; the resting turtle turns its head to look; its cleaner fish lift off; the parrotfish stops feeding; the resting stingray lifts off; sharks and the manta speed up a little. The whale shark and the jellies do not react.
- Each large animal answers at most once per 1.5 s, so repeated calls are harmless.

## Staying with an animal
- `life.whale.setLinger(true | false)`. While the ride stands at the open-water stop the whale stays by itself. `setLinger(true)` also keeps it when the ride state is not `stop`, and makes it pass slower and nearer. Set it to `false` when the ride goes on.
- `life.whale.anchor` (Vector3, world): front third of its body, updated every frame, the point to turn the ride towards. `life.whale.eyePos` (Vector3): its eye on the rider's side. `life.whale.near` = metres to its middle, `life.whale.visible`, `life.whale.mode` = `away | come | go`.
- Timing: it is about 14 m away, ahead and to the right, on arrival; it passes 5 m in front from about 8 to 25 s after arrival and comes round again about every 45 s. When the ride drifts on slowly (under 0.75 m/s, up to 14 m past the stop) it comes along; at normal speed it dives away under the route.
- **Wanted from the engine:** it passes from right to left, and its head is behind the card (docked 30 degrees left) for the second half of the pass. Please shrink, lower or hide the card while `life.whale.near < 9`, offer "Stay with the whale", and let the ride's look direction ease towards `life.whale.anchor`, never faster than about 8 degrees per second.
- `life.manta.setLinger()` and `life.turtle.setLinger()` (the turtle at the safety stop): they go past at a third of their pace while within 7.5 m. Both have `x, y, z`.

## Good to know
- `life.octopus`: `x, y, z`, `st` = `sit | creep | coil | jet`. It jets once by itself about 26 s after arrival.
- Pass `state = 'stop'` only while the ride really stands still: it is what makes the animals stay.

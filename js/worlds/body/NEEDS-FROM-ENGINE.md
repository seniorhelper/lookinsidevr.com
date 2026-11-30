# Body world: engine notes

All the earlier requests are done: `particles: []` is safe, `ctx.beat`, ACES tone mapping, async build with `ctx.progress`.

The v2-body2 branch added the route graph to the engine (`WORLD.segments` and `junctions`, choice panel, map marker). It is documented in WORLD-API.md under "Route graph".

Open items:
1. The engine's cull tick counts `dt`, and `dt` is capped at 0.05 s, so on very slow machines (software GL in headless tests) culling refreshes only every 6 frames. The body works around this by recomputing its visibility lazily inside each cullable test.
2. The choice panel floats in front of the rider (in the UI anchor), with buttons ordered the way the branches leave. A world-space panel pinned at the fork would be a nice option later.

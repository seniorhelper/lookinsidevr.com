# What the beehive needs from the engine

1. **Raise the `?v=` key** (now 8.0) everywhere before release. `bees.bin`, the bee textures and the paint changed together with the shaders; an old cached file with new code draws wrong bees. The hive passes the key of `world.js` on to all its files.
2. **Wire `interact`** (see NOTES-FOR-ENGINE.md): hand tips and controller tips to `poke`, ray or gaze to `pointAt`, a click or tap on the flat screen to `poke` at the hit point.
3. **Linger**: hold the ride at `interact.highlights` while the rider looks, and keep panels out of the line from `from` to `pos`.
4. **Antialiasing**: fur edges use alpha to coverage, so the canvas and the headset layer need multisampling on. Without it the fur is coarser, not broken.
5. **Ride guard and the new flat-screen camera**: the engine now turns the `camera` itself at a stop. `tools/ride-guard.mjs` sets `camera.rotation` back to zero between its two pictures, so it reports FLICKER over the whole view at every stop. With the engine of the last commit the same hive files pass (0.14% and 0.11%). The guard should keep and add to the camera's own rotation.
6. **Flat test**: "canvas after resize" fails at 1280x800 and 1920x1080 with the present engine (the size read back is turned round). Not caused by the hive.

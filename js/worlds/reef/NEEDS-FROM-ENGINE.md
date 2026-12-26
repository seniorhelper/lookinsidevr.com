# Reef: requests outside the reef look files

1. FLICKER at stops 1 and 2 (open, cause not isolated). `tools/ride-guard.mjs` on the shared working copy reports 6 flicker findings at u 0.0000 and u 0.0788
   (up to 94 of 160 spots change in one 4 ms step, "seen once, gone on a second look"; 5.4-8.7% flickering pixels on average).
   The new reef look with the committed engine and committed animals reports 0 (0.109%), so it needs the uncommitted js/app.js, js/fx, js/game or reef/life changes.
   To split the two: `node tools/ride-guard.mjs <base> "reef&nolife"` (no animals). Still flickering = engine or game; clean = animals.
2. NEAR: life-anthias-hi at 0.58 m and life-bluetang-hi at 0.55 m from the eye, u 0.0844-0.0913 (animals; the limit is 0.6 m).
3. `js/worlds/reef/tools/check.mjs`: the triangle and draw-call lines read `userData.far`, which is gone, so they undercount. The clearance check is still right. Use `tools/look.mjs` with `Q='&nolife'` for real counts.
4. `js/worlds/reef/tools/qa.mjs` has a fixed Linux Chrome path and does not start on Windows.
5. `assets/reef/reefrock*.webp` and `surface-n.png` are no longer loaded by the reef, but a search still finds these names in js/worlds/ocean/world.js and js/worlds/whale/world.js, so keep them.

# Asset credits: Inside a Volcano

The rock textures are made from CC0 (public domain) scans that this site already ships for the crystal cave ride (`/assets/cave/`, see `js/worlds/cave/ASSET-CREDITS.md`). Nothing new was downloaded. The lava crust, smoke, sky, moon, shapes, shaders and code are original work made for LookInsideVR.

| File shipped (assets/volcano) | From | Title | Author / library | Source | License | What was changed (tools/bake_tex.py) |
|---|---|---|---|---|---|---|
| basalt_a.webp, basalt_n.webp | cave/l0 | Rock 048 | ambientCG | https://ambientcg.com (Rock048) | CC0 1.0 | graded to dark basalt, gas pits added, occlusion computed from height |
| cinder_a.webp, cinder_n.webp | cave/l2 | Brown Mud Rocks 01 | Poly Haven | https://polyhaven.com | CC0 1.0 | graded to black cinder ground |
| flows_a.webp, flows_n.webp | cave/l4 + cave/l0 | Rock 023, Rock 048 | ambientCG | https://ambientcg.com (Rock023, Rock048) | CC0 1.0 | two scans blended into jointed lava flows, graded dark |
| crust_a.png, crust_n.png | original | lava crust plates | this site | made by tools/bake_tex.py | original | |

License check: as recorded for the cave ride (collection README stating CC0, read December 23, 2026). The original library pages were not opened one by one.

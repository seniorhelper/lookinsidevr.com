// Set 2: towering cumulus. The warm, wet air has risen and its vapour is condensing into huge, billowing clouds.
// The glider climbs between sunlit towers with silver edges, sun shafts slant through the gaps and cloud droplets
// ride the updraft past the rider.
import * as THREE from 'three';
import { cumulus, bakeShade } from '../clouds.js';
import { shafts, birds } from '../fx.js';

export async function buildTowers(K) {
  const { R, g } = K;
  const near = [], far = [];
  // big towers beside the climb (left, right, ahead), placed so the ride threads between them
  const T = [[-70, -110, 36, 200], [30, -135, 42, 250], [120, -100, 32, 180], [-40, 105, 34, 190], [70, 125, 40, 240], [160, 85, 30, 160],
    [-160, -70, 30, 150], [230, -60, 44, 260], [-130, 95, 28, 130], [140, -190, 38, 220], [215, 70, 36, 210]];
  for (const [x, z, W, H] of T) { const l = cumulus([], R, x, z, 18 + R() * 6, H, W, { dist: K.dist, clear: 30, sizeK: 0.42, lean: [0.04, 0.02] }); bakeShade(l, K.sunL); near.push(...l); }
  await K.tick();
  // a forest of more distant towers, all the way around
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + R() * 0.2, d = 380 + R() * 700, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const W = 34 + R() * 40, H = W * (2.2 + R() * 2.5); const l = cumulus([], R, x, z, 20 + R() * 8, H, W, { sizeK: 0.55, priK: 0.9 }); bakeShade(l, K.sunL); far.push(...l); }
  K.puffs(near, { name: 'towers-near', near: 12 });
  K.puffs(far, { name: 'towers-far', near: 40 });
  // sun shafts through the gaps between towers (they start high and slant down toward the sea)
  const sun = K.sunL, list = [];
  for (const [x, z] of [[-20, -70], [40, 60], [90, -60], [-80, 60], [10, 90], [150, -40], [60, -100], [-40, 120]]) list.push({ p: new THREE.Vector3(x, 60, z).addScaledVector(sun, 60), len: 260, r0: 6 + R() * 5, r1: 14 + R() * 8 });
  const sh = shafts(K.clear(list, sun), sun, K.U, 0xfff2d8, 0.07); g.add(sh.obj);
  // a pair of frigatebird-like gliders riding the rising air
  const fl = birds([{ cx: 40, cz: 30, r: 45, h: 60, ph: 0, sp: 0.1, s: 2 }, { cx: 40, cz: 30, r: 52, h: 66, ph: 2.4, sp: 0.1, s: 2 }], K.U); g.add(fl.obj);
  return {};
}

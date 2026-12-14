// Set 1: a warm tropical sea at sunrise. Glassy swells, the low sun laying a soft golden path on the water, warm haze,
// wisps of vapour rising off the surface, a weather buoy, and a line of young cumulus clouds far ahead.
import * as THREE from 'three';
import { cumulus, bakeShade } from '../clouds.js';
import { buoy, birds } from '../fx.js';

export async function buildSea(K) {
  const { R, g } = K;
  // far line of fair-weather cumulus on the horizon (lit pink-gold from the low sun)
  const far = [];
  for (let i = 0; i < 16; i++) {
    const a = -0.9 + i / 15 * 1.8 + (R() - 0.5) * 0.08, d = 700 + R() * 900;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, W = 35 + R() * 45, H = W * (1.2 + R() * 1.6);
    const l = cumulus([], R, x, z, 34 + R() * 10, H, W, { sizeK: 0.5, priK: 0.8 }); bakeShade(l, K.sunL); far.push(...l);
  }
  // a few small puffs closer by, still well away from the ride
  const mid = [];
  for (let i = 0; i < 7; i++) {
    const a = (R() - 0.5) * 2.6, d = 260 + R() * 300, x = Math.cos(a) * d, z = Math.sin(a) * d * 1.2, W = 16 + R() * 14;
    const l = cumulus([], R, x, z, 28 + R() * 6, W * (0.8 + R() * 0.8), W, { sizeK: 0.5, dist: K.dist, clear: 40 }); bakeShade(l, K.sunL); mid.push(...l);
  }
  K.puffs(far, { name: 'sea-far-cumulus', near: 30 });
  K.puffs(mid, { name: 'sea-near-cumulus', near: 30 });
  // vapour wisps: thin, warm, rising slowly from the surface and fading (never near the rider's face)
  const wisps = [];
  for (let i = 0; i < 90; i++) { const x = -140 + R() * 210, z = (R() - 0.5) * 260; if (Math.abs(z) < 9) continue;
    wisps.push({ x, y: 0.5 + R() * 2, z, s: 3 + R() * 5, rot: R() * 6.28, v: Math.floor(R() * 4), sh: 0.9, h: 0.6, pri: R() * 0.9, am: 0.16 + R() * 0.12, seed: R() }); }
  K.puffs(wisps, { name: 'vapour', near: 6, rise: [0.35, 9] });
  // the buoy: just right of the ride, a little past the stop
  const b = buoy(K.env, 1); b.place(32, 26); g.add(b.obj); K.target(b.obj, 'buoy', 3.5, 90);
  // a few seabirds gliding low over the swell (not part of the mission)
  const fl = birds([{ cx: 60, cz: -60, r: 50, h: 9, ph: 0, sp: 0.12, s: 1.6 }, { cx: 60, cz: -60, r: 58, h: 11, ph: 0.7, sp: 0.11, s: 1.6 }, { cx: -40, cz: 70, r: 40, h: 7, ph: 2, sp: -0.14, s: 1.6 }], K.U);
  g.add(fl.obj);
  const wp = new THREE.Vector3();
  return { update(dt, t) { b.obj.getWorldPosition(wp); b.update(t, K.U.uAmp.value, wp.x, wp.z); } };
}

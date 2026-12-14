// Set 3: the spiral rain bands. Long curving lines of dark storm cloud wheel around the (still distant) centre, with
// grey sheets of rain hanging under them, gaps of brighter sky between, ragged low cloud racing over a sea flecked with
// whitecaps, and wind-blown spray off the wave tops. A buoy rides the swell and a dropsonde drifts down on its parachute.
import * as THREE from 'three';
import { cumulus, bakeShade, rainCurtain } from '../clouds.js';
import { buoy, sondes, shafts } from '../fx.js';

// bands are arcs around a centre far to the left of the ride (the storm turns counterclockwise, so the bands curve
// in toward the centre ahead of us)
const C = [0, -900];
function arc(r, a0, a1, step) { const out = []; const n = Math.max(2, Math.round(Math.abs(a1 - a0) * r / step));
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([C[0] + Math.sin(a) * r, C[1] + Math.cos(a) * r, a]); } return out; }

export async function buildBands(K) {
  const { R, g } = K;
  const nearL = [], nearR = [], far = [];
  // two bands beside the ride: one on the left (r 820) and one on the right (r 1010), spiralling slowly inward
  const bands = [{ r: 780, a0: -0.62, a1: 0.62, out: nearL, dr: -40 }, { r: 1045, a0: -0.5, a1: 0.5, out: nearR, dr: 30 }];
  for (const b of bands) {
    for (const [x, z, a] of arc(b.r, b.a0, b.a1, 66)) {
      const spiral = a * b.dr;                       // a spiral, not a circle: the band edges drift with angle
      const px = x + Math.sin(a) * spiral, pz = z + Math.cos(a) * spiral;
      const W = 28 + R() * 14, H = 90 + R() * 90;
      const l = cumulus([], R, px + (R() - 0.5) * 20, pz + (R() - 0.5) * 20, 28 + R() * 6, H, W, { sizeK: 0.62, dist: K.dist, clear: 24, dk: 0.32 + R() * 0.22, priK: 0.85 });
      bakeShade(l, K.sunL, { min: 0.18 }); b.out.push(...l);
    }
    await K.tick();
  }
  // a far outer band and an inner band, seen through the gaps
  for (const [r, a0, a1] of [[600, -0.75, 0.75], [1300, -0.45, 0.45]]) for (const [x, z] of arc(r, a0, a1, 90)) {
    const W = 36 + R() * 16, l = cumulus([], R, x, z, 30, 90 + R() * 90, W, { sizeK: 0.7, dk: 0.4 + R() * 0.2, priK: 0.95 }); bakeShade(l, K.sunL, { min: 0.18 }); far.push(...l); }
  K.puffs(nearL, { name: 'band-left', near: 16 });
  K.puffs(nearR, { name: 'band-right', near: 16 });
  K.puffs(far, { name: 'bands-far', near: 40 });
  // rain hanging under each near band: soft grey veils from the cloud base to the sea
  for (const b of bands) {
    const pts = arc(b.r + (b.dr < 0 ? 18 : -18), b.a0 * 0.95, b.a1 * 0.95, 30).map(([x, z, a]) => [x + Math.sin(a) * a * b.dr, z + Math.cos(a) * a * b.dr, 34 + R() * 6]);
    const c = rainCurtain(K.U, K.tex, pts, 36, 0, { alpha: 0.5, near: 24, name: 'band-rain' }); g.add(c.mesh);
  }
  // ragged low scud racing along under the ride (dark, thin, never close)
  const scud = [];
  for (let i = 0; i < 70; i++) { const x = -160 + R() * 340, z = (R() - 0.5) * 300, y = 18 + R() * 14; if (K.dist(x, y, z) < 30) continue;
    scud.push({ x, y, z, s: 9 + R() * 9, rot: R() * 6.28, v: Math.floor(R() * 4), sh: 0.55 + R() * 0.2, h: 0.2, pri: R() * 0.9, dk: 0.45, am: 0.55 + R() * 0.25 }); }
  K.puffs(scud, { name: 'scud', near: 18 });
  // spray blown off the wave crests: low, pale wisps that lift and fade
  const spray = [];
  for (let i = 0; i < 80; i++) { const x = -150 + R() * 320, z = (R() - 0.5) * 240;
    spray.push({ x, y: 0.6, z, s: 2.5 + R() * 3, rot: R() * 6.28, v: Math.floor(R() * 4), sh: 0.85, h: 0.7, pri: R() * 0.9, am: 0.22 + R() * 0.16, seed: R() }); }
  K.puffs(spray, { name: 'spray', near: 8, rise: [0.9, 5] });
  // a few cool silver shafts through a gap in the right-hand band
  const sun = K.sunL, sl = [];
  for (const [x, z] of [[-30, 80], [20, 95], [70, 75]]) sl.push({ p: new THREE.Vector3(x, 40, z).addScaledVector(sun, 50), len: 200, r0: 5 + R() * 4, r1: 12 + R() * 6 });
  g.add(shafts(K.clear(sl, sun), sun, K.U, 0xe8eef4, 0.05).obj);
  // buoy (right of the ride, near the stop) and a dropsonde falling ahead on the left
  const b = buoy(K.env, 1.4); b.place(10, 30); g.add(b.obj); K.target(b.obj, 'buoy', 4.5, 110);
  const sd = sondes([{ x: 45, z: -16, top: 120, bot: 2, ph: 40, sp: 1.6 }], K.env, K.U, 4); g.add(sd.obj); sd.anchors.forEach(a => g.add(a));
  K.target(sd.anchors[0], 'sonde', 4, 110);
  const wp = new THREE.Vector3();
  return { update(dt, t) { sd.update(t); b.obj.getWorldPosition(wp); b.update(t, K.U.uAmp.value, wp.x, wp.z); } };
}

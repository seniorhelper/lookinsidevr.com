// Bluestreak cleaner wrasse (Labroides dimidiatus), about 10 cm: slim, pale yellow-white at the front, a black stripe
// from the snout to the tail that widens toward the back, electric blue behind. Two of them work over the turtle at the
// cleaning station: swim to a spot on the shell or neck, nose in, pick with quick little taps, move on.
import * as THREE from 'three';
import { makeFish, knots, ss, srgb, mix3, setFishMatrix, rng, lerp, TAU } from './lib.js';

export const LEN = 0.1;
const C = srgb;
function wrasseSpecies(K) {
  const spec = { cf: 0.16, p: 0.95, nU: 18, nA: 10, fr: 0.7,
    h: knots([0, 0.12, 0.4, 0.65, 0.85, 0.95, 1], [0.04, 0.05, 0.075, 0.078, 0.06, 0.03, 0.01]),
    w: knots([0, 0.2, 0.5, 0.8, 0.95, 1], [0.022, 0.03, 0.05, 0.048, 0.025, 0.008]),
    yc: knots([0, 1], [0, -0.006]),
    dorsal: [{ u0: 0.08, u1: 0.72, h: knots([0, 0.3, 1], [0.025, 0.035, 0.018]), sweep: 0.3 }],
    anal: [{ u0: 0.07, u1: 0.4, h: knots([0, 0.4, 1], [0.022, 0.03, 0.015]), sweep: 0.3 }],
    caudal: { type: 'trunc', spread: 0.07, len: 1 },
    pec: { u: 0.7, a: 1.75, len: 0.075, wid: 0.04, down: 0.1, out: 0.45 },
    eye: { u: 0.88, a: 1.35, r: 0.022, paint: true, iris: 0x2a3a6a } };
  const pale = C(0xe9e4c8), blue = C(0x2f7fe6), black = C(0x070708), yel = C(0xe8d890);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a), y = P[1] - spec.yc(u), hh = spec.h(u) || 0.01;
    mix3(pale, blue, ss(0.55, 0.15, u), o); mix3(o, yel, ss(0.4, 0.9, up) * ss(0.5, 0.8, u) * 0.4, o);
    const wd = lerp(0.18, 0.42, ss(1, 0, u)) * hh;   // the stripe widens toward the tail
    mix3(o, black, 1 - ss(wd, wd + 0.004, Math.abs(y + 0.004)), o); o[4] = 0.3;
  }, (k, fx, fy, o) => {
    if (k === 'caudal') { const y = Math.abs(fy * 2 - 1); mix3(black, blue, ss(0.32, 0.4, y), o); mix3(o, C(0xbfe0ff), ss(0.85, 0.95, y), o); o[3] = 0.95; }
    else if (k === 'pec') { mix3(pale, C(0xffffff), fy, o); o[3] = 0.35; }
    else { mix3(blue, C(0x0a1a3a), ss(0.3, 0.9, fy), o); if (k === 'dorsal') mix3(o, black, (1 - ss(0.0, 0.5, fx)) * 0.5, o); o[3] = 0.9; }
    o[4] = 0.4;
  }, { key: 'wrasse', max: 2, swim: [6, 1.6, 2.2, 0.06], scales: [30, 14] });
}
// spots to clean, in the turtle's own space (shell units, 1 m shell): on the shell, round the neck and the flipper roots
const SPOTS = [[0.12, 0.2, 0.1, 0, 1, 0], [-0.1, 0.19, -0.12, 0, 1, 0], [0.0, 0.21, 0.05, 0, 1, 0], [0.2, 0.12, -0.25, 0.4, 1, 0], [-0.22, 0.12, 0.2, -0.4, 1, 0],
  [0.075, 0.0, 0.42, 1, 0.2, 0], [-0.075, 0.0, 0.42, -1, 0.2, 0], [0.07, -0.05, 0.4, 0.5, -1, 0], [0.26, -0.02, 0.27, 0.3, 1, 0.2], [-0.26, -0.02, 0.27, -0.3, 1, 0.2]];
export function cleaners(K, T, group) {
  const sp = wrasseSpecies(K), R = rng(31); group.add(sp.mesh); if (sp.eyes) group.add(sp.eyes); sp.count = 2;
  sp.mesh.frustumCulled = false;
  const W = [0, 1].map(i => ({ p: new THREE.Vector3(), fw: new THREE.Vector3(1, 0, 0), spot: i * 5, phase: 0, t: i * 1.7, ph: R() * 6, bend: 0, tap: 0 }));
  const tgt = new THREE.Vector3(), nrm = new THREE.Vector3(), aim = new THREE.Vector3(), d = new THREE.Vector3();
  const spotWorld = (s, outP, outN) => { const S = SPOTS[s]; outP.set(S[0], S[1], S[2]); T.mesh.localToWorld(outP); outN.set(S[3], S[4], S[5]).normalize().transformDirection(T.mesh.matrixWorld); };
  W.forEach(w => { spotWorld(w.spot, tgt, nrm); w.p.copy(tgt).addScaledVector(nrm, 0.3); });
  return {
    update(dt) {
      T.mesh.updateWorldMatrix(true, false);
      for (let i = 0; i < 2; i++) {
        const w = W[i]; w.t += dt; spotWorld(w.spot, tgt, nrm);
        // approach: hang 6 cm off the spot, nose in; pick: quick little forward taps; after a while move to a new spot
        const picking = w.phase === 1;
        aim.copy(tgt).addScaledVector(nrm, picking ? 0.03 - w.tap * 0.012 : 0.1); aim.x -= w.fw.x * LEN * (picking ? 0.55 - w.tap * 0.15 : 0.9); aim.z -= w.fw.z * LEN * (picking ? 0.55 - w.tap * 0.15 : 0.9);
        d.subVectors(aim, w.p); const dl = d.length();
        const spd = picking ? 0.6 : 0.22;
        if (dl > 1e-4) w.p.addScaledVector(d, Math.min(1, dt * (picking ? 8 : 1.6)) * Math.min(1, spd / Math.max(dl, 0.05)));
        // heading: while travelling face the way we swim, while picking face the spot (nose tipped down at most ~35 degrees)
        if (picking || dl < 0.08) d.subVectors(tgt, w.p); d.normalize(); if (d.y < -0.57) { const hl = Math.hypot(d.x, d.z) || 1e-3, k = 0.82 / hl; d.x *= k; d.z *= k; d.y = -0.57; d.normalize(); }
        const oy = Math.atan2(w.fw.x, w.fw.z); w.fw.lerp(d, Math.min(1, dt * 5)).normalize(); let dy = Math.atan2(w.fw.x, w.fw.z) - oy; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU;
        w.bend += (Math.max(-0.08, Math.min(0.08, -dy / Math.max(dt, 1e-3) * 0.03)) - w.bend) * Math.min(1, dt * 6);
        if (!picking && dl < 0.03) { w.phase = 1; w.t = 0; }
        if (picking) { w.tap = Math.max(0, Math.sin(w.t * 9)) * (Math.sin(w.t * 1.3) > -0.3 ? 1 : 0); if (w.t > 3 + R() * 0.02 + i) { w.phase = 0; let s; do { s = (R() * SPOTS.length) | 0; } while (s === W[1 - i].spot || s === w.spot); w.spot = s; } }
        w.ph += dt * (picking ? 9 : 16);
        setFishMatrix(sp, i, w.p, w.fw, LEN, w.ph, picking ? 0.35 : 0.9, w.bend);
      }
    }
  };
}

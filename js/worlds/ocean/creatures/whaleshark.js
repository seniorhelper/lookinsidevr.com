// Whale shark (Rhincodon typus), 9 m here (they commonly reach 5.5-10 m, and can grow far bigger): a broad flat head
// with a wide mouth at the very front, small eyes, ridges along the back and flanks, and the checkerboard of pale
// spots and stripes on a dark blue-grey back (smaller, denser spots on the head), white belly. It filter-feeds with its
// mouth wide open, now and then closing it in a slow gulp, and cruises a long loop that crosses in front of the rider
// side-on at about 6 m, slowly (about 1 m/s). Two remoras ride along on its belly and flank.
import * as THREE from 'three';
import { makeFish, knots, ss, lerp, srgb, mix3, vnoise, setFishMatrix, TAU, cl } from './lib.js';

export const LEN = 9;
const REMORA = 0.45;
const C = srgb;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function whaleSpecies(K) {
  const spec = { cf: 0.2, p: 0.85, nU: 40, nA: 24, fr: 1.4,
    h: knots([0, 0.08, 0.3, 0.55, 0.75, 0.88, 0.95, 0.985, 1], [0.022, 0.03, 0.07, 0.088, 0.08, 0.064, 0.052, 0.04, 0.012]),
    w: knots([0, 0.08, 0.3, 0.55, 0.75, 0.88, 0.95, 0.985, 1], [0.016, 0.024, 0.06, 0.085, 0.086, 0.082, 0.078, 0.068, 0.02]),
    yc: knots([0, 0.5, 0.9, 1], [0.0, 0.0, -0.006, -0.012]),
    jaw: { u0: 0.93 },
    dorsal: [{ u0: 0.42, u1: 0.56, h: knots([0, 0.25, 0.7, 1], [0.0, 0.04, 0.09, 0.07]), sweep: 0.9 }, { u0: 0.17, u1: 0.22, h: knots([0, 0.5, 1], [0.0, 0.025, 0.03]), sweep: 0.8 }],
    anal: [{ u0: 0.15, u1: 0.2, h: knots([0, 0.5, 1], [0.0, 0.025, 0.028]), sweep: 0.8 }, { u0: 0.36, u1: 0.42, h: knots([0, 0.5, 1], [0.0, 0.03, 0.035]), sweep: 0.9 }],
    caudal: { type: 'hetero', spread: 0.1, len: 1.05 },
    pec: { u: 0.7, a: 2.0, len: 0.15, wid: 0.09, down: 0.3, out: 0.8 },
    eye: { u: 0.955, a: 1.62, r: 0.006, paint: true, iris: 0x2a2a28 } };
  const back = C(0x2c3d4c), mid = C(0x3e5565), belly = C(0xe9ebe6), spot = C(0xe8ecea), mouth = C(0x1b1717);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a), z = P[2], y = P[1], side = Math.sin(a);
    mix3(mid, back, ss(-0.1, 0.7, up), o); mix3(o, belly, ss(-0.25, -0.5, up), o);
    const onBack = ss(-0.35, -0.2, up);
    // three ridges along the upper flank: slightly paler lines
    for (const ra of [0.25, 0.85, 1.25]) { const d = Math.abs(Math.abs(Math.atan2(side, up)) - ra); mix3(o, C(0x587080), (1 - ss(0.02, 0.05, d)) * 0.5 * onBack * ss(0.15, 0.3, u), o); }
    if (u < 0.86) {   // body: pale vertical and horizontal stripes with a spot in every cell
      const cz = z * 26 + 0.15 * Math.sin(Math.atan2(side, up) * 5 + z * 3), cy = (Math.atan2(side, up)) * 4.2, fz = cz - Math.floor(cz), fy = cy - Math.floor(cy), hj = hash(Math.floor(cz), Math.floor(cy)), hk = hash(Math.floor(cy) + 5, Math.floor(cz));
      const stripe = Math.max(1 - ss(0.04, 0.09, Math.abs(fz - 0.5) * 0.9), 1 - ss(0.03, 0.08, Math.abs(fy - 0.5) * 0.6)) * 0.0 + (1 - ss(0.035, 0.07, Math.min(fz, 1 - fz))) * 0.85;
      const dsp = Math.hypot(fz - 0.5 - (hj - 0.5) * 0.25, (fy - 0.5 - (hk - 0.5) * 0.3) * 0.75), sp = 1 - ss(0.13 + hj * 0.08, 0.19 + hj * 0.08, dsp);
      const hz = (1 - ss(0.03, 0.06, Math.min(fy, 1 - fy))) * (hk > 0.25 ? 1 : 0.3);
      mix3(o, spot, Math.max(stripe * 0.75, sp, hz * 0.5) * onBack, o);
    } else {          // head: small dense spots
      const cz = z * 70, cy = y * 70 + Math.atan2(side, up) * 8, iz = Math.floor(cz), iy = Math.floor(cy), jx = hash(iz, iy), jy = hash(iy, iz + 3);
      const d = Math.hypot(cz - iz - 0.2 - jx * 0.6, cy - iy - 0.2 - jy * 0.6); mix3(o, spot, (1 - ss(0.18, 0.26, d)) * onBack, o);
    }
    // the mouth line round the front, dark inside (shows when it opens)
    if (u > 0.93) mix3(o, mouth, (1 - ss(0.06, 0.2, Math.abs(up + 0.08))) * ss(0.935, 0.95, u), o);
    const n = vnoise(P[2] * 30, P[1] * 30); o[0] *= 0.94 + n * 0.12; o[1] *= 0.94 + n * 0.12; o[2] *= 0.94 + n * 0.12; o[4] = 0.55;
  }, (k, fx, fy, o) => {
    mix3(back, mid, 0.3, o);
    const iz = Math.floor(fx * 14), iy = Math.floor(fy * 6), d = Math.hypot(fx * 14 - iz - 0.5, fy * 6 - iy - 0.5); mix3(o, spot, (1 - ss(0.18, 0.26, d)) * 0.8, o);
    if (k === 'pec') mix3(o, belly, ss(0.2, 0.6, fy) * 0.15, o);
    o[3] = 1; o[4] = 0.55;
  }, { key: 'whaleshark', max: 1, swim: [3.8, 1.5, 0.25, 0.06], size: [1024, 512], scales: [120, 50] });
}
function remoraSpecies(K) {
  const spec = { cf: 0.16, p: 0.95, nU: 16, nA: 10, fr: 0.6,
    h: knots([0, 0.15, 0.5, 0.8, 0.95, 1], [0.025, 0.035, 0.055, 0.05, 0.03, 0.01]),
    w: knots([0, 0.15, 0.5, 0.8, 0.95, 1], [0.02, 0.03, 0.06, 0.065, 0.045, 0.012]),
    yc: knots([0, 1], [0, -0.005]),
    dorsal: [{ u0: 0.1, u1: 0.38, h: knots([0, 0.5, 1], [0.03, 0.05, 0.02]), sweep: 0.5 }],
    anal: [{ u0: 0.1, u1: 0.4, h: knots([0, 0.5, 1], [0.03, 0.045, 0.02]), sweep: 0.5 }],
    caudal: { type: 'trunc', spread: 0.07, len: 1 },
    pec: { u: 0.7, a: 1.7, len: 0.08, wid: 0.04, down: 0.1, out: 0.5 },
    eye: { u: 0.88, a: 1.25, r: 0.018, paint: true, iris: 0x707060 } };
  const dark = C(0x38383a), stripe = C(0x121214), pale = C(0xb8b4aa);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a); mix3(dark, pale, ss(0.2, -0.6, up) * 0.6, o);
    mix3(o, stripe, (1 - ss(0.12, 0.2, Math.abs(Math.abs(Math.sin(a)) - 0.9))) * 0.8, o);                                     // dark stripe along the side
    if (u > 0.6 && up > 0.6) { const l = (u - 0.6) / 0.35 * 16; mix3(o, C(0x8a8478), (1 - ss(0.1, 0.25, Math.abs(l - Math.floor(l) - 0.5))) * 0.7, o); }   // the sucking disc on top of the head
    o[4] = 0.4;
  }, (k, fx, fy, o) => { mix3(dark, C(0xcfcac0), ss(0.7, 0.95, fy) * 0.6, o); o[3] = 0.9; o[4] = 0.5; }, { key: 'remora', max: 2, swim: [5, 1.8, 0.8, 0.05], scales: [30, 12] });
}

export async function build(K) {
  const S_ = { n: false, nA: false };   // "rider just arrived" flags
  const st = K.stop('blue'), sp = whaleSpecies(K), rm = remoraSpecies(K), group = new THREE.Group(); group.name = 'whale-shark';
  group.add(sp.mesh, rm.mesh); if (sp.eyes) group.add(sp.eyes); sp.count = 1; rm.count = 2;
  // loop: crosses in front of the rider side-on, ~6 m out, then swings wide into the blue and comes round again
  const E = st.eye.clone(), F = st.fwd.clone(), Rt = st.right.clone();
  const Cc = E.clone().addScaledVector(F, 7 + 6); Cc.y = E.y - 2.0;   // round 2: passes 7 m in front, a little below eye level
  const RX = 14, RF = 6;
  const loop = (a, out) => out.copy(Cc).addScaledVector(Rt, Math.cos(a) * RX).addScaledVector(F, -Math.sin(a) * RF).setY(Cc.y + Math.sin(a * 2) * 0.8);
  sp.mesh.boundingSphere = new THREE.Sphere(Cc.clone(), RX + 8); sp.mesh.frustumCulled = true; rm.mesh.boundingSphere = sp.mesh.boundingSphere; rm.mesh.frustumCulled = true;
  let a = 0.6, ph = 0, gulp = 0, bend = 0;
  const P = new THREE.Vector3(), prev = new THREE.Vector3(), fw = new THREE.Vector3(1, 0, 0), side = new THREE.Vector3(), up = new THREE.Vector3(), rp = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  loop(a, P);
  const tg = new THREE.Object3D(); group.add(tg);
  // remoras' seats in the shark's own frame (metres): under the belly near the pectoral fin, and low on the left flank
  const seats = [[0.2, -0.84, 0.6, 0], [-0.8, -0.35, -0.8, 0.7]];
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(Cc, 60) }],
    actors: { whaleShark: tg },
    targets: [{ id: 'whale-shark', label: 'Whale shark', obj: tg, radius: 2.2, range: 45 }],
    update(dt, t) {
      if (!group.visible) return;
      { const nr = K.near(E, 6); if (nr && !S_.n) a = Math.PI / 2 - 0.55; S_.n = nr; }   // arriving: it is about 7 s from passing in front
      a += dt * 1.0 / ((RX + RF) * 0.75);   // ~1 m/s
      prev.copy(P); loop(a, P);
      const oy = Math.atan2(fw.x, fw.z); fw.subVectors(P, prev); if (fw.lengthSq() > 1e-10) fw.normalize(); else fw.set(1, 0, 0);
      let dy = Math.atan2(fw.x, fw.z) - oy; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU;
      bend += (cl(-dy / Math.max(dt, 1e-3) * 0.12, -0.02, 0.02) - bend) * Math.min(1, dt);
      ph += dt * TAU * 0.28;   // very slow, powerful tail sweeps
      // feeding: mouth open wide most of the time, a slow gulp every ~12 s
      gulp = (t % 12) / 12; const jaw = 0.024 * (1 - ss(0.0, 0.08, gulp) * (1 - ss(0.12, 0.25, gulp)));
      sp.mesh.material.userData.U.uJaw.value = jaw;
      setFishMatrix(sp, 0, P, fw, LEN, ph, 1, bend);
      tg.position.copy(P).addScaledVector(fw, 2.5);
      // remoras hold their seats (with a little wobble) wherever the shark goes
      side.crossVectors(Y, fw).normalize(); up.crossVectors(fw, side);
      for (let i = 0; i < 2; i++) { const s = seats[i];
        rp.copy(P).addScaledVector(side, s[0] + Math.sin(t * 0.9 + i) * 0.02).addScaledVector(up, s[1]).addScaledVector(fw, s[2]);
        setFishMatrix(rm, i, rp, fw, REMORA * (i ? 0.85 : 1), t * 6 + i * 2, 0.3, 0, s[3]); }
    }
  };
}

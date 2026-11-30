// World layout for Inside a Smartphone. Units: meters. Scale: about 3 m per real millimetre (you are ant-sized).
import * as THREE from 'three';

export const BOARD = { x0: -150, x1: 130, z0: -80, z1: 126, thick: 2.4 };
export const PKG = { x: 0, z: -10, s: 40, stand: 2.6, sub: 1.0, mold: 2.4, hole: [-15, 9, -15.5, -4.5] };      // processor (BGA)
export const PMIC = { x: -90, z: 72, s: 20, stand: 2.6, sub: 0.9, mold: 2.2, hole: [-95, -85, 62, 78] };      // power chip you climb out under
export const MEM = { x: -90, z: 112, sx: 32, sz: 24, stand: 2.2 };                                          // flash memory, cut open on its -z side
export const FRAME = { z: 129, t: 4, top: 24, x0: -155, x1: 260 };                                          // aluminium side frame / antenna
export const ANT = { x: 26 };                                                                               // antenna split in the frame
export const HALL = { x: -78, y: -21.2, z: -12, sx: 112, sz: 100, ceil: -4 };                               // inside the processor: the silicon die
export const SCREEN = { y: 22, x0: -140, x1: 300, z0: 134, z1: 330 };                                       // OLED pixels beyond the frame
export const BATT = { x: 175, zf: 80, zb: 12, a: 15, r0: 2.0, t: 0.6, gap: 2.9, turns: 3 };                // battery jelly roll

// Route. s = stop, b = bulge point used to make every leg the same length (the engine spaces stops evenly).
// m = mood used for fog/light blending between waypoints.
export const WAYPOINTS = [
  { p: [90, 1.7, -24], s: 0, m: 'board' },
  { p: [72, 1.8, -20], m: 'board' },
  { p: [52, 1.8, -15], b: [0, 0, 1], max: 30, m: 'board' },
  { p: [27, 1.45, -10.5], m: 'board' },
  { p: [16, 1.3, -10], m: 'under' },
  { p: [8.5, 1.2, -10], m: 'under' },
  { p: [-3, -4.0, -10], m: 'under' },
  { p: [-15, -9.6, -10.4], m: 'under' },
  { p: [-27, -14.8, -11], m: 'under' },
  { p: [-38, -18.4, -12], m: 'die' },
  { p: [-46, -19.4, -13], m: 'die' },
  { p: [-58, -19.4, -14], s: 1, m: 'die' },
  { p: [-74, -19.4, -8], m: 'die' },
  { p: [-86, -19.4, 4], b: [-1, 0, 0], max: 26, m: 'die' },
  { p: [-90, -19.3, 18], m: 'die' },
  { p: [-90, -18.6, 30], m: 'under' },
  { p: [-90, -14.6, 40], m: 'under' },
  { p: [-90, -8.6, 50], m: 'under' },
  { p: [-90, -3.0, 60], m: 'under' },
  { p: [-90, 0.6, 68], m: 'under' },
  { p: [-90, 1.3, 78], m: 'board' },
  { p: [-90, 1.6, 86], m: 'board' },
  { p: [-90, 1.9, 92], s: 2, m: 'board' },
  { p: [-80, 1.9, 94.5], m: 'board' },
  { p: [-62, 1.9, 96], m: 'board' },
  { p: [-40, 2.0, 104], b: [0.8, 0, -1], max: 45, m: 'board' },
  { p: [-6, 2.3, 116], m: 'board' },
  { p: [22, 2.6, 121], s: 3, m: 'antenna' },
  { p: [34, 3.4, 122.5], m: 'antenna' },
  { p: [52, 9, 123], m: 'antenna' },
  { p: [72, 16, 122], b: [0, 0, -1], max: 30, m: 'antenna' },
  { p: [90, 22, 124], m: 'antenna' },
  { p: [102, 25.8, 127], m: 'antenna' },
  { p: [108, 26.6, 134], m: 'screen' },
  { p: [112, 25, 144], m: 'screen' },
  { p: [118, 24.6, 156], s: 4, m: 'screen' },
  { p: [132, 24.6, 163], m: 'screen' },
  { p: [152, 25.0, 160], b: [0, 0, 1], max: 30, m: 'screen' },
  { p: [168, 26.4, 147], m: 'screen' },
  { p: [175, 27.3, 133], m: 'battery' },
  { p: [175, 23.5, 118], m: 'battery' },
  { p: [175, 16.5, 101], m: 'battery' },
  { p: [175, 0, 92], m: 'battery', slot: 1 },
  { p: [175, 0, 84], m: 'battery', slot: 1 },
  { p: [175, 0, 72], m: 'battery', slot: 1 },
  { p: [175, 0, 60], s: 5, m: 'battery', slot: 1 },
  { p: [175, 0, 40], m: 'battery', slot: 1 },
  { p: [175, 0, 16], m: 'battery', slot: 1 },
  { p: [173, 4.5, 0], m: 'battery' },
  { p: [162, 3.0, -12], m: 'board' },
  { p: [144, 2.2, -22], m: 'board' },
  { p: [124, 1.9, -30], b: [0, 0, -1], max: 26, m: 'board' },
  { p: [106, 1.75, -30], m: 'board' },
];

/* jelly roll geometry helpers (also used to put the route inside one gap) */
export function rollInfo() {
  const B = BATT, p = 2 * (B.t + B.gap), rMax = B.r0 + B.turns * p + p / 2; const cy = rMax + B.t * 0.5 + 0.4;
  const rg = B.r0 + 2 * p + p / 4;               // gap between sheet A and sheet B on the bottom of the 3rd turn
  return { p, rMax, cy, slotY: cy - rg };
}
// fill in the slot height for route points inside the battery
const RI = rollInfo();
WAYPOINTS.forEach(w => { if (w.slot) w.p[1] = RI.slotY; });

/* solve: move bulge points sideways until all six legs are the same length */
function curveOf(pts) { return new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal'); }
function legs(pts, stopIdx) {
  const n = pts.length, D = 16, ls = curveOf(pts).getLengths(n * D), tot = ls[n * D]; const out = [];
  for (let i = 0; i < stopIdx.length; i++) { const a = stopIdx[i] * D, b = stopIdx[(i + 1) % stopIdx.length] * D; out.push(b > a ? ls[b] - ls[a] : tot - ls[a] + ls[b]); }
  return { out, tot, ls, D };
}
let SOLVED = null;
export function solveRoute() {
  if (SOLVED) return SOLVED;
  const W = WAYPOINTS, stopIdx = []; W.forEach((w, i) => { if (w.s !== undefined) stopIdx[w.s] = i; });
  const k = W.map(() => 0);
  const ptsOf = () => W.map((w, i) => w.b ? [w.p[0] + w.b[0] * k[i], w.p[1] + w.b[1] * k[i], w.p[2] + w.b[2] * k[i]] : w.p);
  let L0 = legs(ptsOf(), stopIdx).out; const target = Math.max(...L0) * 1.0;
  for (let pass = 0; pass < 3; pass++) {
    for (let leg = 0; leg < 6; leg++) {
      const a = stopIdx[leg], b = stopIdx[(leg + 1) % 6]; let bi = -1;
      for (let i = a + 1; i !== b; i = (i + 1) % W.length) if (W[i].b) { bi = i; break; }
      if (bi < 0) continue;
      let lo = 0, hi = W[bi].max;
      for (let it = 0; it < 18; it++) { k[bi] = (lo + hi) / 2; const l = legs(ptsOf(), stopIdx).out[leg]; if (l < target) lo = k[bi]; else hi = k[bi]; }
      k[bi] = (lo + hi) / 2;
    }
  }
  const pts = ptsOf(); const res = legs(pts, stopIdx); const curve = curveOf(pts); const L = res.tot;
  // resample densely so that u = 0 sits half a leg before stop 0 (engine puts stop i at u = (i + 0.5) / 6)
  const s0 = res.ls[stopIdx[0] * res.D]; const M = Math.round(L / 3.2); const out = [];
  const lens = res.ls, NN = lens.length - 1;
  const ptAtS = s => { s = ((s % L) + L) % L; let lo = 0, hi = NN; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lens[m] < s) lo = m; else hi = m; } const f = (s - lens[lo]) / Math.max(1e-6, lens[hi] - lens[lo]); return curve.getPoint((lo + f) / NN); };
  for (let j = 0; j < M; j++) { const v = ptAtS(s0 - L / 12 + j * L / M); out.push([v.x, v.y, v.z]); }
  // arc position (0..1 from new origin) of every waypoint, for mood blending and set placement
  const wu = W.map((w, i) => { const s = lens[i * res.D]; return (((s - (s0 - L / 12)) % L) + L) % L / L; });
  SOLVED = { pts: out, L, legs: res.out, k, wu, stopIdx, wpts: pts };
  return SOLVED;
}

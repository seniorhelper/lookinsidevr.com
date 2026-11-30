// World layout for Inside a Smartphone. Layout units: about 3 per real millimetre. The whole world is drawn at WS
// (world metres per layout unit), so in the headset 1 mm of real board is about 1.8 m and your eye is about 1 mm up.
export const WS = 0.6;
import * as THREE from 'three';

export const BOARD = { x0: -150, x1: 104, z0: -80, z1: 126, thick: 2.4 };
export const PKG = { x: 0, z: -10, s: 40, stand: 2.6, sub: 1.0, mold: 2.4, hole: [-15, 9, -15.5, -4.5] };      // processor (BGA)
export const PMIC = { x: -90, z: 72, s: 20, stand: 2.6, sub: 0.9, mold: 2.2, hole: [-95, -85, 62, 78] };      // power chip you climb out under
export const MEM = { x: -90, z: 112, sx: 32, sz: 24, stand: 2.2 };                                          // flash memory, cut open on its -z side
export const FRAME = { z: 129, t: 4, top: 24, x0: -155, x1: 260 };                                          // aluminium side frame / antenna
export const ANT = { x: -20 };                                                                               // antenna split in the frame
export const HALL = { x: -78, y: -21.2, z: -12, sx: 112, sz: 100, ceil: -4 };                               // inside the processor: the silicon die
export const SCREEN = { y: 22, x0: -140, x1: 300, z0: 134, z1: 330 };                                       // OLED pixels beyond the frame
export const BATT = { x: 150, zf: 80, zb: 12, a: 15, r0: 2.0, t: 0.6, gap: 2.9, turns: 3 };                // battery jelly roll

// Route (layout units). s = stop index, m = mood used for fog/light blending, tag = named point used by the set builders.
// Tightened in v3 (no length-equalizing bulges; stops are placed with stops[i].u): about 757 layout m = 454 world m.
export const WAYPOINTS = [
  { p: [62, 1.8, -18], s: 0, m: 'board' },
  { p: [44, 1.8, -14], m: 'board' },
  { p: [27, 1.45, -10.5], m: 'board' },
  { p: [16, 1.3, -10], m: 'under' },
  { p: [8.5, 1.2, -10], m: 'under', tag: 'cA0' },
  { p: [-3, -4.0, -10], m: 'under' },
  { p: [-15, -9.6, -10.4], m: 'under', tag: 'wallA0' },
  { p: [-27, -14.8, -11], m: 'under', tag: 'wallA1' },
  { p: [-38, -18.4, -12], m: 'die' },
  { p: [-46, -19.4, -13], m: 'die' },
  { p: [-56, -19.4, -12], s: 1, m: 'die' },
  { p: [-72, -19.4, -5], m: 'die' },
  { p: [-86, -19.4, 6], m: 'die' },
  { p: [-90, -19.3, 18], m: 'die' },
  { p: [-90, -18.6, 30], m: 'under', tag: 'wallB0' },
  { p: [-90, -14.6, 40], m: 'under', tag: 'wallB1' },
  { p: [-90, -8.6, 50], m: 'under' },
  { p: [-90, -3.0, 60], m: 'under' },
  { p: [-90, 0.6, 68], m: 'under', tag: 'cB1' },
  { p: [-90, 1.3, 78], m: 'board' },
  { p: [-90, 1.6, 86], m: 'board' },
  { p: [-90, 1.9, 92], s: 2, m: 'board' },
  { p: [-80, 1.9, 95], m: 'board' },
  { p: [-62, 1.9, 100], m: 'board' },
  { p: [-44, 2.2, 111], m: 'board' },
  { p: [-24, 2.6, 121], s: 3, m: 'antenna' },
  { p: [-12, 3.4, 122.5], m: 'antenna' },
  { p: [6, 9, 123], m: 'antenna' },
  { p: [26, 16, 122], m: 'antenna' },
  { p: [44, 22, 124], m: 'antenna' },
  { p: [56, 25.8, 127], m: 'antenna' },
  { p: [62, 26.6, 134], m: 'screen' },
  { p: [66, 25, 144], m: 'screen' },
  { p: [74, 24.6, 155], s: 4, m: 'screen' },
  { p: [90, 24.6, 160], m: 'screen' },
  { p: [110, 25.0, 156], m: 'screen' },
  { p: [132, 26.4, 145], m: 'screen' },
  { p: [146, 27.3, 133], m: 'battery' },
  { p: [150, 23.5, 118], m: 'battery' },
  { p: [150, 16.5, 101], m: 'battery' },
  { p: [150, 0, 92], m: 'slot', slot: 1 },
  { p: [150, 0, 84], m: 'slot', slot: 1 },
  { p: [150, 0, 72], m: 'slot', slot: 1 },
  { p: [150, 0, 60], s: 5, m: 'slot', slot: 1 },
  { p: [150, 0, 40], m: 'slot', slot: 1 },
  { p: [150, 0, 16], m: 'slot', slot: 1 },
  { p: [148, 4.5, 0], m: 'battery' },
  { p: [137, 3.0, -12], m: 'board' },
  { p: [119, 2.2, -22], m: 'board' },
  { p: [100, 1.9, -25], m: 'board' },
  { p: [80, 1.8, -22], m: 'board' },
];
export const tagIdx = t => WAYPOINTS.findIndex(w => w.tag === t);

/* jelly roll geometry helpers (also used to put the route inside one gap) */
export function rollInfo() {
  const B = BATT, p = 2 * (B.t + B.gap), rMax = B.r0 + B.turns * p + p / 2; const cy = rMax + B.t * 0.5 + 0.4;
  const rg = B.r0 + 2 * p + p / 4;               // gap between sheet A and sheet B on the bottom of the 3rd turn
  return { p, rMax, cy, slotY: cy - rg };
}
// fill in the slot height for route points inside the battery
const RI = rollInfo();
WAYPOINTS.forEach(w => { if (w.slot) w.p[1] = RI.slotY; });

/* route: closed centripetal Catmull-Rom through the waypoints, resampled evenly so that u = 0 sits a short glide before stop 0 */
function curveOf(pts) { return new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal'); }
let SOLVED = null;
export function solveRoute() {
  if (SOLVED) return SOLVED;
  const W = WAYPOINTS, stopIdx = []; W.forEach((w, i) => { if (w.s !== undefined) stopIdx[w.s] = i; });
  const pts = W.map(w => w.p), n = pts.length, D = 16; const curve = curveOf(pts); const lens = curve.getLengths(n * D), L = lens[n * D], NN = n * D;
  const s0 = lens[stopIdx[0] * D] - 34; const M = Math.round(L / 3.2); const out = [];
  const ptAtS = s => { s = ((s % L) + L) % L; let lo = 0, hi = NN; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lens[m] < s) lo = m; else hi = m; } const f = (s - lens[lo]) / Math.max(1e-6, lens[hi] - lens[lo]); return curve.getPoint((lo + f) / NN); };
  for (let j = 0; j < M; j++) { const v = ptAtS(s0 + j * L / M); out.push([v.x, v.y, v.z]); }
  // arc position (0..1 from the new origin) of every waypoint, for mood blending, set placement and stop placement
  const wu = W.map((w, i) => { const s = lens[i * D]; return (((s - s0) % L) + L) % L / L; });
  const stopU = stopIdx.map(i => wu[i]);
  const legs = stopU.map((u, i) => ((((stopU[(i + 1) % stopU.length] - u) % 1) + 1) % 1) * L);
  SOLVED = { pts: out, L, legs, wu, stopIdx, stopU, wpts: pts };
  return SOLVED;
}

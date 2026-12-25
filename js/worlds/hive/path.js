// Route and layout of the realistic "Inside a Beehive". SCALE: 1 unit = 8.7 mm (a worker bee is 1.5 units long, a cell 0.61 across).
// The hive front faces +Z: outer face of the front wall at z = 0, inside it at z = -2.2. Floor and landing board are the plane y = 0.
// Combs are upright sheets (planes of constant x). C0 stands at x = 0, C-1 at x = -11.9, C1 at x = 11.9. The rider goes in along
// corridor A (x = -5.95, towards -z), round the back end of C0, and out along corridor B (x = +5.95, towards +z).
import * as THREE from 'three';

export const MM = 1 / 8.7;                 // units per millimetre
export const HIVE = {
  X: 33, ZB: -78, H: 34, WT: 2.2,          // outer half width, outer back face, height of the box, wall thickness
  SLOT_X: 21, SLOT_H: 5.2,                 // entrance slot: half width and height (y from 0 to 5.2)
  LAND: 10.5, LAND_X: 24,                  // landing board: reaches to z = +10.5, half width
  PITCH: 11.9, CT: 2.9, GAP: 9,            // comb spacing centre to centre, comb thickness, free gap
  Z0: -7, Z1: -67, Y0: 3.4, Y1: 27.4,      // wax: front and back edge, bottom and top edge
  BAR: 1.0, TOP: 2.0, BOT: 0.9,            // thickness of end bars (outside Z0/Z1), top bars (above Y1), bottom bars (below Y0)
  CEIL: 31.6,                              // under side of the inner cover
  GROUND: -13                              // the meadow soil
};
export const CORR = 5.95;
const A = -CORR, B = CORR;
export const ROUTE = [
  // meadow, stop 1 (flower), down to the landing board, stop 2
  [-15, 15.2, 69.5], [-20.4, 14, 60.5], [-21.2, 12.6, 50], [-18.4, 9.8, 37], [-12.4, 6.6, 24.5], [-7.6, 4.1, 13.6], [-6.2, 2.9, 6], [A, 2.65, 1], [A, 2.65, -3], [A, 3.7, -6.5],
  // corridor A: stop 3 comb and wax builders, stop 4 dance, stop 5 brood
  [A, 5.8, -10], [A, 8.2, -14], [A, 10.6, -19], [A, 12.3, -24], [A, 13.2, -29], [A, 13.8, -34], [A, 14.3, -39], [-5.7, 14.6, -43.5], [-5.2, 14.7, -47], [-5.0, 14.7, -50], [-5.3, 14.7, -54], [-5.8, 14.8, -58.5], [A, 14.9, -63], [A, 15, -67],
  // round the back end of the middle comb
  [-5.1, 15.1, -70.1], [-2.9, 15.2, -72.1], [0, 15.2, -72.9], [2.9, 15.2, -72.1], [5.1, 15.2, -70.1], [B, 15.2, -67],
  // corridor B: stop 6 queen, stop 7 honey, and out
  [B, 15.2, -62], [B, 15.2, -56], [5.7, 15.2, -50], [5.35, 15.2, -45], [5.3, 15.2, -41], [5.5, 14.9, -36], [5.6, 14.5, -31.5], [5.4, 14.2, -28], [5.6, 13, -24], [5.9, 10.9, -20], [B, 8.1, -16.5], [B, 5.6, -13], [B, 3.9, -9.6], [B, 3.05, -6], [B, 2.8, -2], [6.1, 2.8, 3.4],
  // out over the meadow, stop 8, and round to the flower again
  [6.8, 4.1, 10], [8.6, 7, 18], [10.6, 10, 27], [11.8, 12.6, 37], [10.6, 14.6, 49], [6, 15.8, 60], [-1.5, 16.2, 68], [-8.5, 16, 71.6]
];
export function routePoints() { return ROUTE.map(p => p.slice()); }
// where each stop sits (nearest point of the loop)
export const MARKS = [[-20.4, 14, 60.5], [-6.8, 3.4, 9.8], [A, 6.4, -11], [A, 13.35, -30.2], [-5.0, 14.7, -49.2], [5.4, 15.05, -38.6], [5.4, 14.2, -28], [10.8, 10.3, 28]];
export const STOP_IDS = ['flower', 'entrance', 'comb', 'dance', 'brood', 'queen', 'honey', 'sunset'];
let CURVE = null; const N = 6000;
export function curve() { if (!CURVE) { CURVE = new THREE.CatmullRomCurve3(ROUTE.map(p => new THREE.Vector3(...p)), true, 'centripetal'); CURVE.arcLengthDivisions = 3000; } return CURVE; }
let PTS = null; export function dense() { if (!PTS) PTS = curve().getSpacedPoints(N); return PTS; }
export const stopU = MARKS.map(m => { let b = 0, bd = 1e18; const P = dense(); for (let i = 0; i < N; i++) { const p = P[i], d = (p.x - m[0]) ** 2 + (p.y - m[1]) ** 2 + (p.z - m[2]) ** 2; if (d < bd) { bd = d; b = i; } } return +(b / N).toFixed(5); });
// the rider's eye at each stop (exactly on the curve)
export const EYES = stopU.map(u => { const p = dense()[Math.round(u * N)]; return [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]; });
// distance from a point to the route
export function routeDist(x, y, z) { const P = dense(); let b = 1e18; for (let i = 0; i < N; i += 10) { const p = P[i], d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); }

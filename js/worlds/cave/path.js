// Route for "Inside a Crystal Cave". 1 unit = 1 meter, y = 0 is the forest floor. Points are the rider's eyes.
// Plan (x east, z south): a loop about 80 m in radius. The sinkhole is at (0, 62), the crack runs east from it, then the
// drip hall, the column hall, the curtain gallery, the river, the glowworm dome, the fossil gallery, the crystal chamber
// and the open shaft at (-62, 52), which rises back to the forest.
import * as THREE from 'three';

export const SHAFT = { x: -62, z: 52, r: 19 };
export const WATER = { drip: -30, river: -43, shaft: -44 };
const S = SHAFT, R = 9, q = R * Math.SQRT1_2;
export const ROUTE = [
  [-30, 2.7, 66], [-20, 2.9, 65], [-10, 0.6, 64], [-1, -3.4, 63], [8, -7.4, 61.5],
  [17, -10.6, 60], [26, -13.6, 59.5], [34, -17, 57], [42, -20.5, 53], [49, -24, 49.5],
  [57, -26.6, 45], [65, -27.6, 41], [73, -28.3, 35], [79, -29.2, 27.5],
  [83, -30, 20], [85, -30.5, 10], [83, -30.8, 0], [86, -31.2, -10], [85, -32.5, -21], [80, -33.8, -31],
  [74, -35, -41], [70, -35.8, -50], [65, -37, -59], [58, -39.3, -67],
  [49, -41, -73], [39, -41.2, -77.5], [28, -41.2, -80], [16, -41.2, -80.5], [5, -41.2, -79],
  [-6, -41.2, -76], [-17, -41.2, -74.5], [-28, -41.2, -75], [-38, -41.2, -73], [-47, -41.2, -68],
  [-54, -41.2, -61], [-59, -41.3, -53], [-62, -41, -44], [-64.5, -39.5, -35],
  [-67, -38, -25], [-71, -36.5, -14], [-74, -36, -3], [-73.5, -36.6, 8], [-71, -38.5, 18], [-70, -40.4, 28], [-71, -41.4, 38], [-71.6, -40.6, 46],
  [S.x - q, -36, S.z + q], [S.x, -31, S.z + R], [S.x + q, -26, S.z + q], [S.x + R, -21, S.z], [S.x + q, -16, S.z - q], [S.x, -11.2, S.z - R],
  [S.x - q, -6.6, S.z - q], [S.x - R, -2.4, S.z], [S.x - q, 1.2, S.z + q], [S.x + 1, 3.1, S.z + R + 1], [-50, 3.4, 65.4], [-40, 3.0, 66.6]
];
export const STOP_AT = [0, 7, 11, 16, 21, 26, 31, 35, 40, 50];   // route point of each stop
export const STOP_IDS = ['forest', 'crack', 'dripping', 'columns', 'curtains', 'river', 'glowworms', 'fossils', 'crystals', 'light'];
export const routePoints = () => ROUTE.map(p => p.slice());
let C = null, SP = null; const N = 6000;
export function curve() { if (!C) C = new THREE.CatmullRomCurve3(ROUTE.map(p => new THREE.Vector3(...p)), true, 'centripetal'); return C; }
export function routeU(i) { if (!SP) { curve().arcLengthDivisions = 4000; SP = curve().getSpacedPoints(N); } const p = ROUTE[i]; let b = 0, bd = 1e18;
  for (let k = 0; k < N; k++) { const s = SP[k], d = (s.x - p[0]) ** 2 + (s.y - p[1]) ** 2 + (s.z - p[2]) ** 2; if (d < bd) { bd = d; b = k; } } return b / N; }
export const stopU = () => STOP_AT.map((i, k) => k === 0 ? 0.034 : +routeU(i).toFixed(4));

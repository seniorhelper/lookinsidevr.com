// Route and ground of "Inside the Time of the Dinosaurs". Real scale: 1 unit = 1 m. +y up, x east, z south. Water level is y = 0.
export const SCALE = 1, WATER_Y = 0;
const S = Math.sin, C = Math.cos, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// river centre line: [x, z, half width]
export const RIVER = [[-420, -30, 34], [-240, -52, 32], [-120, -38, 30], [-50, -46, 24], [0, -49, 23], [50, -45, 21], [95, -34, 19], [135, -44, 19], [180, -66, 24], [270, -58, 30], [420, -96, 34]];
export const LAKE = { x: -36, z: 60, rx: 27, rz: 22 };           // quiet old river bend in the west
export function riverAt(x, z) { let best = 1e9, hw = 20, side = 1, along = 0; for (let i = 0; i < RIVER.length - 1; i++) { const a = RIVER[i], b = RIVER[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz) - (a[2] + (b[2] - a[2]) * t); if (d < best) { best = d; hw = a[2] + (b[2] - a[2]) * t; side = z > pz ? 1 : -1; along = px; } } return { edge: best + 2.4 * S(x * 0.07 + z * 0.03) + 1.1 * S(x * 0.19 - z * 0.11), hw, side, along }; }   // edge < 0 = in the river bed
export function lakeAt(x, z) { const a = Math.atan2(z - LAKE.z, x - LAKE.x); return (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) - 1) * 24 + 1.5 * S(a * 3 + 1) + 0.8 * S(a * 7); }
export function groundH(x, z) {
  const roll = 0.45 * S(x * 0.041 + 0.7) * C(z * 0.047 - 0.3) + 0.2 * S(x * 0.11 - z * 0.083) + 0.07 * S(x * 0.31 + z * 0.27 + 1.1);
  const r = riverAt(x, z), l = lakeAt(x, z), d = Math.hypot(x - 65, z - 30);
  let h = 1.75 + roll; h += 1.0 * S(cl((x - 100) / 60) * 3.1416) * ss(-4, 14, z) * ss(60, 30, z);                     // the dry rise with the nest
  h -= 0.95 * Math.exp(-(((x - 14) / 30) ** 2 + ((z + 20) / 9) ** 2));                                                    // the bank dips here, so the river shows at dawn
  const hill = ss(230, 640, d); h += hill * (15 + 11 * S(x * 0.0085 + 1.7) * C(z * 0.0102) + 5 * S(x * 0.021 - z * 0.018) + 2.4 * S(x * 0.05 + z * 0.043)) + ss(120, 260, d) * 0.9 * S(x * 0.03) * S(z * 0.027);   // low hills far away
  const bar = -0.95 + 1.35 * cl(0.5 + 0.55 * S(r.along * 0.052 + r.edge * 0.16) + 0.45 * S(r.along * 0.021 - r.edge * 0.31 + 2)) * ss(-3, -11, r.edge);       // gravel and sand bars braid the river
  h += (bar + 0.05 * roll - h) * ss(5.5, -4.5, r.edge); h -= 0.95 * Math.exp(-((x + 6) ** 2 / 110 + (z - 37) ** 2 / 170)); h += (-0.9 + 0.05 * roll - h) * ss(9, -7, l); return h;
}
// [x, z, y] y = eye height above the ground where 'g' is given, else a world height
export const ROUTE = [
  [0, 0, 2.2, 'g'], [11, -10, 2.2, 'g'], [25, -10, 2.2, 'g'], [38, -2, 2.1, 'g'], [50, 7, 2.2, 'g'], [64, 9, 2.2, 'g'], [78, 4, 2.2, 'g'], [89, -6, 2.2, 'g'], [103, -9, 2.2, 'g'],
  [116, -2, 2.2, 'g'], [126, 10, 2.2, 'g'], [134, 24, 2.2, 'g'], [138, 40, 2.2, 'g'], [134, 56, 5.2], [122, 68, 9.4], [107, 74, 12], [91, 77, 9.8], [77, 76, 5.6], [62, 73, 2.3, 'g'], [47, 73, 2.2, 'g'],
  [32, 72, 2.2, 'g'], [18, 66, 2.2, 'g'], [7, 54, 2.2, 'g'], [1, 40, 2.2, 'g'], [-3, 27, 2.2, 'g'], [-4, 13, 2.2, 'g']
];
export function routePoints() { return ROUTE.map(p => [p[0], p[3] === 'g' ? groundH(p[0], p[1]) + p[2] : p[2], p[1]]); }
export const STOP_AT = [0, 3, 5, 7, 10, 12, 15, 18, 20, 23];
export const STOP_IDS = ['dawn', 'ferns', 'stego', 'river', 'nest', 'giants', 'canopy', 'hunter', 'sky', 'tracks'];
// distance from the route, and the eye height there (keeps plants and animals out of the rider's way)
export const routeDense = (() => { const P = routePoints(), n = P.length, out = [];
  for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < 16; k++) { const t = k / 16, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  return out; })();
export function routeAt(x, z, y = null) { let best = 1e12, bi = 0; for (let i = 0; i < routeDense.length; i++) { const p = routeDense[i], d = (p[0] - x) ** 2 + (p[2] - z) ** 2 + (y === null ? 0 : (p[1] - y) ** 2); if (d < best) { best = d; bi = i; } } return { d: Math.sqrt(best), y: routeDense[bi][1], i: bi, p: routeDense[bi] }; }

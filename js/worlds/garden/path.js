// Route and ground of "Inside a Garden". Scale: 1 m in the world is 1 cm in the real garden, so the rider is a small bug
// about 1 cm tall, a mown grass blade is a 6 to 12 m tower and a daisy stands about 30 m high. +y is up, metres.
export const SCALE = 100;   // world metres per real metre
const S = Math.sin, C = Math.cos;
// ground: slow swells plus lumps; smoothed under the low part of the route so the soil never rises into the eyes
export function groundH(x, z) {
  return S(x * 0.05 + 0.7) * C(z * 0.043 - 0.3) * 0.7 + S(x * 0.13 - z * 0.09) * 0.22 + S(x * 0.31 + z * 0.27 + 1.1) * 0.09 - 0.35;
}
// [x, z, y] with y = height above the soil where 'g' is given, else a world height
export const ROUTE = [
  [0, 0, 1.35, 'g'], [9, -4, 1.4, 'g'], [20, -8, 2.7, 'g'], [32, -9, 2.7, 'g'], [44, -6, 1.75, 'g'], [56, 1, 1.65, 'g'], [66, 11, 1.8, 'g'],
  [73, 22, 5], [75, 34, 13], [71, 45, 19], [62, 53, 22.5], [50, 59, 24.5], [38, 62, 26], [25, 61, 27.5], [12, 56, 29], [-2, 49, 31],
  [-9, 40, 33], [-12, 30, 37], [-18, 20, 44], [-25, 10, 48], [-26, 1, 41], [-21, -7, 25], [-14, -9, 9.5], [-7, -5, 2.6, 'g']
];
export function routePoints() { return ROUTE.map(p => [p[0], p[3] === 'g' ? groundH(p[0], p[1]) + p[2] : p[2], p[1]]); }
export const STOP_AT = [0, 2, 4, 6, 8, 10, 12, 14, 16, 19];   // which route point each stop sits on
// distance on the ground plan from the route, and the eye height there (used to keep plants out of the rider's way)
const DENSE = (() => { const P = routePoints(), n = P.length, out = [];
  for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < 12; k++) { const t = k / 12, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  return out; })();
export const routeDense = DENSE;
export function routeAt(x, z, y = null) { let best = 1e9, bp = DENSE[0];
  for (const p of DENSE) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2 + (y === null ? 0 : (p[1] - y) ** 2); if (d < best) { best = d; bp = p; } }
  return { d: Math.sqrt(best), y: bp[1], p: bp }; }

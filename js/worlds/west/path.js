// Route and ground of "Inside the Old West". 1 unit = 1 m, +y up, x east, z south. Main Street runs along x; street dirt z -8.4..8.4,
// boardwalks (0.35 m high, 3.6 m deep) z 8.4..12 and -8.4..-12, building fronts at z = +12 (south side) and z = -12 (north side).
export const EYE = 1.75, WALK_Y = 0.35;
const S = Math.sin, C = Math.cos, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// bare earth. Flat in town, rolling plains outside, hills far away
export function groundH(x, z) {
  const dx = Math.max(Math.abs(x + 8) - 62, 0), dz = Math.max(Math.abs(z) - 30, 0), d = Math.hypot(dx, dz), out = ss(6, 70, d);
  let h = 0.05 * C(z * 0.187) * (1 - ss(8, 12, Math.abs(z))) - 0.03;                              // the street has a slight crown
  h += out * (0.55 * S(x * 0.031 + 0.8) * C(z * 0.037 - 0.4) + 0.3 * S(x * 0.071 - z * 0.053) + 0.12 * S(x * 0.19 + z * 0.23));
  const far = ss(170, 620, d); h += far * (13 + 10 * S(x * 0.0081 + 1.2) * C(z * 0.0097 + 0.5) + 5 * S(x * 0.019 - z * 0.016)); return h;
}
// raised floors: [x0, x1, z0, z1, height]. Boardwalks, shop floors, the depot platform
export const FLOORS = [
  [-44, -9.5, 8.4, 12, 0.35], [8, 22.6, 8.4, 12, 0.35],                    // south boardwalks
  [-14, 1, -12, -8.4, 0.35], [8, 42, -12, -8.4, 0.35],                     // north boardwalks
  [8, 22, 12, 27, 0.35], [8, 22, -27, -12, 0.35],                          // general store, saloon
  [43.6, 55.4, 4.6, 24, 0.35]                                             // depot and platform
];
export function floorH(x, z) { for (const f of FLOORS) if (x >= f[0] && x <= f[1] && z >= f[2] && z <= f[3]) return f[4]; return groundH(x, z); }
// [x, z, floor height under the rider]
export const ROUTE = [
  [-66, 3.9, 0], [-57, 3.2, 0], [-47, 3.0, 0], [-37, 2.6, 0], [-29.5, -0.6, 0], [-22.5, -4.0, 0], [-14.6, 0.6, 0], [-9.4, 5.4, 0], [-5.0, 9.3, 0], [0.8, 7.2, 0], [8.6, 4.6, 0.05],
  [13.1, 7.0, 0.28], [14.2, 11.8, 0.35], [14.0, 16.0, 0.35], [14.3, 19.8, 0.35], [17.2, 21.9, 0.35], [21.9, 21.6, 0.33], [28, 20.4, 0.05], [33.4, 15.2, 0], [37.2, 9.6, 0], [42.4, 3.3, 0.0], [47.5, 4.5, 0.35], [49.6, 0.9, 0.05], [47.0, -3.0, 0],
  [41.4, -3.6, 0], [32.6, -1.2, 0], [23.6, 0.0, 0], [17.4, -4.2, 0.08], [15.2, -9.6, 0.33], [15.5, -13.0, 0.35], [17.1, -16.3, 0.35], [15.2, -20.0, 0.35], [12.0, -21.6, 0.35], [8.0, -21.6, 0.33], [4.8, -19.4, 0.05], [4.1, -14.8, 0.08],
  [2.3, -11.1, 0.26], [-3.2, -10.2, 0.35], [-9.0, -10.2, 0.35], [-14.3, -10.25, 0.3], [-18.0, -6.6, 0], [-24.6, -2.4, 0], [-33, -4.4, 0], [-40.4, -8.4, 0], [-46.6, -11.4, 0], [-53, -10.0, 0], [-62, -7.4, 0], [-71, -6.0, 0], [-78.6, -5.9, 0], [-80.4, 0.4, 0], [-80.6, 5.8, 0], [-77.0, 10.2, 0], [-71.6, 8.4, 0]
];
export function routePoints() { return ROUTE.map(p => [p[0], Math.max(p[2], p[2] === 0 ? groundH(p[0], p[1]) : p[2]) + EYE, p[1]]); }
export const STOP_IDS = ['edge', 'street', 'livery', 'smith', 'store', 'depot', 'saloon', 'boardwalk', 'pen', 'camp'];
export const STOP_AT = [0, 3, 5, 8, 14, 21, 30, 37, 44, 48];
// dense polyline of the closed ride line (same spline as the engine) and distance to it
export const routeDense = (() => { const P = routePoints(), n = P.length, out = [];
  for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < 16; k++) { const t = k / 16, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  return out; })();
const CUM = (() => { const o = [0]; for (let i = 1; i <= routeDense.length; i++) { const a = routeDense[i - 1], b = routeDense[i % routeDense.length]; o.push(o[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } return o; })();
export const ROUTE_LEN = CUM[CUM.length - 1];
export const uAtNode = k => CUM[(k % ROUTE.length) * 16] / ROUTE_LEN;      // 0..1 along the ride for a control point
export const STOP_U = STOP_AT.map(uAtNode);
export function routeAt(x, z) { let best = 1e12, bi = 0; for (let i = 0; i < routeDense.length; i++) { const p = routeDense[i], d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < best) { best = d; bi = i; } } return { d: Math.sqrt(best), i: bi, u: CUM[bi] / ROUTE_LEN, p: routeDense[bi] }; }

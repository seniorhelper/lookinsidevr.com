// Route and seabed of the realistic reef. 1 unit = 1 metre. +x east, +z south, +y up, the sea surface is y = 0.
// Same story and the same 278 m loop as the first ocean ride (60-second lap = 278/60 = 4.6 m/s = 9 knots), new terrain:
// the rider follows a sand-floored channel through the reef, coral rising on both sides, then the wall, blue water, sand.
export const SURFACE_Y = 0;
const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function wallX(z) { return 98 + 3 * Math.sin(z * 0.07 + 1) + 1.5 * Math.sin(z * 0.19 + 0.3) + 6.5 * Math.exp(-(((z - 38) / 8) ** 2)); }   // a buttress stands out beside the open-water stop
export function sandK(x, z) { return ss(36, 50, z + 9 * (noise(x * 0.12 + 3, z * 0.12) - 0.5)) * (1 - ss(96, 99, x)); }

export const ROUTE = [
  [3, -2.6, -1.5, 'descent'], [9, -3.1, -4.2], [15, -3.8, -6],
  [24, -3.7, -6.5, 'crest'], [32, -4.7, -5.5],
  [41, -6.4, -3.2, 'anemone'], [49, -7.2, -1],
  [57, -7.9, 1.5, 'cleaning'], [64, -8.6, 2],
  [71, -9.1, 0.5, 'parrotfish'], [78, -9.4, -1.5],
  [86, -9.6, -1, 'octopus'], [93, -10.2, 3], [99.5, -10.2, 8], [104, -13.5, 13.5],
  [101.7, -17.0, 21, 'wall'], [103.6, -17.4, 28.5],
  [109.5, -16.6, 35, 'blue'], [108.5, -15.2, 42], [102.5, -13.4, 48.5],
  [96, -12.0, 53], [86, -11.8, 55.5, 'sand'], [76, -10.9, 56], [64, -9.2, 54],
  [50, -6.8, 50], [39, -5.0, 46, 'ascent'], [27, -4.2, 38], [17, -3.4, 26], [9, -2.8, 12.5]
];
export const STOP_NAMES = ['descent', 'crest', 'anemone', 'cleaning', 'parrotfish', 'octopus', 'wall', 'blue', 'sand', 'ascent'];
export function routePoints() { return ROUTE.map(p => [p[0], p[1], p[2]]); }

/* ---- smooth value noise (deterministic) ---- */
const h2 = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; }
export const fbm = (x, z) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1 - 3) * 0.3 + noise(x * 4.3 - 11, z * 4.3 + 5) * 0.15;

/* ---- the route as dense samples (uniform Catmull-Rom is close enough to the engine's curve for the terrain) ---- */
const SX = [], SY = [], SZ = []; const NP = ROUTE.length, SUB = 14;
for (let i = 0; i < NP; i++) { const a = ROUTE[(i + NP - 1) % NP], b = ROUTE[i], c = ROUTE[(i + 1) % NP], d = ROUTE[(i + 2) % NP];
  for (let k = 0; k < SUB; k++) { const t = k / SUB, g = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); SX.push(g(0)); SY.push(g(1)); SZ.push(g(2)); } }
const NS = SX.length, near = { d: 0, side: 1, y: 0, k: 0 };
// candidates for the nearest sample, cached per 6 m cell
const cells = new Map(), CS = 6;
function cand(x, z) { const i = Math.floor(x / CS), j = Math.floor(z / CS), k = i * 4096 + j; let c = cells.get(k); if (c) return c;
  const cx = (i + 0.5) * CS, cz = (j + 0.5) * CS, D = new Float32Array(NS); let m = 1e9; for (let q = 0; q < NS; q++) { D[q] = Math.hypot(SX[q] - cx, SZ[q] - cz); if (D[q] < m) m = D[q]; }
  c = []; for (let q = 0; q < NS; q++) if (D[q] <= m + CS * 1.42) c.push(q); cells.set(k, c); return c; }
// nearest route point: d = horizontal distance, side = +1 on the rider's right, y = eye height there, k = 0..NP along the route
export function routeAt(x, z) { let b = 1e9, j = 0; const C = cand(x, z); for (let n = 0; n < C.length; n++) { const i = C[n], q = (SX[i] - x) ** 2 + (SZ[i] - z) ** 2; if (q < b) { b = q; j = i; } }
  const n = (j + 1) % NS, p = (j + NS - 1) % NS, tx = SX[n] - SX[p], tz = SZ[n] - SZ[p]; near.d = Math.sqrt(b); near.side = (-(x - SX[j]) * tz + (z - SZ[j]) * tx) > 0 ? 1 : -1; near.y = SY[j]; near.k = j / SUB; return near; }

// seabed height. It is a height field; ledges and overhangs are scanned rocks set on top of it.
export function floorY(x, z) {
  const base = -5.6 - 6.0 * ss(-6, 92, x), s = sandK(x, z), r = routeAt(x, z), d = r.d, k = r.k;
  const onReef = ss(0.6, 2.6, k) * (1 - ss(12.2, 13.4, k)), away = ss(9, 20, d);
  // coral shoulders beside the channel: higher on the rider's left, broken by gullies; right side opens to the view
  const gully = ss(0.30, 0.52, fbm(x * 0.13 + 3, z * 0.16)), lump = fbm(x * 0.42, z * 0.42);
  const top = (r.side < 0 ? 0.35 + 1.5 * gully : -1.15 + 1.35 * gully) + (lump - 0.5) * 1.5;
  let ch = r.y - 2.05 + 0.25 * lump + ss(1.5, r.side < 0 ? 5.2 : 6.6, d) * (2.05 + top) * (0.35 + 0.65 * gully);
  const far = base + 1.6 * fbm(x * 0.12, z * 0.12) + 2.2 * ss(0.5, 0.75, noise(x * 0.09 + 9, z * 0.09)) + (lump - 0.5) * 1.2;
  let y = far * (1 - onReef * (1 - away)) + ch * onReef * (1 - away);
  y += (1 - s) * ss(1.2, 2.8, d) * ((0.5 - Math.abs(noise(x * 0.83 + 3, z * 0.83) - 0.5) * 2) * 0.75 + (noise(x * 1.5, z * 1.5 + 8) - 0.5) * 0.5);     // knobs and cracks
  if (y > -1.7) y = -1.7 - 0.55 * (1 - Math.exp(-(y + 1.7) * 1.5)) * lump * 1.6;
  y = y * (1 - s) + (-14 + 0.18 * Math.sin(x * 0.09) * Math.cos(z * 0.13) + 0.35 * (fbm(x * 0.1, z * 0.1) - 0.5)) * s;
  const e = x - wallX(z) + (fbm(x * 0.42 + 40, z * 0.42) - 0.5) * 4.5;                      // the lip is broken by chutes and buttresses
  if (e > -2) y -= 70 * Math.pow(ss(-2, 7, e), 1.2);
  return Math.min(y, r.y - 1.45 + 1.9 * Math.max(0, d - 0.9));          // always room under and beside the rider
}

// true 3D distance from a point to the rider's eye path
export function eyeDist(x, y, z) { let b = 1e9; const C = cand(x, z), r = 8; for (let n = 0; n < C.length; n++) { const i = C[n], q = (SX[i] - x) ** 2 + (SY[i] - y) ** 2 + (SZ[i] - z) ** 2; if (q < b) b = q; } void r; return Math.sqrt(b); }

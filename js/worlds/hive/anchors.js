// Shared layout of the realistic hive: what stands where. Used by the scenery and by the bees. Pure numbers, no rendering.
// COMB FACES are flat planes. A point on a face is (x, y) in units: x along uAxis, y along vAxis (always straight up), measured from
// `origin` (lower left corner as seen by the rider). uAxis x vAxis = normal (points at the rider). Cells are sunk below the plane.
import { HIVE, CORR, EYES, stopU, MARKS, ROUTE } from './path.js';
export { HIVE, CORR, EYES, stopU };
const H = HIVE, HT = H.CT / 2, W = H.Z0 - H.Z1, HH = H.Y1 - H.Y0;
export const CELL = { pitch: 0.61, row: 0.61 * Math.sqrt(3) / 2, depth: 1.27, tilt: 13 * Math.PI / 180, r: 0.305 };   // flat to flat = pitch, rows lie level, points up and down
const F = (id, x, n, z0, us, sheet, corridor) => ({ id, origin: [x, H.Y0, z0], uAxis: [0, 0, us], vAxis: [0, 1, 0], normal: [n, 0, 0], width: W, height: HH, sheet, corridor, u: corridor === 'A' ? [stopU[1], stopU[4] + 0.12] : [stopU[5] - 0.12, stopU[7]] });
// A_R: right side of the way in (stops 3, 4, 5). A_L: left side. B_R: right side of the way out (stops 6, 7). B_L: left side.
export const COMBS = [F('A_R', -HT, -1, H.Z1, 1, 0, 'A'), F('A_L', -H.PITCH + HT, 1, H.Z0, -1, -1, 'A'), F('B_R', HT, 1, H.Z0, -1, 0, 'B'), F('B_L', H.PITCH - HT, -1, H.Z1, 1, 1, 'B')];
export const COMB = Object.fromEntries(COMBS.map(c => [c.id, c]));
const get = c => (typeof c === 'string' ? COMB[c] : c);
export function toWorld(comb, x, y, h, out = [0, 0, 0]) { const c = get(comb); out[0] = c.origin[0] + c.normal[0] * h; out[1] = c.origin[1] + y; out[2] = c.origin[2] + c.uAxis[2] * x; return out; }
export function toFace(comb, p) { const c = get(comb); return [(p[2] - c.origin[2]) * c.uAxis[2], p[1] - c.origin[1], (p[0] - c.origin[0]) * c.normal[0]]; }

/* ---------- shape of the wax ---------- */
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, k = 0) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (hash(ix, iy, k) * (1 - u) + hash(ix + 1, iy, k) * u) * (1 - v) + (hash(ix, iy + 1, k) * (1 - u) + hash(ix + 1, iy + 1, k) * u) * v; };
// The middle comb (sheet 0) is still being built at its lower front corner: lobes of new wax end in the open there and the wax
// builders hang below them. lower(z) = world height where the wax ends.
export function lowerEdge(sheet, z) {
  const base = H.Y0 + 0.25 + 0.35 * noise(z * 0.33, 3 + sheet) + (noise(z * 0.11, 9 + sheet) > 0.72 ? 0.9 : 0); if (sheet !== 0) return base;
  const k = ss(-26.5, -20, z) * 1; if (k <= 0) return base; const lobe = Math.abs(Math.sin((z + 8.6) / 9.4 * Math.PI)); return base + k * (6.6 - 2.5 * lobe * lobe + 1.4 * ss(-10, -7, z)); }
// signed distance (roughly) from the edge of the wax, > 0 inside
export function edgeDist(sheet, z, y) { return Math.min(z - H.Z1 - 0.12, H.Z0 - 0.12 - z, H.Y1 - 0.1 - y, (y - lowerEdge(sheet, z)) * 0.93); }
// half thickness of the comb: thin and lens shaped where it is being built, full everywhere else
export function halfThick(sheet, z, y) { if (sheet !== 0 || z < -26) return HT; const d = (y - lowerEdge(0, z)) * 0.93; return 0.32 + (HT - 0.32) * ss(-0.4, 3.0, d); }
// true where a bee can stand on the flat face (x, y in face coordinates, m = margin)
export function onComb(comb, x, y, m = 0.9) { const c = get(comb), p = toWorld(c, x, y, 0); return edgeDist(c.sheet, p[2], p[1]) > m && (c.sheet !== 0 || HT - halfThick(0, p[2], p[1]) < 0.02); }

/* ---------- cells ---------- */
export const COLS = 97, ROWS = Math.floor((HH - 0.35) / CELL.row);
export const KINDS = ['empty', 'egg', 'larva', 'capped', 'pollen', 'honey', 'honeycap', 'none'];
export const PAD = (W - 96 * CELL.pitch) / 2;                                  // the two faces of one comb share one lattice
const warpX = (x, y, k) => 0.055 * Math.sin(x * 0.9 + y * 0.35 + k) + 0.04 * Math.sin(y * 1.3 - x * 0.4 + k * 2), warpY = (x, y, k) => 0.05 * Math.sin(x * 0.55 - y * 0.8 + k * 3) + 0.035 * Math.sin(x * 1.25 + y * 0.6 + k);
const SK = { A_R: 1, A_L: 2, B_R: 1, B_L: 4 };
// soft unevenness of the lattice, a function of world z and height so both faces of a comb agree. (x0, y0) = exact lattice point on a face.
export function warp(comb, x0, y0, out = [0, 0]) { const c = get(comb), us = c.uAxis[2], z = c.origin[2] + us * x0 - H.Z1, k = SK[c.id]; out[0] = x0 + us * warpX(z, y0, k); out[1] = y0 + warpY(z, y0, k); return out; }
const _w = [0, 0];
const FK = { A_R: 1, A_L: 2, B_R: 3, B_L: 4 };
// brood nest: [z, y, half length, half height]
const NEST = { A_R: [-52, 14.2, 13.5, 8.6], A_L: [-44, 14, 17, 8.8], B_R: [-46, 14.4, 14.5, 8.4], B_L: [-47, 13.6, 17, 8.4] };
function kindAt(c, x, y, i, j) {
  const k = FK[c.id], z = c.origin[2] + c.uAxis[2] * x, Y = c.origin[1] + y, r = hash(i, j, k), n = noise(z * 0.45, Y * 0.45, k) - 0.5, n2 = noise(z * 0.17, Y * 0.2, k + 5) - 0.5, d = edgeDist(c.sheet, z, Y);
  if (d < 0.18) return 'none'; if (c.sheet === 0 && z > -26 && HT - halfThick(0, z, Y) > 0.03) return 'empty';
  const N = NEST[c.id], e = ((z - N[0]) / N[2]) ** 2 + ((Y - N[1]) / N[3]) ** 2 + n * 0.22;
  // hero patches: exactly what each stop talks about
  if (c.id === 'A_R') { const E5 = EYES[4], dz = z - E5[2], dy = Y - (E5[1] - 0.85);                       // stop 5: larvae straight ahead, eggs to the right, caps around
    if (Math.abs(dy) < 2.3 + n && dz > -3.4 + n && dz < 3.6 - n) { if (r < 0.03) return 'empty'; if (dz > 1.15 + n * 0.8) return 'egg'; return 'larva'; }
    if (z > -40 && z < -26.5) { if (Y > 21.5 + n * 3) return Y > 23.4 + n * 3 ? 'honeycap' : 'honey'; return r < 0.05 ? 'pollen' : r < 0.12 ? 'honey' : 'empty'; }   // stop 4: the dance floor, empty comb
    if (z >= -26.5) { const p = noise(z * 0.7, Y * 0.7, 11); if (Y > 20.5 + n * 4) return Y > 23 + n * 3 ? 'honeycap' : 'honey'; if (Y < 17 + 3 * n && p > 0.3) return r < 0.12 ? 'empty' : 'pollen'; return r < 0.2 ? 'pollen' : r < 0.32 ? 'honey' : 'empty'; } }
  if (c.id === 'A_L' && z > -24) { if (Y > 19 + n * 4) return Y > 21.5 + n * 4 ? 'honeycap' : 'honey'; return noise(z * 0.6, Y * 0.6, 17) > 0.45 ? (r < 0.2 ? 'empty' : 'pollen') : r < 0.3 ? 'honey' : 'empty'; }
  if (c.id === 'B_R') { if (Math.hypot(z + 38.6, Y - 14.5) < 3.4 + n * 2) return r < 0.5 ? 'egg' : 'empty';                             // stop 6: the queen is laying here
    if (z > -32.5 + n * 3) { const Yh = EYES[6][1], a = noise(z * 0.42 + 3, Y * 0.42, 23) + (Y - Yh) * 0.05 - (z + 24) * 0.02; if (Y > 9 + n * 3) return a > 0.6 ? 'honeycap' : r < 0.04 ? 'empty' : 'honey'; return r < 0.4 ? 'honey' : r < 0.6 ? 'pollen' : 'empty'; } }
  if (c.id === 'B_L' && z > -29 + n * 4) return noise(z * 0.35, Y * 0.35, 29) + (Y - 14) * 0.03 > 0.45 ? 'honeycap' : r < 0.06 ? 'empty' : 'honey';
  if (e < 1) { const q = noise(z * 0.16 + 7, Y * 0.2, k + 31) + (r - 0.5) * 0.06; if (r < 0.05) return 'empty'; return q < 0.3 ? 'larva' : q < 0.4 ? 'egg' : 'capped'; }
  if (e < 1.42) return r < 0.62 ? 'pollen' : r < 0.75 ? 'honey' : 'empty';
  if (Y > 18 + n2 * 6 || Math.abs(z - N[0]) > N[2] * 1.18) return Y > 20.5 + n * 5 ? 'honeycap' : r < 0.1 ? 'empty' : 'honey';
  return r < 0.35 ? 'pollen' : r < 0.6 ? 'honey' : 'empty';
}
// Cell (i, j) of a face: i = 0..COLS-1 along uAxis, j = 0..ROWS-1 upwards. Fills `out` { x, y, kind, age, floor, i, j }.
// (x, y) = centre of the mouth on the face plane. floor = height of the cell bottom or of its filling (negative = sunk below the plane).
// The cell axis runs down and away from the mouth: a point at depth d (d > 0) sits at y - d * tan(CELL.tilt).
export function cellAt(comb, i, j, out = {}) {
  const c = get(comb), k = FK[c.id], x0 = PAD + i * CELL.pitch + (j & 1 ? CELL.pitch / 2 : 0), y0 = 0.36 + j * CELL.row; warp(c, x0, y0, _w);
  out.i = i; out.j = j; out.x = _w[0]; out.y = _w[1]; out.age = hash(i + 3, j + 5, k); out.world = null;
  out.kind = i < 0 || j < 0 || i >= COLS || j >= ROWS ? 'none' : kindAt(c, out.x, out.y, i, j);
  out.floor = out.kind === 'capped' ? 0 : out.kind === 'honeycap' ? 0 : out.kind === 'honey' ? -(0.1 + 0.22 * out.age * out.age) : out.kind === 'pollen' ? -(0.12 + 0.30 * out.age * out.age) : -CELL.depth;
  return out;
}
// which cell is under a face point: writes i, j
export function cellIndex(comb, x, y, out = {}) { const c = get(comb); let best = 1e9; const jj = Math.round((y - 0.36) / CELL.row);
  for (let j = jj - 1; j <= jj + 1; j++) { const o = j & 1 ? CELL.pitch / 2 : 0, ii = Math.round((x - PAD - o) / CELL.pitch); for (let i = ii - 1; i <= ii + 1; i++) { warp(c, PAD + i * CELL.pitch + o, 0.36 + j * CELL.row, _w); const d = (_w[0] - x) ** 2 + (_w[1] - y) ** 2; if (d < best) { best = d; out.i = i; out.j = j; } } } return out; }
// height of the surface a foot rests on (rims and honey caps: about 0; brood caps are domed). Feet bridge open cells rim to rim.
export const DOME = 0.085, HCAP = 0.02; const _c = {}, _q = {};
export function heightAt(comb, x, y) { cellIndex(comb, x, y, _q); cellAt(comb, _q.i, _q.j, _c); const d2 = ((x - _c.x) ** 2 + (y - _c.y) ** 2) / (0.29 * 0.29); return _c.kind === 'capped' ? DOME * Math.max(0, 1 - d2) : _c.kind === 'honeycap' ? HCAP * Math.max(0, 1 - d2) : 0; }
// how old and brown the wax is: 0 = brand new, 1 = dark brood comb
export function waxAge(comb, x, y) { const c = get(comb), z = c.origin[2] + c.uAxis[2] * x, Y = c.origin[1] + y, N = NEST[c.id]; let a = 0.3 + 0.75 * ss(2.0, 0.6, ((z - N[0]) / N[2]) ** 2 + ((Y - N[1]) / N[3]) ** 2); if (c.id === 'A_R') a = Math.max(a, 0.7 * ss(9.5, 5, Math.abs(z + 32)) * ss(24, 20, Y)); a -= 0.2 * ss(17, 24, Y); if (c.sheet === 0) a *= 1 - 0.9 * ss(6.5, 1.2, Y - lowerEdge(0, z)) * ss(-26, -20, z); if (z > -26 && c.sheet === 0 && c.id === 'A_R') a *= 0.8; if (c.id !== 'A_R') a = Math.max(a, 0.36); return cl(a + 0.18 * (noise(z * 0.3, Y * 0.3, 41) - 0.5)); }

/* ---------- stops: eye = rider's eye, pos = the subject, look = unit direction, dist, r = radius of the scene ---------- */
const mk = (i, pos, r, extra = {}) => { const eye = EYES[i], d = pos.map((v, k) => v - eye[k]), L = Math.hypot(...d); return { eye, pos, look: d.map(v => v / L), dist: L, r, ...extra }; };
const on = (comb, z, y, h = 0) => { const c = COMB[comb], x = (z - c.origin[2]) * c.uAxis[2]; return { comb, x, y: y - c.origin[1], world: toWorld(c, x, y - c.origin[1], h) }; };
const S = { dance: on('A_R', -30.2, 12.2), brood: on('A_R', EYES[4][2] + 0.1, EYES[4][1] - 0.85), queen: on('B_R', -38.6, 14.6), honey: on('B_R', -24.2, 13.8) };
// hanging chain of wax builders: from the lower edge of the new wax (top points) down to `low`; it hangs in the plane x = 0
export const CHAIN = { x: 0, z0: -18.6, z1: -13.4, top: z => lowerEdge(0, z) + 0.1, low: 4.6 };
export const FLOWER = { c: [-16.5, 12.55, 57.6], n: [-0.2, 0.95, 0.24], disc: 0.86, dome: 0.55, r: 2.6 };   // hero flower: centre of the disc base, axis, disc radius, dome height above c along n, petal radius
export const ANCHORS = {
  flower: mk(0, [FLOWER.c[0], FLOWER.c[1] + 0.45, FLOWER.c[2]], 2.6),
  entrance: mk(1, [-3.4, 0.6, 5.6], 4),
  comb: mk(2, [-0.7, 7.6, -15.6], 3.2, { chain: CHAIN }),
  dance: mk(3, S.dance.world, 2.6, { on: S.dance }),
  brood: mk(4, S.brood.world, 2.2, { on: S.brood }),
  queen: mk(5, S.queen.world, 2.4, { on: S.queen }),
  honey: mk(6, S.honey.world, 2.4, { on: S.honey }),
  sunset: mk(7, [15.0, 9.9, 32.6], 5)
};
// landing board and hive floor: one flat plane y = 0. Face coordinates: x to the right as seen by the arriving rider, y away from the rider (into the hive)
export const BOARD = { id: 'BOARD', origin: [-HIVE.LAND_X, 0, HIVE.LAND], uAxis: [1, 0, 0], vAxis: [0, 0, -1], normal: [0, 1, 0], width: HIVE.LAND_X * 2, height: HIVE.LAND, slot: { x0: HIVE.LAND_X - HIVE.SLOT_X, x1: HIVE.LAND_X + HIVE.SLOT_X, y: HIVE.LAND, h: HIVE.SLOT_H }, floorDepth: 5 };   // the slot begins at y = 10.5; bees may walk 5 units on inside
// one low golden sun, in front of the hive and to the right: it shines into the entrance slot
export const LIGHT = { sunDir: [0.60, 0.40, 0.69], sunColor: [1.0, 0.84, 0.60], sunIntensity: 3.6, sky: [0.60, 0.72, 0.92], ground: [0.34, 0.28, 0.16], hemi: 0.95, inKey: [1.0, 0.72, 0.40], inDir: [0.12, 0.72, 0.68] };
// other flower heads near the route where foragers may work: centre, normal, disc radius
export const FLOWERS = [FLOWER, { c: [15.0, 9.4, 32.6], n: [-0.25, 0.94, -0.22], disc: 0.86, dome: 0.55, r: 2.6 }, { c: [-26.5, 11.2, 45.5], n: [0.2, 0.95, 0.2], disc: 0.79, dome: 0.51, r: 2.4 }, { c: [-23.4, 10.4, 34.0], n: [0.25, 0.94, 0.2], disc: 0.76, dome: 0.49, r: 2.3 }, { c: [18.6, 11.6, 43.5], n: [-0.2, 0.95, -0.2], disc: 0.79, dome: 0.51, r: 2.4 }];
// height of the yellow disc above c, along n, at distance q from the axis (measured on the flower model)
export const discH = (fl, q) => fl.r * (0.212 - 0.85 * (q / fl.r) ** 2);
void CORR; void MARKS; void ROUTE;

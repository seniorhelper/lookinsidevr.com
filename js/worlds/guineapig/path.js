// Route and layout of "Inside a Guinea Pig Home". Scale: 1 m in the world is 4 cm in real life (25 times bigger). The rider
// is mouse-size: eyes about 6 cm off the floor. Home (the playpen in a kitchen corner) is at x > 8, the wild grassland at
// x < -12; two hay tunnels with a bend join them, and the two places are never drawn together.
import * as THREE from 'three';
export const EYE = 1.5, TUBE_R = 3.3, PEN = { x: 50, z: 0, r: 24.5, h: 14.5 };
// [x, z] control points, a closed loop. The ride starts at the first one.
export const ROUTE = [
  [55, -7], [61, -5.4], [65, -1.2], [65.6, 3.4], [62.4, 8.8], [56, 11.6], [49, 12.2], [43, 12], [35, 12], [27, 12],
  [21, 12], [14, 12], [6.5, 12.6], [2, 16.6], [1.2, 23], [-1.2, 30], [-6, 33.4], [-14, 34],
  [-23, 31.4], [-33, 26.8], [-44, 27.6], [-55, 32.6], [-66, 33.6], [-76, 28.4], [-81.6, 18], [-80, 6], [-73, -4], [-70, -15], [-65.4, -26], [-55, -32.4], [-44, -31], [-32, -27.6], [-22, -28.6],
  [-14, -30], [-6, -29.4], [-1.2, -26], [1.2, -19.5], [2, -13.6], [6.5, -10.2], [14, -9.4], [22, -9.2], [30, -9.4], [37, -9.2], [46, -8.2]
];
export const T1 = [10, 17], T2 = [33, 40], SWAP = [13.6, 36];   // route points: tunnel spans and the middle of each bend, where the places change over
export const STOP_AT = [0, 3, 5, 7, 19, 22, 25, 27, 30, 42];
const N = 2400, S = Math.sin, C = Math.cos, cl = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const flat = new THREE.CatmullRomCurve3(ROUTE.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
export const LINE = (() => { const o = []; for (let i = 0; i < N; i++) { const p = flat.getPoint(i / N); o.push([p.x, p.z]); } return o; })();
// distance from the route on the ground plan, looked up in a grid (1 m cells, bilinear)
const GX = -170, GZ = -110, GW = 262, GH = 222, G = new Float32Array(GW * GH);
{ for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = GX + i, z = GZ + j; let b = 1e9; for (let k = 0; k < N; k += 6) { const p = LINE[k], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) b = d; } G[j * GW + i] = Math.sqrt(b); } }
export function routeD(x, z) { const u = x - GX, v = z - GZ; if (u < 0 || v < 0 || u >= GW - 1 || v >= GH - 1) return 99; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GW + i; return (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + GW] * (1 - a) + G[k + GW + 1] * a) * b; }
// wild ground: soft swells, the runway pressed a little into them, a bank behind the old roots
export const BANK = { x: -89.5, z: -7.5, yaw: 0.95 };
export function groundH(x, z) {
  if (x > -8) return 0; const k = ss(-9, -24, x), d = routeD(x, z), far = ss(4, 26, d);
  const swell = S(x * 0.05 + 1.1) * C(z * 0.047 - 0.5) * 0.9 + S(x * 0.11 + z * 0.08) * 0.28, edge = 0.34 * ss(1.0, 3.2, d) + 0.10 * S(x * 0.9) * S(z * 0.8 + 1) * ss(0.8, 2.5, d), hill = 2.6 * far * (0.5 + 0.5 * S(x * 0.031 - 0.4) * C(z * 0.037 + 1.2));
  const b = Math.hypot((x - BANK.x + 5) / 11, (z - BANK.z + 4) / 9); return k * (swell * 0.7 + edge + hill + 4.6 * ss(1.15, 0.35, b));
}
export function routePoints() { return ROUTE.map((p, i) => [p[0], (p[0] < -12 ? groundH(p[0], p[1]) : 0) + EYE, p[1]]); }
let CURVE = null; const curve = () => { if (!CURVE) { CURVE = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'centripetal'); CURVE.arcLengthDivisions = 2000; } return CURVE; };
export const ptU = (() => { const c = curve(), L = c.getLengths(2000), n = ROUTE.length; return i => L[Math.round(i / n * 2000)] / L[2000]; })();
export const LEN = curve().getLength();
export function posAt(u, o) { return curve().getPointAt(((u % 1) + 1) % 1, o); }
export function tanAt(u, o) { return curve().getTangentAt(((u % 1) + 1) % 1, o); }
export const stopU = () => STOP_AT.map(i => +ptU(i).toFixed(5));
// where Fluffles stands for the rider at each stop: metres ahead along the route, metres to the right of it, which way he faces
// (0 = away from the rider; positive = turned to the rider's right) and what he does there. At stop 2 he peeks out of his carrier.
// a pose given as a place in the world and a heading, turned into the same terms (stop = route point of the rider)
function stand(stop, x, z, yaw) { const s0 = ptU(stop) * LEN, q = new THREE.Vector3(), t = new THREE.Vector3(); let b = 1e9, o = null; for (let a = 0; a < 14; a += 0.05) { posAt(s0 / LEN + a / LEN, q); tanAt(s0 / LEN + a / LEN, t); const l = Math.hypot(t.x, t.z), tx = t.x / l, tz = t.z / l, dx = x - q.x, dz = z - q.z, al = Math.abs(dx * tx + dz * tz); if (al < b) { b = al; let y = Math.atan2(tx, tz) - yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); o = { a, r: -dx * tz + dz * tx, y: y < 0 ? y : y }; } } return o; }
export const POSES = [
  { a: 6.0, r: -0.9, y: -2.32, act: 'greet' }, { ...stand(3, 67.5, 12.4, Math.PI), act: 'rest' }, { a: 6.4, r: 2.3, y: -2.32, act: 'munch' }, { a: 6.4, r: 2.1, y: -2.32, act: 'munch' }, { a: 6.0, r: -1.3, y: 2.32, act: 'sniff' },
  { a: 6.2, r: 2.2, y: -2.32, act: 'sniff' }, { a: 6.4, r: 2.2, y: -2.32, act: 'sniff' }, { a: 6.4, r: 2.2, y: -2.32, act: 'freeze' }, { a: 6.4, r: -1.4, y: 2.32, act: 'munch' }, { a: 6.4, r: 2.2, y: -2.32, act: 'hop' }
];
// between stops he waits for the rider at places about 16 m apart, turned back to look, then trots on to the next one.
// MARKS: rider distance s (metres) at which he stands `a` metres ahead in the pose given
export const MARKS = (() => { const o = [], S0 = STOP_AT.map(i => ptU(i) * LEN), n = S0.length, tun = [[ptU(T1[0]) * LEN - 9, ptU(T1[1]) * LEN - 3], [ptU(T2[0]) * LEN - 9, ptU(T2[1]) * LEN - 3]]; for (let k = 0; k < n; k++) { const a = S0[k], b = k + 1 < n ? S0[k + 1] : LEN + S0[0], m = Math.max(1, Math.round((b - a) / 17)); o.push({ s: a, ...POSES[k] }); for (let j = 1; j < m; j++) { const s = a + (b - a) * j / m, inT = tun.some(t => s > t[0] && s < t[1]), sd = (k + j) & 1 ? 1 : -1; o.push(inT ? { s, a: 7.4, r: 0, y: sd * 2.55, act: 'sniff' } : { s, a: 6.6, r: sd * 1.9, y: -sd * 2.05, act: 'sniff' }); } } return o; })();
export const STAND = MARKS.map(P => { const u = P.s / LEN, q = posAt(u + P.a / LEN), t = tanAt(u + P.a / LEN), l = Math.hypot(t.x, t.z), e = posAt(u); return { x: q.x - t.z / l * P.r, z: q.z + t.x / l * P.r, ex: e.x, ez: e.z }; });

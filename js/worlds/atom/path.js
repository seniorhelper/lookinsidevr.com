// The ride: eight "zoom level" sets laid around one big loop, joined by short transition zones (thick glowing haze +
// a narrowing ring tunnel), so each set feels like a new level of shrinking. Each set is built in its own local frame:
// local +x = direction of travel, +z = the rider's right, +y = up. The path is a closed centripetal Catmull-Rom (engine).
import * as THREE from 'three';

// len = meters of path inside the set, tr = meters of transition after it. pts = local control points (x from -len/2 to len/2).
// stop = index of the control point where that set's stop sits.
export const SETS = [
  { id: 'desk', len: 120, tr: 46, stop: 2, pts: [[-60, 0, 0], [-38, 0, 3], [-16, 0, 4], [4, 0, 1], [24, 0, -3], [44, 0, -1], [60, 0, 0]] },
  { id: 'lattice', len: 100, tr: 46, stop: 2, pts: [[-50, 0, 0], [-28, 1, -2], [-8, 0, -1], [10, -1, 1], [30, 0, 2], [50, 0, 0]] },
  { id: 'water', len: 100, tr: 46, stop: 2, pts: [[-50, 0, 0], [-30, -1, 2], [-10, 0, 3], [10, 1, 0], [30, 0, -2], [50, 0, 0]] },
  { id: 'atom', len: 120, tr: 46, stop: 2, pts: [[-60, 0, 0], [-40, 0, -2], [-24, 1, -7], [-6, 3, -14], [14, 4, -16], [34, 2, -9], [60, 0, 0]] },
  { id: 'empty', len: 120, tr: 46, stop: 2, pts: [[-60, 0, 0], [-36, -1, 0], [-12, -3.5, 0], [12, -7, 0], [34, -10, 0], [60, -12, 0]] },
  { id: 'nucleus', len: 100, tr: 46, stop: 2, pts: [[-50, -12, 0], [-30, -12, 3], [-12, -11, 2], [4, -10, -2], [20, -11, -7], [36, -12, -5], [50, -12, 0]] },
  { id: 'proton', len: 100, tr: 46, stop: 2, pts: [[-50, -12, 0], [-30, -12, -1], [-12, -12, 0], [6, -12, 0], [24, -12, 0], [50, -12, 0]] },
  { id: 'lab', len: 120, tr: 92, stop: 2, pts: [[-60, -12, 0], [-40, -12, 2], [-18, -12, 4], [0, -12, 4], [20, -12, 1], [40, -11.6, -2], [60, -9.6, 0]] }
];
const CIRC = SETS.reduce((a, s) => a + s.len + s.tr, 0);
export const RAD = CIRC / (2 * Math.PI);

// frame of each set: center (chord midpoint), yaw so that local +x is the travel direction
let a = 0;
SETS.forEach(s => {
  const h = s.len / 2 / RAD, m = a + h; s.a0 = a; s.a1 = a + 2 * h; a += (s.len + s.tr) / RAD;
  s.cx = RAD * Math.cos(h) * Math.cos(m); s.cz = RAD * Math.cos(h) * Math.sin(m);
  const fx = -Math.sin(m), fz = Math.cos(m); s.yaw = Math.atan2(-fz, fx); s.fx = fx; s.fz = fz;
  s.kx = RAD * Math.sin(h) / (s.len / 2);   // chord is a touch shorter than the arc
});
// local -> world (no allocation version writes into out[])
export function toWorld(s, lx, ly, lz, out) {
  const x = lx * s.kx, c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  out[0] = s.cx + x * c + lz * sn; out[1] = ly; out[2] = s.cz - x * sn + lz * c; return out;
}
// control points of the whole loop, with tags: set index k, or transition (k + 0.5)
const CP = [], TAG = [];
SETS.forEach((s, k) => {
  s.pts.forEach((p, i) => { CP.push(toWorld(s, p[0], p[1], p[2], [0, 0, 0])); TAG.push({ k, i }); });
  // one point in the middle of the transition, on the big circle (the final one climbs back up to the desk early, and the
  // lab's last points already rise a little, so the climb stays gentle)
  const n = SETS[(k + 1) % SETS.length], am = s.a1 + s.tr / 2 / RAD, y0 = s.pts[s.pts.length - 1][1], y1 = n.pts[0][1];
  const ym = k === SETS.length - 1 ? y1 - 0.4 : (y0 + y1) / 2;   // the desk top is at y = -1.45: stay above it
  CP.push([RAD * Math.cos(am), ym, RAD * Math.sin(am)]); TAG.push({ k: k + 0.5, i: -1 });
});
export function routePoints() { return CP.map(p => p.slice()); }

// u (0..1 arc length) of every control point, found once by sampling the same curve the engine builds
const curve = new THREE.CatmullRomCurve3(CP.map(p => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal');
export const LEN = curve.getLength();
const M = 6000, SP = []; for (let i = 0; i < M; i++) SP.push(curve.getPointAt(i / M));
const uOf = p => { let b = 1e9, bi = 0; for (let i = 0; i < M; i++) { const q = SP[i], d = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 + (q.z - p[2]) ** 2; if (d < b) { b = d; bi = i; } } return bi / M; };
CP.forEach((p, j) => { const t = TAG[j]; if (t.i < 0) SETS[Math.floor(t.k)].uMid = uOf(p); else { const s = SETS[t.k]; if (t.i === 0) s.u0 = uOf(p); if (t.i === s.pts.length - 1) s.u1 = uOf(p); if (t.i === s.stop) s.uStop = uOf(p); } });
// the first control point is u = 0, so the loop starts at the desk set's entry
export const STOP_U = SETS.map(s => +s.uStop.toFixed(4));

// The ride: six sets laid around one closed loop, joined by "fly through a cloud" transitions (thick haze that hides
// the swap from one set to the next). Each set is built in its own local frame: local +x = direction of travel,
// +z = the rider's right, +y = up (world height above the sea, the sea is at y = 0 unless a set moves it).
// The sets are the edges of a polygon inscribed in a circle (set chords and transition chords), so every set keeps
// its exact length and the loop closes. The engine turns the control points into a closed centripetal Catmull-Rom.
import * as THREE from 'three';

// len = straight chord of the set (local x from -len/2 to len/2), tr = length of the cloud transition after it.
// pts = local control points (first and last sit on the chord ends at z = 0). stops = indices of points that are stops.
// The eye: a wide ring of cloud (wall radius r0 + k * height) whose centre lies to the right of the ride. The ride
// follows the curve of the wall: in through the wall cloud, along the inner face, deep into the calm eye (the eye
// stop, looking across the whole stadium), then turns to face the wall (the eyewall stop, the wall ahead and to the
// left) and flies back out through it. Points are laid out in polar form around the centre.
export const EYE = { cx: 0, cz: 450, r0: 452.7, k: 0.55, h: 400 };
const EYE_R = [510, 500, 478, 445, 412, 388, 378, 390, 422, 462, 492, 510], EYE_Y = [46, 46, 46.5, 47, 49, 52, 56, 62, 68, 76, 84, 92];
const EYE_PTS = EYE_R.map((r, i) => { const a0 = Math.atan2(-450, -240), a1 = Math.atan2(-450, 240), a = a0 + (a1 - a0) * i / (EYE_R.length - 1);
  return [+(EYE.cx + Math.cos(a) * r).toFixed(2), EYE_Y[i], +(EYE.cz + Math.sin(a) * r).toFixed(2)]; });
EYE_PTS[0] = [-240, 46, 0]; EYE_PTS[EYE_PTS.length - 1] = [240, 92, 0];
export const eyeR = y => EYE.r0 + EYE.k * Math.max(0, y);
export const SETS = [
  { id: 'sea', len: 160, tr: 50, stops: [2], pts: [[-80, 26, 0], [-45, 19, 3], [-10, 14, 5], [25, 13, 3], [55, 15, -1], [80, 18, 0]] },
  { id: 'towers', len: 200, tr: 50, stops: [3], pts: [[-100, 22, 0], [-66, 25, -5], [-32, 30, -9], [2, 36, -8], [36, 42, 0], [68, 48, 5], [100, 53, 0]] },
  { id: 'bands', len: 210, tr: 60, stops: [3], pts: [[-105, 54, 0], [-70, 54, 6], [-35, 53, 11], [0, 51, 12], [35, 49, 9], [70, 47, 4], [105, 46, 0]] },
  { id: 'eye', len: 480, tr: 70, stops: [5, 8], pts: EYE_PTS },
  { id: 'above', len: 180, tr: 80, stops: [2], pts: [[-90, 106, 0], [-45, 110, -4], [0, 112, -6], [45, 110, -3], [90, 104, 0]] },
  { id: 'land', len: 260, tr: 130, stops: [4], pts: [[-130, 86, 0], [-90, 80, 2], [-50, 72, 5], [-10, 64, 6], [30, 57, 3], [70, 53, -1], [130, 52, 0]] }
];

// solve the circle radius for the polygon of chords (set, transition, set, transition, ...)
const EDGES = []; SETS.forEach(s => EDGES.push(s.len, s.tr));
const turn = R => EDGES.reduce((a, e) => a + 2 * Math.asin(Math.min(1, e / (2 * R))), 0);
let lo = Math.max(...EDGES) / 2 + 1e-6, hi = 1e5;
for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (turn(m) > 2 * Math.PI) lo = m; else hi = m; }
export const RAD = (lo + hi) / 2;

// polygon vertices on the circle; each set's frame: centre (chord midpoint), yaw so that local +x is along the chord
let ang = 0; const V = [];
EDGES.forEach(e => { V.push(ang); ang += 2 * Math.asin(Math.min(1, e / (2 * RAD))); });
const vtx = a => [RAD * Math.cos(a), RAD * Math.sin(a)];
SETS.forEach((s, k) => {
  const a0 = V[k * 2], a1 = V[k * 2 + 1], p0 = vtx(a0), p1 = vtx(a1);
  s.cx = (p0[0] + p1[0]) / 2; s.cz = (p0[1] + p1[1]) / 2;
  const fx = (p1[0] - p0[0]) / s.len, fz = (p1[1] - p0[1]) / s.len; s.fx = fx; s.fz = fz; s.yaw = Math.atan2(-fz, fx);
  const n = SETS[(k + 1) % SETS.length], a2 = k === SETS.length - 1 ? V[0] + 2 * Math.PI : V[k * 2 + 2];
  s.trMidA = (a1 + a2) / 2;                                    // the transition's middle, on the circle arc
  s.trMidY = (s.pts[s.pts.length - 1][1] + n.pts[0][1]) / 2;
});
// local -> world: group.rotation.y = yaw maps local +x to (fx, fz) and local +z to (-fz, fx)
export function toWorld(s, lx, ly, lz, out) { out[0] = s.cx + lx * s.fx - lz * s.fz; out[1] = ly; out[2] = s.cz + lx * s.fz + lz * s.fx; return out; }

const CP = [], TAG = [];
SETS.forEach((s, k) => {
  s.pts.forEach((p, i) => { CP.push(toWorld(s, p[0], p[1], p[2], [0, 0, 0])); TAG.push({ k, i }); });
  CP.push([RAD * Math.cos(s.trMidA), s.trMidY, RAD * Math.sin(s.trMidA)]); TAG.push({ k, i: -1 });
});
export function routePoints() { return CP.map(p => p.slice()); }

// u (0..1 of arc length) of every control point, found once by sampling the same curve the engine builds
const curve = new THREE.CatmullRomCurve3(CP.map(p => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal');
export const LEN = curve.getLength();
const M = 8000, SP = []; for (let i = 0; i < M; i++) SP.push(curve.getPointAt(i / M));
const uOf = p => { let b = 1e18, bi = 0; for (let i = 0; i < M; i++) { const q = SP[i], d = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 + (q.z - p[2]) ** 2; if (d < b) { b = d; bi = i; } } return bi / M; };
CP.forEach((p, j) => { const t = TAG[j], s = SETS[t.k];
  if (t.i < 0) s.uMid = uOf(p);
  else { (s.uPts = s.uPts || [])[t.i] = uOf(p); if (t.i === 0) s.u0 = uOf(p); if (t.i === s.pts.length - 1) s.u1 = uOf(p); if (s.stops.includes(t.i)) (s.uStops = s.uStops || []).push(uOf(p)); } });
SETS[0].u0 = 0;
export const STOP_U = []; SETS.forEach(s => s.uStops.forEach(u => STOP_U.push(+u.toFixed(4))));

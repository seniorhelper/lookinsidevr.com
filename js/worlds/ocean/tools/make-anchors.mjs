// node js/worlds/ocean/tools/make-anchors.mjs > anchors.js : computes the anchor points from the route (run once; the
// numbers are then frozen in anchors.js so the creatures can rely on them).
import * as THREE from '../../../../vendor/three/three.module.min.js';
import { ROUTE, routePoints, floorY, STOP_NAMES } from '../path.js';
const c = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'centripetal');
const N = 4000, P = c.getSpacedPoints(N);
// [ahead m, right m, height: number = metres above seabed | 'eye' = at eye height + dy, dy, radius]
const SPEC = { descent: [7, 0, 'eye', -1.2, 8], crest: [3.2, 0.6, 1.2, 0, 5], anemone: [2.0, 0.25, 'eye', -0.85, 1.5], cleaning: [2.6, 0.35, 'eye', -0.3, 2.5],
  parrotfish: [2.4, 1.0, 'eye', -1.0, 3], octopus: [2.0, -0.9, 'eye', -1.25, 2], wall: [6, -1.5, 'eye', 0, 10], blue: [8, 0, 'eye', -1, 20],
  sand: [3.6, 0.3, 0, 0, 6], ascent: [3.5, 0, 'eye', 0, 6] };   // round 2: every hero animal close to the rider's eye
const r2 = v => +v.toFixed(2), out = {};
for (const n of STOP_NAMES) {
  const r = ROUTE.find(p => p[3] === n), E = new THREE.Vector3(r[0], r[1], r[2]);
  let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = P[i].distanceToSquared(E); if (d < bd) { bd = d; b = i; } }
  const u = b / N, T = c.getTangentAt(u); const H = new THREE.Vector3(T.x, 0, T.z).normalize(), Rt = new THREE.Vector3(-H.z, 0, H.x);
  const e = c.getPointAt(u), [a, s, h, dy, rad] = SPEC[n], q = e.clone().addScaledVector(H, a).addScaledVector(Rt, s);
  const fy = floorY(q.x, q.z); q.y = h === 'eye' ? e.y + dy : fy + h;
  out[n] = { pos: [r2(q.x), r2(q.y), r2(q.z)], r: rad, up: [0, 1, 0], seabedY: r2(Math.max(fy, -90)), eye: [r2(e.x), r2(e.y), r2(e.z)], fwd: [r2(H.x), 0, r2(H.z)], u: +u.toFixed(4) };
}
console.log(`// Anchor points for the ocean world (written by tools/make-anchors.mjs from path.js, then frozen). Names are fixed by the
// shared contract. pos = where that stop's action happens (world metres), r = radius of the action area, seabedY = the
// seabed height under pos (the wall and blue stops are over the deep drop-off: -90 means "far below, out of sight").
// Extra fields: eye = the rider's eye point at the stop, fwd = the direction the rider faces there, u = 0..1 along the loop.
// The sea surface is y = 0; +y is up. Moved anchors are listed in NEEDS-FROM-ENGINE.md under "moved anchors".
export const ANCHORS = ${JSON.stringify(out, null, 0).replace(/\},"/g, '},\n  "').replace(/^\{/, '{\n  ').replace(/\}\}$/, '}\n}')};
// fogColor is linear 0..1 RGB of the mid-reef water; sunDir points from the scene toward the sun (normalized).
export const WATER = { surfaceY: 0, fogColor: [0.03, 0.27, 0.36], sunDir: [0.34, 0.9, -0.27] };
export { floorY } from './path.js';`);

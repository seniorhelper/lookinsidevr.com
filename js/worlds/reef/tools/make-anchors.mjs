// Writes anchors.js. Run from the repo root: node js/worlds/reef/tools/make-anchors.mjs
import fs from 'fs'; import * as THREE from '../../../../vendor/three/three.module.min.js';
import { ROUTE, STOP_NAMES, floorY } from '../path.js';
const c = new THREE.CatmullRomCurve3(ROUTE.map(p => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal'); c.arcLengthDivisions = 2000; const L = c.getLength();
// metres ahead / to the right / up from the eye, radius, sits on the seabed?
const S = { descent: [7, -1.5, -1.2, 8], crest: [3.4, 0.6, -0.9, 4], anemone: [1.15, 0.86, -0.71, 1.0], cleaning: [2.2, 1.35, -0.35, 2], parrotfish: [1.55, 1.02, -0.75, 2], octopus: [1.3, 0.97, -0.79, 1.2],
  wall: [6.5, -2.5, 1.0, 10], blue: [9, -2, -0.5, 20], sand: [3.8, -1.5, 'floor', 6], ascent: [4, 1.6, 0.2, 5] };
const r2 = v => +v.toFixed(2); let out = '', T = {};
for (const n of STOP_NAMES) { const R = ROUTE.find(p => p[3] === n), P = new THREE.Vector3(R[0], R[1], R[2]); let u = 0, b = 1e9;
  for (let i = 0; i < 40000; i++) { const q = c.getPointAt(i / 40000).distanceToSquared(P); if (q < b) { b = q; u = i / 40000; } }
  const e = c.getPointAt(u), t = c.getTangentAt(u); t.y = 0; t.normalize(); const [f, s, y, r] = S[n];
  const p = e.clone().addScaledVector(t, f).add(new THREE.Vector3(-t.z * s, 0, t.x * s)), fy = floorY(p.x, p.z); p.y = y === 'floor' ? fy : e.y + y;
  const l = p.clone().sub(e).normalize();
  out += `  "${n}":${JSON.stringify({ pos: p.toArray().map(r2), look: l.toArray().map(v => +v.toFixed(3)), r, seabedY: r2(Math.max(fy, -90)), eye: e.toArray().map(r2), fwd: [r2(t.x), 0, r2(t.z)], u: +u.toFixed(4) })},\n`; }
fs.writeFileSync(new URL('../anchors.js', import.meta.url), `// Written by tools/make-anchors.mjs from path.js. pos = where the stop's action is (metres), look = unit direction from the
// rider's eye to it, r = radius of the action area, seabedY = terrain height under pos (coral and rocks can stand above it:
// anemone disc, parrotfish bite point and octopus rock top are at pos (on a rock whose top is pos.y). cleaning pos is open water: the
// coral head under it tops out 0.95 m lower and nothing solid is within 0.9 m). eye = the rider's eye at the stop,
// fwd = the way the ride faces there (the rider sees about 45 degrees to each side), u = 0..1 along the loop.
// Keep animals at least 0.6 m from the eye path everywhere (path.js routeAt(x, z) gives the distance and eye height).
export const ANCHORS = {\n${out}};
// Water colour comes from water-glsl.js; fogColor (linear) and fogDensity are only a match for things that cannot use it.
export const WATER = { surfaceY: 0, fogColor: [0.016, 0.16, 0.30], fogDensity: 0.04, sunDir: [0.34, 0.9, -0.27] };
export { floorY, routeAt } from './path.js';\n`);
console.log('length', L.toFixed(2), 'lap knots', (L / 60 / 0.5144).toFixed(2));
for (const n of STOP_NAMES) { const a = JSON.parse('{' + out.split('\n').find(l => l.includes('"' + n + '"')).trim().replace(/,$/, '') + '}')[n]; let b = 1e9; const P = new THREE.Vector3(...a.pos); for (let i = 0; i < 20000; i++) b = Math.min(b, c.getPointAt(i / 20000).distanceTo(P)); console.log(n, 'eye path passes', b.toFixed(2), 'm from pos'); }

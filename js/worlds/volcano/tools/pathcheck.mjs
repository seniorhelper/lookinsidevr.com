// node js/worlds/volcano/tools/pathcheck.mjs  -> prints path length, stop positions vs named waypoints, steepest slope
import * as THREE from '../../../../vendor/three/three.module.min.js';
import { buildPath, PATH_TAG, terrainH } from '../path.js';
const P = buildPath();
const curve = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), true, 'centripetal');
const L = curve.getLength(), N = 4000, pts = curve.getSpacedPoints(N);
const uOf = v => { let b = 0, bd = 1e9; pts.forEach((p, i) => { const d = p.distanceToSquared(v); if (d < bd) { bd = d; b = i; } }); return b / N; };
console.log('L =', L.toFixed(0), 'm, points', P.length);
const tags = Object.entries(PATH_TAG).map(([k, i]) => [k, uOf(new THREE.Vector3(...P[i]))]).sort((a, b) => a[1] - b[1]);
tags.forEach(([k, u]) => console.log('tag', k.padEnd(10), 'u', u.toFixed(3), 's', (u * L).toFixed(0)));
for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7, p = curve.getPointAt(u); console.log('stop', i, 'u', u.toFixed(3), 's', (u * L).toFixed(0), p.toArray().map(v => v.toFixed(1)).join(','), 'terrain', terrainH(p.x, p.z).toFixed(1)); }
let maxS = 0, at = 0; for (let i = 0; i < N; i++) { const t = curve.getTangentAt(i / N); const s = Math.abs(t.y); if (s > maxS) { maxS = s; at = i / N; } }
console.log('steepest slope deg', (Math.asin(maxS) * 57.3).toFixed(1), 'at u', at.toFixed(3));
let minH = 1e9, mu = 0; for (let i = 0; i < N; i++) { const p = pts[i]; const u = i / N; const th = terrainH(p.x, p.z); }
const sl = []; for (let i = 0; i < 200; i++) { const t = curve.getTangentAt(i / 200); sl.push([(Math.asin(Math.abs(t.y)) * 57.3).toFixed(0), (i / 200 * L).toFixed(0)]); }
console.log('slope deg @s:', sl.filter(a => +a[0] > 28).map(a => a.join('@')).join(' '));

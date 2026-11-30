// node pathcheck.mjs [oldPath.mjs] : route length, slopes, where the old stops land on the new route, tunnel clearances
import * as THREE from '../../vendor/three/three.module.min.js';
import { routePoints, moundH, EYE } from '../../js/worlds/ant/path.js';
const mk = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true, 'centripetal');
const c = mk(routePoints()), L = c.getLength(), N = 2400, P = []; for (let i = 0; i < N; i++) P.push(c.getPointAt(i / N));
console.log('L', L.toFixed(1));
if (process.argv[2]) { const o = await import('file:///' + process.argv[2]); const oc = mk(o.routePoints());
  for (let i = 0; i < 7; i++) { const p = oc.getPointAt((i + 0.5) / 7); let b = 0, bd = 1e9; P.forEach((q, k) => { const d = q.distanceTo(p); if (d < bd) { bd = d; b = k; } }); console.log('stop', i, 'old', p.toArray().map(v => v.toFixed(1)).join(','), '-> u', (b / N).toFixed(4), 'miss', bd.toFixed(1), 'new', P[b].toArray().map(v => v.toFixed(1)).join(',')); } }
let ms = 0, at = 0; for (let i = 0; i < N; i++) { const t = c.getTangentAt(i / N), s = Math.abs(t.y) / Math.hypot(t.x, t.z); if (s > ms) { ms = s; at = i / N; } } console.log('max slope deg', (Math.atan(ms) * 57.3).toFixed(1), 'at u', at.toFixed(3));
// underground samples: depth of floor below the mound, and the closest approach of two different tunnel stretches
const und = []; P.forEach((p, i) => { const d = moundH(p.x, p.z) - (p.y - EYE); if (d > 0.25) und.push(i); });
console.log('underground u', (und[0] / N).toFixed(4), '..', (und[und.length - 1] / N).toFixed(4));
let worst = 9, wi = 0, wj = 0; for (const i of und) for (const j of und) { if (j <= i) continue; const arc = Math.min(j - i, N - (j - i)) / N * L; if (arc < 14) continue; const d = P[i].distanceTo(P[j]); if (d < worst) { worst = d; wi = i; wj = j; } }
console.log('closest tunnel pair', worst.toFixed(2), 'm at u', (wi / N).toFixed(3), P[wi].toArray().map(v => v.toFixed(1)).join(','), 'and u', (wj / N).toFixed(3), P[wj].toArray().map(v => v.toFixed(1)).join(','));
for (let u = 0.40; u < 0.50; u += 0.005) { const p = c.getPointAt(u); process.stdout.write(u.toFixed(3) + ':' + p.toArray().map(v => v.toFixed(1)).join(',') + ' d' + (moundH(p.x, p.z) - (p.y - EYE)).toFixed(2) + '  '); } console.log();
for (let u = 0.97; u < 1.02; u += 0.005) { const p = c.getPointAt(u % 1); process.stdout.write(u.toFixed(3) + ':' + p.toArray().map(v => v.toFixed(1)).join(',') + ' d' + (moundH(p.x, p.z) - (p.y - EYE)).toFixed(2) + '  '); } console.log();

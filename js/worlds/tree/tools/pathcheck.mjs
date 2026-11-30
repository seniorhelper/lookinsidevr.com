import * as THREE from '../../../../vendor/three/three.module.min.js';
import { buildPath, MARKS } from '../path.js';
const pts = buildPath(); const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true, 'centripetal');
const L = curve.getLength(); console.log('L', L.toFixed(1), 'pts', pts.length);
const N = 2000, P = []; for (let i = 0; i < N; i++) P.push(curve.getPointAt(i / N));
const uOf = m => { let b = 0, bd = 1e9; P.forEach((p, i) => { const d = (p.x - m.x) ** 2 + (p.y - m.y) ** 2 + (p.z - m.z) ** 2; if (d < bd) { bd = d; b = i; } }); return b / N; };
for (const [k, m] of Object.entries(MARKS)) console.log(k.padEnd(10), 'u', uOf(m).toFixed(3), 's', (uOf(m) * L).toFixed(0), 'y', m.y.toFixed(1));
for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, p = curve.getPointAt(u); console.log('STOP', i, 'u', u.toFixed(3), 's', (u * L).toFixed(0), p.toArray().map(v => v.toFixed(0)).join(',')); }
// max slope & curvature
let ms = 0; for (let i = 0; i < N; i++) { const t = curve.getTangentAt(i / N); ms = Math.max(ms, Math.abs(t.y)); } console.log('max |Ty|', ms.toFixed(2));

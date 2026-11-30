import * as THREE from '../../../../vendor/three/three.module.min.js';
import { routePoints } from '../path.js';
const c = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'centripetal');
const L = c.getLength(); console.log('L', L.toFixed(1));
const n = 7; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; const p = c.getPointAt(u); console.log(i, u.toFixed(3), p.toArray().map(v => v.toFixed(1)).join(', ')); }
let maxSlope = 0, at = 0; for (let i = 0; i < 400; i++) { const t = c.getTangentAt(i / 400); const s = Math.abs(t.y) / Math.hypot(t.x, t.z); if (s > maxSlope) { maxSlope = s; at = i / 400; } } console.log('max slope deg', (Math.atan(maxSlope) * 57.3).toFixed(1), 'at u', at);
for (let i = 0; i < 40; i++) { const p = c.getPointAt(i / 40); process.stdout.write(`${(i/40).toFixed(3)}:${p.toArray().map(v => v.toFixed(0)).join(',')}  `); }

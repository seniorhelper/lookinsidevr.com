// node js/worlds/ocean/tools/route-check.mjs : loop length, knots for the 60 s lap, clearance over the seabed, stop u
import * as THREE from '../../../../vendor/three/three.module.min.js';
import { ROUTE, routePoints, floorY, STOP_NAMES } from '../path.js';
const c = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'centripetal');
const L = c.getLength(); console.log('L', L.toFixed(1), 'm  lap', (L / 60).toFixed(2), 'm/s =', (L / 60 / 0.5144).toFixed(2), 'kn');
const N = 2000, P = c.getSpacedPoints(N); let minC = 99, at = null;
for (let i = 0; i < N; i++) { const p = P[i], cl = p.y - floorY(p.x, p.z); if (cl < minC) { minC = cl; at = p; } if (p.y > -1.5) console.log('too shallow', p); }
console.log('min clearance', minC.toFixed(2), at && at.toArray().map(v => v.toFixed(1)).join(','));
for (const n of STOP_NAMES) { const r = ROUTE.find(p => p[3] === n); let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = P[i].distanceToSquared(new THREE.Vector3(r[0], r[1], r[2])); if (d < bd) { bd = d; b = i; } }
  console.log(n.padEnd(11), 'u', (b / N).toFixed(3), 's', (b / N * L).toFixed(0), 'floor', floorY(r[0], r[2]).toFixed(1), 'eye', r[1]); }

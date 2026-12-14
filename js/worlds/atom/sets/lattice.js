// Set 2: inside the salt crystal. Sodium ions (small, violet, +) and chloride ions (about twice as wide, green, -)
// alternate in a cube pattern that runs off into the blue haze. Every ion jiggles in place (heat).
// A way to picture it: the ions are spread farther apart than in real salt, so the pod can fly between them.
import * as THREE from 'three';
import { addMotion, sparkleMat, sparklePoints, pathDist, faceTo, sign } from '../lib.js';
import { labelTex } from '../tex.js';

export const A = 5, RNA = 0.66, RCL = 1.25;   // spacing and ion radii (chloride about twice the diameter of sodium)

export async function buildLattice(K) {
  const { g, LP, R, uTime, env } = K;
  const naMat = addMotion(new THREE.MeshPhysicalMaterial({ color: 0xa58cff, roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 1.2, emissive: 0x24104a, emissiveIntensity: 1 }),
    { uTime, jiggle: 0.11, freq: 0.9, key: 'na', rim: new THREE.Color(0x8a6cff), rimPow: 2.2 });
  const clMat = addMotion(new THREE.MeshPhysicalMaterial({ color: 0x4fd68a, roughness: 0.35, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.6, sheenColor: new THREE.Color(0xa8ffd0), envMap: env, envMapIntensity: 1.0, emissive: 0x06301a, emissiveIntensity: 1 }),
    { uTime, jiggle: 0.08, freq: 0.7, key: 'cl', rim: new THREE.Color(0x40ffa0), rimPow: 2.4 });
  // three detail tiers by distance from the path (silhouettes stay round up close; far ions are small and hazy)
  const near = { na: [], cl: [] }, mid = { na: [], cl: [] }, far = { na: [], cl: [] };
  const X0 = -47, X1 = 47, CLEAR = 2.35;
  for (let i = Math.ceil(X0 / A); i <= Math.floor(X1 / A); i++) for (let j = -6; j <= 6; j++) for (let k = -7; k <= 7; k++) {
    const x = i * A, y = j * A + 0.4, z = k * A, na = ((i + j + k) & 1) === 0, r = na ? RNA : RCL, d = pathDist(LP, x, y, z);
    if (d > 25 || d < r + CLEAR) continue;
    (d < 7.5 ? near : d < 14 ? mid : far)[na ? 'na' : 'cl'].push(x, y, z);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const inst = (geo, mat, arr, r) => { const n = arr.length / 3, m = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, m4.compose(p.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]), q, s.setScalar(r))); m.computeBoundingSphere(); g.add(m); return m; };
  const hi = new THREE.SphereGeometry(1, 20, 13), md = new THREE.SphereGeometry(1, 14, 10), lo = new THREE.SphereGeometry(1, 10, 8);
  inst(hi, naMat, near.na, RNA); inst(hi, clMat, near.cl, RCL); inst(md, naMat, mid.na, RNA); inst(md, clMat, mid.cl, RCL); inst(lo, naMat, far.na, RNA); inst(lo, clMat, far.cl, RCL);
  K.stats.lattice = { near: (near.na.length + near.cl.length) / 3, mid: (mid.na.length + mid.cl.length) / 3, far: (far.na.length + far.cl.length) / 3 };

  /* faint cool motes for depth */
  const mt = []; for (let i = 0; i < 380; i++) { const x = X0 + R() * (X1 - X0), y = (R() - 0.5) * 30, z = (R() - 0.5) * 40; mt.push(x, y, z, R() * 6.28, 0.3 + R() * 0.4, 0.05 + R() * 0.05, R()); }
  const mm = sparkleMat({ uTime, colA: 0xb8c4ff, colB: 0x9dffd0, bright: 1.0, far: 30, sharp: 2, keep: 0.3, drift: 0.6 }); K.sparkles.push(mm);
  const motes = sparklePoints(mt, mm); g.add(motes);

  /* sign near the stop */
  const st = K.stopL, sg = sign(labelTex(['Sodium ion (+)  ·  Chloride ion (-)', 'small violet  ·  big green  ·  six neighbors each'], 1024, 256, '#a58cff'), 4.4, 1.1);
  K.place(sg, 8, 3.1, 0); g.add(sg);

  /* things to find: the nearest ions just ahead of the stop */
  const pick = (arr, side, ex) => { let best = null, bd = 1e9; for (let i = 0; i < arr.length; i += 3) { const dx = arr[i] - st[0]; if (dx < 4 || dx > 20) continue;
    if (ex && Math.abs(arr[i] - ex[0]) + Math.abs(arr[i + 1] - ex[1]) + Math.abs(arr[i + 2] - ex[2]) < 0.1) continue;
    const d = Math.hypot(dx, arr[i + 1] - st[1], arr[i + 2] - st[2]) + ((arr[i + 2] - st[2]) * side < 0 ? 6 : 0); if (d < bd) { bd = d; best = [arr[i], arr[i + 1], arr[i + 2]]; } } return best; };
  const nna = near.na.concat(mid.na), ncl = near.cl.concat(mid.cl), t1 = pick(nna, 1), t2 = pick(ncl, -1), t3 = pick(ncl, 1, t2);
  [[t1, 'na', RNA], [t2, 'cl', RCL], [t3, 'cl', RCL]].forEach(([t, kind, r]) => { if (!t) return; const o = new THREE.Object3D(); o.position.set(t[0], t[1], t[2]); g.add(o); K.target(o, 'ion', r * 1.4, 26, kind); });
  return { update() {}, quality(qq) { motes.geometry.setDrawRange(0, Math.floor(mt.length / 7 * qq)); } };
}

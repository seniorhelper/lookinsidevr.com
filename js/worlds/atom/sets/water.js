// Set 3: a drop of water. Bent H2O molecules (red oxygen, white hydrogens, 104.5 degree angle) tumble and jostle,
// some joined by hydrogen bonds (a dotted glow from a hydrogen to the next oxygen), and dissolved salt ions wrapped
// in water: oxygen sides face the sodium ion, hydrogen sides face the chloride ion. All motion runs on the GPU.
import * as THREE from 'three';
import { addMotion, merge, tint, sparkleMat, sparklePoints, pathDist, sign } from '../lib.js';
import { labelTex } from '../tex.js';
import { RNA, RCL } from './lattice.js';

const ANG = 104.5 * Math.PI / 180, OH = 0.95, RO = 0.72, RH = 0.44;
// one water molecule: O at the origin, the two H in the x-y plane, bisector along +y
function molecule(detail) {
  const o = detail ? new THREE.SphereGeometry(RO, 16, 12) : new THREE.IcosahedronGeometry(RO, 1);
  const h1 = detail ? new THREE.SphereGeometry(RH, 10, 7) : new THREE.IcosahedronGeometry(RH, 0), h2 = h1.clone();
  h1.translate(Math.sin(ANG / 2) * OH, Math.cos(ANG / 2) * OH, 0); h2.translate(-Math.sin(ANG / 2) * OH, Math.cos(ANG / 2) * OH, 0);
  return [tint(o, 0xe0463a), tint(h1, 0xf2f5ff), tint(h2, 0xf2f5ff)];
}
// place a molecule geometry list with a rotation and offset
const placed = (parts, q, p) => parts.map(g => g.clone().applyQuaternion(q).translate(p.x, p.y, p.z));
function bondBeads(a, b, n = 4) { const out = []; for (let i = 1; i <= n; i++) { const s = new THREE.IcosahedronGeometry(0.075, 1); const t = i / (n + 1); s.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); out.push(tint(s, 0x7ff0ff)); } return out; }

export async function buildWater(K) {
  const { g, LP, R, uTime, env } = K;
  const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), p = new THREE.Vector3();
  const hiMol = merge(molecule(true)), loMol = merge(molecule(false));
  // hydrogen-bonded pair: B's oxygen sits 1.9 m beyond one of A's hydrogens, on the O-H line
  const hA = new THREE.Vector3(Math.sin(ANG / 2) * OH, Math.cos(ANG / 2) * OH, 0), dir = hA.clone().normalize(), oB = hA.clone().addScaledVector(dir, 1.85);
  const qB = new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().negate()); qB.multiply(new THREE.Quaternion().setFromAxisAngle(Y, 1.1));
  // B's hydrogens should point away from A: rotate B so its bisector points away (lone pair side toward the H)
  const qB2 = new THREE.Quaternion().setFromUnitVectors(Y, dir); qB2.multiply(new THREE.Quaternion().setFromAxisAngle(Y, 0.9));
  const pairGeo = merge([...molecule(true), ...placed(molecule(true), qB2, oB), ...bondBeads(hA, oB)]);
  pairGeo.translate(-oB.x / 2, -oB.y / 2, 0);
  // hydrated ions: 6 waters at the corners of an octahedron
  const oct = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new THREE.Vector3(...a));
  function hydrated(na) {
    const parts = [tint(new THREE.SphereGeometry(na ? RNA : RCL, 18, 12), na ? 0xa58cff : 0x4fd68a)];
    oct.forEach((d, i) => {
      if (na) { const qq = new THREE.Quaternion().setFromUnitVectors(Y, d); qq.multiply(new THREE.Quaternion().setFromAxisAngle(Y, i)); parts.push(...placed(molecule(true), qq, d.clone().multiplyScalar(RNA + RO + 0.75))); }
      else { // one hydrogen points at the chloride: put that H on the line from the ion through the O
        const qq = new THREE.Quaternion().setFromUnitVectors(hA.clone().normalize(), d.clone().negate()); parts.push(...placed(molecule(true), qq, d.clone().multiplyScalar(RCL + OH + RH + 0.7))); }
    });
    return merge(parts);
  }
  const molMat = (key, tum, wan) => addMotion(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.12, sheen: 0.3, sheenColor: new THREE.Color(0xbfefff), envMap: env, envMapIntensity: 1.1 }),
    { uTime, tumble: tum, wander: wan, jiggle: 0.04, freq: 1.0, key, rim: new THREE.Color(0x3aa8d8), rimPow: 2.6 });
  const mFree = molMat('w1', 0.35, 0.55), mPair = molMat('w2', 0.2, 0.45), mIon = molMat('w3', 0.12, 0.3);
  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(1, 1, 1);
  const scatter = (geo, mat, n, dMin, dMax, clear) => { const pos = []; for (let k = 0; k < n * 30 && pos.length < n * 3; k++) {
      const x = -46 + R() * 92, y = (R() - 0.5) * 2 * dMax, z = (R() - 0.5) * 2 * dMax, d = pathDist(LP, x, y, z); if (d < dMin || d > dMax) continue;
      let ok = true; for (let i = 0; i < pos.length; i += 3) if ((pos[i] - x) ** 2 + (pos[i + 1] - y) ** 2 + (pos[i + 2] - z) ** 2 < clear * clear) { ok = false; break; } if (ok) pos.push(x, y, z); }
    const m = new THREE.InstancedMesh(geo, mat, pos.length / 3); for (let i = 0; i < pos.length / 3; i++) m.setMatrixAt(i, m4.compose(p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), q, sc)); m.computeBoundingSphere(); g.add(m); return { m, pos }; };
  const free = scatter(hiMol, mFree, 120, 3.9, 12, 3.0);   // at least ~3.3 m from the eye even after their slow wander
  const pairs = scatter(pairGeo, mPair, 36, 4.7, 12, 5.0);
  const farM = scatter(loMol, mFree, 300, 12, 26, 3.4);
  // dissolved salt: a few hydrated ions near the stop and along the way
  const st = K.stopL, ions = [];
  const naG = hydrated(true), clG = hydrated(false);
  const ionMeshes = [[naG, [[st[0] + 9, st[1] + 0.5, st[2] - 6.5], [st[0] + 34, -3, 8], [st[0] - 22, 4, -9]]], [clG, [[st[0] + 12, st[1] + 1, st[2] + 7.5], [st[0] + 44, 4, -9], [st[0] - 30, -4, 9]]]].map(([geo, list]) => {
    const m = new THREE.InstancedMesh(geo, mIon, list.length); list.forEach((a, i) => { m.setMatrixAt(i, m4.compose(p.set(a[0], a[1], a[2]), q, sc)); ions.push(a); }); m.computeBoundingSphere(); g.add(m); return m; });

  /* soft light from above, sparkling motes */
  const mt = []; for (let i = 0; i < 420; i++) { const x = -46 + R() * 92, y = (R() - 0.5) * 28, z = (R() - 0.5) * 36; mt.push(x, y, z, R() * 6.28, 0.25 + R() * 0.4, 0.05 + R() * 0.05, R()); }
  const mm = sparkleMat({ uTime, colA: 0xbff4ff, colB: 0x7fd8ff, bright: 0.9, far: 28, sharp: 2, keep: 0.4, drift: 0.9 }); K.sparkles.push(mm);
  const motes = sparklePoints(mt, mm); g.add(motes);

  const sg = sign(labelTex(['Water: H2O', 'bent molecules  ·  hydrogen bonds  ·  dissolved salt'], 1024, 256, '#7fd8ff'), 4.4, 1.1); K.place(sg, 8, 3.9, 0); g.add(sg);

  /* things to find: a molecule and the two wrapped ions near the stop (they wander about 0.5 m, so the pick sphere is generous) */
  const nearest = (pos, dMin) => { let b = null, bd = 1e9; for (let i = 0; i < pos.length; i += 3) { const dx = pos[i] - st[0]; if (dx < dMin) continue; const d = Math.hypot(dx, pos[i + 1] - st[1], pos[i + 2] - st[2]); if (d < bd) { bd = d; b = [pos[i], pos[i + 1], pos[i + 2]]; } } return b; };
  const addT = (a, tag, r, kind) => { if (!a) return; const o = new THREE.Object3D(); o.position.set(a[0], a[1], a[2]); g.add(o); K.target(o, tag, r, 24, kind); };
  addT(nearest(free.pos, 4), 'water', 1.6, 'mol'); addT(nearest(pairs.pos, 3), 'water', 2.4, 'hbond'); addT(ions[0], 'water', 3.2, 'naw'); addT(ions[3], 'water', 3.6, 'clw');
  return { update() {}, quality(qq) { motes.geometry.setDrawRange(0, Math.floor(mt.length / 7 * qq)); } };
}

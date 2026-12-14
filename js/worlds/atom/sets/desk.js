// Set 1: a pinch of salt on a wooden desk under a lamp. Rider scale: a salt grain is the size of a house.
// Varnished wood (fibers about a meter wide here), hopper-step salt cubes that glitter, dust motes in slanting lamp light,
// a pencil lying far off like a yellow cliff. Local frame: +x = travel, +z = right, desk top at y = DESK.
import * as THREE from 'three';
import { woodSet, saltSet } from '../tex.js';
import { roundedBox, addRim, sparkleMat, sparklePoints, glowCardMat, glowSprite, pathDist, edgeFog } from '../lib.js';

export const DESK = -1.45;
export const LAMP = new THREE.Vector3(-0.25, 0.86, -0.45).normalize();   // toward the lamp (local), up and ahead-left

export async function buildDesk(K) {
  const { g, LP, R, uTime, env, tick } = K;
  /* desk top */
  const W = woodSet(1024, 11); await tick();
  [W.map, W.normalMap, W.roughnessMap].forEach(t => { t.repeat.set(22, 22); });
  const deskMat = edgeFog(new THREE.MeshPhysicalMaterial({ map: W.map, normalMap: W.normalMap, normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: W.roughnessMap, roughness: 1, metalness: 0,
    clearcoat: 0.55, clearcoatRoughness: 0.22, envMap: env, envMapIntensity: 0.55 }),
    { off: 30, a0: -96, a1: -70, b0: 62, b1: 78, key: 'desk' });   // the desk melts into the haze at both ends (no pop at the swap)
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(520, 520).rotateX(-Math.PI / 2), deskMat); desk.position.set(30, DESK, 0); g.add(desk);

  /* salt grains: rounded cubes with hopper-step faces */
  const S = saltSet(512, 23); await tick();
  const saltMat = addRim(new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: S.map, normalMap: S.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: S.roughnessMap, roughness: 1,
    emissive: 0xbfd8ff, emissiveMap: S.emissiveMap, emissiveIntensity: 0.55, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.4, sheenColor: new THREE.Color(0xcfe6ff), envMap: env, envMapIntensity: 1.3 }), 0x5a7aa0, 3.0, 'salt');
  const grains = [];   // {p: Vector3, q: Quaternion, s}
  const tryGrain = (x, z, s, tilt) => {
    if (pathDist(LP, x, 0, z) < s * 0.9 + 3.2 || x + s * 0.87 > 63 || x - s * 0.87 < -70) return false;
    for (const o of grains) if (Math.hypot(o.p.x - x, o.p.z - z) < (o.s + s) * 0.78) return false;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt ? (R() - 0.5) * 0.9 : 0, R() * Math.PI, tilt ? (R() - 0.5) * 0.7 : 0));
    let lo = 1e9; const v = new THREE.Vector3(); for (let i = 0; i < 8; i++) { v.set(i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5).multiplyScalar(s).applyQuaternion(q); lo = Math.min(lo, v.y); }
    grains.push({ p: new THREE.Vector3(x, DESK - lo - s * 0.03, z), q, s }); return true;
  };
  // hero grains framing the stop and the way ahead, then a scatter
  [[-6, -11, 12], [6, 14, 10], [-30, 13, 9], [20, -16, 13], [38, 12, 8], [-48, -12, 7], [50, -21, 15], [-20, 9, 4], [10, -8, 4.5], [30, 7, 5]].forEach(a => tryGrain(a[0], a[1], a[2], R() < 0.4));
  for (let k = 0; k < 400 && grains.length < 30; k++) { const x = -70 + R() * 133, z = (R() - 0.5) * 120, s = 2.5 + Math.pow(R(), 1.6) * 9; tryGrain(x, z, s, R() < 0.5); }
  const gGeo = roundedBox(0.05, 7);
  const gm = new THREE.InstancedMesh(gGeo, saltMat, grains.length), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
  grains.forEach((o, i) => gm.setMatrixAt(i, m4.compose(o.p, o.q, sc.setScalar(o.s)))); gm.computeBoundingSphere(); g.add(gm);

  /* contact shadows (baked soft darkening under each grain) */
  const shGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: K.glow, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const shadows = new THREE.InstancedMesh(shGeo, shMat, grains.length);
  grains.forEach((o, i) => shadows.setMatrixAt(i, m4.compose(sc.set(o.p.x + 0.12 * o.s, DESK + 0.02, o.p.z + 0.18 * o.s), new THREE.Quaternion(), new THREE.Vector3(o.s * 2.1, 1, o.s * 2.1))));
  g.add(shadows);

  /* crumbs: little broken bits of salt */
  const NC = 260, crumbs = new THREE.InstancedMesh(roundedBox(0.12, 2), saltMat, NC); let nc = 0;
  for (let k = 0; k < 2000 && nc < NC; k++) { const x = -68 + R() * 128, z = (R() - 0.5) * 90, s = 0.15 + Math.pow(R(), 2) * 1.1; if (pathDist(LP, x, 0, z) < 1.8 + s) continue;
    crumbs.setMatrixAt(nc++, m4.compose(sc.set(x, DESK + s * 0.42, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)), new THREE.Vector3(s, s, s))); }
  crumbs.count = nc; g.add(crumbs);

  /* glitter: soft points on grain edges and corners that twinkle slowly (each under 0.25 Hz, small) */
  const gl = [], v = new THREE.Vector3();
  grains.forEach(o => { for (let k = 0; k < 14; k++) { const ax = (R() * 3) | 0;
    v.set(R() < 0.5 ? -0.5 : 0.5, R() < 0.5 ? -0.5 : 0.5, R() < 0.5 ? -0.5 : 0.5); v.setComponent(ax, (R() - 0.5) * 0.9);
    v.multiplyScalar(o.s * 1.01).applyQuaternion(o.q).add(o.p); if (v.y < DESK + 0.2) continue;
    gl.push(v.x, v.y, v.z, R() * 6.28, 0.6 + R() * 0.9, 0.18 + R() * 0.2, R()); } });
  const glMat = sparkleMat({ uTime, colA: 0xffffff, colB: 0xbfe0ff, bright: 2.2, near: 1.5, far: 70, sharp: 10 }); K.sparkles.push(glMat);
  const glitter = sparklePoints(gl, glMat); g.add(glitter);

  /* dust motes drifting in the lamp light */
  const dm = []; for (let i = 0; i < 700; i++) { const x = -68 + R() * 126, y = DESK + 0.5 + R() * 18, z = (R() - 0.5) * 60; if (pathDist(LP, x, y, z) < 1.2) continue; dm.push(x, y, z, R() * 6.28, 0.2 + R() * 0.3, 0.05 + R() * 0.06, R()); }
  const dMat = sparkleMat({ uTime, colA: 0xffe2b0, colB: 0xfff4e0, bright: 1.2, near: 0.8, far: 30, sharp: 1, keep: 0.5, drift: 0.8 }); K.sparkles.push(dMat);
  const dust = sparklePoints(dm, dMat); g.add(dust);

  /* slanting lamp light: crossed soft cards along the light direction (fake volumetric shafts) */
  const shaftGeo = [], up = LAMP.clone(), base = new THREE.Vector3();
  [[-20, 6, 9, 0.9], [8, -4, 12, 1], [30, 10, 8, 0.7], [-44, -6, 10, 0.8], [52, -8, 14, 0.8]].forEach(([x, z, w, k]) => {
    base.set(x, DESK, z); const len = 70;
    for (let c = 0; c < 2; c++) { const pl = new THREE.PlaneGeometry(w, len, 1, 1); pl.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up); const q2 = new THREE.Quaternion().setFromAxisAngle(up, c * Math.PI / 2 + x);
      pl.applyQuaternion(q); pl.applyQuaternion(q2); pl.translate(base.x, base.y, base.z); shaftGeo.push(pl); } });
  const sg = new THREE.BufferGeometry(); { const parts = shaftGeo.map(p => p.toNonIndexed()); const n = parts.reduce((a, p) => a + p.attributes.position.count, 0);
    const P = new Float32Array(n * 3), U = new Float32Array(n * 2), N = new Float32Array(n * 3); let o = 0; parts.forEach(p => { P.set(p.attributes.position.array, o * 3); U.set(p.attributes.uv.array, o * 2); N.set(p.attributes.normal.array, o * 3); o += p.attributes.position.count; });
    sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.BufferAttribute(U, 2)); sg.setAttribute('normal', new THREE.BufferAttribute(N, 3)); }
  const shafts = new THREE.Mesh(sg, glowCardMat({ color: 0xffd9a0, intensity: 0.07, mode: 'shaft' })); shafts.renderOrder = 2; g.add(shafts);

  /* the lamp, far overhead (a warm glow; no fog so it reads as a light source) */
  const lamp = glowSprite(K.glow, 0xffd9a0, 120, 0.9, false); lamp.position.copy(LAMP).multiplyScalar(300); g.add(lamp);
  const lampCore = glowSprite(K.glow, 0xfff2d8, 34, 1, false); lampCore.position.copy(LAMP).multiplyScalar(299); g.add(lampCore);

  /* a pencil lying on the desk, far off to the right: a yellow hexagonal cliff for scale */
  const pr = 80, pencil = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 760, 6, 1, false).rotateZ(Math.PI / 2).rotateX(Math.PI / 6),
    new THREE.MeshStandardMaterial({ color: 0xe8b322, roughness: 0.45, metalness: 0, envMap: env, envMapIntensity: 0.4 }));
  pencil.add(body); pencil.position.set(40, DESK + pr * Math.cos(Math.PI / 6), 175); g.add(pencil);

  /* things to find */
  const big = grains.reduce((a, o) => (o.s > a.s && Math.abs(o.p.x + 6) < 30 ? o : a), grains[0]);
  const tg = new THREE.Object3D(); tg.position.copy(big.p); g.add(tg);
  K.target(tg, 'salt', big.s * 0.7, 45);

  // the lamp glow is not fogged (it reads as a light source far away), so it fades by itself as the haze thickens
  const fog = K.fog, lm = lamp.material, lc = lampCore.material;
  return { update() { const d = fog ? fog.density : 0.0075, k = 1 - Math.min(1, Math.max(0, (d - 0.009) / 0.016)), e = k * k * (3 - 2 * k); lm.opacity = 0.9 * e; lc.opacity = e; },
    quality(q) { dust.geometry.setDrawRange(0, Math.floor(dm.length / 7 * q)); } };
}

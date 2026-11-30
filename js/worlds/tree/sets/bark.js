// SET 3 — sideways through a ray: brick-like living ray cells, growth-ring walls (earlywood / latewood),
// the green cambium, phloem tubes with sugar sinking, cork, then a crack that opens into a sunlit bark fissure
// with moss cushions, moss capsules on stalks and lichen rosettes.
import * as THREE from 'three';
import { rnd, rr, merge, smoothIco, lumpy, translucent, particles, shaft, glowSprite, n3 } from '../util.js';
import { pipeMaterial } from './xylem.js';

function annulus(rIn, rOut, thick, seg = 64) {
  // thick disc with a rounded hole, axis = +Y
  const pr = [], lip = thick / 2;
  pr.push(new THREE.Vector2(rOut, -lip));
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; pr.push(new THREE.Vector2(rIn + lip - Math.cos(a) * lip, Math.sin(a) * lip)); }
  pr.push(new THREE.Vector2(rOut, lip));
  const g = new THREE.LatheGeometry(pr.reverse(), seg); const uv = g.attributes.uv, P = g.attributes.position;
  for (let i = 0; i < uv.count; i++) { const x = P.getX(i), z = P.getZ(i), y = P.getY(i); const r = Math.hypot(x, z); uv.setXY(i, x / 6 + y * 0.05, z / 6 + (r < rIn + thick ? y / 6 : 0)); }
  return g;
}

export function buildBark(W) {
  const { T, U, MARKS, frameAt, mkF, dist, time, sunDir, L } = W;
  const g = new THREE.Group(); g.name = 'ray';
  const O = new THREE.Vector3(MARKS.rayIn.x, MARKS.rayIn.y, MARKS.rayIn.z), h = MARKS.rayIn.h;
  const D = new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3().crossVectors(D, Y);
  const at = (sAlong, side, up) => O.clone().addScaledVector(D, sAlong).addScaledVector(S, side).addScaledVector(Y, up);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), col = new THREE.Color();
  const qD = new THREE.Quaternion().setFromUnitVectors(Y, D);
  const rayLen = MARKS.stop2.s - MARKS.rayIn.s;          // ~62 m

  // --- ray parenchyma: plump brick cells lining the passage (alive, so they glow softly)
  const rayMat = translucent(new THREE.MeshPhysicalMaterial({ map: T.cell.map, normalMap: T.cell.normal, color: 0xf0dcb0, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 1 }), { color: 0xffc27a, base: 0.1, rim: 0.45, back: 0.3, sunDir, key: 'ray' });
  const brick = new THREE.CapsuleGeometry(1, 2.6, 4, 12); const bricks = new THREE.InstancedMesh(brick, rayMat, 200); let bk = 0;
  for (let sA = -4; sA < rayLen - 10 && bk < 200; sA += 4.7) {
    for (let j = 0; j < 12; j++) {
      const a = j / 12 * Math.PI * 2 + (Math.round(sA / 4.7) % 2) * 0.26, r = rr(3.9, 4.3), sz = rr(1.0, 1.25);
      p.copy(at(sA + rr(-0.4, 0.4), Math.cos(a) * r, Math.sin(a) * r)); s.set(sz, rr(0.9, 1.1), sz * rr(0.85, 1));
      bricks.setMatrixAt(bk, m4.compose(p, qD, s)); col.setRGB(rr(0.9, 1.05), rr(0.88, 1), rr(0.8, 0.95)); bricks.setColorAt(bk, col); bk++;
    }
  }
  bricks.count = bk; g.add(bricks);

  // --- growth rings: each year = a wide pale earlywood wall then a thin dark latewood wall
  const ringStart = 10, years = 6, yearW = 6.2;
  const earlyMat = new THREE.MeshPhysicalMaterial({ map: T.wood.map, normalMap: T.wood.normal, color: 0xe6c38a, roughness: 0.5, clearcoat: 0.25, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const lateTex = T.wood.map.clone(); lateTex.repeat.set(2.5, 2.5); lateTex.needsUpdate = true;
  const lateMat = new THREE.MeshPhysicalMaterial({ map: lateTex, normalMap: T.wood.normal, color: 0x7a4a24, roughness: 0.45, clearcoat: 0.3, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const early = new THREE.InstancedMesh(annulus(5.0, 38, 2.4), earlyMat, years), late = new THREE.InstancedMesh(annulus(5.2, 38, 0.9), lateMat, years);
  for (let y = 0; y < years; y++) {
    early.setMatrixAt(y, m4.compose(at(ringStart + y * yearW, 0, 0), qD, s.set(1, 1, 1)));
    late.setMatrixAt(y, m4.compose(at(ringStart + y * yearW + 3.4, 0, 0), qD, s.set(1, 1, 1)));
  }
  g.add(early, late);
  // earlywood vessels between ring walls (big pores in spring wood)
  const ew = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), pipeMaterial(time, sunDir, { liquid: 0x3a2c18, rim: 0xffd8a0, band: 0xe8c890, pitch: 1.6 }), 60); let ek = 0;
  for (let y = 0; y < years; y++) for (let i = 0; i < 10; i++) {
    const side = (i % 2 ? 1 : -1) * rr(6.5, 24), sA = ringStart + y * yearW + 1.7 + rr(-0.3, 0.3) - 0.0;
    const r = rr(0.5, 0.9); ew.setMatrixAt(ek, m4.compose(at(sA, side, 0), q.identity(), s.set(r, 70, r))); col.setRGB(rnd() < 0.5 ? 1 : 0, 1, 1); ew.setColorAt(ek, col); ek++;
  }
  ew.count = ek; g.add(ew);

  // --- cambium (thin, wet, bright green-white growing layer)
  const sCamb = ringStart + years * yearW + 1.5;
  const camb = new THREE.Mesh(annulus(5.0, 38, 0.6), translucent(new THREE.MeshPhysicalMaterial({ map: T.cell.map, color: 0xd8f0b0, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.15, side: THREE.DoubleSide }), { color: 0xc8ff90, base: 0.25, rim: 0.4, back: 0.3, sunDir, key: 'camb' }));
  camb.position.copy(at(sCamb, 0, 0)); camb.quaternion.copy(qD); g.add(camb);
  // --- phloem: living sieve tubes, sugar sap sinking toward the roots
  const ph = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), pipeMaterial(time, sunDir, { liquid: 0x3c4a1c, rim: 0xe8f0a0, band: 0xd8e090, pitch: 3.5, flow: -1 }), 40); let pk = 0;
  for (let i = 0; i < 40; i++) {
    const side = (i % 2 ? 1 : -1) * rr(5.6, 20), sA = sCamb + 1.5 + rr(0, 5.5); const r = rr(0.6, 1.1);
    ph.setMatrixAt(pk, m4.compose(at(sA, side, 0), q.identity(), s.set(r, 70, r))); col.setRGB(0, 1, 1); ph.setColorAt(pk, col); pk++;
  }
  g.add(ph);
  const sugar = particles({ count: 260, size: 0.09, color: 0xffc860, span: 30, speed: 0.35, kind: 2, time, opacity: 0.9,
    place: () => { const v = at(sCamb + 1.5 + rr(0, 5.5), (rnd() < 0.5 ? 1 : -1) * rr(5, 18), 0); return [v.x, v.y, v.z]; } });
  g.add(sugar);
  // --- cork: dark outer bark layers with the crack you squeeze through
  const sCork = sCamb + 8;
  const corkMat = new THREE.MeshStandardMaterial({ map: T.bark.map, normalMap: T.bark.normal, normalScale: new THREE.Vector2(2, 2), color: 0x8a6a50, roughness: 0.85, side: THREE.DoubleSide });
  for (let k = 0; k < 2; k++) {
    const cg = annulus(4.2 + k * 0.6, 40, 1.6, 48); const P = cg.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z); const kk = 1 + 0.25 * (n3(x * 0.4, z * 0.4, k) - 0.5) * Math.min(1, 8 / r); P.setX(i, x * kk); P.setZ(i, z * kk * (r < 7 ? 1.5 : 1)); }
    cg.computeVertexNormals(); const cm = new THREE.Mesh(cg, corkMat); cm.position.copy(at(sCork + k * 2.2, 0, 0)); cm.quaternion.copy(qD); g.add(cm);
  }
  // daylight pouring in through the crack
  const crackC = at(sCork + 3, 0, 0);
  g.add(shaft(crackC.clone().addScaledVector(D, 4).add(new THREE.Vector3(0, 2.5, 0)), crackC.clone().addScaledVector(D, -16).add(new THREE.Vector3(0, -2, 0)), 2.6, 4.5, time, 0xfff0d0));
  const hole = glowSprite(0xfff4e0, 5, 0.3); hole.position.copy(crackC.clone().addScaledVector(D, -1)); g.add(hole);

  // --- outside: a deep bark fissure, built along the route (cliffs of bark either side, open sky above)
  const fg = new THREE.Group(); fg.name = 'fissure';
  const ua = U.stop2 - 5 / L, ub = U.branchIn + 22 / L; const f = mkF(); const rows = Math.ceil((ub - ua) * L / 0.9), cols = 48;
  const prof = []; // lateral, height pairs for w in [-1,1]
  for (let j = 0; j <= cols; j++) {
    const w = j / cols * 2 - 1, aw = Math.abs(w), sg = Math.sign(w) || 1; let x, y;
    if (aw < 0.16) { x = w / 0.16 * 2.3; y = -3.2 + 0.3 * Math.cos(w * 9); }
    else if (aw < 0.62) { const t = (aw - 0.16) / 0.46; x = sg * (2.3 + 1.6 * t + 0.9 * Math.sin(t * 3.1)); y = -3.2 + 14 * t; }
    else { const t = (aw - 0.62) / 0.38; x = sg * (4.6 + 16 * t); y = 10.8 + 1.6 * Math.sin(t * 2.6) - 3 * t * t; }
    prof.push([x, y]);
  }
  const pos = [], uv = [], idx = []; let profLen = [0];
  for (let j = 1; j <= cols; j++) profLen.push(profLen[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
  const fwd = new THREE.Vector3(), lat = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    const u = ua + (ub - ua) * i / rows; frameAt(u, f); fwd.set(f.T.x, 0, f.T.z).normalize(); lat.crossVectors(fwd, Y);
    for (let j = 0; j <= cols; j++) {
      const [x, y] = prof[j]; const ridge = 0.7 * (n3(i * 0.05, j * 0.3, 5) - 0.5) + 0.5 * (n3(i * 0.3, j * 0.6, 6) - 0.5);
      const wall = Math.abs(j / cols * 2 - 1) > 0.16 && Math.abs(j / cols * 2 - 1) < 0.62 ? 1 : 0.4;
      p.copy(f.pos).addScaledVector(lat, x + Math.sign(x) * ridge * 1.6 * wall).addScaledVector(Y, y + ridge * (1 - wall) * 1.2);
      pos.push(p.x, p.y, p.z); uv.push(profLen[j] / 9, i * 0.9 / 9);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const fGeo = new THREE.BufferGeometry(); fGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fGeo.setIndex(idx); fGeo.computeVertexNormals();
  const barkMat = new THREE.MeshStandardMaterial({ map: T.bark.map, normalMap: T.bark.normal, normalScale: new THREE.Vector2(2.2, 2.2), roughness: 0.88, color: 0xc0a890, side: THREE.DoubleSide, envMapIntensity: 0.7 });
  fg.add(new THREE.Mesh(fGeo, barkMat));
  // surface sampler for scattering moss and lichen on the fissure (by profile zone)
  const sample = (jMin, jMax) => { const i = Math.floor(rnd() * rows), j = jMin + Math.floor(rnd() * (jMax - jMin)); const k = i * (cols + 1) + j; return { k, p: new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]) }; };
  const NA = fGeo.attributes.normal, nrm = new THREE.Vector3();
  // moss cushions (sheen = soft velvety highlight)
  const mossMat = new THREE.MeshPhysicalMaterial({ map: T.moss.map, normalMap: T.moss.normal, normalScale: new THREE.Vector2(0.7, 0.7), color: 0xffffff, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xd8ff80), sheenRoughness: 0.45, envMapIntensity: 0.6 });
  T.moss.map.repeat.set(7, 7); T.moss.normal.repeat.set(7, 7);
  const moss = new THREE.InstancedMesh(lumpy(smoothIco(1, 2), 0.22, 1.8, 41), mossMat, 170); let mk = 0;
  const setas = [], caps = [];
  for (let i = 0; i < 400 && mk < 170; i++) {
    const zone = rnd(); const sm = zone < 0.55 ? sample(cols * 0.3 | 0, cols * 0.7 | 0) : sample(0, cols + 1);
    if (dist(sm.p) < 2.2) continue; nrm.fromBufferAttribute(NA, sm.k);
    const sz = rr(0.5, 1.5); q.setFromUnitVectors(Y, nrm); e.set(0, rnd() * 6, 0); q.multiply(new THREE.Quaternion().setFromEuler(e)); s.set(sz * rr(1.3, 2), sz * 0.32, sz * rr(1.3, 2));
    moss.setMatrixAt(mk, m4.compose(sm.p.clone().addScaledVector(nrm, -sz * 0.08), q, s)); col.setHSL(rr(0.2, 0.27), rr(0.45, 0.7), rr(0.3, 0.45)); moss.setColorAt(mk++, col);
    if (rnd() < 0.5) for (let c = 0; c < 3; c++) { const base = sm.p.clone().addScaledVector(nrm, sz * 0.3).add(new THREE.Vector3(rr(-0.6, 0.6), 0, rr(-0.6, 0.6)).multiplyScalar(sz)); setas.push([base, nrm.clone().add(new THREE.Vector3(rr(-0.3, 0.3), 0.6, rr(-0.3, 0.3))).normalize(), rr(1.2, 2.8)]); }
  }
  moss.count = mk; fg.add(moss);
  // moss sporophytes: thin red-brown stalks with capsules
  const setaG = new THREE.CylinderGeometry(0.025, 0.04, 1, 5, 1, true); setaG.translate(0, 0.5, 0);
  const seta = new THREE.InstancedMesh(setaG, new THREE.MeshStandardMaterial({ color: 0x8a3a1c, roughness: 0.5 }), setas.length);
  const capG = new THREE.SphereGeometry(1, 10, 8); capG.scale(0.13, 0.32, 0.13);
  const cap = new THREE.InstancedMesh(capG, new THREE.MeshPhysicalMaterial({ color: 0x9a8a3a, roughness: 0.3, clearcoat: 0.8 }), setas.length);
  setas.forEach(([b, d, l], i) => { q.setFromUnitVectors(Y, d); seta.setMatrixAt(i, m4.compose(b, q, s.set(1, l, 1))); const tip = b.clone().addScaledVector(d, l); e.set(0.4, 0, 0.3); cap.setMatrixAt(i, m4.compose(tip, q, s.set(1, 1, 1))); });
  fg.add(seta, cap);
  // lichen rosettes: lobed, pale grey-green crusts on the upper walls and plate tops
  const lobe = new THREE.Shape(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, r = 1 + 0.22 * Math.sin(a * 7) + 0.1 * Math.sin(a * 13 + 1); i ? lobe.lineTo(Math.cos(a) * r, Math.sin(a) * r) : lobe.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const lg = new THREE.ShapeGeometry(lobe, 2); lg.rotateX(-Math.PI / 2); const LP = lg.attributes.position; for (let i = 0; i < LP.count; i++) { const r = Math.hypot(LP.getX(i), LP.getZ(i)); LP.setY(i, 0.12 * r * r - 0.02); } lg.computeVertexNormals();
  const lich = new THREE.InstancedMesh(lg, new THREE.MeshPhysicalMaterial({ map: T.epi.map, color: 0xc4d0a8, roughness: 0.75, sheen: 0.5, sheenColor: new THREE.Color(0xe8f0d0), side: THREE.DoubleSide }), 110); let lk = 0;
  for (let i = 0; i < 400 && lk < 110; i++) {
    const sm = rnd() < 0.5 ? sample(0, cols * 0.22 | 0) : sample(cols * 0.78 | 0, cols + 1); if (dist(sm.p) < 2) continue;
    nrm.fromBufferAttribute(NA, sm.k); q.setFromUnitVectors(Y, nrm); const sz = rr(0.4, 1.4); lich.setMatrixAt(lk++, m4.compose(sm.p.addScaledVector(nrm, 0.05), q, s.set(sz, sz, sz)));
  }
  lich.count = lk; fg.add(lich);
  // sunbeams slanting into the fissure + dust sparkling in them
  frameAt(U.stop2 + 6 / L, f); const sunV = new THREE.Vector3(f.T.x * 0.5, 1, f.T.z * 0.5).add(lat.clone().multiplyScalar(0.55)).normalize();
  for (let i = 0; i < 3; i++) { const c = f.pos.clone().addScaledVector(f.T, rr(-2, 16)).add(new THREE.Vector3(0, -2, 0)); fg.add(shaft(c.clone().addScaledVector(sunV, 30), c.clone().addScaledVector(sunV, -6), rr(1.2, 2), rr(2.5, 3.5), time, 0xfff0d0)); }
  fg.add(particles({ count: 500, size: 0.06, color: 0xfff0c8, span: 8, speed: 0.2, kind: 3, time, opacity: 0.8,
    place: () => { frameAt(ua + (ub - ua) * rnd(), f); const v = f.pos.clone().add(new THREE.Vector3(rr(-3, 3), rr(-2, 8), rr(-3, 3))); return [v.x, v.y, v.z]; } }));

  return {
    parts: [{ group: g, range: [U.helixTop - 0.06, U.stop2 + 0.05] }, { group: fg, range: [U.rayIn + 0.03, U.leafIn + 0.02] }],
    sun: [[4, sunV], [5, sunV]]
  };
}

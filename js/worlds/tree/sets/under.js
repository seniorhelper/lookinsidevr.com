// SET 1 — underground: soil pore space between giant mineral grains, roots with root hairs,
// a glowing mycorrhizal fungus network, wet water films, a shaft of light from a crack above.
import * as THREE from 'three';
import { rnd, rr, taperTube, merge, smoothIco, lumpy, translucent, particles, shaft, glowSprite, n3 } from '../util.js';

export function buildUnder(W) {
  const { T, U, frameAt, mkF, dist, time, sunDir, L } = W;
  const g = new THREE.Group(); g.name = 'under';
  const f = mkF(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m4 = new THREE.Matrix4(), e = new THREE.Euler();
  const u0 = -0.012, u1 = U.rootIn + 0.004, uStop = U.stop0;
  const cav = u => 8 + 9 * Math.exp(-((((u - uStop) * L) / 22) ** 2)) + 3 * Math.exp(-((((u - U.soilA) * L) / 12) ** 2));
  const pathPts = (a, b, step) => { const out = []; const n = Math.ceil((b - a) * L / step); for (let i = 0; i <= n; i++) { frameAt(a + (b - a) * i / n, f); out.push(f.pos.clone()); } return out; };

  // --- soil wall: the far boundary of the pore space, lumpy and grainy
  const shellPts = pathPts(u0, u1, 2.5);
  shellPts.forEach((v, i) => { v.y -= 2.5 * Math.sin(i / shellPts.length * Math.PI); });
  const shellG = taperTube(shellPts, t => cav(u0 + (u1 - u0) * t), 40, { noise: 0.32, nFreq: 0.12, uRep: 10, vScale: 9, step: 1.1, seed: 3 });
  const soilMat = new THREE.MeshStandardMaterial({ map: T.soil.map, normalMap: T.soil.normal, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.92, color: 0xb59a80, side: THREE.BackSide, envMapIntensity: 0.6 });
  g.add(new THREE.Mesh(shellG, soilMat));
  // soil surface with the hole the rain soaks into (seen while falling as rain)
  frameAt(0, f);
  const surf = new THREE.Mesh(new THREE.RingGeometry(cav(0) * 0.9, 90, 48, 4), new THREE.MeshStandardMaterial({ map: T.soil.map, normalMap: T.soil.normal, roughness: 1, color: 0x8a7258 }));
  surf.material.map = T.soil.map; surf.rotation.x = -Math.PI / 2; surf.position.set(f.pos.x, f.pos.y + 1.5, f.pos.z); g.add(surf);
  const surfUV = surf.geometry.attributes.uv; for (let i = 0; i < surfUV.count; i++) { const x = surf.geometry.attributes.position.getX(i), y = surf.geometry.attributes.position.getY(i); surfUV.setXY(i, x / 9, y / 9); }

  // --- mineral grains (sand / pebbles), two detail levels, instanced
  const grainMat = new THREE.MeshPhysicalMaterial({ map: T.pebble.map, normalMap: T.pebble.normal, roughness: 0.55, clearcoat: 0.55, clearcoatRoughness: 0.25, envMapIntensity: 1.2 });
  const big = new THREE.InstancedMesh(lumpy(smoothIco(1, 2), 0.14, 0.9, 7), grainMat, 150);
  const small = new THREE.InstancedMesh(lumpy(smoothIco(1, 1), 0.2, 1.6, 9), grainMat, 520);
  const col = new THREE.Color(); const grains = [];
  function placeGrains(mesh, n, sMin, sMax, pow) {
    let k = 0, tries = 0;
    while (k < n && tries++ < n * 30) {
      const u = u0 + (u1 - u0) * rnd(); frameAt(u, f); const R = cav(u); const sz = sMin + (sMax - sMin) * Math.pow(rnd(), pow);
      const a = rnd() * Math.PI * 2, d = rr(3.0 + sz, R + sz * 0.3);
      p.copy(f.pos).addScaledVector(f.N, Math.cos(a) * d).addScaledVector(f.B, Math.sin(a) * d);
      if (dist(p, Math.max(0, u - 0.06), Math.min(1, u + 0.06)) < sz * 0.95 + 2.4) continue;
      e.set(rnd() * 6, rnd() * 6, rnd() * 6); q.setFromEuler(e); s.set(sz * rr(0.8, 1.25), sz * rr(0.6, 1), sz * rr(0.8, 1.2));
      mesh.setMatrixAt(k, m4.compose(p, q, s));
      // real sand is a mix of minerals: glassy quartz, pink-cream feldspar, iron-stained grains and a few dark ones
      const kind = rnd(), v = rr(0.85, 1.1);
      if (kind < 0.36) col.setRGB(1.05 * v, 1.02 * v, 0.96 * v); else if (kind < 0.56) col.setRGB(1.0 * v, 0.8 * v, 0.66 * v);
      else if (kind < 0.8) col.setRGB(0.92 * v, 0.56 * v, 0.3 * v); else if (kind < 0.92) col.setRGB(0.36 * v, 0.33 * v, 0.31 * v); else col.setRGB(0.62 * v, 0.5 * v, 0.4 * v);
      mesh.setColorAt(k, col); grains.push([p.clone(), sz]); k++;
    }
    mesh.count = k; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  placeGrains(big, 150, 1.6, 5.5, 1.5); placeGrains(small, 520, 0.25, 1.6, 2);
  g.add(big, small);

  // --- water films: beads of water clinging to grains (that's you and your friends)
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xcfe9ff, roughness: 0.03, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.5, envMapIntensity: 2.2, emissive: 0x0a1c2a }), 160);
  let dk = 0; for (let i = 0; i < grains.length && dk < 160; i += 3) {
    const [c, sz] = grains[i]; if (sz < 0.6) continue; const r = sz * rr(0.12, 0.3);
    p.set(rr(-0.5, 0.5), 1, rr(-0.5, 0.5)).normalize(); p.multiplyScalar(sz * 0.82).add(c); s.set(r * 1.3, r * 0.7, r * 1.3); q.identity();
    drops.setMatrixAt(dk++, m4.compose(p, q, s));
  }
  drops.count = dk; g.add(drops);
  // capillary water: where two grains nearly touch, water hangs between them as a waisted bridge with curved
  // (meniscus) surfaces - this is how most water actually sits in moist soil
  const brG = (() => { const pr = []; for (let i = 0; i <= 6; i++) { const t = i / 6, y = t - 0.5; pr.push(new THREE.Vector2(0.38 + 0.62 * (2 * y) ** 2, y)); } return new THREE.LatheGeometry(pr, 10); })();
  const bridges = new THREE.InstancedMesh(brG, drops.material, 140); let bk = 0; const ax = new THREE.Vector3(), yUp = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < grains.length && bk < 140; i++) for (let j = i + 1; j < grains.length && bk < 140; j++) {
    const [ca, ra] = grains[i], [cb, rb] = grains[j]; const d = ca.distanceTo(cb), gap = d - (ra + rb) * 0.85;
    if (gap > Math.min(ra, rb) * 0.35 || gap < -Math.min(ra, rb) * 0.2) continue;
    const rn = Math.min(ra, rb) * 0.42; ax.subVectors(cb, ca).normalize();
    const ea = ca.clone().addScaledVector(ax, ra * 0.7), eb = cb.clone().addScaledVector(ax, -rb * 0.7);
    p.addVectors(ea, eb).multiplyScalar(0.5); if (dist(p) < rn + 1.6) continue;
    q.setFromUnitVectors(yUp, ax); s.set(rn, Math.max(0.05, ea.distanceTo(eb)), rn); bridges.setMatrixAt(bk++, m4.compose(p, q, s));
  }
  bridges.count = bk; g.add(bridges);

  // --- roots: tapered, wet, crossing the cavern
  const rootMat = new THREE.MeshPhysicalMaterial({ map: T.root.map, normalMap: T.root.normal, normalScale: new THREE.Vector2(1.4, 1.4), color: 0xd8b890, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 1 });
  const rootGeos = [], rootPaths = [];
  for (let r = 0; r < 9; r++) {
    for (let tries = 0; tries < 30; tries++) {
      const u = u0 + 0.01 + (u1 - u0 - 0.02) * (r + rnd()) / 9; frameAt(u, f); const rad = rr(0.7, 2.2);
      const a = rnd() * Math.PI * 2, off = rad + rr(3.2, 6.5);
      const c = f.pos.clone().addScaledVector(f.N, Math.cos(a) * off).addScaledVector(f.B, Math.sin(a) * off);
      const dir = f.T.clone().multiplyScalar(rr(-0.4, 0.4)).addScaledVector(f.N, Math.sin(a)).addScaledVector(f.B, -Math.cos(a)).normalize();
      const pts = []; for (let k = -4; k <= 4; k++) pts.push(c.clone().addScaledVector(dir, k * 5).add(new THREE.Vector3(n3(k, r, 1) - 0.5, n3(k, r, 2) - 0.5, n3(k, r, 3) - 0.5).multiplyScalar(5)));
      if (pts.some(v => dist(v, Math.max(0, u - 0.08), Math.min(1, u + 0.08)) < rad + 2.3)) continue;
      rootGeos.push(taperTube(pts, t => rad * (1 - 0.55 * t) * (1 + 0.1 * Math.sin(t * 30)), 12, { noise: 0.12, nFreq: 0.6, uRep: 2, vScale: 6, step: 0.7, seed: r }));
      rootPaths.push({ pts, rad }); break;
    }
  }
  // the main root you dive into (its open end is the way in)
  const mainPts = pathPts(U.rootIn - 6 / L, U.xylemIn + 4 / L, 2);
  const mainOut = taperTube(mainPts, () => 4.9, 28, { noise: 0.06, nFreq: 0.3, uRep: 6, vScale: 6, step: 0.9, seed: 21 });
  rootGeos.push(mainOut);
  const roots = new THREE.Mesh(merge(rootGeos), rootMat); g.add(roots);

  // --- root hairs: single-cell hairs bristling from the roots
  // root hairs: one long cell each, gently curved, pale and see-through (thick enough not to shimmer)
  const hairs = new THREE.InstancedMesh((() => { const c = new THREE.CylinderGeometry(0.012, 0.026, 1, 4, 3, true); c.translate(0, 0.5, 0);
      const P = c.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) + 0.14 * y * y); } c.computeVertexNormals(); return c; })(),
    translucent(new THREE.MeshStandardMaterial({ color: 0xd8cdb4, roughness: 0.5 }), { color: 0xffeccc, base: 0.03, rim: 0.3, back: 0.35, sunDir, key: 'hair' }), 3400);
  let hk = 0; const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
  const addHairs = (geo, n, lenMin, lenMax) => {
    const P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < n && hk < 3400; i++) {
      const j = Math.floor(rnd() * P.count); p.fromBufferAttribute(P, j); nrm.fromBufferAttribute(N, j);
      nrm.x += rr(-0.5, 0.5); nrm.y += rr(-0.5, 0.5); nrm.z += rr(-0.5, 0.5); nrm.normalize();
      const len = rr(lenMin, lenMax); const tip = p.clone().addScaledVector(nrm, len);
      if (dist(tip) < 1.3) continue;
      q.setFromUnitVectors(up, nrm); s.set(1, len, 1); hairs.setMatrixAt(hk++, m4.compose(p, q, s));
    }
  };
  rootGeos.slice(0, -1).forEach(rg => addHairs(rg, 300, 0.3, 1.4)); addHairs(mainOut, 500, 0.4, 1.6);
  hairs.count = hk; g.add(hairs);

  // --- mycorrhizal fungus: silvery hyphae threads, nutrients pulsing along them (soft, slow glow)
  const hyGeos = [], hyStarts = [];
  for (let h = 0; h < 110; h++) {
    const rp = rootPaths.length ? rootPaths[h % rootPaths.length] : null; let c;
    if (rp && rnd() < 0.75) { c = rp.pts[2 + Math.floor(rnd() * 5)].clone(); c.x += rr(-1, 1) * rp.rad; c.y += rr(-1, 1) * rp.rad; c.z += rr(-1, 1) * rp.rad; }
    else { frameAt(u0 + (u1 - u0) * rnd(), f); c = f.pos.clone().addScaledVector(f.N, rr(-7, 7)).addScaledVector(f.B, rr(-7, 7)); }
    const dir = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const pts = [c.clone()];
    for (let k = 0; k < 26; k++) {
      dir.x += rr(-0.45, 0.45); dir.y += rr(-0.45, 0.45); dir.z += rr(-0.45, 0.45); dir.normalize();
      c.addScaledVector(dir, 0.8); if (dist(c) < 1.2) { dir.negate(); c.addScaledVector(dir, 1.6); } pts.push(c.clone());
    }
    hyGeos.push(taperTube(pts, t => 0.02 * (1 - 0.3 * t), 3, { step: 0.5, vScale: 1 })); if (h < 40) hyStarts.push(pts[13]);
  }
  const hyMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
    vertexShader: `#include <common>
#include <fog_pars_vertex>
varying float vAlong; varying vec3 vN; varying float vSeed;
void main(){ vAlong = uv.y; vN = normalize(normalMatrix * normal); vSeed = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float uTime; varying float vAlong; varying vec3 vN; varying float vSeed;
void main(){ float l = 0.55 + 0.45 * vN.y;
  float pulse = pow(0.5 + 0.5 * sin(vAlong * 0.55 - uTime * 0.9), 10.0);
  vec3 c = vec3(0.6, 0.56, 0.48) * l * 0.18 + vec3(1.0, 0.88, 0.66) * (0.01 + 0.16 * pulse);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`, fog: true
  });
  hyMat.uniforms.uTime = time;
  g.add(new THREE.Mesh(merge(hyGeos), hyMat));

  // finds near the first stop: a root covered in hairs, a fungus thread, (later) the endodermis ring
  { frameAt(uStop, f); let best = null, bd = 1e9; for (const rp of rootPaths) { const c = rp.pts[4]; const d = c.distanceTo(f.pos); if (d < bd) { bd = d; best = rp; } }
    if (best) { const a = new THREE.Object3D(); a.position.copy(best.pts[4]); g.add(a); W.targets.push([a, { tag: 'part', label: 'Root hairs', fact: 'Each root hair is one long skin cell of the root. Millions of them soak up water.', radius: best.rad + 1 }]); }
    let hb = null; bd = 1e9; for (const c of hyStarts) { const d = c.distanceTo(f.pos); if (d > 2.5 && d < bd) { bd = d; hb = c; } }
    if (hb) { const a = new THREE.Object3D(); a.position.copy(hb); g.add(a); W.targets.push([a, { tag: 'life', label: 'Fungus threads', fact: 'These fungus threads trade water and minerals with the tree. The tree pays them in sugar.', radius: 1.2 }]); } }

  // --- light leaking down through a crack above the cavern, with motes in the beam
  frameAt(uStop, f);
  const beamTop = f.pos.clone().add(new THREE.Vector3(4, 20, -3)), beamBot = f.pos.clone().add(new THREE.Vector3(-2, -8, 2));
  const beam = shaft(beamTop, beamBot, 1.0, 5.0, time, 0xffd8a0); g.add(beam);
  const beam2 = shaft(beamTop.clone().add(new THREE.Vector3(1.5, 0, 1)), beamBot.clone().add(new THREE.Vector3(5, 2, 3)), 0.6, 2.5, time, 0xffe2b8); g.add(beam2);
  const crack = glowSprite(0xffe0b0, 9, 0.55); crack.position.copy(beamTop); g.add(crack);
  const beamDir = beamTop.clone().sub(beamBot).normalize();
  const bm = particles({ count: 260, size: 0.05, color: 0xffe2b0, span: 6, speed: 0.25, kind: 3, time, opacity: 0.9,
    place: () => { const t = rnd(); const r = (1 + 4 * (1 - t)) * Math.sqrt(rnd()); const a = rnd() * 6.28; const c = beamBot.clone().lerp(beamTop, t * 0.8);
      const ax = new THREE.Vector3(1, 0, 0).cross(beamDir).normalize(), bx = beamDir.clone().cross(ax); c.addScaledVector(ax, Math.cos(a) * r).addScaledVector(bx, Math.sin(a) * r); return [c.x, c.y, c.z]; } });
  g.add(bm);
  const motes = particles({ count: 600, size: 0.04, color: 0xc8a070, span: 8, speed: 0.2, kind: 0, time, opacity: 0.6,
    place: () => { frameAt(u0 + (u1 - u0 + 0.04) * rnd(), f); const a = rnd() * 6.28, d = rr(0.8, 6); p.copy(f.pos).addScaledVector(f.N, Math.cos(a) * d).addScaledVector(f.B, Math.sin(a) * d); return [p.x, p.y, p.z]; } });
  g.add(motes);

  // --- inside the root: cortex cells you squeeze between, then the endodermis band
  const rg = new THREE.Group(); rg.name = 'rootIn';
  const innerPts = pathPts(U.rootIn - 3 / L, U.xylemIn + 6 / L, 2);
  const inner = taperTube(innerPts, () => 4.6, 28, { noise: 0.05, nFreq: 0.4, uRep: 8, vScale: 5, step: 0.9 });
  const cortexMat = translucent(new THREE.MeshPhysicalMaterial({ map: T.cell.map, normalMap: T.cell.normal, color: 0xe6cfa0, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, side: THREE.BackSide }), { color: 0xffc070, base: 0.12, rim: 0.35, back: 0.2, sunDir, key: 'cortex' });
  rg.add(new THREE.Mesh(inner, cortexMat));
  const cellMat = translucent(new THREE.MeshPhysicalMaterial({ map: T.cell.map, normalMap: T.cell.normal, color: 0xead6a8, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25 }), { color: 0xffc888, base: 0.15, rim: 0.5, back: 0.3, sunDir, key: 'cortexCell' });
  const cells = new THREE.InstancedMesh(lumpy(smoothIco(1, 2), 0.08, 1.2, 31), cellMat, 380); let ck = 0;
  for (let u = U.rootIn - 1 / L; u < U.xylemIn + 4 / L && ck < 380; u += 1.5 / L) {
    frameAt(u, f); for (let j = 0; j < 11; j++) {
      const a = j / 11 * Math.PI * 2 + (ck % 2) * 0.28, r = rr(3.3, 4.1), sz = rr(0.95, 1.35);
      p.copy(f.pos).addScaledVector(f.N, Math.cos(a) * r).addScaledVector(f.B, Math.sin(a) * r);
      e.set(rnd() * 3, rnd() * 3, rnd() * 3); q.setFromEuler(e); s.set(sz, sz * 0.85, sz * 1.25); cells.setMatrixAt(ck++, m4.compose(p, q, s));
    }
  }
  cells.count = ck; rg.add(cells);
  frameAt(U.xylemIn - 1 / L, f);
  const endo = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.7, 10, 40), new THREE.MeshPhysicalMaterial({ color: 0xb8642a, roughness: 0.4, clearcoat: 0.8, emissive: 0x401808 }));
  endo.position.copy(f.pos); endo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.T); rg.add(endo);
  W.targets.push([endo, { tag: 'part', label: 'Endodermis', fact: 'This ring of cells is a checkpoint. Water and minerals must pass through its cells to reach the xylem.', radius: 4 }]);

  return {
    parts: [{ group: g, range: [0.962, U.rootIn + 0.03] }, { group: rg, range: [U.stop0, U.xylemIn + 0.06] }],
    sun: [[0, beamDir], [1, beamDir]]
  };
}

// SET 4 — inside the leaf: a street between sunlit palisade cells (green towers) under the clear upper epidermis,
// chloroplasts drifting along the cell walls, then down through the airy spongy layer to a stoma (two guard cells).
import * as THREE from 'three';
import { rnd, rr, smoothIco, lumpy, translucent, particles, shaft, glowSprite } from '../util.js';

export function buildLeaf(W) {
  const { T, U, MARKS, frameAt, mkF, dist, time, sunDir, L } = W;
  const g = new THREE.Group(); g.name = 'leaf';
  const f = mkF(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), col = new THREE.Color();
  const Y = new THREE.Vector3(0, 1, 0), yS = MARKS.stop3.y;   // street height
  const yTop = yS + 6.2, yBot = yS - 5.2;

  // --- palisade cells: tall plump translucent green columns, lit from the top
  const palMat = translucent(new THREE.MeshPhysicalMaterial({ map: T.chloro.map, normalMap: T.chloro.normal, normalScale: new THREE.Vector2(0.45, 0.45), color: 0x8cbc5c, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3, envMapIntensity: 0.9 }),
    { color: 0xd8f0a0, base: 0.02, rim: 0.32, back: 0.25, y0: yS - 1, y1: yTop + 1, top: 0.4, sunDir, key: 'pal', time,
      // cytoplasmic streaming: the chloroplast layer creeps slowly along each cell, each cell its own way
      extra: sh => { sh.uniforms.uTime = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <uv_vertex>', `#include <uv_vertex>
  #if defined(USE_INSTANCING) && defined(USE_MAP)
  { float sp = (fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23) - 0.5) * 0.02; vMapUv.y += uTime * sp;
  #ifdef USE_NORMALMAP
    vNormalMapUv.y += uTime * sp;
  #endif
  }
  #endif`); } });
  T.chloro.map.repeat.set(3, 6); T.chloro.normal.repeat.set(3, 6);
  const capG = new THREE.CapsuleGeometry(1, 6.4, 3, 11);
  const pal = new THREE.InstancedMesh(capG, palMat, 560); let pk = 0; const near = [];
  const uA = U.leafIn + 2 / L, uB = U.palB + 6 / L;
  for (let u = uA; u < uB && pk < 560; u += 2.75 / L) {
    frameAt(u, f); const lat = new THREE.Vector3().crossVectors(f.T, Y).normalize();
    for (let j = 0; j < 6; j++) for (const sd of [-1, 1]) {
      const off = sd * (3.3 + j * 2.7 + rr(-0.25, 0.25)); const r = rr(1.1, 1.35), hh = rr(0.95, 1.12);
      p.copy(f.pos).addScaledVector(lat, off).addScaledVector(f.T, rr(-0.5, 0.5)); p.y = yS + 0.3 + rr(-0.4, 0.4);
      if (dist(p, uA - 0.02, uB + 0.02) < r + 1.7) continue;
      e.set(rr(-0.04, 0.04), rnd() * 6, rr(-0.04, 0.04)); q.setFromEuler(e); s.set(r, hh * 1.18, r);
      pal.setMatrixAt(pk, m4.compose(p, q, s)); col.setRGB(rr(0.85, 1.05), rr(0.92, 1.05), rr(0.8, 1)); pal.setColorAt(pk, col);
      if (j < 2) near.push([p.clone(), r, hh * 1.18 * 4.2]); pk++;
    }
  }
  pal.count = pk; g.add(pal);

  // --- chloroplasts: glossy green lozenges pressed against the walls of the nearest cells, slowly streaming
  const chlG = smoothIco(1, 1); chlG.scale(0.26, 0.08, 0.17);
  const chlMat = new THREE.MeshPhysicalMaterial({ color: 0x2a8424, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x0c3a08, envMapIntensity: 1.4 });
  const PER = 12, NCH = Math.min(1800, near.length * PER); const chl = new THREE.InstancedMesh(chlG, chlMat, NCH); const aCell = new Float32Array(NCH * 4); let ck = 0;
  for (const [c, r, hh] of near) for (let k = 0; k < PER && ck < NCH; k++) {
    const a = rnd() * Math.PI * 2, y = rr(-hh * 0.8, hh * 0.8); p.set(c.x + Math.cos(a) * r * 0.985, c.y + y, c.z + Math.sin(a) * r * 0.985);
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); const sz = rr(0.8, 1.2);
    chl.setMatrixAt(ck, m4.compose(p, q, s.set(sz, sz, sz))); aCell[ck * 4] = c.x; aCell[ck * 4 + 1] = c.z; aCell[ck * 4 + 2] = rnd() * 6.28; aCell[ck * 4 + 3] = rr(0.12, 0.3); ck++;
  }
  chl.count = ck;
  { frameAt(U.stop3, f); let best = null, bd = 1e9; for (const [c, r] of near) { const d = c.distanceTo(f.pos); if (d > r + 1 && d < bd) { bd = d; best = [c, r]; } }
    if (best) { const a = new THREE.Object3D(); a.position.copy(best[0]); a.position.y = yS + 1.2; g.add(a);
      W.targets.push([a, { tag: 'part', label: 'Chloroplasts', fact: 'Each green bead is a chloroplast. Inside, sunlight turns water and carbon dioxide into sugar.', radius: best[1] + 0.6 }]); } }
  chlG.setAttribute('aCell', new THREE.InstancedBufferAttribute(aCell, 4));
  chlMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell; uniform float uTime;')
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mat4 cim = instanceMatrix; float ang = 0.3 * sin(uTime * aCell.w + aCell.z);
    float cs = cos(ang), sn = sin(ang); mat4 R = mat4(cs, 0.0, -sn, 0.0, 0.0, 1.0, 0.0, 0.0, sn, 0.0, cs, 0.0, 0.0, 0.0, 0.0, 1.0);
    vec3 c = vec3(aCell.x, 0.0, aCell.y); vec3 t = cim[3].xyz - c; cim[3].xyz = vec3(0.0);
    cim = R * cim; t = (R * vec4(t, 0.0)).xyz; t.y += 0.25 * sin(uTime * 0.3 + aCell.z * 3.0); cim[3].xyz = c + t;
    mvPosition = cim * mvPosition;
  #endif
  mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
  };
  chlMat.customProgramCacheKey = () => 'chl';
  g.add(chl);

  // --- upper epidermis: clear waxy ceiling, glowing with the sunlight above it
  frameAt(U.stop3, f);
  const epiMat = new THREE.MeshPhysicalMaterial({ map: T.epi.map, normalMap: T.epi.normal, color: 0xd8f0c0, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x9ad870, emissiveIntensity: 0.55, side: THREE.DoubleSide });
  T.epi.map.repeat.set(14, 14); T.epi.normal.repeat.set(14, 14);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(110, 40), epiMat); ceil.rotation.x = Math.PI / 2; ceil.position.set(f.pos.x, yTop + 2.6, f.pos.z); g.add(ceil);
  // sun shafts down between the palisade cells
  for (let i = 0; i < 6; i++) {
    const u = uA + (uB - uA) * (i + 0.5) / 6; frameAt(u, f); const lat = new THREE.Vector3().crossVectors(f.T, Y).normalize();
    const c = f.pos.clone().addScaledVector(lat, rr(-2.2, 2.2)); c.y = yTop + 2;
    g.add(shaft(c, c.clone().add(new THREE.Vector3(rr(-1, 1), -14, rr(-1, 1))), rr(0.7, 1.1), rr(1.6, 2.4), time, 0xe8ffc0));
  }

  // --- spongy mesophyll: loose irregular cells with big air spaces (where gases move)
  const spMat = translucent(new THREE.MeshPhysicalMaterial({ map: T.chloro.map, normalMap: T.chloro.normal, normalScale: new THREE.Vector2(0.45, 0.45), color: 0x94bc6c, roughness: 0.4, clearcoat: 0.4, envMapIntensity: 1 }), { color: 0xd0f0a0, base: 0.03, rim: 0.35, back: 0.25, sunDir, key: 'sp' });
  const spNear = new THREE.InstancedMesh(lumpy(smoothIco(1, 2), 0.2, 0.9, 51), spMat, 140), spFar = new THREE.InstancedMesh(lumpy(smoothIco(1, 1), 0.22, 0.9, 53), spMat, 220);
  let sn = 0, sf = 0;
  const uSp0 = U.leafIn, uSp1 = U.stop4 + 3 / L;
  for (let i = 0; i < 3000 && (sn < 140 || sf < 220); i++) {
    const u = uSp0 + (uSp1 - uSp0) * rnd(); frameAt(u, f); const lat = new THREE.Vector3().crossVectors(f.T, Y).normalize();
    const sz = rr(1.4, 3.0);
    p.copy(f.pos).addScaledVector(lat, rr(-22, 22)).addScaledVector(f.T, rr(-3, 3));
    if (u < U.palB) p.y = rr(yBot - 9, yBot - 1); else p.y = f.pos.y + rr(-10, 10);
    if (p.y > yBot - 0.5 && u < U.palB + 0.01) continue;
    const d = dist(p, uSp0 - 0.02, uSp1 + 0.02); if (d < sz + 1.9) continue;
    e.set(rnd() * 6, rnd() * 6, rnd() * 6); q.setFromEuler(e); s.set(sz * rr(0.9, 1.4), sz * rr(0.7, 1), sz * rr(0.9, 1.3));
    m4.compose(p, q, s); col.setRGB(rr(0.85, 1.05), rr(0.9, 1.05), rr(0.8, 1));
    if (d < 9 && sn < 140) { spNear.setMatrixAt(sn, m4); spNear.setColorAt(sn++, col); } else if (sf < 220) { spFar.setMatrixAt(sf, m4); spFar.setColorAt(sf++, col); }
  }
  spNear.count = sn; spFar.count = sf; g.add(spNear, spFar);
  // gases drifting in the air spaces
  g.add(particles({ count: 450, size: 0.07, color: 0xe8ffd8, span: 10, speed: 0.22, kind: 0, time, opacity: 0.55,
    place: () => { frameAt(uSp0 + (uSp1 - uSp0) * rnd(), f); const v = f.pos.clone().add(new THREE.Vector3(rr(-5, 5), rr(-3, 3), rr(-5, 5))); return [v.x, v.y, v.z]; } }));

  // --- the stoma: lower epidermis wall across the route with a pore between two guard cells
  const sg = new THREE.Group(); sg.name = 'stoma';
  const uPore = U.stop4 + 5 / L; frameAt(uPore, f);
  const Tz = new THREE.Vector3(f.T.x, f.T.y * 0.4, f.T.z).normalize(); const X = new THREE.Vector3().crossVectors(Y, Tz).normalize(), Yw = new THREE.Vector3().crossVectors(Tz, X);
  const basis = new THREE.Matrix4().makeBasis(X, Yw, Tz); const qW = new THREE.Quaternion().setFromRotationMatrix(basis);
  const wall = new THREE.Shape(); wall.absarc(0, 0, 60, 0, Math.PI * 2, false);
  const holeP = new THREE.Path(); holeP.absellipse(0, 0, 2.0, 3.4, 0, Math.PI * 2, true); wall.holes.push(holeP);
  const wg = new THREE.ExtrudeGeometry(wall, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2, curveSegments: 48 });
  const wuv = wg.attributes.uv; for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wuv.getX(i) / 7, wuv.getY(i) / 7);
  wg.translate(0, 0, -0.5);
  const epiLow = new THREE.MeshPhysicalMaterial({ map: T.epi.map.clone(), normalMap: T.epi.normal, color: 0xcfe6b8, roughness: 0.25, clearcoat: 0.8, emissive: 0x2a4a20, emissiveIntensity: 0.5 });
  epiLow.map.repeat.set(1, 1); epiLow.map.needsUpdate = true;
  const wm = new THREE.Mesh(wg, epiLow); wm.position.copy(f.pos); wm.quaternion.copy(qW); sg.add(wm);
  const guardMat = translucent(new THREE.MeshPhysicalMaterial({ map: T.chloro.map, normalMap: T.chloro.normal, color: 0x9ce070, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.3 }), { color: 0xd0f8a0, base: 0.06, rim: 0.45, back: 0.5, sunDir, key: 'guard' });
  const gL = new THREE.Group(), gR = new THREE.Group(); gL.userData.dynamic = gR.userData.dynamic = true;
  const kid = new THREE.TorusGeometry(3.3, 1.25, 16, 32, Math.PI); kid.scale(1.15, 0.7, 1.1);
  const mL = new THREE.Mesh(kid, guardMat); mL.rotation.z = Math.PI / 2; gL.add(mL);
  const mR = new THREE.Mesh(kid, guardMat); mR.rotation.z = -Math.PI / 2; gR.add(mR);
  const guards = new THREE.Group(); guards.position.copy(f.pos); guards.quaternion.copy(qW); guards.add(gL, gR); sg.add(guards);
  W.targets.push([guards, { tag: 'part', label: 'Guard cells', fact: 'Two guard cells swell with water to open the pore, and go limp to close it.', radius: 4 }]);
  const outside = f.pos.clone().addScaledVector(Tz, 7);
  const glow = glowSprite(0xfff8e0, 14, 0.6); glow.position.copy(outside); sg.add(glow);
  sg.add(shaft(f.pos.clone().addScaledVector(Tz, 4), f.pos.clone().addScaledVector(Tz, -26).add(new THREE.Vector3(0, -2, 0)), 1.6, 5.5, time, 0xfff4d8));
  // water vapor puffing out through the pore
  const vap = particles({ count: 260, size: 0.22, color: 0xffffff, span: 14, speed: 0.3, kind: 0, time, opacity: 0.35,
    place: () => { const t = rnd(); const v = f.pos.clone().addScaledVector(Tz, -6 + t * 26).addScaledVector(X, rr(-2, 2) * (0.5 + t * 3)).addScaledVector(Yw, rr(-2, 2) * (0.5 + t * 3)); return [v.x, v.y, v.z]; } });
  sg.add(vap);

  return {
    parts: [{ group: g, range: [U.branchIn + 0.01, U.stop4 + 0.03] }, { group: sg, range: [U.palB, U.hazeOut + 0.012] }],
    sun: [],
    update(dt, t) { const o = 0.18 + 0.18 * Math.sin(t * 0.35); gL.position.x = -o; gR.position.x = o; }
  };
}

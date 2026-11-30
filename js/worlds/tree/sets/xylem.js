// SET 2 — the xylem: you spiral up inside one giant water-filled vessel. Its wall is a clear membrane with
// bordered pits and a double helix of thickening. Neighbour vessels stand side by side like glass organ pipes.
import * as THREE from 'three';
import { rnd, rr, taperTube, merge, translucent, particles, shaft } from '../util.js';

// opaque "liquid-filled glass pipe" look for instanced neighbour vessels (cheap: no overdraw)
export function pipeMaterial(time, sunDir, o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uSun: { value: new THREE.Vector3() }, uLiquid: { value: new THREE.Color(o.liquid ?? 0x3a3424) },
      uRim: { value: new THREE.Color(o.rim ?? 0xffe2a8) }, uBand: { value: new THREE.Color(o.band ?? 0xf0d8a0) }, uPitch: { value: o.pitch ?? 2.2 }, uFlow: { value: o.flow ?? 1 } }]),
    vertexShader: `#include <common>
#include <fog_pars_vertex>
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vV; varying vec3 vC; varying vec3 vAxisLocal;
void main(){ vUv = uv; vec4 lp = vec4(position, 1.0); mat4 im = mat4(1.0);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
  vC = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
  #endif
  vec4 wp = modelMatrix * im * lp; vW = wp.xyz; vAxisLocal = position;
  vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
  vec4 mvPosition = viewMatrix * wp; vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float uTime, uPitch, uFlow; uniform vec3 uSun, uLiquid, uRim, uBand; varying vec3 vN, vW, vV, vC, vAxisLocal; varying vec2 vUv;
void main(){
  vec3 N = normalize(vN); float nv = abs(dot(N, vV)); float fr = pow(1.0 - nv, 3.0);
  float along = vAxisLocal.y * (vC.g * 40.0 + 20.0);           // meters along the pipe (instance scale stored in colour)
  float kind = step(0.5, vC.r);                                  // 1 = helical, 0 = ringed
  float ph = fract(along / uPitch + kind * vUv.x * 2.0);
  float aa = fwidth(along / uPitch) * 1.5 + 0.01;
  float band = smoothstep(0.12 + aa, 0.12 - aa, abs(ph - 0.5) - 0.32);
  float ph2 = fract(along / uPitch - kind * vUv.x * 2.0 + 0.25); float band2 = smoothstep(0.12 + aa, 0.12 - aa, abs(ph2 - 0.5) - 0.34) * kind;
  float lit = 0.35 + 0.65 * max(0.0, dot(N, uSun));
  float flow = 0.5 + 0.5 * sin(along * 0.35 - uTime * 0.7 * uFlow + vUv.x * 6.2832 * 2.0);
  vec3 col = uLiquid * (0.35 + 0.5 * lit) * (0.8 + 0.3 * flow) * (0.55 + 0.6 * nv);
  col += uBand * band * (0.25 + 0.55 * lit) * (0.6 + 0.6 * fr) + uBand * band2 * 0.12 * (1.0 - fr);
  float hl = smoothstep(0.55, 0.62, nv) * smoothstep(0.75, 0.66, nv); col += uRim * hl * 0.35;
  col += uRim * fr * (0.6 + 0.6 * lit);
  vec3 R = reflect(-vV, N); col += uRim * pow(max(0.0, dot(R, uSun)), 24.0) * 0.8;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`, fog: true
  });
  m.uniforms.uTime = time; m.uniforms.uSun = sunDir; return m;
}

export function buildXylem(W) {
  const { T, U, MARKS, frameAt, mkF, dist, time, sunDir, L } = W;
  const g = new THREE.Group(); g.name = 'xylem';
  const H = MARKS.helix, cx = H.cx, cz = H.cz, RV = 16, yB = -16, yT = 22.5;
  const top = MARKS.helixTop; const out = new THREE.Vector3(Math.cos(top.h), 0, Math.sin(top.h));   // the ray heads this way (toward the bark)
  const f = mkF(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m4 = new THREE.Matrix4();
  // light comes from the bark side, slanting down
  const sun = out.clone().multiplyScalar(1).add(new THREE.Vector3(0, 0.55, 0)).normalize();

  // --- your vessel's wall: opaque wet cellulose crowded with bordered pits. Each pit membrane is thin, so the light
  // from the neighbouring cells glows through it (emissive mask) - no transparent shell around the rider.
  const pw = T.pitwall; const wMap = pw.map.clone(), wNrm = pw.normal.clone(), wEm = pw.emis.clone();
  [wMap, wNrm, wEm].forEach(t => { t.repeat.set(18, 7); t.needsUpdate = true; });
  const wallMat = translucent(new THREE.MeshStandardMaterial({ map: wMap, normalMap: wNrm, normalScale: new THREE.Vector2(0.7, 0.7), emissiveMap: wEm, emissive: 0xffb45a, emissiveIntensity: 0.75,
    roughness: 0.42, side: THREE.BackSide, envMapIntensity: 0.9 }), { color: 0xffb060, base: 0.03, rim: 0.0, back: 0.3, sunDir, key: 'vwall' });
  const memG = new THREE.CylinderGeometry(RV, RV, yT - yB, 96, 8, true);
  // gentle bulges between the helical bands so the wall is not a perfect tube
  { const P = memG.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x);
    const k = 1 + 0.011 * (1 + Math.sin(a * 5 + y * 0.4)) + 0.007 * (1 + Math.sin(a * 11 - y * 0.9)); P.setX(i, x * k); P.setZ(i, z * k); } memG.computeVertexNormals(); }
  const mem = new THREE.Mesh(memG, wallMat); mem.position.set(cx, (yT + yB) / 2, cz); g.add(mem);
  const pitAnchor = new THREE.Object3D(); { const a = top.h + Math.PI * 0.6; pitAnchor.position.set(cx + Math.cos(a) * (RV - 0.6), 6, cz + Math.sin(a) * (RV - 0.6)); } g.add(pitAnchor);
  W.targets.push([pitAnchor, { tag: 'part', label: 'Bordered pits', fact: 'Pits are thin spots in the wall. Water slips sideways through them into the next pipe.', radius: 3 }]);

  // --- double helix of wall thickening (wet, glossy cellulose/lignin)
  const ribMat = translucent(new THREE.MeshPhysicalMaterial({ color: 0xe9d2a0, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 1.3, map: T.cell.map }), { color: 0xffc070, base: 0.05, rim: 0.45, back: 0.6, sunDir, key: 'rib' });
  const ribs = [];
  for (let k = 0; k < 2; k++) {
    const pts = [], pitch = 6.6, turns = (yT - yB) / pitch;
    for (let i = 0; i <= turns * 40; i++) { const a = i / 40 * Math.PI * 2 + k * Math.PI; pts.push(new THREE.Vector3(cx + Math.cos(a) * (RV - 0.3), yB + i / 40 * pitch, cz + Math.sin(a) * (RV - 0.3))); }
    ribs.push(taperTube(pts, () => 0.3, 8, { step: 0.9, vScale: 2 }));
  }
  // rim at the top of this vessel element (a perforation plate rim)
  const rimG = new THREE.TorusGeometry(RV - 0.4, 0.6, 10, 96); rimG.rotateX(Math.PI / 2); rimG.translate(cx, yT, cz);
  const rimG2 = rimG.clone(); rimG2.translate(0, yB - yT, 0);
  g.add(new THREE.Mesh(merge([...ribs, rimG, rimG2]), ribMat));
  // bottom end wall: a ladder-like (scalariform) perforation plate - bars of wall left across the opening to the next vessel cell
  const barG = new THREE.CylinderGeometry(0.42, 0.42, 1, 10, 1, false); barG.rotateZ(Math.PI / 2);
  const bars = new THREE.InstancedMesh(barG, ribMat, 12); let nbar = 0; const barQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), top.h);
  for (let i = -5; i <= 5; i++) { const x = i * 2.6, half = Math.sqrt(Math.max(0, (RV - 0.5) ** 2 - x * x)); if (half < 2) continue;
    p.set(-Math.sin(top.h) * x + cx, yB + 0.2, Math.cos(top.h) * x + cz); bars.setMatrixAt(nbar++, m4.compose(p, barQ, s.set(half * 2, 1, 1))); }
  bars.count = nbar; g.add(bars);
  const plateAnchor = new THREE.Object3D(); plateAnchor.position.set(cx + out.x * (RV - 0.6), yT, cz + out.z * (RV - 0.6)); g.add(plateAnchor);
  W.targets.push([plateAnchor, { tag: 'part', label: 'Perforation plate', fact: 'Vessel cells join end to end. Their end walls open up, so water flows on into the next cell.', radius: 3 }]);

  // --- neighbour vessels: hex-packed glass pipes (opaque shader fakes the liquid-filled glass look)
  const pipe = pipeMaterial(time, sunDir);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true);
  const nb = new THREE.InstancedMesh(cyl, pipe, 40); let nk = 0; const col = new THREE.Color();
  const rayLine = (x, z) => { const dx = x - top.x, dz = z - top.z; const t = dx * out.x + dz * out.z; const px = dx - out.x * t, pz = dz - out.z * t; return t > -6 ? Math.hypot(px, pz) : 1e9; };
  for (let ring = 1; ring <= 3; ring++) for (let i = 0; i < ring * 6; i++) {
    const side = Math.floor(i / ring), t = (i % ring) / ring; const a0 = side * Math.PI / 3, a1 = (side + 1) * Math.PI / 3;
    const D = 31 * ring; let x = Math.cos(a0) * D * (1 - t) + Math.cos(a1) * D * t, z = Math.sin(a0) * D * (1 - t) + Math.sin(a1) * D * t;
    x += cx + rr(-1.5, 1.5); z += cz + rr(-1.5, 1.5);
    if (rayLine(x, z) < 15) continue;
    const r = rr(8, 12), h = rr(55, 75), y0 = yB - rr(5, 25);
    m4.compose(p.set(x, y0 + h / 2, z), q.identity(), s.set(r, h, r)); nb.setMatrixAt(nk, m4);
    col.setRGB(rnd() < 0.6 ? 1 : 0, (h - 20) / 40, 1); nb.setColorAt(nk, col); nk++;
  }
  nb.count = nk; g.add(nb);
  // fibres and tracheids in the gaps (narrower, tougher pipes)
  const fib = new THREE.InstancedMesh(cyl, pipeMaterial(time, sunDir, { liquid: 0x2a2014, rim: 0xd8b080, band: 0xc8a070, pitch: 1.4 }), 60); let fk = 0;
  for (let i = 0; i < 300 && fk < 60; i++) {
    const a = rnd() * Math.PI * 2, d = rr(14, 60); const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (rayLine(x, z) < 12) continue;
    let ok = true; for (let j = 0; j < nk; j++) { nb.getMatrixAt(j, m4); p.setFromMatrixPosition(m4); s.setFromMatrixScale(m4); if (Math.hypot(p.x - x, p.z - z) < s.x + 3) { ok = false; break; } }
    if (!ok) continue; const r = rr(1.5, 3), h = rr(50, 70);
    fib.setMatrixAt(fk, m4.compose(p.set(x, yB - 10 + h / 2, z), q.identity(), s.set(r, h, r))); col.setRGB(0, (h - 20) / 40, 1); fib.setColorAt(fk, col); fk++;
  }
  fib.count = fk; g.add(fib);
  // floor (bottom of the vessel, where the root's xylem joins) and the woody ceiling above the vessel tops
  const capMat = new THREE.MeshStandardMaterial({ map: T.wood.map, normalMap: T.wood.normal, color: 0x9a7448, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  T.wood.map.repeat.set(1, 1);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(120, 48), capMat); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, 32, cz); g.add(ceil);
  const ceilUV = ceil.geometry.attributes.uv; for (let i = 0; i < ceilUV.count; i++) ceilUV.setXY(i, ceilUV.getX(i) * 24, ceilUV.getY(i) * 24);

  // --- rising water: micro-bubbles and glints, all inside your vessel
  const bub = particles({ count: 260, size: 0.1, color: 0xfff0d0, span: 44, speed: 0.8, kind: 1, soft: true, time, opacity: 0.6,
    place: () => { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (RV - 1); return [cx + Math.cos(a) * r, (yB + yT) / 2, cz + Math.sin(a) * r]; } });
  g.add(bub);
  const ions = particles({ count: 300, size: 0.05, color: 0xffd890, span: 12, speed: 0.25, kind: 3, time, opacity: 0.9,
    place: () => { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (RV - 1); return [cx + Math.cos(a) * r, rr(yB, yT), cz + Math.sin(a) * r]; } });
  g.add(ions);
  // --- light filtering in from the bark side
  for (let i = 0; i < 5; i++) {
    const side = new THREE.Vector3(-out.z, 0, out.x); const c = new THREE.Vector3(cx, rr(-6, 20), cz).addScaledVector(side, rr(-7, 7));
    g.add(shaft(c.clone().addScaledVector(sun, 34), c.clone().addScaledVector(sun, -14), rr(1.0, 1.8), rr(2.5, 4), time, 0xffd8a0));
  }

  // --- branch xylem: a straight climb (after the bark) through inclined pipes into the leaf
  const bg = new THREE.Group(); bg.name = 'branch';
  const bA = MARKS.branchIn, bB = MARKS.leafIn; const a3 = new THREE.Vector3(bA.x, bA.y, bA.z), b3 = new THREE.Vector3(bB.x, bB.y, bB.z);
  const axis = b3.clone().sub(a3); const blen = axis.length(); axis.normalize();
  const bq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const sideA = new THREE.Vector3(0, 1, 0).cross(axis).normalize(), upA = axis.clone().cross(sideA).normalize();
  const bp = new THREE.InstancedMesh(cyl, pipeMaterial(time, sunDir, { liquid: 0x2c3a20, rim: 0xd8f0a0, band: 0xd0e8a0, pitch: 1.8 }), 26); let bk = 0;
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + rnd() * 0.2, d = (i % 2 ? rr(5, 8) : rr(10, 15)); const r = rr(1.6, 3.2);
    const c = a3.clone().addScaledVector(axis, blen / 2 + rr(-5, 5)).addScaledVector(sideA, Math.cos(a) * d).addScaledVector(upA, Math.sin(a) * d);
    bp.setMatrixAt(bk, m4.compose(c, bq, s.set(r, blen * 0.95, r))); col.setRGB(rnd() < 0.5 ? 1 : 0, 1, 1); bp.setColorAt(bk, col); bk++;
  }
  bp.count = bk; bg.add(bp);
  const bbub = particles({ count: 160, size: 0.1, color: 0xe8ffd8, span: 16, speed: 0.6, kind: 1, soft: true, time, opacity: 0.55,
    place: () => { const c = a3.clone().addScaledVector(axis, rnd() * blen).addScaledVector(sideA, rr(-4, 4)).addScaledVector(upA, rr(-3, 3)); return [c.x, c.y, c.z]; } });
  bg.add(bbub);

  return {
    parts: [{ group: g, range: [U.rootCore - 0.01, U.stop2 - 0.02] }, { group: bg, range: [U.branchIn - 0.01, U.palA + 0.03] }],
    sun: [[2, sun], [3, sun]]
  };
}

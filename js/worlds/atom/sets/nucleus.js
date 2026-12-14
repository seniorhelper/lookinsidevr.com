// Set 6: the nucleus of a sodium atom: 11 protons (warm) and 12 neutrons (cool) packed in a ball, gently jiggling,
// with a slow flow of glowing beads between neighbors (a way to picture the strong force, carried by gluons).
import * as THREE from 'three';
import { addMotion, glowSprite, sparkleMat, sparklePoints, sign, fogU, FOGK } from '../lib.js';
import { labelTex } from '../tex.js';

export async function buildNucleus(K) {
  const { g, R, uTime, env } = K;
  // the nucleus sits below and just ahead of the stop: the rider looks down on it, then glides over it (about 3 m clear)
  const C = new THREE.Vector3(10, -20, -4), RN = 1.6;
  // pack 23 nucleons: random start, then relax (push apart overlaps, pull toward the center)
  const P = []; for (let i = 0; i < 23; i++) P.push(new THREE.Vector3((R() - 0.5) * 6, (R() - 0.5) * 6, (R() - 0.5) * 6));
  const d = new THREE.Vector3();
  for (let it = 0; it < 400; it++) { for (let i = 0; i < 23; i++) { P[i].multiplyScalar(0.985); for (let j = 0; j < i; j++) { d.subVectors(P[i], P[j]); const l = d.length(), m = RN * 2.02; if (l < m && l > 1e-6) { d.multiplyScalar((m - l) / l * 0.5); P[i].add(d); P[j].sub(d); } } } }
  const order = P.map((p, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const isP = new Array(23).fill(false); order.slice(0, 11).forEach(i => { isP[i] = true; });
  const geo = new THREE.SphereGeometry(1, 40, 28);
  const pMat = addMotion(new THREE.MeshPhysicalMaterial({ color: 0xff6a3d, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.8, sheenColor: new THREE.Color(0xffc49a), emissive: 0x3a0c04, envMap: env, envMapIntensity: 1.0 }),
    { uTime, jiggle: 0.09, freq: 0.55, key: 'pr', rim: new THREE.Color(0xff8a4a), rimPow: 2.2 });
  const nMat = addMotion(new THREE.MeshPhysicalMaterial({ color: 0x9fb4ff, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.8, sheenColor: new THREE.Color(0xdfe6ff), emissive: 0x0c1438, envMap: env, envMapIntensity: 1.0 }),
    { uTime, jiggle: 0.09, freq: 0.5, key: 'ne', rim: new THREE.Color(0x7a9aff), rimPow: 2.2 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(RN, RN, RN), w = new THREE.Vector3();
  const pm = new THREE.InstancedMesh(geo, pMat, 11), nm = new THREE.InstancedMesh(geo, nMat, 12); let ip = 0, iN = 0;
  P.forEach((p, i) => { w.copy(p).add(C); (isP[i] ? pm : nm).setMatrixAt(isP[i] ? ip++ : iN++, m4.compose(w, q, s)); });
  pm.computeBoundingSphere(); nm.computeBoundingSphere(); g.add(pm, nm);
  // strong-force beads flowing between touching neighbors (Points; position = mix(a, b, phase))
  const A = [], B = [], S = [];
  for (let i = 0; i < 23; i++) for (let j = 0; j < i; j++) if (P[i].distanceTo(P[j]) < RN * 2.25) for (let k = 0; k < 4; k++) {
    const a = R() < 0.5 ? P[i] : P[j], b = a === P[i] ? P[j] : P[i]; A.push(a.x + C.x, a.y + C.y, a.z + C.z); B.push(b.x + C.x, b.y + C.y, b.z + C.z); S.push(R(), 0.08 + R() * 0.1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); bg.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3)); bg.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2));
  const beadMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...fogU(), uTime, uPS: { value: 400 }, uColor: { value: new THREE.Color(0xfff0b0) } },
    vertexShader: `attribute vec3 aB; attribute vec2 aS; uniform float uTime, uPS; varying float vA; ${FOGK}
      void main(){ float k = fract(aS.x + uTime * aS.y); vec3 p = mix(position, aB, k); vec3 mid = (position + aB) * 0.5;
        p += normalize(p - ${'vec3(' + C.x.toFixed(2) + ',' + C.y.toFixed(2) + ',' + C.z.toFixed(2) + ')'}) * 0.9 * sin(3.14159 * k);   // arc over the surface
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float dd = -mv.z;
        vA = sin(3.14159 * k) * smoothstep(1.0, 3.0, dd) * fogK(dd); gl_PointSize = clamp(0.32 * uPS / dd, 2.5, 18.0); }`,
    fragmentShader: `varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-dot(q, q) * 20.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.5) * a * vA * 0.9, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const beads = new THREE.Points(bg, beadMat); beads.frustumCulled = false; g.add(beads); K.sparkles.push(beadMat);
  const halo = glowSprite(K.glow, 0xff9a60, 26, 0.32); halo.position.copy(C); g.add(halo);
  // the electron cloud is unimaginably far away from here: a very faint scatter at the edge of the haze
  const L = []; for (let i = 0; i < 300; i++) { const u = R() * 2 - 1, a = R() * 6.283, r = 70 + R() * 40, sn = Math.sqrt(1 - u * u); L.push(C.x + Math.cos(a) * sn * r, C.y + u * r, C.z + Math.sin(a) * sn * r, R() * 6.28, 0.3 + R() * 0.3, 0.4, R()); }
  const sm = sparkleMat({ uTime, colA: 0x5ad8ff, colB: 0x9a7cff, bright: 0.6, near: 20, far: 160, sharp: 5 }); K.sparkles.push(sm); const far = sparklePoints(L, sm); g.add(far);
  const lab = sign(labelTex(['Sodium nucleus', '11 protons (warm)  +  12 neutrons (cool)'], 1024, 256, '#ff9a60'), 4.4, 1.1); K.place(lab, 8, 3.8, 0); g.add(lab);
  // things to find
  // targets: the top nucleons, on the side facing the stop
  const pickNear = want => { let b = -1, bd = 1e9; P.forEach((p, i) => { if (isP[i] !== want) return; const dd = p.y - p.x * 0.3; if (-dd < bd) { bd = -dd; b = i; } }); return b; };
  [[pickNear(true), 'proton'], [pickNear(false), 'neutron']].forEach(([i, tag]) => { if (i < 0) return; const o = new THREE.Object3D(); o.position.copy(P[i]).add(C); g.add(o); K.target(o, 'nucleon', RN * 1.1, 30, tag); });
  return { update() {}, quality(qq) { bg.setDrawRange(0, Math.floor(A.length / 3 * (0.5 + 0.5 * qq))); } };
}

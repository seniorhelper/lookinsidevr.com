// A colony of spotted garden eels (Heteroconger hassi) on the sand flat: pencil-thin eels, up to about 40 cm long,
// white with many tiny dark spots and a few bigger dark patches, each standing out of its own burrow in a curve like a
// question mark, facing into the current to pick plankton. When the rider comes close they sink back into their
// burrows (the nearest first) and rise again slowly once the rider has moved off or kept still for a while.
// One instanced mesh for the eels (shape and sway in the vertex shader) and one for the burrow rims.
import * as THREE from 'three';
import { creatureMaterial, ss, rng, TAU } from './lib.js';

const LEN = 0.4, RAD = 0.0075, NS = 14, NA = 6;
function eelGeometry() {   // a tube along +y from 0 (burrow) to 1 (head), radius in metres; attribute aS = 0..1 along the body
  const pos = [], s = [], ang = [], idx = [];
  for (let j = 0; j <= NS; j++) { const t = j / NS; for (let i = 0; i <= NA; i++) { const a = i / NA * TAU; pos.push(Math.cos(a), t, Math.sin(a)); s.push(t); ang.push(a); } }
  for (let j = 0; j < NS; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const top = pos.length / 3; pos.push(0, 1.01, 0); s.push(1); ang.push(0); for (let i = 0; i < NA; i++) idx.push(NS * (NA + 1) + i, top, NS * (NA + 1) + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('aA', new THREE.Float32BufferAttribute(ang, 1)); g.setIndex(idx);
  return g;
}
const EEL_PARS = `attribute float aS; attribute float aA; attribute vec3 aEel; uniform float uTime; uniform float uLen; uniform float uRad; uniform vec3 uFace; varying float vS; varying float vA; varying float vSeed;
vec3 eelC(float s, float em){
  // question-mark curve: rises straight, then the head bends over toward the current; out = how far out of the burrow (0..1)
  float L = uLen * em, y = s * L;
  float bendStart = 0.55, b = max(0.0, s - bendStart) / (1.0 - bendStart);
  float sway = sin(uTime * 0.9 + aEel.z * 6.28) * 0.05 * s * em;
  vec3 c = vec3(0.0, y - b * b * L * 0.18, 0.0) + uFace * (b * b * L * 0.42 + sway * L);
  c += vec3(-uFace.z, 0.0, uFace.x) * sin(uTime * 0.6 + aEel.z * 9.0) * 0.03 * s * em;
  return c - vec3(0.0, (1.0 - em) * uLen * 0.98, 0.0); }`;
const EEL_V = `{ float em = aEel.y; vS = aS; vA = aA; vSeed = aEel.z;
  vec3 c = eelC(aS, em), c2 = eelC(min(1.0, aS + 0.03), em), T = normalize(c2 - c + vec3(0.0, 0.0001, 0.0));
  vec3 S = normalize(cross(T, vec3(-uFace.z, 0.0, uFace.x) + vec3(0.0001))), B = cross(T, S);
  float r = uRad * (0.75 + 0.35 * smoothstep(0.82, 0.92, aS)) * (1.0 - smoothstep(0.985, 1.0, aS) * 0.6);
  transformed = c + (S * cos(aA) + B * sin(aA)) * r; objectNormal = S * cos(aA) + B * sin(aA); }`;
const EEL_F_PARS = `varying float vS; varying float vA; varying float vSeed;
float eh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;
const EEL_F = `{ vec2 g = vec2(vS * 70.0, vA * 2.2); vec2 i = floor(g); float d = length(fract(g) - 0.5 - (vec2(eh(i), eh(i + 7.0)) - 0.5) * 0.5);
  vec3 col = vec3(0.86, 0.85, 0.8);
  col = mix(col, vec3(0.05, 0.05, 0.05), (1.0 - smoothstep(0.12, 0.2, d)) * 0.9);                                   // tiny dark spots
  float big = (1.0 - smoothstep(0.02, 0.035, abs(vS - 0.72))) + (1.0 - smoothstep(0.015, 0.03, abs(vS - 0.86))) * step(0.0, sin(vA));
  col = mix(col, vec3(0.04, 0.04, 0.035), clamp(big, 0.0, 1.0) * 0.9 * step(0.0, cos(vA - 1.0)));                   // bigger dark patches (gill, mid-body)
  if (vS > 0.955) { float e = step(0.6, abs(sin(vA))); col = mix(col, vec3(0.02), e * (1.0 - smoothstep(0.962, 0.972, vS)) * smoothstep(0.958, 0.962, vS)); }   // eyes
  diffuseColor.rgb = col; }`;

export async function build(K) {
  const st = K.stop('sand'), R = rng(23), q = K.quality, N = q < 0.5 ? 36 : 64;
  const group = new THREE.Group(); group.name = 'garden-eels';
  const g = eelGeometry(), aEel = new Float32Array(N * 3); g.setAttribute('aEel', new THREE.InstancedBufferAttribute(aEel, 3).setUsage(THREE.DynamicDrawUsage));
  // the current comes from one side: every eel faces into it
  const face = new THREE.Vector3().copy(st.right).multiplyScalar(-1).addScaledVector(st.fwd, 0.4).normalize();
  const U = { uLen: { value: LEN }, uRad: { value: RAD }, uFace: { value: face } };
  const mat = creatureMaterial({ roughness: 0.4, envMapIntensity: 0.8 }, K, { key: 'eels', inst: true, extra: sh => {
    Object.assign(sh.uniforms, U); sh.uniforms.uTime = K.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + EEL_PARS).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + EEL_V)
      .replace('#include <defaultnormal_vertex>', EEL_V.replace('transformed =', 'vec3 _t =') + '\n#include <defaultnormal_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + EEL_F_PARS).replace('#include <color_fragment>', '#include <color_fragment>\n' + EEL_F);
  } });
  const eels = new THREE.InstancedMesh(g, mat, N); eels.name = 'gardeneels';
  // burrow rims: small dark discs flush with the sand
  const rg = new THREE.RingGeometry(0.004, 0.03, 12, 1); rg.rotateX(-Math.PI / 2);
  const rims = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: 0x3a3426, roughness: 1, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), N);
  rims.name = 'eel-burrows';
  const C0 = K.at(st, -0.6, -1.8, 0), M = new THREE.Matrix4(), bases = [], em = new Float32Array(N);
  for (let i = 0; i < N; i++) {   // a loose colony, eels about 30-60 cm apart
    let x, z, ok = false; for (let k = 0; k < 30 && !ok; k++) { const a = R() * TAU, r = Math.sqrt(R()) * 2.4; x = C0.x + Math.cos(a) * r; z = C0.z + Math.sin(a) * r * 0.8; ok = bases.every(b => (b.x - x) ** 2 + (b.z - z) ** 2 > 0.09); }
    const y = K.floor(x, z, 'sand'), b = new THREE.Vector3(x, y, z); bases.push(b);
    M.makeTranslation(x, y + 0.0, z); eels.setMatrixAt(i, M); M.makeTranslation(x, y + 0.003, z); rims.setMatrixAt(i, M);
    em[i] = 0.4 + R() * 0.6; aEel[i * 3] = em[i]; aEel[i * 3 + 1] = em[i]; aEel[i * 3 + 2] = R();
  }
  const sph = new THREE.Sphere(C0.clone(), 3.5); eels.boundingSphere = sph; rims.boundingSphere = sph;
  group.add(eels, rims);
  const want = new Float32Array(N);
  for (let i = 0; i < N; i++) want[i] = 0.55 + R() * 0.45;   // how far each one likes to stand out
  const tg = new THREE.Object3D(); tg.position.copy(C0); tg.position.y += 0.2; group.add(tg);
  const attr = g.attributes.aEel;
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(C0, 45) }],
    actors: { gardenEels: tg },
    targets: [{ id: 'garden-eels', label: 'Spotted garden eels', obj: tg, radius: 1.2, range: 16 }],
    update(dt) {
      if (!group.visible) return;
      const r = K.rider, calm = K.calm || 0;
      for (let i = 0; i < N; i++) {
        const b = bases[i], d = Math.sqrt((b.x - r.x) ** 2 + (b.y - r.y) ** 2 + (b.z - r.z) ** 2);
        // hide when the rider is within ~4.5 m (nearer = faster); a still rider is tolerated after a while
        const fear = (1 - ss(2.8, 4.8, d)) * (1 - calm * 0.75);
        const target = want[i] * (1 - fear);
        em[i] += (target - em[i]) * Math.min(1, dt * (target < em[i] ? 2.5 + fear * 3 : 0.18));
        aEel[i * 3 + 1] = Math.max(0.0, em[i]);
      }
      attr.needsUpdate = true;
    }
  };
}

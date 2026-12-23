// A big school of bigeye jacks (Caranx sexfasciatus), about 60 cm each, in the open blue water. The whole school is
// moved in the vertex shader (no work per fish on the CPU): a leader point travels a slow looping path; every fish
// follows that path a little behind the leader at its own delay and offset in the path's frame, so when the leader
// turns, the turn ripples back through the school and they all wheel together as one. Near the rider the fish bend
// out of the way (the school splits around the rider and closes again behind). High quality: 2000 fish, medium 1000, low 450.
import * as THREE from 'three';
import { creatureMaterial, ss, lerp, srgb, rng, TAU } from './lib.js';

export const LEN = 0.6;
// a small fish: 6 rings x 5 sides body, forked tail, fins, sickle pectorals, eyes (~58 triangles)
function jackGeometry() {
  const pos = [], col = [], zz = [], idx = [];
  const back = new THREE.Color(0x3d5566), silver = new THREE.Color(0xb9c4c8), belly = new THREE.Color(0xe8ecea), yel = new THREE.Color(0x9a8a50);
  const rings = [[-0.3, 0.02, 0.012, 0], [-0.2, 0.045, 0.022, 0], [-0.04, 0.115, 0.05, 0.005], [0.16, 0.125, 0.055, 0.003], [0.34, 0.08, 0.04, -0.008], [0.48, 0.02, 0.012, -0.02]];
  const nA = 5, c = new THREE.Color();
  rings.forEach(([z, h, w, yc]) => { for (let j = 0; j < nA; j++) { const a = j / nA * TAU, up = Math.cos(a); pos.push(Math.sin(a) * w, yc + up * h, z); zz.push(z);
    c.copy(silver).lerp(back, ss(0.2, 0.9, up)).lerp(belly, ss(-0.2, -0.9, up)); if (z > 0.36 && up > 0.2) c.lerp(new THREE.Color(0x1e2a30), 0.3); col.push(c.r, c.g, c.b); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < nA; j++) { const a = i * nA + j, b = i * nA + (j + 1) % nA, a2 = a + nA, b2 = b + nA; idx.push(a, a2, b, b, a2, b2); }
  const tri = (P, C) => { const s = pos.length / 3; P.forEach((p, k) => { pos.push(...p); zz.push(p[2]); col.push(C.r, C.g, C.b); }); idx.push(s, s + 1, s + 2); };
  const dk = new THREE.Color(0x26343c);
  tri([[0, 0.015, -0.29], [0, 0.17, -0.5], [0, 0.03, -0.4]], dk); tri([[0, -0.015, -0.29], [0, -0.03, -0.4], [0, -0.16, -0.5]], dk);   // forked tail
  tri([[0, 0.012, -0.3], [0, 0.03, -0.4], [0, -0.03, -0.4]], dk);
  tri([[0, 0.12, 0.08], [0, 0.1, -0.2], [0, 0.2, -0.04]], dk); tri([[0, -0.12, 0.02], [0, -0.15, -0.06], [0, -0.09, -0.2]], yel);    // dorsal, anal
  for (const sd of [1, -1]) tri([[sd * 0.05, -0.02, 0.2], [sd * 0.07, -0.05, 0.12], [sd * 0.09, -0.06, -0.05]], silver);            // sickle pectorals
  // the big eye
  for (const sd of [1, -1]) { const s = pos.length / 3, e = [sd * 0.033, 0.025, 0.38], r = 0.018; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; pos.push(e[0], e[1] + Math.cos(a) * r, e[2] + Math.sin(a) * r); zz.push(e[2]); col.push(0.01, 0.01, 0.012); } idx.push(s, s + 1, s + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aZ', new THREE.Float32BufferAttribute(zz, 1));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const SCHOOL_PARS = `attribute vec4 aOff; attribute float aZ; uniform vec3 uC; uniform vec3 uRad; uniform float uTau; uniform vec3 uRider; uniform float uLen;
vec3 jkPath(float t){ return uC + vec3(sin(t) * uRad.x, sin(t * 2.0 + 0.7) * uRad.y, sin(t * 0.5 + 0.3) * cos(t * 0.5) * uRad.z * 2.0 + cos(t * 1.5) * uRad.z * 0.4); }
mat3 jkFrame; vec3 jkPos; float jkPh;
void jkSetup(){
  float t = uTau - aOff.z;
  vec3 p = jkPath(t), T = normalize(jkPath(t + 0.01) - p);
  vec3 S = normalize(cross(vec3(0.0, 1.0, 0.0), T)), Up = cross(T, S);
  vec3 q = p + S * aOff.x + Up * aOff.y;
  q += vec3(sin(uTau * 3.1 + aOff.w * 40.0), sin(uTau * 2.3 + aOff.w * 17.0) * 0.6, cos(uTau * 2.7 + aOff.w * 29.0)) * 0.12;   // nobody swims perfectly in line
  vec3 d = q - uRider; float dl = length(d), R = 3.2;
  vec3 dir = T;
  if (dl < R + 2.5) { float k = smoothstep(R + 2.5, 0.5, dl); q += normalize(d + vec3(0.0001)) * k * (R + 1.0 - dl * 0.4); dir = normalize(T + normalize(d) * k * 0.8); }
  S = normalize(cross(vec3(0.0, 1.0, 0.0), dir)); Up = cross(dir, S);
  jkFrame = mat3(S, Up, dir); jkPos = q; jkPh = uTau * 22.0 + aOff.w * 50.0;
}`;
const SCHOOL_V = `{ jkSetup(); vec3 p = position; float t = 0.5 - aZ; p.x += sin(jkPh - t * 5.0) * 0.06 * pow(t, 1.6);
  transformed = jkPos + jkFrame * (p * uLen * (0.85 + aOff.w * 0.3)); }`;
export async function build(K) {
  const st = K.stop('blue'), R = rng(5), q = K.quality;
  const MAX = 900, n = q < 0.5 ? 350 : q < 0.8 ? 600 : MAX;   // round 2: fewer, closer fish
  const g = jackGeometry(), off = new Float32Array(MAX * 4);
  // an elongated ball: offsets in the path frame and a delay along the path; sorted front to back so that lowering the
  // count for quality only ever thins the tail of the school
  const L = []; for (let i = 0; i < MAX; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 2.6, d = R() - 0.5; L.push([Math.cos(a) * r * (1 - Math.abs(d) * 0.6), Math.sin(a) * r * 0.7 * (1 - Math.abs(d) * 0.6), (d + 0.5) * 0.55, R()]); }
  L.sort((x, y) => x[2] - y[2]); L.forEach((v, i) => off.set(v, i * 4));
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  const C0 = st.eye.clone().addScaledVector(st.fwd, 3).addScaledVector(st.right, -1.5); C0.y = Math.min(st.eye.y + 0.6, -12);   // round 2: the school wheels around the rider
  const U = { uC: { value: C0 }, uRad: { value: new THREE.Vector3(6, 1.6, 3.5) }, uTau: { value: 0 }, uRider: { value: K.rider }, uLen: { value: LEN } };
  const mat = creatureMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35, envMapIntensity: 1.1, side: THREE.DoubleSide }, K, { key: 'jacks', inst: true, extra: sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SCHOOL_PARS)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n jkSetup(); objectNormal = jkFrame * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SCHOOL_V);
  } });
  const mesh = new THREE.InstancedMesh(g, mat, MAX); mesh.count = n; mesh.name = 'jacks';
  // identity instance matrices; everything is placed in the shader
  const I = new THREE.Matrix4(); for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, I);
  mesh.boundingSphere = new THREE.Sphere(C0.clone(), 22); mesh.frustumCulled = true;
  const group = new THREE.Group(); group.name = 'jack-school'; group.add(mesh);
  // Mission/gaze target: an invisible marker that follows the school's centre (same path on the CPU)
  const tg = new THREE.Object3D(); group.add(tg);
  const pathAt = (t, out) => out.set(C0.x + Math.sin(t) * 6, C0.y + Math.sin(t * 2 + 0.7) * 1.6, C0.z + Math.sin(t * 0.5 + 0.3) * Math.cos(t * 0.5) * 7 + Math.cos(t * 1.5) * 1.4);
  let tau = 0, want = n;
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(C0, 55) }],
    actors: { jacks: tg },
    targets: [{ id: 'jacks', label: 'Bigeye jacks', obj: tg, radius: 3, range: 40 }],
    update(dt) {
      if (!group.visible) return;
      tau += dt * 0.055; U.uTau.value = tau;   // leader speed ~0.6-1 m/s along the loop
      pathAt(tau - 0.14, tg.position);
      // quality changes: add or remove a few fish per frame, at the back of the school (never a jump)
      if (mesh.count !== want) mesh.count += Math.sign(want - mesh.count) * Math.min(8, Math.abs(want - mesh.count));
    },
    onQuality(qq) { want = qq < 0.5 ? 450 : qq < 0.8 ? 1000 : MAX; }
  };
}

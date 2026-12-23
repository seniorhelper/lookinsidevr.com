// Moon jellies (Aurelia aurita) drifting near the safety stop: clear saucer-shaped bells about 25 cm across, the four
// pale horseshoe-shaped gonads showing through the top, a fringe of short fine tentacles round the rim and four frilly
// oral arms hanging below. Each bell contracts and relaxes in a slow rhythm, pushing the jelly gently upward, then it
// drifts. One instanced, see-through mesh (one draw); soft edges only, nothing bright or flashing.
import * as THREE from 'three';
import { ss, rng, TAU } from './lib.js';

const BELL = 0.125;   // bell radius, metres
function jellyGeometry() {
  const pos = [], part = [], idx = [];
  const grid = (s, nx, ny) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = s + j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } };
  // bell: a shallow dome, rim slightly scalloped (8 lappets)
  { const n = 10, m = 40, s0 = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const r = j / n, a = i / m * TAU, sc = 1 + 0.035 * Math.cos(a * 8) * r * r; pos.push(Math.cos(a) * r * BELL * sc, BELL * 0.42 * (1 - r * r) - BELL * 0.05 * r * r * r, Math.sin(a) * r * BELL * sc); part.push(0, r, a); }
    grid(s0, m, n); }
  // tentacle fringe: a short skirt hanging from the rim (strands drawn in the shader)
  { const n = 3, m = 64, s0 = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, a = i / m * TAU; pos.push(Math.cos(a) * BELL * (1 - 0.06 * t), -BELL * 0.05 - t * BELL * 0.45, Math.sin(a) * BELL * (1 - 0.06 * t)); part.push(1, t, a); }
    grid(s0, m, n); }
  // four oral arms: frilly ribbons under the centre
  for (let k = 0; k < 4; k++) { const a0 = k / 4 * TAU + 0.4, n = 8, m = 3, s0 = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, w = (i / m - 0.5) * BELL * 0.16 * (1 - t * 0.6), rr = BELL * (0.06 + t * 0.12);
      pos.push(Math.cos(a0) * rr - Math.sin(a0) * w, -t * BELL * 0.7, Math.sin(a0) * rr + Math.cos(a0) * w); part.push(2, t, i / m); }
    grid(s0, m, n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(part, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const V = `#include <fog_pars_vertex>
attribute vec3 aP; attribute float aPh; uniform float uTime; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vPh;
void main(){
  vP = aP; vPh = aPh;
  float ph = uTime * 1.2 + aPh * 6.28, c = pow(max(0.0, sin(ph)), 2.0);      // contraction: quick squeeze, slow relax
  vec3 p = position;
  if (aP.x < 0.5) { float r = aP.y; p.xz *= 1.0 - 0.16 * c * r * r; p.y += 0.25 * c * ${BELL.toFixed(3)} * (1.0 - r * r) * 0.5 - 0.02 * c * r * r; }
  else if (aP.x < 1.5) { p.xz *= 1.0 - 0.15 * c; p.y -= 0.01 * c; p.xz += normalize(p.xz + 0.0001) * sin(ph - aP.y * 2.0) * 0.012 * aP.y; }
  else { p.xz += vec2(sin(uTime * 0.7 + aP.y * 3.0 + aPh * 5.0), cos(uTime * 0.6 + aP.y * 2.5)) * 0.015 * aP.y; p.xz += normalize(p.xz + 0.0001) * sin(aP.z * 12.0 + aP.y * 9.0) * 0.006; }
  vec4 wp = instanceMatrix * vec4(p, 1.0); vec4 mv = modelViewMatrix * wp;
  vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
  #include <fog_vertex>
}`.replace('#include <fog_vertex>', 'vec4 mvPosition = mv;\n#include <fog_vertex>');
const F = `uniform vec3 uTint; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vPh;
#include <fog_pars_fragment>
void main(){
  float fr = 1.0 - abs(dot(normalize(vN), normalize(vV)));                   // edges glow softly (light through the jelly)
  vec3 col = uTint; float a = 0.1 + 0.4 * pow(fr, 2.0);
  if (vP.x < 0.5) {
    // four horseshoe gonads seen through the top of the bell
    float r = vP.y, ang = vP.z; float k = mod(ang + 0.4, 1.5708) / 1.5708;
    float horse = (1.0 - smoothstep(0.035, 0.06, abs(r - 0.32 - 0.07 * cos(k * 6.2832)))) * smoothstep(0.08, 0.2, sin(k * 3.1416));
    col = mix(col, vec3(0.78, 0.62, 0.86), horse); a = max(a, horse * 0.65);
    a += (1.0 - smoothstep(0.9, 1.0, r)) * 0.03;
    col = mix(col, vec3(0.92, 0.95, 1.0), smoothstep(0.92, 1.0, r) * 0.5);   // the rim
  } else if (vP.x < 1.5) {
    float strand = 1.0 - smoothstep(0.15, 0.4, abs(fract(vP.z * 150.0 / 6.2832) - 0.5) * 2.0);
    a = strand * 0.45 * (1.0 - vP.y * 0.6); col = vec3(0.9, 0.92, 0.98);
  } else { col = vec3(0.86, 0.78, 0.9); a = 0.35 * (1.0 - vP.y * 0.5) + fr * 0.2; }
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export async function build(K) {
  const st = K.stop('ascent'), R = rng(41), N = K.quality < 0.5 ? 8 : 14;
  const g = jellyGeometry(), ph = new Float32Array(N); for (let i = 0; i < N; i++) ph[i] = R();
  g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTint: { value: new THREE.Color(0xdfe9f2) } }]) });
  mat.uniforms.uTime = K.uTime;
  const mesh = new THREE.InstancedMesh(g, mat, N); mesh.name = 'moon-jellies'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.renderOrder = 3;
  const group = new THREE.Group(); group.name = 'moon-jelly-drift'; group.add(mesh);
  // spread round the safety stop, between 3 and 7 m deep, none closer than ~1.8 m to the rider's eye point
  const J = [], E = st.eye;
  for (let i = 0; i < N; i++) { let p; for (let k = 0; k < 20; k++) { const a = R() * TAU, r = 1.8 + R() * 4.5; p = new THREE.Vector3(E.x + Math.cos(a) * r, -3 - R() * 4, E.z + Math.sin(a) * r); if (p.distanceTo(E) > 1.8) break; }
    J.push({ p, home: p.clone(), s: 0.75 + R() * 0.5, tilt: (R() - 0.5) * 0.5, yaw: R() * TAU, vy: 0 }); }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), S = new THREE.Vector3();
  const sph = new THREE.Sphere(E.clone(), 9); mesh.boundingSphere = sph; mesh.frustumCulled = true;
  const tg = new THREE.Object3D(); group.add(tg);
  let t = 0;
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(E, 60) }],
    actors: { moonJellies: tg },
    targets: [{ id: 'moon-jelly', label: 'Moon jellies', obj: tg, radius: 0.4, range: 10 }],
    update(dt) {
      if (!group.visible) return;
      t += dt;
      for (let i = 0; i < N; i++) { const j = J[i], phs = t * 1.2 + ph[i] * TAU, c = Math.pow(Math.max(0, Math.sin(phs)), 2);
        j.vy += (c * 0.05 - j.vy * 0.9 - 0.006) * dt; j.p.y += j.vy * dt;          // a push up on each squeeze, then a slow sink
        j.p.y += (j.home.y - j.p.y) * dt * 0.05;                                  // stay near their depth over time
        j.p.x = j.home.x + Math.sin(t * 0.05 + i) * 0.4; j.p.z = j.home.z + Math.cos(t * 0.04 + i * 2) * 0.4;   // drift with the water
        e.set(j.tilt + Math.sin(t * 0.2 + i) * 0.1, j.yaw, Math.cos(t * 0.17 + i) * 0.1); q.setFromEuler(e); S.setScalar(j.s); M.compose(j.p, q, S); mesh.setMatrixAt(i, M); }
      mesh.instanceMatrix.needsUpdate = true;
      tg.position.copy(J[0].p);
    }
  };
}

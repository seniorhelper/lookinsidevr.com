// Set 4: one sodium atom. Electrons are drawn as glowing probability clouds (orbitals), never as little planets:
// the 1s ball, the 2s shell, three 2p dumbbells (two lobes each) and the big soft outer 3s cloud.
// The cloud is one sphere mesh whose shader integrates Gaussian-type densities along each view ray in closed form
// (no ray-march steps, so it is cheap, smooth and cannot shimmer). Sparkles mark places an electron "might be found"
// (sampled from the same shapes), fading in and out slowly. A way to picture it: real orbitals have no color.
import * as THREE from 'three';
import { sparkleMat, sparklePoints, glowSprite, sign, fogU } from '../lib.js';
import { labelTex } from '../tex.js';

export const ORB = { s1: 1.7, s2: 3.8, p2: 4.6, s3: 11.0, R: 28 };
const COL = { s1: 0xdff0ff, s2: 0x5b8cff, px: 0xa070ff, py: 0x3fd8ff, pz: 0xff6ad5, s3: 0x37f2c8 };

export function cloudMaterial(uTime, opts = {}) {
  const U = { ...fogU(), uTime, uC: { value: new THREE.Vector3() }, uInv: { value: new THREE.Matrix3() }, uK: { value: opts.k ?? 1 }, uColor: { value: new THREE.Color(0x0a1030) } };
  Object.entries(COL).forEach(([k, v]) => { U['c_' + k] = { value: new THREE.Color(v) }; });
  // Cost plan (Quest): the big soft 3s cloud, the rim falloff and the haze are smooth over many degrees of view, so they
  // are integrated once per vertex of a fine sphere and interpolated. Only the small inner orbitals (1s, 2s, 2p) are
  // integrated per pixel, and only for pixels whose ray passes near them (an interpolated gate with a safety margin), so
  // nearly all of the screen pays for one compare and one exp. All integrals are closed form: no ray-march, no shimmer.
  const IN = (ORB.p2 * ORB.p2 * 10.0 * 1.35).toFixed(1);
  return new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: true,
    vertexShader: `uniform vec3 uC; uniform mat3 uInv; uniform float uTime, fogDensity, uK; uniform vec3 c_s3;
      varying vec3 vD; varying vec3 vO; varying vec3 vS3; varying float vB2; varying float vW; varying float vBr;
      const float SP = 1.7724539;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vD = uInv * (w.xyz - cameraPosition); vO = uInv * (cameraPosition - uC);
        vBr = 1.0 + 0.025 * sin(uTime * 0.35); float fd = max(length(cameraPosition - uC) - ${(ORB.R * 0.5).toFixed(1)}, 0.0);
        vec3 d = normalize(vD); float tc = -dot(vO, d); vec3 c = vO + tc * d; float b2 = dot(c, c); vB2 = b2;
        vW = smoothstep(${(ORB.R * ORB.R).toFixed(1)}, ${(ORB.R * ORB.R * 0.62).toFixed(1)}, b2) * uK * exp(-fogDensity * fogDensity * fd * fd);
        float s = ${ORB.s3.toFixed(2)} * vBr, q = b2 / (s * s), H = 0.5 + 0.5 * tanh((tc / s) * (1.1283792 + 0.1009 * (tc / s) * (tc / s)));
        vS3 = c_s3 * (SP * exp(-q) * (q * q + q + 0.75) * H) * 0.075 * vW;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 c_s1, c_s2, c_px, c_py, c_pz; varying vec3 vD; varying vec3 vO; varying vec3 vS3; varying float vB2; varying float vW; varying float vBr;
      const float SP = 1.7724539;
      float erfA(float x){ return x * inversesqrt(x * x + 0.7854); }   // cheap, smooth erf look-alike (same slope at 0, same limits)
      void main(){
        vec3 acc = vS3;
        if (vB2 < ${IN}) {
          vec3 d = normalize(vD), o = vO; float tc = -dot(o, d); vec3 c = o + tc * d; float b2 = dot(c, c), br = vBr, s, q, e, H; vec3 inner = vec3(0.0);
          if (b2 < ${(ORB.s1 * ORB.s1 * 7.5).toFixed(1)}) { s = ${ORB.s1.toFixed(2)} * br; q = b2 / (s * s); e = exp(-q); H = 0.5 + 0.5 * erfA(tc / s);
            inner += c_s1 * (SP * e * H) * 0.95; }
          if (b2 < ${(ORB.s2 * ORB.s2 * 11.0).toFixed(1)}) { s = ${ORB.s2.toFixed(2)} * br; q = b2 / (s * s); e = exp(-q); H = 0.5 + 0.5 * erfA(tc / s);
            inner += c_s2 * (SP * e * (q + 0.5) * H) * 0.32; }
          if (b2 < ${(ORB.p2 * ORB.p2 * 10.0).toFixed(1)}) { s = ${ORB.p2.toFixed(2)} * br; q = b2 / (s * s); e = SP * exp(-q); H = 0.5 + 0.5 * erfA(tc / s);
            vec3 w2 = (c * c / (s * s) + d * d * 0.5) * (e * H * 0.42);
            inner += c_px * w2.x + c_py * w2.y + c_pz * w2.z; }
          acc += inner * vW;
        }
        vec3 col = 1.0 - exp(-acc * 1.4);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

// density (not integrated) of each orbital at a point, same shapes as the shader
const dens = {
  s1: (x, y, z) => Math.exp(-(x * x + y * y + z * z) / ORB.s1 ** 2),
  s2: (x, y, z) => { const r2 = x * x + y * y + z * z; return r2 / ORB.s2 ** 2 * Math.exp(-r2 / ORB.s2 ** 2); },
  px: (x, y, z) => x * x / ORB.p2 ** 2 * Math.exp(-(x * x + y * y + z * z) / ORB.p2 ** 2),
  py: (x, y, z) => y * y / ORB.p2 ** 2 * Math.exp(-(x * x + y * y + z * z) / ORB.p2 ** 2),
  pz: (x, y, z) => z * z / ORB.p2 ** 2 * Math.exp(-(x * x + y * y + z * z) / ORB.p2 ** 2),
  s3: (x, y, z) => { const q = (x * x + y * y + z * z) / ORB.s3 ** 2; return q * q / 4 * Math.exp(-q) * 2.7; }
};
export function sampleOrbital(key, n, R, box, list, mixv, size = 0.22) {
  const f = dens[key]; let k = 0, guard = 0; const M = key === 's2' ? 0.37 : key === 's3' ? 0.75 : key === 's1' ? 1 : 0.37;
  while (k < n && guard++ < n * 4000) { const x = (R() * 2 - 1) * box, y = (R() * 2 - 1) * box, z = (R() * 2 - 1) * box; if (R() * M < f(x, y, z)) { list.push(x, y, z, R() * 6.28, 0.5 + R() * 0.7, size * (0.8 + R() * 0.5), mixv); k++; } }
}

export async function buildAtom(K) {
  const { g, R, uTime } = K;
  const C = new THREE.Vector3(22, 7, -26);   // nearly straight ahead of the stop (about 3 degrees left), the path then glides through its outer cloud
  const atom = new THREE.Group(); atom.position.copy(C); g.add(atom);
  const cm = cloudMaterial(uTime); const cloud = new THREE.Mesh(new THREE.SphereGeometry(ORB.R, 72, 44), cm); cloud.renderOrder = 2; atom.add(cloud);
  // nucleus: far too small to see at this scale; a pin-point of light marks where it is
  const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe0b0 })); atom.add(nuc);
  const ng = glowSprite(K.glow, 0xffc890, 2.4, 0.8, false); atom.add(ng);
  // "an electron might be here" sparkles, sampled from each orbital's shape
  const L = [];
  sampleOrbital('s1', 30, R, 4, L, 0.0, 0.16); sampleOrbital('s2', 50, R, 11, L, 0.1, 0.2);
  sampleOrbital('px', 45, R, 13, L, 0.4); sampleOrbital('py', 45, R, 13, L, 0.5); sampleOrbital('pz', 45, R, 13, L, 0.6);
  sampleOrbital('s3', 230, R, 27, L, 1.0, 0.3);
  const sm = sparkleMat({ uTime, colA: 0xe8f4ff, colB: 0x6affd8, bright: 2.0, near: 2, far: 90, sharp: 8 }); K.sparkles.push(sm);
  const sp = sparklePoints(L, sm); atom.add(sp);
  K.cloudCenters.push([cm, atom]);
  const sg = sign(labelTex(['A sodium atom: 11 electrons', 'clouds of chance, not tiny planets  ·  a way to picture it'], 1024, 256, '#6affd8'), 4.6, 1.15); K.place(sg, 9, 4.2, 0); g.add(sg);
  // things to find: the three kinds of cloud (inner ball, a dumbbell lobe, the outer cloud nearest the path)
  const t = (x, y, z, kind, r) => { const o = new THREE.Object3D(); o.position.set(x, y, z); atom.add(o); K.target(o, 'cloud', r, 75, kind); };
  t(0, 0, 0, 's', 2.6); t(0, ORB.p2 * 1.1, 0, 'p', 2.8); t(-9, -6, 13, 'outer', 4);
  return { update() {}, quality(q) { sp.geometry.setDrawRange(0, Math.floor(L.length / 7 * (0.5 + 0.5 * q))); } };
}

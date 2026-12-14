// Effects for the engine world. One draw call per effect layer, everything animated on the GPU from a shared time uniform.
// Flash safety: every effect here is small or slow. Nothing pulses faster than once every 2 s across a large part of the view.
import * as THREE from 'three';

export const FX = { uT: { value: 0 }, uScale: { value: 400 }, uFogD: { value: 0.01 }, uFogC: { value: new THREE.Color() } };
const FOG_V = `varying float vFogD;`, FOG_F = `uniform float uFogD; varying float vFogD; float fogK(){ return exp(-uFogD * uFogD * vFogD * vFogD); }`;
const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

/* ---------- drifting motes in a box (dust, oil mist, pollen). Wraps inside the box, never pops. ---------- */
export function motes({ box, n, color, size = 0.08, drift = [0.2, 0.05, 0.1], R, alpha = 0.6, additive = true }) {
  const pos = new Float32Array(n * 3), sd = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = box.min.x + R() * (box.max.x - box.min.x); pos[i * 3 + 1] = box.min.y + R() * (box.max.y - box.min.y); pos[i * 3 + 2] = box.min.z + R() * (box.max.z - box.min.z); sd[i] = R() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 1));
  g.boundingSphere = new THREE.Sphere(box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).length() / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: FX.uT, uScale: FX.uScale, uFogD: FX.uFogD, uSize: { value: size }, uCol: { value: new THREE.Color(color) }, uA: { value: alpha },
      uMin: { value: box.min.clone() }, uDim: { value: box.getSize(new THREE.Vector3()) }, uDrift: { value: new THREE.Vector3(...drift) } },
    vertexShader: `attribute float aS; uniform float uT, uScale, uSize; uniform vec3 uMin, uDim, uDrift; varying float vA; ${FOG_V}
      void main(){ vec3 p = position + uDrift * uT + vec3(sin(uT*0.31+aS), sin(uT*0.23+aS*1.7), cos(uT*0.27+aS*0.7)) * 0.6;
        p = uMin + mod(p - uMin, uDim);
        vec3 e = min(p - uMin, uMin + uDim - p); float edge = smoothstep(0.0, 2.0, min(e.x, min(e.y, e.z)));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv; vFogD = d;
        float sz = uScale * uSize / max(d, 0.1);
        vA = edge * smoothstep(0.5, 2.0, d) * min(1.0, sz / 2.0) * (0.75 + 0.25 * sin(uT * 0.5 + aS * 3.0));
        gl_PointSize = clamp(sz, 2.0, 24.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA; ${FOG_F}
      void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)) * vA * uA * fogK(); if (a < 0.003) discard;
        gl_FragColor = vec4(uCol * a, a); ${END} }` });
  const p = new THREE.Points(g, m); p.frustumCulled = true; return p;
}

/* ---------- spray cone (fuel injector mist): pulses every `period` s, droplets drift on with the air and fade ---------- */
export function spray({ origin, dir, flow, n, period = 4, on = 1.4, life = 3.2, speed = 6, spread = 0.22, size = 0.05, color = 0xdfe8ff, R }) {
  const pos = new Float32Array(n * 3), sd = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z; sd[i * 4] = R() * on; sd[i * 4 + 1] = R(); sd[i * 4 + 2] = R(); sd[i * 4 + 3] = 0.6 + R() * 0.8; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 4));
  g.boundingSphere = new THREE.Sphere(origin.clone().addScaledVector(dir, speed * life * 0.5), speed * life);
  const d = dir.clone().normalize(), a = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), b = new THREE.Vector3().crossVectors(d, a);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: FX.uT, uScale: FX.uScale, uFogD: FX.uFogD, uP: { value: period }, uLife: { value: life }, uSp: { value: speed }, uSpread: { value: spread }, uSize: { value: size },
      uD: { value: d }, uA: { value: a }, uB: { value: b }, uFlow: { value: (flow || d).clone().normalize() }, uCol: { value: new THREE.Color(color) }, uGain: { value: 1 } },
    vertexShader: `attribute vec4 aS; uniform float uT, uScale, uP, uLife, uSp, uSpread, uSize; uniform vec3 uD, uA, uB, uFlow; varying float vA; ${FOG_V}
      void main(){ float age = mod(uT, uP) - aS.x; if (age < 0.0) age += uP; float k = age / uLife;
        float ang = aS.y * 6.2832, rr = sqrt(aS.z) * uSpread;
        vec3 dir = normalize(uD + (uA * cos(ang) + uB * sin(ang)) * rr);
        float travel = uSp * aS.w * (1.0 - exp(-age * 2.2)) / 2.2;            // droplets slow down in the air...
        vec3 p = position + dir * travel + uFlow * age * 1.2 + vec3(0.0, -0.15, 0.0) * age * age;  // ...and drift on with it
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float dd = -mv.z; gl_Position = projectionMatrix * mv; vFogD = dd;
        float sz = uScale * uSize * (1.0 + k * 1.5) / max(dd, 0.1);
        vA = step(k, 1.0) * smoothstep(0.0, 0.05, k) * (1.0 - smoothstep(0.45, 1.0, k)) * smoothstep(0.4, 1.5, dd) * min(1.0, sz / 1.5);
        gl_PointSize = clamp(sz, 1.5, 20.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uGain; varying float vA; ${FOG_F}
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q); float a = smoothstep(0.5, 0.1, r) * vA * uGain * fogK(); if (a < 0.003) discard;
        gl_FragColor = vec4(uCol * a * 0.55, a); ${END} }` });
  const p = new THREE.Points(g, m); return p;
}

/* ---------- ballistic droplets (oil flung off the crank, drips, sparks). Each particle loops on its own period. ---------- */
export function droplets({ emit, n, R, size = 0.12, color = 0x6a3a08, gravity = -9, life = 2.2, additive = false, alpha = 0.9 }) {
  // emit(i, outPos, outVel) -> start position / velocity for particle i
  const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), sd = new Float32Array(n * 2), p = new THREE.Vector3(), v = new THREE.Vector3(), box = new THREE.Box3();
  for (let i = 0; i < n; i++) { emit(i, p, v); pos.set([p.x, p.y, p.z], i * 3); vel.set([v.x, v.y, v.z], i * 3); sd[i * 2] = R() * life; sd[i * 2 + 1] = life * (0.75 + R() * 0.5); box.expandByPoint(p); box.expandByPoint(p.clone().addScaledVector(v, life).add(new THREE.Vector3(0, gravity * life * life * 0.5, 0))); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aV', new THREE.BufferAttribute(vel, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 2));
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: FX.uT, uScale: FX.uScale, uFogD: FX.uFogD, uG: { value: gravity }, uSize: { value: size }, uCol: { value: new THREE.Color(color) }, uA: { value: alpha }, uGain: { value: 1 } },
    vertexShader: `attribute vec3 aV; attribute vec2 aS; uniform float uT, uScale, uG, uSize; varying float vA; varying float vK; ${FOG_V}
      void main(){ float age = mod(uT + aS.x, aS.y); float k = age / aS.y;
        vec3 p = position + aV * age + vec3(0.0, 0.5 * uG * age * age, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv; vFogD = d; vK = k;
        float sz = uScale * uSize / max(d, 0.1);
        vA = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.75, 1.0, k)) * smoothstep(0.4, 1.4, d) * min(1.0, sz / 2.0);
        gl_PointSize = clamp(sz, 2.0, 22.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA, uGain; varying float vA; varying float vK; ${FOG_F}
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q); float a = smoothstep(0.5, 0.3, r) * vA * uA * uGain * fogK(); if (a < 0.003) discard;
        float hi = smoothstep(0.22, 0.0, length(q - vec2(-0.12, -0.12)));   // a tiny highlight: reads as a glossy droplet
        gl_FragColor = vec4(uCol + vec3(hi * 0.6), a); ${END} }` });
  const pts = new THREE.Points(g, m); return pts;
}

/* ---------- soft additive glows (billboards, one draw call for a whole set) ---------- */
export class Glows {
  constructor(max = 64, tex) {
    this.max = max; this.n = 0;
    const g = new THREE.BufferGeometry(), P = new Float32Array(max * 4 * 3), C = new Float32Array(max * 4 * 2), A = new Float32Array(max * 4 * 4), I = [];
    for (let i = 0; i < max; i++) { const o = i * 4; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c, k) => { C[(o + k) * 2] = c[0]; C[(o + k) * 2 + 1] = c[1]; }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 2)); g.setAttribute('aA', new THREE.BufferAttribute(A, 4)); g.setIndex(I);
    this.col = new Float32Array(max * 4 * 3); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = g; this.box = new THREE.Box3();
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      uniforms: { uT: FX.uT, uFogD: FX.uFogD, uMul: { value: 1 }, uMap: { value: tex } },
      vertexShader: `attribute vec2 aC; attribute vec4 aA; uniform float uT; varying vec2 vUv; varying float vI; varying vec3 vCol; ${FOG_V}
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z;
          float s = aA.x * (1.0 + aA.z * sin(uT * 0.9 + aA.w));       // slow breathing, never a flicker
          mv.xy += aC * s; gl_Position = projectionMatrix * mv; vUv = aC * 0.5 + 0.5; vFogD = d; vCol = color;
          vI = aA.y * smoothstep(s * 0.5, s * 1.6, d); }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uMul; varying vec2 vUv; varying float vI; varying vec3 vCol; ${FOG_F}
        void main(){ float a = texture2D(uMap, vUv).a; vec3 c = vCol * a * vI * uMul * fogK(); if (max(c.r, max(c.g, c.b)) < 0.002) discard; gl_FragColor = vec4(c, 1.0); ${END} }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.renderOrder = 4;
  }
  add(p, size, color, inten = 1, breathe = 0.06) {
    if (this.n >= this.max) return -1; const i = this.n++, c = new THREE.Color(color), ph = Math.random() * 6.28;
    for (let k = 0; k < 4; k++) { const v = i * 4 + k; this.geo.attributes.position.array.set([p.x, p.y, p.z], v * 3); this.geo.attributes.aA.array.set([size, inten, breathe, ph], v * 4); this.col.set([c.r, c.g, c.b], v * 3); }
    this.box.expandByPoint(p); this.geo.setDrawRange(0, this.n * 6); this.geo.boundingSphere = this.box.getBoundingSphere(new THREE.Sphere()); this.geo.boundingSphere.radius += size * 2; return i;
  }
  // move one glow (no allocation): for the spark and the flame light
  set(i, p, size, inten) { const P = this.geo.attributes.position.array, A = this.geo.attributes.aA.array; for (let k = 0; k < 4; k++) { const v = i * 4 + k; P[v * 3] = p.x; P[v * 3 + 1] = p.y; P[v * 3 + 2] = p.z; A[v * 4] = size; A[v * 4 + 1] = inten; } this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aA.needsUpdate = true; }
}

/* ---------- fake volumetric light shaft: open cone, bright at the source, fading with length and at grazing edges ---------- */
export function shaft(from, to, r0, r1, color, inten = 0.25) {
  const len = from.distanceTo(to), g = new THREE.CylinderGeometry(r0, r1, len, 24, 6, true); g.translate(0, -len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uFogD: FX.uFogD, uCol: { value: new THREE.Color(color) }, uI: { value: inten }, uLen: { value: len }, uT: FX.uT },
    vertexShader: `varying float vL; varying vec3 vN; varying vec3 vV; ${FOG_V} uniform float uLen;
      void main(){ vL = -position.y / uLen; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
        vec4 mv = viewMatrix * w; vFogD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uI, uT; varying float vL; varying vec3 vN; varying vec3 vV; ${FOG_F}
      void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 1.6) * (1.0 - vL) * (1.0 - vL) * smoothstep(0.0, 0.08, vL) * uI;
        a *= 0.85 + 0.15 * sin(uT * 0.35 + vL * 5.0); gl_FragColor = vec4(uCol * a * fogK(), 1.0); ${END} }` });
  const mesh = new THREE.Mesh(g, m); mesh.quaternion.copy(q); mesh.position.copy(from); mesh.renderOrder = 5; return mesh;
}

/* ---------- heat shimmer: soft, slowly rising wavy streaks on vertical cards near hot metal ---------- */
export function shimmerMat(color = 0xff6a30, inten = 0.12) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: FX.uT, uFogD: FX.uFogD, uCol: { value: new THREE.Color(color) }, uI: { value: inten } },
    vertexShader: `varying vec2 vUv; ${FOG_V} void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFogD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uT, uI; varying vec2 vUv; ${FOG_F}
      void main(){ float y = vUv.y, x = vUv.x;
        float w = sin(x * 9.0 + sin(y * 6.0 - uT * 0.9) * 1.6 + uT * 0.3) * 0.5 + 0.5;
        float w2 = sin(x * 17.0 - sin(y * 4.0 - uT * 0.7) * 2.2 - uT * 0.2) * 0.5 + 0.5;
        float a = pow(w * w2, 2.0) * smoothstep(0.0, 0.25, y) * (1.0 - smoothstep(0.55, 1.0, y)) * smoothstep(0.0, 0.2, x) * smoothstep(1.0, 0.8, x) * uI;
        gl_FragColor = vec4(uCol * a * fogK(), 1.0); ${END} }` });
}

/* ---------- combustion flame front: a turbulent shell that grows from the spark, blue at first, then orange ---------- */
export function flameMesh() {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: FX.uT, uFogD: FX.uFogD, uHeat: { value: 0 }, uA: { value: 0 } },
    vertexShader: `uniform float uT; varying vec3 vN; varying vec3 vV; varying float vR; ${FOG_V}
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){ float r = n3(position * 2.3 + uT * 0.4) * 0.6 + n3(position * 5.1 - uT * 0.3) * 0.4; vR = r;
        vec3 p = position * (0.82 + r * 0.36);
        vec4 w = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
        vec4 mv = viewMatrix * w; vFogD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uHeat, uA; varying vec3 vN; varying vec3 vV; varying float vR; ${FOG_F}
      void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        vec3 blue = vec3(0.25, 0.45, 1.0), orange = vec3(1.0, 0.45, 0.1), yellow = vec3(1.0, 0.75, 0.35);
        vec3 c = mix(blue, mix(orange, yellow, vR), smoothstep(0.15, 0.7, uHeat));
        float a = (0.25 + 0.75 * pow(f, 1.8)) * (0.6 + 0.6 * vR) * uA;
        gl_FragColor = vec4(c * a * fogK(), 1.0); ${END} }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 6; return mesh;
}

/* ---------- daylight sky dome (follows the rider) ---------- */
export function skyDome(SUN) {
  const U = { uSun: { value: SUN }, uTop: { value: new THREE.Color('#4f86c8') }, uHor: { value: new THREE.Color('#dce7ef') }, uLow: { value: new THREE.Color('#8b8f95') }, uHaze: { value: 0 }, uHazeC: { value: new THREE.Color('#dfe6ec') } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.9999; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uSun, uTop, uHor, uLow, uHazeC; uniform float uHaze;
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = y > 0.0 ? mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.5)) : mix(uHor, uLow, clamp(-y * 5.0, 0.0, 1.0));
        float s = max(dot(d, uSun), 0.0); c += vec3(1.0, 0.9, 0.7) * (pow(s, 8.0) * 0.3 + pow(s, 90.0) * 0.6) + vec3(1.0, 0.97, 0.9) * smoothstep(0.9993, 0.9997, s) * 2.0;
        // a few soft, slow clouds
        float cl = sin(d.x * 7.0 + d.z * 3.0) * sin(d.z * 6.0 - d.x * 2.0) * 0.5 + 0.5; c = mix(c, vec3(0.97), smoothstep(0.62, 0.9, cl) * smoothstep(0.05, 0.3, y) * 0.55);
        gl_FragColor = vec4(mix(c, uHazeC, uHaze), 1.0); ${END} }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 20), m); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.userData.U = U; return mesh;
}

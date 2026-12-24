// One material for every person: cloth, skin, hair, wet eyes. One shader program, one draw call per person.
import * as THREE from 'three';

const VERT = `
uniform sampler2D uBones; uniform float uRow, uS, uTime, uWind;
attribute vec2 aO; attribute vec4 aB, aW, aA;
varying vec2 vT; varying vec3 vN, vWp; varying vec4 vA; varying float vH;
mat4 bone(float b) { int x = int(b + 0.5) * 3, y = int(uRow + 0.5); vec4 p = texelFetch(uBones, ivec2(x, y), 0), q = texelFetch(uBones, ivec2(x + 1, y), 0), r = texelFetch(uBones, ivec2(x + 2, y), 0); return mat4(p.x, q.x, r.x, 0.0, p.y, q.y, r.y, 0.0, p.z, q.z, r.z, 0.0, p.w, q.w, r.w, 1.0); }
void main() {
  mat4 m = bone(aB.x) * aW.x + bone(aB.y) * aW.y + bone(aB.z) * aW.z + bone(aB.w) * aW.w;
  vec3 n = vec3(aO, 1.0 - abs(aO.x) - abs(aO.y)); float k = max(-n.z, 0.0); n.x += n.x >= 0.0 ? -k : k; n.y += n.y >= 0.0 ? -k : k;
  n = vec3(n.xy, n.z); vec3 p0 = position * uS; vec4 p = m * vec4(p0, 1.0);
  float hang = aA.z * smoothstep(0.75, 0.05, p0.y) * uWind; p.x += hang * 0.012 * sin(uTime * 1.7 + p0.y * 5.0 + p0.x * 9.0 + uRow); p.z += hang * 0.009 * sin(uTime * 1.3 + p0.x * 11.0 + uRow * 2.0);
  vec4 w = modelMatrix * vec4(p.xyz, 1.0); vWp = w.xyz; vN = normalize(mat3(modelMatrix) * (mat3(m) * n)); vT = uv; vA = aA; vH = p0.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const frag = (mist) => `
uniform sampler2D uC, uNr, uWeave; uniform vec3 uTint, uL, uLc, uSk, uGr, uMask, uW3, uHatC, uHatN, uFire, uFireC; uniform float uHatR, uTime, uAmbK, uWarm;
varying vec2 vT; varying vec3 vN, vWp; varying vec4 vA; varying float vH;
${mist || 'vec3 westAir(vec3 c, vec3 p) { return c; }'}
vec3 bumpN(vec3 N, vec3 p, vec2 u, vec2 n) { vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(u), s1 = dFdy(u); vec3 q1p = cross(q1, N), q0p = cross(N, q0); vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float d = max(dot(T, T), dot(B, B)); float sc = d == 0.0 ? 0.0 : inversesqrt(d); return normalize(T * (n.x * sc) + B * (n.y * sc) + N * sqrt(max(1.0 - dot(n, n), 0.1))); }
void main() {
  vec4 c = texture2D(uC, vT); float a = clamp((c.a - 0.48) / max(fwidth(c.a), 0.02) + 0.5, 0.0, 1.0); if (a < 0.12) discard;
  vec3 v = cameraPosition - vWp; float dist = length(v); v /= dist; vec3 N0 = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 nr = texture2D(uNr, vT).rgb; float skin = vA.y, cloth = vA.z, eye = step(0.35, vA.w) * step(vA.w, 0.7), hot = step(0.9, vA.w);
  vec3 N = bumpN(N0, vWp, vT, (nr.xy * 2.0 - 1.0) * (1.0 - eye)); float ndv = clamp(dot(N, v), 0.0, 1.0);
  float we = texture2D(uWeave, vT * vec2(88.0, 44.0)).r * 2.0; float near = 1.0 - smoothstep(1.8, 5.0, dist); vec3 al = c.rgb * mix(1.0, we, cloth * near * 0.55); al *= mix(vec3(1.0), uTint, cloth) * mix(0.86, 0.80, skin);
  vec3 sk_ = mix(uSk, vec3(dot(uSk, vec3(0.3, 0.5, 0.2))) * vec3(1.05, 1.0, 0.92), 0.45); float ao = vA.x; ao = mix(ao, 1.0, 0.12); vec3 L = uL; float ndl = dot(N, L);
  // the brim of the hat throws a real shadow on the face
  float sun = dot(uMask, uW3) * clamp(ao * 1.9 - 0.32, 0.0, 1.0) * mix(1.0, 0.82, skin);
  if (uHatR > 0.0) { float up = dot(L, uHatN); if (up > 0.02) { float t = dot(uHatC - vWp, uHatN) / up; vec3 q = vWp + L * t - uHatC; float e = length(q); sun *= 1.0 - 0.93 * step(0.012, t) * smoothstep(uHatR, uHatR - 0.028 - t * 0.05, e); } }
  vec3 wr = mix(vec3(0.06), vec3(0.34, 0.15, 0.09), skin); vec3 di = clamp((vec3(ndl) + wr) / (1.0 + wr), 0.0, 1.0); di = mix(di, di * di * (3.0 - 2.0 * di), 0.25 * skin);
  vec3 occ = mix(vec3(ao), pow(vec3(ao), vec3(0.62, 0.95, 1.05)), skin);       // light bleeds red into the creases of skin
  vec3 amb = occ * (mix(uGr, sk_, 0.55 + 0.45 * N.y) + uWarm * uLc * (0.62 - 0.38 * N.y) * vec3(1.0, 0.82, 0.62)) * uAmbK;
  vec3 lc = mix(uLc, vec3(dot(uLc, vec3(0.36, 0.44, 0.20))) * vec3(1.06, 1.0, 0.92), 0.62 * skin); vec3 col = al * 0.3183 * (lc * sun * di + amb);
  // highlight
  float ro = clamp(nr.z, 0.08, 1.0); if (eye > 0.5) ro = 0.11; vec3 H = normalize(L + v); float ndh = clamp(dot(N, H), 0.0, 1.0), r2 = ro * ro, a2 = r2 * r2, dd = ndh * ndh * (a2 - 1.0) + 1.0, D = a2 / (3.1416 * dd * dd + 1e-5); float f0 = mix(0.04, 0.03, skin); float F = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(v, H), 0.0, 1.0), 5.0); float nl = clamp(ndl, 0.0, 1.0);
  float V = 0.25 / mix(max(ndv, 0.12), 1.0, r2 * 0.5 + 0.25); col += uLc * sun * nl * min(D, 60.0) * F * V;
  vec3 R = reflect(-v, N); float fr = f0 + (1.0 - f0) * pow(1.0 - ndv, 5.0) * (1.0 - ro * 0.75) * mix(0.55, 0.30, skin); vec3 er = mix(uGr, sk_ * 1.25, smoothstep(-0.25, 0.45, R.y)) * 0.55 * uAmbK; col += er * fr * occ * mix(1.0, 0.45, ro);
  col += al * cloth * pow(1.0 - ndv, 3.0) * 0.10 * amb;                          // fuzz of wool and cotton
  if (eye > 0.5) { vec3 k = normalize(vec3(uL.x, 0.0, uL.z) * 0.5 + vec3(0.0, 0.62, 0.0) + v * 0.9); float w = smoothstep(0.968, 0.992, dot(N0, k)); col += w * (uSk * 0.55 + uLc * 0.07) * uAmbK * (0.35 + 0.65 * ao); }
  vec3 fd = uFire - vWp; float fq = dot(fd, fd); fd *= inversesqrt(fq); col += al * uFireC * clamp((dot(N, fd) + 0.25) / 1.25, 0.0, 1.0) * (0.3 + 0.7 * ao) / (0.6 + fq);
  if (hot > 0.5) col = c.rgb * c.rgb * 2.6;
  gl_FragColor = vec4(${mist ? 'westAir(col, vWp)' : 'col'}, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function personMaterial(kit, tex, light) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uBones: { value: kit.bones }, uRow: { value: 0 }, uS: { value: 1 }, uTime: kit.U.uTime, uWind: { value: light.inside ? 0 : 1 }, uC: { value: tex.c }, uNr: { value: tex.n }, uWeave: { value: kit.weave }, uTint: { value: new THREE.Color(1, 1, 1) },
      uL: light.L, uLc: light.Lc, uSk: light.Sk, uGr: light.Gr, uMask: { value: new THREE.Vector3(1, 1, 1) }, uW3: light.W, uHatC: { value: new THREE.Vector3() }, uHatN: { value: new THREE.Vector3(0, 1, 0) }, uHatR: { value: 0 }, uFire: { value: light.fire || new THREE.Vector3(0, -99, 0) }, uFireC: { value: light.fireC || new THREE.Color(0, 0, 0) }, uAmbK: { value: light.amb ?? 1 }, uWarm: { value: light.inside ? 0.04 : 0.14 }, ...kit.air },
    vertexShader: VERT, fragmentShader: frag(kit.mist), side: THREE.DoubleSide
  });
  m.alphaToCoverage = true; m.name = 'west-person'; return m;
}
// Soft shadows of all people in one draw call: a dark contact patch and the long shadow of the low sun.
export function shadowMesh(kit, n) {
  const g = new THREE.InstancedBufferGeometry(), P = [], K = []; for (const k of [0, 1]) for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { P.push(x, y, 0); K.push(k); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
  const at = (name, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }, pos = at('iP', 4), msk = at('iM', 4); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const m = new THREE.ShaderMaterial({ uniforms: { uL: kit.U.uSunW, uW3: kit.U.uW }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `attribute float aK; attribute vec4 iP, iM; uniform vec3 uL, uW3; varying vec3 vQ; varying float vO, vE;
      void main() { vec2 d = -normalize(uL.xz + vec2(1e-4)); float el = max(uL.y, 0.12); float len = min(iP.w * length(uL.xz) / el, iM.w); vec2 s = vec2(-d.y, d.x); vec3 p; float lit = dot(iM.xyz, uW3);
        if (aK < 0.5) { p = vec3(iP.x, iP.y, iP.z) + vec3(position.x, 0.0, position.y * 2.0 - 1.0) * 0.46; vQ = vec3(position.x, position.y * 2.0 - 1.0, 0.0); vO = 0.62; }
        else { float w = 0.62; vec2 q = d * (position.y * len) + s * position.x * w; p = iP.xyz + vec3(q.x, 0.002, q.y); vQ = vec3(position.x, position.y * len / max(iP.w * length(uL.xz) / el, 0.01), 1.0); vO = 0.66 * lit * smoothstep(0.0, 0.1, uL.y) * step(0.3, len); }
        vE = aK > 0.5 && len < iP.w * length(uL.xz) / el - 0.01 ? position.y : 0.0; if (iP.w <= 0.0) { p = vec3(0.0, -900.0, 0.0); vO = 0.0; } vO *= 1.0 - smoothstep(38.0, 55.0, distance(p, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec3 vQ; varying float vO, vE; void main() { float a; if (vQ.z < 0.5) { float r = length(vQ.xy * vec2(1.0, 1.15)); a = pow(clamp(1.0 - r, 0.0, 1.0), 1.4); }
        else { float h = vQ.y, x = abs(vQ.x) * 0.62; float w = h < 0.45 ? mix(0.17, 0.20, h / 0.45) : h < 0.80 ? mix(0.20, 0.25, smoothstep(0.45, 0.72, h)) : h < 0.855 ? mix(0.25, 0.07, (h - 0.80) / 0.055) : h < 0.94 ? 0.10 : h < 0.965 ? 0.19 : 0.09; float b = 0.03 + 0.14 * h; a = (1.0 - smoothstep(w - b, w + b, x)) * (1.0 - smoothstep(0.92, 1.0, h)) * smoothstep(0.0, 0.03, h) * (1.0 - 0.45 * h); }
        gl_FragColor = vec4(0.015, 0.010, 0.006, a * vO * (1.0 - smoothstep(0.55, 1.0, vE))); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = 'west-people-shadows'; return { mesh, pos, msk };
}

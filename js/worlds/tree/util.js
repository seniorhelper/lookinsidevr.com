// Shared helpers: seeded random, geometry builders, material tweaks, GPU particles, light shafts.
import * as THREE from 'three';
import { fbm, hash } from './tex.js';

let SEED = 12345;
export const rnd = () => (SEED = (SEED * 16807) % 2147483647) / 2147483647;
export const rr = (a, b) => a + (b - a) * rnd();
export const reseed = s => { SEED = s; };

// smooth 3D noise (cheap, for vertex displacement at load)
export function n3(x, y, z, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => hash(a + c * 7919, b - c * 104729, s);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}

// Tapered, noisy tube along a list of points. r(t) radius function, uv: x around (0..uRep), y along in meters/vScale.
export function taperTube(points, rFn, radial = 10, opts = {}) {
  const { noise = 0, nFreq = 0.5, uRep = 1, vScale = 4, closed = false, seed = 0, inward = false } = opts;
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const len = curve.getLength(); const segs = Math.max(4, Math.ceil(len / (opts.step || 0.8)));
  const fr = curve.computeFrenetFrames(segs, closed);
  const pos = [], uv = [], idx = []; const p = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; curve.getPointAt(t, p); const N = fr.normals[i], B = fr.binormals[i]; const r0 = rFn(t);
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2; d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      let r = r0;
      if (noise) { const q = p.clone().addScaledVector(d, r0); r *= 1 + noise * (n3(q.x * nFreq, q.y * nFreq, q.z * nFreq, seed) - 0.5) * 2; }
      pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); uv.push(j / radial * uRep, t * len / vScale);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    if (inward) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.curve = curve; g.userData.len = len;
  return g;
}

// merge indexed/non-indexed geometries sharing position/normal/uv (+ optional color)
export function merge(list) {
  const keys = ['position', 'normal', 'uv', 'color'].filter(k => list.every(g => g.attributes[k]));
  const out = new THREE.BufferGeometry(); const idx = []; let off = 0;
  const arrs = {}; keys.forEach(k => arrs[k] = []);
  for (const g0 of list) {
    const g = g0.index ? g0 : g0; const n = g.attributes.position.count;
    keys.forEach(k => { const a = g.attributes[k].array; for (let i = 0; i < a.length; i++) arrs[k].push(a[i]); });
    if (g.index) { const ia = g.index.array; for (let i = 0; i < ia.length; i++) idx.push(ia[i] + off); } else for (let i = 0; i < n; i++) idx.push(i + off);
    off += n;
  }
  keys.forEach(k => out.setAttribute(k, new THREE.Float32BufferAttribute(arrs[k], list[0].attributes[k].itemSize)));
  out.setIndex(idx); return out;
}

// displace a geometry's vertices along normals by 3D noise (makes lumpy cells, pebbles, blobs)
export function lumpy(geo, amp, freq, seed = 0) {
  geo = geo.index ? geo : geo; const p = geo.attributes.position; const v = new THREE.Vector3();
  if (!geo.attributes.normal) geo.computeVertexNormals();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const l = v.length() || 1;
    const k = 1 + amp * ((n3(v.x * freq, v.y * freq, v.z * freq, seed) - 0.5) * 2 + 0.5 * (n3(v.x * freq * 2.3, v.y * freq * 2.3, v.z * freq * 2.3, seed + 5) - 0.5));
    p.setXYZ(i, v.x * k, v.y * k, v.z * k); void l;
  }
  geo.computeVertexNormals(); return geo;
}
// polyhedron geometries are non-indexed with split normals; merge vertices so lumps stay watertight
export function smoothIco(r, detail) {
  const g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const p = g.attributes.position, map = new Map(), verts = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
    let j = map.get(k); if (j === undefined) { j = verts.length / 3; map.set(k, j); verts.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); o.setIndex(idx);
  const uv = []; for (let i = 0; i < verts.length; i += 3) { const x = verts[i], y = verts[i + 1], z = verts[i + 2], l = Math.hypot(x, y, z) || 1; uv.push(Math.atan2(z, x) / 6.2832 + 0.5, y / l * 0.5 + 0.5); }
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.computeVertexNormals(); return o;
}

// ---------- material tweaks via onBeforeCompile ----------
// Fake translucency: rim glow + light passing through from the key light + optional height glow.
export function translucent(mat, o) {
  const U = {
    uTrans: { value: new THREE.Color(o.color ?? 0x88ff66) }, uTransK: { value: new THREE.Vector3(o.base ?? 0.15, o.rim ?? 0.5, o.back ?? 0.6) },
    uSunDir: o.sunDir, uTopY: { value: new THREE.Vector3(o.y0 ?? 0, o.y1 ?? 0, o.top ?? 0) }
  };
  mat.userData.u = U;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
    vWP = (modelMatrix * wp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uTrans; uniform vec3 uTransK; uniform vec3 uSunDir; uniform vec3 uTopY; varying vec3 vWP;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 Vv = normalize(vViewPosition); float nv = abs(dot(normal, Vv));
    vec3 sv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
    float back = max(0.0, dot(-normal, sv)) * 0.7 + pow(max(0.0, dot(-Vv, sv)), 4.0) * 0.6;
    float top = uTopY.z > 0.0 ? smoothstep(uTopY.x, uTopY.y, vWP.y) * uTopY.z : 0.0;
    totalEmissiveRadiance += uTrans * diffuseColor.rgb * (uTransK.x + uTransK.y * pow(1.0 - nv, 2.0) + uTransK.z * back + top); }`);
    if (o.wind) {
      sh.uniforms.uTime = o.time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float ph = 0.0;
  #ifdef USE_INSTANCING
    ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
  #endif
    float k = position.y * position.y * ${o.wind.toFixed(4)};
    transformed.z += sin(uTime * 1.1 + ph) * k + sin(uTime * 2.3 + ph * 1.7 + position.x) * k * 0.25;
    transformed.x += sin(uTime * 0.8 + ph * 1.3) * k * 0.4; }`);
    }
    if (o.extra) o.extra(sh);
  };
  mat.customProgramCacheKey = () => 'trans' + (o.key || '') + (o.wind ? 'w' : '');
  return mat;
}

// ---------- GPU particles (one Points draw call, positions animated in the vertex shader) ----------
// kind: 0 drifting motes, 1 rising bubbles, 2 falling, 3 pollen sparkle
export function particles(o) {
  const n = o.count, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const p = o.place(i); pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; seed[i * 4] = rnd(); seed[i * 4 + 1] = rnd(); seed[i * 4 + 2] = rnd(); seed[i * 4 + 3] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(o.color) }, uSize: { value: o.size }, uScale: { value: 600 }, uSpan: { value: o.span ?? 20 }, uSpeed: { value: o.speed ?? 0.3 }, uOpacity: { value: o.opacity ?? 0.8 } }]),
    vertexShader: `#include <common>
#include <fog_pars_vertex>
attribute vec4 aSeed; uniform float uTime, uSize, uScale, uSpan, uSpeed; varying float vA; varying float vS;
void main(){
  vec3 p = position; float t = uTime * uSpeed;
  ${o.kind === 1 ? 'p.y += mod(t * (0.6 + aSeed.x) + aSeed.y * uSpan, uSpan) - uSpan * 0.5; p.x += sin(t * 3.0 + aSeed.z * 30.0) * 0.12; p.z += cos(t * 2.6 + aSeed.w * 30.0) * 0.12;'
        : o.kind === 2 ? 'p.y -= mod(t * (0.8 + aSeed.x) + aSeed.y * uSpan, uSpan) - uSpan * 0.5; p.x += sin(t + aSeed.z * 20.0) * 0.3;'
          : 'p += vec3(sin(t * (0.3 + aSeed.x) + aSeed.y * 40.0), sin(t * (0.25 + aSeed.z) + aSeed.w * 40.0) * 0.7, cos(t * (0.28 + aSeed.y) + aSeed.x * 40.0)) * uSpan * 0.08;'}
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float sz = uSize * (0.5 + aSeed.w);
  float ps = sz * uScale / max(0.1, -mvPosition.z);
  gl_PointSize = clamp(ps, 2.5, 48.0);
  vA = ${o.kind === 3 ? '0.55 + 0.45 * sin(uTime * (1.0 + aSeed.x * 1.5) + aSeed.y * 30.0)' : '1.0'};
  vA *= smoothstep(0.3, 1.5, -mvPosition.z) * clamp(ps / 2.5, 0.0, 1.0); vS = aSeed.z;   // tiny far points fade instead of twinkling
  #include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform vec3 uColor; uniform float uOpacity; varying float vA; varying float vS;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard;
  ${o.kind === 1 && !o.soft ? 'float a = smoothstep(1.0, 0.75, d) * (0.25 + 0.75 * smoothstep(0.55, 0.9, d)) + 0.8 * smoothstep(0.35, 0.0, length(c + vec2(0.17, 0.17)) * 2.0);'
        : 'float a = pow(1.0 - d, 1.6);'}
  gl_FragColor = vec4(uColor * (0.8 + 0.4 * vS), a * vA * uOpacity);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
    transparent: true, depthWrite: false, blending: o.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending, fog: true
  });
  m.uniforms.uTime = o.time;
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData.scaleU = m.uniforms.uScale; return pts;
}

// ---------- fake light shaft (additive cone, soft edges, fades at both ends) ----------
let shaftMat = null;
export function shaftMaterial(time) {
  if (shaftMat) return shaftMat;
  shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uColor: { value: new THREE.Color(1, 0.9, 0.7) } },
    vertexShader: `varying vec2 vUv; varying float vF; varying vec3 vP;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal);
  vF = abs(dot(n, normalize(-mv.xyz))); vP = position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vF; varying vec3 vP;
void main(){ float ends = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
  float edge = pow(vF, 2.0); float shimmer = 0.75 + 0.25 * sin(vP.y * 0.7 + vUv.x * 18.0 + uTime * 0.4);
  gl_FragColor = vec4(uColor * edge * ends * shimmer * 0.14, 1.0);
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide
  });
  return shaftMat;
}
// cone from 'from' toward 'to', radii r0 (at from) r1 (at to)
export function shaft(from, to, r0, r1, time, color) {
  const len = from.distanceTo(to); const g = new THREE.CylinderGeometry(r0, r1, len, 20, 1, true);
  g.translate(0, -len / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  let m = shaftMaterial(time); if (color) { m = m.clone(); m.uniforms.uTime = time; m.uniforms.uColor.value.set(color); }
  const mesh = new THREE.Mesh(g, m); mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
  mesh.renderOrder = 5; mesh.frustumCulled = true; return mesh;
}

// soft additive glow sprite (fake bloom)
let glowT = null;
export function glowSprite(color, size, opacity = 0.5) {
  if (!glowT) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); glowT = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size); return s;
}

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { fbm };

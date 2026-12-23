// Shared kit for the reef animals: maths helpers, a lofted fish body builder with fins, a per-pixel texture painter,
// the swim shader (body undulation, turning bend, fin flutter) and the caustic light patch for every creature material,
// plus a small steering "brain" for instanced fish. Units: metres. Fish geometry is built at total length 1
// (snout at z = +0.5, tail tip at z = -0.5) and scaled to the real animal by its instance matrix.
// Nothing in any update() allocates.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const gs = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// smooth interpolation through knots (x ascending)
export function knots(X, V) { return x => { if (x <= X[0]) return V[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) { const k = (x - X[i - 1]) / (X[i] - X[i - 1]), s = k * k * (3 - 2 * k); return V[i - 1] + (V[i] - V[i - 1]) * s; } return V[V.length - 1]; }; }
// value noise 2D (CPU, for painting)
function h2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), ux), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), ux), uy); }
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
export const srgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };   // linear rgb from a hex colour
export const mix3 = (a, b, t, o) => { o[0] = lerp(a[0], b[0], t); o[1] = lerp(a[1], b[1], t); o[2] = lerp(a[2], b[2], t); return o; };

/* ------------------------------------------------------------------------------------------------------------------
   Texture painter. paint(w, h, fn) calls fn(x01, y01, out) per pixel; out = [r, g, b, a, rough] in LINEAR colour
   (0..1). Returns { map (sRGB colour + alpha), rough (roughness in G, for roughnessMap) }.
   ------------------------------------------------------------------------------------------------------------------ */
const toS = v => { v = cl(v); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };
// Baked copies of the painted textures (assets/ocean/cr-*.png, made by tools/bake-cr.mjs) are loaded by index.js into
// BAKED before any animal is built; a painter with a key uses its baked copy when there is one, else paints (and keeps the
// canvas in BAKE_OUT so the bake tool can save it).
export const BAKED = {}, BAKE_OUT = {};
function bakedTex(key, srgb, aniso) { const im = BAKED[key]; if (!im) return null; const t = new THREE.Texture(im); t.needsUpdate = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
export function paint(w, h, fn, { rough = true, aniso = 4, key = null } = {}) {
  if (key && BAKED[key] && (!rough || BAKED[key + '-r'])) return { map: bakedTex(key, true, aniso), rough: rough ? bakedTex(key + '-r', false, aniso) : null, canvas: null };
  const c1 = document.createElement('canvas'); c1.width = w; c1.height = h; const g1 = c1.getContext('2d'), d1 = g1.createImageData(w, h);
  let c2 = null, g2 = null, d2 = null; if (rough) { c2 = document.createElement('canvas'); c2.width = w; c2.height = h; g2 = c2.getContext('2d'); d2 = g2.createImageData(w, h); }
  const o = [0, 0, 0, 1, 0.5];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o[3] = 1; o[4] = 0.5; fn((x + 0.5) / w, 1 - (y + 0.5) / h, o); const i = (y * w + x) * 4;   // painters get (u, v) texture coordinates; canvas rows run down
    d1.data[i] = toS(o[0]); d1.data[i + 1] = toS(o[1]); d1.data[i + 2] = toS(o[2]); d1.data[i + 3] = Math.round(cl(o[3]) * 255);
    if (d2) { const r = Math.round(cl(o[4]) * 255); d2.data[i] = r; d2.data[i + 1] = r; d2.data[i + 2] = r; d2.data[i + 3] = 255; }
  }
  g1.putImageData(d1, 0, 0); if (g2) g2.putImageData(d2, 0, 0);
  if (key) { BAKE_OUT[key] = c1; if (c2) BAKE_OUT[key + '-r'] = c2; }
  const map = new THREE.CanvasTexture(c1); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = aniso; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  let r = null; if (c2) { r = new THREE.CanvasTexture(c2); r.anisotropy = aniso; }
  return { map, rough: r, canvas: c1 };
}
// height function -> tangent-space normal map. fn(x01, y01) -> height (any scale); k = strength
export function normalPaint(w, h, fn, k = 1, { wrapX = false, key = null } = {}) {
  if (key && BAKED[key]) return bakedTex(key, false, 4);
  const H = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = fn((x + 0.5) / w, 1 - (y + 0.5) / h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = wrapX ? (x - 1 + w) % w : Math.max(0, x - 1), xr = wrapX ? (x + 1) % w : Math.min(w - 1, x + 1), yu = Math.max(0, y - 1), yd = Math.min(h - 1, y + 1);
    const dx = (H[y * w + xr] - H[y * w + xl]) * k, dy = (H[yd * w + x] - H[yu * w + x]) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d.data[i] = Math.round((-dx / l * 0.5 + 0.5) * 255); d.data[i + 1] = Math.round((dy / l * 0.5 + 0.5) * 255); d.data[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255); d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0); if (key) BAKE_OUT[key] = c; const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

/* ------------------------------------------------------------------------------------------------------------------
   Fish atlas layout (u, v of the shared UV space):
   body   u 0..0.75 : x = position along the body (0 = caudal base, 1 = snout), y = angle around the body
                      (0 = top of the back, 0.25 = left flank, 0.5 = belly, 0.75 = right flank, 1 = back again)
   fins   u 0.75..1 : four bands in v: dorsal 0..0.25, anal 0.25..0.5, caudal 0.5..0.75, pectoral/pelvic 0.75..1
                      inside a band: x = along the fin base (0 rear .. 1 front; caudal: 0 base .. 1 tip), y = 0 root .. 1 edge
   eyes   are placed at body u > 1 (x clamps): painters treat region 'eye' themselves via the fin band trick below.
   ------------------------------------------------------------------------------------------------------------------ */
export const BODY_U = 0.75;
export function atlasRegion(x, y) {   // -> [region, a, b]
  if (x < BODY_U) return ['body', x / BODY_U, y];
  const fx = (x - BODY_U) / (1 - BODY_U), band = Math.min(3, Math.floor(y * 4)), fy = y * 4 - band;
  return [['dorsal', 'anal', 'caudal', 'pec'][band], fx, fy];
}
const EYE_UV = [0.999, 0.999];   // eyes use their own material (no texture lookup)

/* ------------------------------------------------------------------------------------------------------------------
   Fish geometry. spec:
     w(u), h(u), yc(u): half width, half height and centre height of the body section at u (0 caudal base .. 1 snout),
       in units of total length; cf: caudal fin length fraction; p: section squareness (1 ellipse, <1 boxier)
     dorsal / anal: [{ u0, u1, h: (v)->height, sweep }]  (v 0 rear .. 1 front along the base)
     caudal: { type: 'fork'|'lunate'|'round'|'trunc', spread, len }
     pec: { u, a (angle around body where it attaches), len, wid, down }, pelvic likewise (optional)
     eye: { u, a, r }  (a = angle around from the top, radians; ~1.3 = upper flank)
   Attributes: aZ (body axis position, -0.5 tail .. 0.5 snout), aFin (0 body, 1 left pec, 2 right pec, 3 median fins),
   aFd (distance from the fin root, for flapping). Returns { body: geometry (body + fins), eyes: geometry }.
   ------------------------------------------------------------------------------------------------------------------ */
export function fishGeometry(spec) {
  const { w, h, yc, cf = 0.2, p = 0.9, nU = 28, nA = 20, fr = 1 } = spec;   // fr: fin grid resolution factor
  const zOf = u => -0.5 + cf + u * (1 - cf);
  const pos = [], uv = [], az = [], fin = [], fd = [], idx = [], jw = [];
  const sp = v => Math.sign(v) * Math.pow(Math.abs(v), p);
  // ---- body: rings from the caudal base to the snout, closed with a point at the snout
  const ring = (u, a) => { const ca = Math.sin(a), sa = Math.cos(a); return [sp(ca) * w(u), yc(u) + sp(sa) * h(u), zOf(u)]; };   // a = 0 top, pi/2 left
  for (let i = 0; i <= nU; i++) {
    const u = Math.pow(i / nU, 0.85);   // denser toward the tail is fine; snout gets rounding from w/h -> 0
    for (let j = 0; j <= nA; j++) { const a = j / nA * TAU, q = ring(u, a); pos.push(q[0], q[1], q[2]); uv.push(u * BODY_U * 0.995, j / nA); az.push(q[2]); fin.push(0); fd.push(0);
      jw.push(spec.jaw ? ss(spec.jaw.u0, 1, u) * ss(0.05, -0.35, Math.cos(a)) : 0); }
  }
  for (let i = 0; i < nU; i++) for (let j = 0; j < nA; j++) { const a = i * (nA + 1) + j, b = a + nA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  // caps: tail base (small) and snout tip
  const capAt = (u, flip) => { const c = pos.length / 3, q = ring(u, 0); pos.push(0, yc(u), zOf(u) + (flip ? 0.004 : -0.002)); uv.push(u * BODY_U * 0.995, 0.5); az.push(zOf(u)); fin.push(0); fd.push(0);
    const r0 = (u === 0 ? 0 : nU) * (nA + 1); for (let j = 0; j < nA; j++) flip ? idx.push(c, r0 + j, r0 + j + 1) : idx.push(c, r0 + j + 1, r0 + j); };
  capAt(0, false); capAt(1, true);
  // ---- fins: flat grids (double-sided material)
  const grid = (nx, ny, at, band, finId, rootFd) => {   // at(fx, fy) -> [x,y,z]
    nx = Math.max(2, Math.round(nx * fr)); ny = Math.max(1, Math.round(ny * fr));
    const s = pos.length / 3;
    for (let a = 0; a <= ny; a++) for (let b = 0; b <= nx; b++) { const fx = b / nx, fy = a / ny, q = at(fx, fy); pos.push(q[0], q[1], q[2]);
      uv.push(BODY_U + (1 - BODY_U) * (0.01 + fx * 0.98), (band + 0.02 + fy * 0.96) / 4); az.push(q[2]); fin.push(finId); fd.push(rootFd ? fy : 0); }
    for (let a = 0; a < ny; a++) for (let b = 0; b < nx; b++) { const i0 = s + a * (nx + 1) + b, i1 = i0 + nx + 1; idx.push(i0, i0 + 1, i1, i1, i0 + 1, i1 + 1); }
  };
  for (const d of spec.dorsal || []) grid(10, 3, (fx, fy) => { const u = lerp(d.u0, d.u1, fx), top = yc(u) + h(u) * 0.97, H = d.h(fx); return [0, top + H * fy, zOf(u) - (d.sweep || 0.3) * H * fy]; }, 0, 3, true);
  for (const d of spec.anal || []) grid(8, 3, (fx, fy) => { const u = lerp(d.u0, d.u1, fx), bot = yc(u) - h(u) * 0.97, H = d.h(fx); return [0, bot - H * fy, zOf(u) - (d.sweep || 0.3) * H * fy]; }, 1, 3, true);
  if (spec.caudal) {
    const c = spec.caudal, y0 = yc(0), hb = h(0) * 0.95, L = (c.len ?? 1) * cf, sp2 = c.spread ?? 0.16;
    grid(4, 12, (fx, fy) => {   // fx: base -> tip, fy: bottom -> top lobe
      const q = fy * 2 - 1, aq = Math.abs(q);
      if (c.type === 'hetero') {   // shark tail: long upper lobe sweeping up, short lower lobe
        const up = q > 0, ln = up ? 0.3 + 0.7 * Math.pow(q, 0.7) : 0.28 + 0.42 * Math.pow(-q, 0.9), sp3 = lerp(hb, up ? sp2 * 1.4 : sp2 * 0.8, Math.pow(fx, 0.8));
        return [0, y0 + q * sp3 + (up ? fx * L * 0.55 * q : -fx * L * 0.12 * (-q)), zOf(0) - 0.004 - fx * L * ln];
      }
      let len = 1; if (c.type === 'fork') len = 0.45 + 0.55 * Math.pow(aq, 1.4); else if (c.type === 'lunate') len = 0.35 + 0.65 * Math.pow(aq, 0.9); else if (c.type === 'round') len = 1 - 0.35 * aq * aq; else len = 0.92 + 0.08 * aq;
      const spread = lerp(hb, sp2, Math.pow(fx, 0.8));
      return [0, y0 + q * spread, zOf(0) - 0.004 - fx * L * len];
    }, 2, 3, false);
  }
  const pair = (P, finId) => { if (!P) return; for (const sd of [1, -1]) grid(4, 3, (fx, fy) => {
    const u = P.u + (fx - 0.5) * P.wid, a = P.a, q = ring(u, sd > 0 ? a : TAU - a), out = sd * (P.out ?? 0.35), back = P.len * fy;
    return [q[0] + out * back, q[1] - (P.down ?? 0.25) * back, q[2] - back * 0.9 - (fx - 0.5) * 0.01]; }, 3, sd > 0 ? finId : finId + 1, true); };
  pair(spec.pec, 1); pair(spec.pelvic, 1);
  while (jw.length < pos.length / 3) jw.push(0);
  const g = new THREE.BufferGeometry(); g.setAttribute('aJaw', new THREE.Float32BufferAttribute(jw, 1));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aZ', new THREE.Float32BufferAttribute(az, 1)); g.setAttribute('aFin', new THREE.Float32BufferAttribute(fin, 1)); g.setAttribute('aFd', new THREE.Float32BufferAttribute(fd, 1));
  g.setIndex(idx); g.computeVertexNormals();
  // ---- eyes: two spheres, set into the head surface, own geometry (own glossy material)
  let eyes = null;
  if (spec.eye) {
    const E = spec.eye, list = [];
    for (const sd of [1, -1]) { const q = ring(E.u, sd > 0 ? E.a : TAU - E.a), s = new THREE.SphereGeometry(E.r, 14, 10); s.scale(0.55, 1, 1); s.rotateY(sd * 0.25);
      s.translate(q[0] - sd * E.r * 0.25, q[1], q[2]); list.push(s); }
    eyes = mergeGeos(list); const n = eyes.attributes.position.count;
    eyes.setAttribute('aZ', new THREE.Float32BufferAttribute(new Float32Array(n).map((_, i) => eyes.attributes.position.getZ(i)), 1));
    eyes.setAttribute('aFin', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); eyes.setAttribute('aFd', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); eyes.setAttribute('aJaw', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    // eye colour by vertex: dark pupil facing out, a ring of iris colour
    const col = new Float32Array(n * 3), N = eyes.attributes.normal, iris = srgb(E.iris ?? 0x6a5a20);
    for (let i = 0; i < n; i++) { const out = Math.abs(N.getX(i)), pup = ss(0.72, 0.8, out), ir = ss(0.4, 0.55, out); for (let k = 0; k < 3; k++) col[i * 3 + k] = lerp(lerp(0.02, iris[k], ir), 0.004, pup); }
    eyes.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  return { body: g, eyes };
}
export function mergeGeos(list) {
  const geos = list.map(g => g.index ? g.toNonIndexed() : g), names = Object.keys(geos[0].attributes);
  let n = 0; geos.forEach(g => { n += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  for (const nm of names) { if (!geos.every(g => g.attributes[nm])) continue; const sz = geos[0].attributes[nm].itemSize, arr = new Float32Array(n * sz); let o = 0; geos.forEach(g => { arr.set(g.attributes[nm].array, o); o += g.attributes[nm].array.length; }); out.setAttribute(nm, new THREE.BufferAttribute(arr, sz)); }
  return out;
}

/* ------------------------------------------------------------------------------------------------------------------
   Materials. creatureMaterial(opts, K) = MeshStandard/Physical with:
     swim: per-instance aSw = (phase, amplitude, bend), body undulation (wave travelling head -> tail),
           C-bend for turning, pectoral fins sculling, a tiny head counter-yaw
     caustics: slow moving light patches on up-facing skin (env.causticsTex or a cheap procedural fallback)
   K = { uTime, caustics (texture | null), cauK (strength uniform) } shared by all creatures.
   ------------------------------------------------------------------------------------------------------------------ */
const CAU_PARS_V = 'varying vec3 vCW;';
const CAU_V = `{ vec4 cw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  cw = instanceMatrix * cw;
  #endif
  vCW = (modelMatrix * cw).xyz; }`;
const CAU_PARS_F = `varying vec3 vCW; uniform float uTime; uniform float uCauK;
#ifdef CR_CAUTEX
uniform sampler2D uCau;
float crCau(vec2 p){ float a = texture2D(uCau, p * 0.11 + vec2(uTime * 0.017, uTime * 0.011)).r, b = texture2D(uCau, p * 0.083 - vec2(uTime * 0.013, -uTime * 0.015)).r; return min(a, b) * 1.6; }
#else
float crCau(vec2 p){ vec2 q = p * 0.9; float a = sin(q.x * 1.7 + uTime * 0.6 + sin(q.y * 1.3 + uTime * 0.4)), b = sin(q.y * 1.9 - uTime * 0.5 + sin(q.x * 1.1 - uTime * 0.3));
  return pow(max(0.0, 1.0 - abs(a + b) * 0.6), 4.0); }
#endif`;
const CAU_F = `{ vec3 wn = inverseTransformDirection(normal, viewMatrix); float up = max(0.0, wn.y); float dk = clamp(1.0 + vCW.y / 26.0, 0.15, 1.0);
  reflectedLight.directDiffuse += diffuseColor.rgb * crCau(vCW.xz) * up * dk * uCauK; }`;
const SWIM_PARS = `attribute float aZ; attribute float aFin; attribute float aFd; attribute float aJaw; uniform float uJaw;
#ifdef CR_INST
attribute vec3 aSw;
#else
uniform vec3 uSw;
#endif
uniform vec4 uSwimK;   // x wave number, y head stiffness power, z pec amplitude, w overall amplitude
vec3 crSwim(vec3 p, vec3 sw){
  float t = 0.5 - aZ;                                  // 0 at the snout .. 1 at the tail tip
  p.y -= aJaw * uJaw; p.z -= aJaw * uJaw * 0.25;       // open mouth (whale shark, moray)
  float env = pow(t, uSwimK.y) * 0.9 + 0.035;          // stiff head, flexible tail
  float wave = sin(sw.x - t * uSwimK.x);
  p.x += sw.y * uSwimK.w * env * wave;
  p.x -= sw.y * uSwimK.w * 0.05 * sin(sw.x) * smoothstep(0.35, 0.0, t);   // a little head counter-yaw
  p.x += sw.z * aZ * aZ * 2.0;                         // turning: the whole body curves into a C
  float pec = step(0.5, aFin) * (1.0 - step(2.5, aFin));
  float sd = aFin < 1.5 ? 1.0 : -1.0;
  float fl = sin(sw.x * 0.55 + 1.3) * uSwimK.z * aFd;
  p.x += pec * sd * fl * 0.04; p.z += pec * fl * 0.03; p.y += pec * fl * 0.015;
  return p; }`;
export function creatureMaterial(opts, K, { swim = null, inst = false, physical = false, key = 'c', extra = null } = {}) {
  const M = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const mat = new M(Object.assign({ roughness: 0.45, metalness: 0 }, opts));
  const U = { uSwimK: { value: new THREE.Vector4(5.5, 1.7, 1, 0.07) }, uSw: { value: new THREE.Vector3() }, uJaw: { value: 0 } };
  if (swim) U.uSwimK.value.set(swim[0], swim[1], swim[2], swim[3]);
  mat.userData.U = U;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = K.uTime; sh.uniforms.uCauK = K.cauK; if (K.caustics) sh.uniforms.uCau = { value: K.caustics };
    sh.uniforms.uSwimK = U.uSwimK; sh.uniforms.uSw = U.uSw; sh.uniforms.uJaw = U.uJaw;
    let pre = ''; if (inst) pre += '#define CR_INST\n'; if (K.caustics) pre += '#define CR_CAUTEX\n';
    sh.vertexShader = pre + sh.vertexShader.replace('#include <common>', '#include <common>\n' + CAU_PARS_V + (swim ? '\n' + SWIM_PARS : ''))
      .replace('#include <project_vertex>', CAU_V + '\n#include <project_vertex>');
    if (swim) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef CR_INST
      transformed = crSwim(transformed, aSw);
      #else
      transformed = crSwim(transformed, uSw);
      #endif`);
    sh.fragmentShader = pre + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CAU_PARS_F)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + CAU_F);
    if (extra) extra(sh);
  };
  mat.customProgramCacheKey = () => 'ocr-' + key + (inst ? 'i' : '') + (swim ? 's' : '') + (K.caustics ? 't' : '');
  return mat;
}
export function eyeMaterial(K, key, inst, swim) {
  return creatureMaterial({ vertexColors: true, roughness: 0.06, metalness: 0, envMapIntensity: 1.4 }, K, { swim, inst, key: 'eye' + key });
}

/* ------------------------------------------------------------------------------------------------------------------
   A species = one InstancedMesh for body+fins and one for the eyes, sharing per-instance swim data.
   ------------------------------------------------------------------------------------------------------------------ */
export function species(K, { geo, map, rough, normal, max, swim, key, matOpts = {}, iris }) {
  const aSw = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); aSw.setUsage(THREE.DynamicDrawUsage);
  const body = geo.body.clone(); body.setAttribute('aSw', aSw);
  const mat = creatureMaterial(Object.assign({ map, roughnessMap: rough, normalMap: normal, normalScale: new THREE.Vector2(0.6, 0.6), side: THREE.DoubleSide, alphaTest: 0.45, alphaToCoverage: true, roughness: 1, envMapIntensity: 0.9 }, matOpts), K, { swim, inst: true, key });
  const mesh = new THREE.InstancedMesh(body, mat, max); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.name = key;
  let eyes = null;
  if (geo.eyes) { const eg = geo.eyes.clone(); eg.setAttribute('aSw', aSw); eyes = new THREE.InstancedMesh(eg, eyeMaterial(K, key, true, swim), max); eyes.instanceMatrix = mesh.instanceMatrix; eyes.frustumCulled = false; eyes.count = 0; eyes.name = key + '-eyes'; }
  return { mesh, eyes, aSw, max, n: 0, set count(c) { mesh.count = c; if (eyes) eyes.count = c; } };
}

/* ------------------------------------------------------------------------------------------------------------------
   Fish brain: steering with burst-and-coast swimming. Each fish has a home (centre + radii), wanders to random points
   inside it, keeps clear of the rider, and (optionally) dashes to a shelter point when the rider is close.
   The tail beat drives speed: thrust while beating, drag while gliding, so fish accelerate with the tail and glide.
   ------------------------------------------------------------------------------------------------------------------ */
const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _fw = new THREE.Vector3(), _up = new THREE.Vector3(), _rt = new THREE.Vector3(), _d = new THREE.Vector3();
const UPV = new THREE.Vector3(0, 1, 0);
export class School {
  // sp: species handle; o: { len (m), speed (m/s cruise), fear (m), shelter fn?, avoid [[x,y,z,r]], R rng, sep (m) }
  constructor(sp, o) { this.sp = sp; this.o = o; this.f = []; this.R = o.R || Math.random; this.t = 0; }
  add(home, rad, o = {}) {   // home: Vector3, rad: [rx, ry, rz]
    const R = this.R, f = { p: home.clone().add(_s.set((R() - 0.5) * rad[0], (R() - 0.5) * rad[1], (R() - 0.5) * rad[2])), v: new THREE.Vector3((R() - 0.5), 0, (R() - 0.5)).multiplyScalar(0.1),
      fw: new THREE.Vector3(0, 0, 1), home, rad, tg: new THREE.Vector3(), tT: 0, ph: R() * TAU, amp: 0, beat: 0, beatT: R(), bend: 0, yawV: 0,
      len: (this.o.len || 0.1) * (o.scale || (0.85 + R() * 0.3)), sp: (this.o.speed || 0.2) * (0.8 + R() * 0.4), shelter: o.shelter || null, scared: 0, pair: o.pair ?? -1, offs: o.offs || null, hide: 0, id: this.sp.n++ };
    this.pickTarget(f); f.p.copy(f.tg); this.f.push(f); this.sp.count = this.sp.n; return f;
  }
  pickTarget(f) { const R = this.R; f.tg.set(f.home.x + (R() - 0.5) * f.rad[0], f.home.y + (R() - 0.5) * f.rad[1], f.home.z + (R() - 0.5) * f.rad[2]); f.tT = 2 + R() * 5; }
  // rider: position; calm: 0..1 how still the rider is (fish get used to a still diver and come back out)
  update(dt, rider, visible = true, calm = 0) {
    this.t += dt; const o = this.o, fear = o.fear || 2, fear2 = fear * fear, list = this.f, n = list.length;
    for (let i = 0; i < n; i++) {
      const f = list[i];
      // target selection: a pair follows its partner (offset), otherwise wander inside home
      f.tT -= dt; if (f.pair >= 0) { const L = list[f.pair]; f.tg.copy(L.p).addScaledVector(L.fw, -f.len * 0.9).addScaledVector(_rt.set(L.fw.z, 0, -L.fw.x), f.len * 0.7); }
      else if (f.tT < 0 || f.p.distanceToSquared(f.tg) < f.len * f.len * 4) this.pickTarget(f);
      // the rider: within fear distance, swim away (or into the shelter)
      _d.subVectors(f.p, rider); const d2 = _d.lengthSq();
      const near = (d2 < fear2 ? 1 - Math.sqrt(d2) / fear : 0) * (1 - 0.85 * calm); f.scared = Math.max(near, f.scared - dt * 0.35);
      let desX = f.tg.x - f.p.x, desY = f.tg.y - f.p.y, desZ = f.tg.z - f.p.z;
      if (f.shelter && f.scared > 0.02) { const k = ss(0, 0.4, f.scared); desX = lerp(desX, f.shelter.x - f.p.x, k); desY = lerp(desY, f.shelter.y - f.p.y, k); desZ = lerp(desZ, f.shelter.z - f.p.z, k); }
      else if (near > 0) { const l = Math.sqrt(d2) || 1, k = near * 3; desX += _d.x / l * k; desY += _d.y / l * k * 0.5; desZ += _d.z / l * k; }
      // keep a little space from the next fish in the list (cheap separation)
      if (n > 1) { const g = list[(i + 1) % n], sx = f.p.x - g.p.x, sy = f.p.y - g.p.y, sz = f.p.z - g.p.z, s2 = sx * sx + sy * sy + sz * sz, mn = (o.sep || f.len * 1.6); if (s2 < mn * mn && s2 > 1e-8) { const k = (mn - Math.sqrt(s2)) / mn * 2; desX += sx * k / mn; desY += sy * k / mn; desZ += sz * k / mn; } }
      for (const a of o.avoid || []) { const ax = f.p.x - a[0], ay = f.p.y - a[1], az = f.p.z - a[2], a2 = ax * ax + ay * ay + az * az; if (a2 < a[3] * a[3]) { const l = Math.sqrt(a2) || 1, k = (a[3] - l) / a[3] * 3; desX += ax / l * k; desY += ay / l * k; desZ += az / l * k; } }
      const dl = Math.hypot(desX, desY, desZ) || 1; desY *= 0.6;
      // steer the heading (limited turn rate), measure the yaw rate for the body bend
      const turn = Math.min(1, dt * (1.6 + f.scared * 4));
      const ox = f.fw.x, oz = f.fw.z;
      f.fw.x += (desX / dl - f.fw.x) * turn; f.fw.y += (desY / dl - f.fw.y) * turn * 0.6; f.fw.z += (desZ / dl - f.fw.z) * turn;
      f.fw.y = cl(f.fw.y, -0.45, 0.45); f.fw.normalize();
      const yawRate = (ox * f.fw.z - oz * f.fw.x) / Math.max(dt, 1e-3);
      f.yawV += (yawRate - f.yawV) * Math.min(1, dt * 6);
      // burst and coast: beat the tail while slower than wanted, glide when faster
      const want = f.sp * (1 + f.scared * 3.5) * cl(dl / (f.len * 6), 0.25, 1);
      const spd = f.v.length();
      f.beatT -= dt; if (f.beatT < 0) { f.beat = spd < want ? 1 : 0; f.beatT = f.beat ? 0.35 + this.R() * 0.4 : 0.25 + this.R() * 0.6; }
      if (f.scared > 0.3) f.beat = 1;
      const thrust = f.beat * want * 2.2, drag = 1.6;
      const ns = Math.max(0, spd + (thrust - drag * spd) * dt);
      f.v.copy(f.fw).multiplyScalar(ns);
      f.p.addScaledVector(f.v, dt);
      // tail: frequency follows speed (in body lengths), amplitude eases with the beat
      f.amp += ((f.beat ? 1 : 0.18) - f.amp) * Math.min(1, dt * 5);
      f.ph += dt * (5 + 9 * ns / f.len * 0.25 + f.scared * 8);
      f.bend += (cl(-f.yawV * 0.045, -0.09, 0.09) - f.bend) * Math.min(1, dt * 8);
      if (visible) this.write(f.id, f);
    }
    if (visible) { this.sp.aSw.needsUpdate = true; this.sp.mesh.instanceMatrix.needsUpdate = true; }
  }
  write(i, f) {
    // heading frame: forward = fw, keep the back up (small bank into turns)
    _fw.copy(f.fw); _rt.crossVectors(UPV, _fw); if (_rt.lengthSq() < 1e-6) _rt.set(1, 0, 0); _rt.normalize(); _up.crossVectors(_fw, _rt);
    _up.addScaledVector(_rt, cl(f.bend * 3, -0.3, 0.3)).normalize(); _rt.crossVectors(_up, _fw);
    const s = f.len * (1 - f.hide);
    _m.makeBasis(_rt.multiplyScalar(s), _up.multiplyScalar(s), _fw.multiplyScalar(s)); _m.setPosition(f.p);
    this.sp.mesh.setMatrixAt(i, _m);
    const a = this.sp.aSw.array; a[i * 3] = f.ph; a[i * 3 + 1] = f.amp; a[i * 3 + 2] = f.bend;
  }
}

/* small helper for a single, script-driven fish (hero animals that are not instanced schools) */
export function setFishMatrix(sp, i, pos, fw, len, ph, amp, bend, roll = 0) {
  _fw.copy(fw).normalize(); _rt.crossVectors(UPV, _fw); if (_rt.lengthSq() < 1e-6) _rt.set(1, 0, 0); _rt.normalize(); _up.crossVectors(_fw, _rt);
  if (roll) { _up.applyAxisAngle(_fw, roll); _rt.crossVectors(_up, _fw); }
  _m.makeBasis(_rt.multiplyScalar(len), _up.multiplyScalar(len), _fw.multiplyScalar(len)); _m.setPosition(pos); sp.mesh.setMatrixAt(i, _m);
  const a = sp.aSw.array; a[i * 3] = ph; a[i * 3 + 1] = amp; a[i * 3 + 2] = bend; sp.aSw.needsUpdate = true; sp.mesh.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------------------------------------------------------------
   Skinning helper for the bigger animals (turtle, octopus, manta, ray, eel): build a bone tree, bind weights from a
   function. bones: [{ name, parent (index | -1), pos: [x,y,z] (relative to parent) }]; weight(i, x, y, z) -> [b0, w0, b1, w1]
   ------------------------------------------------------------------------------------------------------------------ */
export function skinned(geo, bonesSpec, weight, mat) {
  const bones = bonesSpec.map(b => { const o = new THREE.Bone(); o.name = b.name; o.position.set(b.pos[0], b.pos[1], b.pos[2]); return o; });
  bonesSpec.forEach((b, i) => { if (b.parent >= 0) bones[b.parent].add(bones[i]); });
  const p = geo.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const r = weight(i, p.getX(i), p.getY(i), p.getZ(i)); si[i * 4] = r[0]; sw[i * 4] = r[1]; si[i * 4 + 1] = r[2] ?? 0; sw[i * 4 + 1] = r[3] ?? 0; }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(geo, mat); const roots = bones.filter((b, i) => bonesSpec[i].parent < 0); roots.forEach(r => mesh.add(r));
  mesh.updateMatrixWorld(true);   // bones need their rest world matrices before the skeleton computes its inverses
  mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false;
  const rest = bones.map(b => b.quaternion.clone());
  return { mesh, bones, rest, byName: Object.fromEntries(bones.map(b => [b.name, b])) };
}
// world-space bone positions for every vertex need the bone's rest position from the root: helper for weight functions
export function boneWorldRest(bonesSpec) { const out = bonesSpec.map(() => [0, 0, 0]); bonesSpec.forEach((b, i) => { const p = b.parent >= 0 ? out[b.parent] : [0, 0, 0]; out[i] = [p[0] + b.pos[0], p[1] + b.pos[1], p[2] + b.pos[2]]; }); return out; }

// soft round puff sprite texture (sand / silt clouds)
let PUFF = null;
export function puffTex() {
  if (PUFF) return PUFF; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  PUFF = new THREE.CanvasTexture(c); return PUFF;
}
// a small cloud of sand grains (Points) that can be "fired" at a spot and drifts/settles; one draw call
export class Puff {
  constructor(K, { n = 60, color = 0xd8ccb0, size = 0.12, opacity = 0.55, spread = 0.5, rise = 0.4, life = 4 } = {}) {
    this.n = n; this.life = life; this.age = 99; this.spread = spread; this.rise = rise;
    const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), D = new Float32Array(n * 4), R = rng(n * 13 + 7);
    for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()); D[i * 4] = Math.cos(a) * r; D[i * 4 + 1] = R(); D[i * 4 + 2] = Math.sin(a) * r; D[i * 4 + 3] = 0.5 + R(); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.BufferAttribute(D, 4));
    this.U = { uAge: { value: 99 }, uLife: { value: life }, uSpread: { value: spread }, uRise: { value: rise }, uSize: { value: size }, uOp: { value: opacity }, uCol: { value: new THREE.Color(color) }, uDir: { value: new THREE.Vector3(0, 0, 0) }, uMap: { value: puffTex() }, uPx: { value: 800 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute vec4 aD; uniform float uAge, uLife, uSpread, uRise, uSize, uPx; uniform vec3 uDir; varying float vA;
        void main(){ float k = clamp(uAge / uLife, 0.0, 1.0); float e = 1.0 - pow(1.0 - min(1.0, uAge * 1.6), 3.0);
          vec3 p = vec3(aD.x, 0.0, aD.z) * uSpread * e * aD.w + vec3(0.0, aD.y * uRise * e, 0.0) + uDir * e * aD.w;
          p.y -= k * k * uRise * 0.5 * aD.y;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          vA = smoothstep(0.0, 0.08, uAge) * (1.0 - k) * step(uAge, uLife);
          gl_PointSize = uSize * aD.w * (0.6 + e) * uPx / max(0.3, -mv.z); }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uOp; uniform vec3 uCol; varying float vA;
        void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA * uOp; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }` });
    this.obj = new THREE.Points(g, mat); this.obj.frustumCulled = false; this.obj.visible = false; this.obj.renderOrder = 2;
  }
  fire(x, y, z) { this.obj.position.set(x, y, z); this.age = 0; this.obj.visible = true; }
  update(dt, pointScale) { if (this.age > this.life + 1) return; this.age += dt; this.U.uAge.value = this.age; if (pointScale) this.U.uPx.value = pointScale; if (this.age > this.life) this.obj.visible = false; }
}

/* ------------------------------------------------------------------------------------------------------------------
   makeFish: geometry + baked-at-load textures for one bony fish species.
   paintBody(u, a, P, o): u along the body (0 caudal base .. 1 snout), a angle around (0 back, PI belly), P = [x,y,z]
     the 3D point on the body (units of total length), o = [r,g,b,alpha,rough] (linear) to fill.
   paintFin(kind, fx, fy, o): kind 'dorsal' | 'anal' | 'caudal' | 'pec'.
   spec.eye.paint: draw the eye into the skin (wet, glossy, slightly domed) instead of a separate eye mesh.
   ------------------------------------------------------------------------------------------------------------------ */
const NCACHE = {};
export function scaleNormal(N = 34, M = 18, size = [512, 256], key = 'std') {
  if (NCACHE[key]) return NCACHE[key];
  const t = normalPaint(size[0], size[1], (x, y) => {
    if (x < BODY_U) { const u = x / BODY_U, row = Math.floor(y * M), fv = y * M - row, s = u * N + (row % 2) * 0.5 + 1.6 * (fv - 0.5) * (fv - 0.5);
      const f = s - Math.floor(s); return (ss(0, 0.85, f) - ss(0.85, 1, f)) * 0.5 * ss(0.02, 0.12, u) + vnoise(x * 300, y * 300) * 0.05; }
    const [k, fx, fy] = atlasRegion(x, y), rays = k === 'caudal' ? 0.5 + 0.5 * Math.cos(fy * 16 * TAU) : 0.5 + 0.5 * Math.cos(fx * 14 * TAU);
    return rays * 0.6;
  }, 2.5, { key: 'scale-' + key });
  NCACHE[key] = t; return t;
}
export function makeFish(K, spec, paintBody, paintFin, { size = [512, 256], scales = [34, 18], key, max = 1, swim, matOpts } = {}) {
  const cf = spec.cf ?? 0.2, p = spec.p ?? 0.9, zOf = u => -0.5 + cf + u * (1 - cf), sp = v => Math.sign(v) * Math.pow(Math.abs(v), p);
  const P = [0, 0, 0], pt = (u, a) => { P[0] = sp(Math.sin(a)) * spec.w(u); P[1] = spec.yc(u) + sp(Math.cos(a)) * spec.h(u); P[2] = zOf(u); return P; };
  const E = spec.eye, eyeC = [[0, 0, 0], [0, 0, 0]];
  if (E) { pt(E.u, E.a); eyeC[0] = [P[0], P[1], P[2]]; eyeC[1] = [-P[0], P[1], P[2]]; }
  const iris = E ? srgb(E.iris ?? 0x8a6a20) : null, ring = E && E.ring != null ? srgb(E.ring) : null;
  const tex = paint(size[0], size[1], (x, y, o) => {
    const [k, a1, b1] = atlasRegion(x, y);
    if (k === 'body') { const u = a1, a = b1 * TAU; pt(u, a); paintBody(u, a, P, o);
      if (E && E.paint) { const c = eyeC[P[0] >= 0 ? 0 : 1], d = Math.hypot(P[0] - c[0], P[1] - c[1], P[2] - c[2]) / E.r;
        if (d < 1.35) { const pup = 1 - ss(0.5, 0.58, d), ir = 1 - ss(0.94, 1.02, d), rim = ring ? (1 - ss(1.02, 1.12, d)) * ss(0.98, 1.02, d) : 0;
          o[0] = lerp(o[0], iris[0], ir); o[1] = lerp(o[1], iris[1], ir); o[2] = lerp(o[2], iris[2], ir);
          if (rim) { o[0] = lerp(o[0], ring[0], rim); o[1] = lerp(o[1], ring[1], rim); o[2] = lerp(o[2], ring[2], rim); }
          o[0] = lerp(o[0], 0.004, pup); o[1] = lerp(o[1], 0.004, pup); o[2] = lerp(o[2], 0.006, pup);
          const hl = 1 - ss(0.12, 0.22, Math.hypot(P[1] - c[1] - E.r * 0.3, P[2] - c[2] - E.r * 0.25) / E.r); o[0] += hl * 0.5; o[1] += hl * 0.5; o[2] += hl * 0.5;   // tiny catch-light painted in
          o[4] = lerp(o[4], 0.04, ir); } } }
    else paintFin(k, a1, b1, o);
  }, { key: 'fish-' + key });
  const geo = fishGeometry(Object.assign({}, spec, { eye: E && E.paint ? null : E }));
  if (E && E.paint) {   // dome the eyes a little out of the head
    const pp = geo.body.attributes.position, F = geo.body.attributes.aFin;
    for (let i = 0; i < pp.count; i++) { if (F.getX(i) > 0) continue; for (const c of eyeC) { const d = Math.hypot(pp.getX(i) - c[0], pp.getY(i) - c[1], pp.getZ(i) - c[2]) / E.r; if (d < 1.1) { const k = Math.cos(Math.min(1, d) * Math.PI / 2) * E.r * 0.35; pp.setX(i, pp.getX(i) + Math.sign(c[0]) * k); } } }
    geo.body.computeVertexNormals();
  }
  const normal = scaleNormal(scales[0], scales[1], [512, 256], 'n' + scales[0] + 'x' + scales[1]);
  return species(K, { geo, map: tex.map, rough: tex.rough, normal, max, swim, key, matOpts });
}

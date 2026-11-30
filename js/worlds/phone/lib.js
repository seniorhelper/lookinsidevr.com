// Inside a Smartphone: shared helpers. Every texture and shape is generated in code (original assets only).
import * as THREE from 'three';
import { WS } from './layout.js';
// shaders work in layout units: world position divided by the world scale
export const WSI = (1 / WS).toFixed(6);

/* ---------- random + noise ---------- */
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function noise2(seed) {
  const R = rng(seed), P = new Float32Array(65536); for (let i = 0; i < 65536; i++) P[i] = R();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const i0 = (yi & 255) << 8, i1 = ((yi + 1) & 255) << 8, x0 = xi & 255, x1 = (xi + 1) & 255;
    const a = P[i0 | x0], b = P[i0 | x1], c = P[i1 | x0], d = P[i1 | x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
export const srgb = (hex) => new THREE.Color(hex);           // THREE.Color(hex) converts sRGB hex to linear
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

/* ---------- geometry builder: position, normal, color, uv, aMR (metalness, roughness) ---------- */
export class GB {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.mr = []; this.i = []; }
  get vc() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, col, u, w, mr) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.uv.push(u, w); this.mr.push(mr[0], mr[1]); return this.vc - 1;
  }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build(extra) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aMR', new THREE.Float32BufferAttribute(this.mr, 2));
    if (extra) for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k].a, extra[k].n));
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
// add any three.js geometry into a builder with a transform, colour and metal/rough (constant or per-vertex function)
export function addGeo(gb, geo, m, col, mr) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv; const base = gb.vc;
  if (m) _nm.getNormalMatrix(m);
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i); _n.fromBufferAttribute(nor, i);
    if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
    const c = typeof col === 'function' ? col(_v, _n) : col, r = typeof mr === 'function' ? mr(_v, _n) : mr;
    gb.v(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, c, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, r);
  }
  if (geo.index) for (let i = 0; i < geo.index.count; i++) gb.i.push(base + geo.index.getX(i));
  else for (let i = 0; i < pos.count; i++) gb.i.push(base + i);
}

/* rounded (chamfered, smooth-normal) box. o: {c,s,r,cuts:[[],[],[]],col(x,y,z,nx,ny,nz),mr(...),m(Matrix4),skip:[faceIdx]} */
const FACES = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];
export function rbox(gb, o) {
  const H = [o.s[0] / 2, o.s[1] / 2, o.s[2] / 2], c = o.c || [0, 0, 0];
  const r = Math.max(0.0001, Math.min(o.r || 0, H[0] * 0.9, H[1] * 0.9, H[2] * 0.9));
  const flat = !(o.r > 0.0002); const coords = [0, 1, 2].map(a => { const h = H[a]; const arr = flat ? [-h, h] : [-h, -h + r, h - r, h]; ((o.cuts && o.cuts[a]) || []).forEach(q => { if (q > -h + (flat ? 0 : r) + 1e-4 && q < h - (flat ? 0 : r) - 1e-4) arr.push(q); }); return [...new Set(arr)].sort((x, y) => x - y); });
  const p = [0, 0, 0], q = [0, 0, 0], nn = [0, 0, 0]; if (o.m) _nm.getNormalMatrix(o.m);
  FACES.forEach(([n, u, v, s], fi) => {
    if (o.skip && o.skip.includes(fi)) return;
    const cu = coords[u], cv = coords[v], base = gb.vc;
    for (let j = 0; j < cv.length; j++) for (let i = 0; i < cu.length; i++) {
      p[n] = s * H[n]; p[u] = cu[i]; p[v] = cv[j];
      let len = 0; for (let a = 0; a < 3; a++) { const lim = H[a] - r; const cl = Math.max(-lim, Math.min(lim, p[a])); q[a] = cl; nn[a] = p[a] - cl; len += nn[a] * nn[a]; }
      len = Math.sqrt(len); if (flat || len < 1e-6) { nn[0] = nn[1] = nn[2] = 0; nn[n] = s; len = 1; q[n] = p[n] - s * r; }
      for (let a = 0; a < 3; a++) { nn[a] /= len; q[a] += nn[a] * r; }
      _v.set(q[0], q[1], q[2]); _n.set(nn[0], nn[1], nn[2]);
      const col = typeof o.col === 'function' ? o.col(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z) : (o.col || [1, 1, 1]);
      const mr = typeof o.mr === 'function' ? o.mr(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z) : (o.mr || [0, 0.5]);
      if (o.m) { _v.applyMatrix4(o.m); _n.applyMatrix3(_nm).normalize(); }
      gb.v(_v.x + c[0], _v.y + c[1], _v.z + c[2], _n.x, _n.y, _n.z, col, i / (cu.length - 1), j / (cv.length - 1), mr);
    }
    const W = cu.length;
    for (let j = 0; j < cv.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = base + j * W + i; gb.quad(a, a + 1, a + W + 1, a + W); }
  });
}

/* ---------- materials ---------- */
let keyN = 0;
// PBR material driven by vertex colour + aMR. Options: inst (instanced tint aTint + light factor aLit), map, emissive...
export function vmat(o = {}) {
  const physical = !!(o.clearcoat || o.iridescence);
  const M = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new M({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: o.env ?? 1, ...(o.params || {}) });
  if (o.clearcoat) { m.clearcoat = o.clearcoat; m.clearcoatRoughness = o.ccr ?? 0.15; }
  const key = 'vmat' + (keyN++);
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aMR; varying vec2 vMR; varying float vLit;
${o.inst ? 'attribute vec3 aTint; attribute float aLit;' : ''}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vMR = aMR; vLit = 1.0;
${o.inst ? 'vColor.rgb *= mix(aTint, vec3(1.0), step(0.5, aMR.x)); vLit = aLit;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vMR; varying float vLit;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vMR.y, 0.04);')
      .replace('#include <opaque_fragment>', 'outgoingLight *= vLit;\n#include <opaque_fragment>');
    if (o.patch) o.patch(sh);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

/* board shading: R = sun shadow (direct light only), G = ambient occlusion. Sampled by world XZ. */
export const BOARD_U = { uBoardTex: { value: null }, uBoardTex2: { value: null }, uBoardRect: { value: new THREE.Vector4() }, uTime: { value: 0 } };
export function boardPatch(sh, extraFrag) {
  Object.assign(sh.uniforms, BOARD_U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wp_ = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wp_ = instanceMatrix * wp_;
#endif
  vWP = (modelMatrix * wp_).xyz * ${WSI}; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform sampler2D uBoardTex, uBoardTex2; uniform vec4 uBoardRect; uniform float uTime;`)
    .replace('#include <map_fragment>', 'vec2 buv_ = (vWP.xz - uBoardRect.xy) * uBoardRect.zw; vec4 bt_ = texture2D(uBoardTex, buv_); vec4 bd_ = texture2D(uBoardTex2, buv_);\n#include <map_fragment>')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ float sh = bt_.r; float ao = bt_.g;
  reflectedLight.directDiffuse *= sh; reflectedLight.directSpecular *= sh;
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect *= sh; clearcoatSpecularIndirect *= mix(1.0, ao, 0.6);
#endif
  reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(1.0, ao, 0.75); }
${extraFrag || ''}`);
}
// generic world-position varying helper for other patches
export function wpPatch(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wp_ = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wp_ = instanceMatrix * wp_;
#endif
  vWP = (modelMatrix * wp_).xyz * ${WSI}; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;');
}

/* ---------- canvas textures ---------- */
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function ctex(c, o = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = o.wrap === false ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso || 8;
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
// glass-fibre weave (plain weave of fibre bundles) used as bump + roughness detail under the solder mask
export function weaveCanvas(N = 256, lo = 0) {
  const [c, x] = canvas(N, N); const img = x.createImageData(N, N), d = img.data; const nz = noise2(7);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N * 4, v = j / N * 4; const cu = Math.floor(u), cv = Math.floor(v); const fu = u - cu, fv = v - cv;
    const over = (cu + cv) & 1; // which bundle is on top
    const a = Math.sin(fv * Math.PI), b = Math.sin(fu * Math.PI);
    let h = over ? a * (0.6 + 0.4 * Math.sin(fu * Math.PI)) : b * (0.6 + 0.4 * Math.sin(fv * Math.PI));
    const fib = 0.5 + 0.5 * Math.sin((over ? v : u) * 60 + nz(i * 0.3, j * 0.3) * 3);
    h = h * 0.8 + fib * 0.2;
    const g = Math.max(0, Math.min(255, lo + h * (255 - lo))); const k = (j * N + i) * 4;
    d[k] = d[k + 1] = d[k + 2] = g; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}
// brushed metal streaks
export function brushedCanvas(W = 512, Hh = 512, base = 150, amp = 60, seed = 3) {
  const [c, x] = canvas(W, Hh); const img = x.createImageData(W, Hh), d = img.data; const R = rng(seed); const nz = noise2(seed);
  const row = new Float32Array(Hh); for (let j = 0; j < Hh; j++) row[j] = (R() - 0.5);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
    const s = row[j] * 0.7 + (nz(i * 0.01, j * 0.8) - 0.5) * 0.8 + (nz(i * 0.05, j * 2.1) - 0.5) * 0.4;
    const g = Math.max(0, Math.min(255, base + s * amp)); const k = (j * W + i) * 4; d[k] = d[k + 1] = d[k + 2] = g; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}
// speckled mould compound (epoxy with silica filler)
export function speckleCanvas(N = 512, base = [18, 18, 20], seed = 11, spread = 26, dots = 9000) {
  const [c, x] = canvas(N, N); const nz = noise2(seed); const img = x.createImageData(N, N), d = img.data; const R = rng(seed);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const n = (nz(i * 0.04, j * 0.04) - 0.5) * 10 + (R() - 0.5) * 8; const k = (j * N + i) * 4;
    d[k] = base[0] + n; d[k + 1] = base[1] + n; d[k + 2] = base[2] + n; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  for (let i = 0; i < dots; i++) { const g = base[0] + spread * R(); x.fillStyle = `rgb(${g},${g},${g + 2})`; const r = 0.5 + R() * 1.6; x.beginPath(); x.arc(R() * N, R() * N, r, 0, 7); x.fill(); }
  return c;
}

/* ---------- tiny software rasterizer for baking (much faster than canvas filters) ---------- */
export function polyFill(buf, W, H, pts, val, op) {     // convex polygon in pixel coords; op: 0 min, 1 set, 2 max
  let y0 = 1e9, y1 = -1e9; for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const ya = Math.max(0, Math.ceil(y0 - 0.5)), yb = Math.min(H - 1, Math.floor(y1 - 0.5)); const n = pts.length;
  for (let y = ya; y <= yb; y++) { const sy = y + 0.5; let xa = 1e9, xb = -1e9;
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; if ((p[1] <= sy && q[1] > sy) || (q[1] <= sy && p[1] > sy)) { const x = p[0] + (sy - p[1]) / (q[1] - p[1]) * (q[0] - p[0]); if (x < xa) xa = x; if (x > xb) xb = x; } }
    if (xa > xb) continue; const i0 = Math.max(0, Math.ceil(xa - 0.5)), i1 = Math.min(W - 1, Math.floor(xb - 0.5)); const row = y * W;
    if (op === 0) { for (let i = i0; i <= i1; i++) if (buf[row + i] > val) buf[row + i] = val; }
    else if (op === 1) { for (let i = i0; i <= i1; i++) buf[row + i] = val; }
    else { for (let i = i0; i <= i1; i++) if (buf[row + i] < val) buf[row + i] = val; }
  }
}
export function rectFill(buf, W, H, x0, y0, x1, y1, val, op) { polyFill(buf, W, H, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], val, op); }
export function boxBlur(buf, W, H, r, iters = 2) {
  if (r < 1) return; const tmp = new Float32Array(Math.max(W, H)); const k = 1 / (2 * r + 1);
  for (let it = 0; it < iters; it++) {
    for (let y = 0; y < H; y++) { const o = y * W; let s = 0; for (let i = -r; i <= r; i++) s += buf[o + Math.min(W - 1, Math.max(0, i))];
      for (let x = 0; x < W; x++) { tmp[x] = s * k; s += buf[o + Math.min(W - 1, x + r + 1)] - buf[o + Math.max(0, x - r)]; } for (let x = 0; x < W; x++) buf[o + x] = tmp[x]; }
    for (let x = 0; x < W; x++) { let s = 0; for (let i = -r; i <= r; i++) s += buf[Math.min(H - 1, Math.max(0, i)) * W + x];
      for (let y = 0; y < H; y++) { tmp[y] = s * k; s += buf[Math.min(H - 1, y + r + 1) * W + x] - buf[Math.max(0, y - r) * W + x]; } for (let y = 0; y < H; y++) buf[y * W + x] = tmp[y]; }
  }
}

/* smooth 3D value noise for shaders (used for fine grain that fades out with distance) */
export const VNOISE = `float hash3_(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3_(i), hash3_(i + vec3(1,0,0)), f.x), mix(hash3_(i + vec3(0,1,0)), hash3_(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3_(i + vec3(0,0,1)), hash3_(i + vec3(1,0,1)), f.x), mix(hash3_(i + vec3(0,1,1)), hash3_(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/* tileable "orange peel" normal map for the solder-mask clearcoat: a few soft integer-frequency waves (seamless) */
export function peelNormalCanvas(N = 256, seed = 31) {
  const R = rng(seed), W = []; for (let k = 0; k < 14; k++) W.push([Math.round(3 + R() * 9) * (R() < 0.5 ? -1 : 1), Math.round(3 + R() * 9), R() * 6.283, 0.4 + R() * 0.6]);
  const h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0; for (const [fx, fy, ph, a] of W) v += a * Math.sin(6.2832 * (fx * i + fy * j) / N + ph); h[j * N + i] = v; }
  const [c, x] = canvas(N, N); const img = x.createImageData(N, N), d = img.data;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = h[j * N + (i + 1) % N] - h[j * N + (i + N - 1) % N], dy = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i];
    let nx = -dx * 0.5, ny = -dy * 0.5, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; const k = (j * N + i) * 4;
    d[k] = (nx * 0.5 + 0.5) * 255; d[k + 1] = (ny * 0.5 + 0.5) * 255; d[k + 2] = (nz * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}

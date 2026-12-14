// Hurricane world: procedural textures made at load (all original, nothing downloaded). Data textures only, so nothing
// here reads pixels back. Every tiling field is periodic, every texture is mipmapped (no shimmer at a distance).
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const sst = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// periodic value noise on an integer lattice (period px, py), so every field tiles
function makeNoise(seed, px, py = px) {
  const r = rng(seed), g = new Float32Array(px * py); for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi; xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const a = g[y0 * px + x0], b = g[y0 * px + x1], c = g[y1 * px + x0], d = g[y1 * px + x1];
    return a + (b - a) * xf + (c - a + (d - c - b + a) * xf) * yf;
  };
}
// fbm over an S x S tile; base period (px, py) cells; octaves double the period, so it stays tileable
export function fbmField(S, px, py, oct, seed, gain = 0.5) {
  const out = new Float32Array(S * S), ns = [];
  for (let o = 0; o < oct; o++) ns.push([makeNoise(seed + o * 101, px << o, py << o), (px << o) / S, (py << o) / S]);
  let norm = 0, a = 1; for (let o = 0; o < oct; o++) { norm += a; a *= gain; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let s = 0; a = 1;
    for (let o = 0; o < oct; o++) { const n = ns[o]; s += a * n[0](x * n[1], y * n[2]); a *= gain; }
    out[y * S + x] = s / norm;
  }
  return out;
}
// a smooth non-tiling noise function for build-time use (cloud shapes, terrain)
export function noise3(seed) {
  const n2 = makeNoise(seed, 4096, 4096), n2b = makeNoise(seed + 9, 4096, 4096);
  return (x, y, z) => (n2(x + z * 0.71 + 517, y - z * 0.37 + 311) + n2b(x * 0.83 - z * 0.55 + 97, y + z * 0.61 + 211)) * 0.5;
}
function normalFrom(h, S, strength) {
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = h[y * S + (x - 1 + S) % S], r = h[y * S + (x + 1) % S], u = h[((y - 1 + S) % S) * S + x], dn = h[((y + 1) % S) * S + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1; const il = 1 / Math.hypot(nx, ny, nz);
    const i = (y * S + x) * 4; d[i] = (nx * il * 0.5 + 0.5) * 255; d[i + 1] = (ny * il * 0.5 + 0.5) * 255; d[i + 2] = (nz * il * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  return d;
}
export function toTex(data, S, srgb, aniso = 8, Sy = S) {
  const t = new THREE.DataTexture(data, S, Sy, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/* Cloud puff atlas: 2 x 2 variants of a cauliflower-shaped cumulus lump, 256 px each. Each lump is a union of soft
   spheres (a little height field), eroded at the rim by noise. Channels: R,G = the lump's surface normal (x, y) so the
   sprite can be lit like a 3D shape, B = thickness, A = density. Linear data, clamped (each cell keeps a clear border). */
export function puffAtlas(seed = 31) {
  const C = 256, S = C * 2, d = new Uint8Array(S * S * 4), R = rng(seed);
  const ero = fbmField(C, 8, 8, 4, seed + 5), ero2 = fbmField(C, 24, 24, 2, seed + 9);
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * C, oy = Math.floor(v / 2) * C, sph = [];
    // a dome of bumps: a big core plus smaller lumps biased to the top (cumulus are flatter at the base)
    sph.push([0, 0.05, 0.52]);
    const nb = 10 + v * 3;
    for (let k = 0; k < nb; k++) { const a = R() * Math.PI * 2, rr = 0.18 + R() * 0.3, r = 0.16 + R() * 0.17;
      sph.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.8 + 0.06 + (v === 3 ? -0.05 : 0), r]); }
    const H = new Float32Array(C * C);
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const px = (x + 0.5) / C * 2 - 1, py = (y + 0.5) / C * 2 - 1; let h = 0;
      for (const s of sph) { const dx = px - s[0], dy = py - s[1], q = s[2] * s[2] - dx * dx - dy * dy; if (q > 0) h = Math.max(h, Math.sqrt(q) / 0.52); }
      const rim = Math.hypot(px, py);
      h *= 1 - sst(0.78, 0.98, rim);                                     // always fades out before the cell border
      h += (ero[y * C + x] - 0.5) * 0.22 + (ero2[y * C + x] - 0.5) * 0.08;   // fluffy, broken edges
      H[y * C + x] = Math.max(0, h);
    }
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const h = H[y * C + x], l = H[y * C + Math.max(0, x - 2)], r = H[y * C + Math.min(C - 1, x + 2)], u = H[Math.max(0, y - 2) * C + x], dn = H[Math.min(C - 1, y + 2) * C + x];
      let nx = (l - r) * 9, ny = (u - dn) * 9, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il;
      const dens = sst(0.03, 0.42, h), i = ((oy + y) * S + ox + x) * 4;
      // row y runs with py and with the texture's v, so +y in the normal means "up" on the sprite
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = cl(h) * 255; d[i + 3] = dens * 255;
    }
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* General tiling noise, 256 px: R = soft fbm, G = finer fbm, B = billowy "cauliflower" (abs-folded) fbm, A = streaks
   (stretched noise for rain and wind). Used by the cloud walls, the storm disc, rain curtains and the foam. */
export function noiseTex(seed = 47) {
  const S = 256, a = fbmField(S, 4, 4, 5, seed), b = fbmField(S, 16, 16, 3, seed + 3), c = fbmField(S, 6, 6, 5, seed + 7), s = fbmField(S, 48, 3, 3, seed + 11);
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = cl(1 - Math.abs(c[i] - 0.5) * 2.2) * 255; d[i * 4 + 3] = sst(0.35, 0.8, s[i]) * 255; }
  return toTex(d, S, false, 4);
}

/* Ocean detail normal map, 512 px: long wind ripples plus short chop, tileable. */
export function oceanNormal(seed = 61) {
  const S = 512, a = fbmField(S, 8, 5, 4, seed, 0.55), b = fbmField(S, 32, 24, 3, seed + 3), H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) H[i] = a[i] * 0.8 + b[i] * 0.35;
  return toTex(normalFrom(H, S, 5.5), S, false, 8);
}

/* Foam, 512 px: a lacy network of bubbly lines (folded noise) with patches. R = foam, G = breakup mask. */
export function foamTex(seed = 73) {
  const S = 512, a = fbmField(S, 12, 12, 4, seed), b = fbmField(S, 40, 40, 2, seed + 4), m = fbmField(S, 4, 4, 3, seed + 8);
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const lace = 1 - Math.abs(a[i] - 0.5) * 4, f = cl(lace * 0.9 + (b[i] - 0.5) * 0.9);
    d[i * 4] = sst(0.25, 0.85, f) * 255; d[i * 4 + 1] = m[i] * 255; d[i * 4 + 2] = b[i] * 255; d[i * 4 + 3] = 255;
  }
  return toTex(d, S, false, 8);
}

/* A soft round glow (sprites, motes). */
let _glow = null;
export function glowTex() {
  if (_glow) return _glow;
  const S = 64, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2), a = Math.exp(-r * r * 4.5) * (1 - sst(0.85, 1, r));
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255;
  }
  _glow = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); _glow.magFilter = THREE.LinearFilter; _glow.minFilter = THREE.LinearMipmapLinearFilter; _glow.generateMipmaps = true; _glow.needsUpdate = true;
  return _glow;
}

/* Ground: grass / sand / soil detail, 512 px. map (sRGB, near-white so vertex colours carry the hue) + normal. */
export function groundSet(seed = 83) {
  const S = 512, a = fbmField(S, 16, 16, 4, seed), b = fbmField(S, 64, 64, 2, seed + 3), H = new Float32Array(S * S), A = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { H[i] = a[i] * 0.6 + b[i] * 0.4; const k = 0.78 + 0.22 * (a[i] * 0.6 + b[i] * 0.4); A[i * 4] = A[i * 4 + 1] = A[i * 4 + 2] = cl(k) * 255; A[i * 4 + 3] = 255; }
  return { map: toTex(A, S, true), normalMap: toTex(normalFrom(H, S, 3), S, false) };
}

// share one merge helper: geometries with position/normal (+uv, color when all have them)
export function merge(list) {
  const keys = ['position', 'normal', 'uv', 'color'].filter(k => list.every(g => g.attributes[k]));
  let nv = 0, ni = 0; list.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const out = new THREE.BufferGeometry(), arrs = {}; keys.forEach(k => arrs[k] = new Float32Array(nv * list[0].attributes[k].itemSize));
  const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let ov = 0, oi = 0;
  for (const g of list) { const n = g.attributes.position.count;
    keys.forEach(k => arrs[k].set(g.attributes[k].array, ov * g.attributes[k].itemSize));
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[oi++] = a[i] + ov; } else for (let i = 0; i < n; i++) idx[oi++] = i + ov;
    ov += n; }
  keys.forEach(k => out.setAttribute(k, new THREE.BufferAttribute(arrs[k], list[0].attributes[k].itemSize))); out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); return out;
}
// flat vertex colour on a geometry (so merged parts keep their own colour); optional ao multiplies it
export function tint(g, col, ao = 1) { const c = new THREE.Color(col).multiplyScalar(ao), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; }
// darken a geometry's vertex colours toward its bottom (cheap baked ambient occlusion)
export function aoY(g, y0, y1, k = 0.45) { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const f = 1 - k * (1 - sst(y0, y1, p.getY(i))); c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); } return g; }

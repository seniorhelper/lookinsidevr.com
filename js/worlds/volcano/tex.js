// Volcano world: small procedural textures made at load (original), and the loader for the baked maps in assets/volcano.
// Tileable value-noise / cellular noise -> smoke, haze and obsidian maps.
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// periodic value noise on an integer lattice of period P
function makeNoise(seed, P) {
  const r = rng(seed), g = new Float32Array(P * P); for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi; xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const a = g[y0 * P + x0], b = g[y0 * P + x1], c = g[y1 * P + x0], d = g[y1 * P + x1];
    return a + (b - a) * xf + (c - a + (d - c - b + a) * xf) * yf;
  };
}
// fbm over a tile of size S px with base period P cells (each octave doubles period -> stays tileable)
function fbmField(S, P, oct, seed, gain = 0.5) {
  const out = new Float32Array(S * S), ns = [];
  for (let o = 0; o < oct; o++) ns.push(makeNoise(seed + o * 101, P << o));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let s = 0, a = 1, n = 0;
    for (let o = 0; o < oct; o++) { const f = (P << o) / S; s += a * ns[o](x * f, y * f); n += a; a *= gain; }
    out[y * S + x] = s / n;
  }
  return out;
}
// tileable cellular noise: returns {f1, f2} fields (distance in cell units)
function cellField(S, C, seed, jitter = 0.9) {
  const r = rng(seed), pts = new Float32Array(C * C * 2);
  for (let i = 0; i < C * C; i++) { pts[i * 2] = 0.5 + (r() - 0.5) * jitter; pts[i * 2 + 1] = 0.5 + (r() - 0.5) * jitter; }
  const f1 = new Float32Array(S * S), f2 = new Float32Array(S * S), id = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * C, v = y / S * C, cx = Math.floor(u), cy = Math.floor(v); let d1 = 9, d2 = 9, k1 = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i, gy = cy + j, wx = ((gx % C) + C) % C, wy = ((gy % C) + C) % C, k = wy * C + wx;
      const dx = gx + pts[k * 2] - u, dy = gy + pts[k * 2 + 1] - v, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; k1 = k; } else if (d < d2) d2 = d;
    }
    f1[y * S + x] = Math.sqrt(d1); f2[y * S + x] = Math.sqrt(d2); id[y * S + x] = (k1 * 0.6180339) % 1;
  }
  return { f1, f2, id };
}
function blur(src, S, rad) {
  const tmp = new Float32Array(S * S), out = new Float32Array(S * S), n = rad * 2 + 1;
  for (let y = 0; y < S; y++) { let acc = 0; for (let i = -rad; i <= rad; i++) acc += src[y * S + ((i + S) % S)];
    for (let x = 0; x < S; x++) { tmp[y * S + x] = acc / n; acc += src[y * S + ((x + rad + 1) % S)] - src[y * S + ((x - rad + S) % S)]; } }
  for (let x = 0; x < S; x++) { let acc = 0; for (let i = -rad; i <= rad; i++) acc += tmp[((i + S) % S) * S + x];
    for (let y = 0; y < S; y++) { out[y * S + x] = acc / n; acc += tmp[((y + rad + 1) % S) * S + x] - tmp[((y - rad + S) % S) * S + x]; } }
  return out;
}
function toTex(data, S, srgb) {
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function normalFrom(h, S, strength) {
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = h[y * S + (x - 1 + S) % S], r = h[y * S + (x + 1) % S], u = h[((y - 1 + S) % S) * S + x], dn = h[((y + 1) % S) * S + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
    const i = (y * S + x) * 4; d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  return d;
}
const cl = (v) => v < 0 ? 0 : v > 1 ? 1 : v;

/* Obsidian: conchoidal fracture ripples (normal map only) */
export function obsidianNormal(S = 256, seed = 91) {
  const c = cellField(S, 5, seed, 0.95), n = fbmField(S, 8, 2, seed + 3), H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) { const f = c.f1[i]; H[i] = Math.sin(f * 22 + n[i] * 3) * 0.08 * (1 - f) + f * f * 0.5 + (c.f2[i] - c.f1[i] < 0.03 ? -0.12 : 0); }
  return toTex(normalFrom(H, S, 5), S, false);
}

/* Tileable cloud noise for smoke, cloud and moon shading: R = broad billows, G = fine billows */
export function smokeTex(S = 256, seed = 5) {
  const a = fbmField(S, 4, 5, seed, 0.55), b = fbmField(S, 8, 4, seed + 7, 0.6), d = new Uint8Array(S * S * 4);
  const stretch = (f) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < f.length; i++) { if (f[i] < lo) lo = f[i]; if (f[i] > hi) hi = f[i]; } for (let i = 0; i < f.length; i++) f[i] = (f[i] - lo) / (hi - lo); };
  stretch(a); stretch(b);
  for (let i = 0; i < S * S; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
  return toTex(d, S, false);
}

/* Tileable soft noise for haze veils (R only used) */
export function hazeTex(S = 128, seed = 29) {
  const n = fbmField(S, 4, 3, seed), d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { const v = cl((n[i] - 0.3) * 2.2) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  return toTex(d, S, false);
}

// baked maps from assets/volcano (see tools/bake_tex.py)
export function loadTex(url, srgb, aniso = 4) {
  return new THREE.TextureLoader().loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; });
}

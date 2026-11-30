// Volcano world: procedural textures baked at load (original, no downloads).
// Tileable value-noise / cellular noise -> albedo, normal, ORM (AO, roughness, metal) maps.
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

/* Basalt / rock set. kind: 'basalt' (black, vesicular, wet streaks, glow cracks in alpha) or 'tuff' (grey-brown, granular ash) */
export function rockSet(kind, S = 512, seed = 7) {
  const big = fbmField(S, 4, 5, seed), mid = fbmField(S, 16, 3, seed + 11), fine = fbmField(S, 64, 2, seed + 23);
  const ridge = fbmField(S, 6, 4, seed + 61), rmask = fbmField(S, 3, 3, seed + 71);
  const cells = cellField(S, 6, seed + 31, 1.0), ves = cellField(S, 36, seed + 41, 1.0);
  const H = new Float32Array(S * S), crack = new Float32Array(S * S), wet = fbmField(S, 3, 3, seed + 57);
  for (let i = 0; i < S * S; i++) {
    // meandering fissures (ridged noise), only in some places
    const c = Math.max(0, 1 - Math.abs(ridge[i] - 0.5) / 0.022) * cl((rmask[i] - 0.47) * 8);
    crack[i] = c;
    const facet = cl((cells.f2[i] - cells.f1[i]) * 2.2);                 // chunky blocks, soft edges
    const pit = Math.max(0, 1 - ves.f1[i] / 0.2) * (kind === 'basalt' ? cl((fine[i] - 0.5) * 6) : 0.3);
    H[i] = big[i] * 0.5 + mid[i] * 0.28 + fine[i] * 0.14 + facet * 0.12 - c * 0.12 - pit * pit * 0.1;
  }
  const Hb = blur(H, S, 6);
  const alb = new Uint8Array(S * S * 4), orm = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const cav = cl(0.5 + (H[i] - Hb[i]) * 7);
    let r, g, b;
    if (kind === 'basalt') {
      const v = 0.06 + 0.075 * big[i] + 0.04 * (fine[i] - 0.5) + 0.025 * cells.id[i];
      r = v * 1.03; g = v * 0.98; b = v * 0.97;
      const ox = cl((mid[i] - 0.6) * 4) * cl((big[i] - 0.45) * 3); r += ox * 0.07; g += ox * 0.028;   // iron-oxide stains
    } else {
      const v = 0.2 + 0.12 * big[i] + 0.09 * (fine[i] - 0.5) + 0.04 * (mid[i] - 0.5);
      r = v * 1.05; g = v * 0.93; b = v * 0.82;
    }
    const sh = 0.5 + 0.5 * cav; r *= sh * (1 - crack[i] * 0.5); g *= sh * (1 - crack[i] * 0.5); b *= sh * (1 - crack[i] * 0.5);
    const k = i * 4;
    alb[k] = cl(r) * 255; alb[k + 1] = cl(g) * 255; alb[k + 2] = cl(b) * 255; alb[k + 3] = crack[i] * 255;
    const w = kind === 'basalt' ? cl((wet[i] - 0.5) * 5) : cl((wet[i] - 0.7) * 4) * 0.4;
    const rough = kind === 'basalt' ? 0.86 - 0.6 * w * (0.6 + 0.4 * cav) : 0.93 - 0.2 * w;
    orm[k] = cl(0.3 + cav * 0.95) * 255; orm[k + 1] = cl(rough) * 255; orm[k + 2] = 0; orm[k + 3] = 255;
  }
  return { map: toTex(alb, S, true), normalMap: toTex(normalFrom(H, S, kind === 'basalt' ? 10 : 7), S, false), orm: toTex(orm, S, false) };
}

/* Obsidian: conchoidal fracture ripples (normal map only) */
export function obsidianNormal(S = 256, seed = 91) {
  const c = cellField(S, 5, seed, 0.95), n = fbmField(S, 8, 2, seed + 3), H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) { const f = c.f1[i]; H[i] = Math.sin(f * 22 + n[i] * 3) * 0.08 * (1 - f) + f * f * 0.5 + (c.f2[i] - c.f1[i] < 0.03 ? -0.12 : 0); }
  return toTex(normalFrom(H, S, 5), S, false);
}

/* Soft steam puff (R = brightness detail, A = alpha) */
export function puffTex(S = 128, seed = 5) {
  const n = fbmField(S, 4, 4, seed), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = x / S - 0.5, dy = y / S - 0.5, r = Math.hypot(dx, dy) * 2;
    const a = cl((1 - r) * 1.4) ** 1.6 * cl(0.25 + n[i] * 1.3 - r * 0.45);
    d[i * 4] = cl(0.55 + (n[i] - 0.5) * 1.4) * 255; d[i * 4 + 1] = d[i * 4]; d[i * 4 + 2] = d[i * 4]; d[i * 4 + 3] = a * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* Soft radial glow (for halos / fake bloom) */
export function glowTex(S = 64) {
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.hypot(x / S - 0.5, y / S - 0.5) * 2, a = cl(1 - r) ** 2.2; const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* Billowing steam: 2x2 atlas of different cauliflower puffs (R = lit detail, A = alpha), soft to zero at every cell edge */
export function steamAtlas(S = 256, seed = 13) {
  const H = S / 2, d = new Uint8Array(S * S * 4), r = rng(seed);
  const n1 = fbmField(H, 4, 4, seed + 1), n2 = fbmField(H, 8, 3, seed + 2);
  for (let cell = 0; cell < 4; cell++) {
    const lobes = []; const nl = 5 + Math.floor(r() * 4);
    for (let k = 0; k < nl; k++) { const a = r() * 6.283, rr = (k === 0 ? 0 : 0.12 + r() * 0.16); lobes.push([0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr * 0.8 - 0.03, 0.17 + r() * 0.12]); }
    const ox = (cell % 2) * H, oy = Math.floor(cell / 2) * H, sh = Math.floor(r() * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
      const u = x / H, v = y / H, i = ((y + sh) % H) * H + ((x + sh * 3) % H);
      let a = 0, lit = 0;
      for (const [cx, cy, rad] of lobes) { const dd = Math.hypot(u - cx, v - cy) / rad; const k = cl(1 - dd * dd); a = Math.max(a, k); lit = Math.max(lit, k * cl(0.5 + (v - cy) / rad * 0.9)); }
      const edge = cl((0.5 - Math.hypot(u - 0.5, v - 0.5)) * 9);              // nothing reaches the cell border (no atlas bleed)
      const n = n1[i] * 0.65 + n2[i] * 0.35;
      const al = cl(a * 1.25 * (0.55 + n * 0.9) - 0.12) * edge;
      const o = ((oy + y) * S + ox + x) * 4;
      d[o] = cl(0.35 + lit * 0.5 + (n - 0.5) * 0.6) * 255; d[o + 1] = d[o]; d[o + 2] = d[o]; d[o + 3] = al ** 1.3 * 255;
    }
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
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

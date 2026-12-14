// Procedural textures for the engine world. Every map is computed here at load (original, no downloads).
// Each material set is three tileable DataTextures: albedo (sRGB), normal, and rough/metal (G = roughness, B = metalness).
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const cl = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;

// periodic value noise (period P cells) so every map tiles without a seam
function valueNoise(seed, P) {
  const r = rng(seed), g = new Float32Array(P * P); for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi; xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const a = g[y0 * P + x0], b = g[y0 * P + x1], c = g[y1 * P + x0], d = g[y1 * P + x1];
    return a + (b - a) * xf + (c - a + (d - c - b + a) * xf) * yf;
  };
}
// fbm field over an S x S tile; base period P cells, each octave doubles the period (stays tileable)
export function fbm(S, P, oct, seed, gain = 0.5) {
  const out = new Float32Array(S * S), ns = []; for (let o = 0; o < oct; o++) ns.push(valueNoise(seed + o * 101, P << o));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0, a = 1, n = 0; for (let o = 0; o < oct; o++) { const f = (P << o) / S; s += a * ns[o](x * f, y * f); n += a; a *= gain; } out[y * S + x] = s / n; }
  return out;
}
// tileable cellular noise: nearest / second-nearest feature distance (in cell units)
export function cells(S, C, seed, jitter = 0.9) {
  const r = rng(seed), pts = new Float32Array(C * C * 2);
  for (let i = 0; i < C * C; i++) { pts[i * 2] = 0.5 + (r() - 0.5) * jitter; pts[i * 2 + 1] = 0.5 + (r() - 0.5) * jitter; }
  const f1 = new Float32Array(S * S), f2 = new Float32Array(S * S), id = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * C, v = y / S * C, cx = Math.floor(u), cy = Math.floor(v); let d1 = 9, d2 = 9, k1 = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, wx = ((gx % C) + C) % C, wy = ((gy % C) + C) % C, k = wy * C + wx;
      const dx = gx + pts[k * 2] - u, dy = gy + pts[k * 2 + 1] - v, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; k1 = k; } else if (d < d2) d2 = d; }
    f1[y * S + x] = Math.sqrt(d1); f2[y * S + x] = Math.sqrt(d2); id[y * S + x] = (k1 * 0.6180339) % 1;
  }
  return { f1, f2, id };
}
function toTex(data, S, srgb) {
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// build {map, normalMap, roughnessMap(+metal in B)} from per-pixel H (height), C (rgb 0..1), RM (rough, metal)
function pack(S, H, C, RM, strength) {
  const a = new Uint8Array(S * S * 4), n = new Uint8Array(S * S * 4), r = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, l = H[y * S + (x - 1 + S) % S], rr = H[y * S + (x + 1) % S], u = H[((y - 1 + S) % S) * S + x], d = H[((y + 1) % S) * S + x];
    let nx = (l - rr) * strength, ny = (d - u) * strength, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
    const k = i * 4;
    a[k] = cl(C[i * 3]) * 255; a[k + 1] = cl(C[i * 3 + 1]) * 255; a[k + 2] = cl(C[i * 3 + 2]) * 255; a[k + 3] = 255;
    n[k] = (nx * 0.5 + 0.5) * 255; n[k + 1] = (ny * 0.5 + 0.5) * 255; n[k + 2] = (nz * 0.5 + 0.5) * 255; n[k + 3] = 255;
    r[k] = 255; r[k + 1] = cl(RM[i * 2]) * 255; r[k + 2] = cl(RM[i * 2 + 1]) * 255; r[k + 3] = 255;
  }
  return { map: toTex(a, S, true), normalMap: toTex(n, S, false), roughnessMap: toTex(r, S, false) };
}
function bufs(S) { return { H: new Float32Array(S * S), C: new Float32Array(S * S * 3), RM: new Float32Array(S * S * 2) }; }
const setC = (C, i, r, g, b) => { C[i * 3] = r; C[i * 3 + 1] = g; C[i * 3 + 2] = b; };

/* ---------------- the material sets ---------------- */

// Machined aluminium / steel: fine tool streaks running along U (lathe or mill passes), a few deeper scratches.
// Roughness varies along the streaks, which reads as the stretched, "anisotropic" highlight of turned metal.
export function machined(S = 512, seed = 3, tint = [0.8, 0.81, 0.83], baseR = 0.26) {
  const { H, C, RM } = bufs(S), big = fbm(S, 4, 3, seed), r = rng(seed + 9);
  const row = new Float32Array(S), row2 = new Float32Array(S);
  for (let y = 0; y < S; y++) { row[y] = r(); row2[y] = r(); }
  // smooth the streak profile across V a little so no line is a single pixel (no sub-pixel shimmer)
  const rowS = new Float32Array(S); for (let y = 0; y < S; y++) rowS[y] = (row[(y - 1 + S) % S] + 2 * row[y] + row[(y + 1) % S]) * 0.25;
  const scr = []; for (let k = 0; k < 14; k++) scr.push([r() * S, r() * S, (r() - 0.5) * 0.25, 20 + r() * 140]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, b = big[i], st = rowS[y] * 0.6 + row2[(y + ((x / 64) | 0)) % S] * 0.15;
    let h = st * 0.35 + b * 0.15, sc = 0;
    for (let k = 0; k < scr.length; k++) { const s = scr[k], dx = x - s[0], wx = ((dx % S) + S) % S; if (wx > s[3]) continue; const yy = s[1] + wx * s[2], d = Math.abs(((y - yy) % S + S + S / 2) % S - S / 2); if (d < 1.2) sc = Math.max(sc, 1 - d / 1.2); }
    h -= sc * 0.35;
    const k = 0.92 + st * 0.1 + (b - 0.5) * 0.08 - sc * 0.08;
    setC(C, i, tint[0] * k, tint[1] * k, tint[2] * k);
    RM[i * 2] = baseR + (st - 0.5) * 0.16 + (b - 0.5) * 0.1 + sc * 0.15; RM[i * 2 + 1] = 1;
    H[i] = h;
  }
  return pack(S, H, C, RM, 1.6);
}

// Sand-cast aluminium: grainy surface with soft pits and a little oxide mottling.
export function castAl(S = 512, seed = 11, tint = [0.6, 0.61, 0.6]) {
  const { H, C, RM } = bufs(S), big = fbm(S, 3, 4, seed), mid = fbm(S, 24, 2, seed + 5), fine = fbm(S, 96, 1, seed + 7), pits = cells(S, 40, seed + 13, 1);
  for (let i = 0; i < S * S; i++) {
    const p = Math.max(0, 1 - pits.f1[i] / 0.32) * ss(0.55, 0.7, mid[i]);
    const h = mid[i] * 0.5 + fine[i] * 0.35 - p * 0.55;
    const k = 0.86 + (big[i] - 0.5) * 0.25 + (fine[i] - 0.5) * 0.12 - p * 0.25;
    setC(C, i, tint[0] * k, tint[1] * k, tint[2] * k * 0.98);
    RM[i * 2] = 0.58 + (fine[i] - 0.5) * 0.2 + p * 0.2 - (big[i] - 0.5) * 0.12; RM[i * 2 + 1] = 0.75;
    H[i] = h;
  }
  return pack(S, H, C, RM, 3.0);
}

// Honed cylinder bore: plateau finish with a fine crosshatch at the classic shallow angle. Lines are several
// pixels wide and low contrast so they never sparkle or form a fast stripe pattern.
export function honed(S = 512, seed = 21) {
  const { H, C, RM } = bufs(S), big = fbm(S, 4, 3, seed), r = rng(seed);
  const A = new Float32Array(S * 2), B = new Float32Array(S * 2); for (let i = 0; i < S * 2; i++) { A[i] = r(); B[i] = r(); }
  const sm = a => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = (a[(i - 2 + a.length) % a.length] + 2 * a[(i - 1 + a.length) % a.length] + 3 * a[i] + 2 * a[(i + 1) % a.length] + a[(i + 2) % a.length]) / 9; return o; };
  const As = sm(A), Bs = sm(B);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, p1 = ((x + y * 2) % (S * 2) + S * 2) % (S * 2), p2 = ((x - y * 2) % (S * 2) + S * 2) % (S * 2);
    const g = (As[p1] + Bs[p2]) * 0.5, b = big[i];
    H[i] = g * 0.6 + b * 0.2;
    const k = 0.78 + (g - 0.5) * 0.18 + (b - 0.5) * 0.12;
    setC(C, i, 0.36 * k, 0.37 * k, 0.385 * k);
    RM[i * 2] = 0.32 + (g - 0.5) * 0.22 + (b - 0.5) * 0.1; RM[i * 2 + 1] = 0.95;
  }
  return pack(S, H, C, RM, 1.2);
}

// Forged steel (crank webs, rods): hammered, slightly scaly dark steel.
export function forged(S = 512, seed = 31) {
  const { H, C, RM } = bufs(S), big = fbm(S, 3, 4, seed), cel = cells(S, 14, seed + 3, 1), fine = fbm(S, 64, 2, seed + 4);
  for (let i = 0; i < S * S; i++) {
    const e = ss(0.0, 0.18, cel.f2[i] - cel.f1[i]), h = e * 0.3 + big[i] * 0.4 + fine[i] * 0.2;
    const k = 0.62 + (big[i] - 0.5) * 0.3 + (cel.id[i] - 0.5) * 0.1;
    setC(C, i, 0.42 * k, 0.43 * k, 0.45 * k);
    RM[i * 2] = 0.45 + (fine[i] - 0.5) * 0.2 + (1 - e) * 0.1; RM[i * 2 + 1] = 1;
    H[i] = h;
  }
  return pack(S, H, C, RM, 2.0);
}

// Molded black plastic with a fine stipple grain (air box, intake tube).
export function plastic(S = 256, seed = 41, tint = [0.11, 0.11, 0.12]) {
  const { H, C, RM } = bufs(S), g = fbm(S, 64, 2, seed), big = fbm(S, 4, 3, seed + 2);
  for (let i = 0; i < S * S; i++) { const k = 0.9 + (g[i] - 0.5) * 0.25 + (big[i] - 0.5) * 0.2; setC(C, i, tint[0] * k, tint[1] * k, tint[2] * k); RM[i * 2] = 0.55 + (g[i] - 0.5) * 0.25; RM[i * 2 + 1] = 0; H[i] = g[i]; }
  return pack(S, H, C, RM, 1.4);
}

// Rubber hose: matte, faint mould lines along U.
export function rubber(S = 256, seed = 51) {
  const { H, C, RM } = bufs(S), g = fbm(S, 48, 2, seed), big = fbm(S, 3, 3, seed + 1);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, line = Math.exp(-Math.pow(((y % 64) - 32) / 2.5, 2)); const k = 0.85 + (g[i] - 0.5) * 0.2 + (big[i] - 0.5) * 0.25;
    setC(C, i, 0.05 * k, 0.05 * k, 0.052 * k); RM[i * 2] = 0.78 + (g[i] - 0.5) * 0.12 - line * 0.1; RM[i * 2 + 1] = 0; H[i] = g[i] * 0.5 + line * 0.3; }
  return pack(S, H, C, RM, 1.2);
}

// Pleated filter paper: soft resin-treated fibres running in many directions, cream-amber.
export function paper(S = 512, seed = 61) {
  const { H, C, RM } = bufs(S), big = fbm(S, 4, 3, seed), r = rng(seed + 1), F = new Float32Array(S * S);
  for (let f = 0; f < 2600; f++) { // short fibres, each a soft stroke a couple of pixels wide
    let x = r() * S, y = r() * S; const a = r() * Math.PI, len = 10 + r() * 40, dx = Math.cos(a), dy = Math.sin(a), w = 0.5 + r() * 0.6;
    for (let t = 0; t < len; t++) { const px = ((Math.round(x) % S) + S) % S, py = ((Math.round(y) % S) + S) % S; F[py * S + px] += w; F[py * S + (px + 1) % S] += w * 0.5; F[((py + 1) % S) * S + px] += w * 0.5; x += dx; y += dy; }
  }
  for (let i = 0; i < S * S; i++) { const f = Math.min(1.6, F[i]) / 1.6, b = big[i]; H[i] = f * 0.5 + b * 0.2;
    const k = 0.9 + f * 0.12 + (b - 0.5) * 0.12; setC(C, i, 0.93 * k, 0.8 * k, 0.56 * k); RM[i * 2] = 0.86 - f * 0.08; RM[i * 2 + 1] = 0; }
  return pack(S, H, C, RM, 2.2);
}

// Carbon deposits / soot: crusty, near black, a few dull brown patches.
export function soot(S = 256, seed = 71) {
  const { H, C, RM } = bufs(S), big = fbm(S, 4, 4, seed), cel = cells(S, 28, seed + 2, 1);
  for (let i = 0; i < S * S; i++) { const crust = ss(0.05, 0.35, cel.f1[i]); const h = crust * 0.5 + big[i] * 0.4, k = 0.6 + big[i] * 0.6;
    setC(C, i, 0.075 * k, 0.065 * k, 0.055 * k); RM[i * 2] = 0.82 + (big[i] - 0.5) * 0.2; RM[i * 2 + 1] = 0.1; H[i] = h; }
  return pack(S, H, C, RM, 2.5);
}

// Heat-coloured exhaust steel: dull oxide with faint weld ripples. The heat colours come from vertex colours,
// the dull red glow from the material's emissive (animated slowly in world.js).
export function exhaustSteel(S = 512, seed = 81) {
  const { H, C, RM } = bufs(S), big = fbm(S, 4, 4, seed), fine = fbm(S, 48, 2, seed + 4), cel = cells(S, 18, seed + 5, 1);
  for (let i = 0; i < S * S; i++) { const flake = ss(0.0, 0.25, cel.f2[i] - cel.f1[i]); const h = big[i] * 0.4 + fine[i] * 0.3 + flake * 0.15;
    const k = 0.7 + (big[i] - 0.5) * 0.4 + (cel.id[i] - 0.5) * 0.1; setC(C, i, 0.36 * k, 0.33 * k, 0.31 * k);
    RM[i * 2] = 0.5 + (fine[i] - 0.5) * 0.25 + (1 - flake) * 0.08; RM[i * 2 + 1] = 0.85; H[i] = h; }
  return pack(S, H, C, RM, 2.0);
}

// Catalyst washcoat: porous grey-beige ceramic with tiny metal specks (several pixels across, so no sparkle-noise).
export function washcoat(S = 512, seed = 91) {
  const { H, C, RM } = bufs(S), big = fbm(S, 6, 3, seed), fine = fbm(S, 80, 2, seed + 1), pts = cells(S, 48, seed + 2, 1);
  for (let i = 0; i < S * S; i++) { const sp = ss(0.2, 0.08, pts.f1[i]) * (pts.id[i] > 0.62 ? 1 : 0); const h = fine[i] * 0.5 + big[i] * 0.2 + sp * 0.2;
    const k = 0.82 + (big[i] - 0.5) * 0.2 + (fine[i] - 0.5) * 0.15;
    setC(C, i, lerp(0.6 * k, 0.78, sp), lerp(0.56 * k, 0.78, sp), lerp(0.5 * k, 0.8, sp)); RM[i * 2] = lerp(0.88, 0.3, sp); RM[i * 2 + 1] = sp; H[i] = h; }
  return pack(S, H, C, RM, 1.6);
}

// Asphalt: dark binder with grey and tan aggregate.
export function asphalt(S = 512, seed = 101) {
  const { H, C, RM } = bufs(S), big = fbm(S, 4, 3, seed), st = cells(S, 36, seed + 1, 1), fine = fbm(S, 128, 1, seed + 2);
  for (let i = 0; i < S * S; i++) { const stone = ss(0.42, 0.3, st.f1[i]); const tone = st.id[i];
    const k = 0.18 + (big[i] - 0.5) * 0.05 + (fine[i] - 0.5) * 0.05; const sc = lerp(k, 0.3 + tone * 0.25, stone);
    setC(C, i, sc, sc * 0.98, sc * (0.95 - tone * 0.08)); RM[i * 2] = 0.9 - stone * 0.15; RM[i * 2 + 1] = 0; H[i] = stone * 0.6 + fine[i] * 0.3; }
  return pack(S, H, C, RM, 2.5);
}

// Smooth low-frequency ripple normal map (oil surface, glass). Normal only.
export function rippleNormal(S = 256, seed = 111) {
  const h = fbm(S, 4, 3, seed), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const l = h[y * S + (x - 1 + S) % S], r = h[y * S + (x + 1) % S], u = h[((y - 1 + S) % S) * S + x], dn = h[((y + 1) % S) * S + x];
    let nx = (l - r) * 3, ny = (dn - u) * 3, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); const i = (y * S + x) * 4; d[i] = (nx * il * 0.5 + 0.5) * 255; d[i + 1] = (ny * il * 0.5 + 0.5) * 255; d[i + 2] = (nz * il * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  return toTex(d, S, false);
}

// Soft round sprite (glows, droplets). Linear, white.
export function softDot(S = 64, pow = 2) {
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.hypot((x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5) * 2, a = Math.pow(cl(1 - r), pow); const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// Heat glow mask for exhaust metal (emissive map): broad soft blotches, brighter along a band (the hot side of the pipe).
export function heatMap(S = 256, seed = 121) {
  const b = fbm(S, 3, 3, seed), f = fbm(S, 12, 2, seed + 3), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, band = 0.55 + 0.45 * Math.cos((y / S) * Math.PI * 2);
    const v = cl(ss(0.35, 0.75, b[i] * 0.7 + f[i] * 0.3) * band * 1.2); d[i * 4] = v * 255; d[i * 4 + 1] = v * v * 170; d[i * 4 + 2] = v * v * v * 70; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// Perforated steel (muffler tubes): a staggered grid of round holes, drawn dark with a pressed rim.
export function perforated(S = 512, seed = 131, per = 8) {
  const { H, C, RM } = bufs(S), big = fbm(S, 4, 3, seed), cs = S / per, hr = cs * 0.24;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, row = Math.floor(y / cs), ox = (row % 2) * cs * 0.5;
    const cx = (Math.floor((x - ox + S) / cs) + 0.5) * cs + ox, cy = (row + 0.5) * cs, d = Math.hypot(((x - cx + S * 1.5) % S) - S / 2, y - cy);
    const hole = ss(hr + 1.2, hr - 1.2, d), rim = Math.exp(-Math.pow((d - hr - 2.5) / 2.2, 2));
    const k = 0.62 + (big[i] - 0.5) * 0.3; setC(C, i, lerp(0.42 * k, 0.1, hole), lerp(0.4 * k, 0.094, hole), lerp(0.38 * k, 0.088, hole));   // soft-edged, mid-dark holes: no high-contrast stripes when riding past
    RM[i * 2] = lerp(0.45 + (big[i] - 0.5) * 0.2, 0.95, hole); RM[i * 2 + 1] = lerp(0.85, 0, hole); H[i] = rim * 0.4 - hole * 0.8 + big[i] * 0.2; }
  return pack(S, H, C, RM, 2.4);
}

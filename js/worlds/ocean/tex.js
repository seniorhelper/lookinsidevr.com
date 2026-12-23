// Procedural textures and small helpers for "Inside the Ocean: Coral Reef Dive".
// Everything is generated here in code at load time (original work only, nothing downloaded).
import * as THREE from 'three';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;
// periodic value noise (period P cells), so textures tile without seams
function pn(x, y, P, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const w = i => ((i % P) + P) % P, a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
// periodic fbm over the unit square: u, v in 0..1, P = cells across at the first octave
export function pfbm(u, v, P, oct, s) { let a = 0.5, sum = 0, n = 0, f = P; for (let o = 0; o < oct; o++) { sum += a * pn(u * f, v * f, f, s + o * 13); n += a; a *= 0.5; f *= 2; } return sum / n; }
export function vnoise(x, y, s = 0) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
export function fbm2(x, y, oct = 3, s = 0) { let a = 0.5, f = 1, sum = 0, n = 0; for (let o = 0; o < oct; o++) { sum += a * vnoise(x * f, y * f, s + o * 7); n += a; a *= 0.5; f *= 2.03; } return sum / n; }

export function dataTex(data, w, h, srgb, repeat = true, aniso = 8) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
// height (Float32, w*h) -> tangent-space normal map (rgba bytes)
export function normalBytes(hgt, w, h, k, repeat = true) {
  const nrm = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = repeat ? (x - 1 + w) % w : Math.max(0, x - 1), xr = repeat ? (x + 1) % w : Math.min(w - 1, x + 1), yu = repeat ? (y - 1 + h) % h : Math.max(0, y - 1), yd = repeat ? (y + 1) % h : Math.min(h - 1, y + 1);
    const dx = (hgt[y * w + xr] - hgt[y * w + xl]) * k, dy = (hgt[yd * w + x] - hgt[yu * w + x]) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    nrm[i] = (-dx / l * 0.5 + 0.5) * 255; nrm[i + 1] = (dy / l * 0.5 + 0.5) * 255; nrm[i + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  return nrm;
}

/* ---------------- caustics ----------------
   A real light-focusing simulation, done once: a periodic wavy water surface bends parallel sunlight; each of 512 x 512
   light "photons" is moved by the slope under it and dropped on the floor grid. Where many land together, bright
   ribbons form: the familiar caustic net. The result tiles seamlessly (period = 1 texture). Red channel = intensity.
   Sampled in the shaders as two layers drifting in different directions, min() of the two (the same recipe the
   creatures use), so the net slowly reshapes instead of sliding. */
export function causticsTex() {
  const N = 256, S = 3, H = new Float32Array(N * N), R = rng(77), TW = 6.283185;
  // surface height: wave trains plus a band of random periodic ripples (wavelengths 1/3 .. 1/12 of the tile)
  const waves = [];
  for (let i = 0; i < 7; i++) { const kx = Math.round((R() - 0.5) * 16), ky = Math.round((R() - 0.5) * 16) || 1; waves.push([kx, ky, R() * TW, 0.5 / Math.hypot(kx, ky)]); }
  for (let kx = -12; kx <= 12; kx++) for (let ky = -12; ky <= 12; ky++) { const k = Math.hypot(kx, ky); if (k > 12 || k < 3) continue; const g = Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(TW * R()); waves.push([kx, ky, R() * TW, g * 0.25 / Math.pow(k, 1.5)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; let h = 0; for (let w = 0; w < waves.length; w++) { const q = waves[w]; h += q[3] * Math.sin(TW * (q[0] * u + q[1] * v) + q[2]); } H[y * N + x] = h; }
  const GX = new Float32Array(N * N), GY = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { GX[y * N + x] = H[y * N + (x + 1) % N] - H[y * N + (x - 1 + N) % N]; GY[y * N + x] = H[((y + 1) % N) * N + x] - H[((y - 1 + N) % N) * N + x]; }
  // each photon is bent by the local slope and lands on the floor grid (bilinear splat)
  const acc = new Float32Array(N * N), K = 60;
  for (let j = 0; j < N * S; j++) for (let i = 0; i < N * S; i++) {
    const cx = (i / S) | 0, cy = (j / S) | 0, q = cy * N + cx;
    let px = i / S + GX[q] * K, py = j / S + GY[q] * K; px = ((px % N) + N) % N; py = ((py % N) + N) % N;
    const a = Math.floor(px), b = Math.floor(py), ax = px - a, by = py - b, a1 = (a + 1) % N, b1 = (b + 1) % N;
    acc[b * N + a] += (1 - ax) * (1 - by); acc[b * N + a1] += ax * (1 - by); acc[b1 * N + a] += (1 - ax) * by; acc[b1 * N + a1] += ax * by;
  }
  const out = new Uint8Array(N * N * 4), mean = S * S;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const s = (acc[y * N + x] + acc[((y + 1) % N) * N + x] + acc[((y - 1 + N) % N) * N + x] + acc[y * N + (x + 1) % N] + acc[y * N + (x - 1 + N) % N]) / 5;
    const v = Math.pow(s / mean, 1.3) * 0.35, i = (y * N + x) * 4, b = Math.round(cl(v) * 255);
    out[i] = b; out[i + 1] = b; out[i + 2] = b; out[i + 3] = 255;
  }
  return dataTex(out, N, N, false, true, 4);
}

/* ---------------- sand: pale coral sand with grains, shell bits and ripples (albedo + normal) ---------------- */
export function sandTextures() {
  const N = 512, alb = new Uint8Array(N * N * 4), hgt = new Float32Array(N * N), R = rng(5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    // ripples: crests about 10-12 per tile (a tile is 2.5 m), gently wandering
    const warp = pfbm(u, v, 4, 3, 2) * 2.2, ph = (u * 0.92 + v * 0.38) * 11 + warp;
    const rip = Math.pow(0.5 + 0.5 * Math.sin(ph * 6.2832), 1.6);
    const grain = hash(x, y, 3), coarse = pfbm(u, v, 32, 2, 4);
    hgt[y * N + x] = rip * 0.9 + coarse * 0.35 + grain * 0.12;
    const tone = 0.62 + (pfbm(u, v, 8, 3, 6) - 0.5) * 0.24 + (grain - 0.5) * 0.14 - (1 - rip) * 0.08, i = (y * N + x) * 4;
    alb[i] = cl(tone * 1.0) * 255; alb[i + 1] = cl(tone * 0.93) * 255; alb[i + 2] = cl(tone * 0.78) * 255; alb[i + 3] = 255;
  }
  // a sprinkle of darker grains, shell and coral bits
  for (let k = 0; k < 900; k++) {
    const cx = R() * N, cy = R() * N, r = 0.6 + R() * (R() < 0.1 ? 3.5 : 1.4), dark = R() < 0.6, col = dark ? [0.55, 0.5, 0.44] : R() < 0.5 ? [1, 0.97, 0.9] : [0.93, 0.75, 0.7];
    for (let yy = Math.floor(cy - r); yy <= cy + r; yy++) for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) {
      const d = Math.hypot(xx - cx, yy - cy) / r; if (d > 1) continue; const X = ((xx % N) + N) % N, Y = ((yy % N) + N) % N, i = (Y * N + X) * 4, m = 1 - d * d;
      alb[i] = lerp(alb[i], col[0] * 235, m * 0.8); alb[i + 1] = lerp(alb[i + 1], col[1] * 230, m * 0.8); alb[i + 2] = lerp(alb[i + 2], col[2] * 215, m * 0.8); hgt[Y * N + X] += m * 0.25;
    }
  }
  return { map: dataTex(alb, N, N, true), normal: dataTex(normalBytes(hgt, N, N, 5), N, N, false) };
}

/* ---------------- reef rock: dead coral limestone crusted with pink coralline algae and green-brown turf (albedo + normal) ---------------- */
export function rockTextures() {
  const N = 512, alb = new Uint8Array(N * N * 4), hgt = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const big = pfbm(u, v, 4, 4, 11), mid = pfbm(u, v, 16, 3, 12), pits = pfbm(u, v, 48, 2, 13), cor = ss(0.5, 0.62, pfbm(u, v, 6, 4, 14)), turf = ss(0.45, 0.6, pfbm(u, v, 10, 3, 15));
    const h = big * 0.6 + mid * 0.3 - ss(0.62, 0.75, pits) * 0.25; hgt[y * N + x] = h;
    // base: grey-cream limestone; coralline: dusty pink-lilac; turf algae: olive-brown fuzz in the hollows
    let r = 0.62 + mid * 0.2, g = 0.58 + mid * 0.18, b = 0.5 + mid * 0.15;
    r = lerp(r, 0.78, cor * 0.8); g = lerp(g, 0.5, cor * 0.8); b = lerp(b, 0.6, cor * 0.8);
    const t = turf * (1 - cor) * (0.6 + (1 - big) * 0.6); r = lerp(r, 0.4, t); g = lerp(g, 0.42, t); b = lerp(b, 0.22, t);
    const ao = 0.75 + 0.25 * ss(0.25, 0.7, h);
    alb[i] = cl(r * ao) * 255; alb[i + 1] = cl(g * ao) * 255; alb[i + 2] = cl(b * ao) * 255; alb[i + 3] = 255;
  }
  return { map: dataTex(alb, N, N, true), normal: dataTex(normalBytes(hgt, N, N, 6), N, N, false) };
}

/* ---------------- the coral atlas: 4 x 2 tiles of 256 px, greyscale surface detail (the colour comes from vertex colours)
   0 brain grooves   1 branching corallites   2 table/plate radial ridges   3 boulder (porites) pits
   4 sponge pores    5 soft-coral polyp fuzz  6 rock crust (coralline)      7 smooth flesh (anemone, clam mantle) ---------------- */
export const ATLAS = { cols: 4, rows: 2 };
export function atlasUV(tile, u, v) { const c = tile % 4, r = (tile / 4) | 0, m = 3 / 256; return [(c + m + u * (1 - 2 * m)) / 4, (r + m + v * (1 - 2 * m)) / 2]; }
export function coralAtlas() {
  const T = 256, W = T * 4, H = T * 2, alb = new Uint8Array(W * H * 4), hgt = new Float32Array(W * H);
  const put = (tile, f) => { const c = tile % 4, r = (tile / 4) | 0; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const [a, h] = f(x / T, y / T, x, y); const X = c * T + x, Y = r * T + y, i = (Y * W + X) * 4, b = cl(a) * 255; alb[i] = b; alb[i + 1] = b; alb[i + 2] = b; alb[i + 3] = 255; hgt[Y * W + X] = h; } };
  // 0 brain: meandering valleys = contour lines of a warped noise field
  put(0, (u, v) => { const n = pfbm(u + pfbm(u, v, 3, 2, 21) * 0.15, v, 5, 3, 22) * 18, f = Math.abs(Math.sin(n * Math.PI)); const ridge = Math.pow(f, 0.5); return [0.58 + ridge * 0.42, ridge]; });
  // 1 branching: little cup-shaped corallites dotted all over
  put(1, (u, v, x, y) => { const g = 18, cx = u * g, cy = v * g * 2, ix = Math.floor(cx), iy = Math.floor(cy), ox = (iy % 2) * 0.5; const dx = cx - ix - 0.5 - ox * 0 + ((iy % 2) ? -0.25 : 0.25) * 0, dy = cy - iy - 0.5;
    const d = Math.hypot(dx, dy * 1.2), cup = ss(0.38, 0.2, d) - ss(0.16, 0.05, d) * 0.9; return [0.72 + cup * 0.28 - hash(x, y, 4) * 0.08, cup]; });
  // 2 table/plate: radial ridges (u = around, v = out from the centre)
  put(2, (u, v, x, y) => { const r = Math.pow(0.5 + 0.5 * Math.sin(u * 6.2832 * 64 + pfbm(u, v, 6, 3, 23) * 14), 2), bump = pfbm(u, v, 28, 2, 33), blot = pfbm(u, v, 5, 3, 34); return [0.6 + r * 0.1 + bump * 0.22 + (blot - 0.5) * 0.25, r * 0.25 + bump * 0.7]; });
  // 3 boulder: tight small pits, lumpy
  put(3, (u, v, x, y) => { const p = pfbm(u, v, 40, 2, 24), l = pfbm(u, v, 6, 3, 25); return [0.62 + l * 0.3 + p * 0.1, l * 0.6 + p * 0.5 - ss(0.6, 0.75, p) * 0.4]; });
  // 4 sponge: rough with round pores
  put(4, (u, v, x, y) => { const p = pfbm(u, v, 24, 2, 26), pore = ss(0.66, 0.74, pfbm(u, v, 14, 2, 27)); return [0.68 + p * 0.25 - pore * 0.45, p * 0.5 - pore * 0.6]; });
  // 5 soft coral: dense tiny polyp fuzz
  put(5, (u, v, x, y) => { const f = hash(x >> 1, y >> 1, 7), m = pfbm(u, v, 20, 2, 28); return [0.7 + m * 0.2 + f * 0.12, f * 0.5 + m * 0.4]; });
  // 6 rock crust: coralline blotches
  put(6, (u, v) => { const a = pfbm(u, v, 8, 4, 29), b = pfbm(u, v, 30, 2, 30); return [0.55 + a * 0.35 + b * 0.1, a * 0.7 + b * 0.3]; });
  // 7 flesh: smooth with faint speckles and streaks (clam mantle, anemone)
  put(7, (u, v, x, y) => { const s = ss(0.72, 0.8, pfbm(u, v, 18, 2, 31)), st = 0.5 + 0.5 * Math.sin(v * 70 + pfbm(u, v, 5, 2, 32) * 9); return [0.7 + st * 0.15 + s * 0.25, st * 0.15]; });
  const map = dataTex(alb, W, H, true, false), normal = dataTex(normalBytes(hgt, W, H, 4, false), W, H, false, false);
  return { map, normal };
}

/* ---------------- sea fan lattice (alpha) ---------------- */
export function fanTexture() {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), R = rng(91);
  c.clearRect(0, 0, N, N); c.lineCap = 'round'; c.strokeStyle = '#fff';
  // a fan: branches spreading up from the base, cross-linked into a net
  const pts = [];
  function br(x, y, a, len, w, d) { const x2 = x + Math.cos(a) * len, y2 = y - Math.sin(a) * len; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); pts.push([x2, y2]);
    if (d > 0) { br(x2, y2, a + 0.28 + R() * 0.2, len * 0.86, w * 0.78, d - 1); br(x2, y2, a - 0.28 - R() * 0.2, len * 0.86, w * 0.78, d - 1); } }
  br(N / 2, N - 4, Math.PI / 2, 26, 5, 6);
  c.lineWidth = 1.1; for (let k = 0; k < 700; k++) { const a = pts[(R() * pts.length) | 0], b = pts[(R() * pts.length) | 0]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 16) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

/* ---------------- the underside of the sea surface: a tiling wave normal map ---------------- */
export function surfaceNormal() {
  const N = 256, hgt = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; hgt[y * N + x] = pfbm(u, v, 4, 4, 41) + 0.5 * Math.pow(pfbm(u, v, 9, 2, 42), 2); }
  return dataTex(normalBytes(hgt, N, N, 7), N, N, false, true, 4);
}

/* ---------------- sprites ---------------- */
export function bubbleSprite() {   // a silvery bubble: bright rim, clear middle, small highlight
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x + 0.5) / N * 2 - 1, dy = (y + 0.5) / N * 2 - 1, r = Math.hypot(dx, dy), i = (y * N + x) * 4;
    const rim = ss(0.62, 0.9, r) * (1 - ss(0.9, 1, r)), fill = (1 - ss(0, 0.95, r)) * 0.12, hl = ss(0.28, 0.0, Math.hypot(dx + 0.32, dy + 0.34)) * 0.9;
    const a = cl(rim + fill + hl); d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = a * 255;
  }
  return dataTex(d, N, N, false, false, 1);
}
// soft round blob (contact shadows)
export function blobTex() {
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot((x + 0.5) / N * 2 - 1, (y + 0.5) / N * 2 - 1), i = (y * N + x) * 4, a = Math.pow(1 - ss(0, 1, r), 1.5); d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255; }
  return dataTex(d, N, N, false, false, 1);
}

// ACES filmic (the same curve three r160 uses) + sRGB encode: used to give scene.fog (applied after tone mapping)
// the same colour the world's own shaders produce for distant water.
export function acesSRGB(r, g, b, exposure, out) {
  r *= exposure / 0.6; g *= exposure / 0.6; b *= exposure / 0.6;
  let x = 0.59719 * r + 0.35458 * g + 0.04823 * b, y = 0.076 * r + 0.90834 * g + 0.01566 * b, z = 0.0284 * r + 0.13383 * g + 0.83777 * b;
  const f = v => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  x = f(x); y = f(y); z = f(z);
  let R = 1.60475 * x - 0.53108 * y - 0.07367 * z, G = -0.10208 * x + 1.10813 * y - 0.00605 * z, B = -0.00327 * x - 0.07276 * y + 1.07602 * z;
  const e = v => { v = cl(v); return v < 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  out[0] = e(R); out[1] = e(G); out[2] = e(B); return out;
}

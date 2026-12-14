// Procedural textures and noise for "Inside a Beehive". Everything is generated in code at load (original assets only).
import * as THREE from 'three';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = h3(ix, iy, iz), b = h3(ix + 1, iy, iz), c = h3(ix, iy + 1, iz), d = h3(ix + 1, iy + 1, iz);
  const e = h3(ix, iy, iz + 1), f = h3(ix + 1, iy, iz + 1), g = h3(ix, iy + 1, iz + 1), h = h3(ix + 1, iy + 1, iz + 1);
  const x1 = a + (b - a) * fx, x2 = c + (d - c) * fx, x3 = e + (f - e) * fx, x4 = g + (h - g) * fx;
  const y1 = x1 + (x2 - x1) * fy, y2 = x3 + (x4 - x3) * fy; return y1 + (y2 - y1) * fz;
}
export function fbm3(x, y, z, oct = 3) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; } return s / (1 - Math.pow(0.5, oct)); }
// periodic value noise (period P cells) so textures tile without seams
function pn(x, y, P, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const w = i => ((i % P) + P) % P, a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function pfbm(u, v, P, oct, s) { let a = 0.5, sum = 0, n = 0, f = P; for (let o = 0; o < oct; o++) { sum += a * pn(u * f, v * f, f, s + o * 13); n += a; a *= 0.5; f *= 2; } return sum / n; }
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function dataTex(data, w, h, srgb, repeat = true) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// fill(u, v, out[r,g,b,height,rough,alpha]) per pixel -> { map, normal, rough }
export function paint(w, h, fill, nStrength = 2, opt = {}) {
  const col = new Uint8Array(w * h * 4), hgt = new Float32Array(w * h), rgh = opt.rough ? new Uint8Array(w * h * 4) : null, o = [0, 0, 0, 0, 0.5, 1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o[4] = 0.5; o[5] = 1; fill(x / w, y / h, o); const i = y * w + x;
    col[i * 4] = cl(o[0]) * 255; col[i * 4 + 1] = cl(o[1]) * 255; col[i * 4 + 2] = cl(o[2]) * 255; col[i * 4 + 3] = cl(o[5]) * 255; hgt[i] = o[3];
    if (rgh) { const r = cl(o[4]) * 255; rgh[i * 4] = r; rgh[i * 4 + 1] = r; rgh[i * 4 + 2] = r; rgh[i * 4 + 3] = 255; }
  }
  const nrm = new Uint8Array(w * h * 4), rep = opt.repeat !== false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = rep ? (x - 1 + w) % w : Math.max(0, x - 1), xr = rep ? (x + 1) % w : Math.min(w - 1, x + 1), yu = rep ? (y - 1 + h) % h : Math.max(0, y - 1), yd = rep ? (y + 1) % h : Math.min(h - 1, y + 1);
    const dx = (hgt[y * w + xr] - hgt[y * w + xl]) * nStrength, dy = (hgt[yd * w + x] - hgt[yu * w + x]) * nStrength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    nrm[i] = (-dx / l * 0.5 + 0.5) * 255; nrm[i + 1] = (dy / l * 0.5 + 0.5) * 255; nrm[i + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const out = { map: dataTex(col, w, h, true, rep), normal: dataTex(nrm, w, h, false, rep) };
  if (rgh) out.rough = dataTex(rgh, w, h, false, rep);
  return out;
}

// Wood. paint = 1: white exterior paint, weathered through to gray wood in places. paint = 0: raw pine inside the hive with propolis stains.
export function woodTextures(size, paintOn, seed) {
  return paint(size, size, (u, v, o) => {
    // grain runs along u; growth rings wobble
    const warp = pfbm(u, v, 4, 3, seed) * 3.2 + pfbm(u, v * 0.5 + 0.3, 2, 2, seed + 9) * 2;
    const ring = 0.5 + 0.5 * Math.sin((v * 46 + warp * 5) * Math.PI);
    const late = Math.pow(ring, 6), fine = pfbm(u * 0.25, v, 64, 2, seed + 3);
    const knot = 0;
    let r = 0.78 - late * 0.22 - fine * 0.08, g = 0.6 - late * 0.2 - fine * 0.07, b = 0.4 - late * 0.15 - fine * 0.05;
    let hgt = -late * 0.6 - fine * 0.3 + knot, rough = 0.72 + late * 0.12;
    if (paintOn) {
      // weathered wood under the paint is silver-gray
      const gr = 0.55 - late * 0.16 - fine * 0.1; r = gr * 1.02; g = gr * 0.98; b = gr * 0.9;
      const wear = pfbm(u, v, 6, 4, seed + 21) + (pfbm(u, v, 24, 2, seed + 5) - 0.5) * 0.25 + late * 0.12;
      const k = ss(0.58, 0.64, wear);           // 1 = paint left, 0 = bare wood
      const pk = 1 - k, chalk = pfbm(u, v, 32, 3, seed + 41);
      r = r * pk + (0.9 - chalk * 0.07) * k; g = g * pk + (0.89 - chalk * 0.07) * k; b = b * pk + (0.84 - chalk * 0.08) * k;
      hgt = hgt * (1 - k * 0.8) + k * 0.35 + (ss(0.56, 0.6, wear) - ss(0.6, 0.64, wear)) * 0.3; rough = rough * pk + (0.55 + chalk * 0.2) * k;
      // fine paint crackle following the grain
      const cr = Math.abs(Math.sin((v * 140 + warp * 9) * Math.PI)); if (k > 0.5 && cr < 0.04 && chalk > 0.55) { r *= 0.8; g *= 0.8; b *= 0.8; hgt -= 0.2; }
    } else {
      const prop = ss(0.55, 0.75, pfbm(u, v, 4, 3, seed + 77));   // propolis: glossy brown-amber resin smeared on the wood
      r = r * (1 - prop) + 0.42 * prop; g = g * (1 - prop) + 0.24 * prop; b = b * (1 - prop) + 0.08 * prop; rough = rough * (1 - prop) + 0.3 * prop; hgt += prop * 0.25;
    }
    o[0] = r; o[1] = g; o[2] = b; o[3] = hgt; o[4] = rough;
  }, 3.2, { rough: true });
}

// fine bumpy wax skin (tileable), plus a soft mottling in the color channel
export function waxTextures(size) {
  return paint(size, size, (u, v, o) => {
    const n = pfbm(u, v, 8, 4, 3), m = pfbm(u, v, 3, 3, 8);
    const k = 0.86 + n * 0.14 + (m - 0.5) * 0.1; o[0] = k; o[1] = k; o[2] = k; o[3] = n * 0.9 + pfbm(u, v, 32, 2, 11) * 0.25; o[4] = 0.5 + n * 0.2;
  }, 1.6);
}

// pollen packed in a cell (bee bread): grainy, slightly glossy where it is pressed flat
export function pollenTextures(size) {
  return paint(size, size, (u, v, o) => {
    const g = pfbm(u, v, 32, 2, 51), c = pfbm(u, v, 6, 3, 52);
    const k = 0.75 + g * 0.35; o[0] = k; o[1] = k; o[2] = k; o[3] = g * 1.4 + c * 0.6; o[4] = 0.75 - c * 0.3;
  }, 3);
}

// petal: fine veins fanning out from the base (v = 0) to the rim (v = 1); u = across the petal. R/G/B = brightness, A unused
export function petalTextures(size) {
  return paint(size, size, (u, v, o) => {
    const x = (u - 0.5) * 2, fan = x / (0.25 + v * 0.95);            // veins spread as the petal widens
    let vein = 0; const w = 0.022 + 0.01 * (1 - v);
    for (let k = -7; k <= 7; k++) { const c = k / 7.5 + Math.sin(v * 3 + k) * 0.02; vein = Math.max(vein, 1 - ss(0, w * (1 + Math.abs(k) * 0.08), Math.abs(fan - c))); }
    // small branching veins near the rim
    const twig = 1 - ss(0, 0.012, Math.abs(Math.sin((fan * 14 + v * 4) * Math.PI) * 0.06)) ; vein = Math.max(vein, twig * ss(0.55, 0.95, v) * 0.6);
    const cells = pfbm(u, v, 48, 2, 61);
    const k = 0.9 - vein * 0.12 + (cells - 0.5) * 0.06 + v * 0.06;
    o[0] = k; o[1] = k; o[2] = k; o[3] = vein * 0.8 + cells * 0.15; o[4] = 0.45 + cells * 0.2;
    o[5] = vein;       // alpha carries the vein mask (the petal shader brightens veins when backlit)
  }, 2.4, { repeat: false });
}

// wing membrane with veins; alpha = membrane opacity (veins opaque, cells nearly clear)
export function wingTexture(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d');
  c.clearRect(0, 0, size, size);
  // wing outline: base at left middle, tip at right
  c.fillStyle = 'rgba(235,228,215,0.18)'; c.beginPath(); c.moveTo(size * 0.02, size * 0.5);
  c.bezierCurveTo(size * 0.3, size * 0.12, size * 0.8, size * 0.1, size * 0.98, size * 0.42);
  c.bezierCurveTo(size * 1.0, size * 0.6, size * 0.6, size * 0.9, size * 0.02, size * 0.56); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(70,50,30,0.9)'; c.lineCap = 'round';
  const L = (pts, wd) => { c.lineWidth = wd; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0] * size, p[1] * size) : c.moveTo(p[0] * size, p[1] * size)); c.stroke(); };
  L([[0.02, 0.5], [0.35, 0.3], [0.7, 0.22], [0.92, 0.3]], size * 0.012);                 // leading edge vein
  L([[0.02, 0.52], [0.3, 0.45], [0.55, 0.42], [0.7, 0.36]], size * 0.008);
  L([[0.04, 0.54], [0.3, 0.6], [0.5, 0.62], [0.62, 0.55]], size * 0.007);
  L([[0.55, 0.42], [0.6, 0.3]], size * 0.006); L([[0.7, 0.36], [0.72, 0.24]], size * 0.006); L([[0.62, 0.55], [0.7, 0.36]], size * 0.006);
  L([[0.62, 0.55], [0.72, 0.72]], size * 0.005); L([[0.5, 0.62], [0.52, 0.78]], size * 0.005); L([[0.7, 0.36], [0.82, 0.38], [0.9, 0.5]], size * 0.005);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// dense hair strands for shell fur (alpha only matters)
export function hairTexture(size, seed) {
  const R = rng(seed), d = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) { d[i * 4] = 255; d[i * 4 + 1] = 255; d[i * 4 + 2] = 255; d[i * 4 + 3] = 0; }
  for (let k = 0; k < size * size * 0.09; k++) { const x = (R() * size) | 0, y = (R() * size) | 0, a = 140 + R() * 115, s = 0.6 + R() * 0.5;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (((y + dy + size) % size) * size + ((x + dx + size) % size)) * 4, f = dx || dy ? 0.45 : 1; d[i] = d[i + 1] = d[i + 2] = 190 + 65 * s; d[i + 3] = Math.max(d[i + 3], a * f); } }
  return dataTex(d, size, size, true);
}

// soft round glow
let GLOW = null;
export function glowTexture() {
  if (GLOW) return GLOW;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); GLOW = new THREE.CanvasTexture(cv); return GLOW;
}

// far comb faces: a tile of pointy-top hexagons (one tile = 1 cell across, 2 rows high: period sqrt(3) r by 3 r)
export function hexFarTextures(size) {
  const W = Math.sqrt(3), H = 3;
  return paint(size, size, (u, v, o) => {
    const px = u * W, py = v * H;
    // distance to the nearest cell center of the lattice (centers at (0,0), (W,0), (W/2,1.5), (0,3), (W,3))
    let best = 9; const C = [[0, 0], [W, 0], [W / 2, 1.5], [0, 3], [W, 3], [-W / 2, 1.5], [W * 1.5, 1.5]];
    let cx = 0, cy = 0; for (const [x, y] of C) { const d = Math.hypot(px - x, py - y); if (d < best) { best = d; cx = px - x; cy = py - y; } }
    // hexagonal distance (pointy-top)
    const ax = Math.abs(cx), ay = Math.abs(cy), hd = Math.max(ax, ax * 0.5 + ay * 0.866) / 0.866;
    const wall = ss(0.88, 0.97, hd), k = 0.35 + 0.65 * wall;
    o[0] = k; o[1] = k; o[2] = k; o[3] = wall * 1.0 - (1 - wall) * hd * 0.6; o[4] = 0.5;
  }, 3);
}

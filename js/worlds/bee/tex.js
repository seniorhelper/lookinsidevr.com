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

// Wood, painted-film style. paint = 1: cream paint on boards, a little worn at the edges. paint = 0: warm honey pine
// inside the hive. Grain runs along u, fine and nearly straight.
export function woodTextures(size, paintOn, seed) {
  return paint(size, size, (u, v, o) => {
    const warp = pfbm(u, v, 2, 3, seed) - 0.5;
    const line = 0.5 + 0.5 * Math.sin((v * 22 + warp * 1.6) * Math.PI * 2), late = Math.pow(line, 4);
    const fine = pfbm(u * 0.12, v, 96, 2, seed + 3), tone = pfbm(u * 0.5, v, 6, 2, seed + 7);
    const board = (v * 3) % 1, seam = 1 - ss(0.008, 0.035, Math.min(board, 1 - board));    // three boards per tile
    const bt = hash(Math.floor(v * 3), 3, seed) - 0.5;
    let r, g, b, hgt, rough;
    if (paintOn) {
      const k = 1 - late * 0.045 - fine * 0.03 + (tone - 0.5) * 0.06 + bt * 0.05;
      r = 0.99 * k; g = 0.89 * k; b = 0.62 * k; hgt = -late * 0.12 - seam * 0.9; rough = 0.62;
    } else {
      const k = 1 + (tone - 0.5) * 0.14 + bt * 0.1;
      r = (0.8 - late * 0.1 - fine * 0.05) * k; g = (0.56 - late * 0.1 - fine * 0.04) * k; b = (0.29 - late * 0.07 - fine * 0.02) * k;
      hgt = -late * 0.2 - fine * 0.1 - seam * 0.8; rough = 0.55 + late * 0.1;
    }
    const d = 1 - seam * 0.3; o[0] = r * d; o[1] = g * d; o[2] = b * d; o[3] = hgt; o[4] = rough;
  }, 2.2, { rough: true });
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

// cartoon wing: milky blue membrane, a soft white rim and a few gentle veins. u = root (0) to tip (1)
export function wingTexture(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d'), S = size;
  const path = () => { c.beginPath(); for (let k = 0; k <= 64; k++) { const t = k / 64 * Math.PI * 2, u = 0.5 - 0.5 * Math.cos(t), v = Math.sin(t) * 0.5 * Math.pow(u, 0.45) * (1.12 - 0.25 * u);
    const x = u * S, y = (0.5 - v) * S; if (k) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); };
  const g = c.createLinearGradient(0, 0, S, 0); g.addColorStop(0, 'rgba(255,238,205,0.62)'); g.addColorStop(0.45, 'rgba(218,238,255,0.42)'); g.addColorStop(1, 'rgba(235,225,255,0.5)');
  path(); c.fillStyle = g; c.fill();
  c.save(); path(); c.clip();
  c.strokeStyle = 'rgba(120,92,70,0.5)'; c.lineCap = 'round';
  const L = (y0, x1, y1, x2, y2, w) => { c.lineWidth = w * S; c.beginPath(); c.moveTo(0.02 * S, y0 * S); c.quadraticCurveTo(x1 * S, y1 * S, x2 * S, y2 * S); c.stroke(); };
  L(0.5, 0.35, 0.22, 0.92, 0.3, 0.018); L(0.5, 0.45, 0.45, 0.94, 0.5, 0.012); L(0.5, 0.35, 0.68, 0.8, 0.72, 0.011);
  c.lineWidth = 0.007 * S; c.beginPath(); c.moveTo(0.5 * S, 0.37 * S); c.lineTo(0.58 * S, 0.66 * S); c.moveTo(0.7 * S, 0.33 * S); c.lineTo(0.74 * S, 0.7 * S); c.stroke();
  c.restore(); path(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 0.035 * S; c.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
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

// Procedural textures and noise for the ant colony. Everything is generated in code at load (original assets only).
import * as THREE from 'three';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = h3(ix, iy, iz), b = h3(ix + 1, iy, iz), c = h3(ix, iy + 1, iz), d = h3(ix + 1, iy + 1, iz);
  const e = h3(ix, iy, iz + 1), f = h3(ix + 1, iy, iz + 1), g = h3(ix, iy + 1, iz + 1), h = h3(ix + 1, iy + 1, iz + 1);
  const x1 = a + (b - a) * fx, x2 = c + (d - c) * fx, x3 = e + (f - e) * fx, x4 = g + (h - g) * fx;
  const y1 = x1 + (x2 - x1) * fy, y2 = x3 + (x4 - x3) * fy;
  return y1 + (y2 - y1) * fz;
}
export function fbm3(x, y, z, oct = 3) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; } return s / (1 - Math.pow(0.5, oct)); }

// periodic 2D value noise so textures tile without seams
function pnoise(x, y, P, seed) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const v = (i, j) => h3(((i % P) + P) % P, ((j % P) + P) % P, seed);
  const a = v(ix, iy), b = v(ix + 1, iy), c = v(ix, iy + 1), d = v(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// Grainy, tileable albedo + normal texture pair (packed soil or surface sand).
export function grainTextures(size, opt) {
  const r = rng(opt.seed || 7), N = size * size;
  const H = new Float32Array(N), C = new Float32Array(N * 3);
  const base = opt.base, pal = opt.grains;
  // lattice tables make the periodic noise cheap
  const tab = P => { const t = new Float32Array(P * P); for (let i = 0; i < t.length; i++) t[i] = r(); return t; };
  const T8 = tab(8), T32 = tab(32);
  const ln = (t, P, x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ix % P, y0 = iy % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P; const a = t[y0 * P + x0], b = t[y0 * P + x1], c = t[y1 * P + x0], d = t[y1 * P + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const n = ln(T8, 8, u * 8, v * 8) * 0.6 + ln(T32, 32, u * 32, v * 32) * 0.4;
    const i = y * size + x; H[i] = n * (opt.lowH ?? 0.4);
    const k = 0.78 + 0.4 * n; C[i * 3] = base[0] * k; C[i * 3 + 1] = base[1] * k; C[i * 3 + 2] = base[2] * k;
  }
  for (let g = 0; g < opt.count; g++) {
    const cx = r() * size, cy = r() * size, rad = opt.rMin + Math.pow(r(), 2.2) * (opt.rMax - opt.rMin);
    const col = pal[(r() * pal.length) | 0], tint = 0.85 + r() * 0.3, ax = 0.7 + r() * 0.6, rot = r() * 3.14;
    const cs = Math.cos(rot), sn = Math.sin(rot), R = Math.ceil(rad * 1.4);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const lx = (dx * cs - dy * sn) / (rad * ax), ly = (dx * sn + dy * cs) / rad, d2 = lx * lx + ly * ly;
      if (d2 > 1) continue;
      const px = Math.floor(cx + dx) & (size - 1), py = Math.floor(cy + dy) & (size - 1), i = py * size + px;
      const hgt = Math.sqrt(1 - d2) * rad * 0.12 + 0.3;
      if (hgt > H[i]) {
        H[i] = hgt; const shade = 0.82 + 0.3 * (1 - d2) - 0.25 * lx * 0.5;
        C[i * 3] = col[0] * tint * shade; C[i * 3 + 1] = col[1] * tint * shade; C[i * 3 + 2] = col[2] * tint * shade;
      }
    }
  }
  // ambient occlusion from height (crevices between grains darker)
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size), nimg = ctx.createImageData(size, size);
  const str = opt.normalStrength || 2.2, M = size - 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, h = H[i], row = y * size;
    const xm2 = (x - 2) & M, xp2 = (x + 2) & M, xm1 = (x - 1) & M, xp1 = (x + 1) & M, ym2 = ((y - 2) & M) * size, yp2 = ((y + 2) & M) * size, ym1 = ((y - 1) & M) * size, yp1 = ((y + 1) & M) * size;
    const avg = (H[row + xm2] + H[row + xp2] + H[ym2 + x] + H[yp2 + x]) * 0.25;
    const ao = Math.max(0.7, Math.min(1.08, 1 + (h - avg) * (opt.ao ?? 1.6)));
    img.data[i * 4] = Math.min(255, C[i * 3] * ao * 255); img.data[i * 4 + 1] = Math.min(255, C[i * 3 + 1] * ao * 255); img.data[i * 4 + 2] = Math.min(255, C[i * 3 + 2] * ao * 255); img.data[i * 4 + 3] = opt.alphaH ? Math.max(1, Math.min(255, H[i] * 255 / (opt.hMax || 1.2))) : 255;
    const dx = (H[row + xp1] - H[row + xm1]) * str, dy = (H[yp1 + x] - H[ym1 + x]) * str;
    const l = Math.hypot(dx, dy, 1);
    nimg.data[i * 4] = (-dx / l * 0.5 + 0.5) * 255; nimg.data[i * 4 + 1] = (dy / l * 0.5 + 0.5) * 255; nimg.data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; nimg.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const cv2 = document.createElement('canvas'); cv2.width = cv2.height = size; cv2.getContext('2d').putImageData(nimg, 0, 0);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  const nrm = new THREE.CanvasTexture(cv2);
  [map, nrm].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; });
  return { map, nrm };
}

export const srgb = (r, g, b) => [r / 255, g / 255, b / 255];

// Procedural textures for "Inside a Tree". All generated in code at load (original assets, no downloads).
import * as THREE from 'three';

// ---------- tileable noise helpers ----------
export function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
// One baked tileable fbm field (256^2, 5 octaves); fbm() samples it at integer scales so results still tile.
const NT = 256; let TILE = null;
function vfbm(x, y) { let a = 0.5, sum = 0, n = 0, f = 4; for (let o = 0; o < 5; o++) { sum += a * vnoise(x * f, y * f, f, f, 17 + o * 31); n += a; a *= 0.5; f *= 2; } return sum / n; }
function tile() {
  if (TILE) return TILE; TILE = new Float32Array(NT * NT);
  let mn = 9, mx = -9; for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) { const v = vfbm(x / NT, y / NT); TILE[y * NT + x] = v; if (v < mn) mn = v; if (v > mx) mx = v; }
  for (let i = 0; i < TILE.length; i++) TILE[i] = (TILE[i] - mn) / (mx - mn) * 0.8 + 0.1; return TILE;
}
export function fbm(u, v, fx, fy, oct, s) {
  const T = TILE || tile(); const kx = Math.max(1, Math.round(fx / 4)), ky = Math.max(1, Math.round(fy / 4));
  let x = (u * kx + hash(s, 1, 3)) * NT, y = (v * ky + hash(s, 2, 5)) * NT;
  const xi = Math.floor(x), yi = Math.floor(y), fxr = x - xi, fyr = y - yi;
  const x0 = ((xi % NT) + NT) % NT, y0 = ((yi % NT) + NT) % NT, x1 = (x0 + 1) % NT, y1 = (y0 + 1) % NT;
  const a = T[y0 * NT + x0], b = T[y0 * NT + x1], c = T[y1 * NT + x0], d = T[y1 * NT + x1];
  return a + (b - a) * fxr + (c - a) * fyr + (a - b - c + d) * fxr * fyr;
}
const VR = { f1: 0, f2: 0, id: 0, cx: 0, cy: 0 }; const VCACHE = new Map();
export function voronoi(u, v, nx, ny, s, jit = 0.85) {
  const key = nx + ',' + ny + ',' + s + ',' + jit; let C = VCACHE.get(key);
  if (!C) { C = new Float32Array(nx * ny * 3); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = (y * nx + x) * 3; C[i] = 0.5 + (hash(x, y, s) - 0.5) * jit; C[i + 1] = 0.5 + (hash(x, y, s + 7) - 0.5) * jit; C[i + 2] = hash(x, y, s + 13); } VCACHE.set(key, C); }
  const x = u * nx, y = v * ny, xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0, cx = 0, cy = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const gx = xi + dx, gy = yi + dy, wx = gx < 0 ? gx + nx : gx >= nx ? gx - nx : gx, wy = gy < 0 ? gy + ny : gy >= ny ? gy - ny : gy; const i = (wy * nx + wx) * 3;
    const px = gx + C[i], py = gy + C[i + 1]; const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < f1) { f2 = f1; f1 = d; id = C[i + 2]; cx = px - x; cy = py - y; } else if (d < f2) f2 = d;
  }
  VR.f1 = Math.sqrt(f1); VR.f2 = Math.sqrt(f2); VR.id = id; VR.cx = cx; VR.cy = cy; return VR;
}
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------- texture builders ----------
function dataTex(data, w, h, srgb, repeat = true) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true; return t;
}
// fill(u, v, out[r,g,b,height]) for every pixel -> { map, normal }
// o[4] (optional) = emissive mask; pass emis = true to also get an { emis } texture
function paint(w, h, fill, nStrength = 2, repeat = true, emis = false) {
  const col = new Uint8Array(w * h * 4), hgt = new Float32Array(w * h), o = [0, 0, 0, 0, 0], em = emis ? new Uint8Array(w * h * 4) : null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o[4] = 0; fill(x / w, y / h, o); const i = y * w + x;
    col[i * 4] = clamp(o[0]) * 255; col[i * 4 + 1] = clamp(o[1]) * 255; col[i * 4 + 2] = clamp(o[2]) * 255; col[i * 4 + 3] = 255; hgt[i] = o[3];
    if (em) { const e = clamp(o[4]) * 255; em[i * 4] = e; em[i * 4 + 1] = e * 0.82; em[i * 4 + 2] = e * 0.55; em[i * 4 + 3] = 255; }
  }
  const nrm = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = repeat ? (x - 1 + w) % w : Math.max(0, x - 1), xr = repeat ? (x + 1) % w : Math.min(w - 1, x + 1);
    const yu = repeat ? (y - 1 + h) % h : Math.max(0, y - 1), yd = repeat ? (y + 1) % h : Math.min(h - 1, y + 1);
    const dx = (hgt[y * w + xr] - hgt[y * w + xl]) * nStrength, dy = (hgt[yd * w + x] - hgt[yu * w + x]) * nStrength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    nrm[i] = (-dx / l * 0.5 + 0.5) * 255; nrm[i + 1] = (-dy / l * 0.5 + 0.5) * 255; nrm[i + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const out = { map: dataTex(col, w, h, true, repeat), normal: dataTex(nrm, w, h, false, repeat) };
  if (em) out.emis = dataTex(em, w, h, true, repeat);
  return out;
}

export function makeTextures() {
  const T = {};
  // soil: packed mineral grains with dark wet pores
  T.soil = paint(512, 512, (u, v, o) => {
    const c = voronoi(u, v, 34, 34, 11); const g = c.id, e = sstep(0.0, 0.18, c.f2 - c.f1);
    const n = fbm(u, v, 8, 8, 4, 3), fine = fbm(u, v, 64, 64, 2, 5);
    let r = mix(0.20, 0.34, g), gg = mix(0.13, 0.24, g), b = mix(0.08, 0.15, g);
    if (g > 0.86) { r = 0.62; gg = 0.56; b = 0.48; }               // quartz
    if (g < 0.08) { r = 0.09; gg = 0.07; b = 0.05; }               // organic crumbs
    const k = (0.55 + 0.45 * e) * (0.8 + 0.4 * n) * (0.85 + 0.3 * fine);
    o[0] = r * k; o[1] = gg * k; o[2] = b * k; o[3] = e * (1 - c.f1 * 0.8) + fine * 0.3;
  }, 3);
  // pebble / sand grain mineral
  T.pebble = paint(512, 512, (u, v, o) => {
    const n = fbm(u, v, 4, 4, 3, 21), gr = voronoi(u, v, 48, 48, 23, 0.9), sp = hash(Math.floor(u * 512), Math.floor(v * 512), 9);
    const k = (0.82 + 0.22 * n) * (0.9 + 0.2 * gr.id) * (0.92 + 0.08 * sstep(0.0, 0.2, gr.f2 - gr.f1));
    let r = 0.62 * k, g = 0.6 * k, b = 0.56 * k;
    if (gr.id > 0.97) { r *= 0.7; g *= 0.68; b *= 0.67; }            // dark mineral specks
    if (sp > 0.996) { r = g = b = 0.9; }                           // tiny glints, kept rare
    o[0] = r; o[1] = g; o[2] = b; o[3] = n * 0.5 + gr.id * 0.15 + sstep(0.0, 0.2, gr.f2 - gr.f1) * 0.1;
  }, 1.8);
  // root skin: long epidermal cells running along the root (v = along)
  T.root = paint(512, 512, (u, v, o) => {
    const c = voronoi(u, v, 10, 40, 41, 0.7); const e = sstep(0.0, 0.12, c.f2 - c.f1);
    const n = fbm(u, v, 4, 16, 4, 43);
    const k = (0.6 + 0.4 * e) * (0.75 + 0.5 * n);
    o[0] = 0.55 * k + c.id * 0.08; o[1] = 0.38 * k + c.id * 0.05; o[2] = 0.24 * k; o[3] = e * 0.8 + n * 0.5;
  }, 3);
  // bark: vertical fissured plates (u across, v along trunk), lichen on plate tops, moss deep in fissures
  T.bark = paint(512, 512, (u, v, o) => {
    const w = fbm(u, v, 3, 6, 3, 61) * 1.6, plates = 9;
    const x = u * plates + w, fx = x - Math.floor(x);
    const ridge = Math.pow(Math.sin(fx * Math.PI), 0.55);
    const cross = fbm(u, v, 6, 3, 3, 63); const crack = sstep(0.72, 0.8, Math.abs(Math.sin((v * 5 + cross * 2 + Math.floor(x) * 0.37) * Math.PI)));
    const fine = fbm(u, v, 48, 96, 3, 65), flake = fbm(u, v, 16, 32, 3, 67);
    let hgt = ridge * (1 - crack * 0.55) * (0.75 + 0.25 * flake) + fine * 0.12;
    let r = mix(0.12, 0.42, hgt), g = mix(0.09, 0.35, hgt), b = mix(0.07, 0.29, hgt);
    const lich = sstep(0.63, 0.7, fbm(u, v, 12, 24, 3, 69)) * sstep(0.55, 0.8, hgt);
    r = mix(r, 0.46 + fine * 0.12, lich); g = mix(g, 0.52 + fine * 0.1, lich); b = mix(b, 0.42, lich);
    const moss = sstep(0.5, 0.6, fbm(u, v, 8, 16, 3, 71)) * (1 - sstep(0.25, 0.5, hgt));
    r = mix(r, 0.22 + fine * 0.1, moss); g = mix(g, 0.38 + fine * 0.15, moss); b = mix(b, 0.08, moss);
    o[0] = r; o[1] = g; o[2] = b; o[3] = hgt + lich * 0.05 + moss * 0.1;
  }, 5);
  // wood cells (for growth-ring walls): honeycomb of lignified walls
  T.wood = paint(512, 512, (u, v, o) => {
    const c = voronoi(u, v, 14, 14, 81, 0.6); const wall = 1 - sstep(0.04, 0.12, c.f2 - c.f1);
    const lum = sstep(0.0, 0.5, c.f1); const n = fbm(u, v, 8, 8, 3, 83);
    const k = 0.45 + 0.55 * wall;
    o[0] = (0.72 * k) * (0.85 + 0.3 * n); o[1] = (0.55 * k) * (0.85 + 0.3 * n); o[2] = (0.34 * k) * (0.85 + 0.3 * n);
    o[3] = wall * 1.0 - lum * 0.3;
  }, 3);
  // epidermis: wavy jigsaw cells (domain-warped Voronoi), pale and clear
  T.epi = paint(512, 512, (u, v, o) => {
    const wu = u + (fbm(u, v, 12, 12, 2, 91) - 0.5) * 0.05, wv = v + (fbm(u, v, 12, 12, 2, 93) - 0.5) * 0.05;
    const c = voronoi(((wu % 1) + 1) % 1, ((wv % 1) + 1) % 1, 9, 9, 95, 0.9); const wall = 1 - sstep(0.02, 0.07, c.f2 - c.f1);
    const n = fbm(u, v, 16, 16, 2, 97);
    o[0] = 0.72 + wall * 0.2 + n * 0.05; o[1] = 0.86 + wall * 0.1 + n * 0.04; o[2] = 0.62 + wall * 0.2; o[3] = wall * 0.9 + (1 - c.f1) * 0.25;
  }, 3);
  // living cell surface (palisade / spongy / ray): soft mottling with tiny organelles
  T.cell = paint(256, 256, (u, v, o) => {
    const n = fbm(u, v, 4, 4, 4, 101), d = fbm(u, v, 24, 24, 2, 103);
    const dots = sstep(0.68, 0.74, d);
    o[0] = 0.85 + n * 0.15 - dots * 0.1; o[1] = 0.9 + n * 0.1; o[2] = 0.8 + n * 0.1 - dots * 0.15; o[3] = n * 0.6 + dots * 0.4;
  }, 2);
  // chlorenchyma surface: thin pale wall with chloroplasts packed tight against it (lens-shaped, each with a soft highlight)
  T.chloro = paint(512, 512, (u, v, o) => {
    const c = voronoi(u, v, 10, 10, 131, 0.8); const d = Math.hypot(c.cx * 1.0, c.cy * 1.5);
    const plast = 1 - sstep(0.34, 0.46, d); const n = fbm(u, v, 6, 6, 3, 133);
    const dome = plast * Math.sqrt(Math.max(0, 1 - (d / 0.46) ** 2)); const hl = sstep(0.55, 0.95, dome) * sstep(0, 0.2, -c.cy);
    let r = 0.70 + n * 0.08, g = 0.84 + n * 0.06, b = 0.50 + n * 0.08;
    r = mix(r, 0.3 + c.id * 0.1 + hl * 0.25, plast); g = mix(g, 0.62 + c.id * 0.12 + hl * 0.25, plast); b = mix(b, 0.18 + c.id * 0.05 + hl * 0.12, plast);
    o[0] = r; o[1] = g; o[2] = b; o[3] = dome * 0.9 + n * 0.15;
  }, 4);
  // canopy leaf: u across blade, v base->tip; midrib, secondary veins, fine net
  T.leaf = paint(512, 1024, (u, v, o) => {
    const x = Math.abs(u - 0.5) * 2;                                // 0 at midrib
    const mid = 1 - sstep(0.0, 0.035 * (1.2 - v), x);
    const tt = v * 9 - x * 1.4, fr = tt - Math.floor(tt), sec = 1 - sstep(0.0, 0.06, Math.min(fr, 1 - fr));
    const secV = sec * sstep(0.02, 0.1, x) * (1 - sstep(0.85, 1.0, x));
    const c = voronoi(u, v, 22, 44, 111, 0.9); const net = 1 - sstep(0.0, 0.06, c.f2 - c.f1);
    const n = fbm(u, v, 6, 12, 4, 113);
    let r = 0.16 + n * 0.08, g = 0.42 + n * 0.14, b = 0.07 + n * 0.04;
    const vein = Math.max(mid, secV * 0.7, net * 0.25);
    r = mix(r, 0.55, vein * 0.8); g = mix(g, 0.68, vein * 0.8); b = mix(b, 0.22, vein * 0.8);
    const edge = sstep(0.85, 1.0, x); r = mix(r, 0.35, edge * 0.4); g = mix(g, 0.45, edge * 0.3);
    o[0] = r; o[1] = g; o[2] = b; o[3] = vein * 0.6 - net * 0.1 + n * 0.15;
  }, 3, false);
  // vessel wall seen from inside: wet cellulose with crowded alternate bordered pits (domed borders, slanted slit
  // apertures). Light coming through the thin pit membranes is the emissive mask. Microfibrils run as fine diagonal streaks.
  T.pitwall = paint(512, 512, (u, v, o) => {
    const NX = 5, NY = 8, row = Math.floor(v * NY), cx = u * NX + (row % 2) * 0.5;
    const fx = cx - Math.floor(cx) - 0.5, fy = v * NY - row - 0.5;
    const jit = hash(Math.floor(cx) % NX, row, 7) - 0.5;
    const d = Math.hypot(fx / (0.43 + jit * 0.04), fy / (0.40 - jit * 0.03));
    const ca = 0.82, sa = 0.57; const ax = fx * ca + fy * sa, ay = -fx * sa + fy * ca;
    const ap = Math.hypot(ax / 0.25, ay / 0.06);
    const fib = 0.5 + 0.5 * Math.sin((u * 64 + v * 40) * Math.PI * 2 + fbm(u, v, 8, 8, 2, 141) * 6);
    const n = fbm(u, v, 8, 8, 3, 143), wet = fbm(u, v, 4, 4, 2, 145);
    const field = sstep(0.54, 0.62, fbm(u, v, 4, 8, 3, 147));          // pit-free strips, like real walls
    const dd = d + field * 2;
    const border = dd < 1 ? Math.sqrt(1 - dd * dd) : 0, rim = sstep(0.82, 0.97, dd) * (1 - sstep(0.97, 1.1, dd));
    const hole = (1 - sstep(0.7, 1.0, ap)) * (1 - field);
    let k = 0.82 + 0.1 * fib + 0.12 * n - rim * 0.25;
    let r = 0.76 * k, g = 0.66 * k, b = 0.48 * k;
    const dk = 0.78 + 0.34 * wet; r *= dk; g *= dk * (0.96 + 0.06 * n); b *= dk * (0.9 + 0.15 * wet);
    r = mix(r, 0.55, hole); g = mix(g, 0.36, hole); b = mix(b, 0.16, hole);
    o[0] = r; o[1] = g; o[2] = b; o[3] = border * 0.55 - hole * 0.35 + fib * 0.04 + n * 0.08;
    o[4] = hole * 0.9 + border * 0.18;
  }, 3, true, true);
  // growth-ring wall face (tangential section of wood): long axial fibres, wide earlywood vessels, spindle-shaped rays
  T.tang = paint(512, 512, (u, v, o) => {
    const c = voronoi(u, v, 22, 5, 151, 0.7); const wall = 1 - sstep(0.03, 0.09, c.f2 - c.f1);
    const RX = 6, RY = 4, rrow = Math.floor(v * RY), rx = u * RX + (rrow % 2) * 0.5, rfx = rx - Math.floor(rx) - 0.5, rfy = v * RY - rrow - 0.5;
    const spin = Math.abs(rfx) / 0.11 + (rfy / 0.36) ** 2; const ray = 1 - sstep(0.8, 1.0, spin);
    const rc = voronoi(u, v, 36, 16, 153, 0.8); const rwall = 1 - sstep(0.04, 0.14, rc.f2 - rc.f1);
    const n = fbm(u, v, 4, 8, 3, 155);
    const lum = 0.42 + 0.2 * c.id, k = 0.85 + 0.25 * n;
    let r = mix(lum * 0.95, 0.86, wall) * k, g = mix(lum * 0.62, 0.71, wall) * k, b = mix(lum * 0.32, 0.47, wall) * k;
    const rl = mix(0.5, 0.82, rwall); r = mix(r, rl * 0.98 * k, ray); g = mix(g, rl * 0.7 * k, ray); b = mix(b, rl * 0.48 * k, ray);
    o[0] = r; o[1] = g; o[2] = b; o[3] = mix(wall * 0.9 - (1 - wall) * 0.2, rwall * 0.7 + 0.2, ray) + n * 0.1;
  }, 3.5);
  // moss: a carpet of tiny leafy shoots seen from above - star-shaped tips, dark gaps between shoots
  T.moss = paint(256, 256, (u, v, o) => {
    const c = voronoi(u, v, 26, 26, 121, 1.0); const a = Math.atan2(c.cy, c.cx), st = 0.7 + 0.3 * Math.cos(a * 5 + c.id * 6.28);
    const tip = Math.max(0, 1 - c.f1 / (0.62 * st)); const n = fbm(u, v, 6, 6, 3, 123);
    o[0] = 0.06 + tip * 0.32 + n * 0.06; o[1] = 0.10 + tip * 0.48 + n * 0.08; o[2] = 0.02 + tip * 0.08; o[3] = tip;
  }, 5);
  // butterfly wing (canvas 2D, small)
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#e8731c'; g.beginPath(); g.moveTo(8, 128); g.bezierCurveTo(60, 0, 250, 0, 248, 70); g.bezierCurveTo(250, 150, 170, 140, 150, 160);
  g.bezierCurveTo(190, 210, 120, 256, 70, 230); g.bezierCurveTo(40, 210, 20, 170, 8, 128); g.fill();
  g.strokeStyle = '#1a1208'; g.lineWidth = 7; g.stroke(); g.lineWidth = 3;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(10, 128); g.quadraticCurveTo(110, 90 + i * 12, 230 - i * 18, 40 + i * 26); g.stroke(); }
  g.fillStyle = '#1a1208'; g.beginPath(); g.ellipse(220, 50, 40, 22, -0.4, 0, 7); g.fill();
  g.fillStyle = '#fff6e0'; [[210, 45], [232, 60], [196, 62], [120, 212], [90, 220]].forEach(p => { g.beginPath(); g.arc(p[0], p[1], 6, 0, 7); g.fill(); });
  T.wing = new THREE.CanvasTexture(cv); T.wing.colorSpace = THREE.SRGBColorSpace; T.wing.anisotropy = 4;
  return T;
}

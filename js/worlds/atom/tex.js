// Atom world: procedural textures generated at load (all original, nothing downloaded).
// Tileable value noise -> wood (desk) and salt (hopper-step crystal faces) sets, plus a soft glow sprite and text labels.
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sst = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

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
// fbm over a S x S tile; base period (px, py) cells; octaves double the period, so it stays tileable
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
function normalFrom(h, S, strength) {
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = h[y * S + (x - 1 + S) % S], r = h[y * S + (x + 1) % S], u = h[((y - 1 + S) % S) * S + x], dn = h[((y + 1) % S) * S + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1; const il = 1 / Math.hypot(nx, ny, nz);
    const i = (y * S + x) * 4; d[i] = (nx * il * 0.5 + 0.5) * 255; d[i + 1] = (ny * il * 0.5 + 0.5) * 255; d[i + 2] = (nz * il * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  return d;
}
export function toTex(data, S, srgb, aniso = 8) {
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/* Varnished wood seen at a scale where one fiber is about a meter wide: long pale fibers, darker late-wood bands,
   a few open vessel pores (dark elongated pits) and a glossy finish that is rougher in the pores. map / normal / roughness. */
export function woodSet(S = 512, seed = 11) {
  const band = fbmField(S, 2, 12, 4, seed), fib = fbmField(S, 3, 96, 3, seed + 7), mot = fbmField(S, 4, 4, 4, seed + 19), wav = fbmField(S, 2, 3, 3, seed + 29);
  const r = rng(seed + 3), pores = new Float32Array(S * S);
  for (let k = 0; k < 140; k++) {   // vessel pores: short dark slots along the grain (y is along the fibers)
    const cx = r() * S, cy = r() * S, len = 14 + r() * 40, w = 2 + r() * 3.5;
    for (let dy = -len; dy <= len; dy++) for (let dx = -w * 2; dx <= w * 2; dx++) {
      const x = ((Math.round(cx + dx) % S) + S) % S, y = ((Math.round(cy + dy) % S) + S) % S;
      const e = (dx / w) ** 2 + (dy / len) ** 2; if (e < 1) pores[y * S + x] = Math.max(pores[y * S + x], (1 - e) ** 0.6);
    }
  }
  const H = new Float32Array(S * S), A = new Uint8Array(S * S * 4), Rg = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    const late = sst(0.52, 0.66, band[i] + (wav[i] - 0.5) * 0.25);             // darker late-wood stripes, gently wavy
    const f = fib[i], p = pores[i];
    H[i] = f * 0.55 - late * 0.2 - p * 0.9 + mot[i] * 0.2;
    const k = 0.78 + 0.22 * f - 0.28 * late - 0.6 * p + (mot[i] - 0.5) * 0.18;
    A[i * 4] = cl(0.78 * k) * 255; A[i * 4 + 1] = cl(0.52 * k) * 255; A[i * 4 + 2] = cl(0.3 * k) * 255; A[i * 4 + 3] = 255;
    const ro = cl(0.32 + 0.5 * p + (1 - f) * 0.12 + late * 0.06); Rg[i * 4] = 255; Rg[i * 4 + 1] = ro * 255; Rg[i * 4 + 2] = 0; Rg[i * 4 + 3] = 255;
  }
  return { map: toTex(A, S, true), normalMap: toTex(normalFrom(H, S, 4.0), S, false), roughnessMap: toTex(Rg, S, false) };
}

/* Salt crystal face. Real salt grains often grow as "hopper" crystals: each face sinks in a little staircase of square steps.
   UV 0..1 per cube face (BoxGeometry). map (frosty white with faint inner squares), normal (the steps), roughness. */
export function saltSet(S = 512, seed = 23) {
  const n1 = fbmField(S, 6, 6, 4, seed), n2 = fbmField(S, 24, 24, 2, seed + 5);
  const H = new Float32Array(S * S), A = new Uint8Array(S * S * 4), Rg = new Uint8Array(S * S * 4), E = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, u = (x + 0.5) / S - 0.5, v = (y + 0.5) / S - 0.5;
    const cheb = Math.max(Math.abs(u), Math.abs(v)) * 2;                   // 0 at the face center, 1 at the edge
    const stepF = cheb * 7 + (n1[i] - 0.5) * 0.5, st = Math.floor(stepF), fr = stepF - st;
    const terr = (st + sst(0.82, 1, fr)) / 7;                               // terraces rising toward the rim
    H[i] = terr * 1.0 + (n2[i] - 0.5) * 0.05;
    const edge = sst(0.8, 1, fr) * (1 - sst(0.95, 1, cheb));
    const k = 0.86 + 0.08 * n1[i] + 0.06 * edge;
    A[i * 4] = cl(k * 0.95) * 255; A[i * 4 + 1] = cl(k * 0.97) * 255; A[i * 4 + 2] = cl(k) * 255; A[i * 4 + 3] = 255;
    const ro = cl(0.1 + 0.25 * n2[i] + 0.25 * (1 - terr) * n1[i]); Rg[i * 4] = 255; Rg[i * 4 + 1] = ro * 255; Rg[i * 4 + 2] = 0; Rg[i * 4 + 3] = 255;
    const g = 0.25 * edge + 0.12 * (1 - cheb);                              // faint light caught in the step edges (inner glow)
    E[i * 4] = cl(g * 0.8) * 255; E[i * 4 + 1] = cl(g * 0.92) * 255; E[i * 4 + 2] = cl(g) * 255; E[i * 4 + 3] = 255;
  }
  return { map: toTex(A, S, true), normalMap: toTex(normalFrom(H, S, 7.0), S, false), roughnessMap: toTex(Rg, S, false), emissiveMap: toTex(E, S, true) };
}

/* A soft round glow (for halos and sprites). */
let _glow = null;
export function glowTex() {
  if (_glow) return _glow;
  const S = 64, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2), a = Math.exp(-r * r * 5.5) * (1 - sst(0.85, 1, r));
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255;
  }
  _glow = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); _glow.magFilter = THREE.LinearFilter; _glow.minFilter = THREE.LinearMipmapLinearFilter; _glow.generateMipmaps = true; _glow.needsUpdate = true;
  return _glow;
}

/* A text sign drawn once into a canvas (no per-frame redraws). lines = [big, small?]. Dark glass card, square corners. */
export function labelTex(lines, w = 1024, h = 256, accent = '#7fe6ff') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = 'rgba(6,10,24,0.78)'; x.fillRect(0, 0, w, h);
  x.strokeStyle = accent; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
  x.fillStyle = accent; x.fillRect(0, 0, 18, h);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff';
  // shrink the font to fit (never squash the letters sideways)
  const fit = (str, wt, px, min) => { x.font = `${wt} ${px}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`; while (px > min && x.measureText(str).width > w - 80) { px -= 2; x.font = `${wt} ${px}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`; } };
  fit(lines[0], 600, Math.round(h * (lines.length > 1 ? 0.3 : 0.4)), Math.round(h * 0.18));
  x.fillText(lines[0], w / 2 + 9, h * (lines.length > 1 ? 0.36 : 0.5), w - 70);
  if (lines[1]) { x.fillStyle = '#cfe2ff'; fit(lines[1], 400, Math.round(h * 0.17), Math.round(h * 0.12)); x.fillText(lines[1], w / 2 + 9, h * 0.72, w - 70); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t;
}

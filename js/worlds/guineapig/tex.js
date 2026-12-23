// Procedural textures, noise and small geometry helpers for "Inside a Guinea Pig Home".
// Everything is generated in code at load time (original assets only, nothing downloaded).
import * as THREE from 'three';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;
// periodic value noise (period P cells) so textures tile without seams
function pn(x, y, P, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const w = i => ((i % P) + P) % P, a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function pfbm(u, v, P, oct, s) { let a = 0.5, sum = 0, n = 0, f = P; for (let o = 0; o < oct; o++) { sum += a * pn(u * f, v * f, f, s + o * 13); n += a; a *= 0.5; f *= 2; } return sum / n; }
// smooth 2D value noise (not periodic), for terrain
export function vnoise(x, y, s = 0) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
export function fbm2(x, y, oct = 3, s = 0) { let a = 0.5, f = 1, sum = 0, n = 0; for (let o = 0; o < oct; o++) { sum += a * vnoise(x * f, y * f, s + o * 7); n += a; a *= 0.5; f *= 2.03; } return sum / n; }

export function dataTex(data, w, h, srgb, repeat = true, aniso = 8) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export function canvasTex(cv, srgb = true, repeat = true, aniso = 8) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// height (Float32, w*h) -> tangent space normal map
export function normalFromHeight(hgt, w, h, k, repeat = true) {
  const nrm = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = repeat ? (x - 1 + w) % w : Math.max(0, x - 1), xr = repeat ? (x + 1) % w : Math.min(w - 1, x + 1), yu = repeat ? (y - 1 + h) % h : Math.max(0, y - 1), yd = repeat ? (y + 1) % h : Math.min(h - 1, y + 1);
    const dx = (hgt[y * w + xr] - hgt[y * w + xl]) * k, dy = (hgt[yd * w + x] - hgt[yu * w + x]) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    nrm[i] = (-dx / l * 0.5 + 0.5) * 255; nrm[i + 1] = (dy / l * 0.5 + 0.5) * 255; nrm[i + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  return dataTex(nrm, w, h, false, repeat);
}
// height from the red channel of a canvas
export function heightOfCanvas(cv) { const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, out = new Float32Array(w * h); for (let i = 0; i < w * h; i++) out[i] = d[i * 4] / 255; return out; }

/* ---------------- fabrics ---------------- */
// Loop-pile rug (the family's blue / yellow / black / pale pink / white rug). Two textures:
//  pattern: big wavy "fish scale" color fields (map, repeat 1), loops: one tile of yarn loops (normal + ao, repeat many times).
export const RUG_COLS = ['#2f5d86', '#e9d43a', '#16181c', '#e9c9c4', '#f2efe8', '#5f87ad'];
export function rugTextures(R) {
  const W = 512, H = 704, cv = canvas(W, H), c = cv.getContext('2d');
  c.fillStyle = RUG_COLS[0]; c.fillRect(0, 0, W, H);
  // rows of overlapping scallops (upper half discs), drawn bottom row first so each row overlaps the one below;
  // the color runs change every one to three scallops, like the family's rug
  const sw = 58, sh = 34; let run = 0, pick = 0;
  for (let row = -1; row <= Math.ceil(H / sh) + 1; row++) for (let col = -1; col < W / sw + 2; col++) {
    if (--run <= 0) { pick = [0, 1, 2, 3, 4, 5, 1, 3][(R() * 8) | 0]; run = 1 + ((R() * 3) | 0); }
    const x = col * sw + (row % 2) * sw * 0.5 + (R() - 0.5) * 10, y = row * sh + (R() - 0.5) * 8, r = sw * (0.58 + R() * 0.08);
    c.fillStyle = RUG_COLS[pick]; c.beginPath();
    for (let k = 0; k <= 24; k++) { const a = Math.PI + k / 24 * Math.PI, wob = 1 + (R() - 0.5) * 0.08; c.lineTo(x + Math.cos(a) * r * wob, y + Math.sin(a) * r * 0.95 * wob); }
    c.lineTo(x + r, y + sh * 1.2); c.lineTo(x - r, y + sh * 1.2); c.closePath(); c.fill();
  }
  // yarn mixing at the edges of color fields
  const id = c.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < W * H; i++) { const n = (hash(i % W, (i / W) | 0, 5) - 0.5) * 30; d[i * 4] = cl(d[i * 4] + n, 0, 255); d[i * 4 + 1] = cl(d[i * 4 + 1] + n, 0, 255); d[i * 4 + 2] = cl(d[i * 4 + 2] + n, 0, 255); }
  c.putImageData(id, 0, 0);
  const map = canvasTex(cv, true, false, 8); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  // loop tile: 8 x 8 loops of yarn, each a little ring of twisted strands seen from above
  const T = 256, hgt = new Float32Array(T * T), ao = new Uint8Array(T * T * 4), N = 12, cell = T / N;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell), ox = (hash(gx, gy, 2) - 0.5) * 0.25, oy = (hash(gx, gy, 3) - 0.5) * 0.25;
    let best = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = gx + i + 0.5 + (hash((gx + i + N) % N, (gy + j + N) % N, 2) - 0.5) * 0.25, cy = gy + j + 0.5 + (hash((gx + i + N) % N, (gy + j + N) % N, 3) - 0.5) * 0.25; const dx = x / cell - cx, dy = y / cell - cy, dd = Math.hypot(dx, dy); if (dd < best) best = dd; }
    void ox; void oy;
    const fuzz = pfbm(x / T, y / T, 64, 2, 17);
    const ring = Math.max(0, 1 - Math.abs(best - 0.3) / 0.24), cap = Math.max(0, 1 - best / 0.62);
    const hh = (Math.max(ring * 0.85, cap * 0.7) * (0.75 + 0.5 * fuzz)); hgt[y * T + x] = hh;
    const a = 255 * (0.35 + 0.65 * Math.min(1, hh * 1.4)); const i4 = (y * T + x) * 4; ao[i4] = ao[i4 + 1] = ao[i4 + 2] = a; ao[i4 + 3] = 255;
  }
  return { map, normal: normalFromHeight(hgt, T, T, 6), ao: dataTex(ao, T, T, false) };
}
// Fleece: a soft, slightly lumpy fuzz (normal only, tileable); the color comes from the material
export function fleeceNormal() {
  const T = 256, hgt = new Float32Array(T * T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) hgt[y * T + x] = pfbm(x / T, y / T, 16, 3, 9) * 0.7 + pfbm(x / T, y / T, 64, 2, 4) * 0.5;
  return normalFromHeight(hgt, T, T, 3);
}
// printed fleece (the brown/blue patterned one, and bright habitat fleece): blobs of color
export function printedFleece(cols, R, blob = 26) {
  const W = 512, cv = canvas(W), c = cv.getContext('2d'); c.fillStyle = cols[0]; c.fillRect(0, 0, W, W);
  for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * W, r = blob * (0.4 + R()); c.fillStyle = cols[1 + ((R() * (cols.length - 1)) | 0)];
    for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { c.beginPath(); c.ellipse(x + ox, y + oy, r, r * (0.5 + R() * 0.6), R() * 3, 0, 7); c.fill(); } }
  return canvasTex(cv);
}

/* ---------------- home ---------------- */
// laminate wood-look kitchen floor (planks run along x)
export function floorTextures(R) {
  const W = 1024, cv = canvas(W), c = cv.getContext('2d'), hc = canvas(W), h = hc.getContext('2d');
  h.fillStyle = '#808080'; h.fillRect(0, 0, W, W);
  const rows = 8, ph = W / rows;
  for (let r = 0; r < rows; r++) { let x = -R() * 400;
    while (x < W) { const len = 300 + R() * 360, tone = 0.82 + R() * 0.2;
      const g = c.createLinearGradient(0, r * ph, 0, (r + 1) * ph); g.addColorStop(0, `rgb(${178 * tone | 0},${138 * tone | 0},${98 * tone | 0})`); g.addColorStop(1, `rgb(${168 * tone | 0},${128 * tone | 0},${90 * tone | 0})`);
      c.fillStyle = g; c.fillRect(x, r * ph, len, ph);
      c.strokeStyle = `rgba(90,60,35,${0.18 + R() * 0.1})`; c.lineWidth = 1;
      for (let k = 0; k < 14; k++) { const y0 = r * ph + R() * ph; c.beginPath(); c.moveTo(x, y0); for (let q = 0; q <= 8; q++) c.lineTo(x + len * q / 8, y0 + Math.sin(q * 0.9 + k) * 2.5 + (R() - 0.5) * 1.5); c.stroke(); }
      h.fillStyle = '#383838'; h.fillRect(x - 1, r * ph, 2, ph); x += len; }
    h.fillStyle = '#383838'; h.fillRect(0, r * ph - 1, W, 2);
  }
  c.fillStyle = 'rgba(40,24,12,0.55)'; for (let r = 0; r <= rows; r++) c.fillRect(0, r * ph - 1, W, 2);
  return { map: canvasTex(cv), normal: normalFromHeight(heightOfCanvas(hc), W, W, 2) };
}
// fine white playpen mesh: a square weave with soft threads (alpha). Fine detail mipmaps down to a soft veil, so it never shimmers.
export function meshTex() {
  const T = 64, d = new Uint8Array(T * T * 4);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const fx = Math.abs((x % 16) - 7.5) / 7.5, fy = Math.abs((y % 16) - 7.5) / 7.5;
    const th = Math.max(ss(0.72, 0.97, fx), ss(0.72, 0.97, fy)); const i = (y * T + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 26 + th * 200; }
  return dataTex(d, T, T, true, true, 4);
}
// soft round blob for contact shadows
export function blobTex() { const cv = canvas(128), c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); const t = canvasTex(cv, false, false); return t; }
export function glowTex() { const cv = canvas(128), c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return canvasTex(cv, true, false); }

/* ---------------- outdoors ---------------- */
// soil: crumbly dark brown earth with grit, pebbles, bits of old grass and seed husks. Height drawn alongside -> normal map.
export function soilTextures(R, runway = false) {
  const W = 512, cv = canvas(W), c = cv.getContext('2d'), hc = canvas(W), h = hc.getContext('2d');
  const id = c.createImageData(W, W), hd = h.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = x / W, v = y / W, n = pfbm(u, v, 6, 4, runway ? 31 : 21), g = pfbm(u, v, 96, 2, 7), cr = pfbm(u, v, 24, 3, 12);
    const clod = ss(0.45, 0.75, cr), k = (runway ? 0.95 : 0.78) + n * 0.3 + (g - 0.5) * 0.25 - clod * 0.12; const i = (y * W + x) * 4;
    id.data[i] = 112 * k; id.data[i + 1] = 80 * k; id.data[i + 2] = 56 * k; id.data[i + 3] = 255;
    const hh = (runway ? 0.35 : 0.6) * cr + g * 0.35 + n * 0.3; hd.data[i] = hd.data[i + 1] = hd.data[i + 2] = cl(hh) * 255; hd.data[i + 3] = 255; }
  c.putImageData(id, 0, 0); h.putImageData(hd, 0, 0);
  const wrapDraw = (fn) => { for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) fn(ox, oy); };
  // pebbles and grit
  for (let i = 0; i < (runway ? 260 : 420); i++) { const x = R() * W, y = R() * W, r = 0.8 + R() * R() * (runway ? 4 : 6), t = 0.5 + R() * 0.6, rot = R() * 3;
    wrapDraw((ox, oy) => { c.fillStyle = `rgb(${150 * t | 0},${128 * t | 0},${106 * t | 0})`; c.beginPath(); c.ellipse(x + ox, y + oy, r, r * 0.75, rot, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,240,220,0.25)'; c.beginPath(); c.ellipse(x + ox - r * 0.25, y + oy - r * 0.25, r * 0.45, r * 0.3, rot, 0, 7); c.fill();
      h.fillStyle = '#fff'; h.beginPath(); h.ellipse(x + ox, y + oy, r, r * 0.75, rot, 0, 7); h.fill(); }); }
  // old grass bits, husks and rootlets (fewer on the trodden runway)
  for (let i = 0; i < (runway ? 140 : 380); i++) { const x = R() * W, y = R() * W, a = R() * 6.28, len = 6 + R() * 26, t = 0.6 + R() * 0.5;
    wrapDraw((ox, oy) => { c.strokeStyle = `rgba(${196 * t | 0},${170 * t | 0},${110 * t | 0},0.85)`; c.lineWidth = 1 + R() * 1.6; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a + 0.4) * len * 0.5, y + oy + Math.sin(a + 0.4) * len * 0.5, x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len); c.stroke();
      h.strokeStyle = 'rgba(255,255,255,0.7)'; h.lineWidth = 1.5; h.beginPath(); h.moveTo(x + ox, y + oy); h.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len); h.stroke(); }); }
  // a few dark damp crumbs
  for (let i = 0; i < 300; i++) { const x = R() * W, y = R() * W; c.fillStyle = 'rgba(40,26,16,0.5)'; c.fillRect(x, y, 2, 2); }
  return { map: canvasTex(cv), normal: normalFromHeight(heightOfCanvas(hc), W, W, 4) };
}
// fur streaks: fine hairs running along v (the body axis of the cavy mesh). Normal + a subtle color variation for agouti ticking.
export function furTextures() {
  const W = 256, H = 256, hgt = new Float32Array(W * H), col = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x / W, v = y / H;
    const s = pfbm(u, v * 0.05, 128, 2, 3), s2 = pfbm(u, v * 0.1, 256, 1, 5), hh = s * 0.6 + s2 * 0.5; hgt[y * W + x] = hh;
    const tick = pfbm(u, v * 0.3, 96, 2, 8), i = (y * W + x) * 4, k = 0.72 + tick * 0.5; col[i] = col[i + 1] = col[i + 2] = cl(k) * 255; col[i + 3] = 255; }
  return { normal: normalFromHeight(hgt, W, H, 3.5), tick: dataTex(col, W, H, true) };
}

/* ---------------- geometry helpers ---------------- */
// merge non-indexed or indexed geometries that share the same attribute set (position, normal, uv?, color?)
export function merge(list, keep = ['position', 'normal', 'uv', 'color']) {
  const geos = list.map(g => g.index ? g.toNonIndexed() : g);
  const names = keep.filter(n => geos.every(g => g.attributes[n]));
  let n = 0; geos.forEach(g => { n += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  for (const nm of names) { const sz = geos[0].attributes[nm].itemSize, arr = new Float32Array(n * sz); let o = 0; geos.forEach(g => { arr.set(g.attributes[nm].array, o); o += g.attributes[nm].array.length; }); out.setAttribute(nm, new THREE.BufferAttribute(arr, sz)); }
  return out;
}
export function tint(g, col, k = 1) { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; }
// darken vertex colors near the floor (baked contact occlusion)
export function floorAO(g, y0, y1, k = 0.55) { const p = g.attributes.position, c = g.attributes.color; if (!c) return g; for (let i = 0; i < p.count; i++) { const f = lerp(k, 1, ss(y0, y1, p.getY(i))); c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); } return g; }
// rounded box with smooth-ish edges (a box geometry pushed toward a superellipsoid)
export function roundBox(w, h, d, r, seg = 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), cx = Math.max(-hx, Math.min(hx, x)), cy = Math.max(-hy, Math.min(hy, y)), cz = Math.max(-hz, Math.min(hz, z));
    let dx = x - cx, dy = y - cy, dz = z - cz; const l = Math.hypot(dx, dy, dz) || 1; p.setXYZ(i, cx + dx / l * r, cy + dy / l * r, cz + dz / l * r); g.attributes.normal.setXYZ(i, dx / l, dy / l, dz / l); }
  return g;
}

/* ---------------- habitat materials (round 2) ---------------- */
// pine wood: long wavy grain, a few knots; color + normal (grain grooves). u runs along the grain.
export function woodTextures(R, base = [196, 150, 98]) {
  const W = 512, cv = canvas(W), c = cv.getContext('2d'), hgt = new Float32Array(W * W), id = c.createImageData(W, W);
  const knots = Array.from({ length: 3 }, () => [R(), R(), 0.02 + R() * 0.03]);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = x / W, v = y / W;
    let warp = pfbm(u * 0.25, v, 4, 3, 41) * 0.9; for (const [kx, ky, kr] of knots) { const dx = (u - kx) * 0.35, dy = v - ky, d = Math.hypot(dx, dy); warp += kr * 2 / (d + 0.02) * 0.02; }
    const ring = 0.5 + 0.5 * Math.sin((v * 38 + warp * 6) * Math.PI), late = Math.pow(ring, 5), fine = pfbm(u * 0.1, v, 128, 2, 7);
    const k = 1.05 - late * 0.34 - fine * 0.14, i = (y * W + x) * 4;
    id.data[i] = base[0] * k; id.data[i + 1] = base[1] * k; id.data[i + 2] = base[2] * k; id.data[i + 3] = 255; hgt[y * W + x] = -late * 0.6 - fine * 0.4; }
  c.putImageData(id, 0, 0);
  return { map: canvasTex(cv), normal: normalFromHeight(hgt, W, W, 2.2) };
}
// kraft cardboard: mottled brown with soft stains; the top band of the texture is a cut corrugated edge (two liners and the flutes)
export function cardboardTextures(R) {
  const W = 512, cv = canvas(W), c = cv.getContext('2d'), hc = canvas(W), h = hc.getContext('2d'), id = c.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = x / W, v = y / W, n = pfbm(u, v, 8, 4, 61), f = pfbm(u, v * 0.2, 96, 1, 62), k = 0.86 + n * 0.22 + (f - 0.5) * 0.06, i = (y * W + x) * 4;
    id.data[i] = 214 * k; id.data[i + 1] = 168 * k; id.data[i + 2] = 118 * k; id.data[i + 3] = 255; }
  c.putImageData(id, 0, 0); h.fillStyle = '#808080'; h.fillRect(0, 0, W, W);
  for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(110,72,40,${0.05 + R() * 0.07})`; c.beginPath(); c.ellipse(R() * W, R() * W, 20 + R() * 60, 12 + R() * 40, R() * 3, 0, 7); c.fill(); }
  // corrugated edge band (v < 0.06): liner, wavy flutes with dark gaps, liner
  const B = W * 0.06; c.fillStyle = '#b8895a'; c.fillRect(0, 0, W, B); c.fillStyle = '#5a3a22';
  for (let x = 0; x < W; x += 1) { const y0 = B * 0.25, y1 = B * 0.75, s = Math.sin(x / W * Math.PI * 2 * 48); const top = y0 + (y1 - y0) * (0.5 + 0.5 * s);
    c.fillRect(x, top, 1, s > 0 ? (y1 - top) * 0.7 : (top - y0) * 0.7); h.fillStyle = '#404040'; h.fillRect(x, top, 1, 2); }
  c.fillStyle = '#c99a68'; c.fillRect(0, 0, W, B * 0.18); c.fillRect(0, B * 0.82, W, B * 0.18);
  return { map: canvasTex(cv), normal: normalFromHeight(heightOfCanvas(hc), W, W, 2) };
}
// woven willow: over-under strands on a diagonal grid; alpha leaves gaps between the strands (use alphaTest)
export function willowTextures() {
  const T = 256, d = new Uint8Array(T * T * 4), hgt = new Float32Array(T * T), N = 8;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const u = x / T * N, v = y / T * N, a = u + v, b = u - v + N;
    const fa = a - Math.floor(a), fb = b - Math.floor(b), ia = Math.floor(a), ib = Math.floor(b);
    const sa = Math.max(0, 1 - Math.abs(fa - 0.5) / 0.36), sb = Math.max(0, 1 - Math.abs(fb - 0.5) / 0.36);
    const overA = ((ia + ib) & 1) === 0, top = overA ? (sa > 0 ? 'a' : sb > 0 ? 'b' : '') : (sb > 0 ? 'b' : sa > 0 ? 'a' : '');
    const s = top === 'a' ? sa : top === 'b' ? sb : 0, grain = pfbm(x / T, y / T, 64, 2, top === 'a' ? 71 : 72), i = (y * T + x) * 4;
    const k = 0.62 + 0.38 * Math.sqrt(s) * (0.8 + 0.4 * grain); d[i] = 168 * k; d[i + 1] = 124 * k; d[i + 2] = 74 * k; d[i + 3] = s > 0.05 ? 255 : 0; hgt[y * T + x] = Math.sqrt(s); }
  return { map: dataTex(d, T, T, true), normal: normalFromHeight(hgt, T, T, 3) };
}
// plain-weave fabric (the playpen's pink floor): warp and weft threads with a slight color wobble
export function wovenTextures() {
  const T = 256, d = new Uint8Array(T * T * 4), hgt = new Float32Array(T * T), N = 32;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const u = x / T * N, v = y / T * N, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
    const warpUp = ((iu + iv) & 1) === 0, tu = Math.sin(fu * Math.PI), tv = Math.sin(fv * Math.PI);
    const hh = warpUp ? tu * (0.6 + 0.4 * tv) : tv * (0.6 + 0.4 * tu), n = pfbm(x / T, y / T, 16, 2, 81), k = 0.86 + hh * 0.14 + (n - 0.5) * 0.06, i = (y * T + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = cl(k) * 255; d[i + 3] = 255; hgt[y * T + x] = hh; }
  return { map: dataTex(d, T, T, true), normal: normalFromHeight(hgt, T, T, 1.6) };
}

// Procedural tissue textures for the Human Body world. All generated in code at load (original, no downloads).
// Each generator fills RGBA (albedo + alpha = "thickness" or opacity) and a height field that becomes a normal map.

let SEED = 1;
const rnd = () => { SEED = (SEED * 16807) % 2147483647; return (SEED - 1) / 2147483646; };
export const seed = s => { SEED = Math.max(1, Math.floor(s) % 2147483646); };
export const rand = rnd;

// tileable value noise on a period p (integer lattice)
function hash2(x, y, s) { let h = x * 374761393 + y * 668265263 + s * 982451653; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function tnoise(x, y, p, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const m = v => ((v % p) + p) % p;
  const a = hash2(m(xi), m(yi), s), b = hash2(m(xi + 1), m(yi), s), c = hash2(m(xi), m(yi + 1), s), d = hash2(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function tfbm(x, y, p, oct = 4, s = 0) { let a = 0.5, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * tnoise(x, y, p, s + i * 17); n += a; x *= 2; y *= 2; p *= 2; a *= 0.5; } return sum / n; }

// tileable anisotropic voronoi: grid gx*gy sites in [0,1)^2. returns {f1,f2,id,dx,dy} (dx,dy = offset to nearest site, in texels of unit space)
function makeSites(gx, gy, jit) {
  const s = [];
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) s.push([(i + 0.5 + (rnd() - 0.5) * jit) / gx, (j + 0.5 + (rnd() - 0.5) * jit) / gy, rnd()]);
  return s;
}
const VO = { f1: 0, f2: 0, id: 0, dx: 0, dy: 0 };
function voronoi(x, y, sites, gx, gy, ax, ay) {
  const ci = Math.floor(x * gx), cj = Math.floor(y * gy);
  let f1 = 1e9, f2 = 1e9, id = 0, bx = 0, by = 0;
  for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
    let i = ci + di, j = cj + dj;
    const ox = Math.floor(i / gx), oy = Math.floor(j / gy); i -= ox * gx; j -= oy * gy;
    const st = sites[j * gx + i];
    const dx = (st[0] + ox - x) * ax, dy = (st[1] + oy - y) * ay, d = Math.sqrt(dx * dx + dy * dy);
    if (d < f1) { f2 = f1; f1 = d; id = j * gx + i; bx = dx; by = dy; } else if (d < f2) f2 = d;
  }
  VO.f1 = f1; VO.f2 = f2; VO.id = id; VO.dx = bx; VO.dy = by; return VO;
}

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

function finish(THREE, size, rgba, height, nStrength, srgb = true) {
  const map = new THREE.DataTexture(rgba, size, size, THREE.RGBAFormat);
  // normal map from height (wrapping sobel)
  const nrm = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const xl = (x - 1 + size) % size, xr = (x + 1) % size, yu = (y - 1 + size) % size, yd = (y + 1) % size;
    const dx = (height[y * size + xr] - height[y * size + xl]) * nStrength, dy = (height[yd * size + x] - height[yu * size + x]) * nStrength;
    const l = Math.sqrt(dx * dx + dy * dy + 1), o = (y * size + x) * 4;
    nrm[o] = (-dx / l * 0.5 + 0.5) * 255; nrm[o + 1] = (-dy / l * 0.5 + 0.5) * 255; nrm[o + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[o + 3] = 255;
  }
  const nmap = new THREE.DataTexture(nrm, size, size, THREE.RGBAFormat);
  [map, nmap].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; });
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  return { map, nmap };
}

/* Endothelium: elongated cobblestone cells (long axis = texture x = flow direction), each with a soft nucleus bulge.
   alpha = thickness (thin cell borders let the back light glow through). */
export function endothelium(THREE, o = {}) {
  const S = o.size || 512, gx = o.gx || 3, gy = o.gy || 9;
  seed(o.seed || 7);
  const sites = makeSites(gx, gy, 0.85);
  const base = hex(o.base ?? 0xc8545a), dark = hex(o.dark ?? 0x6e1420), hi = hex(o.hi ?? 0xf0a0a0);
  const rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  const ax = 1 / gx * 0 + 1, ay = gx / gy * (o.aniso || 1.0) * 1; // metric: stretch so cells are long along x
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const wu = u + (tnoise(u * 8, v * 8, 8, 3) - 0.5) * 0.03, wv = v + (tnoise(u * 8, v * 8, 8, 9) - 0.5) * 0.03;
    const vo = voronoi(wu, wv, sites, gx, gy, 1 / gy * gy * 0.33 * 3 / 1, 1);
    const edge = vo.f2 - vo.f1;
    const groove = sm(0.0, 0.035, edge);
    const cellR = sites[vo.id][2];
    const nx = vo.dx / 0.09, ny = vo.dy / 0.045, nuc = Math.exp(-(nx * nx + ny * ny) * 2.2);
    const fine = tfbm(u * 32, v * 32, 32, 3, 5);
    const h = groove * (0.55 + 0.25 * sm(0.0, 0.12, edge)) + nuc * 0.35 + (fine - 0.5) * 0.08;
    H[y * S + x] = h;
    const t = 0.25 + 0.75 * groove;
    let r = mix(dark[0], base[0], t), g = mix(dark[1], base[1], t), b = mix(dark[2], base[2], t);
    const tint = (cellR - 0.5) * 0.12 + (fine - 0.5) * 0.12;
    r += tint; g += tint * 0.5; b += tint * 0.5;
    r = mix(r, hi[0], nuc * 0.22); g = mix(g, hi[1], nuc * 0.18); b = mix(b, hi[2], nuc * 0.25);
    const o4 = (y * S + x) * 4;
    rgba[o4] = Math.min(255, r * 255); rgba[o4 + 1] = Math.min(255, g * 255); rgba[o4 + 2] = Math.min(255, b * 255);
    rgba[o4 + 3] = Math.min(255, (0.35 + 0.65 * h) * 255);
  }
  void ax; void ay;
  return finish(THREE, S, rgba, H, o.bump || 6);
}

/* Striated heart muscle: fibre bundles along x, fine myofibrils, faint cross-striations, glistening fascia between bundles. */
export function muscle(THREE, o = {}) {
  const S = o.size || 512; seed(o.seed || 21);
  const base = hex(o.base ?? 0x9a1c26), dark = hex(o.dark ?? 0x4a060c), fas = hex(o.fascia ?? 0xe6a3a0);
  const rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  const sites = makeSites(1, 10, 0.9);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const warp = (tfbm(u * 4, v * 4, 4, 3, 2) - 0.5) * 0.16;
    const vy = ((v + warp) % 1 + 1) % 1;
    const vo = voronoi(0.5, vy, sites, 1, 10, 1, 1);
    const edge = vo.f2 - vo.f1;
    const bundle = sm(0.0, 0.06, edge);
    const fib = 0.5 + 0.5 * Math.sin((vy * 44 + tnoise(u * 16, vy * 16, 16, 4) * 3) * Math.PI);
    const stri = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 16 + tnoise(u * 8, v * 8, 8, 6) * 2);
    const n = tfbm(u * 16, v * 16, 16, 3, 8);
    const h = bundle * (0.7 + 0.1 * fib + 0.02 * stri) + (n - 0.5) * 0.14;
    H[y * S + x] = h;
    let t = 0.3 + 0.7 * bundle * (0.85 + 0.15 * fib);
    let r = mix(dark[0], base[0], t), g = mix(dark[1], base[1], t), b = mix(dark[2], base[2], t);
    const f = (1 - bundle) * 0.28; r = mix(r, fas[0], f); g = mix(g, fas[1], f); b = mix(b, fas[2], f);
    const tint = (n - 0.5) * 0.15 + (sites[vo.id][2] - 0.5) * 0.1; r += tint; g += tint * 0.4; b += tint * 0.4;
    const o4 = (y * S + x) * 4;
    rgba[o4] = Math.max(0, Math.min(255, r * 255)); rgba[o4 + 1] = Math.max(0, Math.min(255, g * 255)); rgba[o4 + 2] = Math.max(0, Math.min(255, b * 255));
    rgba[o4 + 3] = Math.min(255, (0.4 + 0.6 * h) * 255);
  }
  return finish(THREE, S, rgba, H, o.bump || 7);
}

/* Trabecular bone: ivory with lamellae, pits (lacunae) and a pink marrow blush in crevices. */
export function bone(THREE, o = {}) {
  const S = o.size || 512; seed(o.seed || 33);
  const sites = makeSites(12, 12, 0.9);
  const rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  const iv = hex(0xf1e3c6), cr = hex(0xd9b48c), pk = hex(0xc0525a);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const n = tfbm(u * 8, v * 8, 8, 4, 1);
    const lam = 0.5 + 0.5 * Math.sin((v * 26 + n * 4) * Math.PI * 2);
    const vo = voronoi(u, v, sites, 12, 12, 1, 1);
    const pit = (sites[vo.id][2] > 0.35 ? 1 : 0) * (1 - sm(0.004, 0.012, vo.f1 * (0.7 + sites[vo.id][2] * 0.6)));
    const h = 0.6 + (n - 0.5) * 0.5 + lam * 0.05 - pit * 0.45;
    H[y * S + x] = h;
    let r = mix(cr[0], iv[0], sm(0.25, 0.75, n)), g = mix(cr[1], iv[1], sm(0.25, 0.75, n)), b = mix(cr[2], iv[2], sm(0.25, 0.75, n));
    const p = Math.max(pit * 0.8, sm(0.42, 0.25, n) * 0.5); r = mix(r, pk[0], p); g = mix(g, pk[1], p); b = mix(b, pk[2], p);
    const o4 = (y * S + x) * 4; rgba[o4] = r * 255; rgba[o4 + 1] = g * 255; rgba[o4 + 2] = b * 255; rgba[o4 + 3] = Math.min(255, (0.3 + 0.7 * h) * 255);
  }
  return finish(THREE, S, rgba, H, o.bump || 5);
}

/* Marrow / fat: big soft fat-cell cobbles (cream) packed in red marrow. */
export function marrow(THREE, o = {}) {
  const S = o.size || 512; seed(o.seed || 44);
  const sites = makeSites(13, 13, 0.9);
  const rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  const fat = hex(0xb8704c), red = hex(0x8c1626), dk = hex(0x3d050b);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const vo = voronoi(u, v, sites, 13, 13, 1, 1);
    const n = tfbm(u * 16, v * 16, 16, 3, 3);
    const isFat = sites[vo.id][2] > 0.62 && vo.f1 < 0.03 + 0.02 * sites[vo.id][2];
    const dome = isFat ? Math.sqrt(Math.max(0, 1 - Math.pow(vo.f1 / (0.03 + 0.02 * sites[vo.id][2]), 2))) : 0;
    const h = isFat ? 0.3 + dome * 0.7 : 0.2 + n * 0.35;
    H[y * S + x] = h;
    let c = isFat ? fat : red; const k = isFat ? 0.25 + 0.6 * dome : 0.35 + n * 0.7;
    const r = mix(dk[0], c[0], k), g = mix(dk[1], c[1], k), b = mix(dk[2], c[2], k);
    const o4 = (y * S + x) * 4; rgba[o4] = Math.min(255, r * 255); rgba[o4 + 1] = Math.min(255, g * 255); rgba[o4 + 2] = Math.min(255, b * 255); rgba[o4 + 3] = isFat ? 120 : 220;
  }
  return finish(THREE, S, rgba, H, o.bump || 5);
}

/* Capillary net (for alveoli and fenestrated walls). rgb = colour, alpha = opacity: dense red capillary lines, thin membrane between. */
export function capNet(THREE, o = {}) {
  const S = o.size || 512; seed(o.seed || 55);
  const g = o.grid || 9; const sites = makeSites(g, g, 0.9);
  const rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  const cap = hex(o.cap ?? 0xc0182c), mem = hex(o.mem ?? 0xf6c0c4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const wu = u + (tnoise(u * 6, v * 6, 6, 2) - 0.5) * 0.05, wv = v + (tnoise(u * 6, v * 6, 6, 5) - 0.5) * 0.05;
    const vo = voronoi(((wu % 1) + 1) % 1, ((wv % 1) + 1) % 1, sites, g, g, 1, 1);
    const line = 1 - sm(0.006, o.width || 0.03, vo.f2 - vo.f1);
    const n = tfbm(u * 16, v * 16, 16, 3, 7);
    H[y * S + x] = line * 0.8 + n * 0.1;
    const r = mix(mem[0], cap[0], line), gg = mix(mem[1], cap[1], line), b = mix(mem[2], cap[2], line);
    const o4 = (y * S + x) * 4; rgba[o4] = r * 255; rgba[o4 + 1] = gg * 255; rgba[o4 + 2] = b * 255;
    rgba[o4 + 3] = Math.min(255, (o.holes ? (line > 0.02 || n > 0.38 ? 1 : 0) * (0.25 + 0.75 * line) : (o.memA ?? 0.12) + (1 - (o.memA ?? 0.12)) * line) * 255);
  }
  return finish(THREE, S, rgba, H, o.bump || 4);
}

/* Soft fluid ripple (single channel in r), 256 tileable: blurred light filaments, never hard polygons. */
export function caustic(THREE) {
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const wx = u + (tfbm(u * 3, v * 3, 3, 3, 4) - 0.5) * 0.35, wy = v + (tfbm(u * 3, v * 3, 3, 3, 9) - 0.5) * 0.35;
    const n = tfbm(((wx % 1) + 1) % 1 * 4, ((wy % 1) + 1) % 1 * 4, 4, 2, 21);
    const c = Math.pow(Math.max(0, 1 - Math.abs(n - 0.5) * 5.5), 2.0) * (0.55 + 0.45 * tfbm(u * 2, v * 2, 2, 2, 33));
    const o4 = (y * S + x) * 4; d[o4] = d[o4 + 1] = d[o4 + 2] = Math.min(255, c * 255); d[o4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/* Close-up detail (256, tileable): fine fibres along u plus a soft grain. rg = normal xy, b = light/dark. Mipmaps fade it out with distance. */
export function detail(THREE) {
  const S = 256, H = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S;
    H[y * S + x] = 0.55 * (0.6 * tfbm(u * 8, v * 8, 8, 3, 5) + 0.4 * tnoise(u * 32, v * 32, 32, 9)) + 0.45 * fib(u, v); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const xl = (x - 1 + S) % S, xr = (x + 1) % S, yu = (y - 1 + S) % S, yd = (y + 1) % S;
    const dx = (H[y * S + xr] - H[y * S + xl]) * 3, dy = (H[yd * S + x] - H[yu * S + x]) * 3, l = Math.sqrt(dx * dx + dy * dy + 1), o = (y * S + x) * 4;
    d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (-dy / l * 0.5 + 0.5) * 255; d[o + 2] = Math.min(255, Math.max(0, H[y * S + x] * 255)); d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// fibres: value noise stretched along u (period 4 along, 48 across), two octaves
function fib(u, v) {
  const n = (fx, fy, s) => { const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const h = (a, b) => hash2(((a % fx) + fx) % fx, ((b % fy) + fy) % fy, s); return h(xi, yi) * (1 - sx) * (1 - sy) + h(xi + 1, yi) * sx * (1 - sy) + h(xi, yi + 1) * (1 - sx) * sy + h(xi + 1, yi + 1) * sx * sy; };
  return 0.6 * n(4, 48, 61) + 0.4 * n(8, 96, 67);
}

/* Baked tissue textures (tools-body/bake_tex.mjs -> assets/body). <name>_a = albedo + thickness, <name>_n = normal.xy + roughness + cavity (packed). */
export async function loadBaked(THREE, name, o = {}) {
  const url = n => new URL('../../../assets/body/' + n + '.png', import.meta.url).href;
  const ld = new THREE.TextureLoader();
  const [map, nmap] = await Promise.all([ld.loadAsync(url(name + '_a')), ld.loadAsync(url(name + '_n'))]);
  [map, nmap].forEach(t => { t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = o.clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = o.aniso || 4; t.needsUpdate = true; });
  map.colorSpace = THREE.SRGBColorSpace; nmap.colorSpace = THREE.NoColorSpace; nmap.userData.pack = true;
  return { map, nmap };
}

/* soft round sprite for motes / glows */
export function softDot(THREE) {
  const S = 64, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x + 0.5) / S * 2 - 1, dy = (y + 0.5) / S * 2 - 1, r = Math.sqrt(dx * dx + dy * dy);
    const a = Math.pow(Math.max(0, 1 - r), 2.2); const o = (y * S + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = a * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/* Liver sieve wall: sinusoid endothelium with fenestrae grouped in "sieve plates", plus a few larger gaps. alpha = 0 in a hole (cut out), else thickness.
   Licence: real fenestrae are about 0.1 micrometre wide, far smaller than a red cell; they are drawn larger here so they can be seen. */
export function sieve(THREE, o = {}) {
  const S = o.size || 512; seed(o.seed || 91);
  const g = 4, sites = makeSites(g, g, 0.9), N = 26;
  const base = hex(o.base ?? 0xdc9a80), dark = hex(o.dark ?? 0x7a3222), rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const vo = voronoi(u, v, sites, g, g, 1, 1), edge = vo.f2 - vo.f1, plate = sites[vo.id][2];
    const fu = u * N + (tnoise(u * 6, v * 6, 6, 41) - 0.5) * 0.9, fv = v * N + (tnoise(u * 6, v * 6, 6, 47) - 0.5) * 0.9, row = Math.floor(fv), cu = fu + 0.5 * (row & 1), col = Math.floor(cu);
    // every hole has its own size and sits a little off the grid, so the sieve looks grown, not drilled
    const hr = hash2(((col % N) + N) % N, ((row % N) + N) % N, 5), hx = (hash2(((col % N) + N) % N, ((row % N) + N) % N, 6) - 0.5) * 0.22, hy = (hash2(((col % N) + N) % N, ((row % N) + N) % N, 7) - 0.5) * 0.22;
    const du = cu - col - 0.5 - hx, dv2 = fv - row - 0.5 - hy, d = Math.sqrt(du * du + dv2 * dv2) * (0.33 / (0.17 + 0.16 * hr));
    const inPlate = sm(0.03, 0.07, edge) * (plate > 0.16 ? 1 : 0);
    const hole = (1 - sm(0.25, 0.33, d)) * inPlate;
    const gap = sm(0.70, 0.76, tfbm(u * 5, v * 5, 5, 2, 31));
    const open = Math.max(hole, gap), fine = tfbm(u * 32, v * 32, 32, 3, 5);
    const rim = sm(0.25, 0.36, d) * (1 - sm(0.36, 0.5, d)) * inPlate;
    H[y * S + x] = (1 - open) * 0.5 + rim * 0.35 + (1 - sm(0, 0.05, edge)) * 0.25 + (fine - 0.5) * 0.12;
    const t = Math.min(1, 0.35 + 0.65 * (1 - open) - 0.25 * rim + (fine - 0.5) * 0.2);
    const o4 = (y * S + x) * 4;
    rgba[o4] = mix(dark[0], base[0], t) * 255; rgba[o4 + 1] = mix(dark[1], base[1], t) * 255; rgba[o4 + 2] = mix(dark[2], base[2], t) * 255;
    rgba[o4 + 3] = (1 - open) * (0.5 + 0.2 * fine) * 255;
  }
  return finish(THREE, S, rgba, H, o.bump || 5);
}

/* Podocyte coat of a glomerular capillary: a few thick primary processes running along the loop, and hundreds of fine foot processes wrapping around it,
   with hair-thin dark filtration slits between the feet. */
export function podo(THREE, o = {}) {
  const S = o.size || 512, rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  const cream = hex(o.cream ?? 0xf0d8bc), slit = hex(o.slit ?? 0xcf9478), TAU = 6.2831853;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, n = tfbm(u * 8, v * 8, 8, 3, 13);
    const rv = v * 3 + 0.16 * Math.sin(TAU * u * 2) + 0.1 * Math.sin(TAU * u * 5 + 1.7) + (n - 0.5) * 0.25, rf = rv - Math.floor(rv) - 0.5;
    const ridge = Math.exp(-(rf / 0.12) * (rf / 0.12));
    const side = rf > 0 ? 0.5 : 0;   // feet from neighbouring ridges interlock: shift the stripes by half a step on each side
    const st = 0.5 + 0.5 * Math.sin(TAU * (u * 58 + side + 0.5 * Math.sin(TAU * v * 3) + 0.35 * Math.sin(TAU * (u * 3 + v * 2))));
    const feet = sm(0.06, 0.34, st), cov = Math.max(ridge, feet);
    H[y * S + x] = Math.max(ridge * 1.0, feet * 0.5) + (n - 0.5) * 0.1;
    const o4 = (y * S + x) * 4, t = Math.min(1, cov) * (0.9 + 0.2 * n);
    rgba[o4] = Math.min(255, mix(slit[0], cream[0], t) * 255); rgba[o4 + 1] = Math.min(255, mix(slit[1], cream[1], t) * 255); rgba[o4 + 2] = Math.min(255, mix(slit[2], cream[2], t) * 255);
    rgba[o4 + 3] = (0.25 + 0.55 * Math.min(1, cov)) * 255;
  }
  return finish(THREE, S, rgba, H, o.bump || 5);
}

/* Skeletal muscle fibre: cross-stripes (sarcomeres: light and dark bands with a thin dark line in each light band) over fine lengthwise fibrils. u runs along the fibre. */
export function striated(THREE, o = {}) {
  const S = o.size || 256, rgba = new Uint8Array(S * S * 4), H = new Float32Array(S * S);
  const lite = hex(o.lite ?? 0xe88a7c), dark = hex(o.dark ?? 0x8a1c22), TAU = 6.2831853, NB = 16;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, f = fib(u, v), ph = u * NB + 0.05 * Math.sin(TAU * v * 4) + 0.03 * Math.sin(TAU * v * 11 + 2), fr = ph - Math.floor(ph);
    const band = 0.5 + 0.5 * Math.cos(TAU * fr), z = Math.exp(-Math.pow((fr - 0.0 > 0.5 ? fr - 1 : fr) / 0.05, 2));
    const t = Math.min(1, Math.max(0, 0.15 + 0.7 * band - 0.45 * z + (f - 0.5) * 0.35));
    H[y * S + x] = band * 0.35 + f * 0.55 - z * 0.2;
    const o4 = (y * S + x) * 4;
    rgba[o4] = mix(dark[0], lite[0], t) * 255; rgba[o4 + 1] = mix(dark[1], lite[1], t) * 255; rgba[o4 + 2] = mix(dark[2], lite[2], t) * 255; rgba[o4 + 3] = 190;
  }
  return finish(THREE, S, rgba, H, o.bump || 4);
}

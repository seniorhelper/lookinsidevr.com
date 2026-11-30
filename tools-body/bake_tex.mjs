// Offline texture bake for the Human Body world (original, procedural; no downloads, no dependencies).
// usage: node tools-body/bake_tex.mjs            -> writes assets/body/*.png
// Each surface gets two PNGs:
//   <name>_a.png  rgb = albedo (sRGB, light ambient occlusion baked in), a = thickness (thin = lets back light through)
//   <name>_n.png  rg = tangent-space normal xy, b = roughness, a = cavity (specular occlusion)   (linear data)
// u (texture x) runs along the vessel / fibre, v (texture y) runs around it.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'body');
mkdirSync(OUT, { recursive: true });

function png(file, w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const o = y * (w * 4 + 1); raw[o] = 1;   // filter: Sub
    for (let x = 0; x < w * 4; x++) raw[o + 1 + x] = (rgba[y * w * 4 + x] - (x >= 4 ? rgba[y * w * 4 + x - 4] : 0)) & 255;
  }
  const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  const buf = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  writeFileSync(file, buf); return buf.length;
}

/* ---------- tileable noise ---------- */
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 11, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const md = (v, p) => ((v % p) + p) % p;
function tn(x, y, px, py, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash(md(xi, px), md(yi, py), s), b = hash(md(xi + 1, px), md(yi, py), s), c = hash(md(xi, px), md(yi + 1, py), s), d = hash(md(xi + 1, px), md(yi + 1, py), s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(u, v, fx, fy, oct = 4, s = 0) { let a = 0.5, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * tn(u * fx, v * fy, fx, fy, s + i * 17); n += a; fx *= 2; fy *= 2; a *= 0.5; } return sum / n; }
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const cl = x => Math.min(1, Math.max(0, x));

/* tileable voronoi on a jittered gx*gy grid (alternate rows staggered so cells look spindle-shaped along u) */
function sites(gx, gy, jit, seed, stagger = 0.5) {
  const s = []; let k = 0;
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++, k++) s.push([(i + 0.5 + (j % 2) * stagger + (hash(i, j, seed) - 0.5) * jit) / gx, (j + 0.5 + (hash(i, j, seed + 5) - 0.5) * jit) / gy, hash(i, j, seed + 9)]);
  return s;
}
const VO = { f1: 0, f2: 0, id: 0, dx: 0, dy: 0 };
function voro(u, v, st, gx, gy, ax, ay) {
  const ci = Math.floor(u * gx), cj = Math.floor(v * gy); let f1 = 1e9, f2 = 1e9, id = 0, bx = 0, by = 0;
  for (let dj = -2; dj <= 2; dj++) for (let di = -3; di <= 3; di++) {
    let i = ci + di, j = cj + dj; const ox = Math.floor(i / gx), oy = Math.floor(j / gy); i -= ox * gx; j -= oy * gy;
    const s = st[j * gx + i], dx = (s[0] + ox - u) * ax, dy = (s[1] + oy - v) * ay, d = Math.sqrt(dx * dx + dy * dy);
    if (d < f1) { f2 = f1; f1 = d; id = j * gx + i; bx = dx; by = dy; } else if (d < f2) f2 = d;
  }
  VO.f1 = f1; VO.f2 = f2; VO.id = id; VO.dx = bx; VO.dy = by; return VO;
}

/* run a per-texel function, then derive the normal from the height field and write both PNGs */
function bake(name, S, nStrength, fn, wrapV = true) {
  const t0 = Date.now();
  const A = new Uint8Array(S * S * 4), N = new Uint8Array(S * S * 4), H = new Float32Array(S * S), Rg = new Float32Array(S * S), Cv = new Float32Array(S * S);
  const o = { rgb: [0, 0, 0], thick: 1, h: 0, rough: 0.4, cav: 1 };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    fn((x + 0.5) / S, (y + 0.5) / S, o);
    const k = y * S + x, q = k * 4;
    A[q] = cl(o.rgb[0]) * 255; A[q + 1] = cl(o.rgb[1]) * 255; A[q + 2] = cl(o.rgb[2]) * 255; A[q + 3] = Math.max(8, cl(o.thick) * 255);
    H[k] = o.h; Rg[k] = o.rough; Cv[k] = o.cav;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const xl = (x - 1 + S) % S, xr = (x + 1) % S, yu = wrapV ? (y - 1 + S) % S : Math.max(0, y - 1), yd = wrapV ? (y + 1) % S : Math.min(S - 1, y + 1);
    const dx = (H[y * S + xr] - H[y * S + xl]) * nStrength * S / 512, dy = (H[yd * S + x] - H[yu * S + x]) * nStrength * S / 512;
    const l = Math.sqrt(dx * dx + dy * dy + 1), q = (y * S + x) * 4;
    // steep texels get a little rougher (keeps wet highlights from sparkling)
    const steep = 1 - 1 / l;
    N[q] = (-dx / l * 0.5 + 0.5) * 255; N[q + 1] = (-dy / l * 0.5 + 0.5) * 255; N[q + 2] = cl(Rg[y * S + x] + steep * 0.5) * 255; N[q + 3] = Math.max(8, cl(Cv[y * S + x]) * 255);
  }
  const a = png(resolve(OUT, name + '_a.png'), S, S, A), n = png(resolve(OUT, name + '_n.png'), S, S, N);
  console.log(name, S, 'px', Math.round(a / 1024), 'KB +', Math.round(n / 1024), 'KB', Date.now() - t0, 'ms');
}

/* ===== 1. vessel lining (artery intima; veins reuse it with a tint): pale and wet. Long spindle-shaped endothelial cells lie along the flow;
   each is a low soft bulge over its nucleus, and the borders are only shallow valleys (no drawn lines) ===== */
{
  const gx = 2, gy = 9, st = sites(gx, gy, 0.85, 3);
  const pale = [0.93, 0.75, 0.68], mid = [0.84, 0.53, 0.49], deep = [0.56, 0.20, 0.21];
  bake('lining', 512, 2.2, (u, v, o) => {
    const wu = u + (fbm(u, v, 5, 5, 2, 1) - 0.5) * 0.08, wv = v + (fbm(u, v, 4, 8, 2, 2) - 0.5) * 0.035;
    const vo = voro(md(wu, 1), md(wv, 1), st, gx, gy, 0.5, 1.6);
    const edge = vo.f2 - vo.f1, soft = 1 - sm(0.0, 0.07, edge);
    const nuc = Math.exp(-((vo.dx / 0.06) ** 2 + (vo.dy / 0.045) ** 2));
    const mott = fbm(u, v, 3, 3, 4, 7), streak = fbm(u, v, 2, 36, 3, 9), fold = fbm(u, v, 1, 7, 2, 12), micro = fbm(u, v, 40, 80, 2, 20);
    let c = mix3(mid, pale, sm(0.28, 0.72, mott * 0.65 + streak * 0.35));
    c = mix3(c, deep, 0.2 * soft * soft + 0.3 * sm(0.55, 0.28, fold));
    c = mix3(c, [0.97, 0.85, 0.8], nuc * 0.18);
    const t = (st[vo.id][2] - 0.5) * 0.04 + (micro - 0.5) * 0.03; c[0] += t; c[1] += t * 0.6; c[2] += t * 0.6;
    o.rgb = c; o.h = 0.5 + nuc * 0.16 - soft * soft * 0.14 + (fold - 0.5) * 0.8 + (streak - 0.5) * 0.16 + (micro - 0.5) * 0.015;
    o.rough = 0.3 + 0.24 * sm(0.4, 0.7, fbm(u, v, 5, 5, 3, 30)) - 0.06 * soft; o.cav = 1 - 0.25 * soft * soft - 0.35 * sm(0.5, 0.25, fold);
    o.thick = 0.78 - 0.35 * soft + 0.15 * nuc;
  });
}

/* ===== 2. capillary wall (1 tile = 6 m along, once around): one layer of thin flat cells. A fine wavy seam where two cells meet,
   a nucleus that bulges into the lumen, and soft shapes of the tissue outside showing through the thin parts ===== */
{
  const gx = 2, gy = 2, st = sites(gx, gy, 0.75, 41);
  const pale = [0.97, 0.82, 0.77], rose = [0.86, 0.52, 0.5], seam = [0.60, 0.26, 0.3], nucC = [0.74, 0.47, 0.6];
  bake('cap', 1024, 2.6, (u, v, o) => {
    const wu = u + (fbm(u, v, 6, 6, 3, 1) - 0.5) * 0.07 + (fbm(u, v, 24, 24, 2, 3) - 0.5) * 0.012, wv = v + (fbm(u, v, 6, 6, 3, 2) - 0.5) * 0.1 + (fbm(u, v, 24, 24, 2, 4) - 0.5) * 0.016;
    const vo = voro(md(wu, 1), md(wv, 1), st, gx, gy, 1, 0.7);
    const edge = vo.f2 - vo.f1, ln = 1 - sm(0.0015, 0.006, edge), halo = 1 - sm(0.0, 0.035, edge);
    const mx = vo.dx * 6, my = vo.dy / 0.7 * 5;                                   // metres from the cell centre
    const nuc = Math.exp(-((mx / 0.5) ** 2 + (my / 0.3) ** 2)), nucE = sm(0.3, 0.75, nuc);
    const behind = fbm(u, v, 2, 2, 3, 5), fib = fbm(u, v, 2, 26, 3, 8), gran = fbm(u, v, 56, 48, 2, 3), pits = fbm(u, v, 110, 96, 2, 13);
    const shade = behind * 0.6 + fib * 0.4;
    let c = mix3(rose, pale, sm(0.3, 0.72, shade));
    c = mix3(c, [1, 0.92, 0.88], halo * 0.22 * (1 - ln)); c = mix3(c, seam, ln * 0.7); c = mix3(c, nucC, nucE * 0.55 * (0.8 + 0.4 * gran));
    const t = (gran - 0.5) * 0.05 + (pits - 0.5) * 0.03; c[0] += t; c[1] += t * 0.8; c[2] += t * 0.8;
    o.rgb = c; o.h = 0.4 + nuc * 0.55 + ln * 0.07 + halo * 0.04 + (behind - 0.5) * 0.18 + (gran - 0.5) * 0.03 + (pits - 0.5) * 0.012;
    o.rough = 0.25 + 0.14 * nucE + 0.1 * sm(0.5, 0.8, behind) + 0.05 * gran; o.cav = 1 - 0.3 * ln;
    o.thick = cl(0.14 + 0.72 * nucE + 0.3 * ln + 0.22 * sm(0.55, 0.25, shade));
  });
}

/* ===== 3. heart wall: trabeculae carneae, a woven mesh of rounded muscle bundles under glistening endocardium, deep dark pits between ===== */
const FAM = [[1, 5, 1.0], [3, -4, 0.86], [4, 3, 0.72]];   // integer wave vectors (tileable) and height of each bundle family
function trab(u, v, out) {
  const w1 = fbm(u, v, 3, 3, 3, 1) - 0.5, w2 = fbm(u, v, 3, 3, 3, 2) - 0.5, w3 = fbm(u, v, 6, 6, 2, 3) - 0.5;
  let h = 0, sum = 0, best = 0, bi = 0;
  for (let k = 0; k < 3; k++) {
    const [a, b, amp] = FAM[k], ph = a * u + b * v + (k === 0 ? w1 : k === 1 ? w2 : w1 - w2) * 1.5 + w3 * 0.35;
    const band = 0.5 + 0.5 * Math.cos(6.2831853 * ph);
    const girth = 0.45 + 0.75 * fbm(u, v, 4, 4, 2, 40 + k * 7);            // bundles swell, thin out and dive under each other
    const r = Math.pow(band, 1.5 / Math.max(0.3, girth)) * amp * cl(girth + 0.15);
    if (r > best) { best = r; bi = k; }
    h = Math.max(h, r); sum += r;
  }
  out.h = cl(h * 0.86 + sum * 0.07); out.fam = bi; return out;
}
{
  const top = [0.87, 0.58, 0.52], flank = [0.63, 0.27, 0.27], pit = [0.17, 0.025, 0.04], sheen = [0.96, 0.80, 0.72];
  const T = { h: 0, fam: 0 };
  bake('heart', 1024, 3.4, (u, v, o) => {
    trab(u, v, T); const h = T.h, [a, b] = FAM[T.fam];
    // fine fibres run along whichever bundle is on top here
    const fib = tn((a * u + b * v) * 26, (-b * u + a * v) * 1.5, 26, 3, 60 + T.fam) * 0.6 + tn((a * u + b * v) * 60, (-b * u + a * v) * 3, 60, 3, 70 + T.fam) * 0.4;
    const blot = fbm(u, v, 4, 4, 4, 90), film = sm(0.45, 0.8, fbm(u, v, 5, 5, 3, 95)) * sm(0.55, 0.9, h);
    let c = h < 0.42 ? mix3(pit, flank, sm(0.02, 0.42, h)) : mix3(flank, top, sm(0.42, 0.88, h));
    c = mix3(c, sheen, film * 0.4);
    const t = (fib - 0.5) * 0.16 * sm(0.3, 0.7, h) + (blot - 0.5) * 0.14; c[0] += t; c[1] += t * 0.75; c[2] += t * 0.7;
    c[2] += 0.04 * sm(0.6, 0.3, blot) * h;   // faint violet blush in places
    o.rgb = c; o.h = h + (fib - 0.5) * 0.035 * sm(0.3, 0.7, h);
    o.rough = mix(0.62, 0.25, sm(0.2, 0.8, h)) + 0.12 * sm(0.5, 0.75, blot) - 0.07 * film; o.cav = 0.12 + 0.88 * sm(0.03, 0.55, h);
    o.thick = 0.55 + 0.45 * h;
  });
}

/* ===== 4. muscle strand (papillary muscles, free trabeculae, moderator band): fascicles and fibres along u ===== */
{
  const top = [0.88, 0.60, 0.54], flank = [0.76, 0.42, 0.40], dark = [0.58, 0.24, 0.25];
  bake('muscle', 512, 3.2, (u, v, o) => {
    const w = (fbm(u, v, 2, 3, 3, 1) - 0.5) * 1.6, band = 0.5 + 0.5 * Math.cos(6.2831853 * (v * 4 + w + u));
    const fas = Math.pow(band, 0.45) * (0.75 + 0.25 * fbm(u, v, 3, 6, 2, 14)), fib = tn(u * 3, v * 64, 3, 64, 5) * 0.55 + tn(u * 6, v * 128, 6, 128, 6) * 0.45, blot = fbm(u, v, 3, 3, 3, 9);
    let c = fas < 0.35 ? mix3(dark, flank, sm(0, 0.35, fas)) : mix3(flank, top, sm(0.35, 0.95, fas));
    const t = (fib - 0.5) * 0.2 + (blot - 0.5) * 0.12; c[0] += t; c[1] += t * 0.75; c[2] += t * 0.7;
    c = mix3(c, [0.97, 0.84, 0.76], 0.25 * sm(0.6, 0.85, blot) * fas);
    o.rgb = c; o.h = fas * 0.4 + (fib - 0.5) * 0.08;
    o.rough = mix(0.5, 0.28, fas) + 0.1 * sm(0.5, 0.8, blot); o.cav = 0.6 + 0.4 * sm(0, 0.5, fas); o.thick = 0.5 + 0.4 * fas;
  });
}

/* ===== 5. valve leaflet: thin pale collagen sheet. v = 0 at the hinge, 1 at the free edge. Clear zone glows when back-lit; white rough zone and edge ===== */
{
  const cream = [0.95, 0.85, 0.77], blush = [0.90, 0.60, 0.56], white = [1.0, 0.97, 0.92];
  bake('leaflet', 512, 2.4, (u, v, o) => {
    const rad = tn(u * 40, v * 3, 40, 4, 3) * 0.6 + tn(u * 90, v * 5, 90, 8, 4) * 0.4;          // collagen bundles fanning hinge -> edge
    const arc = tn(u * 4, v * 34, 4, 64, 7), cord = Math.pow(cl(1 - Math.abs(tn(u * 9, v * 2, 9, 4, 11) - 0.5) * 7), 2);   // a few thicker strands (where chordae spread into the leaflet)
    const nod = fbm(u, v, 22, 22, 3, 15), blot = fbm(u, v, 3, 3, 3, 19);
    const hinge = sm(0.28, 0.02, v), roughZ = sm(0.7, 0.86, v), edgeB = sm(0.925, 0.965, v);
    let c = mix3(cream, blush, hinge * 0.75 + 0.12 * blot);
    c = mix3(c, white, cl(0.32 * sm(0.5, 0.8, rad) + 0.3 * cord * sm(0.4, 0.8, v) + roughZ * (0.35 + 0.3 * nod)));
    c = mix3(c, white, edgeB);
    o.rgb = c; o.h = rad * 0.35 + arc * 0.08 + cord * 0.3 * sm(0.4, 0.8, v) + roughZ * nod * 0.5 + edgeB * 0.5;
    o.rough = 0.28 + 0.2 * roughZ + 0.1 * hinge; o.cav = 1;
    o.thick = cl(mix(0.2, 0.7, hinge) + 0.3 * sm(0.5, 0.85, rad) * (1 - roughZ) + 0.3 * cord * sm(0.4, 0.8, v) + 0.4 * roughZ + 0.3 * edgeB);
  }, false);
}

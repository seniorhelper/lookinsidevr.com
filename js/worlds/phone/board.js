// The logic board "city": solder mask, traces, vias, silkscreen, parts at true relative size, chips, shield cans.
import * as THREE from 'three';
import { rng, noise2, lin, GB, rbox, addGeo, vmat, boardPatch, wpPatch, BOARD_U, canvas, ctex, weaveCanvas, brushedCanvas, speckleCanvas, polyFill, rectFill, boxBlur, peelNormalCanvas, VNOISE } from './lib.js';
import { BOARD, PKG, PMIC, MEM, FRAME } from './layout.js';

const TW = 2048, TH = Math.round(2048 * (BOARD.z1 - BOARD.z0) / (BOARD.x1 - BOARD.x0));
const BW = BOARD.x1 - BOARD.x0, BD = BOARD.z1 - BOARD.z0;
const tx = x => (x - BOARD.x0) / BW * TW, tz = z => (z - BOARD.z0) / BD * TH, ts = m => m / BW * TW;

const LABELS = ['R12', 'C47', 'U3', 'L5', 'R230', 'C103', 'Q2', 'D1', 'TP4', 'J2', 'FB1', 'Y1', 'C9', 'R8', 'C88', 'U12',
  'L21', 'R47', 'C210', 'U7', 'TP11', 'C5', 'R101', 'L2', 'C33', 'R6', 'U1', 'C140', 'R19', 'SH1', 'J7', 'C61',
  '103', '472', 'R47', '2R2', '1R0', '4R7', '220', '101', '330', '0R0', 'R10', '4R7', '1R5', '68', '100', '222',
  '+', '1', 'GND', 'VBAT', 'ANT', 'C77', 'R3', 'U9', '107', '226', '476', 'TP2', 'D3', 'C19', 'C2', ''];
export const CELL_SOLID = 63;
function labelAtlas() {
  const [c, x] = canvas(2048, 1024); x.clearRect(0, 0, 2048, 1024);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  LABELS.forEach((s, i) => {
    const cx = (i % 8) * 256 + 128, cy = Math.floor(i / 8) * 128 + 66;
    let fs = 92; x.font = `700 ${fs}px Arial, Helvetica, sans-serif`; while (x.measureText(s).width > 236 && fs > 30) { fs -= 4; x.font = `700 ${fs}px Arial, Helvetica, sans-serif`; }
    x.fillText(s, cx, cy);
  });
  x.fillRect(7 * 256 + 8, 7 * 128 + 8, 240, 112);   // solid cell for silk outlines
  const t = ctex(c, { wrap: false }); t.anisotropy = 8; return t;
}

export function buildBoard(ctx, E) {
  const { THREE: T, scene, curve, L } = ctx; const R = rng(20261130); const N2 = noise2(5);
  const out = { meshes: [], glints: [], parts: [] };
  const add = (m, name) => { m.name = name; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); out.meshes.push(m); return m; };

  /* ---------- route samples (keep parts out of the way) ---------- */
  const NS = Math.round(L / 0.7), PX = new Float32Array(NS), PY = new Float32Array(NS), PZ = new Float32Array(NS); const tmp = new T.Vector3();
  const cell = 6, gw = Math.ceil(BW / cell) + 2, gd = Math.ceil(BD / cell) + 2; const grid = new Map();
  for (let i = 0; i < NS; i++) { curve.getPointAt(i / NS, tmp); PX[i] = tmp.x; PY[i] = tmp.y; PZ[i] = tmp.z;
    if (tmp.y > -1 && tmp.y < 18) { const k = Math.floor((tmp.x - BOARD.x0) / cell) + Math.floor((tmp.z - BOARD.z0) / cell) * gw; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } }
  const stopPts = E.stopPos;
  // smallest horizontal clearance between a rectangle (centre, half sizes) and the route; returns {d, y}
  function clear(x, z, hx, hz, reach = 12) {
    let best = 1e9, by = 99; const c0 = Math.floor((x - BOARD.x0 - reach - hx) / cell), c1 = Math.floor((x - BOARD.x0 + reach + hx) / cell);
    const r0 = Math.floor((z - BOARD.z0 - reach - hz) / cell), r1 = Math.floor((z - BOARD.z0 + reach + hz) / cell);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const a = grid.get(c + r * gw); if (!a) continue;
      for (const i of a) { const dx = Math.max(0, Math.abs(PX[i] - x) - hx), dz = Math.max(0, Math.abs(PZ[i] - z) - hz); const d = Math.hypot(dx, dz); if (d < best) { best = d; by = PY[i]; } } }
    return { d: best, y: by };
  }
  const nearStop = (x, z, r) => stopPts.some(p => Math.hypot(p.x - x, p.z - z) < r && p.y < 12);

  /* ---------- occupancy (0.5 m) ---------- */
  const OC = 0.5, ow = Math.ceil(BW / OC), od = Math.ceil(BD / OC), occ = new Uint8Array(ow * od);
  const occTest = (x0, z0, x1, z1) => { const a = Math.floor((x0 - BOARD.x0) / OC), b = Math.ceil((x1 - BOARD.x0) / OC), c = Math.floor((z0 - BOARD.z0) / OC), d = Math.ceil((z1 - BOARD.z0) / OC);
    if (a < 0 || c < 0 || b >= ow || d >= od) return true; for (let j = c; j < d; j++) for (let i = a; i < b; i++) if (occ[j * ow + i]) return true; return false; };
  const occSet = (x0, z0, x1, z1) => { const a = Math.max(0, Math.floor((x0 - BOARD.x0) / OC)), b = Math.min(ow, Math.ceil((x1 - BOARD.x0) / OC)), c = Math.max(0, Math.floor((z0 - BOARD.z0) / OC)), d = Math.min(od, Math.ceil((z1 - BOARD.z0) / OC));
    for (let j = c; j < d; j++) for (let i = a; i < b; i++) occ[j * ow + i] = 1; };

  /* ---------- big features ---------- */
  const shadowCasters = [];   // {x0,z0,x1,z1,h0,h1,ao}
  const feat = (x0, z0, x1, z1, h0, h1, ao = 0.35, pad = 1) => { occSet(x0 - pad, z0 - pad, x1 + pad, z1 + pad); shadowCasters.push({ x0, z0, x1, z1, h0, h1, ao }); };
  const ph = PKG.s / 2; feat(PKG.x - ph, PKG.z - ph, PKG.x + ph, PKG.z + ph, PKG.stand, PKG.stand + PKG.sub + PKG.mold, 0.18, 2.5);
  const qh = PMIC.s / 2; feat(PMIC.x - qh, PMIC.z - qh, PMIC.x + qh, PMIC.z + qh, PMIC.stand, PMIC.stand + PMIC.sub + PMIC.mold, 0.2, 2);
  feat(MEM.x - MEM.sx / 2, MEM.z - MEM.sz / 2, MEM.x + MEM.sx / 2, MEM.z + MEM.sz / 2, MEM.stand, 12.5, 0.2, 2);
  // shield cans (placed where the route does not pass)
  const cans = [];
  const tryCan = (x, z, sx, sz, h) => { const c = clear(x, z, sx / 2 + 1, sz / 2 + 1, 14); if (c.d < 4.5 || occTest(x - sx / 2 - 1, z - sz / 2 - 1, x + sx / 2 + 1, z + sz / 2 + 1)) return false; cans.push({ x, z, sx, sz, h }); feat(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, 0, h, 0.3, 1.2); return true; };
  [[58, 70, 46, 34, 3.6], [-58, -52, 42, 30, 3.6], [100, 36, 26, 22, 3.3], [-40, 60, 22, 26, 3.4], [40, -62, 30, 20, 3.6], [-140, 40, 26, 40, 3.6], [-30, 110, 20, 16, 3.2], [118, -70, 18, 26, 3.4], [-130, -40, 30, 26, 3.6]]
    .forEach(c => { for (let t = 0; t < 6; t++) if (tryCan(c[0] + (R() - 0.5) * t * 6, c[1] + (R() - 0.5) * t * 6, c[2], c[3], c[4])) break; });
  // board-to-board connector (battery connector) with a flex cable
  const CON = { x: 88, z: -4, sx: 7, sz: 22, h: 2.4 }; feat(CON.x - CON.sx / 2, CON.z - CON.sz / 2, CON.x + CON.sx / 2, CON.z + CON.sz / 2, 0, CON.h + 1.0, 0.3, 1);
  // camera module (seen from above while you climb the antenna frame) and its flex connector
  const CAM = { x: 18, z: 104, s: 22, h: 10, r: 7.2 }; feat(CAM.x - CAM.s / 2, CAM.z - CAM.s / 2, CAM.x + CAM.s / 2, CAM.z + CAM.s / 2, 0, CAM.h + 2.4, 0.25, 1.2);
  const CCON = { x: 18, z: 84, sx: 12, sz: 4.5, h: 1.6 }; feat(CCON.x - 6, CCON.z - 2.3, CCON.x + 6, CCON.z + 2.3, 0, 1.6, 0.3, 0.8); occSet(CCON.x - 4, CCON.z, CCON.x + 4, CAM.z - CAM.s / 2);
  out.CAM = CAM; out.CON = CON; out.CCON = CCON;
  // crystal near the processor
  const XT = { x: 30, z: 18, sx: 6, sz: 4.8, h: 2.4 }; out.XT = XT; feat(XT.x - 3, XT.z - 2.4, XT.x + 3, XT.z + 2.4, 0, 2.4, 0.3, 0.6);

  /* ---------- small parts ---------- */
  // type: 0 resistor, 1 capacitor, 2 inductor.  size = length (m). dims are multiples of length.
  const TYPES = [
    { t: 0, L: 1.2, w: 0.5, h: 0.35, p: 10 }, { t: 0, L: 1.8, w: 0.5, h: 0.35, p: 16 }, { t: 0, L: 3.0, w: 0.5, h: 0.35, p: 9 },
    { t: 1, L: 1.8, w: 0.5, h: 0.5, p: 16 }, { t: 1, L: 3.0, w: 0.5, h: 0.5, p: 18 }, { t: 1, L: 4.8, w: 0.5, h: 0.5, p: 8 }, { t: 1, L: 6.0, w: 0.62, h: 0.62, p: 3 },
    { t: 2, L: 6.0, w: 0.8, h: 0.5, p: 3 }, { t: 2, L: 4.8, w: 0.5, h: 0.5, p: 2.5 },
    { t: 3, L: 6.0, w: 0.55, h: 0.42, p: 1.6 }, { t: 3, L: 8.4, w: 0.55, h: 0.42, p: 0.8 }];   // tantalum capacitors (laser-marked, polarity bar)
  const tsum = TYPES.reduce((a, b) => a + b.p, 0);
  const pickType = () => { let r = R() * tsum; for (const t of TYPES) { r -= t.p; if (r <= 0) return t; } return TYPES[0]; };
  const parts = out.parts;
  function place(ty, x, z, rot, strict) {
    const Lx = rot ? ty.L * ty.w : ty.L, Lz = rot ? ty.L : ty.L * ty.w, H = ty.L * ty.h;
    const x0 = x - Lx / 2 - 0.35, x1 = x + Lx / 2 + 0.35, z0 = z - Lz / 2 - 0.35, z1 = z + Lz / 2 + 0.35;
    if (x0 < BOARD.x0 + 2 || x1 > BOARD.x1 - 2 || z0 < BOARD.z0 + 2 || z1 > BOARD.z1 - 2) return false;
    if (occTest(x0, z0, x1, z1)) return false;
    const c = clear(x, z, Lx / 2, Lz / 2, 8);
    if (c.d < 0.9) return false;
    if (c.y - H < 1.0 && c.d < 2.6) return false;          // too tall to pass over: keep it beside the route
    if (nearStop(x, z, 6.5) && H > 0.5) return false;
    occSet(x0, z0, x1, z1); parts.push({ ty, x, z, rot, Lx, Lz, H, near: c.d < 10 && c.y < 8 }); shadowCasters.push({ x0: x - Lx / 2, z0: z - Lz / 2, x1: x + Lx / 2, z1: z + Lz / 2, h0: 0, h1: H, ao: 0.42 });
    return true;
  }
  // rows of decoupling capacitors around the processor and power chip (how real boards look)
  const rowAround = (cx, cz, half, gap, ty, step) => { for (let s = -half; s <= half; s += step) { place(ty, cx + s, cz - half - gap, 1); place(ty, cx + s, cz + half + gap, 1); place(ty, cx - half - gap, cz + s, 0); place(ty, cx + half + gap, cz + s, 0); } };
  rowAround(PKG.x, PKG.z, ph, 3.2, TYPES[3], 2.2); rowAround(PKG.x, PKG.z, ph, 6.0, TYPES[4], 3.4); rowAround(PKG.x, PKG.z, ph, 10.5, TYPES[0], 2.0);
  rowAround(PMIC.x, PMIC.z, qh, 3, TYPES[4], 3.0); rowAround(PMIC.x, PMIC.z, qh, 7.5, TYPES[6], 7.5);
  // power inductors near the power chip
  for (let i = 0; i < 14; i++) place(TYPES[7], PMIC.x + 22 + (i % 4) * 8.5, PMIC.z - 12 + Math.floor(i / 4) * 7.5, 0);
  // clusters along the whole route
  let tries = 0; const want = 1250;
  while (parts.length < want && tries < 30000) {
    tries++;
    const i = Math.floor(R() * NS); if (PY[i] > 12 || PY[i] < 0) continue;
    const a = R() * 6.283, rr = 2 + Math.pow(R(), 1.6) * 60; const cx = PX[i] + Math.cos(a) * rr, cz = PZ[i] + Math.sin(a) * rr;
    // a cluster: a short neat row of one type, or a loose group
    const ty = pickType(), rot = R() < 0.5 ? 1 : 0, n = 1 + Math.floor(R() * 6); const pitch = ty.L * (ty.w + 0.55);
    for (let j = 0; j < n; j++) place(ty, cx + (rot ? 0 : 0) + (rot ? j * pitch : 0), cz + (rot ? 0 : j * pitch), rot);
  }
  // sparse fill farther out so the city reaches the fog
  for (let i = 0; i < 9000 && parts.length < 1750; i++) place(pickType(), BOARD.x0 + R() * BW, BOARD.z0 + R() * BD, R() < 0.5 ? 1 : 0);

  /* ---------- part geometry (unit length along x, bottom at y=0) ---------- */
  const C_TIN = lin('#c9ccd0'), C_BLACK = lin('#141414'), C_ALU = lin('#e6e1d6'), C_CER = lin('#b89566'), C_IND = lin('#3c3c3f'), C_GOLD = lin('#f0c060'), C_TAN = lin('#c98f2c'), C_TANB = lin('#5a3410'), C_FIL = lin('#8e9298');
  const MR_TIN = [1, 0.2], MR_CER = [0, 0.42];
  const ao = (y, H, k = 0.4) => 0.45 + 0.55 * Math.min(1, Math.max(0, y / (H * k)));
  function partGeo(t, far) {
    const gb = new GB(), w = t.w, h = t.h, cap = t.t === 1 ? 0.18 : t.t === 3 ? 0.08 : 0.13;
    rbox(gb, { c: [0, h / 2, 0], s: [1, h, w], r: far ? 0 : Math.min(0.06, h * 0.18), cuts: [[-0.5 + cap, 0.5 - cap, ...(t.t === 3 ? [-0.3, -0.18] : [])], far ? [] : t.t === 0 ? [h * 0.72 - h / 2] : t.t >= 2 ? [h * 0.3 - h / 2] : [], []],
      col: (x, y) => { const yy = y + h / 2; const end = Math.abs(x) > 0.5 - cap - 0.005; let c;
        if (t.t === 3) c = (end && yy < h * 0.3) ? C_TIN : (x > -0.31 && x < -0.17 && yy > h * 0.6) ? C_TANB : C_TAN;
        else if (t.t === 2) c = (end && yy < h * 0.3) ? C_TIN : C_IND;
        else if (end) c = C_TIN; else if (t.t === 0) c = yy > h * 0.7 ? C_BLACK : C_ALU; else c = C_CER;
        const a = ao(yy, h); return [c[0] * a, c[1] * a, c[2] * a]; },
      mr: (x, y) => { const yy = y + h / 2; const end = Math.abs(x) > 0.5 - cap - 0.005; if (t.t === 3) return (end && yy < h * 0.3) ? MR_TIN : [0, 0.5]; if (t.t === 2) return (end && yy < h * 0.3) ? MR_TIN : [0, 0.78]; if (end) return MR_TIN; return t.t === 0 ? (yy > h * 0.7 ? [0, 0.5] : [0, 0.6]) : MR_CER; } });
    return gb.build();
  }
  function filletGeo() {   // concave solder meniscus: x 0..1 outward, y 0..1 up, z -0.5..0.5
    const gb = new GB(), S = 6, prof = [];
    for (let k = 0; k <= S; k++) { const t = k / S; const x = t, y = Math.pow(1 - t, 2.2); const dx = 1, dy = -2.2 * Math.pow(1 - t, 1.2); const l = Math.hypot(dx, dy); prof.push([x, y, -dy / l, dx / l]); }
    const ZS = [-0.5, -0.38, -0.2, 0, 0.2, 0.38, 0.5], n = prof.length; const base = gb.vc;
    for (const z of ZS) { const tp = 1 - Math.pow(Math.abs(z) * 2, 3) * 0.75; for (const p of prof) gb.v(p[0] * tp, p[1] * (0.35 + 0.65 * tp), z, p[2], p[3], z * 0.6, C_FIL, 0, 0, [1, 0.24]); }
    for (let zi = 0; zi < ZS.length - 1; zi++) for (let k = 0; k < n - 1; k++) { const a = base + zi * n + k; gb.quad(a, a + n, a + n + 1, a + 1); }
    for (const [z, s] of [[-0.5, -1], [0.5, 1]]) { const b = gb.vc; gb.v(0, 0, z, 0, 0, s, C_FIL, 0, 0, [1, 0.26]); for (const p of prof) gb.v(p[0] * 0.25, p[1] * 0.5125, z, 0, 0, s, C_FIL, 0, 0, [1, 0.26]);
      for (let k = 0; k < n - 1; k++) { if (s > 0) gb.i.push(b, b + 1 + k + 1, b + 1 + k); else gb.i.push(b, b + 1 + k, b + 1 + k + 1); } }
    return gb.build();
  }
  // solder and tin: a soft, slightly grainy sheen (fades out with distance so it never sparkles)
  const partMat = vmat({ inst: true, env: 1.0, patch: sh => { wpPatch(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + VNOISE)
    .replace('float roughnessFactor = max(vMR.y, 0.04);', 'float roughnessFactor = max(vMR.y, 0.04); { float g_ = vnoise(vWP * 5.0) * 0.6 + vnoise(vWP * 13.0) * 0.4; roughnessFactor += vMR.x * (g_ - 0.35) * 0.16 * (1.0 - smoothstep(4.0, 14.0, length(vViewPosition))); }'); } });
  const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const byType = [[], [], [], []]; parts.forEach(p => byType[p.ty.t].push(p));
  const unit = [{ t: 0, w: 0.5, h: 0.35 }, { t: 1, w: 0.5, h: 0.5 }, { t: 2, w: 0.8, h: 0.5 }, { t: 3, w: 0.55, h: 0.42 }];
  const instTint = (n, fn) => { const a = new Float32Array(n * 3), l = new Float32Array(n); for (let i = 0; i < n; i++) { const c = fn(i); a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; l[i] = c[3] ?? 1; } return [a, l]; };
  const CERS = ['#b89566', '#a87e50', '#c4a473', '#8f6c45', '#9a8f80', '#b49a76'].map(lin);
  for (let t = 0; t < 8; t++) {
    const far = t >= 4, list = byType[t % 4].filter(p => p.near !== far); if (!list.length) continue; const g = partGeo(unit[t % 4], far);
    const [tint, lit] = instTint(list.length, i => { if (t % 4 === 1) { const c = CERS[Math.floor(R() * CERS.length)]; const k = 1 / lin('#b89566')[0]; return [c[0] / CERS[0][0], c[1] / CERS[0][1], c[2] / CERS[0][2]]; } const v = 0.9 + R() * 0.2; return [v, v, v]; });
    g.setAttribute('aTint', new T.InstancedBufferAttribute(tint, 3)); g.setAttribute('aLit', new T.InstancedBufferAttribute(lit, 1));
    const im = new T.InstancedMesh(g, partMat, list.length);
    list.forEach((p, i) => { const s = p.ty.L; q.setFromAxisAngle(UP, p.rot ? Math.PI / 2 : 0); sc.set(s, s * p.ty.h / unit[t % 4].h, s * p.ty.w / unit[t % 4].w); ps.set(p.x, 0.04, p.z); m4.compose(ps, q, sc); im.setMatrixAt(i, m4); });
    add(im, 'parts' + t);
  }
  // solder fillets (two per part) + pads
  { const near = parts.filter(p => p.near); const g = filletGeo(); const n = near.length * 2; const [tint, lit] = instTint(n, () => [1, 1, 1, 1]);
    g.setAttribute('aTint', new T.InstancedBufferAttribute(tint, 3)); g.setAttribute('aLit', new T.InstancedBufferAttribute(lit, 1));
    const im = new T.InstancedMesh(g, partMat, n); let k = 0;
    for (const p of near) { const Lh = p.ty.L / 2, W = p.ty.L * p.ty.w, H = p.ty.L * p.ty.h, hc = Math.min(1.3, H * (p.ty.t >= 2 ? 0.28 : 0.42)), ext = Math.max(0.12, Math.min(0.85, hc * 0.85));
      for (const sgn of [1, -1]) { const ang = (p.rot ? Math.PI / 2 : 0) + (sgn < 0 ? Math.PI : 0); q.setFromAxisAngle(UP, -ang + (p.rot ? Math.PI : 0));
        const dx = p.rot ? 0 : sgn * Lh, dz = p.rot ? -sgn * Lh : 0;
        // local +x of the fillet must point away from the part
        const ox = p.rot ? 0 : sgn, oz = p.rot ? -sgn : 0; q.setFromAxisAngle(UP, Math.atan2(-oz, ox)); sc.set(ext, hc, W * 0.98); ps.set(p.x + dx, 0.04, p.z + dz); m4.compose(ps, q, sc); im.setMatrixAt(k++, m4);
        if (sgn > 0 && R() < 0.5) out.glints.push([p.x + dx + ox * ext * 0.25, hc * 0.5 + 0.05, p.z + dz + oz * ext * 0.25, ox * 0.7, 0.7, oz * 0.7]); } }
    add(im, 'fillets'); }
  const padMat = vmat({ inst: false, patch: sh => boardPatch(sh) });
  { const gb = new GB(); rbox(gb, { c: [0, 0.03, 0], s: [1, 0.06, 1], r: 0, col: C_GOLD, mr: [1, 0.3] }); const g = gb.build();
    const pads = []; for (const p of parts) { if (!p.near) continue; const Lh = p.ty.L / 2, W = p.ty.L * p.ty.w * 1.15, pl = p.ty.L * 0.3 + 0.25;
      for (const sgn of [1, -1]) pads.push(p.rot ? [p.x, p.z - sgn * (Lh - pl * 0.3), W, pl] : [p.x + sgn * (Lh - pl * 0.3), p.z, pl, W]); }
    // empty pad pairs (unpopulated footprints are common)
    for (let i = 0; i < 260; i++) { const x = BOARD.x0 + 4 + R() * (BW - 8), z = BOARD.z0 + 4 + R() * (BD - 8); const l = 1.6 + R() * 2.4; if (occTest(x - l, z - l, x + l, z + l)) continue; const c = clear(x, z, l, l, 4); if (c.d < 0.5 && c.y < 1.0) continue; occSet(x - l, z - l, x + l, z + l); const rot = R() < 0.5; const w = l * 0.55;
      for (const sgn of [1, -1]) pads.push(rot ? [x, z + sgn * l * 0.55, w, l * 0.5] : [x + sgn * l * 0.55, z, l * 0.5, w]); }
    const im = new T.InstancedMesh(g, padMat, pads.length); pads.forEach((p, i) => { m4.makeScale(p[2], 1, p[3]); m4.setPosition(p[0], 0, p[1]); im.setMatrixAt(i, m4); }); add(im, 'pads'); }

  /* ---------- part markings (codes printed on resistors and inductors) ---------- */
  const atlas = labelAtlas();
  const atlasPatch = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((mod(aCell, 8.0) + uv.x) / 8.0, 1.0 - (floor(aCell / 8.0) + 1.0 - uv.y) / 8.0);');
  };
  { const marks = parts.filter(p => p.near && ((p.ty.t === 0 && p.ty.L >= 1.8) || p.ty.t >= 2));
    const g = new T.PlaneGeometry(1, 0.5); g.rotateX(-Math.PI / 2); const cells = new Float32Array(marks.length);
    const mat = new T.MeshStandardMaterial({ map: atlas, color: 0xe9e5da, roughness: 0.65, metalness: 0, alphaTest: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = atlasPatch; mat.customProgramCacheKey = () => 'phone-mark';
    const im = new T.InstancedMesh(g, mat, marks.length);
    marks.forEach((p, i) => { cells[i] = p.ty.t === 3 ? 56 + Math.floor(R() * 3) : 32 + Math.floor(R() * 16); const s = p.ty.L * 0.62; q.setFromAxisAngle(UP, p.rot ? Math.PI / 2 : 0); sc.set(s, 1, s); ps.set(p.x, p.H + 0.045, p.z); m4.compose(ps, q, sc); im.setMatrixAt(i, m4); });
    g.setAttribute('aCell', new T.InstancedBufferAttribute(cells, 1)); add(im, 'marks'); }

  /* ---------- traces: copper under the mask, routed at 45 degrees ---------- */
  const traces = [];
  const TG = new Uint8Array(Math.ceil(BW) * Math.ceil(BD)); const tgw = Math.ceil(BW);
  const segCells = (a, c, rad) => { const out = []; const l = Math.hypot(c[0] - a[0], c[1] - a[1]); const n = Math.ceil(l / 0.8); for (let i = 0; i <= n; i++) { const x = a[0] + (c[0] - a[0]) * i / n, z = a[1] + (c[1] - a[1]) * i / n; for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) { const cx = Math.floor(x - BOARD.x0) + dx, cz = Math.floor(z - BOARD.z0) + dz; if (cx < 0 || cz < 0 || cx >= tgw || cz >= Math.ceil(BD)) return null; out.push(cz * tgw + cx); } } return out; };
  const dirs = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
  for (let b = 0; b < 900 && traces.length < 520; b++) {
    let x, z; if (R() < 0.75) { const i = Math.floor(R() * NS); if (PY[i] > 12 || PY[i] < 0) continue; x = PX[i] + (R() - 0.5) * 90; z = PZ[i] + (R() - 0.5) * 90; } else { x = BOARD.x0 + R() * BW; z = BOARD.z0 + R() * BD; }
    let d = Math.floor(R() * 4) * 2 + (R() < 0.25 ? 1 : 0); const pts = [[x, z]]; const segs = 2 + Math.floor(R() * 5);
    for (let s = 0; s < segs; s++) { const len = 5 + R() * 30; x += dirs[d][0] * len; z += dirs[d][1] * len; pts.push([x, z]); d = (d + (R() < 0.5 ? 1 : 7)) % 8; }
    const nb = R() < 0.55 ? 1 + Math.floor(R() * 7) : 1; const w = 0.14 + R() * (nb > 1 ? 0.12 : 0.3); const sp = w + 0.28 + R() * 0.25;
    const pulse = R() < 0.45 ? 1 : 0; const ph = R();
    const rad = Math.ceil((nb * sp) / 2) + 1; let cells = []; let okB = true; for (let s = 0; s < pts.length - 1 && okB; s++) { const c = segCells(pts[s], pts[s + 1], rad); if (!c || c.some(q => TG[q])) okB = false; else cells = cells.concat(c); }
    if (!okB) continue; cells.forEach(q => TG[q] = 1);
    for (let k = 0; k < nb; k++) traces.push({ pts: offsetLine(pts, (k - (nb - 1) / 2) * sp), w, pulse: pulse && (k % 2 === 0) ? 1 : 0, ph: ph + k * 0.07 });
  }
  function offsetLine(pts, off) {
    if (!off) return pts.map(p => p.slice());
    const o = []; for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
      let n1x = 0, n1z = 0, n2x = 0, n2z = 0;
      if (i > 0) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); n1x = -dz / l; n1z = dx / l; }
      if (i < pts.length - 1) { const dx = c[0] - b[0], dz = c[1] - b[1], l = Math.hypot(dx, dz); n2x = -dz / l; n2z = dx / l; }
      if (i === 0) { n1x = n2x; n1z = n2z; } if (i === pts.length - 1) { n2x = n1x; n2z = n1z; }
      let nx = n1x + n2x, nz = n1z + n2z; const l = Math.hypot(nx, nz); nx /= l; nz /= l; const cs = nx * n1x + nz * n1z; const m = off / Math.max(0.5, cs);
      o.push([b[0] + nx * m, b[1] + nz * m]);
    } return o;
  }
  // trace mesh (raised 3.5 cm, bevelled sides)
  { const gb = new GB(), sA = []; const C = [1, 1, 1], MR = [0, 0.5]; const viaList = [];
    for (const tr of traces) {
      const P = tr.pts, hw = tr.w / 2, h = 0.022; let s = 0;
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(P.length - 1, i + 1)];
        let tx_ = c[0] - a[0], tz_ = c[1] - a[1]; const l = Math.hypot(tx_, tz_) || 1; tx_ /= l; tz_ /= l; const nx = -tz_, nz = tx_;
        if (i > 0) s += Math.hypot(b[0] - a[0], b[1] - a[1]);
        const base = gb.vc;
        gb.v(b[0] + nx * (hw + 0.05), 0.006, b[1] + nz * (hw + 0.05), nx * 0.35, 0.94, nz * 0.35, C, 0, 0, MR);
        gb.v(b[0] + nx * hw, h, b[1] + nz * hw, nx * 0.08, 0.997, nz * 0.08, C, 0, 0, MR);
        gb.v(b[0] - nx * hw, h, b[1] - nz * hw, -nx * 0.08, 0.997, -nz * 0.08, C, 0, 0, MR);
        gb.v(b[0] - nx * (hw + 0.05), 0.006, b[1] - nz * (hw + 0.05), -nx * 0.35, 0.94, -nz * 0.35, C, 0, 0, MR);
        for (let k = 0; k < 4; k++) sA.push(s + tr.ph * 40, tr.pulse);
        if (i > 0) { const p0 = base - 4; for (let k = 0; k < 3; k++) gb.quad(p0 + k, base + k, base + k + 1, p0 + k + 1); }
      }
      if (R() < 0.7) viaList.push(P[0]); if (R() < 0.7) viaList.push(P[P.length - 1]);
    }
    // small round pads where traces end
    const g = gb.build({ aS: { a: sA, n: 2 } });
    const traceMat = vmat({ clearcoat: 0.8, ccr: 0.1, env: 0.55, params: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, patch: sh => {
      sh.uniforms.uPulseCol = { value: new T.Color(0x5fe8ff) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aS; varying vec2 vS;').replace('#include <color_vertex>', '#include <color_vertex>\nvS = aS;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; uniform vec3 uPulseCol;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(0.034, 0.120, 0.046), vec3(0.075, 0.150, 0.045), bt_.b) * (0.85 + 0.3 * bt_.a);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float ph = fract((vS.x - uTime * 2.4) / 34.0); float d = (ph - 0.5) * 34.0; float pl = exp(-d * d / 6.0) * vS.y; totalEmissiveRadiance += uPulseCol * pl * 0.9; }`);
      boardPatch(sh);
    } });
    add(new T.Mesh(g, traceMat), 'traces');
    out.viaList = viaList; }

  /* ---------- vias (plated holes) and test points ---------- */
  { const gb = new GB(); const ring = new T.LatheGeometry([new T.Vector2(0.2, 0.0), new T.Vector2(0.21, 0.07), new T.Vector2(0.36, 0.07), new T.Vector2(0.44, 0.0)], 10);
    addGeo(gb, ring, null, C_TIN, [1, 0.25]);
    const disc = new T.CircleGeometry(0.21, 10); disc.rotateX(-Math.PI / 2); disc.translate(0, 0.02, 0);
    addGeo(gb, disc, null, v => { const r = Math.hypot(v.x, v.z) / 0.21; const k = 0.015 + 0.12 * r * r; return [k, k * 0.9, k * 0.8]; }, [1, 0.5]);
    const g = gb.build(); const vias = out.viaList.slice();
    for (let i = 0; i < 700; i++) { const j = Math.floor(R() * NS); if (PY[j] > 12 || PY[j] < 0) continue; vias.push([PX[j] + (R() - 0.5) * 70, PZ[j] + (R() - 0.5) * 70]); }
    const keep = vias.filter(v => v[0] > BOARD.x0 + 1 && v[0] < BOARD.x1 - 1 && v[1] > BOARD.z0 + 1 && v[1] < BOARD.z1 - 1 && !occTest(v[0] - 0.45, v[1] - 0.45, v[0] + 0.45, v[1] + 0.45));
    const im = new T.InstancedMesh(g, padMat, keep.length); keep.forEach((v, i) => { const s = 0.8 + R() * 0.7; m4.makeScale(s, 1, s); m4.setPosition(v[0], 0.0, v[1]); im.setMatrixAt(i, m4); }); add(im, 'vias');
    // test points: round gold pads
    const tpg = new T.CylinderGeometry(1, 1, 0.06, 20); tpg.translate(0, 0.03, 0); const gb2 = new GB(); addGeo(gb2, tpg, null, C_GOLD, [1, 0.28]); const g2 = gb2.build();
    const tps = []; for (let i = 0; i < 90; i++) { const j = Math.floor(R() * NS); if (PY[j] > 12 || PY[j] < 0) continue; const x = PX[j] + (R() - 0.5) * 60, z = PZ[j] + (R() - 0.5) * 60; if (!occTest(x - 1.2, z - 1.2, x + 1.2, z + 1.2)) { occSet(x - 1.2, z - 1.2, x + 1.2, z + 1.2); tps.push([x, z]); } }
    const im2 = new T.InstancedMesh(g2, padMat, tps.length); tps.forEach((v, i) => { m4.makeScale(1.0, 1, 1.0); m4.setPosition(v[0], 0, v[1]); im2.setMatrixAt(i, m4); }); add(im2, 'testpoints'); out.tps = tps; }

  /* ---------- silkscreen: labels as big as road markings + part outlines ---------- */
  { const items = []; // [x,z,sx,sz,rotY,cell]
    const lab = (x, z, s, rot, cell) => items.push([x, z, s, s * 0.5, rot, cell]);
    const strip = (x0, z0, x1, z1, w) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); items.push([(x0 + x1) / 2, (z0 + z1) / 2, l, w, Math.atan2(-dz, dx), CELL_SOLID]); };
    for (const p of parts) {
      if (p.ty.L >= 3 && R() < 0.55) { const off = (p.rot ? p.Lx : p.Lz) / 2 + 1.5; const s = 1.9 + R() * 1.2; const sgn = R() < 0.5 ? 1 : -1;
        const x = p.rot ? p.x + sgn * (off + 0.6) : p.x, z = p.rot ? p.z : p.z + sgn * off; if (clear(x, z, 1, 1, 3).d > 0.3 || true) lab(x, z, s, 0, (p.ty.t === 0 ? 0 : p.ty.t === 1 ? 1 : 3) + 4 * Math.floor(R() * 7) % 32); }
      if (p.ty.L >= 4.8 && R() < 0.6) { const e = 0.5, x0 = p.x - p.Lx / 2 - e, x1 = p.x + p.Lx / 2 + e, z0 = p.z - p.Lz / 2 - e, z1 = p.z + p.Lz / 2 + e, w = 0.16;
        strip(x0, z0, x1, z0, w); strip(x0, z1, x1, z1, w); strip(x0, z0, x0, z1, w); strip(x1, z0, x1, z1, w); }
    }
    // chip outlines with pin-1 corner marks, and big labels
    const outline = (cx, cz, hx, hz, e, name) => { const x0 = cx - hx - e, x1 = cx + hx + e, z0 = cz - hz - e, z1 = cz + hz + e, w = 0.3;
      strip(x0, z0, x1, z0, w); strip(x0, z1, x1, z1, w); strip(x0, z0, x0, z1, w); strip(x1, z0, x1, z1, w); strip(x0 - 1.5, z0 - 1.5, x0 + 1.5, z0 + 1.5, 0.5);
      if (name >= 0) lab(cx - hx + 3, z1 + 3.2, 5.5, 0, name); };
    outline(PKG.x, PKG.z, ph, ph, 1.5, 26); outline(PMIC.x, PMIC.z, qh, qh, 1.2, 2); outline(MEM.x, MEM.z, MEM.sx / 2, MEM.sz / 2, 1.2, 15);
    cans.forEach((c, i) => outline(c.x, c.z, c.sx / 2, c.sz / 2, 0.8, -1));
    for (let i = 0; i < 70; i++) { const j = Math.floor(R() * NS); if (PY[j] > 8 || PY[j] < 0) continue; const x = PX[j] + (R() - 0.5) * 30, z = PZ[j] + (R() - 0.5) * 30; if (occTest(x - 3, z - 1.5, x + 3, z + 1.5)) continue; occSet(x - 3, z - 1.5, x + 3, z + 1.5); lab(x, z, 2.4 + R() * 2.5, R() < 0.3 ? Math.PI / 2 : 0, Math.floor(R() * 32)); }
    [[18, 40, 'VBAT'], [-140, 120, 'ANT'], [96, -16, 'GND']].forEach(([x, z, s]) => lab(x, z, 7, 0, LABELS.indexOf(s)));
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const cells = new Float32Array(items.length);
    const mat = new T.MeshStandardMaterial({ map: atlas, color: 0xf0eee4, roughness: 0.8, metalness: 0, alphaTest: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 });
    mat.onBeforeCompile = sh => { atlasPatch(sh); boardPatch(sh); }; mat.customProgramCacheKey = () => 'phone-silk';
    const im = new T.InstancedMesh(g, mat, items.length);
    items.forEach((it, i) => { cells[i] = it[5]; q.setFromAxisAngle(UP, it[4]); sc.set(it[2], 1, it[3]); ps.set(it[0], 0.016, it[1]); m4.compose(ps, q, sc); im.setMatrixAt(i, m4); });
    g.setAttribute('aCell', new T.InstancedBufferAttribute(cells, 1)); add(im, 'silk'); }

  /* ---------- chips: processor, power chip, memory; balls; connector; crystal (one merged mesh) ---------- */
  const misc = new GB(); const moldGB = new GB(); const topGB = new GB();
  const C_SUB = lin('#3a3a1e'), C_SUBE = lin('#5b4a2a'), C_LCP = lin('#1c1b1a'), C_CRY = lin('#d9cfb8');
  const balls = [];
  function bga(P, nx, pitch, aisleAxis, text, topV) {
    const s = P.s, h = s / 2, yb = P.stand, ys = yb + P.sub, yt = ys + P.mold;
    rbox(misc, { c: [P.x, yb + P.sub / 2, P.z], s: [s, P.sub, s], r: 0.15, col: (x, y, z, nx_, ny) => ny < -0.5 ? [0.02, 0.025, 0.015] : (Math.abs(ny) > 0.5 ? C_SUB : C_SUBE), mr: [0, 0.6] });
    // mould cap with speckle (uv in metres)
    rbox(moldGB, { c: [P.x, ys + P.mold / 2, P.z], s: [s - 1.2, P.mold, s - 1.2], r: 0.25, col: [1, 1, 1], mr: [0, 1] });
    // laser-marked top
    const y = yt + 0.01, a = topGB.vc, hh = (s - 1.6) / 2;
    topGB.v(P.x - hh, y, P.z + hh, 0, 1, 0, [1, 1, 1], 0, topV[0], [0, 1]); topGB.v(P.x + hh, y, P.z + hh, 0, 1, 0, [1, 1, 1], 1, topV[0], [0, 1]);
    topGB.v(P.x + hh, y, P.z - hh, 0, 1, 0, [1, 1, 1], 1, topV[1], [0, 1]); topGB.v(P.x - hh, y, P.z - hh, 0, 1, 0, [1, 1, 1], 0, topV[1], [0, 1]); topGB.quad(a, a + 1, a + 2, a + 3);
    for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) {
      const ox = (i - (nx - 1) / 2) * pitch, oz = (j - (nx - 1) / 2) * pitch; const bx = P.x + ox, bz = P.z + oz;
      if (aisleAxis === 'z' && Math.abs(oz) < pitch * 0.9) continue; if (aisleAxis === 'x' && Math.abs(ox) < pitch * 0.9) continue;
      if (P.hole && bx > P.hole[0] - 1.2 && bx < P.hole[1] + 1.2 && bz > P.hole[2] - 1.2 && bz < P.hole[3] + 1.2) continue;
      const edge = Math.min(h - Math.abs(ox), h - Math.abs(oz)); balls.push([bx, bz, P.stand, pitch * 0.36, 0.18 + 0.75 * Math.exp(-edge / 4)]);
    }
  }
  bga(PKG, 12, 3.25, 'z', 'soc', [1, 0.5]); bga(PMIC, 6, 3.2, 'x', 'pmic', [0.5, 0.25]);
  // memory package base (substrate + balls); its cut-open mould and dies are built in sets.js
  { const s = MEM, yb = s.stand; rbox(misc, { c: [s.x, yb + 0.6, s.z], s: [s.sx, 1.2, s.sz], r: 0.12, col: (x, y, z, nx_, ny) => ny < -0.5 ? [0.02, 0.025, 0.015] : C_SUB, mr: [0, 0.6] });
    for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) { const bx = s.x + (i - 4) * 3.4, bz = s.z + (j - 3) * 3.2; balls.push([bx, bz, yb, 1.1, Math.min(i, 8 - i, j, 6 - j) < 1 ? 0.8 : 0.3]); } }
  // board-to-board connector: black body, two rows of gold contacts
  { const c = CON; rbox(misc, { c: [c.x, c.h / 2, c.z], s: [c.sx, c.h, c.sz], r: 0.2, col: (x, y) => { const a = ao(y + c.h / 2, c.h, 0.3); return [C_LCP[0] * a, C_LCP[1] * a, C_LCP[2] * a]; }, mr: [0, 0.55] });
    rbox(misc, { c: [c.x, c.h + 0.01, c.z], s: [c.sx * 0.42, 0.04, c.sz * 0.86], r: 0.01, col: [0.004, 0.004, 0.004], mr: [0, 0.9] });
    for (let i = 0; i < 20; i++) for (const sgn of [-1, 1]) { const z = c.z - c.sz * 0.42 + i * (c.sz * 0.84 / 19);
      rbox(misc, { c: [c.x + sgn * (c.sx / 2 + 0.35), 0.35, z], s: [0.9, 0.7, 0.45], r: 0.08, col: C_GOLD, mr: [1, 0.22] });
      rbox(misc, { c: [c.x + sgn * c.sx * 0.12, c.h + 0.06, z], s: [0.35, 0.12, 0.42], r: 0.04, col: C_GOLD, mr: [1, 0.22] });
      if (i % 3 === 0) out.glints.push([c.x + sgn * (c.sx / 2 + 0.6), 0.72, z, sgn * 0.5, 0.85, 0]); } }
  // crystal: ceramic base, seam-welded metal lid
  { const c = XT; rbox(misc, { c: [c.x, 0.4, c.z], s: [c.sx, 0.8, c.sz], r: 0.1, col: C_CRY, mr: [0, 0.6] }); rbox(misc, { c: [c.x, 1.6, c.z], s: [c.sx - 0.5, 1.6, c.sz - 0.5], r: 0.3, col: C_TIN, mr: [1, 0.3] }); }
  // balls
  { const gb = new GB(); const sg = new T.SphereGeometry(1, 10, 7); addGeo(gb, sg, null, C_TIN, [1, 0.16]); const g = gb.build();
    const [tint, lit] = instTint(balls.length, i => [1, 1, 1, balls[i][4]]); g.setAttribute('aTint', new T.InstancedBufferAttribute(tint, 3)); g.setAttribute('aLit', new T.InstancedBufferAttribute(lit, 1));
    const im = new T.InstancedMesh(g, partMat, balls.length);
    balls.forEach((b, i) => { sc.set(b[3], b[2] * 0.52, b[3]); ps.set(b[0], b[2] / 2, b[1]); q.identity(); m4.compose(ps, q, sc); im.setMatrixAt(i, m4); if (b[4] > 0.6 && R() < 0.4) out.glints.push([b[0], b[2] * 0.8, b[1], 0, 1, 0]); });
    add(im, 'balls'); out.balls = balls; }
  out.miscGB = misc;   // more pieces are added by sets.js, then built once

  // mould + laser text materials
  const speck = ctex(speckleCanvas(512, [17, 17, 19], 11, 30, 12000), { repeat: [1, 1] });
  // world-space uv for mould (so speckle has the same size everywhere)
  for (let i = 0; i < moldGB.vc; i++) { moldGB.uv[i * 2] = (moldGB.p[i * 3] + moldGB.p[i * 3 + 1] * 0.7) / 9; moldGB.uv[i * 2 + 1] = (moldGB.p[i * 3 + 2] + moldGB.p[i * 3 + 1] * 0.7) / 9; }
  out.moldGB = moldGB; out.moldTex = speck;
  { const [c, x] = canvas(1024, 1024); x.drawImage(speckleCanvas(1024, [20, 20, 22], 13, 22, 30000), 0, 0);
    x.fillStyle = 'rgba(150,150,152,0.92)'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.beginPath(); x.arc(70, 70, 26, 0, 7); x.fill();
    x.font = '700 120px "Courier New", monospace'; x.fillText('LXV 9120', 110, 230); x.font = '700 78px "Courier New", monospace'; x.fillText('SoC  3nm  8-CORE', 110, 340); x.fillText('2646 KR  A0', 110, 440);
    x.font = '700 64px "Courier New", monospace'; x.fillText('PM-4B  2641', 110, 700); x.fillText('VBUCK x6', 110, 790); x.beginPath(); x.arc(70, 600, 18, 0, 7); x.fill();
    const t = ctex(c, { wrap: false }); const mat = new T.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const g = topGB.build(); add(new T.Mesh(g, mat), 'chipTops'); }

  /* ---------- shield cans: nickel-silver, stamped holes, brushed ---------- */
  { const gb = new GB(); const C = [1, 1, 1], MR = [1, 1];
    for (const c of cans) { const hx = c.sx / 2, hz = c.sz / 2, h = c.h, lip = 0.35;
      rbox(gb, { c: [c.x, h - 0.15, c.z], s: [c.sx, 0.3, c.sz], r: 0.25, col: C, mr: MR });   // lid (top)
      for (const [x0, z0, x1, z1] of [[-hx, -hz, hx, -hz], [-hx, hz, hx, hz], [-hx, -hz, -hx, hz], [hx, -hz, hx, hz]]) {
        const cx = c.x + (x0 + x1) / 2, cz = c.z + (z0 + z1) / 2, alongX = z0 === z1; rbox(gb, { c: [cx, (h - 0.3) / 2, cz], s: alongX ? [c.sx - 0.1, h - 0.3, 0.22] : [0.22, h - 0.3, c.sz - 0.1], r: 0.08, col: C, mr: MR });
        rbox(gb, { c: [cx + (alongX ? 0 : Math.sign(x0) * lip / 2), 0.06, cz + (alongX ? Math.sign(z0) * lip / 2 : 0)], s: alongX ? [c.sx, 0.12, lip] : [lip, 0.12, c.sz], r: 0.04, col: C, mr: MR });
      }
      for (let k = 0; k < 10; k++) out.glints.push([c.x + (R() - 0.5) * c.sx, h, c.z + (R() < 0.5 ? -hz : hz), 0, 0.8, 0.6 * (R() < 0.5 ? -1 : 1)]);
    }
    // uv in metres: top faces get hole pattern, walls use a hole-free spot
    for (let i = 0; i < gb.vc; i++) { const ny = gb.n[i * 3 + 1]; if (ny > 0.9) { gb.uv[i * 2] = gb.p[i * 3] / 1.6; gb.uv[i * 2 + 1] = gb.p[i * 3 + 2] / 1.6; } else { gb.uv[i * 2] = 0.03 + gb.p[i * 3 + 1] * 0.001; gb.uv[i * 2 + 1] = 0.03; } }
    const [hc, hx] = canvas(128, 128); hx.fillStyle = '#c8ccd2'; hx.fillRect(0, 0, 128, 128);
    const gr = hx.createRadialGradient(64, 64, 10, 64, 64, 30); gr.addColorStop(0, '#060606'); gr.addColorStop(0.62, '#0c0c0c'); gr.addColorStop(0.72, '#8d9298'); gr.addColorStop(0.86, '#e2e6ea'); gr.addColorStop(1, '#c8ccd2');
    hx.fillStyle = gr; hx.beginPath(); hx.arc(64, 64, 30, 0, 7); hx.fill();
    const holes = ctex(hc); const brushed = ctex(brushedCanvas(512, 512, 120, 70, 9), { srgb: false, repeat: [1, 1] });
    const mat = new T.MeshStandardMaterial({ map: holes, color: 0xa7adb5, metalness: 1, roughness: 0.42, roughnessMap: brushed, envMapIntensity: 1.0 });
    out.canMat = mat; add(new T.Mesh(gb.build(), mat), 'cans'); out.cans = cans; }

  /* ---------- board base: deep green solder mask, clearcoat, glass weave, baked sun shadows + AO ---------- */
  const SUN = E.sunDir;   // direction toward the board sun
  { const NPX = TW * TH, Sb = new Float32Array(NPX).fill(1), Ab = new Float32Array(NPX).fill(1), Pb = new Float32Array(NPX);
    const hl = Math.hypot(SUN.x, SUN.z), dx = -SUN.x / hl, dz = -SUN.z / hl, k = hl / SUN.y;     // shadow direction and length per metre of height
    const hull = pts => { pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
      for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
      for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } up.pop(); lo.pop(); return lo.concat(up); };
    const shadowPoly = (x0, z0, x1, z1, h0, h1) => { const pts = []; for (const h of [h0, h1]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) pts.push([tx(x + dx * h * k), tz(z + dz * h * k)]); polyFill(Sb, TW, TH, hull(pts), 0, 0); };
    for (const s of shadowCasters) shadowPoly(s.x0, s.z0, s.x1, s.z1, s.h0, s.h1);
    for (const b of balls) { const r = b[3]; shadowPoly(b[0] - r * 0.7, b[1] - r * 0.7, b[0] + r * 0.7, b[1] + r * 0.7, 0, b[2]); }
    boxBlur(Sb, TW, TH, 2, 2);
    for (const s of shadowCasters) { const e = 0.25 + (s.h1 - s.h0) * 0.12 + (s.h0 > 0 ? 1.2 : 0); rectFill(Ab, TW, TH, tx(s.x0 - e), tz(s.z0 - e), tx(s.x1 + e), tz(s.z1 + e), s.ao, 0); }
    boxBlur(Ab, TW, TH, 3, 2);
    for (const s of shadowCasters) if (s.h0 > 0) rectFill(Ab, TW, TH, tx(s.x0 + 3), tz(s.z0 + 3), tx(s.x1 - 3), tz(s.z1 - 3), 0.08, 0);
    for (const s of shadowCasters) if (s.h0 === 0) rectFill(Ab, TW, TH, tx(s.x0 + 0.05), tz(s.z0 + 0.05), tx(s.x1 - 0.05), tz(s.z1 - 0.05), s.ao * 0.6, 0);
    boxBlur(Ab, TW, TH, 1, 2);
    for (let i = 0; i < 46; i++) { const cx = BOARD.x0 + R() * BW, cz = BOARD.z0 + R() * BD, w = 12 + R() * 40, d = 10 + R() * 34, ch = Math.min(w, d) * 0.3;
      polyFill(Pb, TW, TH, [[tx(cx - w / 2 + ch), tz(cz - d / 2)], [tx(cx + w / 2), tz(cz - d / 2)], [tx(cx + w / 2), tz(cz + d / 2 - ch)], [tx(cx + w / 2 - ch), tz(cz + d / 2)], [tx(cx - w / 2), tz(cz + d / 2)], [tx(cx - w / 2), tz(cz - d / 2 + ch)]], 1, 1); }
    for (const p of parts) rectFill(Pb, TW, TH, tx(p.x - p.Lx / 2 - 0.5), tz(p.z - p.Lz / 2 - 0.5), tx(p.x + p.Lx / 2 + 0.5), tz(p.z + p.Lz / 2 + 0.5), 0, 1);
    boxBlur(Pb, TW, TH, 1, 1);
    // second layer (half res): R = flux residue around hand-soldered and reflowed joints, G = fine dust and lint
    { const W2 = TW >> 1, H2 = TH >> 1, Fb = new Float32Array(W2 * H2), Db = new Float32Array(W2 * H2); const t2x = x => tx(x) / 2, t2z = z => tz(z) / 2;
      const blob = (x, z, r, v) => { const pts = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + R(); const rr = r * (0.7 + R() * 0.5); pts.push([t2x(x + Math.cos(a) * rr), t2z(z + Math.sin(a) * rr)]); } polyFill(Fb, W2, H2, pts, v, 2); };
      for (const p of parts) { if (!p.near || R() < 0.35) continue; const Lh = p.ty.L / 2, w = p.ty.L * p.ty.w; const v = 0.35 + R() * 0.65;
        for (const sgn of [1, -1]) { const ex = p.rot ? p.x : p.x + sgn * (Lh + 0.2), ez = p.rot ? p.z - sgn * (Lh + 0.2) : p.z; blob(ex, ez, Math.max(0.5, w * 0.6), v); } }
      for (let i = 0; i < 26; i++) { const j = Math.floor(R() * NS); if (PY[j] > 8 || PY[j] < 0) continue; blob(PX[j] + (R() - 0.5) * 40, PZ[j] + (R() - 0.5) * 40, 2 + R() * 5, 0.25 + R() * 0.35); }
      boxBlur(Fb, W2, H2, 2, 2);
      for (let i = 0; i < 26000; i++) { const x = Math.floor(R() * W2), y = Math.floor(R() * H2); const v = 0.25 + R() * 0.75 * (0.4 + N2(x * 0.02, y * 0.02)); Db[y * W2 + x] = Math.max(Db[y * W2 + x], v); if (R() < 0.3 && x + 1 < W2) Db[y * W2 + x + 1] = Math.max(Db[y * W2 + x + 1], v * 0.6); }
      for (let i = 0; i < 90; i++) { let x = R() * W2, y = R() * H2, a = R() * 6.283; const n = 12 + Math.floor(R() * 40); for (let k = 0; k < n; k++) { a += (R() - 0.5) * 0.5; x += Math.cos(a); y += Math.sin(a); const xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= W2 || yi >= H2) break; Db[yi * W2 + xi] = Math.max(Db[yi * W2 + xi], 0.55); } }
      const d2 = new Uint8Array(W2 * H2 * 4); for (let i = 0; i < W2 * H2; i++) { d2[i * 4] = Math.min(1, Fb[i]) * 255; d2[i * 4 + 1] = Math.min(1, Db[i]) * 255; d2[i * 4 + 3] = 255; }
      const t2 = new T.DataTexture(d2, W2, H2, T.RGBAFormat); t2.generateMipmaps = true; t2.minFilter = T.LinearMipmapLinearFilter; t2.magFilter = T.LinearFilter; t2.anisotropy = 4; t2.needsUpdate = true;
      BOARD_U.uBoardTex2.value = t2; }
    const data = new Uint8Array(NPX * 4); const NW = TW >> 3, NH = (TH >> 3) + 1, NV = new Float32Array((NW + 2) * (NH + 2));
    for (let j = 0; j <= NH; j++) for (let i = 0; i <= NW; i++) NV[j * (NW + 1) + i] = N2(i * 0.096, j * 0.096) * 0.6 + N2(i * 0.4, j * 0.4) * 0.4;
    for (let j = 0; j < TH; j++) { const jj = j >> 3, fj = (j & 7) / 8; for (let i = 0; i < TW; i++) { const o = j * TW + i, ii = i >> 3, fi = (i & 7) / 8; const r0 = jj * (NW + 1) + ii;
      const nv = (NV[r0] * (1 - fi) + NV[r0 + 1] * fi) * (1 - fj) + (NV[r0 + NW + 1] * (1 - fi) + NV[r0 + NW + 2] * fi) * fj;
      data[o * 4] = Sb[o] * 255; data[o * 4 + 1] = Ab[o] * 255; data[o * 4 + 2] = Pb[o] * 255; data[o * 4 + 3] = nv * 255; } }
    const bt = new T.DataTexture(data, TW, TH, T.RGBAFormat); bt.generateMipmaps = true; bt.minFilter = T.LinearMipmapLinearFilter; bt.magFilter = T.LinearFilter; bt.anisotropy = 8; bt.needsUpdate = true;
    BOARD_U.uBoardTex.value = bt; BOARD_U.uBoardRect.value.set(BOARD.x0, BOARD.z0, 1 / BW, 1 / BD);
  }
  { const weave = ctex(weaveCanvas(256, 175), { srgb: false }); const wcol = ctex(weaveCanvas(256, 222)); weave.anisotropy = 8;
    const gb = new GB(); const C = [1, 1, 1], MR = [0, 1];
    const rect = (x0, z0, x1, z1) => { const n = 6; const base = gb.vc; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * j / n; gb.v(x, 0, z, 0, 1, 0, C, x / 1.5, z / 1.5, MR); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; gb.quad(a, a + n + 1, a + n + 2, a + 1); } };
    // board with two holes (under the processor and the power chip) so the route can dive inside
    const holes = [PKG.hole, PMIC.hole];
    const xs = [BOARD.x0, BOARD.x1, ...holes.flatMap(h => [h[0], h[1]])].sort((a, b) => a - b), zs = [BOARD.z0, BOARD.z1, ...holes.flatMap(h => [h[2], h[3]])].sort((a, b) => a - b);
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; if (holes.some(h => cx > h[0] && cx < h[1] && cz > h[2] && cz < h[3])) continue; if (xs[i + 1] - xs[i] < 0.01 || zs[j + 1] - zs[j] < 0.01) continue; rect(xs[i], zs[j], xs[i + 1], zs[j + 1]); }
    const peel = ctex(peelNormalCanvas(256), { srgb: false }); peel.repeat.set(0.55, 0.55); peel.anisotropy = 4;
    const mat = new T.MeshPhysicalMaterial({ color: 0xffffff, map: wcol, roughness: 0.75, roughnessMap: weave, bumpMap: weave, bumpScale: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.12,
      clearcoatNormalMap: peel, clearcoatNormalScale: new T.Vector2(0.035, 0.035), metalness: 0, envMapIntensity: 0.5 });
    mat.onBeforeCompile = sh => { boardPatch(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= mix(vec3(0.020, 0.090, 0.040), vec3(0.060, 0.125, 0.036), bt_.b) * (0.8 + 0.4 * bt_.a);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.15, 0.03) * (0.6 + 0.4 * bt_.a), bd_.r * 0.55);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.19, 0.17), bd_.g * 0.7);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.3, bd_.r * 0.6); roughnessFactor = mix(roughnessFactor, 1.0, bd_.g);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.clearcoat *= 1.0 - bd_.g * 0.85;'); };
    mat.customProgramCacheKey = () => 'phone-board';
    const g = gb.build(); g.deleteAttribute('aMR'); g.deleteAttribute('color'); add(new T.Mesh(g, mat), 'board');
    // board edge (FR-4 layers) on the east side, seen from the battery
    const e = new GB(); rbox(e, { c: [BOARD.x1 + 0.2, -BOARD.thick / 2, (BOARD.z0 + BOARD.z1) / 2], s: [0.4, BOARD.thick, BD], r: 0.05, col: (x, y) => { const l = Math.floor((y + 3) * 4) % 3; return l === 0 ? lin('#9a6a3a') : l === 1 ? lin('#5b5a30') : lin('#2c3a1e'); }, mr: (x, y) => Math.floor((y + 3) * 4) % 3 === 0 ? [1, 0.35] : [0, 0.6] });
    out.miscEdge = e;
  }
  // patch fragment: the board texture lookup must exist before colour code -> inject bt_ at map stage
  return out;
}

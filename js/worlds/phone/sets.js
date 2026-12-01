// Sets beyond the board surface: the dive into the processor, the silicon die, the memory stack,
// the antenna frame, the OLED screen and the battery jelly roll. Plus sky, dust and glints.
import * as THREE from 'three';
import { rng, noise2, lin, GB, rbox, addGeo, vmat, wpPatch, canvas, ctex, brushedCanvas, speckleCanvas } from './lib.js';
import { BOARD, PKG, PMIC, MEM, FRAME, ANT, HALL, SCREEN, BATT, WS, rollInfo, tagIdx } from './layout.js';
import { WSI } from './lib.js';

const C_GOLD = lin('#f0c060'), C_TIN = lin('#c9ccd0');

/* ---------- strata (package substrate cross-section): resin + glass fibre, copper planes, stacked vias ---------- */
function strataMat(T) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.6, envMapIntensity: 0.8 });
  m.onBeforeCompile = sh => {
    wpPatch(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float sy = (vWP.y + 200.0) / 2.4; float f = fract(sy); float li = floor(sy);
  float al = (vWP.x + vWP.z) ; float cu = step(f, 0.13);
  float via = step(fract(al / 7.0 + li * 0.37), 0.075) * step(0.5, fract(li * 0.5 + 0.25));
  float fib = smoothstep(0.36, 0.22, length(vec2(fract(al * 3.2) - 0.5, (fract(f * 3.0) - 0.5) * 1.6)));
  float isCu = max(cu, via);
  vec3 resin = mix(vec3(0.030, 0.028, 0.012), vec3(0.075, 0.072, 0.045), fib * step(0.2, f) * step(f, 0.92));
  diffuseColor.rgb = mix(resin, vec3(0.80, 0.42, 0.22), isCu);
  float stMetal = isCu; float stRough = mix(0.72 - fib * 0.25, 0.3, isCu);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = stMetal;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = stRough;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= 0.55;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'phone-strata';
  return m;
}

export function buildSets(ctx, E, B) {
  const { THREE: T, scene, curve, L, frameAt, mkF } = ctx; const R = rng(77); const N2 = noise2(3);
  const out = { meshes: [], updates: [] };
  const add = (m, name, zone) => { m.name = name; m.userData.zone = zone; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); out.meshes.push(m); return m; };
  const misc = B.miscGB, moldGB = B.moldGB;
  const strata = strataMat(T); const F = mkF(); const UPv = new T.Vector3(0, 1, 0);

  /* ---------- corridors through the package substrate (route-following, short) ---------- */
  const inHole = (x, z) => [PKG.hole, PMIC.hole].some(h => x > h[0] - 0.5 && x < h[1] + 0.5 && z > h[2] - 0.5 && z < h[3] + 0.5);
  function corridor(ua, ub, w, below, above) {
    const gb = new GB(); const C = [1, 1, 1], MR = [0, 1]; const len = ((ub - ua + 1) % 1) * L; const n = Math.ceil(len / 1.0); let prev = null;
    for (let i = 0; i <= n; i++) {
      frameAt(ua + (ub - ua) * i / n, F); const p = F.pos; let sx = -F.T.z, sz = F.T.x; const l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l;
      const yf = p.y - below; let yc = p.y + above; const hole = inHole(p.x, p.z); const top = Math.min(yc, -0.03);
      yc = Math.min(yc, -0.05); const cur = { L: [p.x + sx * w, p.z + sz * w], Rr: [p.x - sx * w, p.z - sz * w], yf, top, ceil: !hole, yc };
      if (prev) {
        // left wall (normal pointing to the route), right wall, floor, ceiling
        const wall = (a, b, ya0, ya1, yb0, yb1, nx, nz) => { if (ya1 <= ya0 + 0.05 || yb1 <= yb0 + 0.05) return; const s = gb.vc;
          gb.v(a[0], ya0, a[1], nx, 0, nz, C, 0, 0, MR); gb.v(b[0], yb0, b[1], nx, 0, nz, C, 0, 0, MR); gb.v(b[0], yb1, b[1], nx, 0, nz, C, 0, 0, MR); gb.v(a[0], ya1, a[1], nx, 0, nz, C, 0, 0, MR); gb.quad(s, s + 3, s + 2, s + 1); };
        wall(prev.L, cur.L, prev.yf, prev.top, cur.yf, cur.top, -sx, -sz);
        wall(cur.Rr, prev.Rr, cur.yf, cur.top, prev.yf, prev.top, sx, sz);
        const s = gb.vc; gb.v(prev.L[0], prev.yf, prev.L[1], 0, 1, 0, C, 0, 0, MR); gb.v(prev.Rr[0], prev.yf, prev.Rr[1], 0, 1, 0, C, 0, 0, MR); gb.v(cur.Rr[0], cur.yf, cur.Rr[1], 0, 1, 0, C, 0, 0, MR); gb.v(cur.L[0], cur.yf, cur.L[1], 0, 1, 0, C, 0, 0, MR);
        if (prev.yf < -0.1 || cur.yf < -0.1) gb.quad(s, s + 3, s + 2, s + 1); else gb.i.length = gb.i.length;
        if (prev.ceil && cur.ceil) { const c = gb.vc; gb.v(prev.L[0], prev.yc, prev.L[1], 0, -1, 0, C, 0, 0, MR); gb.v(prev.Rr[0], prev.yc, prev.Rr[1], 0, -1, 0, C, 0, 0, MR); gb.v(cur.Rr[0], cur.yc, cur.Rr[1], 0, -1, 0, C, 0, 0, MR); gb.v(cur.L[0], cur.yc, cur.L[1], 0, -1, 0, C, 0, 0, MR); gb.quad(c, c + 1, c + 2, c + 3); }
      }
      prev = cur;
    }
    return gb;
  }
  const wu = E.wu;
  { const W_ = t => wu[tagIdx(t)]; const uEA = E.uCross(0, HALL.x + HALL.sx / 2 + 2, W_('wallA0'), W_('wallA1')), uSB = E.uCross(2, HALL.z + HALL.sz / 2, W_('wallB0'), W_('wallB1'));
    const g1 = corridor(W_('cA0'), uEA, 4.6, 1.8, 3.4), g2 = corridor(uSB, W_('cB1'), 4.6, 1.8, 3.4);
    // hole walls (edges of the board openings), down to the corridor ceilings
    const hw = (x0, z0, x1, z1, y0, nx, nz) => { const s = g1.vc; g1.v(x0, y0, z0, nx, 0, nz, [1, 1, 1], 0, 0, [0, 1]); g1.v(x1, y0, z1, nx, 0, nz, [1, 1, 1], 0, 0, [0, 1]); g1.v(x1, 0, z1, nx, 0, nz, [1, 1, 1], 0, 0, [0, 1]); g1.v(x0, 0, z0, nx, 0, nz, [1, 1, 1], 0, 0, [0, 1]); g1.quad(s, s + 1, s + 2, s + 3); };
    const h = PKG.hole; hw(h[0], h[3], h[0], h[2], -9, 1, 0); hw(h[0], h[2], h[1], h[2], -9, 0, 1); hw(h[1], h[3], h[0], h[3], -9, 0, -1); hw(h[1], h[2], h[1], h[3], -3, -1, 0);
    const k = PMIC.hole; hw(k[0], k[2], k[1], k[2], -6, 0, 1); hw(k[1], k[3], k[0], k[3], -3, 0, -1); hw(k[0], k[3], k[0], k[2], -6, 1, 0); hw(k[1], k[2], k[1], k[3], -6, -1, 0);
    // hall walls with openings where the corridors arrive
    const wallHole = (gb, axis, c, a0, a1, y0, y1, h0, h1, hy0, hy1, nrm) => { const segs = [[a0, h0, y0, y1], [h1, a1, y0, y1], [h0, h1, y0, hy0], [h0, h1, hy1, y1]];
      for (const [p0, p1, q0, q1] of segs) { if (p1 - p0 < 0.01 || q1 - q0 < 0.01) continue; const s = gb.vc; const P = (a, y) => axis === 'x' ? [c, y, a] : [a, y, c];
        const v = [P(p0, q0), P(p1, q0), P(p1, q1), P(p0, q1)]; const nx = axis === 'x' ? nrm : 0, nz = axis === 'z' ? nrm : 0; v.forEach(pp => gb.v(pp[0], pp[1], pp[2], nx, 0, nz, [1, 1, 1], 0, 0, [0, 1]));
        if ((axis === 'x') === (nrm > 0)) gb.quad(s, s + 3, s + 2, s + 1); else gb.quad(s, s + 1, s + 2, s + 3); } };
    frameAt(uEA, F); const ey = F.pos.y, ez = F.pos.z; wallHole(g1, 'x', HALL.x + HALL.sx / 2 + 2, HALL.z - HALL.sz / 2, HALL.z + HALL.sz / 2, HALL.y - 1, HALL.ceil, ez - 4.6, ez + 4.6, ey - 1.8, ey + 3.4, -1);
    frameAt(uSB, F); const ny = F.pos.y, nx = F.pos.x; wallHole(g2, 'z', HALL.z + HALL.sz / 2 + 0, HALL.x - HALL.sx / 2, HALL.x + HALL.sx / 2 + 2, HALL.y - 1, HALL.ceil, nx - 4.6, nx + 4.6, ny - 1.8, ny + 3.4, -1);
    const m1 = add(new T.Mesh(g1.build(), strata), 'corridorA', 'corrA'); const m2 = add(new T.Mesh(g2.build(), strata), 'corridorB', 'corrB'); m1.frustumCulled = m2.frustumCulled = false; }

  /* ---------- the silicon die under a microscope key light: mirror-flat silicon, functional blocks drawn as a floorplan
     (memory arrays = fine uniform grids, logic = dense irregular cells), thin-film colours that shift with angle, bond pads + gold wires ---------- */
  { const dx0 = HALL.x - 45, dx1 = HALL.x + 45, dz0 = HALL.z - 42, dz1 = HALL.z + 42, y = HALL.y, DW = dx1 - dx0, DD = dz1 - dz0;
    const N = 2048, px = N / DW, pz = N / DD, ring = 3.2, pitch = 1.8;
    // floorplan: guillotine split of the core into blocks with routing channels
    const rects = []; const split = (x0, z0, x1, z1, d) => { const w = x1 - x0, h = z1 - z0; if (d > 4 || (w < 22 && h < 22 && d > 1 && R() < 0.55) || (w < 12 || h < 12)) { rects.push([x0, z0, x1, z1]); return; }
      const alongX = w > h ? true : w < h ? false : R() < 0.5; const f = 0.3 + R() * 0.4;
      if (alongX) { const m = x0 + w * f; split(x0, z0, m - 0.4, z1, d + 1); split(m + 0.4, z0, x1, z1, d + 1); } else { const m = z0 + h * f; split(x0, z0, x1, m - 0.4, d + 1); split(x0, m + 0.4, x1, z1, d + 1); } };
    split(dx0 + ring + 0.8, dz0 + ring + 0.8, dx1 - ring - 0.8, dz1 - ring - 0.8, 0);
    const kinds = rects.map(() => { const r = R(); return r < 0.38 ? 0 : r < 0.82 ? 1 : 2; });   // 0 memory array, 1 logic, 2 analog / misc
    const film = rects.map(() => 0.15 + R() * 0.7);
    const [c, x] = canvas(N, N); const img = x.createImageData(N, N), d = img.data;
    const [rc, rx] = canvas(512, 512); const rimg = rx.createImageData(512, 512), rd = rimg.data;   // G = roughness
    const [tc, tx] = canvas(512, 512); const timg = tx.createImageData(512, 512), td = timg.data;    // film thickness
    const kindAt = new Int16Array(N * N).fill(-1);
    rects.forEach(([x0, z0, x1, z1], k) => { const i0 = Math.round((x0 - dx0) * px), i1 = Math.round((x1 - dx0) * px), j0 = Math.round((z0 - dz0) * pz), j1 = Math.round((z1 - dz0) * pz);
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) kindAt[j * N + i] = k; });
    const H = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 4, k = kindAt[j * N + i], wx = i / px, wz = j / pz; let v = 150, tint = 0;
      if (wx < ring || wz < ring || wx > DW - ring || wz > DD - ring) v = 128 + ((Math.floor(i / 3) & 1) ? 4 : -4);          // I/O ring: rows of I/O cells
      else if (k < 0) v = 188;                                                                                                // routing channels
      else if (kinds[k] === 0) { v = 116 + ((j & 1) ? -3 : 3) + H(i >> 6, j >> 6) * 5;   // bit-cell grid
        if (wx + dx0 - rects[k][0] < 1.0 || wz + dz0 - rects[k][1] < 0.7) v = 150 + H(i >> 1, j >> 1) * 30; }              // decoders along two sides
      else if (kinds[k] === 1) { const r3 = (j / 3) | 0, w = 2 + ((H(r3, 7) * 4) | 0); const h = H(i, j) * 0.45 + H(((i + r3 * 13) / w) | 0, r3) * 0.55; v = 134 + h * 40 + ((j % 3) === 0 ? -5 : 0); }   // standard-cell rows: fine, irregular
      else { const bx = (i + ((H(j >> 5, 3) * 40) | 0)) >> 5, by = j >> 5; v = 152 + H(bx, by) * 30 + H(i >> 1, j >> 1) * 8; tint = 10; }   // analog macros: irregular blocks, no regular grid
      if (wx > ring && wz > ring && wx < DW - ring && wz < DD - ring && (wz % 4.0) < 0.42) v += 10;                          // top-metal power straps, wide and faint
      d[o] = v - 3; d[o + 1] = v; d[o + 2] = v + 6 - tint; d[o + 3] = 255;
    }
    // bond pads (aluminium, darker passivation opening edge) around the ring
    const pads = []; for (const side of [0, 1, 2, 3]) { const len = side < 2 ? DW : DD, n = Math.floor((len - 2 * ring) / pitch);
      for (let q = 0; q < n; q++) { const a = ring + (q + 0.5) * (len - 2 * ring) / n, inset = 1.5; const P = side === 0 ? [dx0 + a, dz0 + inset] : side === 1 ? [dx0 + a, dz1 - inset] : side === 2 ? [dx0 + inset, dz0 + a] : [dx1 - inset, dz0 + a]; pads.push([P[0], P[1], side, q]); } }
    for (const [cx, cz] of pads) { const i0 = Math.round((cx - dx0 - 0.55) * px), j0 = Math.round((cz - dz0 - 0.55) * pz), si = Math.round(1.1 * px), sj = Math.round(1.1 * pz);
      for (let j = j0; j < j0 + sj; j++) for (let i = i0; i < i0 + si; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const o = (j * N + i) * 4, e = Math.min(i - i0, j - j0, i0 + si - 1 - i, j0 + sj - 1 - j); const v = e < 2 ? 96 : 196 + H(i, j) * 10; d[o] = v; d[o + 1] = v; d[o + 2] = v + 3; } }
    x.putImageData(img, 0, 0);
    for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const k = kindAt[(j * 4) * N + i * 4], wx = i / 512 * DW, wz = j / 512 * DD, edge = wx < ring || wz < ring || wx > DW - ring || wz > DD - ring;
      const r = edge ? 0.16 : k < 0 ? 0.07 : kinds[k] === 0 ? 0.2 : kinds[k] === 1 ? 0.1 : 0.14; const o = (j * 512 + i) * 4; rd[o] = 0; rd[o + 1] = r * 255; rd[o + 2] = 0; rd[o + 3] = 255;
      const f = edge ? 0.05 : k < 0 ? 0.35 : film[k]; const t = Math.max(0, Math.min(1, f + (N2(i * 0.02, j * 0.02) - 0.5) * 0.25)); td[o] = td[o + 1] = td[o + 2] = t * 255; td[o + 3] = 255; }
    rx.putImageData(rimg, 0, 0); tx.putImageData(timg, 0, 0);
    const dieTex = ctex(c, { wrap: false }), roughTex = ctex(rc, { srgb: false, wrap: false }), thick = ctex(tc, { srgb: false, wrap: false });
    // canvas row 0 = dz0 (flipY on): uv.y = 1 - (z - dz0) / DD
    const gb = new GB(); const n = 8; const base = gb.vc;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const xx = dx0 + DW * i / n, zz = dz0 + DD * j / n; gb.v(xx, y, zz, 0, 1, 0, [1, 1, 1], i / n, 1 - j / n, [1, 1]); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; gb.quad(a, a + n + 1, a + n + 2, a + 1); }
    const g = gb.build(); g.deleteAttribute('aMR'); g.deleteAttribute('color');
    const dieMat = new T.MeshPhysicalMaterial({ color: 0xa4a9b2, map: dieTex, metalness: 0.6, roughness: 1, roughnessMap: roughTex, iridescence: 0.45, iridescenceIOR: 1.46, iridescenceThicknessRange: [120, 320], iridescenceThicknessMap: thick, envMapIntensity: 1.0 });
    dieMat.customProgramCacheKey = () => 'phone-die2';
    add(new T.Mesh(g, dieMat), 'die', 'hall'); out.dieMat = dieMat;
    // gold bond wires: ball bond on the pad, a loop that rises and arcs out, stitch on a gold finger of the package substrate
    const yS = y - 0.8;
    pads.forEach(([cx, cz, side, q]) => { if (E.pathDist(cx, cz, -20) < 4.5) return;
      const ox = side === 2 ? -1 : side === 3 ? 1 : 0, oz = side === 0 ? -1 : side === 1 ? 1 : 0, far = q % 2 ? 5.6 : 4.2, rise = q % 2 ? 2.1 : 1.6;
      const fx = cx + ox * (far + 1.5), fz = cz + oz * (far + 1.5);
      const cur = new T.CatmullRomCurve3([new T.Vector3(cx, y + 0.05, cz), new T.Vector3(cx + ox * 0.05, y + rise, cz + oz * 0.05), new T.Vector3(cx + ox * far * 0.45, y + rise * 0.95, cz + oz * far * 0.45), new T.Vector3(fx - ox * 0.9, yS + 0.45, fz - oz * 0.9), new T.Vector3(fx, yS + 0.04, fz)]);
      addGeo(misc, new T.TubeGeometry(cur, 14, 0.07, 5, false), null, C_GOLD, [1, 0.28]);
      const bb = new T.SphereGeometry(0.17, 8, 5, 0, 6.29, 0, 1.7); bb.scale(1, 0.6, 1); bb.translate(cx, y, cz); addGeo(misc, bb, null, C_GOLD, [1, 0.3]);
      rbox(misc, { c: [fx + ox * 0.3, yS + 0.02, fz + oz * 0.3], s: ox ? [1.6, 0.05, 0.55] : [0.55, 0.05, 1.6], r: 0.01, col: C_GOLD, mr: [1, 0.3] });
      if (q % 5 === 0) out.glints = (out.glints || []).concat([[cx + ox * far * 0.4, y + rise, cz + oz * far * 0.4, ox * 0.3, 1, oz * 0.3]]); });
    // die edge (silicon side wall) and the package substrate around it
    rbox(misc, { c: [HALL.x, y - 0.4, HALL.z], s: [90.2, 0.8, 84.2], r: 0.1, col: lin('#4a4f5c'), mr: [1, 0.35], skip: [2] });
    const sg = new GB(); rbox(sg, { c: [HALL.x, y - 0.9, HALL.z], s: [HALL.sx + 40, 0.2, HALL.sz + 40], r: 0.05, col: lin('#2a2a1a'), mr: [0, 0.7] }); out.hallFloor = sg;
    // ceiling of the hall: the inside of the package
    rbox(moldGB, { c: [HALL.x, HALL.ceil + 0.5, HALL.z], s: [HALL.sx + 6, 1, HALL.sz + 6], r: 0.1, col: [0.5, 0.5, 0.55], mr: [0, 1] });
  }

  /* ---------- memory package, cut open: stacked dies on a staircase, gold bond wires like bridges ---------- */
  { const z0 = MEM.z - MEM.sz / 2, z1 = MEM.z + MEM.sz / 2, x0 = MEM.x - MEM.sx / 2, y0 = MEM.stand + 1.2;
    const dies = new GB(); const nD = 8, dt = 0.62, daf = 0.16, step = 1.35;
    for (let i = 0; i < nD; i++) { const yb = y0 + i * (dt + daf); const xl = x0 + 2.6 + i * step, xr = MEM.x + MEM.sx / 2 - 2.2;
      rbox(misc, { c: [(xl + xr) / 2, yb + daf / 2, (z0 + 0.8 + z1 - 2) / 2], s: [xr - xl, daf, z1 - 2 - z0 - 0.8], r: 0.02, col: [0.02, 0.02, 0.025], mr: [0, 0.8] });
      rbox(dies, { c: [(xl + xr) / 2, yb + daf + dt / 2, (z0 + 0.8 + z1 - 2) / 2], s: [xr - xl, dt, z1 - 2 - z0 - 0.8], r: 0.05, col: (x, y, z, nx, ny) => ny > 0.6 ? [0.5, 0.52, 0.56] : [0.2, 0.205, 0.215], mr: (x, y, z, nx, ny) => ny > 0.6 ? [1, 0.16] : [0.55, 0.55] });
      // bond pads + wires to the substrate fingers
      for (let k = 0; k < 9; k++) { const z = z0 + 1.6 + k * 0.95; if (z > z0 + 9.5) break; const yt = yb + daf + dt; const pad = new T.Vector3(xl + 0.45, yt + 0.02, z);
        const fx = x0 + 0.9 + (k % 2) * 0.35, fin = new T.Vector3(fx, y0 + 0.02, z);
        const loopH = 1.1 + i * 0.12; const cur = new T.CatmullRomCurve3([pad, new T.Vector3(pad.x - 0.1, yt + loopH, z), new T.Vector3((pad.x + fx) / 2 - 0.4, yt + loopH * 0.85 - i * 0.05, z), new T.Vector3(fx + 0.35, y0 + 0.9, z), fin]);
        const tg = new T.TubeGeometry(cur, 18, 0.055, 5, false); addGeo(misc, tg, null, C_GOLD, [1, 0.2]);
        const bb = new T.SphereGeometry(0.13, 8, 5); bb.translate(pad.x, pad.y + 0.03, z); addGeo(misc, bb, null, C_GOLD, [1, 0.2]);
        rbox(misc, { c: [pad.x, yt + 0.01, z], s: [0.5, 0.03, 0.5], r: 0.01, col: lin('#d8dbe0'), mr: [1, 0.3] });
        rbox(misc, { c: [fx, y0 + 0.02, z], s: [1.1, 0.05, 0.42], r: 0.01, col: C_GOLD, mr: [1, 0.25] });
        if (k % 2 === 0) out.glints = (out.glints || []).concat([[pad.x - 0.3, yt + loopH, z, 0, 1, 0]]); }
    }
    // the remaining (rear) half of the mould block, plus the end walls
    rbox(moldGB, { c: [MEM.x, (y0 + 12.5) / 2, (z0 + 9 + z1) / 2], s: [MEM.sx, 12.5 - y0, z1 - z0 - 9], r: 0.2, col: [1, 1, 1], mr: [0, 1] });
    rbox(moldGB, { c: [MEM.x + MEM.sx / 2 - 1.1, (y0 + 12.5) / 2, (z0 + z1) / 2], s: [2.2, 12.5 - y0, MEM.sz], r: 0.2, col: [1, 1, 1], mr: [0, 1] });
    const dm = vmat({ env: 1.1, iridescence: true, params: { iridescence: 0.35, iridescenceIOR: 1.5, iridescenceThicknessRange: [300, 520] } });
    const dg = dies.build(); add(new T.Mesh(dg, dm), 'memDies', 'board');
  }

  /* ---------- the inside of the back cover, far above the board: dark graphite sheet, a few ribs; open on the -x side where the light comes in ---------- */
  { const cy = 36, cx0 = -150, cx1 = 112, cz0 = -86, cz1 = 128, NX = 40, NZ = 32, base = misc.vc;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = cx0 + (cx1 - cx0) * i / NX, z = cz0 + (cz1 - cz0) * j / NZ;
      const m = 0.75 + 0.5 * N2(x * 0.05, z * 0.05), spillK = 1 + 5 * Math.exp(-(x - cx0) / 28); const v = 0.016 * m * spillK;
      misc.v(x, cy, z, 0, -1, 0, [v, v * 0.97, v * 0.93], 0, 0, [0, 0.62]); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = base + j * (NX + 1) + i; misc.quad(a, a + 1, a + NX + 2, a + NX + 1); }
    for (const z of [-40, 10, 60, 104]) rbox(misc, { c: [(cx0 + cx1) / 2 + 4, cy - 0.9, z], s: [cx1 - cx0 - 8, 1.8, 2.4], r: 0.3, col: [0.02, 0.02, 0.021], mr: [0, 0.5] });
    rbox(misc, { c: [cx0 + 3, cy - 1.6, (cz0 + cz1) / 2], s: [6, 3.2, cz1 - cz0], r: 0.4, col: [0.03, 0.03, 0.032], mr: [1, 0.45] });   // the cover's edge lip, lit from the gap
  }

  /* ---------- aluminium side frame with an antenna split, spring contact, coax ---------- */
  { const gb = new GB(); const fz = FRAME.z, t = FRAME.t, y0 = -BOARD.thick, y1 = FRAME.top, gap = 1.6;
    const seg = (xa, xb) => rbox(gb, { c: [(xa + xb) / 2, (y0 + y1) / 2, fz + t / 2], s: [xb - xa, y1 - y0, t], r: 0.6, col: [1, 1, 1], mr: [1, 1] });
    seg(FRAME.x0, ANT.x - gap / 2); seg(ANT.x + gap / 2, 120); seg(120 + gap, FRAME.x1);
    // machined screw bosses and a rib along the inner face
    for (const bx of [-120, -64, 40, 86, 160, 236]) { const cy = new T.CylinderGeometry(2.2, 2.4, 9, 20); cy.translate(bx, y0 + 4.5, fz - 1.6); addGeo(gb, cy, null, [1, 1, 1], [1, 1]); }
    rbox(gb, { c: [(FRAME.x0 + FRAME.x1) / 2, 6.5, fz - 0.5], s: [FRAME.x1 - FRAME.x0, 1.2, 1.2], r: 0.3, col: [1, 1, 1], mr: [1, 1] });
    for (let i = 0; i < gb.vc; i++) { gb.uv[i * 2] = gb.p[i * 3] / 14 + gb.p[i * 3 + 2] / 14; gb.uv[i * 2 + 1] = gb.p[i * 3 + 1] / 6; }
    const br = ctex(brushedCanvas(64, 1024, 120, 90, 21), { srgb: false });
    const fm = new T.MeshStandardMaterial({ color: 0xb4b9c1, metalness: 1, roughness: 0.5, roughnessMap: br, envMapIntensity: 1.0 });
    const g = gb.build(); g.deleteAttribute('color'); add(new T.Mesh(g, fm), 'frame', 'frame');
    // antenna split filled with white polymer
    rbox(misc, { c: [ANT.x, (y0 + y1) / 2, fz + t / 2], s: [gap + 0.1, y1 - y0 - 0.05, t - 0.05], r: 0.3, col: lin('#dcdcd6'), mr: [0, 0.35] });
    rbox(misc, { c: [120 + gap / 2, (y0 + y1) / 2, fz + t / 2], s: [gap + 0.1, y1 - y0 - 0.05, t - 0.05], r: 0.3, col: lin('#dcdcd6'), mr: [0, 0.35] });
    // gold spring finger from the board feed pad to the frame
    const sx = ANT.x + 4.5; const sp = new T.CatmullRomCurve3([new T.Vector3(sx, 0.1, fz - 7), new T.Vector3(sx, 0.4, fz - 4.5), new T.Vector3(sx, 3.2, fz - 3.8), new T.Vector3(sx, 4.4, fz - 1.2), new T.Vector3(sx, 4.2, fz - 0.15)]);
    for (const o of [-0.5, 0, 0.5]) { const tg = new T.TubeGeometry(sp, 30, 0.22, 6, false); tg.translate(o, 0, 0); addGeo(misc, tg, null, C_GOLD, [1, 0.2]); }
    rbox(misc, { c: [sx, 0.1, fz - 7], s: [3, 0.2, 3.2], r: 0.05, col: C_GOLD, mr: [1, 0.25] });
    // coax connector + cable
    const cx = ANT.x + 13, cz = fz - 9; const ring = new T.CylinderGeometry(1.5, 1.6, 1.6, 28, 1, true); ring.translate(cx, 0.8, cz); addGeo(misc, ring, null, C_GOLD, [1, 0.22]);
    const pin = new T.CylinderGeometry(0.3, 0.3, 1.3, 10); pin.translate(cx, 0.65, cz); addGeo(misc, pin, null, C_GOLD, [1, 0.2]);
    rbox(misc, { c: [cx, 0.2, cz], s: [4.2, 0.4, 4.2], r: 0.1, col: lin('#e8e2d6'), mr: [0, 0.5] });
    const cab = new T.CatmullRomCurve3([new T.Vector3(cx, 2.0, cz), new T.Vector3(cx + 3, 1.2, cz - 4), new T.Vector3(cx + 18, 1.1, cz - 10), new T.Vector3(cx + 40, 1.1, cz - 9), new T.Vector3(cx + 70, 1.1, cz - 14)]);
    addGeo(misc, new T.TubeGeometry(cab, 60, 1.0, 10, false), null, lin('#151515'), [0, 0.45]);
    out.glints = (out.glints || []).concat([[sx, 4.4, fz - 1.2, 0, 1, -0.3], [cx + 1.5, 1.6, cz, 0.6, 0.8, 0]]);
    // calm radio waves: faint rings spreading slowly from the feed
    const rg = new T.BufferGeometry(); const NR = 4, SEG = 96; const pos = [], idx = [], ri = [];
    for (let r = 0; r < NR; r++) for (let s = 0; s <= SEG; s++) { const a = s / SEG * Math.PI * 2; for (const k of [0.985, 1.015]) { pos.push(Math.cos(a) * k, 0, Math.sin(a) * k); ri.push(r, k); } }
    for (let r = 0; r < NR; r++) for (let s = 0; s < SEG; s++) { const b = (r * (SEG + 1) + s) * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rg.setAttribute('aR', new T.Float32BufferAttribute(ri, 2)); rg.setIndex(idx);
    const rm = new T.ShaderMaterial({ uniforms: { uTime: E.uTime, uFogC: E.fogC, uFogD: E.fogD }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: `attribute vec2 aR; uniform float uTime; varying float vA; varying float vD;
      void main(){ float ph = fract(uTime * 0.09 + aR.x / 4.0); float rad = 2.0 + ph * 46.0; vec3 p = position * vec3(rad, 1.0, rad); p.xz += normalize(position.xz) * (aR.y - 1.0) * 30.0 * (0.4 + ph);
        vA = sin(ph * 3.14159) * (1.0 - ph); vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; varying float vD; uniform vec3 uFogC; uniform float uFogD; void main(){ float f = exp(-uFogD*uFogD*vD*vD); gl_FragColor = vec4(vec3(0.35, 0.85, 1.0) * vA * 0.55 * f, 1.0); }` });
    const rings = new T.Mesh(rg, rm); rings.position.set(sx, 2.2, fz - 6); rings.frustumCulled = false; add(rings, 'radio', 'frame');
  }

  /* ---------- OLED screen: diamond subpixels showing a giant home screen ---------- */
  { const W = SCREEN.x1 - SCREEN.x0, D = SCREEN.z1 - SCREEN.z0; const g = new T.PlaneGeometry(W, D, 1, 1); g.rotateX(-Math.PI / 2); g.translate((SCREEN.x0 + SCREEN.x1) / 2, SCREEN.y, (SCREEN.z0 + SCREEN.z1) / 2);
    const sm = new T.ShaderMaterial({ uniforms: { uTime: E.uTime, uFogC: E.fogC, uFogD: E.fogD, uP: { value: 0.62 } }, extensions: { derivatives: true },
      vertexShader: `varying vec3 vW; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz * ${WSI}; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vW; varying float vD; uniform float uTime; uniform vec3 uFogC; uniform float uFogD; uniform float uP;
      float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
      vec3 image(vec2 w){
        vec2 q = w * 0.012; float t = uTime * 0.01;
        vec3 top = vec3(0.10, 0.06, 0.32), mid = vec3(0.85, 0.30, 0.42), bot = vec3(0.98, 0.62, 0.28);
        float g = clamp((w.y - 170.0) / 190.0 + 0.08 * sin(q.x * 2.0 + t), 0.0, 1.0);
        vec3 c = mix(bot, mid, smoothstep(0.0, 0.5, g)); c = mix(c, top, smoothstep(0.45, 1.0, g));
        // app icons: rounded squares on a grid
        vec2 cell = vec2(46.0, 46.0); vec2 id = floor((w - vec2(-10.0, 182.0)) / cell); vec2 lp = mod(w - vec2(-10.0, 182.0), cell) - cell * 0.5;
        float d = rbox(lp, vec2(15.0), 6.0);
        float h = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5);
        vec3 ic = h < 0.2 ? vec3(0.2, 0.75, 0.35) : h < 0.4 ? vec3(0.15, 0.45, 0.95) : h < 0.6 ? vec3(0.98, 0.98, 0.98) : h < 0.8 ? vec3(0.98, 0.78, 0.15) : vec3(0.95, 0.25, 0.25);
        float inIcon = (1.0 - smoothstep(-0.5, 0.5, d)) * step(id.y, 2.5) * step(-0.5, id.y);
        c = mix(c, ic, inIcon);
        c = mix(c, vec3(1.0), (1.0 - smoothstep(-0.4, 0.4, rbox(lp - vec2(0.0, 2.0), vec2(5.0, 5.0), 2.5))) * inIcon * step(0.6, h) * 0.0);
        return c;
      }
      void main(){
        vec2 q = vW.xz / uP; vec2 fw = fwidth(q); float px = max(fw.x, fw.y);
        vec3 img = image(vW.xz);
        vec2 f = fract(q) - 0.5;
        // green: small ovals at pixel centres, alternating tilt
        vec2 id = floor(q); float par = mod(id.x + id.y, 2.0);
        vec2 gr = f; gr = par > 0.5 ? vec2(gr.x + gr.y, gr.x - gr.y) * 0.7071 : vec2(gr.x - gr.y, gr.x + gr.y) * 0.7071;
        float gd = length(gr * vec2(1.0, 1.9)) - 0.17;
        // red / blue: larger diamonds on pixel corners, checkerboard
        vec2 cq = q + 0.5; vec2 cf = fract(cq) - 0.5; vec2 cid = floor(cq); float cp = mod(cid.x + cid.y, 2.0);
        float dd = (abs(cf.x) + abs(cf.y)) - (cp > 0.5 ? 0.26 : 0.3);
        float aa = px * 1.2 + 0.02;
        float G = 1.0 - smoothstep(-aa, aa, gd), RB = 1.0 - smoothstep(-aa, aa, dd);
        vec3 sub = vec3(1.0, 0.07, 0.04) * img.r * RB * (1.0 - cp) * 1.7 + vec3(0.06, 0.25, 1.0) * img.b * RB * cp * 1.6 + vec3(0.12, 1.0, 0.2) * img.g * G * 1.4;
        vec3 avg = img * vec3(0.18, 0.16, 0.17);
        vec3 col = mix(sub, avg * 0.75, smoothstep(0.1, 0.75, px)) + img * 0.035;   // soft glow between subpixels, earlier fade to the average: calmer pattern
        float fo = 1.0 - exp(-uFogD * uFogD * vD * vD); col = mix(col, uFogC, fo);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    add(new T.Mesh(g, sm), 'screen', 'screen');
    // the cover glass above: faint reflections
    const gg = new T.PlaneGeometry(W, D); gg.rotateX(Math.PI / 2); gg.translate((SCREEN.x0 + SCREEN.x1) / 2, SCREEN.y + 7.5, (SCREEN.z0 + SCREEN.z1) / 2);
    const gm = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 2.2 });
    add(new T.Mesh(gg, gm), 'glass', 'screen');
  }

  /* ---------- battery: a giant jelly roll of electrode foils and separator ---------- */
  { const ri = rollInfo(), p = ri.p, cy = ri.cy, a = BATT.a, t = BATT.t, Bx = BATT.x, zf = BATT.zf, zb = BATT.zb;
    const st = (r, w) => { const P = 4 * a + 2 * Math.PI * r; let s = w * P;
      if (s < a) return [s, -r, 0, -1]; s -= a;
      if (s < Math.PI * r) { const f = -Math.PI / 2 + s / r; return [a + r * Math.cos(f), r * Math.sin(f), Math.cos(f), Math.sin(f)]; } s -= Math.PI * r;
      if (s < 2 * a) return [a - s, r, 0, 1]; s -= 2 * a;
      if (s < Math.PI * r) { const f = Math.PI / 2 + s / r; return [-a + r * Math.cos(f), r * Math.sin(f), Math.cos(f), Math.sin(f)]; } s -= Math.PI * r;
      return [-a + s, -r, 0, -1]; };
    const gb = new GB();
    const COAT = [lin('#3e4044'), lin('#2a2b2e')], FOIL = [lin('#c87440'), lin('#c9ccd0')], SEP = lin('#d9e0e2');
    for (let sheet = 0; sheet < 2; sheet++) {
      const off = sheet * p / 2, NSm = BATT.turns * 160 + 1; const prof = [];
      for (let i = 0; i < NSm; i++) { const th = i / (NSm - 1) * BATT.turns; const r = BATT.r0 + p * th + off; const s = st(r, th % 1 === 0 && i > 0 ? 0.99999 : th % 1); prof.push(s); }
      // inner + outer faces extruded along z
      for (const side of [-1, 1]) { const base = gb.vc; const col = COAT[sheet], mr = sheet ? [0.25, 0.62] : [0.45, 0.38];
        for (const pz of prof) { const x = Bx + pz[0] + pz[2] * side * t / 2, y = cy + pz[1] + pz[3] * side * t / 2;
          gb.v(x, y, zf, pz[2] * side, pz[3] * side, 0, col, 0, 0, mr); gb.v(x, y, zb, pz[2] * side, pz[3] * side, 0, col, 0, 0, mr); }
        for (let i = 0; i < prof.length - 1; i++) { const q = base + i * 2; if (side > 0) gb.quad(q, q + 1, q + 3, q + 2); else gb.quad(q, q + 2, q + 3, q + 1); } }
      // cut faces at both ends: separator / coating / foil / coating / separator
      const bands = [[0, 0.08, SEP, [0, 0.4]], [0.08, 0.42, COAT[sheet], [0, 0.7]], [0.42, 0.58, FOIL[sheet], [1, 0.3]], [0.58, 0.92, COAT[sheet], [0, 0.7]], [0.92, 1, SEP, [0, 0.4]]];
      for (const [zz, nz] of [[zf, 1], [zb, -1]]) for (const [f0, f1, col, mr] of bands) { const base = gb.vc;
        for (const pz of prof) for (const f of [f0, f1]) { const o = (f - 0.5) * t; gb.v(Bx + pz[0] + pz[2] * o, cy + pz[1] + pz[3] * o, zz, 0, 0, nz, col, 0, 0, mr); }
        for (let i = 0; i < prof.length - 1; i++) { const q = base + i * 2; if (nz > 0) gb.quad(q, q + 1, q + 3, q + 2); else gb.quad(q, q + 2, q + 3, q + 1); } }
    }
    const bm = vmat({ env: 0.9, patch: sh => { wpPatch(sh); sh.uniforms.uTime = E.uTime; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float w = 0.5 + 0.5 * sin(vWP.z * 0.11 + vWP.y * 0.05 - uTime * 0.9); totalEmissiveRadiance += vec3(0.30, 0.32, 0.34) * (0.01 + 0.02 * w * w) * step(vMR.x, 0.6) * step(0.3, vMR.y); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 g = vWP.xz * 9.0 + vWP.y * 4.0; vec2 i = floor(g), f = fract(g); f = f * f * (3.0 - 2.0 * f); float a = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5), b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233))) * 43758.5), c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233))) * 43758.5), d = fract(sin(dot(i + vec2(1.0), vec2(12.9898, 78.233))) * 43758.5); float h = mix(mix(a, b, f.x), mix(c, d, f.x), f.y); diffuseColor.rgb *= 0.8 + 0.45 * h * step(0.3, vMR.y); }'); } });
    add(new T.Mesh(gb.build(), bm), 'roll', 'batt');
    // pouch skin: aluminium laminate wrapped around the roll with soft wrinkles, cut away at both ends so you can ride in and out
    { const sk = new GB(), rr = ri.rMax + 0.7, NA = 220, z0 = zb + 3, z1 = zf - 7, NZ = Math.ceil((z1 - z0) / 1.2); const C = lin('#a7abb2'), MR = [1, 0.36];
      const ring = []; for (let i = 0; i <= NA; i++) ring.push(st(rr, i / NA));
      for (let j = 0; j <= NZ; j++) { const zz = z0 + (z1 - z0) * j / NZ; const wr = Math.max(0, Math.min(1, (zz - z0) / 4, (z1 - zz) / 4));
        for (let i = 0; i <= NA; i++) { const q = ring[i]; const w1 = N2(i * 0.11, zz * 0.09), w2 = N2(i * 0.31 + 50, zz * 0.23 + 9); const bump = (w1 - 0.5) * 0.5 + (w2 - 0.5) * 0.25;
          const nx = q[2] + (N2(i * 0.11 + 0.3, zz * 0.09) - w1) * 2.2, ny = q[3] + (N2(i * 0.31 + 50, zz * 0.23 + 9.2) - w2) * 1.5, nz = (w1 - 0.5) * 0.25; const l = Math.hypot(nx, ny, nz);
          const sh = 0.75 + 0.25 * Math.min(1, (q[1] + rr) / rr);
          sk.v(Bx + q[0] + q[2] * bump * wr, cy + q[1] + q[3] * bump * wr, zz, nx / l, ny / l, nz / l, [C[0] * sh, C[1] * sh, C[2] * sh], 0, 0, MR); } }
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i; sk.quad(a, a + 1, a + NA + 2, a + NA + 1); }
      // folded seal flange along the top, like a real pouch cell
      rbox(sk, { c: [Bx, cy + rr + 0.9, (z0 + z1) / 2], s: [3.2, 1.6, z1 - z0], r: 0.3, col: lin('#b9bdc4'), mr: [1, 0.3] });
      add(new T.Mesh(sk.build(), vmat({ env: 1.1, params: { side: T.DoubleSide } })), 'pouchSkin', 'batt'); out.spots = Object.assign(out.spots || {}, { pouch: [Bx - a - rr * 0.7, cy + rr * 0.7, z1 - 4] }); }
    // pouch floor (aluminium laminate)
    const fg = new GB(); rbox(fg, { c: [Bx, -0.2, (zf + zb) / 2 + 4], s: [2 * (a + ri.rMax) + 20, 0.4, zf - zb + 40], r: 0.1, col: lin('#9aa0a8'), mr: [1, 0.42] }); out.pouch = fg;
    // lithium ions drifting across the gap (very slow, soft)
    const NI = 420, ip = new Float32Array(NI * 3), is = new Float32Array(NI); const top = ri.slotY + 1.35, bot = ri.slotY - 1.35;
    for (let i = 0; i < NI; i++) { ip[i * 3] = Bx + (R() - 0.5) * 2 * a * 0.95; ip[i * 3 + 1] = 0; ip[i * 3 + 2] = zb + R() * (zf - zb); is[i] = R(); }
    const ig = new T.BufferGeometry(); ig.setAttribute('position', new T.BufferAttribute(ip, 3)); ig.setAttribute('aSeed', new T.BufferAttribute(is, 1));
    const imat = new T.ShaderMaterial({ uniforms: { uTime: E.uTime, uTop: { value: top }, uBot: { value: bot }, uFogC: E.fogC, uFogD: E.fogD, uScale: E.pointScale }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uTime, uTop, uBot, uScale; varying float vA;
        void main(){ float ph = fract(uTime * 0.05 + aSeed * 7.0); vec3 p = position; p.y = mix(uTop, uBot, ph); p.x += sin(uTime * 0.3 + aSeed * 40.0) * 0.4;
          vA = sin(ph * 3.14159); vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; vA *= exp(-${(0.0004 / WS / WS).toFixed(6)} * d * d);
          gl_PointSize = clamp(${(0.12 * WS).toFixed(4)} * uScale / d, 1.5, 9.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0; float a = exp(-r * 3.0) * vA; gl_FragColor = vec4(vec3(0.78, 0.86, 0.9) * a * 0.32, 1.0); }` });
    const ions = new T.Points(ig, imat); ions.frustumCulled = false; add(ions, 'ions', 'batt');
  }
  return out;
}

/* ---------- sky dome, dust motes, glints (shared by all sets) ---------- */
export function buildAtmos(ctx, E, glints, root) {
  const { THREE: T, scene } = ctx; const R = rng(9); const out = {};
  const sky = new T.Mesh(new T.SphereGeometry(360, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uBot: { value: new T.Color() }, uSun: { value: new T.Vector3(1, 0.2, 0) }, uSunC: { value: new T.Color() }, uGlow: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor, uBot, uSunC, uSun; uniform float uGlow;
      void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = y > 0.0 ? mix(uHor, uTop, pow(smoothstep(0.0, 0.7, y), 0.8)) : mix(uHor, uBot, smoothstep(0.0, -0.25, y));
        vec3 sd = normalize(uSun); float az = dot(normalize(d.xz + 1e-5), normalize(sd.xz + 1e-5));
        float slit = smoothstep(0.62, 0.97, az) * exp(-pow((y - 0.05) / 0.06, 2.0));
        float spill = smoothstep(0.1, 1.0, az) * exp(-pow((y - 0.03) / 0.22, 2.0));
        c += uSunC * (slit * 2.6 + spill * 0.22) * uGlow;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky); out.sky = sky;
  // dust motes lit by the low sun (forward scattering), wrapped around the rider
  const ND = 1400, dp = new Float32Array(ND * 3), ds = new Float32Array(ND); for (let i = 0; i < ND; i++) { dp[i * 3] = R(); dp[i * 3 + 1] = R(); dp[i * 3 + 2] = R(); ds[i] = R(); }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('aSeed', new T.BufferAttribute(ds, 1));
  const dm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: E.uTime, uCam: { value: new T.Vector3() }, uSun: E.sunDirU, uCol: { value: new T.Color() }, uAmt: { value: 1 }, uScale: E.pointScale },
    vertexShader: `attribute float aSeed; uniform float uTime, uAmt, uScale; uniform vec3 uCam, uSun; varying float vA;
      void main(){ const float S = ${WS.toFixed(3)}; const float B = 26.0 * S; vec3 p = position * B + vec3(sin(uTime * 0.05 + aSeed * 9.0) * 2.0, uTime * (0.05 + aSeed * 0.08), cos(uTime * 0.04 + aSeed * 5.0) * 2.0) * S;
        vec3 w = uCam + mod(p - uCam + B * 0.5, B) - B * 0.5; vec3 d = w - uCam; float r = length(d);
        float edge = 1.0 - smoothstep(B * 0.36, B * 0.5, max(abs(d.x), max(abs(d.y), abs(d.z))));
        float fwd = pow(max(dot(d / max(r, 0.001), normalize(uSun)), 0.0), 6.0);
        vA = edge * (0.12 + 1.6 * fwd) * uAmt * smoothstep(0.4 * S, 1.5 * S, r);
        vec4 mv = viewMatrix * vec4(w, 1.0); gl_PointSize = clamp((0.035 + aSeed * 0.04) * S * uScale / -mv.z, 2.0, 9.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; uniform vec3 uCol; void main(){ vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c,c) * 14.0) * vA; gl_FragColor = vec4(uCol * a, 1.0); }' });
  const dust = new T.Points(dg, dm); dust.frustumCulled = false; scene.add(dust); out.dust = dust;
  // glints: tiny sun sparkles on metal edges that come and go as you glide (view-dependent)
  const NG = glints.length, gp = new Float32Array(NG * 3), gn = new Float32Array(NG * 3);
  glints.forEach((g, i) => { gp.set([g[0], g[1], g[2]], i * 3); const l = Math.hypot(g[3], g[4], g[5]) || 1; gn.set([g[3] / l, g[4] / l, g[5] / l], i * 3); });
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(gp, 3)); gg.setAttribute('normal', new T.BufferAttribute(gn, 3));
  const gm = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending,
    uniforms: { uSun: E.sunDirU, uCol: { value: new T.Color() }, uAmt: { value: 1 }, uFogD: E.fogD, uScale: E.pointScale },
    vertexShader: `uniform vec3 uSun; uniform float uAmt, uFogD, uScale; varying float vA;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 V = normalize(cameraPosition - w.xyz); vec3 Rf = reflect(-normalize(uSun), normalize(normal));
        float s = pow(max(dot(Rf, V), 0.0), 28.0) * 0.8; vec4 mv = viewMatrix * w; float d = -mv.z; vA = s * uAmt * exp(-uFogD * uFogD * d * d);
        gl_PointSize = max(3.0, clamp(${(0.5 * WS).toFixed(3)} * uScale / d, 2.0, 26.0) * (0.4 + 0.6 * s)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; uniform vec3 uCol; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; float a = (exp(-r * r * 9.0) + 0.5 * exp(-abs(c.x) * 40.0) * (1.0 - r) + 0.5 * exp(-abs(c.y) * 40.0) * (1.0 - r)) * vA;
      gl_FragColor = vec4(uCol * a * 1.6, 1.0); }` });
  const gl = new T.Points(gg, gm); gl.frustumCulled = false; root.add(gl); out.glints = gl;
  return out;
}

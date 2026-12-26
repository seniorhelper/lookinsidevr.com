// The bees of the realistic hive: who is where comes from plan.js, how a body moves from acts.js and rig.js, how it looks from mats.js.
// Near bees are full models with a coat of fur and feet that hold on to the wax. Models change over in a soft mix of pixels (never by growing
// or switching), and every bee near the rider moves on every frame. What the rider can do with the bees: ../interact.js.
import * as THREE from 'three';
import { loadBees, makeMats, Draw, partsTexture, fanGeometry, quadGeometry, BASE } from './kit.js';
import { newPose, pose, FLOATS, PARTS, STANCE } from './rig.js';
import * as A from './acts.js';
import { loadPlan } from './planload.js';
import { buildBrood } from './brood.js';
import { cellAt as cellOf, cellIndex, heightAt, COLS, ROWS, toWorld, lowerEdge } from '../anchors.js';
import { makeUniforms } from '../glsl.js';
const { sin, cos, sqrt, abs, PI, max, min, floor } = Math, TAU = PI * 2, ss = A.ss, lerp = (a, b, k) => a + (b - a) * k;
const LIVE = 72, NEAR = 4.6, MID = 7.6, TINY = 11, TINY2 = 12.4, SMOOTH = 6.5, LOADS = [[.80, .34, .03], [.86, .50, .07], [.62, .22, .03], [.80, .62, .22], [.50, .42, .10], [.88, .42, .04]];

export async function buildBees(ctx, env) {
  const U = env.light || makeUniforms(env.uniforms.uTime), ver = env.version || new URL(import.meta.url).search, base = env.base || BASE, [D, plan] = env.data || await Promise.all([loadBees(base, ver), Promise.all([fetch(base + 'plan.json' + ver).then(r => r.json()), fetch(base + 'plan.bin' + ver).then(r => r.arrayBuffer())]).then(([j, b]) => loadPlan(j, b))]), RIG = D.meta.rig, group = new THREE.Group(); group.name = 'bees'; ctx.scene.add(group);
  const f = new Float64Array(FLOATS), P = { worker: newPose('worker'), queen: newPose('queen'), drone: newPose('drone') };

  /* ---------- far away bees play loops that are worked out once ---------- */
  const LOOPS = { walk: 24, rest: 24, head: 20, drink: 20, groom: 24, fan: 6, fly: 6, hang: 1 }, loopAt = {}; let rows = 0; for (const kind of ['worker', 'queen', 'drone']) for (const k in LOOPS) { if (kind !== 'worker' && k !== 'walk' && k !== 'rest') continue; loopAt[kind + k] = rows; rows += LOOPS[k] + 1; }
  // slow feeler loop that both the baked and the live bees play at the distance where they change over
  const calm = (p, q, k) => { p.breath = lerp(p.breath, .5 * sin(q * TAU * 3), k); for (let g = 0; g < 2; g++) { const o = g * 3; p.ant[o] = lerp(p.ant[o], .60 + .14 * sin(q * TAU + g * 2.2), k); p.ant[o + 1] = lerp(p.ant[o + 1], .42 + .10 * sin(q * TAU * 2 + g * 1.3), k); p.ant[o + 2] = lerp(p.ant[o + 2], 1.0 + .13 * sin(q * TAU + g * 3.1 + 1), k); } p.hy = lerp(p.hy, 0, k); p.hp = lerp(p.hp, 0, k); p.hr = lerp(p.hr, 0, k); };
  const HANG = [[.655, .054, .40], [-.17, .07, .47], [-.95, .030, .40]], HANGH = .405, PER = { hang: 1, rest: 4.6, head: TAU / 2.1, drink: TAU / 1.55, groom: 2 / .72, fan: 1, fly: 1 };
  function loopPose(kind, k, q, p) { const t = q * (PER[k] || 1); A.rest(p, kind); calm(p, k === 'walk' ? 0 : k === 'rest' ? q : 0, 1);
    if (k === 'walk') A.walkCycle(p, kind, q); else if (k === 'head') A.headIn(p, t, 0, 1); else if (k === 'drink') A.drink(p, t, 0, 1); else if (k === 'groom') A.groom(p, t, 0, 1); else if (k === 'fan') A.fan(p, t, 0, 1); else if (k === 'hang') { p.h = HANGH; for (let i = 0; i < 6; i++) { const H = HANG[i % 3]; p.feet[i * 3] = H[0]; p.feet[i * 3 + 1] = H[1]; p.feet[i * 3 + 2] = H[2] * (i > 2 ? 1 : -1); } } else if (k === 'fly') { p.h = 0; for (let i = 0; i < 6; i++) p.feet[i * 3 + 1] = 0; A.fly(p, t, 0, 1, 0); } }
  const farTex = partsTexture(rows); for (const kind of ['worker', 'queen', 'drone']) for (const k in LOOPS) { const r0 = loopAt[kind + k]; if (r0 === undefined) continue; for (let i = 0; i <= LOOPS[k]; i++) { loopPose(kind, k, i === LOOPS[k] ? 0 : i / LOOPS[k], P[kind]); pose(f, RIG[kind], P[kind]); farTex.image.data.set(f, (r0 + i) * FLOATS); } }
  farTex.needsUpdate = true;
  const liveTex = partsTexture(LIVE), live = liveTex.image.data, M = makeMats(U, D.tex, liveTex, D.meta.q); for (const m of [M.far, M.wingFar]) m.uniforms.uParts = { value: farTex };

  /* ---------- draws ---------- */
  const draws = [], mk = (name, mat, n, order) => { const d = new Draw(D, name, mat, n, order); d.mesh.name = 'bee-' + (typeof name === 'string' ? name : mat.name); group.add(d.mesh); draws.push(d); return d; };
  const W0 = mk('worker0', M.body, 16, 0), W1 = mk('worker1', M.body, 72, 0), W2 = mk('worker2', M.far, 400, 0), H0 = mk('worker0_fur', M.hair, 16, 1), H1 = mk('worker1_fur', M.hair, 72, 1);
  const Q = { queen: [mk('queen0', M.body, 1, 0), mk('queen1', M.body, 1, 0), mk('queen2', M.far, 1, 0), mk('queen0_fur', M.hair, 1, 1), mk('queen1_fur', M.hair, 1, 1)], drone: [mk('drone0', M.body, 3, 0), mk('drone1', M.body, 6, 0), mk('drone2', M.far, 8, 0), mk('drone0_fur', M.hair, 3, 1), mk('drone1_fur', M.hair, 6, 1), mk('drone3', M.far, 8, 0)], worker: [W0, W1, W2, H0, H1, mk('worker3', M.far, 700, 0)] }; Q.queen.push(mk('queen3', M.far, 1, 0));
  const V0 = mk('wing0', M.wing, 16, 5), V1 = mk('wing1', M.wing, 72, 5), V2 = mk('wing2', M.wingFar, 400, 5), L0 = mk('pollen0', M.load, 10, 0), L1 = mk('pollen1', M.load, 24, 0), FAN = mk(fanGeometry(), M.fan, 40, 6), SH = mk(quadGeometry(), M.shade, 1500, 2);

  /* ---------- who ---------- */
  const PL = {}; for (const c of env.COMBS) PL[c.id] = c; PL.BOARD = env.BOARD; { const C = env.ANCHORS.comb.chain; PL.CHAIN = { id: 'CHAIN', origin: [C.x, 0, C.z0], uAxis: [0, 0, 1], vAxis: [0, 1, 0], normal: [1, 0, 0] }; }
  const cell = {}, ix = {}, HX = [[1, 0], [.5, .8660254], [-.5, .8660254]];
  // put a foot on something solid: the rim of the cell under it, or the lid
  const footing = comb => o => { cellIndex(comb, o[0], o[1], ix); cellOf(comb, ix.i, ix.j, cell); if (cell.kind === 'none') return; if (cell.kind === 'capped' || cell.kind === 'honeycap') { o[2] = heightAt(comb, o[0], o[1]); return; }
    const dx = o[0] - cell.x, dy = o[1] - cell.y; let b = -1, bk = 0, bs = 1; for (let k = 0; k < 3; k++) { const d = dx * HX[k][0] + dy * HX[k][1]; if (abs(d) > b) { b = abs(d); bk = k; bs = d < 0 ? -1 : 1; } } const m = (.290 - b) * bs; o[0] += HX[bk][0] * m; o[1] += HX[bk][1] * m; o[2] = 0; };
  const surf = {}; for (const c of env.COMBS) surf[c.id] = footing(c);
  const lidUnder = (comb, x, y, c, s, len) => { let h = 0; for (let k = 0; k < 4; k++) { const q = .1 - k * len; h = max(h, heightAt(comb, x + c * q, y + s * q)); } return h; };
  const bees = [], byId = {}, rnd = k => { const s = sin(k * 91.7 + 13.1) * 43758.5453; return s - floor(s); };
  const add = o => { const n = bees.length; const b = { kind: 'worker', act: 'rest', walker: null, seed: rnd(n), tint: .84 + .30 * rnd(n + .5), load: null, row: -1, at: [0, 0, 0], fx: 1, fy: 0, ux: 0, uy: 1, uz: 0, F: [1, 0, 0], N: [0, 1, 0], m: new Float64Array(12), d: 99, feet: null, lid: 0, k: 1, vis: false, turn: 0, wide: 1, alt: 0, hop: 0, hopT: 0, hi: 0, home: null, ...o }; if (b.kind === 'worker') b.size = .93 + .13 * rnd(n + .9); else b.size = 1;
    // no two alike: age (old foragers are balder, darker, with worn wings), share of amber on the abdomen, own rhythm
    const old = b.kind !== 'worker' ? .12 : b.comb === 'BOARD' ? .30 + .70 * rnd(n + .33) : b.air || b.flower ? .22 + .55 * rnd(n + .33) : .75 * rnd(n + .33) ** 1.8, q = rnd(n + .71); b.look = [old, b.kind === 'queen' ? 1 : 0, b.kind === 'drone' ? .75 : b.kind === 'queen' ? 0 : q * q * .95]; b.fur = [old, 0, b.flower ? 1 : b.load ? .35 : 0]; b.rest = 9 + 15 * rnd(n + .17); bees.push(b); if (b.id) byId[b.id] = b; return b; };
  const place = (b, x, y, yaw) => { const c = b.plane, cs = cos(yaw), sn = sin(yaw), q = -A.CENTER[b.kind] * b.size; b.x = x + cs * q; b.y = y + sn * q; b.yaw = yaw; for (let k = 0; k < 3; k++) { b.F[k] = c.uAxis[k] * cs + c.vAxis[k] * sn; b.N[k] = c.normal[k]; b.at[k] = c.origin[k] + c.uAxis[k] * b.x + c.vAxis[k] * b.y; } };
  // feet of a bee that stays: found once, on the rims, drawn in where a neighbor is close
  const plant = b => { const S = STANCE[b.kind], c = cos(b.yaw), s = sin(b.yaw), o = [0, 0, 0]; b.feet = new Float64Array(18); const lim = min(1, max(.70, ((b.room ?? 1) + .30) / .62)); b.wide = lim; for (let i = 0; i < 6; i++) { const l = i % 3, sd = i > 2 ? 1 : -1; let fx = S.feet[l][0], fz = S.feet[l][1] * sd * lim; if (b.act === 'head' && l === 0) { fx = .58; fz = .33 * sd; } fx += (rnd(i + b.seed * 77) - .5) * .06; o[0] = b.x + (c * fx + s * fz) * b.size; o[1] = b.y + (s * fx - c * fz) * b.size; o[2] = 0; if (surf[b.comb]) surf[b.comb](o); const dx = (o[0] - b.x) / b.size, dy = (o[1] - b.y) / b.size; b.feet[i * 3] = dx * c + dy * s; b.feet[i * 3 + 1] = o[2]; b.feet[i * 3 + 2] = dx * s - dy * c; }
    if (surf[b.comb]) b.lid = lidUnder(PL[b.comb], b.x, b.y, c, s, .28); };
  const ACT = { head: 'head', drink: 'drink', groom: 'groom', fan: 'fan', give: 'give', take: 'take', guard: 'guard', chain: 'chain' }; let drones = 0;
  for (const s of plan.still) { if (s.comb === 'CHAIN') continue; const kind = s.job === 'rest' && s.role === 'rest' && s.room > .40 && drones < 7 && rnd(bees.length + 3) < .5 ? (drones++, 'drone') : s.kind; const b = add({ id: s.id, kind, comb: s.comb, plane: PL[s.comb], act: ACT[s.job] || 'rest', role: s.role, room: s.room, strand: s.strand, link: s.link }); place(b, s.x, s.y, s.yaw);
    // head over the middle of the cell
    if (b.act === 'head' || b.act === 'drink') { const c = cos(b.yaw), n = sin(b.yaw), r = b.act === 'head' ? .257 : .40; cellIndex(b.plane, b.x + c * r, b.y + n * r, ix); cellOf(b.plane, ix.i, ix.j, cell); const dx = cell.x - (b.x + c * r), dy = cell.y - (b.act === 'head' ? .06 : 0) - (b.y + n * r), l = Math.hypot(dx, dy), g = l > .16 ? .16 / l : 1; if ((b.room ?? 1) > .12) { b.x += dx * g; b.y += dy * g; for (let k = 0; k < 3; k++) b.at[k] = b.plane.origin[k] + b.plane.uAxis[k] * b.x + b.plane.vAxis[k] * b.y; } b.deep = cell.kind === 'honey' ? -cell.floor : .3; if (b.act === 'head' && cell.floor > -.8) b.act = 'rest'; }
    if (b.comb !== 'CHAIN') plant(b); if (b.act === 'rest' && rnd(bees.length + 7) < .035) b.load = LOADS[bees.length % 6]; }
  // wax builders hang in chains under the edge of the new wax: the top bee holds the wax, every other bee holds the hind feet of the one above
  const CH = [[-18.6, 4], [-17.55, 3], [-16.5, 3], [-15.45, 3]], GZ = HANG[0][2], LINK = HANG[0][0] - HANG[2][0];
  CH.forEach(([z, n], ci) => { const TZ = .15, e0 = lowerEdge(0, z - TZ), e1 = lowerEdge(0, z + TZ), ch = { top: [.30, (e0 + e1) / 2, z], ty: [e0, e1], amp: 1 - ci * .03 };
    for (let i = 0; i < n; i++) { const b = add({ comb: 'CHAIN', plane: null, act: 'chain', role: 'chain', hang: ch, link: i, last: i === n - 1, s: -HANG[0][0] - i * LINK }); b.size = 1; b.N = [-1, 0, 0]; b.feet = new Float64Array(18);
      for (let k = 0; k < 6; k++) { const H = HANG[k % 3], sd = k > 2 ? 1 : -1; b.feet[k * 3] = H[0]; b.feet[k * 3 + 1] = H[1]; b.feet[k * 3 + 2] = H[2] * sd; if (b.last && k % 3 === 2) { b.feet[k * 3] = -.80; b.feet[k * 3 + 1] = .06; b.feet[k * 3 + 2] = .40 * sd; } } } });
  const hangAt = (b, t) => { const ch = b.hang, a = (.028 * sin(t * .62) + .011 * sin(t * 1.31 + 1)) * ch.amp, c = cos(a), s = sin(a), F = b.F; F[0] = 0; F[1] = c; F[2] = s; b.at[0] = ch.top[0] + HANG[0][1] - .012; b.at[1] = ch.top[1] + c * b.s; b.at[2] = ch.top[2] + s * b.s;
    if (!b.link) for (let g = 0; g < 2; g++) { const dy = ch.ty[g] - b.at[1], dz = ch.top[2] + (g ? .15 : -.15) - b.at[2]; b.feet[g * 9] = dy * c + dz * s; b.feet[g * 9 + 2] = dz * c - dy * s; } };
  for (const w of plan.walkers) { const b = add({ id: w.id, kind: w.kind || 'worker', comb: w.comb, plane: PL[w.comb], act: 'walk', role: w.role, walker: w }); b.o = {}; b.foot = new A.Feet(b.kind, surf[w.comb] || null, w.role === 'dancer' ? 1.18 : w.role === 'court' || w.role === 'follow' ? .92 : .90); b.lids = 0; b.k = 0; if (/^lander/.test(w.id) || rnd(bees.length + 11) < .07) b.load = LOADS[(bees.length * 5) % 6]; if (w.role === 'dancer') b.load = null; }

  // a neighbor right in front: hold the feelers lower
  for (const a of bees) { if (a.walker || !a.feet || a.hang) continue; const x = a.x + cos(a.yaw) * .60, y = a.y + sin(a.yaw) * .60; a.shy = 0; for (const b of bees) { if (b === a || b.walker || b.comb !== a.comb || abs(b.x - x) > 1.6 || abs(b.y - y) > 1.6) continue; const q = max(-1.02, min(.36, (x - b.x) * cos(b.yaw) + (y - b.y) * sin(b.yaw))), d = Math.hypot(x - b.x - q * cos(b.yaw), y - b.y - q * sin(b.yaw)); a.shy = max(a.shy, 1 - ss(.38, .62, d)); } }

  /* ---------- foragers on flowers and bees in the evening air ---------- */
  const flowers = env.flowers || [];
  flowers.forEach((fl, i) => { const n = new THREE.Vector3(...fl.n).normalize(), u = new THREE.Vector3(1, 0, .3).addScaledVector(n, -(n.x + .3 * n.z)).normalize(), v = new THREE.Vector3().crossVectors(n, u), pl = { id: 'F' + i, origin: fl.c, uAxis: u.toArray(), vAxis: v.toArray(), normal: n.toArray() };
    const b = add({ comb: 'F' + i, plane: pl, act: 'flower', role: 'flower', load: LOADS[i % 6], flower: fl }); const H = (x, y) => { const k = fl.r, q = min(sqrt(x * x + y * y) / k, .325), e = sqrt(x * x + y * y) - .325 * k; return k * (.205 - .85 * q * q) + .006 * k - (e > 0 ? .10 + .25 * e : 0); }; b.H = H; b.foot = new A.Feet('worker', o => { o[2] = H(o[0], o[1]); }, .80); b.tint = 1.0; b.size = 1; b.o = {}; });
  // loops through the evening air, picked so that no wing comes near the seat, a flower or another flier; two bees on a long loop, half a round apart
  plan.air.forEach((a, i) => { for (let q = 0; q < (a.r[0] + a.r[2] > 8 ? 2 : 1); q++) add({ comb: 'AIR', plane: null, act: 'fly', role: 'air', load: (i + q) % 2 ? LOADS[(i + q) % 6] : null, air: { ...a, ph: q * PI } }); });

  /* ---------- one bee, one frame ---------- */
  const eye = new THREE.Vector3(), fw = new THREE.Vector3(), q4 = new THREE.Quaternion(), fm = new Float64Array(12), free = Array.from({ length: LIVE }, (_, i) => LIVE - 1 - i); let near = NEAR, mid = MID, frame = 0, count = 0; let nearB = NEAR, jumped = true, picked = null; const db = new Float32Array(200), ds = new Float32Array(1500), eye0 = new THREE.Vector3();
  const goal = new Float32Array(LIVE * FLOATS);   // the pose a bee is on her way to, for those whose legs are worked out every second frame
  // the k-th smallest of the first n numbers, in place, nothing allocated
  const nth = (a, n, k) => { let l = 0, r = n - 1; while (l < r) { const x = a[(l + r) >> 1]; let i = l, j = r; while (i <= j) { while (a[i] < x) i++; while (a[j] > x) j--; if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; } } if (k <= j) r = j; else if (k >= i) l = i; else break; } return a[k]; };
  // startled: up from the comb for a moment, wings on, and back to the very same spot
  const hopAt = (b, dt) => { b.hop += dt; const T = b.hopT, q = b.hop; if (q >= T) { b.hop = 0; b.alt = 0; if (b.home) for (let k = 0; k < 3; k++) b.at[k] = b.home[k]; return; } const h = q <= 0 ? 0 : (.80 + .55 * b.seed) * ss(0, .8, q) * (1 - ss(T - 1.5, T, q)) * (1 + .06 * sin(q * 5 + b.seed * 20)); b.alt = (b.walker ? b.alt : 0) + h; const o = b.home || b.at; for (let k = 0; k < 3; k++) b.at[k] = o[k] + b.N[k] * h; };
  const matrix = b => { const F = b.F, N = b.N, m = b.m, s = b.size; const rx = F[1] * N[2] - F[2] * N[1], ry = F[2] * N[0] - F[0] * N[2], rz = F[0] * N[1] - F[1] * N[0]; m[0] = F[0] * s; m[1] = N[0] * s; m[2] = rx * s; m[3] = b.at[0]; m[4] = F[1] * s; m[5] = N[1] * s; m[6] = ry * s; m[7] = b.at[1]; m[8] = F[2] * s; m[9] = N[2] * s; m[10] = rz * s; m[11] = b.at[2]; };
  const airAt = (b, t) => { const a = b.air, th = a.ph + t * a.w, F = b.F, N = b.N, sg = a.w < 0 ? -1 : 1; const x = a.c[0] + a.r[0] * cos(th), z = a.c[2] + a.r[2] * sin(th), y = a.c[1] + a.r[1] * sin(th * 2.0 + a.a) + .12 * sin(t * 1.1 + b.seed * 9); let dx = -a.r[0] * sin(th) * sg, dz = a.r[2] * cos(th) * sg, dy = a.r[1] * 2 * cos(th * 2 + a.a) * sg * .5; const l = Math.hypot(dx, dz); dx /= l; dz /= l; dy = max(-.3, min(.3, dy / l)); const h = Math.hypot(1, dy); F[0] = dx / h; F[1] = dy / h; F[2] = dz / h; const bank = -.22 * sg, r0 = -F[2], r2 = F[0], rl = Math.hypot(r0, r2); let nx = -F[0] * F[1], ny = 1 - F[1] * F[1], nz = -F[2] * F[1]; const nl = Math.hypot(nx, ny, nz); N[0] = nx / nl + bank * r0 / rl; N[1] = ny / nl; N[2] = nz / nl + bank * r2 / rl; const n2 = Math.hypot(N[0], N[1], N[2]); N[0] /= n2; N[1] /= n2; N[2] /= n2; b.at[0] = x; b.at[1] = y; b.at[2] = z; };
  const move = (b, t, dt) => {
    if (b.walker) { const o = b.walker.at(t, b.o); place(b, o.x, o.y, o.yaw); b.k = o.k || 0; b.now = o.act; b.alt = o.alt || 0; if (b.alt) for (let k = 0; k < 3; k++) b.at[k] += b.N[k] * b.alt; }
    else if (b.air) airAt(b, t); else if (b.hang) hangAt(b, t);
    else if (b.flower) { const w = t * .13 + b.seed * 9, r = b.flower.disc * .34, sw = .5 + .5 * sin(t * .21 + b.seed * 5), a = w + .5 * sin(w * 1.7); b.k = ss(.15, .45, sw); const x = cos(a) * r * .55, y = sin(a) * r * .55; b.x = x; b.y = y; b.yaw = a + 2.3; const c = b.plane, h = b.H(x, y); b.h0 = h; const cs = cos(b.yaw), sn = sin(b.yaw); for (let k = 0; k < 3; k++) { b.F[k] = c.uAxis[k] * cs + c.vAxis[k] * sn; b.N[k] = c.normal[k]; b.at[k] = c.origin[k] + c.uAxis[k] * x + c.vAxis[k] * y; } } };
  const livePose = (b, t, dt, w) => { const p = P[b.kind], s = b.seed, act = b.walker ? b.now : b.act; A.rest(p, b.kind); p.h += b.lid; A.idle(p, t, s, 1);
    if (!b.walker && act === 'rest') { const u = t / b.rest + s * 7, n = floor(u), q = (u - n) * b.rest, e = ss(0, .5, q) * (1 - ss(3.4, 4.0, q)) * (1 - w); if (e > 0) { const c = rnd(n + s * 91); if (c < .42) A.groom(p, t, s, e); else if (c < .78) A.wipe(p, t, s, e); else A.antennate(p, t, s, e); } }
    if (b.walker) { const ft = b.foot, k = b.k; if (b.alt > .02) { ft.ok = false; p.h += 0; const f0 = ss(0, .5, b.alt); A.fly(p, t, s, f0, 1 - ss(.6, 2.2, b.alt)); }
      else { ft.step(b.x, b.y, b.yaw, dt); ft.write(p); if (b.size !== 1) for (let i = 0; i < 18; i++) if (i % 3 !== 1) p.feet[i] /= b.size; A.sway(p, ft.phase, min(1, (b.o.speed || 0) * 2)); const L = b.comb !== 'BOARD' ? lidUnder(b.plane, b.x, b.y, cos(b.yaw), sin(b.yaw), b.kind === 'queen' ? .45 : .28) : 0; b.lid += (L - b.lid) * min(1, dt * 5); }
      if (act === 'waggle') A.waggle(p, t, k); else if (act === 'head') { if (b.o.cx !== undefined) A.headIn(p, t, s, k); } else if (act === 'groom') A.groom(p, t, s, k); else if (act === 'antennate') A.antennate(p, t, s, k); else if (act === 'lay') A.lay(p, t, k); else if (act === 'court' || act === 'follow') { A.antennate(p, t, s, .75); for (let g = 0; g < 2; g++) { p.ant[g * 3 + 1] += .42; p.ant[g * 3 + 2] += .55; } } }
    else if (b.air) { p.h = 0; for (let i = 0; i < 6; i++) p.feet[i * 3 + 1] = 0; A.fly(p, t, s, 1, 0); }
    else if (b.flower) { b.foot.step(b.x, b.y, b.yaw, dt); b.foot.write(p); p.h += b.h0 - .03; A.drink(p, t, s, b.k, .92); }
    else { p.feet.set(b.feet); if (act === 'head') { p.hold = 1; A.headIn(p, t, s, 1); p.hold = 0; } else if (act === 'drink') A.drink(p, t, s, 1, min(1, .35 + (b.deep || .2) * 2.2)); else if (act === 'groom') A.groom(p, t, s, 1); else if (act === 'give' || act === 'take') A.share(p, t, s, 1, act === 'give'); else if (act === 'fan') A.fan(p, t, s, 1); else if (act === 'guard') { p.pitch += .10; p.h += .03; A.antennate(p, t, s, .55); } if (b.shy && act !== 'give' && act !== 'take' && act !== 'head') for (let g = 0; g < 2; g++) { const o = g * 3; p.ant[o] = lerp(p.ant[o], .42, b.shy); p.ant[o + 1] = lerp(p.ant[o + 1], .55, b.shy * .9); p.ant[o + 2] = lerp(p.ant[o + 2], 1.95, b.shy * .9); } if (act === 'chain') { p.h = HANGH; for (let g = 0; g < 2; g++) { p.ant[g * 3 + 1] += .25; p.ant[g * 3 + 2] += .75; } } }
    if (b.hop > 0 && !b.walker && !b.air && b.alt > .02) A.fly(p, t, s, ss(0, .4, b.alt), 1 - ss(.4, 1.0, b.alt));
    if (w > 0) { calm(p, (t / 4.6 + s) % 1, (act === 'rest' || act === 'walk' || act === 'pause' ? 1 : 0) * w); if (b.walker && b.alt < .02) { const c = b.walk || (b.walk = newPose(b.kind)); A.walkCycle(c, b.kind, wrap1(b.o.walked / A.STRIDE)); for (let i = 0; i < 18; i++) p.feet[i] = lerp(p.feet[i], c.feet[i], w); } }
    b.wingShow = p.wingShow; b.wingK = p.wing; pose(f, RIG[b.kind], p); };
  const wrap1 = x => x - floor(x);
  // beating wings: two soft fans per bee, hinged at the wing roots
  const FANS = {}; for (const kind of ['worker', 'queen', 'drone']) for (const act of ['fan', 'fly']) FANS[kind + act] = [-1, 1].map(s => { const S = RIG[kind], O = S.fore, back = act === 'fan' ? .55 : .12, X = new THREE.Vector3(-sin(back), .10, s * cos(back)).normalize(), Y = (act === 'fan' ? new THREE.Vector3(.45, .88, s * .20) : new THREE.Vector3(.80, .60, s * .05)); Y.addScaledVector(X, -X.dot(Y)).normalize(); const Z = new THREE.Vector3().crossVectors(X, Y); return [X.x, X.y, X.z, Y.x, Y.y, Y.z, Z.x, Z.y, Z.z, O[0] - .02, O[1], s * O[2], 1.02 * S.wing]; });
  const fans = (b, hf, k) => { const fanning = b.act === 'fan' && !b.hop, L = FANS[b.kind + (fanning ? 'fan' : 'fly')], m = b.m; for (let g = 0; g < 2; g++) { const v = L[g]; for (let r = 0; r < 3; r++) { const e = r * 4, a0 = m[e], a1 = m[e + 1], a2 = m[e + 2]; fm[e] = a0 * v[0] + a1 * v[1] + a2 * v[2]; fm[e + 1] = a0 * v[3] + a1 * v[4] + a2 * v[5]; fm[e + 2] = a0 * v[6] + a1 * v[7] + a2 * v[8]; fm[e + 3] = a0 * v[9] + a1 * (v[10] + hf) + a2 * v[11] + m[e + 3]; } FAN.add(fm, fanning ? .62 : .95, v[12], k, 0); } };
  const sm = new Float64Array(12), blob = (b, x, z, len, wid, op, up) => { const m = b.m; for (let r = 0; r < 3; r++) { const e = r * 4; sm[e] = m[e] * len; sm[e + 1] = 0; sm[e + 2] = m[e + 2] * wid; sm[e + 3] = m[e + 3] + m[e] * x + m[e + 2] * z + m[e + 1] * up; } SH.add(sm, op, 0, 0, 0); };
  const FARLOOP = { rest: 'rest', head: 'head', drink: 'drink', groom: 'groom', fan: 'fan', fly: 'fly', give: 'rest', take: 'rest', guard: 'rest', chain: 'hang', flower: 'drink' };

  const brood = buildBrood(U, env.uniforms.uTime, env.COMBS, env.cellAt, COLS, ROWS, toWorld); group.add(brood.group);
  const targets = []; const tgt = (id, b, radius, range) => { if (!b) return; const obj = new THREE.Object3D(); ctx.scene.add(obj); targets.push({ id, obj, radius, range, bee: b }); };
  tgt('queen', byId.queen, 1.0, 14); tgt('dancer', byId.dancer, .9, 14); tgt('guard', byId[plan.guards[0]], .8, 16); tgt('fanner', byId[plan.fanners[2]], .9, 16); tgt('pollenLand', byId.lander0, .9, 16); tgt('eyes', bees.find(b => b.flower), .8, 14);
  const NOPE = [0, 0, 0], stat = { near: 0, mid: 0, far: 0, tris: 0, poses: 0 };

  // nothing to draw behind solid wood or behind the middle comb: where does the line of sight cross them?
  const hidden = b => { const ex = eye.x, ez = eye.z, bx = b.at[0], by = b.at[1], bz = b.at[2];
    if (ez > 1 && bz < -4) { const k = (ez + 1) / (ez - bz), y = eye.y + (by - eye.y) * k, x = ex + (bx - ex) * k; if (y > 6.4 || abs(x) > 22.5) return true; }
    if (ez < -1 && bz > 1.5) { const k = (-1 - ez) / (bz - ez), y = eye.y + (by - eye.y) * k; if (y > 6.4) return true; }
    if (ex * bx < 0 && b.comb !== 'BOARD' && b.comb !== 'CHAIN') { const k = ex / (ex - bx), y = eye.y + (by - eye.y) * k, z = ez + (bz - ez) * k; if (z < -8.5 && z > -65.5 && y < 26.5 && y > lowerEdge(0, z) + 1.6) return true; }
    return false; };
  const seen = (b, still) => { const dx = b.at[0] - eye.x, dy = b.at[1] - eye.y, dz = b.at[2] - eye.z, d = sqrt(dx * dx + dy * dy + dz * dz); b.d = d; if (d > 52 || dx * fw.x + dy * fw.y + dz * fw.z < d * .34 - 1.6) return false; if (b.N[0] * dx + b.N[1] * dy + b.N[2] * dz > .8 && (still ? b.comb !== 'CHAIN' : b.walker && b.comb !== 'BOARD')) return false; return !(d > 9 && hidden(b)); };
  function update(dt, t, u) {
    dt = min(max(dt || 0, 0), .1); frame++; const cam = ctx.camera; cam.getWorldPosition(eye); cam.getWorldQuaternion(q4); fw.set(0, 0, -1).applyQuaternion(q4); for (const d of draws) d.begin(); let n0 = 0, n1 = 0, n2 = 0, nd = 0, nb = 0, np = 0;
    for (const b of bees) {
      const still = !b.walker && !b.flower && !b.air && !b.hang; if (!still) move(b, t, dt); if (b.hop !== 0) hopAt(b, dt);
      if (!seen(b, still)) { if (b.row >= 0) { free.push(b.row); b.row = -1; } if (b.foot) b.foot.ok = false; b.show = false; continue; }
      b.show = true; if (b.kind !== 'queen' && nd < 1500) ds[nd++] = b.d; if (b.comb === 'BOARD' && nb < 200) db[nb++] = b.d; }
    // how many full and middle models the frame can carry: the nearest ones get them, and the two distances glide
    { // the brood nest has the heaviest wax, so the bees take less there
      const uu = u || 0, B = 270000 - 110000 * ss(.33, .37, uu) * (1 - ss(.53, .57, uu)), nH = uu < .25 || uu > .66 || (uu > .36 && uu < .47) ? 1 : uu > .33 && uu < .61 ? 2 : 3, nL = nH + max(11, min(30, floor(B * .35 / 4320))), Rt = min(NEAR, nd > nH ? nth(ds, nd, nH) : 99), Mt = min(MID * 1.5, nd > nL ? nth(ds, nd, nL) : 99), jump = frame < 4 || eye.distanceToSquared(eye0) > 4; eye0.copy(eye); jumped = jump;
      near = jump ? Rt : near + max(-dt * 1.6, min(dt * .5, Rt - near)); mid = jump ? Mt : mid + max(-dt * 2.4, min(dt * .8, Mt - mid)); }
    // on the landing board, in daylight, the four nearest are full models from further away
    { const Bt = min(8.5, nb > 5 ? nth(db, nb, 5) : 99); nearB = jumped ? Bt : nearB + max(-dt * 1.6, min(dt * .5, Bt - nearB)); }
    const R0 = near, MD0 = max(mid, near * 1.25), RB = max(near, nearB);
    for (const b of bees) { if (b === picked) b.hi = min(1, b.hi + dt * 4); else if (b.hi > 0) b.hi = max(0, b.hi - dt * 2.5); if (!b.show) continue;
      matrix(b); const d = b.d, K = Q[b.kind], qn = b.kind === 'queen', R = qn ? 9.5 : b.comb === 'BOARD' ? RB : R0, MD = qn ? 14 : MD0, isLive = d < MD && (b.row >= 0 || free.length > 0), up = .012 + (b.seed * .010), tint = b.tint * (1 + .55 * b.hi), Lk = b.look;
      let far = !isLive, share = 0;   // share: how much of the pixels the near model holds while it hands over to the far one
      if (isLive) {
        const isNew = b.row < 0; if (isNew) b.row = free.pop(); const e = b.row * FLOATS, own = b.walker || b.flower || b.air || b.hang || b.hop !== 0, every = own || isNew || d < R || d < SMOOTH;
        if (every || ((frame + b.row) & 1)) { livePose(b, t, dt, ss(MD * .80, MD * .92, d)); np++; if (every) live.set(f, e); else for (let k = 0; k < FLOATS; k++) { live[e + k] = (live[e + k] + f[k]) * .5; goal[e + k] = f[k]; } b.half = !every; b.hinge = f[7]; }
        else if (b.half) { for (let k = 0; k < FLOATS; k++) live[e + k] = goal[e + k]; b.half = false; }
        const coat = 1 - ss(MD * .80, MD * .93, d), km = 1 - ss(MD * .91, MD * .995, d), k0 = d < R ? 1 - ss(R * .86, R, d) : 0; share = km < 1 ? km : 0; far = km < 1;
        if (k0 > 0) { n0++; const s0 = k0 < 1 ? k0 : 0; K[0].add(b.m, b.row, 1, tint, b.seed, Lk, s0); K[3].add(b.m, b.row, 1, tint, b.seed, b.fur, s0); if (b.wingShow > .02) V0.add(b.m, b.row, 1, 1, b.seed, Lk, s0); }
        if (k0 < 1 && km > 0) { n1++; const s1 = k0 > 0 ? -k0 : share; K[1].add(b.m, b.row, coat, tint, b.seed, Lk, s1); if (coat > .01) K[4].add(b.m, b.row, coat, tint, b.seed, b.fur, k0 > 0 ? -k0 : 0); if (b.wingShow > .02) V1.add(b.m, b.row, 1, 1, b.seed, Lk, s1); }
        if (b.wingShow < .98) fans(b, b.hinge, 1 - b.wingShow); if (b.load) (d < R * .9 ? L0 : L1).add(b.m, b.row, 1, 1, b.seed, b.load);
      } else if (b.row >= 0) { free.push(b.row); b.row = -1; }
      if (far) { n2++; let row; const act = b.walker || b.hop !== 0 ? (b.alt > .3 ? 'fly' : b.walker ? 'walk' : FARLOOP[b.act]) : FARLOOP[b.act];
        if (act === 'walk') row = loopAt[b.kind + 'walk'] + wrap1(b.o.walked / A.STRIDE) * LOOPS.walk; else { const kk = b.kind === 'worker' ? act : 'rest'; row = loopAt[b.kind + kk] + wrap1(t / PER[kk] + b.seed) * LOOPS[kk]; }
        const kt = isLive ? 1 : 1 - ss(TINY, TINY2, d); if (kt > 0) K[2].add(b.m, row, 0, tint, b.seed, Lk, isLive ? -share || -1e-4 : kt < 1 ? kt : 0); if (kt < 1) K[5].add(b.m, row, 0, tint, b.seed, Lk, kt > 0 ? -kt : 0);
        if (act === 'fan' || act === 'fly') { if (!isLive) fans(b, act === 'fly' ? .02 : .40, 1); } else if (d < 13.8) V2.add(b.m, row, 1, 1, b.seed, Lk, isLive ? -share || -1e-4 : 0); }
      // soft shade where she stands
      if (b.air || b.comb === 'CHAIN' || b.flower) continue; const a = b.alt ? 1 - ss(0, 1.6, b.alt) : 1; if (a < .02) continue; const q = b.kind === 'queen'; blob(b, q ? -.52 : -.26, 0, q ? 1.15 : .86, .40, .66 * a * (1 - ss(40, 60, d)), up);
      if (isLive && !b.alt) { const p = b.walker ? b.foot : b, fk = 1 - ss(MD * .7, MD * .97, d); if (b.walker) { const c = cos(b.yaw), s = sin(b.yaw); for (let i = 0; i < 6; i++) { const x = p.p[i * 3] - b.x, y = p.p[i * 3 + 1] - b.y, h = p.p[i * 3 + 2]; blob(b, (x * c + y * s) / b.size, (x * s - y * c) / b.size * .95, .075, .045, .40 * fk * (1 - ss(.02, .10, h)), up + .003 + h * .5); } } else for (let i = 0; i < 6; i++) blob(b, b.feet[i * 3], b.feet[i * 3 + 2] * .95, .075, .045, .40 * fk, up + .003 + b.feet[i * 3 + 1]); }
    }
    stat.poses = np; stat.near = n0; stat.mid = n1; stat.far = n2; stat.R = near; stat.M = mid; stat.tris = 0; for (const d of draws) { d.end(); stat.tris += d.n * d.tris; } liveTex.needsUpdate = n0 + n1 > 0; brood.update(eye, fw); for (const g of targets) g.obj.position.set(g.bee.at[0] + g.bee.N[0] * .3, g.bee.at[1] + g.bee.N[1] * .3, g.bee.at[2] + g.bee.N[2] * .3);
  }
  // near bees lift off when touched (at most `most` of them); returns how many
  function startle(p, r, most = 12) { let n = 0; for (const b of bees) { if (b.kind === 'queen' || b.role === 'dancer' || b.role === 'follow' || b.role === 'court' || b.hang || b.air || b.hop !== 0 || n >= most) continue; const d = Math.hypot(b.at[0] - p.x, b.at[1] - p.y, b.at[2] - p.z); if (d > r) continue; n++; if (!b.walker && !b.flower) b.home = b.home || b.at.slice(); b.hop = -.01 - .25 * d / max(r, .1); b.hopT = 3.1 + 1.6 * b.seed; } return n; }
  for (const b of bees) if (b.walker || b.flower || b.air || b.hang) move(b, 0, 0);
  update(.016, 0, 0);
  return { update, targets, cullables: [], stat, bees, plan, group, draws, byId, brood, startle, pick(b) { picked = b; } };
}

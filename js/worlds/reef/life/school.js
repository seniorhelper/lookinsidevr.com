// Small fish. Nobody has a place in a formation: every fish keeps a few neighbours (separation, alignment, cohesion), has
// its own pace, size, boldness and tail rhythm, and swims along its own nose: it bursts, glides, banks into turns, stops to
// feed. A group only shares a loosely wandering goal. Decisions are made about 15 times a second, a few fish per frame;
// movement is integrated every frame, so nothing steps. Fish are never scaled: they come out of the haze and go back into it.
import { pose, wrapA, cl, ss, rng } from './core.js';
import * as THREE from 'three';
const TAU = Math.PI * 2, NB = 6, ST = 46;
/* one fish: 0 x y z  3 yaw pitch roll  6 speed  7 bend  8 phase  9 effort  10 seed  11 length  12 wanted velocity xyz  15 timer
   16 state (0 swim, 1 dart, 2 rest, 3 feed)  17 fear  18 floor  19 tint rgb  22 pace  23 boldness  24 own offset xyz  27 stroke timer
   28 stroke on  29 orbit radius  30 tail factor  31 yaw rate  32 smoothed velocity xyz  35 feeding spot xyz  38 flight direction xyz  41 at the food  42 velocity xyz  45 tail rate */
const q = new THREE.Quaternion(), h2 = (a, b) => Math.sqrt(a * a + b * b), h3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c);      // Math.hypot is several times slower
/* how each species goes about its day. v = body lengths per second at ease; steady = beats all the time (no burst and glide);
   sep in body lengths; ali / coh = how much it copies its neighbours; graze = how often it stops to feed; hz = tail limit */
const D = { style: 'roam', v: 1.5, drag: 1.0, sep: 1.5, ali: 0.35, coh: 0.22, graze: 0.3, turn: 4.2, hz: 6, rest: 0.6, steady: 0 };
const SP = {
  chromis: { style: 'pick', v: 1.7, sep: 1.7, ali: 0.10, coh: 0.05, turn: 6.5, hz: 7 }, anthias: { style: 'pick', v: 1.9, sep: 1.6, ali: 0.16, coh: 0.06, turn: 6.5, hz: 7 }, damsel: { style: 'pick', v: 1.6, sep: 1.8, ali: 0.04, coh: 0.02, turn: 7, hz: 7 },
  bluetang: { graze: 0.30, v: 1.5, ali: 0.5, coh: 0.3 }, yellowtang: { graze: 0.55, v: 1.3, ali: 0.3 }, parrot: { graze: 0.6, v: 0.95, ali: 0.2, sep: 1.6, turn: 2.2, hz: 2.2, rest: 0.9 }, parrotb: { graze: 0.6, v: 0.95, ali: 0.2, sep: 1.6, turn: 2.2, hz: 2.2, rest: 0.9 },
  butterfly: { graze: 0.7, v: 1.0, sep: 1.4, ali: 0.25, coh: 0.5, turn: 3.6, hz: 4 }, longnose: { graze: 0.75, v: 0.9, sep: 1.4, ali: 0.2, coh: 0.5, turn: 3.6, hz: 4 }, idol: { graze: 0.45, v: 1.3, sep: 1.5, ali: 0.45, coh: 0.45, turn: 3.4, hz: 4 },
  wrasse: { graze: 0.5, v: 1.7, sep: 2.2, ali: 0.0, coh: 0.02, turn: 5.5, hz: 5, rest: 0.3 }, emperor: { graze: 0.4, v: 0.75, turn: 2.0, hz: 2.4, rest: 0.9 },
  snapper: { style: 'hang', v: 0.7, sep: 1.35, ali: 0.35, coh: 0.18, turn: 2.8, hz: 3 }, trigger: { style: 'hang', v: 1.0, sep: 2.0, ali: 0.1, coh: 0.05, turn: 3, hz: 3 }, barracuda: { style: 'hang', v: 0.32, sep: 0.9, ali: 0.4, coh: 0.1, turn: 0.9, hz: 1.2, drag: 0.5 }, grouper: { style: 'hang', v: 0.28, turn: 0.7, hz: 0.9, drag: 0.7 },
  jack: { style: 'orbit', v: 2.9, sep: 1.15, ali: 0.30, coh: 0.10, turn: 3.2, hz: 3.4, steady: 1 }, gt: { style: 'path', v: 1.15, sep: 1.3, ali: 0.2, coh: 0, turn: 1.3, hz: 1.6, steady: 1 }, bait: { style: 'roam', v: 3.2, sep: 1.2, ali: 1.0, coh: 0.45, graze: 0, turn: 5.5, hz: 6, steady: 1 }
};
export class Schools {
  constructor(kit, rider, W) { this.kit = kit; this.R = rider; this.W = W; this.list = []; this.count = 0; this.tick = 0; this.seed = 20251; this.threats = []; this.drawn = 0; }
  rand() { this.seed = Math.imul(this.seed, 1664525) + 1013904223 | 0; return (this.seed >>> 0) / 4294967296; }      // deterministic, no allocation
  /* o: sp, n, home [x,y,z], spread [x,y,z], size [min,max], floor(x,z), kind mill|loop|orbit|escort|home, path, shy, tint, seed */
  add(o) {
    const r = rng(o.seed || this.list.length * 77 + 5), n = o.n, A = new Float32Array(n * ST), g = Object.assign({ kind: 'mill', spread: [1, 0.6, 1], shy: 1.4, tint: 0.1, on: false }, o, { A, N: new Int16Array(n * NB), n, p: Object.assign({}, D, SP[o.sp], o.kind === 'escort' ? { steady: 1, v: 2.2 } : null), r, t: r() * 100, cx: o.home[0], cy: o.home[1], cz: o.home[2], tx: o.home[0], ty: o.home[1], tz: o.home[2], gt: r() * 6, gv: 0, graze: 0, alarm: 0, px: 0, py: 0, pz: 0, rx: 1, rz: 0 });
    g.style = g.kind === 'escort' ? 'escort' : g.kind === 'loop' ? 'path' : g.kind === 'orbit' ? 'orbit' : g.p.style === 'orbit' || g.p.style === 'path' ? 'roam' : g.p.style; g.rad = Math.max(g.spread[0], g.spread[2]) + (g.radius ? g.radius[1] : 0) + (g.drift ?? 0.7) * 1.3; g.len = g.size[1];
    for (let i = 0; i < n; i++) { const k = i * ST; this.offset(g, k, r);
      A[k + 10] = r(); A[k + 11] = g.size[0] + (g.size[1] - g.size[0]) * Math.pow(r(), 1.3) * (r() < 0.12 ? 1.18 : 1); A[k + 8] = r() * TAU; A[k + 15] = r() * 3; A[k + 27] = r(); A[k + 3] = r() * TAU;
      const v = 1 + (r() - 0.5) * 2 * g.tint; A[k + 19] = v * (1 + (r() - 0.5) * g.tint * 0.7); A[k + 20] = v; A[k + 21] = v * (1 + (r() - 0.5) * g.tint * 0.7);
      A[k + 22] = 0.72 + 0.62 * r(); A[k + 23] = r(); A[k + 30] = 0.82 + 0.4 * r(); A[k + 18] = -999; if (g.radius) A[k + 29] = g.radius[0] + (g.radius[1] - g.radius[0]) * Math.sqrt(r());
      for (let m = 0; m < NB; m++) g.N[i * NB + m] = n > 1 ? (i + 1 + Math.floor(r() * (n - 1))) % n : i; }
    this.list.push(g); this.count += n; return g;
  }
  offset(g, k, r) { const a = r() * TAU, u = r() * 2 - 1, m = Math.cbrt(r()), h = Math.sqrt(1 - u * u); g.A[k + 24] = Math.cos(a) * h * m * g.spread[0]; g.A[k + 25] = u * m * g.spread[1]; g.A[k + 26] = Math.sin(a) * h * m * g.spread[2]; }
  // the goal of a group: it picks a new spot now and then, and strolls there
  goal(g, dt) {
    const R = this.R; g.t += dt;
    if (g.style === 'path') { g.path.at(g.t * g.speed / g.path.len, g); g.cx = g.px; g.cy = g.py; g.cz = g.pz; return; }
    if (g.style === 'escort') { R.ahead(g.ahead + 1.2 * Math.sin(g.t * 0.13) + 0.5 * Math.sin(g.t * 0.31), g); const w = g.side * (g.off + 0.6 * Math.sin(g.t * 0.17)); g.cx = g.px + g.rx * w; g.cy = g.py + g.up + 0.3 * Math.sin(g.t * 0.21); g.cz = g.pz + g.rz * w; return; }
    if (g.on) { g.gt -= dt; if (g.gt < 0) { const r = g.r, m = g.drift ?? 0.7, f = g.p.steady ? 1.4 : 1; g.gt = (g.p.steady ? 2.5 : 5) + 8 * r(); const a = r() * TAU, d = m * Math.sqrt(r()) * 1.25 * f; g.tx = g.home[0] + Math.cos(a) * d; g.tz = g.home[2] + Math.sin(a) * d; g.ty = g.home[1] + (r() - 0.45) * 0.5 * m; g.graze = r() < 0.25 + g.p.graze ? 1 : 0; g.gs = 0.5 + 0.9 * r(); } }
    const dx = g.tx - g.cx, dy = g.ty - g.cy, dz = g.tz - g.cz, d = h3(dx, dy, dz) + 1e-4, want = Math.min(d * 0.6, g.p.v * g.len * (g.gs || 1)); g.gv += (want - g.gv) * Math.min(1, dt * 1.2); const s = Math.min(1, g.gv * dt / d); g.cx += dx * s; g.cy += dy * s; g.cz += dz * s;
  }
  place(g, k, cur) {      // only ever used where the rider cannot see it: beyond the haze, or while the picture is cut
    const A = g.A; let x = g.cx + A[k + 24], y = g.cy + A[k + 25], z = g.cz + A[k + 26], yaw = cur + (A[k + 10] - 0.5) * 2.2;
    if (g.style === 'orbit') { const a = A[k + 10] * 977 % TAU, r = A[k + 29]; x = g.cx + Math.cos(a) * r; z = g.cz + Math.sin(a) * r; yaw = Math.atan2(-Math.cos(a), -Math.sin(a)); }
    else if (g.style === 'path') { g.path.at(g.t * g.speed / g.path.len + A[k + 24] / g.path.len, g); x = g.px; z = g.pz + A[k + 26] * 0.5; y = g.py + A[k + 25]; }
    if (g.floor && g.style !== 'path') { const f = g.floor(x, z) + 0.16 + A[k + 11] * 0.5; A[k + 18] = f; if (y < f) y = f; }
    A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = wrapA(yaw); A[k + 4] = A[k + 5] = A[k + 7] = A[k + 31] = A[k + 17] = A[k + 16] = 0; const v = g.p.v * A[k + 11] * (g.p.steady ? 1 : 0.4) * A[k + 22]; A[k + 6] = v; A[k + 9] = 0.3;
    A[k + 42] = A[k + 43] = A[k + 44] = 0; A[k + 12] = A[k + 32] = Math.cos(yaw) * v; A[k + 13] = A[k + 33] = 0; A[k + 14] = A[k + 34] = -Math.sin(yaw) * v;
  }
  // frighten one fish: it flies away from (dx,dy,dz)
  scare(A, k, dx, dy, dz, f) { const l = h3(dx, dy, dz) + 1e-4; if (f <= A[k + 17]) return; A[k + 17] = f; A[k + 38] = dx / l; A[k + 39] = dy / l * 0.6; A[k + 40] = dz / l; A[k + 16] = 0; A[k + 15] = 0.8 + this.rand(); }
  poke(x, y, z, r) { let c = 0; for (const g of this.list) { if (!g.on || h3(g.cx - x, g.cy - y, g.cz - z) > r + g.rad + 2) continue; const A = g.A; for (let i = 0; i < g.n; i++) { const k = i * ST, dx = A[k] - x, dy = A[k + 1] - y, dz = A[k + 2] - z, d = h3(dx, dy, dz); if (d < r) { this.scare(A, k, dx, dy, dz, 1.15 - 0.6 * d / r); c++; } } } return c; }
  pointAt(ox, oy, oz, dx, dy, dz, len = 9) { let c = 0; for (const g of this.list) { if (!g.on) continue; const A = g.A; for (let i = 0; i < g.n; i++) { const k = i * ST, x = A[k] - ox, y = A[k + 1] - oy, z = A[k + 2] - oz, t = x * dx + y * dy + z * dz; if (t < 0.2 || t > len) continue; const px = x - dx * t, py = y - dy * t, pz = z - dz * t, d = h3(px, py, pz), w = 0.28 + 0.07 * t; if (d < w) { this.scare(A, k, px + dx * 0.15, py, pz + dz * 0.15, 0.95 - 0.4 * d / w); c++; } } } return c; }
  // one decision of one fish
  steer(g, i, dts, time, cur) {
    const A = g.A, N = g.N, p = g.p, R = this.R, k = i * ST, x = A[k], y = A[k + 1], z = A[k + 2], L = A[k + 11], pace = p.v * L * A[k + 22], sd = A[k + 10] * TAU; let wx = 0, wy = 0, wz = 0, ali = p.ali, coh = p.coh * (1 + 3 * g.alarm), fear = A[k + 17]; const style = g.style, sq = 1 - 0.42 * g.alarm; let st = A[k + 16];
    if (g.floor) A[k + 18] = g.floor(x + A[k + 32] * 0.35, z + A[k + 34] * 0.35) + 0.10 + L * 0.42;
    A[k + 15] -= dts; A[k + 41] = 0;
    if (style === 'orbit') { let ox = x - g.cx, oz = z - g.cz; const r = h2(ox, oz) + 1e-3; ox /= r; oz /= r; const rt = A[k + 29] * sq + 0.55 * Math.sin(time * (0.10 + 0.08 * A[k + 23]) + sd), e = cl((rt - r) * 0.8, -0.8, 0.8) * pace, yT = g.cy + A[k + 25] * sq + 0.7 * Math.sin(time * 0.07 + sd * 0.3 + Math.atan2(oz, ox)); wx = -oz * pace + ox * e; wz = ox * pace + oz * e; wy = cl((yT - y) * 0.35, -0.35, 0.35) * pace; }
    else if (style === 'path') { g.path.at((g.t * g.speed + A[k + 24] + 2.6) / g.path.len, g); const dx = g.px - x, dy = g.py + A[k + 25] + 0.35 * Math.sin(time * 0.17 + sd) - y, dz = g.pz + A[k + 26] * 0.6 - z, d = h3(dx, dy, dz) + 1e-3, v = pace * cl(0.55 + 0.2 * d, 0.5, 1.7) / d; wx = dx * v; wy = dy * v; wz = dz * v; }
    else if (style === 'escort') { const f = A[k + 24] + 0.35 * Math.sin(time * 0.31 * A[k + 22] + sd), s = A[k + 26] + 0.25 * Math.sin(time * 0.23 + sd * 2), run = Math.min(1, R.speed); let tx = g.cx + R.fx * f + g.rx * s, ty = g.cy + A[k + 25], tz = g.cz + R.fz * f + g.rz * s;
      if (run < 0.4) { const a = time * 0.42 * A[k + 22] + sd, w = 0.7 + 0.6 * A[k + 23]; tx = g.cx + Math.cos(a) * w; tz = g.cz + Math.sin(a) * w; } wx = R.fx * R.speed + (tx - x) * 1.2; wy = (ty - y) * 0.9; wz = R.fz * R.speed + (tz - z) * 1.2; }
    else {
      const u = A[k + 15] < 0 ? this.rand() : -1;
      if (u >= 0) {      // what next? each fish answers for itself
        if (style === 'pick') { if (u < 0.30) { this.offset(g, k, g.r); st = 0; A[k + 15] = 1.5 + 5 * this.rand(); } else if (u < 0.85) { st = 1; A[k + 15] = 0.16 + 0.26 * this.rand(); const a = cur + (this.rand() - 0.5) * 4.4, e = (this.rand() - 0.35) * 1.2; A[k + 35] = Math.cos(a); A[k + 36] = e; A[k + 37] = -Math.sin(a); } else { st = 2; A[k + 15] = 0.8 + 2.4 * this.rand(); } if (st === 0 && u > 0.2) st = 2; }
        else if (g.graze && g.floor && fear < 0.1 && style === 'roam' && st !== 3 && u < 0.75) { st = 3; const a = this.rand() * TAU, d = 0.25 + 0.9 * this.rand(), fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d; A[k + 35] = fx; A[k + 37] = fz; A[k + 36] = g.floor(fx, fz) + L * 0.36; A[k + 15] = 2.2 + 3.5 * this.rand(); if (Math.abs(A[k + 36] - y) > 1.6) st = 0; }
        else if (u < 0.75 + 0.2 * p.rest) { st = 0; this.offset(g, k, g.r); A[k + 15] = 2.5 + 5 * this.rand(); } else { st = 2; A[k + 15] = (1 + 3 * this.rand()) * p.rest + 0.4; }
        A[k + 16] = st; }
      if (st === 1) { const v = pace * 2.6; wx = A[k + 35] * v; wy = A[k + 36] * v; wz = A[k + 37] * v; ali = coh = 0; }
      else if (st === 3) { const nx = Math.cos(A[k + 3]) * L * 0.4, nz = -Math.sin(A[k + 3]) * L * 0.4, dx = A[k + 35] - x - nx, dy = A[k + 36] - y, dz = A[k + 37] - z - nz, d = h3(dx, dy, dz) + 1e-3, v = Math.min(pace * 1.1, d * 1.3) / d; if (h2(dx, dz) < L * 0.5 + 0.04 && Math.abs(dy) < L * 0.6) { A[k + 41] = 1; wy = dy; } else { wx = dx * v; wy = dy * v; wz = dz * v; } ali = coh = 0; }
      else { const hide = g.kind === 'home' ? 1 - ss(1.0, 2.4, g.far) : 0, dx = g.cx + A[k + 24] * sq - x, dy = g.cy + A[k + 25] * sq - hide * g.spread[1] * 0.8 - y, dz = g.cz + A[k + 26] * sq - z, d = h3(dx, dy, dz) + 1e-3, dead = style === 'hang' ? 0.35 + L : 0.10 + L * 0.8, slow = st === 2 ? 0.25 : 1; const v = d < dead ? 0 : Math.min(pace * (1 + 0.8 * Math.min(1.5, d - dead)), (d - dead) * 0.9 + pace * 0.35) * slow / d; wx = dx * v; wy = dy * v; wz = dz * v; }
    }
    // neighbours: keep apart, go along, stay together. One new face is tried each time, so the six are always the near ones
    const sep = p.sep * L + 0.02, rz = sep * 3.6; let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, mx = 0, my = 0, mz = 0, c = 0, far = -1, fm = 0, panic = 0;
    if (g.n > 1) { for (let m = 0; m < NB && m < g.n; m++) { const j = N[i * NB + m], e = j * ST; if (j === i) { far = 1e9; fm = m; continue; } const dx = x - A[e], dy = y - A[e + 1], dz = z - A[e + 2], d = h3(dx, dy, dz) + 1e-4; if (d > far) { far = d; fm = m; } if (d < sep) { const w = (1 - d / sep) / d; sx += dx * w; sy += dy * w; sz += dz * w; } if (d < rz) { ax += A[e + 32]; ay += A[e + 33]; az += A[e + 34]; mx -= dx; my -= dy; mz -= dz; c++; if (A[e + 17] > panic) { panic = A[e + 17]; if (panic > 0.55 && fear < 0.25) { A[k + 38] = A[e + 38]; A[k + 39] = A[e + 39]; A[k + 40] = A[e + 40]; } } } }
      const j = Math.floor(this.rand() * g.n); if (j !== i) { let dup = false; for (let m = 0; m < NB; m++) if (N[i * NB + m] === j) dup = true; if (!dup) { const e = j * ST, d = h3(x - A[e], y - A[e + 1], z - A[e + 2]); if (d < far) N[i * NB + fm] = j; } }
      if (panic > 0.55 && fear < 0.25) fear = A[k + 17] = panic * 0.72;       // fright runs through a school
      const push = pace * 1.9 + 0.05; wx += sx * push; wy += sy * push * 0.7; wz += sz * push; if (c) { wx += (ax / c - wx) * ali * 0.5 + mx / c * coh; wy += (ay / c - wy) * ali * 0.4 + my / c * coh * 0.6; wz += (az / c - wz) * ali * 0.5 + mz / c * coh; } }
    // hunters and giants: turn away in good time
    for (let m = 0; m < g.nt; m++) { const o = g.th[m], dx = x - o.x, dy = y - o.y, dz = z - o.z, d = h3(dx, dy, dz) + 1e-3, r = o.r; if (d < r) { const f = (1 - d / r) * o.w; wx += dx / d * f; wy += dy / d * f * 0.5; wz += dz / d * f; if (d < r * 0.45 && o.w > 1.2) this.scare(A, k, dx, dy, dz, 0.7); } }
    // make room for the rider: open sideways, close again behind
    const dx = x - R.x, dy = y - R.y, dz = z - R.z, d = h3(dx, dy, dz) + 1e-4, lim = g.shy * (1.25 - 0.5 * A[k + 23]) + L * 0.5 + R.speed * 0.4;
    if (d < lim) { const f0 = 1 - d / lim, f = f0 * f0 * 3.2 + f0 * 0.9; let ux = dx / d, uy = dy / d * 0.6, uz = dz / d; const al = ux * R.fx + uz * R.fz; if (al > 0 && R.speed > 0.2) { ux -= R.fx * al * 0.85; uz -= R.fz * al * 0.85; if (h2(ux, uz) < 0.35) { const s = A[k + 23] > 0.5 ? 1 : -1; ux = -R.fz * s; uz = R.fx * s; } } wx += ux * f; wy += uy * f; wz += uz * f; if (st === 3 && f0 > 0.35) A[k + 16] = 0; if (f0 > 0.5) { fear = Math.max(fear, f0 * 0.6); if (fear > A[k + 17]) { A[k + 17] = fear; A[k + 38] = ux; A[k + 39] = uy; A[k + 40] = uz; } } }
    else if (A[k + 23] > 0.86 && R.speed < 0.25 && d < 5 && d > lim + 0.5 && !p.steady) { const v = pace * 0.6 / d; wx -= dx * v; wy -= dy * v; wz -= dz * v; }     // the bold ones come and look
    if (fear > 0.05) { const f = Math.min(1.9, 6.5 * L + 0.35) * Math.min(1, fear * 1.3), m = Math.min(1, fear * 1.6); wx = wx * (1 - m * 0.7) + A[k + 38] * f; wy = wy * (1 - m * 0.7) + A[k + 39] * f; wz = wz * (1 - m * 0.7) + A[k + 40] * f; }
    const top = style === 'escort' ? 5.5 + R.speed : Math.max(pace * (p.steady ? 1.7 : 2.8), 0.12) + fear * Math.min(2.2, 9 * L) + (d < lim ? 0.5 + R.speed * 0.6 : 0), s = h3(wx, wy, wz); if (s > top) { const m = top / s; wx *= m; wy *= m; wz *= m; }
    A[k + 12] = wx; A[k + 13] = wy; A[k + 14] = wz;
  }
  update(dt0, time) {
    const R = this.R, kit = this.kit, sg = this.W.uSurge.value, cur = Math.atan2(sg.y, -sg.x), swell = 0.10 * Math.cos(time * 0.9) * sg.w / 0.22, K = cl(Math.round(0.066 / Math.max(dt0, 1e-3)), 1, 6), ph = this.tick++, cut = kit.melt + 0.4; this.drawn = 0;
    for (const g of this.list) {
      const far = g.far = h3(g.cx - R.x, g.cy - R.y, g.cz - R.z), lim = cut + g.rad + 2, on = g.style === 'escort' || far < lim + (g.on ? 4 : 0);
      if (!on) { g.on = false; if (g.style === 'path') this.goal(g, dt0); continue; }
      const sp = kit.sp[g.sp]; if (!sp) continue; const fresh = !g.on || R.jumped; g.on = true; this.goal(g, dt0); const A = g.A, p = g.p, floorOK = !!g.floor;
      if (fresh) for (let i = 0; i < g.n; i++) this.place(g, i * ST, cur);
      let al = 0; if (!g.th) g.th = []; g.nt = 0; for (const o of this.threats) { const d = h3(o.x - g.cx, o.y - g.cy, o.z - g.cz); if (d < g.rad + o.r) { g.th[g.nt++] = o; if (o.w > 1.2) al = 1; } } g.alarm += (al - g.alarm) * Math.min(1, dt0 * (al ? 1.6 : 0.35));
      const kk = g.style === 'escort' ? Math.min(K, 2) : far > 18 ? K * 2 : K, dts = dt0 * kk;
      // every fish glides on every frame; turning, stroke and speed are worked out each frame up close, every 2nd to 4th further off
      for (let i = 0; i < g.n; i++) {
        const k = i * ST; A[k] += A[k + 42] * dt0; A[k + 1] += A[k + 43] * dt0; A[k + 2] += A[k + 44] * dt0; A[k + 8] += A[k + 45] * dt0;
        const bx = A[k] - R.x, by = A[k + 1] - R.y, bz = A[k + 2] - R.z, bd = Math.sqrt(bx * bx + by * by + bz * bz), front = bx * R.vx + by * R.vy + bz * R.vz, back = bd > 3 && front < 0.05 * bd, sk = g.style === 'escort' || bd < 5 ? 1 : back ? 6 : bd < 10 ? 2 : bd < 18 ? 3 : 4, t0 = i + ph;
        if (!fresh && t0 % sk) { if (!back && bd < cut) this.draw(kit, sp, g, k, bd, front); continue; }
        const dt = dt0 * sk; if (Math.floor(t0 / sk) % Math.max(1, Math.round(kk / sk)) === 0 || fresh) this.steer(g, i, Math.max(dts, dt), time, cur);
        const L = A[k + 11], fear = A[k + 17], sd = A[k + 10] * TAU, es = Math.min(1, dt * (4 + 9 * fear)); if (fear > 0) A[k + 17] = Math.max(0, fear - dt * 0.62);
        const wx = A[k + 32] += (A[k + 12] - A[k + 32]) * es, wy = A[k + 33] += (A[k + 13] - A[k + 33]) * es, wz = A[k + 34] += (A[k + 14] - A[k + 34]) * es, wh = h2(wx, wz), feed = A[k + 41];
        let want = h2(wh, wy), v = A[k + 6]; const idle = want < L * 0.30 + 0.012 || feed > 0;
        // the nose turns first, the body follows it
        const yT = feed ? A[k + 3] : idle ? cur + (A[k + 10] - 0.5) * 1.5 + 0.55 * Math.sin(time * (0.13 + 0.17 * A[k + 23]) + sd) : Math.atan2(-wz, wx), err = wrapA(yT - A[k + 3]), tm = p.turn * (0.75 + 0.5 * A[k + 23]) * (1 + 1.8 * fear) * (idle ? 0.35 : 1);
        let yr = A[k + 31]; yr += (cl(err * (idle ? 1.1 : 4.2), -tm, tm) - yr) * Math.min(1, dt * (7 + 12 * fear)); A[k + 31] = yr; A[k + 3] = wrapA(A[k + 3] + yr * dt);
        const face = Math.cos(err); if (!idle) want *= 0.30 + 0.70 * Math.max(0, face); let on2 = 0, b = A[k + 27] - dt;
        if (p.steady) { v += (want - v) * Math.min(1, dt * (g.style === 'escort' ? 5 : 1.8)); on2 = 0.75 + 0.25 * Math.sin(time * 0.6 * A[k + 22] + sd); if (v < want * 0.92) on2 += 0.25; }
        else if (idle) { v *= Math.exp(-dt * 2.4); on2 = 0; A[k + 28] = 0; }
        else if (A[k + 28] > 0) { v += (want * 1.5 - v) * Math.min(1, dt * (6 + 6 * fear)); on2 = 1; if (b < 0) { A[k + 28] = 0; b = (0.35 + 1.5 * this.rand()) * (1 - 0.6 * fear); } }
        else { v *= Math.exp(-dt * p.drag * (v > want * 1.7 ? 3 : 1)); if (b < 0 || v < want * 0.55 || fear > 0.6) { A[k + 28] = 1; b = 0.16 + 0.40 * this.rand(); } }
        A[k + 27] = b; A[k + 6] = v; const e3 = Math.min(1, dt * 4);
        const pT = feed ? -0.62 - 0.1 * Math.sin(time * 6 * A[k + 30] + sd) : cl(Math.atan2(wy, Math.max(wh, L * 0.8 + 0.05)), -0.65, 0.6) + (idle ? 0.07 * Math.sin(time * 0.31 + sd * 2) : 0); A[k + 4] += (pT - A[k + 4]) * e3; const bank = cl(-yr * (0.05 + 0.16 * Math.min(1, v / (L * 2.5))), -0.6, 0.6); A[k + 5] += (bank - A[k + 5]) * e3; A[k + 7] += (cl(-yr * 0.26, -1.15, 1.15) - A[k + 7]) * Math.min(1, dt * (6 + 8 * fear));
        // forward along the body; a hovering fish may also drift a little on its breast fins
        const cp = Math.cos(A[k + 4]), sl = 0.55 * (1 - Math.min(1, v / (L * 1.2 + 0.02))); A[k + 42] = Math.cos(A[k + 3]) * cp * v + wx * sl + sg.x * swell; A[k + 43] = Math.sin(A[k + 4]) * v * (feed ? 0 : 1) + wy * (0.35 + sl); A[k + 44] = -Math.sin(A[k + 3]) * cp * v + wz * sl + sg.y * swell; let x = A[k], y = A[k + 1], z = A[k + 2];
        if (floorOK && y < A[k + 18] && A[k + 16] !== 3) y += (A[k + 18] - y) * Math.min(1, dt * 3.2); if (y > -0.35) y = -0.35;
        let dx = x - R.x, dy = y - R.y, dz = z - R.z, d = h3(dx, dy, dz) + 1e-4; const mn = 0.86 + L * 0.55; if (d < mn) { const e = mn / d; x = R.x + dx * e; y = R.y + dy * e; z = R.z + dz * e; d = mn; }
        A[k] = x; A[k + 1] = y; A[k + 2] = z;
        // tail: about 0.65 body lengths per beat, wide while pushing, nearly still while gliding
        const rel = v / L, ef = cl(on2 * (0.30 + rel * 0.17) + 0.06 + fear * 0.55 + Math.abs(yr) * 0.09 + (feed ? 0.12 : 0), 0.05, 1.3); A[k + 9] += (ef - A[k + 9]) * Math.min(1, dt * (ef > A[k + 9] ? 11 : 4.5)); A[k + 45] = TAU * cl(rel * 1.35, 0.45, p.hz + 3 * fear) * A[k + 30] * (0.35 + 0.65 * Math.min(1, A[k + 9] * 3)); if (A[k + 8] > TAU * 40) A[k + 8] -= TAU * 40;
        this.draw(kit, sp, g, k, d, dx * R.vx + dy * R.vy + dz * R.vz);
      }
    }
  }
  draw(kit, sp, g, k, d, front) { const A = g.A; if (d > this.kit.melt + 0.4 || d > 3 && front < 0.2 * d) return;       // in the haze, or behind the view
    kit.put(sp, d, A[k], A[k + 1], A[k + 2], A[k + 11], pose(q, A[k + 3], A[k + 4], A[k + 5]), A[k + 8], A[k + 9], A[k + 7], A[k + 10], A[k + 19], A[k + 20], A[k + 21], 0); this.drawn++; }
}

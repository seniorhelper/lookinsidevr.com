// Where every bee stands and walks. Pure numbers: no rendering, seeded, and no allocation inside at().
//
// Coordinates: a bee lives on one plane (`comb`): a comb face id, 'BOARD' (landing board) or 'CHAIN' (the hanging wax builders).
// (x, y) are that plane's face coordinates, yaw is the heading in the plane: forward = cos(yaw)*uAxis + sin(yaw)*vAxis.
// Use toWorld3(comb, x, y, height) for world positions.
//
// Why nothing can overlap: every free walker owns a lane that no other walker's lane touches, still bees are only placed
// outside all lanes, and the two groups that move together (dancer + followers, queen + court) are solved as one loop in time.
import { COMBS as FACES, BOARD as BD, ANCHORS as AN, CHAIN, cellAt as cellAtA, cellIndex, onComb, lowerEdge } from '../anchors.js';
import { dense } from '../path.js';

const PI = Math.PI, TAU = PI * 2, { sin, cos, sqrt, atan2, min, max, abs, floor, ceil, hypot } = Math;
// body capsule (length, width) by kind; the capsule is the part that must never touch another bee
export const BODY = { worker: [1.5, 0.55], queen: [2.2, 0.62], drone: [1.75, 0.70] };
export const TONGUE = 0.35;                        // gap between the two head tips of a nectar-passing pair
export const CHAIN_PLANE = { id: 'CHAIN', origin: [CHAIN.x, 0, CHAIN.z0], uAxis: [0, 0, 1], vAxis: [0, 1, 0], normal: [1, 0, 0], width: CHAIN.z1 - CHAIN.z0, height: 14 };
const PLANES = { BOARD: BD, CHAIN: CHAIN_PLANE }; for (const f of FACES) PLANES[f.id] = f;
export function toWorld3(comb, x, y, h = 0, out = [0, 0, 0]) { const c = PLANES[comb]; for (let k = 0; k < 3; k++) out[k] = c.origin[k] + c.uAxis[k] * x + c.vAxis[k] * y + c.normal[k] * h; return out; }

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const wrapA = a => a - TAU * floor((a + PI) / TAU);
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- capsule geometry ---------- */
function ptSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l) : 0; const ex = px - ax - dx * t, ey = py - ay - dy * t; return sqrt(ex * ex + ey * ey); }
// distance between the surfaces of two capsules (x, y, yaw, half segment, radius); negative = overlap.
// Far pairs return a lower bound (> 0.6), which is all the placement needs to know.
export function capGap(x1, y1, a1, h1, r1, x2, y2, a2, h2, r2) {
  const far = h1 + r1 + h2 + r2 + 0.6, ox = x2 - x1, oy = y2 - y1, o2 = ox * ox + oy * oy; if (o2 > far * far) return sqrt(o2) - far + 0.6;
  const ux = cos(a1) * h1, uy = sin(a1) * h1, vx = cos(a2) * h2, vy = sin(a2) * h2;
  const ax = x1 - ux, ay = y1 - uy, bx = x1 + ux, by = y1 + uy, cx = x2 - vx, cy = y2 - vy, dx = x2 + vx, dy = y2 + vy;
  const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax), d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  if (d1 * d2 < 0 && d3 * d4 < 0) return -(r1 + r2);
  return min(ptSeg(ax, ay, cx, cy, dx, dy), ptSeg(bx, by, cx, cy, dx, dy), ptSeg(cx, cy, ax, ay, bx, by), ptSeg(dx, dy, ax, ay, bx, by)) - r1 - r2;
}
const HS = k => (BODY[k][0] - BODY[k][1]) / 2, RR = k => BODY[k][1] / 2;
// spatial hash of placed capsules on one plane
class Grid {
  constructor() { this.m = new Map(); }
  add(x, y, a, h, r) { const k = floor(x / 2.4) * 4096 + floor(y / 2.4); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(x, y, a, h, r); }
  free(x, y, a, h, r, gap) { const i = floor(x / 2.4), j = floor(y / 2.4); for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) { const l = this.m.get(u * 4096 + v); if (!l) continue; for (let e = 0; e < l.length; e += 5) { const dx = l[e] - x, dy = l[e + 1] - y, far = h + r + l[e + 3] + l[e + 4] + gap; if (dx * dx + dy * dy >= far * far) continue; if (capGap(x, y, a, h, r, l[e], l[e + 1], l[e + 2], l[e + 3], l[e + 4]) < gap) return false; } } return true; }
}

/* ---------- closed paths ---------- */
// resample a closed polyline [x0,y0,x1,y1...] to even arc spacing, with unwrapped heading
function loopFrom(pts) {
  const n = pts.length / 2, S = new Float64Array(n + 1); for (let i = 0; i < n; i++) { const j = (i + 1) % n; S[i + 1] = S[i] + hypot(pts[2 * j] - pts[2 * i], pts[2 * j + 1] - pts[2 * i + 1]); }
  const L = S[n], N = max(32, ceil(L / 0.05)), ds = L / N, X = new Float32Array(N + 1), Y = new Float32Array(N + 1), A = new Float32Array(N + 1);
  for (let k = 0, i = 0; k < N; k++) { const s = k * ds; while (S[i + 1] < s) i++; const j = (i + 1) % n, f = (s - S[i]) / (S[i + 1] - S[i] || 1); X[k] = pts[2 * i] + (pts[2 * j] - pts[2 * i]) * f; Y[k] = pts[2 * i + 1] + (pts[2 * j + 1] - pts[2 * i + 1]) * f; }
  X[N] = X[0]; Y[N] = Y[0];
  let prev = 0, turn = 0; for (let k = 0; k <= N; k++) { const i = k % N, a = atan2(Y[(i + 2) % N] - Y[(i - 2 + N) % N], X[(i + 2) % N] - X[(i - 2 + N) % N]); A[k] = k ? prev + wrapA(a - prev) : a; if (k) turn = max(turn, abs(A[k] - prev)); prev = A[k]; }
  return { L, N, ds, X, Y, A, maxK: turn / ds };
}
// organic loop: a squashed, rotated, slightly lobed circle
function blob(R, cx, cy, ecc, rot, a2, p2, a3, p3, dir) { const p = []; for (let i = 0; i < 360; i++) { const t = dir * i / 360 * TAU, r = R * (1 + a2 * cos(2 * t + p2) + a3 * cos(3 * t + p3)), u = r * cos(t), v = r * sin(t) * ecc; p.push(cx + u * cos(rot) - v * sin(rot), cy + u * sin(rot) + v * cos(rot)); } return loopFrom(p); }
// turtle drawing for the dance and the landing lanes: ['s', length] straight, ['a', radius, angle] arc (+ = counter-clockwise)
function turtle(x, y, a, cmds) { const p = []; for (const [t, q, w] of cmds) { if (t === 's') { const n = ceil(q / 0.04); for (let i = 0; i < n; i++) { p.push(x, y); x += cos(a) * q / n; y += sin(a) * q / n; } } else { const n = ceil(abs(w) * q / 0.04); for (let i = 0; i < n; i++) { p.push(x, y); a += w / n / 2; x += cos(a) * q * abs(w) / n; y += sin(a) * q * abs(w) / n; a += w / n / 2; } } } return loopFrom(p); }

/* ---------- time tables ---------- */
const HZ = 30;
// A walker that stops at some arc positions. stops = [{s, dur, act, cx, cy}] sorted by s, at least one. v = cruise speed.
function timeStops(P, stops, v) {
  const S = [], ID = [], legs = [], n = stops.length; let T = 0;
  for (let i = 0; i < n; i++) { const a = stops[i], b = stops[(i + 1) % n]; let D = b.s - a.s; if (D <= 1e-6) D += P.L; const ramp = 0.7; let vv = v, run = D / v; if (run < ramp) { run = ramp; vv = D / ramp; }
    a.t0 = T; T += a.dur; a.t1 = T; legs.push({ t0: T, s0: a.s, D, v: vv, ramp, dur: run + ramp }); T += run + ramp; }
  const K = ceil(T * HZ), dt = T / K;
  for (let k = 0, i = 0; k <= K; k++) { const t = min(k * dt, T - 1e-9); while (i < n - 1 && t >= stops[i + 1].t0) i++; const a = stops[i], g = legs[i];
    if (t < a.t1) { S.push(a.s); ID.push(i + 1); continue; }
    const q = t - g.t0, r = g.ramp, I = x => r * g.v * (x * x * x - x * x * x * x / 2);          // distance covered during a smooth ramp
    const d = q < r ? I(q / r) : q > g.dur - r ? g.D - I((g.dur - q) / r) : g.v * r / 2 + g.v * (q - r); S.push(a.s + d); ID.push(0); }
  for (let k = 1; k <= K; k++) while (S[k] < S[k - 1] - 1e-4) S[k] += P.L;
  S[K] = S[0] + P.L; return { T, K, dt, S: Float32Array.from(S), ID: Uint8Array.from(ID), stops };
}
// A walker that never stops, with speed chosen by where she is (vAt(s)), eased in time.
function timeSpeed(P, vAt) {
  const step = 1 / HZ; let s = 0, v = vAt(0); const S = [0];
  while (s < P.L) { v += (vAt(s) - v) * 0.12; s += v * step; }        // one lap to settle, so the seam has no step in speed
  s -= P.L; const s0 = s; while (s < s0 + P.L) { v += (vAt(s % P.L) - v) * 0.12; s += v * step; S.push(s - s0); }
  const K = S.length - 1, k = P.L / S[K]; for (let i = 0; i <= K; i++) S[i] *= k; const T = K * step;
  return { T, K, dt: step, S: Float32Array.from(S), ID: new Uint8Array(K + 1), stops: [] };
}

/* ---------- walkers ---------- */
class Lane {
  constructor(id, comb, role, kind, P, Q, off) { this.id = id; this.comb = comb; this.role = role; this.kind = kind; this.P = P; this.Q = Q; this.off = off; this.period = Q ? Q.T : 0; this.move = 'walk'; }
  at(t, out) {
    const P = this.P, Q = this.Q, tt = t + this.off, n = floor(tt / Q.T), tm = tt - n * Q.T;
    let f = tm / Q.dt, k = f | 0; if (k >= Q.K) k = Q.K - 1; f -= k; const s0 = Q.S[k], ds = Q.S[k + 1] - s0, s = s0 + ds * f;
    let g = (s / P.ds) % P.N; if (g < 0) g += P.N; const i = g | 0, h = g - i;
    out.x = P.X[i] + (P.X[i + 1] - P.X[i]) * h; out.y = P.Y[i] + (P.Y[i + 1] - P.Y[i]) * h; out.yaw = wrapA(P.A[i] + (P.A[i + 1] - P.A[i]) * h);
    out.speed = ds / Q.dt; out.vf = out.speed; out.vs = 0; out.walked = n * P.L + s; out.alt = 0; out.wag = 0; out.k = 0; out.cx = out.x; out.cy = out.y;
    const id = Q.ID[k];
    if (id) { const a = Q.stops[id - 1]; out.act = a.act; out.k = sm(min(tm - a.t0, a.t1 - tm) / 0.6); out.cx = a.cx; out.cy = a.cy; }
    else out.act = this.move;
    if (this.extra) this.extra(out, s % P.L, tt);
    return out;
  }
}
// member of a group solved in advance: periodic samples, smoothed between
class Member {
  constructor(id, comb, role, kind, X, Y, A, dt, off) { const K = X.length; this.id = id; this.comb = comb; this.role = role; this.kind = kind; this.X = X; this.Y = Y; this.C = Float32Array.from(A, cos); this.Sn = Float32Array.from(A, sin); this.K = K; this.dt = dt; this.off = off; this.period = K * dt;
    this.W = new Float32Array(K + 1); for (let k = 0; k < K; k++) this.W[k + 1] = this.W[k] + hypot(X[(k + 1) % K] - X[k], Y[(k + 1) % K] - Y[k]); }
  at(t, out) {
    const K = this.K, tt = t + this.off, n = floor(tt / this.period), tm = tt - n * this.period;
    let f = tm / this.dt, k = f | 0; if (k >= K) k = K - 1; f -= k; const a = (k + K - 1) % K, b = (k + 1) % K, c = (k + 2) % K, X = this.X, Y = this.Y, C = this.C, S = this.Sn, f2 = f * f, f3 = f2 * f;
    // uniform cubic B spline: smooth speed and turning
    const w0 = (1 - 3 * f + 3 * f2 - f3) / 6, w1 = (4 - 6 * f2 + 3 * f3) / 6, w2 = (1 + 3 * f + 3 * f2 - 3 * f3) / 6, w3 = f3 / 6, d0 = -(1 - f) * (1 - f) / 2, d1 = (3 * f2 - 4 * f) / 2, d2 = (-3 * f2 + 2 * f + 1) / 2, d3 = f2 / 2;
    out.x = X[a] * w0 + X[k] * w1 + X[b] * w2 + X[c] * w3; out.y = Y[a] * w0 + Y[k] * w1 + Y[b] * w2 + Y[c] * w3;
    const vx = (X[a] * d0 + X[k] * d1 + X[b] * d2 + X[c] * d3) / this.dt, vy = (Y[a] * d0 + Y[k] * d1 + Y[b] * d2 + Y[c] * d3) / this.dt;
    const hx = C[a] * w0 + C[k] * w1 + C[b] * w2 + C[c] * w3, hy = S[a] * w0 + S[k] * w1 + S[b] * w2 + S[c] * w3;
    out.yaw = atan2(hy, hx); out.speed = sqrt(vx * vx + vy * vy); const hl = sqrt(hx * hx + hy * hy) || 1; out.vf = (vx * hx + vy * hy) / hl; out.vs = (vy * hx - vx * hy) / hl;
    out.walked = n * this.W[K] + this.W[k] + (this.W[k + 1] - this.W[k]) * f; out.act = this.role; out.k = 0; out.wag = 0; out.alt = 0; out.cx = out.x; out.cy = out.y; return out;
  }
}

/* ---------- group solver: members keep their places around a moving leader and never touch her or each other ---------- */
function solveGroup(lead, n, want, rand, hz, iters, gapG) {
  const T = lead.period, K = ceil(T * hz), dt = T / K, o = {}, lx = new Float64Array(K), ly = new Float64Array(K), la = new Float64Array(K), lv = new Float64Array(K);
  for (let k = 0; k < K; k++) { lead.at(k * dt - lead.off, o); lx[k] = o.x; ly[k] = o.y; la[k] = o.yaw; lv[k] = o.speed; }
  const M = []; for (let i = 0; i < n; i++) { const X = new Float64Array(K), Y = new Float64Array(K), A = new Float64Array(K), WX = new Float64Array(K), WY = new Float64Array(K); for (let k = 0; k < K; k++) { const w = want(i, k, K, lx, ly, la); WX[k] = X[k] = w[0]; WY[k] = Y[k] = w[1]; } M.push({ X, Y, A, WX, WY }); }
  const lh = HS(lead.kind), lr = RR(lead.kind), h = HS('worker'), r = RR('worker'), tx = new Float64Array(K), ty = new Float64Array(K);
  const face = (m, k, rate) => { const dx = lx[k] - m.X[k], dy = ly[k] - m.Y[k]; m.A[k] += wrapA(atan2(dy, dx) - m.A[k]) * rate; };
  for (const m of M) for (let k = 0; k < K; k++) face(m, k, 1);
  // push capsule (m,k) out of another capsule, along the line between their nearest points
  const push = (m, k, ox, oy, oa, oh, or, share, gap) => {
    const g = capGap(m.X[k], m.Y[k], m.A[k], h, r, ox, oy, oa, oh, or); if (g >= gap) return 0;
    let bd = 1e9, nx = 0, ny = 0; const ux = cos(m.A[k]), uy = sin(m.A[k]), vx = cos(oa), vy = sin(oa);
    for (let p = -2; p <= 2; p++) for (let q = -4; q <= 4; q++) { const dx = m.X[k] + ux * h * p / 2 - ox - vx * oh * q / 4, dy = m.Y[k] + uy * h * p / 2 - oy - vy * oh * q / 4, d = dx * dx + dy * dy; if (d < bd) { bd = d; nx = dx; ny = dy; } }
    let l = hypot(nx, ny); if (l < 0.25) { nx = m.X[k] - ox; ny = m.Y[k] - oy; l = hypot(nx, ny) || 1; } const e = min(gap - g, 0.5) * share; m.X[k] += nx / l * e; m.Y[k] += ny / l * e; return gap - g; };
  for (let it = 0; it < iters; it++) {
    const late = it > iters * 0.7, pull = late ? 0 : 0.03 * (1 - it / iters), soft = late ? 0.25 : 0.6;
    for (const m of M) {
      for (let k = 0; k < K; k++) { const a = (k + K - 1) % K, b = (k + 1) % K; tx[k] = m.X[k] + soft * ((m.X[a] + m.X[b]) / 2 - m.X[k]) + pull * (m.WX[k] - m.X[k]); ty[k] = m.Y[k] + soft * ((m.Y[a] + m.Y[b]) / 2 - m.Y[k]) + pull * (m.WY[k] - m.Y[k]); }
      m.X.set(tx); m.Y.set(ty);
      for (let k = 0; k < K; k++) face(m, k, 0.3);
      for (let k = 0; k < K; k++) { const a = (k + K - 1) % K, b = (k + 1) % K; tx[k] = m.A[k] + 0.3 * (wrapA(m.A[a] - m.A[k]) + wrapA(m.A[b] - m.A[k])); }
      m.A.set(tx);
    }
    for (let k = 0; k < K; k++) for (let pass = 0; pass < (late ? 2 : 1); pass++) for (let i = 0; i < n; i++) { const m = M[i]; for (let j = i + 1; j < n; j++) { const q = M[j]; push(m, k, q.X[k], q.Y[k], q.A[k], h, r, 0.5, gapG); push(q, k, m.X[k], m.Y[k], m.A[k], h, r, 1, gapG); } push(m, k, lx[k], ly[k], la[k], lh, lr, 1, gapG + 0.06); }
  }
  // last clean-up without smoothing
  for (let it = 0; it < 40; it++) { let bad = 0; for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const m = M[i]; for (let j = 0; j < n; j++) if (j !== i) bad = max(bad, push(m, k, M[j].X[k], M[j].Y[k], M[j].A[k], h, r, 0.3, gapG * 0.8)); bad = max(bad, push(m, k, lx[k], ly[k], la[k], lh, lr, 0.7, gapG)); } if (bad < 0.02) break; }
  return { M, K, dt };
}

/* ---------- the plan ---------- */
export function makePlan({ COMBS = FACES, cellAt = cellAtA, ANCHORS = AN, BOARD = BD, seed = 7, count = 1030, tongue = TONGUE } = {}) {
  const rand = rng(seed), rr = (a, b) => a + rand() * (b - a), still = [], walkers = [], trophallaxis = [];
  const grids = {}, grid = id => grids[id] || (grids[id] = new Grid());
  const eye = dense().filter((p, i) => i % 6 === 0).flatMap(p => [p.x, p.y, p.z]), w3 = [0, 0, 0];
  const nearEye = {}, eyeNear = id => nearEye[id] || (nearEye[id] = (() => { const c = PLANES[id], out = []; for (let i = 0; i < eye.length; i += 3) { const h = (eye[i] - c.origin[0]) * c.normal[0] + (eye[i + 1] - c.origin[1]) * c.normal[1] + (eye[i + 2] - c.origin[2]) * c.normal[2]; if (h > -3 && h < (id === 'BOARD' ? 12 : 3.5)) out.push(eye[i], eye[i + 1], eye[i + 2]); } return out; })());
  const eyeOK = (comb, x, y, alt, pad) => { const eye = eyeNear(comb); toWorld3(comb, x, y, 0.45 + alt, w3); const R2 = (1.3 + pad) ** 2; for (let i = 0; i < eye.length; i += 3) if ((eye[i] - w3[0]) ** 2 + (eye[i + 1] - w3[1]) ** 2 + (eye[i + 2] - w3[2]) ** 2 < R2) return false; return true; };
  const combOf = Object.fromEntries(COMBS.map(c => [c.id, c]));
  // may a body of this kind be here: all on wax (or board), so no leg hangs over an edge, and clear of the rider
  const onPlane = (comb, x, y, a, kind) => { const h = BODY[kind][0] / 2, ux = cos(a) * h, uy = sin(a) * h;
    if (comb === 'BOARD') return x > 1 && x < BOARD.width - 1 && y + uy < BOARD.height + 5 && y - uy > 0.25 && y > 0.8 && (abs(y - BOARD.height) > 1.2 || (x > BOARD.slot.x0 + 0.8 && x < BOARD.slot.x1 - 0.8));
    const c = combOf[comb]; return onComb(c, x, y, 0.7) && onComb(c, x + ux, y + uy, 0.3) && onComb(c, x - ux, y - uy, 0.3); };
  const tmp = {}, cellTmp = {}, idx = {};
  const cellNear = (comb, x, y) => { const c = combOf[comb]; cellIndex(c, x, y, idx); return cellAt(c, idx.i, idx.j, cellTmp); };

  const addStill = (comb, x, y, yaw, role, job, kind = 'worker', extra) => { const s = { id: 'b' + (still.length + walkers.length), comb, x, y, yaw: wrapA(yaw), role, job, kind, phase: rand(), ...extra }; still.push(s); grid(comb).add(x, y, yaw, HS(kind), RR(kind)); return s; };
  const tryStill = (comb, x, y, yaw, role, job, gap = 0.3, extra) => { if (!onPlane(comb, x, y, yaw, 'worker') || !grid(comb).free(x, y, yaw, HS('worker'), RR('worker'), gap) || !eyeOK(comb, x, y, 0, 0.75)) return null; return addStill(comb, x, y, yaw, role, job, 'worker', extra); };
  const reserve = (comb, P, kind) => { const g = grid(comb), h = HS(kind), r = RR(kind), st = max(1, Math.round(0.22 / P.ds)); for (let i = 0; i < P.N; i += st) g.add(P.X[i], P.Y[i], P.A[i], h, r + 0.02); };
  const laneFree = (comb, P, kind, gap) => { if (P.maxK > 1 / 0.9) return false; const g = grid(comb), h = HS(kind), r = RR(kind); for (let i = 0; i < P.N; i += 2) { const x = P.X[i], y = P.Y[i], a = P.A[i]; if (!onPlane(comb, x, y, a, kind) || !g.free(x, y, a, h, r, gap)) return false; if (i % 12 === 0 && !eyeOK(comb, x, y, 0, 0.75)) return false; } return true; };
  const addWalker = w => { walkers.push(w); return w; };

  /* ----- places the stops look at ----- */
  const on = k => ANCHORS[k].on;
  /* ----- the dancer and her followers ----- */
  const D = on('dance'), angle = 40 * PI / 180, RUN = 2.4, RT = 1.05, a0 = PI / 2 - angle;      // the run points `angle` right of straight up
  const dp = turtle(D.x - cos(a0) * RUN / 2, D.y - sin(a0) * RUN / 2, a0, [['s', RUN], ['a', RT, -PI], ['s', RUN], ['a', RT, -PI], ['s', RUN], ['a', RT, PI], ['s', RUN], ['a', RT, PI]]);
  const half = dp.L / 2, inRun = s => { const q = s % half; return q < RUN ? sm(min(q, RUN - q) / 0.35) : 0; };
  const dancer = addWalker(new Lane('dancer', D.comb, 'dancer', 'worker', dp, timeSpeed(dp, s => (s % half) < RUN ? 0.75 : 1.35), 0));
  dancer.runAngle = angle; dancer.runCenter = [D.x, D.y];
  dancer.extra = (out, s, tt) => { const w = inRun(s); if (w > 0) { out.act = 'waggle'; out.k = w; out.wag = w * sin(tt * TAU * 13); } };
  const F = 6, ux = cos(a0), uy = sin(a0);
  // followers: [along the run, to the side] from the dancer
  const slot = [[-1.9, 0.1], [-1.2, 1.3], [-1.2, -1.3], [0.1, 1.55], [0.1, -1.55], [-2.3, -1.2], [-2.3, 1.2]];
  const dg = solveGroup(dancer, F, (i, k, K, lx, ly) => { const [f, l] = slot[i]; let x = 0, y = 0, n = 0, W = Math.round(K / 7); for (let q = -W; q <= W; q++) { const j = (k + q + K) % K; x += lx[j]; y += ly[j]; n++; } x = (x / n + lx[k]) / 2; y = (y / n + ly[k]) / 2; return [x + ux * f + uy * l, y + uy * f - ux * l]; }, rand, 10, 130, 0.14);
  const followers = dg.M.map((m, i) => addWalker(new Member('follower' + i, D.comb, 'follow', 'worker', m.X, m.Y, m.A, dg.dt, dancer.off)));
  /* ----- the queen and her court ----- */
  const Q = on('queen'); let qp = blob(0.98, Q.x, Q.y, 1, 0.35, 0, 0, 0, 0, 1); if (qp.maxK > 1 / 0.9) qp = blob(2.3, Q.x, Q.y, 0.8, 0.35, 0, 0, 0, 0, 1);
  const qStops = [0.04, 0.30, 0.55, 0.78].map((f, i) => { const s = f * qp.L, j = Math.round(s / qp.ds) % qp.N, c = cellNear(Q.comb, qp.X[j] - cos(qp.A[j]) * 0.9, qp.Y[j] - sin(qp.A[j]) * 0.9); return { s, dur: i % 2 ? rr(4, 5) : rr(6, 8), act: i % 2 ? 'pause' : 'lay', cx: c.x, cy: c.y }; });
  const queen = addWalker(new Lane('queen', Q.comb, 'queen', 'queen', qp, timeStops(qp, qStops, 0.32), 0));
  const NC = 9;
  const cg = solveGroup(queen, NC, (i, k, K, lx, ly, la) => { let cx = 0, cy = 0; const W = Math.round(K / 30); for (let q = -W; q <= W; q++) { const j = (k + q + K) % K; cx += cos(la[j]); cy += sin(la[j]); } const h = atan2(cy, cx), t = i / NC * TAU + 0.35 + 0.18 * sin(k / K * TAU * 2 + i * 2.1), u = 2.05 * cos(t), v = 1.5 * sin(t); return [lx[k] + cos(h) * u - sin(h) * v, ly[k] + sin(h) * u + cos(h) * v]; }, rand, 4, 130, 0.12);
  const court = cg.M.map((m, i) => addWalker(new Member('court' + i, Q.comb, 'court', 'worker', m.X, m.Y, m.A, cg.dt, queen.off)));
  for (const [lead, grp] of [[dancer, followers], [queen, court]]) { reserve(lead.comb, lead.P, lead.kind); const g = grid(lead.comb); for (const m of grp) for (let t = 0; t < m.period; t += 0.18) { m.at(t, tmp); g.add(tmp.x, tmp.y, tmp.yaw, HS('worker'), RR('worker') + 0.03); } }

  /* ----- the landing board ----- */
  const landing = [];
  { const TD = [3.2, 5.0, 2.6, 4.2, 5.6, 3.0, 4.6, 2.4, 3.8, 5.2], lanes = [];
    for (const cx of [27.2, 31, 9.4, 35, 5.4, 39, 42.6, 23.4, 13, 17, 29, 33, 37, 41, 11, 7, 15, 25, 21, 19]) { if (lanes.length >= 8) break;
      const rT = 0.95, yOut = -7.5, yIn = BOARD.height + 2.4, len = yIn - yOut, td = TD[lanes.length], dirs = 1;
      const P = turtle(cx + rT, yOut, PI / 2, [['s', len], ['a', rT, PI], ['s', len], ['a', rT, PI]]);
      // the walking part (from the touch-down line to inside) is on the board; the rest is flight
      const altAt = y => y >= td ? 0 : min(7, (td - y) * (td - y) * 0.16);
      let ok = cx - rT > BOARD.slot.x0 + 1 && cx + rT < BOARD.slot.x1 - 1; for (let i = 0; i < P.N && ok; i += 3) { if (!eyeOK('BOARD', P.X[i], P.Y[i], altAt(P.Y[i]), altAt(P.Y[i]) > 0.02 ? 1.45 : 0.95)) ok = false; if (P.Y[i] > td - 1 && !grid('BOARD').free(P.X[i], P.Y[i], P.A[i], HS('worker'), RR('worker'), 0.2)) ok = false; }
      if (!ok) continue;
      const vw = rr(0.7, 1.0), vf = rr(2.6, 3.2);
      const w = new Lane('lander' + lanes.length, 'BOARD', 'forager', 'worker', P, null, 0);
      w.Q = timeSpeed(P, s => { const i = Math.round(s / P.ds) % P.N; return vw + (vf - vw) * sm((td + 0.3 - P.Y[i]) / 3); }); w.period = w.Q.T; w.off = rand() * w.period;
      w.extra = out => { out.alt = altAt(out.y); if (out.alt > 0.05) out.act = 'fly'; else if (out.y > BOARD.height + 0.3) out.act = 'inside'; };
      lanes.push(cx); landing.push(addWalker(w));
      const g = grid('BOARD'); for (let i = 0; i < P.N; i += 4) if (P.Y[i] > td - 1) g.add(P.X[i], P.Y[i], P.A[i], HS('worker'), RR('worker') + 0.02); }
  }
  // fanners in a row facing the entrance, guards facing out
  const fanners = [], guards = [];
  for (let x0 = 19.6; x0 < 34 && fanners.length < 6; x0 += 0.3) { const s = tryStill('BOARD', x0, BOARD.height - 1.6, PI / 2 + rr(-0.08, 0.08), 'fan', 'fan', 0.42); if (s) fanners.push(s); }
  for (let t = 0; t < 600 && guards.length < 7; t++) { const s = tryStill('BOARD', rr(13, 30), rr(6, 9.3), -PI / 2 + rr(-0.7, 0.7), 'guard', 'guard', 0.6); if (s) guards.push(s); }

  /* ----- wax builders hanging in strands below the new comb ----- */
  const chain = [];
  for (let q = 0; q < 6; q++) { const x = 0.6 + q * 0.83 + rr(-0.08, 0.08), z = CHAIN.z0 + x; let y = lowerEdge(0, z) - rr(0.82, 1.05), i = 0;
    while (y - 0.75 > CHAIN.low - 0.2 && i < 5) { const bow = 0.26 * sin(i * 1.7 + q * 1.3), a = PI / 2 + rr(-0.32, 0.32) + bow * 0.4; if (grid('CHAIN').free(x + bow, y, a, HS('worker'), RR('worker'), 0.05)) chain.push(addStill('CHAIN', x + bow, y, a, 'build', 'chain', 'worker', { strand: q, link: i })); y -= rr(1.6, 1.85); i++; } }

  /* ----- nectar passing: face to face, head tips `tongue` apart ----- */
  const pairAt = (comb, x, y, a) => { const d = BODY.worker[0] + tongue, x2 = x + cos(a) * d, y2 = y + sin(a) * d, g = grid(comb), h = HS('worker'), r = RR('worker');
    for (const [px, py, pa] of [[x, y, a], [x2, y2, a + PI], [(x + x2) / 2, (y + y2) / 2, a]]) if (!onPlane(comb, px, py, pa, 'worker') || !g.free(px, py, pa, h, r, 0.3) || !eyeOK(comb, px, py, 0, 0.75)) return false;
    const p = addStill(comb, x, y, a, 'tropha', 'give'), q = addStill(comb, x2, y2, a + PI, 'tropha', 'take'); p.partner = q.id; q.partner = p.id; trophallaxis.push([p, q]); return true; };
  { const H = on('honey'); for (let t = 0, n = 0; t < 400 && n < 4; t++) if (pairAt(H.comb, H.x + rr(-3.5, 3.5), H.y + rr(-2.6, 2), rr(-1.1, 1.1) + (rand() < 0.5 ? PI : 0))) n++;
    for (const c of COMBS) for (let t = 0, n = 0; t < 100 && n < 3; t++) if (pairAt(c.id, rr(2, c.width - 2), rr(c.height * 0.55, c.height - 2), rr(0, TAU))) n++; }

  /* ----- free walkers ----- */
  // where the rider looks on each face: [x, y, spread, weight]
  const hot = {}; for (const c of COMBS) hot[c.id] = [];
  for (const k of ['dance', 'brood', 'queen', 'honey']) { const o = on(k); hot[o.comb].push([o.x, o.y, k === 'queen' ? 6 : 5, 1]); }
  // the face across from each stop is seen too
  for (const c of COMBS) if (!hot[c.id].length) { for (const k of ['dance', 'brood', 'queen', 'honey']) { const o = on(k); if (combOf[o.comb].corridor === c.corridor) { toWorld3(o.comb, o.x, o.y, 0, w3); hot[c.id].push([(w3[2] - c.origin[2]) * c.uAxis[2], o.y, 8, 0.6]); } } }
  const hotAt = (id, x, y) => { let v = 0; for (const [hx, hy, s, w] of hot[id]) v = max(v, w * Math.exp(-((x - hx) ** 2 + (y - hy) ** 2) / (s * s))); return v; };
  const near = (id) => { const l = hot[id]; if (l.length && rand() < 0.74) { const [hx, hy, s] = l[floor(rand() * l.length)]; const r = s * sqrt(-Math.log(1 - rand() * 0.95)), a = rand() * TAU; return [hx + r * cos(a), hy + r * sin(a)]; } const c = combOf[id]; return [rr(1, c.width - 1), rr(1, c.height - 1)]; };

  const free = max(0, count - still.length - walkers.length), share = {}; { let t = 0; for (const c of COMBS) t += share[c.id] = 1 + hot[c.id].reduce((a, h) => a + h[3], 0) * 0.5; for (const c of COMBS) share[c.id] /= t; }
  const wantWalk = Math.round(min(150 - walkers.length, count * 0.15));
  for (const c of COMBS) {
    const n = Math.round(wantWalk * share[c.id]); let got = 0;
    for (let t = 0; t < n * 60 && got < n; t++) {
      const [cx, cy] = near(c.id), big = rand(), R = big < 0.6 ? rr(1.15, 1.9) : big < 0.9 ? rr(1.9, 3.0) : rr(3.0, 4.6);
      const P = blob(R, cx, cy, rr(0.6, 1), rr(0, PI), rr(0, 0.14), rr(0, TAU), rr(0, 0.07), rr(0, TAU), rand() < 0.5 ? 1 : -1);
      if (!laneFree(c.id, P, 'worker', 0.13)) continue;
      // nurses stop with the head over a cell; the others pause now and then
      const k = cellNear(c.id, cx, cy).kind, nurse = (k === 'egg' || k === 'larva' || k === 'capped' || k === 'empty') && rand() < 0.65, ns = max(1, Math.round(P.L / rr(4, 8))), stops = [];
      for (let q = 0; q < ns; q++) { let s = (q + rr(0.2, 0.7)) / ns * P.L, act = rand() < 0.3 ? 'antennate' : rand() < 0.5 ? 'groom' : 'pause', dur = rr(0.7, 3), tx = 0, ty = 0;
        for (let e = 0; e < 14; e++) { const ss = s + e * 0.07, j = Math.round(ss / P.ds) % P.N, hx = P.X[j] + cos(P.A[j]) * 0.62, hy = P.Y[j] + sin(P.A[j]) * 0.62, cell = cellNear(c.id, hx, hy); tx = cell.x; ty = cell.y;
          if (nurse && (cell.kind === 'larva' || cell.kind === 'egg' || cell.kind === 'empty') && hypot(cell.x - hx, cell.y - hy) < 0.14) { s = ss; act = 'head'; dur = rr(2.5, 6); break; } }
        stops.push({ s: s % P.L, dur, act, cx: tx, cy: ty }); }
      stops.sort((a, b) => a.s - b.s);
      const w = new Lane('w' + walkers.length, c.id, nurse ? 'nurse' : 'walker', 'worker', P, timeStops(P, stops, rr(0.55, 1.05)), 0); w.off = rand() * w.period; addWalker(w); reserve(c.id, P, 'worker'); got++;
    }
  }

  /* ----- the part of the comb right in front of the rider at each stop inside: enough bees near the eye ----- */
  const stopBees = [];
  { const FC = { comb: ['A_R', 'A_L'], dance: ['A_R'], brood: ['A_R'], queen: ['B_R'], honey: ['B_R', 'B_L'] }, N = { comb: 15, dance: 9, brood: 11, queen: 5, honey: 13 };
    for (const k in FC) for (const id of FC[k]) { const c = combOf[id], A = ANCHORS[k], ex = (A.eye[2] - c.origin[2]) * c.uAxis[2], ey = A.eye[1] - c.origin[1], lx = A.look[2] * c.uAxis[2], ly = A.look[1]; let got = 0;
      const B0 = k === 'brood' ? [(A.pos[2] - c.origin[2]) * c.uAxis[2], A.pos[1] - c.origin[1]] : null;
      for (let t = 0; t < 6000 && got < N[k]; t++) { const r = 5.4 * sqrt(rand()), a = rand() * TAU, x = ex + lx * 2.4 + r * cos(a), y = ey + ly * 2.4 + r * sin(a) * 0.72, yaw = rand() * TAU, hx = x + cos(yaw) * 0.62, hy = y + sin(yaw) * 0.62, hc = cellNear(id, hx, hy), hk = hc.kind;
        // the brood stop keeps its open larva cells in sight: only bees that work there, with the head in a cell and the body beside the patch
        const inPatch = B0 && abs(x - B0[0]) < 3.0 && abs(y - B0[1]) < 1.9; if (inPatch) continue;
        const nurse = (hk === 'larva' || hk === 'egg') && hypot(hc.x - hx, hc.y - hy) < 0.16; if (B0 && got < 4 && t < 3500 && !(nurse && hk === 'larva')) continue;
        const job = nurse ? 'head' : hk === 'honey' && rand() < 0.6 ? 'drink' : rand() < 0.25 ? 'groom' : 'rest', s = tryStill(id, x, y, yaw, nurse ? 'nurse' : job === 'drink' ? 'honey' : 'rest', job, 0.24); if (s) { got++; stopBees.push(s); } }
      stopBees[k + id] = got; } }

  /* ----- still bees: clusters, denser on brood and around the queen, loose on honey ----- */
  const hash = (i, j, k) => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - floor(s); };
  const noise = (x, y, k) => { const i = floor(x), j = floor(y), u = sm(x - i), v = sm(y - j); return (hash(i, j, k) * (1 - u) + hash(i + 1, j, k) * u) * (1 - v) + (hash(i, j + 1, k) * (1 - u) + hash(i + 1, j + 1, k) * u) * v; };
  const todo = count - still.length - walkers.length; let ci = 0;
  for (const c of COMBS) {
    const n = Math.round(todo * share[c.id]), k = ++ci; let got = 0;
    for (let t = 0; t < n * 120 && got < n; t++) {
      let [x, y] = near(c.id); const cell = cellNear(c.id, x, y).kind;
      const base = cell === 'honeycap' ? 0.12 : cell === 'honey' ? 0.28 : cell === 'larva' || cell === 'egg' || cell === 'capped' ? 1 : cell === 'none' ? 0 : 0.55;
      const clump = sm((noise(x * 0.33, y * 0.33, k) - 0.32) * 2.6);
      if (rand() > base * (0.1 + 0.9 * clump) * (0.3 + 0.7 * hotAt(c.id, x, y))) continue;
      // a small cluster: one bee, then neighbors pressed in beside her with loosely shared heading
      const lead = rand() * TAU, size = 2 + floor(rand() * 6);
      for (let m = 0, tries = 0; m < size && got < n && tries < 30; tries++) {
        const px = m ? x + rr(-1.9, 1.9) : x, py = m ? y + rr(-1.9, 1.9) : y, yaw = m && rand() < 0.4 ? lead + rr(-0.8, 0.8) : rand() * TAU;
        const kind = cellNear(c.id, px + cos(yaw) * 0.6, py + sin(yaw) * 0.6).kind;
        const job = (kind === 'larva' || kind === 'egg') && rand() < 0.45 ? 'head' : kind === 'honey' && rand() < 0.5 ? 'drink' : kind === 'pollen' && rand() < 0.3 ? 'head' : rand() < 0.2 ? 'groom' : rand() < 0.15 ? 'fanidle' : 'rest';
        if (tryStill(c.id, px, py, yaw, job === 'head' ? 'nurse' : job === 'drink' ? 'honey' : 'rest', job === 'fanidle' ? 'rest' : job, rr(0.19, 0.38))) { got++; m++; }
      }
    }
  }
  // room = clear space from her body to the nearest still neighbor's body, so feet can be drawn in where it is tight
  for (const a of still) { a.room = 1; for (const b of still) if (b !== a && b.comb === a.comb && abs(a.x - b.x) < 3 && abs(a.y - b.y) < 3) a.room = min(a.room, capGap(a.x, a.y, a.yaw, HS(a.kind), RR(a.kind), b.x, b.y, b.yaw, HS(b.kind), RR(b.kind))); }
  return { still, walkers, dancer, followers, queen, court, landing, stopBees, trophallaxis, fanners, guards, chain, toWorld: toWorld3, tongue };
}

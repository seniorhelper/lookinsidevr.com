// Plays the stored result of plan.js (worked out once, offline): the same at(t, out) for every walker, without the planning time.
const { sin, cos, sqrt, atan2, min, floor, PI } = Math, TAU = PI * 2, sm = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, wrapA = a => a - TAU * floor((a + PI) / TAU);
class Lane {
  constructor(o) { Object.assign(this, o); this.ds = o.L / o.N; this.dt = o.T / o.K; this.period = o.T; }
  at(t, out) {
    const tt = t + this.off, n = floor(tt / this.T), tm = tt - n * this.T, X = this.X, Y = this.Y, A = this.A, S = this.S, N = this.N; let f = tm / this.dt, k = f | 0; if (k >= this.K) k = this.K - 1; f -= k; const s0 = S[k], d = S[k + 1] - s0, s = s0 + d * f; let g = (s / this.ds) % N; if (g < 0) g += N; const i = g | 0, h = g - i;
    out.x = X[i] + (X[i + 1] - X[i]) * h; out.y = Y[i] + (Y[i + 1] - Y[i]) * h; out.yaw = wrapA(A[i] + (A[i + 1] - A[i]) * h); out.speed = d / this.dt; out.vf = out.speed; out.vs = 0; out.walked = n * this.L + s; out.alt = 0; out.wag = 0; out.k = 0; const id = this.I[k];
    if (id) { const a = this.stops[id - 1]; out.act = a[0]; out.k = sm(min(tm - a[1], a[2] - tm) / .6); } else out.act = 'walk';
    if (this.run) { const e = this.L / 2; let q = s % e; if (q < 0) q += e; if (q < this.run) { out.act = 'waggle'; out.k = sm(min(q, this.run - q) / .35); } }
    if (this.td) { const e = this.td - out.y; out.alt = e <= 0 ? 0 : min(7, e * e * .16); if (out.alt > .05) out.act = 'fly'; else if (out.y > 10.8) out.act = 'inside'; }
    return out; }
}
class Member {
  constructor(o) { Object.assign(this, o); this.period = o.K * o.dt; }
  at(t, out) {
    const K = this.K, tt = t + this.off, n = floor(tt / this.period), tm = tt - n * this.period; let f = tm / this.dt, k = f | 0; if (k >= K) k = K - 1; f -= k; const a = (k + K - 1) % K, b = (k + 1) % K, c = (k + 2) % K, X = this.X, Y = this.Y, C = this.C, S = this.s, f2 = f * f, f3 = f2 * f;
    const w0 = (1 - 3 * f + 3 * f2 - f3) / 6, w1 = (4 - 6 * f2 + 3 * f3) / 6, w2 = (1 + 3 * f + 3 * f2 - 3 * f3) / 6, w3 = f3 / 6, d0 = -(1 - f) * (1 - f) / 2, d1 = (3 * f2 - 4 * f) / 2, d2 = (-3 * f2 + 2 * f + 1) / 2, d3 = f2 / 2;
    out.x = X[a] * w0 + X[k] * w1 + X[b] * w2 + X[c] * w3; out.y = Y[a] * w0 + Y[k] * w1 + Y[b] * w2 + Y[c] * w3; const vx = (X[a] * d0 + X[k] * d1 + X[b] * d2 + X[c] * d3) / this.dt, vy = (Y[a] * d0 + Y[k] * d1 + Y[b] * d2 + Y[c] * d3) / this.dt, hx = C[a] * w0 + C[k] * w1 + C[b] * w2 + C[c] * w3, hy = S[a] * w0 + S[k] * w1 + S[b] * w2 + S[c] * w3, hl = sqrt(hx * hx + hy * hy) || 1;
    out.yaw = atan2(hy, hx); out.speed = sqrt(vx * vx + vy * vy); out.vf = (vx * hx + vy * hy) / hl; out.vs = (vy * hx - vx * hy) / hl; out.walked = n * this.W[K] + this.W[k] + (this.W[k + 1] - this.W[k]) * f; out.act = this.role; out.k = 0; out.wag = 0; out.alt = 0; return out; }
}
export function loadPlan(J, bin) {
  const un = r => { const u = new Uint16Array(bin, r[0], r[1]), a = new Float32Array(r[1]); for (let i = 0; i < a.length; i++) a[i] = r[2] + u[i] * r[3]; return a; };
  const walkers = J.walkers.map(w => { const o = { ...w }; for (const k of ['X', 'Y', 'A', 'S', 'C', 's', 'W']) if (Array.isArray(o[k])) o[k] = un(o[k]); if (o.I) { o.I = new Uint8Array(bin, o.I[0], o.I[1]); return new Lane(o); } return new Member(o); });
  return { air: J.air || [], still: J.still, walkers, guards: J.guards, fanners: J.fanners };
}

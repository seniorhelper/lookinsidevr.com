// Small fish: every fish steers on its own (limited acceleration and turning, burst and glide, faces the current when it
// waits) towards a moving place in its group. Groups open around the rider and close again behind.
import { pose, wrapA, cl, ss, rng } from './core.js';
import * as THREE from 'three';
const ST = 28, TAU = Math.PI * 2;      // x y z vx vy vz yaw pitch roll bend phase effort seed size slotxyz floor burst tr tg tb wx wy wz glide fear spare
const q = new THREE.Quaternion();
export class Schools {
  constructor(kit, rider, W) { this.kit = kit; this.R = rider; this.W = W; this.list = []; this.count = 0; }
  /* o: sp, n, home [x,y,z], spread [x,y,z], size [min,max], speed, floor(x,z), kind mill|loop|orbit|escort|home, path, range, tint, seed */
  add(o) {
    const r = rng(o.seed || this.list.length * 77 + 5), n = o.n, A = new Float32Array(n * ST), g = Object.assign({ kind: 'mill', speed: 0.35, spread: [1, 0.6, 1], range: 26, shy: 1.5, acc: 3, turn: 4.5, tint: 0.1, tight: 0.9, phase: r() * 9, on: false }, o, { A, n, cx: o.home[0], cy: o.home[1], cz: o.home[2], gvx: 0, gvy: 0, gvz: 0, t: r() * 100 });
    for (let i = 0; i < n; i++) { const k = i * ST; let sx, sy, sz, d, tries = 0;
      do { const a = r() * TAU, u = r() * 2 - 1, m = Math.cbrt(r()), h = Math.sqrt(1 - u * u); sx = Math.cos(a) * h * m * g.spread[0]; sy = u * m * g.spread[1]; sz = Math.sin(a) * h * m * g.spread[2]; d = 9;
        for (let j = 0; j < i; j++) { const e = j * ST; d = Math.min(d, Math.hypot(A[e + 14] - sx, A[e + 15] - sy, A[e + 16] - sz)); } } while (d < g.size[1] * 1.15 && ++tries < 14);
      A[k + 14] = sx; A[k + 15] = sy; A[k + 16] = sz; A[k + 12] = r(); A[k + 13] = g.size[0] + (g.size[1] - g.size[0]) * r() ** 1.3; A[k + 10] = r() * TAU; A[k + 18] = r() * 3;
      const v = 1 + (r() - 0.5) * 2 * g.tint; A[k + 19] = v * (1 + (r() - 0.5) * g.tint * 0.7); A[k + 20] = v; A[k + 21] = v * (1 + (r() - 0.5) * g.tint * 0.7); A[k + 6] = r() * TAU;
      A[k + 17] = g.floor && g.kind !== 'escort' && g.kind !== 'loop' ? g.floor(g.home[0] + sx, g.home[2] + sz) + 0.22 + g.size[1] * 0.5 : -999;
      if (g.kind === 'orbit') { A[k + 22] = g.radius[0] + (g.radius[1] - g.radius[0]) * r(); A[k + 23] = r() * TAU; A[k + 24] = 0.85 + r() * 0.3; } }
    this.list.push(g); this.count += n; return g;
  }
  center(g, dt, reset) {
    g.t += dt; const t = g.t, ox = g.cx, oy = g.cy, oz = g.cz;
    if (g.kind === 'loop') { g.path.at(t * g.speed / g.path.len, g); g.cx = g.px; g.cy = g.py; g.cz = g.pz; }
    else if (g.kind === 'escort') { const E = this.R; const s = g.side, a = g.ahead + 1.1 * Math.sin(t * 0.13 + g.phase), w = g.off + 0.5 * Math.sin(t * 0.17 + g.phase * 2); E.ahead(a, g); g.cx = g.px + g.rx * s * w; g.cy = g.py + g.up + 0.25 * Math.sin(t * 0.21); g.cz = g.pz + g.rz * s * w; }
    else { const m = g.drift ?? 0.7; g.cx = g.home[0] + m * (Math.sin(t * 0.11 + g.phase) + 0.4 * Math.sin(t * 0.23)); g.cz = g.home[2] + m * Math.cos(t * 0.09 + g.phase * 1.7); g.cy = g.home[1] + m * 0.3 * Math.sin(t * 0.14 + g.phase); }
    if (reset || dt <= 0) { g.gvx = g.gvy = g.gvz = 0; } else { const k = Math.min(1, dt * 3); g.gvx += (cl((g.cx - ox) / dt, -4, 4) - g.gvx) * k; g.gvy += (cl((g.cy - oy) / dt, -2, 2) - g.gvy) * k; g.gvz += (cl((g.cz - oz) / dt, -4, 4) - g.gvz) * k; }
  }
  update(dt, time) {
    const R = this.R, kit = this.kit, sg = this.W.uSurge.value, cur = Math.atan2(sg.y, -sg.x);      // fish wait with their heads into the current
    const swell = 0.10 * Math.cos(time * 0.9) * sg.w / 0.22;
    for (const g of this.list) {
      const far = Math.hypot(g.cx - R.x, g.cy - R.y, g.cz - R.z), rng_ = g.range + Math.max(g.spread[0], g.spread[2]) + (g.radius ? g.radius[1] : 0), on = g.kind === 'escort' || far < rng_ * (g.on ? 1.12 : 1);
      if (!on) { g.on = false; if (g.kind === 'loop') this.center(g, dt, true); continue; }
      const fresh = !g.on || R.jumped && g.kind === 'escort'; g.on = true; this.center(g, dt, fresh);
      const A = g.A, sp = kit.sp[g.sp]; if (!sp) continue; const shy = g.shy, vm = g.vmax || Math.max(0.9, g.speed * 2.6), hide = g.kind === 'home' ? 1 - ss(1.0, 2.2, far) : 0, c = Math.cos(g.t * 0.05 + g.phase), s = Math.sin(g.t * 0.05 + g.phase);
      const hs = Math.hypot(g.gvx, g.gvz), lx = hs > 0.15 ? g.gvx / hs : 1, lz = hs > 0.15 ? g.gvz / hs : 0, along = g.kind === 'loop' || g.kind === 'escort';
      for (let i = 0; i < g.n; i++) {
        const k = i * ST, sd = A[k + 12] * TAU, L = A[k + 13]; let sx = A[k + 14], sy = A[k + 15], sz = A[k + 16], tx, ty, tz, wx, wy, wz;
        if (g.kind === 'orbit') { const ra = A[k + 22], w = g.speed * A[k + 24] / ra; A[k + 23] = (A[k + 23] + w * dt) % TAU; const a = A[k + 23], rr = ra + 0.5 * Math.sin(g.t * 0.2 + sd); tx = g.cx + Math.cos(a) * rr; tz = g.cz + Math.sin(a) * rr; ty = g.cy + sy + 0.8 * Math.sin(a * 1 + g.t * 0.08); wx = -Math.sin(a) * w * ra; wz = Math.cos(a) * w * ra; wy = 0; }
        else {
          if (along) { const X = sx, Z = sz; sx = lx * X - lz * Z; sz = lz * X + lx * Z; } else { const X = sx; sx = c * X - s * sz; sz = s * X + c * sz; }
          const n1 = Math.sin(time * (0.23 + 0.2 * A[k + 12]) + sd), n2 = Math.cos(time * (0.19 + 0.17 * A[k + 12]) + sd * 3), w = g.wander ?? 0.35, q1 = 1 - 0.72 * hide;
          tx = g.cx + sx * q1 + n1 * w; ty = g.cy + sy * q1 + n2 * w * 0.45 - hide * g.spread[1] * 0.8; tz = g.cz + sz * q1 + Math.sin(sd * 5 + time * 0.21) * w; wx = g.gvx; wy = g.gvy; wz = g.gvz;
        }
        if (ty < A[k + 17]) ty = A[k + 17];
        if (fresh) { A[k] = tx; A[k + 1] = ty; A[k + 2] = tz; A[k + 3] = wx; A[k + 4] = wy; A[k + 5] = wz; A[k + 6] = along || g.kind === 'orbit' ? Math.atan2(-wz, wx) : cur; }
        let x = A[k], y = A[k + 1], z = A[k + 2], vx = A[k + 3], vy = A[k + 4], vz = A[k + 5];
        // burst and glide: the pull towards the place in the group comes in pushes
        let b = A[k + 18] - dt; if (b < 0) b = 0.9 + 1.9 * ((A[k + 12] * 7.3 + time * 0.61) % 1); A[k + 18] = b; const push = b < 0.55 ? 1.5 : 0.75;
        const kp = g.tight * push; wx += (tx - x) * kp; wy += (ty - y) * kp; wz += (tz - z) * kp;
        // make room for the rider
        let dx = x - R.x, dy = y - R.y, dz = z - R.z, d = Math.hypot(dx, dy, dz) + 1e-4, lim = shy + L * 0.5 + R.speed * 0.35, fear = 0;
        if (d < lim) { fear = 1 - d / lim; const f = fear * fear * 9 + fear * 1.2; let ux = dx / d, uy = dy / d * 0.6, uz = dz / d; const al = ux * R.fx + uz * R.fz; if (al > 0 && R.speed > 0.2) { ux -= R.fx * al * 0.85; uz -= R.fz * al * 0.85; const h = Math.hypot(ux, uz); if (h < 0.35) { const sgn = A[k + 12] > 0.5 ? 1 : -1; ux = -R.fz * sgn; uz = R.fx * sgn; } } wx += ux * f; wy += uy * f; wz += uz * f; }
        let ws = Math.hypot(wx, wy, wz), top = vm * (1 + fear * 2.2) + hs; if (ws > top) { ws = top / ws; wx *= ws; wy *= ws; wz *= ws; }
        const ac = g.acc * (1 + 3 * fear) * dt, ax = wx - vx, ay = wy - vy, az = wz - vz, am = Math.hypot(ax, ay, az), ak = am > ac ? ac / am : 1; vx += ax * ak * 0.9; vy += ay * ak * 0.9; vz += az * ak * 0.9;
        x += (vx + sg.x * swell) * dt; y += vy * dt; z += (vz + sg.y * swell) * dt;
        dx = x - R.x; dy = y - R.y; dz = z - R.z; d = Math.hypot(dx, dy, dz) + 1e-4; const mn = 0.86 + L * 0.55; if (d < mn) { const e = mn / d; x = R.x + dx * e; y = R.y + dy * e; z = R.z + dz * e; d = mn; }
        A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = vx; A[k + 4] = vy; A[k + 5] = vz;
        // face where it swims; face the current when it waits
        const hv = Math.hypot(vx, vz), v = Math.hypot(hv, vy), want = hv > 0.07 + L * 0.25 ? Math.atan2(-vz, vx) : cur + 0.5 * Math.sin(time * 0.2 + sd); let yr = wrapA(want - A[k + 6]) * (hv > 0.1 ? 5 : 1.2); const tm = g.turn * (1 + fear); yr = cl(yr, -tm, tm); A[k + 6] = wrapA(A[k + 6] + yr * dt);
        const e3 = Math.min(1, dt * 4); A[k + 7] += (cl(Math.atan2(vy, Math.max(hv, 0.25)), -0.6, 0.6) - A[k + 7]) * e3; A[k + 8] += (cl(yr * -0.13, -0.45, 0.45) - A[k + 8]) * e3; A[k + 9] += (cl(yr * -0.24, -1, 1) - A[k + 9]) * e3;
        const rel = v / L, ef = cl(0.10 + rel * 0.20 + (b < 0.55 ? 0.25 : -0.05) * Math.min(1, rel) + fear * 0.6 + Math.abs(yr) * 0.10, 0.06, 1.25); A[k + 11] += (ef - A[k + 11]) * Math.min(1, dt * 7);
        A[k + 10] = (A[k + 10] + TAU * cl(rel * 1.25, 0.55, g.beat || 4.2) * dt) % (TAU * 40);
        if (d > 3 && dx * R.vx + dy * R.vy + dz * R.vz < 0.2 * d) continue;       // behind the view
        if (d > g.range + 9) continue; const fade = ss(g.range + 9, g.range + 4, d);
        kit.put(sp, d, x, y, z, L * fade, pose(q, A[k + 6], A[k + 7], A[k + 8]), A[k + 10], A[k + 11], A[k + 9], A[k + 12], A[k + 19], A[k + 20], A[k + 21], 0);
      }
    }
  }
}

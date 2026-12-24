// Moves one animal: planted feet with leg solving, walking, breathing, tail and neck that follow with delay, looking, chewing, blinking.
import * as THREE from 'three';
import { cl, ss, damp, wob } from './core.js';
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), PI = Math.PI;
const ang = (y, z) => Math.atan2(z, y), wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };

export class Rig {
  constructor(kit, animal, o = {}) {
    Object.assign(this, animal); this.kit = kit; this.o = o; this.seed = o.seed || 1; this.sc = this.mesh.scale.x; const I = this.sp.info, at = this.sp.at; this.info = I; this.t = (o.seed || 0) * 7.3; this.phase = o.phase || 0; this.speed = 0; this.move = 0; this.yaw = 0; this.pos = new THREE.Vector3(); this.pitch = 0;
    this.chain = p => { const l = []; for (let i = 0; this.B[p + i]; i++) l.push(this.B[p + i]); return l; }; this.tail = this.chain('tail'); this.spine = this.chain('spine'); this.neck = this.chain('neck'); this.head = this.B.head; this.jaw = this.B.jaw;
    this.legs = []; for (const k in I.legs) for (const s of ['_l', '_r']) { const n = k === 'hind' ? ['thigh', 'shin', 'foot', 'toes'] : ['arm', 'fore', 'hand', 'fingers'], J = I.legs[k], b = n.map(x => this.B[x + s]); if (!b[0]) continue;
      const H = J[0], K = J[1], A = J[2], T = J[3]; this.legs.push({ k, s, b, H, K, A, T, L1: Math.hypot(K[1] - H[1], K[2] - H[2]), L2: Math.hypot(A[1] - K[1], A[2] - K[2]), a1: ang(K[1] - H[1], K[2] - H[2]), a2: ang(A[1] - K[1], A[2] - K[2]), at: [T[1] - A[1], T[2] - A[2]], dir: k === 'hind' ? 1 : -1, hy: k === 'hind' ? 0 : 1, down: true, q: -1, dx: 0, z: 0, ph: (I.gait ? I.gait[k + s] : { hind_l: 0, fore_l: .22, hind_r: .5, fore_r: .72 }[k + s]), g: 0, x: J[3][0] * (s === '_l' ? 1 : -1) }); }
    this.look = null; this.ly = this.lp = 0; this.want = { ny: 0, np: 0, hp: 0, hy: 0, hr: 0, jaw: 0 }; this.cur = { ...this.want }; this.blinkT = 2 + this.seed % 3; this.blink = 0; this.lidHold = 0; const e = I.eye; if (e) { const out = _v.set(...e.out).normalize(), ax = _w.set(...e.ax); ax.addScaledVector(out, -out.dot(ax)).normalize(); const up = _a.crossVectors(out, ax); this.lidAx = (up.y > 0 ? ax : ax.clone().negate()).clone(); }
    this.onStep = null; this.sway = o.sway ?? 1; this.gy = 0; this.breathe = o.breathe ?? 1; this.period = 1;
  }
  // stand or walk: position and heading are set by the caller, v = forward speed in m/s (world), turn = heading change per second
  place(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; }
  update(dt, v = 0, turn = 0) {
    const I = this.info, B = this.B, sc = this.sc, G = this.ground || this.kit.env.groundH, m = this.mesh; this.t += dt; const t = this.t; this.speed = v; this.move = damp(this.move, v > .02 ? 1 : 0, 2.2, dt); this.trn = damp(this.trn || 0, turn, 1.5, dt);
    // stride: length grows with speed; a big animal steps slowly
    const st = I.stride * sc, stride = st * (.62 + .38 * cl(v / (I.pace * sc))), T = v > .02 ? stride / v : 1e9; this.period = T; if (v > .02) this.phase = (this.phase + dt / T) % 1; const duty = I.duty || .7, reach = stride * duty / sc;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), at = (lx, lz) => G(this.pos.x + (lx * c + lz * s) * sc, this.pos.z + (-lx * s + lz * c) * sc);
    const zh = this.legs[0] ? this.legs[0].T[2] : (I.back ?? 0), zf = I.front ?? (this.legs.length > 2 ? this.legs[2].T[2] : zh + .5 * I.size), ga = at(0, zh), gb = at(0, zf); const slope = this.legs.length !== 2 ? Math.atan2(gb - ga, (zf - zh) * sc) : 0; this.pitch = damp(this.pitch, slope * .8, 3, dt || 1); const gy = ga + (0 - zh) * sc * Math.tan(this.pitch); this.gy = gy;
    m.position.set(this.pos.x, gy, this.pos.z); m.rotation.set(-this.pitch, this.yaw, 0, 'YXZ');
    // body motion
    const w = this.move, ph = this.phase * 2 * PI, idle = (1 - w) * this.sway, R = B.root, bob = I.bob || .02, sx = Math.sin(t * I.idle * .9 + this.seed) * .035 * idle * I.size + w * Math.sin(ph + .6) * (I.swayW || .03), dy = -w * bob * (.5 + .5 * Math.cos(ph * 2 + (I.bobPh || 0))) - (I.crouch || 0) - idle * .008 * I.size * (1 + Math.sin(t * I.idle * 1.3)) + (this.dy || 0);
    R.position.copy(R.userData.rest); R.position.x += sx; R.position.y += dy; const rp = (this.rootPitch || 0); R.rotation.set(rp, w * Math.sin(ph) * (I.hipYaw || .03), -sx * .25 + w * Math.sin(ph + .4) * (I.hipRoll || .02), 'YXZ');
    this.spine.forEach((b, i) => { b.rotation.set((this.spinePitch || 0) + Math.sin(t * I.idle * 1.1 - i * .4) * .006 * idle, -w * Math.sin(ph) * (I.hipYaw || .03) * .7 + this.trn * .22, -w * Math.sin(ph + .4) * (I.hipRoll || .02) * .6); });
    // legs: a foot on the ground stays where it was put; it lifts, swings and lands ahead of the hip, or steps back under the body when standing
    const walk = v > .02, busy = this.legs.some(L => L.q >= 0), Ts = .55 * Math.sqrt(Math.max(.1, I.size * sc)), D = duty, tgt = walk ? reach * .5 : 0; let sr = 0; for (const b of this.spine) sr += b.rotation.z;
    for (const L of this.legs) { const p = (this.phase + L.ph) % 1; let y = 0, mu = 0, curl = 0;
      if (L.wx !== undefined) { const dx = (L.wx - this.pos.x) / sc, dz = (L.wz - this.pos.z) / sc; L.dx = dx * c - dz * s - L.x; L.z = dx * s + dz * c - L.T[2]; }
      if (L.wx === undefined || Math.hypot(L.dx, L.z) > st / sc * 1.1 + .05) { L.q = -1; L.z = L.dx = 0; this.plant(L, 0, 0, c, s); }
      const far = !busy && !this.stepped && (Math.abs(L.z) > st / sc * .46 || Math.abs(L.dx) > st / sc * .12); if (L.q < 0 && (walk ? p >= D || far : !busy && !this.stepped && (Math.abs(L.z) > .035 * st / sc || Math.abs(L.dx) > .03 * st / sc))) { L.q = 0; L.z0 = L.z; L.x0 = L.dx; this.stepped = true; }
      if (L.q >= 0) { L.q = walk && p >= D ? Math.max(L.q, (p - D) / (1 - D)) : L.q + dt / Ts; if (L.q >= 1 || (walk && p < D && L.q > .85)) { L.q = -1; L.z = tgt; L.dx = 0; this.plant(L, 0, tgt, c, s); if (walk && this.onStep) this.onStep(this, L); } else { const q = L.q, e = q * q * (3 - 2 * q), k = walk ? 1 : .45; L.z = L.z0 + (tgt - L.z0) * e; L.dx = L.x0 * (1 - e); y = Math.sin(PI * Math.pow(q, .85)) * (I.lift || .25) * k; mu = (I.push || .45) * (1 - ss(0, .6, q)) * 1.2 * k * (L.roll ?? 1) - (I.strike || 0) * ss(.6, 1, q) * k; curl = (I.curl || .5) * Math.sin(PI * Math.min(1, q * 1.1)) * k; } }
      if (L.q < 0) { const q = p / D; mu = w * (ss(.78, 1, q) * (I.push || .45) * 1.2 - ss(.1, 0, q) * (I.strike || 0)); if (p >= D) mu = 0; L.roll = w; curl = -mu; }
      L.down = L.q < 0; const gd = (at(L.x + L.dx, L.T[2] + L.z) - gy) / sc - (L.T[2] + L.z) * Math.tan(this.pitch); L.g = damp(L.g, cl(gd, -.25, .25), 14, dt || 1); y += L.g; const ph0 = R.rotation.z + (L.hy ? sr : 0); this.solve(L, y, L.z, mu, sx, dy, rp, curl, ph0); }
    this.stepped = false;
    // tail: a slow wave with delay, stiffer near the hip; lags behind when turning
    const n = this.tail.length, ta = I.tail || { a: .05, w: .8, d: .45, p: .02 }; this.tail.forEach((b, i) => { const k = (i + 1) / n; b.rotation.set(Math.sin(t * ta.w * .73 - i * ta.d + 1) * ta.p * k + (ta.lift ? ta.lift[i] || 0 : 0) + (this.tailPitch ? this.tailPitch(i, k) : 0), (Math.sin(t * ta.w - i * ta.d) + .4 * Math.sin(t * ta.w * .43 - i * ta.d * .6 + this.seed)) * ta.a * k + w * Math.sin(ph - .8 - i * .5) * (ta.walk || .03) - this.trn * .30 * (1 - .4 * k), 0); });
    // neck and head
    const W = this.want, C = this.cur, nk = this.neck.length, lim = I.look || { yaw: 1.1, up: .5, down: .6 }; let gyw = W.ny, gp = W.np;
    // looking at something: turn until the head really points there (side = how far to the side of it, so that one eye faces the target)
    this.ay ??= 0; this.ap ??= 0; const tr = (I.turnRate || 1.1) * dt; if (this.look && dt) { _v.setFromMatrixPosition(this.head.matrixWorld); _v.subVectors(this.look, _v); _w.set(0, 0, 1).transformDirection(this.head.matrixWorld); const ey = wrap(Math.atan2(_v.x, _v.z) + (this.side || 0) - Math.atan2(_w.x, _w.z)), ep = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) + (this.tilt || 0) - Math.asin(cl(_w.y, -1, 1)); this.ay = cl(this.ay + cl(ey * 1.6 * dt, -tr, tr), -lim.yaw * 1.25, lim.yaw * 1.25); this.ap = cl(this.ap + cl(ep * 1.6 * dt, -tr, tr), -lim.down, lim.up); } else { this.ay -= cl(this.ay * 1.6 * dt, -tr, tr); this.ap -= cl(this.ap * 1.6 * dt, -tr, tr); }
    const r = I.turnRate || 1.1; for (const k of ['ny', 'np', 'hp', 'hy', 'hr', 'jaw']) { const tg = k === 'ny' ? gyw : k === 'np' ? gp : W[k], sp = k === 'jaw' ? 9 : r; this['_' + k] = damp(this['_' + k] || 0, tg, sp * 1.6, dt); C[k] = damp(C[k], this['_' + k], sp * 1.6, dt); }
    this.neck.forEach((b, i) => { const k = (i + 1) / nk, f = I.neckW ? I.neckW[i] : 1 / (nk + .6); b.rotation.set((C.np - this.ap * .5) * f + (this.neckPose ? this.neckPose[i] : 0) + Math.sin(t * I.idle * 1.2 - i * .5) * .008 + w * Math.sin(ph * 2 - i * .35 + (I.nodPh || 0)) * (I.nod || .012), (C.ny + this.ay * .78) * f + Math.sin(t * I.idle * .6 - i * .4 + this.seed) * .012 - w * Math.sin(ph) * .01, C.hr * f * .5, 'YXZ'); });
    if (this.head) this.head.rotation.set(C.hp + C.np * .12 - this.ap * .5 - w * Math.sin(ph * 2 - 1.2) * (I.nod || .012) * nk * .7, C.hy + C.ny * .2 + this.ay * .24, C.hr, 'YXZ'); if (this.jaw) this.jaw.rotation.x = -(I.jawClose || 0) + C.jaw;
    // blink
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 1; this.blinkT = 3.5 + 3 * (1 + wob(t, this.seed)); } if (this.blink > 0) this.blink = Math.max(0, this.blink - dt / (I.blink || .42)); const bl = Math.max(this.lidHold, Math.sin(PI * this.blink) ** .7 || 0); if (this.lidAx) for (const s of ['_l', '_r']) { const b = B['lid' + s]; if (b) { _a.copy(this.lidAx); let an = -bl * I.eye.close * PI / 180; if (s === '_r') { _a.x *= -1; an = -an; } b.quaternion.setFromAxisAngle(_a, an); } }
    this.mesh.material.userData.u.uBreath.value = (.5 + .5 * Math.sin(t * I.breathe)) * (I.breathA || .02) * this.breathe;
  }
  plant(L, dx, z, c, s) { const lx = L.x + dx, lz = L.T[2] + z; L.wx = this.pos.x + (lx * c + lz * s) * this.sc; L.wz = this.pos.z + (-lx * s + lz * c) * this.sc; }
  // two-bone solve in the side plane; angles are turns about x
  solve(L, y, z, mu, sx, dy, rp, curl, roll) {
    const cm = Math.cos(mu), sm = Math.sin(mu), ty = L.T[1] + y, tz = L.T[2] + z, ay = ty - (L.at[0] * cm - L.at[1] * sm), az = tz - (L.at[0] * sm + L.at[1] * cm);   // ankle
    // hip position after the body moved
    const p = L.b[0].parent; let hy = L.H[1] + dy, hz = L.H[2]; if (rp || p !== this.B.root) { const R = this.sp.at.root, c = Math.cos(rp), s = Math.sin(rp), oy = L.H[1] - R[1], oz = L.H[2] - R[2]; if (rp) { hy = R[1] + dy + oy * c - oz * s; hz = R[2] + oy * s + oz * c; } }
    let vy = ay - hy, vz = az - hz, d = Math.hypot(vy, vz); const mx = (L.L1 + L.L2) * .9995; if (d > mx) d = mx; const a = ang(vy, vz), ca = cl((L.L1 * L.L1 + d * d - L.L2 * L.L2) / (2 * L.L1 * d), -1, 1), al = Math.acos(ca) * L.dir, A1 = a - al * 1, ky = hy + L.L1 * Math.cos(A1), kz = hz + L.L1 * Math.sin(A1), A2 = ang(ay - ky, az - kz);
    const pr = rp + (p === this.B.root ? 0 : (this.spinePitch || 0) * this.spine.length), t1 = wrap(A1 - L.a1), t2 = wrap(A2 - L.a2); L.b[0].rotation.set(t1 - pr, 0, (L.dx - sx) / Math.max(.02, L.H[1]) - roll); L.b[1].rotation.x = t2 - t1; L.b[2].rotation.x = mu - t2; if (L.b[3]) L.b[3].rotation.x = curl;
  }
  headPos(out) { return out.setFromMatrixPosition(this.head.matrixWorld); }
}
const _m = new THREE.Matrix4(), _h = new THREE.Vector3(); function at0(a, b) { return _h.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

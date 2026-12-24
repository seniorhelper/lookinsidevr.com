// One four-legged animal: planted hooves with leg solving, walk and trot footfalls, resting leg, breathing, ears, tail, looking, drinking, blinking.
// All leg turns are about the side axis, solved in the side plane of the shoulder or hip after the body has moved, so a hoof on the ground never slides.
import * as THREE from 'three';
import { cl, ss, damp, wob, rng } from './core.js';
const PI = Math.PI, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, ang = (y, z) => Math.atan2(z, y), lerp = (a, b, k) => a + (b - a) * k;
const WALK = { hind_l: 0, fore_l: .25, hind_r: .5, fore_r: .75 }, TROT = { hind_l: 0, fore_l: .5, hind_r: .5, fore_r: 1 };
const DEF = { size: 1.55, walk: 1.5, trot: 3.0, strideW: 1.72, strideT: 2.35, dutyW: .63, dutyT: .46, lift: .10, liftT: .15, knee: 1.05, hock: .55, ctr: { fore: .09, hind: .10 }, bobW: .010, bobT: .035, nod: .075, breathe: 1.15, breathA: .007, turnRate: 1.5, idle: .5, toe: .105 };

export class Quad {
  constructor(kit, animal, o = {}) {
    Object.assign(this, animal); this.kit = kit; this.o = o; this.sc = this.mesh.scale.x; const I = this.info = this.sp.info, at = this.sp.at; this.c = { ...DEF, ...(I.move || {}), ...(o.move || {}) }; this.z1 = this.c.size / 1.55; this.seed = o.seed || 1; this.r = rng(this.seed * 977 + 3); this.t = this.seed * 7.3; this.phase = this.r(); this.speed = 0; this.w = 0; this.tr = 0; this.yaw = 0; this.pos = new THREE.Vector3(); this.gy = 0; this.pitch = 0; this.root = null;
    const B = this.B, ch = p => { const l = []; for (let i = 0; B[p + i]; i++) l.push(B[p + i]); return l; }; this.spine = ch('spine'); this.neck = ch('neck'); this.tail = ch('tail'); this.head = B.head;
    this.legs = []; for (const k of ['fore', 'hind']) for (const s of ['_l', '_r']) { const x = s === '_l' ? 1 : -1, fo = k === 'fore', n = fo ? ['arm', 'fore', 'cannonf', 'pastf', 'hooff'] : ['thigh', 'gaskin', 'cannonh', 'pasth', 'hoofh'], J = n.map(q => at[q + s]), d = (a, b) => [J[b][1] - J[a][1], J[b][2] - J[a][2]], L = { k, s, fo, x: J[4][0], hx: J[0][0], b: n.map(q => B[q + s]), scap: B['scap' + s], par: fo ? this.spine[this.spine.length - 1] : B.root, J, pa: d(3, 4), q: -1, z: 0, dx: 0, z0: 0, x0: 0, mu: 0, rest: 0, load: 0 };
      if (fo) { L.s1 = d(0, 1); L.a = d(1, 2); L.b2 = d(2, 3); L.dir = 1; } else { const f = d(0, 1), c = d(2, 3); L.f = f; L.cn = c; L.s2 = d(1, 2); L.dir = -1; } L.gy0 = J[4][1]; this.legs.push(L); }
    this.look = null; this.ly = this.lp = 0; this.cur = { ny: 0, np: 0, hp: 0, hr: 0, hy: 0, jaw: 0 }; this.want = { ...this.cur }; this.ear = [0, 0]; this.earT = [0, 0]; this.earN = [0, 0]; this.blinkT = 1 + this.r() * 3; this.blink = 0; this.swT = this.r() * 4; this.sw = 0; this.shT = 8 + this.r() * 25; this.sh = 0; this.restLeg = -1; this.restT = this.r() * 6; this.restK = 0; this.flickT = 3;
    const e = I.eye; if (e) { const out = _v.set(...e.out).normalize(), ax = _w.set(...e.ax); ax.addScaledVector(out, -out.dot(ax)).normalize(); const up = _a.crossVectors(out, ax); this.lidAx = up.y > 0 ? ax.clone() : ax.clone().negate(); }
    this.idle = o.idle ?? 1; this.neckBase = o.neck || 0; this.onStep = null; this.mats = [];
  }
  place(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; }
  // hoof target of a leg in the body frame of the ground: planted point in the world -> local
  local(L, c, s) { const dx = (L.wx - this.pos.x) / this.sc, dz = (L.wz - this.pos.z) / this.sc; L.dx = dx * c - dz * s - L.x; L.z = dx * s + dz * c - L.J[4][2]; }
  plant(L, dx, z, c, s) { const lx = L.x + dx, lz = L.J[4][2] + z; L.wx = this.pos.x + (lx * c + lz * s) * this.sc; L.wz = this.pos.z + (-lx * s + lz * c) * this.sc; }
  update(dt, v = 0, turn = 0) {
    const C = this.c, B = this.B, sc = this.sc, G = this.ground || this.kit.env.groundH, m = this.mesh, I = this.info; this.t += dt; const t = this.t; this.speed = v; const walk = v > .03; this.w = damp(this.w, walk ? 1 : 0, 2.6, dt); this.tr = damp(this.tr, ss(C.walk * 1.25 * sc, C.trot * .85 * sc, v), 1.6, dt); this.trn = damp(this.trn || 0, turn, 2, dt); const tr = this.tr, w = this.w;
    const S = lerp(C.strideW * (.62 + .38 * cl(v / (C.walk * sc), 0, 1.25)), C.strideT, tr) * sc, duty = lerp(C.dutyW, C.dutyT, tr), reach = S * duty / sc; if (walk) this.phase = (this.phase + v * dt / S) % 1; const ph = this.phase * 2 * PI;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), at = (lx, lz) => G(this.pos.x + (lx * c + lz * s) * sc, this.pos.z + (-lx * s + lz * c) * sc);
    const zf = this.legs[0].J[4][2], zh = this.legs[2].J[4][2], ga = at(0, zh), gb = at(0, zf), slope = Math.atan2(gb - ga, (zf - zh) * sc); this.pitch = damp(this.pitch, slope, 5, this.first === undefined ? 9 : dt); this.first = 1; const gy = this.gy = (ga + gb) / 2 - (zf + zh) / 2 * sc * Math.tan(this.pitch);
    m.position.set(this.pos.x, gy, this.pos.z); m.rotation.set(-this.pitch, this.yaw, 0, 'YXZ');
    // --- resting one hind leg while standing
    const idle = (1 - w) * this.idle; this.restT -= dt; if (this.restT < 0) { this.restLeg = this.o.noRest ? -1 : this.r() < .72 ? (this.restLeg === 2 ? 3 : 2) : -1; this.restT = 9 + this.r() * 16; } this.legs.forEach((L, i) => { L.rest = damp(L.rest, i === this.restLeg && !walk && w < .15 ? 1 : 0, 1.3, dt); }); const rl = this.legs[2].rest, rr = this.legs[3].rest, tilt = rl - rr;
    // --- trunk
    const R = B.root, z1 = this.z1, sx = z1 * (idle * (.010 * Math.sin(t * .37 + this.seed) - tilt * .022) + w * Math.sin(ph + 2.2) * lerp(.010, .004, tr)), dy = -lerp(C.bobW * (.5 + .5 * Math.cos(ph * 2 + .6)), C.bobT * (.5 + .5 * Math.cos(ph * 2 + 1.2)), tr) * w - (Math.abs(tilt)) * .010 * z1 + (this.dy || 0) - .004 * z1;
    R.position.copy(R.userData.rest); R.position.x += sx; R.position.y += dy; R.position.z += this.dz || 0; R.rotation.set((this.rp || 0) + w * Math.sin(ph * 2 + .8) * lerp(.008, .012, tr), w * Math.sin(ph + .3) * .030, w * Math.sin(ph + .5) * lerp(.035, .018, tr) + tilt * .055, 'YXZ');
    const ns = this.spine.length; this.spine.forEach((b, i) => b.rotation.set(-w * Math.sin(ph * 2 + .8) * .003, -w * Math.sin(ph + .3) * .030 / ns * 1.4 + this.trn * .07, -(w * Math.sin(ph + .5) * lerp(.035, .018, tr) + tilt * .055) * .33));
    m.updateMatrix(); R.updateMatrix(); this.spine.forEach(b => b.updateMatrix());
    // --- legs
    const steps = !walk && w < .5, busy = this.legs.some(L => L.q >= 0); let began = false;
    for (const L of this.legs) {
      const off = lerp(WALK[L.k + L.s], TROT[L.k + L.s], tr), p = ((this.phase + off) % 1 + 1) % 1, ctr = C.ctr[L.k], tgt = walk ? reach * .5 + ctr * w : (L.fo ? 0 : L.rest * .07 * this.z1) + (L.home || 0), D = 1 - duty; let lift = 0, mu = 0, kn = 0, hk = 0;
      if (L.wx === undefined) this.plant(L, 0, tgt * (walk ? 0 : 1), c, s); this.local(L, c, s); if (Math.hypot(L.dx, L.z) > reach * 1.4 + .3) { this.plant(L, 0, 0, c, s); L.q = -1; this.local(L, c, s); }
      // p < D: this foot is in the air
      if (L.q < 0) { const go = walk ? p < D * .7 || L.z < -reach * .62 : !busy && !began && steps && L.rest < .05 && (Math.abs(L.z - tgt) > .05 * this.z1 || Math.abs(L.dx) > .035 * this.z1); if (go) { L.q = 0; L.z0 = L.z; L.x0 = L.dx; L.mu0 = L.mu; began = true; } }
      if (L.q >= 0) { const dur = walk ? D * S / v : .62; L.q = Math.min(1, Math.max(L.q + dt / dur, walk && p < D ? p / D : 0)); if (L.q >= 1) { L.q = -1; L.dx = 0; L.z = tgt; this.plant(L, 0, tgt, c, s); L.mu = 0; if (this.onStep) this.onStep(this, L, v); } else { const q = L.q, e = q * q * (3 - 2 * q), k = walk ? 1 : .55, bell = Math.sin(PI * Math.pow(q, .8)); L.z = lerp(L.z0, tgt, e) + (walk ? .05 * this.z1 * Math.sin(PI * q) * ss(.4, 1, q) : 0); L.dx = L.x0 * (1 - e); lift = bell * lerp(C.lift, C.liftT, tr) * k * (L.fo ? 1 : .85); mu = (L.mu0 || 0) * (1 - ss(0, .5, q)) + bell * (1 - ss(.55, .95, q)) * 1.05 * k - .10 * ss(.7, .95, q) * (1 - ss(.95, 1, q)) * k; kn = Math.pow(Math.sin(PI * Math.pow(q, .72)), 1.4) * lerp(C.knee, C.knee * 1.25, tr) * k; hk = kn * C.hock / C.knee; } }
      const gd = (at(L.x + L.dx, L.J[4][2] + L.z) - gy) / sc + (L.J[4][2] + L.z) * -Math.tan(this.pitch); L.g = L.g === undefined || !dt ? cl(gd, -.2, .2) : damp(L.g, cl(gd, -.2, .2), 16, dt);
      if (L.rest > .01) { mu += L.rest * .62; lift += 0; }
      this.solve(L, L.dx, L.z, lift + L.g, mu, kn, hk, w);
    }
    // --- tail: hangs, swings with the step, now and then swishes at a fly
    this.swT -= dt; if (this.swT < 0 && this.sw <= 0) { this.sw = 1; this.swD = this.r() < .5 ? -1 : 1; this.swA = .5 + .5 * this.r(); this.swT = 2.5 + this.r() * 7; } if (this.sw > 0) this.sw = Math.max(0, this.sw - dt / 1.5);
    this.tail.forEach((b, i) => { const k = (i + 1) / this.tail.length, q = 1 - this.sw - i * .07, a = q > 0 && q < 1 ? Math.sin(q * PI) * Math.sin(q * 2 * PI * 1.25) : 0; b.rotation.set(-w * lerp(.02, .10, tr) * (i === 0 ? 1 : .2) - Math.abs(a) * .16 * (i < 3), 0, (this.swD || 1) * a * (i < 3 ? .42 : .30) * (this.swA || 1) * (I.tailA ?? 1) + Math.sin(t * .9 - i * .6 + this.seed) * .02 * k + w * Math.sin(ph - .6 - i * .5) * .045); if (this.wag) { b.rotation.y = this.wag * .55 * Math.sin(t * 9 - i * .5) * (.4 + .6 * k); b.rotation.x -= (this.rp || 0) * .25; } });
    // --- head and neck
    const W = this.want, K = this.cur, lim = I.look || { yaw: 1.25, up: .35, down: .45 }, r = C.turnRate; for (const k in K) { const sp = k === 'jaw' ? 10 : r * 1.4; this['_' + k] = damp(this['_' + k] || 0, W[k], sp, dt); K[k] = damp(K[k], this['_' + k], sp, dt); }
    const T_ = this.look; let gy_ = 0, gp_ = 0; if (T_) { _v.copy(T_).sub(m.position); const lx = _v.x * c - _v.z * s, lz = _v.x * s + _v.z * c, ht = this.sp.at.head, hx = lx / sc, hz = lz / sc - ht[2] * .75, side = this.side ?? .35, a = Math.atan2(hx, Math.max(.05, hz)) ; gy_ = cl(a - Math.sign(a) * Math.min(Math.abs(a), side), -lim.yaw, lim.yaw); gp_ = cl(-Math.atan2(_v.y / sc - ht[1], Math.hypot(hx, hz)) * .5, -lim.up, lim.down); }
    this._ly = damp(this._ly || 0, gy_, r, dt); this.ly = damp(this.ly, this._ly, r * 1.5, dt); this._lp = damp(this._lp || 0, gp_, r, dt); this.lp = damp(this.lp, this._lp, r * 1.5, dt);
    this.shT -= dt; if (this.shT < 0 && !walk) { this.sh = 1; this.shT = 22 + this.r() * 35; } if (this.sh > 0) this.sh = Math.max(0, this.sh - dt / 1.5); const shk = this.sh > 0 ? Math.sin(PI * this.sh) * Math.sin((1 - this.sh) * 2 * PI * 4.5) : 0;
    const nn = this.neck.length, nod = w * Math.sin(ph * 2 + 1.9) * lerp(C.nod, C.nod * .25, tr), f = I.neckW || [.34, .26, .22, .18]; const np = K.np + this.neckBase - (this.rp || 0) * .8 + this.lp * .6 + w * -.06 * (1 - tr) - w * tr * .10, ny = K.ny + this.ly * .74 + this.trn * .25;
    this.neck.forEach((b, i) => b.rotation.set(np * f[i] + nod * f[i] + Math.sin(t * C.idle * 1.1 - i * .4 + this.seed) * .007 * idle, ny * f[i] + Math.sin(t * .31 + this.seed * 2 - i * .3) * .014 * idle, shk * .06 * (i + 1), 'YXZ'));
    this.head.rotation.set(K.hp + K.np * .10 + this.lp * .4 - nod * .6, K.hy + this.ly * .26, K.hr + shk * .30 + Math.sin(t * .43 + this.seed) * .012 * idle, 'YXZ'); if (B.jaw) B.jaw.rotation.x = K.jaw;
    // ears: each turns on its own; both forward when it looks, back a little when it dozes
    for (let i = 0; i < 2; i++) { const b = B[i ? 'ear_r' : 'ear_l']; if (!b) continue; const sd = i ? -1 : 1; this.earN[i] -= dt; if (this.earN[i] < 0) { this.earN[i] = 1.2 + this.r() * 4.5; this.earT[i] = T_ ? (this.r() < .75 ? .25 : -.5) : (this.r() - .55) * 1.7; if (this.r() < .3) this['fl' + i] = 1; } let fk = this['fl' + i] || 0; if (fk > 0) this['fl' + i] = Math.max(0, fk - dt / .35); this.ear[i] = damp(this.ear[i], this.earT[i], 7, dt); const e = this.ear[i]; b.rotation.set(Math.max(0, -e) * -.35 + e * .10 + K.np * -.15, sd * (-e * .9 + Math.sin(fk * PI * 3) * .25 * fk) * (I.earA ?? 1), sd * (Math.max(0, -e) * -.22 - shk * sd * .35) * (I.earA ?? 1), 'YXZ'); }
    // eyelids
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 1; this.blinkT = 2.5 + 5 * this.r(); } if (this.blink > 0) this.blink = Math.max(0, this.blink - dt / .34); const bl = Math.max(this.doze || 0, Math.sin(PI * this.blink) ** .7 || 0); if (this.lidAx) for (const sd of ['_l', '_r']) { const b = B['lid' + sd]; if (b) { _a.copy(this.lidAx); let an = -bl * I.eye.close * PI / 180; if (sd === '_r') { _a.x *= -1; an = -an; } b.quaternion.setFromAxisAngle(_a, an); } }
    const br = (.5 + .5 * Math.sin(t * lerp(C.breathe, C.breathe * 2.2, w))) * C.breathA * (1 + w * .4); for (const q of this.mats) q.userData.u.uBreath.value = br;
  }
  // target of the hoof joint -> joint turns
  solve(L, dx, z, up, mu, kn, hk, w) {
    // frame of the shoulder blade's or pelvis' parent
    const b = L.b, J = L.J, sc = L.scap ? L.scap.userData.rest : null; let par = L.par; _m.identity(); for (let q = par; q && q.isBone; q = q.parent) _m.premultiply(q.matrix); const e = _m.elements, prx = Math.atan2(e[6], e[5]), pa = this.sp.at[par.name];
    const inv = (y, zz, x) => { _v.set(x - e[12], y - e[13], zz - e[14]); const ax = _v.x * e[0] + _v.y * e[1] + _v.z * e[2], ay = _v.x * e[4] + _v.y * e[5] + _v.z * e[6], az = _v.x * e[8] + _v.y * e[9] + _v.z * e[10]; _w.set(ax + pa[0], ay + pa[1], az + pa[2]); };
    const toeY = -L.gy0, toeZ = this.c.toe, pfy = -L.pa[0], pfz = -L.pa[1];   // pastern vector from the hoof joint up to the fetlock
    let tx, ty, tz, l1, l2, a1r, a2r, s2, bx = 0, scA = 0, hy, hz;
    if (L.fo) { scA = cl(z * -.16, -.13, .13); const S = this.sp.at['scap' + L.s], ry = J[0][1] - S[1], rz = J[0][2] - S[2], cs = Math.cos(scA), sn = Math.sin(scA); hy = S[1] + ry * cs - rz * sn; hz = S[2] + ry * sn + rz * cs; const ck = Math.cos(kn), sk = Math.sin(kn); s2 = [L.a[0] + L.b2[0] * ck - L.b2[1] * sk, L.a[1] + L.b2[0] * sk + L.b2[1] * ck]; l1 = Math.hypot(...L.s1); a1r = ang(...L.s1); }
    else { hy = J[0][1]; hz = J[0][2]; const ck = Math.cos(-hk), sk = Math.sin(-hk); const cy = L.cn[0] * ck - L.cn[1] * sk, cz = L.cn[0] * sk + L.cn[1] * ck; const s1 = [L.f[0] + cy, L.f[1] + cz]; l1 = Math.hypot(...s1); a1r = ang(...s1); s2 = L.s2; }
    l2 = Math.hypot(...s2); a2r = ang(...s2); const mx = (l1 + l2) * .994, place = mm => {   // raise the heel over the toe by mm
      const cm = Math.cos(mm), sm = Math.sin(mm), hyj = toeY * -1 * cm + toeZ * sm, hzj = toeZ + (-toeY) * sm - toeZ * cm, y0 = hyj + up, z0 = J[4][2] + z + hzj, ph = mm * .8 - (up < .004 ? w * .10 * (1 - ss(0, .3, mm)) : 0), cp = Math.cos(ph), sp = Math.sin(ph); L.ph = ph;
      inv(y0 + pfy * cp - pfz * sp, z0 + pfy * sp + pfz * cp, L.x + dx); ty = _w.y - hy; tz = _w.z - hz; tx = _w.x - J[0][0]; const l = Math.hypot(tx, ty); return Math.hypot(l, tz); };
    let d = place(mu); if (d > mx && L.q < 0) { let lo = mu, hi = mu + 1.25; if (place(hi) > mx) lo = hi; else for (let i = 0; i < 9; i++) { const md = (lo + hi) / 2; if (place(md) > mx) lo = md; else hi = md; } mu = hi; d = place(mu); } L.mu = mu;
    bx = Math.atan2(tx, -ty); const vy = -Math.hypot(tx, ty); d = Math.min(Math.hypot(vy, tz), mx); d = Math.max(d, Math.abs(l1 - l2) * 1.02); const a = ang(vy, tz), al = Math.acos(cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * L.dir, A1 = a + al, ey = l1 * Math.cos(A1), ez = l1 * Math.sin(A1), A2 = ang(d * Math.cos(a) - ey, d * Math.sin(a) - ez), r1 = wrap(A1 - a1r), r2 = wrap(A2 - a2r);
    if (L.fo) { L.scap.rotation.set(scA, 0, 0); b[0].rotation.set(r1 - scA, 0, bx, 'ZYX'); b[1].rotation.x = r2 - r1; b[2].rotation.x = kn; b[3].rotation.x = L.ph - prx - r2 - kn; b[4].rotation.x = mu - L.ph; }
    else { b[0].rotation.set(r1, 0, bx, 'ZYX'); b[1].rotation.x = r2 - r1; b[2].rotation.x = r1 - hk - r2; b[3].rotation.x = L.ph - prx - (r1 - hk); b[4].rotation.x = mu - L.ph; }
  }
  headPos(o) { return o.setFromMatrixPosition(this.head.matrixWorld); }
}

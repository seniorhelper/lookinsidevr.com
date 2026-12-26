// What a bee does with her body: every act is a smooth function of time that sets the pose numbers of rig.js. Pure numbers, no allocation.
import { STANCE, rest } from './rig.js';
const { sin, cos, sqrt, PI, max, min, floor } = Math, TAU = PI * 2;
export const ss = (a, b, x) => { x = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
export const wob = (t, s) => sin(t * .83 + s * 5.1) * .5 + sin(t * 1.71 + s * 2.3) * .3 + sin(t * 2.93 + s * 9.7) * .2;
export const STRIDE = .37, SWING = .42, BUZZ = 6;
// centre of the body seen from the middle of the thorax (the plan speaks of the body centre)
export const CENTER = { worker: -.33, queen: -.67, drone: -.36 };
const foot = (p, i, x, y, z, k) => { p.feet[i * 3] = lerp(p.feet[i * 3], x, k); p.feet[i * 3 + 1] = lerp(p.feet[i * 3 + 1], y, k); p.feet[i * 3 + 2] = lerp(p.feet[i * 3 + 2], z, k); };
const slope = (p, i, a, b, k) => { p.p4[i] = lerp(p.p4[i], a, k); p.p5[i] = lerp(p.p5[i], b, k); };

// always there: breathing, feelers that search the air, small turns of the head. s = own number 0..1, live = how awake (0..1)
export function idle(p, t, s, live = 1) {
  const u = t + s * 97; p.breath = sin(u * 5.2) * (.45 + .35 * sin(u * .37)); p.curl += .008 * sin(u * 5.2 + .6); p.hy += .10 * wob(u * .55, s) * live; p.hp += .05 * wob(u * .5 + 9, s) * live; p.hr += .05 * wob(u * .42 + 4, s) * live;
  for (let g = 0; g < 2; g++) { const o = g * 3, q = u * 1.15 + g * 3.7; p.ant[o] += (.22 * wob(q, s) - .04) * live; p.ant[o + 1] += .16 * wob(q * 1.1 + 5, s + .3) * live; p.ant[o + 2] += .22 * wob(q * .9 + 11, s + .6) * live; }
  p.wingLift += .003 * sin(u * 5.2);
}
// head deep in a cell: feeding a larva, cleaning, taking pollen. The rims of the cells carry the feet.
export function headIn(p, t, s, k) {
  const u = t + s * 31, w = .5 + .5 * sin(u * 2.1); p.pitch -= (.90 + .03 * w) * k; p.x += .125 * k; p.h += (-.085 - .025 * w) * k; p.hp -= .46 * k; p.hx += .01 * k; p.hy *= 1 - .8 * k; p.hr *= 1 - .8 * k;
  for (let g = 0; g < 2; g++) { const o = g * 3; p.ant[o] = lerp(p.ant[o], .20 + .05 * sin(u * 6.3 + g * 2), k); p.ant[o + 1] = lerp(p.ant[o + 1], .10, k); p.ant[o + 2] = lerp(p.ant[o + 2], .35, k); }
  p.abdP += .50 * k; p.curl += (.050 + .012 * sin(u * 4.2)) * k; p.mand = max(p.mand, .35 * w * k); if (!p.hold) { foot(p, 0, .58, 0, -.33, k); foot(p, 3, .58, 0, .33, k); }
}
// tongue down into a cell of honey or into a floret
export function drink(p, t, s, k, reach = 1) {
  const u = t + s * 53, w = .5 + .5 * sin(u * 3.1); p.pitch -= .13 * k; p.h -= .02 * k; p.hp -= (.17 + .03 * sin(u * 1.55)) * k; p.hy *= 1 - .5 * k; p.tongue = max(p.tongue, k * (.78 + .20 * w) * reach); p.mand = max(p.mand, .55 * k); p.abdP += .07 * k; p.curl += .014 * sin(u * 6.2) * k;
  for (let g = 0; g < 2; g++) { const o = g * 3; p.ant[o] = lerp(p.ant[o], .55 + .08 * sin(u * 3.1 + g * 2.6), k); p.ant[o + 1] = lerp(p.ant[o + 1], .30, k); p.ant[o + 2] = lerp(p.ant[o + 2], .75, k); }
}
// a front leg strokes the feeler on its side, then the other side
export function groom(p, t, s, k) {
  const u = t * .72 + s * 17, c = u - floor(u), side = floor(u) & 1, e = ss(0, .16, c) * (1 - ss(.84, 1, c)) * k, q = .5 - .5 * cos(c * TAU * 3), i = side ? 3 : 0, z = side ? 1 : -1, o = side * 3;
  p.ant[o] = lerp(p.ant[o], .58, e); p.ant[o + 1] = lerp(p.ant[o + 1], .02, e); p.ant[o + 2] = lerp(p.ant[o + 2], .95, e); p.hy += -z * .05 * e; p.hr += z * .10 * e; p.roll += -z * .015 * e;
  foot(p, i, .56 + .045 * q, .235 - .13 * q, z * (.235 + .035 * q), e); slope(p, i, -.15, -.35, e); p.pole[i] = lerp(p.pole[i], .5, e);
}
// a hind leg strokes back along the abdomen, first on one side, then on the other
export function wipe(p, t, s, k) { const u = t * .8 + s * 13, c = u - floor(u), g = floor(u) & 1, e = ss(0, .16, c) * (1 - ss(.84, 1, c)) * k, q = .5 - .5 * cos(c * TAU * 3), i = g ? 5 : 2, z = g ? 1 : -1; foot(p, i, -.52 - .24 * q, .30 - .05 * q, z * (.33 - .04 * q), e); slope(p, i, .30, .05, e); p.roll += -z * .03 * e; p.abdYaw += z * .03 * e; p.curl += .012 * e; }
// feelers reach for a neighbor
export function antennate(p, t, s, k) { const u = t + s * 7; for (let g = 0; g < 2; g++) { const o = g * 3; p.ant[o] = lerp(p.ant[o], .42 + .16 * sin(u * 5.1 + g * 2.2), k); p.ant[o + 1] = lerp(p.ant[o + 1], .16 + .10 * sin(u * 4.3 + g), k); p.ant[o + 2] = lerp(p.ant[o + 2], .50 + .14 * sin(u * 5.7 + g * 3), k); } p.hp += .05 * k; }
// passing nectar: tongues meet between the two heads
export function share(p, t, s, k, give) {
  const u = t + s * 3; p.pitch += .05 * k; p.hp += (.16 + .02 * sin(u * 1.7)) * k; p.hy *= 1 - .8 * k; p.hr *= 1 - .8 * k; p.tongue = max(p.tongue, k * (give ? .90 : .98)); p.tonA += (give ? .98 : 1.06) * k; p.mand = max(p.mand, k * .9);
  for (let g = 0; g < 2; g++) { const o = g * 3; p.ant[o] = lerp(p.ant[o], .74 + .08 * sin(u * 6.3 + g * 2.1 + (give ? 0 : 1.5)), k); p.ant[o + 1] = lerp(p.ant[o + 1], .30 + .07 * sin(u * 5.2 + g), k); p.ant[o + 2] = lerp(p.ant[o + 2], .62 + .10 * sin(u * 5.9 + g * 1.7), k); }
}
// moving air through the hive: feet hold on, head low, wings are drawn as a blur
export function fan(p, t, s, k) { const u = t + s * 11; p.pitch -= .10 * k; p.h += .02 * k; p.abdP -= .03 * k; p.wing = lerp(p.wing, .62, k); p.wingShow = 1 - .03 * k; p.h += .004 * sin(u * 9) * k; p.hp -= .06 * k; }
// the straight run of the dance: the whole body sways about the head
export function waggle(p, t, k) { const w = sin(t * TAU * BUZZ); p.yaw += .07 * w * k; p.z += .022 * w * k; p.abdYaw += .08 * w * k; p.hy -= .045 * w * k; p.wing = max(p.wing, .10 * k); p.wingLift += .02 * k; }
// k = 1: legs tucked in flight; between: reaching down to land
export function fly(p, t, s, k, reach) {
  const u = t + s * 23; p.h += .02 * sin(u * 3.1) * k; p.pitch += (.10 + .22 * reach) * k; p.roll += .05 * wob(u, s) * k; p.abdP += .10 * k; p.curl += .012 * k; p.wing = lerp(p.wing, 1, k); p.wingShow = k > .02 ? 0 : 1; const h = p.h, f = k * (1 - reach);
  for (let g = 0; g < 2; g++) { const z = g ? 1 : -1, i = g * 3; foot(p, i, .34, h - .32, z * .16, f); slope(p, i, 1.0, .7, f); foot(p, i + 1, -.20, h - .42, z * .43, f); slope(p, i + 1, .9, .7, f); foot(p, i + 2, -.70, h - .42, z * .35, f); slope(p, i + 2, .50, .50, f);
    foot(p, i, .46, h - .46, z * .22, k * reach); foot(p, i + 1, .02, h - .50, z * .42, k * reach); foot(p, i + 2, -.58, h - .54, z * .36, k * reach); }
  for (let g = 0; g < 2; g++) { const o = g * 3; p.ant[o] = lerp(p.ant[o], .50, k); p.ant[o + 1] = lerp(p.ant[o + 1], .35, k); p.ant[o + 2] = lerp(p.ant[o + 2], .55, k); }
}
// queen: the tip of the abdomen goes down into a cell
export function lay(p, t, k) { p.pitch += .15 * k; p.h += .055 * k; p.abdP += .30 * k; p.curl += (.155 + .006 * sin(t * 2.2)) * k; p.breath += .3 * sin(t * 2.2) * k; }

/* ---------- walking in place for the baked, far away bees ---------- */
export function walkCycle(p, kind, phase, room = 1) { const S = STANCE[kind]; for (let g = 0; g < 2; g++) for (let l = 0; l < 3; l++) { const i = g * 3 + l; let q = phase + ((g + l) & 1 ? .5 : 0); q -= floor(q); let x, y = 0; const a = STRIDE * (1 - SWING); if (q < SWING) { const e = q / SWING; x = -a / 2 + a * ss(0, 1, e); y = .11 * sin(e * PI); } else x = a / 2 - a * (q - SWING) / (1 - SWING); p.feet[i * 3] = S.feet[l][0] + x; p.feet[i * 3 + 1] = y; p.feet[i * 3 + 2] = S.feet[l][1] * (g ? 1 : -1); } sway(p, phase, 1); }
export function sway(p, phase, k) { p.h += .008 * cos(phase * TAU * 2) * k; p.roll += .018 * sin(phase * TAU) * k; p.yaw += .014 * sin(phase * TAU + .8) * k; p.hy -= .014 * sin(phase * TAU + .8) * k; }

/* ---------- feet that stay where they are put ---------- */
// One walker's feet in plane coordinates. surf(x, y, out) moves a landing point onto something solid and gives its height.
export class Feet {
  constructor(kind, surf, wide = 1) { this.S = STANCE[kind]; this.surf = surf; this.wide = wide; this.p = new Float64Array(18); this.a = new Float64Array(18); this.b = new Float64Array(18); this.s = new Float64Array(6).fill(2); this.o = new Float64Array(3); this.phase = 0; this.last = NaN; this.x = this.y = this.yaw = 0; this.ok = false; this.lift = 0; }
  want(i, x, y, c, s, ax, ay, out) { const l = i % 3, fx = this.S.feet[l][0], fz = this.S.feet[l][1] * (i > 2 ? 1 : -1) * this.wide; out[0] = x + c * fx + s * fz + ax; out[1] = y + s * fx - c * fz + ay; out[2] = 0; if (this.surf) this.surf(out); return out; }
  reset(x, y, yaw) { const c = cos(yaw), s = sin(yaw); for (let i = 0; i < 6; i++) { this.want(i, x, y, c, s, 0, 0, this.o); this.p.set(this.o, i * 3); this.s[i] = 2; } this.ok = true; this.x = x; this.y = y; this.yaw = yaw; }
  // x, y, yaw: thorax in the plane; vx, vy: its speed
  step(x, y, yaw, dt) {
    let dx = x - this.x, dy = y - this.y, da = yaw - this.yaw; da -= TAU * floor((da + PI) / TAU); const d = sqrt(dx * dx + dy * dy); if (!this.ok || d > .5 || Math.abs(da) > .9) { this.reset(x, y, yaw); return; }
    this.x = x; this.y = y; this.yaw = yaw; const c = cos(yaw), s = sin(yaw), go = d + .30 * Math.abs(da), moving = go > .06 * dt, dp = go / STRIDE; this.phase += dp; if (this.phase > 1e6) this.phase -= 1e6; const ux = d > 1e-7 ? dx / d : 0, uy = d > 1e-7 ? dy / d : 0, w = d / max(go, 1e-9); let air = 0, up = 0;
    for (let i = 0; i < 6; i++) if (this.s[i] < 1) air |= ((i > 2 ? 1 : 0) + i % 3) & 1 ? 2 : 1;
    for (let i = 0; i < 6; i++) { const j = i * 3, grp = ((i > 2 ? 1 : 0) + i % 3) & 1; let q = this.phase + (grp ? .5 : 0); q -= floor(q);
      if (this.s[i] >= 1) { let start = moving && q < SWING * .6 && !(air & (grp ? 1 : 2)) && this.done !== undefined && this['c' + i] !== floor(this.phase + (grp ? .5 : 0));
        if (!moving) { this.want(i, x, y, c, s, 0, 0, this.o); const e = (this.o[0] - this.p[j]) ** 2 + (this.o[1] - this.p[j + 1]) ** 2; if (e > .012 && !air) start = true; }
        if (start) { const reach = moving ? STRIDE * (SWING + (1 - SWING) * .5) * w * 1.0 : 0; this['c' + i] = floor(this.phase + (grp ? .5 : 0)); this.a[j] = this.p[j]; this.a[j + 1] = this.p[j + 1]; this.a[j + 2] = this.p[j + 2]; this.want(i, x, y, c, s, ux * reach, uy * reach, this.o); this.b.set(this.o, j); this.s[i] = 0; air |= grp ? 2 : 1; } }
      if (this.s[i] < 1) { let e = this.s[i] + max(dp / SWING, dt * 2.6); if (e > 1) e = 1; this.s[i] = e >= 1 ? 2 : e; const k = ss(0, 1, e); this.p[j] = lerp(this.a[j], this.b[j], k); this.p[j + 1] = lerp(this.a[j + 1], this.b[j + 1], k); this.p[j + 2] = lerp(this.a[j + 2], this.b[j + 2], k) + .11 * sin(e * PI); } up += this.b[j + 2] * 0; }
    this.done = true;
  }
  // into the pose, in bee space
  write(p) { const c = cos(this.yaw), s = sin(this.yaw); for (let i = 0; i < 6; i++) { const j = i * 3, dx = this.p[j] - this.x, dy = this.p[j + 1] - this.y; p.feet[j] = dx * c + dy * s; p.feet[j + 1] = this.p[j + 2]; p.feet[j + 2] = dx * s - dy * c; } }
}
export { rest };

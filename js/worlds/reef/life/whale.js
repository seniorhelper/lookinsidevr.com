// The whale shark. It comes out of the haze ahead of the rider, curves in, passes close with its eye towards the rider and
// then keeps circling slowly in front of the rider for as long as the stop lasts. It swims off only when the ride moves on.
// Steered like a real body: it can only swim along its nose and turns slowly, so no part of the visit is a loop.
import * as THREE from 'three';
import { pose, wrapA, cl, ss } from './core.js';
const q = new THREE.Quaternion(), TAU = Math.PI * 2;
export class Whale {
  /* o: size, eye [x,y,z] at the stop, center [x,y,z] of its circle, radius, hold [x,y,z] where it waits unseen, out [x,z] the open side */
  constructor(kit, R, clear, o) { Object.assign(this, { eyeAt: [0.456, -0.009, 0.139], kit, R, clear, x: 0, y: -60, z: 0, yaw: 0, pitch: 0, roll: 0, bend: 0, ph: 0, ef: 0.5, v: 1, yr: 0, mode: 'away', linger: false, near: 99, sy: 0, r: 6.5, w: 0.9 }, o);
    this.eP = { x: o.e[0], y: o.e[1], z: o.e[2] }; this.off = o.center.map((v, i) => v - o.e[i]); this.anchor = new THREE.Vector3(...o.center); this.eyePos = new THREE.Vector3(...o.center); this.visible = false; }
  setLinger(on) { this.linger = !!on; }
  put0(x, y, z, yaw) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.yr = this.pitch = this.roll = this.bend = 0; }
  // ahead = metres of ride left to the stop (large when it is behind the rider); here = standing at the stop
  step(dt, time, here, ahead, behind) {
    const R = this.R, stay = here || this.linger || this.mode === 'come' && behind < 14 && R.speed < 0.75, C = this.center, O = this.off, fk = stay && !here && behind < 60 ? Math.min(1, dt * 0.5) : 1;      // while the rider drifts on slowly the whole circle drifts along
    { const base = stay && !here && behind < 60 ? R : this.eP; C[0] += (base.x + O[0] - C[0]) * fk; C[1] += (base.y + O[1] - C[1]) * fk; C[2] += (base.z + O[2] - C[2]) * fk; }
    if (R.jumped) { this.mode = 'away'; if (here || ahead < 6) { this.mode = 'come'; const a = this.arrive; this.put0(a[0], a[1], a[2], a[3]); this.v = 1.2; } }
    if (this.mode === 'away') { if (!(stay || ahead < 16)) { this.visible = false; return; } this.mode = 'come'; const h = this.hold; this.put0(h[0], h[1], h[2], Math.atan2(-(C[2] - h[2]), C[0] - this.radius - h[0])); this.v = 2.1; }
    if (this.mode === 'go' && (stay || ahead < 16)) this.mode = 'come'; else if (this.mode === 'come' && !stay && behind > 0.8 && behind < 200 && ahead > 16) this.mode = 'go';
    const lx = this.linger ? 0.3 : 0, cx = C[0] - this.off[0] / this.reach * lx, cz = C[2] - this.off[2] / this.reach * lx, rx = this.x - cx, rz = this.z - cz, r = Math.hypot(rx, rz) + 1e-3, d = Math.hypot(this.x - R.x, this.y - R.y, this.z - R.z); this.near = d;
    let hx, hz, vT, yT;
    if (this.mode === 'come') { const e = r - this.radius, a = Math.atan(e * 0.30), c = Math.cos(a), s = Math.sin(a), ux = rx / r, uz = rz / r; hx = uz * this.dir * c - ux * s; hz = -ux * this.dir * c - uz * s; const far = ss(3, 9, e), by = ss(6.5, 12.5, d); vT = 2.1 * far + (1 - far) * ((this.linger ? 0.42 : 0.56) * (1 - by) + 1.15 * by); yT = C[1] + 0.35 * Math.sin(time * 0.11) + 0.5 * by - (stay ? 0 : 3.2); }      // it travels below the route while the ride moves, and comes up to eye level at the stop
    else { hx = this.out[0]; hz = this.out[1]; vT = 1.35; yT = C[1] - 5; if (d > this.kit.melt + 5.5) { this.mode = 'away'; this.visible = false; return; } }
    const want = Math.atan2(-hz, hx), e = wrapA(want - this.yaw), lim = 0.12 + 0.10 * this.v; this.yr += (cl(e * 0.75, -lim, lim) - this.yr) * Math.min(1, dt * 1.1); this.yaw = wrapA(this.yaw + this.yr * dt); this.v += (vT - this.v) * Math.min(1, dt * 0.45);
    const go = this.mode === 'go', vy = cl((yT - this.y) * (go ? 0.4 : 0.18), go ? -1.0 : -0.45, 0.35); this.sy += (vy - this.sy) * Math.min(1, dt * (go ? 1.1 : 0.6)); this.x += Math.cos(this.yaw) * this.v * dt; this.z -= Math.sin(this.yaw) * this.v * dt; this.y += this.sy * dt;
    // never closer than an arm's reach and a half to its skin: it slides aside, a hand's breadth at a time
    { const go = this.mode === 'go' ? 1 : 0.5, h = Math.sin(this.pitch), w = Math.cos(this.pitch), c = Math.cos(this.yaw) * w, s = -Math.sin(this.yaw) * w, t = cl((R.x - this.x) * c + (R.y - this.y) * h + (R.z - this.z) * s, -4.6, 4.6), px = this.x + c * t - R.x, py = this.y + h * t - R.y, pz = this.z + s * t - R.z, l = Math.hypot(px, py, pz) + 1e-3, m = 4.0 - l; if (m > 0) { const k = Math.min(m, dt * (this.mode === 'go' ? 0.5 + m * 6 : 0.35 + m * 2.5)) / l; this.x += px * k; this.y += py * k * go; this.z += pz * k; } this.gap = l; }
    const k = Math.min(1, dt * 0.8); this.pitch += (Math.atan2(this.sy, Math.max(this.v, 0.5)) * 0.8 - this.pitch) * k; this.roll += (cl(-this.yr * 0.9, -0.16, 0.16) - this.roll) * k; this.bend += (cl(-this.yr * 3.4, -0.8, 0.8) - this.bend) * k;
    // one slow sweep of the tail every 4 to 6 seconds; it eases off while it coasts past
    const beat = 0.16 + 0.10 * (this.v - 0.5) + 0.02 * Math.sin(time * 0.17), ef = cl(0.42 + 0.30 * this.v + 0.16 * Math.sin(time * 0.23), 0.4, 1); this.ef += (ef - this.ef) * k; this.ph += TAU * cl(beat, 0.12, 0.34) * dt;
    this.visible = d < this.kit.melt + 5; if (!this.visible) return;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), S = this.size, side = (R.x - this.x) * s + (R.z - this.z) * c > 0 ? 1 : -1, E = this.eyeAt; this.anchor.set(this.x + c * S * 0.12, this.y, this.z - s * S * 0.12); this.eyePos.set(this.x + (c * E[0] + s * E[2] * side) * S, this.y + E[1] * S + Math.sin(this.pitch) * E[0] * S, this.z + (-s * E[0] + c * E[2] * side) * S);
    this.kit.put(this.kit.sp.whaleshark, d, this.x, this.y, this.z, S, pose(q, this.yaw, this.pitch, this.roll), this.ph, this.ef, this.bend, 0.17, 1, 1, 1, 0);
  }
}

// Instanced ant crowds. Nothing here may pop or twitch (WORLD-API v3 flash-safety rules):
//  - walkers are the mid mesh everywhere within 30 m and only become the far mesh beyond 35 m (back to mid at 31 m);
//  - ants standing at a stop get their mesh (hero or mid) once, when they are placed, and keep it;
//  - real hair strands on passing walkers use a few slots that fade in and out, never switch;
//  - every ant integrates its own leg phase, and speed, leg amplitude and antennation are eased, so a pause, a greeting
//    or a change of pace is a smooth pose change; carried things keep their own colour whichever slot draws them.
// Each frame: positions are computed on the CPU (no allocation), then written into the instanced meshes.
import * as THREE from 'three';
import { instanceGeo } from './ant.js';

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _ry = new THREE.Matrix4(), _p = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;

export function makeTrack(points) { // points: array of [x,y,z]
  const n = points.length, P = new Float32Array(n * 3), S = new Float32Array(n);
  for (let i = 0; i < n; i++) { P[i * 3] = points[i][0]; P[i * 3 + 1] = points[i][1]; P[i * 3 + 2] = points[i][2]; if (i) S[i] = S[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]); }
  return { P, S, n, len: S[n - 1] };
}
// position and a heading smoothed over the neighbouring track points (no kink where two straight pieces meet)
function sampleTrack(t, s, outP, outF) {
  let lo = 0, hi = t.n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t.S[mid] > s) hi = mid; else lo = mid; }
  const seg = t.S[hi] - t.S[lo] || 1, k = (s - t.S[lo]) / seg, a = lo * 3, b = hi * 3;
  outP.set(t.P[a] + (t.P[b] - t.P[a]) * k, t.P[a + 1] + (t.P[b + 1] - t.P[a + 1]) * k, t.P[a + 2] + (t.P[b + 2] - t.P[a + 2]) * k);
  const p = (lo > 0 ? lo - 1 : lo) * 3, q = (hi < t.n - 1 ? hi + 1 : hi) * 3;
  const ax = t.P[b] - t.P[p], ay = t.P[b + 1] - t.P[p + 1], az = t.P[b + 2] - t.P[p + 2], bx = t.P[q] - t.P[a], by = t.P[q + 1] - t.P[a + 1], bz = t.P[q + 2] - t.P[a + 2];
  outF.set(ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k).normalize();
}
export function basis(m, pos, fwd, scale) {
  _r.crossVectors(UP, fwd); if (_r.lengthSq() < 1e-6) _r.set(1, 0, 0); _r.normalize();
  _u.crossVectors(fwd, _r).normalize();
  m.makeBasis(_r.multiplyScalar(scale), _u.multiplyScalar(scale), _f.copy(fwd).multiplyScalar(scale)); m.setPosition(pos);
}
let SHADOW_TEX = null;
export function shadowTex() {
  if (SHADOW_TEX) return SHADOW_TEX;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 64, 4, 32, 64, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.setTransform(1, 0, 0, 2, 0, -64); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  SHADOW_TEX = new THREE.CanvasTexture(c); return SHADOW_TEX;
}

export class Crowd {
  // max = [hero, mid, far] instance counts; hairSlots = fading hair coats for walkers that pass close by
  constructor(o) {
    const { geos, mat, loMat, midMat, hairMat, max = [0, 40, 150], farDist = 120, carry = [], shadow = 0.42, hairSlots = 0, hairGeo = null } = o;
    this.group = new THREE.Group(); this.items = []; this.setFar(farDist); this.t = 0; this.rr = 0;
    this.swapIn = 31 * 31; this.swapOut = 35 * 35;                    // mid <-> far mesh, never closer than 30 m
    this.hairR = 3.4;
    this.sun = o.sun || null;   // Vector3 sun direction (surface) or null (shadow straight down)
    this.sunYaw = 0; this.sunLen = 0.45;
    this.lods = [];
    [geos.lod0, geos.lod1, geos.lod2].forEach((g, k) => {
      if (!g || !max[k]) { this.lods.push(null); return; }
      const im = new THREE.InstancedMesh(instanceGeo(g, max[k]), k === 2 && loMat ? loMat : k === 1 && midMat ? midMat : mat, max[k]);
      im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(im); this.lods.push(im);
    });
    if (geos.hair && hairMat && this.lods[0]) {   // hero hair shares the hero instance buffers
      const h = new THREE.InstancedMesh(instanceGeo(geos.hair, max[0], this.lods[0].geometry.attributes.aAnim), hairMat, max[0]);
      h.instanceMatrix = this.lods[0].instanceMatrix; h.frustumCulled = false; h.count = 0; this.group.add(h); this.hair = h;
    }
    this.slots = [];
    if (hairSlots && hairGeo && hairMat) {
      const h = new THREE.InstancedMesh(instanceGeo(hairGeo, hairSlots), hairMat, hairSlots); h.frustumCulled = false; h.count = 0; h.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(h); this.whair = h; for (let i = 0; i < hairSlots; i++) this.slots.push(null);
    }
    const nS = max.reduce((a, b) => a + b, 0);
    if (shadow > 0) {
      const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
      this.shadow = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: shadowTex(), color: 0x000000, transparent: true, opacity: shadow, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), nS);
      this.shadow.frustumCulled = false; this.shadow.count = 0; this.shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(this.shadow);
      if (this.sun) { this.sunYaw = Math.atan2(-this.sun.x, -this.sun.z); const h = Math.hypot(this.sun.x, this.sun.z); this.sunLen = Math.min(2.2, 0.3 / Math.max(0.15, this.sun.y / h)); }
    }
    this.carry = carry.map(c => { const n = c.max || 80, m = new THREE.InstancedMesh(c.geo, c.mat, n); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (c.colors) { for (let i = 0; i < n; i++) m.setColorAt(i, c.colors[i % c.colors.length]); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      this.group.add(m); return { mesh: m, off: c.off, colors: c.colors || null }; });
    this.cnt = new Int32Array(this.carry.length); this.nL = new Int32Array(3);
  }
  // ants shrink away over the last 15 % of the draw distance instead of vanishing at it
  setFar(m) { this.far = m; this.far2 = m * m; this.fade0 = m * 0.85; }
  walker(track, s, speed, o = {}) {
    this.items.push({ track, s, v: 0, v0: speed, carry: o.carry ?? -1, want: o.carry ?? -1, tint: (Math.random() * 97) | 0, scale: o.scale || 1, rate: 0, ph: Math.random() * TAU, amp: 0, meet: 0, ant: 2.2 + Math.random() * 1.6, mode: 0, lod: 1,
      pause: 0, next: 3 + Math.random() * 12, lat: 0, latT: 0, wob: 0.6 + Math.random() * 0.8, sd: Math.random() * 6.28, m: new THREE.Matrix4(), f: new THREE.Vector3(0, 0, 1), slot: -1, hk: 0 });
  }
  // an ant that stays where it is. o.hero: the detailed mesh with real hair, for the ants the rider passes closest to
  still(pos, yaw, o = {}) {
    const it = { track: null, s: 0, v: 0, carry: o.carry ?? -1, want: o.carry ?? -1, tint: (Math.random() * 97) | 0, scale: o.scale || 1, rate: o.gait || 0, ph: Math.random() * TAU, amp: o.gait ? 1 : 0, meet: o.mode === 1 ? 1 : 0, ant: o.ant ?? (1.6 + Math.random() * 1.6), mode: o.mode || 0,
      lod: o.hero && this.lods[0] ? 0 : this.lods[1] ? 1 : 2, m: new THREE.Matrix4(), slot: -1, hk: 0 };
    _f.set(Math.sin(yaw), o.pitch || 0, Math.cos(yaw)).normalize(); basis(it.m, pos, _f, it.scale);
    if (o.roll) it.m.multiply(_m.makeRotationZ(o.roll));
    this.items.push(it); return it;
  }
  // two walkers heading toward each other on nearby lanes stop and touch antennae
  greet(it) {
    const e = it.m.elements; let best = null, bd = 9;
    for (let j = 0; j < this.items.length; j++) {
      const o = this.items[j]; if (o === it || !o.track || o.pause > 0) continue;
      const g = o.m.elements, dx = g[12] - e[12], dz = g[14] - e[14], d2 = dx * dx + dz * dz; if (d2 > 4.4 || d2 < 0.9) continue;
      if (it.f.x * o.f.x + it.f.z * o.f.z > -0.6) continue;              // must be oncoming
      if (dx * it.f.x + dz * it.f.z < 0.8) continue;                    // and in front
      if (d2 < bd) { bd = d2; best = o; }
    }
    if (!best) return;
    const dur = 2.2 + Math.random() * 1.6, g = best.m.elements, dx = g[12] - e[12], dz = g[14] - e[14];
    const side = dx * (it.f.z) - dz * (it.f.x);                         // lateral offset of the partner (right-hand positive)
    it.pause = best.pause = dur; it.mode = best.mode = 1; it.next = 8 + Math.random() * 14; best.next = 8 + Math.random() * 14;
    it.latT = THREE.MathUtils.clamp(-side * 0.4, -0.7, 0.7); best.latT = THREE.MathUtils.clamp(-side * 0.4, -0.7, 0.7);
  }
  update(dt, cam, camF) {
    this.t += dt; const n = this.nL, cnt = this.cnt; n.fill(0); cnt.fill(0); let ns = 0;
    const ease = Math.min(1, dt * 3.2), hr2 = this.hairR * this.hairR, hOut2 = (this.hairR + 0.5) * (this.hairR + 0.5);
    // a few ants per frame look for someone to greet
    if (this.items.length) for (let k = 0; k < 4; k++) { this.rr = (this.rr + 1) % this.items.length; const it = this.items[this.rr]; if (it.track && it.pause <= 0 && it.next <= 0 && it.carry < 0) this.greet(it); }
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.track) {
        let vt = it.v0 * (0.82 + 0.18 * Math.sin(this.t * 0.6 + it.sd * 3));
        if (it.pause > 0) { it.pause -= dt; vt = 0; if (it.pause <= 0) { it.mode = 0; it.latT = 0; } }
        else { it.next -= dt; if (it.next < -6) { it.pause = 0.9 + Math.random() * 1.6; it.next = 6 + Math.random() * 16; } }   // nobody to meet: just stop and sniff
        it.v += (vt - it.v) * ease;                                   // ease in and out of every stop
        it.s += it.v * dt; const L = it.track.len;
        if (it.s > L) it.s -= L; else if (it.s < 0) it.s += L;
        sampleTrack(it.track, it.s, _p, _f); if (it.v0 < 0) _f.negate();
        it.lat += (it.latT - it.lat) * Math.min(1, dt * 1.5);
        const w = Math.sin(it.s * it.wob + it.sd) * 0.14 + Math.sin(it.s * it.wob * 2.7 + it.sd * 2) * 0.05, dw = Math.cos(it.s * it.wob + it.sd) * 0.14 * it.wob;
        _r.crossVectors(_f, UP).normalize(); _p.addScaledVector(_r, w + it.lat);
        _f.addScaledVector(_r, dw * Math.sign(it.v0) * 0.8).normalize();
        it.f.copy(_f); basis(it.m, _p, _f, it.scale);
        const sp = Math.abs(it.v); it.rate = sp * 26;
        const a = sp > 0.04 ? 1 : 0; it.amp += (a - it.amp) * ease;
        const mt = it.mode === 1 ? 1 : 0; it.meet += (mt - it.meet) * ease;
      }
      if (it.rate) { it.ph += it.rate * dt; if (it.ph > TAU) it.ph -= TAU; }
      const e = it.m.elements, dx = e[12] - cam.x, dy = e[13] - cam.y, dz = e[14] - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      // outside a 150 degree cone around the view direction (wider than any headset's field of view): not drawn, so nothing can be seen to appear
      const d = Math.sqrt(d2), behind = camF && d2 > 9 && dx * camF.x + dy * camF.y + dz * camF.z < d * 0.26 - 1.4;
      if (it.track) {
        if (it.lod === 1 && d2 > this.swapOut) it.lod = 2; else if (it.lod === 2 && d2 < this.swapIn) it.lod = 1;
        if (it.want !== it.carry && (behind || d2 > this.swapOut)) it.carry = it.want;   // change what it carries only out of sight
        if (this.whair) {                                               // fading hair coat for the closest walkers
          if (it.slot < 0 && d2 < hr2 && !behind) { for (let s = 0; s < this.slots.length; s++) if (!this.slots[s]) { this.slots[s] = it; it.slot = s; it.hk = 0; break; } }
          if (it.slot >= 0) { const tgt = d2 < hOut2 ? 1 : 0; it.hk = Math.min(1, Math.max(0, it.hk + (tgt ? dt : -dt) * 1.6)); if (!tgt && it.hk <= 0) { this.slots[it.slot] = null; it.slot = -1; } }
        }
      }
      if (d2 > this.far2 || behind) continue;
      let k = it.lod; if (!this.lods[k] || n[k] >= this.lods[k].instanceMatrix.count) { k = k === 2 ? 1 : 2; if (!this.lods[k] || n[k] >= this.lods[k].instanceMatrix.count) continue; }
      const mesh = this.lods[k], idx = n[k]++, an = mesh.geometry.attributes.aAnim.array;
      let mm = it.m; if (d > this.fade0) { mm = _m2.copy(it.m).scale(_s.setScalar(Math.max(0.001, (this.far - d) / (this.far - this.fade0)))); }
      mesh.setMatrixAt(idx, mm); an[idx * 4] = it.amp; an[idx * 4 + 1] = it.ph; an[idx * 4 + 2] = it.ant; an[idx * 4 + 3] = it.meet;
      if (it.carry >= 0) { const c = this.carry[it.carry], ci = cnt[it.carry]; if (ci < c.mesh.instanceMatrix.count) { _m.multiplyMatrices(mm, c.off); c.mesh.setMatrixAt(ci, _m); if (c.colors) c.mesh.setColorAt(ci, c.colors[it.tint % c.colors.length]); cnt[it.carry]++; } }
      if (this.shadow && ns < this.shadow.instanceMatrix.count && d2 < 3600) {
        // a long sun shadow in the open that turns, step by step with depth, into a soft blob under the ant below ground;
        // it lies in the ant's own plane (so it follows a slope) and shrinks away with distance instead of popping
        const gs = this.sun ? Math.min(1, Math.max(0, (e[13] + 1.5) / 1.2)) : 0, sf = d > 48 ? Math.max(0.001, (60 - d) / 12) : 1;
        _m.copy(mm);
        if (gs > 0) { let da = this.sunYaw - Math.atan2(e[8], e[10]); if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI; _m.multiply(_ry.makeRotationY(da * gs)); }
        _m.scale(_s.set((0.95 - 0.1 * gs) * sf, 1, (1.75 + (this.sunLen - 0.45) * gs) * sf)); const sc = it.scale * gs * 0.45;
        if (gs > 0) { _m.elements[12] -= this.sun.x * sc; _m.elements[14] -= this.sun.z * sc; } _m.elements[13] += 0.02;
        this.shadow.setMatrixAt(ns++, _m);
      }
    }
    for (let k = 0; k < 3; k++) { const m = this.lods[k]; if (!m) continue; m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aAnim.needsUpdate = true; }
    if (this.hair) { this.hair.count = n[0]; this.hair.visible = n[0] > 0; }
    if (this.whair) { let q = 0; const h = this.whair, an = h.geometry.attributes.aAnim.array, hk = h.geometry.attributes.aHK.array;
      for (let s = 0; s < this.slots.length; s++) { const it = this.slots[s]; if (!it || it.hk <= 0) continue; h.setMatrixAt(q, it.m); an[q * 4] = it.amp; an[q * 4 + 1] = it.ph; an[q * 4 + 2] = it.ant; an[q * 4 + 3] = it.meet; hk[q] = it.hk * it.hk * (3 - 2 * it.hk); q++; }
      h.count = q; h.visible = q > 0; if (q) { h.instanceMatrix.needsUpdate = true; h.geometry.attributes.aAnim.needsUpdate = true; h.geometry.attributes.aHK.needsUpdate = true; } }
    if (this.shadow) { this.shadow.count = ns; this.shadow.visible = ns > 0; this.shadow.instanceMatrix.needsUpdate = true; }
    for (let k = 0; k < this.carry.length; k++) { const c = this.carry[k]; c.mesh.count = cnt[k]; c.mesh.visible = cnt[k] > 0; c.mesh.instanceMatrix.needsUpdate = true; if (c.colors) c.mesh.instanceColor.needsUpdate = true; }
  }
}

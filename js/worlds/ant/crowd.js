// Instanced ant crowds with 3 distance LODs (LOD0 + real hair strands near the camera, LOD1, LOD2), a soft contact shadow
// under every ant, and trail behaviour: speed changes, pauses, lateral wander, and antennation when two ants meet head on.
// Each frame: positions are computed on the CPU (no allocation), then written into the instanced meshes.
import * as THREE from 'three';
import { instanceGeo } from './ant.js';

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export function makeTrack(points) { // points: array of [x,y,z]
  const n = points.length, P = new Float32Array(n * 3), S = new Float32Array(n);
  for (let i = 0; i < n; i++) { P[i * 3] = points[i][0]; P[i * 3 + 1] = points[i][1]; P[i * 3 + 2] = points[i][2]; if (i) S[i] = S[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]); }
  return { P, S, n, len: S[n - 1] };
}
function sampleTrack(t, s, outP, outF) {
  let lo = 0, hi = t.n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t.S[mid] > s) hi = mid; else lo = mid; }
  const seg = t.S[hi] - t.S[lo] || 1, k = (s - t.S[lo]) / seg, a = lo * 3, b = hi * 3;
  outP.set(t.P[a] + (t.P[b] - t.P[a]) * k, t.P[a + 1] + (t.P[b + 1] - t.P[a + 1]) * k, t.P[a + 2] + (t.P[b + 2] - t.P[a + 2]) * k);
  outF.set(t.P[b] - t.P[a], t.P[b + 1] - t.P[a + 1], t.P[b + 2] - t.P[a + 2]).normalize();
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
  constructor(o) {
    const { geos, mat, loMat, midMat, hairMat, max = [8, 40, 150], dist = [3.2, 14], farDist = 120, carry = [], shadow = 0.42 } = o;
    this.group = new THREE.Group(); this.items = []; this.d0 = dist[0] ** 2; this.d1 = dist[1] ** 2; this.far2 = farDist * farDist; this.t = 0; this.rr = 0;
    this.sun = o.sun || null;   // Vector3 sun direction (surface) or null (shadow straight down)
    this.lods = [];
    [geos.lod0, geos.lod1, geos.lod2].forEach((g, k) => {
      if (!g || !max[k]) { this.lods.push(null); return; }
      const im = new THREE.InstancedMesh(instanceGeo(g, max[k]), k === 2 && loMat ? loMat : k === 1 && midMat ? midMat : mat, max[k]);
      im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(im); this.lods.push(im);
    });
    if (geos.hair && hairMat && this.lods[0]) {   // hair shares LOD0's instance buffers
      const h = new THREE.InstancedMesh(instanceGeo(geos.hair, max[0], this.lods[0].geometry.attributes.aAnim), hairMat, max[0]);
      h.instanceMatrix = this.lods[0].instanceMatrix; h.frustumCulled = false; h.count = 0; this.group.add(h); this.hair = h;
    }
    const nS = max.reduce((a, b) => a + b, 0);
    if (shadow > 0) {
      const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
      this.shadow = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: shadowTex(), color: 0x000000, transparent: true, opacity: shadow, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), nS);
      this.shadow.frustumCulled = false; this.shadow.count = 0; this.shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(this.shadow);
      if (this.sun) { const a = Math.atan2(-this.sun.x, -this.sun.z); this.sunQ = new THREE.Quaternion().setFromAxisAngle(UP, a); const h = Math.hypot(this.sun.x, this.sun.z); this.sunLen = Math.min(2.2, 0.3 / Math.max(0.15, this.sun.y / h)); }
    }
    this.carry = carry.map(c => { const m = new THREE.InstancedMesh(c.geo, c.mat, c.max || 80); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (c.colors) for (let i = 0; i < (c.max || 80); i++) m.setColorAt(i, c.colors[i % c.colors.length]); this.group.add(m); return { mesh: m, off: c.off }; });
    this.cnt = new Int32Array(this.carry.length); this.nL = new Int32Array(3);
  }
  walker(track, s, speed, o = {}) {
    this.items.push({ track, s, v: speed, v0: speed, carry: o.carry ?? -1, scale: o.scale || 1, gait: Math.abs(speed) * 26, ph: Math.random() * 6.28, ant: 2.2 + Math.random() * 1.6, mode: 0,
      pause: 0, next: 3 + Math.random() * 12, lat: 0, latT: 0, wob: 0.6 + Math.random() * 0.8, m: new THREE.Matrix4(), f: new THREE.Vector3(0, 0, 1) });
  }
  still(pos, yaw, o = {}) {
    const it = { track: null, s: 0, v: 0, carry: o.carry ?? -1, scale: o.scale || 1, gait: o.gait || 0, ph: Math.random() * 6.28, ant: o.ant ?? (1.6 + Math.random() * 1.6), mode: o.mode || 0, m: new THREE.Matrix4() };
    _f.set(Math.sin(yaw), o.pitch || 0, Math.cos(yaw)).normalize(); basis(it.m, pos, _f, it.scale);
    if (o.roll) it.m.multiply(_m.makeRotationZ(o.roll));
    this.items.push(it); return it;
  }
  // two walkers heading toward each other on nearby lanes stop and touch antennae
  meet(it) {
    const e = it.m.elements; let best = null, bd = 9;
    for (let j = 0; j < this.items.length; j++) {
      const o = this.items[j]; if (o === it || !o.track || o.pause > 0) continue;
      const g = o.m.elements, dx = g[12] - e[12], dz = g[14] - e[14], d2 = dx * dx + dz * dz; if (d2 > 4.4 || d2 < 0.9) continue;
      if (it.f.x * o.f.x + it.f.z * o.f.z > -0.6) continue;              // must be oncoming
      if (dx * it.f.x + dz * it.f.z < 0.8) continue;                    // and in front
      if (d2 < bd) { bd = d2; best = o; }
    }
    if (!best) return;
    const dur = 1.6 + Math.random() * 1.6, g = best.m.elements, dx = g[12] - e[12], dz = g[14] - e[14];
    const side = dx * (it.f.z) - dz * (it.f.x);                         // lateral offset of the partner (right-hand positive)
    it.pause = best.pause = dur; it.mode = best.mode = 1; it.next = 8 + Math.random() * 14; best.next = 8 + Math.random() * 14;
    it.latT = THREE.MathUtils.clamp(-side * 0.4, -0.7, 0.7); best.latT = THREE.MathUtils.clamp(-side * 0.4, -0.7, 0.7);
  }
  update(dt, cam, camF) {
    this.t += dt; const L0 = this.lods[0], L1 = this.lods[1], L2 = this.lods[2];
    const n = this.nL, cnt = this.cnt; n.fill(0); cnt.fill(0); let ns = 0;
    // a few ants per frame look for someone to greet
    if (this.items.length) for (let k = 0; k < 4; k++) { this.rr = (this.rr + 1) % this.items.length; const it = this.items[this.rr]; if (it.track && it.pause <= 0 && it.next <= 0 && it.carry < 0) this.meet(it); }
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.track) {
        let v = it.v0 * (0.82 + 0.18 * Math.sin(this.t * 0.6 + it.ph * 3));
        if (it.pause > 0) { it.pause -= dt; v = 0; if (it.pause <= 0) { it.mode = 0; it.latT = 0; } }
        else { it.next -= dt; if (it.next < -6) { it.pause = 0.6 + Math.random() * 1.4; it.next = 6 + Math.random() * 16; } }   // nobody to meet: just stop and sniff
        it.v = v; it.s += v * dt; const L = it.track.len;
        if (it.s > L) it.s -= L; else if (it.s < 0) it.s += L;
        sampleTrack(it.track, it.s, _p, _f); if (it.v0 < 0) _f.negate();
        it.lat += (it.latT - it.lat) * Math.min(1, dt * 1.5);
        const w = Math.sin(it.s * it.wob + it.ph) * 0.14 + Math.sin(it.s * it.wob * 2.7 + it.ph * 2) * 0.05, dw = Math.cos(it.s * it.wob + it.ph) * 0.14 * it.wob;
        _r.crossVectors(_f, UP).normalize(); _p.addScaledVector(_r, w + it.lat);
        _f.addScaledVector(_r, dw * Math.sign(it.v0) * 0.8).normalize();
        it.f.copy(_f); basis(it.m, _p, _f, it.scale);
        it.gait = Math.abs(v) * 26;
      }
      const e = it.m.elements, dx = e[12] - cam.x, dy = e[13] - cam.y, dz = e[14] - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > this.far2) continue;
      if (camF && d2 > 9 && dx * camF.x + dy * camF.y + dz * camF.z < -1.5) continue;   // behind the viewer
      const k0 = d2 < this.d0 ? 0 : d2 < this.d1 ? 1 : 2; let k = k0;
      while (k < 3 && (!this.lods[k] || n[k] >= this.lods[k].instanceMatrix.count)) k++;
      if (k > 2) { k = k0 - 1; while (k >= 0 && (!this.lods[k] || n[k] >= this.lods[k].instanceMatrix.count)) k--; if (k < 0) continue; }
      const mesh = this.lods[k], idx = n[k]++, an = mesh.geometry.attributes.aAnim.array;
      mesh.setMatrixAt(idx, it.m); an[idx * 4] = it.gait; an[idx * 4 + 1] = it.ph; an[idx * 4 + 2] = it.ant; an[idx * 4 + 3] = it.mode;
      if (it.carry >= 0) { const c = this.carry[it.carry]; if (cnt[it.carry] < c.mesh.instanceMatrix.count) { _m.multiplyMatrices(it.m, c.off); c.mesh.setMatrixAt(cnt[it.carry]++, _m); } }
      if (this.shadow && ns < this.shadow.instanceMatrix.count && d2 < 3600) {
        const sc = it.scale;
        if (this.sun && e[13] > -1.0) { _p.set(e[12] - this.sun.x * 0.45 * sc, e[13] + 0.012, e[14] - this.sun.z * 0.45 * sc); _s.set(0.85 * sc, 1, (1.3 + this.sunLen) * sc); _m.compose(_p, this.sunQ, _s); }
        else { _m.copy(it.m); _m.scale(_s.set(0.95, 1, 1.75)); _m.elements[13] += 0.012; }
        this.shadow.setMatrixAt(ns++, _m);
      }
    }
    for (let k = 0; k < 3; k++) { const m = this.lods[k]; if (!m) continue; m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aAnim.needsUpdate = true; }
    if (this.hair) { this.hair.count = n[0]; this.hair.visible = n[0] > 0; }
    if (this.shadow) { this.shadow.count = ns; this.shadow.visible = ns > 0; this.shadow.instanceMatrix.needsUpdate = true; }
    for (let k = 0; k < this.carry.length; k++) { const c = this.carry[k]; c.mesh.count = cnt[k]; c.mesh.visible = cnt[k] > 0; c.mesh.instanceMatrix.needsUpdate = true; }
  }
}

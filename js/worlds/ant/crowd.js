// Instanced ant crowds with distance LOD. Walkers follow tracks (polylines); statics stand and work.
// Each frame: positions are computed on the CPU (no allocation), then written into a hi- or lo-detail InstancedMesh.
import * as THREE from 'three';
import { instanceGeo } from './ant.js';

const _m = new THREE.Matrix4(), _c = new THREE.Matrix4(), _p = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

export function makeTrack(points) { // points: array of [x,y,z]
  const n = points.length, P = new Float32Array(n * 3), S = new Float32Array(n);
  for (let i = 0; i < n; i++) { P[i * 3] = points[i][0]; P[i * 3 + 1] = points[i][1]; P[i * 3 + 2] = points[i][2]; if (i) S[i] = S[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]); }
  return { P, S, n, len: S[n - 1], loop: false };
}
function sampleTrack(t, s, outP, outF) {
  // binary search segment
  let lo = 0, hi = t.n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t.S[mid] > s) hi = mid; else lo = mid; }
  const seg = t.S[hi] - t.S[lo] || 1, k = (s - t.S[lo]) / seg, a = lo * 3, b = hi * 3;
  outP.set(t.P[a] + (t.P[b] - t.P[a]) * k, t.P[a + 1] + (t.P[b + 1] - t.P[a + 1]) * k, t.P[a + 2] + (t.P[b + 2] - t.P[a + 2]) * k);
  outF.set(t.P[b] - t.P[a], t.P[b + 1] - t.P[a + 1], t.P[b + 2] - t.P[a + 2]).normalize();
}
function basis(m, pos, fwd, scale) {
  _r.crossVectors(UP, fwd); if (_r.lengthSq() < 1e-6) _r.set(1, 0, 0); _r.normalize();
  _u.crossVectors(fwd, _r).normalize();
  m.makeBasis(_r.multiplyScalar(scale), _u.multiplyScalar(scale), _f.copy(fwd).multiplyScalar(scale)); m.setPosition(pos);
}

export class Crowd {
  constructor({ hiGeo, loGeo, mat, maxHi = 24, maxLo = 160, carry = [], hiDist = 10, farDist = 120 }) {
    this.group = new THREE.Group(); this.items = []; this.hiDist2 = hiDist * hiDist; this.far2 = farDist * farDist;
    this.hi = new THREE.InstancedMesh(instanceGeo(hiGeo, maxHi), mat, maxHi);
    this.lo = loGeo ? new THREE.InstancedMesh(instanceGeo(loGeo, maxLo), mat, maxLo) : null;
    [this.hi, this.lo].forEach(m => { if (!m) return; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); });
    // carried things (seeds, pebbles, larvae): one instanced mesh per kind
    this.carry = carry.map(c => { const m = new THREE.InstancedMesh(c.geo, c.mat, c.max || 80); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (c.colors) for (let i = 0; i < m.count + (c.max || 80); i++) m.setColorAt(i, c.colors[i % c.colors.length]); this.group.add(m); return { mesh: m, off: c.off }; });
    this.mat4 = new THREE.Matrix4();
  }
  walker(track, s, speed, o = {}) { this.items.push({ track, s, v: speed, carry: o.carry ?? -1, scale: o.scale || 1, gait: Math.abs(speed) * 15, ph: Math.random() * 6.28, ant: 2.2 + Math.random() * 1.6, wrap: o.wrap ?? true, m: new THREE.Matrix4() }); }
  still(pos, yaw, o = {}) {
    const it = { track: null, s: 0, v: 0, carry: o.carry ?? -1, scale: o.scale || 1, gait: o.gait || 0, ph: Math.random() * 6.28, ant: o.ant ?? (1.6 + Math.random() * 1.6), m: new THREE.Matrix4() };
    _f.set(Math.sin(yaw), o.pitch || 0, Math.cos(yaw)).normalize(); basis(it.m, pos, _f, it.scale);
    if (o.roll) it.m.multiply(_c.makeRotationZ(o.roll));
    this.items.push(it); return it;
  }
  update(dt, cam) {
    let nh = 0, nl = 0; const counts = this.carry.map(() => 0); const aH = this.hi.geometry.attributes.aAnim, aL = this.lo && this.lo.geometry.attributes.aAnim;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.track) {
        it.s += it.v * dt; const L = it.track.len;
        if (it.s > L) it.s -= L; else if (it.s < 0) it.s += L;
        sampleTrack(it.track, it.s, _p, _f); if (it.v < 0) _f.negate();
        basis(it.m, _p, _f, it.scale);
      }
      const e = it.m.elements, dx = e[12] - cam.x, dy = e[13] - cam.y, dz = e[14] - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > this.far2) continue;
      let mesh, attr, idx;
      if ((d2 < this.hiDist2 || !this.lo) && nh < this.hi.instanceMatrix.count) { mesh = this.hi; attr = aH; idx = nh++; }
      else if (this.lo && nl < this.lo.instanceMatrix.count) { mesh = this.lo; attr = aL; idx = nl++; }
      else continue;
      mesh.setMatrixAt(idx, it.m); attr.array[idx * 3] = it.gait; attr.array[idx * 3 + 1] = it.ph; attr.array[idx * 3 + 2] = it.ant;
      if (it.carry >= 0) { const c = this.carry[it.carry]; if (counts[it.carry] < c.mesh.instanceMatrix.count) { _m.multiplyMatrices(it.m, c.off); c.mesh.setMatrixAt(counts[it.carry]++, _m); } }
    }
    this.hi.count = nh; this.hi.instanceMatrix.needsUpdate = true; aH.needsUpdate = true;
    if (this.lo) { this.lo.count = nl; this.lo.instanceMatrix.needsUpdate = true; aL.needsUpdate = true; }
    this.carry.forEach((c, k) => { c.mesh.count = counts[k]; c.mesh.instanceMatrix.needsUpdate = true; });
  }
}

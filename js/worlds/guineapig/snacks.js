// Treats: hay strands and dandelion leaves that lie on the rug in front of Fluffles at the hay pile and at the greens. He helps
// himself now and then; a tap on a strand, on the pile or on the greens offers him the next one. He reaches down, takes it in his
// front teeth, lifts his head and chews it in, a little with every bite. Nothing grows or appears: every strand lies there from the
// start, slides into his mouth, and is laid back only when the rider is far away.
import * as THREE from 'three';
import { hayStem, rng, ss, V } from './mats.js';
import { Bag, leaf } from './plants.js';
const MOUTH = V(0, -0.0925, 0.246);   // between the front teeth, from the head bone, in model units
export class Snacks {
  constructor({ T, hayM, leafM, fl, stand, rugH }) {
    this.group = new THREE.Group(); this.group.name = 'treats'; this.fl = fl; this.items = []; this.cur = null; this.out = { reach: false, chew: false, at: V() }; this.wait = 3; this.m = V(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.d = V(); this.v = V(); this.X = V(1, 0, 0); this.far = true; const R = rng(77); this.M = new THREE.Matrix4(); this.one = V(1, 1, 1); this.sets = {};
    for (const [k, kind] of [[2, 'hay'], [3, 'leaf']]) { const s = stand(k), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), len = 1.9; let g;   // four of each, one draw for each kind
      if (kind === 'hay') { g = hayStem(1, 7).translate(0.5, 0, 0); g.scale(len, len * 1.3, len * 1.3); } else { const b = new Bag(), v = 0.72; leaf(b, R, { rect: T.rects.dandC, p: [0, 0, 0], yaw: Math.PI / 2, pitch: 0.10, bend: 0.22, len, cup: 0.35, wave: 0.5, wide: 0.9, col: [v * 0.95, v * 1.1, v * 0.8], nu: 3, nv: 9 }); for (let i = 0; i < b.i.length; i += 3) { const q = b.i[i]; b.i[i] = b.i[i + 1]; b.i[i + 1] = q; } g = b.geo(); }   // face up
      g.setAttribute('aCut', new THREE.InstancedBufferAttribute(new Float32Array(4).fill(-9), 1));
      const im = new THREE.InstancedMesh(g, kind === 'hay' ? hayM : leafM, 4); im.name = kind === 'hay' ? 'hay strands to eat' : 'leaves to eat'; im.frustumCulled = false; this.sets[kind] = im; this.group.add(im);
      for (let i = 0; i < 4; i++) { const side = (i % 2 ? 1 : -1) * (0.35 + 0.30 * (i >> 1)), f = 3.35 + 0.35 * (i % 3), x = s.x + fx * f + fz * side, z = s.z + fz * f - fx * side, it = { im, i, kind, k, len, st: 0, t: 0, eat: 0, home: V(x, rugH(x, z) + 0.36, z), hq: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.atan2(fz, fx) + side * 1.1, 0)), p: V(), pos: V(), quat: new THREE.Quaternion(), out: kind === 'hay' ? V(0.62 * Math.sign(side), -0.30, 0.72).normalize() : V(0.22 * Math.sign(side), -0.42, 0.88).normalize() };
        it.pos.copy(it.home); it.quat.copy(it.hq); this.items.push(it); this.put(it); } }
  }
  put(i) { const k = i.im.geometry.attributes.aCut; k.setX(i.i, i.eat > 0 ? i.eat * i.len : -9); k.needsUpdate = true; i.im.setMatrixAt(i.i, this.M.compose(i.pos, i.quat, this.one)); i.im.instanceMatrix.needsUpdate = true; }
  next(kind) { for (const i of this.items) if (i.st === 0 && i.kind === kind && this.near(i)) return i; return null; }
  near(i) { return i.home.distanceToSquared(this.fl.obj.position) < 26; }
  offer(kind) { if (this.cur) return false; const i = this.next(kind); if (!i) return false; this.cur = i; i.st = 1; i.t = 0; return true; }
  touch(p, r) { if (this.cur) return false; for (const i of this.items) if (i.st === 0 && this.near(i) && p.distanceToSquared(i.home) < (0.55 + r) * (0.55 + r)) { this.cur = i; i.st = 1; i.t = 0; return true; } return false; }
  ray(o, d) { if (this.cur) return; for (const i of this.items) { if (i.st !== 0 || !this.near(i)) continue; this.v.copy(i.home).sub(o); const k = this.v.dot(d); if (k > 0 && k < 16 && this.v.lengthSq() - k * k < 0.5) { this.cur = i; i.st = 1; i.t = 0; return; } } }
  update(dt, t, act, eye, wk) {
    const o = this.out, c = this.cur; o.reach = o.chew = false;
    if (!c) { if (act === 'munch') { this.wait -= dt; if (this.wait < 0) { this.wait = 4 + 5 * this.fl.rnd(); if (!this.offer('hay')) this.offer('leaf'); } o.chew = this.wait > 1.2 && this.lastEat; } else { this.wait = 2.2; this.lastEat = false; } }
    else { c.t += dt; if (c.st === 1) { o.reach = true; o.at.copy(c.home); if (c.t > 1.15 || wk > 0.4) { c.st = 2; c.t = 0; c.p.copy(c.pos); this.q2.copy(c.quat); } } else { o.chew = c.t > 0.8; if (o.chew) c.eat += dt * (this.fl.chewAmp > 0.4 ? 0.125 : 0.02) * (0.6 + 0.4 * Math.sin(this.fl.chew)); if (c.eat > 1.02) { c.st = 3; c.pos.y = -60; this.put(c); this.cur = null; this.lastEat = true; this.wait = 3.5 + 4 * this.fl.rnd(); } } }
    if (!c || c.st === 1) for (const i of this.items) if (i.st === 3 && i.home.distanceToSquared(eye) > 1600) { i.st = 0; i.eat = 0; i.pos.copy(i.home); i.quat.copy(i.hq); this.put(i); }   // laid back while the rider is more than 40 m away
    return o;
  }
  // after the bones have moved: the strand sits between his teeth and slides in as he chews
  follow() {
    const c = this.cur; if (!c || c.st !== 2) return; const h = this.fl.b.head; h.updateWorldMatrix(true, false); this.m.copy(MOUTH); h.localToWorld(this.m); h.getWorldQuaternion(this.q); this.d.copy(c.out); this.d.y += 0.05 * Math.sin(this.fl.chew * 0.5) * this.fl.chewAmp; this.d.x += 0.05 * Math.sin(this.fl.chew) * this.fl.chewAmp; this.d.normalize().applyQuaternion(this.q); this.m.addScaledVector(this.d, -c.eat * c.len); this.q.setFromUnitVectors(this.X, this.d);
    const k = ss(0, 0.55, c.t); c.pos.copy(c.p).lerp(this.m, k); c.quat.copy(this.q2).slerp(this.q, k); this.put(c);
  }
}

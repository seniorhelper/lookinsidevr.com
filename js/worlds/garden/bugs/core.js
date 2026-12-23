// Shared pieces: model loading, single animated animals (Hero), many animals in one draw (Herd), contact shadows, wing fans.
import * as THREE from 'three';
import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
import { bodyMaterial, wingMaterial, fanMesh, shadowMesh, detailTexture } from './mat.js';

export const S100 = 100;                                    // models are in metres; 1 cm of garden = 1 world metre
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// smooth wandering value in -1..1
export const wob = (t, s) => Math.sin(t * .83 + s * 5.1) * .5 + Math.sin(t * 1.71 + s * 2.3) * .3 + Math.sin(t * 2.93 + s * 9.7) * .2;

const V = () => new THREE.Vector3();
const _e = new THREE.Euler(), _g = V(), _f = V(), _d = V(); const _x = V(), _y = V(), _z = V(), _p = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(), _o = V();
// matrix with +x = heading, +y = surface normal
export function basis(out, pos, fwd, up, sx = 1, sy = sx, sz = sx) {
  _y.copy(up).normalize(); _x.copy(fwd).addScaledVector(_y, -fwd.dot(_y)); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0).addScaledVector(_y, -_y.x); _x.normalize(); _z.crossVectors(_x, _y);
  return out.set(_x.x * sx, _y.x * sy, _z.x * sz, pos.x, _x.y * sx, _y.y * sy, _z.y * sz, pos.y, _x.z * sx, _y.z * sy, _z.z * sz, pos.z, 0, 0, 0, 1);
}

export class Kit {
  constructor(ctx, env) {
    const L = env.LIGHT || {}; this.scene = ctx.scene; this.ctx = ctx; this.env = env;
    const sun = L.sunDir || L.dir || L.sun; this.uSun = { value: new THREE.Vector3(.45, .8, .35) };
    if (sun && (sun.isVector3 || Array.isArray(sun) || sun.x !== undefined)) { const a = Array.isArray(sun) ? sun : [sun.x, sun.y, sun.z]; this.uSun.value.fromArray(a); } this.uSun.value.normalize();
    const col = v => v && v.isColor ? v.clone() : Array.isArray(v) ? new THREE.Color(...v) : new THREE.Color(v);
    this.uSunCol = { value: col(L.sunColor || '#fff1d8').multiplyScalar(L.glow ?? 1) }; this.uSky = { value: col(L.skyColor || L.sky || '#cfe6ff') }; this.uShade = { value: col(L.shade || '#0d0a06') };
    this.uTime = env.uniforms?.uTime || { value: 0 }; this.envMap = env.envMap || null; this.detail = detailTexture(); this.group = new THREE.Group(); this.group.name = 'garden-bugs'; this.scene.add(this.group);
    this.fans = fanMesh(this, 8); this.shadows = shadowMesh(this, 260); this.group.add(this.fans, this.shadows); this.loader = new GLTFLoader(); this.base = env.base || '/assets/garden/bugs/'; this.failed = [];
  }
  async load(name) { try { return await this.loader.loadAsync(this.base + name + '.glb'); } catch (e) { this.failed.push(name); console.warn('[bugs] could not load', name, e && e.message); return null; } }
  begin() { this.fans.userData.used = 0; this.shadows.userData.used = 0; }
  end() {
    for (const m of [this.fans, this.shadows]) { m.count = m.userData.used; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; (m.userData.fan || m.userData.op).needsUpdate = true; } }
  }
  // soft dark oval on the surface: centre, normal, heading, length, width, strength
  shadow(p, up, fwd, len, wid, op) {
    const m = this.shadows, i = m.userData.used; if (i >= m.userData.n || op < .01) return; m.userData.used++;
    _o.copy(p).addScaledVector(up, .012 + (i % 5) * .0015); basis(_m, _o, fwd, up, len, 1, wid); _m.toArray(m.instanceMatrix.array, i * 16); m.userData.op.array[i] = op;
  }
  // wing blur: matrix whose +z points out along the wing and +x is the front of the stroke
  fan(mat, half, len, alpha, dip, r = 1, g = 1, b = 1) {
    const m = this.fans, i = m.userData.used; if (i >= 8 || alpha < .01) return; m.userData.used++;
    mat.toArray(m.instanceMatrix.array, i * 16); m.userData.fan.array.set([half, len, alpha, dip], i * 4); m.userData.tint.array.set([r, g, b], i * 3); m.userData.tint.needsUpdate = true;
  }
}

function tune(tex) { if (tex) { tex.anisotropy = 4; } return tex; }

export class Hero {
  // opt: scale, mat (body material options), wing, fur {len, dens, layers}, radius (world, for culling)
  constructor(kit, gltf, opt = {}) {
    this.kit = kit; this.root = new THREE.Group(); this.inner = gltf.scene; this.root.add(this.inner); this.scale = S100 * (opt.scale || 1); this.inner.scale.setScalar(this.scale); this.root.matrixAutoUpdate = false;
    this.bones = {}; this.body = this.wing = this.fur = null; const meshes = []; this.inner.traverse(o => { if (o.isBone) this.bones[o.name] = o; if (o.isSkinnedMesh) meshes.push(o); });
    for (const o of meshes) { const s = o.material, name = s.name; tune(s.map); tune(s.normalMap); o.frustumCulled = true;
      if (name === 'wing') { o.material = wingMaterial(kit, s, opt.wing); o.renderOrder = 5; this.wing = o; }
      else if (name === 'fur') { if (opt.fur) { o.geometry = shells(o.geometry, opt.fur.layers || 9); o.material = bodyMaterial(kit, s, { ...opt.mat, ...opt.fur.mat, fur: true, furLen: opt.fur.len, furDens: opt.fur.dens }); this.fur = o; } else o.visible = false; }
      else { o.material = bodyMaterial(kit, s, opt.mat); this.body = o; }
      s.dispose(); const r = (opt.radius || 4) / this.scale; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r * .3, 0), r); o.computeBoundingSphere = () => {}; }
    this.mixer = new THREE.AnimationMixer(this.inner); this.act = {}; for (const c of gltf.animations) { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.act[c.name] = a; }
    this.first = Object.keys(this.act)[0]; this.act[this.first].setEffectiveWeight(1);
    this.pos = V(); this.fwd = new THREE.Vector3(1, 0, 0); this.up = new THREE.Vector3(0, 1, 0); this.range = opt.range || 30; this.feet = null; this.on = false;
    kit.group.add(this.root); this.show(true);
  }
  show(v) { this.on = v; this.root.visible = v; }
  weights(o) { for (const k in this.act) this.act[k].setEffectiveWeight(o[k] || 0); }
  place(sc = 1) { basis(this.root.matrix, this.pos, this.fwd, this.up, sc); this.root.matrixWorldNeedsUpdate = true; }
  // extra rotation on top of the clip (safe with clips that hold a bone still)
  turn(name, x, y, z) {
    const b = this.bones[name]; if (!b) return; let k = this.tw || (this.tw = {}); k = k[name] || (k[name] = { base: b.quaternion.clone(), last: new THREE.Quaternion(9, 9, 9, 9) });
    if (!b.quaternion.equals(k.last)) k.base.copy(b.quaternion); _e.set(x, y, z); b.quaternion.copy(k.base).multiply(_q.setFromEuler(_e)); k.last.copy(b.quaternion);
  }
  // extra lift of a bone on top of the clip (model units)
  shift(name, y) { const b = this.bones[name]; if (!b) return; let k = this.sh || (this.sh = {}); k = k[name] || (k[name] = { base: b.position.y, last: NaN }); if (b.position.y !== k.last) k.base = b.position.y; b.position.y = k.base + y; k.last = b.position.y; }
  slope(d) { return -(d.x * this.up.x + d.z * this.up.z) / Math.max(.2, this.up.y); }
  step(dt) { this.mixer.update(dt); }
  // dark spots under the feet and a wider soft one under the body
  ground(feet, body, op = 1, at = null) { const k = this.kit; k.shadow(this.pos, this.up, this.fwd, body[0], body[1], body[2] * op);
    if (feet) for (const f of feet) { this.tip(f, _f); _g.copy(_f); if (at) { if (at(_f) === false) continue; } else { _d.subVectors(_f, this.pos); _f.addScaledVector(this.up, -_d.dot(this.up)); } const lift = _g.distanceTo(_f) / body[3]; k.shadow(_f, this.up, this.fwd, body[3], body[3], .6 * op * (1 - ss(.15, .7, lift))); } }
  // end of a leg: the vertex of that bone farthest from its joint (found once)
  tip(name, out) { const b = this.bones[name]; if (!b) return out.copy(this.pos); let o = (this.tips || (this.tips = {}))[name];
    if (!o) { const sk = this.body.skeleton, i = sk.bones.indexOf(b), A = this.body.geometry.attributes, inv = sk.boneInverses[i]; let best = -1; o = V(); for (let k = 0; k < A.position.count; k++) { if (A.skinIndex.getX(k) !== i || A.skinWeight.getX(k) < .5) continue; _d.fromBufferAttribute(A.position, k); if (_d.y > .3 * (this.tipY || (this.tipY = .004))) continue; _d.applyMatrix4(inv); const l = _d.lengthSq(); if (l > best) { best = l; o.copy(_d); } } this.tips[name] = o; }
    return out.copy(o).applyMatrix4(b.matrixWorld); }
  bonePos(name, out) { const b = this.bones[name]; if (!b) return out.copy(this.pos); return out.setFromMatrixPosition(b.matrixWorld); }
}
const gc = (a, i, c) => c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : c === 2 ? a.getZ(i) : a.getW(i);   // works for interleaved attributes too
function shells(g, n) {
  const src = g.index.array, used = new Map(), order = []; for (const i of src) if (!used.has(i)) { used.set(i, order.length); order.push(i); }
  const vc = order.length, out = new THREE.BufferGeometry();
  for (const k in g.attributes) { const a = g.attributes[k], sz = a.itemSize, arr = new Float32Array(vc * n * sz); for (let l = 0, w = 0; l < n; l++) for (const i of order) for (let c = 0; c < sz; c++) arr[w++] = gc(a, i, c); out.setAttribute(k, new THREE.BufferAttribute(k === 'skinIndex' ? new Uint16Array(arr) : arr, sz)); }
  const sh = new Float32Array(vc * n); for (let l = 0; l < n; l++) sh.fill((l + .5) / n, l * vc, (l + 1) * vc); out.setAttribute('aShell', new THREE.BufferAttribute(sh, 1));
  const ix = new (vc * n > 65535 ? Uint32Array : Uint16Array)(src.length * n); for (let l = 0, w = 0; l < n; l++) for (const i of src) ix[w++] = used.get(i) + l * vc; out.setIndex(new THREE.BufferAttribute(ix, 1)); return out;
}

// Many copies in one draw call. Bone poses of the clips are baked once into a small float texture; the vertex shader reads them.
export class Herd {
  // clips: [ [name, rows] , [name, rows] ]; pose(name, frac, bones): optional extra pose baked from code
  constructor(kit, gltf, n, clips, opt = {}) {
    let src = null; gltf.scene.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'body') src = o; }); const sk = src.skeleton, B = sk.bones.length, bones = {}; sk.bones.forEach(b => bones[b.name] = b);
    const rows = clips.reduce((a, c) => a + c[1] + 1, 0), W = B * 3, data = new Uint16Array(W * rows * 4), mix = new THREE.AnimationMixer(gltf.scene), m = new THREE.Matrix4(), th = THREE.DataUtils.toHalfFloat; let r = 0; this.clip = {};
    const inv = new THREE.Matrix4();
    for (const [name, k] of clips) { this.clip[name] = new THREE.Vector4(r, k, 0, 0); const c = gltf.animations.find(a => a.name === name); mix.stopAllAction(); const a = c && mix.clipAction(c); if (a) a.play();
      for (let f = 0; f <= k; f++, r++) { if (c) mix.setTime(f === k ? 0 : f / k * c.duration); if (opt.pose) opt.pose(name, f / k, bones); gltf.scene.updateMatrixWorld(true); inv.copy(src.matrixWorld).invert();
        for (let b = 0; b < B; b++) { m.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]).premultiply(inv); const e = m.elements, o = (r * W + b * 3) * 4; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) data[o + y * 4 + x] = th(e[x * 4 + y]); } } }
    const tex = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(src.geometry.index); for (const k in src.geometry.attributes) if (!/skin/.test(k)) g.setAttribute(k, src.geometry.attributes[k]);
    const A = src.geometry.attributes, nV = A.position.count, si = new Float32Array(nV * 4), sw = new Float32Array(nV * 4);   // keep the two strongest bones
    for (let i = 0; i < nV; i++) { const l = [0, 1, 2, 3].map(c => [gc(A.skinWeight, i, c), gc(A.skinIndex, i, c)]).sort((a, b) => b[0] - a[0]), t = l[0][0] + l[1][0]; si[i * 4] = l[0][1]; si[i * 4 + 1] = l[1][1]; sw[i * 4] = l[0][0] / t; sw[i * 4 + 1] = l[1][0] / t; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.anim.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAnim', this.anim); this.n = n;
    tune(src.material.map); tune(src.material.normalMap);
    this.u = { uBones: { value: tex }, uClipA: { value: this.clip[clips[0][0]] }, uClipB: { value: this.clip[clips[Math.min(1, clips.length - 1)][0]] }, uBoneTex: { value: new THREE.Vector2(W, rows) } };
    const mat = bodyMaterial(kit, src.material, { ...opt.mat, herd: true, uniforms: this.u }); this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = true; this.mesh.boundingSphere = new THREE.Sphere(V(), opt.radius || 8); this.mesh.computeBoundingSphere = () => {};
    this.scale = S100 * (opt.scale || 1); kit.group.add(this.mesh); this.max = n;
  }
  set(i, pos, fwd, up, sc, phA, phB, wB, tint = 1) { basis(_m, pos, fwd, up, this.scale * sc); _m.toArray(this.mesh.instanceMatrix.array, i * 16); const a = this.anim.array, o = i * 4; a[o] = phA - Math.floor(phA); a[o + 1] = phB - Math.floor(phB); a[o + 2] = wB; a[o + 3] = tint; }
  commit(n = this.max) { this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true; }
}

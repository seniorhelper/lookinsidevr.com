// Red harvester ant (Pogonomyrmex barbatus), modelled procedurally. One merged geometry per LOD; legs and antennae are
// animated in the vertex shader (tripod gait, antenna sweep), so a whole crowd is one instanced draw call.
// Local space: +z forward (head), +y up, feet on y = 0. Worker length about 1.3 m (scale ~200x).
import * as THREE from 'three';
import { rng } from './tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UPY = V(0, 1, 0);

// part: geometry + per-vertex colour + rig tags
function tagged(geo, color, id, mat, pivot, pivot2, wFn) {
  geo = geo.index ? geo : geo; const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3), rig = new Float32Array(n * 4), pv = new Float32Array(n * 3), pv2 = new Float32Array(n * 3);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(geo.attributes.position, i);
    if (typeof color === 'function') color(p, c); else c.set(color);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    rig[i * 4] = id; rig[i * 4 + 1] = wFn ? wFn(p) : 0; rig[i * 4 + 2] = mat; rig[i * 4 + 3] = 0;
    pv[i * 3] = pivot.x; pv[i * 3 + 1] = pivot.y; pv[i * 3 + 2] = pivot.z;
    pv2[i * 3] = pivot2.x; pv2[i * 3 + 1] = pivot2.y; pv2[i * 3 + 2] = pivot2.z;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aRig', new THREE.BufferAttribute(rig, 4));
  geo.setAttribute('aPivot', new THREE.BufferAttribute(pv, 3));
  geo.setAttribute('aPivot2', new THREE.BufferAttribute(pv2, 3));
  return geo;
}
export function merge(geos) {
  const names = ['position', 'normal', 'color', 'aRig', 'aPivot', 'aPivot2'];
  let vc = 0, ic = 0; geos.forEach(g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); vc += g.attributes.position.count; ic += g.index.count; });
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ic);
  names.forEach(nm => { const sz = geos[0].attributes[nm].itemSize; out.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(vc * sz), sz)); });
  let vo = 0, io = 0;
  geos.forEach(g => {
    names.forEach(nm => out.attributes[nm].array.set(g.attributes[nm].array.subarray(0, g.attributes.position.count * out.attributes[nm].itemSize), vo * out.attributes[nm].itemSize));
    for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo;
    vo += g.attributes.position.count; io += g.index.count;
  });
  out.setIndex(new THREE.BufferAttribute(vc > 65535 ? idx : new Uint16Array(idx), 1));
  out.computeBoundingSphere();
  return out;
}
function ellipsoid(c, r, ws, hs, square = 0) {
  const g = new THREE.SphereGeometry(1, ws, hs); g.deleteAttribute('uv');
  if (square) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + square * (1 - Math.abs(y)) * (Math.abs(x) * Math.abs(z)) * 2.2; p.setXYZ(i, x * k, y, z * Math.min(k, 1 + square * 0.4)); } g.computeVertexNormals(); }
  g.scale(r.x, r.y, r.z); g.translate(c.x, c.y, c.z); return g;
}
function seg(a, b, r0, r1, radial) {
  const d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, false); g.deleteAttribute('uv');
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPY, d.normalize())); g.translate(a.x, a.y, a.z); return g;
}
function hair(p, dir, len, w) {
  // two-sided thin blade (2 triangles) so it shows from both sides without a double-sided material
  const side = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) < 0.9 ? UPY : V(1, 0, 0)).normalize().multiplyScalar(w);
  const tip = p.clone().addScaledVector(dir, len), a = p.clone().add(side), b = p.clone().sub(side);
  const pos = new Float32Array([...a.toArray(), ...b.toArray(), ...tip.toArray(), ...b.toArray(), ...a.toArray(), ...tip.toArray()]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const n = dir.clone(); const nn = new Float32Array(18); for (let i = 0; i < 6; i++) { nn[i * 3] = n.x; nn[i * 3 + 1] = n.y; nn[i * 3 + 2] = n.z; }
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); return g;
}

// colours (linear-ish via THREE.Color.set with sRGB hex)
const C_HEAD = 0x8c2c12, C_THX = 0x92300f, C_GASTER = 0x5e1c0b, C_LEG = 0x7c2a12, C_EYE = 0x0b0908, C_MAND = 0x3a0e06, C_HAIR = 0xe9d3a6;

export function buildAntGeometry(opt = {}) {
  // Proportions after P. barbatus worker macro photos: head : mesosoma : gaster about 1 : 1.3 : 1.2, body carried low
  // (about one femur off the ground), legs no longer than the body, all six legs from the underside of the mesosoma.
  const hi = opt.lod !== 'lo', Q = opt.queen ? 1 : 0, R = rng(opt.seed || 3);
  const ws = hi ? 20 : 6, hs = hi ? 12 : 4, lr = hi ? 6 : 3;
  const parts = [];
  const body = (geo, color, mat = 0) => parts.push(tagged(geo, color, -1, mat, V(0, 0, 0), V(0, 0, 0)));
  const gs = Q ? 1.9 : 1, ts = Q ? 1.3 : 1, GC = Q ? 0x5e1a0c : C_GASTER;
  const BY = 0.21;                                   // body axis height
  // ---- head: large, nearly square in top view, flattened, slightly concave back edge
  const headC = V(0, BY + 0.03, 0.41), headR = V(0.13, 0.08, 0.14);
  {
    const g = new THREE.SphereGeometry(1, ws, hs); g.deleteAttribute('uv'); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const sq = 1 + 0.32 * Math.pow(Math.abs(x * z) * 2, 0.8) * (1 - Math.abs(y));   // square the corners
      x *= sq; z *= Math.min(sq, 1.18);
      if (z < 0) z += 0.16 * Math.max(0, 1 - x * x * 2.2) * (1 - Math.abs(y));        // concave occiput
      y *= 1 - 0.25 * Math.max(0, z);                                                 // face tilts down toward the clypeus
      p.setXYZ(i, headC.x + x * headR.x, headC.y + y * headR.y, headC.z + z * headR.z);
    }
    g.computeVertexNormals();
    body(g, (pt, c) => c.set(C_HEAD).multiplyScalar(0.8 + 0.35 * (pt.y - BY + 0.05) / 0.16), 5);
  }
  // compound eyes at the mid-sides: dark glossy domes (facets drawn in the shader)
  [-1, 1].forEach(s => body(ellipsoid(V(s * 0.128, BY + 0.05, 0.43), V(0.026, 0.034, 0.042), hi ? 12 : 5, hi ? 9 : 3), C_EYE, 1));
  // clypeus at the front of the face
  if (hi) body(ellipsoid(V(0, BY + 0.005, 0.535), V(0.07, 0.032, 0.035), 12, 6), C_HEAD, 5);
  // mandibles: big triangular toothed blades pointing forward, closed and overlapping
  [-1, 1].forEach(s => {
    const pts = [[0.066, 0], [0.064, 0.05], [0.045, 0.1], [-0.02, 0.14], [-0.004, 0.118], [0.003, 0.125], [0.01, 0.1], [0.018, 0.107], [0.022, 0.08], [0.03, 0.087], [0.032, 0.058], [0.04, 0.064], [0.038, 0.03], [0.028, 0]];
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * s, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.013, bevelEnabled: hi, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 2 });
    g.deleteAttribute('uv'); g.rotateX(Math.PI / 2 + 0.22); g.translate(s * 0.014, BY - 0.002, 0.515);
    body(g, (p, c) => c.set(0x6a200c).lerp(new THREE.Color(0x140502), Math.min(1, Math.max(0, (p.z - 0.585) * 14))), 4);
  });
  // neck
  if (hi) body(ellipsoid(V(0, BY + 0.01, 0.27), V(0.045, 0.045, 0.04), 10, 7), C_THX);
  // ---- mesosoma: humped pronotum, mesonotum, propodeum with small spines (pitted texture in the shader)
  const mz = Q ? -0.02 : 0;
  body(ellipsoid(V(0, BY + 0.035, 0.165 + mz), V(0.1 * ts, 0.095 * ts, 0.11 * ts), ws, hs), (p, c) => c.set(C_THX).multiplyScalar(0.8 + 0.4 * (p.y - BY + 0.05) / 0.2), 5);
  body(ellipsoid(V(0, BY + 0.028 + 0.02 * Q, 0.065 + mz * 2), V(0.082 * ts, 0.085 * ts * (1 + 0.2 * Q), 0.125 * ts), hi ? 16 : 6, hi ? 10 : 4), C_THX, 5);
  body(ellipsoid(V(0, BY + 0.012, -0.045 + mz * 3), V(0.07 * ts, 0.075 * ts, 0.085 * ts), hi ? 14 : 5, hi ? 10 : 4), C_THX, 5);
  if (hi) [-1, 1].forEach(s => body(seg(V(s * 0.028, BY + 0.06, -0.075 + mz * 3), V(s * 0.045, BY + 0.1, -0.12 + mz * 3), 0.013, 0.003, 5), C_THX));
  if (Q) [-1, 1].forEach(s => body(ellipsoid(V(s * 0.075, BY + 0.115, 0.07), V(0.026, 0.014, 0.036), 8, 5), 0x2a0c06)); // wing scars
  // ---- waist: petiole (stalk + upright node) and postpetiole, two distinct beads
  const pz = -0.12 + mz * 4;
  if (hi) body(seg(V(0, BY - 0.01, pz + 0.03), V(0, BY, pz - 0.04), 0.017, 0.02, 7), C_THX);
  body(ellipsoid(V(0, BY + 0.035, pz - 0.035), V(0.034, 0.05, 0.03), hi ? 12 : 5, hi ? 8 : 3), C_THX);
  body(ellipsoid(V(0, BY + 0.02, pz - 0.105), V(0.046, 0.044, 0.04), hi ? 12 : 5, hi ? 8 : 3), C_THX);
  // ---- gaster: smooth oval, glossier and darker red-brown (plate sutures in the shader)
  const gC = V(0, BY + 0.02 + 0.03 * Q, pz - 0.14 - 0.18 * gs), gR = V(0.14 * gs, 0.12 * gs, 0.18 * gs);
  body(ellipsoid(gC, gR, hi ? 24 : 8, hi ? 16 : 5), (p, c) => { c.set(GC).multiplyScalar(0.85 + 0.3 * Math.max(0, (p.y - gC.y) / gR.y)); }, 3);
  { const g = parts[parts.length - 1], P = g.attributes.position, Rg = g.attributes.aRig; for (let i = 0; i < P.count; i++) Rg.setW(i, (P.getZ(i) - gC.z) / gR.z); }
  // ---- legs: coxa -> club-shaped femur -> tibia -> 5-segment tarsus with claws; rig id 0..5 (pair*2 + side)
  const hipsZ = [0.17, 0.065, -0.03], dzs = [0.3, 0.03, -0.32], out = [0.2, 0.25, 0.22];
  for (let pr = 0; pr < 3; pr++) [1, -1].forEach((s, si) => {
    const id = pr * 2 + si, z0 = hipsZ[pr] + mz * (pr + 1), dz = dzs[pr] * (Q ? 1.12 : 1), ox = out[pr] * (Q ? 1.12 : 1);
    const hip = V(s * 0.035, BY - 0.04, z0), cox = V(s * 0.075, BY - 0.075, z0 + dz * 0.08);
    const knee = V(s * (0.075 + ox * 0.75), BY + 0.06, z0 + dz * 0.5);
    const ankle = V(s * (0.075 + ox * 1.2), 0.028, z0 + dz * 0.88), tip = V(s * (0.075 + ox * 1.38), 0.0, z0 + dz * 1.12);
    const reach = hip.distanceTo(tip), wf = p => Math.min(1, p.distanceTo(hip) / reach);
    const L = (g, col) => parts.push(tagged(g, col, id, 0, hip, knee, wf));
    if (hi) L(seg(hip, cox, 0.03, 0.026, lr), C_LEG);                                         // coxa
    const fm = cox.clone().lerp(knee, 0.62);
    L(seg(cox, fm, 0.017, 0.025, lr), (p, c) => c.set(C_LEG).multiplyScalar(0.92));   // femur, swelling
    L(seg(fm, knee, 0.025, 0.017, lr), (p, c) => c.set(C_LEG).multiplyScalar(0.95));
    if (hi) L(new THREE.SphereGeometry(0.018, 8, 6).translate(knee.x, knee.y, knee.z), C_LEG);
    L(seg(knee, ankle, 0.014, 0.012, lr), (p, c) => c.set(C_LEG).multiplyScalar(1.04)); // tibia
    if (hi) L(seg(ankle, ankle.clone().add(V(s * 0.004, -0.004, -dz * 0.06 - 0.012)), 0.005, 0.001, 4), 0x3a1206); // tibial spur
    if (hi) { for (let k = 0; k < 5; k++) { const a = ankle.clone().lerp(tip, k / 5), b = ankle.clone().lerp(tip, (k + 1) / 5 - 0.02); a.y += 0.004; b.y += 0.003;
        L(seg(a, b, 0.0095 - k * 0.0008, 0.0075 - k * 0.0008, 4), k < 4 ? 0x6e2610 : 0x4a180a); }
      [-1, 1].forEach(c => L(seg(tip, tip.clone().add(V(c * 0.007, -0.004, dz > 0 ? 0.012 : -0.012).add(V(s * 0.006, 0, 0))), 0.003, 0.0006, 3), 0x1e0804)); // claws
      for (let k = 0; k < 4; k++) { const t = 0.25 + k * 0.18, p = knee.clone().lerp(ankle, t); L(hair(p, V(s * 0.5, -0.3, -Math.sign(dz || 1) * 0.4).normalize(), 0.022, 0.0018), C_HAIR); }
    } else L(seg(ankle, tip, 0.01, 0.007, 3), 0x6a240e);
  });
  // ---- antennae: socket between the eyes at the front, long scape back to eye level, elbow, funiculus forward/down to a club
  [1, -1].forEach((s, si) => {
    const id = 6 + si, sock = V(s * 0.045, BY + 0.05, 0.515), elbow = V(s * 0.165, BY + 0.12, 0.38), tip = V(s * 0.25, BY + 0.0, 0.7);
    const A = (g, w, col) => parts.push(tagged(g, col, id, 0, sock, elbow, () => w));
    A(seg(sock, elbow, 0.0085, 0.0105, lr), 0.3, C_LEG);
    const nb = hi ? 10 : 2;
    for (let k = 0; k < nb; k++) {
      const a = elbow.clone().lerp(tip, k / nb), b = elbow.clone().lerp(tip, (k + 1) / nb - (hi ? 0.015 : 0));
      const club = k >= nb - (hi ? 3 : 1), r0 = club ? 0.009 + (k - nb + 3) * 0.0015 : 0.0062, r1 = club ? 0.011 + (k - nb + 3) * 0.0015 : 0.007;
      A(seg(a, b, r0, r1, hi ? 6 : 3), 1, club ? 0x62200c : C_LEG);
    }
    if (hi) A(new THREE.SphereGeometry(0.0105, 7, 5).translate(elbow.x, elbow.y, elbow.z), 0.3, C_LEG);
  });
  // ---- hairs: subtle golden bristles; psammophore = basket of long J-shaped hairs under the head
  if (hi) {
    const sprinkle = (c, r, count, len, back) => {
      for (let k = 0; k < count; k++) {
        const n = V(R() * 2 - 1, R() * 1.6 - 0.4, R() * 2 - 1).normalize(); if (n.y < -0.1) continue;
        const p = V(c.x + n.x * r.x, c.y + n.y * r.y, c.z + n.z * r.z), d = n.clone().add(V(0, 0.3, -back)).normalize();
        parts.push(tagged(hair(p, d, len * (0.7 + R() * 0.6), 0.0022), C_HAIR, -1, 2, V(0, 0, 0), V(0, 0, 0)));
      }
    };
    sprinkle(headC, headR, 18, 0.028, 0.5); sprinkle(V(0, BY + 0.035, 0.12), V(0.09, 0.1, 0.16), 14, 0.028, 0.6);
    sprinkle(gC, gR, opt.queen ? 60 : 34, 0.03, 0.9);
    for (let k = 0; k < 24; k++) {
      const a = (k / 23 - 0.5) * 2.6, p = V(Math.sin(a) * 0.085, BY - 0.045, 0.4 + Math.cos(a) * 0.07 + (R() - 0.5) * 0.02);
      const d1 = V(Math.sin(a) * 0.15, -1, 0.15).normalize(), l1 = 0.05 + R() * 0.015, p2 = p.clone().addScaledVector(d1, l1);
      parts.push(tagged(hair(p, d1, l1, 0.0014), C_HAIR, -1, 2, V(0, 0, 0), V(0, 0, 0)));
      parts.push(tagged(hair(p2, V(Math.sin(a) * 0.2, -0.35, 1).normalize(), 0.03, 0.0012), C_HAIR, -1, 2, V(0, 0, 0), V(0, 0, 0)));
    }
  }
  const g = merge(parts);
  if (opt.queen) { g.scale(1.5, 1.5, 1.5); ['aPivot', 'aPivot2'].forEach(k => { const a = g.attributes[k].array; for (let i = 0; i < a.length; i++) a[i] *= 1.5; }); }
  return g;
}
// Shared rig shader patch for MeshPhysicalMaterial. Instanced attribute aAnim = (gait rad/s, phase, antenna rate).
export function antMaterial(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.18,
    envMap: o.envMap || null, envMapIntensity: 1, color: o.color || 0xffffff });
  const U = { uWalk: { value: 0 }, uTime: o.uTime || { value: 0 }, uFold: { value: o.fold || 0 }, uPale: { value: o.pale || 0 }, uRim: { value: 0.5 }, uRimCol: { value: new THREE.Color(o.rimCol || 0xffd7a0) } };
  m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aRig; attribute vec3 aPivot; attribute vec3 aPivot2; attribute vec3 aAnim;
uniform float uWalk; uniform float uTime; uniform float uFold; varying vec3 vObj; varying float vMat; varying float vRid; varying float vGz;
mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rotZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 rp = position; float rid = aRig.x; float rw = aRig.y; vMat = aRig.z; vObj = position; vRid = rid; vGz = aRig.w;
if (rid > -0.5 && rid < 5.5) {
  float side = mod(rid, 2.0) < 0.5 ? 1.0 : -1.0; float pair = floor(rid / 2.0);
  float grp = mod(pair + (side > 0.0 ? 0.0 : 1.0), 2.0);
  float lp = uWalk * aAnim.x + aAnim.y + grp * 3.14159;
  float on = step(0.001, aAnim.x);
  float swing = sin(lp) * 0.32 * on;
  mat3 Ry = rotY(swing * side);
  vec3 q = rp - aPivot;
  if (uFold > 0.5) { q.x *= 0.32; q.y = q.y * 0.4 - 0.05 * rw; q.z = q.z * 0.6 - 0.1 * rw; }
  q = Ry * q; q.y += max(0.0, cos(lp)) * 0.045 * on * smoothstep(0.25, 0.9, rw);
  rp = aPivot + q; objectNormal = Ry * objectNormal;
} else if (rid > 5.5) {
  float side = rid < 6.5 ? 1.0 : -1.0; float t = uTime * aAnim.z + aAnim.y * 1.7 + side;
  float sweep = 0.22 * sin(t * 1.3) + 0.08 * sin(t * 3.7 + 1.0);
  float nod = -0.06 + 0.12 * sin(t * 0.9 + 0.5);
  float tw = 0.25 * sin(t * 2.3 + side) * step(0.5, rw);
  if (uFold > 0.5) { sweep = -0.9; nod = 1.0; tw = 0.6 * step(0.5, rw); }
  mat3 Re = rotX(tw); mat3 Rs = rotY(sweep * side) * rotX(nod);
  vec3 q = rp - aPivot2; q = Re * q; rp = aPivot2 + q;
  q = rp - aPivot; q = Rs * q; rp = aPivot + q; objectNormal = Rs * (Re * objectNormal);
}`)
      .replace('#include <begin_vertex>', `vec3 transformed = rp;
{ float on2 = step(0.001, aAnim.x); float bob = sin(2.0 * (uWalk * aAnim.x + aAnim.y)) * 0.004 * on2; float legW = (rid > -0.5 && rid < 5.5) ? (1.0 - smoothstep(0.2, 0.7, rw)) : 1.0; transformed.y += bob * legW; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uPale; uniform float uRim; uniform vec3 uRimCol; varying vec3 vObj; varying float vMat; varying float vRid; varying float vGz;
float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vMat > 2.5 && vMat < 3.5) { // gaster: four overlapping plates with thin dark sutures
  float g = vGz; float sut = 0.0; float plate = 0.0;
  for (int i = 0; i < 3; i++) { float z0 = 0.55 - float(i) * 0.42; sut += 1.0 - smoothstep(0.0, 0.035, abs(g - z0)); plate += smoothstep(z0 - 0.3, z0, g) * 0.0; }
  float shade = 0.82 + 0.25 * fract((0.55 - g) / 0.42 + 0.999);
  diffuseColor.rgb *= mix(shade, 0.45, clamp(sut, 0.0, 1.0));
}
float hairFade = (vMat > 1.5 && vMat < 2.5) ? smoothstep(1.5, 5.0, length(vViewPosition)) : 0.0;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.1, 0.05), hairFade);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.88, 0.78) * (0.85 + 0.15 * diffuseColor.r * 3.0), uPale);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // procedural micro relief: rugose ridges on head and thorax, ommatidia on eyes
  float hgt = 0.0; float k = 0.0;
  float fw = length(fwidth(vObj));
  if (vMat > 0.5 && vMat < 1.5) { vec3 c = vObj * 700.0; hgt = (sin(c.y) * sin(c.z + c.x * 0.5) + sin(c.y * 0.5 + c.z * 0.866)); k = 0.0004 * (1.0 - smoothstep(0.0008, 0.0025, fw)); }
  if (k > 0.0) { vec3 pp = -vViewPosition; vec3 dpx = dFdx(pp), dpy = dFdy(pp); float hx = dFdx(hgt), hy = dFdy(hgt);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    vec3 grad = (hx * r1 + hy * r2) * sign(det); normal = normalize(abs(det) * normal - k * 60.0 * grad * (1.0 - uPale)); }
}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
if (vMat > 0.5 && vMat < 1.5) { material.roughness = 0.12; }
else if (vMat > 1.5 && vMat < 2.5) { material.roughness = 0.75; material.clearcoat = 0.0; }
else if (vMat > 4.5) { material.roughness = 0.62; material.clearcoat = 0.25; material.clearcoatRoughness = 0.4; }
else if (vMat > 3.5) { material.roughness = 0.3; material.clearcoat = 0.8; material.clearcoatRoughness = 0.2; }
else if (vMat > 2.5) { material.roughness = 0.24; material.clearcoat = 1.0; material.clearcoatRoughness = 0.22; }
else if (vRid < -0.5) { material.roughness = 0.5; material.clearcoat = 0.35; material.clearcoatRoughness = 0.3; }
else { material.roughness = 0.42; material.clearcoat = 0.5; }
if (uPale > 0.5) { material.roughness = 0.5; material.clearcoat = 0.3; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += uRimCol * fr * uRim * (vMat > 1.5 && vMat < 2.5 ? 1.6 * (1.0 - hairFade) : 0.25) + uPale * diffuseColor.rgb * 0.08; }`);
  };
  m.customProgramCacheKey = () => 'liv-ant-rig';
  return m;
}

// Each crowd needs its own instanced attribute, so wrap the shared buffers in a fresh geometry per mesh.
export function instanceGeo(base, count) {
  const g = new THREE.BufferGeometry();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.setIndex(base.index); g.boundingSphere = base.boundingSphere;
  g.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
  return g;
}

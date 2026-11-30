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
const C_HEAD = 0x8c2c12, C_THX = 0x92300f, C_GASTER = 0x561a0d, C_LEG = 0x7c2a12, C_EYE = 0x0b0908, C_MAND = 0x3a0e06, C_HAIR = 0xe9d3a6;

export function buildAntGeometry(opt = {}) {
  const hi = opt.lod !== 'lo', Q = opt.queen ? 1 : 0, R = rng(opt.seed || 3);
  const ws = hi ? 18 : 7, hs = hi ? 12 : 5, lr = hi ? 6 : 3;
  const parts = [];
  const body = (geo, color, mat = 0) => parts.push(tagged(geo, color, -1, mat, V(0, 0, 0), V(0, 0, 0)));
  const gs = Q ? 1.75 : 1, ts = Q ? 1.22 : 1, GC = Q ? 0x6a1e0e : C_GASTER;
  // head: broad and squarish, finely ridged (ridges come from the shader)
  const headC = V(0, 0.34, 0.47), headR = V(0.19, 0.145, 0.175);
  body(ellipsoid(headC, headR, ws, hs, 0.35), (p, c) => c.set(C_HEAD).multiplyScalar(0.85 + 0.25 * (p.y - 0.2) / 0.3));
  // compound eyes: dark, glossy, faceted in the shader
  [-1, 1].forEach(s => body(ellipsoid(V(s * 0.158, 0.37, 0.5), V(0.034, 0.05, 0.062), hi ? 12 : 5, hi ? 9 : 3), C_EYE, 1));
  // mandibles: triangular, dark tipped, closed in front of the face
  [-1, 1].forEach(s => {
    const g = new THREE.ConeGeometry(0.085, 0.24, hi ? 8 : 4); g.deleteAttribute('uv'); g.scale(1, 1, 0.34);
    g.rotateX(Math.PI / 2 + 0.15); g.rotateY(-s * 0.95); g.translate(s * 0.08, 0.27, 0.67);
    body(g, (p, c) => c.set(C_MAND).lerp(new THREE.Color(0x1a0703), Math.min(1, Math.max(0, (p.z - 0.66) * 6))), 4);
  });
  // clypeus + neck
  if (hi) body(ellipsoid(V(0, 0.33, 0.33), V(0.065, 0.065, 0.07), hi ? 10 : 6, hi ? 7 : 4), C_THX);
  // mesosoma (thorax): pronotum, mesonotum, propodeum with small spines
  body(ellipsoid(V(0, 0.36, 0.17), V(0.125 * ts, 0.13 * ts, 0.2 * ts), ws, hs), (p, c) => c.set(C_THX).multiplyScalar(0.8 + 0.4 * (p.y - 0.23) / 0.26));
  body(ellipsoid(V(0, 0.35 + 0.02 * Q, 0.0 - 0.03 * Q), V(0.1 * ts, 0.115 * ts * (1 + 0.15 * Q), 0.17 * ts), hi ? 14 : 5, hi ? 10 : 4), C_THX);
  body(ellipsoid(V(0, 0.335, -0.11 - 0.05 * Q), V(0.092 * ts, 0.1 * ts, 0.13 * ts), hi ? 14 : 5, hi ? 10 : 4), C_THX);
  if (hi) [-1, 1].forEach(s => body(seg(V(s * 0.05, 0.4, -0.17 - 0.05 * Q), V(s * 0.085, 0.47, -0.24 - 0.05 * Q), 0.022, 0.004, 5), C_THX));
  if (Q) [-1, 1].forEach(s => body(ellipsoid(V(s * 0.1, 0.43, 0.02), V(0.035, 0.02, 0.05), 8, 5), 0x2a0c06)); // wing scars (queens drop their wings after mating)
  // waist: petiole + postpetiole nodes
  const pz = -0.2 - 0.08 * Q;
  if (hi) body(seg(V(0, 0.3, pz), V(0, 0.31, pz - 0.1), 0.03, 0.03, 7), C_THX);
  body(ellipsoid(V(0, 0.355, pz - 0.08), V(0.045, 0.07, 0.045), hi ? 12 : 5, hi ? 8 : 3), C_THX);
  body(ellipsoid(V(0, 0.34, pz - 0.18), V(0.065, 0.065, 0.055), hi ? 12 : 5, hi ? 8 : 3), C_THX);
  // gaster: smooth, glossy, darker, with faint segment bands
  const gC = V(0, 0.35 + 0.06 * Q, pz - 0.45 * gs), gR = V(0.2 * gs, 0.18 * gs, 0.26 * gs);
  body(ellipsoid(gC, gR, hi ? 22 : 8, hi ? 14 : 5), (p, c) => { c.set(GC).multiplyScalar(0.85 + 0.3 * Math.max(0, (p.y - gC.y) / gR.y)); }, 3);
  { const g = parts[parts.length - 1], P = g.attributes.position, Rg = g.attributes.aRig; for (let i = 0; i < P.count; i++) Rg.setW(i, (P.getZ(i) - gC.z) / gR.z); }
  // legs: three pairs, 4 parts each; rig id 0..5 (pair*2 + side), w = distance from hip / reach
  const hipsZ = [0.22, 0.06, -0.08], reachZ = [0.34, 0.04, -0.38];
  for (let pr = 0; pr < 3; pr++) [1, -1].forEach((s, si) => {
    const id = pr * 2 + si, z0 = hipsZ[pr] - 0.04 * Q * pr, dz = reachZ[pr] * (Q ? 1.15 : 1);
    const hip = V(s * 0.06, 0.27, z0), cox = V(s * 0.11, 0.22, z0 + dz * 0.1);
    const knee = V(s * 0.31, 0.37, z0 + dz * 0.5), ankle = V(s * 0.47, 0.04, z0 + dz * 0.95), tip = V(s * 0.53, 0.0, z0 + dz * 1.22);
    const reach = hip.distanceTo(tip), wf = p => Math.min(1, p.distanceTo(hip) / reach);
    const L = (g, col) => parts.push(tagged(g, col, id, 0, hip, knee, wf));
    if (hi) L(seg(hip, cox, 0.036, 0.03, lr), C_LEG);
    L(seg(cox, knee, 0.026, 0.021, lr), (p, c) => c.set(C_LEG).multiplyScalar(0.9 + 0.3 * wf(p)));
    if (hi) L(new THREE.SphereGeometry(0.021, 7, 5).translate(knee.x, knee.y, knee.z), C_LEG);
    L(seg(knee, ankle, 0.018, 0.014, lr), (p, c) => c.set(C_LEG).multiplyScalar(1.05));
    const mid = ankle.clone().lerp(tip, 0.5); mid.y += 0.01;
    if (hi) { L(seg(ankle, mid, 0.011, 0.009, 5), 0x7a2c12); L(seg(mid, tip, 0.009, 0.006, 5), 0x5a1e0c); } else L(seg(ankle, tip, 0.012, 0.008, 3), 0x6a240e);
    if (hi) for (let k = 0; k < 6; k++) { const t = 0.2 + k * 0.13, p = knee.clone().lerp(ankle, t); L(hair(p, V(s * 0.5, -0.2, -0.4).normalize(), 0.035, 0.0025), C_HAIR); }
  });
  // antennae: long scape up/out/forward to the elbow, then a beaded funiculus with a club; id 6/7
  [1, -1].forEach((s, si) => {
    const id = 6 + si, sock = V(s * 0.075, 0.4, 0.6), elbow = V(s * 0.21, 0.56, 0.76), tip = V(s * 0.31, 0.4, 1.02);
    const A = (g, w, col) => parts.push(tagged(g, col, id, 0, sock, elbow, () => w));
    A(seg(sock, elbow, 0.016, 0.019, lr), 0.3, C_LEG);
    const nb = hi ? 7 : 2;
    for (let k = 0; k < nb; k++) {
      const a = elbow.clone().lerp(tip, k / nb), b = elbow.clone().lerp(tip, (k + 1) / nb);
      const club = k >= nb - (hi ? 3 : 1), r0 = club ? 0.02 : 0.012, r1 = club ? 0.022 : 0.014;
      A(seg(a, b, r0, r1, hi ? 6 : 4), 1, club ? 0x6a240e : C_LEG);
    }
    if (hi) A(new THREE.SphereGeometry(0.019, 7, 5).translate(elbow.x, elbow.y, elbow.z), 0.3, C_LEG);
  });
  // fine hairs: sparse golden bristles over head, thorax and gaster; the "beard" (psammophore) under the head
  if (hi) {
    const dirOut = (c, r, n) => { const pt = V(c.x + n.x * r.x, c.y + n.y * r.y, c.z + n.z * r.z); return pt; };
    const sprinkle = (c, r, count, len, back) => {
      for (let k = 0; k < count; k++) {
        const n = V(R() * 2 - 1, R() * 1.6 - 0.4, R() * 2 - 1).normalize(); if (n.y < -0.2) continue;
        const p = dirOut(c, r, n), d = n.clone().add(V(0, 0.2, -back)).normalize();
        parts.push(tagged(hair(p, d, len * (0.7 + R() * 0.6), 0.003), C_HAIR, -1, 2, V(0, 0, 0), V(0, 0, 0)));
      }
    };
    sprinkle(headC, headR, 30, 0.035, 0.5); sprinkle(V(0, 0.36, 0.2), V(0.13, 0.13, 0.16), 22, 0.035, 0.6);
    sprinkle(gC, gR, opt.queen ? 90 : 60, 0.04, 0.9);
    for (let k = 0; k < 18; k++) { // psammophore: a basket of long curved hairs under the head
      const a = (k / 17 - 0.5) * 2.4, p = V(Math.sin(a) * 0.12, 0.215, 0.44 + Math.cos(a) * 0.08 + (R() - 0.5) * 0.03);
      parts.push(tagged(hair(p, V(Math.sin(a) * 0.25 + (R() - 0.5) * 0.2, -0.75, 0.55 + R() * 0.2).normalize(), 0.08 + R() * 0.03, 0.0035), C_HAIR, -1, 2, V(0, 0, 0), V(0, 0, 0)));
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
  float swing = sin(lp) * 0.3 * on;
  mat3 Ry = rotY(swing * side);
  vec3 q = rp - aPivot;
  if (uFold > 0.5) { q.x *= 0.32; q.y = q.y * 0.4 - 0.05 * rw; q.z = q.z * 0.6 - 0.1 * rw; }
  q = Ry * q; q.y += max(0.0, cos(lp)) * 0.08 * on * smoothstep(0.25, 0.9, rw);
  rp = aPivot + q; objectNormal = Ry * objectNormal;
} else if (rid > 5.5) {
  float side = rid < 6.5 ? 1.0 : -1.0; float t = uTime * aAnim.z + aAnim.y * 1.7 + side;
  float sweep = 0.32 * sin(t * 1.3) + 0.12 * sin(t * 3.7 + 1.0);
  float nod = 0.12 + 0.2 * sin(t * 0.9 + 0.5);
  float tw = 0.25 * sin(t * 2.3 + side) * step(0.5, rw);
  if (uFold > 0.5) { sweep = -0.9; nod = 1.0; tw = 0.6 * step(0.5, rw); }
  mat3 Re = rotX(tw); mat3 Rs = rotY(sweep * side) * rotX(nod);
  vec3 q = rp - aPivot2; q = Re * q; rp = aPivot2 + q;
  q = rp - aPivot; q = Rs * q; rp = aPivot + q; objectNormal = Rs * (Re * objectNormal);
}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = rp;');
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
else if (vMat > 3.5) { material.roughness = 0.3; material.clearcoat = 0.8; material.clearcoatRoughness = 0.2; }
else if (vMat > 2.5) { material.roughness = 0.24; material.clearcoat = 1.0; material.clearcoatRoughness = 0.14; }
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

// Small procedural props: seeds, husks, pebbles, eggs, larvae, roots, grass blades, plus shared materials.
import * as THREE from 'three';
import { noise3, fbm3, rng } from './tex.js';

export function seedGeo() { // grass seed: plump teardrop with a groove
  const g = new THREE.SphereGeometry(1, 8, 5); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (z + 1) / 2; const k = 0.55 + 0.6 * Math.sin(Math.PI * Math.pow(t, 0.8)); x *= k; y *= k * (1 - 0.18 * Math.exp(-x * x * 40) * (y > 0 ? 1 : 0)); p.setXYZ(i, x * 0.11, y * 0.085, z * 0.2); }
  g.computeVertexNormals(); g.deleteAttribute('uv'); return g;
}
export function huskGeo() { const g = new THREE.SphereGeometry(1, 6, 4, 0, Math.PI); g.scale(0.12, 0.03, 0.22); g.deleteAttribute('uv'); return g; }
export function pebbleGeo(detail = 1, seed = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 0.78 + 0.42 * noise3(x * 1.7 + seed, y * 1.7, z * 1.7) + 0.08 * noise3(x * 5, y * 5, z * 5 + seed); p.setXYZ(i, x * k, y * k * 0.8, z * k); }
  g.deleteAttribute('uv'); const nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i) * 1.25, p.getZ(i)).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } return g;
}
export function eggGeo() { const g = new THREE.SphereGeometry(1, 10, 7); g.scale(0.075, 0.075, 0.115); g.deleteAttribute('uv'); return g; }
export function larvaGeo() { // C-shaped, segmented grub with a small head at one end
  const pts = []; for (let i = 0; i <= 10; i++) { const a = -0.3 + i / 10 * 3.6; pts.push(new THREE.Vector3(Math.cos(a) * 0.22, 0.2 + Math.sin(a) * 0.17, Math.sin(a) * 0.05)); }
  const curve = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(curve, 40, 1, 12, false); const p = g.attributes.position, n = g.attributes.normal;
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / 13), t = ring / 40; curve.getPointAt(Math.min(1, t), c);
    const seg = 1 + 0.08 * Math.cos(t * 40 * 1.6); const r = (0.06 + 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.05)) ** 0.7) * seg * (t > 0.92 ? 0.7 : 1);
    p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r);
  }
  g.computeVertexNormals(); g.deleteAttribute('uv'); return g;
}
export function bladeGeo(bend, segs = 8, variant = 0) { // grass blade, unit height: keeled V section (5 verts across), tapering, frayed tip; variant 2 curls and twists (dry)
  const pos = [], col = [], uv = [], idx = [], R = rng(31 + variant), X = [-1, -0.5, 0, 0.5, 1];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, w = 0.5 * (1 - Math.pow(t, 1.4)) + 0.006, curl = variant === 2 ? 0.35 * t * t : 0, tw = variant === 2 ? t * 1.2 : 0;
    const bz = bend * t * t, by = t * (1 - bend * 0.35 * t * t);
    const lum = 0.55 + 0.45 * Math.min(1, t * 2.5) - 0.1 * Math.max(0, (t - 0.85) / 0.15);
    X.forEach((x, k) => {
      let xx = x * w; const keel = (1 - Math.abs(x)) * 0.12 * w * (1 - t * 0.6);   // V fold with a keeled midrib
      if (t > 0.86 && Math.abs(x) > 0.4) xx *= 0.55 + 0.6 * R();                   // frayed, split tip
      const ca = Math.cos(tw), sa = Math.sin(tw), zz = bz + keel + curl * Math.abs(x) * w;
      pos.push(xx * ca - zz * sa * 0.3, by, zz * ca + xx * sa * 0.3);
      const sh = (k === 2 ? 1.08 : 0.95) * lum; col.push(sh, sh, sh); uv.push(k / 4, t);
    });
    if (i < segs) { const a = i * 5; for (let k = 0; k < 4; k++) idx.push(a + k, a + k + 5, a + k + 1, a + k + 1, a + k + 5, a + k + 6); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aBuv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// grass seed head: thin stalk with a nodding panicle of spikelets (unit height)
export function seedHeadGeo() {
  const parts = [], R = rng(77);
  const st = new THREE.CylinderGeometry(0.004, 0.007, 1, 5, 1); st.translate(0, 0.5, 0); parts.push([st, 0.62]);
  for (let k = 0; k < 11; k++) { const t = 0.72 + k * 0.025, a = k * 2.4; const sp = new THREE.SphereGeometry(1, 4, 3); sp.scale(0.012, 0.035, 0.012);
    sp.rotateZ(0.5 * Math.cos(a)); sp.rotateX(0.5 * Math.sin(a)); sp.translate(Math.cos(a) * 0.025, t, Math.sin(a) * 0.025 + (t - 0.7) * 0.15); parts.push([sp, 0.8 + 0.2 * R()]); }
  let n = 0, m = 0; parts.forEach(([g]) => { n += g.attributes.position.count; m += g.index.count; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Float32Array(n * 2), I = new Uint16Array(m); let o = 0, io = 0;
  parts.forEach(([g, c]) => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.fill(c, o * 3, (o + g.attributes.position.count) * 3);
    for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.array[i] + o; o += g.attributes.position.count; io += g.index.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aBuv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// pebbles: mineral, not candy - granular speckle of crystals, rough, with a micro bump (object space, so it sticks to the rock)
export function rockMaterial(envMap) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0, envMap, envMapIntensity: 0.4 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP; float rH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float rN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rH(i), rH(i + vec3(1,0,0)), f.x), mix(rH(i + vec3(0,1,0)), rH(i + vec3(1,1,0)), f.x), f.y), mix(mix(rH(i + vec3(0,0,1)), rH(i + vec3(1,0,1)), f.x), mix(rH(i + vec3(0,1,1)), rH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float rG;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float a = rN(vOP * 9.0), b = rN(vOP * 31.0 + 7.0), c = rN(vOP * 70.0 + 3.0); rG = a * 0.5 + b * 0.35 + c * 0.15;
  diffuseColor.rgb *= 0.72 + 0.5 * rG;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.07, 0.065), smoothstep(0.72, 0.8, c) * 0.8);       // dark mafic crystals
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.74, 0.68), smoothstep(0.78, 0.86, b) * 0.6); }`)   // pale quartz/feldspar grains
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 pp = -vViewPosition; vec3 dpx = dFdx(pp), dpy = dFdy(pp); float hx = dFdx(rG), hy = dFdy(rG);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); normal = normalize(abs(det) * normal - 0.02 * (hx * r1 + hy * r2) * sign(det)); }`);
  };
  m.customProgramCacheKey = () => 'liv-rock';
  return m;
}
export function rootGeo(curvePts, r0, r1, seed) {
  const curve = new THREE.CatmullRomCurve3(curvePts); const segs = Math.max(12, Math.round(curve.getLength() * 2));
  const g = new THREE.TubeGeometry(curve, segs, 1, 8, false); const p = g.attributes.position, n = g.attributes.normal; const c = new THREE.Vector3();
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / 9), t = ring / segs; curve.getPointAt(Math.min(1, t), c);
    const r = (r0 + (r1 - r0) * t) * (0.9 + 0.2 * noise3(c.x * 2 + seed, c.y * 2, c.z * 2));
    p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r);
    const k = 0.75 + 0.35 * noise3(c.x * 6, c.y * 6, c.z * 6 + i % 9); col[i * 3] = 0.62 * k; col[i * 3 + 1] = 0.48 * k; col[i * 3 + 2] = 0.33 * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.deleteAttribute('uv'); return g;
}

// Pale, gently translucent look for brood (eggs, larvae): physical with sheen-like rim and a soft inner glow.
export function broodMaterial(color, envMap, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? 0.32, clearcoat: o.cc ?? 0.8, clearcoatRoughness: 0.2, envMap, envMapIntensity: 0.8 });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float nv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); totalEmissiveRadiance += diffuseColor.rgb * (0.10 + 0.22 * pow(1.0 - nv, 2.0)) * ${(o.glow ?? 1).toFixed(2)}; }`);
  };
  m.customProgramCacheKey = () => 'liv-brood' + (o.glow ?? 1);
  return m;
}

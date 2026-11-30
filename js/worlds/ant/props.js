// Small procedural props: seeds, husks, pebbles, eggs, larvae, roots, grass blades, plus shared materials.
import * as THREE from 'three';
import { noise3, fbm3, rng } from './tex.js';

export function seedGeo() { // grass seed: plump teardrop with a groove
  const g = new THREE.SphereGeometry(1, 10, 7); const p = g.attributes.position;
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
export function bladeGeo(bend, segs = 14) { // grass blade, unit height, V-folded with a midrib, tapering to a point
  const pos = [], col = [], idx = []; const base = new THREE.Color(0xcab77a), mid = new THREE.Color(0x7e8a3c), tip = new THREE.Color(0xd8c48a), c = new THREE.Color();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, w = 0.5 * (1 - Math.pow(t, 1.6)) + 0.004, bz = bend * t * t, by = t * (1 - bend * 0.35 * t * t);
    c.copy(base).lerp(mid, Math.min(1, t * 3)).lerp(tip, Math.max(0, (t - 0.7) / 0.3) * 0.8);
    [[-w, -0.06], [0, 0.06 * (1 - t)], [w, -0.06]].forEach(([x, fold]) => { pos.push(x, by, bz + fold * w * 2); const sh = x === 0 ? 1.08 : 0.92; col.push(c.r * sh, c.g * sh, c.b * sh); });
    if (i < segs) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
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

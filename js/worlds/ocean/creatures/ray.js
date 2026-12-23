// Shared builder for flat rays (manta, southern stingray): a lofted disc with a top and a bottom surface, a body that
// is thick in the middle and wings that thin to the edge, a whip tail, and (manta) the two cephalic fins at the front.
// Motion in the vertex shader from uniforms: uRay = (phase, amplitude, mode 0 flap / 1 margin wave, cephalic unroll).
// Texture: one atlas, left half the top seen from above, right half the underside. Units: metres.
import * as THREE from 'three';
import { creatureMaterial, paint, normalPaint, ss, lerp, TAU } from './lib.js';

// o: { S half span, zf(r), zb(r) leading/trailing edge z at r = |x|/S, thick(r, c) total thickness, tail: { len, r }, ceph: bool,
//      nX, nC, paintTop(u, v, out), paintBot(u, v, out), size, eyes: [r, c] }
export function rayGeometry(o) {
  const pos = [], uv = [], ar = [], idx = [];
  const nX = o.nX || 40, nC = o.nC || 18;
  const add = (x, y, z, u, v, r, c, part) => { pos.push(x, y, z); uv.push(u, v); ar.push(r, c, part); return pos.length / 3 - 1; };
  for (const top of [1, 0]) {
    const s0 = pos.length / 3;
    for (let j = 0; j <= nC; j++) for (let i = 0; i <= nX; i++) {
      const xs = i / nX * 2 - 1, r = Math.abs(xs), x = xs * o.S, c = j / nC, zf = o.zf(r), zb = o.zb(r), z = lerp(zf, zb, c);
      const th = o.thick(r, c), y = top ? th * 0.62 : -th * 0.38;
      const u = 0.5 * (x / (o.S * 2) + 0.5), v = (z - o.zMin) / (o.zMax - o.zMin);
      add(top ? x : x, y, z, top ? u : 0.5 + u, v, r, c, top ? 0 : 0.5);
    }
    for (let j = 0; j < nC; j++) for (let i = 0; i < nX; i++) { const a = s0 + j * (nX + 1) + i, b = a + nX + 1; if (top) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  // tail: thin tapering tube straight back from the rear of the body
  if (o.tail) { const n = 14, m = 6, s0 = pos.length / 3, z0 = o.zb(0) + 0.02;
    for (let j = 0; j <= n; j++) { const t = j / n, r = o.tail.r * (1 - t * 0.9); for (let i = 0; i <= m; i++) { const a = i / m * TAU; add(Math.cos(a) * r, Math.sin(a) * r * 0.8 + 0.01, z0 - t * o.tail.len, 0.25, 0.02, t, 0, 2); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = s0 + j * (m + 1) + i, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  // cephalic fins (manta): two flat rolled flaps reaching forward from the corners of the head
  if (o.ceph) for (const sd of [1, -1]) { const n = 8, m = 4, s0 = pos.length / 3, bx = sd * o.ceph.x, bz = o.zf(o.ceph.x / o.S) - 0.02;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, q = i / m; add(bx + sd * (q - 0.5) * o.ceph.w * (1 - 0.3 * t), (q - 0.5) * 0.01, bz + t * o.ceph.len, 0.25 + sd * 0.0, 0.98, t, q, 1); }
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = s0 + j * (m + 1) + i, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRay', new THREE.Float32BufferAttribute(ar, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const RAY_PARS = `attribute vec3 aRay; uniform vec4 uRay; uniform vec4 uRay2;`;
// flap: wings rise and fall together, the outer wing lagging (a travelling bend toward the tip) with a chordwise twist.
// wave: a ripple runs from the front of each margin to the back (how stingrays and other bottom rays swim).
const RAY_V = `{
  float r = aRay.x, c = aRay.y, part = aRay.z;
  if (part < 0.75) {
    float flap = uRay.y * pow(r, 1.55) * sin(uRay.x - r * 1.1) + uRay.y * 0.35 * pow(r, 2.0) * (c - 0.4) * cos(uRay.x - r * 1.1);
    float wave = uRay.y * pow(r, 2.2) * sin(uRay.x * 1.0 - c * 6.0);
    float lift = mix(flap, wave, uRay.z);
    transformed.y += lift * uRay2.x;
    transformed.y += uRay2.y * r * r * 0.25;            // wings bowed (resting stingray: edges down)
  } else if (part < 1.5) {                              // cephalic fins: roll up (q at the edges curls) unless unrolled
    float roll = (1.0 - uRay.w) * (abs(aRay.y - 0.5) * 2.0);
    transformed.y -= roll * 0.06 * (0.3 + aRay.x); transformed.x *= 1.0 - roll * 0.25;
    transformed.y += sin(uRay.x * 1.3 + aRay.x * 2.0) * 0.02 * aRay.x;
  } else {                                              // tail: lazy sway that follows the body
    transformed.x += sin(uRay.x * 0.8 - aRay.x * 4.0) * 0.06 * aRay.x * uRay2.z;
    transformed.y += sin(uRay.x * 0.6 - aRay.x * 3.0) * 0.03 * aRay.x * uRay2.z;
  }
}`;
export function rayMesh(K, o, key) {
  const g = rayGeometry(o);
  const tex = paint(o.size[0], o.size[1], (u, v, out) => { if (u < 0.5) o.paintTop(u / 0.5, v, out); else o.paintBot((u - 0.5) / 0.5, v, out); }, { key: 'ray-' + key });
  const nrm = o.height ? normalPaint(o.size[0] / 2, o.size[1] / 2, (u, v) => o.height(u < 0.5 ? u / 0.5 : (u - 0.5) / 0.5, v, u < 0.5), 2, { key: 'ray-' + key + '-n' }) : null;
  const U = { uRay: { value: new THREE.Vector4(0, 0.2, 0, 0) }, uRay2: { value: new THREE.Vector4(1, 0, 1, 0) } };
  const mat = creatureMaterial({ map: tex.map, roughnessMap: tex.rough, normalMap: nrm, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.85 }, K, { key, extra: sh => {
    sh.uniforms.uRay = U.uRay; sh.uniforms.uRay2 = U.uRay2;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + RAY_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + RAY_V);
  } });
  const mesh = new THREE.Mesh(g, mat); mesh.name = key;
  mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), o.S * 1.6 + (o.tail ? o.tail.len : 0));
  return { mesh, U };
}

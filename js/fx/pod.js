// Default "see yourself" avatar (engine v3): a small glass-topped ride pod with the rider inside.
// Shown in the "Behind me" view when a world has no avatar() of its own. Original geometry made here, no files.
// 4 draw calls, about 3k triangles. Origin = the rider's eyes, -Z = ride direction, +Y = up.
import * as THREE from 'three';
import { softMat } from '../decor.js?v=5.0';   // same ?v= as js/app.js, or decor.js would load twice

function merge(list) {   // join simple geometries (position + normal) into one draw call
  let n = 0; const parts = list.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  parts.forEach(q => { pos.set(q.attributes.position.array, o); nor.set(q.attributes.normal.array, o); o += q.attributes.position.count * 3; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);

export function buildPod(accent = '#ff2d8a', scale = 1) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); root.scale.setScalar(scale);
  const hull = new THREE.Mesh(merge([ball(1, 0, -0.56, 0.02, 0.42, 0.17, 0.66, 32, 18), ball(1, 0, -0.5, 0.5, 0.05, 0.16, 0.2, 10, 8)]), softMat('#f4f6fa', { gloss: 0.55, shine: 40, rim: '#ffffff', rimAmt: 0.35 }));
  const trim = new THREE.Mesh(merge([new THREE.TorusGeometry(1, 0.03, 8, 56).rotateX(Math.PI / 2).scale(0.43, 1, 0.67).translate(0, -0.55, 0.02),
    ball(0.045, -0.2, -0.53, 0.61), ball(0.045, 0.2, -0.53, 0.61), ball(0.04, 0, -0.55, -0.65)]), softMat(accent, { gloss: 0.4, rimAmt: 0.5, emis: 0.55 }));
  const rider = new THREE.Mesh(merge([ball(0.105, 0, -0.01, 0), ball(1, 0, -0.3, 0.03, 0.15, 0.2, 0.12), ball(1, 0, -0.34, 0.2, 0.2, 0.26, 0.05, 12, 10)]), softMat('#2b3a55', { gloss: 0.25, rimAmt: 0.45, rim: '#9fc0ff' }));
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.3, 0.64, 0.42).translate(0, -0.5, 0.02), softMat('#bfe6ff', { opacity: 0.2, gloss: 0.9, shine: 60, rim: '#ffffff', rimAmt: 0.7 }));
  canopy.renderOrder = 2;
  body.add(hull, trim, rider, canopy);
  return { obj: root, update(dt, t) { body.position.y = Math.sin(t * 1.3) * 0.012; body.rotation.z = Math.sin(t * 0.9) * 0.02; } };
}

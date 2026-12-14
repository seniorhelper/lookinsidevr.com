// The rider's weather-research glider, seen in "Behind me" view. An original design (no real aircraft, no agency
// markings): a slim white sailplane with a long high-aspect wing, winglets, a T-tail, a nose sensor boom and a
// belly instrument pod, teal and orange stripes. The rider sits under a clear canopy.
// 3 draw calls: airframe + rider (merged, vertex colours), canopy glass, steady wingtip lights. About 7k triangles.
// Origin = the rider's eyes, -Z = ride direction, +Y = up.
import * as THREE from 'three';
import { merge, tint } from './tex.js';

const WHITE = 0xf4f5f2, TEAL = 0x10a5a0, ORANGE = 0xff7a1e, DARK = 0x2a2f38, GREY = 0x9aa3ad;

function fuselage() {
  // lathe profile: radius along the body (z from nose to tail)
  const prof = [[0, -2.5], [0.16, -2.42], [0.3, -2.2], [0.42, -1.8], [0.48, -1.2], [0.47, -0.4], [0.42, 0.4], [0.3, 1.3], [0.2, 2.3], [0.14, 3.4], [0.11, 4.2], [0.06, 4.45], [0, 4.5]];
  const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 28); g.rotateX(Math.PI / 2);
  // vertices: lathe axis was y, now z (nose at -z). Flatten slightly, sit below the eyes.
  const p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x, y * 0.9 - 0.5, z);
    // livery: teal stripe along the sides, orange band near the tail, dark anti-glare panel in front of the canopy
    const side = Math.abs(y) < 0.07 && Math.abs(x) > 0.1, top = y > 0.25 && z < -1.0 && z > -2.1;
    const col = new THREE.Color(top ? DARK : side ? TEAL : z > 3.2 && z < 3.6 ? ORANGE : WHITE); c.push(col.r, col.g, col.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function wing(span, root, tip, z0, y0, sgn, dihedral, colTip) {
  const g = new THREE.BoxGeometry(span, 0.09, 1, 18, 1, 4); g.translate(span / 2, 0, 0);
  const p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), f = x / span, ch = root + (tip - root) * f, zz = p.getZ(i);
    const th = (1 - f * 0.6) * (zz < 0 ? 1 : 0.55);                                         // thicker toward the leading edge
    p.setXYZ(i, x * sgn, p.getY(i) * th + x * dihedral + y0, z0 + zz * ch + f * 0.28 - ch * 0.15);
    const col = new THREE.Color(f > 0.88 ? colTip : WHITE); c.push(col.r, col.g, col.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
export function buildAvatar(env) {
  const parts = [];
  parts.push(fuselage());
  // main wing (shoulder mounted behind the cockpit) with upturned winglets
  for (const s of [-1, 1]) {
    parts.push(wing(3.9, 0.95, 0.36, 0.55, -0.28, s, 0.05, ORANGE));
    const wl = new THREE.BoxGeometry(0.05, 0.42, 0.34); wl.translate(s * 3.92, -0.28 + 3.9 * 0.05 + 0.2, 0.55 + 0.28 + 0.02); parts.push(tint(wl, ORANGE));
  }
  // T-tail: fin and stabilizer
  const fin = new THREE.BoxGeometry(0.06, 1.05, 0.7, 1, 4, 1); { const p = fin.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.525; p.setZ(i, p.getZ(i) * (1 - y * 0.35) + y * 0.32); } }
  fin.translate(0, -0.55 + 0.53, 4.05); parts.push(tint(fin, WHITE));
  const stripe = new THREE.BoxGeometry(0.065, 0.16, 0.5); stripe.translate(0, 0.25, 4.3); parts.push(tint(stripe, TEAL));
  for (const s of [-1, 1]) parts.push(wing(1.05, 0.42, 0.26, 4.25, 0.48, s, 0.0, TEAL));
  // nose sensor boom with a small vane ring, and a belly instrument pod
  const boom = new THREE.CylinderGeometry(0.018, 0.026, 0.9, 8); boom.rotateX(Math.PI / 2); boom.translate(0, -0.5, -2.9); parts.push(tint(boom, GREY));
  const ring = new THREE.TorusGeometry(0.05, 0.012, 6, 14); ring.translate(0, -0.5, -3.2); parts.push(tint(ring, ORANGE));
  const pod = new THREE.CapsuleGeometry(0.13, 0.7, 6, 12); pod.rotateX(Math.PI / 2); pod.translate(0, -1.0, 0.2); parts.push(tint(pod, WHITE));
  const podFin = new THREE.BoxGeometry(0.03, 0.18, 0.3); podFin.translate(0, -0.86, 0.25); parts.push(tint(podFin, GREY));
  // the rider: helmet with a visor, shoulders, seat back
  const helmet = new THREE.SphereGeometry(0.16, 20, 14); helmet.translate(0, 0.02, 0.1); parts.push(tint(helmet, 0xeef3f6));
  const visor = new THREE.SphereGeometry(0.163, 20, 8, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.4, Math.PI * 0.22); visor.translate(0, 0.02, 0.1); parts.push(tint(visor, 0x1b3d52));
  const torso = new THREE.CapsuleGeometry(0.2, 0.25, 6, 14); torso.scale(1.2, 1, 0.8); torso.translate(0, -0.38, 0.18); parts.push(tint(torso, 0x2a6f9a));
  const seat = new THREE.BoxGeometry(0.5, 0.6, 0.1); seat.translate(0, -0.35, 0.42); parts.push(tint(seat, DARK));
  const body = merge(parts);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, envMap: env, envMapIntensity: 1.0 });
  const frame = new THREE.Mesh(body, mat); frame.name = 'glider';
  // canopy: a long clear bubble over the rider
  const cg = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5); cg.scale(0.43, 0.42, 1.15); cg.translate(0, -0.2, -0.35);
  const glass = new THREE.Mesh(cg, new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, clearcoatRoughness: 0.03,
    envMap: env, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide }));
  glass.renderOrder = 2; glass.name = 'canopy';
  // steady wingtip lights (red left, green right, white tail): soft glow spheres, very slow gentle breathing
  const lg = [];
  const tipY = -0.28 + 3.9 * 0.05;
  [[-3.95, tipY, 0.62, 0xff3a2a], [3.95, tipY, 0.62, 0x2aff6a], [0, 0.98, 4.4, 0xffffff]].forEach(([x, y, z, c]) => { const s = new THREE.SphereGeometry(0.05, 10, 8); s.translate(x, y, z); lg.push(tint(s, c)); });
  const lightGeo = merge(lg);
  const uT = { value: 0 };
  const lights = new THREE.Mesh(lightGeo, new THREE.ShaderMaterial({ uniforms: { uT },
    vertexShader: 'attribute vec3 color; varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'.replace('attribute vec3 color; ', ''),
    vertexColors: true,
    fragmentShader: `uniform float uT; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * (2.2 + 0.4 * sin(uT * 0.8)), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  lights.name = 'nav-lights';
  const g = new THREE.Group(); g.name = 'research-glider'; g.add(frame, glass, lights);
  const tris = (body.index.count + cg.index.count + lightGeo.index.count) / 3;
  return { obj: g, tris, update(dt, t, speed, pitch) {
    uT.value = t;
    g.position.y = Math.sin(t * 0.6) * 0.04;
    g.rotation.set((pitch || 0) * 0.9 + Math.sin(t * 0.37) * 0.01, 0, Math.sin(t * 0.45) * 0.025);
  } };
}

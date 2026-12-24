// Small things to find: a tooth, droppings, golden ginkgo leaves, and the dragonfly that leads the way.
import * as THREE from 'three';
import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
import { groundH, routeAt, routeDense } from './path.js';
import { Bag, frond, rng, cl, ss, V, TAU } from './grow.js';
const nse = (x, y, z) => Math.sin(x * 5.1 + 1.3 * Math.sin(y * 4.3 + z)) * Math.sin(y * 6.2 + 1.1 * Math.sin(z * 5.7)) * Math.sin(z * 4.7 + x * 2.1);
// a lathe-like surface from a function (a 0..2pi, t 0..1) -> [x, y, z, r, g, b]
function skin(bag, na, nt, f) { const b0 = bag.nv, P = []; bag.room((na + 1) * (nt + 1), na * nt * 6); const at = (a, t) => f(a, t), e = 0.01; for (let j = 0; j <= nt; j++) for (let i = 0; i <= na; i++) { const a = i / na * TAU, t = cl(j / nt, 0.002, 0.998), p = at(a, t), pa = at(a + e, t), pt = at(a, Math.min(0.999, t + e)), pb = at(a, Math.max(0.001, t - e)), u = V(pa[0] - p[0], pa[1] - p[1], pa[2] - p[2]), v = V(pt[0] - pb[0], pt[1] - pb[1], pt[2] - pb[2]), n = u.cross(v).normalize(); bag.vert(p[0], p[1], p[2], n.x, n.y, n.z, i / na * 0.5, t * 0.5, p[3], p[4], p[5], 0); P.push(p); } for (let j = 0; j < nt; j++) for (let i = 0; i < na; i++) { const a = b0 + j * (na + 1) + i, b = a + na + 1; bag.tri(a, a + 1, b); bag.tri(b, a + 1, b + 1); } }
export function buildProps(C, leafBag) {
  const bag = new Bag(), targets = [], R = rng(99), T = (id, x, y, z, radius, range) => targets.push({ id, obj: new THREE.Vector3(x, y, z), radius, range });
  // a shed tooth lying on the path edge at the hunter stop: curved, flattened, ivory at the tip and stained at the root
  { const x = 60.6, z = 75.1, y = groundH(x, z) + 0.03; skin(bag, 14, 20, (a, t) => { const L = 0.13, w = 0.021 * Math.pow(1 - t, 0.62) + 0.0015, bend = t * t * 0.045, ed = 1 + 0.05 * Math.sin(t * 90) * Math.pow(Math.abs(Math.cos(a)), 8), k = ss(0.18, 0.4, t), s = (0.86 + 0.14 * nse(a, t * 9, 1)); return [x + t * L, y + Math.sin(a) * w * 0.62, z + Math.cos(a) * w * 1.25 * ed + bend, (0.55 + 1.0 * k) * s, (0.4 + 0.98 * k) * s, (0.28 + 0.78 * k) * s]; }); T('tooth', x, y, z, 0.3, 11); }
  // droppings of a big plant eater: a soft heap of flattened lumps
  { const cx = 66.4, cz = 6.1, y0 = groundH(cx, cz); for (const [dx, dy, dz, r, h] of [[0, 0.05, 0, 0.19, 0.11], [0.2, 0.04, 0.08, 0.15, 0.09], [-0.15, 0.04, 0.13, 0.15, 0.09], [0.03, 0.03, -0.2, 0.16, 0.08], [0.05, 0.15, 0.03, 0.14, 0.09], [0.34, 0.02, -0.12, 0.10, 0.06], [-0.02, 0.23, 0.02, 0.08, 0.06]]) skin(bag, 18, 11, (a, t) => { const p = t * Math.PI, b = 1 + 0.16 * nse(dx * 9 + Math.cos(a) * 1.4, Math.cos(p) * 1.8, Math.sin(a) * 1.4 + dz * 7) + 0.05 * nse(Math.cos(a) * 5, t * 14, Math.sin(a) * 5), s = 0.75 + 0.35 * nse(a * 2, t * 12, dx * 9) - 0.25 * t; return [cx + dx + Math.sin(p) * Math.cos(-a) * r * b, y0 + dy - Math.cos(Math.PI - p) * h * b * -1 + 0.01, cz + dz + Math.sin(p) * Math.sin(-a) * r * b, 0.62 * s, 0.50 * s, 0.30 * s]; }); T('poop', cx, y0 + 0.12, cz, 0.45, 12); }
  // golden leaves under the ginkgoes and drifting along the path
  const leaf = (x, z, s, y = null, up = 0) => { const yaw = R() * TAU, g = 0.8 + 0.4 * R(); frond(leafBag(x, z), { rect: C.gleaf, p: [x, (y ?? groundH(x, z)) + 0.018 + 0.012 * R(), z], yaw, pitch: 0.12 + up + 0.25 * R(), bend: 0.5 * R(), len: s, nu: 2, nv: 2, cup: 0.35 * (R() - 0.3), col: [g * (0.9 + 0.2 * R()), g, g], sway: 0, dark: 0.9 }); };
  for (const [gx, gz, n, r] of [[30, -18.5, 70, 6], [113, 11, 80, 7], [40, 65, 90, 7], [33, -9, 26, 5], [45, 2, 22, 4]]) for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * r, x = gx + Math.cos(a) * q, z = gz + Math.sin(a) * q; leaf(x, z, 0.075 + 0.045 * R()); }
  { const x = 40.9, z = -2.9, y = groundH(x, z) + 0.05; for (let i = 0; i < 5; i++) leaf(x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.13, y + i * 0.012, 0.1); T('ginkgo', x, y, z, 0.4, 11); }
  // the freshest three-toed print of the trackway (path of prints: see anchors TRACKWAY)
  T('print', -4.3, groundH(-4.3, 38.8), 38.8, 0.6, 12);
  return { bag, targets };
}
// the guide: a dragonfly that flies ahead of the rider, hangs still, then darts on
export async function buildSkimmer(ctx, url) {
  const g = await new GLTFLoader().loadAsync(url), root = new THREE.Group(), o = g.scene, box = new THREE.Box3().setFromObject(o), sz = box.getSize(V()), k = 0.13 / Math.max(sz.x, sz.z), c = box.getCenter(V()); o.scale.multiplyScalar(k); o.position.sub(c.multiplyScalar(k)); root.add(o); root.name = 'dragonfly';
  o.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false; m.material.envMapIntensity = 0.9; if (/wing/i.test(m.material.name)) { m.material.transparent = true; m.material.depthWrite = false; m.material.opacity = 0.55; m.renderOrder = 7; } });
  const mix = new THREE.AnimationMixer(o); if (g.animations[0]) mix.clipAction(g.animations[0]).play(); ctx.scene.add(root);
  const n = routeDense.length, p = V(), q = V(), look = V(), st = { s: 0, from: V(), to: V(), t: 1, wait: 2, ready: false };
  const goal = (cw, out) => { let bi = 0, b = 1e9; for (let i = 0; i < n; i += 2) { const d = (routeDense[i][0] - cw.x) ** 2 + (routeDense[i][1] - cw.y) ** 2 + (routeDense[i][2] - cw.z) ** 2; if (d < b) { b = d; bi = i; } } const side = ++st.s % 2 ? 1 : -1, w = 7 + (st.s * 3 % 4), a = routeDense[(bi + w) % n], e = routeDense[(bi + w + 1) % n], dx = e[0] - a[0], dz = e[2] - a[2], l = Math.hypot(dx, dz) || 1, off = side * (1.15 + 0.5 * (st.s * 0.37 % 1)); out.set(a[0] - dz / l * off, a[1] - 0.15 + 0.5 * (st.s * 0.61 % 1), a[2] + dx / l * off); return out; };
  return { root, update(dt, t, cw) { mix.update(dt); if (!st.ready) { goal(cw, st.from); st.to.copy(st.from); st.ready = true; root.position.copy(st.from); }
    if (st.t >= 1) { st.wait -= dt; if (st.wait <= 0 && root.position.distanceTo(cw) > 0) { st.from.copy(root.position); goal(cw, st.to); st.t = 0; st.wait = 1.8 + 1.4 * (st.s * 0.73 % 1); } } else st.t = Math.min(1, st.t + dt / Math.max(0.9, st.from.distanceTo(st.to) / 3.2));
    const e = st.t * st.t * (3 - 2 * st.t); p.lerpVectors(st.from, st.to, e); p.y += Math.sin(e * Math.PI) * 0.25 + Math.sin(t * 1.7) * 0.035; p.x += Math.sin(t * 1.1) * 0.05; p.z += Math.cos(t * 0.9) * 0.05; q.copy(p).sub(cw); q.y *= 0.5; const d = q.length(); if (d < 2) p.addScaledVector(q, (2 - d) / Math.max(d, 0.1)); root.position.lerp(p, 1 - Math.exp(-dt * 6));
    look.subVectors(st.to, st.from); if (look.lengthSq() > 0.05) { const y = Math.atan2(look.x, look.z); let a = y - root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); root.rotation.y += a * (1 - Math.exp(-dt * 4)); } } };
}

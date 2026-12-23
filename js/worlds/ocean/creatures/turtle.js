// Green sea turtle (Chelonia mydas), about 1 m shell length. One skinned mesh (shell, plastron, head, neck, four
// flippers, tail; eyes painted in) with a 9-bone rig: root, neck, head, two bones per front flipper, one per rear flipper.
//   cleaning stop: hovers with its flippers relaxed while two bluestreak cleaner wrasse pick over its shell and neck;
//                  it slowly turns its head to look at the rider once per visit.
//   ascent stop:   a second turtle rises to the surface for a breath (silhouetted against the light) and glides back down.
// Shell art: smooth scutes (5 down the middle, 4 pairs at the sides, small ones round the rim) with the radiating
// amber-and-brown streaks green turtles have; flippers and head have dark scales edged in cream.
import * as THREE from 'three';
import { paint, normalPaint, creatureMaterial, skinned, ss, lerp, gs, vnoise, fbm, srgb, mix3, TAU, cl, rng } from './lib.js';

export const SHELL = 1.0;   // metres, shell length of the model
const C = srgb;
// shell outline in plan: half width at z (front +0.5 .. rear -0.5), heart shaped
const halfW = z => { const t = (z + 0.5); return 0.43 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.02)), 0.55) * (0.82 + 0.18 * ss(0, 0.6, t)); };

/* ---------- textures (one 1024 x 512 atlas): left half = shell from above, right half = skin scales, cream plastron, eye ---------- */
const SCUTES = (() => { const c = []; for (const z of [0.33, 0.165, 0, -0.165, -0.33]) c.push([0, z]); for (const z of [0.25, 0.08, -0.09, -0.26]) { const x = 0.2 * (z < -0.2 ? 0.85 : 1); c.push([x, z], [-x, z]); } return c; })();
function shellPaint(x, z, o) {   // x, z in shell units
  const w = halfW(z) || 0.001, rr = Math.abs(x) / w;
  let best = 9, sec = 9, bi = 0; for (let i = 0; i < SCUTES.length; i++) { const dx = x - SCUTES[i][0], dz = (z - SCUTES[i][1]) * 1.15, d = Math.hypot(dx, dz); if (d < best) { sec = best; best = d; bi = i; } else if (d < sec) sec = d; }
  let seam = 1 - ss(0.003, 0.008, sec - best), cx = SCUTES[bi][0], cz = SCUTES[bi][1];
  const rim = ss(0.8, 0.84, rr);   // marginal scutes round the edge
  if (rim > 0.5) { const ang = Math.atan2(z, x), k = ang / TAU * 26, f = k - Math.floor(k); seam = Math.max(1 - ss(0.03, 0.07, Math.min(f, 1 - f)), 1 - ss(0.005, 0.015, Math.abs(rr - 0.82))); cx = x * 0.9; cz = z * 0.9; }
  const ang = Math.atan2(z - cz, x - cx), dr = Math.hypot(x - cx, z - cz);
  const streak = fbm(Math.cos(ang) * 3.2 + bi * 3.1 + x * 6, Math.sin(ang) * 3.2 + dr * 7 + z * 6, 4), blot = fbm(x * 9, z * 9, 3);
  mix3(C(0x3a2a14), C(0xa77a3a), ss(0.35, 0.75, streak) * (0.45 + 0.55 * ss(0.0, 0.12, dr)), o);
  mix3(o, C(0x231a0e), ss(0.55, 0.75, blot) * 0.6, o);
  mix3(o, C(0x6b6a3e), 0.18, o);                                   // a little olive algae film
  mix3(o, C(0x8f7a52), seam * 0.6, o);
  o[4] = 0.42 + seam * 0.2 + ss(0.6, 0.8, blot) * 0.15;
  return seam;
}
let ATLAS = null;
function turtleAtlas() {
  if (ATLAS) return ATLAS;
  const scales = (x, y) => {   // skin: dark scales, cream edges (Voronoi over a jittered grid)
    const gx = x * 46, gy = y * 23, ix = Math.floor(gx), iy = Math.floor(gy); let b = 9, s2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const h = Math.sin((ix + i) * 91.7 + (iy + j) * 47.3) * 9341.7, jx = h - Math.floor(h), h2 = Math.sin((ix + i) * 13.1 + (iy + j) * 71.9) * 5231.3, jy = h2 - Math.floor(h2);
      const d = Math.hypot(gx - (ix + i + 0.15 + jx * 0.7), gy - (iy + j + 0.15 + jy * 0.7)); if (d < b) { s2 = b; b = d; } else if (d < s2) s2 = d; }
    return s2 - b;   // distance to the cell edge
  };
  const tex = paint(1024, 512, (u, v, o) => {
    if (u < 0.5) { const x = (u / 0.5 - 0.5) * 0.9, z = v - 0.5; shellPaint(x, z, o); return; }
    const su = (u - 0.5) / 0.5;
    if (v < 0.12) {   // plastron: pale cream-yellow with faint seams; corner: the eye
      if (su < 0.06 && v < 0.06) { o[0] = 0.006; o[1] = 0.005; o[2] = 0.004; o[4] = 0.04; return; }
      mix3(C(0xe8dcb0), C(0xd8c890), fbm(su * 20, v * 40, 3), o); o[4] = 0.55; return; }
    const e = scales(su, v), edge = 1 - ss(0.04, 0.16, e);
    mix3(C(0x3b2a19), C(0x4e3a22), fbm(su * 30, v * 30, 2), o); mix3(o, C(0xe0d2a8), edge, o); o[4] = 0.5 + edge * 0.1;
  }, { key: 'turtle' });
  const nrm = normalPaint(1024, 512, (u, v) => {
    if (u < 0.5) { const x = (u / 0.5 - 0.5) * 0.9, z = v - 0.5, o = [0, 0, 0, 1, 0]; const seam = shellPaint(x, z, o); return -seam * 0.8 + fbm(x * 30, z * 30, 2) * 0.25; }
    if (v < 0.12) return 0; const su = (u - 0.5) / 0.5; return ss(0.0, 0.2, scales(su, v)) * 0.7;
  }, 3, { key: 'turtle-n' });
  ATLAS = { map: tex.map, rough: tex.rough, normal: nrm }; return ATLAS;
}

/* ---------- geometry ---------- */
// bones: 0 root, 1 neck, 2 head, 3 FL shoulder, 4 FL wrist, 5 FR shoulder, 6 FR wrist, 7 RL, 8 RR, 9 tail
const BONES = [
  { name: 'root', parent: -1, pos: [0, 0, 0] }, { name: 'neck', parent: 0, pos: [0, -0.01, 0.43] }, { name: 'head', parent: 1, pos: [0, 0.01, 0.12] },
  { name: 'flS', parent: 0, pos: [0.2, -0.03, 0.27] }, { name: 'flW', parent: 3, pos: [0.22, -0.01, -0.06] },
  { name: 'frS', parent: 0, pos: [-0.2, -0.03, 0.27] }, { name: 'frW', parent: 5, pos: [-0.22, -0.01, -0.06] },
  { name: 'rl', parent: 0, pos: [0.17, -0.04, -0.34] }, { name: 'rr', parent: 0, pos: [-0.17, -0.04, -0.34] }, { name: 'tail', parent: 0, pos: [0, -0.03, -0.45] }
];
function buildGeometry() {
  const pos = [], uv = [], bi = [], bw = [], idx = [];
  const add = (x, y, z, u, v, b0, w0 = 1, b1 = 0) => { pos.push(x, y, z); uv.push(u, v); bi.push(b0, b1); bw.push(w0, 1 - w0); return pos.length / 3 - 1; };
  const gridIdx = (s, nx, ny, wrap) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = s + j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } };
  // shell: top dome + flat-ish plastron, sampled on a (radius, angle) grid over the heart-shaped outline
  const NR = 16, NA = 48;
  for (const top of [1, 0]) {
    const s = pos.length / 3;
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
      const r = j / NR, a = i / NA * TAU, cz = Math.cos(a) * 0.5 * r, w = halfW(cz), x = Math.sin(a) * w * r * (top ? 1 : -1) * (1 / 1), z = cz;
      const dome = Math.pow(Math.max(0, 1 - r * r), 0.55), keel = 0.012 * gs(x, 0, 0.05) * (1 - r);
      const y = top ? 0.2 * dome + keel - 0.01 * ss(0.9, 1, r) - 0.02 * ss(0, 0.5, -z) * dome : -0.07 * Math.pow(Math.max(0, 1 - r * r), 0.4) + 0.0;
      const xx = top ? x : -x;   // keep the winding the same way round for both faces
      if (top) add(x, y, z, ( x / 0.9 + 0.5) * 0.5, z + 0.5, 0); else add(x, y, z, 0.55 + 0.4 * (x / 0.9 + 0.5), 0.01 + 0.1 * (z + 0.5), 0);
    }
    gridIdx(s, NA, NR);
  }
  // a limb or head made as a lofted tube: path(s) -> centre, size(s) -> [half chord, half thickness], frame axes
  const lofted = (n, m, centre, size, side, upv, b0, b1, split, uvx, uvy) => {
    const s0 = pos.length / 3;
    for (let j = 0; j <= n; j++) { const t = j / n, c = centre(t), [hw, ht] = size(t), sd = side(t), up = upv(t);
      const w = ss(split - 0.15, split + 0.15, t);
      for (let i = 0; i <= m; i++) { const a = i / m * TAU, ca = Math.cos(a), sa = Math.sin(a);
        add(c[0] + sd[0] * ca * hw + up[0] * sa * ht, c[1] + sd[1] * ca * hw + up[1] * sa * ht, c[2] + sd[2] * ca * hw + up[2] * sa * ht, uvx(t, i / m), uvy(t, i / m), b1 >= 0 ? b1 : b0, b1 >= 0 ? w : 1, b0); } }
    gridIdx(s0, m, n);
  };
  const skinU = (a, b) => (t, q) => 0.5 + 0.5 * (a + (b - a) * q), skinV = (a, b) => (t) => a + (b - a) * t;
  // neck + head (head: rounded, blunt snout, a slightly hooked beak)
  lofted(14, 16, t => [0, -0.015 + 0.02 * t + 0.01 * gs(t, 0.75, 0.2), 0.36 + t * 0.33], t => { const neck = 0.075 + 0.01 * t, head = 0.085 * Math.pow(Math.sin(Math.PI * Math.min(1, (t - 0.25) / 0.78)), 0.5); const r = t < 0.3 ? neck : Math.max(0.012, head); return [r * (t > 0.3 ? 1.0 : 1.1), r * (t > 0.3 ? 0.82 : 0.75)]; },
    () => [1, 0, 0], () => [0, 1, 0], 1, 2, 0.32, skinU(0.1, 0.4), skinV(0.15, 0.5));
  // eyes (painted black, glossy), set into the sides of the head
  for (const sd of [1, -1]) { const ec = [sd * 0.072, 0.028, 0.6], s0 = pos.length / 3, n = 8, m = 10;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const th = j / n * Math.PI, ph = i / m * TAU, r = 0.019; add(ec[0] + sd * Math.abs(Math.sin(th) * Math.cos(ph)) * r * 0.7, ec[1] + Math.cos(th) * r, ec[2] + Math.sin(th) * Math.sin(ph) * r, 0.51, 0.01, 2); }
    gridIdx(s0, m, n); }
  // flippers: front ones long and wing-like with a trailing curve, rear ones short paddles
  for (const sd of [1, -1]) {
    const fb = sd > 0 ? 3 : 5;
    lofted(16, 10, t => [sd * (0.17 + t * 0.52), -0.03 - 0.03 * t, 0.29 - t * 0.17 - 0.12 * t * t], t => [0.03 + 0.09 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) * (1 - 0.35 * t), 0.022 * (1 - 0.6 * t) + 0.004],
      t => [0.2 * sd * 0, 0, 1], () => [0, 1, 0], fb, fb + 1, 0.42, skinU(0.45, 0.95), skinV(0.5, 1));
    lofted(8, 8, t => [sd * (0.15 + t * 0.2), -0.04, -0.33 - t * 0.08], t => [0.025 + 0.06 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.016], () => [0, 0, 1], () => [0, 1, 0], sd > 0 ? 7 : 8, -1, 0.5, skinU(0.45, 0.7), skinV(0.15, 0.3));
  }
  lofted(5, 6, t => [0, -0.03, -0.42 - t * 0.12], t => [0.03 * (1 - t) + 0.003, 0.02 * (1 - t) + 0.003], () => [1, 0, 0], () => [0, 1, 0], 9, -1, 0.5, skinU(0.4, 0.5), skinV(0.1, 0.15));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return { g, bi, bw };
}

export function makeTurtle(K, name) {
  const A = turtleAtlas(), { g, bi, bw } = buildGeometry();
  const mat = creatureMaterial({ map: A.map, roughnessMap: A.rough, normalMap: A.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.9 }, K, { key: 'turtle' });
  let k = 0; const rig = skinned(g, BONES, () => { const r = [bi[k * 2], bw[k * 2], bi[k * 2 + 1], bw[k * 2 + 1]]; k++; return r; }, mat);
  rig.mesh.name = name;
  const B = rig.byName, T = { obj: new THREE.Group(), mesh: rig.mesh, B, t: Math.random() * 10, look: 0, lookYaw: 0, lookPitch: 0, stroke: 0, ph: 0 };
  T.obj.add(rig.mesh);
  // pose: stroke 0 = relaxed hover (slow sculling), 1 = powered swimming (big wing-like downstroke and recovery)
  T.pose = (dt) => {
    T.t += dt; const s = T.stroke, f = lerp(0.35, 0.55, s); T.ph += dt * TAU * f;
    const p = T.ph, down = Math.sin(p), sweep = Math.cos(p);
    const amp = lerp(0.12, 0.75, s), swp = lerp(0.1, 0.45, s);
    B.flS.rotation.set(0, -sweep * swp * 0.6 - 0.1, -down * amp - 0.05); B.frS.rotation.set(0, sweep * swp * 0.6 + 0.1, down * amp + 0.05);
    B.flW.rotation.set(0, -0.15 * s, -down * amp * 0.45 + 0.05); B.frW.rotation.set(0, 0.15 * s, down * amp * 0.45 - 0.05);
    // pitching the leading edge (feathering) during the stroke
    B.flS.rotation.x = sweep * 0.25 * s; B.frS.rotation.x = sweep * 0.25 * s;
    const rr = Math.sin(p * 0.5 + 1) * lerp(0.15, 0.3, s); B.rl.rotation.set(0, 0.2 + rr * 0.6, rr); B.rr.rotation.set(0, -0.2 - rr * 0.6, -rr);
    B.tail.rotation.set(0, Math.sin(T.t * 0.7) * 0.1, 0);
    B.neck.rotation.set(-T.lookPitch * 0.5 + Math.sin(T.t * 0.4) * 0.03, T.lookYaw * 0.55, 0); B.head.rotation.set(-T.lookPitch * 0.5, T.lookYaw * 0.45, 0);
  };
  return T;
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();

export async function build(K) {
  const S_ = { n: false, nA: false };   // "rider just arrived" flags
  const group = new THREE.Group(); group.name = 'turtles';
  const st = K.stop('cleaning'), sa = K.stop('ascent');
  // ---------- cleaning station turtle
  const T1 = makeTurtle(K, 'turtle-cleaning'); group.add(T1.obj);
  const c0 = st.pos.clone(); c0.y = Math.max(c0.y, K.floor(c0.x, c0.z, 'cleaning') + 0.75);
  const face = Math.atan2(-st.fwd.x, -st.fwd.z) + 0.9;   // side-on to the rider, head a little toward them
  T1.obj.position.copy(c0); T1.obj.rotation.set(-0.06, face, 0.04);
  T1.stroke = 0;
  // cleaner wrasse: loaded on their own so a problem there never costs us the turtle
  let wr = null; try { const m = await import('./wrasse.js'); wr = m.cleaners(K, T1, group); } catch (e) { console.warn('[ocean creatures] wrasse could not be built:', e && e.message); }
  let looked = 0, lookT = 0, away = true;
  // ---------- ascent turtle: up for a breath and back down, in a slow loop ahead of the safety stop
  const T2 = makeTurtle(K, 'turtle-ascent'); group.add(T2.obj); T2.stroke = 0.6;
  const surf = (K.W && K.W.surfaceY != null ? K.W.surfaceY : 0);
  const aC = sa.pos.clone().addScaledVector(sa.fwd, 1.0); const aBottom = Math.min(sa.pos.y - 1.5, surf - 6);
  let at = 0; const ap = new THREE.Vector3(), aprev = new THREE.Vector3(), afw = new THREE.Vector3();
  function ascentPos(t, out) {   // a 40 s cycle: rise in a slow spiral, breathe 5 s at the surface, glide back down
    const k = (t % 40) / 40; let y, r = 2.4, ang = t * 0.11;
    if (k < 0.42) y = lerp(aBottom, surf - 0.35, ss(0, 0.42, k)); else if (k < 0.55) y = surf - 0.35; else y = lerp(surf - 0.35, aBottom, ss(0.55, 1, k));
    out.set(aC.x + Math.cos(ang) * r, y, aC.z + Math.sin(ang) * r); return k;
  }
  ascentPos(0, ap);
  const tg1 = new THREE.Object3D(), tg2 = new THREE.Object3D(); T1.obj.add(tg1); T2.obj.add(tg2); tg1.position.set(0, 0.12, 0); tg2.position.set(0, 0.12, 0);
  const cullC = { obj: T1.obj, test: () => K.near(c0, 75) }, cullA = { obj: T2.obj, test: () => K.near(aC, 80) };
  const _look = new THREE.Vector3();
  return {
    group, cullables: [cullC, cullA],
    actors: { turtle: T1.obj, turtleAscent: T2.obj },
    targets: [{ id: 'turtle', label: 'Green sea turtle', obj: tg1, radius: 0.7, range: 14 }, { id: 'turtle-ascent', label: 'Green sea turtle (going up to breathe)', obj: tg2, radius: 0.8, range: 22 }],
    update(dt, t) {
      if (T1.obj.visible) {
        // hover: tiny bob and drift, flippers relaxed
        T1.obj.position.set(c0.x + Math.sin(t * 0.13) * 0.05, c0.y + Math.sin(t * 0.31) * 0.04, c0.z + Math.cos(t * 0.11) * 0.05);
        T1.obj.rotation.z = 0.04 + Math.sin(t * 0.27) * 0.03;
        // look at the rider once per visit: ease the head round, hold, ease back
        const d = Math.sqrt(c0.distanceToSquared(K.rider));
        if (d > 14) { away = true; } else if (away && d < 7.5) { away = false; looked = 1; lookT = 0; }
        let want = 0, wantP = 0;
        if (looked) { lookT += dt; if (lookT > 7) looked = 0; else { const k = ss(0, 1.6, lookT) * (1 - ss(4.8, 6.8, lookT));
          _look.copy(K.rider); T1.obj.worldToLocal(_look); _look.z -= 0.6; want = cl(Math.atan2(_look.x, _look.z), -0.9, 0.9) * k; wantP = cl(-Math.atan2(_look.y, Math.hypot(_look.x, _look.z)), -0.4, 0.4) * k; } }
        T1.lookYaw += (want - T1.lookYaw) * Math.min(1, dt * 3); T1.lookPitch += (wantP - T1.lookPitch) * Math.min(1, dt * 3);
        T1.pose(dt); if (wr) wr.update(dt, t);
      }
      if (T2.obj.visible) {
        { const nr = K.near(sa.eye, 9); if (nr && !S_.nA) at = 4; S_.nA = nr; }   // rising as the rider arrives
        at += dt; aprev.copy(ap); const k = ascentPos(at, ap);
        afw.subVectors(ap, aprev); if (afw.lengthSq() > 1e-8) { afw.normalize(); }
        T2.stroke += ((k < 0.42 ? 0.85 : k < 0.55 ? 0.1 : 0.25) - T2.stroke) * Math.min(1, dt * 0.8);
        T2.obj.position.copy(ap);
        if (afw.lengthSq() > 0.5) { const yaw = Math.atan2(afw.x, afw.z), pitch = -Math.asin(cl(afw.y, -0.8, 0.8)) * 0.8; _e.set(pitch, yaw, 0, 'YXZ'); _q.setFromEuler(_e); T2.obj.quaternion.slerp(_q, Math.min(1, dt * 1.5)); }
        T2.lookPitch += ((k > 0.42 && k < 0.55 ? -0.35 : 0) - T2.lookPitch) * Math.min(1, dt * 2);   // nose up to breathe at the top
        T2.pose(dt);
      }
    }
  };
}

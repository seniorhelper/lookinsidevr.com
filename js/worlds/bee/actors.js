// Everyone in the colony. Every bee has its own patch: before a bee is put anywhere, the space it can ever take
// (a capsule, see bee.js) is reserved, so no two bees can touch. Bees on comb or board stand with their feet on it.
import * as THREE from 'three';
import { HIVE, HONEY, CORR_A } from './path.js';
import { beeGeometry, wingGeometry, beeMaterial, wingMaterial, Swarm, flyer, poseMatrix, CAP, QCAP, FOOT } from './bee.js';
import { wingTexture, rng } from './tex.js';
import { ADD_FOG } from './fx.js';

const H = HIVE;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LIP = 0.02;                                  // the cell rims: the soles of standing bees are here

// ---- reserved space on a surface, in the surface's own two axes (a, b)
function segDist(p, q) {   // p, q: [ax, ay, bx, by]
  const pt = (x, y, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / l)) : 0; return Math.hypot(x - s[0] - dx * t, y - s[1] - dy * t); };
  const cross = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (cross(p[0], p[1], p[2], p[3], q[0], q[1]) * cross(p[0], p[1], p[2], p[3], q[2], q[3]) < 0 && cross(q[0], q[1], q[2], q[3], p[0], p[1]) * cross(q[0], q[1], q[2], q[3], p[2], p[3]) < 0) return 0;
  return Math.min(pt(p[0], p[1], q), pt(p[2], p[3], q), pt(q[0], q[1], p), pt(q[2], q[3], p));
}
class Patch {
  constructor() { this.L = []; }
  // center (a, b), heading (ha, hb), capsule; grow = how far the bee may shuffle. Returns false if taken.
  take(a, b, ha, hb, cap = CAP, grow = 0, force = false) {
    const s = [a + ha * (cap.ahead + grow), b + hb * (cap.ahead + grow), a - ha * (cap.back + grow), b - hb * (cap.back + grow)], r = cap.r + grow * 0.5;
    if (!force && this.L.some(o => segDist(s, o.s) < r + o.r + 0.3)) return false;
    this.L.push({ s, r }); return true;
  }
}

export function buildActors(ctx, envIn, envOut, U, SUN, comb, meadow) {
  const R = rng(99);
  const crowdGeo = beeGeometry({}), heroGeo = beeGeometry({ hero: true }), flyGeo = beeGeometry({ fly: true, pollen: true }), guideGeo = beeGeometry({ hero: true, soft: true, pollen: true, fly: true }),
    standPollen = beeGeometry({ pollen: true }), queenGeo = beeGeometry({ hero: true, queen: true });
  const wTex = wingTexture(256), folded = wingGeometry(), raised = wingGeometry({ fly: true }), queenWings = wingGeometry({ queen: true });
  const matIn = beeMaterial({ uTime: U.uTime, envMap: envIn, sun: SUN, fuzz: 0.45 }), matOut = beeMaterial({ uTime: U.uTime, envMap: envOut, sun: SUN, fuzz: 0.5 });
  const wm = (env, flap) => wingMaterial({ uTime: U.uTime, envMap: env, sun: SUN, map: wTex, flap });
  const wingIn = wm(envIn, 0), wingOut = wm(envOut, 0), flapIn = wm(envIn, 0.16), flapOut = wm(envOut, 0.2);
  const group = new THREE.Group(); group.name = 'bees';
  const anchors = {}; const updaters = []; const swarms = [];
  const shadeGeo = contactShadeGeometry(), shadeMat = contactShadeMaterial();
  const newSwarm = (parts, max, name, parent) => { const s = new Swarm(parts, max, name); s.meshes[0].userData.cap = name === 'flying' ? { ahead: 4.6, back: 3.4, r: 7 } : name.startsWith('fan') ? { ahead: 4.6, back: 3.4, r: 7.4 } : CAP; (parent || group).add(s.group); swarms.push(s); return s; };

  // ---- comb dwellers
  const faces = comb.faces;                                // [{corr, x, s}]  0: A left, 1: A right, 2: B (x+), 3: B (x-)
  const patch = faces.map(() => new Patch());
  const halves = [[-35, -135], [-135, -235], [-235, -335]];
  const crowd = {};
  for (const corr of ['A', 'B']) for (let h = 0; h < 3; h++) {
    const g = new THREE.Group(); g.name = 'crowd' + corr + h; group.add(g);
    const sw = newSwarm([{ geo: crowdGeo, mat: matIn }, { geo: folded, mat: wingIn }, { geo: shadeGeo, mat: shadeMat }], 48, 'crowd' + corr + h, g);
    const star = newSwarm([{ geo: heroGeo, mat: matIn }, { geo: folded, mat: wingIn }, { geo: shadeGeo, mat: shadeMat }], 8, 'stars' + corr + h, g);
    const fan = newSwarm([{ geo: crowdGeo, mat: matIn }, { geo: raised, mat: flapIn }, { geo: shadeGeo, mat: shadeMat }], 6, 'fan' + corr + h, g);
    sw.meshes[2].renderOrder = star.meshes[2].renderOrder = fan.meshes[2].renderOrder = -1;
    crowd[corr + h] = { group: g, sw, star, fan };
  }
  const half = z => (z > -135 ? 0 : z > -235 ? 1 : 2);
  // a bee standing on face i at height y, distance z, heading th (0 = toward +z, PI/2 = straight up)
  function onWall(i, y, z, th, o = {}) {
    const f = faces[i], s = o.s || 0.96, ha = Math.sin(th), hb = Math.cos(th), shuffle = o.shuffle ? 1.0 : 0;
    if (!patch[i].take(y, z, ha, hb, o.cap || CAP, shuffle, o.force)) return null;
    const c = crowd[f.corr + half(z)], sw = o.fan ? c.fan : o.star ? c.star : c.sw;
    const it = { p: V(f.x + f.s * (LIP - FOOT * s), y, z), f: V(0, ha, hb), u: V(f.s, 0, 0), s, walk: shuffle ? 0.7 : (o.walk || 0), y0: y, z0: z, th, ph: R() * 100 };
    if (shuffle) it.fn = (b, t, dt, m) => { const a = b.th + Math.sin(t * 0.4 + b.ph) * 0.09, d = Math.sin(t * 0.55 + b.ph) * 0.9;
      b.f.set(0, Math.sin(a), Math.cos(a)); b.p.y = b.y0 + Math.sin(b.th) * d; b.p.z = b.z0 + Math.cos(b.th) * d; poseMatrix(m, b.p, b.f, b.u, b.s); };
    return sw.add(it);
  }
  const UPW = Math.PI / 2, DOWN = -Math.PI / 2, FWD = 0, BACK = Math.PI;

  // the queen and her court (face 3): she is bigger, wears a little crown, and stays put but for a slow drift that her
  // court shares. The court stands round her facing in, leaving the side toward the rider open so she is in plain view.
  const QS = 1.25, qth = Math.atan2(0.8, -0.6), qf3 = faces[3];
  const qfa = V(0, Math.sin(qth), Math.cos(qth));
  // (MY, MZ) is the middle of her long body; her origin is a little way toward the head from there
  const MY = 62, MZ = -272, QY = MY + qfa.y * 3.6, QZ = MZ + qfa.z * 3.6;
  patch[3].take(QY, QZ, qfa.y, qfa.z, { ahead: QCAP.ahead * QS, back: QCAP.back * QS, r: QCAP.r * QS + 1.2 }, 0, true);
  const court = [], qsa = V(0, qfa.z, -qfa.y);
  // facing her from her far side, her head and her tail: the side toward the rider is left open, so all of her shows
  for (const [al, ax, sd] of [[9, 0, -1], [-2, 0, -1], [-13, 0, -1], [0, 1, 0], [0, -1, 0]]) {
    const ay = MY + qfa.y * al, az = MZ + qfa.z * al, dy = qsa.y * sd + qfa.y * ax, dz = qsa.z * sd + qfa.z * ax, th = Math.atan2(-dy, -dz);
    for (let rr = sd ? 14.5 : 20; rr < 34; rr += 0.4) {
      const y = ay + dy * rr, z = az + dz * rr, it = onWall(3, y, z, th, { s: 0.9, walk: 0.3 });
      if (it) { court.push({ it, sw: crowd.B2.sw, y, z }); break; }
    }
  }
  // nobody else stands between the rider and the queen
  for (const [y, z, r] of [[46, -291, 11], [38, -272, 10], [66, -293, 9], [56, -296, 9]]) patch[3].take(y, z, 1, 0, { ahead: 0, back: 0, r }, 0, true);
  const queen = new THREE.Mesh(queenGeo, beeMaterial({ uTime: U.uTime, envMap: envIn, sun: SUN, fuzz: 0.5 })); queen.name = 'queen'; queen.userData.cap = QCAP; group.add(queen);
  queen.add(new THREE.Mesh(queenWings, wingIn)); queen.children[0].name = 'queen-wings';
  const qpos = V(qf3.x + qf3.s * (LIP - FOOT * QS), QY, QZ), qu = V(qf3.s, 0, 0), qm = new THREE.Matrix4();
  queen.matrixAutoUpdate = false;
  updaters.push((dt, t) => {
    const dy = Math.sin(t * 0.17) * 0.7, dz = Math.sin(t * 0.11) * 0.7;
    qpos.y = QY + dy; qpos.z = QZ + dz; poseMatrix(qm, qpos, qfa, qu, QS); queen.matrix.copy(qm); queen.matrixWorldNeedsUpdate = true;
    for (const c of court) { c.it.p.y = c.y + dy; c.it.p.z = c.z + dz; poseMatrix(qm, c.it.p, c.it.f, c.it.u, c.it.s); c.sw.im.setMatrixAt(c.it.i, qm); c.sw.im.instanceMatrix.needsUpdate = true; }
  });
  anchors.queen = queen;

  // the waggle dancer on face 1, with followers facing her
  const DF = faces[1], dS = 1.0, dc = V(DF.x + DF.s * (LIP - FOOT * dS), 46, -181), ang = 40 * Math.PI / 180;
  const dUp = V(0, Math.cos(ang), -Math.sin(ang));   // on this face "right" of up, seen from the corridor, is -z
  const dSide = V(0, Math.sin(ang), Math.cos(ang));
  const dpos = V(0, 0, 0), dfw = V(0, 0, 0);
  function dancePos(t, out, fw) {   // a waggle run up the middle, a turn back down one side, another run, the other side
    const T = 12, c = ((t % T) + T) % T, half = 2.8, rr = 2.2, n = Math.floor(c / 3), k = (c % 3) / 3, right = n < 2 ? 1 : -1;
    if (n % 2 === 0) { const w = Math.sin(k * Math.PI * 2 * 5) * 0.4 * Math.sin(k * Math.PI);
      out.copy(dc).addScaledVector(dUp, -half + k * 2 * half).addScaledVector(dSide, w); if (fw) fw.copy(dUp).addScaledVector(dSide, Math.cos(k * Math.PI * 10) * 0.16 * Math.sin(k * Math.PI)).normalize(); return; }
    const a = k * Math.PI; out.copy(dc).addScaledVector(dUp, Math.cos(a) * half).addScaledVector(dSide, Math.sin(a) * rr * right);
    if (fw) { fw.copy(dUp).multiplyScalar(-Math.sin(a) * half).addScaledVector(dSide, Math.cos(a) * rr * right).normalize();
      // she swings round at both ends instead of snapping
      const e = Math.min(1, k / 0.18, (1 - k) / 0.18); fw.multiplyScalar(e).addScaledVector(dUp, (1 - e) * (k < 0.5 ? 0.9 : 0.9)).addScaledVector(dSide, (1 - e) * right * (k < 0.5 ? 0.45 : -0.45)).normalize(); }
  }
  patch[1].take(dc.y, dc.z, 1, 0, { ahead: 0, back: 0, r: 11.8 }, 0, true);
  const dancer = crowd.A1.star.add({ p: dc.clone(), f: dUp.clone(), u: V(DF.s, 0, 0), s: dS, walk: 0.8, fn: (o, t, dt, m) => { dancePos(t, o.p, o.f); poseMatrix(m, o.p, o.f, o.u, o.s); } });
  void dancer;
  for (const a of [-96, -46, 6, 58]) { const q = a * Math.PI / 180, y = dc.y + (dUp.y * Math.cos(q) + dSide.y * Math.sin(q)) * 21.4, z = dc.z + (dUp.z * Math.cos(q) + dSide.z * Math.sin(q)) * 21.4;
    onWall(1, y, z, Math.atan2(dc.y - y, dc.z - z), { walk: 0.35, force: true }); }
  anchors.dancer = new THREE.Object3D(); group.add(anchors.dancer);
  updaters.push((dt, t) => { dancePos(t, dpos); anchors.dancer.position.copy(dpos); anchors.dancer.updateMatrixWorld(); });
  // her path, a dotted figure of eight (drawn large so it shows around her), brightening where she just passed
  { const pts = [], P = V(0, 0, 0); for (let i = 0; i <= 240; i++) { dancePos(i / 240 * 12, P); P.sub(dc).multiplyScalar(3.8).add(dc); pts.push(P.clone().setX(DF.x + DF.s * (LIP + 0.14))); }
    const pos = [], al = []; let len = 0; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const tn = V(0, 0, 0).subVectors(b, a).normalize(); const nn = V(-1, 0, 0).cross(tn).normalize();
      len += pts[i].distanceTo(a); pos.push(...pts[i].clone().addScaledVector(nn, 0.6).toArray(), ...pts[i].clone().addScaledVector(nn, -0.6).toArray()); al.push(i / 240, len, i / 240, len); }
    const idx = []; for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(al, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      uniforms: { ...THREE.UniformsLib.fog, uTime: U.uTime },
      vertexShader: `attribute vec2 aT; varying vec2 vT;
#include <common>
#include <fog_pars_vertex>
void main(){ vT = aT; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float uTime; varying vec2 vT;
#include <common>
#include <fog_pars_fragment>
void main(){ float head = fract(uTime / 12.0); float d = fract(head - vT.x); float dash = smoothstep(0.1, 0.3, abs(fract(vT.y / 2.6) - 0.5));
  float a = (0.7 + 0.3 * exp(-d * 6.0)) * dash; gl_FragColor = vec4(mix(vec3(0.5, 0.08, 0.0), vec3(0.95, 0.3, 0.01), exp(-d * 6.0)), a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
    const tr = new THREE.Mesh(g, m); tr.name = 'dance-trace'; tr.renderOrder = -1; group.add(tr); anchors.trace = tr; }

  // set pieces at the stops (reserved before the crowd), and clear comb where the subject of a stop is
  const clear = (i, y, z, r) => patch[i].take(y, z, 1, 0, { ahead: 0, back: 0, r }, 0, true);
  // stop 3, bee bread: two workers looking at it
  onWall(0, 47, -101, DOWN, { star: true, shuffle: true }); onWall(0, 31, -118, FWD, { star: true }); clear(0, 31, -100, 7);
  // stop 4, the nursery: nurses round a patch of larvae
  onWall(0, 74, -287, DOWN, { star: true, shuffle: true }); onWall(0, 46, -285, UPW, { star: true, shuffle: true }); onWall(0, 60, -304, FWD, { star: true }); clear(0, 60, -286, 8);
  // two pairs sharing nectar mouth to mouth near the entrance
  onWall(1, 46, -52, BACK, {}); onWall(1, 46, -71.5, FWD, {});
  // stop 7: a row of fanners ahead on the left, and wax builders up on the right
  for (const [y, z] of [[49, -139], [67, -134], [33, -133], [58, -111], [40, -111]]) onWall(3, y, z, BACK, { fan: true, cap: { ahead: 4.6, back: 3.4, r: 7.4 }, force: true });
  anchors.fanner = V(faces[3].x - 3, 49, -139);
  for (const [y, z, star] of [[60, -141, 1], [63, -130, 0], [58, -119, 1], [81, -135, 0], [83, -123, 0]]) onWall(2, y, z, UPW, { star: !!star, shuffle: true });
  clear(3, 40, -150, 6);

  // the crowd: a few calm bees on each stretch of comb, never near the rider's elbow at a stop
  const STOP_CLEAR = [['A', 27, -88], ['A', 45, -166], ['A', 61, -272], ['B', 66, -301], ['B', HONEY.y, HONEY.z]];
  const want = 9;
  for (let i = 0; i < 4; i++) { const f = faces[i];
    for (let h = 0; h < 3; h++) { const [z0, z1] = halves[h]; let put = 0;
      for (let k = 0; k < 400 && put < want; k++) {
        const y = H.CY0 + 10 + Math.pow(R(), 1.35) * (H.CY1 - H.CY0 - 24), z = z0 - 2 - R() * (z0 - z1 - 4);
        if (z < H.CZ1 + 11 || z > H.CZ0 - 11) continue;
        if (STOP_CLEAR.some(c => c[0] === f.corr && Math.hypot((y - c[1]) / (c[0] === 'B' ? 24 : 17), (z - c[2]) / 26) < 1)) continue;
        // heads mostly up or down the comb, with some variety
        const th = (R() < 0.5 ? UPW : R() < 0.5 ? DOWN : R() < 0.5 ? FWD : BACK) + (R() - 0.5) * 1.1;
        if (onWall(i, y, z, th, { s: 0.9 + R() * 0.1, shuffle: R() < 0.35 })) put++;
      }
    }
  }
  anchors.nurse = V(faces[0].x + 4, 62, -287);

  // ---- on the landing board (feet at y = 0)
  const board = new Patch(), BY = -FOOT;
  const onBoard = (sw, x, z, th, o = {}) => { const ha = Math.sin(th), hb = Math.cos(th); if (!board.take(x, z, ha, hb, o.cap || CAP, o.shuffle ? 1 : 0, o.force)) return null;
    const it = { p: V(x, BY, z), f: V(ha, 0, hb), u: V(0, 1, 0), walk: o.shuffle ? 0.7 : (o.walk || 0), x0: x, z0: z, th, ph: R() * 100 };
    if (o.shuffle) it.fn = (b, t, dt, m) => { const a = b.th + Math.sin(t * 0.4 + b.ph) * 0.1, d = Math.sin(t * 0.5 + b.ph) * 0.9; b.f.set(Math.sin(a), 0, Math.cos(a)); b.p.x = b.x0 + Math.sin(b.th) * d; b.p.z = b.z0 + Math.cos(b.th) * d; poseMatrix(m, b.p, b.f, b.u, 1); };
    return sw.add(it); };
  const guards = newSwarm([{ geo: heroGeo, mat: matOut }, { geo: folded, mat: wingOut }, { geo: shadeGeo, mat: shadeMat }], 8, 'guards');
  const still = newSwarm([{ geo: standPollen, mat: matOut }, { geo: folded, mat: wingOut }, { geo: shadeGeo, mat: shadeMat }], 16, 'landing');
  const fanOut = newSwarm([{ geo: crowdGeo, mat: matOut }, { geo: raised, mat: flapOut }, { geo: shadeGeo, mat: shadeMat }], 12, 'fanout');
  for (const [x, z, th] of [[-38, 13, 0.25], [-7, 12, -0.3], [7, 24, 0.2], [-62, 18, 0.1], [46, 15, -0.2], [64, 25, 0.1]]) onBoard(guards, x, z, th, { walk: 0.12 });
  anchors.guard = V(-38, 4, 15);
  for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) onBoard(fanOut, sx * (95 + k * 18), 17, BACK, { cap: { ahead: 4.6, back: 3.4, r: 7.4 } });
  anchors.fanOut = V(113, 4, 17);
  for (const [x, z] of [[-44, 42], [-60, 56], [-4, 46], [5, 62], [60, 55], [74, 34], [-80, 33], [86, 58], [-42, 62]]) onBoard(still, x, z, BACK + (R() - 0.5) * 0.7, { shuffle: true });
  anchors.pollenLand = V(-44, 4, 42);

  // ---- bees in the air: meadow foragers, entrance traffic and (added by world.js) two that keep the rider company
  const buzz = newSwarm([{ geo: flyGeo, mat: matOut }, { geo: raised, mat: flapOut }], 60, 'flying');
  const fl = meadow.flowers;
  for (let k = 1; k <= 20; k++) { const F = fl[(k * 7 + 3) % fl.length]; if (F === fl[0]) continue;
    buzz.add(flyer(V(F.c.x, F.c.y + F.r * 0.5 + 9, F.c.z), V(F.r * 0.5 + 6, 3, F.r * 0.5 + 6), (R() < 0.5 ? -1 : 1) * (0.14 + R() * 0.08), R() * 6.283, 0.95)); }
  // entrance traffic: each on its own height, so the loops can never meet
  for (let k = 0; k < 10; k++) { const sx = k % 2 ? -1 : 1, i = k >> 1; buzz.add(flyer(V(sx * (118 + i * 9), 30 + i * 19, 86 + (i % 3) * 30), V(34, 3, 30), sx * (0.1 + i * 0.012), i * 1.3, 0.95)); }

  // ---- the forager sharing the hero flower: her own feet are placed exactly on the petals
  meadow.group.updateMatrixWorld(true);
  const hf = fl[0], ray = new THREE.Raycaster(), DN = V(0, -1, 0), solid = meadow.group.children.filter(o => o.name === 'petals' || o.name === 'centers');
  const down = (x, z) => { ray.set(V(x, hf.c.y + 60, z), DN); const hit = ray.intersectObjects(solid, false)[0]; return hit ? hit.point.y : null; };
  const feet = [[3.15, -4.3], [3.85, -1.0], [3.55, 2.7], [-3.15, -4.3], [-3.85, -1.0], [-3.55, 2.7]];
  const ff = V(0.93, 0, 0.36).normalize(), fm = new THREE.Matrix4(), w = V(0, 0, 0);
  // try places round the near side of the flower and keep the flattest one
  let best = null;
  for (let a = -75; a <= 25; a += 10) for (let d = 7; d <= 15; d += 2) {
    const q = a * Math.PI / 180, c = V(hf.c.x + Math.cos(q) * d, 0, hf.c.z + Math.sin(q) * d); poseMatrix(fm, c, ff, V(0, 1, 0), 1);
    const h = feet.map(([x, z]) => { w.set(x, 0, z).applyMatrix4(fm); return down(w.x, w.z); });
    if (h.some(v => v === null)) continue;
    let top = Math.max(...h); for (const z of [-5, -2, 1, 4, 6.5]) { w.set(0, 0, z).applyMatrix4(fm); const v = down(w.x, w.z); if (v !== null) top = Math.max(top, v - 0.3); }
    const spread = top - Math.min(...h); if (!best || spread < best.spread) best = { spread, c, top };
  }
  const fp = best ? best.c : V(hf.c.x + 9, 0, hf.c.z - 6); fp.y = (best ? best.top : hf.c.y + 4) - FOOT; poseMatrix(fm, fp, ff, V(0, 1, 0), 1);
  const surf = (x, z) => { w.set(x, 0, z).applyMatrix4(fm); const v = down(w.x, w.z); return v === null ? fp.y + FOOT : v; };
  const forGeo = beeGeometry({ hero: true, pollen: true, footY: (x, z) => surf(x, z) - fp.y + 0.05 });
  const forager = new THREE.Mesh(forGeo, matOut); forager.name = 'forager'; forager.userData.cap = CAP; forager.add(new THREE.Mesh(folded, wingOut)); forager.children[0].name = 'forager-wings';
  forager.matrixAutoUpdate = false; forager.matrix.copy(fm); forager.matrixWorldNeedsUpdate = true; group.add(forager);
  anchors.forager = fp.clone().add(V(0, 1, 0));

  // ---- Clover, the guide
  const guide = new THREE.Group(); guide.name = 'guide-clover';
  const gBody = new THREE.Mesh(guideGeo, beeMaterial({ uTime: U.uTime, envMap: envOut, sun: SUN, fuzz: 0.55 })); gBody.name = 'clover-body';
  const gWing = new THREE.Mesh(raised, wm(envOut, 0.05)); gWing.name = 'clover-wings';
  guide.add(gBody, gWing); group.add(guide);
  // each stretch of comb is culled on its own, so bees behind you cost nothing
  for (const s of swarms) if (s.group.name !== 'flying') for (const m of s.meshes) { if (!m.count) { m.visible = false; continue; } m.computeBoundingSphere(); m.boundingSphere.radius += 14; m.frustumCulled = true; }
  return { group, swarms, updaters, anchors, guide, queen, guards, forager, matIn, matOut, wingIn, wingOut, wingTex: wTex, crowd, buzz, still, fanOut };
}

// ---- contact shade: a soft oval under the feet of a standing bee, so it sits on the wax instead of floating
function contactShadeGeometry() {
  const g = new THREE.PlaneGeometry(8.5, 14, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, FOOT + 0.04, -0.6); return g;
}
function contactShadeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsLib.fog }, fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `varying vec2 vUv;
#include <common>
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 p = vec4(position, 1.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  vec4 mvPosition = modelViewMatrix * p; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main(){ vec2 q = (vUv - 0.5) * 2.0; float a = 1.0 - smoothstep(0.2, 1.0, length(q)); a *= 0.34;
#ifdef USE_FOG
#ifdef FOG_EXP2
  a *= exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
#else
  a *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
#endif
#endif
  gl_FragColor = vec4(0.12, 0.045, 0.0, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}

// Mixed reef fish around the corals of the shallow reef (descent, crest, anemone, cleaning, parrotfish, octopus stops):
//   blue-green chromis (Chromis viridis): clouds over branching coral that drop into it when the rider comes close
//   threadfin butterflyfish (Chaetodon auriga): pairs swimming side by side
//   regal blue tang (Paracanthurus hepatus): small groups, royal blue with the black "palette" mark and yellow tail
//   sergeant major (Abudefduf): silver-white with five black bars and a yellow back
// Each species is one instanced mesh (body + fins + painted wet eyes) animated in the vertex shader. Real sizes below.
import * as THREE from 'three';
import { makeFish, knots, ss, lerp, srgb, mix3, vnoise, School, rng } from './lib.js';

const SIZE = { chromis: 0.08, butterfly: 0.19, tang: 0.24, sergeant: 0.16 };   // total length, metres (typical adults)
const C = (hex) => srgb(hex);
const tmp = [0, 0, 0];

function chromis(K, max) {
  const spec = { cf: 0.25, p: 0.95, nU: 12, nA: 8, fr: 0.5,
    h: knots([0, 0.15, 0.4, 0.6, 0.8, 0.93, 1], [0.045, 0.075, 0.16, 0.17, 0.135, 0.075, 0.012]),
    w: knots([0, 0.15, 0.45, 0.65, 0.85, 0.95, 1], [0.02, 0.03, 0.062, 0.066, 0.052, 0.032, 0.008]),
    yc: knots([0, 0.5, 1], [0.0, 0.006, -0.02]),
    dorsal: [{ u0: 0.12, u1: 0.74, h: knots([0, 0.2, 0.55, 1], [0.03, 0.1, 0.07, 0.035]), sweep: 0.55 }],
    anal: [{ u0: 0.1, u1: 0.42, h: knots([0, 0.3, 1], [0.03, 0.085, 0.03]), sweep: 0.6 }],
    caudal: { type: 'fork', spread: 0.16, len: 1 },
    pec: { u: 0.66, a: 1.95, len: 0.11, wid: 0.06, down: 0.2, out: 0.3 },
    eye: { u: 0.86, a: 1.2, r: 0.034, paint: true, iris: 0x24464a } };
  const back = C(0x1f6f73), flank = C(0x7ad8c4), belly = C(0xbfe8dc);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a); mix3(flank, back, ss(0.2, 0.9, up), o); if (up < 0) mix3(o, belly, ss(0, -0.8, up), o);
    const n = vnoise(P[2] * 120, P[1] * 120); o[0] *= 0.9 + n * 0.2; o[1] *= 0.9 + n * 0.2; o[2] *= 0.92 + n * 0.16; o[4] = 0.32;
  }, (k, fx, fy, o) => { mix3(C(0x5cc9b8), C(0x9fe3e0), fy, o); o[3] = (k === 'pec' ? 0.55 : 0.85) - ss(0.75, 1, fy) * 0.5; o[4] = 0.4; },
  { key: 'chromis', max, swim: [5.5, 1.8, 1.2, 0.07], scales: [26, 14] });
}
function butterfly(K, max) {
  const spec = { cf: 0.13, p: 0.92, nU: 13, nA: 10, fr: 0.6,
    h: knots([0, 0.12, 0.35, 0.55, 0.75, 0.88, 0.96, 1], [0.06, 0.1, 0.22, 0.235, 0.19, 0.085, 0.035, 0.012]),
    w: knots([0, 0.2, 0.5, 0.75, 0.9, 1], [0.018, 0.03, 0.05, 0.045, 0.022, 0.008]),
    yc: knots([0, 0.5, 0.85, 1], [0.0, 0.01, -0.015, -0.03]),
    dorsal: [{ u0: 0.08, u1: 0.7, h: knots([0, 0.25, 0.6, 1], [0.03, 0.09, 0.06, 0.03]), sweep: 0.35 }, { u0: 0.15, u1: 0.22, h: knots([0, 0.5, 1], [0.12, 0.2, 0.08]), sweep: 1.4 }],
    anal: [{ u0: 0.06, u1: 0.4, h: knots([0, 0.3, 1], [0.03, 0.09, 0.04]), sweep: 0.3 }],
    caudal: { type: 'trunc', spread: 0.1, len: 1 },
    pec: { u: 0.66, a: 1.95, len: 0.1, wid: 0.05, down: 0.25, out: 0.25 },
    eye: { u: 0.84, a: 1.15, r: 0.03, paint: true, iris: 0x2a2420 } };
  const white = C(0xf2efe6), yellow = C(0xf2c51c), line = C(0x5a5a62), black = C(0x0b0b0e);
  let eyeZ = 0, eyeY = 0;
  { const cf = spec.cf; eyeZ = -0.5 + cf + spec.eye.u * (1 - cf); eyeY = spec.yc(spec.eye.u) + Math.cos(spec.eye.a) * spec.h(spec.eye.u); }
  return makeFish(K, spec, (u, a, P, o) => {
    const z = P[2], y = P[1];
    // thin dark lines: one set slanting up-back on the upper front, the other slanting down-back behind (a chevron)
    const s1 = Math.abs(((z * 0.75 + y) * 32) % 1 - 0.5), s2 = Math.abs(((z * 0.75 - y) * 32) % 1 - 0.5);
    const set = ss(0.0, 0.06, y - z * 0.35 + 0.02);
    const ln = (1 - ss(0.07, 0.14, set > 0.5 ? s1 : s2)) * 0.85;
    mix3(white, line, ln, o);
    // the rear and the tail end of the body turn golden yellow
    mix3(o, yellow, ss(-0.02, -0.22, z) * (0.6 + 0.4 * ss(-0.1, 0.15, y)), o);
    // black bar through the eye, top of the head down to the throat
    const bar = (1 - ss(0.018, 0.026, Math.abs(z - eyeZ + 0.004))) * ss(-0.11, -0.06, y - eyeY);
    mix3(o, black, bar, o); o[4] = 0.38;
  }, (k, fx, fy, o) => {
    if (k === 'caudal') { mix3(yellow, white, ss(0.5, 0.95, fx), o); const bnd = (1 - ss(0.04, 0.08, Math.abs(fx - 0.62))); mix3(o, black, bnd * 0.8, o); o[3] = 0.95 - ss(0.85, 1, fx) * 0.6; }
    else if (k === 'dorsal') { mix3(yellow, C(0xffe27a), fy, o);
      // the false eyespot on the soft dorsal fin (rear)
      const d = Math.hypot((fx - 0.16) * 2.2, fy - 0.5); mix3(o, black, 1 - ss(0.2, 0.26, d), o); mix3(o, white, (1 - ss(0.27, 0.32, d)) * ss(0.25, 0.27, d) * 0.8, o); o[3] = 0.95 - ss(0.85, 1, fy) * 0.5; }
    else if (k === 'anal') { mix3(yellow, C(0xe0a516), fy, o); mix3(o, black, (1 - ss(0.03, 0.07, Math.abs(fy - 0.8))) * 0.7, o); o[3] = 0.95 - ss(0.88, 1, fy) * 0.5; }
    else { mix3(C(0xf5f2e8), C(0xfff6d8), fy, o); o[3] = 0.45; }
    o[4] = 0.45;
  }, { key: 'butterfly', max, swim: [4.5, 2.2, 1.8, 0.035], scales: [22, 12] });
}
function tang(K, max) {
  const spec = { cf: 0.17, p: 0.92, nU: 13, nA: 10, fr: 0.6,
    h: knots([0, 0.1, 0.35, 0.55, 0.78, 0.92, 1], [0.04, 0.07, 0.19, 0.205, 0.17, 0.1, 0.02]),
    w: knots([0, 0.15, 0.5, 0.75, 0.92, 1], [0.018, 0.03, 0.058, 0.052, 0.032, 0.01]),
    yc: knots([0, 0.5, 1], [0.0, 0.0, -0.02]),
    dorsal: [{ u0: 0.06, u1: 0.8, h: knots([0, 0.3, 1], [0.04, 0.06, 0.03]), sweep: 0.35 }],
    anal: [{ u0: 0.06, u1: 0.5, h: knots([0, 0.4, 1], [0.04, 0.055, 0.03]), sweep: 0.35 }],
    caudal: { type: 'lunate', spread: 0.15, len: 0.95 },
    pec: { u: 0.68, a: 1.85, len: 0.13, wid: 0.06, down: 0.2, out: 0.3 },
    eye: { u: 0.84, a: 1.05, r: 0.03, paint: true, iris: 0x1a1a24 } };
  const blue = C(0x1d55d8), deep = C(0x0e2f8f), black = C(0x05060a), yellow = C(0xf5d020);
  return makeFish(K, spec, (u, a, P, o) => {
    const z = P[2], y = P[1], up = Math.cos(a);
    mix3(blue, deep, ss(0.6, 1, up) * 0.4, o);
    // the black palette: a band from the eye along the upper back to the tail, with a loop sweeping down behind the pectoral fin
    const yb = 0.055 + 0.03 * Math.sin((z + 0.3) * 4.2), band = (1 - ss(0.035, 0.05, Math.abs(y - yb))) * ss(-0.36, -0.3, z) * (1 - ss(0.3, 0.34, z));
    const ex = (z + 0.02) / 0.15, ey = (y - 0.01) / 0.07, er = Math.hypot(ex, ey), loop = (1 - ss(0.2, 0.34, Math.abs(er - 1))) * (1 - ss(0.0, 0.5, ex)) * (y < yb ? 1 : 0);
    mix3(o, black, Math.max(band, loop), o);
    // yellow on the tail stalk
    mix3(o, yellow, ss(0.12, 0.04, u) * ss(0.03, -0.02, Math.abs(y) - 0.03 * (1 - u * 6)), o);
    o[4] = 0.4;
  }, (k, fx, fy, o) => {
    if (k === 'caudal') { o[0] = yellow[0]; o[1] = yellow[1]; o[2] = yellow[2]; const edge = ss(0.78, 0.92, Math.abs(fy * 2 - 1)); mix3(o, black, edge, o); o[3] = 0.97; }
    else if (k === 'pec') { mix3(C(0xd8c040), C(0xf2e07a), fy, o); o[3] = 0.7; }
    else { mix3(blue, black, ss(0.6, 0.9, fy), o); mix3(o, C(0x6ea0ff), (1 - ss(0.02, 0.06, Math.abs(fy - 0.55))) * 0.4, o); o[3] = 0.95 - ss(0.9, 1, fy) * 0.5; }
    o[4] = 0.45;
  }, { key: 'tang', max, swim: [4.5, 2, 1.8, 0.04], scales: [40, 20] });
}
function sergeant(K, max) {
  const spec = { cf: 0.21, p: 0.95, nU: 14, nA: 10, fr: 0.6,
    h: knots([0, 0.12, 0.4, 0.6, 0.8, 0.93, 1], [0.045, 0.07, 0.175, 0.185, 0.15, 0.08, 0.015]),
    w: knots([0, 0.15, 0.45, 0.65, 0.85, 1], [0.02, 0.03, 0.06, 0.062, 0.05, 0.01]),
    yc: knots([0, 0.5, 1], [0.0, 0.008, -0.015]),
    dorsal: [{ u0: 0.1, u1: 0.76, h: knots([0, 0.2, 0.5, 1], [0.03, 0.09, 0.06, 0.04]), sweep: 0.5 }],
    anal: [{ u0: 0.08, u1: 0.4, h: knots([0, 0.3, 1], [0.03, 0.08, 0.03]), sweep: 0.55 }],
    caudal: { type: 'fork', spread: 0.15, len: 1 },
    pec: { u: 0.66, a: 1.95, len: 0.11, wid: 0.06, down: 0.2, out: 0.3 },
    eye: { u: 0.85, a: 1.15, r: 0.032, paint: true, iris: 0x6a6a50 } };
  const silver = C(0xdfe6e4), yellow = C(0xe9d24a), black = C(0x16181c), belly = C(0xf2f5f2);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a); mix3(silver, belly, ss(0, -0.8, up), o);
    mix3(o, yellow, ss(0.35, 0.85, up) * ss(0.25, 0.6, u) * 0.85, o);
    // five dark vertical bars
    let bar = 0; for (let k = 0; k < 5; k++) { const c = 0.2 + k * 0.15; bar = Math.max(bar, 1 - ss(0.025, 0.04, Math.abs(u - c))); }
    mix3(o, black, bar * ss(-0.75, -0.2, up) * 0.92, o); o[4] = 0.33;
  }, (k, fx, fy, o) => { mix3(C(0xc7cfc8), C(0xe8ece6), fy, o); if (k === 'dorsal') mix3(o, yellow, 0.3, o); o[3] = (k === 'pec' ? 0.5 : 0.8) - ss(0.8, 1, fy) * 0.5; o[4] = 0.45; },
  { key: 'sergeant', max, swim: [5.5, 1.8, 1.2, 0.065], scales: [24, 13] });
}

export async function build(K) {
  const q = K.quality, R = rng(77), group = new THREE.Group(); group.name = 'reef-fish';
  const nCh = q < 0.5 ? 18 : q < 0.8 ? 24 : 32;   // chromis per cloud
  const sp = {
    chromis: chromis(K, nCh * 3), butterfly: butterfly(K, 8), tang: tang(K, 9), sergeant: sergeant(K, 16 + 40 + 24)
  };
  for (const s of Object.values(sp)) { group.add(s.mesh); if (s.eyes) group.add(s.eyes); }
  await (K.ctx.tick ? K.ctx.tick() : null);
  const schools = [];   // { s: School, c: centre, cloud?: [first, n] }
  const mk = (s, o) => { const sc = new School(sp[s], Object.assign({ len: SIZE[s], R }, o)); schools.push(sc); return sc; };
  const st = n => K.stop(n);
  const V = () => new THREE.Vector3();
  // ---- chromis clouds over the coral heads (they dive into the coral, the "shelter", when the rider comes close)
  const clouds = [];
  for (const [nm, ahead, right] of [['crest', 0, 0], ['descent', 0, 0], ['anemone', 1.8, -2.2]]) {
    const s = st(nm), shelter = K.at(s, ahead, right, 0.25), home = shelter.clone(); home.y += 0.75;
    const sc = mk('chromis', { speed: 0.12, fear: 3.2, sep: 0.07 }); sc.c = home;
    for (let i = 0; i < nCh; i++) sc.add(home, [1.6, 0.8, 1.6], { shelter: shelter.clone().add(V().set((R() - 0.5) * 0.5, (R() - 0.3) * 0.2, (R() - 0.5) * 0.5)) });
    clouds.push(sc);
  }
  // ---- butterflyfish pairs (partner follows a little behind and to the side)
  for (const [nm, ahead, right, up] of [['crest', 2.5, 2.5, 0.9], ['anemone', -1, 2.5, 1.0], ['parrotfish', 1.5, -3, 1.0], ['octopus', -2, 2.4, 1.2]]) {
    const s = st(nm), home = K.at(s, ahead, right, up), sc = mk('butterfly', { speed: 0.14, fear: 1.8 }); sc.c = home;
    sc.add(home, [2.5, 0.6, 2.5]); sc.add(home, [2.5, 0.6, 2.5], { pair: 0 });
  }
  // ---- regal blue tangs, loose groups
  for (const [nm, ahead, right, n] of [['crest', 3, -2.5, 3], ['cleaning', -1.5, -2.8, 3], ['parrotfish', 3, 2, 3]]) {
    const s = st(nm), home = K.at(s, ahead, right, 1.3), sc = mk('tang', { speed: 0.22, fear: 2 }); sc.c = home;
    for (let i = 0; i < n; i++) sc.add(home, [3.5, 1, 3.5]);
  }
  // ---- sergeant majors hanging in the water column over the reef
  for (const [nm, ahead, right, n] of [['descent', 2, 2.5, 6], ['cleaning', 2, 3, 5], ['octopus', 1, -3, 5]]) {
    const s = st(nm), home = K.at(s, ahead, right, 1.8), sc = mk('sergeant', { speed: 0.2, fear: 2.2 }); sc.c = home;
    for (let i = 0; i < n; i++) sc.add(home, [3, 1.2, 3]);
  }
  // ---- round 2: small groups right beside the route between the stops, so every glide passes fish close by
  if (K.ctx.frameAt && K.ctx.mkF) { const F = K.ctx.mkF(), us = [0.04, 0.11, 0.17, 0.228, 0.28, 0.335, 0.37, 0.72, 0.86, 0.93];
    us.forEach((u, i) => { K.ctx.frameAt(u, F); const sd = i % 2 ? 1 : -1, rx = -F.T.z, rz = F.T.x, l = Math.hypot(rx, rz) || 1;
      const home = V().set(F.pos.x + rx / l * 2.2 * sd, F.pos.y - 0.4, F.pos.z + rz / l * 2.2 * sd); const fl = K.floor(home.x, home.z, 'crest'); if (home.y < fl + 0.6) home.y = fl + 0.6;
      const sc = mk('sergeant', { speed: 0.25, fear: 1.6 }); sc.c = home; for (let k = 0; k < 4; k++) sc.add(home, [1.6, 0.6, 1.6]); }); }
  // ---- round 2: fish clouds hanging along the wall beside the rider at the wall stop
  { const w = st('wall'); for (const [dz, dy] of [[-1, 0.8], [4, -0.6], [9, 1.4], [14, -1.2]]) { const z = w.eye.z + dz, y = w.eye.y + dy; let x = w.eye.x - 6; for (let i = 0; i < 160; i++) { if (K.floor(x, z, 'wall') < y) break; x += 0.05; }
    const home = V().set(x + 1.4, y, z), sc = mk('sergeant', { speed: 0.2, fear: 1.8 }); sc.c = home; for (let k = 0; k < 6; k++) sc.add(home, [1.2, 1.4, 2.4]); } }
  // per-species bounds for frustum culling (the instances only ever wander a few metres from home)
  for (const s of Object.values(sp)) {
    const box = new THREE.Box3(); for (const sc of schools) if (sc.sp === s) box.expandByPoint(sc.c);
    const sph = new THREE.Sphere(); box.getBoundingSphere(sph); sph.radius += 6; s.mesh.boundingSphere = sph; s.mesh.frustumCulled = true; if (s.eyes) { s.eyes.boundingSphere = sph; s.eyes.frustumCulled = true; }
  }
  // the reef fish live on the shallow reef only: hide them beyond the wall
  const reefC = st('cleaning').pos;
  const cull = { obj: group, test: () => K.rider.x < 100 || K.rider.z > 44 };   // hidden only out in the blue water
  for (const sc of schools) sc.update(0.5, K.rider, true, 0);
  const R2 = 40 * 40;
  return {
    group, cullables: [cull],
    actors: { chromisCrest: clouds[0] && sp.chromis.mesh, butterflyfish: sp.butterfly.mesh, blueTang: sp.tang.mesh, sergeantMajors: sp.sergeant.mesh },
    targets: clouds.length ? [{ id: 'chromis', label: 'Blue-green chromis', obj: (() => { const o = new THREE.Object3D(); o.position.copy(clouds[0].c); group.add(o); return o; })(), radius: 1.2, range: 14 }] : [],
    update(dt) {
      if (!group.visible) return;
      for (let i = 0; i < schools.length; i++) { const sc = schools[i], near = sc.c.distanceToSquared(K.rider) < R2; if (near) sc.update(dt, K.rider, true, K.calm || 0); }
    },
    onQuality(qq) { /* chromis count is fixed at build (changing it in view would pop) */ }
  };
}
export { SIZE };

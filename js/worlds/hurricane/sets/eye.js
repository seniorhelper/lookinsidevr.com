// Set 4 and 5: through the eyewall and into the eye. The ride pushes through the dark, rain-filled wall of cloud and
// comes out into the calm centre: a stadium of cloud, its walls sloping outward as they rise, blue sky overhead and
// sunlight pouring down the far walls. Low puffy cloud floats over the sea at the bottom, seabirds circle in the calm
// air, and dropsondes drift down. The whole stadium turns very slowly, counterclockwise as seen from above (the way
// hurricanes turn north of the equator).
import * as THREE from 'three';
import { cloudWall, bakeShade, rainCurtain } from '../clouds.js';
import { sondes, shafts, birds, birdPos } from '../fx.js';
import { EYE, eyeR } from '../path.js';

const SPIN = 0.004;   // rad/s: one turn in about 26 minutes

export async function buildEye(K) {
  const { R, g } = K, ax = EYE.cx, az = EYE.cz;
  // the wall itself: an opaque, lit surface of revolution (cheap to draw, no overdraw)
  const wall = cloudWall(K.U, K.tex, { rOf: eyeR, y0: -6, y1: EYE.h, segU: 320, segV: 64, seed: 11, lump: 22, name: 'eyewall', uRep: 40 });
  wall.mesh.position.set(ax, 0, az); g.add(wall.mesh);
  await K.tick();
  const sun = K.sunL;
  // soft puffs that hide the wall's top edge against the sky, and its foot where it meets the sea
  const rim = [], foot = [], floor = [];
  for (let i = 0; i < 220; i++) { const a = i / 220 * Math.PI * 2 + R() * 0.02, y = EYE.h - 24 + R() * 34, r = eyeR(y) + 30 + R() * 45;
    rim.push({ x: ax + Math.cos(a) * r, y, z: az + Math.sin(a) * r, s: 26 + R() * 18, rot: R() * 6.28, v: Math.floor(R() * 4), h: 1, pri: R() * 0.8, am: 1 }); }
  for (let i = 0; i < 240; i++) { const a = i / 240 * Math.PI * 2 + R() * 0.02, y = 6 + R() * 22, r = eyeR(y) - 20 - R() * 26;
    if (K.dist(ax + Math.cos(a) * r, y, az + Math.sin(a) * r) < 30) continue;
    foot.push({ x: ax + Math.cos(a) * r, y, z: az + Math.sin(a) * r, s: 13 + R() * 11, rot: R() * 6.28, v: Math.floor(R() * 4), h: 0.15, pri: R() * 0.8, dk: 0.15, am: 0.9 }); }
  // low stratocumulus floating over the sea in the eye (with clear gaps showing the waves below)
  for (let c = 0; c < 46; c++) { const a = R() * 6.283, d = 30 + Math.sqrt(R()) * (EYE.r0 - 90), cx = ax + Math.cos(a) * d, cz = az + Math.sin(a) * d, n = 4 + Math.floor(R() * 5);
    for (let k = 0; k < n; k++) floor.push({ x: cx + (R() - 0.5) * 34, y: 10 + R() * 6, z: cz + (R() - 0.5) * 34, s: 9 + R() * 8, rot: R() * 6.28, v: Math.floor(R() * 4), h: 0.5, pri: R() * 0.9, am: 0.85 }); }
  bakeShade(rim, sun); bakeShade(foot, sun, { min: 0.4 }); bakeShade(floor, sun, { min: 0.5 });
  const spin = { spin: SPIN, axis: [ax, az] }, cone = [EYE.r0, EYE.k];
  K.puffs(rim, { ...spin, name: 'eye-rim', near: 30 });
  K.puffs(foot, { ...spin, cone, name: 'eye-foot', near: 20 });
  K.puffs(floor, { ...spin, cone, name: 'eye-floor', near: 20 });
  // the body of the wall where the ride goes in and comes out: dark cloud all around the rider (fading near the face)
  const body = [];
  const sector = (px, pz) => Math.atan2(pz - az, px - ax);
  for (const [a0, y0, y1] of [[sector(-195, -10), 10, 120], [sector(192, -3), 30, 160]]) for (let i = 0; i < 170; i++) {
    const a = a0 + (R() - 0.5) * 0.3, y = y0 + R() * (y1 - y0), r = eyeR(y) - 8 + R() * 90, x = ax + Math.cos(a) * r, z = az + Math.sin(a) * r, s = 12 + R() * 14;
    if (K.dist(x, y, z) < 5) continue;
    body.push({ x, y, z, s, rot: R() * 6.28, v: Math.floor(R() * 4), h: 0.3 + R() * 0.4, pri: R() * 0.9, dk: 0.35 + R() * 0.2, am: 0.8 }); }
  bakeShade(body, sun, { min: 0.3 });
  K.puffs(body, { name: 'eyewall-body', near: 12 });
  await K.tick();
  // heavy rain falling out of the inner edge of the wall, all the way round
  const ring = []; for (let i = 0; i <= 200; i++) { const a = i / 200 * Math.PI * 2, r = eyeR(0) - 20 + Math.sin(a * 9) * 6; ring.push([ax + Math.cos(a) * r, az + Math.sin(a) * r, 120 + Math.sin(a * 7 + 1) * 18]); }
  const veil = rainCurtain(K.U, K.tex, ring, 130, 0, { alpha: 0.42, near: 20, name: 'eyewall-rain' }); veil.mesh.position.set(0, 0, 0); g.add(veil.mesh);
  // sunlight pouring down into the stadium over the rim
  const sl = [];
  for (let i = 0; i < 9; i++) { const a = R() * 6.283, r = R() * 260;
    sl.push({ p: new THREE.Vector3(ax + Math.cos(a) * r, 220 + R() * 60, az + Math.sin(a) * r), len: 520, r0: 12 + R() * 10, r1: 30 + R() * 16 }); }
  const sh = shafts(K.clear(sl, sun), sun, K.U, 0xfff4e0, 0.045); g.add(sh.obj);
  // seabirds circling in the calm eye (three of them are "find" targets). Kept well away from the ride.
  const BL = [], bx = 12, bz = 180;
  for (let i = 0; i < 16; i++) { const inner = i % 2 === 0, r = inner ? 20 + R() * 25 : 60 + R() * 30, h = inner ? 75 + R() * 50 : 110 + R() * 50;
    BL.push({ cx: bx, cz: bz, r, h, ph: R() * 6.283, sp: (inner ? 0.08 : 0.04) * (R() < 0.8 ? 1 : -1), s: 2.4 + R() * 0.6 }); }
  const fl = birds(BL, K.U); g.add(fl.obj);
  const tb = [0, 2, 4].map(i => { const o = new THREE.Object3D(); g.add(o); K.target(o, 'bird', 6, 140); return { o, b: BL[i] }; });
  // two dropsondes: one falling in front of the wall ahead-right of the eyewall stop, one out in the eye (seen from the eye stop)
  const sd = sondes([{ x: 149, z: 45, top: 150, bot: 2, ph: 10, sp: 1.8 }, { x: 40, z: 140, top: 230, bot: 2, ph: 70, sp: 2.2 }], K.env, K.U, 5);
  g.add(sd.obj); sd.anchors.forEach(a => { g.add(a); K.target(a, 'sonde', 5, 140); });
  return {
    update(dt, t) {
      wall.mesh.rotation.y = t * SPIN; veil.mesh.rotation.y = 0;
      for (let i = 0; i < tb.length; i++) birdPos(tb[i].b, t, tb[i].o.position);
      sd.update(t);
    }
  };
}

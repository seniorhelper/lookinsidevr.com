// Inside a Beehive: ride a honey bee forager from a sunlit wildflower into the hive, down the comb corridors past the
// dance floor, the brood nest and the queen, through the honey store and back out into the sunshine.
// Everything here (geometry, textures, shaders) is generated in code. Scale: 1 m in the world is about 1 mm.
import * as THREE from 'three';
import { HIVE, HONEY, routePoints, CORR_A, CORR_B } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { buildComb, CHUNK } from './sets/comb.js';
import { buildHive } from './sets/hive.js';
import { buildMeadow, skyMesh, SUN_DIR, HERO } from './sets/meadow.js';
import { buildActors } from './actors.js';
import { motes, shafts, glows, drips, entranceGlow, maskSun } from './fx.js';
import { makeAvatar } from './avatar.js';
import { rng } from './tex.js';
import { poseMatrix } from './bee.js';

let SHARED = null;

export default {
  id: 'bee', name: 'Inside a Beehive', short: 'Beehive', page: '/inside-a-beehive/',
  blurb: 'Shrink to the size of a honey bee. Ride a forager from a sunlit wildflower into her hive, past the waggle dance, the brood nest and the queen, and watch nectar turn into honey.',
  introTitle: 'You are the size of a honey bee',
  introBody: 'A summer morning in a wildflower meadow. Flowers are as wide as houses, and the hive is a wooden tower full of glowing wax. You are riding on the back of a worker bee. Calm, slow and family friendly.',
  introFun: "Hi, I'm Clover, a worker honey bee. I've got two pollen baskets, five eyes and a whole lot of sisters. Hold on to my fuzz!",
  guide: { name: 'Clover', shape: 'drop', color: 0xf2a516 },
  audio: { whoosh: 400, drone: 115, heartbeat: false, sparkle: 'chime' },
  uiAccent: '#c9821a',
  gradient: [[0, '#f3dc8a'], [0.3, '#e6b24a'], [0.34, '#8a4a12'], [0.6, '#5a2a08'], [0.92, '#8a4a12'], [1, '#f3dc8a']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#cfe3ff', '#7a8a4a'], lamp: '#ffd9a8', rim: '#8a4a12', membrane: '#3a1c06', accent: '#f2a516',
  lap: false, lapDone: 'From flower to comb and back: nectar in, pollen stored, eggs laid, honey made. That is a day in the life of a hive.',
  stops: STOPS,
  path: routePoints, tubeRadius: 8, chamberRadius: 24,
  fog: '#efdcb4', fogDensity: 0.004,
  particles: [],
  ownsScene: true,
  exposure: 0.95,
  far: 1400,
  scale: 14, boom: [1.7, 0.36],
  missions: MISSIONS, badge: BADGE,
  build, avatar
};

function avatar(ctx) { if (!SHARED) return null; const a = makeAvatar(SHARED); return { obj: a.obj, update: a.update }; }

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

async function build(ctx) {
  const { scene, renderer, frameAt, mkF, L, stops, ENV, camera } = ctx;
  const prog = p => { try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } };
  const tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const R = rng(7);
  const U = { uTime: ENV.uTime, uPointScale: { value: 600 }, uSkyFade: { value: 1 }, uSkyFog: { value: new THREE.Color('#efdcb4') }, uSkyMix: { value: 0 }, uSunCol: { value: new THREE.Color(1.0, 0.86, 0.6) },
    uGlow: { value: 1 }, uGlowCol: { value: new THREE.Color(1.0, 0.55, 0.16) } };
  const SUN = SUN_DIR;

  /* ---------- environment maps: sunny meadow and warm hive ---------- */
  function envScene(top, mid, bottom, blobs) {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 24, 12), c = [], p = g.attributes.position;
    const T = new THREE.Color(top), M = new THREE.Color(mid), B = new THREE.Color(bottom), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; if (y > 0) k.copy(M).lerp(T, y); else k.copy(M).lerp(B, -y); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const b of blobs) { const m = new THREE.Mesh(new THREE.SphereGeometry(b.r, 12, 8), new THREE.MeshBasicMaterial({ color: b.c })); m.position.copy(b.p); s.add(m); }
    return s;
  }
  let envOut = null, envIn = null;
  try {
    const so = envScene(0x7fb0e8, 0xf6e2b8, 0x5a7030, [{ p: SUN.clone().multiplyScalar(40), r: 4, c: 0xfff2d0 }, { p: new THREE.Vector3(30, -10, 20), r: 14, c: 0x8a9a40 }]);
    envOut = ctx.pmrem.fromScene(so, 0.03).texture;
    const si = envScene(0x6a3a10, 0x3a1c06, 0x1a0c02, [{ p: new THREE.Vector3(0, 5, 45), r: 9, c: 0xffe0a0 }, { p: new THREE.Vector3(-30, 20, -10), r: 12, c: 0xc87018 }, { p: new THREE.Vector3(25, -15, -20), r: 14, c: 0x8a4a10 }]);
    envIn = ctx.pmrem.fromScene(si, 0.04).texture;
  } catch (e) { envOut = envIn = null; }
  prog(0.1); await tick();

  /* ---------- lights: the sun (masked inside the box), sky fill, and a warm glow that travels with Clover ---------- */
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.4); sun.position.copy(SUN).multiplyScalar(600); sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x7a8a4a, 1.0); scene.add(hemi);
  const glowLight = new THREE.PointLight(0xffb45a, 0, 130, 2); scene.add(glowLight);

  /* ---------- sets ---------- */
  const pathPts = ctx.curve.getSpacedPoints(800);
  const sky = skyMesh(U); scene.add(sky);
  const meadow = buildMeadow(ctx, envOut, U, pathPts); scene.add(meadow.group);
  prog(0.3); await tick();
  const hive = buildHive(ctx, envOut, envIn); scene.add(hive.group);
  for (const m of [hive.mats.raw, hive.mats.combFar]) { m.onBeforeCompile = sh => maskSun(sh, SUN); m.customProgramCacheKey = () => 'liv-bee-mask-' + m.uuid; }
  prog(0.45); await tick();
  const comb = buildComb(ctx, envIn, U); scene.add(comb.group);
  { const prev = comb.mat.onBeforeCompile; comb.mat.onBeforeCompile = sh => { prev(sh); maskSun(sh, SUN); }; }
  prog(0.65); await tick();
  const act = buildActors(ctx, envIn, envOut, U, SUN, comb, meadow); scene.add(act.group);
  // wax builders beside the honey stop, heads into fresh cells
  for (let k = 0; k < 6; k++) act.crowd.B1.add({ p: new THREE.Vector3(HIVE.CT / 2 + 5.2, HONEY.y + 9 + (k % 3) * 6, HONEY.z + 27 - Math.floor(k / 3) * 9), f: new THREE.Vector3(-0.75, -0.6, 0.1).normalize(), u: new THREE.Vector3(0.6, 0.75, 0).normalize() });
  const waxSpot = new THREE.Vector3(HIVE.CT / 2 + 5, HONEY.y + 13, HONEY.z + 23);
  prog(0.8); await tick();

  /* ---------- effects ---------- */
  const meadowMotes = motes(900, 130, 0.5, 0xffe2a0, U, { sun: SUN, sunK: 1.2, drift: [0.35, 0.12, 0.25], gain: 0.8, near: 6, maxPx: 40 }); scene.add(meadowMotes.obj);
  const hiveMotes = motes(500, 90, 0.32, 0xffb860, U, { drift: [0.15, 0.25, 0.1], gain: 0.7, near: 5, maxPx: 30 }); scene.add(hiveMotes.obj);
  // warm air over the brood: a few very faint, very soft puffs drifting up (a haze, never a blob)
  const warmAir = motes(70, 70, 9, 0xff9a40, U, { drift: [0, 1.4, 0], gain: 0.05, near: 16, maxPx: 320 }); scene.add(warmAir.obj);
  const shaftList = []; for (const q of [[-40, 30, 320], [10, 20, 250], [-90, 30, 220], [60, 20, 200], [-70, 0, 140], [-20, 60, 360], [100, 40, 260]]) shaftList.push({ p: new THREE.Vector3(...q), len: 520, r0: 5 + R() * 4, r1: 10 + R() * 6 });
  const sh = shafts(shaftList, SUN, U); scene.add(sh);
  // sunbeams through the entrance slot: dusty light slanting down from the opening onto the floor of the hive. Each cone
  // starts at the slot (bright end, aL = 1) and fades out where it meets the floor; outside the box there is no beam,
  // because out there everything is in sunlight anyway.
  const slotList = [];
  for (const [x, y, r] of [[-58, 15, 4.5], [-30, 11, 3.5], [-4, 16, 5], [22, 12, 4], [50, 15.5, 4.5]]) {
    const len = 44, c = new THREE.Vector3(x, y, -1.5).addScaledVector(SUN, -len / 2); slotList.push({ p: c, len, r0: r * 1.5, r1: r });
  }
  const slotBeams = shafts(slotList, SUN, U, 0xffe2b0, { k: 0.075, ends: [0.55, 0.92] }); slotBeams.name = 'slot-beams'; scene.add(slotBeams);
  const bokehOut = glows(meadow.flowers.filter(f => f.c.distanceTo(new THREE.Vector3(HERO.x, HERO.y, HERO.z)) > 90).slice(0, 30).map((f, i) => ({ p: f.c.clone().add(new THREE.Vector3(0, f.r * 0.3, 0)), c: i % 3 ? 0xfff0c0 : 0xc8d0ff, s: f.r * 1.4 })), U, { k: 0.08 });
  scene.add(bokehOut);
  const honeySpots = [];
  for (const [corr, y, z] of [['A', 40, -70], ['A', 55, -105], ['A', 68, -135], ['A', 38, -150], ['B', HONEY.y + 8, HONEY.z - 6], ['B', HONEY.y + 18, HONEY.z - 22], ['B', HONEY.y - 6, HONEY.z + 14], ['B', HONEY.y + 12, HONEY.z + 30], ['B', 45, -110], ['A', 75, -300], ['B', 85, -320]]) {
    const c = comb.cellNear(corr, 'honey', [corr === 'A' ? CORR_A : CORR_B, y, z]); if (c) honeySpots.push(c); }
  const bokehIn = glows(honeySpots.map((c, i) => ({ p: new THREE.Vector3(c[0], c[1], c[2]), c: i % 2 ? 0xffb040 : 0xffd070, s: 5 + (i % 3) * 2 })), U, { k: 0.16 }); scene.add(bokehIn);
  const dr = drips(honeySpots.slice(0, 9).map(c => new THREE.Vector3(c[0], c[1] - HIVE.R * 0.85, c[2])), envIn, U); scene.add(dr.obj);
  const ent = entranceGlow(); scene.add(ent.obj);
  prog(0.9); await tick();

  /* ---------- where is the rider? (used by the look, the culling and the guide) ---------- */
  const F = mkF(), FC = mkF(), FG = mkF(); let cuU = -1;
  const at = u => { if (u !== cuU) { frameAt(u, FC); cuU = u; } return FC.pos; };
  const insideAt = p => (Math.abs(p.x) < 215 ? sstep(14, -38, p.z) : 0);
  const corrOf = p => (p.x < 0 ? 'A' : 'B');
  const C = [];
  C.push({ obj: sky, test: u => at(u).z > -125 });   // inside, the sky fades to the fog color before it is hidden (uSkyMix)
  C.push({ obj: meadow.group, test: u => at(u).z > -75 });   // past z = -75 the meadow is behind 75 m of hive fog and the bright slot panel
  C.push({ obj: sh, test: u => at(u).z > -60 }, { obj: bokehOut, test: u => at(u).z > -60 });
  C.push({ obj: hive.meshes.painted, test: u => at(u).z > -130 });
  // raw inside wood and far comb stay drawn (two cheap calls): from the meadow they show through the entrance slot
  C.push({ obj: bokehIn, test: u => at(u).z < 40 }, { obj: dr.obj, test: u => at(u).z < 40 });
  for (const ch of comb.chunks) C.push({ obj: ch.mesh, test: u => { const p = at(u); const zMid = (ch.z0 + ch.z1) / 2, dz = Math.abs(p.z - zMid) - CHUNK / 2;
    if (dz > 95 || p.z > 110) return false; if (p.z > -62 || p.z < -318) return true; return corrOf(p) === ch.corr; } });
  const cr = act.crowd, SEC = [[-35, -135], [-135, -235], [-235, -335]];
  for (const corr of ['A', 'B']) SEC.forEach(([z0, z1], h) => C.push({ obj: cr[corr + h].group, test: u => { const p = at(u);
    return p.z < 25 && p.z > z1 - 95 && p.z < z0 + 95 && (corrOf(p) === corr || p.z < -305 || p.z > -55); } }));
  C.push({ obj: act.queen, test: u => { const p = at(u); return (p.x > 0 && p.z < -150) || p.z < -300; } });
  C.push({ obj: act.anchors.trace, test: u => { const p = at(u); return p.x < 0 && p.z < -60 && p.z > -300; } });
  C.push({ obj: ent.obj, test: u => at(u).z < 30 });
  C.push({ obj: slotBeams, test: u => at(u).z < 140 && at(u).z > -150 });
  // bees that live outside are hidden deep inside the box, and the inside buzzers while the rider is out in the meadow
  for (const sw of [act.buzz, act.still, act.guards]) C.push({ obj: sw.group, test: u => at(u).z > -75 });
  C.push({ obj: act.buzzIn.group, test: u => at(u).z < 80 });

  /* ---------- things to find ---------- */
  const anchor = (p) => { const o = new THREE.Object3D(); o.position.copy(p); scene.add(o); o.updateMatrixWorld(); return o; };
  const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const near = (corr, kind, p, dflt) => { const c = comb.cellNear(corr, kind, p); return c ? V(c) : V(dflt); };
  const T = [
    ['pollenLeg', act.anchors.forager, 4, 45], ['pollenLand', act.anchors.pollenLand, 5, 50], ['beeBread', near('A', 'pollen', [CORR_A, 31, -88], [-37, 31, -88]), 3, 34],
    ['honeyA', near('A', 'cappedHoney', [CORR_A, 75, -140], [-37, 75, -140]), 3, 34], ['honeyB', near('B', 'cappedHoney', [CORR_B, HONEY.y + 10, HONEY.z - 8], [37, HONEY.y + 10, HONEY.z - 8]), 3, 34],
    ['honeyC', near('B', 'cappedHoney', [CORR_B, 60, -120], [37, 60, -120]), 3, 34],
    ['egg', near('A', 'egg', [CORR_A, 61, -282], [-37, 61, -282]), 3, 30], ['larva', near('A', 'larva', [CORR_A, 58, -266], [-37, 58, -266]), 3, 30], ['capped', near('A', 'cappedBrood', [CORR_A, 70, -258], [-37, 70, -258]), 3, 32],
    ['queen', act.queen, 6, 40], ['dancer', act.anchors.dancer, 5, 40], ['guard', act.anchors.guard, 5, 55], ['fanner', act.anchors.fanner, 5, 40],
    ['nectar', act.anchors && meadow.anchors.nectar, 4, 45], ['eyes', act.guide, 5, 40], ['wax', waxSpot, 6, 40] ];
  if (ctx.game && ctx.game.target) for (const [key, obj, radius, range] of T) { const f = FINDS[key]; if (!f || !obj) continue;
    const o = obj.isObject3D ? obj : anchor(obj); try { ctx.game.target(o, { tag: f.tag, label: f.label, fact: f.fact, radius, range }); } catch (e) { /* older engine */ } }

  /* ---------- two foragers keep the rider company over the meadow ---------- */
  // They fly ahead of the rider along the route at the rider's own pace (so nothing ever rushes at the eye), wait when
  // the ride stops, and peel off up and away before the hive, coming back after take-off. Speed is capped and every
  // change is eased, so they never jump.
  const EF = mkF(), eSide = new THREE.Vector3(), eD = new THREE.Vector3(), eV = new THREE.Vector3();
  const escorts = [[1, 4.5, 30, 0], [-1, 8, 46, 2.1]].map(([sd, up, ahead, ph]) => act.buzz.add({ p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, -1), u: new THREE.Vector3(0, 1, 0), s: 0.95, walk: 0,
    sd, up, ahead, ph, tgt: new THREE.Vector3(), vel: new THREE.Vector3(), init: false, fn: (o, t, dt, m) => poseMatrix(m, o.p, o.f, o.u, o.s) })).filter(Boolean);
  function flyEscorts(dt, t, u, state) {
    const out = rp.z > 30;
    for (const o of escorts) {
      frameAt(u + o.ahead / L, EF); eSide.crossVectors(EF.T, WUP); if (eSide.lengthSq() < 1e-6) eSide.set(1, 0, 0); eSide.normalize();
      if (out && EF.pos.z > 45) { if (state !== 'stop') o.tgt.copy(EF.pos).addScaledVector(eSide, o.sd * (9 + Math.sin(t * 0.31 + o.ph) * 2.5)).addScaledVector(WUP, o.up + Math.sin(t * 0.43 + o.ph) * 1.5); }
      else if (out) o.tgt.copy(rp).addScaledVector(WUP, 95).addScaledVector(eSide, o.sd * 150).addScaledVector(EF.T, 40);   // off to the flowers
      else o.tgt.set(o.sd * 170, 120 + o.up * 4, 170);                                                     // rider inside: wait out in the meadow
      if (!o.init) { o.p.copy(o.tgt); o.init = true; }
      eD.subVectors(o.tgt, o.p).multiplyScalar(0.8); const vm = eD.length(); if (vm > 9) eD.multiplyScalar(9 / vm);
      o.vel.lerp(eD, Math.min(1, dt * 1.5)); o.p.addScaledVector(o.vel, dt);
      const sp = o.vel.length(); eV.copy(sp > 0.6 ? o.vel : EF.T).normalize(); o.f.lerp(eV, Math.min(1, dt * 2)).normalize();
    }
  }

  /* ---------- quality: scale the soft effects, never the geometry ---------- */
  let qual = 1, qualS = 1; const setQ = q => { qual = Math.max(0.3, Math.min(1, q)); };
  if (ctx.onQuality) ctx.onQuality(setQ); setQ(ctx.quality ?? 1); qualS = qual;

  /* ---------- the look along the ride ---------- */
  const fogOut = new THREE.Color('#efdcb4'), fogIn = new THREE.Color('#2a1606'), fogBrood = new THREE.Color('#3c1a05'), fogC = new THREE.Color();
  const hemiSkyO = new THREE.Color(0xcfe3ff), hemiGrO = new THREE.Color(0x7a8a4a), hemiSkyI = new THREE.Color(0xffc070), hemiGrI = new THREE.Color(0x4a2208);
  if (!(scene.background && scene.background.isColor)) scene.background = new THREE.Color();
  const mats = { inside: [hive.mats.raw, hive.mats.combFar, comb.mat, act.matIn, act.wingIn] };
  void mats;
  SHARED = { heroGeo: act.heroGeo, blur: act.blur, blurMat: act.blurMat, U, envOut, SUN, pitch: 0 };

  // Clover flies ahead of the rider, then turns to face them at each stop
  const guide = act.guide; guide.matrixAutoUpdate = false;
  const gPos = new THREE.Vector3(), gFw = new THREE.Vector3(0, 0, -1), gUp = new THREE.Vector3(0, 1, 0), tPos = new THREE.Vector3(), tFw = new THREE.Vector3(), side = new THREE.Vector3(), WUP = new THREE.Vector3(0, 1, 0), gM = new THREE.Matrix4(), gX = new THREE.Vector3();
  let stopK = 0, first = true, gSide = 1;
  // which side Clover hovers on at each stop: away from the thing the stop is about (stop 3: the dancer is on the right)
  const GSIDE = STOPS.map(st => st.gside ?? 1), SU = stops.map(st => st.u);
  function placeGuide(dt, t, u, state) {
    frameAt(u, F); side.crossVectors(F.T, WUP).normalize();
    stopK += ((state === 'stop' ? 1 : 0) - stopK) * Math.min(1, dt * 0.9);
    if (state === 'stop') { let bi = 0, bd = 9; for (let i = 0; i < SU.length; i++) { let d = Math.abs(u - SU[i]); d = Math.min(d, 1 - d); if (d < bd) { bd = d; bi = i; } } gSide += (GSIDE[bi] - gSide) * Math.min(1, dt * 0.9); }
    // riding: 20 m ahead on the path, a little to the right and above
    frameAt(u + 20 / L, FG); tPos.copy(FG.pos).addScaledVector(side, 3.5).addScaledVector(WUP, 2.2 + Math.sin(t * 0.9) * 0.6); tFw.copy(FG.T);
    // stopped: hover 14 m in front, turned to face the rider
    gX.copy(F.pos).addScaledVector(F.T, 14).addScaledVector(side, 4 * gSide).addScaledVector(WUP, 1.5 + Math.sin(t * 0.7) * 0.4);
    tPos.lerp(gX, stopK); gX.copy(F.T).multiplyScalar(-1).addScaledVector(side, -0.35 * gSide); tFw.lerp(gX.normalize(), stopK).normalize();
    if (first) { gPos.copy(tPos); gFw.copy(tFw); first = false; }
    const k = Math.min(1, dt * 1.6); gPos.lerp(tPos, k); gFw.lerp(tFw, k).normalize();
    // keep the guide out of the comb walls inside the hive
    if (gPos.z < -30 && gPos.z > -340 && Math.abs(gPos.x) < 70) { const cx = gPos.x < 0 ? CORR_A : CORR_B; gPos.x = cx + Math.max(-6, Math.min(6, gPos.x - cx)); }
    gUp.set(0, 1, 0); gX.crossVectors(gFw, gUp); if (gX.lengthSq() < 1e-4) gUp.set(0, 0, 1);
    gM.lookAt(gPos, gX.copy(gPos).sub(gFw), gUp); gM.setPosition(gPos); gM.scale(gX.set(0.85, 0.85, 0.85));
    guide.matrix.copy(gM); guide.matrixWorldNeedsUpdate = true;
  }

  const rp = new THREE.Vector3();
  let lastU = -1;
  function update(dt, t, u, riderVel, state) {
    frameAt(u, F); rp.copy(F.pos);
    const inside = insideAt(rp), brood = sstep(-200, -262, rp.z) * inside;
    // fog, sky and light
    fogC.copy(fogOut).lerp(fogIn, inside).lerp(fogBrood, brood * 0.6);
    if (scene.fog) { scene.fog.color.copy(fogC); scene.fog.density = 0.004 + inside * 0.021 + brood * 0.003; }
    if (scene.background && scene.background.isColor) scene.background.copy(fogC);
    if (ENV.uFog) ENV.uFog.value.copy(fogC);
    hemi.color.copy(hemiSkyO).lerp(hemiSkyI, inside); hemi.groundColor.copy(hemiGrO).lerp(hemiGrI, inside); hemi.intensity = 1.0 - inside * 0.62;
    glowLight.intensity = inside * 800; glowLight.position.copy(gPos).addScaledVector(WUP, 5);
    renderer.toneMappingExposure = 0.95 + inside * 0.35;
    U.uGlow.value = 1 + brood * 0.35; U.uSkyFade.value = 1 - inside * 0.6;
    U.uSkyFog.value.copy(fogC); U.uSkyMix.value = 1 - sstep(-120, -70, rp.z);   // deep inside, the sky seen through the slot is just fog
    ent.mat.uniforms.uK.value = sstep(0.15, 0.6, inside);
    // effects follow the rider
    meadowMotes.setCenter(rp); hiveMotes.setCenter(rp); warmAir.setCenter(rp);
    qualS += (qual - qualS) * Math.min(1, dt * 0.5);   // quality steps fade particle counts over a few seconds
    meadowMotes.mat.uniforms.uAmt.value = (1 - inside) * qualS; hiveMotes.mat.uniforms.uAmt.value = inside * qualS; warmAir.mat.uniforms.uAmt.value = brood * qualS * 0.9;
    try { const ps = ctx.pointScale; if (ps) U.uPointScale.value = ps; } catch (e) { /* not provided */ }
    // the colony
    act.blurMat.uniforms.uK.value = 0.3 * (1 - 0.4 * inside);   // wing blur is softer against the dark inside of the hive
    flyEscorts(Math.min(dt, 0.1), t, u, state);
    for (const s of act.swarms) if (s.group.visible !== false) s.update(dt, t);
    for (const f of act.updaters) f(dt, t);
    dr.update(t);
    placeGuide(dt, t, u, state);
    SHARED.pitch = Math.asin(Math.max(-1, Math.min(1, F.T.y)));
    lastU = u;
  }
  void lastU; void camera; void stops;
  prog(1);
  return { update, cullables: C };
}

// LookInsideVR world: "Inside the Ocean: Coral Reef Dive". Contract: /WORLD-API.md (module-only world, engine v3+)
// and /home briefs OCEAN-CONTRACT (shared with the creatures module in ./creatures/).
// You are a diver at neutral buoyancy. Drop in under the surface beside a mooring line, drift east over the reef crest,
// the anemone garden, a turtle cleaning station, a parrotfish's coral and an octopus den, slip over the edge of the
// reef wall into open blue water, come back over a sand flat with seagrass and garden eels, and finish with a safety
// stop under the bright window of the surface. Scale: 1 m in the world = 1 m in real life.
// Every texture, shape and shader is made here in code (original work); facts and sources: FACTS-SOURCES.md.
import * as THREE from 'three';
import { routePoints, floorY } from './path.js';
import { ANCHORS, WATER } from './anchors.js';
import { STOPS, MISSIONS, BADGE, FINDS, CREATURE_FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { causticsTex, sandTextures, rockTextures, coralAtlas, fanTexture, surfaceNormal, bubbleSprite, acesSRGB, ss } from './tex.js';
import { waterUniforms, waterDome, seaSurface, godRays } from './water.js';
import { buildReef, buildClam, buildPolypCoral, buildMooring } from './reef.js';
import { plankton, bubbles } from './fx.js';

// the engine's fastest comfort speed is 3.2 m/s (6.2 knots); the 60-second lap rides the 280 m loop at 4.66 m/s (9 knots)
export default {
  id: 'ocean', name: 'Inside the Ocean: Coral Reef Dive', short: 'Ocean Reef', page: '/inside-the-ocean/',
  blurb: 'Dive a living coral reef: hover at neutral buoyancy, drift on the current past clownfish, a turtle at a cleaning station, an octopus and a reef wall that drops into the deep blue.',
  introTitle: 'You are a diver on a coral reef',
  introBody: 'Hover weightless, then ride the current from stop to stop at up to 6 knots. Look at things to learn about them, switch on your dive torch, and watch the reef come alive. Want speed? The 60-second lap drifts the whole reef at 9 knots. Calm, seated and family friendly.',
  introFun: "Hi, I'm Finn. Breathe slow, stay neutral, and look around. Something is always watching you back!",
  guide: { name: 'Finn', shape: 'drop', color: 0x1fb5ad },
  audio: { whoosh: 260, drone: 48, heartbeat: false, sparkle: 'bubble' },
  uiAccent: '#0e8fa8',
  gradient: [[0, '#7fd6cf'], [0.3, '#3aa0a8'], [0.5, '#0d3a66'], [0.65, '#f2ecdc'], [1, '#7fd6cf']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: true, lapDone: 'That was 9 knots, riding a strong current: the whole reef in one minute.',
  events: [], pattern: 'organic', pulse: false, radial: 16, hemi: ['#bfefff', '#1a3a48'], lamp: '#e8fbff', rim: '#7fd6cf', membrane: '#0d3a66', accent: '#e86a1a',
  stops: STOPS,
  path: routePoints, tubeRadius: 3, chamberRadius: 12,
  fog: '#2f8a9a', fogDensity: 0.03,
  particles: [],
  ownsScene: true,
  exposure: 1.0,
  far: 420,
  missions: MISSIONS, badge: BADGE,
  build
};

async function build(ctx) {
  const T0 = performance.now(), TT = [];
  const { scene, rig, camera, frameAt, mkF, L, ENV } = ctx;
  const prog = p => { TT.push(p + ':' + (performance.now() - T0).toFixed(0)); try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } };
  const tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const uTime = ENV.uTime, quality = Math.max(0.3, Math.min(1, ctx.quality ?? 1));

  /* ---------- textures (all generated here) ---------- */
  // baked PNGs in /assets/ocean/ (made by tools/bake-tex.mjs from the generators in tex.js); if one is missing, it is generated here
  const loader = new THREE.TextureLoader();
  const img = async (name, srgb, aniso = 8) => { try { const t = await loader.loadAsync('/assets/ocean/env-' + name + (name.includes('.') ? '' : '.png')); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; } catch (e) { return null; } };
  const [bCau, bSand, bSandN, bRock, bRockN, bAtl, bAtlN, bSurfN, bFan] = await Promise.all([img('caustics', false, 4), img('sand.jpg', true), img('sand-n', false), img('rock.jpg', true), img('rock-n', false), img('atlas.jpg', true), img('atlas-n', false), img('surface-n', false, 4), img('fan', true, 4)]);
  prog(0.1); await tick();
  const cau = bCau || causticsTex();
  const tex = { sand: bSand && bSandN ? { map: bSand, normal: bSandN } : sandTextures() };
  tex.rock = bRock && bRockN ? { map: bRock, normal: bRockN } : rockTextures(); prog(0.16); await tick();
  tex.atlas = bAtl && bAtlN ? { map: bAtl, normal: bAtlN } : coralAtlas();
  if (tex.atlas.map === bAtl) { for (const t of [bAtl, bAtlN]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  tex.fan = bFan || fanTexture(); if (bFan) bFan.wrapS = bFan.wrapT = THREE.ClampToEdgeWrapping;
  prog(0.24); await tick();
  const surfN = bSurfN || surfaceNormal(), bub = bubbleSprite();
  const baked = [bCau, bSand, bSandN, bRock, bRockN, bAtl, bAtlN, bSurfN, bFan].filter(Boolean).length;
  const W = waterUniforms(uTime, cau); W.uCauN.value = surfN; W.uSun.value.fromArray(WATER.sunDir).normalize();

  /* ---------- the route, sampled: horizontal distance to the path and the eye height above a point ---------- */
  const NS = 1400, PX = new Float32Array(NS), PY = new Float32Array(NS), PZ = new Float32Array(NS), f = mkF();
  for (let i = 0; i < NS; i++) { frameAt(i / NS, f); PX[i] = f.pos.x; PY[i] = f.pos.y; PZ[i] = f.pos.z; }
  const GC = 8, grid = new Map(), gk = (a, b) => a * 4096 + b;
  for (let i = 0; i < NS; i++) { const k = gk(Math.floor(PX[i] / GC) + 100, Math.floor(PZ[i] / GC) + 100); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  let near = 0;
  const pathD = (x, z) => { const gx = Math.floor(x / GC) + 100, gz = Math.floor(z / GC) + 100; let best = 1e12, bi = -1;
    for (let r = 1; r <= 7 && bi < 0; r += 2) for (let ox = -r; ox <= r; ox++) for (let oz = -r; oz <= r; oz++) { const c = grid.get(gk(gx + ox, gz + oz)); if (!c) continue; for (const i of c) { const d = (PX[i] - x) ** 2 + (PZ[i] - z) ** 2; if (d < best) { best = d; bi = i; } } }
    near = bi < 0 ? 0 : bi; return bi < 0 ? 80 : Math.sqrt(best); };
  const pathEyeY = (x, z) => { const d = pathD(x, z); return d > 12 ? 0 : PY[near]; };

  /* ---------- environment map (soft light from every direction: bright from above, dark from below) ---------- */
  { const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), c = [], p = g.attributes.position, k = new THREE.Color(), U = new THREE.Color(0.55, 0.85, 0.9), M = new THREE.Color(0.06, 0.3, 0.38), D = new THREE.Color(0.01, 0.05, 0.08);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; if (y > 0) k.copy(M).lerp(U, Math.pow(y, 0.7)); else k.copy(M).lerp(D, Math.pow(-y, 0.5)); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.0) })); sun.position.copy(W.uSun.value).multiplyScalar(40); s.add(sun);
    scene.environment = ctx.pmrem.fromScene(s, 0.04).texture; g.dispose(); }

  /* ---------- light: the sun through the water (its colour follows the rider's depth) + a little fill ---------- */
  const key = new THREE.DirectionalLight(0xffffff, 3.6); key.position.copy(W.uSun.value).multiplyScalar(60); scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight(0x9fe6f0, 0x203a40, 0.3); scene.add(hemi);
  prog(0.3); await tick();

  /* ---------- the water: dome, the surface seen from below, god rays ---------- */
  const dome = waterDome(W); scene.add(dome);
  const surf = seaSurface(W, surfN); scene.add(surf);
  const rays = godRays(W, 22); scene.add(rays);
  prog(0.34); await tick();

  /* ---------- the reef ---------- */
  const reef = buildReef(ctx, { W, tex, A: ANCHORS, pathD, pathEyeY, quality }); scene.add(reef.group);
  prog(0.7); await tick();

  /* ---------- hero pieces ---------- */
  const A = ANCHORS, fwOf = n => new THREE.Vector3(A[n].fwd[0], 0, A[n].fwd[2]).normalize(), rtOf = n => { const fw = fwOf(n); return new THREE.Vector3(-fw.z, 0, fw.x); };
  // descent: the mooring line, 4 m ahead and 1.8 m to the left of the rider
  const dEye = new THREE.Vector3().fromArray(A.descent.eye), mp = dEye.clone().addScaledVector(fwOf('descent'), 4.2).addScaledVector(rtOf('descent'), -1.8); mp.y = 0;
  const moor = buildMooring(W, tex, mp, floorY(mp.x, mp.z) + 0.02); scene.add(moor.obj);
  // crest: the polyp coral (close, a little to the right) and the giant clam (left)
  const cEye = new THREE.Vector3().fromArray(A.crest.eye);
  const pcP = cEye.clone().addScaledVector(fwOf('crest'), 2.6).addScaledVector(rtOf('crest'), 1.3); pcP.y = floorY(pcP.x, pcP.z) - 0.02;
  const polyp = buildPolypCoral(W, tex, pcP, quality); scene.add(polyp.obj);
  const clP = cEye.clone().addScaledVector(fwOf('crest'), 2.4).addScaledVector(rtOf('crest'), -1.5); clP.y = floorY(clP.x, clP.z) - 0.04;
  const clam = buildClam(W, tex, clP, Math.atan2(cEye.x - clP.x, cEye.z - clP.z)); scene.add(clam.obj);
  prog(0.74); await tick();

  /* ---------- particles and bubbles ---------- */
  const snow = plankton(W, Math.round(900 + 900 * quality)); scene.add(snow);
  const snowFar = plankton(W, Math.round(500 + 400 * quality), 70, 4); scene.add(snowFar);   // a second, sparser layer far out: depth cues in open water
  const bubs = bubbles(W, bub, 320); scene.add(bubs.obj);

  /* ---------- things to look at (gaze + dwell, through the engine's game layer) ---------- */
  let torchOn = 0;
  const anchorObj = (p, parent = scene) => { const o = new THREE.Object3D(); o.position.copy(p); parent.add(o); o.updateMatrixWorld(true); return o; };
  const tg = (obj, k, radius, range, onFind) => { if (!ctx.game || !ctx.game.target) return; const fi = FINDS[k]; try { ctx.game.target(obj, { tag: fi.tag, label: fi.label, fact: fi.fact, radius, range, onFind }); } catch (e) { /* older engine */ } };
  const torchFind = () => { torchOn = torchOn ? 0 : 1; };
  tg(anchorObj(moor.deepest), 'torch', 0.45, 14, torchFind);
  tg(anchorObj(pcP.clone().add(new THREE.Vector3(0, 0.35, 0))), 'polyps', 0.55, 10, () => polyp.setOut(true));
  tg(anchorObj(clP.clone().add(new THREE.Vector3(0, 0.2, 0))), 'clam', 0.45, 10, () => clam.setClosed(true));
  tg(anchorObj(reef.heroes.redFan), 'redFan', 0.9, 16, () => { torchOn = 1; });   // the big red fan near the wall stop
  prog(0.78); await tick();

  /* ---------- culling: reef cells by distance to the rider (fog hides everything past ~55 m) ---------- */
  const CF = mkF(); let cfU = -1;
  const riderAt = u => { if (u !== cfU) { cfU = u; frameAt(u, CF); } return CF.pos; };
  const C = [];
  for (const c of reef.cells) C.push({ obj: c.obj, test: u => riderAt(u).distanceTo(c.c) - c.r < 50 });
  const heroNear = (p, r) => u => riderAt(u).distanceTo(p) < r;
  C.push({ obj: moor.obj, test: heroNear(mp.clone().setY(-3), 80) }, { obj: polyp.obj, test: heroNear(pcP, 70) }, { obj: clam.obj, test: heroNear(clP, 70) });

  /* ---------- the animals (their own module; the ride runs without them if it fails) ---------- */
  let cr = null;
  try {
    if (ctx.params && ctx.params.has && ctx.params.has('nocreatures')) throw new Error('skipped (?nocreatures, QA only)');
    const m = await import('./creatures/index.js');
    cr = await m.buildCreatures(ctx, { ANCHORS, WATER, uniforms: { uTime }, quality, causticsTex: cau });
    for (const c of (cr && cr.cullables) || []) C.push(c);
    for (const t of (cr && cr.targets) || []) { const fi = CREATURE_FINDS[t.id]; if (!fi || !ctx.game || !ctx.game.target) continue;
      try { ctx.game.target(t.obj, { tag: fi.tag, label: fi.label || t.label, fact: fi.fact, radius: t.radius || 0.6, range: t.range || 20 }); } catch (e) { /* older engine */ } }
  } catch (e) { console.warn('[ocean] creatures module could not be loaded; the reef runs without animals.', e && e.message ? e.message : e); cr = null; }
  prog(0.96); await tick();
  C.forEach(c => { c.obj.visible = c.test(0); });

  /* ---------- quality: soft effects only ---------- */
  const setQ = q => { q = Math.max(0.3, Math.min(1, q)); snow.userData.U.uN.value = Math.round(snow.userData.max * (0.45 + 0.55 * q)); rays.userData.U.uN.value = Math.round(rays.userData.max * (0.5 + 0.5 * q)); };
  setQ(quality); if (ctx.onQuality) ctx.onQuality(setQ);

  /* ---------- comfort: the breathing bob is off when the rider asked for a comfort frame or less motion ---------- */
  let bobOK = 1, bobCheck = 0;
  const readComfort = () => { let ok = 1; try { const s = JSON.parse(localStorage.getItem('liv-settings') || '{}'); if (s.vig > 0) ok = 0; } catch (e) { /* default */ }
    try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) ok = 0; } catch (e) { /* default */ } return ok; };
  bobOK = readComfort();

  /* ---------- per-frame state (all preallocated) ---------- */
  const F = mkF(), cam = new THREE.Vector3(), camQ = new THREE.Quaternion(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), reg = new THREE.Vector3();
  const MID0 = new THREE.Color(0.075, 0.43, 0.47), MID1 = new THREE.Color(0.022, 0.2, 0.33), MIDB = new THREE.Color(0.012, 0.15, 0.34);
  const UP0 = new THREE.Color(0.42, 0.95, 0.95), UP1 = new THREE.Color(0.1, 0.42, 0.55), DEEP = new THREE.Color(0.002, 0.025, 0.06), SUNC = new THREE.Color(1.0, 0.97, 0.9);
  const tmp = new THREE.Color(), out3 = [0, 0, 0], abs = W.uAbs.value;
  const BREATH = 5.5; let lastPh = 0, lastRiderX = 0;
  const fogC = scene.fog && scene.fog.color;
  if (scene.fog && scene.fog.isFogExp2) scene.fog.density = 0.03;

  function update(dt, t, u, riderVel, state) {
    dt = Math.min(dt, 0.1);
    camera.getWorldPosition(cam); camera.getWorldQuaternion(camQ); fwd.set(0, 0, -1).applyQuaternion(camQ); right.set(1, 0, 0).applyQuaternion(camQ);
    const depth = Math.max(0, -cam.y), open = ss(96, 106, cam.x) * (1 - ss(46, 54, cam.z) * 0.3);
    // water colour at this depth (bluer and clearer in the open water past the wall)
    const dk = ss(0, 18, depth);
    W.uWMid.value.copy(MID0).lerp(MID1, dk).lerp(MIDB, open * 0.6);
    W.uWUp.value.copy(UP0).lerp(UP1, dk);
    W.uWDeep.value.copy(DEEP);
    W.uFogD.value = 0.036 - 0.006 * open;
    W.uCamDepth.value = depth;
    // sunlight at this depth: red goes first, then green; blue lasts longest
    tmp.setRGB(SUNC.r * Math.exp(-abs.x * depth), SUNC.g * Math.exp(-abs.y * depth), SUNC.b * Math.exp(-abs.z * depth));
    W.uSunCol.value.copy(tmp); key.color.copy(tmp); key.intensity = 3.6;
    hemi.color.copy(W.uWUp.value).multiplyScalar(1.2); hemi.groundColor.copy(W.uWMid.value).multiplyScalar(0.6);
    W.uCauK.value = 1.0 - 0.4 * dk;
    // scene.fog (used by the animals' materials, applied after tone mapping) gets the colour of distant water at eye level
    if (fogC) { acesSRGB(W.uWMid.value.r, W.uWMid.value.g, W.uWMid.value.b, 1, out3); fogC.setRGB(out3[0], out3[1], out3[2], THREE.SRGBColorSpace); scene.fog.density = W.uFogD.value * 0.92; }
    // things that follow the eye
    dome.position.copy(cam); surf.position.set(cam.x, 0, cam.z);
    rays.userData.U.uC.value.copy(cam); rays.userData.U.uAmt.value = 1 - 0.55 * ss(4, 20, depth); rays.userData.U.uFloor.value = floorY(cam.x, cam.z);
    snow.userData.U.uC.value.copy(cam); snow.userData.U.uScale.value = ctx.pointScale || 600; snowFar.userData.U.uC.value.copy(cam); snowFar.userData.U.uScale.value = ctx.pointScale || 600; snowFar.userData.U.uDrift.value.copy(snow.userData.U.uDrift.value); bubs.U.uScale.value = ctx.pointScale || 600;
    // the current: the water drifts along the route, so plankton flows past the way you travel (you ride with it)
    frameAt(u, F); snow.userData.U.uDrift.value.addScaledVector(F.T, dt * 0.18);
    W.uSurge.value.set(0.75 + 0.25 * Math.sin(t * 0.05), 0.55);
    // dive torch: eases on and off (never a flash), points where you look
    W.uTorch.value += ((torchOn ? 1 : 0) - W.uTorch.value) * Math.min(1, dt * 2.5); W.uTorchDir.value.copy(fwd);
    // breathing: inhale for ~2.5 s (a few centimetres up), exhale a burst of bubbles from the regulator (a few centimetres down)
    const ph = (t % BREATH) / BREATH;
    if (lastPh < 0.55 && ph >= 0.55 && state !== 'intro') { reg.copy(cam).addScaledVector(right, 0.13).y -= 0.14; reg.addScaledVector(fwd, 0.05); bubs.burst(16 + ((Math.random() * 10) | 0)); }
    lastPh = ph;
    reg.copy(cam).addScaledVector(right, 0.13); reg.y -= 0.14; reg.addScaledVector(fwd, 0.05);
    bubs.update(dt, t, reg.x, reg.y, reg.z);
    bobCheck -= dt; if (bobCheck < 0) { bobCheck = 3; bobOK = readComfort(); }
    if (bobOK && (state === 'stop' || state === 'intro' || riderVel < 0.3)) { rig.position.y += 0.022 * Math.sin(ph * Math.PI * 2) * (1 - Math.min(1, riderVel / 0.3)); }
    // hero pieces
    polyp.update(dt, riderVel > 2.5 && cam.distanceTo(pcP) < 6); clam.update(dt);
    lastRiderX = cam.x;
    if (cr && cr.update) cr.update(dt, t, u, riderVel, state);
  }

  const ms = performance.now() - T0; prog(1);
  if (typeof window !== 'undefined') window.__ocean = { TT, buildMs: ms, baked, dome, reef, W, scene, camera, renderer: ctx.renderer, THREE, torch: () => { torchOn = torchOn ? 0 : 1; return torchOn; }, fire: { polyps: () => polyp.setOut(true), clam: () => clam.setClosed(true) }, polyp, clam, moor, creatures: cr, cells: reef.cells.length };
  void lastRiderX;
  return { update, cullables: C };
}

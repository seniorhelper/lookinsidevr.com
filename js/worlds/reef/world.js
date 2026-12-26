// LookInsideVR world `reef`: "Inside the Ocean" (realistic). Contract: /WORLD-API.md (module-only world).
// A diver at neutral buoyancy follows a sand channel through a crowded reef, slips over the wall into blue water, crosses a
// seagrass flat and rises to a safety stop. 1 unit = 1 metre. Assets and licences: /js/worlds/reef/ASSET-CREDITS.md.
import * as THREE from 'three';
import { routePoints, floorY, routeAt, ss } from './path.js';
import { ANCHORS, WATER } from './anchors.js';
import { STOPS, MISSIONS, BADGE, FINDS, CREATURE_FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { waterUniforms, patchWater } from './water-glsl.js';
import { waterDome, seaSurface, lightShafts, marineSnow, bubbles } from './water.js';
import { loadMeshes, buildReef, single } from './reef.js';

export default {
  id: 'reef', name: 'Inside the Ocean: Coral Reef Dive', short: 'Ocean Reef', page: '/inside-the-ocean/',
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
  fog: '#1f6f96', fogDensity: 0.03,
  particles: [],
  ownsScene: true,
  exposure: 1.0,
  far: 420,
  missions: MISSIONS, badge: BADGE,
  build
};

async function build(ctx) {
  const T0 = performance.now(), TT = [];
  const { scene, rig, camera, frameAt, mkF, ENV, renderer } = ctx;
  const prog = p => { TT.push(p + ':' + (performance.now() - T0).toFixed(0)); try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } };
  const tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const uTime = ENV.uTime, quality = Math.max(0.3, Math.min(1, ctx.quality ?? 1)), A = ANCHORS;

  /* ---------- files: textures and meshes; anything that fails gets a plain stand-in and the ride still runs ---------- */
  const loader = new THREE.TextureLoader(), missing = [];
  const plain = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  const img = async (name, srgb, fb, aniso = 4) => { let t; try { t = await loader.loadAsync('/assets/reef/' + name); } catch (e) { missing.push(name); t = plain(...fb); } t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (t.image && t.image.width > 1) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } return t; };
  // four coral skins in one texture array (stacked in the file)
  const skinArray = async () => { let d = new Uint8Array(4 * 4), n = 1; for (let i = 0; i < 4; i++) d.set([128, 128, 160, 255], i * 4); try { const im = await new THREE.ImageLoader().loadAsync('/assets/reef/coral-skins.webp'), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); d = new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer); n = im.width; } catch (e) { missing.push('coral-skins.webp'); }
    const t = new THREE.DataArrayTexture(d, n, n, 4); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = n > 1 ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = n > 1; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const FL = [128, 128, 255]; let n = 0; const st = p => p.then(v => { prog(0.02 + 0.28 * ++n / 10); return v; });
  const [cau, surfN, skins, sand, sandN, rock, rockN, crust, crustN, M] = await Promise.all([st(img('caustics.png', false, [64, 64, 64], 2)), st(img('waves-n.webp', false, FL)), st(skinArray()), st(img('sand.webp', true, [200, 185, 160])), st(img('sand-n.webp', false, FL)), st(img('coralrock.webp', true, [150, 140, 118])), st(img('coralrock-n.webp', false, FL)), st(img('crust.webp', true, [110, 92, 66])), st(img('crust-n.webp', false, FL)), st(loadMeshes('/assets/reef/reef-meshes').catch(() => { missing.push('meshes'); return {}; }))]);
  const tex = { skins, sand, sandN, rock, rockN, crust, crustN }; await tick();
  const W = waterUniforms(uTime, cau); W.uSun.value.fromArray(WATER.sunDir).normalize();

  /* ---------- light: one sun, a soft fill from above, an environment made from this water. All in plain white-ish
     strength: the water shader takes the colour out with depth and distance ---------- */
  { const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), c = [], p = g.attributes.position, k = new THREE.Color(), U = new THREE.Color(0.80, 1.0, 1.02), H = new THREE.Color(0.26, 0.40, 0.46), D = new THREE.Color(0.17, 0.19, 0.17);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; if (y > 0) k.copy(H).lerp(U, Math.pow(y, 0.8)); else k.copy(H).lerp(D, Math.pow(-y, 0.5)); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    scene.environment = ctx.pmrem.fromScene(s, 0.04).texture; g.dispose(); }
  const key = new THREE.DirectionalLight(new THREE.Color(1.0, 0.94, 0.83), 4.9); key.position.copy(W.uSun.value).multiplyScalar(60); scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.75, 0.95, 1.0), new THREE.Color(0.34, 0.36, 0.32), 1.0); scene.add(hemi);

  /* ---------- water ---------- */
  const dome = waterDome(W), surf = seaSurface(W, surfN), shafts = lightShafts(W); scene.add(dome, surf, shafts);
  const snows = [marineSnow(W, 420, 5, 0.0016, 0.75), marineSnow(W, 700, 14, 0.0030, 1.5), marineSnow(W, 700, 40, 0.0075, 6)]; for (const s of snows) scene.add(s);
  prog(0.33); await tick();

  /* ---------- the reef ---------- */
  const reef = await buildReef({ M, W, tex, A, tick, prog }); scene.add(reef.group);

  /* ---------- small hero pieces: mooring line with red floats, the giant clam ---------- */
  const fwOf = k => new THREE.Vector3(A[k].fwd[0], 0, A[k].fwd[2]).normalize(), rtOf = k => { const f = fwOf(k); return new THREE.Vector3(-f.z, 0, f.x); };
  const mp = new THREE.Vector3(...A.descent.eye).addScaledVector(fwOf('descent'), 4.4).addScaledVector(rtOf('descent'), -1.9); mp.y = 0; const moor = mooring(W, mp, reef.hAt(mp.x, mp.z)); scene.add(moor.obj);
  let clam = null; if (M['fluted-clam']) { clam = single(M['fluted-clam'], reef.mats.live, 0.62, 0.95); clam.position.copy(reef.clam); clam.rotation.y = 0.5; scene.add(clam); }
  let clamShut = 0, clamK = 0;

  /* ---------- bubbles: the rider's breath, and a natural seep on the sand flat ---------- */
  const seep = new THREE.Vector3(...A.sand.eye).addScaledVector(fwOf('sand'), 4.6).addScaledVector(rtOf('sand'), 1.7); seep.y = reef.hAt(seep.x, seep.z) + 0.02;
  const bubs = bubbles(W, 190, seep); scene.add(bubs.obj);

  /* ---------- things to look at ---------- */
  let torchOn = 0; const spot = p => { const o = new THREE.Object3D(); o.position.copy(p); scene.add(o); o.updateMatrixWorld(true); return o; };
  const tg = (p, k, radius, range, onFind) => { if (!ctx.game || !ctx.game.target) return; const f = FINDS[k]; try { ctx.game.target(spot(p), { tag: f.tag, label: f.label, fact: f.fact, radius, range, onFind }); } catch (e) { /* older engine */ } };
  tg(moor.deepest, 'torch', 0.45, 14, () => { torchOn = torchOn ? 0 : 1; }); tg(reef.polyp, 'polyps', 0.5, 10); tg(reef.clam.clone().setY(reef.clam.y + 0.2), 'clam', 0.4, 10, () => { clamShut = 6; }); tg(reef.redFan, 'redFan', 0.9, 16, () => { torchOn = 1; });
  prog(0.84); await tick();

  /* ---------- culling by distance (the haze has swallowed everything by then) ---------- */
  const C = [], CF = mkF(); let cfU = -1; const riderAt = u => { if (u !== cfU) { cfU = u; frameAt(u, CF); } return CF.pos; };
  // rock and coral: every stretch has one version at full size. It is switched on beyond uMelt.y, where the water has replaced
  // all of its colour, so nothing can be seen arriving. (+1.5 m: the rider's head moves; checked every frame)
  const ST = [], far = () => W.uMelt.value.y + 1.5;
  for (const c of reef.chunks) for (const m of c.obj.children) { const b = m.geometry.boundingSphere; ST.push({ m, c: b.center, r: b.radius }); }
  function stretches(u) { const p = riderAt(u), d = far(); for (let i = 0; i < ST.length; i++) { const s = ST[i]; s.m.visible = p.distanceTo(s.c) - s.r < d; } }
  C.push({ obj: moor.obj, test: u => riderAt(u).distanceTo(mp) < 45 }); if (clam) C.push({ obj: clam, test: u => riderAt(u).distanceTo(clam.position) < 36 });

  /* ---------- the animals (their own module; the ride runs without them if it fails) ---------- */
  let life = null;
  try { if (ctx.params && ctx.params.has && ctx.params.has('nolife')) throw new Error('skipped (?nolife, QA only)');
    const m = await import('./life/index.js'); life = await m.buildLife(ctx, { ANCHORS, WATER, W, uniforms: { uTime }, quality, floorY, topY: reef.topY, causticsTex: cau });
    for (const c of (life && life.cullables) || []) C.push(c);
    for (const t of (life && life.targets) || []) { const f = CREATURE_FINDS[t.id]; if (!f || !ctx.game || !ctx.game.target) continue; try { ctx.game.target(t.obj, { tag: f.tag, label: f.label || t.label, fact: f.fact, radius: t.radius || 0.6, range: t.range || 20 }); } catch (e) { /* older engine */ } }
  } catch (e) { console.warn('[reef] life module not loaded; the reef runs without animals.', e && e.message ? e.message : e); life = null; }
  prog(0.93); await tick();

  /* ---------- upload every texture and program now, so nothing compiles during the ride ---------- */
  try { for (const k in tex) renderer.initTexture(tex[k]); renderer.initTexture(reef.mats.ground); renderer.initTexture(cau); renderer.initTexture(surfN); await tick();
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); await tick();
    const rt = new THREE.WebGLRenderTarget(16, 16), old = renderer.getRenderTarget(), wild = []; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; wild.push(o); } }); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(old); for (const o of wild) o.frustumCulled = true; rt.dispose(); } catch (e) { /* warm-up only */ }
  C.forEach(c => { c.obj.visible = c.test(0); }); stretches(0);

  let relief = 0;                                                            // 0..1: when the headset struggles the water closes in (24 m instead of 29) and less reef is drawn
  const setQ = q => { q = Math.max(0.3, Math.min(1, q)); relief = q > 0.7 ? 0 : q > 0.5 ? 0.5 : 1; for (const s of snows) s.geometry.setDrawRange(0, Math.round(s.userData.max * (0.4 + 0.6 * q))); shafts.geometry.instanceCount = q > 0.7 ? 5 : q > 0.5 ? 3 : 0; };
  setQ(quality); if (ctx.onQuality) ctx.onQuality(setQ);

  /* ---------- comfort: the breathing bob is off when the rider asked for a comfort frame or less motion ---------- */
  const readComfort = () => { let ok = 1; try { const s = JSON.parse(localStorage.getItem('liv-settings') || '{}'); if (s.vig > 0) ok = 0; } catch (e) { /* default */ } try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) ok = 0; } catch (e) { /* default */ } return ok; };
  let bobOK = readComfort(), bobCheck = 3;

  /* ---------- per frame (nothing is allocated here) ---------- */
  const F = mkF(), cam = new THREE.Vector3(), camQ = new THREE.Quaternion(), fwd = new THREE.Vector3(), mouth = new THREE.Vector3(), mv = new THREE.Vector3(), eye = new THREE.Vector3(), drift = new THREE.Vector3(), H0 = W.uScatH.value.clone(), KV = W.uKv.value.clone(), M0 = W.uMelt.value.clone(); let rel = relief;
  const BREATH = 6.2; let lastPh = 0, side = 1; const fogC = scene.fog && scene.fog.color;
  function update(dt, t, u, riderVel, state) {
    dt = Math.min(dt, 0.1); camera.getWorldPosition(cam); camera.getWorldQuaternion(camQ); fwd.set(0, 0, -1).applyQuaternion(camQ); frameAt(u, F); eye.copy(F.pos);
    const depth = Math.max(0, -cam.y), open = ss(97, 106, cam.x);
    W.uScatH.value.set(H0.x * (1 - 0.35 * open), H0.y * (1 - 0.14 * open), H0.z * (1 + 0.06 * open)); rel += (relief - rel) * Math.min(1, dt * 0.3); W.uKv.value.copy(KV).multiplyScalar((1 - 0.20 * open) * (1 + 0.22 * rel)); W.uMelt.value.copy(M0).multiplyScalar((1 + 0.14 * open) * (1 - 0.18 * rel));     // clearer, bluer water off the wall
    stretches(u);                                                             // after uMelt: what is drawn always reaches past the end of sight
    if (fogC) fogC.setRGB(0.016, 0.16, 0.30);
    // the shared current: swims with the route's direction, with a slow back-and-forth on top (W.uSurge)
    const a = Math.hypot(F.T.x, F.T.z) || 1, s4 = W.uSurge.value, q = Math.min(1, dt * 0.25); s4.x += (F.T.x / a - s4.x) * q; s4.y += (F.T.z / a - s4.y) * q; const l = Math.hypot(s4.x, s4.y) || 1; s4.x /= l; s4.y /= l;
    const flow = 0.16 + 0.12 * (Math.sin(t * 0.90) + 0.45 * Math.sin(t * 0.37 + 1.7)); drift.x += s4.x * flow * dt; drift.z += s4.y * flow * dt;
    dome.position.copy(cam); surf.position.set(cam.x, 0, cam.z); shafts.userData.U.uC.value.copy(cam); shafts.userData.U.uAmt.value = (1 - 0.6 * ss(6, 17, depth)) * (1 - 0.4 * open);
    for (let i = 0; i < 3; i++) { const U = snows[i].userData.U; U.uC.value.copy(cam); U.uScale.value = ctx.pointScale || 700; U.uDrift.value.copy(drift); }
    W.uTorch.value += ((torchOn ? 1 : 0) - W.uTorch.value) * Math.min(1, dt * 2); W.uTorchDir.value.copy(fwd);
    // breath: out through the regulator, beside and below the eyes; one side per breath, never in front
    const ph = (t % BREATH) / BREATH; mouth.copy(eye).addScaledVector(F.B, 0).addScaledVector(F.T, 0.12); mouth.x += -F.T.z / a * 0.76 * side; mouth.z += F.T.x / a * 0.76 * side; mouth.y -= 0.22; mv.copy(F.T).multiplyScalar(riderVel * 0.6); bubs.setMouth(mouth, mv);
    if (lastPh < 0.55 && ph >= 0.55 && state !== 'intro') { side = -side; bubs.exhale(); } lastPh = ph; bubs.update(dt, t, s4.x * (0.4 + flow), s4.y * (0.4 + flow), eye);
    bobCheck -= dt; if (bobCheck < 0) { bobCheck = 3; bobOK = readComfort(); }
    if (bobOK && (state === 'stop' || state === 'intro' || riderVel < 0.3)) rig.position.y += 0.022 * Math.sin(ph * Math.PI * 2) * (1 - Math.min(1, riderVel / 0.3));
    if (clam) { if (clamShut > 0) clamShut -= dt; clamK += ((clamShut > 0 ? 1 : 0) - clamK) * Math.min(1, dt * 1.4); clam.scale.set(1, 1 + 0.05 * clamK, 1 - 0.55 * clamK); }
    if (life && life.update) life.update(dt, t, u, riderVel, state);
  }
  const ms = performance.now() - T0; prog(1); if (missing.length) console.warn('[reef] missing files, using stand-ins: ' + missing.join(', '));
  window.__reef = { TT, buildMs: ms, missing, reef, W, scene, camera, renderer, THREE, life, dome, surf, torch: () => (torchOn = torchOn ? 0 : 1), ST, chunkTris: reef.chunks.map(c => c.tris), colonies: reef.colonies };
  return { update, cullables: C };
}

// a white buoy, a rope and red floats, all the same red: the deeper ones look duller
function mooring(W, top, floor) {
  const P = [], N = [], C = [], I = []; const add = (g, x, y, z, c) => { const b = P.length / 3, p = g.attributes.position, nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); N.push(nn.getX(i), nn.getY(i), nn.getZ(i)); C.push(...c); } for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i)); };
  const L = -floor - 0.2; add(new THREE.CylinderGeometry(0.014, 0.014, L, 7, 1), 0, -0.15 - L / 2, 0, [0.62, 0.58, 0.44]); let last = 0; const ball = new THREE.SphereGeometry(0.095, 20, 14); ball.scale(1, 1.2, 1);
  for (let y = -0.75; y > floor + 0.6; y -= 0.85) { add(ball, 0, y, 0, [0.62, 0.025, 0.02]); last = y; } const buoy = new THREE.SphereGeometry(0.27, 28, 18); buoy.scale(1, 0.85, 1); add(buoy, 0, -0.1, 0, [0.75, 0.73, 0.68]); const blk = new THREE.BoxGeometry(0.55, 0.3, 0.55); add(blk, 0, floor + 0.1, 0, [0.30, 0.29, 0.25]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, patchWater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 }), W, { key: 'plain' })); m.position.set(top.x, 0, top.z); return { obj: m, deepest: new THREE.Vector3(top.x, last, top.z) };
}

// LookInsideVR world: "Inside a Beehive", realistic look. Contract: /WORLD-API.md (module-only world). SCALE: 1 unit = 8.7 mm.
// Wax: comb.js. Wood: shell.js. Meadow: meadow.js. Bees: bees/ (the ride works without them).
import * as THREE from 'three';
import { routePoints, stopU, HIVE } from './path.js';
import { ANCHORS, COMBS, cellAt, toWorld, cellIndex, LIGHT, BOARD, FLOWERS, FLOWER, CHAIN, COLS, ROWS, PAD, CELL } from './anchors.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { makeUniforms } from './glsl.js';
import { buildComb } from './comb.js';
import { buildShell } from './shell.js';
import { buildMeadow } from './meadow.js';
import { buildFx } from './fx.js';
import { buildInteract } from './interact.js';

const ANCH = Object.values(ANCHORS); STOPS.forEach((s, i) => { s.u = stopU[i]; s.look = ANCH[i].pos; });
const A = new URL('../../../assets/hive/env/', import.meta.url).href, Q = new URL(import.meta.url).search;

export default {
  id: 'hive', name: 'Inside a Beehive', short: 'Beehive', page: '/inside-a-beehive/',
  blurb: 'Shrink to the size of a honey bee. Glide from a wildflower through the front door of a real wooden hive, between walls of glowing wax, past the waggle dance, the brood nest and the queen, and back out into the evening sun.',
  introTitle: 'You are the size of a honey bee', introBody: 'It is a warm evening in the meadow. A white wooden hive stands in front of you, and thousands of bees are coming home. Follow them in through the front door, between the combs. Calm, slow and family friendly.', introFun: 'Stay close. The door is just ahead.',
  guide: { name: 'Clover', shape: 'orb', color: 0xf2b84a }, audio: { whoosh: 380, drone: 115, heartbeat: false, sparkle: 'none', whooshVol: 0.3, droneVol: 0 }, uiAccent: '#b8741a',
  gradient: [[0, '#e9cf8a'], [0.3, '#d99a3a'], [0.34, '#7a4212'], [0.6, '#4a2408'], [0.92, '#7a4212'], [1, '#e9cf8a']], map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From the flower to the comb and back: nectar in, pollen stored, eggs laid, honey made. That is a day in the life of a hive.', events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#ffe9c8', '#6b5a34'], lamp: '#ffd9a8', rim: '#b8741a', membrane: '#2a1606', accent: '#e0a030',
  stops: STOPS, path: routePoints, tubeRadius: 3, chamberRadius: 12, fog: '#cdb27a', fogDensity: 0.005, particles: [], ownsScene: true, exposure: 1.1, far: 900, scale: 1.4, boom: [2.6, 0.7], missions: MISSIONS, badge: BADGE, build
};

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
async function loadTex(name, { srgb = false, repeat = true, aniso = 4 } = {}) {
  const r = await fetch(A + name); if (!r.ok) throw new Error('missing ' + name);
  const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

async function build(ctx) {
  const t0 = performance.now(), prog = p => { try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } }, tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const { scene, camera, renderer, ENV } = ctx, U = makeUniforms(ENV.uTime), S = { srgb: true }, N = {}; prog(0.04);
  const names = { wax: ['wax.webp', N], hcap: ['hcap.webp', N], bcap: ['bcap.webp', N], mott: ['mott.webp', N], pollen: ['pollen.webp', N], pollenId: ['pollen_id.webp', N], paintC: ['paint_c.webp', N], paintN: ['paint_n.webp', N], pineC: ['pine_c.webp', N], pineN: ['pine_n.webp', N], grayC: ['gray_c.webp', N], grayN: ['gray_n.webp', N],
    soilC: ['soil_c.jpg', S], soilN: ['soil_n.jpg', N], mulchC: ['mulch_c.jpg', S], mulchN: ['mulch_n.jpg', N], mossC: ['moss_c.jpg', S], leafC: ['leaves_c.webp', { srgb: true, repeat: false }], leafN: ['leaves_n.jpg', { repeat: false }], bladeC: ['blade_c.jpg', S], bladeN: ['blade_n.jpg', N], veins: ['veins.jpg', N], back: ['backdrop.jpg', { srgb: true, repeat: false, aniso: 1 }] };
  const T = {}; let done = 0; const ks = Object.keys(names); await Promise.all([...ks.map(async k => { T[k] = await loadTex(...names[k]); prog(0.04 + 0.26 * ++done / ks.length); }), fetch(A + 'leaves.json').then(r => r.json()).then(v => { T.rects = v; }), fetch(A + 'flowers.json').then(r => r.json()).then(v => { T.fl = v; }), fetch(A + 'flowers.bin').then(r => r.arrayBuffer()).then(v => { T.fb = v; })]);
  await tick();

  /* ---------- sky, reflections, lights (the lights are for the meadow and the bees; wax and wood carry their own) ---------- */
  T.back.mapping = THREE.EquirectangularReflectionMapping; scene.background = T.back; const envOut = ctx.pmrem.fromEquirectangular(T.back).texture; scene.environment = envOut;
  const inScene = new THREE.Scene(), ball = (c, r, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); inScene.add(m); };
  { const g = new THREE.SphereGeometry(40, 32, 16), c = [], p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 40, a = Math.abs(p.getX(i)) / 40, k = 0.5 + 0.5 * y, w = 0.7 + 0.6 * a; c.push((0.10 + 0.42 * k) * w, (0.052 + 0.27 * k) * w, (0.02 + 0.13 * k) * w); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); inScene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); ball(new THREE.Color(5, 4.1, 2.8), 5, 4, 22, 8); ball(new THREE.Color(3.4, 2.8, 2.0), 7, 0, 2, 34); }
  const envIn = ctx.pmrem.fromScene(inScene, 0.03).texture;
  scene.fog = new THREE.FogExp2(new THREE.Color(0x8f8a4c), 0.0056);
  const sun = new THREE.DirectionalLight(new THREE.Color(...LIGHT.sunColor), LIGHT.sunIntensity); sun.position.set(...LIGHT.sunDir).normalize().multiplyScalar(100); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color(...LIGHT.sky), new THREE.Color(...LIGHT.ground), LIGHT.hemi); scene.add(hemi);
  const lamp = new THREE.PointLight(new THREE.Color(1.0, 0.80, 0.56), 0, 40, 1.4); scene.add(lamp);
  prog(0.33); await tick();

  const comb = buildComb(ctx, U, T); scene.add(comb.group); prog(0.42); await tick();
  const shell = buildShell(ctx, U, T); scene.add(shell.group); prog(0.48); await tick();
  const meadow = await buildMeadow(ctx, U, T, { prog, tick, env: envOut }); scene.add(meadow.group); prog(0.72); await tick();
  const fx = buildFx(U); scene.add(fx.group);

  /* ---------- the bees ---------- */
  const uIn = { value: 0 }, uSunK = { value: 1 }; let bees = null;
  if (!/[?&]nobees=1/.test(location.search)) try { const m = await import('./bees/index.js' + Q); bees = await m.buildBees(ctx, { ANCHORS, COMBS, cellAt, LIGHT, BOARD, flowers: FLOWERS, uniforms: { uTime: ENV.uTime, uIn, uSunK, ...{ uEye: U.uEye } }, quality: ctx.quality ?? 1, envMap: envOut, envIn, light: U, meadow, comb, prog, tick }); } catch (e) { console.warn('[hive] bees unavailable', e && e.message); }
  prog(0.95); await tick();
  const act = buildInteract({ U, comb, bees, sfx: ctx.sfx, scene });   // touch, point, follow the dancer: NOTES-FOR-ENGINE.md

  /* ---------- things to find: bees come from the bee module, stores and brood from the comb ---------- */
  const anchor = p => { const o = new THREE.Object3D(); o.position.set(...p); scene.add(o); o.updateMatrixWorld(true); return o; }, have = new Set();
  const target = (id, obj, radius, range) => { const f = FINDS[id]; if (!f || have.has(id)) return; have.add(id); try { ctx.game.target(obj, { tag: f.tag, label: f.label, fact: f.fact, radius, range }); } catch (e) { /* older engine */ } };
  // nearest cell of a kind to a wanted world height and depth
  const near = (id, kind, z, y) => { const c = COMBS.find(q => q.id === id), o = {}; let bd = 1e9, b = null; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { cellAt(c, i, j, o); if (o.kind !== kind) continue; const p = toWorld(c, o.x, o.y, 0), d = (p[2] - z) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; b = p; } } return b; };
  if (ctx.game && ctx.game.target) {
    for (const o of (bees && bees.targets) || []) target(o.id, o.obj, o.radius || 0.8, o.range || 16);
    const Z = ANCHORS.brood.pos[2], Y = ANCHORS.brood.pos[1], F = ANCHORS.flower.pos;
    for (const [id, p, r, g] of [['beeBread', near('A_R', 'pollen', -17.5, 11.5), 0.8, 13], ['egg', near('A_R', 'egg', Z + 2.2, Y), 0.6, 9], ['larva', near('A_R', 'larva', Z - 0.8, Y), 0.6, 9], ['capped', near('A_R', 'capped', Z - 5.2, Y + 1), 0.9, 12], ['honeyA', near('A_R', 'honeycap', -31, 24.2), 1.0, 14], ['honeyB', near('B_R', 'honeycap', -22.6, 15.8), 1.0, 13], ['honeyC', near('B_L', 'honeycap', -24, 18), 1.0, 13],
      ['wax', [CHAIN.x, 7.2, (CHAIN.z0 + CHAIN.z1) / 2], 1.2, 15], ['nectar', [F[0] + 0.3, F[1], F[2] - 0.3], 0.8, 14], ['queen', ANCHORS.queen.pos, 1.0, 14], ['dancer', ANCHORS.dance.pos, 1.0, 14], ['guard', ANCHORS.entrance.pos, 1.0, 16], ['pollenLand', [2.4, 0.5, 4.8], 0.9, 16]]) if (p) target(id, anchor(p), r, g);
  }

  /* ---------- a calm hum in layers, louder and warmer in the hive ---------- */
  let nextHum = 0, nextWing = 6, nextBird = 9; const sfx = ctx.sfx, rnd = Math.random;
  function sound(t, inside) { if (!sfx || !sfx.ready) return;
    if (t > nextHum) { nextHum = t + 4.4; const v = 0.012 + 0.030 * inside, f = 196 + 12 * rnd(); sfx.tone({ freq: f, points: [[4, f * (0.985 + 0.03 * rnd())], [7.8, f]], dur: 8, vol: v, attack: 3.2, release: 3.2, harmonics: [1, 0.45, 0.16, 0.07], vibrato: [0.21, 16] }); if (inside > 0.3) sfx.tone({ freq: f * 0.752, dur: 8, vol: v * 0.7, attack: 3.4, release: 3.4, harmonics: [1, 0.3], vibrato: [0.13, 12] }); sfx.noise({ freq: inside > 0.5 ? 420 : 900, q: 0.6, dur: 8, vol: 0.008 + 0.010 * inside, attack: 3.2, release: 3.2 }); }
    if (t > nextWing) { nextWing = t + 7 + 8 * rnd(); const sd = rnd() < 0.5 ? -1 : 1, e = U.uEye.value, f = 222 + 16 * rnd(); sfx.tone({ freq: f, points: [[1, f * 1.03], [2.2, f * 0.97]], dur: 2.6, vol: 0.020, attack: 0.9, release: 1.2, harmonics: [1, 0.6, 0.35, 0.15], vibrato: [17, 22], at: { x: e.x + sd * 3.2, y: e.y, z: e.z - 3 }, range: 14 }); }
    if (t > nextBird) { nextBird = t + 11 + 12 * rnd(); if (inside < 0.05) for (let k = 0; k < 3; k++) sfx.tone({ freq: 2300 + 300 * rnd(), points: [[0.09, 2900], [0.2, 2400]], dur: 0.24, vol: 0.010, delay: k * 0.31, attack: 0.05 }); } }

  /* ---------- what is drawn where. Every switch happens far outside the view or behind wood ---------- */
  const farMeshes = comb.group.children.filter(m => m.name.startsWith('wax-far')), rp = new THREE.Vector3(), fw = new THREE.Vector3(0, 0, -1), cw = new THREE.Vector3();
  const cullables = [...((bees && bees.cullables) || [])]; const waxMesh = shell.group.children.find(m => m.name === 'hive-wax');
  function visibility() { const p = rp, out = p.z > 14;
    // the inside of the hive can only be seen through the entrance slot: outside, with the whole slot more than 80 degrees away from where the rider looks, wax and combs rest
    let slot = p.z < 1.2; if (!slot) for (let x = -HIVE.SLOT_X; x <= HIVE.SLOT_X && !slot; x += 1) for (let y = 0; y <= HIVE.SLOT_H; y += 2.6) { const dx = x - p.x, dy = y - p.y, dz = -p.z; if (dx * fw.x + dy * fw.y + dz * fw.z > 0.17 * Math.sqrt(dx * dx + dy * dy + dz * dz)) { slot = true; break; } }
    comb.group.visible = slot; if (waxMesh) waxMesh.visible = slot; if (!slot) return fx.veil.visible = false, meadow.group.visible = true, void 0;
    comb.fill(p, fw);
    for (const m of farMeshes) m.visible = p.z < 40;
    const o = Math.abs(p.x) < HIVE.X ? ss(-6.5, -17, p.z) : 0; fx.veil.material.uniforms.uO.value = o; fx.veil.visible = o > 0; meadow.group.visible = o < 1; void out; }
  const K = { in: 0 };
  function update(dt, t, u, riderVel, state) {
    dt = Math.min(dt, 0.1); camera.getWorldPosition(cw); camera.getWorldDirection(fw); rp.copy(cw); U.uEye.value.copy(rp); U.uLod.value.copy(rp);
    const inside = Math.abs(rp.x) < HIVE.X ? ss(1.5, -9, rp.z) : 0; K.in = inside; uIn.value = inside;
    // sun and sky on standard materials fade as the rider goes in; the meadow's own shaders undo that, so the view back out never dims
    const k = 1 - 0.88 * inside, h = 1 - 0.55 * inside; sun.intensity = LIGHT.sunIntensity * k; hemi.intensity = LIGHT.hemi * h; meadow.U.uSunG.value = 1 / k; meadow.U.uHemG.value = 1 / h; uSunK.value = k;
    lamp.intensity = 26 * inside; lamp.position.set(rp.x, rp.y + 2.6, rp.z);
    fx.mu.uIn.value = inside; try { if (ctx.pointScale) fx.mu.uScale.value = ctx.pointScale; } catch (e) { /* not given */ }
    visibility(); sound(t, inside); if (bees) bees.update(dt, t, u, riderVel, state); act.update(dt);
  }
  camera.getWorldPosition(rp); visibility();
  window.__hive = { act, comb, shell, meadow, fx, bees, U, ANCHORS, cellIndex, FLOWER, PAD, CELL, env: { envIn, envOut } }; window.__reef = { buildMs: performance.now() - t0, reef: { uEye: U.uLod } };
  prog(1); return { update, cullables, interact: act };
}

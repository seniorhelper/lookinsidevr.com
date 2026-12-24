// LookInsideVR world: "Inside the Old West". Contract: /WORLD-API.md (module-only world). 1 unit = 1 m.
// Town and ride: this folder. Townspeople: people/. Horses, cattle, dog: animals/. The ride works without them.
import * as THREE from 'three';
import { routePoints, STOP_U, ROUTE_LEN } from './path.js';
import * as ANC from './anchors.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { airUniforms, AIR_PARS } from './mats.js';
import { loadTown, buildTown, buildLand, buildGrass, buildWires } from './town.js';
import { buildFx } from './fx.js';
import { buildMotion, buildMill } from './motion.js';

STOPS.forEach((s, i) => { s.u = STOP_U[i]; s.look = ANC.ANCHORS[ANC.STOP_IDS[i]].pos; });
export default {
  id: 'west', name: 'Inside the Old West', short: 'Old West', page: '/inside-the-old-west/',
  blurb: 'Ride down the dusty Main Street of an 1880s cattle town. Watch the wagon roll by, meet the blacksmith at his glowing forge, step into the general store and the saloon, see the steam locomotive, and end the day at a campfire on the plains.',
  introTitle: 'Welcome to the high plains, 1880s', introBody: 'You are at the edge of a small cattle town just after sunrise. The town and its people are made up, built from real history. Take a slow ride down Main Street, through the shops, out to the cattle pen and on to a campfire at sunset.', introFun: 'Hold on to your hat. It gets dusty.',
  guide: { name: 'Trail note', shape: 'orb', color: 0xd9a45a }, audio: { whoosh: 300, drone: 60, heartbeat: false, sparkle: 'none', whooshVol: 0.22, droneVol: 0 }, uiAccent: '#8a4f22',
  gradient: [[0, '#e0b070'], [0.3, '#a87848'], [0.55, '#8fb0c4'], [0.8, '#d08a4a'], [1, '#4a4454']], map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From sunrise on Main Street to the campfire. Thanks for riding through Dry Willow!', events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#e8dcc8', '#7a5a3a'], lamp: '#ffd9a0', rim: '#8a4f22', membrane: '#2a2014', accent: '#c78a4a',
  stops: STOPS, path: routePoints, tubeRadius: 3, chamberRadius: 12, fog: '#e6c8a0', fogDensity: 0.006, particles: [], ownsScene: true, exposure: 1.0, far: 2200, scale: 1.0, boom: [2.6, 0.7], missions: MISSIONS, badge: BADGE, build
};
async function build(ctx) {
  const t0 = performance.now(), prog = p => { try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } }, tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const { scene, camera, renderer, ENV } = ctx, U = airUniforms(ENV.uTime), L = {}; prog(0.04);
  const sun = new THREE.DirectionalLight(0xffffff, 5), hemi = new THREE.HemisphereLight(0xffffff, 0x886644, 1); sun.name = 'west-sun'; scene.add(sun, sun.target, hemi); scene.fog = new THREE.FogExp2(0xe6c8a0, 0.006);
  const pk = await loadTown(ctx, U, prog, tick), roomK = { value: 6 }, land = buildLand(ctx, U, pk.T);
  function light(u, rx) { const k = ANC.lightAt(u, L), d = k.sunDir; U.uSunW.value.set(d[0], d[1], d[2]); U.uW.value.set(k.wM, k.wN, k.wE); const c = k.sunColor, I = k.sunIntensity; U.uSunI.value.setRGB(c[0] * I, c[1] * I, c[2] * I); U.uSky.value.setRGB(k.sky[0] * k.hemi, k.sky[1] * k.hemi, k.sky[2] * k.hemi); U.uGnd.value.setRGB(k.ground[0] * k.hemi, k.ground[1] * k.hemi, k.ground[2] * k.hemi); U.uAir.value = k.fogDensity; const f = k.fog, dim = Math.min(1, 0.30 + I * 0.2); U.uAirCol.value.setRGB(f[0] * f[0] * 0.80, f[1] * f[1] * 0.80, f[2] * f[2] * 0.80); U.uAirSun.value.setRGB(c[0] * I * 0.17, c[1] * c[1] * I * 0.17, c[2] * c[2] * I * 0.17);
    sun.color.setRGB(c[0], c[1], c[2]); sun.intensity = I; sun.position.set(rx.x + d[0] * 60, d[1] * 60, rx.z + d[2] * 60); sun.target.position.set(rx.x, 0, rx.z); hemi.color.setRGB(k.sky[0], k.sky[1], k.sky[2]); hemi.groundColor.setRGB(k.ground[0], k.ground[1], k.ground[2]); hemi.intensity = k.hemi; scene.fog.color.copy(U.uAirCol.value); scene.fog.density = k.fogDensity; const sm = land.sky.material.uniforms; const az = Math.atan2; sm.uAz.value.set(k.wE > 0 ? az(ANC.SUN.evening[2], ANC.SUN.evening[0]) : az(ANC.SUN.morning[2], ANC.SUN.morning[0]), az(ANC.SUN.noon[2], ANC.SUN.noon[0])); sm.uPure.value = Math.max(0, 1 - 4 * k.wN * (1 - k.wN)); sm.uDim.value = dim * (0.76 + 0.24 * k.wN); const w = Math.min(1, Math.max(0, (c[2] - 0.30) / 0.30)); sm.uTint.value.setRGB(1.02 - 0.08 * w, 0.90 + 0.13 * w, 0.72 + 0.26 * w); }
  const rp = new THREE.Vector3(-66, 1.8, 3.9); light(0.42, rp); prog(0.7); await tick();
  // one picture of the real surroundings for reflections: outside, in the store, in the saloon
  const envs = { roomK, out: null, store: null, saloon: null }, town = buildTown(ctx, U, pk, envs), grass = buildGrass(ctx, U); prog(0.76); await tick();
  const shot = (p, near) => { const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(near, 2000, rt), tm = renderer.toneMapping; cc.position.set(...p); scene.add(cc); renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, scene); renderer.toneMapping = tm; scene.remove(cc); const e = ctx.pmrem.fromCubemap(rt.texture).texture; rt.dispose(); return e; };
  try { envs.out = shot([-22, 2.4, 1], 0.4); await tick(); envs.store = shot([14.6, 2.0, 18.5], 0.3); envs.saloon = shot([15, 2.0, -19], 0.3); } catch (e) { console.warn('[west] reflections off', e); }
  town.mats.out.envMap = envs.out; town.mats.store.envMap = envs.store; town.mats.saloon.envMap = envs.saloon; town.mats.glass.envMap = envs.out; land.ground.material.envMap = envs.out; for (const k in town.mats) town.mats[k].needsUpdate = true; land.ground.material.needsUpdate = true; scene.environment = null; prog(0.82); await tick();
  const wires = buildWires(ctx, U), fx = buildFx(ctx, U, pk.T), motion = buildMotion(ctx, town, fx), mill = buildMill(ctx, town);
  const mist = { pars: AIR_PARS, apply: 'gl_FragColor.rgb = westAir(gl_FragColor.rgb, vWp);', uniforms: U };                      // needs a varying vec3 vWp (world position)
  // how much sun reaches a spot on the ground right now (0..1), from the baked ground light
  let sg = null; try { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(pk.T.grSun.image, 0, 0, 1024, 512); sg = x.getImageData(0, 0, 1024, 512).data; } catch (e) { /* always sunny */ }
  const sunAt = (x, z) => { if (!sg) return 1; const i = Math.floor((x + 96) / 162 * 1024), j = Math.floor((z + 36) / 72 * 512); if (i < 0 || j < 0 || i > 1023 || j > 511) return 1; const k = (j * 1024 + i) * 4, w = U.uW.value; return (sg[k] * w.x + sg[k + 1] * w.y + sg[k + 2] * w.z) / 255; };
  const sunMask = (x, z) => { const i = Math.floor((x + 96) / 162 * 1024), j = Math.floor((z + 36) / 72 * 512); if (!sg || i < 0 || j < 0 || i > 1023 || j > 511) return [1, 1, 1]; const k = (j * 1024 + i) * 4; return [sg[k] / 255, sg[k + 1] / 255, sg[k + 2] / 255]; };
  const env = { PLACE: ANC.PLACE, ANCHORS: ANC.ANCHORS, SPOTS: ANC.SPOTS, WALKS: ANC.WALKS, HORSE_SPOTS: ANC.HORSE_SPOTS, RIDES: ANC.RIDES, RAILS: ANC.RAILS, CATTLE_PEN: ANC.CATTLE_PEN, DOG_PATH: ANC.DOG_PATH, CHICKENS: ANC.CHICKENS, INDOOR: ANC.INDOOR, groundH: ANC.groundH, floorH: ANC.floorH, LIGHT: ANC.LIGHT, uniforms: { uTime: ENV.uTime, ...U }, quality: ctx.quality ?? 1, envMap: envs.out, envMaps: envs, mist,
    links: { dust: fx.dust, strike: fx.strike, sunAt, sunMask, wagon: motion.wagon, buggy: motion.buggy, seats: { wagon: motion.wagon.seat, buggy: motion.buggy.seat }, saddles: {} } };
  const life = {}, sub = new URL(import.meta.url).search, off = new URLSearchParams(location.search);
  for (const [k, f, fn] of [['animals', './animals/index.js', 'buildAnimals'], ['people', './people/index.js', 'buildPeople']]) { if (off.get('no' + k)) continue; try { const m = await import(f + sub); life[k] = await m[fn](ctx, env); } catch (e) { console.warn('[west] ' + k + ' unavailable', e); } prog(k === 'animals' ? 0.88 : 0.94); await tick(); }
  const cullables = [...((life.animals && life.animals.cullables) || []), ...((life.people && life.people.cullables) || [])];
  if (ctx.game && ctx.game.target) for (const id in FINDS) { const d = FINDS[id]; try { ctx.game.target({ x: d[3][0], y: d[3][1], z: d[3][2] }, { tag: d[0], label: d[1], fact: d[2], radius: d[4], range: d[5] }); } catch (e) { /* older engine */ } }
  // hide what can never be seen from here (whole buildings only, behind walls or far away)
  const M = town.mesh, vis = { store_in: p => p.x > -36, saloon_in: p => p.x > -36, camp: p => p.x < -16, yard: p => p.x > -50 };
  const inStore = ['southwest', 'walk_sw', 'pen', 'camp'], inSaloon = ['pen', 'camp'], hideable = [...new Set([...inStore, ...inSaloon])];   // walls hide these while the rider is in a room
  let gust = 0.4; const far = new THREE.Vector3();
  function update(dt, t, u, vel, state) {
    dt = Math.min(dt, 0.1); camera.getWorldPosition(rp); light(u, rp); gust = 0.42 + 0.30 * Math.sin(t * 0.21) + 0.20 * Math.sin(t * 0.093 + 1.7); U.uGust.value = Math.max(0.05, gust);
    for (const k in vis) if (M[k]) M[k].visible = vis[k](rp);
    const ins = rp.x > 9 && rp.x < 21 ? (rp.z > 13.8 && rp.z < 26 ? inStore : rp.z < -13.8 && rp.z > -26 ? inSaloon : null) : null; for (const k of hideable) if (M[k] && !vis[k]) M[k].visible = true; if (ins) for (const k of ins) if (M[k]) M[k].visible = false; for (const g of grass.children) { const s = g.boundingSphere; g.visible = Math.hypot(s.center.x - rp.x, s.center.z - rp.z) - s.radius < 37; }
    wires.userData.u.uPx.value = ctx.pointScale || 600; motion.chuck.obj.visible = rp.x < -10; fx.update(dt, t, state); motion.update(dt, t, u, vel, state); mill.update(dt, t, U.uGust.value); if (life.animals) life.animals.update(dt, t, u, vel, state); if (life.people) life.people.update(dt, t, u, vel, state);
  }
  // draw everything once, very small, while loading: no geometry, picture or shader reaches the graphics chip in the middle of the ride
  try { const back = [], rt = new THREE.WebGLRenderTarget(4, 4), xr = renderer.xr.enabled; scene.traverse(o => { if (o.isMesh || o.isPoints) { for (let q = o; q && q !== scene; q = q.parent) if (!q.visible) { back.push([q, 'visible', false]); q.visible = true; } if (o.frustumCulled) { back.push([o, 'frustumCulled', true]); o.frustumCulled = false; } } }); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.xr.enabled = xr; rt.dispose(); for (const [o, k, v] of back) o[k] = v; } catch (e) { console.warn('[west] warm-up', e); }
  window.__west = { U, town, land, grass, fx, motion, mill, life, env, light, scene, L, buildMs: performance.now() - t0, len: ROUTE_LEN }; prog(0.98);
  return { update, cullables };
}

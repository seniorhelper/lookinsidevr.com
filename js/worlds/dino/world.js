// LookInsideVR world: "Inside the Time of the Dinosaurs". Contract: /WORLD-API.md (module-only world).
// Real scale: 1 unit = 1 m. Scenery: scenery.js. Animals: life/ (the ride works without them).
import * as THREE from 'three';
import { routePoints, STOP_AT, ROUTE, groundH } from './path.js';
import { ANCHORS, HERD_PATHS, LIGHT, SCALE } from './anchors.js';
import { STOPS, MISSIONS, BADGE, FINDS, CLUES } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { buildScenery } from './scenery.js';

// where each stop sits along the closed route (0..1 by arc length)
const stopU = (() => { const c = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'catmullrom', 0.5); c.arcLengthDivisions = 1600; const L = c.getLengths(1600), n = ROUTE.length; return STOP_AT.map(i => L[Math.round(i / n * 1600)] / L[1600]); })();
STOPS.forEach((s, i) => { s.u = stopU[i]; const a = Object.values(ANCHORS)[i]; if (a) s.look = a.pos; });   // the seat turns towards each stop's animal

export default {
  id: 'dino', name: 'Inside the Time of the Dinosaurs', short: 'Dinosaurs', page: '/inside-the-time-of-the-dinosaurs/',
  blurb: 'Float through a Late Jurassic morning in Colorado, 150 million years ago. Meet Stegosaurus among the ferns, watch Diplodocus walk by, rise into the treetops to look a Brachiosaurus in the eye, and read fresh footprints in the mud.',
  introTitle: 'You are 150 million years back in time', introBody: 'This is the Late Jurassic, right where Morrison, Colorado is today. The air is warm and damp, a wide river winds across the plain, and there is no grass and not one flower. Follow the animal path through the ferns and meet the locals at their real size.', introFun: 'I am small, fast and older than your whole family tree. Follow me!',
  guide: { name: 'Skimmer', shape: 'orb', color: 0x7fd6c8 }, audio: { whoosh: 340, drone: 62, heartbeat: false, sparkle: 'none', whooshVol: 0.35, droneVol: 0 }, uiAccent: '#8a5a22',
  gradient: [[0, '#8fae9c'], [0.25, '#4f7a3a'], [0.5, '#a98a52'], [0.8, '#8fb4cc'], [1, '#8fae9c']], map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From the river plain to the treetops and back. Thanks for visiting the Late Jurassic!', events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#dfeaff', '#6b5a34'], lamp: '#ffe6b0', rim: '#8a5a22', membrane: '#2a2a14', accent: '#c79a4a',
  stops: STOPS, path: routePoints, tubeRadius: 3, chamberRadius: 12, fog: '#b9c6bf', fogDensity: 0.0042, particles: [], ownsScene: true, exposure: 1.1, far: 1400, scale: 1.4, boom: [5, 1.2], missions: MISSIONS, badge: BADGE, build
};

async function build(ctx) {
  const t0 = performance.now(), prog = p => { try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } }, tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const { scene, camera, renderer, ENV } = ctx, uTime = ENV.uTime; prog(0.05);
  const sc = await buildScenery(ctx, { uTime, prog, tick }); let life = null;
  if (!/[?&]nolife=1/.test(location.search)) try { const { buildLife } = await import('./life/index.js' + new URL(import.meta.url).search); life = await buildLife(ctx, { ANCHORS, HERD_PATHS, groundH, SCALE, LIGHT, uniforms: { uTime }, quality: ctx.quality ?? 1, envMap: sc.env, U: sc.U, trees: sc.trees }); } catch (e) { console.warn('[dino] animals unavailable', e); }
  let between = null; if (life && life.rigs) try { const { buildBetween } = await import('./between.js'); between = buildBetween(ctx, life); } catch (e) { console.warn('[dino] path animals unavailable', e); }
  prog(0.95); await tick();
  const target = (obj, d, radius, range) => { try { ctx.game.target(obj, { tag: d[0], label: d[1], fact: d[2], radius, range }); } catch (e) { /* older engine */ } };
  if (ctx.game && ctx.game.target) { for (const o of [...((life && life.targets) || []), ...((between && between.targets) || [])]) { const k = Object.keys(FINDS).find(q => o.id.toLowerCase().startsWith(q)); if (k) target(o.obj, FINDS[k], o.radius || 1, 60); } for (const o of sc.targets || []) if (CLUES[o.id]) target(o.obj, CLUES[o.id], o.radius || 0.4, o.range || 14); }
  try { renderer.compile(scene, camera); scene.traverse(o => { const m = o.material; if (m) for (const k of ['map', 'normalMap']) if (m[k]) renderer.initTexture(m[k]); }); for (const x of sc.extraTex || []) renderer.initTexture(x); } catch (e) { /* the first frame does it */ }
  const cw = new THREE.Vector3(), cullables = (life && life.cullables) || [];
  window.__dino = { sc, life, between, buildMs: performance.now() - t0, ANCHORS };
  function update(dt, t, u, riderVel, state) { dt = Math.min(dt, 0.1); camera.getWorldPosition(cw); sc.update(dt, t, u, riderVel, state, cw); if (life) life.update(dt, t, u, riderVel, state); if (between) between.update(dt, t, u); }
  return { update, cullables };
}

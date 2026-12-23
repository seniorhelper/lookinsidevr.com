// LookInsideVR world: "Inside a Garden". Contract: /WORLD-API.md (module-only world).
// The rider is a bug about 1 cm tall. 1 m in the world = 1 cm in the garden. Scenery: scenery.js. Animals: bugs/.
import * as THREE from 'three';
import { routePoints, STOP_AT, ROUTE, SCALE } from './path.js';
import { ANCHORS, LIGHT, BIGLEAF } from './anchors.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { buildScenery } from './scenery.js';

// where each stop sits along the closed route (0..1 by arc length)
const stopU = (() => { const c = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'catmullrom', 0.5); c.arcLengthDivisions = 1600; const L = c.getLengths(1600), n = ROUTE.length; return STOP_AT.map(i => L[Math.round(i / n * 1600)] / L[1600]); })();
STOPS.forEach((s, i) => { s.u = stopU[i]; });

export default {
  id: 'garden', name: 'Inside a Garden', short: 'Garden', page: '/inside-a-garden/',
  blurb: 'Shrink to the size of a bug. Walk between crumbs of soil, cross an ant trail, climb a stem past a ladybug, meet a snail and a spider in her dewy web, then fly over the flowers.',
  introTitle: 'You are the size of a bug', introBody: 'It is early morning in the garden and you are 1 centimeter tall. Grass blades tower over you and the soil is a field of boulders. Follow the trail along the ground, up a stem, and out over the flowers.', introFun: 'Everyone here is busy. Stay close and look around!',
  guide: { name: 'Dewey', shape: 'drop', color: 0xbfe6ff }, audio: { whoosh: 420, drone: 72, heartbeat: false, sparkle: 'none' }, uiAccent: '#3f7d2a',
  gradient: [[0, '#6b4a2c'], [0.25, '#5f8a32'], [0.5, '#8fbf4a'], [0.8, '#7fb0e0'], [1, '#6b4a2c']], map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From the dirt to the daisies and back. Thanks for visiting the garden!', events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#dfeaff', '#6b5a34'], lamp: '#ffe6b0', rim: '#3f7d2a', membrane: '#2a2a14', accent: '#8fbf4a',
  stops: STOPS, path: routePoints, tubeRadius: 3, chamberRadius: 12, fog: '#a9b38a', fogDensity: 0.006, particles: [], ownsScene: true, exposure: 1.2, far: 900, scale: 1.6, boom: [6, 1.6], missions: MISSIONS, badge: BADGE, build
};

async function build(ctx) {
  const t0 = performance.now(), prog = p => { try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } }, tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const { scene, camera, renderer, ENV } = ctx, uTime = ENV.uTime; prog(0.05);
  const sc = await buildScenery(ctx, { uTime, prog, tick }); let bugs = null;
  try { const { buildBugs } = await import('./bugs/index.js' + new URL(import.meta.url).search); bugs = await buildBugs(ctx, { ANCHORS, SCALE, LIGHT, uniforms: { uTime }, quality: ctx.quality ?? 1, envMap: sc.env, leafY: sc.leafY, webSway: () => 0 }); } catch (e) { console.warn('[garden] animals unavailable', e); }
  prog(0.95); await tick();
  if (bugs && bugs.targets && ctx.game && ctx.game.target) for (const o of bugs.targets) { const k = Object.keys(FINDS).find(q => o.id.toLowerCase().startsWith(q)); if (!k) continue; const [tag, label, fact] = FINDS[k]; try { ctx.game.target(o.obj, { tag, label, fact, radius: o.radius || 1.4, range: 30 }); } catch (e) { /* older engine */ } }
  // compile every shader and upload every texture before the ride starts
  try { renderer.compile(scene, camera); scene.traverse(o => { const m = o.material; if (m) for (const k of ['map', 'normalMap', 'matcap', 'roughnessMap']) if (m[k]) renderer.initTexture(m[k]); }); for (const k of ['uShade', 'uVeins']) renderer.initTexture(sc.U[k].value); } catch (e) { /* the first frame does it */ }
  const cw = new THREE.Vector3(), cullables = (bugs && bugs.cullables) || [];
  window.__garden = { sc, bugs, buildMs: performance.now() - t0, ANCHORS };
  function update(dt, t, u, riderVel, state) { dt = Math.min(dt, 0.1); camera.getWorldPosition(cw); sc.moteU.uC.value.copy(cw); if (ctx.pointScale) sc.moteU.uScale.value = ctx.pointScale; sc.lod(cw); if (bugs) bugs.update(dt, t, u, riderVel, state); }
  return { update, cullables };
}

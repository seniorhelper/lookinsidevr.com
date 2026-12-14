// LookInsideVR world: "Shrink to the Size of an Atom".
// A shrink pod rides from a pinch of salt on a desk, down through the salt crystal, a drop of water, one atom's
// electron clouds, the empty space inside the atom, the nucleus and the inside of a proton, to a quiet quantum lab,
// then grows back out to the desk. Eight sets on one big loop, joined by glowing "scale portal" transitions.
// Every asset is made here in code (procedural textures, geometry and shaders). Facts: see FACTS-SOURCES.md.
import * as THREE from 'three';
import { SETS, routePoints } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { MAP_STOPS, drawMap } from './map.js';
import { rng, glowTex } from './tex.js';
import { buildTransitions, TCOL } from './transitions.js';
import { buildAvatar } from './avatar.js';
import { buildDesk, LAMP } from './sets/desk.js';
import { buildLattice } from './sets/lattice.js';
import { buildWater } from './sets/water.js';
import { buildAtom } from './sets/atom.js';
import { buildEmpty } from './sets/empty.js';
import { buildNucleus } from './sets/nucleus.js';
import { buildProton } from './sets/proton.js';
import { buildLab } from './sets/lab.js';

const BUILDERS = [buildDesk, buildLattice, buildWater, buildAtom, buildEmpty, buildNucleus, buildProton, buildLab];

// mood of each set: fog/background color + density, key light (color, intensity, local direction), fill, hemisphere, exposure
const MOOD = [
  { fog: 0x2b2219, d: 0.0075, key: 0xffe0b4, kI: 3.4, kd: [LAMP.x, LAMP.y, LAMP.z], fill: 0x8fb0ff, fI: 0.55, sky: 0xfff0dd, gnd: 0x3a2a1c, hI: 0.55, exp: 0.95 },
  { fog: 0x140d28, d: 0.025, key: 0xffffff, kI: 2.4, kd: [-0.3, 0.8, -0.5], fill: 0x7a5cff, fI: 0.9, sky: 0xbfb0ff, gnd: 0x10301a, hI: 0.5, exp: 1.0 },
  { fog: 0x072a40, d: 0.03, key: 0xd6f2ff, kI: 2.1, kd: [0.2, 0.9, -0.3], fill: 0x2a8cff, fI: 0.8, sky: 0x9fdcff, gnd: 0x06202e, hI: 0.6, exp: 1.0 },
  { fog: 0x03070f, d: 0.012, key: 0xffffff, kI: 1.3, kd: [0.4, 0.7, 0.5], fill: 0x6affd8, fI: 0.45, sky: 0x203448, gnd: 0x000000, hI: 0.35, exp: 1.05 },
  { fog: 0x020309, d: 0.006, key: 0xffe8c8, kI: 1.1, kd: [0.3, 0.9, 0.2], fill: 0x7fa0ff, fI: 0.3, sky: 0x1a2030, gnd: 0x000000, hI: 0.3, exp: 1.05 },
  { fog: 0x170805, d: 0.02, key: 0xffd2a0, kI: 2.5, kd: [-0.4, 0.8, -0.3], fill: 0x7fb4ff, fI: 1.0, sky: 0x402018, gnd: 0x000208, hI: 0.4, exp: 1.0 },
  { fog: 0x14051c, d: 0.02, key: 0xffffff, kI: 1.3, kd: [0.2, 0.9, 0.3], fill: 0xff80d0, fI: 0.6, sky: 0x301030, gnd: 0x000000, hI: 0.3, exp: 1.0 },
  { fog: 0x0b0f1a, d: 0.012, key: 0xdfe8ff, kI: 1.9, kd: [-0.3, 0.85, 0.4], fill: 0x9fd8ff, fI: 0.6, sky: 0x8090b0, gnd: 0x101418, hI: 0.5, exp: 1.0 }
];

let SHARED = null;   // what avatar() needs from build(): the time uniform and the environment map

function envMap(pmrem) {
  // a soft studio: dark gradient room with a warm softbox above and two cool strips, so glass and metal have something to reflect
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(0.05, 0.04, 0.06), vec3(0.32, 0.36, 0.48), smoothstep(-0.4, 0.9, y)); gl_FragColor = vec4(c, 1.0); }' }));
  s.add(room);
  const box = (w, h, col, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(30, 18, new THREE.Color(0xfff0d8).multiplyScalar(4), -10, 40, -14);
  box(40, 4, new THREE.Color(0x9fd8ff).multiplyScalar(2), 40, 8, 10);
  box(40, 4, new THREE.Color(0xc0a8ff).multiplyScalar(1.6), -38, 4, 20);
  const tex = pmrem.fromScene(s, 0.04).texture;
  s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return tex;
}

async function build(ctx) {
  const { scene, renderer, frameAt, mkF, L } = ctx;
  const uTime = { value: 0 };
  ctx.progress(0.02); await ctx.tick();
  const env = envMap(ctx.pmrem); scene.environment = env;
  SHARED = { uTime, env };
  const glow = glowTex();
  // lights: one key + one fill (the only two dynamic lights) + hemisphere
  const key = new THREE.DirectionalLight(0xffffff, 2), fill = new THREE.DirectionalLight(0xffffff, 0.6), hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.4);
  scene.add(key, fill, hemi);
  if (!(scene.fog instanceof THREE.FogExp2)) scene.fog = new THREE.FogExp2(MOOD[0].fog, MOOD[0].d);
  if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color(MOOD[0].fog);

  /* ---------- the eight sets ---------- */
  const f = mkF(), v = new THREE.Vector3(), sets = [], sparkles = [], stats = {}, cloudCenters = [];
  for (let k = 0; k < SETS.length; k++) {
    const S = SETS[k], g = new THREE.Group(); g.name = 'set-' + S.id;
    g.position.set(S.cx, 0, S.cz); g.rotation.y = S.yaw; scene.add(g); g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    // path samples in the set's local frame, from the previous transition's middle to the next one's
    const prev = SETS[(k + SETS.length - 1) % SETS.length], ua = k === 0 ? prev.uMid - 1 : prev.uMid, ub = S.uMid, n = Math.ceil((ub - ua) * L / 0.6);
    const LP = new Float32Array((n + 1) * 3);
    for (let i = 0; i <= n; i++) { frameAt(ua + (ub - ua) * i / n, f); v.copy(f.pos).applyMatrix4(inv); LP[i * 3] = v.x; LP[i * 3 + 1] = v.y; LP[i * 3 + 2] = v.z; }
    frameAt(S.uStop, f); const sp = f.pos.clone().applyMatrix4(inv), st = f.T.clone().transformDirection(inv); st.y = 0; st.normalize();
    const right = new THREE.Vector3().crossVectors(st, new THREE.Vector3(0, 1, 0)).normalize();
    const K = {
      g, LP, R: rng(1000 + k * 77), uTime, env, glow, sparkles, stats, cloudCenters, stopL: [sp.x, sp.y, sp.z], fog: scene.fog,
      tick: () => ctx.tick(),
      place(m, ahead, up, lat) { m.position.copy(sp).addScaledVector(st, ahead).addScaledVector(right, lat || 0); m.position.y += up;
        m.rotation.set(0, Math.atan2(sp.x - st.x * 6 - m.position.x, sp.z - st.z * 6 - m.position.z), 0); },
      target(obj, tag, radius, range, kind) {
        if (!ctx.game) return; const fd = FINDS[kind] || FINDS[tag] || { label: tag, fact: '' };
        ctx.game.target(obj, { tag, label: fd.label, fact: fd.fact, radius, range });
      }
    };
    const api = await BUILDERS[k](K);
    sets.push({ g, api, a: ua, b: ub });
    ctx.progress(0.08 + 0.8 * (k + 1) / SETS.length); await ctx.tick();
  }
  // electron clouds need the atom's world position and rotation
  scene.updateMatrixWorld(true);
  const q = new THREE.Quaternion(), m3 = new THREE.Matrix3();
  cloudCenters.forEach(([mat, obj]) => { obj.getWorldPosition(mat.uniforms.uC.value); obj.getWorldQuaternion(q);
    m3.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)).transpose(); mat.uniforms.uInv.value.copy(m3); });

  /* ---------- transitions ---------- */
  const TR = buildTransitions(ctx, uTime, sparkles, rng(4242));
  TR.list.forEach(o => scene.add(o.g));
  ctx.progress(0.94); await ctx.tick();

  /* ---------- mood table along the ride (fog, lights, exposure), blended through each transition ---------- */
  const NS = 2048, W = 19, TAB = new Float32Array((NS + 1) * W), c = new THREE.Color(), dir = new THREE.Vector3();
  const moodVec = (k, out) => { const M = MOOD[k], S = SETS[k];
    c.set(M.fog); out[0] = c.r; out[1] = c.g; out[2] = c.b; out[3] = M.d;
    c.set(M.key); out[4] = c.r * M.kI; out[5] = c.g * M.kI; out[6] = c.b * M.kI;
    dir.set(M.kd[0], M.kd[1], M.kd[2]).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), S.yaw); out[7] = dir.x; out[8] = dir.y; out[9] = dir.z;
    c.set(M.fill); out[10] = c.r * M.fI; out[11] = c.g * M.fI; out[12] = c.b * M.fI;
    c.set(M.sky); out[13] = c.r; out[14] = c.g; out[15] = c.b; c.set(M.gnd); out[16] = (c.r + c.g + c.b) / 3; out[17] = M.hI; out[18] = M.exp; return out; };
  const glowVec = (k, out) => { moodVec(k, out); c.set(TCOL[k]).multiplyScalar(0.36); out[0] = c.r; out[1] = c.g; out[2] = c.b; out[3] = 0.09;
    out[13] = c.r * 2; out[14] = c.g * 2; out[15] = c.b * 2; out[17] = 0.8; return out; };
  const A = new Array(W).fill(0), B = new Array(W).fill(0), Gv = new Array(W).fill(0);
  const ssf = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  for (let i = 0; i <= NS; i++) {
    const u = i / NS; let k = SETS.length - 1;
    for (let j = 0; j < SETS.length; j++) if (u >= SETS[j].u0 && (j === SETS.length - 1 || u < SETS[j + 1].u0)) { k = j; break; }
    const S = SETS[k], nk = (k + 1) % SETS.length, u1 = S.u1, um = S.uMid, u2 = k === SETS.length - 1 ? 1 : SETS[nk].u0;
    moodVec(k, A); glowVec(k, Gv); moodVec(nk, B);
    const pre = u1 - 10 / L;   // start easing into the haze 10 m before the set ends
    let out;
    if (u < pre) out = A;
    else if (u < um) { const w = ssf((u - pre) / (um - pre)); out = A.map((x, j) => x + (Gv[j] - x) * w); }
    else { const w = ssf((u - um) / (u2 - um)); out = Gv.map((x, j) => x + (B[j] - x) * w); }
    for (let j = 0; j < W; j++) TAB[i * W + j] = out[j];
  }

  /* ---------- culling: exactly one set at a time, swapped inside the thick haze at each transition's middle ---------- */
  const wrapU = u => u - Math.floor(u);
  const inRange = (u, a, b) => { u = wrapU(u); const a2 = wrapU(a), b2 = wrapU(b); return a2 <= b2 ? u >= a2 && u < b2 : u >= a2 || u < b2; };
  const cullables = sets.map(s => ({ obj: s.g, test: u => inRange(u, s.a, s.b) }));
  // portal rings fade in between 70 and 45 m (shader), so their group switches on 90 m ahead, never in plain view
  TR.list.forEach(o => cullables.push({ obj: o.g, test: u => inRange(u, o.ua - 90 / L, o.ub + 30 / L) }));

  ctx.onQuality(qv => { sets.forEach(s => s.api.quality && s.api.quality(qv)); TR.quality(qv); });
  if (ctx.quality < 1) { sets.forEach(s => s.api.quality && s.api.quality(ctx.quality)); TR.quality(ctx.quality); }
  ctx.progress(1);

  const fog = scene.fog, bg = scene.background;
  let o0 = 0, o1 = 0, w = 0;
  const L_ = j => TAB[o0 + j] + (TAB[o1 + j] - TAB[o0 + j]) * w;
  return {
    cullables,
    update(dt, t, u) {
      uTime.value = t;
      const x = wrapU(u) * NS, i = Math.floor(x); w = x - i; o0 = i * W; o1 = Math.min(i + 1, NS) * W;
      fog.color.setRGB(L_(0), L_(1), L_(2)); fog.density = L_(3); bg.copy(fog.color);
      key.color.setRGB(L_(4), L_(5), L_(6)); key.intensity = 1; key.position.set(L_(7) * 100, L_(8) * 100, L_(9) * 100);
      fill.color.setRGB(L_(10), L_(11), L_(12)); fill.intensity = 1; fill.position.set(-L_(7) * 100, 30, -L_(9) * 100);
      hemi.color.setRGB(L_(13), L_(14), L_(15)); const gg = L_(16); hemi.groundColor.setRGB(gg, gg, gg); hemi.intensity = L_(17);
      renderer.toneMappingExposure = L_(18);
      const ps = ctx.pointScale; for (let j = 0; j < sparkles.length; j++) sparkles[j].uniforms.uPS.value = ps;
      for (let j = 0; j < sets.length; j++) if (sets[j].g.visible) sets[j].api.update(dt, t);
    }
  };
}

export default {
  id: 'atom', name: 'Shrink to the Size of an Atom', short: 'Atom', page: '/inside-an-atom/',
  blurb: 'Shrink from a grain of salt to the inside of a proton. Glide through a salt crystal, a drop of water, glowing electron clouds and the tiny nucleus, then grow back.',
  introTitle: 'You are about to shrink',
  introBody: 'You sit in a glass shrink pod on a desk beside a pinch of table salt. Your pod will shrink you down, level by level, until you reach the inside of a proton, and then grow you back. Calm, slow and family friendly. The colors and shapes you see are a way to picture atoms, not what they really look like.',
  introFun: "Hi, I'm Qubie, your pod's quantum know-it-all. Well, know-most-of-it. Ready to get small?",
  guide: { name: 'Qubie', shape: 'ember', color: 0x7a5cff },
  audio: { whoosh: 420, drone: 52, heartbeat: false, sparkle: 'chime' },
  uiAccent: '#7a5cff',
  gradient: [[0, '#d9b98a'], [0.12, '#4a3a8a'], [0.25, '#1f6a9a'], [0.38, '#0d3a4a'], [0.5, '#0a0c1a'], [0.64, '#5a2a1a'], [0.76, '#4a1a5a'], [0.88, '#1a2440'], [1, '#d9b98a']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return [...MAP_STOPS, MAP_STOPS[0]]; } },
  lap: false, lapDone: '', events: [], pattern: 'fiber', pulse: false, radial: 16,
  hemi: ['#cfd8ff', '#1a1420'], lamp: '#ffe0b4', rim: '#7a5cff', membrane: '#1a1430', accent: '#6affd8',
  stops: STOPS,
  path: routePoints, tubeRadius: 2.5, chamberRadius: 12,
  fog: '#2b2219', fogDensity: 0.0075,
  far: 400,
  particles: [],
  exposure: 0.95,
  ownsScene: true,
  scale: 1,
  missions: MISSIONS, badge: BADGE,
  build,
  avatar(ctx) {
    const uT = SHARED ? SHARED.uTime : { value: 0 }, env = SHARED ? SHARED.env : null;
    const a = buildAvatar(ctx, uT, env);
    return { obj: a.obj, update(dt, t, speed) { a.update(dt, t, speed); } };
  }
};

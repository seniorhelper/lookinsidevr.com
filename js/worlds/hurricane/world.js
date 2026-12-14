// LookInsideVR world: "Inside a Hurricane".
// The rider flies a small weather-research glider through the life of a hurricane: a warm tropical sea at sunrise,
// towering cumulus, the spiral rain bands, through the eyewall into the calm eye, up over the top of the whole storm,
// and on to landfall, where it fades over the coast. Six sets on one loop, joined by "fly through a cloud" transitions
// (thick white haze that hides each swap). One sky and one ocean follow the rider and take their colours from a mood
// table along the ride, so the light changes smoothly from set to set. Every asset is made here in code.
// Facts: see FACTS-SOURCES.md. The storm is shrunk to fit one ride; sizes and speeds are not to scale.
import * as THREE from 'three';
import { SETS, routePoints, LEN } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { MAP_STOPS, drawMap } from './map.js';
import { rng, noise3, puffAtlas, noiseTex, oceanNormal, foamTex, fbmField, toTex } from './tex.js';
import { makePuffs, wallTex } from './clouds.js';
import { skyDome, oceanMesh } from './sky.js';
import { rain, motes } from './fx.js';
import { buildAvatar } from './avatar.js';
import { buildSea } from './sets/sea.js';
import { buildTowers } from './sets/towers.js';
import { buildBands } from './sets/bands.js';
import { buildEye } from './sets/eye.js';
import { buildAbove } from './sets/above.js';
import { buildLand } from './sets/land.js';

const BUILDERS = [buildSea, buildTowers, buildBands, buildEye, buildAbove, buildLand];

/* ---------- moods ----------
   Colours are hex, "x" fields are intensities. sun = direction in the set's local frame (+x ahead, +z right, +y up).
   wind = local direction and strength (foam streaks, rain slant). */
const BASE = { fog: 0xcfe2f2, d: 0.0016, skyFog: 0, sun: [0.35, 0.62, 0.7], sunC: 0xfff1dc, sunX: 4.2, lit: 0xfff6ea, litX: 2.4, shade: 0x7f93b2, shadeX: 1, base: 0xaab4c4,
  zen: 0x2f6fc4, hor: 0xcfe4f4, glow: 0xfff0d0, glowX: 1.2, disk: 4, horFog: 0.8, dip: 0, limb: 0, deep: 0x0a5a7a, scat: 0x2fb4a8, amp: 0.6, foam: 0.12, spec: 1,
  oceanY: 0, curve: 0, fill: 0x8fb0e0, fillX: 0.6, hSky: 0xdfeaff, hGnd: 0x2a4a5a, hX: 0.6, exp: 0.92, silver: 1.1, dark: 0, rain: 0, mist: 0, up: 0, wind: [0.3, 0.4] };
const M = o => ({ ...BASE, ...o });
const SEA = M({ fog: 0xe9b48f, d: 0.0011, sun: [0.82, 0.13, -0.56], sunC: 0xffb070, sunX: 4, lit: 0xffc49a, litX: 2.2, shade: 0x7d7fa8, shadeX: 0.9, base: 0xb0a0b8,
  zen: 0x3c6fb0, hor: 0xf6b98a, glow: 0xffb066, glowX: 1.6, disk: 6, horFog: 0.85, deep: 0x0c4a66, scat: 0x2fb4a8, amp: 0.45, foam: 0.05,
  fill: 0x7f9cd8, fillX: 0.7, hSky: 0xffd3b0, hGnd: 0x1a4a5a, hX: 0.7, exp: 0.95, silver: 1.4, mist: 1, wind: [0.25, 0.35] });
const TOWERS = M({ mist: 0.2, up: 1 });
const BANDS = M({ fog: 0x7d8a96, d: 0.0034, sun: [-0.3, 0.55, 0.78], sunC: 0xe8ecf2, sunX: 2.4, lit: 0xe2e8ee, litX: 1.6, shade: 0x4d5866, base: 0x5c6470,
  zen: 0x56687c, hor: 0x93a0ac, glow: 0xc8d0d8, glowX: 0.4, disk: 0, horFog: 1, deep: 0x123848, scat: 0x2a7a80, amp: 1.35, foam: 0.62, spec: 0.4,
  fill: 0x7088a0, fillX: 0.5, hSky: 0xa8b4c0, hGnd: 0x202a30, hX: 0.7, exp: 1.1, silver: 0.6, dark: 0.1, rain: 0.4, up: 0.3, wind: [0.5, 0.9] });
const EYESUN = [-0.38, 0.86, 0.34];
const WALL = M({ fog: 0x5d6a78, d: 0.028, skyFog: 0.85, sun: EYESUN, sunC: 0xdde4ec, sunX: 1.8, lit: 0xc8d0d8, litX: 1.3, shade: 0x3c4550, base: 0x4a525c,
  zen: 0x4a5868, hor: 0x6a7684, glow: 0x000000, glowX: 0, disk: 0, horFog: 1, deep: 0x10303e, scat: 0x2a6a70, amp: 1.9, foam: 0.9, spec: 0.3,
  fill: 0x6080a0, fillX: 0.5, hSky: 0x8a96a4, hGnd: 0x1a2228, exp: 1.18, silver: 0.3, dark: 0.15, rain: 1, wind: [0.6, 1.3] });
const WALLIN = M({ ...WALL, d: 0.0035, skyFog: 0.3, lit: 0xd8e0e8, litX: 1.6, shade: 0x46505c, sunX: 2.4, exp: 1.12, rain: 0.85, dark: 0.08 });
const EYE = M({ fog: 0xc5d6e6, d: 0.0006, sun: EYESUN, sunC: 0xfff6e8, sunX: 4.4, lit: 0xfffaf0, litX: 2.5, shade: 0x8296b0, base: 0x8a9aac,
  zen: 0x2a68c8, hor: 0xc5dcf0, glow: 0xfff4e0, glowX: 1.4, disk: 5, horFog: 0.7, deep: 0x0e4a64, scat: 0x2fa8a8, amp: 1.5, foam: 0.7,
  fill: 0x9ab8e8, hSky: 0xdfeaff, hGnd: 0x2a4050, hX: 0.65, exp: 0.92, silver: 1, wind: [0.15, 0.2] });
const EXIT = M({ ...WALL, fog: 0x9aa8b6, d: 0.004, skyFog: 0.2, lit: 0xe0e6ec, litX: 1.8, shade: 0x56606c, sunX: 2.6, amp: 1.7, rain: 0.3, exp: 1.05, dark: 0.05 });
const ABOVE = M({ fog: 0xb8cde6, d: 0.00045, sun: [-0.45, 0.72, 0.53], sunC: 0xfff8ec, sunX: 4.4, lit: 0xffffff, litX: 2.4, shade: 0x8a9cb8, base: 0xa0acc0,
  zen: 0x0d3a8a, hor: 0xa9c8ec, glow: 0xfff4e0, disk: 5, horFog: 1, dip: -0.06, limb: 1, deep: 0x0c3a5a, scat: 0x1a7090, amp: 0.8, foam: 0.2, spec: 0.6,
  oceanY: -700, curve: 6e-5, fill: 0x9ab8ff, hSky: 0xcfe0ff, hGnd: 0x3a4a5a, exp: 0.9, silver: 0.8 });
const LAND = M({ fog: 0xd9c3a6, d: 0.0013, sun: [0.6, 0.22, 0.77], sunC: 0xffd09a, sunX: 3.8, lit: 0xffe2c0, litX: 2.2, shade: 0x7a7a98, base: 0x9a8c90,
  zen: 0x4a78b4, hor: 0xefcfa6, glow: 0xffc080, glowX: 1.5, disk: 6, horFog: 0.85, deep: 0x0e4a5e, scat: 0x2fa0a0, amp: 0.9, foam: 0.35, oceanY: -0.4,
  fill: 0x8aa4d8, hSky: 0xffe6c8, hGnd: 0x3a4a2a, hX: 0.7, exp: 0.95, silver: 1.2, rain: 0.08, wind: [0.35, 0.45] });
const MAIN = [SEA, TOWERS, BANDS, EYE, ABOVE, LAND];                  // the mood each set is built for (its sun)
const FIRST = [SEA, TOWERS, BANDS, WALL, ABOVE, LAND];                // the mood each set starts with
const WHITE = [0xe6ddd6, 0xa8b2bc, 0x6c7884, 0xd6e0ea, 0xc8ccd0, 0xe0d8d0];   // haze colour of the transition after each set

const W = 64;   // floats per mood row
function moodRow(m, yaw, haze, out) {
  const c = new THREE.Color(), v = new THREE.Vector3(), ax = new THREE.Vector3(0, 1, 0); let o = 0;
  const col = (h, k = 1) => { c.set(h); out[o++] = c.r * k; out[o++] = c.g * k; out[o++] = c.b * k; };
  col(m.fog); out[o++] = m.d; out[o++] = m.skyFog;                                                 // 0-4
  v.set(...m.sun).normalize().applyAxisAngle(ax, yaw); out[o++] = v.x; out[o++] = v.y; out[o++] = v.z;   // 5-7
  col(m.sunC, m.sunX); col(m.lit, m.litX); col(m.shade, m.shadeX); col(m.base);                     // 8-19
  col(m.zen); col(m.hor); col(m.glow, m.glowX); out[o++] = m.disk; out[o++] = m.horFog; out[o++] = m.dip; out[o++] = m.limb;   // 20-32
  col(m.deep); col(m.scat); out[o++] = m.amp; out[o++] = m.foam; out[o++] = m.spec; out[o++] = m.oceanY; out[o++] = m.curve;   // 33-43
  col(m.fill, m.fillX); col(m.hSky); col(m.hGnd); out[o++] = m.hX;                                  // 44-53
  out[o++] = m.exp; out[o++] = m.silver; out[o++] = m.dark; out[o++] = m.rain; out[o++] = m.mist; out[o++] = m.up;   // 54-59
  v.set(m.wind[0], 0, m.wind[1]).applyAxisAngle(ax, yaw); out[o++] = v.x; out[o++] = v.z;         // 60-61
  out[o++] = haze; out[o++] = 0;                                                                   // 62-63
  return out;
}

let SHARED = null;   // what avatar() needs from build()

function envMap(pmrem) {
  // a soft outdoor sky: blue above, bright hazy horizon, dark sea below, a warm sun patch (glider paint, buoys, houses)
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 sky = mix(vec3(0.85, 0.88, 0.9), vec3(0.3, 0.5, 0.85), smoothstep(0.0, 0.8, y)); vec3 sea = mix(vec3(0.5, 0.58, 0.62), vec3(0.04, 0.16, 0.22), smoothstep(0.0, -0.4, y)); gl_FragColor = vec4(y > 0.0 ? sky : sea, 1.0); }' })));
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0d8).multiplyScalar(5), side: THREE.DoubleSide }));
  sun.position.set(-20, 38, 18); sun.lookAt(0, 0, 0); s.add(sun);
  const tex = pmrem.fromScene(s, 0.04).texture;
  s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return tex;
}

async function build(ctx) {
  const { scene, renderer, camera, frameAt, mkF, L } = ctx;
  ctx.progress(0.02); await ctx.tick();
  const env = envMap(ctx.pmrem); scene.environment = env;
  /* ---------- shared textures and uniforms ---------- */
  const tex = { noise: noiseTex(), normal: oceanNormal(), foam: foamTex() }; ctx.progress(0.08); await ctx.tick();
  tex.wall = wallTex(fbmField, toTex); const puffTex = puffAtlas(); ctx.progress(0.14); await ctx.tick();
  const V3 = () => ({ value: new THREE.Vector3() }), C3 = () => ({ value: new THREE.Color() }), F1 = v => ({ value: v });
  const U = { uTime: F1(0), uSunDir: V3(), uSkyZen: C3(), uSkyHor: C3(), uSunGlow: C3(), uLimb: F1(0), uSunDisk: F1(0), uHorFog: F1(0), uSkyFog: F1(0), uDip: F1(0),
    uSunC: C3(), uDeep: C3(), uScat: C3(), uAmp: F1(0.5), uFoam: F1(0), uOceanY: F1(0), uCurve: F1(0), uSpec: F1(1), uWind: { value: new THREE.Vector2(0.3, 0.3) },
    uWind3: V3(), uRain: F1(0), uCLit: C3(), uCShade: C3(), uCBase: C3(), uSilver: F1(1), uCDark: F1(0), uQ: F1(1), uPS: F1(400), uHaze: F1(0), puffTex };
  SHARED = { U, env, pitch: 0 };
  const n3 = noise3(901);
  /* ---------- lights: key (the sun) + fill, the only two dynamic lights, plus a hemisphere ---------- */
  const key = new THREE.DirectionalLight(0xffffff, 1), fill = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.5);
  scene.add(key, fill, hemi);
  if (!(scene.fog instanceof THREE.FogExp2)) scene.fog = new THREE.FogExp2(SEA.fog, SEA.d);
  if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color(SEA.fog);
  /* ---------- sky, ocean and the effects that travel with the rider ---------- */
  const sky = skyDome(U); scene.add(sky);
  const ocean = oceanMesh(U, tex); scene.add(ocean.mesh);
  const RAIN_N = 2600, rn = rain(RAIN_N, U); scene.add(rn.obj);
  const mist = motes(700, 40, 0.5, 0xffd8b0, U, { sunK: 1, drift: [0.5, 0.25, 0.2], floor: 0.3 }); scene.add(mist.obj);
  const updraft = motes(900, 36, 0.32, 0xe8f2ff, U, { sunK: 0.6, drift: [0.2, 1.4, 0.15] }); scene.add(updraft.obj);
  const MOTES = [[mist, 700], [updraft, 900]];
  ctx.progress(0.2); await ctx.tick();

  /* ---------- the six sets ---------- */
  const f = mkF(), v = new THREE.Vector3(), sets = [], sorters = [];
  const addSorter = (p, setIdx) => { sorters.push({ p, k: setIdx }); };
  for (let k = 0; k < SETS.length; k++) {
    const S = SETS[k], g = new THREE.Group(); g.name = 'set-' + S.id;
    g.position.set(S.cx, 0, S.cz); g.rotation.y = S.yaw; scene.add(g); g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const prev = SETS[(k + SETS.length - 1) % SETS.length], ua = k === 0 ? prev.uMid - 1 : prev.uMid, ub = S.uMid, n = Math.ceil((ub - ua) * L / 2);
    const LP = new Float32Array((n + 1) * 3);
    for (let i = 0; i <= n; i++) { frameAt(ua + (ub - ua) * i / n, f); v.copy(f.pos).applyMatrix4(inv); LP[i * 3] = v.x; LP[i * 3 + 1] = v.y; LP[i * 3 + 2] = v.z; }
    const dist = (x, y, z) => { let b = 1e18; for (let i = 0; i < LP.length; i += 3) { const dx = LP[i] - x, dy = LP[i + 1] - y, dz = LP[i + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < b) b = d; } return Math.sqrt(b); };
    const K = {
      g, R: rng(1000 + k * 77), U, env, tex, n3, dist, sunL: new THREE.Vector3(...MAIN[k].sun).normalize(),
      tick: () => ctx.tick(),
      // keep sun shafts (cones along the sun) well clear of the ride: no bright cone sweeping across the face
      clear(list, dir, margin = 40) { return list.filter(q => { for (let i = 0; i <= 24; i++) { const k = (i / 24 - 0.5) * q.len; if (dist(q.p.x + dir.x * k, q.p.y + dir.y * k, q.p.z + dir.z * k) < q.r1 + margin) return false; } return true; }); },
      puffs(list, opts) { if (!list.length) return null; const p = makePuffs(list, { ...opts, U }); g.add(p.mesh); addSorter(p, k); return p; },
      target(obj, tag, radius, range) {
        if (!ctx.game) return; const fd = FINDS[tag] || { label: tag, fact: '' };
        ctx.game.target(obj, { tag, label: fd.label, fact: fd.fact, radius, range });
      }
    };
    const api = await BUILDERS[k](K);
    sets.push({ g, api, a: ua, b: ub });
    ctx.progress(0.22 + 0.62 * (k + 1) / SETS.length); await ctx.tick();
  }
  scene.updateMatrixWorld(true);
  sorters.forEach(s => s.p.refresh());

  /* ---------- transitions: soft cloud puffs that drift past inside the white haze (they fade in with the haze) ---------- */
  const trs = [];
  { const R = rng(4242), tg = new THREE.Group(); tg.name = 'transitions'; scene.add(tg);
    for (let k = 0; k < SETS.length; k++) {
      const S = SETS[k], nx = SETS[(k + 1) % SETS.length], ua = S.u1, ub = k === SETS.length - 1 ? 1 + nx.u0 : nx.u0, list = [];
      const n = Math.round((ub - ua) * L / 2.2);
      for (let i = 0; i < n; i++) { frameAt(ua + (ub - ua) * R(), f); const side = R() < 0.5 ? -1 : 1, lat = side * (12 + R() * 22), up = (R() - 0.5) * 26;
        const hl = Math.hypot(f.T.x, f.T.z) || 1; v.copy(f.pos); v.x -= f.T.z / hl * lat; v.z += f.T.x / hl * lat; v.y += up;
        list.push({ x: v.x, y: v.y, z: v.z, s: 7 + R() * 8, rot: R() * 6.28, v: Math.floor(R() * 4), sh: 0.6 + R() * 0.4, h: 0.5, pri: R() * 0.8, am: 0.7 }); }
      const p = makePuffs(list, { U, name: 'transition-' + S.id, near: 10, opacityU: U.uHaze }); tg.add(p.mesh); addSorter(p, -1);
      trs.push({ obj: p.mesh, a: ua - 25 / L, b: ub + 25 / L });
    }
  }
  ctx.progress(0.9); await ctx.tick();

  /* ---------- mood table along the ride ---------- */
  const keys = [], row = (m, k, haze) => moodRow(m, SETS[k].yaw, haze, new Float32Array(W));
  for (let k = 0; k < SETS.length; k++) {
    const S = SETS[k], a = S.u0 + (k === 0 ? 0 : 12 / L), b = S.u1 - 12 / L;
    if (S.id === 'eye') {
      const P = S.uPts;
      keys.push([a, row(WALL, k, 0)], [P[2] - 8 / L, row(WALL, k, 0)], [P[3], row(WALLIN, k, 0)], [P[3] + 15 / L, row(WALLIN, k, 0)], [P[5], row(EYE, k, 0)], [P[8], row(EYE, k, 0)], [P[10], row(EXIT, k, 0)], [b, row(EXIT, k, 0)]);
    } else keys.push([a, row(MAIN[k], k, 0)], [b, row(MAIN[k], k, 0)]);
    // the haze between this set and the next: a blend of both, thick and white
    const nk = (k + 1) % SETS.length, last = S.id === 'eye' ? EXIT : MAIN[k], A = row(last, k, 1), B = row(FIRST[nk], nk, 1), Hh = new Float32Array(W);
    for (let j = 0; j < W; j++) Hh[j] = (A[j] + B[j]) / 2;
    const c = new THREE.Color(WHITE[k]); Hh[0] = c.r; Hh[1] = c.g; Hh[2] = c.b; Hh[3] = 0.055; Hh[4] = 1;
    const um = S.uMid + (k === SETS.length - 1 && S.uMid < S.u1 ? 1 : 0);
    keys.push([um - 9 / L, Hh], [um + 9 / L, Hh]);
  }
  keys.sort((p, q) => p[0] - q[0]);
  const NS = 4096, TAB = new Float32Array((NS + 1) * W), ssf = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const KK = [[keys[keys.length - 1][0] - 1, keys[keys.length - 1][1]], ...keys.map(k => [k[0] < 1 ? k[0] : k[0] - 1, k[1]]).sort((p, q) => p[0] - q[0])];
  KK.push([KK[1][0] + 1, KK[1][1]]);
  for (let i = 0; i <= NS; i++) { const u = i / NS; let j = 0; while (j < KK.length - 2 && KK[j + 1][0] <= u) j++;
    const [u0, A] = KK[j], [u1, B] = KK[j + 1], w = ssf((u - u0) / Math.max(1e-6, u1 - u0));
    for (let q = 0; q < W; q++) TAB[i * W + q] = A[q] + (B[q] - A[q]) * w; }

  /* ---------- culling: one set at a time, swapped inside the haze ---------- */
  const wrapU = u => u - Math.floor(u);
  const inRange = (u, a, b) => { u = wrapU(u); const a2 = wrapU(a), b2 = wrapU(b); return a2 <= b2 ? u >= a2 && u < b2 : u >= a2 || u < b2; };
  const cullables = sets.map(s => ({ obj: s.g, test: u => inRange(u, s.a, s.b) }));
  trs.forEach(t => cullables.push({ obj: t.obj, test: u => inRange(u, t.a, t.b) }));

  /* ---------- quality: fewer puffs (low-priority ones fade out), less rain and fewer motes ---------- */
  const setQ = q => { U.uQ.value = Math.max(0.3, q); rn.obj.geometry.instanceCount = Math.round(RAIN_N * (0.4 + 0.6 * q));
    MOTES.forEach(([m, n]) => m.obj.geometry.setDrawRange(0, Math.round(n * (0.4 + 0.6 * q)))); };
  ctx.onQuality(setQ); setQ(ctx.quality);
  ctx.progress(1);

  const fog = scene.fog, bg = scene.background, cam = new THREE.Vector3();
  let o0 = 0, o1 = 0, w = 0, rr = 0;
  const T = j => TAB[o0 + j] + (TAB[o1 + j] - TAB[o0 + j]) * w;
  const setC = (c, j) => c.setRGB(T(j), T(j + 1), T(j + 2));
  return {
    cullables,
    update(dt, t, u) {
      U.uTime.value = t;
      const x = wrapU(u) * NS, i = Math.floor(x); w = x - i; o0 = i * W; o1 = Math.min(i + 1, NS) * W;
      setC(fog.color, 0); fog.density = T(3); bg.copy(fog.color); U.uSkyFog.value = T(4);
      U.uSunDir.value.set(T(5), T(6), T(7)).normalize();
      setC(U.uSunC.value, 8); setC(U.uCLit.value, 11); setC(U.uCShade.value, 14); setC(U.uCBase.value, 17);
      setC(U.uSkyZen.value, 20); setC(U.uSkyHor.value, 23); setC(U.uSunGlow.value, 26); U.uSunDisk.value = T(29); U.uHorFog.value = T(30); U.uDip.value = T(31); U.uLimb.value = T(32);
      setC(U.uDeep.value, 33); setC(U.uScat.value, 36); U.uAmp.value = T(39); U.uFoam.value = T(40); U.uSpec.value = T(41); U.uOceanY.value = T(42); U.uCurve.value = T(43);
      key.color.copy(U.uSunC.value).multiplyScalar(0.8); key.position.copy(U.uSunDir.value).multiplyScalar(100);
      setC(fill.color, 44); fill.position.set(-U.uSunDir.value.x * 100, 40, -U.uSunDir.value.z * 100);
      setC(hemi.color, 47); setC(hemi.groundColor, 50); hemi.intensity = T(53);
      renderer.toneMappingExposure = T(54); U.uSilver.value = T(55); U.uCDark.value = T(56); U.uRain.value = T(57);
      mist.mat.uniforms.uAmt.value = T(58) * 0.6; updraft.mat.uniforms.uAmt.value = T(59) * 0.7;
      U.uWind.value.set(T(60), T(61)); U.uWind3.value.set(T(60) * 4, 0, T(61) * 4); U.uHaze.value = T(62);
      // sky and sea follow the rider (camera); rain and motes stay around it
      camera.getWorldPosition(cam);
      sky.matrix.makeTranslation(cam.x, cam.y, cam.z); sky.matrixWorldNeedsUpdate = true;
      ocean.mesh.position.set(cam.x, 0, cam.z);
      rn.setCenter(cam); mist.setCenter(cam); updraft.setCenter(cam);
      U.uPS.value = ctx.pointScale;
      // pitch for the glider (follows the climb and descent of the path)
      frameAt(u, f); SHARED.pitch = Math.asin(Math.max(-1, Math.min(1, f.T.y)));
      // back-to-front sort of a few visible cloud systems per frame (round robin)
      for (let n = 0, tries = 0; n < 3 && tries < sorters.length; tries++) { rr = (rr + 1) % sorters.length; const s = sorters[rr];
        if (!s.p.mesh.parent.visible || !s.p.mesh.visible) continue; s.p.sort(cam, t); n++; }
      for (let j = 0; j < sets.length; j++) if (sets[j].g.visible && sets[j].api.update) sets[j].api.update(dt, t);
    }
  };
}

export default {
  id: 'hurricane', name: 'Inside a Hurricane', short: 'Hurricane', page: '/inside-a-hurricane/',
  blurb: 'Fly a little weather-research glider through a hurricane: warm sea, towering clouds, spiral rain bands, through the eyewall into the calm eye, high over the top and on to landfall.',
  introTitle: 'You are about to fly into a hurricane',
  introBody: 'You sit in a small weather-research glider over a warm tropical sea at sunrise. You will follow one hurricane from the warm water that feeds it, through its rain bands and eyewall into the calm eye, up over the top, and on to where it fades over land. The storm is shrunk to fit one ride, so sizes and speeds are not to scale. Calm, slow and family friendly, with no lightning flashes.',
  introFun: "Hi, I'm Splash, a drop of seawater. I've been up there before. Several times. Let's go!",
  guide: { name: 'Splash', shape: 'drop', color: 0x1fb5ad },
  audio: { whoosh: 300, drone: 46, heartbeat: false, sparkle: 'bubble' },
  uiAccent: '#1fb5ad',
  gradient: [[0, '#e9b48f'], [0.12, '#8fc0e8'], [0.27, '#5d6a78'], [0.4, '#3c4550'], [0.5, '#2a68c8'], [0.7, '#0d3a8a'], [0.88, '#d9c3a6'], [1, '#e9b48f']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return [...MAP_STOPS, MAP_STOPS[0]]; } },
  lap: false, lapDone: '', events: [], pattern: 'fiber', pulse: false, radial: 16,
  hemi: ['#dfeaff', '#1a4a5a'], lamp: '#fff1dc', rim: '#1fb5ad', membrane: '#123848', accent: '#ff7a1e',
  stops: STOPS,
  path: routePoints, tubeRadius: 6, chamberRadius: 30,
  fog: '#e9b48f', fogDensity: 0.0011,
  far: 3600,
  particles: [],
  exposure: 0.95,
  ownsScene: true,
  scale: 1,
  boom: [6.5, 1.8],
  missions: MISSIONS, badge: BADGE,
  build,
  avatar(ctx) {
    const a = buildAvatar(SHARED ? SHARED.env : null);
    return { obj: a.obj, update(dt, t, speed) { a.update(dt, t, speed, SHARED ? SHARED.pitch : 0); } };
  }
};
export { LEN };

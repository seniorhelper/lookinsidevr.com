// LookInsideVR v2 — Inside an Ant Colony (red harvester ant, Pogonomyrmex barbatus). Contract: /WORLD-API.md
// Everything here is generated in code: ants, soil, grass, seeds, brood, light. Facts + sources: FACTS-SOURCES.md
import * as THREE from 'three';
import { EYE, routePoints } from './path.js';
import { STOPS } from './stops.js';
import { loadAntAssets, loadTex, antMaterial, hairMaterial, instanceGeo } from './ant.js';
import { Crowd, makeTrack, shadowTex } from './crowd.js';
import { rng, noise3, fbm3 } from './tex.js';
import { buildGround, buildGrains, soilMaterial, imagePixels, sampleSoilH } from './ground.js';
import * as PR from './props.js';

// the queen wears the worker's hair, reshaped like her body (swollen gaster, heavier mesosoma); mirrors qdeform() in ant_build.py
function queenHair(g) {
  const h = g.clone(), P = h.attributes.position = h.attributes.position.clone(), R = h.attributes.aRig, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < P.count; i++) { if (R.getX(i) > -0.5) continue; let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (z < -0.27) { x *= 1.3; y = 0.242 + (y - 0.242) * 1.3; z = -0.27 + (z + 0.27) * 1.42; }
    else if (z > -0.095 && z < 0.32) { y = 0.19 + (y - 0.19) * (1 + 0.24 * ss(0.17, 0.3, y)); x *= 1.14; }
    P.setXYZ(i, x, y, z); }
  return h;
}

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;

function antMap(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.24); g.addColorStop(0, '#cfe6ff'); g.addColorStop(1, '#fbe9c8');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h * 0.24);
  ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(w * 0.9, h * 0.06, w * 0.035, 0, 7); ctx.fill();
  const s = ctx.createLinearGradient(0, h * 0.22, 0, h); s.addColorStop(0, '#c99a6a'); s.addColorStop(1, '#6e4528');
  ctx.fillStyle = s; ctx.beginPath(); ctx.moveTo(0, h * 0.24); ctx.lineTo(w * 0.38, h * 0.24); ctx.quadraticCurveTo(w * 0.5, h * 0.19, w * 0.62, h * 0.24); ctx.lineTo(w, h * 0.24); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7f9a45'; ctx.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = i < 13 ? w * (0.02 + i * 0.022) : w * (0.66 + (i - 13) * 0.026); ctx.beginPath(); ctx.moveTo(x, h * 0.24); ctx.quadraticCurveTo(x + 4, h * 0.16, x + 9 * Math.sin(i), h * (0.1 + 0.04 * (i % 3))); ctx.stroke(); }
  ctx.strokeStyle = '#f3e1c8'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  const pth = [[0.5, 0.22], [0.45, 0.42], [0.22, 0.58], [0.72, 0.7], [0.5, 0.88], [0.5, 0.22]];
  ctx.beginPath(); pth.forEach((p, i) => i ? ctx.lineTo(p[0] * w, p[1] * h) : ctx.moveTo(p[0] * w, p[1] * h)); ctx.stroke();
  ctx.fillStyle = '#f6e7d2'; [[0.45, 0.42, 0.07], [0.22, 0.58, 0.11], [0.72, 0.7, 0.1], [0.5, 0.88, 0.13]].forEach(c => { ctx.beginPath(); ctx.ellipse(c[0] * w, c[1] * h, c[2] * w, c[2] * h * 0.32, 0, 0, 7); ctx.fill(); });
  ctx.fillStyle = '#b3814f'; for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.ellipse(w * (0.15 + (i * 0.37) % 0.7), h * (0.6 + ((i * 0.23) % 0.3)), 5, 3, 0, 0, 7); ctx.fill(); }
}

export default {
  id: 'ant', name: 'Inside an Ant Colony', short: 'Ant Colony', page: '/inside-an-ant-colony/',
  blurb: 'Shrink to the size of an ant. Follow Ruby, a red harvester ant, across her sunny nest disc, down the tunnels, past the seed granary and nursery, all the way to the queen.',
  introTitle: 'You are the size of an ant',
  introBody: 'Morning in the desert grassland. Pebbles are boulders, grass blades tower like trees, and a red harvester ant colony is waking up. Your guide will lead you underground to meet the queen. Calm, slow and family friendly.',
  introFun: "Hi, I'm Ruby, a red harvester ant. I fetch seeds for a living. Stay close and keep your antennae up!",
  guide: { name: 'Ruby', shape: 'drop', color: 0xb23a1c },
  audio: { whoosh: 260, drone: 46, heartbeat: false, sparkle: 'none' },
  uiAccent: '#b8461e',
  gradient: [[0, '#d9b98a'], [0.36, '#c99a6a'], [0.42, '#7a4a2c'], [0.93, '#5a3420'], [1, '#d9b98a']],
  map: { draw: antMap, stops: [[0.36, 0.2], [0.12, 0.2], [0.86, 0.2], [0.45, 0.42], [0.22, 0.58], [0.72, 0.7], [0.5, 0.88]], get route() { return this.stops; } },
  lap: false, lapDone: '', events: [], pattern: 'fiber', pulse: false, radial: 16,
  hemi: ['#cfe0f0', '#5a3a24'], lamp: '#ffd9a8', rim: '#7a4a2c', membrane: '#3a2414', accent: '#e0a060',
  stops: STOPS,
  path: routePoints, tubeRadius: 1.5, chamberRadius: 9,
  fog: '#e9d3b0', fogDensity: 0.011,
  particles: [],
  exposure: 0.82,
  ownsScene: true,
  build
};

/* ============================================================================================ */
async function build(ctx) {
  const T0 = performance.now();
  const { scene, rig, renderer, frameAt, mkF, wrap, arcDist, L, stops, ENV, camera } = ctx;
  const uTime = ENV.uTime, R = rng(1234), TT = [], progress = p => { TT.push(p + ':' + (performance.now() - T0).toFixed(0)); try { ctx.progress && ctx.progress(p); } catch (e) {} };
  const SUN = new THREE.Vector3(0.8, 0.34, -0.5).normalize();
  const TM = ctx.toneMappingSet || (renderer.toneMapping && renderer.toneMapping !== THREE.NoToneMapping) ? 1.5 : 1;
  // Blender-made assets (tools-ant/): ant LODs + hair + maps, tileable sand and soil sets
  const BASE = '/assets/ant/';
  const [A, sandA, sandN, soilA, soilN, soilPix] = await Promise.all([loadAntAssets(BASE, renderer), loadTex(BASE + 'sand_a.png', true, renderer, true), loadTex(BASE + 'sand_n.png', false, renderer, true),
    loadTex(BASE + 'soil_a.png', true, renderer, true), loadTex(BASE + 'soil_n.png', false, renderer, true), imagePixels(BASE + 'soil_a.png')]);
  progress(0.08);

  /* ---------- path samples ---------- */
  const NS = 1800, PX = new Float32Array(NS), PY = new Float32Array(NS), PZ = new Float32Array(NS), SX = new Float32Array(NS), SZ = new Float32Array(NS), TY = new Float32Array(NS);
  const f = mkF();
  for (let i = 0; i < NS; i++) { frameAt(i / NS, f); PX[i] = f.pos.x; PY[i] = f.pos.y; PZ[i] = f.pos.z; const l = Math.hypot(f.T.x, f.T.z) || 1; SX[i] = -f.T.z / l; SZ[i] = f.T.x / l; TY[i] = f.T.y; }
  const idxU = u => Math.floor(wrap(u) * NS) % NS;
  const pathY = u => PY[idxU(u)];
  const surfIdx = []; for (let i = 0; i < NS; i += 3) if (PY[i] > -1.0) surfIdx.push(i);
  const GC = 6, grid = new Map(), gkey = (gx, gz) => gx * 1000 + gz;
  surfIdx.forEach(i => { const k = gkey(Math.floor(PX[i] / GC), Math.floor(PZ[i] / GC)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const _pd = [0, 0];
  function pathDist2D(x, z) { const gx = Math.floor(x / GC), gz = Math.floor(z / GC); let best = 1e9, bi = surfIdx[0];
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) { const c = grid.get(gkey(gx + ox, gz + oz)); if (!c) continue; for (let k = 0; k < c.length; k++) { const i = c[k], dx = PX[i] - x, dz = PZ[i] - z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } } }
    if (best > GC * GC) { best = Math.min(best, 400); }
    _pd[0] = Math.sqrt(best); _pd[1] = bi; return _pd; }

  /* ---------- environment map (PMREM) for chitin, dew and seeds ---------- */
  const pmrem = ctx.pmrem || new THREE.PMREMGenerator(renderer);
  const skyU = { uSun: { value: SUN }, uTop: { value: new THREE.Color('#5f93d1') }, uHor: { value: new THREE.Color('#f3dcb2') }, uLow: { value: new THREE.Color('#9b7048') }, uGlow: { value: 1 } };
  const skyVert = `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.9999; }`;
  const skyFrag = `varying vec3 vD; uniform vec3 uSun, uTop, uHor, uLow; uniform float uGlow;
    void main(){ vec3 d = normalize(vD); float y = d.y;
      vec3 c = y > 0.0 ? mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.55)) : mix(uHor, uLow, clamp(-y * 6.0, 0.0, 1.0));
      float s = max(dot(d, uSun), 0.0); c += vec3(1.0, 0.85, 0.6) * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.6) * uGlow + vec3(1.0, 0.97, 0.9) * smoothstep(0.9993, 0.9997, s) * 3.0 * uGlow;
      gl_FragColor = vec4(c, 1.0); }`;
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: skyVert.replace('gl_Position.z = gl_Position.w * 0.9999;', ''), fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false })));
  const envMap = pmrem.fromScene(envScene, 0.02).texture;
  progress(0.1);

  /* ---------- lights: sun + hemisphere above, rider lantern below ---------- */
  const sun = new THREE.DirectionalLight(0xffe0b4, 3.0 * TM); sun.position.copy(SUN).multiplyScalar(60); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe0f0, 0x9a7050, 1.1 * TM); scene.add(hemi);
  const lantern = new THREE.PointLight(0xffdcb4, 0, 24, 1.3); lantern.position.set(0.25, 0.3, -0.4); rig.add(lantern);
  const HEMI_SKY_S = new THREE.Color(0xcfe0f0), HEMI_GND_S = new THREE.Color(0x9a7050), HEMI_SKY_U = new THREE.Color(0x8a6040), HEMI_GND_U = new THREE.Color(0x2c1a0e);
  const FOG_S = new THREE.Color('#e9d3b0'), FOG_U = new THREE.Color('#1c120b');

  /* ---------- sky dome (follows the rider) ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 20), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -10; sky.frustumCulled = false;

  /* ---------- textures ---------- */
  progress(0.25);

  const surface = new THREE.Group(); surface.add(sky); scene.add(surface);
  const holeU = []; for (let i = 0; i < NS; i += 4) if (Math.hypot(PX[i], PZ[i]) < 3.6) holeU.push(i / NS);
  const surfaceTest = u => { if (pathY(u) > -2.5) return true; for (let i = 0; i < holeU.length; i++) if (arcDist(u, holeU[i]) < 13) return true; return false; };

  /* ---------- ground heightfield: gravel disc, low mound, entrance hole, carved trail ---------- */
  const HOLE = 3.05;
  const groundBase = (x, z) => {
    const r = Math.hypot(x, z);
    let h = 0.85 * ss(14, 3.8, r); h = lerp(-0.3, h, ss(HOLE - 0.05, 4.4, r));
    const out = ss(20, 30, r); h += out * (fbm3(x * 0.045, 3, z * 0.045) * 2.2 - 1.1) + fbm3(x * 0.35, 1, z * 0.35) * 0.1 * (0.4 + out);
    return h;
  };
  const corridor = (x, z, h) => { const [d, i] = pathDist2D(x, z); const w = 1 - ss(1.5, 3.6, d); return lerp(h, PY[i] - EYE, w); };
  const ground = (x, z) => corridor(x, z, groundBase(x, z));
  {
    const GS = 200, GN = 120, gg = new THREE.PlaneGeometry(GS, GS, GN, GN); gg.rotateX(-Math.PI / 2);
    const p = gg.attributes.position, uv = gg.attributes.uv;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x, z); if (r < HOLE + 0.7 && r > 0.01) { const k = Math.max(r, HOLE) / r; if (r < HOLE + 0.7 && r > HOLE * 0.5) { x *= HOLE / r; z *= HOLE / r; } } p.setX(i, x); p.setZ(i, z); p.setY(i, ground(x, z)); uv.setXY(i, x / 2.6, z / 2.6); }
    const ix = gg.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; const cx = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, cz = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3; if (Math.hypot(cx, cz) > HOLE * 0.985) keep.push(a, b, c); }
    gg.setIndex(keep); gg.computeVertexNormals();
    var groundGeo = gg;
  }

  /* ---------- grass clumps (towering blades), pebbles, grains, seeds ---------- */
  const blades = []; // {x,z,yaw,h,w,v}
  for (let c = 0; c < 95; c++) {
    const a = R() * 6.283, r = 27 + Math.pow(R(), 0.8) * 62, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (pathDist2D(cx, cz)[0] < 4.5) continue;
    const n = 4 + ((R() * 5) | 0);
    for (let k = 0; k < n; k++) { const bx = cx + (R() - 0.5) * 2.2, bz = cz + (R() - 0.5) * 2.2; if (pathDist2D(bx, bz)[0] < 3.2) continue; blades.push({ x: bx, z: bz, yaw: R() * 6.283, h: 10 + R() * 30, w: 0.5 + R() * 0.45, v: (R() * 3) | 0 }); }
  }
  // a few blades lean over the trail to make arches
  for (let i = 0; i < surfIdx.length; i += 9) { const si = surfIdx[i], d = Math.hypot(PX[si], PZ[si]); if (d < 30 || R() < 0.35) continue; const sd = R() < 0.5 ? 1 : -1, off = 3.6 + R() * 1.5;
    const bx = PX[si] + SX[si] * off * sd, bz = PZ[si] + SZ[si] * off * sd; blades.push({ x: bx, z: bz, yaw: Math.atan2(-SX[si] * sd, -SZ[si] * sd), h: 14 + R() * 16, w: 0.6 + R() * 0.3, v: 2 }); }
  const dewStop = stops[2]; frameAt(dewStop.u, f);
  const DEW = new THREE.Vector3(f.pos.x + SX[idxU(dewStop.u)] * 3.6 + f.T.x * 2.2, 0, f.pos.z + SZ[idxU(dewStop.u)] * 3.6 + f.T.z * 2.2);
  DEW.y = ground(DEW.x, DEW.z);
  const bladeMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, envMap, envMapIntensity: 0.5 });
  const sunU = { uSunDir: { value: SUN }, uSunI: { value: 1 } };
  bladeMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, sunU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; attribute vec2 aBuv; varying vec2 vBuv;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vBuv = aBuv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec2 vBuv; uniform vec3 uSunDir; uniform float uSunI;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 vd = normalize(vWP - cameraPosition); float bl = pow(max(dot(vd, uSunDir), 0.0), 3.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.9, 1.0, 0.45) * (0.04 + 1.1 * bl) * uSunI; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float vein = 0.5 + 0.5 * sin(vBuv.x * 3.14159 * 26.0); vec3 pp = -vViewPosition; vec3 dpx = dFdx(pp), dpy = dFdy(pp); float hx = dFdx(vein), hy = dFdy(vein);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); normal = normalize(abs(det) * normal - 0.004 * (hx * r1 + hy * r2) * sign(det));
  diffuseColor.rgb *= 0.9 + 0.1 * vein; }`)
  };
  bladeMat.customProgramCacheKey = () => 'liv-blade';
  const bladeTint = [0x6f8a3a, 0x7d8c40, 0x8e9248, 0xa49a58, 0xb9a565, 0xc8b47c, 0x9c8452, 0x5f7a34].map(c => new THREE.Color(c));
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  [0.12, 0.3, 0.75].forEach((bend, v) => {
    const list = blades.filter(b => b.v === v && Math.hypot(b.x - DEW.x, b.z - DEW.z) > 4);
    const im = new THREE.InstancedMesh(PR.bladeGeo(bend, 8, v), bladeMat, list.length);
    list.forEach((b, i) => { _q.setFromEuler(_e.set((R() - 0.5) * 0.12, b.yaw, (R() - 0.5) * 0.12)); _m.compose(_v.set(b.x, ground(b.x, b.z) - 0.3, b.z), _q, _s.set(b.w, b.h, b.h)); im.setMatrixAt(i, _m); im.setColorAt(i, bladeTint[(R() * bladeTint.length) | 0]); });
    surface.add(im);
  });
  // nodding grass seed heads standing out of some clumps
  { const heads = blades.filter((b, i) => i % 11 === 0 && b.h > 18), im = new THREE.InstancedMesh(PR.seedHeadGeo(), bladeMat, heads.length);
    heads.forEach((b, i) => { _q.setFromEuler(_e.set((R() - 0.5) * 0.2, R() * 6.3, (R() - 0.5) * 0.2)); _m.compose(_v.set(b.x + 0.3, ground(b.x, b.z) - 0.2, b.z), _q, _s.set(b.h * 1.1, b.h * 1.1, b.h * 1.1)); im.setMatrixAt(i, _m); im.setColorAt(i, bladeTint[4 + ((R() * 3) | 0)]); });
    surface.add(im); }
  progress(0.4);

  // pebbles: gravel disc + scattered outside
  const pebMat = PR.rockMaterial(envMap);
  const pebCols = [0x9a9288, 0x8e7464, 0x726c66, 0x3e3935, 0x76503e, 0x8c8072, 0x5a4e46, 0xa0907a].map(c => new THREE.Color(c));
  const pebbles = [];
  for (let i = 0; i < 640; i++) {
    const near = i < 300, a = R() * 6.283, r = near ? 3.4 + Math.pow(R(), 1.3) * 12 : 4 + Math.sqrt(R()) * 40;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, d = pathDist2D(x, z)[0]; if (d < 0.9) continue;
    const sz = (near ? 0.18 : 0.1) + Math.pow(R(), 2) * (near ? 0.42 : 0.35) * (r > 26 ? 0.6 : 1);
    pebbles.push({ x, z, sz });
  }
  { const im = new THREE.InstancedMesh(PR.pebbleGeo(0, 2), pebMat, pebbles.length);
    pebbles.forEach((p, i) => { _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(p.x, ground(p.x, p.z) + p.sz * 0.35, p.z), _q, _s.set(p.sz * (0.8 + R() * 0.5), p.sz * (0.6 + R() * 0.4), p.sz * (0.8 + R() * 0.5))); im.setMatrixAt(i, _m); im.setColorAt(i, pebCols[(R() * pebCols.length) | 0]); });
    surface.add(im); }
  { const n = 1000, im = new THREE.InstancedMesh(PR.pebbleGeo(0, 5), pebMat, n);
    for (let i = 0; i < n; i++) { const si = surfIdx[(R() * surfIdx.length) | 0], off = (R() - 0.5) * 2 * (1 + R() * 9), x = PX[si] + SX[si] * off + (R() - 0.5) * 2, z = PZ[si] + SZ[si] * off + (R() - 0.5) * 2;
      if (Math.hypot(x, z) < HOLE + 0.3) { i--; continue; } const sz = 0.035 + R() * R() * 0.09;
      _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(x, ground(x, z) + sz * 0.3, z), _q, _s.set(sz, sz, sz)); im.setMatrixAt(i, _m); im.setColorAt(i, pebCols[(R() * pebCols.length) | 0]); }
    surface.add(im); }
  // seeds + husks lying around, and the midden (refuse pile) at the disc edge
  const seedGeo = PR.seedGeo(), huskGeo = PR.huskGeo();
  const seedMat = new THREE.MeshStandardMaterial({ roughness: 0.5, envMap, envMapIntensity: 0.7 });
  const seedCols = [0xc89a5a, 0xa8743c, 0xe0c08a, 0x6e4a2a, 0xb58a4e, 0x8c6a3a].map(c => new THREE.Color(c));
  const huskMat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, color: 0xd8c09a });
  const MID = new THREE.Vector3(-18.5, 0, 7.5);
  { const n = 420, im = new THREE.InstancedMesh(huskGeo, huskMat, n);
    for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.pow(R(), 0.7) * 3.4, x = MID.x + Math.cos(a) * r, z = MID.z + Math.sin(a) * r * 0.8, hh = 0.9 * (1 - r / 3.4) * R();
      _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(x, ground(x, z) + hh, z), _q, _s.setScalar(0.8 + R() * 0.8)); im.setMatrixAt(i, _m); im.setColorAt(i, seedCols[(R() * 6) | 0].clone().lerp(new THREE.Color(0xe8d8b8), 0.6)); }
    surface.add(im); }
  { const n = 160, im = new THREE.InstancedMesh(seedGeo, seedMat, n);
    for (let i = 0; i < n; i++) { const si = surfIdx[(R() * surfIdx.length) | 0], off = (R() < 0.5 ? -1 : 1) * (1.2 + R() * 6), x = PX[si] + SX[si] * off, z = PZ[si] + SZ[si] * off;
      _q.setFromEuler(_e.set(R() * 0.4, R() * 6, R() * 0.4)); _m.compose(_v.set(x, ground(x, z) + 0.07, z), _q, _s.setScalar(0.9 + R() * 0.6)); im.setMatrixAt(i, _m); im.setColorAt(i, seedCols[(R() * 6) | 0]); }
    surface.add(im); }

  /* ---------- macro texture: disc, trails, baked long morning shadows ---------- */
  {
    const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
    const P = (x, z) => [(x + 100) / 200 * S, (z + 100) / 200 * S];
    c.fillStyle = 'rgb(168,152,140)'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 500; i++) { const [x, y] = P((R() - 0.5) * 200, (R() - 0.5) * 200); const rr = 4 + R() * 30; const k = R(); c.fillStyle = k < 0.5 ? 'rgba(120,96,80,0.12)' : 'rgba(200,180,160,0.1)'; c.beginPath(); c.ellipse(x, y, rr, rr * (0.5 + R()), R() * 3, 0, 7); c.fill(); }
    const [ox, oy] = P(0, 0); const dg = c.createRadialGradient(ox, oy, 0, ox, oy, 26 / 200 * S); dg.addColorStop(0, 'rgb(176,170,166)'); dg.addColorStop(0.85, 'rgb(172,164,156)'); dg.addColorStop(1, 'rgba(168,152,140,0)');
    c.fillStyle = dg; c.beginPath(); c.arc(ox, oy, 26 / 200 * S, 0, 7); c.fill();
    // trails radiating out of the disc
    c.strokeStyle = 'rgba(190,175,160,0.5)'; c.lineCap = 'round';
    for (let t = 0; t < 7; t++) { let a = t * 0.9 + R(), x = 0, z = 0; c.lineWidth = 3 + R() * 2; c.beginPath(); c.moveTo(...P(0, 0)); for (let k = 0; k < 40; k++) { a += (R() - 0.5) * 0.3; x += Math.cos(a) * 2.5; z += Math.sin(a) * 2.5; c.lineTo(...P(x, z)); } c.stroke(); }
    c.lineWidth = 6; c.strokeStyle = 'rgba(196,182,168,0.55)'; c.beginPath(); surfIdx.forEach((i, k) => k ? c.lineTo(...P(PX[i], PZ[i])) : c.moveTo(...P(PX[i], PZ[i]))); c.stroke();
    // long morning shadows (sun low in the east): every blade throws a streak to the west
    const sx = -SUN.x, sz = -SUN.z, sl = Math.hypot(sx, sz), cot = Math.hypot(SUN.x, SUN.z) / SUN.y;
    c.filter = 'blur(1.4px)'; c.fillStyle = 'rgba(40,36,48,0.42)';
    blades.forEach(b => { const len = b.h * cot * 0.9, w = b.w * 0.8, ex = b.x + sx / sl * len, ez = b.z + sz / sl * len;
      const [ax, ay] = P(b.x, b.z), [bx, by] = P(ex + Math.sin(b.yaw) * b.h * 0.25, ez + Math.cos(b.yaw) * b.h * 0.25); const nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1, ww = w / 200 * S;
      c.beginPath(); c.moveTo(ax + nx / nl * ww, ay + ny / nl * ww); c.lineTo(bx, by); c.lineTo(ax - nx / nl * ww, ay - ny / nl * ww); c.closePath(); c.fill(); });
    c.fillStyle = 'rgba(40,36,48,0.35)';
    pebbles.forEach(p => { if (p.sz < 0.25) return; const [ax, ay] = P(p.x + sx / sl * p.sz, p.z + sz / sl * p.sz); c.beginPath(); c.ellipse(ax, ay, p.sz * 2 / 200 * S + 0.6, p.sz / 200 * S + 0.4, Math.atan2(sz, sx), 0, 7); c.fill(); });
    { const [mx, my] = P(MID.x, MID.z); c.fillStyle = 'rgba(70,58,50,0.35)'; c.beginPath(); c.ellipse(mx - 6, my + 3, 26, 14, Math.atan2(sz, sx), 0, 7); c.fill(); }
    c.filter = 'blur(3px)'; c.fillStyle = 'rgba(50,40,36,0.55)'; c.beginPath(); c.arc(ox, oy, HOLE * 1.35 / 200 * S, 0, 7); c.fill(); c.filter = 'none';
    var macro = new THREE.CanvasTexture(cv); macro.flipY = false; macro.colorSpace = THREE.NoColorSpace; macro.anisotropy = 4;
  }
  const GI = buildGround({ THREE, groundGeo, GN: 120, GS: 200, pathDist2D, ss, HOLE, sandA, sandN, macro, envMap });
  const groundMat = GI.mat;
  const groundMesh = new THREE.Mesh(groundGeo, groundMat); surface.add(groundMesh);
  // real 3D sand grains around the rider (two rings, world-locked, sitting on the ground from the info texture)
  const grains = buildGrains({ THREE, info: GI.info, envMap, R, geoNear: PR.pebbleGeo(1, 3), geoFar: PR.pebbleGeo(0, 7) }); grains.forEach(g => surface.add(g));

  /* ---------- dew drop with lens-like refraction, sun glint and focused caustic ---------- */
  const dewMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...THREE.UniformsLib.fog, uSun: { value: SUN }, uSunI: sunU.uSunI, uTop: skyU.uTop, uHor: skyU.uHor, uLow: skyU.uLow, uSand: { value: new THREE.Color(0xc79a74) } }, fog: true,
    vertexShader: `varying vec3 vN; varying vec3 vP; #include <fog_pars_vertex>
      void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = wp.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
    fragmentShader: `varying vec3 vN; varying vec3 vP; uniform vec3 uSun, uTop, uHor, uLow, uSand; uniform float uSunI; #include <fog_pars_fragment>
      vec3 env(vec3 d){ return d.y > 0.0 ? mix(uHor, uTop, pow(clamp(d.y,0.0,1.0), 0.6)) : mix(uSand, uLow, clamp(-d.y * 3.0, 0.0, 1.0)); }
      void main(){ vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float nv = max(dot(N, V), 0.0);
        float fr = 0.03 + 0.97 * pow(1.0 - nv, 5.0);
        vec3 rf = reflect(-V, N), rr = refract(-V, N, 0.75);
        vec3 inside = env(vec3(rr.x, -rr.y, rr.z)) * vec3(0.92, 0.96, 1.0);   // a drop is a lens: the world shows upside down
        vec3 col = mix(inside, env(rf), fr);
        col += vec3(1.0, 0.95, 0.85) * pow(max(dot(rf, uSun), 0.0), 600.0) * 8.0 * uSunI;
        col += vec3(1.0, 0.9, 0.7) * pow(max(dot(N, -uSun), 0.0), 6.0) * 0.9 * uSunI * (0.4 + 0.6 * nv);
        col *= 0.55 + 0.45 * uSunI;
        float spec = pow(max(dot(rf, uSun), 0.0), 600.0);
        gl_FragColor = vec4(col, clamp(0.22 + fr * 0.9 + spec + 0.25 * pow(1.0 - nv, 2.0), 0.0, 1.0));
        #include <fog_fragment>
      }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n') });
  const drops = [{ p: DEW, r: 1.55 }];
  for (let i = 0; i < 14; i++) { const a = R() * 6.283, rr = 2.5 + R() * 9, x = DEW.x + Math.cos(a) * rr, z = DEW.z + Math.sin(a) * rr; if (pathDist2D(x, z)[0] < 1.6) continue; drops.push({ p: new THREE.Vector3(x, ground(x, z), z), r: 0.12 + R() * R() * 0.5 }); }
  { const g = new THREE.SphereGeometry(1, 28, 18); g.scale(1, 0.82, 1); const im = new THREE.InstancedMesh(g, dewMat, drops.length);
    drops.forEach((d, i) => { _m.compose(_v.set(d.p.x, d.p.y + d.r * 0.7, d.p.z), _q.identity(), _s.setScalar(d.r)); im.setMatrixAt(i, _m); }); surface.add(im);
    // caustic: sunlight focused by the drop onto the ground on the shady side
    const ct = document.createElement('canvas'); ct.width = ct.height = 64; const c2 = ct.getContext('2d'); const gr = c2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,220,160,0.5)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ct), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    cm.rotation.x = -Math.PI / 2; cm.scale.set(2.4, 1.2, 1); cm.position.set(DEW.x - SUN.x * 2.6, DEW.y + 0.03, DEW.z - SUN.z * 2.6); cm.rotation.z = Math.atan2(SUN.z, SUN.x); surface.add(cm);
  }
  progress(0.5);

  /* ---------- floating dust (one Points draw per volume) ---------- */
  function dust(n, pick, size, color, sunlit) {
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pick(_v); pos[i * 3] = _v.x; pos[i * 3 + 1] = _v.y; pos[i * 3 + 2] = _v.z; seed[i] = R() * 100; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime, uSize: { value: size * renderer.getPixelRatio() * 300 }, uColor: { value: new THREE.Color(color) }, uSun: { value: SUN }, uSunlit: { value: sunlit ? 1 : 0 }, uI: { value: 1 } },
      vertexShader: `attribute float aSeed; uniform float uTime, uSize, uSunlit; uniform vec3 uSun; varying float vA;
        void main(){ vec3 p = position + vec3(sin(uTime * 0.11 + aSeed) * 0.9, sin(uTime * 0.07 + aSeed * 1.7) * 0.5, cos(uTime * 0.09 + aSeed * 0.7) * 0.9);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
          vec3 vd = normalize(p - cameraPosition); float bl = mix(1.0, 0.25 + 1.6 * pow(max(dot(vd, uSun), 0.0), 4.0), uSunlit);
          vA = bl * smoothstep(0.6, 2.5, d) * (1.0 - smoothstep(25.0, 45.0, d)) * (0.6 + 0.4 * sin(uTime * 0.5 + aSeed * 3.0));
          gl_PointSize = clamp(uSize / d, 1.5, 9.0); }`,
      fragmentShader: `uniform vec3 uColor; uniform float uI; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)); gl_FragColor = vec4(uColor * a * vA * uI, 1.0); }` });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
  }
  surface.add(dust(900, v => { const si = surfIdx[(R() * surfIdx.length) | 0]; v.set(PX[si] + (R() - 0.5) * 24, 0.3 + R() * R() * 9, PZ[si] + (R() - 0.5) * 24); }, 0.03, 0xfff0d0, true));

  /* ---------- underground: chambers (wide, flat-floored) and the tunnels between them ---------- */
  const soilMat = soilMaterial({ THREE, soilA, soilN, envMap });
  const chambers = [];
  const CH = { 3: { R: 6.2, H: 2.6, off: 0.6 }, 4: { R: 9.5, H: 3.2, off: 1.2 }, 5: { R: 9, H: 3.0, off: -1.0 }, 6: { R: 11.5, H: 4.2, off: 2.2 } };
  // vestibule under the entrance hole: a pit open to the sky
  chambers.push({ c: new THREE.Vector3(0, 0, 0), floor: -3.55, R: 4.2, H: 5.6, Tx: 1, Tz: 0, slope: 0, openTop: -0.05, glow: 1.1, day: 1, zone: -1 });
  for (const k in CH) { const st = stops[k], i = idxU(st.u), o = CH[k];
    frameAt(st.u, f); const tl = Math.hypot(f.T.x, f.T.z);
    chambers.push({ c: new THREE.Vector3(PX[i] + SX[i] * o.off, 0, PZ[i] + SZ[i] * o.off), floor: PY[i] - EYE, R: o.R, H: o.H, Tx: f.T.x / tl, Tz: f.T.z / tl, slope: f.T.y / tl, glow: k == 6 ? 1.7 : 1, day: 0, zone: +k }); }
  const floorAt = (ch, x, z) => { const nd = Math.min(1, Math.hypot(x - ch.c.x, z - ch.c.z) / ch.R); return ch.floor + ch.slope * ((x - ch.c.x) * ch.Tx + (z - ch.c.z) * ch.Tz) + 0.35 * (1 - Math.sqrt(1 - nd * nd)); };
  const inside = (ch, x, y, z, k = 1) => { const nd = Math.hypot(x - ch.c.x, z - ch.c.z) / (ch.R * k); if (nd >= 1) return false; const base = ch.floor + ch.slope * ((x - ch.c.x) * ch.Tx + (z - ch.c.z) * ch.Tz); return y > base - 1.2 && y < base + 0.35 + ch.H * Math.sqrt(1 - nd * nd) + 0.5; };

  const zoneGroups = {}; [3, 4, 5, 6].forEach(k => { const g = new THREE.Group(); scene.add(g); zoneGroups[k] = g; });
  const colTmp = new THREE.Color();
  chambers.forEach(ch => {
    const g = new THREE.SphereGeometry(1, 64, 26), p = g.attributes.position; const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let wx = ch.c.x + x * ch.R, wz = ch.c.z + z * ch.R;
      const n = fbm3(wx * 0.35, y * 2, wz * 0.35, 3);
      const wall = y > 0 ? 1 : Math.max(0, 1 + y * 1.6);
      const rr = 1 + (n - 0.5) * 0.16 * wall; wx = ch.c.x + x * ch.R * rr; wz = ch.c.z + z * ch.R * rr;
      const tilt = ch.slope * ((wx - ch.c.x) * ch.Tx + (wz - ch.c.z) * ch.Tz);
      const wy = (y > 0 ? y * ch.H * (1 + (n - 0.5) * 0.25) : y * 0.35 + (n - 0.5) * 0.08) + ch.floor + 0.35 + tilt;
      p.setXYZ(i, wx, ch.openTop !== undefined ? Math.min(wy, ch.openTop) : wy, wz);
      // baked light: warm glow pooling on the floor and lower walls, crevices darker, daylight in the vestibule
      const ao = 0.55 + 0.75 * n, floorK = y < 0 ? 1 : Math.max(0, 1 - y * 1.3);
      colTmp.setRGB(0.86, 0.7, 0.56).multiplyScalar(ao * (0.55 + 0.45 * floorK) * ch.glow);
      if (ch.day) colTmp.lerp(new THREE.Color(1.15, 1.08, 0.98), ss(-2.5, 0, wy) * 0.8);
      col[i * 3] = colTmp.r; col[i * 3 + 1] = colTmp.g; col[i * 3 + 2] = colTmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ch.R * 2.6, uv.getY(i) * (ch.H + 1) * 0.9);
    // holes where the route enters and leaves; open top for the vestibule
    const holes = [];
    for (let i = 0; i < NS; i++) { const j = (i + 1) % NS; const a = inside(ch, PX[i], PY[i], PZ[i], 0.97), b = inside(ch, PX[j], PY[j], PZ[j], 0.97); if (a !== b) holes.push(new THREE.Vector3(PX[i], PY[i] + 0.1, PZ[i])); }
    ch.holes = holes;
    const ix = g.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2];
      _v.set((p.getX(a) + p.getX(b) + p.getX(c)) / 3, (p.getY(a) + p.getY(b) + p.getY(c)) / 3, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3);
      if (ch.openTop !== undefined && p.getY(a) >= ch.openTop - 1e-4 && p.getY(b) >= ch.openTop - 1e-4 && p.getY(c) >= ch.openTop - 1e-4) continue;
      let cut = false; for (const h of holes) if (_v.distanceTo(h) < 2.0) { cut = true; break; } if (!cut) keep.push(a, b, c); }
    g.setIndex(keep); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, soilMat); ch.mesh = mesh;
    (ch.zone > 0 ? zoneGroups[ch.zone] : surface).add(mesh);
  });

  // tunnels: lumpy elliptical tube with a flat floor, built ring by ring along the route between chambers
  const tunnels = [];
  {
    const RX = 1.55, RT = 1.45, RB = 0.62, RAD = 36, step = Math.max(1, Math.round(0.25 / (L / NS)));
    let cur = null;
    const flush = () => { if (cur && cur.rings.length > 2) tunnels.push(cur); cur = null; };
    for (let i = 0; i < NS; i += step) {
      const u = i / NS, y = PY[i];
      const under = y < -0.25 - EYE + 0.0 && !(Math.hypot(PX[i], PZ[i]) < HOLE && y > -1.6);
      const inCh = chambers.some(ch => ch.zone < 0 ? inside(ch, PX[i], PY[i], PZ[i], 0.92) : (inside(ch, PX[i], PY[i], PZ[i], 1.0) || inside(ch, PX[i], PY[i] - 0.7, PZ[i], 1.04) || inside(ch, PX[i], PY[i] + 1.4, PZ[i], 1.04)));
      if (!under || inCh) { flush(); continue; }
      if (!cur) cur = { rings: [], u0: u };
      cur.rings.push(i); cur.u1 = u;
    }
    flush();
    tunnels.forEach(tn => {
      const n = tn.rings.length, pos = new Float32Array(n * (RAD + 1) * 3), col = new Float32Array(n * (RAD + 1) * 3), uvs = new Float32Array(n * (RAD + 1) * 2), idx = [];
      let s = 0;
      tn.rings.forEach((i, r) => {
        if (r) s += Math.hypot(PX[i] - PX[tn.rings[r - 1]], PY[i] - PY[tn.rings[r - 1]], PZ[i] - PZ[tn.rings[r - 1]]);
        frameAt(i / NS, f); const sx = SX[i], sz = SZ[i];
        // up vector perpendicular to the tangent: side x T
        const ux = sz * f.T.y - 0 * f.T.z, uy = sx * f.T.z - sz * f.T.x, uz = 0 * f.T.x - sx * f.T.y; const ul = Math.hypot(ux, uy, uz) || 1; const upx = ux / ul * Math.sign(uy || 1), upy = Math.abs(uy / ul), upz = uz / ul * Math.sign(uy || 1);
        const k = RB * upy - EYE; const cx = PX[i] + upx * k, cy = PY[i] + upy * k, cz = PZ[i] + upz * k;
        const dayK = Math.exp(-Math.min(arcDist(i / NS, 0.0), arcDist(i / NS, 0.452)) / 9);
        for (let a = 0; a <= RAD; a++) {
          const ang = a / RAD * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
          const ry = sa > 0 ? RT : RB; let lx = ca * RX, ly = sa * ry;
          const wx0 = cx + sx * lx + upx * ly, wy0 = cy + upy * ly, wz0 = cz + sz * lx + upz * ly;
          const nz = fbm3(wx0 * 0.6, wy0 * 0.6, wz0 * 0.6, 3), amp = sa > -0.6 ? 0.42 : 0.08;
          const relief = (sampleSoilH(soilPix, s / 2.6, a / RAD * 3.0) - 0.45) * 0.16 + (sampleSoilH(soilPix, s / 0.9 + 0.3, a / RAD * 7.0) - 0.45) * 0.06;   // clods and crumbs
          const d = 1 + (nz - 0.5) * amp + relief * (sa > -0.6 ? 1 : 0.25); lx *= d; ly *= sa > -0.6 ? d : 1;
          const o = (r * (RAD + 1) + a);
          pos[o * 3] = cx + sx * lx + upx * ly; pos[o * 3 + 1] = cy + upy * ly; pos[o * 3 + 2] = cz + sz * lx + upz * ly;
          uvs[o * 2] = s / 1.6; uvs[o * 2 + 1] = a / RAD * 4.2;
          const ao = 0.5 + 0.8 * nz * (sa > 0 ? 1 : 0.8);
          colTmp.setRGB(0.82, 0.66, 0.52).multiplyScalar(ao * (0.75 + 0.25 * (sa < 0 ? 1 : 1 - sa)));
          colTmp.r += dayK * 0.6; colTmp.g += dayK * 0.58; colTmp.b += dayK * 0.52;
          col[o * 3] = colTmp.r; col[o * 3 + 1] = colTmp.g; col[o * 3 + 2] = colTmp.b;
          if (r < n - 1 && a < RAD) { const A = o, B = o + 1, C = o + RAD + 1, D = o + RAD + 2; idx.push(A, C, B, B, C, D); }
        }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
      { const mi = Math.floor(n / 2) * (RAD + 1) + Math.floor(RAD / 4), ri = tn.rings[Math.floor(n / 2)], nm = g.attributes.normal; const dot = (pos[mi * 3] - PX[ri]) * nm.getX(mi) + (pos[mi * 3 + 1] - PY[ri]) * nm.getY(mi) + (pos[mi * 3 + 2] - PZ[ri]) * nm.getZ(mi);
        if (dot < 0) { for (let q = 0; q < idx.length; q += 3) { const t = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } }
      const mesh = new THREE.Mesh(g, soilMat); const grp = new THREE.Group(); grp.add(mesh); scene.add(grp); tn.group = grp;
      // pebbles bedded in the walls and a few roots breaking through the ceiling
      const np = Math.round(s * 1.2), pm = new THREE.InstancedMesh(PR.pebbleGeo(0, 9), pebMat, np);
      for (let q = 0; q < np; q++) { const vi = (Math.floor(R() * (n - 1)) * (RAD + 1) + Math.floor(R() * RAD)); const sz = 0.06 + R() * R() * 0.22;
        _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]), _q, _s.set(sz, sz * 0.8, sz)); pm.setMatrixAt(q, _m); pm.setColorAt(q, pebCols[(R() * pebCols.length) | 0].clone().multiplyScalar(0.8)); }
      grp.add(pm);
      tn.len = s;
    });
  }
  progress(0.65);

  // roots: pale tap roots crossing chambers and rootlets hanging from tunnel ceilings (merged per zone)
  const rootMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMap, envMapIntensity: 0.2 });
  function mergeSimple(geos) { let n = 0, m = 0; geos.forEach(g => { n += g.attributes.position.count; m += g.index.count; }); const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(m); let o = 0, io = 0;
    geos.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.array[i] + o; o += g.attributes.position.count; io += g.index.count; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }
  chambers.forEach(ch => { if (ch.zone < 0) return; const geos = [], top = ch.floor + ch.H * 0.92;
    const nr = ch.zone === 3 ? 3 : 2;
    for (let k = 0; k < nr; k++) { const a = R() * 3.14, dx = Math.cos(a), dz = Math.sin(a), sag = 0.15 + R() * 0.35;
      geos.push(PR.rootGeo([new THREE.Vector3(ch.c.x + dx * ch.R * 1.15, top + 0.6, ch.c.z + dz * ch.R * 1.15), new THREE.Vector3(ch.c.x + dx * ch.R * 0.4 + (R() - 0.5) * 2, top - sag, ch.c.z + dz * ch.R * 0.4), new THREE.Vector3(ch.c.x - dx * ch.R * 0.3, top - sag * 0.8, ch.c.z - dz * ch.R * 0.3 + (R() - 0.5) * 2), new THREE.Vector3(ch.c.x - dx * ch.R * 1.15, top + 0.4, ch.c.z - dz * ch.R * 1.15)], 0.2 + R() * 0.1, 0.1, k)); }
    for (let k = 0; k < 7; k++) { const a = R() * 6.28, r = R() * ch.R * 0.8, x = ch.c.x + Math.cos(a) * r, z = ch.c.z + Math.sin(a) * r; if (Math.hypot(x - PX[idxU(stops[ch.zone].u)], z - PZ[idxU(stops[ch.zone].u)]) < 2.2) continue; const y0 = floorAt(ch, x, z) + ch.H * (0.95 - (r / ch.R) ** 2 * 0.5), len = 0.5 + R() * 1.0;
      geos.push(PR.rootGeo([new THREE.Vector3(x, y0 + 0.3, z), new THREE.Vector3(x + (R() - 0.5) * 0.4, y0 - len * 0.5, z + (R() - 0.5) * 0.4), new THREE.Vector3(x + (R() - 0.5) * 0.6, y0 - len, z + (R() - 0.5) * 0.6)], 0.06, 0.015, k + 9)); }
    const mesh = new THREE.Mesh(mergeSimple(geos), rootMat); zoneGroups[ch.zone].add(mesh); });

  progress(0.7);
  /* ---------- ants ---------- */
  // Blender-made ant: LOD0 (+ ~1100 hair strands) near the camera, LOD1, LOD2; all animated in the vertex shader
  const mo = { envMap, uTime, sunDir: { value: SUN }, sunI: sunU.uSunI };
  const antMat = antMaterial({ ...mo, col: A.col, nrm: A.nrm }); antMat.userData.U.uWalk = uTime;   // crowd legs run on the clock
  const antMatL2 = antMaterial({ ...mo, col: A.col, fuzz: 1 }); antMatL2.userData.U.uWalk = uTime;   // distant ants: a soft hair-fuzz rim instead of strands
  const antMatL1 = antMaterial({ ...mo, col: A.col, nrm: A.nrm, fuzz: 0.8 }); antMatL1.userData.U.uWalk = uTime;
  const hairMat = hairMaterial(mo); hairMat.userData.U.uWalk = uTime;
  const guideMat = antMaterial({ ...mo, col: A.col, nrm: A.nrm }), guideHair = hairMaterial(mo); guideHair.userData.U.uWalk = guideMat.userData.U.uWalk;
  const queenMat = antMaterial({ ...mo, col: A.col, nrm: A.nrm, vertexColors: true, rimCol: 0xffc080 });
  const pupaMat = antMaterial({ ...mo, col: A.col, fold: 1, pale: 1, rimCol: 0xfff0d8 });
  const antMats = [antMat, antMatL1, antMatL2, guideMat, queenMat, pupaMat];
  const GEOS = { lod0: A.lod0, lod1: A.lod1, lod2: A.lod2, hair: A.hair };
  const crowdOpts = o => Object.assign({ geos: GEOS, mat: antMat, midMat: antMatL1, loMat: antMatL2, hairMat }, o);
  // carried items
  const off = (x, y, z, s, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(s, s, s));
  const larvaGeo = PR.larvaGeo(), eggGeo = PR.eggGeo();
  const larvaMat = PR.broodMaterial(0xf1e9da, envMap, { glow: 1.2, rough: 0.38 }), eggMat = PR.broodMaterial(0xf7f3ea, envMap, { glow: 1, rough: 0.2, cc: 1 });
  const carrySeed = { geo: seedGeo, mat: seedMat, max: 90, off: off(0, 0.17, 0.7, 1.0, Math.PI / 2), colors: seedCols };
  const carryPeb = { geo: PR.pebbleGeo(1, 4), mat: pebMat, max: 30, off: off(0, 0.19, 0.72, 0.13), colors: pebCols };
  const carryLarva = { geo: larvaGeo, mat: larvaMat, max: 20, off: off(0, 0.02, 0.76, 0.5, Math.PI / 2) };
  const carryHusk = { geo: huskGeo, mat: huskMat, max: 30, off: off(0, 0.18, 0.7, 1.0, Math.PI / 2, 0.6) };
  const trail = new Crowd(crowdOpts({ max: [2, 16, 120], dist: [2.8, 9], farDist: 80, carry: [carrySeed, carryPeb, carryLarva, carryHusk], sun: SUN }));
  scene.add(trail.group);
  // one closed track = the whole route, in lanes; lanes are wider on the surface than in tunnels
  const lanes = [[-1, 2.7], [1, 2.7], [-1, 1.75], [1, 1.75]].map(([lane, sw]) => { const pts = []; for (let i = 0; i < NS; i += 2) { const surfK = ss(-1.6, -0.2, PY[i]); const inCh = chambers.some(ch => ch.zone > 0 && inside(ch, PX[i], PY[i], PZ[i], 0.8)); const w = lerp(inCh ? 1.7 : 0.82, sw, surfK);
    const x = PX[i] + SX[i] * lane * w, z = PZ[i] + SZ[i] * lane * w; let y = PY[i] - EYE; if (surfK > 0.99 && Math.hypot(x, z) > HOLE + 1.5) y = ground(x, z); pts.push([x, y + 0.01, z]); } pts.push(pts[0]); return makeTrack(pts); });
  const zoneOf = s => { const u = s / lanes[0].len; let best = 0, bd = 9; for (let k = 0; k < stops.length; k++) { const d = arcDist(u, stops[k].u); if (d < bd) { bd = d; best = k; } } return best; };
  const ZONE_CARRY = [3, 0, 0, 1, 0, 2, 2];   // husk to midden / seeds / seeds / pebbles from digging / seeds / larvae / larvae
  for (let i = 0; i < 190; i++) {
    const lane = lanes[(R() * 4) | 0], s = R() * lane.len, dirIn = R() < 0.55;
    trail.walker(lane, s, (dirIn ? 1 : -1) * (0.38 + R() * 0.32), { carry: R() < 0.55 ? 0 : -1 });
  }
  trail.items.forEach(it => { it.carryBase = it.carry; });
  // pick what a carrier holds from where it is
  const trailUpdate = trail.update.bind(trail);
  trail.update = (dt, cam) => { for (let i = 0; i < trail.items.length; i++) { const it = trail.items[i]; if (it.carryBase >= 0) it.carry = ZONE_CARRY[zoneOf(it.s)]; } trailUpdate(dt, cam); };
  // patrollers and nest workers on the disc around the mound
  const disc = new Crowd(crowdOpts({ max: [1, 12, 24], dist: [2.8, 9], farDist: 70, carry: [carryPeb], sun: SUN }));
  for (let k = 0; k < 5; k++) { const rr = 5.5 + k * 2.2, pts = []; for (let a = 0; a <= 64; a++) { const t = a / 64 * 6.283, w = rr + Math.sin(t * 3 + k) * 1.2, x = Math.cos(t) * w, z = Math.sin(t) * w; pts.push([x, groundBase(x, z) + 0.01, z]); }
    const tr = makeTrack(pts); for (let j = 0; j < 4; j++) disc.walker(tr, R() * tr.len, (R() < 0.5 ? 1 : -1) * (0.3 + R() * 0.3), { carry: R() < 0.4 ? 0 : -1 }); }
  surface.add(disc.group);
  const crowds = [trail, disc];

  // the guide: Ruby walks a few metres ahead on the route and turns to face you at each stop
  const guide = new THREE.InstancedMesh(instanceGeo(A.lod0, 1), guideMat, 1); guide.frustumCulled = false; scene.add(guide);
  guide.geometry.attributes.aAnim.array.set([1, 0, 2.6, 0]);
  const guideH = new THREE.InstancedMesh(instanceGeo(A.hair, 1, guide.geometry.attributes.aAnim), guideHair, 1); guideH.instanceMatrix = guide.instanceMatrix; guideH.frustumCulled = false; scene.add(guideH);
  const guideSh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex(), color: 0, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  guideSh.matrixAutoUpdate = true; scene.add(guideSh);

  progress(0.8);
  /* ---------- chamber sets ---------- */
  const chamberOf = k => chambers.find(c => c.zone === k);
  const stopP = k => { const i = idxU(stops[k].u); return { x: PX[i], y: PY[i], z: PZ[i], sx: SX[i], sz: SZ[i], tx: SZ[i], tz: -SX[i] }; };
  function statics(k, list, o = {}) { const n = list.length; const cr = new Crowd(o.geos ? { geos: o.geos, mat: o.mat, max: [0, n, 0], farDist: 45, shadow: 0.3 } : crowdOpts({ max: [Math.min(n, 6), n, n], farDist: 45 }));
    list.forEach(a => cr.still(a.p, a.yaw, a)); zoneGroups[k].add(cr.group); crowds.push(cr); cr.zone = k; return cr; }
  const place = (ch, x, z, lift = 0) => new THREE.Vector3(x, floorAt(ch, x, z) + lift, z);
  const ptsAround = (ch, n, rMin, rMax, avoid) => { const out = []; let guard = 0; while (out.length < n && guard++ < n * 40) { const a = R() * 6.283, r = rMin + R() * (rMax - rMin), x = ch.c.x + Math.cos(a) * r, z = ch.c.z + Math.sin(a) * r; if (avoid && avoid(x, z)) continue; out.push([x, z]); } return out; };
  const offPath = (k, min) => (x, z) => { const [d] = pathDist2Dk(x, z, k); return d < min; };
  function pathDist2Dk(x, z, k) { let best = 1e9; const c = idxU(stops[k].u); for (let j = -120; j <= 120; j += 2) { const i = (c + j + NS) % NS, d = Math.hypot(PX[i] - x, PZ[i] - z); if (d < best) best = d; } return [best]; }

  // stop 3: tunnel junction — diggers at the wall, pebbles heaped, ants meeting antennae to antennae
  { const ch = chamberOf(3), sp = stopP(3), list = [];
    ptsAround(ch, 6, ch.R * 0.75, ch.R * 0.9, offPath(3, 2.2)).forEach(([x, z]) => list.push({ p: place(ch, x, z), yaw: Math.atan2(x - ch.c.x, z - ch.c.z), pitch: -0.25, gait: 6, ant: 3 }));
    const mx = sp.x + sp.sx * 2.6 + sp.tx * 2.5, mz = sp.z + sp.sz * 2.6 + sp.tz * 2.5;
    list.push({ p: place(ch, mx, mz), yaw: Math.atan2(sp.tx, sp.tz) + Math.PI * 0.5, ant: 3.6, mode: 1 }, { p: place(ch, mx + sp.tx * 1.25 + sp.sx * 0.1, mz + sp.tz * 1.25 + sp.sz * 0.1), yaw: Math.atan2(sp.tx, sp.tz) + Math.PI * 1.5 + 0.9, ant: 4.1, mode: 1 });
    statics(3, list);
    const n = 70, im = new THREE.InstancedMesh(PR.pebbleGeo(1, 6), pebMat, n); let q = 0;
    for (let i = 0; i < n; i++) { const a = R() * 6.283, r = ch.R * (0.65 + R() * 0.3), x = ch.c.x + Math.cos(a) * r, z = ch.c.z + Math.sin(a) * r; if (pathDist2Dk(x, z, 3)[0] < 2) continue; const sz = 0.15 + R() * 0.35;
      _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(place(ch, x, z, sz * 0.4), _q, _s.set(sz, sz * 0.75, sz)); im.setMatrixAt(q, _m); im.setColorAt(q++, pebCols[(R() * pebCols.length) | 0]); }
    im.count = q; zoneGroups[3].add(im); }

  // stop 4: seed granary — heaped seeds on both sides, workers sorting and husking
  { const ch = chamberOf(4), sp = stopP(4); const piles = [];
    [[1, 4.6, 2.6, 1.3], [-1, 4.2, -1.8, 1.1], [1, 5.2, -4.2, 0.9], [-1, 5.4, 4.6, 0.8]].forEach(([sd, la, al, hgt]) => piles.push({ x: sp.x + sp.sx * la * sd + sp.tx * al, z: sp.z + sp.sz * la * sd + sp.tz * al, r: 2.3 + hgt, h: hgt }));
    const per = 280, im = new THREE.InstancedMesh(seedGeo, seedMat, piles.length * per); let q = 0;
    piles.forEach(pl => { for (let i = 0; i < per; i++) { const a = R() * 6.283, rr = Math.sqrt(R()) * pl.r, x = pl.x + Math.cos(a) * rr, z = pl.z + Math.sin(a) * rr, y = floorAt(ch, x, z) + pl.h * (1 - rr / pl.r) ** 1.3 * (0.75 + R() * 0.3) + 0.05;
      _q.setFromEuler(_e.set((R() - 0.5) * 1.2, R() * 6, (R() - 0.5) * 1.2)); _m.compose(_v.set(x, y, z), _q, _s.setScalar(0.85 + R() * 0.55)); im.setMatrixAt(q, _m); im.setColorAt(q++, seedCols[(R() * 6) | 0]); } });
    zoneGroups[4].add(im);
    const base = new THREE.Mesh(mergeSimple(piles.map(pl => { const g = new THREE.ConeGeometry(pl.r * 0.95, pl.h * 0.92, 18, 1, true); g.translate(pl.x, floorAt(ch, pl.x, pl.z) + pl.h * 0.46, pl.z); const c = new Float32Array(g.attributes.position.count * 3).fill(0.42); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; })), new THREE.MeshStandardMaterial({ color: 0x8a6034, vertexColors: true, roughness: 0.8 }));
    zoneGroups[4].add(base);
    const list = []; piles.forEach((pl, j) => { for (let i = 0; i < 3; i++) { const a = R() * 6.283, x = pl.x + Math.cos(a) * (pl.r + 0.5), z = pl.z + Math.sin(a) * (pl.r + 0.5); if (pathDist2Dk(x, z, 4)[0] < 1.6) continue; list.push({ p: place(ch, x, z), yaw: a + Math.PI + (R() - 0.5), pitch: -0.15, ant: 2 + R() * 2 }); } });
    statics(4, list);
    const hn = 140, hm = new THREE.InstancedMesh(huskGeo, huskMat, hn); for (let i = 0; i < hn; i++) { const a = R() * 6.283, r = R() * ch.R * 0.85, x = ch.c.x + Math.cos(a) * r, z = ch.c.z + Math.sin(a) * r; _q.setFromEuler(_e.set(R() * 0.5, R() * 6, R() * 0.5)); _m.compose(place(ch, x, z, 0.02), _q, _s.setScalar(0.8 + R() * 0.6)); hm.setMatrixAt(i, _m); }
    zoneGroups[4].add(hm); }

  // stop 5: nursery — pearly eggs, curled larvae, pale pupae, nurses tending them
  { const ch = chamberOf(5), sp = stopP(5); const P = (la, al) => [sp.x + sp.sx * la + sp.tx * al, sp.z + sp.sz * la + sp.tz * al];
    const eggs = [], eggPiles = [P(3.4, 1.2), P(-3.6, -2.4)];
    eggPiles.forEach(([ex, ez]) => { for (let i = 0; i < 150; i++) { const a = R() * 6.283, rr = Math.sqrt(R()) * 1.1, x = ex + Math.cos(a) * rr, z = ez + Math.sin(a) * rr; eggs.push([x, floorAt(ch, x, z) + 0.08 + (1 - rr / 1.1) * 0.35 * R(), z]); } });
    const em = new THREE.InstancedMesh(eggGeo, eggMat, eggs.length); eggs.forEach((e, i) => { _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(...e), _q, _s.setScalar(0.85 + R() * 0.35)); em.setMatrixAt(i, _m); }); zoneGroups[5].add(em);
    const larvae = []; [[3.6, -3.4, 9], [-3.8, 2.8, 8], [4.6, 4.4, 6]].forEach(([la, al, n]) => { const [cx, cz] = P(la, al); for (let i = 0; i < n; i++) { const a = R() * 6.283, rr = R() * 1.5, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; larvae.push({ p: place(ch, x, z, 0), s: 0.55 + R() * 0.7, yaw: R() * 6.28 }); } });
    const lm = new THREE.InstancedMesh(larvaGeo, larvaMat, larvae.length); larvae.forEach((l, i) => { _q.setFromEuler(_e.set(0, l.yaw, (R() - 0.5) * 0.5)); _m.compose(l.p, _q, _s.setScalar(l.s)); lm.setMatrixAt(i, _m); }); zoneGroups[5].add(lm);
    const pupae = []; for (let i = 0; i < 12; i++) { const [x, z] = P(-4.4 + (i % 2) * 0.7, 3.8 + Math.floor(i / 2) * -0.75 - 4.4); pupae.push({ p: place(ch, x, z, 0.08), yaw: Math.atan2(sp.sx, sp.sz) + (R() - 0.5) * 0.4, roll: Math.PI / 2 * (R() < 0.5 ? 1 : -1) * 0.9, ant: 0, scale: 0.9 }); }
    statics(5, pupae, { mat: pupaMat, geos: { lod1: A.lod1 } });
    const nurses = []; [...eggPiles, P(3.6, -3.4), P(-3.8, 2.8), P(4.6, 4.4), P(-4.4, 0)].forEach(([x, z], j) => { for (let i = 0; i < 2; i++) { const a = R() * 6.283, rr = 1.6 + R() * 0.6, nx = x + Math.cos(a) * rr, nz = z + Math.sin(a) * rr; if (pathDist2Dk(nx, nz, 5)[0] < 1.4) continue; nurses.push({ p: place(ch, nx, nz), yaw: Math.atan2(x - nx, z - nz), pitch: -0.2, ant: 2.5 + R() * 2 }); } });
    statics(5, nurses); }

  // stop 6: the queen's chamber — big, warm, quiet; attendants groom her; a heap of eggs at her side
  let queenGlow;
  { const ch = chamberOf(6), sp = stopP(6); const qx = sp.x + sp.sx * 5.0 + sp.tx * 2.0, qz = sp.z + sp.sz * 5.0 + sp.tz * 2.0;
    const qyaw = Math.atan2(-sp.sx, -sp.sz) + 0.7;   // she faces partly toward the passing rider
    const queen = new THREE.InstancedMesh(instanceGeo(A.queen, 1), queenMat, 1); queen.frustumCulled = false;
    _m.compose(place(ch, qx, qz), _q.setFromEuler(_e.set(0, qyaw, 0)), _s.setScalar(1.45)); queen.setMatrixAt(0, _m);
    queen.geometry.attributes.aAnim.array.set([0, 0.5, 1.1, 0]); zoneGroups[6].add(queen);
    const qh = new THREE.InstancedMesh(instanceGeo(queenHair(A.hair), 1, queen.geometry.attributes.aAnim), hairMat, 1); qh.instanceMatrix = queen.instanceMatrix; qh.frustumCulled = false; zoneGroups[6].add(qh);
    const att = []; for (let i = 0; i < 11; i++) { const a = qyaw + (i / 11) * 6.283 + 0.3, rr = 1.75 + R() * 0.3 + (Math.abs(Math.cos(a - qyaw)) * 1.15), x = qx + Math.sin(a) * rr, z = qz + Math.cos(a) * rr; if (pathDist2Dk(x, z, 6)[0] < 1.3) continue; att.push({ p: place(ch, x, z), yaw: Math.atan2(qx - x, qz - z) + (R() - 0.5) * 0.3, pitch: -0.22, ant: 4 + R() * 3, mode: i % 3 ? 1 : 0 }); }
    statics(6, att);
    const eggs = []; const ex = qx - Math.sin(qyaw) * 4.2, ez = qz - Math.cos(qyaw) * 4.2;
    for (let i = 0; i < 120; i++) { const a = R() * 6.283, rr = Math.sqrt(R()) * 0.9, x = ex + Math.cos(a) * rr, z = ez + Math.sin(a) * rr; eggs.push([x, floorAt(ch, x, z) + 0.08 + (1 - rr / 0.9) * 0.3 * R(), z]); }
    const em = new THREE.InstancedMesh(eggGeo, eggMat, eggs.length); eggs.forEach((e, i) => { _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(...e), _q, _s.setScalar(0.9 + R() * 0.3)); em.setMatrixAt(i, _m); }); zoneGroups[6].add(em);
    zoneGroups[6].add(dust(260, v => v.set(qx + (R() - 0.5) * 16, floorAt(ch, qx, qz) + 0.4 + R() * 3.2, qz + (R() - 0.5) * 16), 0.022, 0xffc98a, false));
    // soft warm halo around the queen (fake bloom; small and dim)
    const ct = document.createElement('canvas'); ct.width = ct.height = 64; const c2 = ct.getContext('2d'); const gr = c2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,190,120,0.9)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
    queenGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(ct), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.22 }));
    queenGlow.position.copy(place(ch, qx, qz, 1.6)); queenGlow.scale.set(9, 6, 1); zoneGroups[6].add(queenGlow);
    chamberOf(6).queenPos = place(ch, qx, qz, 0); }
  // dim dust in every chamber
  [3, 4, 5].forEach(k => { const ch = chamberOf(k); zoneGroups[k].add(dust(140, v => v.set(ch.c.x + (R() - 0.5) * ch.R * 1.6, ch.floor + 0.3 + R() * ch.H * 0.8, ch.c.z + (R() - 0.5) * ch.R * 1.6), 0.02, 0xffd7a8, false)); });
  progress(0.9);

  /* ---------- static matrices freeze ---------- */
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o !== guide) { o.matrixAutoUpdate = false; o.updateMatrix(); } });

  /* ---------- culling ---------- */
  const cullables = [{ obj: surface, test: surfaceTest }];
  [3, 4, 5, 6].forEach(k => cullables.push({ obj: zoneGroups[k], test: u => arcDist(u, stops[k].u) < 105 }));
  tunnels.forEach(tn => { const a = tn.u0, b = tn.u1; cullables.push({ obj: tn.group, test: u => { let d = wrap(u) - a; if (d < -0.5) d += 1; return d * L > -95 && (d - (b - a)) * L < 95; } }); });

  /* ---------- per-frame ---------- */
  const camW = new THREE.Vector3(), camF = new THREE.Vector3(), gp = mkF(), gFwd = new THREE.Vector3(), gTo = new THREE.Vector3(), gPos = new THREE.Vector3(), gM = new THREE.Matrix4(), gR = new THREE.Vector3(), gU = new THREE.Vector3();
  const UPY = new THREE.Vector3(0, 1, 0); let gFace = 0, gWalk = 0, lastK = -1;
  const fogC = new THREE.Color();
  function update(dt, t, u, riderVel, state) {
    camera.getWorldPosition(camW); camera.getWorldDirection(camF);
    sky.position.copy(rig.position);
    // surface -> underground blend, by depth (changes over many metres, never a flash)
    const k = ss(-0.3, -4.2, rig.position.y);
    if (Math.abs(k - lastK) > 0.0005) {
      lastK = k;
      sun.intensity = 3.0 * TM * (1 - k); sunU.uSunI.value = 1 - k; skyU.uGlow.value = 1;
      hemi.color.copy(HEMI_SKY_S).lerp(HEMI_SKY_U, k); hemi.groundColor.copy(HEMI_GND_S).lerp(HEMI_GND_U, k); hemi.intensity = lerp(1.1, 0.55, k) * TM;
      lantern.intensity = 5.5 * k * TM;
      fogC.copy(FOG_S).lerp(FOG_U, k); scene.fog.color.copy(fogC); if (scene.background && scene.background.isColor) scene.background.copy(fogC);
      scene.fog.density = lerp(0.011, 0.055, k); ENV.uFog.value.copy(fogC); ENV.uFogD.value = scene.fog.density;
      for (let i = 0; i < antMats.length; i++) { antMats[i].envMapIntensity = lerp(0.7, 0.1, k); antMats[i].userData.U.uRim.value = lerp(0.6, 0.35, k); }
      queenMat.userData.U.uRim.value = lerp(0.6, 1.4, k);
      trail.far2 = lerp(70, 30, ss(0, 0.35, k)) ** 2;
    }
    for (let i = 0; i < crowds.length; i++) { const c = crowds[i]; if (c.zone && !zoneGroups[c.zone].visible) continue; if (c === disc && !surface.visible) continue; c.update(dt, camW, camF); }
    // guide (window.__antHold freezes it for QA close-ups)
    if (window.__antHold) return;
    const ahead = state === 'intro' ? 4.2 : 3.6;
    frameAt(u + ahead / L, gp);
    gPos.copy(gp.pos); gPos.y -= EYE;
    const wantFace = (state === 'stop' || state === 'intro') ? 1 : 0; gFace += (wantFace - gFace) * Math.min(1, dt * 1.4);
    gTo.set(camW.x - gPos.x, 0, camW.z - gPos.z).normalize();
    gFwd.copy(gp.T).lerp(gTo, gFace); if (gFwd.lengthSq() < 1e-4) gFwd.copy(gp.T); gFwd.normalize();
    gWalk += dt * (riderVel * 26 + Math.abs(wantFace - gFace) * 12);
    guideMat.userData.U.uWalk.value = gWalk;
    gR.crossVectors(UPY, gFwd).normalize(); gU.crossVectors(gFwd, gR).normalize();
    gM.makeBasis(gR, gU, gFwd); gM.setPosition(gPos); guide.setMatrixAt(0, gM); guide.instanceMatrix.needsUpdate = true;
    if (gPos.y > -1.0) { guideSh.position.set(gPos.x - SUN.x * 0.45, gPos.y + 0.012, gPos.z - SUN.z * 0.45); guideSh.rotation.y = Math.atan2(-SUN.x, -SUN.z); guideSh.scale.set(0.85, 1, 2.6); }
    else { guideSh.position.set(gPos.x, gPos.y + 0.012, gPos.z); guideSh.rotation.y = Math.atan2(gFwd.x, gFwd.z); guideSh.scale.set(0.95, 1, 1.75); }
  }
  progress(1);
  const ms = performance.now() - T0;
  console.info('[ant] built in', ms.toFixed(0), 'ms; ant tris LOD0', A.lod0.index.count / 3, 'hair', A.hair.index.count / 3, 'LOD1', A.lod1.index.count / 3, 'LOD2', A.lod2.index.count / 3);
  window.__ant = { TT, buildMs: ms, chambers, tunnels: tunnels.length, update, guide, trail, crowds, camera, scene, renderer, THREE, A };
  return { update, cullables };
}

// LookInsideVR v3 — THE HUMAN BODY. You are a red blood cell, and you choose your path (WORLD-API.md "Route graph").
// Route: route.js (3D) + map.js (anatomy chart). Stops and facts: stops.js. Anatomy references: ANATOMY-NOTES.md.
import * as TX from './tex.js';
import { makeShared, tissue } from './mats.js';
import { ringTube, fbm3, noise3, mergeGeos, rbcGeo } from './geo.js';
import { makeBlood } from './blood.js';
import { buildSets } from './sets.js';
import { SEGMENTS, JUNCTIONS } from './route.js';
import { drawBodyMap, mapPos } from './map.js';
import { STOPS } from './stops.js';

const BEAT = 0.857;   // seconds per beat (70 bpm), same as the engine heartbeat sound

// Per segment: radius keys [s, r] (s < 0 counts back from the end), tissue zones [a, b, kind] (b = -0 means the end) and oxygen keys [s, 0..1].
const PROF = {
  marrow: { r: [[0, 7], [8, 12], [22, 15.5], [40, 15.5], [58, 15], [72, 8], [84, 3.4], [-1, 4.4]], z: [[0, 80, 'marrow'], [80, -0, 'vein']], o: [[0, 0]] },
  ivcLow: { r: [[0, 4.4]], z: [[0, -0, 'vein']], o: [[0, 0]] },
  ivcMid: { r: [[0, 4.4]], z: [[0, -0, 'vein']], o: [[0, 0]] },
  ivcHigh: { r: [[0, 4.4]], z: [[0, -0, 'vein']], o: [[0, 0]] },
  svc: { r: [[0, 4.2], [-1, 4.4]], z: [[0, -0, 'vein']], o: [[0, 0]] },
  rheart: { r: [[0, 4.4], [4, 6.5], [11, 9.5], [17, 7.5], [22, 5.4], [27, 7.5], [34, 10.5], [42, 11.5], [52, 9], [59, 5.5], [62, 4.6], [66, 4.6], [72, 4.2], [-1, 4.0]],
    z: [[0, 67, 'heart'], [67, -0, 'artery']], o: [[0, 0]] },
  lung: { r: [[0, 4.0], [14, 3.6], [30, 3.0], [42, 2.5], [90, 2.5], [102, 3.0], [118, 3.6], [-1, 4.0]], z: [[0, 36, 'artery'], [36, 98, 'alveoli'], [98, -0, 'vein']], o: [[0, 0], [56, 0], [76, 1]] },
  lheart: { r: [[0, 4.0], [4, 6], [11, 9], [18, 7], [25, 5.2], [30, 7], [37, 10], [44, 11], [54, 8.5], [61, 5], [64, 4.6], [70, 4.8], [80, 4.8], [-1, 4.6]],
    z: [[0, 69, 'heart'], [69, -0, 'artery']], o: [[0, 1]] },
  brain: { r: [[0, 3.4], [16, 3.0], [28, 2.6], [70, 2.6], [78, 3.0], [-1, 3.8]], z: [[0, 26, 'artery'], [26, 74, 'brain'], [74, -0, 'vein']], o: [[0, 1], [44, 1], [64, 0]] },
  arm: { r: [[0, 3.6], [25, 3.0], [38, 2.2], [46, 1.7], [76, 1.7], [84, 2.4], [95, 3.0], [-1, 3.8]], z: [[0, 42, 'artery'], [42, 80, 'hand'], [80, -0, 'vein']], o: [[0, 1], [55, 1], [72, 0]], vvalves: [94, 108] },
  aortaD: { r: [[0, 4.6], [-1, 4.3]], z: [[0, -0, 'artery']], o: [[0, 1]] },
  liver: { r: [[0, 3.4], [16, 2.6], [24, 1.8], [50, 1.8], [58, 3.0], [76, 3.2], [82, 2.8], [126, 2.8], [134, 3.4], [-1, 4.0]],
    z: [[0, 22, 'artery'], [22, 54, 'gut'], [54, 78, 'vein'], [78, 128, 'liver'], [128, -0, 'vein']], o: [[0, 1], [30, 1], [48, 0.35], [100, 0.3], [122, 0]] },
  kidney: { r: [[0, 3.4], [40, 3.0], [58, 2.4], [66, 2.5], [112, 2.5], [120, 2.0], [132, 3.0], [-1, 3.8]], z: [[0, 62, 'artery'], [62, 114, 'kidney'], [114, -0, 'vein']], o: [[0, 1], [100, 1], [125, 0]] },
  leg: { r: [[0, 4.0], [60, 3.4], [96, 2.6], [104, 1.6], [111, 0.8], [158, 0.8], [165, 1.6], [173, 3.0], [-1, 4.0]], z: [[0, 106, 'artery'], [106, 113, 'cap'], [113, 129, 'muscle'], [129, 165, 'cap'], [165, -0, 'vein']],
    o: [[0, 1], [128, 1], [150, 0]], vvalves: [188, 214, 240] }
};
// set pieces (index order is what sets.js expects): seg, centre (m), half-extent (m); hearts also give their valve positions
const SETDEF = [
  { id: 'marrow', seg: 'marrow', s0: 40, ext: 31 }, { id: 'heartR', seg: 'rheart', s0: 40, ext: 26, vIn: 22, vOut: 62 },
  { id: 'lungs', seg: 'lung', s0: 66, ext: 34 }, { id: 'heartL', seg: 'lheart', s0: 44, ext: 26, vIn: 25, vOut: 64 },
  { id: 'brain', seg: 'brain', s0: 50, ext: 26 }, { id: 'liver', seg: 'liver', s0: 102, ext: 26 },
  { id: 'kidney', seg: 'kidney', s0: 88, ext: 26 }, { id: 'toes', seg: 'leg', s0: 135, ext: 26 },
  { id: 'hand', seg: 'arm', s0: 60, ext: 20 }, { id: 'gut', seg: 'liver', s0: 38, ext: 18 },
  { id: 'muscle', seg: 'leg', s0: 121, ext: 8 }
];

// set by build: shared uniforms and helpers for the rider's own red blood cell (see-yourself view)
let SH = null;
function makeAvatar(ctx) {
  const THREE = ctx.THREE, g = new THREE.Group();
  const geo = rbcGeo(THREE, 0.62, 16, 44);   // one biconcave disc, about 2.8k triangles, one draw call
  const plain = new THREE.MeshPhysicalMaterial({ color: 0xb01822, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const cell = new THREE.Mesh(geo, plain); cell.position.y = -0.2; g.add(cell);
  const col = new THREE.Color(); let rich = false;
  return { obj: g, update(dt, t) {
    if (!rich && SH) { rich = true; cell.material = tissue(THREE, SH.U, { map: SH.thick, color: 0xc01a22, rough: 0.42, clearcoat: 0.5, ccRough: 0.25, sss: 0xff2412, sssAmt: 1.0, thin: 0.95, thinTint: 0.8, rim: 0.3, rimCol: 0xff8a70, env: 1.0 }); }
    // a living cell: it rocks and flexes slowly in the flow (small, smooth, never jerky)
    cell.rotation.x = 0.07 * Math.sin(t * 0.8); cell.rotation.z = 0.06 * Math.sin(t * 0.63 + 1.3);
    const sq = 1 + 0.03 * Math.sin(t * 1.1); cell.scale.set(sq, 1 / (sq * sq), sq);
    if (rich) cell.material.color.copy(SH.oxy(col));
  } };
}

export default {
  ownsScene: true,
  particles: [],
  fog: '#2a060a', fogDensity: 0.032, exposure: 1.0,
  // v3 game layer (WORLD-API "Game layer"): find-by-looking targets are registered in build, quizzes live on the stops
  missions: [
    { id: 'valves', title: 'Spot 2 heart valves', kind: 'find', tag: 'valve', count: 2 },
    { id: 'wbc', title: 'Find 3 white blood cells', kind: 'find', tag: 'wbc', count: 3 },
    { id: 'organs', title: 'Discover 3 body parts', kind: 'find', tag: 'organ', count: 3 },
    { id: 'quiz', title: 'Answer 4 questions', kind: 'quiz', count: 4 }
  ],
  badge: { title: 'Junior Blood Cell Pilot', line: 'You rode the bloodstream through the heart, the lungs and out to the body.' },
  avatar(ctx) { return makeAvatar(ctx); },
  introBody: 'You were just born in the bone marrow. Real red blood cells visit one organ per lap, then head back to the heart. At each fork in the arteries, you choose where to go.',
  segments: SEGMENTS, junctions: JUNCTIONS, stops: STOPS,
  map: { draw: drawBodyMap, pos: mapPos, panel: [0.84, 1.26], px: [1024, 1536], stops: [], route: [] },
  build(ctx) { return buildBody(ctx); }
};

async function buildBody(ctx) {
  const t0 = performance.now();
  const { THREE, scene, camera, rig, renderer, route } = ctx;
  const quality = (() => { try { return ctx.quality || 1; } catch (e) { return 1; } })();
  if (!ctx.toneMappingSet) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; }
  const prog = f => { try { ctx.progress && ctx.progress(f); } catch (e) {} };
  const yieldF = async () => { if (ctx.tick) await ctx.tick(); };
  const SG = route.segs, IX = route.index;

  /* ---------- shared uniforms + textures ---------- */
  const U = makeShared(THREE);
  // hero tissue textures are baked offline (tools-body/bake_tex.mjs); if a file fails to load, a simpler one is generated here instead
  const baked = async (n, o) => { try { return await TX.loadBaked(THREE, n, o); } catch (e) { return null; } };
  const [bLining, bCap, bHeart, bMuscle, bLeaf] = await Promise.all([baked('lining'), baked('cap'), baked('heart', { aniso: 8 }), baked('muscle'), baked('leaflet', { clampV: true })]);
  const T = {
    endo: bLining || TX.endothelium(THREE, { seed: 7, base: 0xe0a8a0, dark: 0x8a3038 }),
    endoCap: bCap || TX.endothelium(THREE, { seed: 9, gx: 2, gy: 2, base: 0xe0a8a0, dark: 0x8a3038, size: 256, bump: 4 }),
    muscle: bMuscle || TX.muscle(THREE, { base: 0xc87868, dark: 0x4a0a10 }), leaflet: bLeaf,
    bone: TX.bone(THREE, {}), marrow: TX.marrow(THREE, {}), net: TX.capNet(THREE, { cap: 0xb83444, mem: 0xf0c6c2, width: 0.055, memA: 0.5 }),
    fen: TX.capNet(THREE, { seed: 77, grid: 14, holes: true, cap: 0xd27a70, mem: 0xe0a090, width: 0.08, size: 256 }),
    caustic: TX.caustic(THREE), dot: TX.softDot(THREE), sieve: TX.sieve(THREE), podo: TX.podo(THREE), stri: TX.striated(THREE)
  };
  T.vein = T.endo; T.trab = bHeart || T.muscle;
  U.uCaust.value = T.caustic; U.uDetail.value = TX.detail(THREE); U.uPulseK.value = 1 / 26;
  prog(0.25); await yieldF();

  /* ---------- environment map for wet reflections (procedural room, PMREM) ---------- */
  const pmrem = ctx.pmrem || new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: {},
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize(vD);
      vec3 c = mix(vec3(0.06,0.005,0.01), vec3(0.55,0.16,0.14), smoothstep(-0.6, 0.9, d.y));
      c += vec3(1.6,1.2,1.05) * pow(max(dot(d, normalize(vec3(0.3,0.8,0.4))),0.0), 40.0);
      c += vec3(5.0,4.6,4.2) * pow(max(dot(d, normalize(vec3(-0.2,0.6,0.75))),0.0), 260.0);
      c += vec3(3.5,3.1,2.8) * pow(max(dot(d, normalize(vec3(0.7,0.35,-0.3))),0.0), 180.0);
      c += vec3(1.0,0.45,0.35) * pow(max(dot(d, normalize(vec3(-0.6,0.2,-0.5))),0.0), 18.0);
      c += vec3(0.8,0.5,0.4) * pow(max(dot(d, normalize(vec3(0.5,-0.1,-0.8))),0.0), 30.0);
      gl_FragColor = vec4(c,1.0); }` });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), envMat));
  scene.environment = pmrem.fromScene(envScene, 0.02).texture; envMat.dispose();

  /* ---------- per-segment tables: radius, oxygen, stable basis ---------- */
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const keyS = (g, s) => (s < 0 ? g.len + s + 1 : s);
  const keysAt = (g, keys, s) => {
    let a = keys[0], sa = keyS(g, a[0]);
    if (keys.length === 1 || s <= sa) return a[1];
    for (let i = 1; i < keys.length; i++) { const b = keys[i], sb = keyS(g, b[0]); if (s <= sb) return a[1] + (b[1] - a[1]) * sm(sa, sb, s); a = b; sa = sb; }
    return a[1];
  };
  const STEP = 0.25, ORGAN = { alveoli: 1, brain: 1, liver: 1, kidney: 1, hand: 1, gut: 1, muscle: 1 };
  SG.forEach(g => {
    const p = PROF[g.id]; g.prof = p; const n = Math.ceil(g.len / STEP) + 2; g.R = new Float32Array(n); g.O = new Float32Array(n);
    for (let i = 0; i < n; i++) { const s = Math.min(g.len, i * STEP); g.R[i] = keysAt(g, p.r, s) * (1 + 0.05 * Math.sin(s * 0.21 + g.k) + 0.03 * Math.sin(s * 0.57 + 2 * g.k));
      p.z.forEach(([za, zb, kind]) => { if (kind !== 'cap') return; const ze = Object.is(zb, -0) ? g.len : zb;   // a capillary pinches in every few metres: cells have to squeeze through
        g.R[i] *= 1 - 0.15 * sm(za + 4, za + 10, s) * (1 - sm(ze - 10, ze - 4, s)) * Math.pow(0.5 + 0.5 * Math.cos(s * 0.9), 4); });
      (p.vvalves || []).forEach(v => { const d = s - v; if (d > -1 && d < 7) g.R[i] *= 1 + 0.14 * Math.sin(Math.PI * (d + 1) / 8); });   // valve sinus: the wall flares behind each cusp
      g.O[i] = keysAt(g, p.o, s); }
    g.zones = p.z.map(([a, b, kind]) => ({ a, b: Object.is(b, -0) ? g.len : b, kind }));
    // how far "inside an organ" each point is (0..1, eased over 10 m): the blood thins out there so the place itself can be seen
    g.Z = new Float32Array(n);
    for (let i = 0; i < n; i++) { const s = Math.min(g.len, i * STEP); let w = 0; g.zones.forEach(z => { if (ORGAN[z.kind]) w = Math.max(w, sm(z.a, z.a + 10, s) * (1 - sm(z.b - 10, z.b, s))); }); g.Z[i] = w; }
  });
  const tab = (arr, s) => { const f = Math.max(0, s) / STEP, i = Math.min(arr.length - 2, Math.floor(f)), k = Math.min(1, f - i); return arr[i] + (arr[i + 1] - arr[i]) * k; };
  const radS = (k, s) => tab(SG[k].R, s), orgW = (k, s) => tab(SG[k].Z, s);
  const kindAt = (k, s) => { const z = SG[k].zones; for (let i = 0; i < z.length; i++) if (s <= z[i].b) return z[i].kind; return z[z.length - 1].kind; };
  const UPV = new THREE.Vector3(0, 1, 0), fr = { pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() };
  const mkB = () => ({ p: new THREE.Vector3(), T: new THREE.Vector3(), X: new THREE.Vector3(), Y: new THREE.Vector3() });
  // stable "level" basis along a segment (X = sideways, Y = up-ish), so cross-sections never twist
  const basisS = (k, s, o) => { route.frame(k, s, fr); o.p.copy(fr.pos); o.T.copy(fr.T); o.X.crossVectors(UPV, fr.T).normalize(); o.Y.crossVectors(fr.T, o.X).normalize(); return o; };
  const venous = new THREE.Color(0x4a0c18), arterial = new THREE.Color(0xac1a1c);
  const oxyKS = (k, s, out) => out.copy(venous).lerp(arterial, tab(SG[k].O, s));

  /* ---------- graph nodes (forks and merges): which segment ends meet where ---------- */
  const nodes = [];
  SG.forEach(g => [0, 1].forEach(end => {
    const p = end ? g.P[g.n] : g.P[0];
    let nd = nodes.find(n => n.pos.distanceTo(p) < 0.2); if (!nd) { nd = { pos: p.clone(), ports: [] }; nodes.push(nd); }
    nd.ports.push({ k: g.k, end });
  }));
  // a port's lumen near the node, as 3 capsules following the curve (for cutting clean openings)
  const portCaps = (pt, maxLen) => {
    const g = SG[pt.k], caps = [], L0 = Math.min(maxLen, g.len * 0.45);
    for (let q = 0; q < 3; q++) {
      const s0 = L0 * q / 3, s1 = L0 * (q + 1) / 3, sa = pt.end ? g.len - s0 : s0, sb = pt.end ? g.len - s1 : s1;
      route.frame(pt.k, sa, fr); const a = fr.pos.clone(); route.frame(pt.k, sb, fr); const b = fr.pos.clone();
      caps.push([a, b, Math.min(radS(pt.k, sa), radS(pt.k, sb)) * 0.97]);
    }
    return caps;
  };

  /* ---------- lights: ONE real light (the set's key / back light) + hemisphere; the rider's headlamp is a cheap shader term (mats.js) ---------- */
  const hemi = new THREE.HemisphereLight(0xff8a80, 0x1a0205, 0.45); scene.add(hemi);
  const lampPos = U.uLampPos.value;
  const back = new THREE.PointLight(0xff3020, 40, 0, 1.4); scene.add(back);

  /* ---------- materials ---------- */
  const M = {
    // artery: pale, wet intima (no clearcoat: the wall fills the whole view, so its shader has to stay cheap)
    artery: o => tissue(THREE, U, Object.assign({ vertexColors: true, map: T.endo.map, nmap: T.endo.nmap, normal: 0.9, rough: 0.38, env: 1.0,
      sss: 0xff3a24, sssAmt: 0.8, thin: 0.7, rim: 0.3, rimCol: 0xffb0a0, pulse: true, caustic: true, causAmt: 0.22, causScale: [0.5, 0.8], holes: true, detail: [11, 11, 0.35], fuzz: true }, o)),
    vein: o => tissue(THREE, U, Object.assign({ vertexColors: true, color: 0xc4a2c2, map: T.vein.map, nmap: T.vein.nmap, normal: 0.8, rough: 0.42, env: 0.9,
      sss: 0xa02850, sssAmt: 0.85, thin: 0.9, rim: 0.3, rimCol: 0xc8a0c8, caustic: true, causAmt: 0.18, causScale: [0.5, 0.8], holes: true, detail: [11, 11, 0.3], fuzz: true }, o)),
    branch: () => tissue(THREE, U, { clip: true, map: T.endo.map, nmap: T.endo.nmap, color: 0xe0b0a8, rough: 0.45, env: 0.8, sss: 0xff3a24, sssAmt: 0.85, thin: 0.8, rim: 0.2, pulse: true }),
    // heart wall: trabeculae carneae under glistening endocardium (the one big surface that gets a clearcoat)
    heart: o => tissue(THREE, U, Object.assign({ color: 0xffffff, vertexColors: true, map: T.trab.map, nmap: T.trab.nmap, normal: 1.0, rough: 0.4, clearcoat: 0.5, ccRough: 0.2,
      env: 0.9, sss: 0xd0241c, sssAmt: 0.55, thin: 0.5, rim: 0.2, rimCol: 0xffc0b0, pulse: true, pulseMode: 1, caustic: true, causAmt: 0.1, causScale: [0.35, 0.5] }, o)),
    marrow: o => tissue(THREE, U, Object.assign({ vertexColors: true, map: T.marrow.map, nmap: T.marrow.nmap, normal: 1.0, rough: 0.55, env: 0.8,
      sss: 0xff5a20, sssAmt: 0.9, thin: 0.6, rim: 0.2, rimCol: 0xffa060, pulse: true, pulseMode: 2, caustic: true, causAmt: 0.2 }, o)),
    membrane: (o = {}) => tissue(THREE, U, Object.assign({ map: T.endo.map, nmap: T.endo.nmap, normal: 0.8, rough: 0.36, env: 1.0,
      sss: 0xff3a30, sssAmt: 0.9, thin: 0.8, rim: 0.4, rimCol: 0xff9a90, transparent: true, fresAlpha: true, opMin: 0.22, opMax: 0.95, pulse: true }, o)),
    // capillary: one thin layer of flat cells; the tissue outside glows through it
    capillary: o => tissue(THREE, U, Object.assign({ map: T.endoCap.map, nmap: T.endoCap.nmap, normal: 0.9, rough: 0.4, env: 0.9,
      sss: 0xff6a50, sssAmt: 0.9, thin: 1.0, glow: 0x5a2420, rim: 0.3, rimCol: 0xffc0b0, pulse: true, detail: [14, 11, 0.45], fuzz: true }, o))
  };
  const matFor = (kind, caps) => {
    const c = caps ? { caps: true } : {};
    if (kind === 'heart') return M.heart(c);
    if (kind === 'marrow') return M.marrow(c);
    if (kind === 'vein') return M.vein(c);
    if (kind === 'artery') return M.artery(c);
    if (kind === 'cap') return M.capillary(c);
    // liver sinusoid: an opaque sieve with real holes (cut out, so no blending cost); you see the liver cells through it
    if (kind === 'liver') return tissue(THREE, U, Object.assign({ map: T.sieve.map, nmap: T.sieve.nmap, normal: 1.0, color: 0xffffff, rough: 0.45, env: 0.8, sss: 0xff7a40, sssAmt: 0.9, thin: 0.8,
      rim: 0.3, rimCol: 0xffc090, pulse: true, cut: true }, c));
    // brain capillary: continuous and sealed, like tinted glass with fine seams where the wall cells are zipped together
    if (kind === 'brain') return M.membrane(Object.assign({ map: T.endoCap.map, nmap: T.endoCap.nmap, color: 0xc8c4f0, sss: 0x8a70ff, rimCol: 0xc0d0ff, opMin: 0.72, opMax: 1.0, detail: [14, 11, 0.4] }, c));
    if (kind === 'alveoli') return M.membrane(Object.assign({ map: T.endoCap.map, nmap: T.endoCap.nmap, color: 0xffe4e0, sss: 0xff7a70, opMin: 0.07, opMax: 0.85, rimCol: 0xf0f4ff }, c));
    if (kind === 'gut') return M.membrane(Object.assign({ sss: 0xff6a50, opMin: 0.2, rimCol: 0xffb090 }, c));
    if (kind === 'hand') return M.membrane(Object.assign({ map: T.endoCap.map, nmap: T.endoCap.nmap, sss: 0xff5040, opMin: 0.5, glow: 0x4a2018, rimCol: 0xffa090, detail: [14, 11, 0.45] }, c));
    if (kind === 'muscle') return M.membrane(Object.assign({ map: T.endoCap.map, nmap: T.endoCap.nmap, sss: 0xff5040, opMin: 0.16, opMax: 0.9, rimCol: 0xffb0a0 }, c));
    // glomerular capillary: fenestrated (full of tiny windows), so the filtrate can leave
    if (kind === 'kidney') return M.membrane(Object.assign({ map: T.fen.map, nmap: T.fen.nmap, color: 0xffe0c0, sss: 0xff8040, opMin: 0.1, opMax: 0.88, rimCol: 0xffe0a0 }, c));
    return M.membrane(Object.assign({}, c));
  };
  const setCaps = (mat, caps) => { const u = mat.userData.u; caps.slice(0, 12).forEach((c, i) => { u.uCapA.value[i].set(c[0].x, c[0].y, c[0].z, c[2]); u.uCapB.value[i].copy(c[1]); }); };

  /* ---------- the vessel walls: one tube per tissue zone, cut open where vessels meet ---------- */
  const cullables = [], updates = [];
  const vis = { lo: new Float32Array(SG.length), hi: new Float32Array(SG.length) };
  let visK = -1, visS = -1e9, visN = 0;
  const nChosen = () => { let n = 0; for (const j in route.chosen) n += 1 + route.chosen[j]; return n; };
  const fresh = () => { if (route.seg !== visK || Math.abs(route.s - visS) > 3 || visN !== nChosen()) computeVis(); };
  const inVis = (k, a, b) => { fresh(); return vis.hi[k] >= a && vis.lo[k] <= b; };
  const B = mkB();
  let lastShade = 1; const shadeFn = () => lastShade;
  const dispFor = kind => (i, a, R) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const x = R.p[0] + (R.x[0] * ca + R.y[0] * sa) * R.r, y = R.p[1] + (R.x[1] * ca + R.y[1] * sa) * R.r, z = R.p[2] + (R.x[2] * ca + R.y[2] * sa) * R.r;
    if (kind === 'heart') {
      // trabeculae carneae: interlacing muscular ridges, strongest in the ventricle, smoother near the valves
      const w = sm(5, 9, R.r), n = fbm3(x * 0.11, y * 0.11, z * 0.11), n2 = fbm3(x * 0.3 + 5, y * 0.3, z * 0.3);
      const r1 = Math.pow(1 - Math.abs(Math.sin(a * 4 + R.s * 0.09 + n * 5)), 3), r2 = Math.pow(1 - Math.abs(Math.sin(a * 6 - R.s * 0.15 + n * 7)), 3), r3 = Math.pow(1 - Math.abs(Math.sin(a * 9 + R.s * 0.27 + n * 9)), 3);
      const ridge = Math.min(1.5, r1 + r2 * 0.8 + r3 * 0.45), pit = sm(0.3, 0.0, ridge) * sm(0.4, 0.65, n);
      lastShade = 0.34 + 0.8 * Math.min(1, ridge * 0.75 + n * 0.25) * (0.5 + 0.5 * w) + 0.3 * (1 - w) - 0.12 * pit * w;   // crevices are baked darker (ambient occlusion)
      return 1 + (n - 0.5) * 0.12 - w * (0.085 * ridge - 0.04 * pit);
    }
    if (kind === 'marrow') { const n = fbm3(x * 0.1, y * 0.1, z * 0.1); lastShade = 0.35 + 0.9 * n; return 1 + (n - 0.5) * 0.35 * sm(4, 8, R.r); }
    if (kind === 'cap') {   // one layer of flat endothelial cells; each nucleus makes a soft bulge into the lumen
      const f = R.s / 2.3, is = Math.floor(f), fs = f - is, h = Math.sin(is * 12.9898) * 43758.5453, jit = h - Math.floor(h);
      const fa = a / 6.2832 * 3 + jit * 3, ia = Math.floor(fa), fr2 = fa - ia;
      const d2 = ((fs - 0.5) / 0.3) ** 2 + ((fr2 - 0.5) / 0.2) ** 2;
      return 1 - 0.16 * Math.exp(-d2 * 2.2) + (noise3(x * 0.5, y * 0.5, z * 0.5) - 0.5) * 0.04;
    }
    const n = fbm3(x * 0.13, y * 0.13, z * 0.13);
    if (kind === 'vein') { lastShade = 0.6 + 0.6 * n; const ov = 1 / Math.sqrt(ca * ca + (sa / 0.8) * (sa / 0.8)); return ov * (1 + (n - 0.5) * 0.1); }   // veins sag into an oval
    lastShade = 0.62 + 0.6 * n;
    // arteries: smooth glistening intima with faint longitudinal folds
    // big elastic arteries (the aorta) also carry soft ridges that run along the vessel
    const big = sm(4.25, 4.6, R.r);
    lastShade -= 0.12 * big * Math.pow(Math.abs(Math.sin(a * 4 + n * 3)), 2);
    return 1 + (n - 0.5) * 0.08 + 0.018 * Math.pow(Math.abs(Math.sin(a * 9 + n * 2)), 3) + 0.03 * big * Math.pow(Math.abs(Math.sin(a * 4 + n * 3)), 2);
  };
  const ringsFor = (k, a, b, step) => {
    const n = Math.max(2, Math.ceil((b - a) / step) + 1), rings = [];
    for (let i = 0; i < n; i++) { const s = a + (b - a) * i / (n - 1); basisS(k, s, B); rings.push({ p: B.p.toArray(), x: B.X.toArray(), y: B.Y.toArray(), r: radS(k, s), s: SG[k].off + s }); }
    return rings;
  };
  const NODE_CUT = 26;
  const zoneMeshes = [];
  SG.forEach(g => {
    const startNode = nodes.find(n => n.ports.some(p => p.k === g.k && p.end === 0)), endNode = nodes.find(n => n.ports.some(p => p.k === g.k && p.end === 1));
    const capsFor = end => { const nd = end ? endNode : startNode; const out = []; nd.ports.forEach(p => { if (p.k === g.k && p.end === end) return; portCaps(p, NODE_CUT + 4).forEach(c => out.push(c)); }); return out; };
    g.zones.forEach(z => {
      // split each zone so only the short pieces next to a fork carry the opening-cut shader
      const cuts = [z.a, Math.max(z.a, Math.min(z.b, NODE_CUT)), Math.min(z.b, Math.max(z.a, g.len - NODE_CUT)), z.b].filter((v, i, arr) => i === 0 || v > arr[i - 1] + 0.01);
      for (let q = 0; q < cuts.length - 1; q++) {
        const a = cuts[q], b = cuts[q + 1], nearStart = a < NODE_CUT - 0.01, nearEnd = b > g.len - NODE_CUT + 0.01;
        const caps = (nearStart ? capsFor(0) : []).concat(nearEnd ? capsFor(1) : []);
        const mat = matFor(z.kind, caps.length > 0); if (caps.length) setCaps(mat, caps);
        let step = 0.75, radial = 36, around = 3, texLen = 9;
        if (z.kind === 'heart') { step = 0.42; radial = 112; around = 6; texLen = 12; }
        else if (z.kind === 'marrow') { step = 0.8; radial = 56; around = 10; }
        else if (z.kind === 'cap') { step = 0.25; radial = 30; around = 1; texLen = 6; }
        else if (z.kind === 'vein') { radial = 32; around = 3; }
        else if (z.kind === 'artery') { radial = 48; }
        else { around = 2; }
        const geo = ringTube(THREE, ringsFor(g.k, a, b, step), radial, { inward: true, around, texLen, pulse: true, disp: dispFor(z.kind), twist: z.kind === 'heart' ? 0.4 : 0, shade: mat.vertexColors ? shadeFn : null });
        const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; if (mat.transparent) mesh.renderOrder = 3;
        scene.add(mesh); zoneMeshes.push({ mesh, k: g.k, a, b, kind: z.kind, mat });
        cullables.push({ obj: mesh, test: () => inVis(g.k, a - 26, b + 26) });
      }
    });
  });
  prog(0.45); await yieldF();

  /* ---------- fork bulbs: a small rounded wall where branches part, so the crotch between openings is closed ---------- */
  nodes.forEach(nd => {
    if (nd.ports.length < 2) return;
    let rmax = 0; nd.ports.forEach(p => { rmax = Math.max(rmax, radS(p.k, p.end ? SG[p.k].len : 0)); });
    const caps = []; nd.ports.forEach(p => portCaps(p, NODE_CUT + 4).forEach(c => caps.push(c)));
    const k0 = nd.ports[0], kind = kindAt(k0.k, k0.end ? SG[k0.k].len : 0);
    const mat = matFor(kind === 'heart' ? 'heart' : kind === 'vein' ? 'vein' : 'artery', true); setCaps(mat, caps); mat.side = THREE.BackSide;
    const geo = new THREE.SphereGeometry(rmax * 1.04, 48, 32); geo.translate(nd.pos.x, nd.pos.y, nd.pos.z);
    { const uvA = geo.attributes.uv.array; for (let q = 0; q < uvA.length; q += 2) { uvA[q] *= 3; uvA[q + 1] *= 2; } }   // same cell size as the vessel walls
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(0.85), 3));
    geo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(SG[k0.k].off), 1));
    geo.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(rmax), 1));
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh);
    cullables.push({ obj: mesh, test: () => { fresh(); return nd.ports.some(p => p.end ? vis.hi[p.k] >= SG[p.k].len - 30 : vis.lo[p.k] <= 30); } });
  });

  /* ---------- side branches along big vessels: real openings with a vessel you can see down ---------- */
  const brGeos = [];
  const tv = new THREE.Vector3(), dir = new THREE.Vector3(), D = new THREE.Vector3();
  zoneMeshes.filter(z => (z.kind === 'artery' || z.kind === 'vein') && z.b - z.a > 16 && z.a >= NODE_CUT - 0.1 && z.b <= SG[z.k].len - NODE_CUT + 0.1).forEach((z, q) => {
    const lenM = z.b - z.a, nb = lenM > 34 ? 2 : 1, holes = z.mat.userData.holes; let hi = 0; z.brs = [];
    for (let b = 0; b < nb; b++) {
      const s = z.a + lenM * (nb === 1 ? 0.5 : 0.3 + 0.4 * b); basisS(z.k, s, B); const r = radS(z.k, s);
      const ang = (q * 2.1 + b * 2.6) + 0.9;
      dir.copy(B.X).multiplyScalar(Math.cos(ang)).addScaledVector(B.Y, Math.sin(ang)).normalize();
      const beta = 0.75 + 0.15 * Math.sin(q * 3 + b);
      D.copy(B.T).multiplyScalar(Math.cos(beta)).addScaledVector(dir, Math.sin(beta)).normalize();
      const rb = r * (0.42 + 0.1 * Math.sin(q + b * 2)), pts = [];
      for (let w = 0; w <= 6; w++) { const t = w / 6 * 30; tv.copy(B.p).addScaledVector(dir, r * 0.35).addScaledVector(D, t).addScaledVector(dir, t * t * 0.004); pts.push(tv.clone()); }
      const curve = new THREE.CatmullRomCurve3(pts), nr = 32, rings = [], frs = curve.computeFrenetFrames(nr, false);
      for (let w = 0; w <= nr; w++) { const t = w / nr, pp = curve.getPointAt(t); rings.push({ p: pp.toArray(), x: frs.normals[w].toArray(), y: frs.binormals[w].toArray(), r: rb * (1 - 0.45 * t), s: SG[z.k].off + s + t * 30 }); }
      brGeos.push({ g: ringTube(THREE, rings, 16, { inward: true, around: 1, texLen: 9, pulse: true, disp: (i, a, R) => 1 + (noise3(R.p[0] * 0.2 + a, R.p[1] * 0.2, R.p[2] * 0.2) - 0.5) * 0.1 }), z });
      tv.copy(B.p).addScaledVector(dir, r * 0.98).addScaledVector(B.T, rb * 0.25);
      if (hi < 4) holes[hi++].set(tv.x, tv.y, tv.z, rb * 0.93);
      z.brs.push([B.p.clone(), B.T.clone(), r]);
    }
  });
  zoneMeshes.forEach(z => {
    const list = brGeos.filter(b => b.z === z).map(b => b.g); if (!list.length) return;
    const bm = M.branch(); (z.brs || []).forEach((c, k) => { if (k < 2) { bm.userData.u.uCylA.value[k].set(c[0].x, c[0].y, c[0].z, c[2]); bm.userData.u.uCylD.value[k].copy(c[1]); } });
    const mesh = new THREE.Mesh(mergeGeos(THREE, list), bm); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh);
    cullables.push({ obj: mesh, test: () => inVis(z.k, z.a - 26, z.b + 26) });
  });
  prog(0.55); await yieldF();

  /* ---------- set pieces ---------- */
  const dev = !!(ctx.params && ctx.params.has('dev'));
  const game = ctx.game && typeof ctx.game.target === 'function' ? ctx.game : (dev ? { n: 0, tags: {}, target(o, opt) { this.n++; this.tags[opt.tag] = (this.tags[opt.tag] || 0) + 1; } } : null);   // dev: count what would be registered on a v2 engine
  const SET = SETDEF.map((d, i) => ({ ...d, i, k: IX[d.seg] }));
  const riderDm = i => route.seg === SET[i].k ? route.s - SET[i].s0 : 1e9;
  const C = { THREE, scene, U, T, M, SET, SG, PROF, IX, orgW, radS, basisS, mkB, sm, tissue, cullables, updates, quality, oxyKS, kindAt, softDot: T.dot, renderer, route, inVis, riderDm, vis, targets: [], game, camPos: new THREE.Vector3(1e6, 0, 0) };
  const sets = buildSets(C);
  { basisS(IX.leg, 142, B); C.targets.push({ pos: B.p.clone().addScaledVector(B.Y, 0.6), opt: { tag: 'organ', label: 'Toe capillary', fact: 'Capillaries are so narrow that red blood cells pass through them in single file.', radius: 0.8 } }); }
  prog(0.8); await yieldF();

  /* ---------- blood ---------- */
  const blood = makeBlood(C);
  SH = { U, thick: blood.thick, oxy: out => oxyKS(route.seg, route.s, out) };

  /* ---------- things the rider can find by looking at them (v3 game layer; older engines have no ctx.game) ---------- */
  if (game) C.targets.forEach(tg => {
    const o = tg.obj || new THREE.Object3D(); if (!tg.obj) { o.position.copy(tg.pos); (tg.parent || scene).add(o); o.updateMatrixWorld(true); }
    try { game.target(o, tg.opt); } catch (e) { /* a target that fails to register must never stop the ride */ }
  });

  /* ---------- moods per place: fog, light colour, back-light anchor ---------- */
  const mood = (fog, dens, backCol, backI, sky, ground, hemiI, lamp = 0xfff0e6) => ({ fog: new THREE.Color(fog), dens, backCol: new THREE.Color(backCol), backI, sky: new THREE.Color(sky), ground: new THREE.Color(ground), hemiI, lamp: new THREE.Color(lamp) });
  // plain vessels: plasma-tinted haze (straw over red in arteries, wine in veins)
  const ARTV = mood(0x34100a, 0.041, 0xff8a58, 8, 0xffb8a0, 0x140405, 0.3, 0xfff0e0);
  const VEINV = mood(0x1c0612, 0.046, 0xb86090, 7, 0xb090b0, 0x0c0308, 0.26, 0xf4e4f0);
  const MOODS = {
    marrow: mood(0x3a1406, 0.046, 0xffa050, 120, 0xffb880, 0x1e0604, 0.4, 0xfff0d8),          // warm ivory and amber, like light through bone
    heartR: mood(0x260609, 0.030, 0xffc8a8, 95, 0xffb8a8, 0x140304, 0.32, 0xfff0e6),
    lungs: mood(0x9c6c76, 0.022, 0xf0f4ff, 170, 0xf4f6ff, 0x4a2a34, 0.75, 0xf4f8ff),          // bright, airy, cool daylight
    heartL: mood(0x2c0609, 0.030, 0xffd0b0, 105, 0xffc0b0, 0x150304, 0.34, 0xfff0e6),
    brain: mood(0x0e0c26, 0.030, 0x70a8ff, 120, 0x8090ff, 0x06040e, 0.3, 0xdce8ff),           // deep indigo night, cool key
    liver: mood(0x241004, 0.040, 0xe89848, 70, 0xc89060, 0x120702, 0.28, 0xffe6c4),            // dim, dense, spice-brown
    kidney: mood(0x6e5416, 0.024, 0xfff4c4, 150, 0xffecb4, 0x2a1c06, 0.6, 0xfff8dc),          // clear golden filtrate
    toes: mood(0x3a0c0e, 0.050, 0xffb090, 40, 0xffa090, 0x180405, 0.3, 0xfff0e6),
    hand: mood(0x44181a, 0.042, 0xffc0a0, 100, 0xffd0c0, 0x180406, 0.42, 0xfff4ec),           // daylight glowing down through skin
    gut: mood(0x3a1a0a, 0.04, 0xffb070, 90, 0xffc890, 0x1a0804, 0.36, 0xffecd0),
    muscle: mood(0x3c0808, 0.044, 0xff6a50, 80, 0xff9080, 0x180304, 0.32, 0xffe8e0)           // deep crimson meat
  };
  const fogC = new THREE.Color(), cTmp = new THREE.Color();
  const baseM = { fog: new THREE.Color(), backCol: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(), dens: 0, backI: 0, hemiI: 0 };
  const camPos = C.camPos, anchor = new THREE.Vector3(), aheadF = { pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() };

  /* ---------- what is near along the route (graph-aware culling) ---------- */
  const VR = 72;   // fog hides everything past ~60 m
  function mark(k, a, b) { if (a < vis.lo[k]) vis.lo[k] = a; if (b > vis.hi[k]) vis.hi[k] = b; }
  function walkFwd(k, rem, depth) {
    if (rem <= 0 || depth > 5) return; const g = SG[k];
    if (g.junction) { const ch = route.chosen[g.junction]; if (ch !== undefined) { mark(ch, 0, rem); walkFwd(ch, rem - SG[ch].len, depth + 1); }
      else { const r2 = Math.min(rem, 30); route.junctions[g.junction].choices.forEach(c => mark(c.k, 0, r2)); } }   // undecided fork: just the openings
    else { mark(g.next, 0, rem); walkFwd(g.next, rem - SG[g.next].len, depth + 1); }
  }
  function computeVis() {
    vis.lo.fill(1e9); vis.hi.fill(-1e9);
    const k = route.seg, s = route.s, g = SG[k]; visK = k; visS = s; visN = nChosen();
    mark(k, s - VR, s + VR);
    walkFwd(k, VR - (g.len - s), 0);
    let rem = VR - s, p = route.prev >= 0 ? route.prev : g.pred, d = 0;
    while (rem > 0 && p >= 0 && d++ < 4) { mark(p, SG[p].len - rem, SG[p].len); rem -= SG[p].len; p = SG[p].pred; }
    // you can see into every vessel that meets at a fork near you
    // (decide which forks are near first, then open them up, so one fork never cascades into the next)
    for (let q = 0; q < nodes.length; q++) { const nd = nodes[q]; nd.near = false;
      for (let w = 0; w < nd.ports.length; w++) { const pt = nd.ports[w]; if (pt.end ? vis.hi[pt.k] >= SG[pt.k].len + 36 : vis.lo[pt.k] <= -36) nd.near = true; } }   // only forks within about 36 m of the rider
    for (let q = 0; q < nodes.length; q++) { const nd = nodes[q];
      if (nd.near) for (let w = 0; w < nd.ports.length; w++) { const pt = nd.ports[w]; if (pt.end) mark(pt.k, SG[pt.k].len - 30, SG[pt.k].len); else mark(pt.k, 0, 30); } }
  }
  computeVis();

  // pre-compile everything up front (no hitches on the first look at a set)
  const preCompileMs = Math.round(performance.now() - t0);
  try { renderer.compile(scene, camera); } catch (e) { /* engine may warm up itself */ }
  const buildMs = Math.round(performance.now() - t0);
  console.info('[body] built in', buildMs, 'ms (geometry+textures', preCompileMs, 'ms), programs', renderer.info.programs ? renderer.info.programs.length : '?');
  if (dev) window.__body = { camera, rig, scene, buildMs, radS, SET, SG, nodes, U, renderer, vis, computeVis, game,
    showAvatar() { const av = makeAvatar(ctx); av.obj.position.set(0, -0.45, -1.7); camera.add(av.obj); updates.push((dt, t) => av.update(dt, t, 0)); return true; },
    face() { route.relFrame(3, aheadF); route.relFrame(0, fr); aheadF.pos.sub(fr.pos); rig.quaternion.setFromAxisAngle(UPV, Math.atan2(-aheadF.pos.x, -aheadF.pos.z)); } };

  let flow = 1.2, visT = 0, artW = 0, easeK = -1, easeS = 0; const aTmp = new THREE.Vector3();
  function update(dt, t, u, riderVel, state) {
    U.uTime.value = t;
    U.uBeat.value = (typeof ctx.beat === 'number' ? ctx.beat : t / BEAT);
    visT -= dt; if (visT < 0) { visT = 0.15; computeVis(); }
    camera.getWorldPosition(camPos);
    lampPos.copy(camPos); lampPos.y += 0.25;
    const k = route.seg, s = route.s, rr = radS(k, s);
    U.uLampI.value = Math.min(1.8, 0.42 + 0.014 * rr * rr);

    // nearest set on this segment and how strongly we are "in" it
    let best = -1, bd = 1e9;
    for (let i = 0; i < SET.length; i++) if (SET[i].k === k) { const d = Math.abs(s - SET[i].s0); if (d < bd) { bd = d; best = i; } }
    const m = best >= 0 ? MOODS[SET[best].id] : ARTV, w = best >= 0 ? 1 - sm(SET[best].ext * 0.55, SET[best].ext + 14, bd) : 0;
    // artery vs vein base mood follows the blood's oxygen
    const vw = tab(SG[k].O, s);
    baseM.fog.copy(VEINV.fog).lerp(ARTV.fog, vw); baseM.dens = VEINV.dens + (ARTV.dens - VEINV.dens) * vw;
    baseM.backCol.copy(VEINV.backCol).lerp(ARTV.backCol, vw); baseM.backI = VEINV.backI + (ARTV.backI - VEINV.backI) * vw;
    baseM.sky.copy(VEINV.sky).lerp(ARTV.sky, vw); baseM.ground.copy(VEINV.ground).lerp(ARTV.ground, vw); baseM.hemiI = VEINV.hemiI + (ARTV.hemiI - VEINV.hemiI) * vw;
    // target look for this spot, then ease toward it (so passing from one set's reach into another's never shows as a jump)
    const snap = (easeK < 0 || (k !== easeK ? s > 4 : Math.abs(s - easeS) > 6)) ? 1 : Math.min(1, dt * 1.6);   // a QA jump lands mid-segment: snap; a real ride eases easeK = k; easeS = s;
    cTmp.copy(baseM.fog).lerp(m.fog, w); fogC.lerp(cTmp, snap);
    scene.fog.color.copy(fogC); if (scene.background && scene.background.isColor) scene.background.copy(fogC);
    scene.fog.density += (baseM.dens + (m.dens - baseM.dens) * w - scene.fog.density) * snap;
    if (C.fogD) C.fogD.value = scene.fog.density;
    if (ctx.ENV) { ctx.ENV.uFog.value.copy(fogC); ctx.ENV.uFogD.value = scene.fog.density; }
    cTmp.copy(VEINV.lamp).lerp(ARTV.lamp, vw).lerp(m.lamp, w); U.uLampCol.value.lerp(cTmp, snap);
    cTmp.copy(baseM.sky).lerp(m.sky, w); hemi.color.lerp(cTmp, snap); cTmp.copy(baseM.ground).lerp(m.ground, w); hemi.groundColor.lerp(cTmp, snap);
    hemi.intensity += (baseM.hemiI + (m.hemiI - baseM.hemiI) * w - hemi.intensity) * snap;
    // back light: a glow down the tunnel ahead in vessels, the set's own key light inside a set
    route.relFrame(17, aheadF);
    const sa = best >= 0 && sets[best] && sets[best].anchor;
    if (sa) aTmp.copy(aheadF.pos).lerp(sa, w); else aTmp.copy(aheadF.pos);
    anchor.lerp(aTmp, snap);
    back.position.copy(anchor); U.uBackPos.value.copy(anchor);
    cTmp.copy(baseM.backCol).lerp(m.backCol, w); back.color.lerp(cTmp, snap); U.uBackCol.value.copy(back.color);
    back.intensity += ((baseM.backI + (m.backI - baseM.backI) * w) * Math.min(1, 0.04 + rr * rr / 12) - back.intensity) * snap;   // in a narrow vessel the wall is right next to the light
    U.uBackI.value += (0.8 + 0.6 * w - U.uBackI.value) * snap;

    flow += ((state === 'stop' || state === 'choose' ? 0.9 : Math.max(0.9, riderVel * 1.1)) - flow) * Math.min(1, dt * 2);
    // blood surges with every heartbeat in the arteries and the heart, and runs steady in veins and capillaries
    const kd = kindAt(k, s); artW += ((kd === 'artery' || kd === 'heart' ? 1 : 0) - artW) * Math.min(1, dt * 1.5);
    const bph = U.uBeat.value, pc = 0.5 + 0.5 * Math.cos(6.2831853 * (bph - Math.floor(bph) - 0.18));
    blood.update(dt, t, riderVel, flow * (1 + 0.5 * artW * (pc * pc * pc - 0.3125)), camPos);
    for (let i = 0; i < sets.length; i++) if (sets[i] && sets[i].update && (!sets[i].group || sets[i].group.visible)) sets[i].update(dt, t, U.uBeat.value);
    for (let i = 0; i < updates.length; i++) updates[i](dt, t, U.uBeat.value);
  }
  return { update, cullables };
}

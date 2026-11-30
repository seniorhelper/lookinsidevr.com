// LookInsideVR v2 — THE HUMAN BODY. You are a red blood cell, and you choose your path (WORLD-API.md "Route graph").
// Route: route.js (3D) + map.js (anatomy chart). Stops and facts: stops.js. Anatomy references: ANATOMY-NOTES.md.
import * as TX from './tex.js';
import { makeShared, tissue } from './mats.js';
import { ringTube, fbm3, noise3, mergeGeos } from './geo.js';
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
  lung: { r: [[0, 4.0], [14, 3.6], [30, 3.0], [42, 2.5], [90, 2.5], [102, 3.0], [118, 3.6], [-1, 4.0]], z: [[0, 36, 'artery'], [36, 98, 'alveoli'], [98, -0, 'vein']], o: [[0, 0], [52, 0], [80, 1]] },
  lheart: { r: [[0, 4.0], [4, 6], [11, 9], [18, 7], [25, 5.2], [30, 7], [37, 10], [44, 11], [54, 8.5], [61, 5], [64, 4.6], [70, 4.8], [80, 4.8], [-1, 4.6]],
    z: [[0, 69, 'heart'], [69, -0, 'artery']], o: [[0, 1]] },
  brain: { r: [[0, 3.4], [16, 3.0], [28, 2.6], [70, 2.6], [78, 3.0], [-1, 3.8]], z: [[0, 26, 'artery'], [26, 74, 'brain'], [74, -0, 'vein']], o: [[0, 1], [44, 1], [64, 0]] },
  arm: { r: [[0, 3.6], [25, 3.0], [38, 2.2], [46, 1.7], [76, 1.7], [84, 2.4], [95, 3.0], [-1, 3.8]], z: [[0, 42, 'artery'], [42, 80, 'hand'], [80, -0, 'vein']], o: [[0, 1], [55, 1], [72, 0]], vvalves: [94, 108] },
  aortaD: { r: [[0, 4.6], [-1, 4.3]], z: [[0, -0, 'artery']], o: [[0, 1]] },
  liver: { r: [[0, 3.4], [16, 2.6], [24, 1.8], [50, 1.8], [58, 3.0], [76, 3.2], [82, 2.8], [126, 2.8], [134, 3.4], [-1, 4.0]],
    z: [[0, 22, 'artery'], [22, 54, 'gut'], [54, 78, 'vein'], [78, 128, 'liver'], [128, -0, 'vein']], o: [[0, 1], [30, 1], [48, 0.35], [100, 0.3], [122, 0]] },
  kidney: { r: [[0, 3.4], [40, 3.0], [58, 2.4], [66, 2.5], [112, 2.5], [120, 2.0], [132, 3.0], [-1, 3.8]], z: [[0, 62, 'artery'], [62, 114, 'kidney'], [114, -0, 'vein']], o: [[0, 1], [100, 1], [125, 0]] },
  leg: { r: [[0, 4.0], [60, 3.4], [96, 2.6], [104, 1.6], [111, 0.8], [158, 0.8], [165, 1.6], [173, 3.0], [-1, 4.0]], z: [[0, 106, 'artery'], [106, 165, 'cap'], [165, -0, 'vein']],
    o: [[0, 1], [128, 1], [150, 0]], vvalves: [188, 214, 240] }
};
// set pieces (index order is what sets.js expects): seg, centre (m), half-extent (m); hearts also give their valve positions
const SETDEF = [
  { id: 'marrow', seg: 'marrow', s0: 40, ext: 31 }, { id: 'heartR', seg: 'rheart', s0: 40, ext: 26, vIn: 22, vOut: 62 },
  { id: 'lungs', seg: 'lung', s0: 66, ext: 34 }, { id: 'heartL', seg: 'lheart', s0: 44, ext: 26, vIn: 25, vOut: 64 },
  { id: 'brain', seg: 'brain', s0: 50, ext: 26 }, { id: 'liver', seg: 'liver', s0: 102, ext: 26 },
  { id: 'kidney', seg: 'kidney', s0: 88, ext: 26 }, { id: 'toes', seg: 'leg', s0: 135, ext: 26 },
  { id: 'hand', seg: 'arm', s0: 60, ext: 20 }, { id: 'gut', seg: 'liver', s0: 38, ext: 18 }
];

export default {
  ownsScene: true,
  particles: [],
  fog: '#3d0810', fogDensity: 0.032, exposure: 0.95,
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
  const T = {
    endo: TX.endothelium(THREE, { seed: 7 }),
    endoCap: TX.endothelium(THREE, { seed: 9, gx: 2, gy: 2, base: 0xb04850, dark: 0x6a1420, size: 256, bump: 5 }),
    vein: TX.endothelium(THREE, { seed: 21, base: 0x8a3a4a, dark: 0x4a1424, size: 256 }),
    muscle: TX.muscle(THREE, {}), bone: TX.bone(THREE, {}), marrow: TX.marrow(THREE, {}), net: TX.capNet(THREE, {}),
    fen: TX.capNet(THREE, { seed: 77, grid: 14, holes: true, cap: 0xd27a70, mem: 0xe0a090, width: 0.08, size: 256 }),
    caustic: TX.caustic(THREE), dot: TX.softDot(THREE)
  };
  if (TX.trabeculae) T.trab = TX.trabeculae(THREE, {});
  U.uCaust.value = T.caustic; U.uPulseK.value = 1 / 26;
  prog(0.25); await yieldF();

  /* ---------- environment map for wet reflections (procedural room, PMREM) ---------- */
  const pmrem = ctx.pmrem || new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: {},
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize(vD);
      vec3 c = mix(vec3(0.06,0.005,0.01), vec3(0.55,0.16,0.14), smoothstep(-0.6, 0.9, d.y));
      c += vec3(1.6,1.1,0.95) * pow(max(dot(d, normalize(vec3(0.3,0.8,0.4))),0.0), 40.0);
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
  const STEP = 0.25;
  SG.forEach(g => {
    const p = PROF[g.id]; g.prof = p; const n = Math.ceil(g.len / STEP) + 2; g.R = new Float32Array(n); g.O = new Float32Array(n);
    for (let i = 0; i < n; i++) { const s = Math.min(g.len, i * STEP); g.R[i] = keysAt(g, p.r, s) * (1 + 0.05 * Math.sin(s * 0.21 + g.k) + 0.03 * Math.sin(s * 0.57 + 2 * g.k));
      (p.vvalves || []).forEach(v => { const d = s - v; if (d > -1 && d < 7) g.R[i] *= 1 + 0.14 * Math.sin(Math.PI * (d + 1) / 8); });   // valve sinus: the wall flares behind each cusp
      g.O[i] = keysAt(g, p.o, s); }
    g.zones = p.z.map(([a, b, kind]) => ({ a, b: Object.is(b, -0) ? g.len : b, kind }));
  });
  const tab = (arr, s) => { const f = Math.max(0, s) / STEP, i = Math.min(arr.length - 2, Math.floor(f)), k = Math.min(1, f - i); return arr[i] + (arr[i + 1] - arr[i]) * k; };
  const radS = (k, s) => tab(SG[k].R, s);
  const kindAt = (k, s) => { const z = SG[k].zones; for (let i = 0; i < z.length; i++) if (s <= z[i].b) return z[i].kind; return z[z.length - 1].kind; };
  const UPV = new THREE.Vector3(0, 1, 0), fr = { pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() };
  const mkB = () => ({ p: new THREE.Vector3(), T: new THREE.Vector3(), X: new THREE.Vector3(), Y: new THREE.Vector3() });
  // stable "level" basis along a segment (X = sideways, Y = up-ish), so cross-sections never twist
  const basisS = (k, s, o) => { route.frame(k, s, fr); o.p.copy(fr.pos); o.T.copy(fr.T); o.X.crossVectors(UPV, fr.T).normalize(); o.Y.crossVectors(fr.T, o.X).normalize(); return o; };
  const venous = new THREE.Color(0x5a0c18), arterial = new THREE.Color(0xd41f2c);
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

  /* ---------- lights: soft rider headlamp + one moving back/rim light + hemisphere ---------- */
  const hemi = new THREE.HemisphereLight(0xff8a80, 0x1a0205, 0.45); scene.add(hemi);
  const lamp = new THREE.PointLight(0xffe2d6, 7, 0, 1.6); scene.add(lamp);
  const back = new THREE.PointLight(0xff3020, 40, 0, 1.4); scene.add(back);

  /* ---------- materials ---------- */
  const M = {
    artery: o => tissue(THREE, U, Object.assign({ vertexColors: true, map: T.endo.map, nmap: T.endo.nmap, normal: 1.0, rough: 0.34, clearcoat: 1, ccRough: 0.1, env: 1.0,
      sss: 0xff2a18, sssAmt: 0.85, thin: 0.75, rim: 0.18, rimCol: 0xff5a4a, pulse: true, caustic: true, causAmt: 0.45, causScale: [1.1, 1.6], holes: true }, o)),
    vein: o => tissue(THREE, U, Object.assign({ vertexColors: true, map: T.vein.map, nmap: T.vein.nmap, normal: 0.9, rough: 0.4, clearcoat: 1, ccRough: 0.14, env: 0.9,
      sss: 0xb0203a, sssAmt: 0.9, thin: 0.9, rim: 0.2, rimCol: 0xc04060, caustic: true, causAmt: 0.35, causScale: [1.1, 1.6], holes: true }, o)),
    branch: () => tissue(THREE, U, { clip: true, map: T.endo.map, nmap: T.endo.nmap, rough: 0.45, clearcoat: 1, ccRough: 0.16, env: 0.8, sss: 0xff2a18, sssAmt: 0.85, thin: 0.8, rim: 0.15, caustic: true, causAmt: 0.4, pulse: true }),
    heart: o => tissue(THREE, U, Object.assign({ color: 0xa04656, vertexColors: true, map: (T.trab || T.muscle).map, nmap: (T.trab || T.muscle).nmap, normal: 1.1, rough: 0.3, clearcoat: 1, ccRough: 0.08, sheen: 0.35, sheenColor: 0xff8f8a, sheenRough: 0.4,
      env: 1.1, sss: 0xc0182a, sssAmt: 0.7, thin: 0.5, rim: 0.18, rimCol: 0xd05060, pulse: true, pulseMode: 1, caustic: true, causAmt: 0.3, causScale: [0.8, 1.2] }, o)),
    marrow: o => tissue(THREE, U, Object.assign({ vertexColors: true, map: T.marrow.map, nmap: T.marrow.nmap, normal: 1.0, rough: 0.5, clearcoat: 0.8, ccRough: 0.2, env: 0.8,
      sss: 0xff5a20, sssAmt: 0.9, thin: 0.6, rim: 0.2, rimCol: 0xffa060, pulse: true, pulseMode: 2, caustic: true, causAmt: 0.35 }, o)),
    membrane: (o = {}) => tissue(THREE, U, Object.assign({ map: T.endo.map, nmap: T.endo.nmap, normal: 0.8, rough: 0.3, clearcoat: 1, ccRough: 0.1, env: 1.0,
      sss: 0xff3a30, sssAmt: 0.9, thin: 0.8, rim: 0.4, rimCol: 0xff7a7a, transparent: true, fresAlpha: true, opMin: 0.22, opMax: 0.95, pulse: true, caustic: true, causAmt: 0.35 }, o)),
    capillary: o => tissue(THREE, U, Object.assign({ map: T.endoCap.map, nmap: T.endoCap.nmap, normal: 1.0, rough: 0.35, clearcoat: 1, ccRough: 0.1, env: 0.9,
      sss: 0xd02a2a, sssAmt: 0.7, thin: 0.9, rim: 0.2, rimCol: 0xe06060, pulse: true, caustic: true, causAmt: 0.15, causScale: [2.0, 1.0] }, o))
  };
  const matFor = (kind, caps) => {
    const c = caps ? { caps: true } : {};
    if (kind === 'heart') return M.heart(c);
    if (kind === 'marrow') return M.marrow(c);
    if (kind === 'vein') return M.vein(c);
    if (kind === 'artery') return M.artery(c);
    if (kind === 'cap') return M.capillary(c);
    if (kind === 'liver') return M.membrane(Object.assign({ map: T.fen.map, nmap: T.fen.nmap, opMin: 0.16, opMax: 0.9, sss: 0xff6a40, rimCol: 0xffa070 }, c));
    if (kind === 'brain') return M.membrane(Object.assign({ sss: 0xff4a80, rimCol: 0xffa0d0, opMin: 0.08, opMax: 0.8 }, c));
    if (kind === 'alveoli') return M.membrane(Object.assign({ sss: 0xff5a5a, opMin: 0.14, rimCol: 0xffc0c0 }, c));
    if (kind === 'gut') return M.membrane(Object.assign({ sss: 0xff6a50, opMin: 0.2, rimCol: 0xffb090 }, c));
    if (kind === 'hand') return M.membrane(Object.assign({ map: T.endoCap.map, nmap: T.endoCap.nmap, sss: 0xff5040, opMin: 0.25, rimCol: 0xffa090 }, c));
    if (kind === 'kidney') return M.membrane(Object.assign({ sss: 0xff7040, opMin: 0.18, rimCol: 0xffc090 }, c));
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
      const r1 = Math.pow(1 - Math.abs(Math.sin(a * 4 + R.s * 0.09 + n * 5)), 6), r2 = Math.pow(1 - Math.abs(Math.sin(a * 7 - R.s * 0.15 + n * 7)), 8), r3 = Math.pow(1 - Math.abs(Math.sin(a * 11 + R.s * 0.31 + n2 * 6)), 10);
      const ridge = Math.min(1.4, r1 + r2 * 0.8 + r3 * 0.5);
      lastShade = 0.4 + 0.75 * Math.min(1, ridge * 0.7 + n * 0.3) * (0.55 + 0.45 * w) + 0.2 * (1 - w);
      return 1 + (n - 0.5) * 0.12 - w * 0.085 * ridge;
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
    return 1 + (n - 0.5) * 0.08 + 0.018 * Math.pow(Math.abs(Math.sin(a * 9 + n * 2)), 3);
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
        if (z.kind === 'heart') { step = 0.5; radial = 72; around = 6; texLen = 8; }
        else if (z.kind === 'marrow') { step = 0.8; radial = 56; around = 10; }
        else if (z.kind === 'cap') { step = 0.25; radial = 30; around = 2; texLen = 3; }
        else if (z.kind === 'vein') { radial = 32; around = 3; }
        else if (z.kind !== 'artery') { around = 2; }
        const geo = ringTube(THREE, ringsFor(g.k, a, b, step), radial, { inward: true, around, texLen, pulse: true, disp: dispFor(z.kind), twist: z.kind === 'heart' ? 0.6 : 0, shade: mat.vertexColors ? shadeFn : null });
        const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; if (mat.transparent) mesh.renderOrder = 3;
        scene.add(mesh); zoneMeshes.push({ mesh, k: g.k, a, b, kind: z.kind, mat });
        cullables.push({ obj: mesh, test: () => inVis(g.k, a - 72, b + 72) });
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
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(0.85), 3));
    geo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(SG[k0.k].off), 1));
    geo.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(rmax), 1));
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh);
    cullables.push({ obj: mesh, test: () => { fresh(); return nd.ports.some(p => p.end ? vis.hi[p.k] >= SG[p.k].len - 70 : vis.lo[p.k] <= 70); } });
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
    cullables.push({ obj: mesh, test: () => inVis(z.k, z.a - 72, z.b + 72) });
  });
  prog(0.55); await yieldF();

  /* ---------- set pieces ---------- */
  const SET = SETDEF.map((d, i) => ({ ...d, i, k: IX[d.seg] }));
  const riderDm = i => route.seg === SET[i].k ? route.s - SET[i].s0 : 1e9;
  const C = { THREE, scene, U, T, M, SET, SG, PROF, radS, basisS, mkB, sm, tissue, cullables, updates, quality, oxyKS, softDot: T.dot, renderer, route, inVis, riderDm, vis };
  const sets = buildSets(C);
  prog(0.8); await yieldF();

  /* ---------- blood ---------- */
  const blood = makeBlood(C);

  /* ---------- moods per place: fog, light colour, back-light anchor ---------- */
  const mood = (fog, dens, backCol, backI, sky, ground, hemiI) => ({ fog: new THREE.Color(fog), dens, backCol: new THREE.Color(backCol), backI, sky: new THREE.Color(sky), ground: new THREE.Color(ground), hemiI });
  const ARTV = mood(0x2a050b, 0.042, 0xff2a14, 18, 0xff7a70, 0x120204, 0.28);
  const VEINV = mood(0x1c040a, 0.046, 0xc81c2a, 14, 0xc05060, 0x0c0205, 0.24);
  const MOODS = {
    marrow: mood(0x3a1206, 0.046, 0xffa050, 120, 0xffb880, 0x1e0604, 0.4),
    heartR: mood(0x26030a, 0.04, 0xff3a26, 100, 0xff8a7a, 0x120203, 0.3),
    lungs: mood(0x5a2230, 0.028, 0xffd6d0, 150, 0xffe0e4, 0x30101a, 0.55),
    heartL: mood(0x360409, 0.04, 0xff4a30, 110, 0xff9a8a, 0x140203, 0.32),
    brain: mood(0x1a0a20, 0.026, 0xc890ff, 140, 0xc8a8ff, 0x10040c, 0.3),
    liver: mood(0x301006, 0.036, 0xffb070, 100, 0xffb890, 0x180604, 0.35),
    kidney: mood(0x3a1408, 0.032, 0xffc070, 110, 0xffd0a0, 0x1a0604, 0.4),
    toes: mood(0x200306, 0.06, 0xff3a1e, 50, 0xff7060, 0x100203, 0.25),
    hand: mood(0x2a0810, 0.05, 0xff6a50, 70, 0xffa090, 0x140306, 0.3),
    gut: mood(0x3a140c, 0.04, 0xffa070, 90, 0xffc0a0, 0x1a0604, 0.35)
  };
  const fogC = new THREE.Color(), cTmp = new THREE.Color();
  const baseM = { fog: new THREE.Color(), backCol: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(), dens: 0, backI: 0, hemiI: 0 };
  const camPos = new THREE.Vector3(), anchor = new THREE.Vector3(), aheadF = { pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() };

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
      for (let w = 0; w < nd.ports.length; w++) { const pt = nd.ports[w]; if (pt.end ? vis.hi[pt.k] >= SG[pt.k].len - 40 : vis.lo[pt.k] <= 40) nd.near = true; } }
    for (let q = 0; q < nodes.length; q++) { const nd = nodes[q];
      if (nd.near) for (let w = 0; w < nd.ports.length; w++) { const pt = nd.ports[w]; if (pt.end) mark(pt.k, SG[pt.k].len - 45, SG[pt.k].len); else mark(pt.k, 0, 45); } }
  }
  computeVis();

  // pre-compile everything up front (no hitches on the first look at a set)
  const preCompileMs = Math.round(performance.now() - t0);
  try { renderer.compile(scene, camera); } catch (e) { /* engine may warm up itself */ }
  const buildMs = Math.round(performance.now() - t0);
  console.info('[body] built in', buildMs, 'ms (geometry+textures', preCompileMs, 'ms), programs', renderer.info.programs ? renderer.info.programs.length : '?');
  if (ctx.params && ctx.params.has('dev')) window.__body = { camera, rig, scene, buildMs, radS, SET, SG, nodes, U, renderer, vis, computeVis,
    face() { route.relFrame(3, aheadF); route.relFrame(0, fr); aheadF.pos.sub(fr.pos); rig.quaternion.setFromAxisAngle(UPV, Math.atan2(-aheadF.pos.x, -aheadF.pos.z)); } };

  let flow = 1.2, visT = 0;
  function update(dt, t, u, riderVel, state) {
    U.uTime.value = t;
    U.uBeat.value = (typeof ctx.beat === 'number' ? ctx.beat : t / BEAT);
    visT -= dt; if (visT < 0) { visT = 0.15; computeVis(); }
    camera.getWorldPosition(camPos);
    lamp.position.copy(camPos); lamp.position.y += 0.25;
    const k = route.seg, s = route.s, rr = radS(k, s);
    lamp.intensity = Math.min(22, 0.3 + 2.2 * rr * rr / (1 + rr));
    U.uLampPos.value.copy(lamp.position);

    // nearest set on this segment and how strongly we are "in" it
    let best = -1, bd = 1e9;
    for (let i = 0; i < SET.length; i++) if (SET[i].k === k) { const d = Math.abs(s - SET[i].s0); if (d < bd) { bd = d; best = i; } }
    const m = best >= 0 ? MOODS[SET[best].id] : ARTV, w = best >= 0 ? 1 - sm(SET[best].ext * 0.55, SET[best].ext + 14, bd) : 0;
    // artery vs vein base mood follows the blood's oxygen
    const vw = tab(SG[k].O, s);
    baseM.fog.copy(VEINV.fog).lerp(ARTV.fog, vw); baseM.dens = VEINV.dens + (ARTV.dens - VEINV.dens) * vw;
    baseM.backCol.copy(VEINV.backCol).lerp(ARTV.backCol, vw); baseM.backI = VEINV.backI + (ARTV.backI - VEINV.backI) * vw;
    baseM.sky.copy(VEINV.sky).lerp(ARTV.sky, vw); baseM.ground.copy(VEINV.ground).lerp(ARTV.ground, vw); baseM.hemiI = VEINV.hemiI + (ARTV.hemiI - VEINV.hemiI) * vw;
    fogC.copy(baseM.fog).lerp(m.fog, w);
    scene.fog.color.copy(fogC); if (scene.background && scene.background.isColor) scene.background.copy(fogC);
    scene.fog.density = baseM.dens + (m.dens - baseM.dens) * w;
    if (C.fogD) C.fogD.value = scene.fog.density;
    if (ctx.ENV) { ctx.ENV.uFog.value.copy(fogC); ctx.ENV.uFogD.value = scene.fog.density; }
    hemi.color.copy(baseM.sky).lerp(m.sky, w); hemi.groundColor.copy(baseM.ground).lerp(m.ground, w); hemi.intensity = baseM.hemiI + (m.hemiI - baseM.hemiI) * w;
    // back light: a glow down the tunnel ahead in vessels, the set's own key light inside a set
    route.relFrame(17, aheadF);
    const sa = best >= 0 && sets[best] && sets[best].anchor;
    if (sa) anchor.copy(aheadF.pos).lerp(sa, w); else anchor.copy(aheadF.pos);
    back.position.copy(anchor); U.uBackPos.value.copy(anchor);
    cTmp.copy(baseM.backCol).lerp(m.backCol, w); back.color.copy(cTmp); U.uBackCol.value.copy(cTmp);
    back.intensity = baseM.backI + (m.backI - baseM.backI) * w;
    U.uBackI.value = 0.8 + 0.6 * w;

    flow += ((state === 'stop' || state === 'choose' ? 0.9 : Math.max(0.9, riderVel * 1.1)) - flow) * Math.min(1, dt * 2);
    blood.update(dt, t, riderVel, flow, camPos);
    for (let i = 0; i < sets.length; i++) if (sets[i] && sets[i].update && (!sets[i].group || sets[i].group.visible)) sets[i].update(dt, t, U.uBeat.value);
    for (let i = 0; i < updates.length; i++) updates[i](dt, t, U.uBeat.value);
  }
  return { update, cullables };
}

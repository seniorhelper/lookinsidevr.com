// LookInsideVR v3: INSIDE A SMARTPHONE. You are about 1 mm tall, gliding over a real phone logic board, then deeper.
// Everything is built in code at load (original assets only). Contract: /WORLD-API.md
import * as THREE from 'three';
import { BOARD, PKG, PMIC, MEM, FRAME, HALL, SCREEN, BATT, WAYPOINTS, WS, solveRoute } from './layout.js';
import { lin, GB, vmat, BOARD_U, ctex, speckleCanvas } from './lib.js';
import { buildBoard } from './board.js';
import { buildSets, buildAtmos } from './sets.js';
import { buildExtras } from './extras.js';
import { buildAvatar } from './avatar.js';
import { TARGETS } from './targets.js';

const route = solveRoute();
const MAPX = x => 0.06 + (x + 160) / 470 * 0.88, MAPY = z => 0.94 - (z + 90) / 440 * 0.88;
const stopWP = [0, 1, 2, 3, 4, 5].map(i => WAYPOINTS[route.stopIdx[i]].p);
// enclosed stretches (inside the package, the silicon die hall, inside the battery roll), 256 bins along u
const ENC = (() => { const a = new Uint8Array(256), W = WAYPOINTS, wu = route.wu, inside = m => m === 'under' || m === 'die' || m === 'slot';
  const ord = W.map((w, i) => i).sort((p, q) => wu[p] - wu[q]);
  for (let b = 0; b < 256; b++) { const u = (b + 0.5) / 256; let j = ord.length - 1; for (let k = 0; k < ord.length; k++) if (wu[ord[k]] > u) { j = k - 1; break; }
    const ia = ord[(j + ord.length) % ord.length], ib = ord[(j + 1) % ord.length]; a[b] = inside(W[ia].m) && inside(W[ib].m) ? 1 : 0; }
  return a; })();

function phoneMap(c, w, h) {
  const R = (x0, z0, x1, z1, f, s) => { c.fillStyle = f; c.fillRect(MAPX(x0) * w, MAPY(z1) * h, (MAPX(x1) - MAPX(x0)) * w, (MAPY(z0) - MAPY(z1)) * h); if (s) { c.strokeStyle = s; c.lineWidth = 3; c.strokeRect(MAPX(x0) * w, MAPY(z1) * h, (MAPX(x1) - MAPX(x0)) * w, (MAPY(z0) - MAPY(z1)) * h); } };
  R(SCREEN.x0, SCREEN.z0, SCREEN.x1, SCREEN.z1 - 40, '#dfe6ff', '#9fb0e0');
  R(BOARD.x0, BOARD.z0, BOARD.x1, BOARD.z1, '#bfe6cc', '#5f9c74');
  R(BATT.x - 40, BATT.zb, BATT.x + 40, BATT.zf, '#d9dde3', '#8a93a0');
  R(FRAME.x0, FRAME.z, FRAME.x1, FRAME.z + FRAME.t, '#9aa3ad');
  R(PKG.x - 20, PKG.z - 20, PKG.x + 20, PKG.z + 20, '#2b2f36');
  R(MEM.x - 16, MEM.z - 12, MEM.x + 16, MEM.z + 12, '#3a3f48');
  c.fillStyle = '#33415c'; c.font = '700 22px Arial'; c.fillText('screen', MAPX(150) * w, MAPY(300) * h); c.fillText('battery', MAPX(150) * w, MAPY(50) * h); c.fillText('board', MAPX(-60) * w, MAPY(0) * h);
}

export default {
  id: 'phone', name: 'Inside a Smartphone', short: 'Smartphone', page: '/inside-a-smartphone/',
  blurb: 'Shrink to the size of an ant. Glide over a real phone circuit board, dive inside the processor, pass the memory chips, climb the antenna, fly over the screen pixels and slip inside the battery.',
  introTitle: 'You are an electric signal',
  introBody: 'Every tap, photo and message is a flood of electric signals inside your phone. Shrink down and ride one through the hardware.',
  introFun: "I'm Zip, an electron. I'm actually pretty slow. The message I carry? Super fast. You'll see.",
  path: () => route.pts.map(p => [p[0] * WS, p[1] * WS, p[2] * WS]), tubeRadius: 3.2 * WS, chamberRadius: 11.5 * WS, pattern: 'circuit', pulse: false,
  fog: '#2a1e17', fogDensity: 0.0135 / WS, particles: [{ type: 'sphere', count: 8, size: 0.0004, color: 0x9ffff6 }], ownsScene: true,
  uiAccent: '#0e7fa6',
  // v3 game layer (engine adds Explore / Mission; older engines ignore these fields)
  missions: [
    { id: 'parts', title: 'Find 6 real phone parts', kind: 'find', tag: 'part', count: 6 },
    { id: 'power', title: 'Follow the power: find 3 power parts', kind: 'find', tag: 'power', count: 3 },
    { id: 'quiz', title: 'Answer 4 questions', kind: 'quiz', count: 4 }
  ],
  badge: { title: 'Junior Electronics Explorer', line: 'You rode a signal through a whole smartphone, from the board to the battery.' },
  enclosed: u => ENC[Math.floor((((u % 1) + 1) % 1) * 256) % 256] === 1,
  avatar(ctx) { return buildAvatar(ctx); },
  map: { draw: phoneMap, stops: stopWP.map(p => [MAPX(p[0]), MAPY(p[2])]), get route() { return this.stops; } },
  stops: [
    { u: route.stopU[0], title: 'The circuit board',
      quiz: { q: 'What carries signals between the parts on a circuit board?', choices: ['Tiny water pipes', 'Thin copper paths called traces', 'Strings of glass beads'], answer: 1, why: 'Copper traces are thin metal paths on and inside the board. They carry power and signals between the parts.' },
      facts: ["A phone's main board links every part with thin copper paths called traces.",
        'Here is the surprise: each electron drifts slowly, often less than a millimeter per second.',
        'But the electrical signal itself moves through the circuit at a large fraction of the speed of light.',
        "It's like a hose already full of water. Turn on the tap and water comes out the other end right away."],
      fun: "I'm slow, but my message is fast. Long story." },
    { u: route.stopU[1], title: 'The processor',
      quiz: { q: 'What is a transistor?', choices: ['A tiny on-off switch', 'A tiny battery', 'A tiny speaker'], answer: 0, why: 'Each transistor is a tiny switch. Billions of them switching on and off do all the math in your phone.' },
      facts: ['A modern phone processor packs roughly 15 to 20 billion transistors onto a chip about the size of a fingernail.',
        'Each transistor is a tiny switch. On means 1, off means 0.',
        'Processor speeds are measured in gigahertz: billions of cycles every second.',
        'Transistors are so small that more than a thousand could sit side by side across a human hair.'],
      fun: 'Billions of switches, and not one of them is a light switch.' },
    { u: route.stopU[2], title: 'Memory and storage',
      quiz: { q: 'Which memory keeps your photos when the phone is switched off?', choices: ['RAM', 'The screen', 'Flash memory'], answer: 2, why: 'Flash memory traps electric charge in its cells, so it keeps data without power. RAM forgets everything when the power goes off.' },
      facts: ['Phones store your photos, apps and messages in flash memory, which keeps data even with the power off.',
        'Flash memory traps tiny amounts of electric charge in cells to stand for 1s and 0s.',
        'RAM is short-term working memory the processor uses while apps are open.',
        'A single photo can take millions of bytes. Each byte is 8 bits, eight tiny 1s and 0s.'],
      fun: "Everything you've ever saved is just a very organized pile of 1s and 0s." },
    { u: route.stopU[3], title: 'The antenna',
      quiz: { q: 'How does a phone send a message to a cell tower?', choices: ['With sound waves', 'With radio waves', 'Through a hidden cable'], answer: 1, why: 'The antenna turns electric signals into radio waves, which travel at the speed of light.' },
      facts: ['Phones talk to cell towers and Wi-Fi routers using radio waves.',
        'Radio waves travel at the speed of light, about 186,000 miles (300,000 km) per second.',
        'A phone has several antennas for cellular, Wi-Fi, Bluetooth and GPS.',
        'GPS works by timing signals from satellites orbiting about 12,550 miles (20,200 km) up.'],
      fun: 'Message sent at the speed of light. Showoff mode: on.' },
    { u: route.stopU[4], title: 'The screen',
      quiz: { q: 'Which three colors of light mix to make every color on a phone screen?', choices: ['Red, green and blue', 'Red, yellow and blue', 'Black, white and gray'], answer: 0, why: 'Each pixel has red, green and blue subpixels. Mixing them at different brightness makes every color you see.' },
      facts: ['Your screen is made of millions of pixels. Many phones have around 3 million.',
        'Each pixel has red, green and blue parts called subpixels. Mixing them makes every color you see.',
        'In an OLED screen, each subpixel makes its own light, and black pixels simply turn off.',
        'A touchscreen senses the tiny electric charge in your fingertip.'],
      fun: "Red, green, blue. That's the whole rainbow trick." },
    { u: route.stopU[5], title: 'The battery',
      quiz: { q: 'What moves through a lithium-ion battery while it powers your phone?', choices: ['Air bubbles', 'Tiny drops of water', 'Lithium ions'], answer: 2, why: 'Lithium ions travel inside the battery while electrons flow out through the phone\'s circuits.' },
      facts: ['Most phones run on a lithium-ion battery.',
        "When the battery powers your phone, lithium ions move inside it while electrons flow out through the phone's circuits.",
        'Charging pushes the ions back the other way, storing energy for later.',
        'Batteries slowly lose capacity over many charge cycles. That is why older phones die faster.'],
      fun: 'Fully charged and ready to zoom!' }
  ],

  build(ctx) {
    const T = THREE, { scene, renderer, camera, stops, ENV } = ctx;
    // everything is built in layout units under one root group drawn at WS (see layout.js); builders get a layout-space view of the route
    const root = new T.Group(); root.name = 'phoneRoot'; root.scale.setScalar(WS); root.updateMatrixWorld(true); scene.add(root);
    const L = route.L, curve = new T.CatmullRomCurve3(route.pts.map(p => new T.Vector3(p[0], p[1], p[2])), true, 'centripetal');
    const frameAt = (u, f) => { ctx.frameAt(u, f); f.pos.multiplyScalar(1 / WS); return f; }, mkF = ctx.mkF;
    const lctx = { THREE: T, scene: root, camera, renderer, curve, L, frameAt, mkF, stops, ENV, pmrem: ctx.pmrem, get quality() { return ctx.quality; } }; const t0 = performance.now();
    const prog = x => { try { ctx.progress && ctx.progress(x); } catch (e) {} };
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = T.SRGBColorSpace;
    BOARD_U.uTime = ENV.uTime;

    /* ---------- moods: fog, light and sky per set, blended along the route ---------- */
    const MOODS = {
      board:   { fog: '#17130f', fd: 0.0135, sun: '#ffdcb4', si: 3.8, sd: [-1, 0.2, 0.45], hs: '#6c6a66', hg: '#1a140e', hi: 0.45, ex: 0.95, top: '#050506', hor: '#17130f', bot: '#100c09', glow: 1, dust: '#ffe2c0', da: 1, ga: 1, env: 0 },
      under:   { fog: '#16110d', fd: 0.026, sun: '#ffd8b0', si: 1.2, sd: [-1, 0.2, 0.45], hs: '#4a5670', hg: '#120c08', hi: 0.25, ex: 1.2, top: '#120d0a', hor: '#2c1c12', bot: '#0c0806', glow: 0.15, dust: '#ffc890', da: 0.5, ga: 0.6, env: 0 },
      die:     { fog: '#101114', fd: 0.012, sun: '#fff4e6', si: 2.4, sd: [-0.75, 0.55, 0.3], hs: '#c4c8d0', hg: '#202226', hi: 0.7, ex: 1.15, top: '#060708', hor: '#101114', bot: '#101114', glow: 0, dust: '#e8e4dc', da: 0.35, ga: 1, env: 2 },
      antenna: { fog: '#1c1712', fd: 0.012, sun: '#ffdcb4', si: 3.6, sd: [-1, 0.2, 0.45], hs: '#727070', hg: '#1a140e', hi: 0.5, ex: 0.95, top: '#060607', hor: '#1c1712', bot: '#120e0b', glow: 1, dust: '#ffd2a0', da: 1, ga: 1, env: 0 },
      screen:  { fog: '#05060d', fd: 0.0105, sun: '#aab8ff', si: 0.5, sd: [0.2, 0.9, 0.1], hs: '#6070a0', hg: '#05060d', hi: 0.25, ex: 1.0, top: '#020308', hor: '#05060d', bot: '#05060d', glow: 0, dust: '#b8c4ff', da: 0.35, ga: 0.4, env: 1 },
      battery: { fog: '#0c0d0e', fd: 0.016, sun: '#ffe2c0', si: 2.6, sd: [0.5, 0.35, 0.8], hs: '#a8acb0', hg: '#3a3c40', hi: 0.8, ex: 1.15, top: '#040405', hor: '#0c0d0e', bot: '#0c0d0e', glow: 0, dust: '#e0e4e8', da: 0.4, ga: 0.6, env: 1 },
      slot:    { fog: '#0a0b0c', fd: 0.014, sun: '#ffe6cc', si: 2.2, sd: [0.12, -0.42, 0.9], hs: '#9a9ea4', hg: '#4a4c50', hi: 0.6, ex: 1.15, top: '#030304', hor: '#0a0b0c', bot: '#0a0b0c', glow: 0, dust: '#d8dce0', da: 0.3, ga: 0.5, env: 1 },
    };
    const FIELDS = ['fog3', 'fd', 'sun3', 'si', 'sd3', 'hs3', 'hg3', 'hi', 'ex', 'top3', 'hor3', 'bot3', 'glow', 'dust3', 'da', 'ga', 'env'];
    const vec = m => { const o = []; for (const f of FIELDS) { const k = f.replace('3', ''); const v = f === 'fd' ? m.fd / WS : m[k]; if (f.endsWith('3')) { if (typeof v === 'string') o.push(...lin(v)); else { const l = Math.hypot(...v); o.push(v[0] / l, v[1] / l, v[2] / l); } } else o.push(v); } return o; };
    const MV = {}; for (const k in MOODS) MV[k] = vec(MOODS[k]); const NF = MV.board.length;
    const NB = 1024, LUT = new Float32Array(NB * NF), ENVI = new Uint8Array(NB); const W = WAYPOINTS, wu = route.wu;
    const order = W.map((w, i) => i).sort((a, b) => wu[a] - wu[b]);
    for (let b = 0; b < NB; b++) { const u = b / NB; let j = order.length - 1; for (let k = 0; k < order.length; k++) if (wu[order[k]] > u) { j = k - 1; break; }
      const ia = order[(j + order.length) % order.length], ib = order[(j + 1) % order.length]; let ua = wu[ia], ub = wu[ib]; let uu = u; if (ub < ua) { ub += 1; if (uu < ua) uu += 1; }
      let f = (uu - ua) / Math.max(1e-6, ub - ua); f = f * f * (3 - 2 * f); const A = MV[W[ia].m], Bm = MV[W[ib].m]; ENVI[b] = MOODS[f < 0.5 ? W[ia].m : W[ib].m].env;
      for (let k = 0; k < NF; k++) LUT[b * NF + k] = A[k] + (Bm[k] - A[k]) * f; }
    const sunBoard = new T.Vector3(...MOODS.board.sd).normalize();

    /* ---------- environment maps (studio scenes built in code) ---------- */
    const pmrem = ctx.pmrem || new T.PMREMGenerator(renderer);
    function envScene(top, hor, bot, panels) {
      const s = new T.Scene(); const g = new T.SphereGeometry(50, 32, 16);
      s.add(new T.Mesh(g, new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color(top) }, b: { value: new T.Color(hor) }, c: { value: new T.Color(bot) } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'varying vec3 vP; uniform vec3 a,b,c; void main(){ float y = normalize(vP).y; vec3 col = y > 0.0 ? mix(b, a, pow(y, 0.6)) : mix(b, c, pow(-y, 0.5)); gl_FragColor = vec4(col, 1.0); }' })));
      for (const p of panels) { const m = new T.Mesh(new T.PlaneGeometry(p.w, p.h), new T.MeshBasicMaterial({ color: new T.Color(p.c).multiplyScalar(p.i), side: T.DoubleSide })); m.position.set(...p.pos); m.lookAt(0, 0, 0); s.add(m); }
      return s;
    }
    const sp = sunBoard.clone().multiplyScalar(40);
    const warmEnv = pmrem.fromScene(envScene('#141312', '#3a2f26', '#0e0b09', [
      { pos: [sp.x, sp.y + 2, sp.z], w: 40, h: 9, c: '#ffe0bc', i: 14 }, { pos: [0, 45, 0], w: 50, h: 50, c: '#9a9894', i: 0.5 }, { pos: [30, 14, -30], w: 8, h: 30, c: '#f4f0ea', i: 1.6 }, { pos: [-20, 8, -42], w: 30, h: 4, c: '#ffe2c0', i: 2.5 }, { pos: [-sp.x * 0.9, 16, -sp.z * 0.9], w: 44, h: 6, c: '#cfd2d6', i: 1.8 }]), 0.02).texture;
    const coolEnv = pmrem.fromScene(envScene('#1a1b1d', '#4a4d52', '#0c0c0d', [
      { pos: [-10, 30, -30], w: 60, h: 3, c: '#ffffff', i: 6 }, { pos: [20, 28, 30], w: 60, h: 3, c: '#eef2f6', i: 6 },
      { pos: [14, 40, 10], w: 30, h: 30, c: '#e6e9ee', i: 4 }, { pos: [-40, 12, 0], w: 6, h: 40, c: '#f2efe8', i: 3 }, { pos: [40, 10, -20], w: 6, h: 40, c: '#e8ecf0', i: 3 }, { pos: [0, 6, 45], w: 40, h: 5, c: '#ffe8cc', i: 3 }]), 0.02).texture;
    // the die: a bright microscope key light low on one side (its mirror image is the glare across the silicon), soft ring light above
    const kd = new T.Vector3(...MOODS.die.sd).normalize().multiplyScalar(40);
    const dieEnv = pmrem.fromScene(envScene('#16171a', '#2c2e33', '#0d0e10', [
      { pos: [kd.x, kd.y, kd.z], w: 22, h: 14, c: '#fff6ea', i: 6 }, { pos: [0, 46, 0], w: 40, h: 40, c: '#dfe3ea', i: 2.2 },
      { pos: [-kd.x, 12, -kd.z], w: 40, h: 8, c: '#cdd3dc', i: 1.6 }, { pos: [kd.z * 1.2, 10, -kd.x * 1.2], w: 10, h: 26, c: '#f0ece4', i: 2.2 }]), 0.02).texture;
    const ENVS = [warmEnv, coolEnv, dieEnv];
    scene.environment = warmEnv; let envNow = 0; prog(0.15); const tEnv = performance.now() - t0;

    const sun = new T.DirectionalLight(0xffb46e, 3.4); sun.position.copy(sunBoard).multiplyScalar(100); scene.add(sun);
    const hemi = new T.HemisphereLight(0x7f97c2, 0x2a1a10, 0.6); scene.add(hemi);
    scene.background = scene.fog.color;

    /* ---------- shared data for the builders ---------- */
    const NS = 1400, SP = []; const v = new T.Vector3(); for (let i = 0; i < NS; i++) { curve.getPointAt(i / NS, v); SP.push(v.x, v.y, v.z); }
    const F = mkF();
    const E = {
      wu, uTime: ENV.uTime, fogC: { value: scene.fog.color }, fogD: { value: scene.fog.density }, pointScale: { value: 800 }, sunDir: sunBoard, sunDirU: { value: sunBoard.clone() },
      stopPos: stops.map(s => { frameAt(s.u, F); return F.pos.clone(); }),
      uCross(axis, val, ua, ub) { if (ub < ua) ub += 1; let prev = null; for (let i = 0; i <= 400; i++) { const u = ua + (ub - ua) * i / 400; frameAt(u, F); const c = axis === 0 ? F.pos.x : axis === 1 ? F.pos.y : F.pos.z; if (prev !== null && (prev - val) * (c - val) <= 0) return u % 1; prev = c; } return ua % 1; },
      pathDist(x, z, y) { let b = 1e9; for (let i = 0; i < NS; i++) { if (Math.abs(SP[i * 3 + 1] - y) > 10) continue; const d = Math.hypot(SP[i * 3] - x, SP[i * 3 + 2] - z); if (d < b) b = d; } return b; }
    };

    const B = buildBoard(lctx, E); prog(0.55); const tB = performance.now() - t0;
    const S = buildSets(lctx, E, B); prog(0.8); const tS = performance.now() - t0;
    const X = buildExtras(lctx, E, B);
    const zoneOf = new Map(); B.meshes.forEach(m => zoneOf.set(m, 'board')); S.meshes.forEach(m => zoneOf.set(m, m.userData.zone)); X.meshes.forEach(m => zoneOf.set(m, m.userData.zone));
    const meshes = [...B.meshes, ...S.meshes, ...X.meshes];
    const addM = (g, mat, name, zone) => { const m = new T.Mesh(g, mat); m.name = name; m.matrixAutoUpdate = false; m.updateMatrix(); root.add(m); meshes.push(m); zoneOf.set(m, zone); return m; };
    const miscMat = vmat({ env: 1.0 });
    addM(B.miscGB.build(), miscMat, 'misc', 'all');
    addM(B.miscEdge.build(), miscMat, 'boardEdge', 'board');
    addM(S.hallFloor.build(), miscMat, 'hallFloor', 'hall');
    addM(S.pouch.build(), miscMat, 'pouch', 'batt');
    const moldMat = new T.MeshStandardMaterial({ vertexColors: true, map: B.moldTex, roughness: 0.62, metalness: 0, envMapIntensity: 0.8 });
    addM(B.moldGB.build(), moldMat, 'mould', 'all');
    const atm = buildAtmos(ctx, E, B.glints.concat(S.glints || [], X.glints), root);
    meshes.forEach(m => { m.frustumCulled = m.frustumCulled && !(m.isInstancedMesh); });

    /* ---------- culling: precomputed per zone along the route ---------- */
    const box = (x0, y0, z0, x1, y1, z1) => new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1));
    const geoBox = name => { const m = meshes.find(q => q.name === name); m.geometry.computeBoundingBox(); return m.geometry.boundingBox.clone(); };
    const ZONES = {
      board: { b: box(BOARD.x0, -3, BOARD.z0, BOARD.x1, 14, BOARD.z1), see: p => p.y > -7 && p.z < 166, now: p => p.y > -8 && p.z < 170 },
      hall: { b: box(HALL.x - HALL.sx / 2 - 20, -30, HALL.z - HALL.sz / 2 - 20, HALL.x + HALL.sx / 2 + 4, -5, HALL.z + HALL.sz / 2 + 2), see: p => p.y < -2, now: p => p.y < 1.5 },
      corrA: { b: geoBox('corridorA'), see: p => p.y < 3 }, corrB: { b: geoBox('corridorB'), see: p => p.y < 3 },
      frame: { b: box(FRAME.x0, -3, FRAME.z - 12, FRAME.x1, FRAME.top + 1, FRAME.z + FRAME.t), see: p => p.y > -5 && p.z > 40 },
      screen: { b: box(SCREEN.x0, SCREEN.y - 1, SCREEN.z0, SCREEN.x1, SCREEN.y + 8, SCREEN.z1), see: p => p.y > 12 && p.z > 140, now: p => p.y > 8 },
      batt: { b: box(BATT.x - 60, -1, BATT.zb - 25, BATT.x + 60, 60, BATT.zf + 25), see: p => p.y > -5 && p.x > 100 }
    };
    const NBins = 512, vis = {}; const pp = new T.Vector3(), win = Math.round(150 / (L / NS));
    for (const z in ZONES) { const Z = ZONES[z], a = new Uint8Array(NBins);
      for (let b = 0; b < NBins; b++) { const c = Math.round(b / NBins * NS) % NS; pp.set(SP[c * 3], SP[c * 3 + 1], SP[c * 3 + 2]); if (Z.now && !Z.now(pp)) continue; for (let k = -win; k <= win; k++) { const i = ((c + k) % NS + NS) % NS; pp.set(SP[i * 3], SP[i * 3 + 1], SP[i * 3 + 2]); if (Z.see(pp) && Z.b.distanceToPoint(pp) < 150) { a[b] = 1; break; } } }
      vis[z] = a; }
    const wrapU = u => ((u % 1) + 1) % 1;
    const cullables = meshes.filter(m => zoneOf.get(m) !== 'all').map(m => { const a = vis[zoneOf.get(m)]; return { obj: m, test: u => a[Math.floor(wrapU(u) * NBins) % NBins] === 1 }; });

    /* ---------- per-frame ---------- */
    const camW = new T.Vector3(), cur = new Float32Array(NF);
    const fogCol = scene.fog.color;
    const U = {
      sky: atm.sky.material.uniforms, dust: atm.dust.material.uniforms, gl: atm.glints.material.uniforms
    };
    const set3 = (c, o) => c.setRGB(cur[o], cur[o + 1], cur[o + 2]);
    const info = { buildMs: 0 };
    function applyMood(u) {
      const f = wrapU(u) * NB, i = Math.floor(f) % NB, j = (i + 1) % NB, k = f - Math.floor(f);
      for (let q = 0; q < NF; q++) cur[q] = LUT[i * NF + q] + (LUT[j * NF + q] - LUT[i * NF + q]) * k;
      set3(fogCol, 0); scene.fog.density = cur[3]; E.fogD.value = cur[3]; ENV.uFog.value.copy(fogCol); ENV.uFogD.value = cur[3];
      set3(sun.color, 4); sun.intensity = cur[7]; sun.position.set(cur[8], cur[9], cur[10]).normalize(); E.sunDirU.value.copy(sun.position); sun.position.multiplyScalar(100);
      set3(hemi.color, 11); set3(hemi.groundColor, 14); hemi.intensity = cur[17]; renderer.toneMappingExposure = cur[18];
      set3(U.sky.uTop.value, 19); set3(U.sky.uHor.value, 22); set3(U.sky.uBot.value, 25); U.sky.uGlow.value = cur[28]; U.sky.uSun.value.copy(E.sunDirU.value); set3(U.sky.uSunC.value, 4); U.sky.uSunC.value.multiplyScalar(0.25);
      set3(U.dust.uCol.value, 29); U.dust.uAmt.value = cur[32] * 0.5; set3(U.gl.uCol.value, 4); U.gl.uAmt.value = cur[33];
      const want = ENVI[i]; if (want !== envNow) { envNow = want; scene.environment = ENVS[want]; }
    }
    /* ---------- find targets (v3 game layer): markers parented to the culled set meshes, so hidden sets are not pickable ---------- */
    const byName = n => meshes.find(m => m.name === n);
    const spots = Object.assign({}, B.spots || {}, S.spots || {}, X.spots || {});
    const nearest = (list, p) => { let best = null, bd = 1e9; for (const q of list) { const d = Math.hypot(q.x - p[0], q.z - p[2]); if (d < bd) { bd = d; best = q; } } return best; };
    const sp0 = WAYPOINTS[route.stopIdx[0]].p;
    const pick = { cap: nearest(B.parts.filter(p => p.near && p.ty.t === 1 && p.ty.L >= 3), sp0), res: nearest(B.parts.filter(p => p.near && p.ty.t === 0 && p.ty.L >= 1.8), [40, 0, -14]),
      ind: nearest(B.parts.filter(p => p.ty.t === 2), [-90, 0, 86]), tan: nearest(B.parts.filter(p => p.near && p.ty.t === 3), [27, 0, -10]), can: nearest(B.cans || [], [-24, 0, 110]) };
    const tg = []; const markers = [];
    for (const t of TARGETS(B, spots, pick)) { if (!t.pos) continue; const par = byName(t.parent) || root; const o = new T.Object3D(); o.name = 'target:' + t.label; o.position.set(t.pos[0], t.pos[1], t.pos[2]); par.add(o); o.updateMatrixWorld(true); markers.push(o);
      tg.push([o, { tag: t.tag, label: t.label, fact: t.fact, radius: (t.r || 1.2) * WS, range: 24 }]); }
    if (ctx.game && typeof ctx.game.target === 'function') tg.forEach(([o, opt]) => { try { ctx.game.target(o, opt); } catch (e) { console.warn('[phone] target', opt.label, e && e.message); } });
    info.targets = tg.length;
    applyMood(stops[0].u - 0.03);
    info.buildMs = Math.round(performance.now() - t0); window.__phone = { info, meshes, zoneOf, route, vis };
    info.legs = route.legs.map(Math.round); info.L = Math.round(L * WS);
    prog(1);
    return {
      cullables,
      update(dt, t, u) {
        applyMood(u);
        camera.getWorldPosition(camW); atm.sky.position.copy(camW); atm.sky.updateMatrixWorld(); U.dust.uCam.value.copy(camW);
        E.pointScale.value = renderer.xr.isPresenting ? 1100 : renderer.domElement.height * 0.69;
      }
    };
  }
};

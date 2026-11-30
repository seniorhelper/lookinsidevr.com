// LookInsideVR v2 — THE HUMAN BODY. You are a red blood cell.
// Owns the whole scene (WORLD-API.md). Stops, facts, guide and lap fields come from the v1 entry in js/worlds.js.
import * as TX from './tex.js';
import { makeShared, tissue } from './mats.js';
import { ringTube, fbm3, noise3, mergeGeos } from './geo.js';
import { makeBlood } from './blood.js';
import { buildSets } from './sets.js';

const BEAT = 0.857;   // seconds per beat (70 bpm), same as the engine heartbeat sound

export default {
  ownsScene: true,
  // the engine needs particles[0] for the optional "see my cell" view; we draw our own blood, so this set is tiny and hidden.
  particles: [{ type: 'rbc', count: 20, size: 0.0004, colorByU: true }],
  fog: '#3d0810', fogDensity: 0.032,
  build(ctx) { return buildBody(ctx); }
};

function buildBody(ctx) {
  const t0 = performance.now();
  const { THREE, scene, camera, rig, renderer, L, frameAt, mkF, wrap, arcDist, stops } = ctx;
  const quality = (() => { try { return ctx.quality || 1; } catch (e) { return 1; } })();
  if (!ctx.toneMappingSet) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; }

  /* ---------- shared uniforms + textures ---------- */
  const U = makeShared(THREE);
  const T = {
    endo: TX.endothelium(THREE, { seed: 7 }),
    endoCap: TX.endothelium(THREE, { seed: 9, gx: 2, gy: 2, base: 0xd0605c, dark: 0x7a1822, size: 256, bump: 5 }),
    muscle: TX.muscle(THREE, {}),
    bone: TX.bone(THREE, {}),
    marrow: TX.marrow(THREE, {}),
    net: TX.capNet(THREE, {}),
    fen: TX.capNet(THREE, { seed: 77, grid: 14, holes: true, cap: 0xd27a70, mem: 0xe0a090, width: 0.08, size: 256 }),
    caustic: TX.caustic(THREE), dot: TX.softDot(THREE)
  };
  U.uCaust.value = T.caustic;
  U.uPulseK.value = Math.max(1, Math.round(L / 26)) / L;   // whole number of pulse waves round the loop (no seam)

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
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  envMat.dispose();

  /* ---------- path helpers ---------- */
  const UPV = new THREE.Vector3(0, 1, 0), fr = mkF();
  const basis = (u, o) => { frameAt(u, fr); o.p.copy(fr.pos); o.T.copy(fr.T); o.X.crossVectors(UPV, fr.T).normalize(); o.Y.crossVectors(fr.T, o.X).normalize(); return o; };
  const mkB = () => ({ p: new THREE.Vector3(), T: new THREE.Vector3(), X: new THREE.Vector3(), Y: new THREE.Vector3() });
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sdm = (u, us) => { let d = wrap(u) - wrap(us); if (d > 0.5) d -= 1; if (d < -0.5) d += 1; return d * L; };   // signed metres from a stop

  /* ---------- vessel radius along the loop (one table used by walls, blood and sets) ---------- */
  // per stop: kind, extent of its own wall segment (m), and how the radius is shaped
  const SET = [
    { id: 'marrow', ext: 31, chamber: 15.5, half: 30 },
    { id: 'heartR', ext: 18.5, chamber: 11.5, half: 18 },
    { id: 'lungs', ext: 40, narrow: 2.5, plat: 34, taper: 8 },
    { id: 'heartL', ext: 17.5, chamber: 11, half: 17 },
    { id: 'brain', ext: 33, narrow: 2.6, plat: 28, taper: 7 },
    { id: 'liver', ext: 32, narrow: 2.8, plat: 27, taper: 6 },
    { id: 'kidney', ext: 32, narrow: 2.5, plat: 27, taper: 6 },
    { id: 'toes', ext: 34, narrow: 0.8, plat: 19, taper: 15 }
  ];
  SET.forEach((s, i) => { s.u = stops[i].u; s.i = i; });
  const baseR = u => 3.0 + 0.32 * Math.sin(u * 6.283 * 7 + 1) + 0.18 * Math.sin(u * 6.283 * 19 + 2);
  function radiusFn(u) {
    let r = baseR(u);
    const dA = sdm(u, SET[3].u); if (dA > 12 && dA < 64) r += 1.0 * sm(12, 22, dA) * (1 - sm(46, 64, dA));   // aorta: wide
    for (const s of SET) {
      const d = sdm(u, s.u), ad = Math.abs(d);
      if (s.chamber && ad < s.half) { const x = d / s.half; r = r + (s.chamber - r) * Math.pow(Math.max(0, 1 - x * x), 0.6) * sm(1, 0.78, Math.abs(x)); }
      if (s.narrow) { const w = 1 - sm(s.plat, s.plat + s.taper, ad); r = r + (s.narrow - r) * w; }
    }
    return r;
  }
  const NR = 6000, RT = new Float32Array(NR + 1);
  for (let i = 0; i <= NR; i++) RT[i] = radiusFn(i / NR);
  const radAt = u => { const f = wrap(u) * NR, i = Math.floor(f), k = f - i; return RT[i] + (RT[Math.min(i + 1, NR)] - RT[i]) * k; };

  // oxygen colour by position (bright after the lungs, darker after the organs)
  const venous = new THREE.Color(0x6e0f1c), arterial = new THREE.Color(0xd41f2c);
  const oxyAt = (u, out) => {
    const w = wrap(u);
    let k;
    if (w < 0.29) k = 0; else if (w < 0.335) k = sm(0.29, 0.335, w); else if (w < 0.93) k = 1; else if (w < 0.975) k = 1 - sm(0.93, 0.975, w); else k = 0;
    return out.copy(venous).lerp(arterial, k);
  };

  /* ---------- lights: soft rider headlamp + one moving back/rim light + hemisphere ---------- */
  const hemi = new THREE.HemisphereLight(0xff8a80, 0x1a0205, 0.45); scene.add(hemi);
  const lamp = new THREE.PointLight(0xffe2d6, 7, 0, 1.6); scene.add(lamp);
  const back = new THREE.PointLight(0xff3020, 40, 0, 1.4); scene.add(back);

  /* ---------- materials ---------- */
  const M = {
    vessel: () => tissue(THREE, U, { vertexColors: true, map: T.endo.map, nmap: T.endo.nmap, normal: 1.0, rough: 0.42, clearcoat: 1, ccRough: 0.14, env: 0.9,
      sss: 0xff2a18, sssAmt: 0.85, thin: 0.8, rim: 0.18, rimCol: 0xff5a4a, pulse: true, caustic: true, causAmt: 0.55, causScale: [1.1, 1.6], holes: true }),
    branch: () => tissue(THREE, U, { clip: true, map: T.endo.map, nmap: T.endo.nmap, rough: 0.45, clearcoat: 1, ccRough: 0.16, env: 0.8, sss: 0xff2a18, sssAmt: 0.85, thin: 0.8, rim: 0.15, caustic: true, causAmt: 0.4, pulse: true }),
    heart: () => tissue(THREE, U, { vertexColors: true, map: T.muscle.map, nmap: T.muscle.nmap, normal: 0.75, rough: 0.38, clearcoat: 1, ccRough: 0.12, sheen: 0.55, sheenColor: 0xff8f8a, sheenRough: 0.4,
      env: 1.0, sss: 0xff2010, sssAmt: 0.9, thin: 0.7, rim: 0.22, rimCol: 0xff6050, pulse: true, pulseMode: 1, caustic: true, causAmt: 0.45, causScale: [0.8, 1.2] }),
    marrow: tissue(THREE, U, { vertexColors: true, map: T.marrow.map, nmap: T.marrow.nmap, normal: 1.0, rough: 0.5, clearcoat: 0.8, ccRough: 0.2, env: 0.8,
      sss: 0xff5a20, sssAmt: 0.9, thin: 0.6, rim: 0.2, rimCol: 0xffa060, pulse: true, pulseMode: 2, caustic: true, causAmt: 0.35 }),
    membrane: (o = {}) => tissue(THREE, U, Object.assign({ map: T.endo.map, nmap: T.endo.nmap, normal: 0.8, rough: 0.3, clearcoat: 1, ccRough: 0.1, env: 1.0,
      sss: 0xff3a30, sssAmt: 0.9, thin: 0.8, rim: 0.4, rimCol: 0xff7a7a, transparent: true, fresAlpha: true, opMin: 0.22, opMax: 0.95, pulse: true, caustic: true, causAmt: 0.35 }, o)),
    capillary: tissue(THREE, U, { map: T.endoCap.map, nmap: T.endoCap.nmap, normal: 1.0, rough: 0.35, clearcoat: 1, ccRough: 0.1, env: 0.9,
      sss: 0xff3a1c, sssAmt: 0.85, thin: 0.9, rim: 0.2, rimCol: 0xff7050, pulse: true, caustic: true, causAmt: 0.5, causScale: [2.0, 1.0] })
  };

  /* ---------- the vessel loop: one continuous wall, split into segments with their own tissue ---------- */
  const cullables = [], updates = [];
  const B = mkB();
  const spanTest = (ua, ub, margin) => { const uc = (ua + ub) / 2, half = (ub - ua) / 2 * L; return u => arcDist(u, uc) - half < margin; };
  function buildRings(ua, ub, step) {
    const n = Math.max(2, Math.ceil((ub - ua) * L / step) + 1), rings = [];
    for (let i = 0; i < n; i++) { const u = ua + (ub - ua) * i / (n - 1); basis(u, B); rings.push({ p: B.p.toArray(), x: B.X.toArray(), y: B.Y.toArray(), r: radAt(u), s: u * L, u }); }
    return rings;
  }
  let lastShade = 1;
  const shadeFn = () => lastShade;
  const dispFor = kind => (i, a, R) => {
    const x = R.p[0] + (R.x[0] * Math.cos(a) + R.y[0] * Math.sin(a)) * R.r, y = R.p[1] + (R.x[1] * Math.cos(a) + R.y[1] * Math.sin(a)) * R.r, z = R.p[2] + (R.x[2] * Math.cos(a) + R.y[2] * Math.sin(a)) * R.r;
    if (kind === 'heart') {
      const w = sm(4, 8, R.r), n = fbm3(x * 0.12, y * 0.12, z * 0.12);
      const ridgeS = Math.pow(Math.abs(Math.sin(a * 5 + R.s * 0.11 + n * 4)), 3) + 0.7 * Math.pow(Math.abs(Math.sin(a * 9 - R.s * 0.17 + n * 6)), 4);
      lastShade = 0.42 + 0.58 * Math.min(1, ridgeS * 0.9 + n * 0.4) * (0.6 + 0.4 * (1 - w)) + 0.3 * (1 - w);
      return 1 + (n - 0.5) * 0.18 - w * 0.12 * ridgeS;
    }
    if (kind === 'marrow') { const n = fbm3(x * 0.1, y * 0.1, z * 0.1); lastShade = 0.35 + 0.9 * n; return 1 + (n - 0.5) * 0.35 * sm(4, 8, R.r); }
    if (kind === 'cap') return 1 + (noise3(x * 0.5, y * 0.5, z * 0.5) - 0.5) * 0.06;
    const n = fbm3(x * 0.13, y * 0.13, z * 0.13); lastShade = 0.55 + 0.75 * n;
    return 1 + (n - 0.5) * 0.12 + 0.025 * Math.sin(a * 3 + R.s * 0.07);
  };
  const segs = [];
  const n = SET.length;
  for (let i = 0; i < n; i++) {
    const s = SET[i], nx = SET[(i + 1) % n];
    const ua = s.u - s.ext / L, ub = s.u + s.ext / L;
    segs.push({ ua, ub, kind: s.id });
    let va = ub, vb = nx.u - nx.ext / L; if (vb < va) vb += 1;
    segs.push({ ua: va, ub: vb, kind: 'vessel' });
  }
  const segMeshes = [];
  segs.forEach((g, k) => {
    let mat, kind = 'vessel', step = 0.75, radial = 36, around = 3;
    const id = g.kind;
    if (id === 'heartR' || id === 'heartL') { mat = M.heart(); kind = 'heart'; step = 0.6; radial = 64; around = 7; }
    else if (id === 'marrow') { mat = M.marrow; kind = 'marrow'; step = 0.8; radial = 56; around = 10; }
    else if (id === 'toes') { mat = M.capillary; kind = 'cap'; step = 0.5; radial = 28; around = 1; }
    else if (id === 'liver') { mat = M.membrane({ map: T.fen.map, nmap: T.fen.nmap, opMin: 0.3, opMax: 0.95, sss: 0xff6a40, rimCol: 0xffa070 }); around = 2; }
    else if (id === 'vessel') { mat = M.vessel(); }
    else { mat = M.membrane(id === 'brain' ? { sss: 0xff4a80, rimCol: 0xffa0d0, opMin: 0.07, opMax: 0.8 } : id === 'lungs' ? { sss: 0xff5a5a, opMin: 0.14, rimCol: 0xffc0c0 } : {}); around = 2; }
    const rings = buildRings(g.ua, g.ub, step);
    const geo = ringTube(THREE, rings, radial, { inward: true, around, texLen: kind === 'heart' ? 7 : kind === 'cap' ? 3 : 9, pulse: true, disp: dispFor(kind), twist: kind === 'heart' ? 0.9 : 0, shade: (kind === 'heart' || kind === 'marrow' || kind === 'vessel') ? shadeFn : null });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    if (mat.transparent) mesh.renderOrder = 3;
    scene.add(mesh); g.mesh = mesh; g.mat = mat; segMeshes.push(mesh);
    cullables.push({ obj: mesh, test: spanTest(g.ua, g.ub, 90) });
  });

  /* ---------- forks: real side branches (hole in the wall + a tube you can see down) ---------- */
  const brGeos = [];
  const tv = new THREE.Vector3(), dir = new THREE.Vector3(), D = new THREE.Vector3();
  segs.filter(g => g.kind === 'vessel').forEach((g, k) => {
    const lenM = (g.ub - g.ua) * L; if (lenM < 13) return;
    const nb = lenM > 26 ? 2 : 1; const holes = g.mat.userData.holes; let hi = 0;
    for (let b = 0; b < nb; b++) {
      const u = g.ua + (g.ub - g.ua) * (nb === 1 ? 0.5 : 0.3 + 0.4 * b) ;
      basis(u, B); const r = radAt(u);
      const ang = (k * 2.1 + b * 2.6) + 0.9;             // around the wall; mostly up/down/sides
      dir.copy(B.X).multiplyScalar(Math.cos(ang)).addScaledVector(B.Y, Math.sin(ang)).normalize();
      const beta = 0.75 + 0.15 * Math.sin(k * 3 + b);
      D.copy(B.T).multiplyScalar(Math.cos(beta)).addScaledVector(dir, Math.sin(beta)).normalize();
      const rb = r * (0.5 + 0.1 * Math.sin(k + b * 2));
      const pts = [];
      for (let q = 0; q <= 6; q++) {
        const t = q / 6 * 42;
        tv.copy(B.p).addScaledVector(dir, r * 0.35).addScaledVector(D, t).addScaledVector(dir, t * t * 0.004).addScaledVector(B.T, -t * t * 0.002);
        pts.push(new THREE.Vector3().copy(tv));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const nr = 44, rings = [], frs = curve.computeFrenetFrames(nr, false);
      for (let q = 0; q <= nr; q++) { const t = q / nr, pp = curve.getPointAt(t); rings.push({ p: pp.toArray(), x: frs.normals[q].toArray(), y: frs.binormals[q].toArray(), r: rb * (1 - 0.45 * t), s: u * L + t * 42 }); }
      brGeos.push({ g: ringTube(THREE, rings, 18, { inward: true, around: 1, texLen: 9, pulse: true, disp: (i, a, R) => 1 + (noise3(R.p[0] * 0.2 + a, R.p[1] * 0.2, R.p[2] * 0.2) - 0.5) * 0.1 }), seg: g });
      // hole centre sits on the main wall where the branch leaves
      tv.copy(B.p).addScaledVector(dir, r * 0.98).addScaledVector(B.T, rb * 0.25);
      if (hi < 4) holes[hi++].set(tv.x, tv.y, tv.z, rb * 0.93);
      g.clips = g.clips || []; g.clips.push([B.p.clone(), B.T.clone(), r * 1.0]);
    }
  });
  // one draw call per vessel segment for its branches
  segs.filter(g => g.kind === 'vessel').forEach(g => {
    const list = brGeos.filter(b => b.seg === g).map(b => b.g); if (!list.length) return;
    const bm = M.branch(); (g.clips || []).forEach((c, k) => { if (k < 2) { bm.userData.u.uCylA.value[k].set(c[0].x, c[0].y, c[0].z, c[2]); bm.userData.u.uCylD.value[k].copy(c[1]); } });
    const mesh = new THREE.Mesh(mergeGeos(THREE, list), bm); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh);
    cullables.push({ obj: mesh, test: spanTest(g.ua, g.ub, 90) });
  });

  /* ---------- set pieces (bone marrow, heart x2, lungs, brain, liver, kidney, toes) ---------- */
  const C = { THREE, scene, U, T, M, L, stops, SET, radAt, basis, mkB, wrap, sdm, sm, frameAt, mkF, tissue, cullables, updates, arcDist, quality, oxyAt, softDot: T.dot, renderer };
  const sets = buildSets(C);

  /* ---------- blood ---------- */
  const blood = makeBlood(C);

  /* ---------- moods per place: fog, light colour, back-light anchor ---------- */
  const mood = (fog, dens, backCol, backI, sky, ground, hemiI) => ({ fog: new THREE.Color(fog), dens, backCol: new THREE.Color(backCol), backI, sky: new THREE.Color(sky), ground: new THREE.Color(ground), hemiI });
  const VESSEL = mood(0x2a050b, 0.042, 0xff2a14, 18, 0xff7a70, 0x120204, 0.28);
  const MOODS = {
    marrow: mood(0x3a1206, 0.046, 0xffa050, 120, 0xffb880, 0x1e0604, 0.4),
    heartR: mood(0x2c0308, 0.04, 0xff3a26, 100, 0xff8a7a, 0x120203, 0.3),
    lungs: mood(0x5a2230, 0.028, 0xffd6d0, 150, 0xffe0e4, 0x30101a, 0.55),
    heartL: mood(0x360409, 0.04, 0xff4a30, 110, 0xff9a8a, 0x140203, 0.32),
    brain: mood(0x1a0a20, 0.026, 0xc890ff, 140, 0xc8a8ff, 0x10040c, 0.3),
    liver: mood(0x301006, 0.036, 0xffb070, 100, 0xffb890, 0x180604, 0.35),
    kidney: mood(0x3a1408, 0.032, 0xffc070, 110, 0xffd0a0, 0x1a0604, 0.4),
    toes: mood(0x200306, 0.06, 0xff3a1e, 50, 0xff7060, 0x100203, 0.25)
  };
  const fogC = new THREE.Color(), cTmp = new THREE.Color();
  const camPos = new THREE.Vector3(), aheadB = mkB(), anchor = new THREE.Vector3();

  // pre-compile everything up front (no hitches on the first look at a set)
  const preCompileMs = Math.round(performance.now() - t0);
  try { renderer.compile(scene, camera); } catch (e) { /* engine may warm up itself */ }
  const buildMs = Math.round(performance.now() - t0);
  console.info('[body] built in', buildMs, 'ms (geometry+textures', preCompileMs, 'ms), programs', renderer.info.programs ? renderer.info.programs.length : '?');
  if (ctx.params && ctx.params.has('dev')) window.__body = { camera, rig, scene, buildMs, radAt, SET, segs, U, renderer, face(u) { basis(u + 0.004, aheadB); rig.quaternion.setFromAxisAngle(UPV, Math.atan2(-aheadB.T.x, -aheadB.T.z)); } };

  let flow = 1.2;
  function update(dt, t, u, riderVel, state) {
    U.uTime.value = t;
    U.uBeat.value = (typeof ctx.beat === 'number' ? ctx.beat : t / BEAT);
    camera.getWorldPosition(camPos);
    lamp.position.copy(camPos); lamp.position.y += 0.25;
    { const rr = radAt(u); lamp.intensity = Math.min(22, 0.3 + 2.2 * rr * rr / (1 + rr)); }
    U.uLampPos.value.copy(lamp.position);

    // nearest set and how strongly we are "in" it
    let best = 0, bd = 1e9;
    for (let i = 0; i < SET.length; i++) { const d = Math.abs(sdm(u, SET[i].u)); if (d < bd) { bd = d; best = i; } }
    const S = SET[best], m = MOODS[S.id];
    const w = 1 - sm(S.ext * 0.55, S.ext + 14, bd);
    fogC.copy(VESSEL.fog).lerp(m.fog, w);
    scene.fog.color.copy(fogC); if (scene.background && scene.background.isColor) scene.background.copy(fogC);
    scene.fog.density = VESSEL.dens + (m.dens - VESSEL.dens) * w;
    if (C.fogD) C.fogD.value = scene.fog.density;
    if (ctx.ENV) { ctx.ENV.uFog.value.copy(fogC); ctx.ENV.uFogD.value = scene.fog.density; }
    hemi.color.copy(VESSEL.sky).lerp(m.sky, w); hemi.groundColor.copy(VESSEL.ground).lerp(m.ground, w); hemi.intensity = VESSEL.hemiI + (m.hemiI - VESSEL.hemiI) * w;
    // back light: a glow down the tunnel ahead in vessels, the set's own key light inside a set
    basis(u + 17 / L, aheadB);
    const sa = sets[best] && sets[best].anchor;
    if (sa) anchor.copy(aheadB.p).lerp(sa, w); else anchor.copy(aheadB.p);
    back.position.copy(anchor); U.uBackPos.value.copy(anchor);
    cTmp.copy(VESSEL.backCol).lerp(m.backCol, w); back.color.copy(cTmp); U.uBackCol.value.copy(cTmp);
    back.intensity = VESSEL.backI + (m.backI - VESSEL.backI) * w;
    U.uBackI.value = 0.8 + 0.6 * w;

    flow += ((state === 'stop' ? 0.9 : Math.max(0.9, riderVel * 1.1)) - flow) * Math.min(1, dt * 2);
    blood.update(dt, t, u * L, riderVel, flow, camPos);
    for (let i = 0; i < sets.length; i++) if (sets[i].update && (!sets[i].group || sets[i].group.visible)) sets[i].update(dt, t, u, U.uBeat.value);
  }
  return { update, cullables };
}

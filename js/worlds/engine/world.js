// Inside a Car Engine: ride a tiny puff of air through a running four-cylinder gasoline engine, in slow motion.
// Air filter -> throttle -> cam cover and timing chain -> crankcase -> intake manifold and injector -> combustion
// chamber -> exhaust manifold -> catalytic converter -> muffler -> out of the tailpipe, and around again.
import * as THREE from 'three';
import { PTS, SEG, ROUTE, LEN, CURVE, TAG } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { makeMats } from './mats.js';
import { FX, Glows, skyDome, shimmerMat } from './fx.js';
import { sweep, circle, merge, withColor } from './geo.js';
import { airbox, throttle } from './sets/intake.js';
import { top } from './sets/top.js';
import { crank, pcv } from './sets/crank.js';
import { plenum, head } from './sets/head.js';
import { cat, muffler } from './sets/exhaust.js';
import { outside } from './sets/outside.js';
import { drawMap, MAP_STOPS } from './map.js';
import { makeAvatar } from './avatar.js';
import { rng } from './tex.js';

let MATS = null;
// heat tint of stainless exhaust steel along a pipe run (k: 0 at the hot end .. 1), smooth colour stops
const HEAT = [[0, [1.0, 0.86, 0.6]], [0.16, [0.9, 0.62, 0.44]], [0.34, [0.66, 0.46, 0.62]], [0.52, [0.46, 0.54, 0.86]], [0.78, [0.68, 0.68, 0.72]], [1, [0.74, 0.66, 0.6]]];
function heatTint(k) { for (let i = 1; i < HEAT.length; i++) if (k <= HEAT[i][0]) { const a = HEAT[i - 1], b = HEAT[i], f = (k - a[0]) / (b[0] - a[0]), e = f * f * (3 - 2 * f); return [0, 1, 2].map(c => a[1][c] + (b[1][c] - a[1][c]) * e); } return HEAT[HEAT.length - 1][1]; }
const C = c => new THREE.Color(c);
// lighting moods per zone: fog, key light (colour, intensity, direction it comes from), rider lamp, hemisphere, env, exposure, sky
const ZONES = {
  out: { fog: '#c9dbea', d: 0.0042, key: '#fff0d8', kI: 3.4, kd: [-0.55, 0.75, 0.35], lamp: '#ffffff', lI: 0, hs: '#b8d4f0', hg: '#4c4840', hI: 1.1, env: 1, ex: 0.92, sky: 1 },
  haze: { fog: '#e4ebf2', d: 0.009, key: '#fff4e4', kI: 2.6, kd: [-0.5, 0.8, 0.3], lamp: '#ffffff', lI: 0, hs: '#dfe8f2', hg: '#a8a8a8', hI: 1.3, env: 1, ex: 0.9, sky: 1 },
  airbox: { fog: '#2c2418', d: 0.010, key: '#ffe0b0', kI: 2.6, kd: [-0.8, 0.55, 0.15], lamp: '#ffe2b8', lI: 260, hs: '#8a7454', hg: '#14100c', hI: 0.55, env: 0, ex: 1.05, sky: 0 },
  throttle: { fog: '#1a222e', d: 0.014, key: '#d8e6ff', kI: 2.2, kd: [-0.6, 0.6, 0.3], lamp: '#e8f0ff', lI: 240, hs: '#5a6a80', hg: '#101418', hI: 0.5, env: 0, ex: 1.05, sky: 0 },
  hose: { fog: '#141210', d: 0.02, key: '#ffd8a8', kI: 1.4, kd: [0.3, 0.9, 0.2], lamp: '#ffe0b8', lI: 200, hs: '#4a4038', hg: '#0c0a08', hI: 0.45, env: 0, ex: 1.1, sky: 0 },
  top: { fog: '#2a1a0a', d: 0.011, key: '#ffcf8a', kI: 2.6, kd: [0.3, 0.85, -0.3], lamp: '#ffd9a0', lI: 280, hs: '#8a6438', hg: '#1a0e06', hI: 0.6, env: 0, ex: 1.05, sky: 0 },
  crank: { fog: '#241304', d: 0.010, key: '#ffb870', kI: 2.4, kd: [0.2, 0.9, 0.4], lamp: '#ffcc88', lI: 320, hs: '#7a5028', hg: '#2a1404', hI: 0.6, env: 0, ex: 1.05, sky: 0 },
  plenum: { fog: '#18202a', d: 0.014, key: '#cfe0ff', kI: 2.2, kd: [-0.4, 0.8, 0.2], lamp: '#e0ecff', lI: 240, hs: '#4a5a70', hg: '#0e1116', hI: 0.5, env: 0, ex: 1.05, sky: 0 },
  runner: { fog: '#141c26', d: 0.016, key: '#cfe0ff', kI: 2.0, kd: [-0.4, 0.8, 0.2], lamp: '#e6eeff', lI: 220, hs: '#44546a', hg: '#0c0e12', hI: 0.45, env: 0, ex: 1.05, sky: 0 },
  chamber: { fog: '#100c0a', d: 0.012, key: '#ffd2a0', kI: 1.6, kd: [0.35, -0.6, 0.45], lamp: '#ffe0c0', lI: 200, hs: '#3a3430', hg: '#0a0806', hI: 0.45, env: 0, ex: 1.1, sky: 0 },
  hot: { fog: '#2a0e04', d: 0.016, key: '#ff9a5a', kI: 1.8, kd: [0.2, 0.9, 0.2], lamp: '#ffb080', lI: 160, hs: '#7a3a18', hg: '#1a0602', hI: 0.55, env: 0, ex: 1.0, sky: 0 },
  cat: { fog: '#2a1206', d: 0.012, key: '#ffb070', kI: 2.0, kd: [0.3, 0.9, 0.2], lamp: '#ffc898', lI: 200, hs: '#7a4422', hg: '#1a0804', hI: 0.6, env: 0, ex: 1.0, sky: 0 },
  muffler: { fog: '#15181c', d: 0.014, key: '#d8e2ec', kI: 2.0, kd: [0.3, 0.9, 0.2], lamp: '#e8eef4', lI: 240, hs: '#4a5460', hg: '#0e1014', hI: 0.5, env: 0, ex: 1.05, sky: 0 },
};
const SET_ZONE = { outB: 'out', airbox: 'airbox', throttle: 'throttle', top: 'top', crank: 'crank', pcv: 'crank', plenum: 'plenum', head: 'runner', cat: 'cat', muffler: 'muffler', outA: 'out' };
function zoneAt(u) {
  for (let k = 0; k < ROUTE.segs.length; k++) { const s = ROUTE.segs[k]; if (u >= s.u0 && u <= s.u1) {
    if (s.kind === 'set') { if (s.name === 'head') return u < TAG.q2 - 6 / LEN ? 'runner' : u > TAG.e2 + 4 / LEN ? 'hot' : 'chamber'; return SET_ZONE[s.name]; }
    if (s.mat === 'none') return 'haze'; if (s.mat === 'hot') return 'hot'; if (s.mat === 'rubber') return 'hose';
    for (let j = k + 1; j < ROUTE.segs.length; j++) if (ROUTE.segs[j].kind === 'set') return SET_ZONE[ROUTE.segs[j].name] || 'hose'; return 'out'; } }
  return 'haze';
}

export default {
  id: 'engine',
  name: 'Inside a Car Engine',
  short: 'Car Engine',
  page: '/inside-a-car-engine/',
  blurb: 'Become a tiny puff of air and ride through a running four-cylinder engine in slow motion: the air filter, the spinning camshafts, the crankcase, the spark and flame in the cylinder, and out the tailpipe.',
  introTitle: 'You are a puff of air',
  introBody: 'You just got sucked into the front grille of a car. Ride with Sparky through the air filter, past the valves and pistons, right through the four strokes of a running engine. Time is slowed way down, so nothing rushes.',
  introFun: 'Engines breathe! Every drop of gasoline needs about 14 to 15 times its weight in air to burn.',
  guide: { name: 'Sparky', shape: 'ember', color: 0xff8a2a },
  audio: { whoosh: 320, drone: 52, heartbeat: false, sparkle: 'none' },
  uiAccent: '#e8742a',
  gradient: [[0, '#cfe0ee'], [0.06, '#6a5236'], [0.3, '#4a2e14'], [0.55, '#2a1606'], [0.62, '#1a1410'], [0.72, '#5a1e08'], [0.88, '#3a3f46'], [1, '#cfe0ee']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return this.stops; } },
  stops: STOPS,
  missions: MISSIONS,
  badge: BADGE,
  path: () => PTS,
  tubeRadius: 4.5, chamberRadius: 12,
  fog: '#c9dbea', fogDensity: 0.0042,
  particles: [],
  ownsScene: true,
  exposure: 1,
  far: 420,
  avatar(ctx) { return makeAvatar(ctx, MATS); },

  async build(ctx) {
    const { scene, rig } = ctx, step0 = async f => { ctx.progress(f); await ctx.tick(); };
    const M = await makeMats(ctx, f => step0(f * 0.5)); MATS = M;
    M.tex.dot.needsUpdate = true;
    const q0 = Math.max(0.3, Math.min(1, ctx.quality || 1));
    const dustMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true });
    const oilFilm = M.oil.clone(); oilFilm.polygonOffset = true; oilFilm.polygonOffsetFactor = -2; oilFilm.polygonOffsetUnits = -2;
    const scaleable = [], report = [], hooks = [], cullables = [];
    const target = (obj, key, radius) => { const f = FINDS[key]; if (f && ctx.game && ctx.game.target) ctx.game.target(obj, { tag: f.tag, label: f.label, fact: f.fact, radius: radius || 3 }); };
    const margin = 95 / LEN;
    const inRange = (u, a, b) => { const w = x => ((x % 1) + 1) % 1; u = w(u); const lo = a - margin, hi = b + margin; if (lo < 0 && u > 1 + lo) return true; if (hi > 1 && u < hi - 1) return true; return u >= lo && u <= hi; };

    // one group per set, placed on the route in world space
    const BUILD = [['airbox', airbox], ['throttle', throttle], ['top', top], ['crank', crank], ['pcv', pcv], ['plenum', plenum], ['head', head], ['cat', cat], ['muffler', muffler]];
    let headHook = null;
    for (let i = 0; i < BUILD.length; i++) {
      const [name, fn] = BUILD[i], seg = SEG[name], g = new THREE.Group();
      g.position.copy(seg.origin); g.rotation.y = -seg.h; g.updateMatrix(); scene.add(g);
      const glows = new Glows(48, M.tex.dot);
      const K = { M, q: 1, glows, target, scaleable, report, dustMat, oilFilm, FX };
      const h = fn(K, g); if (glows.n) g.add(glows.mesh);
      g.updateMatrixWorld(true);
      if (name === 'head') { headHook = h; h.bind(); }
      hooks.push([g, h]); cullables.push({ obj: g, test: u => inRange(u, seg.u0, seg.u1) });
      await step0(0.5 + 0.35 * (i + 1) / BUILD.length);
    }
    // outside (world space): front of the car at the start, tailpipe at the end
    { const g = new THREE.Group(); scene.add(g); const glows = new Glows(16, M.tex.dot);
      const h = outside({ M, q: 1, glows, target, scaleable, report, dustMat, oilFilm, FX }, g, SEG.outB.origin, SEG.outA.origin); if (glows.n) g.add(glows.mesh);
      const a = SEG.outA.u0, b = SEG.outB.u1; hooks.push([g, h]); cullables.push({ obj: g, test: u => inRange(u, a, 1) || inRange(u, 0, b) }); }

    // connector ducts: swept along the real ride curve, merged per run of the same material
    { const runs = []; let cur = null;
      ROUTE.segs.forEach(s => { if (s.kind !== 'duct' || s.mat === 'none') { cur = null; return; } if (cur && cur.mat === s.mat && Math.abs(cur.u1 - s.u0) < 1e-6) { cur.u1 = s.u1; cur.parts.push(s); } else { cur = { mat: s.mat, u0: s.u0, u1: s.u1, parts: [s] }; runs.push(cur); } });
      const shimmer = [], beads = []; const R = rng(41);
      runs.forEach(r => {
        const a = r.u0 - 1.2 / LEN, b = r.u1 + 1.2 / LEN, n = Math.max(4, Math.ceil((b - a) * LEN / 1.5)), pts = [];
        for (let i = 0; i <= n; i++) pts.push(CURVE.getPointAt((((a + (b - a) * i / n) % 1) + 1) % 1));
        const rad = (i) => { const u = a + (b - a) * i / n; const s = r.parts.find(p => u <= p.u1 + 1e-6) || r.parts[r.parts.length - 1]; return s.r || 5; };
        const ribbed = r.mat === 'plastic' || r.mat === 'rubber', blued = r.parts.some(p => p.blued);
        const geo = sweep(pts, (i) => circle(rad(i) + (ribbed ? 0.2 * (0.5 + 0.5 * Math.cos(i * 1.5 * Math.PI * 2 / 3)) : 0), 32), { uvS: 8,
          col: blued ? (i => { const k = i / n; return [0.95 - 0.35 * k, 0.85 - 0.3 * k + 0.1 * Math.sin(k * 6), 0.7 + 0.3 * k]; }) : (r.mat === 'hot' ? ((i, j) => {
            // heat tint on hot steel: straw gold by the port, then bronze, purple and blue, settling to dull grey further on.
            // Blended over many metres (no bands), a little darker along the underside where soot and oxide collect.
            const k = i / n, c = heatTint(k), a = j / 32 * Math.PI * 2, under = 1 - 0.2 * Math.max(0, -Math.sin(a)), w = 0.9 + 0.1 * Math.sin(i * 0.2);
            return [c[0] * under * w, c[1] * under * w, c[2] * under * w]; }) : null) });
        const mat = r.mat === 'plastic' ? M.plastic : r.mat === 'rubber' ? M.rubber : r.mat === 'hot' ? M.hot : r.mat === 'pipe' ? (blued ? M.steel : M.pipe) : M.cast;
        const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; scene.add(m);
        cullables.push({ obj: m, test: u => inRange(u, r.u0, r.u1) });
        if (r.mat === 'hot') { const F = geo.userData.frames;
          // weld beads where the pipe sections were joined: low rounded rings just proud of the wall
          for (let i = 10; i < pts.length - 6; i += 12) { const bd = new THREE.TorusGeometry(rad(i) - 0.05, 0.26, 8, 48); bd.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), F.T[i])); bd.translate(pts[i].x, pts[i].y, pts[i].z);
            const c = heatTint(i / n), b = withColor(bd); for (let v = 0; v < b.attributes.color.count; v++) b.attributes.color.setXYZ(v, c[0] * 0.7, c[1] * 0.66, c[2] * 0.62); beads.push(b); } for (let i = 6; i < pts.length - 4; i += 7) { const pg = new THREE.PlaneGeometry(9, 6); const tt = F.T[i], up = new THREE.Vector3(0, 1, 0), sd = new THREE.Vector3().crossVectors(tt, up).normalize();
          const mtx = new THREE.Matrix4().makeBasis(tt, up, sd); pg.applyMatrix4(mtx); const o = pts[i].clone().addScaledVector(up, -1.2).addScaledVector(sd, (R() - 0.5) * 3); pg.translate(o.x, o.y, o.z); shimmer.push([withColor(pg), r]); } }
      });
      if (beads.length) { const bm = new THREE.Mesh(merge(beads), M.hot); bm.matrixAutoUpdate = false; scene.add(bm); const ru = runs.find(r => r.mat === 'hot'); cullables.push({ obj: bm, test: u => inRange(u, ru.u0, ru.u1) }); }
      if (shimmer.length) { const sm = new THREE.Mesh(merge(shimmer.map(s => s[0])), shimmerMat(0xff6a30, 0.12)); sm.renderOrder = 5; sm.matrixAutoUpdate = false; scene.add(sm);
        const ru = shimmer[0][1]; cullables.push({ obj: sm, test: u => inRange(u, ru.u0, ru.u1) }); }
    }
    await step0(0.9);

    // lights: one key (directional) + the rider's lamp (point) + hemisphere fill
    const key = new THREE.DirectionalLight(0xffffff, 2); scene.add(key); scene.add(key.target);
    const lamp = new THREE.PointLight(0xffffff, 200, 60, 1.6); scene.add(lamp);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.6); scene.add(hemi);
    // environment maps (PMREM): a dim workshop with warm and cool light strips, and an open daylight sky
    const envOf = (fn) => { const es = new THREE.Scene(); fn(es); const rt = ctx.pmrem.fromScene(es, 0.03); return rt.texture; };
    const shopEnv = envOf(es => { es.add(new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x15130f, side: THREE.BackSide })));
      [[0, 9.5, 0, 30, 0.6, 3, 0xffd8a0, 6], [0, 2, -19.5, 24, 6, 0.6, 0x9fc0ff, 3], [19.5, 3, 0, 0.6, 5, 18, 0xffa860, 2.5], [-19.5, 0, 6, 0.6, 3, 10, 0xdfe8ff, 2]].forEach(([x, y, z, w, h, d, c, k]) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); p.position.set(x, y, z); es.add(p); }); });
    const skyEnv = envOf(es => { const sg = new THREE.SphereGeometry(30, 32, 16), cols = []; const p = sg.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 30; const c = y > 0 ? new THREE.Color(0xdbe7f2).lerp(new THREE.Color(0x5a8ccc), Math.pow(y, 0.6)) : new THREE.Color(0x6a6660); cols.push(c.r * 1.4, c.g * 1.4, c.b * 1.4); }
      sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
      const sun = new THREE.Mesh(new THREE.SphereGeometry(2.5, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2dc).multiplyScalar(30) })); sun.position.set(-14, 20, 10); es.add(sun); });
    scene.environment = shopEnv;
    // sky dome for the outdoor sets
    const SUN = new THREE.Vector3(-0.55, 0.75, 0.35).normalize(), sky = skyDome(SUN); scene.add(sky);

    // zone table along the loop, smoothed over about 25 m so moods blend, never switch
    const N = 2048, Zs = new Float32Array((N + 1) * 22), raw = [];
    for (let i = 0; i <= N; i++) raw.push(ZONES[zoneAt(i / N)] || ZONES.out);
    const W = Math.max(2, Math.round(25 / LEN * N)), tmp = new THREE.Color();
    for (let i = 0; i <= N; i++) { const acc = new Float32Array(22); let wsum = 0;
      for (let k = -W; k <= W; k++) { const z = raw[((i + k) % N + N) % N], w = 1 - Math.abs(k) / (W + 1); wsum += w; let o = 0;
        const put = v => { acc[o++] += v * w; };
        tmp.set(z.fog); put(tmp.r); put(tmp.g); put(tmp.b); put(z.d);
        tmp.set(z.key); put(tmp.r * z.kI); put(tmp.g * z.kI); put(tmp.b * z.kI); put(z.kd[0]); put(z.kd[1]); put(z.kd[2]);
        tmp.set(z.lamp); put(tmp.r * z.lI); put(tmp.g * z.lI); put(tmp.b * z.lI);
        tmp.set(z.hs); put(tmp.r * z.hI); put(tmp.g * z.hI); put(tmp.b * z.hI); tmp.set(z.hg); put(tmp.r * z.hI); put(tmp.g * z.hI); put(tmp.b * z.hI);
        put(z.env); put(z.ex); put(z.sky); }
      for (let k = 0; k < 22; k++) Zs[i * 22 + k] = acc[k] / wsum; }
    const Zc = new Float32Array(22);

    // quality: particle counts follow ctx.quality
    const applyQ = qq => { const k = Math.max(0.25, Math.min(1, qq)); scaleable.forEach(([p, n]) => p.geometry.setDrawRange(0, Math.max(1, Math.round(n * k)))); };
    applyQ(q0); ctx.onQuality && ctx.onQuality(applyQ);
    if (report.length) console.log('[engine]', report.join(' | '));
    ctx.progress(1);

    const fogC = new THREE.Color(), lampW = new THREE.Vector3(), fw = new THREE.Vector3(), kdir = new THREE.Vector3(), lampC = new THREE.Color(), flameC = new THREE.Color(0xff8a3a);
    let envCur = 0;
    return {
      cullables,
      update(dt, t, u, riderVel, state) {
        FX.uT.value = t; if (ctx.pointScale) FX.uScale.value = ctx.pointScale;
        // zone lighting
        const f = (((u % 1) + 1) % 1) * N, i0 = Math.floor(f), k = f - i0, i1 = Math.min(N, i0 + 1);
        for (let j = 0; j < 22; j++) Zc[j] = Zs[i0 * 22 + j] * (1 - k) + Zs[i1 * 22 + j] * k;
        fogC.setRGB(Zc[0], Zc[1], Zc[2]);
        if (scene.fog) { scene.fog.color.copy(fogC); if (scene.fog.density !== undefined) scene.fog.density = Zc[3]; }
        if (scene.background && scene.background.isColor) scene.background.copy(fogC);
        FX.uFogD.value = Zc[3]; FX.uFogC.value.copy(fogC); if (ctx.ENV) { if (ctx.ENV.uFog) ctx.ENV.uFog.value.copy(fogC); if (ctx.ENV.uFogD) ctx.ENV.uFogD.value = Zc[3]; }
        key.color.setRGB(Zc[4], Zc[5], Zc[6]); key.intensity = 1; kdir.set(Zc[7], Zc[8], Zc[9]).normalize();
        key.position.copy(rig.position).addScaledVector(kdir, 60); key.target.position.copy(rig.position); key.target.updateMatrixWorld();
        hemi.color.setRGB(Zc[13], Zc[14], Zc[15]); hemi.groundColor.setRGB(Zc[16], Zc[17], Zc[18]); hemi.intensity = 1;
        const envW = Zc[19] > 0.5 ? 1 : 0; if (envW !== envCur) { envCur = envW; scene.environment = envW ? skyEnv : shopEnv; }
        if (ctx.renderer) ctx.renderer.toneMappingExposure = Zc[20];
        sky.visible = Zc[21] > 0.01; if (sky.visible) { sky.position.copy(rig.position); const U = sky.material.uniforms; U.uHaze.value = Math.min(0.85, Math.max(0, (Zc[3] - 0.005) / 0.02)); U.uHazeC.value.copy(fogC); }
        // rider lamp, a little ahead; in the chamber it slides toward the flame for a slow, gentle glow
        lampC.setRGB(Zc[10], Zc[11], Zc[12]); const lI = Math.max(lampC.r, lampC.g, lampC.b);
        fw.set(0, 0, -1).applyQuaternion(rig.quaternion); lampW.copy(rig.position).addScaledVector(fw, 2.5); lampW.y += 1.2;
        let li = lI, fk = 0;
        if (headHook && hooks[6][0].visible) { const st = headHook.state; fk = st.flameOn; if (fk > 0.001) { lampW.lerp(st.lamp, Math.min(1, fk * 1.2)); li = lI * (1 + 0.75 * fk); /* a gentle warm glow, under 2x, over about 2 s */ } }
        lamp.position.copy(lampW); lamp.intensity = li; if (lI > 0) lamp.color.setRGB(lampC.r / lI, lampC.g / lI, lampC.b / lI).lerp(flameC, Math.min(0.8, fk)); lamp.visible = li > 1;
        // exhaust heat glow breathes slowly
        M.hot.emissiveIntensity = 0.85 + 0.12 * Math.sin(t * 0.55); M.wash.emissiveIntensity = 0.32 + 0.08 * Math.sin(t * 0.4 + 1);
        // sets
        for (let j = 0; j < hooks.length; j++) { const hk = hooks[j]; if (!hk[0].visible || !hk[1].update) continue; hk[1].update(dt, t, u, rig.position, state); }
      }
    };
  }
};

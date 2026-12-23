// LookInsideVR world: "Inside a Guinea Pig Home". Contract: /WORLD-API.md (module-only world, engine v3).
// Shrink to guinea pig size and spend an afternoon with Fluffles, the family's real guinea pig: his kitchen playpen,
// his carrier hidey, the hay pile and the veggie bar, a dream habitat upgrade, then a tunnel "pathway outside" for an
// imagination trip to his wild cousins (Cavia aperea) in the grass runways of a South American grassland, a hawk
// overhead, dusk grazing, and home again. Every model, texture and shader is generated here in code.
// Scale: 1 m in the world = 4 cm in real life. Facts and sources: FACTS-SOURCES.md.
import * as THREE from 'three';
import { EYE, routePoints, routeU, TUNNEL1, TUNNEL2, SWAP, CLEARTUBE, HAB, ROUTE, TUBE_R } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { rng, furTextures, blobTex, ss, lerp } from './tex.js';
import { cavyKit } from './cavy.js';
import { buildHome, hayMaterial } from './sets/home.js';
import { buildHabitat } from './sets/habitat.js';
import { buildTunnels } from './sets/tunnels.js';
import { buildWild, CLEAR } from './sets/wild.js';

let SHARED = null;

export default {
  id: 'guineapig', name: 'Inside a Guinea Pig Home', short: 'Guinea Pig Home', page: '/inside-a-guinea-pig-home/',
  blurb: 'Shrink to guinea pig size and spend an afternoon with Fluffles: his playpen hidey, a mountain of timothy hay, a dream habitat, and a tunnel to visit his wild cousins in the tall grass.',
  introTitle: 'You are the size of a guinea pig',
  introBody: 'Fluffles is a real guinea pig, and this is his real home, recreated in 3D. Kitchen cabinets tower like buildings and hay strands are as long as you. Later, a tunnel takes you on an imagination trip to his wild cousins in South America. Calm, slow and family friendly.',
  introFun: "Wheek! I'm Fluffles. Follow me. I know where all the snacks are.",
  guide: { name: 'Fluffles', shape: 'drop', color: 0x1a1a1e },
  audio: { whoosh: 300, drone: 60, heartbeat: false, sparkle: 'none' },
  uiAccent: '#c2477a',
  gradient: [[0, '#ece3c8'], [0.25, '#e9b3b9'], [0.45, '#a9c7ea'], [0.55, '#b5a462'], [0.85, '#d98a5a'], [1, '#ece3c8']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From the kitchen to the wild grass and home again. Fluffles says thanks for visiting!',
  events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#fff4e6', '#b08a64'], lamp: '#ffe0b8', rim: '#c2477a', membrane: '#2a2020', accent: '#e8a7b6',
  stops: STOPS,
  path: routePoints, tubeRadius: 3, chamberRadius: 14,
  fog: '#e8dcc8', fogDensity: 0.004,
  particles: [],
  ownsScene: true,
  exposure: 1.0,
  far: 1500,
  scale: 3.2, boom: [9.5, 2.6],
  missions: MISSIONS, badge: BADGE,
  build, avatar
};

/* ============================================================================================ */
async function build(ctx) {
  const T0 = performance.now(), TT = [];
  const { scene, rig, renderer, frameAt, mkF, wrap, arcDist, L, stops, ENV, camera } = ctx;
  const prog = p => { TT.push(p + ':' + (performance.now() - T0).toFixed(0)); try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } };
  const tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } };
  const R = rng(4242), uTime = ENV.uTime;

  /* ---------- the route, sampled: distance to the path in plan, nearest point, chunks for the grass ---------- */
  const NS = 3000, PX = new Float32Array(NS), PY = new Float32Array(NS), PZ = new Float32Array(NS), SX = new Float32Array(NS), SZ = new Float32Array(NS), f = mkF();
  for (let i = 0; i < NS; i++) { frameAt(i / NS, f); PX[i] = f.pos.x; PY[i] = f.pos.y; PZ[i] = f.pos.z; const l = Math.hypot(f.T.x, f.T.z) || 1; SX[i] = -f.T.z / l; SZ[i] = f.T.x / l; }
  const GC = 8, grid = new Map(), gkey = (gx, gz) => gx * 4096 + gz;
  for (let i = 0; i < NS; i++) { const k = gkey(Math.floor(PX[i] / GC), Math.floor(PZ[i] / GC)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  let nearI = 0;
  const pathD = (x, z) => { const gx = Math.floor(x / GC), gz = Math.floor(z / GC); let best = 1e12, bi = -1;
    for (let r = 1; r <= 6 && bi < 0; r += 2) { for (let ox = -r; ox <= r; ox++) for (let oz = -r; oz <= r; oz++) { const c = grid.get(gkey(gx + ox, gz + oz)); if (!c) continue; for (let q = 0; q < c.length; q++) { const i = c[q], dx = PX[i] - x, dz = PZ[i] - z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } } } }
    if (bi < 0) { nearI = 0; return 60; } nearI = bi; return Math.sqrt(best); };
  // where the two sets swap (the middle of each tunnel's dog-leg) and the tunnel spans
  const uT1a = routeU(TUNNEL1[0]), uSw1 = routeU(SWAP[0]), uT1b = routeU(TUNNEL1[1]);
  const uT2a = routeU(TUNNEL2[0]), uSw2 = routeU(SWAP[1]), uT2b = routeU(TUNNEL2[1]);
  const uCt0 = routeU(CLEARTUBE[0]), uCt1 = routeU(CLEARTUBE[1]), LOFT_Y = HAB.loftY;
  const isOut = u => { const w = wrap(u); return w > uSw1 && w < uSw2; };
  const iOut0 = Math.ceil(uSw1 * NS), iOut1 = Math.floor(uSw2 * NS), iOpen0 = Math.ceil(uT1b * NS) + 8, iOpen1 = Math.floor(uT2a * NS) - 8, iT1a = Math.floor(uT1a * NS) - 4, iT1b = Math.ceil(uT1b * NS) + 2, iT2a = Math.floor(uT2a * NS) - 2, iT2b = Math.ceil(uT2b * NS) + 4, CHUNK_M = 22, NCH = Math.max(1, Math.ceil((uSw2 - uSw1) * L / CHUNK_M));
  const pathInfo = {
    chunks: NCH,
    chunkOf(x, z) { pathD(x, z); const i = nearI; if (i < iOut0 || i > iOut1) { return x < -50 ? (i < iOut0 ? 0 : NCH - 1) : -1; } return Math.min(NCH - 1, Math.floor((i - iOut0) / (iOut1 - iOut0) * NCH)); },
    toward(x, z) { pathD(x, z); const i = nearI, dx = PX[i] - x, dz = PZ[i] - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; },
    randomOut(Rn) { const i = iOpen0 + ((Rn() * (iOpen1 - iOpen0)) | 0); return { x: PX[i], z: PZ[i], sx: SX[i], sz: SZ[i] }; },
    // true when (x, z) is on or right beside one of the tunnels (nothing may stand there or lean into them)
    nearTube(x, z, m) { const d = pathD(x, z), i = nearI; return d < TUBE_R + m && ((i >= iT1a && i <= iT1b) || (i >= iT2a && i <= iT2b)); }
  };
  // the tops of the outdoor stretches of both tunnels (x < -47), for the grass that grows over them
  pathInfo.tubeTops = [[iT1a, iT1b], [iT2a, iT2b]].map(([a, b]) => { const out = []; for (let i = a; i <= b; i++) if (PX[i] < -47 && PX[i] > -61) out.push([PX[i], PY[i] - EYE + TUBE_R - 0.15, PZ[i], SX[i], SZ[i]]); return out; });
  const chunkU = k => uSw1 + (k + 0.5) / NCH * (uSw2 - uSw1);
  prog(0.05); await tick();

  /* ---------- environment maps: the warm kitchen and the golden grassland ---------- */
  function envScene(top, mid, bottom, blobs) {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 24, 12), c = [], p = g.attributes.position, T = new THREE.Color(top), M = new THREE.Color(mid), B = new THREE.Color(bottom), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; if (y > 0) k.copy(M).lerp(T, y); else k.copy(M).lerp(B, -y); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const b of blobs) { const m = new THREE.Mesh(new THREE.SphereGeometry(b.r, 12, 8), new THREE.MeshBasicMaterial({ color: b.c })); m.position.copy(b.p); s.add(m); }
    return s;
  }
  const SUN0 = new THREE.Vector3(-0.72, 0.56, -0.38).normalize(), SUN1 = new THREE.Vector3(-0.86, 0.13, -0.5).normalize(), KEYIN = new THREE.Vector3(0.45, 1, 0.35).normalize();
  const envIn = ctx.pmrem.fromScene(envScene(0xfff6e8, 0xe8d8bc, 0x9a7a58, [{ p: new THREE.Vector3(10, 45, -6), r: 9, c: new THREE.Color(3, 2.8, 2.4) }, { p: new THREE.Vector3(48, 18, -10), r: 12, c: new THREE.Color(2.2, 2.2, 2.1) }, { p: new THREE.Vector3(0, 10, -48), r: 18, c: 0xece3c8 }]), 0.04).texture;
  const envOut = ctx.pmrem.fromScene(envScene(0x86aee0, 0xf0dcb2, 0x5e5030, [{ p: SUN0.clone().multiplyScalar(40), r: 4, c: new THREE.Color(4, 3.5, 2.6) }]), 0.04).texture;
  scene.environment = envIn;
  prog(0.1); await tick();

  /* ---------- lights: one key (ceiling/window light indoors, the sun outdoors), sky fill, a soft lantern in the tunnels ---------- */
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.copy(KEYIN).multiplyScalar(100); scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0xb08a64, 1.0); scene.add(hemi);
  const lantern = new THREE.PointLight(0xffd9a8, 0, 26, 1.4); lantern.position.set(0, 1.2, -2.5); rig.add(lantern);
  const sunU = { dir: { value: SUN0.clone() }, i: { value: 1 } };

  const mats = { hay: hayMaterial(envIn), sunU, blob: blobTex() };
  const home = buildHome(ctx, { R, envMap: envIn, pathD, mats }); scene.add(home.group);
  prog(0.35); await tick();
  const hab = buildHabitat(ctx, { R, envMap: envIn, pathD, uTime, mats }); scene.add(hab.group);
  prog(0.45); await tick();
  const SKY = { uSun: { value: SUN0.clone() }, uTop: { value: new THREE.Color(0x6f9fd8) }, uHor: { value: new THREE.Color(0xf0dcb4) }, uLow: { value: new THREE.Color(0xc8b48a) }, uGlowC: { value: new THREE.Color(1.0, 0.8, 0.5) }, uGlow: { value: 1 } };
  const wildMats = { hay: hayMaterial(envOut), sunU, hawk: { value: new THREE.Vector4(0, 0, 1, 0) }, hawkK: { value: 0 } };
  const wild = buildWild(ctx, { R, envMap: envOut, pathD, pathInfo, uTime, mats: wildMats, SKY }); scene.add(wild.group);
  prog(0.7); await tick();
  const tun = buildTunnels(ctx, { R, envMap: envIn, soil: wild.soil });
  prog(0.78); await tick();

  /* ---------- guinea pigs ---------- */
  const fur = furTextures();
  const kit = cavyKit({ envMap: envIn, fur, R }), kitOut = cavyKit({ envMap: envOut, fur, R, seg: 60 });
  const fluffles = kit.make(false, { scale: 1, seed: 1, hero: true }); scene.add(fluffles.obj);
  const blob = blobTex();
  const shMat = new THREE.MeshBasicMaterial({ map: blob, color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const fShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shMat); fShadow.scale.set(3.6, 1, 6.8); scene.add(fShadow);
  // wild cavies: the family on the lawn (stop 7), three at the lookout (stop 8), three grazing at dusk (stop 9), and the guide
  const groups = [];
  const mkGroup = (cx, cz, r, list, u) => { const gr = { cx, cz, r, u, list: [], obj: new THREE.Group(), escape: [] }; scene.add(gr.obj);
    list.forEach(([sc, role, find], i) => { const c = kitOut.make(true, { scale: sc, seed: 7 + groups.length * 5 + i }); gr.obj.add(c.obj);
      const a = R() * 6.28, rr = r * 0.5 * Math.sqrt(R()); let x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; if (pathD(x, z) < 2.6) { x = cx; z = cz; }
      c.home = { x, z }; c.role = role; c.find = find; c.tx = x; c.tz = z; c.mode = 'graze'; c.timer = 1 + R() * 4; c.speed = 0; c.yaw = R() * 6.28; c.base.set(x, wild.hAt(x, z), z); c.mom = null; gr.list.push(c); });
    gr.list.forEach(c => { if (c.role === 'pup') c.mom = gr.list.find(o => o.role === 'female') || null; });
    groups.push(gr); return gr; };
  const fam = mkGroup(CLEAR[0].x, CLEAR[0].z, CLEAR[0].r, [[1.02, 'male', 'cavyM'], [0.95, 'female', 'cavyF'], [0.92, 'female', null], [0.52, 'pup', 'cavyP'], [0.48, 'pup', null]], 0);
  const look = mkGroup(CLEAR[1].x - 2, CLEAR[1].z - 3, 8, [[1.0, 'male', 'cavyL'], [0.94, 'female', null], [0.55, 'pup', null]], 0);
  const dusk = mkGroup(-74.5, -48.5, 6, [[0.97, 'female', 'cavyD'], [0.93, 'female', null], [0.55, 'pup', null]], 0);
  // dusk grazers sit on the runway edges (there is no clearing there): keep them just off the path, in the short edge tufts
  dusk.list.forEach((c, i) => { const s = pathInfo; void s; const k = (Math.floor(stops[8].u * NS) + (i - 1) * 9 + NS) % NS, sd = i % 2 ? 1 : -1;
    c.home.x = PX[k] + SX[k] * sd * 2.9; c.home.z = PZ[k] + SZ[k] * sd * 2.9; c.tx = c.home.x; c.tz = c.home.z; c.base.set(c.home.x, wild.hAt(c.home.x, c.home.z), c.home.z); c.edge = true; });
  dusk.r = 1.2;
  [fam, look, dusk].forEach(gr => { const k = Math.floor(gr.list.reduce((a, c) => a, 0)); void k; pathD(gr.cx, gr.cz); gr.u = nearI / NS; });
  const guideW = kitOut.make(true, { scale: 0.96, seed: 3, hero: true }); scene.add(guideW.obj);
  const wShadow = new THREE.Mesh(fShadow.geometry, shMat); scene.add(wShadow);
  // one instanced draw for the soft contact shadows under all wild cavies
  const allWild = groups.flatMap(g => g.list), blobIM = new THREE.InstancedMesh(fShadow.geometry, shMat, allWild.length); blobIM.frustumCulled = false; scene.add(blobIM);
  prog(0.85); await tick();

  /* ---------- indoor air: warm dust motes drifting in the light (one Points draw that follows the rider) ---------- */
  const moteM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uC: { value: new THREE.Vector3() }, uScale: { value: 600 }, uAmt: { value: 1 }, uKey: { value: KEYIN } },
    vertexShader: `attribute float aSeed; uniform float uTime, uScale, uAmt; uniform vec3 uC, uKey; varying float vA;
      void main(){ vec3 p = position + vec3(sin(uTime * 0.07 + aSeed) * 2.0, sin(uTime * 0.05 + aSeed * 1.3) * 1.5 + uTime * 0.05, cos(uTime * 0.06 + aSeed * 0.7) * 2.0);
        p.xz = mod(p.xz - uC.xz + 20.0, 40.0) - 20.0 + uC.xz; p.y = mod(p.y, 16.0) + 0.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
        vec3 vd = normalize(p - cameraPosition); float bl = 0.4 + 1.2 * pow(max(dot(vd, -uKey), 0.0), 3.0);
        vA = uAmt * bl * smoothstep(1.0, 3.0, d) * (1.0 - smoothstep(14.0, 22.0, d)) * (0.7 + 0.3 * sin(uTime * 0.4 + aSeed * 3.0));
        gl_PointSize = clamp(uScale * 0.05 / d, 2.0, 7.0); }`,
    fragmentShader: `varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)); gl_FragColor = vec4(vec3(1.0, 0.92, 0.78) * a * vA * 0.5, 1.0); }` });
  { const n = 420, pos = new Float32Array(n * 3), sd = new Float32Array(n); for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * 40; pos[i * 3 + 1] = R() * 16; pos[i * 3 + 2] = (R() - 0.5) * 40; sd[i] = R() * 100; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1)); var motes = new THREE.Points(g, moteM); motes.frustumCulled = false; home.group.add(motes); }

  /* ---------- things to find by looking ---------- */
  const anchor = (x, y, z, parent) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); o.updateMatrixWorld(true); return o; };
  if (ctx.game && ctx.game.target) {
    const T = [];
    for (const [k, x, y, z, r] of home.finds) { const key2 = k === 'snuffle' ? null : k; if (key2 && FINDS[key2]) T.push([key2, anchor(x, y, z, home.group), r, 30]); }
    T.push(['carrier', anchor(home.carrier.x, 5.5, home.carrier.z, home.group), 4.5, 34]);
    T.push(['handle', anchor(home.anchors.handle.x, home.anchors.handle.y, home.anchors.handle.z, home.group), 2.2, 60]);
    for (const [k, x, y, z, r] of hab.finds) if (FINDS[k]) T.push([k, anchor(x, y, z, hab.group), r, 34]);
    for (const c of allWild) if (c.find && FINDS[c.find]) T.push([c.find, c.obj, 2.4 * c.scale + 0.8, 40]);
    for (const [k, obj, r, range] of T) { const fi = FINDS[k]; try { ctx.game.target(obj, { tag: fi.tag, label: fi.label, fact: fi.fact, radius: r, range }); } catch (e) { /* older engine */ } }
  }

  /* ---------- culling (engine toggles every 0.3 s; generous margins, swaps only inside the tunnel dog-legs) ---------- */
  const C = [];
  C.push({ obj: home.group, test: u => !isOut(u) }, { obj: hab.group, test: u => !isOut(u) }, { obj: wild.group, test: isOut });
  tun.groups.forEach((g, i) => { const a = i ? uT2a : uT1a, b = i ? uT2b : uT1b; C.push({ obj: g, test: u => { const w = wrap(u); return (w > a - 70 / L && w < b + 70 / L); } }); });
  wild.chunks.forEach(ch => { const cu = chunkU(ch.k); C.push({ obj: ch.obj, test: u => isOut(u) && arcDist(u, cu) < 120 }); });
  groups.forEach(gr => C.push({ obj: gr.obj, test: u => isOut(u) && arcDist(u, gr.u) < 110 }));
  const hayOff = u => { const x = wrap(u); return x > uT1a + 8 / L && x < uT2b - 10 / L; };
  for (const o of home.hay) C.push({ obj: o, test: u => !hayOff(u) });
  C.push({ obj: fluffles.obj, test: u => !isOut(u) }, { obj: fShadow, test: u => !isOut(u) }, { obj: guideW.obj, test: isOut }, { obj: wShadow, test: isOut }, { obj: blobIM, test: isOut });
  C.forEach(c => { c.obj.visible = c.test(0); });

  /* ---------- quality: scale the soft effects, never geometry ---------- */
  let qual = 1; const setQ = q => { qual = Math.max(0.3, Math.min(1, q)); }; if (ctx.onQuality) ctx.onQuality(setQ); setQ(ctx.quality ?? 1);

  /* ---------- per-frame state (all preallocated) ---------- */
  const F = mkF(), FG = mkF(), camW = new THREE.Vector3(), tmpC = new THREE.Color(), tmpC2 = new THREE.Color(), kd = new THREE.Vector3();
  const FOG_IN = new THREE.Color('#e8dcc8'), FOG_TUN = new THREE.Color('#2a2438'), FOG_DAY = new THREE.Color('#ead8b4'), FOG_DUSK = new THREE.Color('#d9a27c');
  const KEY_IN = new THREE.Color(0xfff0dc), KEY_DAY = new THREE.Color(0xffe2b0), KEY_DUSK = new THREE.Color(0xff9a5a);
  const HS_IN = new THREE.Color(0xfff4e6), HG_IN = new THREE.Color(0xb08a64), HS_DAY = new THREE.Color(0xbcd4ff), HG_DAY = new THREE.Color(0x7a6a46), HS_DUSK = new THREE.Color(0x9a8ab8), HG_DUSK = new THREE.Color(0x4a3a2a);
  const SKYT_DAY = new THREE.Color(0x6f9fd8), SKYH_DAY = new THREE.Color(0xead8b4), SKYT_DUSK = new THREE.Color(0x5a5f9a), SKYH_DUSK = new THREE.Color(0xd9a27c), GLOW_DAY = new THREE.Color(1.0, 0.8, 0.5), GLOW_DUSK = new THREE.Color(1.0, 0.55, 0.3);
  const uS7 = stops[7].u, uS8 = stops[8].u, uS6 = stops[6].u;
  const inTunnel = u => { const w = wrap(u), m = 5 / L; return Math.max(ss(uT1a - m, uT1a + m, w) * (1 - ss(uT1b - m, uT1b + m, w)), ss(uT2a - m, uT2a + m, w) * (1 - ss(uT2b - m, uT2b + m, w))); };
  let envMode = 0, lastLook = -1;
  if (!(scene.background && scene.background.isColor)) scene.background = new THREE.Color(FOG_IN);
  // Fluffles: walks ahead of the rider; waits at the tunnel mouth when the rider goes outside, and is waiting at home when the rider comes back
  const g = { x: 0, z: 0, y: 0, yaw: 0, init: false, popT: 2, lastStop: -1 }, gT = new THREE.Vector3();
  const CAR = home.carrier, carDoor = new THREE.Vector3(-0.5, 0.32, -21.6), carIn = new THREE.Vector3(CAR.x + CAR.l / 2 - 2.6, 0.4, CAR.z);
  const haySpot = new THREE.Vector3(-10.6, 0.06, -24.6);
  const dishSpot = new THREE.Vector3(home.anchors.dish.x + 2.9, 0.32, home.anchors.dish.z + 0.4);
  function stopIndexNear(u, m) { let bi = -1, bd = m; for (let i = 0; i < stops.length; i++) { const d = arcDist(u, stops[i].u); if (d < bd) { bd = d; bi = i; } } return bi; }
  function angTo(a, b, k) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; }
  function placeFluffles(dt, t, u, state) {
    const w = wrap(u), ahead = state === 'intro' ? 7 : 6;
    let ug = w + ahead / L;
    if (w < uT1a + 2 / L) ug = Math.min(ug, uT1a - 2.5 / L);           // waits at the tunnel mouth
    else if (w < uT2b - 6 / L) ug = uT2b + 5 / L;                        // (rider away) waiting at home
    else ug = Math.max(ug, uT2b + 5 / L);
    frameAt(ug, FG); gT.set(FG.pos.x, FG.pos.y - EYE, FG.pos.z);
    // stop-specific spots: the carrier door, munching hay, the dish, into the hidey for a cuddle
    const si = state === 'stop' || state === 'intro' ? stopIndexNear(u, 14) : -1;
    let face = state === 'stop' || state === 'intro' ? 1 : 0, wantChew = 0, wantDip = 0;
    if (si === 1) gT.copy(carDoor); else if (si === 2) gT.copy(haySpot); else if (si === 3) gT.copy(dishSpot); else if (si === 9) gT.copy(carIn);
    if (si === 2) { wantChew = 1; wantDip = 0.45; }
    if (si === 3) { wantChew = 1; wantDip = 0.35; }
    // dream habitat stop: he ducks into the cardboard castle and pops out of its arched door, again and again
    let castlePhase = -1;
    if (si === 4 && hab.anchors.castleDoor) { if (g.lastStop !== 4) g.castle0 = t; castlePhase = (t - g.castle0) % 7; gT.copy(castlePhase > 4.8 ? hab.anchors.castleIn : hab.anchors.castleDoor); }   // out first, then ducks inside and pops back out
    // the clear tunnel: he runs alongside it, outside, a little ahead of the rider
    else if (si < 0 && w > uCt0 - 8 / L && w < uCt1 + 1 / L) { frameAt(w + 3.5 / L, FG); gT.set(FG.pos.x + 4.1, FG.pos.y - EYE, FG.pos.z); }
    if (!g.init) { g.x = gT.x; g.y = gT.y; g.z = gT.z; g.init = true; }
    const dx = gT.x - g.x, dz = gT.z - g.z, dist = Math.hypot(dx, dz), sp = Math.min(dist * 1.6, 4.5);
    // big jumps only happen while he is out of sight (rider in a tunnel or outside)
    if (dist > 25) { g.x = gT.x; g.z = gT.z; g.y = gT.y; }
    else if (dist > 0.02) { g.x += dx / dist * sp * dt; g.z += dz / dist * sp * dt; }
    g.y += (gT.y - g.y) * Math.min(1, dt * 4);
    const walkYaw = dist > 0.3 ? Math.atan2(dx, dz) : Math.atan2(FG.T.x, FG.T.z);
    camera.getWorldPosition(camW); const faceYaw = Math.atan2(camW.x - g.x, camW.z - g.z);
    const wantYaw = si === 9 && dist < 1.5 ? Math.PI / 2 : si === 2 && dist < 1.5 ? Math.atan2(home.bin.x - g.x, home.bin.z - g.z) : si === 3 && dist < 1.5 ? Math.atan2(home.anchors.dish.x - g.x, home.anchors.dish.z - g.z) : (face && dist < 1.5 ? faceYaw : walkYaw);
    g.yaw = angTo(g.yaw, wantYaw, Math.min(1, dt * 2.2));
    fluffles.base.set(g.x, g.y, g.z); fluffles.yaw = g.yaw; fluffles.wantDip = wantDip; fluffles.chewOn = wantChew; fluffles.headUp = face && !wantDip ? 1 : 0;
    // popcorning: at the habitat stop every few seconds, and once when the rider comes home
    // popcorning: hello at the carrier, out of the castle door, on the hay loft, and once when the rider comes home through
    // the tunnel (early, so he has settled on the carrier floor by the time the rider reaches the cuddle stop)
    const noPop = !!window.__gpNoPop;
    if (si !== g.lastStop) { g.lastStop = si; if (si === 1 && !noPop) fluffles.popcorn(1.3); g.popT = 2.5; }
    if (castlePhase >= 0) { const pp = g.castleT ?? -1; if (pp < 1.6 && castlePhase >= 1.6 && !noPop) fluffles.popcorn(1.6); g.castleT = castlePhase; }
    if (si < 0 && g.y > LOFT_Y - 0.6 && !noPop) { g.popT -= dt; if (g.popT < 0) { fluffles.popcorn(1.5); g.popT = 3.5 + Math.random() * 2; } }
    if (w > uT2b - 3 / L && w < uT2b + 1 / L) { if (!g.homePop && !noPop) { fluffles.popcorn(1.3); g.homePop = true; } } else if (w < uT2a) g.homePop = false;
    fluffles.update(dt, dist > 0.05 ? sp : 0);
    fShadow.position.set(g.x, g.y + 0.04, g.z); fShadow.rotation.y = g.yaw; const lift = fluffles.obj.position.y - g.y; fShadow.material.opacity = 0.42;
    fShadow.scale.set(3.6 - lift * 0.3, 1, 6.8 - lift * 0.5);
  }
  // the wild guide: waits outside tunnel 1, leads along the runways, stops beside the mouth of tunnel 2
  const wg = { x: 0, z: 0, yaw: 0, init: false };
  function placeWildGuide(dt, t, u, state) {
    const w = wrap(u); let ug = Math.min(Math.max(w + 7 / L, uT1b + 4 / L), uT2a - 3.5 / L);
    frameAt(ug, FG); let tx = FG.pos.x, tz = FG.pos.z;
    if (ug >= uT2a - 3.6 / L) { tx += FG.T.z * 3.2; tz -= FG.T.x * 3.2; }   // step aside at the mouth
    if (!wg.init) { wg.x = tx; wg.z = tz; wg.init = true; }
    const dx = tx - wg.x, dz = tz - wg.z, dist = Math.hypot(dx, dz), sp = Math.min(dist * 1.6, 5);
    if (dist > 40) { wg.x = tx; wg.z = tz; } else if (dist > 0.02) { wg.x += dx / dist * sp * dt; wg.z += dz / dist * sp * dt; }
    camera.getWorldPosition(camW);
    const face = (state === 'stop' && dist < 1.5) ? Math.atan2(camW.x - wg.x, camW.z - wg.z) : (dist > 0.3 ? Math.atan2(dx, dz) : Math.atan2(FG.T.x, FG.T.z));
    wg.yaw = angTo(wg.yaw, face, Math.min(1, dt * 2.2));
    guideW.base.set(wg.x, wild.hAt(wg.x, wg.z), wg.z); guideW.yaw = wg.yaw; guideW.headUp = state === 'stop' ? 1 : 0;
    guideW.wantDip = 0; guideW.update(dt, dist > 0.05 ? sp : 0);
    wShadow.position.set(wg.x, wild.hAt(wg.x, wg.z) + 0.05, wg.z); wShadow.rotation.y = wg.yaw; wShadow.scale.set(3.4, 1, 6.4);
  }
  // wild cavy behavior: graze, wander a few steps, look up; freeze and scatter when the hawk's shadow passes the lookout
  const ev = { on: false, t: 0, done: false };
  const C7 = new THREE.Vector3(CLEAR[1].x, 0, CLEAR[1].z), HD = new THREE.Vector3(-0.55, 0, -0.83).normalize();
  function cavyLife(gr, dt) {
    for (let i = 0; i < gr.list.length; i++) { const c = gr.list[i];
      if (gr === look && ev.on) { const et = ev.t;
        if (et > 5 && et < 11) { c.frozen = 1; c.chewOn = false; c.speed = 0; }
        else if (et >= 11) { c.frozen = 0; if (c.mode !== 'flee' && c.mode !== 'hidden') { c.mode = 'flee'; const a = Math.atan2(c.base.z - gr.cz, c.base.x - gr.cx) + (i - 1) * 0.5; c.tx = gr.cx + Math.cos(a) * (gr.r + 9); c.tz = gr.cz + Math.sin(a) * (gr.r + 9); if (pathD(c.tx, c.tz) < 3) { c.tx += Math.cos(a) * 6; c.tz += Math.sin(a) * 6; } } } }
      if (c.frozen) { c.update(dt, 0); continue; }
      c.timer -= dt;
      if (c.mode === 'graze' && c.timer < 0) { if (Math.random() < 0.25) { c.mode = 'look'; c.timer = 1.5 + Math.random() * 2; } else { c.mode = 'walk'; let tries = 0;
          do { const a = Math.random() * 6.28, r = gr.r * 0.55 * Math.sqrt(Math.random()); c.tx = (c.mom ? c.mom.base.x : c.home.x) + Math.cos(a) * (c.mom ? 3.5 : r); c.tz = (c.mom ? c.mom.base.z : c.home.z) + Math.sin(a) * (c.mom ? 3.5 : r); } while (pathD(c.tx, c.tz) < 3.2 && ++tries < 8);
          if (gr.r < 2) { c.tx = c.home.x + (Math.random() - 0.5) * 1.4; c.tz = c.home.z + (Math.random() - 0.5) * 1.4; }
          c.timer = 8; } }
      else if (c.mode === 'look' && c.timer < 0) { c.mode = 'graze'; c.timer = 3 + Math.random() * 5; }
      let sp = 0;
      if (c.mode === 'walk' || c.mode === 'flee') { const dx = c.tx - c.base.x, dz = c.tz - c.base.z, d = Math.hypot(dx, dz), v = c.mode === 'flee' ? 4.2 : 0.9;
        if (d < 0.3 || c.timer < 0) { if (c.mode === 'flee') c.mode = 'hidden'; else { c.mode = 'graze'; c.timer = 3 + Math.random() * 5; } }
        else { sp = Math.min(v, d * 2); c.base.x += dx / d * sp * dt; c.base.z += dz / d * sp * dt; c.yaw = angTo(c.yaw, Math.atan2(dx, dz), Math.min(1, dt * 5)); } }
      c.base.y = wild.hAt(c.base.x, c.base.z);
      c.wantDip = c.mode === 'graze' ? 0.55 : 0; c.chewOn = c.mode === 'graze'; c.headUp = c.mode === 'look' ? 1 : 0;
      c.update(dt, sp);
    }
  }
  function resetGroup(gr) { for (const c of gr.list) { c.base.set(c.home.x, wild.hAt(c.home.x, c.home.z), c.home.z); c.mode = 'graze'; c.frozen = 0; c.timer = 1 + Math.random() * 3; } }
  const hawk = wild.hawk, hSh = wild.hawkShadow; hawk.material.transparent = true; hawk.material.opacity = 0; hawk.visible = false; hSh.visible = false;
  const hS = new THREE.Vector3(), sunNow = new THREE.Vector3();
  function hawkEvent(dt, u) {
    camera.getWorldPosition(camW); const dC = Math.hypot(camW.x - C7.x, camW.z - C7.z);
    if (!ev.on && !ev.done && isOut(u) && dC < 42) { ev.on = true; ev.t = 0; }
    if (ev.done && (!isOut(u) || dC > 140)) { ev.done = false; resetGroup(look); }
    if (!ev.on) { hawk.visible = false; hSh.visible = false; wildMats.hawkK.value = 0; return; }
    ev.t += dt; const et = ev.t;
    // the shadow glides across the clearing center at et = 9 s at 6 m/s (slow and soft: no flash); the hawk is up the sun line from it
    hS.copy(C7).addScaledVector(HD, (et - 9) * 6); hS.y = wild.hAt(hS.x, hS.z) + 0.06;
    sunNow.copy(sunU.dir.value); const up = 260 / Math.max(0.2, sunNow.y);
    hawk.visible = true; hawk.position.copy(hS).addScaledVector(sunNow, up); hawk.rotation.set(0.0, Math.atan2(HD.x, HD.z) + Math.PI, Math.sin(et * 0.5) * 0.12);
    hawk.material.opacity = ss(0, 3, et) * (1 - ss(19, 23, et));
    hSh.visible = false; hSh.position.copy(hS);   // the shadow itself is drawn by the grass and ground shaders (uHawk), so it falls on the blades too
    hSh.rotation.set(0, Math.atan2(HD.x, HD.z) + Math.PI, 0); hSh.scale.setScalar(0.85);
    hSh.material.opacity = 0.3 * (1 - ss(28, 60, Math.abs((et - 9) * 6)));
    { const a = Math.atan2(HD.x, HD.z) + Math.PI; wildMats.hawk.value.set(hS.x, hS.z, Math.cos(a), Math.sin(a)); wildMats.hawkK.value = hSh.material.opacity * 1.5; }
    if (et > 26) { ev.on = false; ev.done = true; hawk.visible = false; hSh.visible = false; wildMats.hawkK.value = 0; }
  }
  const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), _bp = new THREE.Vector3(), UPY = new THREE.Vector3(0, 1, 0);

  /* ---------- per frame ---------- */
  function update(dt, t, u, riderVel, state) {
    dt = Math.min(dt, 0.1);
    frameAt(u, F); const w = wrap(u), out = isOut(u), tn = inTunnel(u);
    // swap environment maps inside the tunnel dog-legs (never seen happening)
    const want = out ? 1 : 0; if (want !== envMode) { envMode = want; scene.environment = want ? envOut : envIn; }
    // light, fog and sky follow where the rider is: kitchen -> tunnel -> golden grassland -> dusk -> tunnel -> kitchen.
    // o = how far "outside" the light is; it changes smoothly along each tunnel, so the swap in the dog-leg shows no step.
    const o = w < uT1a ? 0 : w < uT1b ? ss(uT1a, uT1b, w) : w < uT2a ? 1 : w < uT2b ? 1 - ss(uT2a, uT2b, w) : 0;
    const dz = ss(uS6 + 0.3 * (uS7 - uS6), uS8, Math.min(w, uT2a)) * (w > uT1a ? 1 : 0);
    tmpC.copy(FOG_DAY).lerp(FOG_DUSK, dz); tmpC2.copy(FOG_IN); tmpC2.lerp(tmpC, o); tmpC.copy(tmpC2);
    key.color.copy(KEY_DAY).lerp(KEY_DUSK, dz); key.color.lerp(KEY_IN, 1 - o) ;
    sunU.dir.value.copy(SUN0).lerp(SUN1, dz).normalize(); sunU.i.value = (1 - tn) * lerp(1, 1.25, dz);
    kd.copy(KEYIN).lerp(sunU.dir.value, o).normalize(); key.position.copy(kd).multiplyScalar(100);
    key.intensity = lerp(2.4, lerp(3.3, 2.2, dz), o) * (1 - 0.8 * tn);
    tmpC2.copy(HS_DAY).lerp(HS_DUSK, dz); hemi.color.copy(HS_IN).lerp(tmpC2, o); tmpC2.copy(HG_DAY).lerp(HG_DUSK, dz); hemi.groundColor.copy(HG_IN).lerp(tmpC2, o);
    hemi.intensity = lerp(1.0, lerp(0.95, 0.6, dz), o) * (1 - 0.6 * tn);
    scene.fog.density = lerp(0.004, lerp(0.0085, 0.011, dz), o);
    if (out) { SKY.uSun.value.copy(sunU.dir.value); SKY.uTop.value.copy(SKYT_DAY).lerp(SKYT_DUSK, dz); SKY.uHor.value.copy(SKYH_DAY).lerp(SKYH_DUSK, dz); SKY.uLow.value.copy(SKY.uHor.value).multiplyScalar(0.85); SKY.uGlowC.value.copy(GLOW_DAY).lerp(GLOW_DUSK, dz); wild.sky.position.copy(F.pos); }
    tmpC.lerp(FOG_TUN, tn * 0.85);
    scene.fog.color.copy(tmpC); if (scene.background && scene.background.isColor) scene.background.copy(tmpC); ENV.uFog.value.copy(tmpC); ENV.uFogD.value = scene.fog.density;
    lantern.intensity = 7 * tn;
    renderer.toneMappingExposure = 1.0 + 0.15 * tn;
    // air
    camera.getWorldPosition(camW);
    moteM.uniforms.uC.value.copy(camW); moteM.uniforms.uAmt.value = qual * (1 - tn);
    if (wild.air) { wild.air.uniforms.uC.value.copy(camW); wild.air.uniforms.uAmt.value = qual * (1 - tn) * (out ? 1 : 0); }
    try { const ps = ctx.pointScale; if (ps) { moteM.uniforms.uScale.value = ps; if (wild.air) wild.air.uniforms.uScale.value = ps; } } catch (e) { /* not provided */ }
    for (const f2 of hab.updaters) f2(dt, t);
    hab.riderU.value.copy(camW); try { const ps2 = ctx.pointScale; if (ps2 && hab.glow) hab.glow.material.uniforms.uScale.value = ps2; } catch (e) { /* not provided */ }
    // animals
    if (!out) placeFluffles(dt, t, u, state); else { fluffles.update(dt, 0); }
    if (out) {
      placeWildGuide(dt, t, u, state); hawkEvent(dt, u);
      let q = 0;
      for (const gr of groups) { if (!gr.obj.visible) { q += gr.list.length; continue; } cavyLife(gr, dt);
        for (const c of gr.list) { _bp.set(c.base.x, c.base.y + 0.05, c.base.z); _bq.setFromAxisAngle(UPY, c.yaw); const s = c.scale * (1 - Math.min(0.3, (c.obj.position.y - c.base.y) * 0.2)); _bs.set(3.4 * s, 1, 6.4 * s); _bm.compose(_bp, _bq, _bs); blobIM.setMatrixAt(q++, _bm); } }
      blobIM.instanceMatrix.needsUpdate = true;
    }
    if (lastLook !== (out ? 1 : 0)) { lastLook = out ? 1 : 0; if (!out) { groups.forEach(resetGroup); ev.on = false; ev.done = false; } }
    SHARED.speed = riderVel; SHARED.pitch = Math.asin(Math.max(-0.6, Math.min(0.6, F.T.y)));
  }

  const ms = performance.now() - T0;
  SHARED = { kit, kitOut, envIn, envOut, speed: 0, pitch: 0, isOut };
  window.__gp = { rig, wild, wildMats, home, hab, TT, buildMs: ms, bladeTris: wild.bladeTris, u: { uT1a, uSw1, uT1b, uT2a, uSw2, uT2b }, fluffles, guideW, groups, ev, scene, camera, renderer, THREE, stops: stops.map(s => s.u) };
  prog(1);
  void ROUTE; void PY;
  return { update, cullables: C };
}

/* ============================================================================================ */
// The rider in "Behind me" view: a golden agouti guinea pig of your own, trotting in step with the ride.
function avatar(ctx) {
  if (!SHARED) return null;
  const g = new THREE.Group(), kitA = SHARED.kitOut, cv = kitA.make(true, { scale: 1, seed: 11 });
  cv.obj.children[0].material.color.setRGB(2.1, 1.75, 1.25);
  const inner = new THREE.Group(); inner.add(cv.obj); g.add(inner);
  // origin = the rider's eyes; the guinea pig's eyes sit about 1.7 m up and 1.9 m in front of its middle; nose to -z
  inner.rotation.y = Math.PI; inner.position.set(0, -1.78, 1.9);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), color: 0, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  sh.scale.set(3.4, 1, 6.4); sh.position.set(0, -EYE + 0.05, 1.9); g.add(sh);
  let pitch = 0;
  return { obj: g, update(dt, t, speed) { cv.update(Math.min(dt, 0.1), Math.abs(speed ?? SHARED.speed ?? 0) * 1.2); cv.base.set(0, 0, 0); cv.yaw = 0; cv.obj.position.set(0, cv.obj.position.y, 0);
    pitch += ((SHARED.pitch || 0) - pitch) * Math.min(1, dt * 2.5); inner.rotation.x = pitch; } };
}

// LookInsideVR v2 — INSIDE A VOLCANO. Contract: /WORLD-API.md. Everything here is original and procedural.
// Sets: magma chamber (lava lake) -> conduit shaft (magma column) -> fumarole gallery (sulfur, steam, blue flames)
// -> crater at night (lava fountain, ash plume, stars) -> lava tube (river, lava stalactites) -> sea-cliff ocean entry
// (basalt columns) -> hot mantle fissure (olivine) -> back to the chamber.
import * as THREE from 'three';
import { buildPath, PATH_TAG, terrainH, craterH, riverDist, RIVERS, sstep, clamp, fbm3, vnoise2, CH, SHAFT, POND, SEA, RF, RR, RC, TERRACE_Y, TUBE_A } from './path.js';
import { obsidianNormal, smokeTex, hazeTex, loadTex } from './tex.js';
import { buildAvatar } from './avatar.js';
import { U, LAVA_TEX, rockMat, ensureRockAttrs, lavaMat, spriteMat, moteMat, fountainMat, dripMat, skyMat, starMat, seaMat, shimmerMat, haloMat, emberMat, ROCK_TEX } from './mats.js';
import { LightField, bakeLight, sweepCave, buildChamber, chamberPoint, buildShaft, buildTerrain, ribbon, boulderGeo, hexColumnGeo, crystalGeo, stalactiteGeo, instanced, heightSampler, seatRocks, basaltRockGeo, lavaTongue, cutNearRide } from './geo.js';
import { QUIZ, MISSIONS, BADGE, T } from './game.js';

const STOPS = [
  { title: 'The magma chamber',
    facts: ['A magma chamber is a large underground zone of molten and partly molten rock.',
      'Magma holds dissolved gases like water vapor, carbon dioxide and sulfur dioxide.',
      'Magma is less dense than the solid rock around it, so it tends to rise.',
      'Scientists watch for rising magma by tracking small earthquakes and the ground swelling upward.'],
    fun: "It's like a shaken soda bottle. Don't open it yet!" },
  { title: 'The conduit',
    facts: ['The conduit is the pipe that carries magma up to the surface.',
      'As magma rises and pressure drops, dissolved gases form bubbles, just like opening a soda.',
      'Runny magma with little gas usually erupts gently. Thick magma full of gas can erupt explosively.'],
    fun: 'Next floor: daylight! Well, moonlight.' },
  { title: 'Fumaroles and sulfur',
    facts: ['A fumarole is a vent that lets volcanic gas and steam escape from the ground.',
      'Sulfur in the gas can freeze out as bright yellow crystals around the vents.',
      'Hydrogen sulfide is a volcanic gas that smells like rotten eggs.',
      'At Kawah Ijen volcano in Indonesia, sulfur gases burn with blue flames that glow at night.',
      'Scientists measure fumarole gases to help tell when a volcano is getting restless.'],
    fun: 'Pee-yew! Rotten eggs. Sorry, that one was the volcano, not me.' },
  { title: 'The eruption',
    facts: ['Once magma reaches the surface, it is called lava.',
      "Basalt lava, like Hawaii's, erupts at about 1,100 to 1,200 °C (around 2,000 to 2,200 °F).",
      'In 1959, a lava fountain at Kīlauea Iki in Hawaii shot about 580 meters (1,900 feet) into the air.',
      'Volcanoes also release gas, ash and steam. Most volcanic gas is water vapor.',
      'Earth has about 1,350 potentially active volcanoes on land, plus many more on the seafloor.'],
    fun: 'Ta-da! Totally worth the wait.', radius: 13 },
  { title: 'Lava flows and lava tubes',
    facts: ['Smooth, ropy lava is called pāhoehoe. Rough, jagged lava is called ʻaʻā. Both names come from the Hawaiian language.',
      'When the top of a lava flow crusts over, lava can keep flowing underneath through a lava tube.',
      'The crust insulates the lava, so it can travel for miles and stay hot.',
      'Dripping lava can harden on a tube ceiling into lava stalactites, sometimes called lavacicles.'],
    fun: "I'm cooling down. Finally, some chill." },
  { title: 'New rock and the rock cycle',
    facts: ['Lava cools into igneous rock. Fast cooling makes fine-grained rock like basalt, or even glassy obsidian.',
      'As thick lava cools and shrinks, it can crack into tall six-sided columns, like these basalt columns.',
      'When lava pours into the sea, it makes huge clouds of steam.',
      "Kīlauea's 2018 eruption added about 875 acres of brand-new land to Hawaii's Big Island."],
    fun: 'Rock today, magma tomorrow. Recycling at its finest.' },
  { title: 'Deep in the mantle',
    facts: ["Earth's mantle is mostly solid rock, but over millions of years it slowly flows, like extremely thick putty.",
      'Mantle rock is rich in olivine, a green mineral.',
      'Where tectonic plates sink back into the mantle, rock can melt again and the rock cycle starts over.',
      'Magma forms where rock partly melts. That can happen when pressure drops, when water is added, or above hot plumes rising from deep inside Earth.',
      'The Hawaiian Islands formed as the Pacific Plate slid over one of these hotspots.'],
    fun: 'The pressure down here is intense. Same, honestly.' }
];

let ENC = null;
function volcanoMap(c, w, h) {
  c.fillStyle = '#0d1330'; c.fillRect(0, 0, w, h * 0.42);
  c.fillStyle = '#1c2a5a'; c.fillRect(0, h * 0.42, w, h * 0.58);
  c.fillStyle = '#4a3a34'; c.beginPath(); c.moveTo(0, h * 0.7); c.lineTo(w * 0.4, h * 0.26); c.lineTo(w * 0.6, h * 0.26); c.lineTo(w * 0.86, h * 0.56); c.lineTo(w, h * 0.6); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
  c.fillStyle = '#e8590c'; c.fillRect(w * 0.485, h * 0.27, w * 0.03, h * 0.5);
  c.beginPath(); c.ellipse(w * 0.5, h * 0.8, w * 0.17, h * 0.07, 0, 0, 7); c.fill();
  c.fillStyle = '#ffd24a'; c.beginPath(); c.ellipse(w * 0.6, h * 0.5, w * 0.05, h * 0.03, 0, 0, 7); c.fill();
  c.strokeStyle = '#ff8c42'; c.lineWidth = 6; c.beginPath(); c.moveTo(w * 0.56, h * 0.3); c.quadraticCurveTo(w * 0.72, h * 0.4, w * 0.86, h * 0.56); c.stroke();
  c.fillStyle = '#7b2a10'; c.fillRect(0, h * 0.92, w, h * 0.08);
}

export default {
  id: 'volcano', name: 'Inside a Volcano', short: 'Volcano',
  introBody: 'Ride up from a glowing magma chamber, through the conduit and a steaming sulfur cave, out of the crater under the stars, down a lava tube to the sea. No flashing lights, just a slow, steady glow.',
  ownsScene: true, fog: '#120804', fogDensity: 0.012,
  // engine needs particles[0] for its 'my cell' marker (see NEEDS-FROM-ENGINE.md): 8 tiny embers drifting with the rider
  particles: [{ type: 'sphere', count: 8, size: 0.009, color: 0x8a3008, emissive: 0xc03800, emissiveIntensity: 1.0, rough: 0.6 }],
  path: buildPath, tubeRadius: 3.2, chamberRadius: 11.5,
  stops: STOPS.map((st, i) => Object.assign(st, { quiz: QUIZ[i] })),
  missions: MISSIONS, badge: BADGE,
  avatar(ctx) { return buildAvatar(ctx); },
  // enclosed (caves) = everything but the open-air crater, flank and coast (filled in by build)
  enclosed: u => !!ENC && !(u >= ENC[0] && u <= ENC[1]) && !(u >= ENC[2] && u <= ENC[3]),
  map: { draw: volcanoMap, stops: [[0.5, 0.8], [0.5, 0.62], [0.6, 0.48], [0.5, 0.27], [0.72, 0.42], [0.88, 0.58], [0.5, 0.96]], get route() { return this.stops; } },
  build
};

/* ======================================================================= */
async function build(ctx) {
  const { scene, renderer, curve, L, camera } = ctx;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const prog = (v) => { try { ctx.progress && ctx.progress(v); } catch (e) {} };

  /* ---------- where things are along the ride (arc meters) ---------- */
  const NS = 3000, pts = curve.getSpacedPoints(NS);
  const P0 = buildPath();
  const sOf = (p) => { let b = 0, bd = 1e18; for (let i = 0; i < NS; i++) { const q = pts[i], d = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 + (q.z - p[2]) ** 2; if (d < bd) { bd = d; b = i; } } return b / NS * L; };
  const S = {}; for (const k in PATH_TAG) S[k] = sOf(P0[PATH_TAG[k]]);
  const stopS = ctx.stops.map(s => s.u * L);
  const wrapS = s => ((s % L) + L) % L;
  const arc = (a, b) => { const d = Math.abs(wrapS(a) - wrapS(b)); return Math.min(d, L - d); };
  const inRange = (s, a, b, m) => wrapS(s - (a - m)) <= wrapS(b - a) + 2 * m;
  const at = (s, out) => curve.getPointAt(wrapS(s) / L, out || new THREE.Vector3());
  const tan = (s, out) => curve.getTangentAt(wrapS(s) / L, out || new THREE.Vector3());
  const Y = new THREE.Vector3(0, 1, 0);
  const sideAt = (s) => new THREE.Vector3().crossVectors(tan(s), Y).normalize();
  const cullables = [], updates = [];
  // loose rocks and props never sit closer than 1.5 m to the rider's eye line (their own size counted)
  const offRide = (list, size = 1.15) => list.filter(it => { const R = 1.5 + size * Math.max(it.sx, it.sy, it.sz), R2 = R * R; for (let i = 0; i < NS; i++) { const q = pts[i]; if ((q.x - it.x) ** 2 + (q.y - it.y) ** 2 + (q.z - it.z) ** 2 < R2) return false; } return true; });
  const group = (a, b, m = 90) => { const g = new THREE.Group(); scene.add(g); cullables.push({ obj: g, test: u => inRange(u * L, a, b, m) }); return g; };

  /* ---------- textures, environment, lights ---------- */
  const obsN = obsidianNormal(256), smokeN = smokeTex(256), hazeN = hazeTex(128);
  const BASE = '/assets/volcano/';
  const SETS = ['basalt', 'cinder', 'flows'];
  const [crA, crN, ...rk] = await Promise.all([loadTex(BASE + 'crust_a.png', false, 8), loadTex(BASE + 'crust_n.png', false, 8),
    ...SETS.flatMap(n => [loadTex(BASE + n + '_a.webp', true, 4), loadTex(BASE + n + '_n.webp', false, 4)])]);
  LAVA_TEX.a = crA; LAVA_TEX.n = crN;
  const MEAN = { basalt: 0.0435, cinder: 0.0508, flows: 0.0424 };   // mean linear luminance of each albedo (tools/bake_tex.py)
  SETS.forEach((n, i) => { ROCK_TEX[n] = { a: rk[i * 2], n: rk[i * 2 + 1], mean: MEAN[n] }; });
  prog(0.12);
  const moonDir = new THREE.Vector3(0, 1, 0), NIGHT = { amb: [0.2, 0.2, 0.26], refl: [0.05, 0.06, 0.09], moonC: [0.55, 0.6, 0.75], moon: moonDir };
  const TG = [];   // find targets: [object3d, opts]
  const anchor = (grp, x, y, z, key, extra) => { const a = new THREE.Object3D(); a.position.set(x, y, z); grp.add(a); TG.push([a, Object.assign({}, T[key], extra)]); return a; };
  const pmrem = ctx.pmrem || new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(0.9,0.22,0.05), vec3(0.012,0.008,0.006), smoothstep(-0.7, 0.0, y)); c = mix(c, vec3(0.006,0.008,0.016), smoothstep(0.2, 0.9, y)); gl_FragColor = vec4(c, 1.0); }' })));
  const envRT = pmrem.fromScene(envScene, 0.04); scene.environment = envRT.texture;
  const hemi = new THREE.HemisphereLight(0x8094c4, 0x2a120a, 0); scene.add(hemi);
  const L1 = new THREE.PointLight(0xff7830, 0, 45, 2), L2 = new THREE.PointLight(0xff7a2a, 0, 140, 2); scene.add(L1, L2);

  const mRock = rockMat({ set: 'basalt', tile: 4.2, env: 0.3, crust: 0x9c8420, crust2: 0xaaa48c, fringe: 0x5a3a14, glow: 0xd02a04, glowI: 0.75, wetR: 0.38, ns: 1.1, ash: 0.15, rMin: 0.5 });
  const mTerrain = rockMat({ set: 'cinder', tile: 4.0, env: 0.14, crust: 0x2e2a27, crust2: 0x45413c, fringe: 0x3a2c22, glow: 0xff4a0a, glowI: 3.0, wetR: 0.35, ns: 1.2, ash: 0.45, rMin: 0.82 });
  // loose basalt blocks: same rock, lifted a little so moonlit faces read as dark grey, not a black hole
  const mRub = rockMat({ set: 'basalt', tile: 1.7, env: 0.2, crust: 0x2e2a27, crust2: 0x45413c, fringe: 0x3a2c22, glow: 0xff4a0a, glowI: 3.0, wetR: 0.3, ns: 1.2, ash: 0.45, rMin: 0.7 }); mRub.color.multiplyScalar(1.45);
  // jointed lava flows: crater walls and the magma chamber
  const mWall = rockMat({ set: 'flows', tile: 13, env: 0.08, glow: 0xff4a0a, glowI: 2.2, wetR: 0.45, ns: 1.5, ash: 0.6, rMin: 0.8 }); mWall.color.multiplyScalar(1.7);
  const mChWall = rockMat({ set: 'flows', tile: 17, env: 0.3, glow: 0xff4008, glowI: 0.55, wetR: 0.35, ns: 1.5, ash: 0, rMin: 0.55 }); mChWall.color.multiplyScalar(1.35);
  const mObs = rockMat({ color: 0x08080a, normalMap: obsN, roughness: 0.06, env: 1.8, ns: 0.5, flat: true });
  const mSulf = rockMat({ color: 0xbfa03a, roughness: 0.55, env: 0.3, flat: true });
  const mOliv = rockMat({ color: 0x3f5220, roughness: 0.14, env: 1.1, flat: true });
  const mCol = rockMat({ set: 'basalt', tile: 2.6, color: 0xd8dce8, env: 0.55, wetR: 0.3, glowI: 2.5, ash: 0.35, rMin: 0.6 });
  mCol.color.multiplyScalar(1.3);   // the basalt albedo is very dark: lift it so moonlit column tops read at night
  const mStal = rockMat({ set: 'basalt', tile: 0.9, env: 0.7, glow: 0xff6a18, glowI: 4, wetR: 0.22, ns: 0.9 });
  prog(0.2);

  /* ---------- lava light emitters (baked into vertices) ---------- */
  const F = new LightField(30), LAVA = [1.0, 0.3, 0.055];
  const emit = (x, y, z, I, rad, c = LAVA) => F.add(x, y, z, c[0] * I, c[1] * I, c[2] * I, rad);
  // chamber lake + lava falls
  for (let x = -48; x <= 48; x += 8) for (let z = -48; z <= 48; z += 8) if (Math.hypot(x, z) < 46) emit(x, CH.lake + 0.5, z, 3.2, 8);
  const falls = [];
  [[2.5, 0.42, 3.2], [3.55, 0.3, 2.4], [4.9, 0.38, 2.8], [0.9, 0.25, 2.0]].forEach(([th, ph0, w]) => {
    const fp = [], p = [0, 0, 0];
    for (let i = 0; i <= 40; i++) { const ph = ph0 - (ph0 + 0.75) * i / 40; chamberPoint(th, ph, p); const dx = CH.x - p[0], dz = CH.z - p[2], l = Math.hypot(dx, dz); const k = 0.6 / l; fp.push([p[0] + dx * k, p[1], p[2] + dz * k]); if (p[1] < CH.lake) break; }
    falls.push({ fp, w });     // their light is added once they are snapped onto the built chamber wall (set 1)
  });
  // magma column up the shaft
  for (let y = CH.lake; y < -6; y += 5) emit(0, y, 0, 4.5, 7);
  // gallery vents
  const gallery = [];
  { const sp = [-24, -12, -2, 9, 18, 27], sg = [1, -1, 1, -1, 1, -1];
    sp.forEach((ds, i) => { const s = S.gallery + ds, p = at(s), sd = sideAt(s); const lat = (6 + (i % 3) * 2) * sg[i]; const v = p.clone().addScaledVector(sd, lat); v.y = p.y - 3.6; gallery.push(v); emit(v.x, v.y + 0.6, v.z, 0.35, 5, [1.0, 0.7, 0.35]); emit(v.x, v.y + 1.2, v.z, 0.8, 5, [0.25, 0.4, 1.0]); emit(v.x, v.y + 5, v.z, 1.5, 10, [0.8, 0.68, 0.5]); }); }
  // crater pond + fountain
  for (let r = 0; r < POND.r; r += 3.5) for (let a = 0; a < 6.28; a += 6.28 / Math.max(1, Math.round(r * 1.6))) emit(Math.cos(a) * r, POND.y + 0.4, Math.sin(a) * r, 2.6, 8);
  for (let y = 2; y < 18; y += 4) emit(0, y, 0, 3.5, 9);
  // wall vent: lava breaks out of the crater wall ahead of stop 3, cascades down the talus and runs across the floor into the lake
  const wallFlow = [], cascFoot = new THREE.Vector3();
  { const p3 = at(stopS[3]), t3 = tan(stopS[3]).setY(0).normalize(), s3 = new THREE.Vector3().crossVectors(t3, Y).normalize();
    let a0 = Math.atan2(p3.z + t3.z * 26 - s3.z * 15, p3.x + t3.x * 26 - s3.x * 15);
    for (let r = RF + (RR - RF) * 0.36; r > POND.r - 1; r -= 1.2) { const a = a0 + 0.05 * Math.sin(r * 0.33) + 0.0035 * (RF - r), x = Math.cos(a) * r, z = Math.sin(a) * r; wallFlow.push([x, Math.max(terrainH(x, z), POND.y) + 0.22, z]); }
    wallFlow.forEach((q, i) => { if (i % 2 === 0) emit(q[0], q[1] + 0.4, q[2], 2.0, 3.5); });
    { const q = wallFlow.find(q => Math.hypot(q[0], q[2]) < RF - 2.5) || wallFlow[0]; emit(q[0], q[1] + 0.8, q[2], 3.5, 5); } }
  // exterior rivers
  RIVERS.forEach(rv => rv.pts.forEach((q, i) => { if (i % 1 === 0) emit(q[0], terrainH(q[0], q[1]) + 0.5, q[1], 2.2, 7); }));
  // tube river (beside the rider, low)
  const tubeRiver = [], sideSign = (() => { const s = S.tubeIn, p = at(s), sd = sideAt(s), e = RIVERS[1].pts[RIVERS[1].pts.length - 1]; return Math.sign(sd.x * (e[0] - p.x) + sd.z * (e[1] - p.z)) || 1; })();
  for (let s = S.tubeIn - 10; s <= S.tubeOut + 3; s += 2) { const p = at(s), sd = sideAt(s); tubeRiver.push([p.x + sd.x * 2.3 * sideSign, p.y - 2.35, p.z + sd.z * 2.3 * sideSign]); }
  tubeRiver.forEach((q, i) => { if (i % 2 === 0) emit(q[0], q[1] + 0.3, q[2], 1.5, 3.5); });
  // ocean entry: lava leaves the tube, runs across the column terrace and pours off the sea cliff (laid out around stop 5)
  const Ps = at(stopS[5]), Ts = tan(stopS[5]).setY(0).normalize(), toC = new THREE.Vector3(-Ps.x, 0, -Ps.z).normalize(), toSea = toC.clone().negate();
  const dSea = (x, z) => (x - Ps.x) * toSea.x + (z - Ps.z) * toSea.z;
  const tP = tubeRiver[tubeRiver.length - 1];
  const edge = [Ps.x + Ts.x * 22 + toSea.x * 11, TERRACE_Y - 2.7, Ps.z + Ts.z * 22 + toSea.z * 11];
  const terraceRiver = []; for (let i = 0; i <= 24; i++) { const t = i / 24, wg = Math.sin(t * 7) * 1.6; terraceRiver.push([tP[0] + (edge[0] - tP[0]) * t + Ts.x * wg, tP[1] + (edge[1] - tP[1]) * Math.min(1, t * 1.4), tP[2] + (edge[2] - tP[2]) * t + Ts.z * wg]); }
  const cascade = []; for (let i = 0; i <= 16; i++) { const t = i / 16; cascade.push([edge[0] + toSea.x * (1.5 + 6 * t * t), edge[1] - (edge[1] - SEA) * t, edge[2] + toSea.z * (1.5 + 6 * t * t)]); }
  terraceRiver.forEach(q => emit(q[0], q[1] + 0.4, q[2], 1.8, 5)); cascade.forEach(q => emit(q[0], q[1], q[2], 3, 8));
  const entry = new THREE.Vector3(cascade[16][0], SEA, cascade[16][2]);
  // mantle fissure floor glow (along the path, below)
  for (let s = S.mantle - 50; s < S.mantle + 50; s += 6) { const p = at(s); emit(p.x, p.y - 3.6, p.z, 3.5, 7, [1.0, 0.25, 0.04]); }
  // vent tunnel: a crack of lava along the floor
  for (let s = S.vent - 70; s < S.vent - 8; s += 7) { const p = at(s); emit(p.x, p.y - 3.4, p.z, 0.9, 3.5); }
  prog(0.35);

  /* ---------- SET 1: magma chamber ---------- */
  const gCh = group(L - 20, S.shaftIn + 15);
  { const entryP = at(L - 6), d = new THREE.Vector3(entryP.x - CH.x, entryP.y - CH.y, entryP.z - CH.z).normalize();
    const g = buildChamber(d); const m = new THREE.Mesh(g, mChWall); m.frustumCulled = false; gCh.add(m);
    { const rc = new THREE.Raycaster(), o3 = new THREE.Vector3(), d3 = new THREE.Vector3();     // falls hug the real wall: snap, then light it
      falls.length = 2; falls.forEach(f => f.fp.forEach((q, i) => { o3.set(CH.x, q[1], CH.z); d3.set(q[0] - CH.x, 0, q[2] - CH.z).normalize(); rc.set(o3, d3); const h = rc.intersectObject(m, false)[0];
        if (h) { q[0] = h.point.x - d3.x * 0.3; q[2] = h.point.z - d3.z * 0.3; } if (i % 3 === 0) emit(q[0] - d3.x * 0.6, q[1], q[2] - d3.z * 0.6, 3.5, 6); })); }
    bakeLight(g, F, (x, y, z, nx, ny, nz, Lb, o) => { const h = Math.max(0, y - CH.lake), k = 2.4 * Math.exp(-h / 16) * (0.3 + 0.7 * Math.max(0, -ny)); Lb[o] += k; Lb[o + 1] += k * 0.3; Lb[o + 2] += k * 0.06; });
    cutNearRide(g, curve, L, 8, L - 85, L + 2);   // doorway: the return tunnel comes in through this wall at a slant, so the wall is opened wider than the tunnel
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(130, 130, 110, 110).rotateX(-Math.PI / 2), lavaMat({ lake: true, c: [0, CH.lake, 0], r: 50, scale: 0.3, flow: [0.035, 0.018], hot: 0.2, key: [-22, CH.lake + 5, -11], keyC: [3.2, 1.0, 0.24], amb: [0.7, 0.24, 0.08], refl: [0.3, 0.1, 0.035] }));
    lake.position.y = CH.lake; lake.frustumCulled = false; gCh.add(lake);
    { const p = at(stopS[0]), d = Math.hypot(p.x, p.z) || 1, k = Math.max(0, d - 14) / d; anchor(gCh, p.x * k, CH.lake + 0.6, p.z * k, 'lake', { radius: 5, range: 45 });
      // spatter: a few small drops thrown out of the lake surface in soft, slow arcs (no flash: small, dim at the rim)
      const N = 60, sg = new THREE.InstancedBufferGeometry(), ico = new THREE.IcosahedronGeometry(1, 1); sg.index = ico.index; sg.attributes.position = ico.attributes.position; sg.attributes.normal = ico.attributes.normal;
      const aF = new Float32Array(N * 4), aG = new Float32Array(N * 4), r = mulberry(17);
      for (let i = 0; i < N; i++) { const vy = 3 + r() * 3.5, vh = 0.3 + r() * 1.2, cl = Math.floor(i / 12); aF.set([r() * 6.283, vy, r() * 0.25 + cl * 0.2, vh], i * 4); aG.set([2 * vy / 7 + 2.5 + cl * 0.7, (r() - 0.5) * 1.5, (r() - 0.5) * 1.5, 0.03 + r() * r() * 0.08], i * 4); }
      sg.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 4)); sg.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 4)); sg.instanceCount = N;
      const sm = new THREE.Mesh(sg, fountainMat(new THREE.Vector3(p.x * k, CH.lake, p.z * k))); sm.frustumCulled = false; gCh.add(sm); }
    const mFall = lavaMat({ fall: true, scale: 1.1, flow: [0.9, 0], hot: 0.92, width: 3 });
    const mSplash = lavaMat({ scale: 2.4, flow: [0.12, 0.05], hot: 0.8, width: 4 });
    falls.slice(0, 2).forEach(f => { const fp = f.fp.filter(q => q[1] > CH.lake - 0.2);
      const nr = (i) => { const q = fp[i]; return new THREE.Vector3(CH.x - q[0], 0, CH.z - q[2]).normalize().setY(0.12).normalize(); };
      const m = new THREE.Mesh(lavaTongue(fp, (t) => f.w * 0.42 * (0.7 + 0.6 * t) * (1 + 0.18 * Math.sin(t * 19 + f.w)), nr, 0.4), mFall); m.frustumCulled = false; gCh.add(m);
      const e = fp[fp.length - 1], pool = new THREE.Mesh(new THREE.CircleGeometry(f.w * 0.9, 24).rotateX(-Math.PI / 2), mSplash); pool.position.set(e[0], CH.lake + 0.16, e[2]); pool.frustumCulled = false; gCh.add(pool);
      f.foot = e; });
  }
  /* ---------- SET 2: conduit shaft + magma column ---------- */
  const gSh = group(S.shaftIn - 40, S.shaftOut + 20);
  { const pe = at(S.shaftOut + 2); const g = buildShaft(Math.atan2(pe.z, pe.x), pe.y); bakeLight(g, F); cutNearRide(g, curve, L, 5.2, S.shaftOut - 12, S.shaftOut + 50);   /* doorway into the corridor: wider than the corridor, which leaves the shaft at a slant */ const m = new THREE.Mesh(g, mRock); m.frustumCulled = false; gSh.add(m);
    const segA = 40, segY = 70, h0 = CH.lake - 1, h1 = -4, R0 = 2.8, cols = segA + 1, pos = [], uv = [], idx = [];
    for (let i = 0; i <= segY; i++) { const y = h0 + (h1 - h0) * i / segY; for (let j = 0; j <= segA; j++) { const a = j / segA * Math.PI * 2, r = R0 * (1 + 0.08 * Math.sin(y * 0.4 + a * 3)) * (1 + 0.25 * sstep(-16, h0, y) * 0); pos.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(y, j / segA); } }
    for (let i = 0; i < segY; i++) for (let j = 0; j < segA; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, c, b, b, c, d); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(idx);
    const col = new THREE.Mesh(cg, lavaMat({ column: true, scale: 0.55, flow: [0.45, 0.02], hot: 0.5, width: 21.4 })); col.frustumCulled = false; gSh.add(col);
  }
  prog(0.45);
  /* ---------- SET 3 corridor + fumarole gallery + rising vent tunnel (one swept cave) ---------- */
  const gGa = group(S.shaftOut - 5, S.vent + 6);
  const galProf = (s) => {
    const kG = sstep(S.galleryIn - 10, S.galleryIn + 6, s) * (1 - sstep(S.gallery + 26, S.gallery + 44, s));
    const kV = sstep(S.vent - 30, S.vent, s);
    return { rx: 4.3 + 12 * kG, ry: 4.6 + 4.2 * kG, cx: 0, cy: 0.6 + 2.2 * kG, floor: 3.1 + 3.6 * kG, amp: 1.1 + 1.4 * kG,
      fx: [0, 0.35 - 0.1 * kG, 0.05 + 0.3 * sstep(S.vent - 70, S.vent - 40, s) * (1 - sstep(S.vent - 20, S.vent, s))], clampT: kV > 0, bench: 0.4 * (1 - kG) };
  };
  { const sw = sweepCave(curve, L, S.shaftOut - 5, S.vent + 8, galProf, 56, 1.2);
    const fxA = sw.geo.attributes.aFx, pa = sw.geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { let k = 0; gallery.forEach(v => { const d = Math.hypot(pa.getX(i) - v.x, pa.getY(i) - v.y, pa.getZ(i) - v.z); k = Math.max(k, 1 - d / (3.5 + 3 * fbm3(pa.getX(i) / 2, pa.getY(i) / 2, pa.getZ(i) / 2, 2) + 1.5)); }); if (k > 0) fxA.setX(i, Math.max(fxA.getX(i), Math.min(1, k * 1.6))); }
    bakeLight(sw.geo, F); cutNearRide(sw.geo, curve, L, 1.9, S.vent - 48, S.vent + 8); const m = new THREE.Mesh(sw.geo, mRock); m.frustumCulled = false; gGa.add(m);
    // sulfur crystal clusters
    const list = [], rnd = mulberry(11);
    gallery.forEach(v => { for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r = 0.95 + rnd() * rnd() * 2.6, h = 0.12 + rnd() * rnd() * 1.0 * (1 - r / 3.8); list.push({ x: v.x + Math.cos(a) * r, y: v.y - 0.15, z: v.z + Math.sin(a) * r, rx: (rnd() - 0.5) * 0.9, ry: rnd() * 6, rz: (rnd() - 0.5) * 0.9, sx: 0.05 + rnd() * 0.13, sy: h, sz: 0.05 + rnd() * 0.13, c: new THREE.Color().setHSL(0.125 + rnd() * 0.04, 0.45 + rnd() * 0.35, 0.3 + rnd() * 0.36) }); } });
    { const cg = crystalGeo(6, 0.3), gs = heightSampler([sw.geo]); const kept = seatRocks(cg, list, gs, { embed: 0.06, maxSlope: 1.2 }); list.length = 0; list.push(...kept); gGa.add(instanced(cg, mSulf, list, F, { lk: 0.8 })); }
    // fumarole chimneys: lumpy sulfur-crusted cones with a glowing throat (one merged mesh)
    { const pos = [], idx = [], fx = []; let base = 0; const NA = 20, NR = 7;
      gallery.forEach((v, gi) => { const h = 0.7 + (gi % 3) * 0.25, R0 = 1.3 + (gi % 2) * 0.3;
        for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) { const t = r / NR, ang = a / NA * 6.283, n = fbm3(Math.cos(ang) * 1.5 + gi, t * 2, Math.sin(ang) * 1.5, 2);
          const rad = t < 0.75 ? R0 * (1 - t * 0.85) * (1 + 0.18 * n) : R0 * 0.36 * (1 - (t - 0.75) * 2.2), y = t < 0.75 ? h * Math.sin(t / 0.75 * Math.PI / 2) * (1 + 0.15 * n) : h - (t - 0.75) * 1.6;
          pos.push(v.x + Math.cos(ang) * rad, v.y - 0.25 + y, v.z + Math.sin(ang) * rad); fx.push(t < 0.75 ? 1 : 0.6, 0.1, t > 0.7 ? 0.9 + (t - 0.7) * 3 : 0); }
        for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { const i0 = base + r * (NA + 1) + a, i1 = i0 + 1, i2 = i0 + NA + 1, i3 = i2 + 1; idx.push(i0, i1, i2, i1, i3, i2); }
        base += (NR + 1) * (NA + 1); });
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setIndex(idx);
      const uvs = new Float32Array(pos.length / 3 * 2); for (let i = 0; i < pos.length / 3; i++) { uvs[i * 2] = (pos[i * 3] + pos[i * 3 + 2]) * 0.25; uvs[i * 2 + 1] = pos[i * 3 + 1] * 0.25; }
      mg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); mg.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 3)); mg.computeVertexNormals(); bakeLight(mg, F);
      const mm = new THREE.Mesh(mg, mRock); mm.frustumCulled = false; gGa.add(mm); }
    [0, 2, 4].forEach(i => anchor(gGa, gallery[i].x, gallery[i].y + 0.8, gallery[i].z, 'fumarole', { radius: 1.4, range: 22 }));
    { const v = gallery[1], c = list.find(q => Math.hypot(q.x - v.x, q.z - v.z) < 3.5); anchor(gGa, c ? c.x : v.x, (c ? c.y : v.y) + 0.4, c ? c.z : v.z, 'sulfur', { radius: 1.6, range: 18 }); }
    // glowing lava crack along the vent tunnel floor
    const crack = []; for (let s = S.vent - 70; s < S.vent - 6; s += 2) { const p = at(s); crack.push([p.x, p.y - galProf(s).floor + 0.62 - 0.1, p.z]); }
    const cm = new THREE.Mesh(ribbon(crack, 0.35), lavaMat({ scale: 3.2, flow: [0.4, 0], hot: 0.62, width: 0.7 })); cm.frustumCulled = false; gGa.add(cm);
    // obsidian shards in the vent tunnel
    const ob = []; sw.anchors.floor.forEach((a, i) => { if (a.s > S.vent - 60 && a.s < S.vent && (i % 2 === 0)) { const p = at(a.s); if (Math.hypot(a.x - p.x, a.z - p.z) > 1.6) ob.push({ x: a.x, y: a.y + 0.1, z: a.z, rx: rnd() * 3, ry: rnd() * 6, rz: rnd() * 3, sx: 0.2 + rnd() * 0.5, sy: 0.15 + rnd() * 0.4, sz: 0.2 + rnd() * 0.4 }); } });
    if (ob.length) { gGa.add(instanced(boulderGeo(3, 0), mObs, ob, F)); const o = ob[Math.floor(ob.length / 2)]; anchor(gGa, o.x, o.y + 0.2, o.z, 'obsidian', { radius: 1.0, range: 14 }); }
  }
  prog(0.55);
  /* ---------- SET 4: crater at night + outer mountain + rivers + sea ---------- */
  const gOut = group(S.vent - 30, S.caveIn + 25, 95);
  const gFl = group(S.rim - 15, S.caveIn + 25, 5);
  const gCr = group(S.vent - 60, S.rim + 25, 8);      // inside the crater only (rubble, boulders, pond, fountain, cascade): hidden behind the rim from the flank     // outside the rim only (levees, columns): never drawn from inside the crater
  const exterior = []; for (let s = S.vent - 6; s <= S.tubeIn + 8; s += 2) { const p = at(s); exterior.push(p.x, p.y, p.z); }
  for (let s = S.tubeOut - 4; s <= S.caveIn + 8; s += 2) { const p = at(s); exterior.push(p.x, p.y, p.z); }
  // the ride comes up out of the crater floor at a shallow angle: an open cut carries it up to the vent, so it never skims just under the floor
  const carvePts = []; for (let s = S.vent - 34; s < S.vent - 6; s += 2) { const p = at(s); carvePts.push(p.x, p.y, p.z); } carvePts.push(...exterior);
  // tunnels that pass under the column terrace (end of the lava tube, start of the way back down): columns must not stand in them
  const tunnel = []; for (let s = S.tubeOut - 70; s <= S.tubeOut - 4; s += 2) { const p = at(s); tunnel.push(p.x, p.y, p.z); } for (let s = S.caveIn + 8; s <= S.caveIn + 90; s += 2) { const p = at(s); tunnel.push(p.x, p.y, p.z); }
  const ventP = at(S.vent);
  let ground = null;   // exact height of the built crater/flank mesh (set once the terrain exists)
  const carve = (x, y, z) => {
    let yy = y, bi = -1, bd = 625; const r0 = Math.hypot(x, z), E = carvePts;
    for (let i = 0; i < E.length; i += 3) { const dx = x - E[i], dz = z - E[i + 2]; const d2 = dx * dx + dz * dz; if (d2 < 625) { if (d2 < 100) { const lim = E[i + 1] - 2.3 + sstep(4.5, 10, Math.sqrt(d2)) * 40; if (yy > lim) yy = lim; } if (d2 < bd) { bd = d2; bi = i; } } }
    if (bi >= 0 && r0 > RF - 6 && r0 < RR + 1) {      // a rubble ledge carries the ride up the crater wall: always 2.3 m under the nearest point of the ride (not under a higher point further up the ramp)
      let d = Math.sqrt(bd), py = E[bi + 1];
      for (const j of [bi - 3, bi]) { if (j < 0 || j + 5 >= E.length) continue; const ax = E[j], az = E[j + 2], bx = E[j + 3] - ax, bz = E[j + 5] - az, l2 = bx * bx + bz * bz; if (l2 > 16 || l2 < 1e-6) continue;
        const t = clamp(((x - ax) * bx + (z - az) * bz) / l2, 0, 1), dd = Math.hypot(x - ax - bx * t, z - az - bz * t); if (dd <= d) { d = dd; py = E[j + 1] + (E[j + 4] - E[j + 1]) * t; } }
      const fill = py - 2.3 - Math.max(0, d - 2.2) * 0.85 - sstep(2.2, 5, d) * 1.1 * vnoise2(x / 1.9, z / 1.9); if (fill > yy) yy = fill; }
    const dv = Math.hypot(x - ventP.x, z - ventP.z); if (dv < 9) yy = Math.min(yy, ventP.y - 3.5 + dv * 0.35);
    const r = Math.hypot(x, z); if (r < POND.r + 1.5) yy = Math.min(yy, POND.y - 1.4 + sstep(POND.r - 3, POND.r + 1.5, r) * 1.2);
    return yy;
  };
  const tfx = (x, y, z, o) => { const [d] = riverDist(x, z), r = Math.hypot(x, z), n = vnoise2(x / 23, z / 23);
    o[0] = (r < RR + 1 ? 0.04 : 0.35 + 0.6 * n) * sstep(1, 16, d);
    o[1] = 0.03 + 0.25 * (1 - sstep(0, 8, d)); o[2] = Math.max(1 - sstep(-1, 7, d), (1 - sstep(POND.r, POND.r + 7, r)) * 0.9, 0.04 * (1 - sstep(0, RF, r))); };
  { const radii = [], NA = 256; for (let i = 0; i < 38; i++) radii.push(0.5 + (RF - 1.5) * i / 38);   /* fine rings: the baked lava light must not show as zig-zags */ for (let i = 0; i <= 85; i++) radii.push(RF - 1 + (RR + 2 - RF) * i / 85); for (let i = 1; i <= 58; i++) radii.push(RR + 1 + (330 - RR - 1) * Math.pow(i / 58, 1.6));
    const planar = (x, y, z, r, a, o) => { o[0] = x / 8; o[1] = z / 8; };
    const parts = buildTerrain(carve, tfx, radii, NA, [{ i0: 0, i1: 38, uv: planar }, { i0: 38, i1: 123, uv: (x, y, z, r, a, o) => { o[0] = a * 13; o[1] = (y + (r - RF) * 0.3) / 24; } }, { i0: 123, i1: radii.length - 1, uv: planar }]);
    // incandescent bounce from the lava lake and fountain: strongest on faces that look down at the crater floor
    const bounce = (x, y, z, nx, ny, nz, Lb, o) => { if (x * x + z * z > (RR + 3) * (RR + 3)) return; const dx = -x, dy = 5 - y, dz = -z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) + 1e-3, k = 2.8 * 420 / (d2 + 420) * (0.08 + 0.92 * Math.exp(-Math.max(0, y - 1.5) / 5.5)) * (0.05 + 0.95 * Math.max(0, (dx * nx + dy * ny + dz * nz) / d)); Lb[o] += k; Lb[o + 1] += k * 0.3; Lb[o + 2] += k * 0.06; };
    // tunnel mouths: where the ride goes into or comes out of the ground, the hillside is opened around it
    const mouths = [[S.vent - 48, S.vent - 8], [S.tubeIn + 6, S.tubeIn + 30], [S.tubeOut - 30, S.tubeOut - 3], [S.caveIn + 6, S.caveIn + 30]];
    parts.forEach((tg, i) => { bakeLight(tg, F, bounce); mouths.forEach(([a, b]) => cutNearRide(tg, curve, L, 1.9, a, b)); const m = new THREE.Mesh(tg, i === 1 ? mWall : mTerrain); m.frustumCulled = false; gOut.add(m); });
    ground = heightSampler(parts);
    const mRiv = lavaMat(Object.assign({ scale: 0.55, flow: [0.55, 0.0], hot: 0.5, width: 10, river: true }, NIGHT));
    RIVERS.forEach(rv => { const p3 = rv.pts.map(q => [q[0], terrainH(q[0], q[1]) + 0.3, q[1]]); const g = ribbon(p3, rv.w + 0.8, null, (x, z, y) => Math.max(terrainH(x, z) + 0.35, y - 0.5)); const mm = new THREE.Mesh(g, mRiv); mm.frustumCulled = false; gOut.add(mm); });
    { const gH = (x, z) => { const g = ground(x, z); return g === null ? terrainH(x, z) : g; };
      const gN = (x, z) => new THREE.Vector3(gH(x - 0.9, z) - gH(x + 0.9, z), 1.8, gH(x, z - 0.9) - gH(x, z + 0.9)).normalize();
      // re-trace the flow densely on the built mesh: it hugs the wall and leaps off the lips of the terraces
      const a0 = Math.atan2(wallFlow[0][2], wallFlow[0][0]) - 0.05 * Math.sin(Math.hypot(wallFlow[0][0], wallFlow[0][2]) * 0.33) - 0.0035 * (RF - Math.hypot(wallFlow[0][0], wallFlow[0][2]));
      const steep = [], flat = []; let yPrev = 1e9;
      for (let r = Math.hypot(wallFlow[0][0], wallFlow[0][2]); r > POND.r - 1; r -= 0.4) { const a = a0 + 0.05 * Math.sin(r * 0.33) + 0.0035 * (RF - r), x = Math.cos(a) * r, z = Math.sin(a) * r;
        let y = Math.max(gH(x, z), POND.y) + 0.1; y = Math.min(y, yPrev); yPrev = y; (r > RF - 2.5 ? steep : flat).push([x, y, z]); }
      flat.unshift(steep[steep.length - 1]);
      const mFallC = lavaMat(Object.assign({ fall: true, scale: 2.2, flow: [1.5, 0], hot: 0.95, width: 1.4 }, NIGHT));
      const fall = new THREE.Mesh(lavaTongue(steep, (t) => (0.45 + 0.75 * t) * (1 + 0.2 * Math.sin(t * 23)), (i) => gN(steep[i][0], steep[i][2]).lerp(new THREE.Vector3(-steep[i][0], 0, -steep[i][2]).normalize(), 0.35).normalize(), 0.5), mFallC); fall.frustumCulled = false; gCr.add(fall);
      const wf = new THREE.Mesh(lavaTongue(flat, (t) => 0.95 + 0.6 * t, (i) => gN(flat[i][0], flat[i][2]), 0.22), lavaMat(Object.assign({ scale: 2.0, flow: [0.5, 0], hot: 0.72, width: 1.8, river: true }, NIGHT))); wf.frustumCulled = false; gCr.add(wf);
      // splash pool where the cascade lands: a churning bright pool, a soft glow and steam
      const ft = steep[steep.length - 1]; cascFoot.set(ft[0], ft[1], ft[2]);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 28).rotateX(-Math.PI / 2), lavaMat(Object.assign({ scale: 2.6, flow: [0.2, 0.12], hot: 0.86, width: 4 }, NIGHT)));
      pool.position.set(ft[0], ft[1] + 0.12, ft[2]); pool.frustumCulled = false; gCr.add(pool); }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 1.5, 72, 0).rotateX(-Math.PI / 2), lavaMat(Object.assign({ lake: true, c: [0, POND.y, 0], r: POND.r, scale: 0.42, flow: [0.05, 0.025], hot: 0.36, key: [0, POND.y + 5, 0], keyC: [4, 1.4, 0.4] }, NIGHT)));
    pond.geometry = new THREE.PlaneGeometry(2 * POND.r + 3, 2 * POND.r + 3, 40, 40).rotateX(-Math.PI / 2); pond.position.y = POND.y; pond.frustumCulled = false; gCr.add(pond);
    // fountain
    const N = 620, fg = new THREE.InstancedBufferGeometry(); const ico = new THREE.IcosahedronGeometry(1, 1); fg.index = ico.index; fg.attributes.position = ico.attributes.position; fg.attributes.normal = ico.attributes.normal;
    const aF = new Float32Array(N * 4), aG = new Float32Array(N * 4), r = mulberry(5);
    for (let i = 0; i < N; i++) { const vy = 8 + r() * 8 * (r() < 0.3 ? 1.35 : 1), vh = 0.4 + r() * 2.6; aF.set([r() * 6.283, vy, r(), vh], i * 4); aG.set([2 * vy / 7 + 0.2 + r() * 0.5, (r() - 0.5) * 2.2, (r() - 0.5) * 2.2, 0.025 + r() * r() * r() * 0.17], i * 4); }
    fg.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 4)); fg.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 4)); fg.instanceCount = N;
    const fm = new THREE.Mesh(fg, fountainMat(new THREE.Vector3(0, POND.y, 0))); fm.frustumCulled = false; gCr.add(fm);
    // the molten heart of the fountain: a ragged jet of open lava streaming upward (the clots fly out of it)
    { const segA = 14, segY = 12, pos = [], uv = [], idx = [], cols = segA + 1, H = 5.5;
      for (let i = 0; i <= segY; i++) { const t = i / segY; for (let j = 0; j <= segA; j++) { const a = j / segA * 6.2832, rad = (0.85 * Math.pow(1 - t, 1.8) + 0.06) * (1 + 0.22 * Math.sin(a * 3 + t * 6) + 0.12 * Math.sin(a * 5 - t * 9)); pos.push(Math.cos(a) * rad, POND.y - 0.2 + t * H, Math.sin(a) * rad); uv.push(t * H, j / segA); } }
      for (let i = 0; i < segY; i++) for (let j = 0; j < segA; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, c, b, b, c, d); }
      const jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); jg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); jg.setIndex(idx);
      const jet = new THREE.Mesh(jg, lavaMat({ jet: true, scale: 0.8, flow: [3.2, 0.1], hot: 1.6, width: 5 })); jet.frustumCulled = false; gCr.add(jet); }
    anchor(gOut, 0, POND.y + 7, 0, 'fountain', { radius: 4, range: 60 });
    // pahoehoe toes: crusted lobes budding out of the pond rim and the river banks, their fronts cracking open and glowing
    { const tr = mulberry(57), toes = [], E = new THREE.Euler();
      const put = (x, y, z, dirA, sc) => toes.push({ x, y, z, ry: -dirA + (tr() - 0.5) * 0.6, rz: (tr() - 0.5) * 0.15, sx: sc * (0.9 + tr() * 0.6), sy: sc * (0.32 + tr() * 0.15), sz: sc * (0.55 + tr() * 0.3) });
      for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + tr() * 0.15, rr = POND.r + 0.4 + tr() * 1.4; put(Math.cos(a) * rr, POND.y + 0.02, Math.sin(a) * rr, a, 0.5 + tr() * 0.6); }
      for (let i = 2; i < terraceRiver.length - 2; i++) { const q = terraceRiver[i], n = terraceRiver[i + 1], tx = n[0] - q[0], tz = n[2] - q[2], tl = Math.hypot(tx, tz) || 1;
        for (const sd of [-1, 1]) { if (tr() < 0.35) continue; const off = 1.5 + tr() * 0.8, x = q[0] - tz / tl * off * sd, z = q[2] + tx / tl * off * sd; put(x, q[1] - 0.5, z, Math.atan2(z - q[2], x - q[0]), 0.4 + tr() * 0.5); } }   // the columns under the river banks are cut to river level - 0.55: sit on them
      const tg = new THREE.IcosahedronGeometry(1, 2), tp = tg.attributes.position;
      for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i); tp.setY(i, Math.max(y, -0.15)); tp.setX(i, x * (1 + 0.25 * Math.max(0, x))); }
      tg.computeVertexNormals();
      const tm = new THREE.InstancedMesh(tg, lavaMat(Object.assign({ toe: true, scale: 1.0, flow: [0.01, 0.006], hot: 0.12, width: 1, key: [0, POND.y + 5, 0], keyC: [4, 1.4, 0.4] }, NIGHT)), toes.length), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion();
      toes.forEach((t, i) => { Q.setFromEuler(E.set(0, t.ry, t.rz)); M4.compose(new THREE.Vector3(t.x, t.y, t.z), Q, new THREE.Vector3(t.sx, t.sy, t.sz)); tm.setMatrixAt(i, M4); });
      tm.frustumCulled = false; gOut.add(tm); }
    anchor(gOut, entry.x, SEA + 3, entry.z, 'entry', { radius: 6, range: 90 });
    // a'a clinker levees: jagged dark rubble piled along both banks of every lava river
    { const rr = mulberry(41), lv = [];
      RIVERS.forEach(rv => rv.pts.forEach((q, i) => { const nx = rv.pts[Math.min(i + 1, rv.pts.length - 1)], pv = rv.pts[Math.max(i - 1, 0)], tx = nx[0] - pv[0], tz = nx[1] - pv[1], tl = Math.hypot(tx, tz) || 1;
        for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const off = rv.w + 0.9 + rr() * 2.2, al = (rr() - 0.5) * 6, x = q[0] - tz / tl * off * sd + tx / tl * al, z = q[1] + tx / tl * off * sd + tz / tl * al, sc = 0.35 + rr() * rr() * 1.1;
          lv.push({ x, y: carve(x, terrainH(x, z), z) + sc * 0.25, z, rx: rr() * 3, ry: rr() * 6, rz: rr() * 3, sx: sc * (0.8 + rr() * 0.6), sy: sc * (0.6 + rr() * 0.5), sz: sc * (0.8 + rr() * 0.6) }); } }));
      const lg = basaltRockGeo(13, 1, 4); gFl.add(instanced(lg, mRub, seatRocks(lg, offRide(lv), ground), F, { lift: 0.6, lk: 0.9 })); }
    // sea
    const sea = new THREE.Mesh(new THREE.RingGeometry(188, 700, 64, 1).rotateX(-Math.PI / 2), seaMat(entry));   /* a ring: under the island there is no sea, the way back down crosses sea level inside the rock */ sea.position.y = SEA; sea.frustumCulled = false; gOut.add(sea);
    // terrace river + cascade
    const mT = lavaMat(Object.assign({ scale: 1.3, flow: [0.6, 0], hot: 0.62, width: 3, river: true }, NIGHT));
    const tr = new THREE.Mesh(lavaTongue(terraceRiver, (t) => 1.45 * (1 + 0.22 * Math.sin(t * 19) + 0.12 * Math.sin(t * 47)), () => new THREE.Vector3(0, 1, 0), 0.28), mT); tr.frustumCulled = false; gOut.add(tr);
    const cs = new THREE.Mesh(ribbon(cascade, (t) => 1.6 + t * 2.4, toSea), lavaMat(Object.assign({ fall: true, scale: 1.0, flow: [1.4, 0], hot: 0.88, width: 4 }, NIGHT))); cs.frustumCulled = false; gOut.add(cs);
    // boulders + obsidian on crater floor, ramp, flank
    const rnd = mulberry(77), bl = [], obl = [];
    for (let i = 0; i < exterior.length; i += 3 * 3) {
      for (let k = 0; k < 3; k++) { const a = rnd() * 6.28, d = 5 + rnd() * 24, x = exterior[i] + Math.cos(a) * d, z = exterior[i + 2] + Math.sin(a) * d; const [rd] = riverDist(x, z); if (rd < 2 || Math.hypot(x, z) < POND.r + 3) continue;
        if (Math.abs(terrainH(x + 1.2, z) - terrainH(x - 1.2, z)) + Math.abs(terrainH(x, z + 1.2) - terrainH(x, z - 1.2)) > 2.2) continue;
        const y = carve(x, terrainH(x, z), z), sc = 0.3 + rnd() * rnd() * 2.2 + (rnd() < 0.06 ? 1.2 : 0); const ob = rnd() < 0.2, s2 = ob ? 0.12 + sc * 0.16 : sc; (ob ? obl : bl).push({ x, y: y + s2 * 0.2, z, rx: rnd() * 0.5, ry: rnd() * 6, rz: rnd() * 0.5, sx: s2 * (0.8 + rnd() * 0.5), sy: s2, sz: s2 * (0.8 + rnd() * 0.5) }); }
    }
    { const bg = basaltRockGeo(1, 2, 6); gCr.add(instanced(bg, mRub, seatRocks(bg, offRide(bl), ground, { embed: 0.18, maxSlope: 0.75 }), F, { lift: 1 })); }
    // talus: angular rubble that has fallen from the cliffs, piled on the apron at the foot of the wall and on the benches
    { const tl = [], tr = mulberry(123), out3 = [0, 0, 0];
      for (let i = 0; i < 760; i++) { const a = tr() * 6.283, onBench = tr() < 0.12, r = onBench ? RF + (RR - RF) * (0.3 + tr() * 0.45) : RF - 1.5 + 7.5 * Math.pow(tr(), 1.4), x = Math.cos(a) * r, z = Math.sin(a) * r;
        const y0 = terrainH(x, z), y = carve(x, y0, z); if (y < y0 - 0.3) continue;                              // keep the ride ledge clear
        const sl = Math.abs(terrainH(x + 1, z) - terrainH(x - 1, z)) + Math.abs(terrainH(x, z + 1) - terrainH(x, z - 1)); if (sl > 2.6) continue;
        const sc = 0.14 + Math.pow(tr(), 3) * 0.55;
        tl.push({ x, y: y + sc * 0.22, z, rx: tr() * 6, ry: tr() * 6, rz: tr() * 6, sx: sc * (0.7 + tr() * 0.7), sy: sc * (0.5 + tr() * 0.6), sz: sc * (0.7 + tr() * 0.7), c: new THREE.Color().setScalar(0.7 + tr() * 0.6) }); }
      // rubble on the flanks of the ledge that carries the ride up the wall
      for (let i = 0; i < exterior.length; i += 3) { const ex = exterior[i], ez = exterior[i + 2], er = Math.hypot(ex, ez); if (er < RF - 5 || er > RR) continue;
        for (let k = 0; k < 5; k++) { const a = tr() * 6.283, d = 2.6 + tr() * 6.5, x = ex + Math.cos(a) * d, z = ez + Math.sin(a) * d, y = carve(x, terrainH(x, z), z), sc = 0.14 + Math.pow(tr(), 2.5) * 0.5;
          let dm = 1e9; for (let j = 0; j < exterior.length; j += 3) { const dd = Math.hypot(x - exterior[j], z - exterior[j + 2]); if (dd < dm) dm = dd; } if (dm < 2.4) continue;
          tl.push({ x, y: y + sc * 0.2, z, rx: tr() * 6, ry: tr() * 6, rz: tr() * 6, sx: sc * (0.7 + tr() * 0.7), sy: sc * (0.5 + tr() * 0.6), sz: sc * (0.7 + tr() * 0.7), c: new THREE.Color().setScalar(0.7 + tr() * 0.6) }); } }
      [[basaltRockGeo(29, 1, 5), tl.filter(t => t.sy < 0.26)], [basaltRockGeo(31, 2, 6), tl.filter(t => t.sy >= 0.26)]].forEach(([tgeo, set]) => {
        const kept = seatRocks(tgeo, offRide(set), ground, { maxSlope: 0.75 });
        const tm = instanced(tgeo, mRub, kept, F, { lift: 0.6, lk: 0.9 }), il = tm.geometry.attributes.aILight;
        kept.forEach((t, i) => { const r = Math.hypot(t.x, t.z) || 1; out3[0] = out3[1] = out3[2] = 0; bounce(t.x, t.y + 0.5, t.z, -t.x / r, 0.2, -t.z / r, out3, 0); il.array[i * 3] += out3[0] * 0.6; il.array[i * 3 + 1] += out3[1] * 0.6; il.array[i * 3 + 2] += out3[2] * 0.6; });
        gCr.add(tm); }); }
    { const og = boulderGeo(9, 0); gCr.add(instanced(og, mObs, seatRocks(og, offRide(obl), ground), F, { lift: 1 })); }
    // basalt column terrace + sea cliff + sea stacks
    const cl = [], cr = 0.86, dxh = cr * Math.sqrt(3), cRnd = mulberry(3), C0 = at((stopS[5] + S.tubeOut) / 2);
    const base = Ps.y - 2.3, cosA = toSea.x, sinA = toSea.z;
    for (let a = -50; a <= 50; a += dxh) for (let b = -50, row = 0; b <= 50; b += cr * 1.5, row++) {
      const lo = a + (row % 2) * dxh / 2, x = C0.x + toSea.x * b - toSea.z * lo, z = C0.z + toSea.z * b + toSea.x * lo;
      if (Math.hypot(x - C0.x, z - C0.z) > 50) continue;
      const ds = dSea(x, z), n = fbm3(x / 7, 0, z / 7, 2);
      let top = base + Math.floor((n + (cRnd() - 0.5) * 0.25) * 3) * 0.4;
      if (ds < -5) top += Math.min(10, Math.floor((-5 - ds) * 0.5 + n * 2) * 1.1);        // stepped column walls on the land side
      if (ds > 9) top -= Math.floor((ds - 9) * 0.9 + 1) * 1.6;                              // steps down into the sea
      if (ds > 16 && n > 0.15) top = SEA + 1 + n * 8;                                        // a few sea stacks
      let dmin = 1e9, ry = 0; for (let i = 0; i < terraceRiver.length; i++) { const q = terraceRiver[i], d = Math.hypot(x - q[0], z - q[2]); if (d < dmin) { dmin = d; ry = q[1]; } }
      if (dmin < 2.3) top = Math.min(top, ry - 0.55);
      let pmin = 1e9, py = 0; for (let i = 0; i < exterior.length; i += 3) { const d = Math.hypot(x - exterior[i], z - exterior[i + 2]); if (d < pmin) { pmin = d; py = exterior[i + 1]; } }
      if (pmin < 3.2) top = Math.min(top, py - 2.3 + (cRnd() - 0.5) * 0.2);
      if (top < SEA - 1.5) continue;
      let bot = SEA - 8;
      { let lo = 1e9, hi = -1e9; for (let i = 0; i < tunnel.length; i += 3) if ((x - tunnel[i]) ** 2 + (z - tunnel[i + 2]) ** 2 < 72.25) { lo = Math.min(lo, tunnel[i + 1] - 4.6); hi = Math.max(hi, tunnel[i + 1] + 8); }
        if (hi > -1e9) { if (hi < top - 0.5) bot = Math.max(bot, hi); else top = Math.min(top, lo); } }   // over a deep tunnel the column stands on its roof; over a shallow one it stops under its floor
      if (top < SEA - 1.5 || top - bot < 0.3) continue;
      const h = top - bot, k = 0.94 + cRnd() * 0.1;
      cl.push({ x, y: (top + bot) / 2, z, ry: Math.floor(cRnd() * 6) * 1.047 + 0.52, rx: (cRnd() - 0.5) * 0.03, rz: (cRnd() - 0.5) * 0.03, sx: cr * k, sy: h, sz: cr * k, c: new THREE.Color().setScalar(0.7 + cRnd() * 0.5) });
    }
    gFl.add(instanced(hexColumnGeo(), mCol, cl, F, { lift: 0.4, lk: 0.6 }));
    { const p = at(stopS[5]); let best = null, bd = 1e9; cl.forEach(c => { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d > 3 && d < bd && c.y + c.sy / 2 < p.y + 1) { bd = d; best = c; } }); if (best) anchor(gOut, best.x, best.y + best.sy / 2, best.z, 'columns', { radius: 1.5, range: 25 }); }
  }
  prog(0.7);
  /* ---------- SET 5: lava tube down the flank ---------- */
  const gTu = group(S.tubeIn - 12, S.tubeOut + 8);
  { const prof = (s) => { const k = sstep(S.tubeIn - 8, S.tubeIn + 6, s) * (1 - sstep(S.tubeOut - 4, S.tubeOut + 6, s)); return { rx: 5.6 + (1 - k) * 2, ry: 4.3 + (1 - k) * 0.5, cx: 1.0 * sideSign, cy: -0.4, floor: 2.1, amp: 0.7 + (1 - k) * 0.8, fx: [0, 0.95, 0.07], clampT: true, bench: 0.75 }; };
    const sw = sweepCave(curve, L, S.tubeIn - 12, S.tubeOut + 8, prof, 48, 1.1);
    { const pa = sw.geo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); let dm = 9, ry = 0;
        for (let k = 0; k < tubeRiver.length; k += 1) { const q = tubeRiver[k], d = Math.hypot(x - q[0], z - q[2]); if (d < dm) { dm = d; ry = q[1]; } }
        if (dm < 2.2 && y < ry + 0.6) pa.setY(i, Math.min(y, ry - 0.35 - 0.5 * (1 - dm / 2.2))); }
      sw.geo.computeVertexNormals(); }
    bakeLight(sw.geo, F); cutNearRide(sw.geo, curve, L, 1.9, S.tubeIn - 12, S.tubeIn + 25); cutNearRide(sw.geo, curve, L, 1.9, S.tubeOut - 25, S.tubeOut + 8); const m = new THREE.Mesh(sw.geo, mRock); m.frustumCulled = false; gTu.add(m);
    const rv = new THREE.Mesh(ribbon(tubeRiver, 1.25), lavaMat({ scale: 1.5, flow: [0.75, 0], hot: 0.55, width: 2.5, river: true })); rv.frustumCulled = false; gTu.add(rv);
    const rnd = mulberry(21), st = [], drips = [];
    sw.anchors.ceil.forEach((a) => { if (a.s < S.tubeIn + 4 || a.s > S.tubeOut - 4 || rnd() < 0.15) return; const h = 0.35 + rnd() * rnd() * 1.6; st.push({ x: a.x, y: a.y + 0.15, z: a.z, rx: (rnd() - 0.5) * 0.2, ry: rnd() * 6, rz: (rnd() - 0.5) * 0.2, sx: 0.7 + rnd() * 0.8, sy: h, sz: 0.7 + rnd() * 0.8 }); if (rnd() < 0.3) drips.push(a.x, a.y - h + 0.1, a.z, 2.5 + rnd() * 3, rnd(), a.y - h + 4.5 - (at(a.s).y - 2.4)); });
    sw.anchors.wall.forEach((a) => { if (a.s < S.tubeIn + 4 || a.s > S.tubeOut - 4 || rnd() < 0.6) return; if (a.y > at(a.s).y + 1) { const h = 0.2 + rnd() * 0.5; st.push({ x: a.x, y: a.y, z: a.z, rx: 0, ry: rnd() * 6, rz: 0, sx: 0.5 + rnd() * 0.4, sy: h, sz: 0.5 + rnd() * 0.4 }); } });
    gTu.add(instanced(stalactiteGeo(), mStal, st, F, { lift: -0.5, lk: 0.9 }));
    { const p = at(stopS[4] + 6); let best = null, bd = 1e9; st.forEach(c => { const d = Math.hypot(c.x - p.x, c.y - c.sy * 0.5 - p.y - 1.5, c.z - p.z); if (c.sy > 0.6 && d < bd) { bd = d; best = c; } }); if (best) anchor(gTu, best.x, best.y - best.sy * 0.5, best.z, 'stalactite', { radius: 0.9, range: 12 }); }
    { const p = at(stopS[4]); let best = tubeRiver[0], bd = 1e9; tubeRiver.forEach(q => { const d = Math.hypot(q[0] - p.x, q[2] - p.z); if (d < bd) { bd = d; best = q; } }); anchor(gTu, best[0], best[1] + 0.3, best[2], 'river', { radius: 1.3, range: 14 }); }
    const nd = drips.length / 6, dg = new THREE.BufferGeometry(), dp = new Float32Array(nd * 3), dd = new Float32Array(nd * 3);
    for (let i = 0; i < nd; i++) { dp.set(drips.slice(i * 6, i * 6 + 3), i * 3); dd.set([drips[i * 6 + 3], drips[i * 6 + 4], Math.max(0.5, at(S.tubeIn).y * 0 + drips[i * 6 + 5])], i * 3); }
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aD', new THREE.BufferAttribute(dd, 3));
    const dm = new THREE.Points(dg, dripMat()); dm.frustumCulled = false; gTu.add(dm);
    const ob = []; sw.anchors.floor.forEach((a, i) => { if (i % 3 || a.s < S.tubeIn || a.s > S.tubeOut) return; const p = at(a.s); const lat = (a.x - p.x) * sideAt(a.s).x * sideSign + (a.z - p.z) * sideAt(a.s).z * sideSign; if (lat > 1.2) return; ob.push({ x: a.x, y: a.y + 0.05, z: a.z, rx: rnd() * 3, ry: rnd() * 6, rz: rnd() * 3, sx: 0.15 + rnd() * 0.35, sy: 0.12 + rnd() * 0.25, sz: 0.15 + rnd() * 0.3 }); });
    { const keep = offRide(ob); if (keep.length) gTu.add(instanced(boulderGeo(5, 0), mObs, keep, F)); }
  }
  prog(0.8);
  /* ---------- SET 6: return through the rock + hot mantle fissure (olivine) ---------- */
  const gMa = group(S.caveIn - 10, L + 10);
  { const prof = (s) => { const kM0 = 0; const kM = sstep(S.mantle - 45, S.mantle - 15, s) * (1 - sstep(S.mantle + 20, S.mantle + 45, s)), kC = sstep(L - 40, L + 6, s), kE = 1 - sstep(S.caveIn, S.caveIn + 14, s);
      return { rx: 4.2 - 1.3 * kM + 4 * kC + 2 * kE, ry: 4.5 + 3.2 * kM + 3 * kC + 1.5 * kE, cx: 0, cy: 0.5 + 2 * kM, floor: 3.2 + 1.2 * kM, amp: 1.2 + 0.4 * kM, fx: [0, 0.4 + 0.4 * kM, 0.65 * kM], clampT: kE > 0, bench: 0.3 * (1 - kM) }; };
    const sw = sweepCave(curve, L, S.caveIn - 8, L + 8, prof, 48, 1.25);
    bakeLight(sw.geo, F); cutNearRide(sw.geo, curve, L, 1.9, S.caveIn - 8, S.caveIn + 30); const m = new THREE.Mesh(sw.geo, mRock); m.frustumCulled = false; gMa.add(m);
    const crack = []; for (let s = S.mantle - 40; s < S.mantle + 40; s += 2) { const p = at(s); crack.push([p.x, p.y - prof(s).floor + 0.5 + 0.12, p.z]); }
    const cm = new THREE.Mesh(ribbon(crack, (t) => 0.4 + 0.5 * Math.sin(t * Math.PI)), lavaMat({ scale: 2.2, flow: [0.25, 0], hot: 0.66, width: 1.2 })); cm.frustumCulled = false; gMa.add(cm);
    const rnd = mulberry(31), ol = [], q = new THREE.Quaternion(), n = new THREE.Vector3();
    const pc = sw.geo.attributes.position, nc = sw.geo.attributes.normal, near = (x, y, z) => { let b = 0, bd = 1e9; for (let i = 0; i < pc.count; i += 1) { const d = (pc.getX(i) - x) ** 2 + (pc.getY(i) - y) ** 2 + (pc.getZ(i) - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    sw.anchors.wall.concat(sw.anchors.ceil).forEach(a => { if (Math.abs(a.s - S.mantle) > 42 || rnd() < 0.35) return;
      const vi = near(a.x, a.y, a.z); n.set(nc.getX(vi), nc.getY(vi), nc.getZ(vi)).normalize();          // mesh normal: faces into the cave
      const t1 = new THREE.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : Y).normalize(), t2 = new THREE.Vector3().crossVectors(n, t1);
      for (let k = 0; k < 5; k++) { const qq = new THREE.Quaternion().setFromUnitVectors(Y, n.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.9)).normalize()); const sc = 0.04 + rnd() * rnd() * 0.12;
        const u1 = (rnd() - 0.5) * 0.7, u2 = (rnd() - 0.5) * 0.7, sy = sc * (1.5 + rnd() * 2), bx = pc.getX(vi) + t1.x * u1 + t2.x * u2 - n.x * 0.12, by = pc.getY(vi) + t1.y * u1 + t2.y * u2 - n.y * 0.12, bz = pc.getZ(vi) + t1.z * u1 + t2.z * u2 - n.z * 0.12;
        ol.push({ x: bx, y: by, z: bz, q: qq, sx: sc, sy: sy + 0.12, sz: sc, c: new THREE.Color().setHSL(0.21 + rnd() * 0.06, 0.45, 0.22 + rnd() * 0.3) }); } });
    if (ol.length) { gMa.add(instanced(crystalGeo(6, 0.45), mOliv, ol, F, { lk: 0.9 })); const p = at(stopS[6]); let best = ol[0], bd = 1e9; ol.forEach(c => { const d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (d < bd) { bd = d; best = c; } }); anchor(gMa, best.x, best.y, best.z, 'olivine', { radius: 1.0, range: 14 }); }
  }
  prog(0.88);

  /* ---------- effects: smoke and steam cards, flames, glow, embers, ash (one draw call each system) ---------- */
  const steam = spriteSystem(smokeN, false), flames = spriteSystem(smokeN, true);
  const warm = (k) => [1.0 * k, 0.36 * k, 0.1 * k];
  // chamber: low rolling fume off the lake (underlit orange) + shore vents
  steam.add({ x: 0, y: CH.lake + 1, z: 0, n: 30, spread: 72, rise: 0.8, life: 22, s0: 9, s1: 20, warm: warm(0.9), cool: [0.05, 0.036, 0.032], wf: 1.1, a: 0.2 });
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r = 38; steam.add({ x: Math.cos(a) * r, y: CH.lake + 0.3, z: Math.sin(a) * r, n: 6, spread: 3, rise: 1.3, life: 14, s0: 4, s1: 11, warm: warm(1.0), cool: [0.1, 0.085, 0.08], wf: 0.7, a: 0.4 }); }
  // shaft: gas rising around the column
  steam.add({ x: 0, y: -80, z: 0, n: 22, spread: 22, rise: 2.0, life: 18, s0: 5, s1: 10, warm: warm(0.8), cool: [0.07, 0.05, 0.042], wf: 0.6, a: 0.22 });
  // gallery fumaroles: a white jet that rolls over into a slow billow, lit warm from the throat
  gallery.forEach((v, i) => {
    steam.add({ x: v.x, y: v.y + 0.4, z: v.z, n: 14, spread: 0.6, rise: 2.4, life: 6, s0: 0.7, s1: 3.6, warm: [0.75, 0.56, 0.36], cool: [0.36, 0.36, 0.35], wf: 0.3, a: 0.55 });
    steam.add({ x: v.x, y: v.y + 2.2, z: v.z, n: 5, spread: 2.0, rise: 0.7, life: 14, s0: 4, s1: 9, warm: [0.4, 0.37, 0.28], cool: [0.22, 0.22, 0.21], wf: 0.3, a: 0.24 });
    if (i % 2 === 0) flames.add({ x: v.x, y: v.y + 0.55, z: v.z, n: 8, spread: 0.6, rise: 0.5, life: 2.4, s0: 0.9, s1: 0.5, warm: [0.14, 0.34, 1.5], cool: [0.03, 0.07, 0.6], wf: 0.7, a: 0.5 }); });
  steam.add({ x: at(S.gallery).x, y: at(S.gallery).y + 3, z: at(S.gallery).z, n: 10, spread: 40, rise: 0.2, life: 22, s0: 10, s1: 16, warm: [0.3, 0.27, 0.18], cool: [0.2, 0.2, 0.18], wf: 0.6, a: 0.12 });
  // crater: pond fume + the ash plume: moonlit grey-blue on top, lit orange from the lava underneath
  steam.add({ x: 0, y: POND.y + 0.3, z: 0, n: 14, spread: 18, rise: 1.5, life: 11, s0: 5, s1: 12, warm: warm(1.3), cool: [0.07, 0.072, 0.082], wf: 0.8, a: 0.3 });
  steam.add({ x: 0, y: 10, z: 0, n: 34, spread: 14, rise: 5.5, life: 44, s0: 18, s1: 62, warm: warm(1.35), cool: [0.075, 0.085, 0.115], wf: 0.5, a: 0.72 });
  // splash pools at the feet of the cascades
  steam.add({ x: cascFoot.x, y: cascFoot.y + 0.2, z: cascFoot.z, n: 9, spread: 1.4, rise: 1.5, life: 8, s0: 2.2, s1: 6, warm: warm(1.4), cool: [0.11, 0.11, 0.125], wf: 0.75, a: 0.38 });
  falls.forEach(f => { if (f.foot) steam.add({ x: f.foot[0], y: CH.lake + 0.2, z: f.foot[2], n: 8, spread: 1.8, rise: 1.4, life: 9, s0: 2.5, s1: 7, warm: warm(1.3), cool: [0.08, 0.065, 0.06], wf: 0.8, a: 0.36 }); });
  wallFlow.forEach((q, i) => { if (i % 8 === 1) steam.add({ x: q[0], y: q[1] + 0.2, z: q[2], n: 3, spread: 1.5, rise: 1.0, life: 10, s0: 2.2, s1: 5.5, warm: warm(1.0), cool: [0.07, 0.072, 0.085], wf: 0.7, a: 0.28 }); });
  // flank rivers: wisps
  RIVERS.forEach(rv => rv.pts.forEach((q, i) => { if (i % 9 === 3) steam.add({ x: q[0], y: terrainH(q[0], q[1]) + 0.4, z: q[1], n: 3, spread: 4, rise: 1.0, life: 11, s0: 3, s1: 7, warm: warm(0.7), cool: [0.06, 0.063, 0.078], wf: 0.6, a: 0.26 }); }));
  // ocean entry: lava meets water. A boiling white base and a towering laze plume, white in the moonlight, orange underneath
  steam.add({ x: entry.x, y: SEA + 0.3, z: entry.z, n: 16, spread: 7, rise: 2.4, life: 7, s0: 4, s1: 11, warm: [1.3, 0.62, 0.28], cool: [0.27, 0.28, 0.31], wf: 0.55, a: 0.6 });
  steam.add({ x: entry.x, y: SEA + 3, z: entry.z, n: 26, spread: 14, rise: 3.0, life: 28, s0: 11, s1: 39, warm: warm(1.1), cool: [0.17, 0.185, 0.225], wf: 0.35, a: 0.62 });
  // tube: river fume
  tubeRiver.forEach((q, i) => { if (i % 8 === 2) steam.add({ x: q[0], y: q[1] + 0.1, z: q[2], n: 2, spread: 1.5, rise: 0.45, life: 9, s0: 1.4, s1: 3.2, warm: warm(0.9), cool: [0.06, 0.042, 0.036], wf: 0.7, a: 0.24 }); });
  // mantle: warm haze
  for (let s = S.mantle - 30; s < S.mantle + 30; s += 12) { const p = at(s); steam.add({ x: p.x, y: p.y - 3.2, z: p.z, n: 3, spread: 3, rise: 0.5, life: 10, s0: 2.4, s1: 4.6, warm: warm(1.0), cool: [0.07, 0.022, 0.015], wf: 0.8, a: 0.2 }); }
  scene.add(steam.finish()); scene.add(flames.finish());

  // soft glow around the hottest places
  const hot = (grp, list) => { const n = list.length, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), pos = new Float32Array(n * 3), sz = new Float32Array(n * 2), col = new Float32Array(n * 3);
    g.index = q.index; g.attributes.position = q.attributes.position;
    list.forEach((h, i) => { pos.set(h.slice(0, 3), i * 3); sz.set(h.slice(3, 5), i * 2); col.set([h[5], h[5] * 0.27, h[5] * 0.045], i * 3); });
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(sz, 2)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); g.instanceCount = n;
    const m = new THREE.Mesh(g, haloM); m.frustumCulled = false; m.renderOrder = 9; grp.add(m); };
  const haloM = haloMat();
  const along = (pts, every, lift, w, h, k) => pts.filter((q, i) => i % every === 0).map(q => [q[0], q[1] + lift, q[2], w, h, k]);
  { const l = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3, r = i % 2 ? 36 : 16; l.push([Math.cos(a) * r, CH.lake + 1, Math.sin(a) * r, 20, 7, 0.085]); }
    falls.slice(0, 2).forEach(f => { l.push(...along(f.fp.filter(q => q[1] > CH.lake), 7, 0, 3.2, 4.5, 0.1)); if (f.foot) l.push([f.foot[0], CH.lake + 0.5, f.foot[2], 8, 4, 0.22]); });
    hot(gCh, l); }
  hot(gCr, [...along(wallFlow, 4, 0.3, 2.6, 2.0, 0.09), [cascFoot.x, cascFoot.y + 0.5, cascFoot.z, 6, 3.4, 0.24]]);
  hot(gOut, [[0, 5.5, 0, 9, 13, 0.21], [0, 1.2, 0, 18, 6, 0.17], [0, 2, 0, 3.5, 5, 0.16], ...along(terraceRiver, 4, 0.4, 3.6, 1.8, 0.09), ...along(cascade, 4, 0, 5, 4, 0.11), [entry.x, SEA + 4, entry.z, 22, 13, 0.2]]);
  hot(gTu, along(tubeRiver, 5, 0.2, 2.6, 1.1, 0.07));

  // embers carried up on the heat above the lava (anchored to their source, not to the rider)
  { const groups = [[gCh, []], [gCr, []]], r = mulberry(61);
    const plume = (grp, x, y, z, n, spread, rise, life) => { const l = groups.find(q => q[0] === grp)[1]; for (let i = 0; i < n; i++) l.push([x, y, z, r(), life * (0.6 + 0.8 * r()), rise * (0.5 + r()), r(), spread]); };
    for (let i = 0; i < 9; i++) { const a = i * 2.4, rr = 8 + (i * 13) % 34; plume(gCh, Math.cos(a) * rr, CH.lake + 0.3, Math.sin(a) * rr, 26, 7, 1.8, 9); }
    falls.slice(0, 2).forEach(f => { if (f.foot) plume(gCh, f.foot[0], CH.lake + 0.4, f.foot[2], 50, 2, 1.8, 7); });
    plume(gCr, 0, POND.y + 0.5, 0, 220, 9, 2.6, 10); plume(gCr, 0, POND.y + 3, 0, 90, 3, 3.6, 8); plume(gCr, cascFoot.x, cascFoot.y + 0.4, cascFoot.z, 60, 1.6, 1.6, 6);
    wallFlow.forEach((q, i) => { if (i % 5 === 2) plume(gCr, q[0], q[1] + 0.3, q[2], 8, 1, 1.1, 5); });
    const em = emberMat();
    groups.forEach(([grp, l]) => { const g = new THREE.BufferGeometry(), p = new Float32Array(l.length * 3), e = new Float32Array(l.length * 4), sp = new Float32Array(l.length);
      l.forEach((q, i) => { p.set(q.slice(0, 3), i * 3); e.set(q.slice(3, 7), i * 4); sp[i] = q[7]; });
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 4)); g.setAttribute('aSpread', new THREE.BufferAttribute(sp, 1));
      const m = new THREE.Points(g, em); m.frustumCulled = false; grp.add(m); }); }
  const embers = new THREE.Points(motesGeo(420, 0.035), moteMat({ c1: [1.4, 0.16, 0.01], c2: [2.6, 1.1, 0.2], additive: true, dir: 0.55, box: 30, cool: true })); embers.frustumCulled = false; scene.add(embers);
  const ash = new THREE.Points(motesGeo(1100, 0.045), moteMat({ c1: [0.09, 0.088, 0.09], c2: [0.34, 0.33, 0.33], additive: false, dir: -0.3, box: 26 })); ash.frustumCulled = false; scene.add(ash);
  // heat haze: a few faint veils drifting up over the hottest lava (big, few, faded near the eye)
  const haze = (grp, x, y, z, w, h, ry, k, rep) => { const g = new THREE.PlaneGeometry(w, h, 6, 4); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, shimmerMat(k, hazeN, rep)); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 7; grp.add(m); return m; };
  haze(gCh, 0, CH.lake + 0.3, 0, 70, 14, 0.3, 0.07, [4, 1]); haze(gCh, 0, CH.lake + 0.3, 0, 70, 14, 1.9, 0.07, [4, 1]);
  haze(gOut, 0, POND.y + 0.3, 0, 24, 10, 0.8, 0.09, [2, 1]); haze(gOut, 0, POND.y + 0.3, 0, 24, 10, 2.4, 0.09, [2, 1]);
  { const q = cascade[8]; haze(gOut, q[0], q[1] - 4, q[2], 14, 18, Math.atan2(toSea.x, toSea.z) + Math.PI / 2, 0.08, [1.5, 1.5]); }
  { const s4 = stopS[4] + 8, p = at(s4), tg = tan(s4), sd = sideAt(s4); haze(gTu, p.x + sd.x * 2.3 * sideSign, p.y - 2.3, p.z + sd.z * 2.3 * sideSign, 16, 3, Math.atan2(tg.x, tg.z) - Math.PI / 2, 0.08, [3, 0.6]); }
  { const p = at(S.mantle), tg = tan(S.mantle); haze(gMa, p.x, p.y - 3.4, p.z, 30, 4.5, Math.atan2(tg.x, tg.z) - Math.PI / 2, 0.1, [4, 0.7]); }
  // night sky + stars (follow the rider, drawn after opaque walls)
  const gSky = group(S.vent - 25, S.caveIn + 20, 95);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(370, 40, 20), skyMat(smokeN)); sky.renderOrder = 5; sky.frustumCulled = false; gSky.add(sky);
  sky.material.uniforms.uGlowDir.value.set(0, 0.05, 0);
  sky.material.uniforms.uMoon.value.set(toSea.x * 0.8 + Ts.x * 0.5, 0.5, toSea.z * 0.8 + Ts.z * 0.5).normalize(); moonDir.copy(sky.material.uniforms.uMoon.value);
  const stars = new THREE.Points(starsGeo(2200, 360), starMat()); stars.renderOrder = 6; stars.frustumCulled = false; gSky.add(stars);
  prog(0.95);

  /* ---------- mood keyframes along the ride (fog, lights, motes) ---------- */
  // [s, fog r,g,b (linear), density, hemi, embers, ash, localLightI, mode, heroI]
  const night = [0.026, 0.03, 0.046];
  const K = [
    [0, 0.0192, 0.0070, 0.0028, 0.0095, 0, 0.55, 0, 0, 0],
    [S.shaftIn - 10, 0.0175, 0.0063, 0.0024, 0.011, 0, 0.6, 0, 0, 0],
    [S.shaftIn + 10, 0.0158, 0.0056, 0.0021, 0.013, 0, 0.7, 0, 2200, 3],
    [S.shaftOut - 4, 0.0140, 0.0052, 0.0021, 0.015, 0, 0.6, 0, 2200, 3],
    [S.shaftOut + 12, 0.0105, 0.0045, 0.0024, 0.026, 0, 0.3, 0, 120, 1],
    [S.galleryIn + 4, 0.036, 0.032, 0.021, 0.028, 0.06, 0.12, 0, 260, 1],
    [S.gallery + 30, 0.034, 0.03, 0.02, 0.028, 0.06, 0.12, 0, 260, 1],
    [S.vent - 22, 0.0105, 0.0042, 0.0021, 0.03, 0, 0.35, 0, 120, 1],
    [S.vent - 4, 0.0070, 0.0042, 0.0042, 0.016, 0.3, 0.5, 0.2, 90, 1],
    [S.vent + 14, ...night, 0.0055, 0.6, 0.65, 0.6, 0, 0],
    [S.tubeIn - 4, ...night, 0.005, 0.7, 0.5, 0.5, 0, 0],
    [S.tubeIn + 14, 0.0123, 0.0038, 0.0017, 0.028, 0.12, 0.3, 0.05, 160, 2],
    [S.tubeOut - 8, 0.0123, 0.0038, 0.0017, 0.028, 0.12, 0.3, 0.05, 160, 2],
    [S.tubeOut + 8, ...night, 0.0042, 1, 0.45, 0.45, 0, 0],
    [S.caveIn - 2, ...night, 0.0045, 1, 0.4, 0.4, 0, 0],
    [S.caveIn + 14, 0.0070, 0.0028, 0.0014, 0.034, 0.05, 0.2, 0, 90, 1],
    [S.mantle - 34, 0.0262, 0.0049, 0.0014, 0.024, 0, 0.85, 0, 170, 1],
    [S.mantle + 34, 0.0262, 0.0049, 0.0014, 0.024, 0, 0.85, 0, 170, 1],
    [L - 30, 0.0140, 0.0049, 0.0021, 0.02, 0, 0.5, 0, 90, 1],
    [L, 0.0192, 0.0070, 0.0028, 0.0095, 0, 0.55, 0, 0, 0]
  ].sort((a, b) => a[0] - b[0]);
  const HERO = [
    { p: new THREE.Vector3(0, CH.lake + 5, 0), c: new THREE.Color(1, 0.4, 0.13), I: 2200, a: L - 30, b: S.shaftIn + 30 },
    { p: gallery[2].clone().add(new THREE.Vector3(0, 2.5, 0)), c: new THREE.Color(1, 0.6, 0.3), I: 650, a: S.galleryIn - 20, b: S.gallery + 40 },
    { p: new THREE.Vector3(0, 5, 0), c: new THREE.Color(1, 0.42, 0.12), I: 1100, dist: 50, a: S.vent - 25, b: S.tubeIn + 20 },
    { p: entry.clone().add(new THREE.Vector3(0, 8, 0)), c: new THREE.Color(1, 0.38, 0.1), I: 2600, a: S.tubeOut - 20, b: S.caveIn + 20 }
  ];
  const fogC = new THREE.Color(), bg = new THREE.Color(), rp = new THREE.Vector3(), rt = new THREE.Vector3(), rs = new THREE.Vector3(), camW = new THREE.Vector3();
  if (!(scene.background && scene.background.isColor)) scene.background = new THREE.Color();
  if (!scene.fog || !scene.fog.isFogExp2) scene.fog = new THREE.FogExp2(0x000000, 0.01);
  const kv = new Float32Array(10); let modeFade = 1;
  function mood(s) {
    let i = 0; while (i < K.length - 2 && K[i + 1][0] <= s) i++;
    const a = K[i], b = K[i + 1], t = clamp((s - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1);
    for (let k = 1; k < 10; k++) kv[k] = a[k] + (b[k] - a[k]) * t;
    kv[9] = t < 0.5 ? a[9] : b[9];
    modeFade = a[9] !== b[9] ? Math.abs(t - 0.5) * 2 : 1; kv[8] *= modeFade;     // fade the local light out and in when it changes mode
  }

  ENC = [(S.vent + 2) / L, (S.tubeIn + 2) / L, (S.tubeOut - 2) / L, (S.caveIn + 2) / L];
  if (ctx.game && typeof ctx.game.target === 'function') TG.forEach(([o, opt]) => { try { ctx.game.target(o, opt); } catch (e) { /* older engine: skip this target */ } });
  prog(1);
  window.__volcano = { S, L, stopS, scene, ash, embers, gOut, gCr, ground, dbg: { tubeRiver, sideSign, stop4: at(stopS[4]).toArray(), side4: sideAt(stopS[4]).toArray() }, look(yaw, pitch = 0) { camera.rotation.set(pitch, yaw, 0, 'YXZ'); } };

  return {
    cullables,
    update(dt, t, u, riderVel) {
      U.time.value = t;
      const s = u * L; mood(s);
      bg.setRGB(kv[1], kv[2], kv[3]); scene.background.copy(bg); scene.fog.color.copy(bg); scene.fog.density = kv[4];
      hemi.intensity = kv[5] * 5.5;
      embers.material.uniforms.uDensity.value = kv[6]; ash.material.uniforms.uDensity.value = kv[7];
      camera.getWorldPosition(camW);
      embers.material.uniforms.uCam.value.copy(camW); ash.material.uniforms.uCam.value.copy(camW);
      sky.position.copy(camW); stars.position.copy(camW);
      // local lava light near the rider
      curve.getPointAt(u, rp); curve.getTangentAt(u, rt); rs.crossVectors(rt, Y).normalize();
      const mode = kv[9];
      if (mode === 3) L1.position.set(0, rp.y + 1, 0);
      else if (mode === 2) L1.position.set(rp.x + rs.x * 2.3 * sideSign, rp.y - 1.6, rp.z + rs.z * 2.3 * sideSign);
      else L1.position.set(rp.x, rp.y - 3.2, rp.z);
      // outdoors the local light becomes the moon: far away, cool, steady
      if (mode === 0) { L1.position.copy(camW).addScaledVector(moonDir, 400); L1.color.setRGB(0.62, 0.72, 1.0); L1.distance = 0; L1.intensity = 160000 * 1.2 * sstep(0.3, 0.6, kv[5]) * modeFade; }
      else { L1.color.setRGB(1, 0.45, 0.17); L1.distance = 45; L1.intensity = kv[8] * 0.9 * (0.92 + 0.08 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1.0)); }   // slow (< 0.2 Hz), +-8 % L1.distance = mode === 3 ? 30 : 22;
      // hero light: strongest set anchor in range, faded at the edges of its range
      let best = null, bw = 0;
      for (let i = 0; i < HERO.length; i++) { const h = HERO[i]; if (!inRange(s, h.a, h.b, 0)) continue; const w = Math.min(sstep(0, 25, wrapS(s - h.a)), sstep(0, 25, wrapS(h.b - s))); if (w > bw) { bw = w; best = h; } }
      if (best) { L2.position.copy(best.p); L2.color.copy(best.c); L2.distance = best.dist || 140; L2.intensity = best.I * bw * (0.94 + 0.06 * Math.sin(t * 0.7)); } else L2.intensity = 0;
      U.lightMul.value = 0.96 + 0.04 * Math.sin(t * 0.45);
    }
  };
}

/* ---------- small helpers ---------- */
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function spriteSystem(tex, additive) {
  const items = [], r = mulberry(additive ? 9 : 4);
  return {
    add(e) { for (let i = 0; i < e.n; i++) items.push([e.x, e.y, e.z, (i + r() * 0.8) / e.n, e.life * (0.9 + 0.2 * r()), e.rise * (0.8 + 0.4 * r()), e.spread, e.s0, e.s1, e.wf, e.a, ...e.warm, ...e.cool]); },
    finish() {
      const g = new THREE.InstancedBufferGeometry(), q = new THREE.CircleGeometry(0.5, 8); g.index = q.index; g.attributes.position = q.attributes.position;   // octagon: trims the empty corners
      const n = items.length, o = new Float32Array(n * 3), p = new Float32Array(n * 4), s = new Float32Array(n * 4), w = new Float32Array(n * 3), c = new Float32Array(n * 3);
      items.forEach((it, i) => { o.set(it.slice(0, 3), i * 3); p.set([it[3], it[4], it[5], it[6]], i * 4); s.set([it[7], it[8], it[9], it[10]], i * 4); w.set(it.slice(11, 14), i * 3); c.set(it.slice(14, 17), i * 3); });
      g.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(o, 3)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
      g.setAttribute('aWarm', new THREE.InstancedBufferAttribute(w, 3)); g.setAttribute('aCool', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n;
      const m = new THREE.Mesh(g, spriteMat(tex, additive)); m.frustumCulled = false; m.renderOrder = 8; return m;
    }
  };
}
function motesGeo(n, size) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), e = new Float32Array(n * 4), r = mulberry(n);
  for (let i = 0; i < n; i++) { p.set([r(), r(), r()], i * 3); e.set([r(), 0.4 + r() * 1.2, r(), size * (0.5 + r())], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 4)); return g;
}
function starsGeo(n, R) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n * 2), r = mulberry(99);
  for (let i = 0; i < n; i++) { const y = r() * 1.05 - 0.05, a = r() * 6.283, h = Math.sqrt(1 - y * y); p.set([Math.cos(a) * h * R, y * R, Math.sin(a) * h * R], i * 3); s.set([0.25 + r() ** 3 * 1.2, r() * 2], i * 2); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 2)); return g;
}

// LookInsideVR v2 — "Inside a Tree". You are a drop of water: soil -> root -> xylem -> rings & bark -> leaf -> stoma -> canopy -> rain.
// Contract: WORLD-API.md. Everything here is built in code (procedural textures and geometry; no downloads).
import * as THREE from 'three';
import { buildPath, MARKS } from './path.js';
import { makeTextures } from './tex.js';
import { reseed } from './util.js';
import { buildUnder } from './sets/under.js';
import { buildXylem } from './sets/xylem.js';
import { buildBark } from './sets/bark.js';
import { buildLeaf } from './sets/leaf.js';
import { buildCanopy } from './sets/canopy.js';

// u -> look (fog, lights, exposure). Colours are hex, intensities physical-ish (three r160, useLegacyLights off).
const KEYS = [
  // u      fog       dens   hemiSky   hemiGnd   hemiI dirCol    dirI pointI exp
  [0.000, 0x1d140c, 0.050, 0x8a6a48, 0x1a120a, 0.5, 0xffcf8a, 0.8, 3.0, 1.15],
  [0.035, 0x21160d, 0.034, 0x9a7650, 0x1a120a, 0.7, 0xffcf8a, 1.6, 6.0, 1.2],
  [0.130, 0x24170c, 0.036, 0x9a7650, 0x1a120a, 0.7, 0xffcf8a, 1.2, 6.0, 1.2],
  [0.165, 0x2c1d0f, 0.050, 0x8a6030, 0x1a120a, 0.5, 0xffb870, 0.6, 5.0, 1.2],
  [0.200, 0x4a3a20, 0.024, 0xffe3b0, 0x3a2a18, 0.8, 0xffd28a, 2.6, 2.5, 1.15],
  [0.310, 0x4f3c20, 0.026, 0xffe3b0, 0x3a2a18, 0.8, 0xffd28a, 2.6, 2.5, 1.15],
  [0.350, 0x3b2a17, 0.032, 0xffd9a8, 0x2a1c10, 0.7, 0xffc98a, 2.0, 4.0, 1.2],
  [0.395, 0x5a4a32, 0.026, 0xdfe8ff, 0x3a2c1c, 0.8, 0xfff0d0, 2.6, 1.5, 1.1],
  [0.420, 0xa9bcb8, 0.016, 0xcfe6ff, 0x4a3a28, 1.0, 0xfff0d0, 3.2, 0.0, 1.0],
  [0.455, 0x8b9a6a, 0.028, 0xcfe6ff, 0x4a3a28, 0.9, 0xfff0d0, 2.6, 0.5, 1.05],
  [0.490, 0x3e6030, 0.032, 0xe8f4d8, 0x2a3020, 0.7, 0xfff8e0, 2.2, 1.5, 1.0],
  [0.520, 0x2e4c28, 0.026, 0xeef4e0, 0x2a3020, 0.7, 0xfff8e0, 2.4, 1.0, 0.95],
  [0.700, 0x2a4626, 0.030, 0xe0f0d0, 0x22301c, 0.7, 0xfff8e0, 2.0, 1.5, 1.0],
  [0.752, 0x2c4828, 0.030, 0xe0f0d0, 0x22301c, 0.7, 0xfff2c8, 2.2, 1.0, 1.0],
  [0.772, 0xf2eedc, 0.050, 0xffffff, 0x9aa080, 1.2, 0xfff0c8, 3.0, 0.0, 0.95],
  [0.800, 0xd8e2dc, 0.022, 0xa8d0ff, 0x4a5a22, 0.9, 0xffe2a8, 3.4, 0.0, 0.92],
  [0.830, 0xb8cfdc, 0.008, 0xa8d0ff, 0x4a5a22, 0.9, 0xffe2a8, 3.4, 0.0, 0.9],
  [0.905, 0xc8d8e4, 0.009, 0xc0dcff, 0x5a6a3a, 1.0, 0xfff0d0, 3.4, 0.0, 0.92],
  [0.935, 0xdfe5ea, 0.030, 0xe8f0ff, 0x6a7080, 1.0, 0xf0f4ff, 2.0, 0.0, 1.0],
  [0.965, 0x8a949c, 0.055, 0xb0bcc8, 0x3a3a3a, 0.8, 0xd0dcff, 1.0, 0.0, 1.05],
  [0.990, 0x2a2018, 0.060, 0x8a6a48, 0x1a120a, 0.5, 0xffcf8a, 0.8, 2.0, 1.15],
  [1.000, 0x1d140c, 0.050, 0x8a6a48, 0x1a120a, 0.5, 0xffcf8a, 0.8, 3.0, 1.15]
];
// key-light direction per zone (unit vector pointing TOWARD the light), blended by u
const SUNS = [[0.0, [0.25, 1, -0.2]], [0.17, [0.25, 1, -0.2]], [0.2, [0, 0, 0]], [0.36, [0, 0, 0]], [0.4, [0, 0, 0]], [0.46, [0, 0, 0]], [0.49, [0.15, 1, 0.1]], [0.74, [0.15, 1, 0.1]], [0.77, [0, 0, 0]], [0.95, [0, 0, 0]], [0.98, [0.25, 1, -0.2]], [1.0, [0.25, 1, -0.2]]];

function envScene(top, mid, bot, blobs) {
  const s = new THREE.Scene(); const g = new THREE.SphereGeometry(10, 32, 16); const c = [];
  const ct = new THREE.Color(top), cm = new THREE.Color(mid), cb = new THREE.Color(bot), tmp = new THREE.Color();
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) tmp.copy(cm).lerp(ct, Math.pow(y, 0.7)); else tmp.copy(cm).lerp(cb, Math.pow(-y, 0.6)); c.push(tmp.r, tmp.g, tmp.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  blobs.forEach(([dir, col, k, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) })); m.position.set(...dir).normalize().multiplyScalar(8); s.add(m); });
  return s;
}

export default {
  ownsScene: true,
  // engine needs particles[0] for the optional 'my cell' view (particles: [] crashes app.js line ~250); a few fellow drops ride along
  particles: [{ type: 'drop', count: 10, size: 0.12, color: 0x9fe0ff, opacity: 0.85, emissive: 0x1f6fb0, emissiveIntensity: 0.5, rough: 0.1 }],
  path: () => buildPath(),
  tubeRadius: 3.2, chamberRadius: 9,
  fog: '#1d140c', fogDensity: 0.05,
  introBody: 'Trees move enormous amounts of water from their roots to their leaves without a single pump. Ride along from the dark soil, up a glass-like xylem pipe, through a leaf and out into the sunny treetops.',
  stops: [
    { title: 'Soil and root hairs',
      facts: ['Roots soak up water through millions of tiny root hairs. Each one is part of a single cell that grows out sideways.',
        'Water moves into the root by osmosis, from the wetter soil toward the drier inside of the root.',
        'Roots also take in dissolved minerals like nitrogen, phosphorus and potassium.',
        'Many trees team up with fungi underground. The fungi help gather water and nutrients in exchange for sugar from the tree.'],
      fun: "It's dark, damp and crowded down here. My kind of party." },
    { title: 'The xylem highway',
      facts: ['Xylem is a bundle of hollow tubes. They are made from cells that died and left open pipes behind.',
        'No pump pushes water up. It gets pulled up as water evaporates from the leaves. This is called transpiration.',
        'Water molecules cling to each other (cohesion) and to the tube walls (adhesion), so they form an unbroken chain.',
        'Some xylem tubes have spiral or ring-shaped thickenings in their walls. Like the spiral in a vacuum hose, they help keep the tube from collapsing.',
        'This pull can lift water over 100 meters (330 feet) to the tops of the tallest coast redwoods.'],
      fun: 'Going up! No elevator, no stairs, just teamwork.' },
    { title: 'Rings and bark',
      facts: ['A tree grows wider each year by adding a new layer of wood just under the bark.',
        'In places with seasons, each year usually leaves one visible ring. Counting rings estimates a tree\'s age.',
        'Rays are thin ribbons of living cells that run from the middle of the trunk out toward the bark, moving water and food sideways.',
        'Phloem, a living layer just under the bark, carries sugar made in the leaves down to the roots.',
        'Bark protects the tree from insects, disease, weather and even fire. Mosses and lichens often live on it.'],
      fun: 'Tree birthdays are written in wood. No candles, thank goodness.' },
    { title: 'Inside a leaf',
      facts: ['Leaf cells are packed with chloroplasts, tiny green structures where photosynthesis happens.',
        'Using energy from sunlight, they turn carbon dioxide and water into sugar and release oxygen.',
        'Chlorophyll looks green because it absorbs mostly red and blue light and reflects green light.',
        'Photosynthesis by plants, algae and tiny ocean life makes the oxygen we breathe.'],
      fun: 'Sunlight in, sugar out. Plants have run on solar power forever.' },
    { title: 'Stomata: the exit doors',
      facts: ['Stomata are tiny pores, mostly on the underside of leaves. Two guard cells open and close each one.',
        'They let carbon dioxide in and let oxygen and water vapor out.',
        'A large oak tree can release about 40,000 gallons of water into the air in a year.',
        'On hot, dry days plants close their stomata to save water.'],
      fun: 'This is my stop. Time to evaporate. See you in the clouds!' },
    { title: 'Up into the clouds',
      facts: ['Water vapor rises, cools and condenses onto tiny specks of dust, forming cloud droplets.',
        'When droplets join together and get heavy enough, they fall as rain or snow.',
        'Earth\'s water keeps cycling. The water in your glass has been moving around the planet for billions of years.',
        'Back on the ground, water soaks into the soil and the trip starts all over again.'],
      fun: 'Wheee! Gravity: the original water slide.' }
  ],

  build(ctx) {
    const t0 = performance.now();
    const { scene, renderer, frameAt, mkF, L, rig, camera } = ctx;
    reseed(777);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    // ---- path helpers: dense samples for "how far is this from the ride line"
    const NS = Math.ceil(L), SP = new Float32Array(NS * 3), f = mkF();
    for (let i = 0; i < NS; i++) { frameAt(i / NS, f); SP[i * 3] = f.pos.x; SP[i * 3 + 1] = f.pos.y; SP[i * 3 + 2] = f.pos.z; }
    const uOfPos = (x, y, z) => { let b = 0, bd = 1e18; for (let i = 0; i < NS; i++) { const d = (SP[i * 3] - x) ** 2 + (SP[i * 3 + 1] - y) ** 2 + (SP[i * 3 + 2] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b / NS; };
    const U = {}; for (const k in MARKS) U[k] = uOfPos(MARKS[k].x, MARKS[k].y, MARKS[k].z);
    const dist = (p, u0 = 0, u1 = 1) => {
      let bd = 1e18; const i0 = Math.max(0, Math.floor(u0 * NS)), i1 = Math.min(NS, Math.ceil(u1 * NS));
      for (let i = i0; i < i1; i++) { const d = (SP[i * 3] - p.x) ** 2 + (SP[i * 3 + 1] - p.y) ** 2 + (SP[i * 3 + 2] - p.z) ** 2; if (d < bd) bd = d; }
      return Math.sqrt(bd);
    };
    const T = makeTextures();
    const tTex = performance.now();
    // ---- lights: hemisphere + one key directional + a soft lamp that rides with you (wet glints underground)
    const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2); scene.add(sun); scene.add(sun.target);
    const lamp = new THREE.PointLight(0xffd9a0, 4, 22, 1.6); lamp.position.set(0.4, 0.6, -1.2); rig.add(lamp);
    const sunDir = { value: new THREE.Vector3(0, 1, 0) };
    // ---- environment maps (gentle reflections on wet surfaces), one per mood
    const pm = ctx.pmrem || new THREE.PMREMGenerator(renderer);
    const envEarth = pm.fromScene(envScene(0x5a3c20, 0x2a1a0c, 0x0c0804, [[[0.3, 1, -0.2], 0xffd9a0, 6, 1.4]]), 0.03).texture;
    const envLeaf = pm.fromScene(envScene(0xeef6e0, 0x4a6a3a, 0x16240f, [[[0.1, 1, 0.1], 0xfff8e8, 4, 2.0]]), 0.03).texture;
    const envSky = pm.fromScene(envScene(0x7fb2ee, 0xfff0d6, 0x4a5a2a, [[[0.5, 0.6, 0.4], 0xfff2d0, 10, 1.0]]), 0.03).texture;
    const envWood = pm.fromScene(envScene(0xffe0a8, 0x6a4a24, 0x1a1008, [[[1, 0.3, 0], 0xffe0b0, 5, 2.2]]), 0.03).texture;
    scene.environment = envEarth;

    const W = { THREE, ctx, T, time: ctx.ENV.uTime, sunDir, U, MARKS, dist, frameAt, mkF, L, NS, SP, uOfPos, scene, quality: () => ctx.quality };
    const sets = [buildUnder(W), buildXylem(W), buildBark(W), buildLeaf(W), buildCanopy(W)];
    const cullables = [];
    const inRange = (u, a, b) => a <= b ? (u >= a && u <= b) : (u >= a || u <= b);
    sets.forEach(s => (s.parts || [s]).forEach(p => { scene.add(p.group); p.group.updateMatrixWorld(true); cullables.push({ obj: p.group, test: u => inRange(u, p.range[0], p.range[1]) }); }));
    const particleSets = []; scene.traverse(o => { if (o.isPoints && o.userData.scaleU) particleSets.push(o); });
    // static objects: no per-frame matrix work
    sets.forEach(s => (s.parts || [s]).forEach(p => p.group.traverse(o => { if (!o.userData.dynamic) { o.updateMatrix(); o.matrixAutoUpdate = false; } })));

    // ---- per-frame look blending (no allocation)
    const cA = new THREE.Color(), cB = new THREE.Color(), cTmp = new THREE.Color(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
    const sunVecs = SUNS.map(s => new THREE.Vector3(...s[1]));
    // zone light directions that depend on the route are filled in by the sets
    sets.forEach(s => s.sun && s.sun.forEach(([i, v]) => sunVecs[i].copy(v)));
    sunVecs.forEach(v => v.lengthSq() > 0 ? v.normalize() : v.set(0, 1, 0));
    let envNow = null, lastQ = 1;
    const fogC = scene.fog.color;
    function look(u) {
      let k = 0; while (k < KEYS.length - 2 && u > KEYS[k + 1][0]) k++;
      const a = KEYS[k], b = KEYS[k + 1], t0 = (u - a[0]) / Math.max(1e-6, b[0] - a[0]), t = t0 * t0 * (3 - 2 * t0);
      cA.setHex(a[1]); cB.setHex(b[1]); fogC.copy(cA).lerp(cB, t); if (scene.background && scene.background.isColor) scene.background.copy(fogC);
      ctx.ENV.uFog.value.copy(fogC);
      scene.fog.density = a[2] + (b[2] - a[2]) * t; ctx.ENV.uFogD.value = scene.fog.density;
      cA.setHex(a[3]); cB.setHex(a[3] === b[3] ? a[3] : b[3]); hemi.color.copy(cA).lerp(cB, t);
      cA.setHex(a[4]); cB.setHex(b[4]); hemi.groundColor.copy(cA).lerp(cB, t);
      hemi.intensity = a[5] + (b[5] - a[5]) * t;
      cA.setHex(a[6]); cB.setHex(b[6]); sun.color.copy(cA).lerp(cB, t); sun.intensity = a[7] + (b[7] - a[7]) * t;
      lamp.intensity = a[8] + (b[8] - a[8]) * t;
      renderer.toneMappingExposure = a[9] + (b[9] - a[9]) * t;
      let j = 0; while (j < SUNS.length - 2 && u > SUNS[j + 1][0]) j++;
      const s0 = SUNS[j][0], s1 = SUNS[j + 1][0], ts = Math.min(1, Math.max(0, (u - s0) / Math.max(1e-6, s1 - s0)));
      vA.copy(sunVecs[j]).lerp(sunVecs[j + 1], ts * ts * (3 - 2 * ts)).normalize(); sunDir.value.copy(vA);
      vB.copy(rig.position); sun.target.position.copy(vB); sun.position.copy(vB).addScaledVector(vA, 50);
      sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
      const env = u < 0.185 || u > 0.975 ? envEarth : u < 0.4 ? envWood : u < 0.47 ? envSky : u < 0.765 ? envLeaf : envSky;
      if (env !== envNow) { envNow = env; scene.environment = env; }
    }
    look(0);
    // compile every material now (all sets are visible until the first cull), so no shader hitch on first sight
    try { renderer.compile(scene, camera); } catch (e) { console.warn('[tree] precompile', e && e.message); }
    void cTmp;
    const xrScale = () => renderer.xr.isPresenting ? 900 : renderer.domElement.height * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    console.info('[tree] build ms', Math.round(performance.now() - t0), 'textures ms', Math.round(tTex - t0));
    window.__tree = { U, MARKS, camera, rig, sets, look, frameAt, mkF, renderer };
    return {
      cullables,
      update(dt, t, u, vel, state) {
        look(u);
        const sc = xrScale(); for (let i = 0; i < particleSets.length; i++) particleSets[i].userData.scaleU.value = sc;
        for (let i = 0; i < sets.length; i++) if (sets[i].update) sets[i].update(dt, t, u);
        const q = ctx.quality; if (q !== lastQ) { lastQ = q; particleSets.forEach(p => p.geometry.setDrawRange(0, Math.max(16, Math.floor(p.geometry.attributes.position.count * q)))); }
      }
    };
  }
};

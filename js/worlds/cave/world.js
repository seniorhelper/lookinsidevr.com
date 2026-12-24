// LookInsideVR world: "Inside a Crystal Cave". Contract: /WORLD-API.md (module-only world).
// The rider follows a raindrop from a mossy sinkhole through a cave that gathers wonders from different real caves:
// dripping pools, giant columns, stone draperies, a mirror river, glow-worms, a shell wall and giant selenite crystals.
// The rock is sculpted and lit offline (assets/cave/cave-v.bin holds the finished light in every vertex); photo-scanned
// textures add the close detail. 1 unit = 1 meter. Facts: FACTS-SOURCES.md. Scanned assets: ASSET-CREDITS.md.
import * as THREE from 'three';
import { routePoints, routeU, WATER, SHAFT } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { COMMON, ROCK_VS, ROCK_FS, CRYSTAL_FS, WATER_VS, WATER_FS, WORM_VS, WORM_FS, THREAD_VS, THREAD_FS, LEAF_VS, LEAF_FS } from './shaders.js';

const A = '/assets/cave/', V = '?v=6';
export default {
  id: 'cave', name: 'Inside a Crystal Cave', short: 'Crystal Cave', page: '/inside-a-crystal-cave/',
  blurb: 'Follow a raindrop underground: past growing stalactites, stone curtains and a mirror river, under a ceiling of living lights, into a chamber of giant glowing crystals.',
  introTitle: 'You are following a raindrop',
  introBody: 'It is raining on a mossy forest sinkhole, and one drop is about to go on a very long trip. Drift down with it through a cave that brings wonders from different real caves around the world together in one place. Calm, slow and family friendly. There is always light ahead.',
  introFun: "Hi, I'm Drip. I'm two-thirds water and one-third curiosity. Follow me down!",
  guide: { name: 'Drip', shape: 'drop', color: 0x8fd6e8 },
  audio: { whoosh: 260, drone: 48, heartbeat: false, sparkle: 'none' },
  uiAccent: '#2f8f9d',
  gradient: [[0, '#5f7d4a'], [0.12, '#6d6a62'], [0.2, '#c99a62'], [0.36, '#e09a5c'], [0.45, '#1f5a62'], [0.55, '#0d3a40'], [0.62, '#a98a62'], [0.72, '#cfe4ea'], [0.88, '#9fc7d8'], [1, '#5f7d4a']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From the rain to the crystals and back to the light.',
  events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#dfe9ee', '#5a4a3a'], lamp: '#ffe0b8', rim: '#2f8f9d', membrane: '#202020', accent: '#8fd6e8',
  stops: STOPS, path: routePoints, tubeRadius: 4, chamberRadius: 16,
  fog: '#0c1112', fogDensity: 0.004, particles: [], ownsScene: true, exposure: 1.1, far: 420, scale: 1, boom: [2.6, 0.7],
  missions: MISSIONS, badge: BADGE, build, avatar
};

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; let x = s; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; return (x >>> 0) / 4294967296; };
let U = null;   // shared uniforms (also used by the avatar)

/* ---------- loading helpers: a missing file never stops the ride ---------- */
const bin = async n => { try { const r = await fetch(A + n + V); if (!r.ok) throw new Error(n + ' ' + r.status); return await r.arrayBuffer(); } catch (e) { console.warn('[cave] asset missing', n); return null; } };
const img = n => new Promise(res => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i)); i.onerror = () => { console.warn('[cave] asset missing', n); res(null); }; i.src = A + n + V; });

async function build(ctx) {
  const T0 = performance.now(), TT = [], { scene, rig, renderer, camera, wrap } = ctx, R = rng(99);
  const prog = p => { TT.push(p + ':' + Math.round(performance.now() - T0)); try { ctx.progress(p); } catch (e) { /* older engine */ } };
  const tick = async () => { try { await ctx.tick(); } catch (e) { /* ignore */ } };
  /* ---------- fetch everything at once ---------- */
  const NL = 8, names = []; for (let i = 0; i < NL; i++) names.push(`l${i}_a.webp`, `l${i}_n.webp`);
  let done = 0; const total = names.length + 12, count = p => p.then(x => { done++; prog(0.02 + 0.5 * done / total); return x; });
  const pBin = [count(bin('cave-v.bin')), count(bin('cave-i.bin')), count(bin('pools.bin')), count(bin('fern.bin')), count(bin('cave.json'))];
  const pImg = names.map(n => count(img(n))), pTex = ['depth-drip.png', 'depth-river.png', 'depth-shaft.png', 'fern.webp', 'leaves.webp'].map(n => count(img(n)));

  /* ---------- photo-scanned detail layers in two texture arrays ---------- */
  const SZ = 1024, cv = document.createElement('canvas'); cv.width = cv.height = SZ; const c2 = cv.getContext('2d', { willReadFrequently: true });
  const arr = async (odd, srgb) => { const data = new Uint8Array(SZ * SZ * 4 * NL);
    for (let i = 0; i < NL; i++) { const im = await pImg[i * 2 + odd]; if (im) c2.drawImage(im, 0, 0, SZ, SZ); else { c2.fillStyle = odd ? 'rgb(128,128,128)' : ['#a8a5a0', '#cbc7c0', '#7a7063', '#5b673a', '#a8a5a0', '#5f5342', '#736a60', '#999999'][i]; c2.fillRect(0, 0, SZ, SZ); }
      data.set(c2.getImageData(0, 0, SZ, SZ).data, i * SZ * SZ * 4); await tick(); }
    const t = new THREE.DataArrayTexture(data, SZ, SZ, NL); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const tA = await arr(0, true), tN = await arr(1, false); prog(0.56);
  const tex = (im, srgb, flip = true) => { let t; if (im) { t = new THREE.Texture(im); } else { t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); } t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flip; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const [dDrip, dRiver, dShaft, iFern, iLeaf] = await Promise.all(pTex);
  const [bV, bI, bP, bF, bJ] = await Promise.all(pBin); prog(0.6); await tick();
  const META = bJ ? JSON.parse(new TextDecoder().decode(bJ)) : { ns: 1, chunks: [], anchors: { tips: [], fossils: [], vines: [], trees: [], ferns: [], crystals: [], glow: [] } }, AN = META.anchors;

  /* ---------- shared uniforms ---------- */
  const black = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }).texture;
  const SUN = new THREE.Vector3(0.36, 0.88, 0.31).normalize();
  U = { uTime: { value: 0 }, uRip: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 99, 0)) }, tA: { value: tA }, tN: { value: tN }, tEnv0: { value: black }, tEnv1: { value: black }, uEnvK: { value: 0 },
    uLamp: { value: new THREE.Vector3() }, uLampC: { value: new THREE.Color(1, 0.86, 0.66) }, uPing: { value: new THREE.Vector3(0, -999, 0) }, uPingC: { value: new THREE.Color(0, 0, 0) }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0.004 },
    uHit: { value: new THREE.Vector4(-1, 0, 0, 0) }, uScale: { value: 700 }, uSun: { value: SUN }, uSunC: { value: new THREE.Color(2.6, 2.2, 1.7) }, uSky: { value: new THREE.Color(0.62, 0.72, 0.72) }, uLow: { value: new THREE.Color(0.16, 0.20, 0.13) }, uGaze: { value: new THREE.Vector4(0, 0, 0, 0) }, uAmt: { value: 0 } };
  const mk = (vs, fs, own, def, o = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...own }, defines: def || {}, glslVersion: null, ...o });
  const wy = { drip: { value: WATER.drip }, river: { value: WATER.river }, shaft: { value: WATER.shaft } }, noWY = { value: -999 };
  const f2 = { value: 2 }, f5 = { value: 5 };
  const M = { rock: mk(ROCK_VS, ROCK_FS, { uWY: noWY, uFloorL: f2 }), ground: null, bark: mk(ROCK_VS, ROCK_FS, { uWY: noWY, uFloorL: f2 }, { BARK: 1 }), crystal: mk(ROCK_VS, CRYSTAL_FS, { uWY: noWY }) };
  M.ground = mk(ROCK_VS, ROCK_FS, { uWY: noWY, uFloorL: f5 });
  const RECT = { drip: [34, 18, 94, 64], river: [-84, -104, 66, -30], shaft: [-90, 24, -34, 80] }, WD = {}; { const im = { drip: dDrip, river: dRiver, shaft: dShaft }; for (const k in RECT) { const [a, b, c, d] = RECT[k], t = tex(im[k], false, false); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; WD[k] = { tDepth: { value: t }, uRect: { value: new THREE.Vector4(a, b, 1 / (c - a), 1 / (d - b)) } }; } }
  const mir = {}; for (const k of ['drip', 'river', 'shaft']) mir[k] = { rock: mk(ROCK_VS, ROCK_FS, { ...WD[k], uWY: wy[k], uFloorL: f2 }, { MIRROR: 1 }, { side: THREE.BackSide }), crystal: mk(ROCK_VS, CRYSTAL_FS, { ...WD[k], uWY: wy[k] }, { MIRROR: 1 }, { side: THREE.BackSide }), bark: mk(ROCK_VS, ROCK_FS, { ...WD[k], uWY: wy[k], uFloorL: f2 }, { MIRROR: 1, BARK: 1 }, { side: THREE.BackSide }) };

  /* ---------- the baked cave: chunks with a visibility string per 3 m of the route ---------- */
  const C = [], NS = META.ns, visAt = u => Math.min(NS - 1, Math.floor(wrap(u) * NS)); let tris = 0;
  if (bV && bI) { const nv = META.nv, P = new Int16Array(bV, 0, nv * 3), off = Math.ceil(nv * 6 / 4) * 4, B = new Uint8Array(bV, off), I = new Uint16Array(bI);
    const at = (k, v0, n) => new THREE.BufferAttribute(B.subarray((nv * k + v0) * 4, (nv * k + v0 + n) * 4), 4, true);
    for (const c of META.chunks) { const [g, s, t0, nt, v0, n, x0, y0, z0, x1, y1, z1, vis, mt, mn] = c; if (vis.indexOf('1') < 0 && vis.indexOf('2') < 0 && vis.indexOf('3') < 0) continue;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P.subarray(v0 * 3, (v0 + n) * 3), 3)); ['aN', 'aL', 'aD', 'aT', 'aM'].forEach((a, k) => geo.setAttribute(a, at(k, v0, n))); geo.setIndex(new THREE.BufferAttribute(I.subarray(t0 * 3, (t0 + nt) * 3), 1));
      const ctr = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rad = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 0.5; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rad); tris += nt;
      const kind = g === 2 ? 'crystal' : g === 1 ? 'bark' : 'rock';
      if (/[13]/.test(vis)) { const m = new THREE.Mesh(geo, g === 0 && s ? M.ground : M[kind]); m.position.copy(ctr); m.updateMatrixWorld(); m.matrixAutoUpdate = false; scene.add(m); C.push({ obj: m, test: u => (vis.charCodeAt(visAt(u)) & 1) === 1 }); }
      if (/[23]/.test(vis)) { // the same rock again, upside down under the water: a true mirror in both eyes for the price of its triangles
        const mIdx = mn ? new THREE.BufferAttribute(I.subarray(mt * 3, (mt + mn) * 3), 1) : geo.index, spans = { drip: [0, routeU(14)], river: [routeU(17), routeU(40) + 0.004], shaft: [routeU(40) + 0.0041, 0.999] };
        for (const k in spans) { let any = false; for (let i = Math.floor(spans[k][0] * NS); i < spans[k][1] * NS; i++) if (vis.charCodeAt(i) & 2) { any = true; break; } if (!any) continue;
          const g2 = new THREE.BufferGeometry(); for (const a in geo.attributes) g2.setAttribute(a, geo.attributes[a]); g2.setIndex(mIdx); g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rad + 1.5);
          const m = new THREE.Mesh(g2, mir[k][kind]); m.position.set(ctr.x, 2 * WATER[k] - ctr.y, ctr.z); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.renderOrder = 1; scene.add(m); const [a0, a1] = spans[k]; C.push({ obj: m, mirror: true, span: [a0, a1], test: u => (vis.charCodeAt(visAt(u)) & 2) === 2 }); } } } }
  prog(0.66); await tick();

  /* ---------- water sheets, rimstone pools ---------- */
  const POOLU = { t: { value: black }, c: { value: new THREE.Vector3() } };
  const water = (k, ia, ib, deep, mirr, bedk) => { const [x0, z0, x1, z1] = RECT[k], g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, mk(WATER_VS, WATER_FS, { ...WD[k], uBedL: { value: 2 }, uDeep: { value: new THREE.Color(deep) }, uMirr: { value: mirr }, uBedK: { value: bedk } }, {}, { transparent: true, depthWrite: false }));
    m.position.set((x0 + x1) / 2, WATER[k], (z0 + z1) / 2); m.renderOrder = 3; scene.add(m); const a = routeU(ia), b = ib > 54 ? 1 : routeU(ib); C.push({ obj: m, test: u => { const w = wrap(u); return w > a && w < b; } }); return m; };
  water('drip', 1, 18, 0x1d5a5e, 0.06, 0.62); water('river', 17, 44, 0x0a2023, 0.12, 0.26); water('shaft', 37, 57, 0x1f6f70, 0.05, 0.60);
  if (bP) { const P = new Int16Array(bP), n = P.length / 10, lt = new Float32Array(n * 12), pos = new Float32Array(n * 12), dp = new Float32Array(n * 4), ix = new Uint32Array(n * 6); const s = 0.22;
    for (let i = 0; i < n; i++) { const gx = P[i * 10], gz = P[i * 10 + 1], y = P[i * 10 + 2] / 1000 - 30; for (let q = 0; q < 4; q++) { const o = i * 4 + q; pos[o * 3] = 54 + (gx + (q & 1)) * s; pos[o * 3 + 1] = y; pos[o * 3 + 2] = -74 + (gz + (q >> 1)) * s; dp[o] = P[i * 10 + 3 + q] / 1000; for (let e = 0; e < 3; e++) lt[o * 3 + e] = (P[i * 10 + 7 + e] / 2000) ** 2; } ix.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDep', new THREE.BufferAttribute(dp, 1)); g.setAttribute('aLit', new THREE.BufferAttribute(lt, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere();
    // soften the baked light from cell to cell
    { const mp = new Map(); for (let i = 0; i < n * 4; i++) { const k = Math.round(pos[i * 3] * 50) * 10000 + Math.round((pos[i * 3 + 2] + 100) * 50); let a = mp.get(k); if (!a) mp.set(k, a = [0, 0, 0, 0]); a[0] += lt[i * 3]; a[1] += lt[i * 3 + 1]; a[2] += lt[i * 3 + 2]; a[3]++; } for (let i = 0; i < n * 4; i++) { const a = mp.get(Math.round(pos[i * 3] * 50) * 10000 + Math.round((pos[i * 3 + 2] + 100) * 50)); for (let e = 0; e < 3; e++) lt[i * 3 + e] = a[e] / a[3]; } }
    const m = new THREE.Mesh(g, mk(WATER_VS.replace('attribute vec4 aDep', 'attribute float aDep').replace('aDep.x', 'aDep'), WATER_FS, { tDepth: { value: null }, uRect: { value: new THREE.Vector4() }, uBedL: { value: 1 }, uDeep: { value: new THREE.Color(0x5fb0a8) }, uMirr: { value: 0.27 }, uBedK: { value: 1 }, tPool: POOLU.t, uPoolC: POOLU.c }, { POOL: 1 })); m.renderOrder = 2; scene.add(m); const a = routeU(16), b = routeU(26); C.push({ obj: m, test: u => u > a && u < b }); }
  prog(0.7); await tick();

  /* ---------- plants ---------- */
  const tFern = tex(iFern, true, false), tLeaf = tex(iLeaf, true);
  const leafMat = (t, q, wind) => mk(LEAF_VS, LEAF_FS, { tMap: { value: t }, uWind: { value: wind } }, q === null ? {} : { QUADRANT: q.toFixed(1) }, { side: THREE.DoubleSide, alphaToCoverage: true });
  const inst = (base, list, mat, test, order = 0) => { if (!list.length) return null; const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.attributes[k]); const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4), bx = new THREE.Box3(), v = new THREE.Vector3();
    list.forEach((l, i) => { a.set(l.slice(0, 4), i * 4); b.set(l.slice(4, 8), i * 4); bx.expandByPoint(v.set(l[0], l[1], l[2])); }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = list.length; g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 5; const m = new THREE.Mesh(g, mat); m.renderOrder = order; scene.add(m); C.push({ obj: m, test }); return m; };
  const i9 = routeU(8), i41 = routeU(43), surf = u => { const w = wrap(u); return w < i9 || w > i41; };
  if (bF) { const h = new Uint32Array(bF, 0, 8), geos = []; let o = 32; for (let k = 0; k < 4; k++) { const n = h[k * 2], m = h[k * 2 + 1], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bF, o, n * 3), 3)); o += n * 12; g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(bF, o, n * 3), 3)); o += n * 12; g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bF, o, n * 2), 2)); o += n * 8; g.setIndex(new THREE.BufferAttribute(new Uint16Array(bF, o, m), 1)); o += m * 2 + (m % 2 ? 2 : 0); geos.push(g); }
    const mf = leafMat(tFern, null, 0.03), near = [[], [], [], []]; AN.ferns.forEach((f, i) => { if (i % 10 > 6) return; const k = i % 4; near[k].push([f[0], f[1] - 0.03, f[2], f[3] * (k < 2 ? 1.5 : 2.2), R() * 6.28, (R() - 0.5) * 0.3, R() * 6.28, 0.55 + R() * 0.45]); });
    for (let k = 0; k < 4; k++) for (let z = 0; z < 3; z++) inst(geos[k], near[k].filter(f => (f[0] < -46 ? 0 : f[0] < -14 ? 1 : 2) === z), mf, surf); }
  const spray = new THREE.PlaneGeometry(1, 1, 1, 2); spray.translate(0, 0.5, 0); { const p = spray.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.12 * Math.sin(p.getY(i) * 2.6)); spray.computeVertexNormals(); }
  { const L = [], F = []; const pathXZ = []; for (let i = 0; i < 400; i++) { const f = ctx.mkF(); ctx.frameAt(i / 400, f); if (f.pos.y > -14) pathXZ.push(f.pos.clone()); }
    const clear = (x, y, z, r) => { for (const p of pathXZ) if ((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < r * r) return false; return true; };
    for (const t of AN.trees) for (let i = 0; i < 72; i++) { const h = 0.40 + 0.60 * Math.pow(R(), 0.8), y = t[1] + t[4] * h, a = R() * 6.28, rr = (4.6 * (1.25 - h) + 1.0) * Math.sqrt(R()), s = 1.5 + R() * 1.4, x = t[0] + Math.cos(a) * rr, z = t[2] + Math.sin(a) * rr; if (!clear(x, y, z, s + 1.6)) continue; L.push([x, y, z, s, R() * 6.28, (R() - 0.4) * 1.8, R() * 6.28, (0.45 + 0.55 * h) * (0.75 + R() * 0.4)]); }
    // a soft wall of greenery far behind the trunks
    for (let i = 0; i < 950; i++) { const a = R() * 6.28, big = R() < 0.5, cx = big ? -62 : 0, cz = big ? 52 : 62, d = 33 + R() * 22, x = cx + Math.cos(a) * d * 1.05, z = cz + Math.sin(a) * d, y = -1.8 + Math.pow(R(), 2.0) * 7, s = 4.5 + R() * 4; let m = 1e9; for (const p of pathXZ) m = Math.min(m, Math.hypot(p.x - x, p.z - z)); if (m < 21) continue; F.push([x, y, z, s, R() * 6.28, (R() - 0.5) * 0.9, R() * 6.28, 0.22 + R() * 0.30]); }
    const mt = leafMat(tLeaf, 0, 0.035); inst(spray, L, mt, surf); inst(spray, F, mt, surf);
    const VL = []; AN.vines.forEach((v, i) => { if (v[1] < -37) return; const s = 0.55 + R() * 0.55; if (!clear(v[0], v[1], v[2], 3.2)) return; VL.push([v[0], v[1], v[2], s, R() * 6.28, 2.3 + R() * 0.9, R() * 6.28, 0.6 + R() * 0.5]); if (i % 2) VL.push([v[0], v[1], v[2], s * 0.8, R() * 6.28, 1.9 + R(), R() * 6.28, 0.55 + R() * 0.5]); }); inst(spray, VL, leafMat(tLeaf, 1, 0.03), u => { const w = wrap(u); return w > i41 || w < 0.02; }); }
  prog(0.75); await tick();

  /* ---------- sky, seen from the forest, the sinkhole and up the open shaft ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray tN; uniform vec3 uSun; uniform float uTime, uEnvK; varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.0); float sunny = smoothstep(-16.0, -44.0, cameraPosition.x); float hole = 1.0; if (cameraPosition.y < -1.0) { float t = (1.0 - cameraPosition.y) / max(d.y, 0.001); vec2 q = cameraPosition.xz + d.xz * t; hole = max(1.0 - smoothstep(34.0, 46.0, length(q - vec2(0.0, 62.0))), 1.0 - smoothstep(34.0, 46.0, length(q - vec2(-62.0, 52.0)))) * step(0.001, d.y); } vec2 p = d.xz / (h + 0.22) * 0.13 + uTime * 0.0006; float c = texture(tN, vec3(p, 7.0), 4.0).b * 0.7 + texture(tN, vec3(p * 2.3, 7.0), 3.0).b * 0.3; c = smoothstep(0.35, 0.75, c);
      vec3 rain = mix(vec3(0.44, 0.52, 0.50), vec3(0.80, 0.88, 0.92), pow(h, 0.5)) * (0.88 + 0.18 * c), blue = mix(vec3(0.62, 0.78, 0.86), vec3(0.20, 0.44, 0.82), pow(h, 0.7)); blue = mix(blue, vec3(1.25, 1.22, 1.16), c * 0.75); float s = max(dot(d, uSun), 0.0); blue += vec3(1.0, 0.82, 0.55) * (pow(s, 6.0) * 0.45 + pow(s, 90.0) * 1.2);
      gl_FragColor = vec4(mix(vec3(0.012, 0.013, 0.013), mix(rain, blue, sunny * 0.9), hole), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sky.frustumCulled = false; sky.renderOrder = 2.5; scene.add(sky); C.push({ obj: sky, test: surf });

  /* ---------- glow-worms: thousands of steady lights, their mirror in the water, and their silk ---------- */
  const uG0 = routeU(25), uG1 = routeU(38);
  { const n = AN.glow.length, pos = new Float32Array(n * 6), w = new Float32Array(n * 6), th = []; AN.glow.forEach((g, i) => { for (let k = 0; k < 2; k++) { const o = (i + k * n) * 3; pos[o] = g[0]; pos[o + 1] = g[1]; pos[o + 2] = g[2]; w[o] = Math.pow(g[3], 1.6); w[o + 1] = R(); w[o + 2] = k; } if (g[4] > 0) for (let q = 0; q < 2; q++) th.push([g[0] + (R() - 0.5) * 0.16, g[1], g[2] + (R() - 0.5) * 0.16, g[4] * (0.6 + R() * 0.5)]); });
    if (n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aW', new THREE.BufferAttribute(w, 3)); const m = new THREE.Points(g, mk(WORM_VS, WORM_FS, { uWY: wy.river }, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); C.push({ obj: m, test: u => { const x = wrap(u); return x > uG0 && x < uG1; } });
      const q = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 1, 4); q.index = b.index; q.setAttribute('position', b.attributes.position); q.setAttribute('uv', b.attributes.uv); q.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(th.flatMap(t => t.slice(0, 3))), 3)); q.setAttribute('iL', new THREE.InstancedBufferAttribute(new Float32Array(th.map(t => t[3])), 1)); q.instanceCount = th.length;
      const tm = new THREE.Mesh(q, mk(THREAD_VS, THREAD_FS, {}, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); tm.frustumCulled = false; tm.renderOrder = 5; scene.add(tm); C.push({ obj: tm, test: u => { const x = wrap(u); return x > uG0 && x < uG1; } }); } }

  /* ---------- light shafts and thin mist ---------- */
  const beamG = new THREE.InstancedBufferGeometry(); { const b = new THREE.PlaneGeometry(1, 1, 1, 6); beamG.index = b.index; beamG.setAttribute('position', b.attributes.position); beamG.setAttribute('uv', b.attributes.uv); const a = [], d = []; // every beam is kept clear of the ride: its middle line stays more than its own width away from the rider's path
    const PP = []; for (let i = 0; i < 700; i++) { const f = ctx.mkF(); ctx.frameAt(i / 700, f); if (Math.hypot(f.pos.x - SHAFT.x, f.pos.z - SHAFT.z) < 24) PP.push(f.pos); }
    const cl = (x, z, len) => { let m = 1e9; for (const p of PP) { const vx = p.x - x, vy = p.y - 4, vz = p.z - z, t = Math.min(len, Math.max(0, -(vx * SUN.x + vy * SUN.y + vz * SUN.z))); m = Math.min(m, Math.hypot(vx + SUN.x * t, vy + SUN.y * t, vz + SUN.z * t)); } return m; };
    let nb = 0; for (let q = 0; q < 1500 && nb < 9; q++) { const an = R() * 6.28, r = 17 * Math.sqrt(R()), x = SHAFT.x + 6 + Math.cos(an) * r, z = SHAFT.z + 5 + Math.sin(an) * r, w = 1.4 + (nb % 3) * 0.8, len = 46 + (nb % 3) * 5; if (cl(x, z, len) < w * 0.7 + 1.2) continue; a.push(x, 4, z, w); d.push(len, 1, nb, 0); nb++; }
    beamG.userData.n = nb;  beamG.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); beamG.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(d), 4)); beamG.instanceCount = nb; }
  const beams = new THREE.Mesh(beamG, mk(`attribute vec4 iA, iB; uniform vec3 uSun; varying vec2 vU; varying float vA; varying vec3 vP; void main(){ vec3 a = iA.xyz - uSun * (0.5 - uv.y + 0.5) * iB.x; vec3 s = normalize(cross(uSun, cameraPosition - a)); vec3 p = a + s * (uv.x - 0.5) * iA.w * (1.0 + (1.0 - uv.y) * 0.35); vP = p; float d = length(cameraPosition - p); vA = iB.y * smoothstep(3.0, 9.0, d); vU = vec2(uv.x, uv.y + iB.z * 3.1); vA *= smoothstep(0.0, 0.30, uv.y) * smoothstep(1.0, 0.88, uv.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    `precision highp sampler2DArray; uniform sampler2DArray tN; uniform float uTime; varying vec2 vU; varying float vA; varying vec3 vP; void main(){ float x = abs(vU.x - 0.5) * 2.0; float a = pow(1.0 - x, 1.6); float n = texture(tN, vec3(vU.x * 0.13 + vU.y * 0.02, vU.y * 0.05 + uTime * 0.0012, 1.0)).b; a *= vA * (0.45 + 0.9 * n) * 0.075 * smoothstep(2.0, 6.0, distance(vP, cameraPosition)); gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * a, 1.0);
    }`, {}, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beams.frustumCulled = false; beams.renderOrder = 6; scene.add(beams); C.push({ obj: beams, test: surf });
  { const L = []; const add = (ia, ib, n, dy, r, s, col) => { const f = ctx.mkF(); for (let i = 0; i < n; i++) { ctx.frameAt(routeU(ia) + (routeU(ib) - routeU(ia)) * (i + 0.5) / n, f); const a = R() * 6.28, d = 6.5 + R() * r; L.push(f.pos.x + Math.cos(a) * d, f.pos.y + dy + R(), f.pos.z + Math.sin(a) * d, s * (0.7 + R() * 0.6), ...col, R() * 9); } };
    add(24, 28, 7, -1.1, 3, 9, [0.10, 0.17, 0.18]); add(38, 43, 9, -9, 12, 16, [0.16, 0.18, 0.19]); add(46, 52, 8, -4, 5, 11, [0.24, 0.28, 0.27]); add(3, 6, 4, -1.4, 3, 7, [0.16, 0.19, 0.18]);
    const n = L.length / 8, a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a.set(L.slice(i * 8, i * 8 + 4), i * 4); b.set(L.slice(i * 8 + 4, i * 8 + 8), i * 4); }
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, mk(`attribute vec4 iA, iB; uniform float uTime; varying vec2 vU; varying float vA; varying vec4 vC; void main(){ vec3 c = iA.xyz + vec3(sin(uTime * 0.05 + iB.w), 0.0, cos(uTime * 0.04 + iB.w)) * 0.8; vec3 v = cameraPosition - c; float d = length(v); v.y *= 0.25; v = normalize(v); vec3 s = normalize(cross(vec3(0.0, 1.0, 0.0), v)); vec3 p = c + s * position.x * iA.w + vec3(0.0, position.y * iA.w * 0.32, 0.0); vA = smoothstep(4.5, 10.0, d) * (1.0 - smoothstep(26.0, 44.0, d)); vU = uv; vC = iB; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      `precision highp sampler2DArray; uniform sampler2DArray tN; uniform float uTime; varying vec2 vU; varying float vA; varying vec4 vC; void main(){ vec2 q = (vU - 0.5) * 2.0; float r = max(0.0, 1.0 - dot(q, q)); float n = texture(tN, vec3(vU * vec2(0.22, 0.09) + vC.w + uTime * 0.0015, 1.0)).b; float a = r * r * smoothstep(0.25, 0.8, n) * vA * 0.30; if (a < 0.002) discard; gl_FragColor = vec4(vC.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, {}, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); C.push({ obj: m, test: u => { const w = wrap(u); return w < 0.16 || (w > 0.4 && w < 0.5) || w > 0.62; } }); }

  /* ---------- floating dust near the eye, and rain up in the forest ---------- */
  const motes = (() => { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = R() * 20; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, mk(`uniform float uTime, uScale; uniform vec3 uLampC; varying float vA; void main(){ vec3 p = position + vec3(sin(uTime * 0.11 + position.y), uTime * -0.03 + sin(uTime * 0.07 + position.x), cos(uTime * 0.09 + position.z)) * vec3(0.6, 1.0, 0.6); p = mod(p - cameraPosition + 10.0, 20.0) - 10.0; float d = length(p); vA = smoothstep(1.0, 2.2, d) * (1.0 - smoothstep(6.0, 10.0, d)) * 0.34; float s = uScale * 0.012 / d; vA *= min(1.0, s / 2.0); gl_PointSize = clamp(s, 2.0, 7.0); gl_Position = d < 1.2 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * vec4(mat3(viewMatrix) * p, 1.0); }`,
    `uniform vec3 uLampC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uLampC * smoothstep(1.0, 0.1, r) * vA, 1.0);
    }`, {}, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; })();
  const uRain = { value: 1 }, rain = (() => { const n = 700, a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = R(); const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, mk(`attribute vec4 iA; uniform float uTime, uRain, uScale; varying vec2 vU; varying float vA; void main(){ vec3 b = vec3(26.0, 16.0, 26.0); vec3 p = iA.xyz * b; p.y -= uTime * (6.5 + iA.w * 1.5); p = mod(p - cameraPosition + b * 0.5, b) - b * 0.5; float d = length(p.xz); vec3 s = normalize(vec3(p.z, 0.0, -p.x)); float w = max(0.010, 1.3 * d / uScale); vec3 c = p + s * position.x * w + vec3(0.03, 1.0, 0.0) * position.y * 0.42; vA = uRain * smoothstep(1.6, 3.2, d) * (1.0 - smoothstep(9.0, 13.0, d)) * 0.30 * min(1.0, 0.010 / w + 0.35); vU = uv; gl_Position = d < 1.6 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * vec4(mat3(viewMatrix) * c, 1.0); }`,
      `varying vec2 vU; varying float vA; void main(){ float a = smoothstep(1.0, 0.2, abs(vU.x - 0.5) * 2.0) * smoothstep(0.0, 0.3, vU.y) * smoothstep(1.0, 0.7, vU.y) * vA; gl_FragColor = vec4(vec3(0.78, 0.86, 0.88), a);
        #include <colorspace_fragment>
      }`, { uRain }, {}, { transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); C.push({ obj: m, test: u => { const w = wrap(u); return w < routeU(5) || w > routeU(53); } }); return m; })();

  /* ---------- drips: a drop swells at a stalactite tip, lets go, and rings the pool ---------- */
  const dripT = AN.tips.filter(t => t[4] > 8.8 && t[4] < 14.5 && t[3] > -40), ND = 18, dropG = new THREE.SphereGeometry(1, 14, 10); { const p = dropG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { p.setX(i, p.getX(i) * (1 - 0.55 * y)); p.setZ(i, p.getZ(i) * (1 - 0.55 * y)); p.setY(i, y * 1.7); } } dropG.computeVertexNormals(); }
  const DROP_FS = `precision highp float; uniform samplerCube tEnv0, tEnv1; uniform float uEnvK; uniform vec3 uLamp, uLampC; varying vec3 vN, vP; vec3 env(vec3 d, float l){ return mix(textureLod(tEnv0, d, l).rgb, textureLod(tEnv1, d, l).rgb, uEnvK); } void main(){ vec3 V = normalize(cameraPosition - vP), n = normalize(vN); float nv = max(dot(n, V), 0.0), F = 0.04 + 0.96 * pow(1.0 - nv, 4.0); vec3 I = refract(-V, n, 0.72); vec3 c = env(vec3(I.x, -I.y, I.z), 1.5) * 1.15 * vec3(0.92, 0.99, 1.0); c = mix(c, env(reflect(-V, n), 0.6) * 1.3, F); vec3 h = normalize(normalize(uLamp - vP) + V); c += uLampC * (pow(max(dot(n, h), 0.0), 160.0) * 1.1 + 0.03); gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const drops = new THREE.InstancedMesh(dropG, mk('varying vec3 vN, vP; void main(){ vec4 p = instanceMatrix * vec4(position, 1.0); vP = p.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }', DROP_FS, {}), ND); drops.frustumCulled = false; scene.add(drops); { const a = routeU(8), b = routeU(16); C.push({ obj: drops, test: u => { const w = wrap(u); return w > a && w < b; } }); }
  const D = Array.from({ length: ND }, (_, i) => ({ k: i, t: -R() * 6, st: 0, y: 0, v: 0, x: 0, z: 0, f: 0, top: 0 })); let ripN = 0; const m4 = new THREE.Matrix4(), HID = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < ND; i++) drops.setMatrixAt(i, HID);
  const ring = (x, z, a) => { const r = U.uRip.value[ripN]; ripN = (ripN + 1) % 10; r.set(x, z, 0, a); };
  const setDrop = (d, tip) => { d.x = tip[0]; d.z = tip[2]; d.top = tip[1]; d.f = tip[3]; d.st = 1; d.t = 0; d.v = 0; d.y = tip[1]; };
  const camW = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
  function updateDrops(dt) { for (let i = 0; i < ND; i++) { const d = D[i]; d.t += dt;
      if (d.st === 0) { if (d.t > 0 && dripT.length) { for (let q = 0; q < 6; q++) { const tip = dripT[(Math.random() * dripT.length) | 0], e = Math.hypot(tip[0] - camW.x, tip[2] - camW.z); if (e > 3 && e < 24) { setDrop(d, tip); break; } } if (!d.st) d.t = -1; } }
      else if (d.st === 1) { const s = 0.012 + 0.040 * ss(0, 2.6, d.t); m4.makeScale(s, s, s); m4.setPosition(d.x, d.top - s * 0.8, d.z); drops.setMatrixAt(i, m4); if (d.t > 3) { d.st = 2; d.y = d.top; d.v = 0.2; } }
      else { d.v += 9.8 * dt; d.y -= d.v * dt; const s = 0.050, fl = Math.max(d.f, WATER.drip); m4.makeScale(s * 0.9, s * (1 + Math.min(0.5, d.v * 0.05)), s * 0.9); m4.setPosition(d.x, d.y, d.z); if (d.y < fl) { if (d.f < WATER.drip + 0.02) ring(d.x, d.z, 1); d.st = 0; d.t = -1 - Math.random() * 4; drops.setMatrixAt(i, HID); } else drops.setMatrixAt(i, m4); } } drops.instanceMatrix.needsUpdate = true; const r = U.uRip.value; for (let i = 0; i < 10; i++) { r[i].z += dt; r[i].w *= Math.exp(-dt * 0.55); } }

  /* ---------- swallows far above the shaft ---------- */
  const birdG = new THREE.BufferGeometry(); birdG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, -.07, 0, .05, .07, 0, .05, 0, 0, -.25, -.12, 0, -.6, .12, 0, -.6, -.32, .06, .16, -.8, .02, -.34, -.10, 0, -.12, .32, .06, .16, .8, .02, -.34, .10, 0, -.12], 3)); birdG.setIndex([0, 1, 2, 1, 3, 2, 3, 1, 4, 3, 5, 2, 1, 6, 8, 6, 7, 8, 2, 11, 9, 9, 11, 10]);
  const NB = 14, birds = new THREE.InstancedMesh(birdG, mk('attribute float iF; uniform float uTime; varying float vS; void main(){ vec3 p = position; float g = smoothstep(-0.2, 0.7, sin(uTime * 0.6 + iF * 2.0)); p.y += abs(p.x) * sin(uTime * 13.0 + iF * 5.0) * 0.55 * g + abs(p.x) * 0.15; vec4 w = instanceMatrix * vec4(p, 1.0); vS = 0.5 + 0.5 * step(0.0, -p.z); gl_Position = projectionMatrix * viewMatrix * w; }', 'varying float vS; void main(){ gl_FragColor = vec4(vec3(0.030, 0.036, 0.055) * (0.8 + vS), 1.0);\n#include <colorspace_fragment>\n}', {}, {}, { side: THREE.DoubleSide }), NB); birdG.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: NB }, () => R() * 9)), 1)); birds.frustumCulled = false; scene.add(birds); C.push({ obj: birds, test: u => { const w = wrap(u); return w > i41 || w < 0.03; } });
  const eul = new THREE.Euler(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), bp = new THREE.Vector3(); const BR = Array.from({ length: NB }, () => [6 + R() * 12, 7 + R() * 11, (0.35 + R() * 0.25) * (R() < 0.5 ? 1 : 1), R() * 6.28]);
  function updateBirds(t) { for (let i = 0; i < NB; i++) { const b = BR[i], a = b[3] + t * b[2], r = b[0] * (1 + 0.25 * Math.sin(t * 0.21 + i)); bp.set(SHAFT.x + Math.cos(a) * r, b[1] + 1.6 * Math.sin(t * 0.33 + i * 2), SHAFT.z + Math.sin(a) * r); eul.set(0, -a, -0.45, 'YXZ'); quat.setFromEuler(eul); m4.compose(bp, quat, one); birds.setMatrixAt(i, m4); } birds.instanceMatrix.needsUpdate = true; }

  /* ---------- mood along the route: fog, exposure, lamp, glow-worm level ---------- */
  //        route point, fog color, density, exposure, lamp, glow
  const K = [[0, 0x9db0a6, 0.0170, 1.0, 0.10, 0], [3, 0x52625a, 0.0100, 1.12, 0.25, 0], [6, 0x1d2424, 0.010, 1.22, 0.9, 0], [10, 0x1a1712, 0.0055, 1.18, 0.9, 0], [16, 0x1c1814, 0.0050, 1.10, 0.8, 0], [21, 0x1d1510, 0.0055, 1.12, 0.9, 0], [25, 0x0b1214, 0.0080, 1.25, 0.8, 0.25], [28, 0x050c0e, 0.0085, 1.40, 0.35, 0.65], [30, 0x030a0c, 0.0080, 1.65, 0.07, 1.0], [33, 0x040a0c, 0.0080, 1.65, 0.07, 1.0], [35, 0x120f0c, 0.0070, 1.28, 0.75, 0.3], [37.5, 0x1b1f22, 0.0050, 1.08, 0.7, 0], [43, 0x1e2224, 0.0050, 1.05, 0.7, 0], [46, 0x43504f, 0.0050, 0.92, 0.5, 0], [50, 0x8fa8ac, 0.0045, 0.74, 0.2, 0], [54, 0x9fb1a8, 0.0170, 0.90, 0.10, 0], [56, 0x9db0a6, 0.0170, 1.0, 0.10, 0]].map(k => ({ u: k[0] >= 55 ? 1 : k[0] % 1 ? (routeU(Math.floor(k[0])) + routeU(Math.ceil(k[0]))) / 2 : k[0] ? routeU(k[0]) : 0, c: new THREE.Color(k[1]), d: k[2], e: k[3], l: k[4], g: k[5] }));
  const uIn0 = routeU(5), uIn1 = routeU(44), LAMP = new THREE.Color(1.15, 0.95, 0.70), bg = new THREE.Color(); let expo = -1, glowNow = 0, lampNow = 0.1; if (!(scene.background && scene.background.isColor)) scene.background = bg;
  const ENVI = [0, 4, 8, 11, 16, 21, 26, 31, 35, 40, 46, 51], ENVU = ENVI.map(i => i ? routeU(i) : 0), ENVT = ENVU.map(() => black);
  function mood(u, dt) { const w = wrap(u); let i = 0; while (i < K.length - 2 && K[i + 1].u <= w) i++; const a = K[i], b = K[i + 1], k = Math.min(1, Math.max(0, (w - a.u) / (b.u - a.u))); U.uFogC.value.copy(a.c).lerp(b.c, k); U.uFogD.value = a.d + (b.d - a.d) * k; const e = a.e + (b.e - a.e) * k, l = a.l + (b.l - a.l) * k, g = a.g + (b.g - a.g) * k;
    const q = dt < 0 ? 1 : 1 - Math.exp(-dt / 2.2); if (expo < 0 || dt < 0) { expo = e; glowNow = g; lampNow = l; } expo += (e - expo) * q; glowNow += (g - glowNow) * q; lampNow += (l - lampNow) * q; renderer.toneMappingExposure = expo; U.uAmt.value = glowNow; U.uLampC.value.copy(LAMP).multiplyScalar(lampNow); scene.background.copy(U.uFogC.value).multiplyScalar(w > uIn0 && w < uIn1 ? 0.5 : 1); if (scene.fog) { scene.fog.color.copy(U.uFogC.value); }
    uRain.value = Math.max(1 - ss(routeU(2), routeU(4), w), ss(routeU(54), 0.997, w));
    let j = 0; while (j < ENVU.length - 1 && ENVU[j + 1] <= w) j++; const j2 = (j + 1) % ENVU.length, u1 = j2 ? ENVU[j2] : 1; U.tEnv0.value = ENVT[j]; U.tEnv1.value = ENVT[j2]; U.uEnvK.value = ss(0.15, 0.85, (w - ENVU[j]) / (u1 - ENVU[j])); }

  /* ---------- the cave photographed once from eleven places, for wet shine, water and crystal reflections ---------- */
  // everything is switched on well before it can be seen and off well after (no pop-in)
  for (const c of C) { const t0 = c.test, D = [0, -0.012, 0.012, -0.024, 0.024, -0.036, 0.036, -0.05, 0.05, -0.064, 0.064]; c.test = u => { if (c.span) { const w = wrap(u); if (w < c.span[0] || w > c.span[1]) return false; } for (const d of D) if (t0((u + d + 1) % 1)) return true; return false; }; }
  for (const c of C) c.obj.visible = false;
  prog(0.8); await tick(); const F = ctx.mkF(), cubeCam = [];
  const oldTM = renderer.toneMapping, wasXR = renderer.xr.enabled; renderer.xr.enabled = false; const hidden = []; rig.traverse(o => { if (o !== camera && o.isMesh && o.visible) { hidden.push(o); o.visible = false; } }); motes.visible = false;
  for (let i = 0; i < ENVU.length; i++) { const u = ENVU[i]; mood(u, -1); U.tEnv0.value = U.tEnv1.value = black; for (const c of C) c.obj.visible = !c.mirror && c.obj !== rain && c.obj !== beams && c.test(u); ctx.frameAt(u, F); U.uLamp.value.copy(F.pos).y += 0.5; const lc = U.uLampC.value; lc.multiplyScalar(0.4);
    const rt = new THREE.WebGLCubeRenderTarget(ENVI[i] === 21 || ENVI[i] === 40 ? 256 : 64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.3, 300, rt); cc.position.copy(F.pos); cc.updateMatrixWorld(true); scene.add(cc); cc.update(renderer, scene); scene.remove(cc); cubeCam.push(rt); if (ENVI[i] === 21) { POOLU.t.value = rt.texture; POOLU.c.value.copy(F.pos); } prog(0.8 + 0.12 * (i + 1) / ENVU.length); await tick(); }
  cubeCam.forEach((r, i) => { ENVT[i] = r.texture; }); renderer.toneMapping = oldTM; renderer.xr.enabled = wasXR;
  // warm up: compile every program and upload every buffer and texture now, never during the ride
  for (const c of C) { c.obj.visible = true; c.fc = c.obj.frustumCulled; c.obj.frustumCulled = false; } motes.visible = true; mood(0, -1);
  try { renderer.compile(scene, camera); } catch (e) { /* the warm-up render below also compiles */ }
  { const rt = new THREE.WebGLRenderTarget(8, 8); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); rt.dispose(); const s = renderer.getSize(new THREE.Vector2()); renderer.setScissorTest(true); renderer.setScissor(0, 0, 2, 2); renderer.render(scene, camera); renderer.setScissorTest(false); renderer.setScissor(0, 0, s.x, s.y); }
  for (const c of C) { c.obj.frustumCulled = c.fc; c.obj.visible = c.test(0); } hidden.forEach(o => { o.visible = true; });
  tA.image.data = null; tN.image.data = null; tA.onUpdate = tN.onUpdate = null;
  prog(0.96);

  /* ---------- things to find by looking, and what answers a look ---------- */
  const hot = []; // continuous gaze targets: [x, y, z, kind, index]
  let ping = 0, pingT = 0, hitT = -1, hitK = -1; const pingP = new THREE.Vector3();
  const wake = p => { pingP.copy(p); pingT = 2.6; }; const light = i => { if (hitK !== i || hitT < 0) { hitK = i; hitT = 0; } };
  const CRY = []; for (let i = 0; i + 1 < AN.crystals.length; i += 2) CRY.push({ a: new THREE.Vector3(...AN.crystals[i].slice(0, 3)), b: new THREE.Vector3(...AN.crystals[i + 1].slice(0, 3)), id: AN.crystals[i][4], w: AN.crystals[i][3] });
  const target = (k, i, p, radius, range, onFind) => { const f = FINDS[k]; try { ctx.game && ctx.game.target(p, { tag: f.tag, label: f.label, fact: f.facts[i % f.facts.length], radius, range, onFind }); } catch (e) { /* older engine */ } };
  const releaseAt = tip => { let d = D.find(q => q.st === 0) || D[0]; setDrop(d, tip); d.t = 1.6; };
  { let n = 0; for (const t of dripT) { hot.push([t[0], t[1] + 0.3, t[2], 0, t]); if (n < 9 && t[3] < WATER.drip + 0.1) { const p = new THREE.Vector3(t[0], t[1] + 0.3, t[2]); target('tite', n++, p, 0.7, 20, () => { wake(p); releaseAt(t); }); } }
    AN.tips.filter(t => t[4] > 14.5 && t[4] < 23.4).forEach(t => hot.push([t[0], t[1] + 0.4, t[2], 1, t]));
    AN.fossils.forEach((f, i) => { const p = new THREE.Vector3(f[0], f[1], f[2]); target('shell', i, p, f[3] * 0.8, 16, () => wake(p)); hot.push([f[0], f[1], f[2], 1, f]); });
    CRY.slice(0, 22).forEach((c, i) => { const p = c.a.clone().lerp(c.b, 0.55); if (i < 12) target('crystal', i, p, 1.5, 30, () => light(i)); });
    if (AN.glow.length) for (let i = 0; i < 3; i++) { const g = AN.glow[(AN.glow.length * (i + 0.5) / 3) | 0]; target('worm', i, new THREE.Vector3(g[0], g[1], g[2]), 1.6, 22); }
    const v = AN.vines[Math.floor(AN.vines.length * 0.4)]; if (v) target('vine', 0, new THREE.Vector3(v[0], v[1], v[2]), 1.2, 26); }
  let look = -1, lookT = 0, scan = 0, best = -1, bestA = 0; const gz = U.uGaze.value; const seg = new THREE.Vector3();
  const uC0 = routeU(37), uC1 = routeU(44);
  function gaze(dt, w) { camera.getWorldPosition(camW); camera.getWorldDirection(dir);
    // look at glow-worms and they answer slowly
    if (w > uG0 && w < uG1) { const up = Math.max(0.10, dir.y), d = Math.min(26, Math.max(6, (-28.5 - camW.y) / up)); tmp.copy(camW).addScaledVector(dir, d); const k = 1 - Math.exp(-dt * 0.8); gz.x += (tmp.x - gz.x) * k; gz.y += (tmp.y - gz.y) * k; gz.z += (tmp.z - gz.z) * k; gz.w += ((dir.y > 0.02 ? 1 : 0) - gz.w) * (1 - Math.exp(-dt * 0.5)); } else gz.w = 0;
    if (scan === 0) { best = -1; bestA = 0.9975; }
    for (let q = 0; q < 24 && scan < hot.length; q++, scan++) { const h = hot[scan]; tmp.set(h[0] - camW.x, h[1] - camW.y, h[2] - camW.z); const l = tmp.length(); if (l < 24) { const c = tmp.dot(dir) / l; if (c > bestA) { bestA = c; best = scan; } } }
    if (scan >= hot.length) { scan = 0; if (best === look && best >= 0) lookT += dt * Math.max(1, hot.length / 24); else { look = best; lookT = 0; } if (lookT > 0.7 && look >= 0) { const h = hot[look]; tmp.set(h[0], h[1], h[2]); if (pingT < 1) { wake(tmp); if (h[3] === 0) releaseAt(h[4]); } } }
    if (w > uC0 && w < uC1 && hitT < 0) { let bi = -1, bd = 0.045; for (let i = 0; i < CRY.length; i++) { const c = CRY[i]; for (let k = 0.2; k < 1; k += 0.2) { seg.copy(c.a).lerp(c.b, k).sub(camW); const l = seg.length(); if (l > 34) continue; const s = Math.sqrt(Math.max(0, 1 - (seg.dot(dir) / l) ** 2)); if (seg.dot(dir) > 0 && s < bd) { bd = s; bi = i; } } } if (bi >= 0 && bi === crySeen) { cryT += dt; if (cryT > 0.7) light(bi); } else { crySeen = bi; cryT = 0; } } }
  let crySeen = -1, cryT = 0;

  /* ---------- per frame ---------- */
  function update(dt, t, u) { dt = Math.min(dt, 0.1); U.uTime.value = t % 3600; const w = wrap(u); mood(u, dt); U.uScale.value = ctx.pointScale || 700; ctx.frameAt(u, F);
    U.uLamp.value.set(F.pos.x + F.T.x * 0.8, F.pos.y + 0.9, F.pos.z + F.T.z * 0.8); gaze(dt, w); if (drops.visible) updateDrops(dt); if (birds.visible) updateBirds(t);
    pingT = Math.max(0, pingT - dt); ping += ((pingT > 0 ? 1 : 0) - ping) * (1 - Math.exp(-dt * 1.4)); if (pingT > 0 && ping < 0.02) U.uPing.value.copy(pingP); else if (pingT > 0) U.uPing.value.lerp(pingP, 1 - Math.exp(-dt * 3)); U.uPingC.value.setRGB(1.5 * ping, 1.15 * ping, 0.72 * ping);
    if (hitT >= 0 && hitK >= 0 && CRY[hitK]) { hitT += dt; const amt = ss(0, 0.8, hitT) * (1 - ss(6, 9, hitT)); U.uHit.value.set(CRY[hitK].id, amt, 0.15 + 1.2 * ss(0, 3.6, hitT), 0); if (hitT > 9) { hitT = -1; crySeen = -1; } } }
  window.__cave = { buildMs: performance.now() - T0, TT, C, U, AN, tris, light, wake, mood, CRY };
  prog(1);
  return { update, cullables: C };
}

/* the rider, seen from behind: a clear water drop */
function avatar(ctx) {
  const g = new THREE.SphereGeometry(0.42, 40, 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.42; if (y > 0) { const k = 1 - 0.62 * Math.pow(y, 1.4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 0.42 * 1.55); } } g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ uniforms: U || {}, vertexShader: 'varying vec3 vN, vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'precision highp float; uniform samplerCube tEnv0, tEnv1; uniform float uEnvK; uniform vec3 uLamp, uLampC; varying vec3 vN, vP; vec3 env(vec3 d, float l){ return mix(textureLod(tEnv0, d, l).rgb, textureLod(tEnv1, d, l).rgb, uEnvK); } void main(){ vec3 V = normalize(cameraPosition - vP), n = normalize(vN); float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 4.0); vec3 I = refract(-V, n, 0.72); vec3 c = env(vec3(I.x, -I.y, I.z), 0.8) * vec3(0.90, 1.0, 1.04) * 1.1 + 0.015; c = mix(c, env(reflect(-V, n), 0.4) * 1.3, F); vec3 h = normalize(normalize(vec3(-0.3, 0.9, 0.4)) + V); c += pow(max(dot(n, h), 0.0), 220.0) * 0.6; gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new ctx.THREE.Mesh(g, m); o.position.set(0, -0.25, 0); const grp = new ctx.THREE.Group(); grp.add(o); return { obj: grp, update(dt, t) { const s = 0.02 * Math.sin(t * 1.7); o.scale.set(1 - s, 1 + s * 1.3, 1 - s); } };
}

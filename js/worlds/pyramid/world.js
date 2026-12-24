// LookInsideVR world: "Inside the Great Pyramid". Contract: /WORLD-API.md (module-only world).
// A seated ride at real human scale (1 unit = 1 meter): the north face at golden hour, the hidden corridor, the tight passages,
// the Queen's Chamber, the Grand Gallery, the King's Chamber, the space above it, an imagined Big Void, and the summit at night.
// Every stone is modeled and lit offline (assets/pyramid/*.bin hold the finished light); photo-scanned stone adds the close detail.
// Facts: FACTS-SOURCES.md. Scanned assets: ASSET-CREDITS.md. Shapes, light and code are original work.
import * as THREE from 'three';
import { routePoints, routeU, ROUTE } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { SKY, STONE_VS, STONE_FS, SKY_FS } from './shaders.js';
import { lanternGeo, buildProps } from './props.js';

const A = '/assets/pyramid/', V = '?v=7.2';
export default {
  id: 'pyramid', name: 'Inside the Great Pyramid', short: 'Great Pyramid', page: '/inside-the-great-pyramid/',
  blurb: 'Float past giant stones at sunset, slip into a hidden corridor, climb the Grand Gallery, stand in the King\'s Chamber and rise out of the top under the stars.',
  introTitle: 'You are going inside the Great Pyramid',
  introBody: 'It is golden hour at Giza. In front of you stands a mountain made of stone blocks, about 4,500 years old. A small lamp will lead you through hidden and famous rooms, all the way to the top. The rooms have their real sizes. The rough tunnels that join some of them are made up, and so is the inside of the Big Void. Calm, slow and family friendly.',
  introFun: 'I am Fanous. It means lantern. I have been waiting ages for a visitor. Follow my light!',
  guide: { name: 'Fanous', shape: 'ember', color: 0xffc46b },
  audio: { whoosh: 210, drone: 44, heartbeat: false, sparkle: 'none' },
  uiAccent: '#b9772e',
  gradient: [[0, '#e0a964'], [0.25, '#8a6238'], [0.45, '#4a3420'], [0.66, '#8a3f30'], [0.8, '#2b3a5c'], [0.92, '#141b33'], [1, '#e0a964']],
  map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From the sand to the summit and back again.',
  events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#ffe2b8', '#5a4128'], lamp: '#ffd9a0', rim: '#b9772e', membrane: '#2a1d12', accent: '#ffc46b',
  stops: STOPS, path: routePoints, tubeRadius: 1.0, chamberRadius: 6,
  fog: '#0d0906', fogDensity: 0.004, particles: [], ownsScene: true, exposure: 1.0, far: 2600, scale: 0.62, boom: [1.5, 0.28],
  missions: MISSIONS, badge: BADGE, build, avatar
};
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; let x = s; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; return (x >>> 0) / 4294967296; };
const img = n => new Promise(res => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i)); i.onerror = () => { console.warn('[pyramid] asset missing', n); res(null); }; i.src = A + n + V; });
async function bin(n) { try { const r = await fetch(A + n + V); if (!r.ok) throw new Error(r.status); let b = await r.arrayBuffer(); const h = new Uint8Array(b, 0, 2); if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return b; } catch (e) { console.warn('[pyramid] asset missing', n, e && e.message); return null; } }

// which part of the route (in route points) sees which set
const SEE = { X: [-1.6, 17], GN: [-1.6, 17], XE: [-1.6, 17], XW: [-1.6, 9], SH: [-8.1, 17], SB: [74.9, 81.8], GF: [-8.1, 17], FP: [-8.1, 9], TP: [74.9, 81.8],
  C: [6, 18.4], D: [10.5, 24], A: [10.5, 29.6], H: [21.6, 38], Q: [25.6, 40.5], T4: [33, 45], G0: [40, 57], G1: [41, 57], G2: [41, 57], G3: [41.6, 58], Gf: [40, 57], N: [46, 62], K: [51.5, 66.2], T5: [55, 68.5], R: [57.5, 72], Re: [57.5, 69.1], V: [66.2, 74.15] };

async function build(ctx) {
  const T0 = performance.now(), TT = [], { scene, rig, renderer, camera, wrap } = ctx, R = rng(7), n = ROUTE.length;
  const prog = p => { TT.push(p.toFixed(2) + ':' + Math.round(performance.now() - T0)); try { ctx.progress(p); } catch (e) { /* older engine */ } }, tick = async () => { try { await ctx.tick(); } catch (e) { /* ignore */ } };
  const NL = 8, names = []; for (let i = 0; i < NL; i++) names.push(`l${i}_a.webp`, `l${i}_n.webp`); let done = 0; const count = p => p.then(x => { prog(0.02 + 0.45 * ++done / (NL * 2 + 3)); return x; });
  const pImg = names.map(q => count(img(q))), pB = [count(bin('interior.bin')), count(bin('exterior.bin')), count(fetch(A + 'pyramid.json' + V).then(r => r.json()).catch(() => null))];
  /* ---------- photo-scanned stone in two texture arrays ---------- */
  const SZ = 1024, cv = document.createElement('canvas'); cv.width = cv.height = SZ; const c2 = cv.getContext('2d', { willReadFrequently: true });
  const arr = async (odd, srgb) => { const data = new Uint8Array(SZ * SZ * 4 * NL);
    for (let i = 0; i < NL; i++) { const im = await pImg[i * 2 + odd]; if (im) c2.drawImage(im, 0, 0, SZ, SZ); else { c2.fillStyle = odd ? 'rgb(128,128,128)' : i === 2 ? '#7a4a40' : '#b49a78'; c2.fillRect(0, 0, SZ, SZ); } data.set(c2.getImageData(0, 0, SZ, SZ).data, i * SZ * SZ * 4); await tick(); }
    const t = new THREE.DataArrayTexture(data, SZ, SZ, NL); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const tA = await arr(0, true), tN = await arr(1, false); prog(0.52); const [bI, bE, META] = await Promise.all(pB); prog(0.58); await tick();

  /* ---------- shared uniforms and materials ---------- */
  const black = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }).texture;
  const SUN = new THREE.Vector3(0.87, 0.285, 0.25).normalize();
  const U = { uTime: { value: 0 }, tA: { value: tA }, tN: { value: tN }, uSun: { value: SUN }, uDay: { value: 1 }, uOpen: { value: 1 }, uBg: { value: new THREE.Color(0.016, 0.0115, 0.0075) }, uNight: { value: new THREE.Color(0.165, 0.205, 0.295) }, uFill: { value: new THREE.Color(0.030, 0.036, 0.046) }, uFogC: { value: new THREE.Color(0.030, 0.027, 0.025) }, uHaze: { value: 0.00075 },
    uLamp: { value: new THREE.Vector3() }, uLampC: { value: new THREE.Color() }, tEnv: { value: black }, uBoxA: { value: new THREE.Vector3(-1e3, -1e3, -1e3) }, uBoxB: { value: new THREE.Vector3(1e3, 1e3, 1e3) }, uBoxC: { value: new THREE.Vector3() }, uScale: { value: 700 } };
  const mk = (gain, def) => new THREE.ShaderMaterial({ vertexShader: STONE_VS, fragmentShader: STONE_FS, uniforms: { ...U, uGain: { value: gain }, uVeil: { value: 0 } }, defines: def || {} });
  const M = { out: mk(0.46, { OUT: 1 }), c: mk(0.62), in: mk(0.62), room: mk(0.92, { ROOM: 1 }), n: mk(0.74, { ROOM: 1 }), re: mk(0.62), g: mk(0.50), v: mk(0.8, { VOID: 1 }) }; for (const k in M) M[k].name = 'stone-' + k;
  const matOf = k => /^(X|GN|GF|SH|SB|FP|TP)/.test(k) ? M.out : k === 'C' ? M.c : k === 'K' ? M.room : k === 'N' ? M.n : k === 'Re' ? M.re : k[0] === 'G' ? M.g : k[0] === 'V' ? M.v : M.in;

  /* ---------- the stones ---------- */
  const uAt = i => i < 0 ? routeU(i + n) - 1 : routeU(i), C = [], ranges = r => (Array.isArray(r[0]) ? r : [r]).map(q => [uAt(q[0]), uAt(q[1])]);
  const vis = (obj, r) => { const q = ranges(r); C.push({ obj, test: u => { const w = wrap(u); for (const [a, b] of q) if ((w >= a && w <= b) || (a < 0 && w >= a + 1)) return true; return false; } }); return obj; };
  const outG = new THREE.Group(); outG.name = 'outside'; scene.add(outG); let tris = 0;
  const sets = (buf, meta, parent) => { if (!buf || !meta) return; const nv = meta.nv, nt = meta.nt, al = x => Math.ceil(x / 4) * 4; let o = 0; const P = new Int16Array(buf, o, nv * 3); o += al(nv * 6); const UV = new Int16Array(buf, o, nv * 2); o += nv * 4; const B = ['aN', 'aL', 'aD', 'aT'].map(() => { const b = new Uint8Array(buf, o, nv * 4); o += nv * 4; return b; }); const I = new Uint16Array(buf, o, nt * 3);
    for (const [k, t0, tn, v0, vn, cx, cy, cz, sc, ...bb] of meta.chunks) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.subarray(v0 * 3, (v0 + vn) * 3), 3)); g.setAttribute('aU', new THREE.BufferAttribute(UV.subarray(v0 * 2, (v0 + vn) * 2), 2)); ['aN', 'aL', 'aD', 'aT'].forEach((a, i) => g.setAttribute(a, new THREE.BufferAttribute(B[i].subarray(v0 * 4, (v0 + vn) * 4), 4, true))); g.setIndex(new THREE.BufferAttribute(I.subarray(t0 * 3, (t0 + tn) * 3), 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]) / 2 / sc); const m = new THREE.Mesh(g, matOf(k)); m.name = 'stone-' + k; m.position.set(cx, cy, cz); m.scale.setScalar(sc); m.updateMatrix(); m.matrixAutoUpdate = false; m.renderOrder = /^(GF|SH|SB|FP)/.test(k) ? 1 : 0; parent.add(m); tris += tn; vis(m, SEE[k] || SEE[k[0]] || [0, n - 0.01]); } };
  sets(bI, META && META.interior, scene); prog(0.68); await tick(); sets(bE, META && META.exterior, outG); prog(0.74); await tick();
  const TG = (META && META.targets) || {}, FR = (META && META.frames) || {};
  // at night the same pyramid is moved so that its summit lies under the last part of the route
  const NIGHT = { x: 64.5, y: 43.4 - ((META && META.ext && META.ext.top) || 137.8), z: 107.5, a: -111.6 * Math.PI / 180 }; let night = false;
  const place = nn => { if (nn === night) return; night = nn; if (nn) { outG.position.set(NIGHT.x, NIGHT.y, NIGHT.z); outG.rotation.y = NIGHT.a; } else { outG.position.set(0, 0, 0); outG.rotation.y = 0; } outG.updateMatrixWorld(true); };

  /* ---------- sky ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }', fragmentShader: SKY_FS })); sky.name = 'sky'; sky.frustumCulled = false; sky.renderOrder = 2; scene.add(sky);

  /* ---------- lamps, the guide lantern, small props ---------- */
  const fix = (META && META.fix) || [], lg = lanternGeo(THREE), lampMat = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: 'attribute vec4 aC; varying vec4 vC; varying vec3 vN, vP; void main(){ mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\n m = m * instanceMatrix;\n#endif\n vec4 w = m * vec4(position, 1.0); vP = w.xyz; vN = mat3(m) * normal; vC = aC; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec4 vC; varying vec3 vN, vP; ${SKY} void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float f = max(dot(n, v), 0.0); vec3 r = reflect(-v, n); float g = pow(max(r.y * 0.5 + 0.5, 0.0), 4.0); vec3 c = vC.rgb * (0.20 + 0.34 * g + 0.22 * pow(1.0 - f, 2.0)); c = mix(c, vec3(3.6, 2.05, 0.82) * (0.45 + 0.75 * f * f) * mix(0.62, 0.30, uDay * uOpen), vC.a); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }); lampMat.name = 'lantern';
  { const m4 = new THREE.Matrix4(), by = {}; fix.forEach(p => { const s = p[0] < -9 + 0.01 && p[2] > 28 && p[2] < 31 || (p[2] > 28 && p[2] < 31 && p[0] > -9 && p[0] < 34.4) ? 'Gf' : p[2] > 40 && p[0] < 0 ? (p[2] > 82 ? 'C' : p[2] > 61.5 ? 'D' : p[2] > 48.8 ? 'A' : 'H') : p[0] < 0 ? 'Q' : p[0] < 41.2 ? 'N' : p[2] < 39 ? 'K' : 'R'; (by[s] = by[s] || []).push(p); });
    for (const s in by) { const im = new THREE.InstancedMesh(lg, lampMat, by[s].length); by[s].forEach((p, i) => { m4.makeRotationY(R() * 6.28); m4.setPosition(p[0], p[1], p[2]); im.setMatrixAt(i, m4); }); im.name = 'lamps-' + s; im.computeBoundingSphere(); scene.add(im); vis(im, SEE[s]); } }
  const guide = new THREE.Mesh(lg, lampMat); guide.name = 'guide-lantern'; guide.scale.setScalar(0.8); rig.add(guide);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uK: { value: 0.2 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv - 0.5; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * 0.9; gl_Position = projectionMatrix * c; }', fragmentShader: 'uniform float uK; varying vec2 vU; void main(){ float r = max(0.0, 1.0 - length(vU) * 2.0); gl_FragColor = vec4(vec3(1.0, 0.58, 0.24) * r * r * r * uK, 1.0); }' })); glow.name = 'guide-glow'; glow.renderOrder = 6; guide.add(glow);
  const props = buildProps({ THREE, ctx, scene, outG, U, R, TG, FR, vis, SEE, META, uAt, SKY, M }); prog(0.82); await tick();

  /* ---------- the granite rooms photographed once, for soft reflections ---------- */
  let kEnv = black, nEnv = black; const kBox = [[-1e3, -1e3, -1e3], [1e3, 1e3, 1e3], [0, 0, 0]], nBox = kBox;
  const F = ctx.mkF(), only = k => { for (const c of C) c.obj.visible = c.obj.name.endsWith('-' + k); };
  if (FR.K) { const wasXR = renderer.xr.enabled, tm = renderer.toneMapping; renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping; rig.visible = false; sky.visible = guide.visible = false; U.uOpen.value = 0; const shoot = (k, p, s) => { only(k); const rt = new THREE.WebGLCubeRenderTarget(s, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.05, 60, rt); cc.position.set(...p); U.uLampC.value.setRGB(0, 0, 0); scene.add(cc); cc.updateMatrixWorld(true); cc.update(renderer, scene); scene.remove(cc); return rt.texture; };
    const loc = (f, x, y, z) => [0, 1, 2].map(i => f.o[i] + f.r[i] * x + f.u[i] * y + f.f[i] * z), kc = loc(FR.K, 4.1, 2.2, 2.6), nc = loc(FR.N, 0, 1.7, 1.75); kEnv = shoot('K', kc, 128); nEnv = shoot('N', nc, 64); const box = (f, a, b, c) => { const p = loc(f, ...a), q = loc(f, ...b); return [p.map((v, i) => Math.min(v, q[i])), p.map((v, i) => Math.max(v, q[i])), c]; };
    const kb = box(FR.K, [-1.1, 0, 0], [9.37, 5.84, 5.23], kc), nb = box(FR.N, [-1.22, 0, 0], [1.22, 3.79, 3.5], nc); kBox.splice(0, 3, ...kb); build.nBox = nb; renderer.xr.enabled = wasXR; renderer.toneMapping = tm; rig.visible = true; sky.visible = guide.visible = true; }
  tA.image.data = null; tN.image.data = null; const NB = build.nBox || nBox; prog(0.92);

  /* ---------- the mood along the route ---------- */
  const I = i => uAt(i), SW = uAt(81.45), Z = [I(9.8), I(12.6), I(16.6), I(17.6), I(72.9), I(74.6), I(75), I(76), SW - 2.4 / ctx.L, I(77.1), SW, I(80.2), SW + 0.4 / ctx.L, SW + 2.8 / ctx.L, I(67.6), I(68.9), I(72.7), I(74.0), I(56.2), I(57.4), I(66), I(69), I(11.4), I(14.2)], bgIn = [0.016, 0.0115, 0.0075], bgV = [0.011, 0.014, 0.026];
  let room = -1; const setRoom = k => { if (k === room) return; room = k; const b = k ? kBox : NB; U.tEnv.value = k ? kEnv : nEnv; U.uBoxA.value.set(...b[0]); U.uBoxB.value.set(...b[1]); U.uBoxC.value.set(...b[2]); };
  function mood(u) { const w = wrap(u), sm = (a, b) => ss(Z[a], Z[b], w), outNight = w > Z[4];
    U.uOpen.value = w < Z[3] ? 1 - sm(2, 3) : sm(4, 5); U.uDay.value = outNight ? sm(9, 11) : 1; U.uHaze.value = 0.00038 + 0.00042 * U.uDay.value; place(w > Z[4] && w < Z[10]);
    M.out.uniforms.uVeil.value = w < Z[4] ? 0 : w < Z[8] ? 1 - sm(6, 7) : w < Z[10] ? sm(8, 10) : 1 - sm(12, 13); M.re.uniforms.uVeil.value = sm(14, 15); M.c.uniforms.uGain.value = 0.74 - 0.12 * ss(Z[22], Z[23], w); M.v.uniforms.uVeil.value = sm(16, 17);
    const kv = sm(20, 21); U.uBg.value.setRGB(bgIn[0] + (bgV[0] - bgIn[0]) * kv, bgIn[1] + (bgV[1] - bgIn[1]) * kv, bgIn[2] + (bgV[2] - bgIn[2]) * kv);
    const inside = w < Z[4] ? sm(0, 1) : 1 - sm(4, 5), kk = 0.08 + 0.50 * inside; U.uLampC.value.setRGB(1.0 * kk, 0.78 * kk, 0.56 * kk); glow.material.uniforms.uK.value = 0.10 + 0.13 * inside; setRoom(w > Z[18] ? 1 : 0); }
  // chosen a little ahead of the doorway: from inside the passage neither room is reflected strongly
  // the lantern hangs in the rider's own frame, a little low and to one side, so it never crosses the middle of the view
  function lampAt(t) { guide.position.set(-0.52 + 0.02 * Math.sin(t * 0.63), -0.72 + 0.02 * Math.sin(t * 0.9) + F.T.y * 1.1, -1.75); guide.rotation.set(0.03 * Math.sin(t * 0.8), 0.4, 0.03 * Math.sin(t * 0.7 + 1)); rig.updateMatrixWorld(true); U.uLamp.value.setFromMatrixPosition(guide.matrixWorld); }
  function update(dt, t, u, vel, state) { U.uTime.value = t % 3600; U.uScale.value = ctx.pointScale || 700; ctx.frameAt(u, F); mood(u); lampAt(t); props.update(Math.min(dt, 0.1), t, wrap(u), state); }
  // rooms are switched on well before the rider can see them and off well after (no pop-in)
  for (const c of C) { const t0 = c.test; c.test = u => { for (const d of [0, -0.011, 0.011, -0.022, 0.022]) if (t0((u + d + 1) % 1)) return true; return false; }; }
  ctx.frameAt(0, F); mood(0); lampAt(0); for (const c of C) c.obj.visible = c.test(0);
  for (const k in FINDS) { const p = props.at[k] || (TG[k] && new THREE.Vector3(...TG[k])); if (!p) continue; const [tag, label, fact, radius, range] = FINDS[k]; try { if (ctx.game) ctx.game.target(p, { tag, label, fact, radius, range, onFind: () => props.found(k) }); } catch (e) { /* older engine */ } }
  window.__pyramid = { buildMs: performance.now() - T0, TT, C, U, M, tris, uAt, props, META, outG }; prog(1);
  return { update, cullables: C };
}
function avatar(ctx) { // seen from behind: the rider is a small brass lantern too
  const g = new ctx.THREE.Group(), m = new ctx.THREE.Mesh(lanternGeo(ctx.THREE), new ctx.THREE.ShaderMaterial({ vertexShader: 'attribute vec4 aC; varying vec4 vC; varying vec3 vN, vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vC = aC; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'precision highp float; varying vec4 vC; varying vec3 vN, vP; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float f = max(dot(n, v), 0.0); vec3 r = reflect(-v, n); float g = pow(max(r.y * 0.5 + 0.5, 0.0), 4.0); vec3 c = vC.rgb * (0.22 + 0.6 * g + 0.4 * pow(1.0 - f, 2.0)); c = mix(c, vec3(3.2, 1.8, 0.75) * (0.45 + 0.75 * f * f) * 0.6, vC.a); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  m.scale.setScalar(1.3); m.position.y = -0.2; g.add(m); return { obj: g, update(dt, t) { m.rotation.z = 0.05 * Math.sin(t * 0.9); m.position.y = -0.2 + 0.015 * Math.sin(t * 1.1); } };
}

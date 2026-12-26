// LookInsideVR world: "Inside a Guinea Pig Home". Contract: /WORLD-API.md (module-only world).
// Shrink to mouse size and follow Fluffles, the family's real guinea pig: his playpen in the kitchen, his carrier and quilted
// cave, the hay pile and the greens, then through a hay tunnel on an imagination trip to a wild highland grassland where his
// wild cousins live in the grass runways, and home again. Scale: 1 m in the world = 4 cm. Facts: FACTS-SOURCES.md.
import * as THREE from 'three';
import { EYE, TUBE_R, routePoints, ptU, posAt, tanAt, T1, T2, SWAP, LEN, groundH, STOP_AT, MARKS } from './path.js';
import { STOPS, MISSIONS, BADGE, FINDS } from './stops.js';
import { drawMap, MAP_STOPS, MAP_ROUTE } from './map.js';
import { mat, placeUniforms, hayMesh, loadTex, loadJson, loadKitchen, RUSTLE, ASSETS, PIG, PIXEL, rng, cl, ss, TAU, V } from './mats.js';
import { loadCavy, loadHair, cavyLight, cavyMaterial, Cavy } from './cavy.js';
import { buildHome, rugH, HOME } from './home.js';
import { buildWild, buildHawk, HERD, SUNW } from './wild.js';
import { Bag, leaf } from './plants.js';
import { Snacks } from './snacks.js';

export default {
  id: 'guineapig', name: 'Inside a Guinea Pig Home', short: 'Guinea Pig Home', page: '/inside-a-guinea-pig-home/',
  blurb: 'Shrink to the size of a mouse and spend an afternoon with Fluffles: his playpen, his quilted cave and a mountain of timothy hay. Then follow him through a hay tunnel on an imagination trip to his wild cousins in the tall grass.',
  introTitle: 'You are the size of a mouse', introBody: 'Fluffles is a real guinea pig. His playpen, carrier, rug and quilted cave are recreated in 3D, in a kitchen we styled for the ride. Look up: the cabinets tower like buildings. Later, a hay tunnel takes you on an imagination trip to the wild grassland where his cousins live.', introFun: 'Stay close to Fluffles. He knows every tunnel!',
  guide: { name: 'Fluffles', shape: 'drop', color: 0xf2efe8 }, audio: { whoosh: 380, drone: 74, heartbeat: false, sparkle: 'none' }, uiAccent: '#8a6a2c',
  gradient: [[0, '#d8c79a'], [0.25, '#c9a86a'], [0.35, '#8f8a4a'], [0.7, '#c9a24e'], [1, '#d8c79a']], map: { draw: drawMap, stops: MAP_STOPS, get route() { return MAP_ROUTE; } },
  lap: false, lapDone: 'From the hay pile to the wild grass and home again. Fluffles says thanks for visiting!', events: [], pattern: 'fiber', pulse: false, radial: 16, hemi: ['#fff2dc', '#7a5f3c'], lamp: '#ffe2b0', rim: '#c9a24e', membrane: '#3a2c18', accent: '#c9a24e',
  stops: STOPS, path: routePoints, tubeRadius: 3, chamberRadius: 12, fog: '#d6c7a6', fogDensity: 0.002, particles: [], ownsScene: true, exposure: 1.0, far: 900, scale: 1.4, boom: [3.2, 1.3], missions: MISSIONS, badge: BADGE, build
};

async function loadRocks() { // the stones: a plain GLB with one named mesh per stone
  const { GLTFLoader } = await import('../../../vendor/three/addons/loaders/GLTFLoader.js'), g = await new GLTFLoader().loadAsync(ASSETS + 'rocks.glb'), o = {}; g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (m.isMesh) { const q = m.geometry.clone().applyMatrix4(m.matrixWorld); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); o[m.name] = q; } }); return o;
}

/* ---- the two hay tunnels: a woven tube with loose stems and a thick rolled rim at each mouth ---- */
function buildTunnels(T, home, uTime) {
  const tun = new THREE.Group(), spots = [], R = rng(31), p = V(), t = V(), U = placeUniforms(uTime, [0, 1, 0], home.shade, 110, 50, 4);
  for (const [a, b] of [T1, T2]) {
    const u0 = ptU(a), u1 = ptU(b), nL = 90, nr = 26, P = [], UV = [], C = [], I = [], LT = (u1 - u0) * LEN;
    for (let j = 0; j <= nL; j++) {
      const f = j / nL, u = u0 + (u1 - u0) * f; posAt(u, p); tanAt(u, t); const cy = p.y + 1.0, l = Math.hypot(t.x, t.z), nx = t.z / l, nz = -t.x / l, m = Math.min(f, 1 - f) * LT, lit = 0.26 + 0.85 * Math.exp(-m / 5);
      for (let i = 0; i <= nr; i++) {
        const q = i / nr * TAU, r = TUBE_R * (1 + 0.035 * Math.sin(q * 7 + j * 0.8) + 0.03 * Math.sin(q * 3 - j * 0.35)), c = Math.cos(q), s = Math.sin(q), y = Math.max(cy + s * r * 0.98, p.y - EYE + 0.08), k = lit * (s < -0.6 ? 0.7 : 1);
        P.push(p.x + nx * c * r, y, p.z + nz * c * r); UV.push(q / TAU * 4, f * LT / 5.2); C.push(k * 1.05, k * 0.98, k * 0.82);
        if (j > 0 && j < nL && i < nr && R() < 0.42 && s > -0.72) { const rr = r * (0.97 - 0.05 * R()); spots.push([p.x + nx * c * rr, cy + s * rr * 0.98, p.z + nz * c * rr, Math.atan2(-t.z, t.x) + (R() - 0.5) * 1.1, (R() - 0.5) * 0.5, 1.3 + 1.7 * R(), 0.8, 0.95 * lit + 0.06]); }
      }
    }
    for (let j = 0; j < nL; j++) for (let i = 0; i < nr; i++) { const q = j * (nr + 1) + i, w = q + nr + 1; I.push(q, w, q + 1, w, w + 1, q + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat({ map: T.hayC, normalMap: T.hayN, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, envMap: home.env, envMapIntensity: 1.1 }, U, { place: 'home', nodir: 1, id: 'tun', colorOff: 1, map: '#include <map_fragment>\n diffuseColor.rgb *= gl_FrontFacing ? vColor : vec3(0.95, 0.92, 0.80);' })); m.name = 'hay tunnel'; m.renderOrder = 2; tun.add(m);
    for (const f of [u0, u1]) { posAt(f, p); tanAt(f, t); const cy = p.y + 1.0, l = Math.hypot(t.x, t.z); for (let i = 0; i < 150; i++) { const q = R() * TAU, r = TUBE_R * (1.02 + 0.10 * R()), c = Math.cos(q), s = Math.sin(q), y = cy + s * r, w = (R() - 0.5) * 0.7; if (y < p.y - EYE) continue; spots.push([p.x + t.z / l * c * r + t.x * w, y, p.z - t.x / l * c * r + t.z * w, Math.atan2(-t.z, t.x) + 1.57 * (Math.abs(s) > 0.6 ? 1 : 0.35) + (R() - 0.5) * 0.9, c * s * 1.1 * (R() - 0.2), 1.6 + 1.2 * R(), 1.1, 0.9]); } }
  }
  const hm = mat({ color: 0xffffff, map: T.bladeC, roughness: 0.8, envMap: home.env, envMapIntensity: 1.1, alphaToCoverage: true }, U, { place: 'home', nodir: 1, id: 'hayt', fade: [17, 27], map: '{ vec4 tb = texture2D(map, vMapUv, 0.5); diffuseColor.rgb *= 0.55 + 1.5 * dot(tb.rgb, vec3(0.33)); }' });
  for (const L of [spots.filter(s => s[2] > 0), spots.filter(s => s[2] <= 0)]) for (const im of hayMesh(L, hm, 2)) { im.name = 'tunnel hay'; tun.add(im); } return tun;
}
/* ---- dust in the window light, seeds on the wind: tiny soft points that fade out before they come close ---- */
function buildMotes(uTime) {
  const N = 260, a = new Float32Array(N * 3), r = rng(3); for (let i = 0; i < N * 3; i++) a[i] = r() * 40; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.boundingSphere = new THREE.Sphere(V(), 1e5);
  const U = { uTime, uC: { value: V() }, uS: { value: 600 }, uCol: { value: V(0.9, 0.85, 0.7) } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'uniform float uTime, uS; uniform vec3 uC; varying float vA; void main() { vec3 p = position + vec3(0.35, 0.05, 0.22) * uTime + vec3(sin(uTime * 0.3 + position.z), sin(uTime * 0.23 + position.x), cos(uTime * 0.27 + position.y)) * 0.5; p = mod(p - uC, 40.0) - 20.0; float d = length(p); vA = smoothstep(2.0, 5.0, d) * (1.0 - smoothstep(12.0, 19.0, d)); vec4 mv = viewMatrix * vec4(p + uC, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.035 * uS / max(-mv.z, 0.5), 1.5, 7.0); }',
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol, vA * 0.34 * smoothstep(0.5, 0.1, d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.name = 'motes'; m.renderOrder = 9; return { m, U };
}

async function build(ctx) {
  const t0 = performance.now(), prog = p => { try { ctx.progress && ctx.progress(p); } catch (e) { /* older engine */ } }, tick = async () => { try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ } }, { scene, camera, renderer, ENV } = ctx, uTime = ENV.uTime; prog(0.04);
  const tx = (n, srgb, o = {}) => loadTex(n, { srgb: !!srgb, ...o }), gl = { flip: false }, T = {}, jobs = {
    floorC: tx('floor_c.jpg', 1), floorN: tx('floor_n.jpg'), fleeceC: tx('fleece_c.jpg', 1), fleeceN: tx('fleece_n.jpg'), wool: tx('wool.webp', 0, { repeat: false }), teddyC: tx('teddy_c.jpg', 1), teddyN: tx('teddy_n.jpg'), hayC: tx('hay_c.jpg', 1), hayN: tx('hay_n.jpg'),
    dirtC: tx('dirt_c.jpg', 1), dirtN: tx('dirt_n.jpg'), thatchC: tx('thatch_c.jpg', 1), thatchN: tx('thatch_n.jpg'), bladeC: tx('blade_c.jpg', 1), leafC: tx('leaves_c.webp', 1, { repeat: false }), view: tx('garden_view.jpg', 1, { repeat: false }), sky: tx('sky.jpg', 1, { repeat: false, aniso: 1 }),
    rockAC: tx('rockA_c.jpg', 1, gl), rockAN: tx('rockA_n.jpg', 0, gl), rockBC: tx('rockB_c.jpg', 1, gl), rockBN: tx('rockB_n.jpg', 0, gl), rootC: tx('root_c.jpg', 1, gl), rootN: tx('root_n.jpg', 0, gl),
    rects: loadJson('leaves.json'), rocks: loadRocks().catch(e => { console.warn('[guineapig] stones', e); return null; }), hair: loadHair(renderer), oakC: tx('oak_c.jpg', 1), kitchen: loadKitchen('kitchen.bin?v=9.0'), fluff: loadCavy('fluffles.bin?v=9.4'), cavy: loadCavy('cavy.bin'), far: loadCavy('cavy_far.bin') };
  const keys = Object.keys(jobs); let done = 0; await Promise.all(keys.map(async k => { T[k] = await jobs[k]; prog(0.05 + 0.4 * ++done / keys.length); })); await tick(); for (const k of ['fluff', 'cavy', 'far']) T[k].geo.userData.eyeAx = T[k].info.eyeAx;
  // one sun and one sky light; their colours change over inside the tunnels, where neither place can be seen
  const sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(sun, sun.target, hemi);
  const home = buildHome(ctx, T, uTime); scene.add(home.group); prog(0.62); await tick();
  const wild = await buildWild(ctx, T, uTime, tick); scene.add(wild.group); prog(0.8); await tick();
  scene.add(buildTunnels(T, home, uTime)); prog(0.86); await tick();
  /* ---- Fluffles and the wild cavies ---- */
  const LH = { key: home.sun, keyC: [1.9, 1.75, 1.5], rim: [0.45, 0.72, -0.5], rimC: [1.9, 1.9, 1.95], sky: [0.80, 0.77, 0.72], gnd: [0.80, 0.68, 0.54], eyeWin: 1 }, LW = { key: SUNW, keyC: [3.6, 2.75, 1.75], rim: [0.75, 0.5, 0.45], rimC: [1.7, 1.75, 1.95], sky: [0.78, 0.86, 0.98], gnd: [0.72, 0.56, 0.36], eyeWin: 0 };
  const lH = cavyLight(LH), lW = cavyLight(LW), lF = cavyLight(LH), fMat = cavyMaterial(T.hair, lF, 1 / T.fluff.info.scale), wMat = cavyMaterial(T.hair, lW, 1 / T.cavy.info.scale, 1), FS = 6.0; wMat.uniforms.uSheen.value = 0.45; const fl = new Cavy(T.fluff, fMat, FS, 1); fl.mesh.name = 'Fluffles'; fl.mesh.renderOrder = -6; scene.add(fl.obj);
  const herd = HERD.map((h, i) => { const c = new Cavy(h.hi ? T.cavy : T.far, wMat, h.s, i + 2); c.h = h; if (h.pup) c.headK = 1.16; c.obj.position.set(h.x, groundH(h.x, h.z), h.z); c.obj.rotation.y = h.yaw; c.mesh.renderOrder = -5; wild.group.add(c.obj); return c; });
  const hawk = buildHawk(); hawk.scale.setScalar(4.2); wild.group.add(hawk); const motes = buildMotes(uTime); scene.add(motes.m);
  /* ---- the change of place ---- */
  const uA = ptU(SWAP[0]), uB = ptU(SWAP[1]), col = (r, g, b) => new THREE.Color(r, g, b), PL = {
    home: { bg: new THREE.Color(0xd9ccb2), fog: new THREE.Color(0xd9ccb2), fd: 0.0016, d: home.sun, sun: col(1.0, 0.94, 0.84), si: 2.0, sky: col(1.0, 0.96, 0.9), gnd: col(0.62, 0.52, 0.42), hi: 0.80, m: [0.95, 0.9, 0.8] },
    wild: { bg: wild.sky, fog: new THREE.Color(0xc9b48a), fd: 0.0072, d: SUNW, sun: col(1.0, 0.77, 0.48), si: 4.4, sky: col(0.72, 0.82, 1.0), gnd: col(0.52, 0.41, 0.24), hi: 1.25, m: [1.0, 0.86, 0.6] } }; scene.environment = null; scene.fog = new THREE.FogExp2(0xd9ccb2, 0.002); let place = '';
  const setPlace = p => { if (p === place) return; place = p; const q = PL[p]; home.group.visible = p === 'home'; wild.group.visible = p === 'wild'; scene.background = q.bg; scene.fog.color.copy(q.fog); scene.fog.density = q.fd; sun.position.set(q.d[0], q.d[1], q.d[2]).multiplyScalar(100); sun.color.copy(q.sun); sun.intensity = q.si; hemi.color.copy(q.sky); hemi.groundColor.copy(q.gnd); hemi.intensity = q.hi; motes.U.uCol.value.set(q.m[0], q.m[1], q.m[2]); };
  // Fluffles' place is a smooth function of the rider's place, so he can never jump: he trots ahead between stops and turns to the rider at each stop
  const pA = V(), pT = V(), eye = V(), SU = STOP_AT.map(ptU), wr = d => d - Math.round(d), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), pose = { x: 0, y: 0, z: 0, yaw: 0, k: 0, act: '' };
  const MN = MARKS.length, place2 = (o, u) => { const s = (((u % 1) + 1) % 1) * LEN; let i = MN - 1; while (i > 0 && MARKS[i].s > s) i--; const A = MARKS[i], B = MARKS[(i + 1) % MN], sb = i + 1 < MN ? B.s : LEN + MARKS[0].s, L = sb - A.s, d = s - A.s, k = ss(0.4, 0.4 + L * 0.68, d);
    const ahead = A.a + (L + B.a - A.a) * k - d, wa = 1 - ss(0.3, 5.0, d), wb = ss(L * 0.48, Math.max(L * 0.48 + 5, L * 0.90), d), a = ahead, r = A.r + (B.r - A.r) * k, sg = Math.sign(A.y), yb = Math.sign(B.y) === sg ? B.y : B.y + TAU * sg, side = -sg, y = A.y * wa + yb * wb,   // when he changes sides he turns through facing the rider, never through showing his back
      w = Math.max(1 - ss(0.2, 1.4, d), ss(L * 0.66, L * 0.86, d)), act = d < L * 0.3 ? A.act : B.act;
    const q = u + a / LEN; posAt(q, pA); tanAt(q, pT); const l = Math.hypot(pT.x, pT.z), tX = pT.x / l, tZ = pT.z / l; o.x = pA.x - tZ * r; o.z = pA.z + tX * r; const tY = Math.atan2(tX, tZ), want = wrapA(Math.atan2(o.x - posAt(u, pA).x, o.z - pA.z) + side * 0.85 - tY); o.yaw = tY - y + want * (1 - wa) * (1 - wb) * 0.92;   // while trotting he keeps a three-quarter view towards the rider
    o.k = w; o.act = act; o.y = o.x < -8 ? groundH(o.x, o.z) : o.x < 24 ? 0.10 : rugH(o.x, o.z) + 0.14; return o; };
  const last = { x: 0, z: 0, yaw: 0, ok: false }; let spd = 0, turn = 0, hopIn = 4, greetT = 0;
  const lerpL = w => { for (const k of ['uKeyC', 'uRimC', 'uSky', 'uGnd']) lF[k].value.copy(lH[k].value).lerp(lW[k].value, w); lF.uKeyC.value.multiplyScalar(1 - 0.38 * w); lF.uKey.value.copy(lH.uKey.value).lerp(lW.uKey.value, w).normalize(); lF.uRim.value.copy(lH.uRim.value).lerp(lW.uRim.value, w).normalize(); lF.uWin.value = 1 - w; lF.uSheen.value = 0.80 - 0.30 * w; };
  const uT = [ptU(T1[0]), ptU(T1[1]), ptU(T2[0]), ptU(T2[1])], dim = u => { let m = 1; for (let i = 0; i < 4; i += 2) if (u > uT[i] && u < uT[i + 1]) m = 0.55 + 0.45 * Math.exp(-Math.min(u - uT[i], uT[i + 1] - u) * LEN / 4.5); return m; };
  if (ctx.game && ctx.game.target) { const add = (k, at, o = {}) => { const f = FINDS[k]; if (f) try { ctx.game.target(at, { tag: f.tag, label: f.label, fact: f.fact, radius: 1.6, range: 26, ...o }); } catch (e) { /* older engine */ } };
    add('hay', V(HOME.hay[0], 3.2, HOME.hay[1]), { radius: 2.6 }); add('pepper', V(HOME.greens[0] - 1, 1, HOME.greens[1] - 1)); add('carrier', V(HOME.carrier[0], 5, HOME.carrier[1] - 6), { radius: 2.6 }); add('cave', V(HOME.cave[0], 3, HOME.cave[1]), { radius: 2.6 }); add('bottle', V(HOME.bottle[0], 7.5, HOME.bottle[1]), { radius: 2 }); add('fluffles', fl.b.head, { radius: 1.3 }); herd.forEach(c => { if (c.h.tag) add(c.h.tag, c.b.head, { radius: c.h.pup ? 0.9 : 1.4 }); }); add('hawk', hawk, { radius: 6, range: 260 }); }
  /* ---- touch, treats and small habits ---- */
  const sound = { on: null }, say = (name, at, o) => { try { if (sound.on && sound.on(name, at)) return; if (ctx.sfx && ctx.sfx[o.noise ? 'noise' : 'tone']) ctx.sfx[o.noise ? 'noise' : 'tone']({ ...o, at, range: o.range || 24 }); } catch (e) { /* no sound */ } };
  const PURR = { freq: 88, points: [[0.5, 96], [1.0, 84]], dur: 1.1, vol: 0.05, harmonics: [1, 0.7, 0.35], vibrato: [22, 60], attack: 0.15, release: 0.35 }, WHEEK = { freq: 620, points: [[0.10, 1250], [0.26, 2300], [0.34, 2350]], dur: 0.40, vol: 0.035, harmonics: [1, 0.4, 0.15], vibrato: [24, 20], range: 30 }, RUST = { noise: 1, freq: 3200, to: 5200, q: 0.7, dur: 0.5, vol: 0.05, attack: 0.03 }, MUNCH = { noise: 1, freq: 2300, q: 2.2, dur: 0.07, vol: 0.016, attack: 0.008, range: 14 }, TAP = { freq: 190, points: [[0.06, 140]], dur: 0.12, vol: 0.05, harmonics: [1, 0.5, 0.2] };
  const snacks = new Snacks({ T, hayM: home.strandM, leafM: home.eatLeafM, fl, stand: k => { const o = place2({}, SU[k]); return o; }, rugH }); home.group.add(snacks.group);
  let petT = 0, purrT = 0, peekT = 0, peek = 0, aimT = 0, rusT = 0, wheekIn = -1, yawnIn = 9, chewS = 0, startle = 0, lastTap = -9, now = 0; const aim = V(), tmp = V(), headW = V(), bodyW = V(), eyeT = V(), look = V(), CARRIER = V(HOME.carrier[0], 4.6, HOME.carrier[1]), HAYP = V(HOME.hay[0], 2.2, HOME.hay[1]), GREENS = V(HOME.greens[0], 1.0, HOME.greens[1]);
  const rustle = (p, k) => { if (now - rusT < 0.35) return; rusT = now; RUSTLE.value.set(p.x, p.y, p.z, Math.max(RUSTLE.value.w, k)); say('rustle', HAYP, RUST); };
  const inCarrier = p => Math.abs(p.x - CARRIER.x) < 5.4 && p.y < 11.5 && Math.abs(p.z - CARRIER.z) < 8.8;
  // poke: a fingertip every frame (small radius), or one click or tap (radius 0.35 or that of the thing under the pointer)
  function poke(p, r) {
    if (place !== 'home') { if (p.distanceToSquared(headW) < (1.5 + r) * (1.5 + r) || p.distanceToSquared(bodyW) < (2.1 + r) * (2.1 + r)) pet(p); return; }
    if (snacks.touch(p, r)) return;
    if (p.distanceToSquared(headW) < (1.4 + r) * (1.4 + r) || p.distanceToSquared(bodyW) < (2.0 + r) * (2.0 + r)) { pet(p); return; }
    if (p.distanceToSquared(HAYP) < (5.6 + r) * (5.6 + r)) { rustle(p, 1); snacks.offer('hay'); return; }
    if (p.distanceToSquared(GREENS) < (2.6 + r) * (2.6 + r)) { rustle(p, 0.6); snacks.offer('leaf'); return; }
    if (inCarrier(p)) { if (now - lastTap > 0.8) say('tap', CARRIER, TAP); lastTap = now; peekT = 4.5; }
  }
  function pet(p) { petT = 1.5; tmp.copy(p); fl.obj.worldToLocal(tmp); const s = cl(tmp.x / 0.9, -1, 1); fl.petSide += (s - fl.petSide) * 0.25; }
  // pointAt: he notices what points at him; held on him is a gentle stroke, held on food offers it
  function pointAt(o, d, held) {
    tmp.copy(headW).sub(o); const k = tmp.dot(d); if (k > 0 && k < 14) { tmp.copy(d).multiplyScalar(k).add(o); const q = tmp.distanceToSquared(headW); if (q < 9) { aim.copy(o); aimT = 0.6; } if (held && q < 2.2) { pet(tmp); return; } }
    if (held && place === 'home') snacks.ray(o, d);
  }
  window.__gp = { fl, snacks, sound, T, herd, home, wild, hawk, buildMs: 0, setPlace, pose };

  function update(dt, t, u, riderVel, state) {
    dt = Math.min(dt, 0.1); camera.getWorldPosition(eye); setPlace(u > uA && u < uB ? 'wild' : 'home'); motes.U.uC.value.copy(eye); motes.U.uS.value = ctx.pointScale || 600; PIXEL.value = 1 / (ctx.pointScale || 700);
    now = t; place2(pose, u); { const want = (peekT > 0 ? 1 : 0) * ss(24, 8, Math.abs(wr(u - SU[1])) * LEN); peekT -= dt; peek += (want - peek) * (1 - Math.exp(-dt * 1.8)); pose.x += Math.sin(pose.yaw) * 1.5 * peek; pose.z += Math.cos(pose.yaw) * 1.5 * peek; } let dx = 0, dz = 0, dy = 0; if (last.ok) { dx = pose.x - last.x; dz = pose.z - last.z; dy = Math.atan2(Math.sin(pose.yaw - last.yaw), Math.cos(pose.yaw - last.yaw)); } if (Math.hypot(dx, dz) > 4) dx = dz = dy = 0; last.x = pose.x; last.z = pose.z; last.yaw = pose.yaw; last.ok = true;
    const v = dt > 1e-4 ? Math.hypot(dx, dz) / dt : 0; spd += (v - spd) * Math.min(1, dt * 5); turn += ((dt > 1e-4 ? dy / dt : 0) - turn) * Math.min(1, dt * 4); fl.obj.position.set(pose.x, pose.y, pose.z); fl.obj.rotation.y = pose.yaw;
    const wk = cl((spd + Math.abs(turn) * 1.6) / 1.2), here = pose.k > 0.9 && wk < 0.25, act = here ? pose.act : ''; fl.speed = Math.max(spd, Math.abs(turn) * 1.4) / FS; fl.turn = cl(turn, -1, 1) * 0.4;
    fl.b.head.getWorldPosition(headW); bodyW.copy(fl.obj.position); bodyW.y += 1.5; petT -= dt; aimT -= dt; const pt = petT > 0 && wk < 0.5; RUSTLE.value.w *= Math.exp(-dt * 2.4);
    const g = fl.goal, food = snacks.update(dt, t, act, eye, wk); g.pet = pt ? 1 : 0; if (pt && (purrT -= dt) < 0) { purrT = 1.0 + 0.3 * Math.sin(t * 3); say('purr', fl.obj, PURR); }
    g.walk = wk; g.look = food.reach ? 1 : act ? (act === 'munch' ? 0.2 : 0.35 + 0.35 * ss(0.2, 0.7, Math.sin(t * 0.5) * 0.6 + 0.5 * Math.sin(t * 0.23 + 1))) : 0.55 + 0.45 * ss(-0.5, 0.2, Math.sin(t * 0.8)); if (aimT > 0 && !food.reach) g.look = Math.max(g.look, 0.75); fl.neck = act ? 0.55 : 0.95;
    g.munch = food.chew || (act === 'munch' && place === 'wild') ? 1 : 0; g.graze = food.reach ? 0.9 : act === 'munch' && place === 'wild' ? ss(0.2, 0.7, Math.sin(t * 0.37)) : 0; g.sniff = act === 'sniff' || act === 'greet' || peek > 0.3 ? 1 : food.reach ? 1 : 0.35; g.freeze = act === 'freeze' ? 1 : 0; fl.reach = food.reach;
    if (g.munch && fl.chewAmp > 0.5 && (chewS -= dt * fl.rate) < 0) { chewS += 6.283; say('munch', fl.obj, MUNCH); }
    if (act === 'hop' || act === 'greet') { if (act === 'hop' && (hopIn -= dt) < 0) { fl.hop(); hopIn = 4.5 + 5 * fl.rnd(); } greetT -= dt; if (act === 'greet' && greetT < 0 && state === 'stop') { greetT = 30 + 15 * fl.rnd(); fl.wheek(3); wheekIn = 0; } } else hopIn = Math.max(hopIn, 2.5);
    if (fl.wheekT >= 0) { const i = Math.floor(fl.wheekT / 0.52); if (i >= wheekIn && i < fl.wheekN) { wheekIn = i + 1; say('wheek', fl.obj, WHEEK); } }
    if (act === 'rest' && !pt && !food.chew && peek < 0.3) { if ((yawnIn -= dt) < 0) { fl.yawn(); yawnIn = 14 + 14 * fl.rnd(); } } else yawnIn = Math.max(yawnIn, 5);
    fl.update(dt, food.reach ? food.at : aimT > 0 ? aim : eye); snacks.follow(); const uf = u + 7 / LEN, dm = dim(uf), sh = fMat.uniforms.uShade; lerpL(uf > uA && uf < uB ? ss(0, 6, Math.min(uf - uA, uB - uf) * LEN) : 0); sh.value += (dm - sh.value) * Math.min(1, dt * 3); lF.uKeyC.value.multiplyScalar(0.25 + 0.75 * ss(0.55, 0.95, sh.value)); lF.uRimC.value.multiplyScalar(0.25 + 0.75 * sh.value); PIG.value.set(pose.x, pose.z, pose.yaw, 1 - 0.75 * cl((fl.air || 0) / 1.1));
    // the wild cavies: quiet lives, and all of them hold still while the hawk is up
    if (place === 'wild') { const hk = ss(26, 14, Math.abs(wr(u - SU[7])) * LEN);
      for (let i = 0; i < herd.length; i++) { const c = herd[i], h = c.h.role, d = c.obj.position.distanceTo(eye); c.fade = 1 - ss(58, 70, d); c.obj.visible = c.fade > 0.02; if (!c.obj.visible) continue; if (c.h.hi) { if (d > 32) c.mesh.geometry = T.far.geo; else if (d < 29.5) c.mesh.geometry = T.cavy.geo; } const f = h === 'freeze' ? hk : hk * 0.6, busy = 0.5 + 0.5 * Math.sin(t * 0.23 + c.seed * 1.9), q = c.goal; q.freeze = f; q.sniff = h === 'watch' ? 0.8 : 0.45; q.munch = (h === 'munch' || h === 'nurse' ? 1 : h === 'graze' ? 0.8 : 0) * (1 - f) * ss(0.12, 0.3, busy); q.graze = h === 'graze' ? (1 - f) * ss(0.2, 0.45, busy) : 0; q.look = h === 'watch' ? 0.7 : h === 'pup' ? 0.35 * ss(0.7, 0.9, busy) : 0.5 * ss(0.75, 0.95, busy); if (h === 'pup' && f < 0.1 && Math.sin(t * 0.31 + c.seed * 2.3) > 0.996) c.hop(); c.update(dt, d < 30 ? eye : null); if (c.headK) c.b.head.scale.multiplyScalar(c.headK); }
      const a = t * 0.085; hawk.position.set(-98 + Math.cos(a) * 46, 88 + 3 * Math.sin(t * 0.11), -78 + Math.sin(a) * 46); hawk.rotation.y = -a; hawk.children[0].rotation.z = -0.32; hawk.children[0].rotation.x = 0.03 * Math.sin(t * 0.5); }
  }
  setPlace('home'); update(0.016, 0, 0, 0, 'intro');
  // compile every shader and send every texture before the ride starts
  try { for (const w of ['wild', 'home']) { setPlace(w); renderer.compile(scene, camera); renderer.render(scene, camera); } for (const k in T) if (T[k] && T[k].isTexture) renderer.initTexture(T[k]); renderer.initTexture(home.shade); renderer.initTexture(wild.shade); } catch (e) { /* the first frame does it */ }
  prog(0.97); window.__gp.buildMs = performance.now() - t0; return { update, poke, pointAt, onSound(f) { sound.on = f; }, fluffles: out => out.copy(headW), cullables: [] };
}

// Flash and blocked-view guard. Rides a world along its whole path on a fixed test clock (every run is the same), at small size, and reports
//  FLASH    parts of the view that get brighter and darker again more than 2 times in a second, and sudden jumps of the whole view
//  ZFIGHT   surfaces too close together to tell which is in front: the same picture is drawn twice with a hair's difference in depth rounding
//  FLICKER  spots that change between two frames 4 ms apart while the eye trembles by a fraction of a millimetre (shimmer, jumpy animation)
//  NEAR     anything closer than 0.6 m to the eye in any direction, with its real distance; NEAR-COVER: things within 1.5 m filling over half the view
//  HITCH    shaders, textures or meshes that first reach the graphics chip during the ride (warm-up missed them), and lights switched on or off
// The engine's own menus and panels are hidden first, so only the world is judged.
//   node tools/ride-guard.mjs <base> <world> [outDir]      LIV_CDP_PORT (debug port), LIV_GUARD='{"dt":0.1,"vel":3.2,"from":0,"to":1,"stops":true,"max":210}'
// vel is metres per second (3.2 = the engine's Quick speed). `max` = seconds to spend riding: the step grows (up to 0.15 s) to fit.
// A long path (over about 300 m) needs two runs: LIV_GUARD='{"part":"1/2"}' and '{"part":"2/2"}', each with the stops of its own half.
// Exit code 1 when something is found. outDir gets a picture of each worst finding and report.json.
import { launch } from './cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8784', W = process.argv[3] || 'ocean', OUT = process.argv[4];
const OPT = { dt: 0.1, vel: 3.2, from: 0, to: 1, stops: true, max: 150, stopSecs: 3, ...JSON.parse(process.env.LIV_GUARD || '{}') };
if (OPT.part) { const [k, n] = OPT.part.split('/').map(Number); OPT.from = (k - 1) / n; OPT.to = k / n; }
if (OUT) mkdirSync(OUT, { recursive: true });
const TAG = OPT.part ? '-' + OPT.part.replace('/', 'of') : '';
const seeded = `(() => { let s = 1234567; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();`;

/* ---------- runs inside the page ---------- */
const guard = async (OPT) => {
  const q = __liv.qa, { THREE, scene, camera, renderer, rig, L } = q, gl = renderer.getContext(), NOW = () => performance.now();
  const W = 192, H = 120, CW = 12, CH = 12, NX = W / CW, NY = H / CH, NC = NX * NY;
  q.hold(true); document.getElementById('overlay').hidden = true; q.begin(); q.ui.forEach(o => { o.traverse(c => c.layers.set(31)); o.layers.set(31); });   // layer 31 is never drawn: menus out of the picture
  camera.rotation.set(0, 0, 0); camera.aspect = W / H; camera.fov = 90; camera.updateProjectionMatrix();
  // each eye picture goes through the same colour path as the screen
  const pr = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2()); renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const buf = new Uint8Array(W * H * 4), grab = (cam = camera) => { renderer.render(scene, cam); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); return buf; };
  const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  const lumPx = new Float32Array(W * H), lumB = new Float32Array(W * H), cells = new Float32Array(NC);
  const toLum = (dst) => { let m = 0; for (let i = 0, j = 0; i < W * H; i++, j += 4) { const l = 0.2126 * LIN[buf[j]] + 0.7152 * LIN[buf[j + 1]] + 0.0722 * LIN[buf[j + 2]]; dst[i] = l; m += l; } return m / (W * H); };
  const toCells = () => { cells.fill(0); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells[((y / CH) | 0) * NX + ((x / CW) | 0)] += lumPx[y * W + x]; for (let i = 0; i < NC; i++) cells[i] /= CW * CH; };
  const shown = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  const nameOf = o => { const n = []; for (let p = o; p && p !== scene; p = p.parent) if (p.name) n.push(p.name); const m = Array.isArray(o.material) ? o.material[0] : o.material, wp = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    return `${n.reverse().join('/') || '(no name)'} <${o.type}${o.isInstancedMesh ? ' x' + o.count : ''}, ${o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0} points, material ${m ? m.name || m.type + (m.color ? ' #' + m.color.getHexString() : '') : '-'}, at ${wp.toArray().map(v => v.toFixed(1)).join(',')}>`; };
  const drawables = () => { const a = []; scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.layers.isEnabled(31) && shown(o)) a.push(o); }); return a; };
  // which object does it? Show only half of the scene, then half of that... until the smallest set that still shows the problem is left (works with
  // any shader; two names mean it takes both, like two surfaces fighting). test() = true while the problem is there
  const culprit = test => { const all = drawables(), mask = all.map(o => o.layers.mask); let n = 0; if (!test()) return null;
    const only = list => { if (n++ > 40) return false; const s = new Set(list); all.forEach((o, i) => { o.layers.mask = s.has(o) ? mask[i] : 0; }); return test(); };
    const find = (list, keep) => { if (list.length < 2) return list; const a = list.slice(0, list.length >> 1), b = list.slice(list.length >> 1); if (only(a.concat(keep))) return find(a, keep); if (only(b.concat(keep))) return find(b, keep); if (n > 40) return list.slice(0, 1);
      const pa = find(a, b.concat(keep)); return pa.concat(find(b, pa.concat(keep))); };
    const r = find(all, []); all.forEach((o, i) => { o.layers.mask = mask[i]; }); return r.length === 1 && n <= 40 ? r[0] : r.slice(0, 2).map(nameOf).join(' WITH ') + (n > 40 ? ' (not certain)' : ''); };

  /* near: draw only what lies inside a small ball around the eye. A camera whose far plane is that near lets three skip everything else. */
  const near = new THREE.PerspectiveCamera(90, 1, 0.02, 0.6); scene.add(near); const realEnable = gl.enable; const DIRS = [[0, 0], [0, Math.PI / 2], [0, -Math.PI / 2], [0, Math.PI], [-Math.PI / 2, 0], [Math.PI / 2, 0]], DN = ['ahead', 'left', 'right', 'behind', 'below', 'above'];
  const NB = 64, nbuf = new Uint8Array(NB * NB * 4), nq = new THREE.Quaternion(), ne = new THREE.Euler(), nv = new THREE.Vector3();
  const nearShare = (dir, far) => {   // share of that face of the view covered by something nearer than `far`
    camera.getWorldPosition(nv); camera.getWorldQuaternion(nq); near.position.copy(nv); near.quaternion.copy(nq).multiply(new THREE.Quaternion().setFromEuler(ne.set(DIRS[dir][0], DIRS[dir][1], 0, 'YXZ'))); near.far = far; near.updateProjectionMatrix(); near.updateMatrixWorld(true); return coverOf(near); };
  const coverOf = cam => {
    const bg = scene.background, env = renderer.autoClear; scene.background = null; const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 0);
    renderer.setViewport(0, 0, NB, NB); renderer.setScissor(0, 0, NB, NB); renderer.setScissorTest(true);
    // faces are drawn from both sides, so being inside something counts too
    gl.enable = function (c) { if (c !== gl.CULL_FACE) realEnable.call(gl, c); }; gl.disable(gl.CULL_FACE);
    renderer.render(scene, cam); gl.enable = realEnable; renderer.resetState();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, NB, NB, gl.RGBA, gl.UNSIGNED_BYTE, nbuf);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); scene.background = bg; renderer.setClearColor(cc, ca); renderer.autoClear = env;
    let n = 0; for (let i = 3; i < nbuf.length; i += 4) if (nbuf[i] > 0 || nbuf[i - 1] || nbuf[i - 2] || nbuf[i - 3]) n++; return n / (NB * NB); };

  // quick look first: one straight-down-the-box draw of everything inside a 1.2 m cube around the eye. Only when that shows something are the six sides checked
  const cube = new THREE.OrthographicCamera(-0.6, 0.6, 0.6, -0.6, 0, 1.2); scene.add(cube);
  const anyNear = () => { camera.getWorldPosition(nv); cube.position.set(nv.x, nv.y, nv.z + 0.6); cube.updateMatrixWorld(true); return coverOf(cube) > 0; };

  /* flicker: same world moment, eye moved by 0.15 mm and 0.004 degrees, plus 4 ms of world time */
  const jitter = s => { camera.position.set(0.00015 * s, 0.0001 * s, 0); camera.rotation.set(0.00007 * s, 0.00005 * s, 0); camera.updateMatrixWorld(true); };
  let flickVel = 0; const FT = 0.1, cellHits = new Uint16Array(NC);
  const flickCells = (step, have = false) => { if (!have) { jitter(0); grab(); toLum(lumPx); } jitter(1); if (step) { nq.copy(rig.quaternion); nv.copy(rig.position); q.step(0.004, flickVel, false); rig.quaternion.copy(nq); rig.position.copy(nv); rig.updateMatrixWorld(true); jitter(1); } grab(); toLum(lumB); jitter(0); cellHits.fill(0); let n = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = Math.abs(lumPx[i] - lumB[i]); if (d > FT && d > 0.25 * Math.max(lumPx[i], lumB[i])) { n++; cellHits[((y / CH) | 0) * NX + ((x / CW) | 0)]++; } } return n; };

  const out = { world: null, L, opt: OPT, steps: 0, flash: [], jump: [], zfight: [], flicker: [], near: [], cover: [], hitch: [], flickerMean: 0, maxStep: 0, worstFlash: 0, wallMs: 0 }, t00 = NOW();
  const stopU = __liv.stops.map(s => s.u);
  const where = u => { let b = 0, bd = 9e9; stopU.forEach((v, i) => { let d = Math.abs(v - u); d = Math.min(d, 1 - d); if (d < bd) { bd = d; b = i; } }); return `u ${u.toFixed(4)} = ${(u * L).toFixed(1)} m, ${(bd * L).toFixed(0)} m from stop ${b + 1}`; };
  const info = renderer.info; let progs = info.programs.length, texs = info.memory.textures, geos = info.memory.geometries, lights = '';
  const lightKey = () => { let n = 0, k = ''; scene.traverseVisible(o => { if (o.isLight) { n++; k += o.type[0] + (o.castShadow ? 's' : ''); } }); return n + k; };
  let T = 0; const ext = new Float32Array(NC), dirn = new Int8Array(NC), last = new Float32Array(NC), revs = Array.from({ length: NC }, () => []); let prevMean = -1, flashSince = -9;
  const resetFlash = () => { prevMean = -1; dirn.fill(0); revs.forEach(r => { r.length = 0; }); };
  // one swing = the light in a cell goes at least 0.1 (and 20 %) one way after going the other way. More than 4 swings (2 flashes) in a second = too fast
  const flashStep = (u, dt, still) => { grab(); const mean = toLum(lumPx); toCells(); T += dt; let hot = 0;
    for (let i = 0; i < NC; i++) { const v = cells[i], r = revs[i]; if (prevMean < 0) { ext[i] = v; continue; } const d = v - ext[i], big = Math.abs(d) > 0.1 && Math.abs(d) > 0.2 * Math.max(v, ext[i]);
      if (dirn[i] >= 0 && v > ext[i]) { ext[i] = v; if (big) dirn[i] = 1; } else if (dirn[i] <= 0 && v < ext[i]) { ext[i] = v; if (big) dirn[i] = -1; }
      else if (big) { dirn[i] = d > 0 ? 1 : -1; ext[i] = v; r.push(T); } while (r.length && r[0] < T - 1) r.shift(); if (r.length > 4) hot++; }
    const share = hot / NC; out.worstFlash = Math.max(out.worstFlash, share); if (share >= 0.08 && T - flashSince > 1.5) { flashSince = T; out.flash.push({ u, at: where(u), still, share: +share.toFixed(2) }); }
    if (prevMean >= 0) { const d = Math.abs(mean - prevMean); out.maxStep = Math.max(out.maxStep, d); if (d > 0.06 && d > 0.2 * Math.max(mean, prevMean)) out.jump.push({ u, at: where(u), still, from: +prevMean.toFixed(3), to: +mean.toFixed(3) }); } prevMean = mean; };
  const hitch = u => { const p = info.programs.length, t = info.memory.textures, g = info.memory.geometries, l = lightKey(); if (p > progs || t > texs || g > geos || l !== lights) { if (lights) out.hitch.push({ u, at: where(u), what: [p > progs ? `${p - progs} shader(s): ${info.programs.slice(progs).map(x => x.name || x.type).join(', ')}` : '', t > texs ? `${t - texs} texture(s)` : '', g > geos ? `${g - geos} mesh(es)` : '', l !== lights ? `lights ${lights} -> ${l}` : ''].filter(Boolean).join('; ') }); } progs = Math.max(p, progs); texs = Math.max(t, texs); geos = Math.max(g, geos); lights = l; };
  // a sky dome that follows the eye is drawn "at infinity" by its shader, so it seems to be everywhere: found once (still there inside 3 cm) and left out
  const sky = []; out.sky = []; const noSky = f => { sky.forEach(o => { o.layers.mask = 0; }); const v = f(); sky.forEach(o => { o.layers.mask = 1; }); return v; };
  const findSky = () => { for (let g = 0; g < 5; g++) { const far = () => nearShare(0, 0.03) + nearShare(4, 0.03) + nearShare(5, 0.03) > 0.02; const c = noSky(() => culprit(far)); if (!c || !c.isObject3D) break; sky.push(c); out.sky.push(nameOf(c)); } };
  const lastNear = {}; const nearStep = (u, still) => noSky(() => nearStep0(u, still)), nearStep0 = (u, still) => {
    if (anyNear()) for (let d = 0; d < 6; d++) { let s = nearShare(d, 0.6); if (s > 0.9 && nearShare(d, 0.03) > 0.9) { findSky(); sky.forEach(o => { o.layers.mask = 0; }); s = nearShare(d, 0.6); }   // another set, another sky
      if (s <= 0.0015) continue; const prev = lastNear[d]; if (prev && prev.still === still && Math.abs(prev.uEnd - u) * L < 2.5) { prev.uEnd = u; if (s > prev.share) prev.share = +s.toFixed(3); continue; }
      let lo = 0.05, hi = 0.6; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; nearShare(d, m) > 0.0005 ? hi = m : lo = m; } const c = out.near.length < 24 ? culprit(() => nearShare(d, 0.6) > 0.0015) : null;
      out.near.push(lastNear[d] = { u, uEnd: u, at: where(u), dir: DN[d], still, share: +s.toFixed(3), dist: +hi.toFixed(2), what: c && c.isObject3D ? nameOf(c) : c || '' }); }
    const s = nearShare(0, 1.5); if (s > 0.5 && !still) { const pv = out.cover.length && out.cover[out.cover.length - 1]; if (pv && Math.abs(pv.uEnd - u) * L < 2.5) { pv.uEnd = u; pv.share = Math.max(pv.share, +s.toFixed(2)); } else { const c = culprit(() => nearShare(0, 1.5) > 0.4); out.cover.push({ u, uEnd: u, at: where(u), share: +s.toFixed(2), what: c && c.isObject3D ? nameOf(c) : c || '' }); } } };
  // z-fighting only: same eye, same moment, near plane moved by 2 %. Nothing in the picture may change; where two surfaces fight, the winner does
  const zCells = () => { grab(); toLum(lumPx); const n = camera.near; camera.near = n * 1.02; camera.updateProjectionMatrix(); grab(); toLum(lumB); camera.near = n; camera.updateProjectionMatrix(); cellHits.fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = Math.abs(lumPx[i] - lumB[i]); if (d > 0.02 && d > 0.1 * Math.max(lumPx[i], lumB[i])) cellHits[((y / CH) | 0) * NX + ((x / CW) | 0)]++; } };
  let zN = 0; const zStep = (u, still) => { zCells(); let w = 0; for (let i = 1; i < NC; i++) if (cellHits[i] > cellHits[w]) w = i; const px = cellHits[w]; if (px < 4) return; const pv = out.zfight[out.zfight.length - 1];
    if (pv && pv.still === still && Math.abs(pv.uEnd - u) * L < 4) { pv.uEnd = u; pv.px = Math.max(pv.px, px); return; } let what = ''; if (zN++ < 10) { const c = culprit(() => { zCells(); return cellHits[w] >= px / 2; }); what = c ? (c.isObject3D ? nameOf(c) : c) : ''; }
    out.zfight.push({ u, uEnd: u, at: where(u), still, px, cell: [w % NX, (w / NX) | 0], what }); };
  let flickN = 0, named = 0, namedU = -9; const flickStep = (u, still) => { flickVel = still ? 0 : out.vel; const n = flickCells(true, true); flickN++; out.flickerMean += n / (W * H); let w = 0; for (let i = 1; i < NC; i++) if (cellHits[i] > cellHits[w]) w = i;
    let what = ''; const px = cellHits[w], spots = cellHits.reduce((a, v) => a + (v >= 14), 0);
    if (px >= 24 && named < 6 && (still || Math.abs(u - namedU) * L > 4)) { named++; namedU = u; const c = culprit(() => { flickCells(false); return cellHits[w] >= px / 3; });
      if (c) what = c.isObject3D ? nameOf(c) : c; else { const a = culprit(() => { flickCells(true); return cellHits[w] >= px / 3; }); what = a ? 'changes in 4 ms although the eye is still (animation, sorting or a uniform): ' + (a.isObject3D ? nameOf(a) : a) : 'seen once, gone on a second look'; } }
    if (px >= 14) out.flicker.push({ what, u, at: where(u), still, cell: [w % NX, (w / NX) | 0], px, view: spots }); };

  // LIV_GUARD='{"selftest":true,"to":0.12,"stops":false}' plants one of each fault, to prove that the guard sees them
  if (OPT.selftest) { const M = (c, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false, side: 2 })); return m; }, f = { pos: new THREE.Vector3() };
    const strobe = M(0xffffff, 3, 3); strobe.name = 'test-strobe'; strobe.position.set(-2, 1.5, -3); rig.add(strobe); const za = M(0xffffff, 2, 2), zb = M(0x202020, 2, 2); za.name = 'test-zfight-a'; zb.name = 'test-zfight-b'; zb.geometry = new THREE.PlaneGeometry(1.7, 1.9, 7, 5); za.position.set(2, 1, -4); zb.position.set(2, 1, -4); za.rotation.set(0.3, 0.5, 0); zb.rotation.set(0.3, 0.5, 0); rig.add(za, zb);
    __liv.at(OPT.from + (OPT.to - OPT.from) * 0.6); q.step(0.01, 0, false); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3), new THREE.MeshBasicMaterial({ color: 0xff00ff })); ball.name = 'test-ball'; ball.position.copy(rig.position); ball.position.y += 0.7; scene.add(ball); void f;
    const st = q.step; let tt = 0; q.step = (d, v, w) => { st(d, v, w); tt += d; strobe.material.color.setScalar(Math.sin(tt * 2 * Math.PI * 3) > 0 ? 1 : 0.02); }; }

  // how long does a step take here? then choose the step so the whole path fits the time given
  __liv.at(OPT.from); for (let i = 0; i < 4; i++) { q.step(0.05, 0, false); grab(); } hitch(OPT.from);
  let t0 = NOW(); for (let i = 0; i < 4; i++) { q.step(0.02, 0.1, false); grab(); } const per = (NOW() - t0) / 4, path = (OPT.to - OPT.from) * L, mine = stopU.map((v, i) => i).filter(i => stopU[i] >= OPT.from && stopU[i] < OPT.to), stopCost = OPT.stops ? mine.length * (OPT.stopSecs / 0.15) * per * 1.6 : 0;
  const dt = Math.min(0.15, Math.max(OPT.dt, (path / OPT.vel) * per * 2.2 / Math.max(20000, OPT.max * 1000 - stopCost)));
  const vel = OPT.vel, nearEvery = Math.max(1, Math.round(0.5 / (vel * dt)));
  out.dt = +dt.toFixed(3); out.vel = +vel.toFixed(1); out.msPerStep = +per.toFixed(0); __liv.at(OPT.from); for (let i = 0; i < 6; i++) q.step(0.1, 0, false); findSky(); resetFlash(); T = 0; hitch(OPT.from);
  const lim = t00 + OPT.max * 1000; let u = OPT.from, gone = 0, k = 0, prevU = q.u();
  while (gone < path) { q.step(dt, vel, false); gone += dt * vel; u = q.u(); flashStep(u, dt, false); if (k % nearEvery === 0) nearStep(u, false); if (k % 4 === 0) flickStep(u, false); else if (k % 4 === 2) zStep(u, false); hitch(u); k++; out.steps++; if (k % 20 === 0) { window.__guard = `${(100 * gone / path).toFixed(0)}%`; await new Promise(r => setTimeout(r, 0)); } if (NOW() > lim) { out.cut = +(gone / path).toFixed(3); break; } }
  if (OPT.stops) for (const i of mine) { if (NOW() > lim + 50000) { out.stopsCut = i + 1; break; } __liv.jump(i); q.ui.forEach(o => { o.traverse(c => c.layers.set(31)); }); for (let j = 0; j < 3; j++) q.step(0.1, 0, false); resetFlash(); hitch(stopU[i]);
    for (let j = 0; j < OPT.stopSecs / 0.15; j++) { q.step(0.15, 0, false); flashStep(stopU[i], 0.15, true); if (j % 7 === 0) { nearStep(stopU[i], true); if (j) zStep(stopU[i], true); flickStep(stopU[i], true); } } hitch(stopU[i]); window.__guard = 'stop ' + (i + 1); await new Promise(r => setTimeout(r, 0)); }
  out.flickerMean = +(100 * out.flickerMean / Math.max(1, flickN)).toFixed(3);
  // name the worst flicker spots, and keep a picture of the worst of each kind
  const shot = f => { __liv.at(f.u); q.begin(); for (let i = 0; i < 3; i++) q.step(0.05, 0, false); grab(); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); if (f.cell) { x.strokeStyle = '#ff0'; x.strokeRect(f.cell[0] * CW, H - (f.cell[1] + 1) * CH, CW, CH); } return c.toDataURL('image/png').slice(22); };
  out.flicker.sort((a, b) => b.px - a.px); out.pics = {};
  for (const f of out.flicker.filter(f => f.what).slice(0, 4)) out.pics['flicker-' + f.u.toFixed(4)] = shot(f);
  for (const [k, l] of [['flash', out.flash], ['jump', out.jump], ['zfight', out.zfight], ['near', [...out.near].sort((a, b) => a.dist - b.dist)], ['cover', out.cover]]) for (const f of l.slice(0, 2)) out.pics[k + '-' + f.u.toFixed(4)] = shot(f);
  out.wallMs = Math.round(NOW() - t00); return JSON.stringify(out);
};

const b = await launch(+(process.env.LIV_CDP_PORT || 9884), { width: 640, height: 400 }); let code = 0;
try {
  const p = await b.open(`${BASE}/play/?w=${W}&noadapt=1`, { scripts: [seeded] }), t0 = Date.now();
  if (!(await p.until('window.__liv && __liv.qa && !document.getElementById("play-screen").disabled', 120000, 400))) { console.log('did not load:', await p.eval('document.getElementById("world-name").textContent'), p.errors.join('\n')); throw new Error('no world'); }
  console.log(`${W}: ready after ${((Date.now() - t0) / 1000).toFixed(0)} s, warm-up ${await p.eval('JSON.stringify(__liv.qa.warm)')}`);
  const r = JSON.parse(await p.eval(`(${guard})(${JSON.stringify(OPT)})`)), show = (n, l, f) => { console.log(`${l.length ? 'FOUND' : 'ok   '} ${n}: ${l.length}`); l.slice(0, 24).forEach(x => console.log('        ' + f(x))); };
  if (OUT) { for (const k in r.pics) writeFileSync(`${OUT}/${W}${TAG}-${k}.png`, Buffer.from(r.pics[k], 'base64')); delete r.pics; writeFileSync(`${OUT}/${W}${TAG}-report.json`, JSON.stringify(r, null, 1)); }
  console.log(`  ${r.steps} steps of ${r.dt} s at ${r.vel} m/s along ${r.L.toFixed(0)} m, ${r.msPerStep} ms each, ${(r.wallMs / 1000).toFixed(0)} s in all${r.cut ? ` - OUT OF TIME at ${Math.round(r.cut * 100)}% of the path: use LIV_GUARD part 1/2 and 2/2` : ''}${r.stopsCut !== undefined ? ` - stops from ${r.stopsCut} on not checked` : ''}`);
  if (r.sky.length) console.log('  sky, left out of the near check: ' + r.sky.join(' ; '));
  const S = x => x.still ? '(stopped) ' : '';
  show('FLASH (over 2 per second on 8% of the view or more)', r.flash, x => `${S(x)}${x.at}: ${Math.round(x.share * 100)}% of the view`);
  show('JUMP (whole view changes in one step)', r.jump, x => `${S(x)}${x.at}: light ${x.from} -> ${x.to}`);
  show('ZFIGHT (two surfaces in the same place)', r.zfight, x => `${S(x)}${x.at}${x.uEnd !== x.u ? ` to u ${x.uEnd.toFixed(4)}` : ''}: ${x.px} of 144 px in the worst spot (column ${x.cell[0]} of 16, row ${10 - x.cell[1]} of 10 from the top) - ${x.what}`);
  show('FLICKER (shimmer or jumpy animation)', r.flicker, x => `${S(x)}${x.at}: ${x.px} of 144 px in the worst spot (column ${x.cell[0]} of 16, row ${10 - x.cell[1]} of 10 from the top), ${x.view} spots${x.what ? ' - ' + x.what : ''}`);
  show('NEAR (closer than 0.6 m)', r.near, x => `${S(x)}${x.at}${x.uEnd !== x.u ? ` to u ${x.uEnd.toFixed(4)}` : ''}: ${x.dist} m ${x.dir}, ${(x.share * 100).toFixed(1)}% of that side - ${x.what}`);
  show('NEAR-COVER (within 1.5 m, over half the view ahead)', r.cover, x => `${x.at} to u ${x.uEnd.toFixed(4)}: ${Math.round(x.share * 100)}% - ${x.what}`);
  show('HITCH (first used during the ride)', r.hitch, x => `${x.at}: ${x.what}`);
  console.log(`  numbers: flickering pixels ${r.flickerMean}% on average, worst flash share ${(r.worstFlash * 100).toFixed(1)}%, biggest whole-view step ${r.maxStep.toFixed(3)}`);
  if (p.errors.length) console.log('console errors: ' + p.errors.slice(0, 6).join(' | '));
  code = r.flash.length || r.jump.length || r.zfight.length || r.flicker.length || r.near.length || r.cover.length || p.errors.length ? 1 : 0; console.log(code ? 'FAIL' : 'PASS', W);
} catch (e) { console.log('FAIL', W, e.message); code = 1; }
b.close(); process.exit(code);

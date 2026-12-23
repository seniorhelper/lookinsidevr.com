// Rides a world in an EMULATED headset session, so the code that only runs in VR is really run: Meta's Immersive Web Emulation Runtime
// (npm package `iwer`, MIT) stands in for a Quest 3 inside headless Chrome. It is injected by the test only and is never part of the site.
//   mkdir -p /somewhere && cd /somewhere && npm i iwer          (once; not in this repo)
//   LIV_IWER=/somewhere/node_modules/iwer/build/iwer.min.js node tools/xr-test.mjs <base> <world,world,...> [shotDir]
// LIV_LAYERS=1 tests the projection-layer path (what the Quest browser uses) instead of the plain WebGL layer. LIV_CDP_PORT: debug port.
// What it cannot tell: real frame rate, lens and display behaviour, tracking quality, comfort.
import { launch, wait } from './cdp.mjs';
import { readFileSync, mkdirSync } from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8784', WORLDS = (process.argv[3] || 'body').split(','), OUT = process.argv[4];
const IWER = process.env.LIV_IWER || '/home/claude/work/engine/node_modules/iwer/build/iwer.min.js', LAYERS = !!process.env.LIV_LAYERS;
if (OUT) mkdirSync(OUT, { recursive: true });
const inject = readFileSync(IWER, 'utf8') + `;(() => { const d = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: true, ipd: 0.063 }); d.installRuntime({ forceInstall: true, polyfillLayers: ${LAYERS} }); d.stereoEnabled = true; d.ipd = 0.063;
  window.__xrd = d; window.__xrs = null; window.__hz = [];
  const rs = navigator.xr.requestSession.bind(navigator.xr); navigator.xr.requestSession = async (...a) => { window.__xrArgs = JSON.stringify(a); const s = await rs(...a); window.__xrs = s; const u = s.updateTargetFrameRate; if (u) s.updateTargetFrameRate = function (h) { window.__hz.push(h); return u.call(this, h); }; return s; };
  // yaw / pitch in radians, WebXR axes
  window.__head = (y, p = 0) => { const cy = Math.cos(y / 2), sy = Math.sin(y / 2), cp = Math.cos(p / 2), sp = Math.sin(p / 2); d.quaternion.set(cy * sp, sy * cp, -sy * sp, cy * cp); };
  // turn the emulated head until the engine's own camera faces a button's centre (solved from live matrices, like a person looking)
  window.__look = label => { const q = __liv.qa, b = q.button(label); if (!b) return false; const T = q.THREE, v = new T.Vector3().setFromMatrixPosition(b.matrixWorld), c = q.camera;
    const e = new T.Matrix4().copy(c.parent.matrixWorld).invert(); v.applyMatrix4(e); const s = new T.Vector3().copy(c.position); v.sub(s).normalize(); window.__head(Math.atan2(-v.x, -v.z), Math.asin(Math.max(-1, Math.min(1, v.y)))); return true; };
})();`;
const b = await launch(+(process.env.LIV_CDP_PORT || 9884), { width: 800, height: 400 });
let fails = 0;
for (const w of WORLDS) {
  let n = 0, bad = 0; const ok = (c, name, extra = '') => { n++; if (!c) { bad++; fails++; } console.log(`${c ? '  ok  ' : '  FAIL'} ${w}: ${name}${extra !== '' ? '  [' + extra + ']' : ''}`); };
  const p = await b.open(`${BASE}/play/?w=${w}&noadapt=1`, { scripts: [inject] }); const ev = x => p.eval(x), J = async x => JSON.parse(await p.eval(`(async () => JSON.stringify(await (${x})))()`));
  try {
    const up = await p.until('window.__liv && !document.getElementById("enter-vr").disabled', 100000, 400); ok(up, 'Enter VR becomes available', await ev('document.getElementById("enter-vr").textContent')); if (!up) { console.log(p.errors.concat(p.logs).slice(0, 12).join('\n')); continue; }
    const warm = await J('__liv.qa.warm'); await ev('window.__p0 = new Set(__liv.qa.renderer.info.programs.map(p => p.id)); 1'); const fov0 = await ev('__liv.qa.camera.fov');
    await p.eval('document.getElementById("enter-vr").click(); 1', true);
    ok(await p.until('__liv.qa.renderer.xr.isPresenting', 15000), 'session starts', await ev('document.getElementById("xr-note").textContent'));
    const frames = k => p.eval(`new Promise(r => { let i = 0; const f = () => ++i >= ${k} ? r(1) : __xrs.requestAnimationFrame(f); __xrs.requestAnimationFrame(f); })`);
    ok(await ev('document.getElementById("overlay").hidden'), 'start card is hidden');
    await wait(2600); await frames(3);   // the automatic recenter 1.5 s after entering
    const st = await J(`(() => { const x = __liv.qa.renderer.xr, c = x.getCamera().cameras, T = __liv.qa.THREE, a = new T.Vector3().setFromMatrixPosition(c[0].matrixWorld), z = new T.Vector3().setFromMatrixPosition(c[c.length - 1].matrixWorld);
      return { eyes: c.length, ipd: a.distanceTo(z), vp: c.map(k => k.viewport.toArray()), calls: __liv.info().calls, scale: x.getFoveation(), layers: !!(__xrs.renderState.layers && __xrs.renderState.layers.length), hz: window.__hz, rate: __xrs.frameRate, args: window.__xrArgs }; })()`);
    ok(st.eyes === 2 && Math.abs(st.ipd - 0.063) < 0.002, 'two eyes, 63 mm apart', `${(st.ipd * 1000).toFixed(1)} mm, views ${JSON.stringify(st.vp)}, ${st.layers ? 'projection layer' : 'WebGL layer'}`);
    ok(st.hz.includes(90) || st.rate === 90, '90 Hz is on', `asked ${st.hz.join(',') || '-'}, now ${st.rate}`);
    // do both eyes really get a picture, and a slightly different one?
    const px = await J(`new Promise(res => { const c = document.createElement('canvas'); c.width = 200; c.height = 100; const x = c.getContext('2d', { willReadFrequently: true }), G = __liv.qa.renderer, R = G.render;
      G.render = function (...a) { R.apply(this, a); G.render = R; x.drawImage(G.domElement, 0, 0, 200, 100); const d = x.getImageData(0, 0, 200, 100).data; let l = 0, r = 0, diff = 0;
        for (let j = 0; j < 100; j++) for (let i = 0; i < 100; i++) { const a = (j * 200 + i) * 4, b = a + 400; for (let k = 0; k < 3; k++) { l += d[a + k]; r += d[b + k]; diff += Math.abs(d[a + k] - d[b + k]); } }
        res({ l: l / 3e4, r: r / 3e4, diff: diff / 3e4 }); }; })`);
    ok(px.l > 3 && px.r > 3 && Math.abs(px.l - px.r) < Math.max(6, px.l * 0.15) && px.diff > 0.05, 'both eyes are drawn, alike but not the same', `mean ${px.l.toFixed(1)} / ${px.r.toFixed(1)}, difference ${px.diff.toFixed(2)}`);
    ok(await ev('Math.abs(__liv.qa.renderer.xr.getCamera().cameras[0].matrixWorld.elements[13] - __liv.qa.camera.matrixWorld.elements[13]) < 0.1'), 'the eyes sit at the rider\'s seat');
    // head movement: a small turn turns the view by the same angle; leaning moves the eyes
    const yaw = `(() => { const e = __liv.qa.camera.matrixWorld.elements; return Math.atan2(e[8], e[10]) * 180 / Math.PI; })()`;
    await ev('__head(0); 1'); await frames(3); const y0 = await ev(yaw); await ev('__head(0.5); 1'); await frames(3); const y1 = await ev(yaw); let dy = y1 - y0; dy = ((dy + 540) % 360) - 180;
    ok(Math.abs(dy - 28.65) < 1, 'turning the head turns the view by the same angle', dy.toFixed(1) + ' of 28.6 degrees');
    const pos = 'JSON.stringify(__liv.qa.camera.matrixWorld.elements.slice(12, 15))', a0 = JSON.parse(await ev(pos)); await ev('__xrd.position.x += 0.1; 1'); await frames(3); const a1 = JSON.parse(await ev(pos)); const mv = Math.hypot(...a0.map((v, i) => v - a1[i])); await ev('__xrd.position.x -= 0.1; 1');
    ok(Math.abs(mv - 0.1) < 0.02, 'leaning 10 cm moves the eyes 10 cm', (mv * 100).toFixed(1) + ' cm'); await ev('__head(0); 1'); await frames(2);
    // gaze dwell on a button starts the ride, nothing else pressed
    const press = async (label, cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { await ev(`__look(${JSON.stringify(label)})`); await frames(1); if (await ev(cond)) return true; } return false; };
    if (OUT) await p.shot(`${OUT}/${w}-intro.png`);
    ok(await press('Start the ride', '__liv.ui().state !== "intro"'), 'gaze alone starts the ride');
    await ev('__head(0); 1'); const s0 = await ev('__liv.qa.rig.position.length()'); await wait(3000); const moving = await ev(`Math.abs(__liv.qa.rig.position.length() - ${s0}) > 0.05`); ok(moving, 'the ride moves');
    // the picture has to stay level: the seat only yaws
    ok(await ev('Math.abs(new __liv.qa.THREE.Vector3(0,1,0).applyQuaternion(__liv.qa.rig.quaternion).y - 1) < 1e-4'), 'the ride never tilts the rider');
    if (OUT) await p.shot(`${OUT}/${w}-ride.png`);
    // trigger and pinch: hover "Pause", select at once
    const hover = async label => { for (let i = 0; i < 25; i++) { await ev(`__look(${JSON.stringify(label)})`); await frames(1); if (await ev(`__liv.ui().hovered === ${JSON.stringify(label)}`)) return true; } return false; };
    const leave = async () => { await ev('__head(0, 0.9); 1'); await frames(3); };
    await leave(); await ev('__liv.qa.noDwell(true); 1'); ok(await hover('Pause'), 'looking down finds the Pause button'); const n0 = await ev('__liv.ui().actN');
    await ev('__xrd.primaryInputMode = "controller"; 1'); await frames(2); await ev('__xrd.controllers.right.updateButtonValue("trigger", 1); 1'); await frames(2); await ev('__xrd.controllers.right.updateButtonValue("trigger", 0); 1'); await frames(2);
    ok(await ev('__liv.ui().paused') && await ev('__liv.ui().actN') === n0 + 1, 'controller trigger selects once (Pause)', `${await ev('__liv.ui().actN') - n0} selection`);
    await leave(); await ev('__xrd.primaryInputMode = "hand"; 1'); await frames(3); await hover('Play'); const n1 = await ev('__liv.ui().actN'); await ev('__xrd.hands.right.updatePinchValue(1); 1'); await frames(2); await ev('__xrd.hands.right.updatePinchValue(0); 1'); await frames(2);
    ok(!(await ev('__liv.ui().paused')) && await ev('__liv.ui().actN') === n1 + 1, 'hand pinch selects once (Play)'); await ev('__liv.qa.noDwell(false); 1');
    // recenter from the menu, turned 40 degrees and leaning back
    await leave(); ok(await press('Recenter', '__liv.ui().toastTitle.startsWith("Look where")'), 'Recenter answers');
    await ev('__head(0.7, 0.3); 1'); await p.until('__liv.ui().toastTitle === "Centered"', 12000); await frames(2);
    const off = await J('(() => { const T = __liv.qa.THREE, f = new T.Vector3(0,0,-1).applyQuaternion(new T.Quaternion().setFromRotationMatrix(__liv.qa.camera.matrixWorld)), g = new T.Vector3(0,0,-1).applyQuaternion(__liv.qa.rig.quaternion); return f.angleTo(g) * 180 / Math.PI; })()');
    ok(off < 2, 'after Recenter, "ahead" is where the rider looks', off.toFixed(1) + ' degrees off');
    // system menu / headset off
    await ev('__xrd.updateVisibilityState("visible-blurred"); 1'); await wait(400); ok(await ev('__liv.ui().paused'), 'opening the system menu pauses'); await ev('__xrd.updateVisibilityState("visible"); 1'); await wait(400);
    ok(await ev('__liv.ui().paused && __liv.ui().toastTitle === "Paused"'), 'coming back shows how to carry on'); await ev('__xrd.updateVisibilityState("hidden"); 1'); await wait(300); await ev('__xrd.updateVisibilityState("visible"); 1'); await wait(300);
    await ev('__liv.togglePause(); 1');
    // a stop panel in VR, then the ride goes on
    await ev('__liv.jump(1); 1'); await frames(3); ok(await ev('__liv.ui().info'), 'a stop opens its panel'); if (OUT) await p.shot(`${OUT}/${w}-stop.png`);
    ok(await press('Continue ride', '__liv.ui().state === "ride"'), 'gaze continues the ride');
    ok(await ev('(__liv.set("view", 1), true)') && await p.until('__liv.ui().view === 1', 8000), 'view switches to Behind me'); await wait(1500); await ev('__liv.set("view", 0)'); await p.until('__liv.ui().view === 0', 8000);
    const prog = await ev('__liv.qa.renderer.info.programs.length'); ok(prog <= warm.programs + 1, 'no shader had to be built after the warm-up', `${warm.programs} -> ${prog} ${await ev('__liv.qa.renderer.info.programs.filter(p => !__p0.has(p.id)).map(p => p.name + ":" + p.cacheKey.replace(/\\s+/g, " ").slice(0, 60) + "..." + p.cacheKey.slice(-90)).join(" // ")')}, warm-up ${warm.ms} ms`);
    // exit takes two looks; the flat page comes back whole
    await leave(); await press('Exit', '__liv.ui().buttons.includes("Look again")'); await wait(1500); ok(await ev('__liv.qa.renderer.xr.isPresenting'), 'one long look at Exit does not end the ride'); await leave();
    ok(await press('Look again', '!__liv.qa.renderer.xr.isPresenting', 9000), 'a second look ends the session'); await wait(600);
    const fl = await J('({ card: !document.getElementById("overlay").hidden, paused: __liv.ui().paused, fov: __liv.qa.camera.fov, asp: __liv.qa.camera.aspect, win: innerWidth / innerHeight, cw: __liv.qa.renderer.domElement.clientWidth, rot: __liv.qa.camera.rotation.toArray().slice(0, 3) })');
    ok(fl.card && fl.paused, 'the start card is back and the ride waits'); ok(Math.abs(fl.fov - fov0) < 0.1 && Math.abs(fl.asp - fl.win) < 0.01, 'the flat camera is itself again', `fov ${fl.fov.toFixed(1)} (was ${fov0.toFixed(1)}), aspect ${fl.asp.toFixed(2)}`);
    await p.eval('document.getElementById("enter-vr").click(); 1', true); ok(await p.until('__liv.qa.renderer.xr.isPresenting', 10000), 'VR can be entered again'); await frames(3); await ev('__xrs.end().then(() => 1)'); await wait(300);
    ok(!(await ev('__liv.qa.renderer.xr.isPresenting')), 'the headset ending the session is handled');
  } catch (e) { ok(false, 'test stopped', e.message); }
  const csp = await ev('window.__csp || []').catch(() => []); const errs = [...p.errors, ...csp.map(c => '[csp] ' + c)]; ok(!errs.length, 'no console errors', errs.slice(0, 6).join(' | '));
  console.log(`${bad ? 'FAIL' : 'PASS'} ${w}: ${n - bad}/${n}\n`); p.close();
}
b.close(); process.exit(fails ? 1 : 0);

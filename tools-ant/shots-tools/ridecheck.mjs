// Headless flash-safety ride: node ridecheck.mjs   (run through qa.sh so the Chrome lock is held: qa.sh - ride)
// Moves the rider round the whole route in small steps and watches every ant, every frame, for the things that read as a twitch:
//   - an ant that moves further in one frame than its speed allows (teleport)
//   - a mesh swap (mid <-> far) closer than 30 m, or a swap of the carried item while the ant is in view
//   - a leg phase that jumps or runs faster than 4 steps a second
// It also records draw calls / triangles along the ride, console errors, and looks for sky-blue pixels (direct or reflected) while enclosed.
const list = await (await fetch('http://127.0.0.1:' + (process.env.LIV_CDP || 9793) + '/json/list')).json();
const page = list.find(p => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(), logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('log.error: ' + m.params.entry.text);
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 640, height: 400, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:' + (process.env.LIV_PORT || 8773) + '/play/?w=ant&noadapt=1&t=' + Date.now() });
for (let i = 0; i < 60; i++) { await sleep(500); if (await ev('!!(window.__liv && window.__ant)')) break; }
await ev(`document.getElementById('play-screen').click(); __liv.hideUI(); 1`); await sleep(800);
await ev(`(() => { const A = window.__ant, T = A.THREE, R = window.__ride = { frames: 0, trisMax: 0, trisAt: 0, jump: 0, jumpMax: 0, lodNear: 0, lodMin: 1e9, carrySeen: 0, phaseFast: 0, rateMax: 0, hairPop: 0, calls: 0, tris: 0, at: 0, sky: 0, skyAt: [] };
  const cam = new T.Vector3(), cf = new T.Vector3(); let last = performance.now();
  A.crowds.forEach(c => { const up = c.update.bind(c); c.items.forEach(it => { it._x = it.m.elements[12]; it._y = it.m.elements[13]; it._z = it.m.elements[14]; it._lod = it.lod; it._carry = it.carry; it._ph = it.ph; it._hk = it.hk; });
    c.update = (dt, a, b) => { up(dt, a, b); cam.copy(a); if (b) cf.copy(b);
      for (const it of c.items) { const e = it.m.elements, dx = e[12] - it._x, dy = e[13] - it._y, dz = e[14] - it._z, mv = Math.hypot(dx, dy, dz), ok = Math.abs(it.v0 || 0) * 1.3 * dt + 0.5 * dt + 0.02;
        const d = Math.hypot(e[12] - cam.x, e[13] - cam.y, e[14] - cam.z), front = b ? ((e[12] - cam.x) * cf.x + (e[13] - cam.y) * cf.y + (e[14] - cam.z) * cf.z) > d * 0.26 : true;
        if (mv > ok) { R.jump++; if (mv > R.jumpMax) R.jumpMax = mv; }
        if (it.lod !== it._lod) { if (d < 30) R.lodNear++; if (d < R.lodMin) R.lodMin = d; }
        if (it.carry !== it._carry && front && d < 34) R.carrySeen++;
        let dp = it.ph - it._ph; if (dp < -3) dp += Math.PI * 2; const rate = dt > 0 ? dp / dt : 0; if (rate > R.rateMax) R.rateMax = rate; if (rate > 26 || dp < -0.001) R.phaseFast++;
        if (Math.abs((it.hk || 0) - (it._hk || 0)) > 0.34) R.hairPop++;
        it._x = e[12]; it._y = e[13]; it._z = e[14]; it._lod = it.lod; it._carry = it.carry; it._ph = it.ph; it._hk = it.hk; } }; });
  const u0 = A.update; R.info = () => { const i = __liv.info(); if (i.calls > R.calls) { R.calls = i.calls; R.at = __liv.u; } if (i.triangles > R.trisMax) { R.trisMax = i.triangles; R.trisAt = __liv.u; } };
})(); 1`);
// sky / sunlight probe: render, read the frame back, count bluish or very bright pixels
const probe = `(() => { const A = window.__ant, r = A.renderer, gl = r.getContext(); let bad = 0; const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
  for (const yaw of [0, 1.5708, 3.1416, -1.5708]) for (const pitch of [0, 0.9]) { A.camera.rotation.set(pitch, yaw, 0, 'YXZ'); A.camera.updateMatrixWorld(true); r.render(A.scene, A.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < px.length; i += 16) { const R = px[i], G = px[i + 1], B = px[i + 2]; if (B > R + 12 && B > 70) bad++; } }
  A.camera.rotation.set(0, 0, 0, 'YXZ'); return bad; })()`;
const STEP = 0.7, L = await ev('__liv.stops && __ant.trail.items[0].track.len');   // lane length is close to the route length
let u = 0; const n = Math.ceil(L / STEP);
for (let i = 0; i <= n; i++) {
  u = i / n; await ev(`__liv.at(${u % 1}); 1`); await sleep(140); await ev('__ride.frames++; __ride.info(); 1');
  if (i % 12 === 0) { const inside = await ev(`__ant.enc(__liv.u) > 0.999`);
    if (inside) { const bad = await ev(probe); if (bad > 0) await ev(`__ride.sky += ${bad}; __ride.skyAt.push(+__liv.u.toFixed(3)); 1`); } }
}
console.log('RIDE', await ev('JSON.stringify(Object.assign({}, __ride, { info: undefined }))'));
console.log('--- console (errors/warnings) ---\n' + logs.filter(l => !/GPU stall/.test(l)).join('\n'));
ws.close(); process.exit(0);

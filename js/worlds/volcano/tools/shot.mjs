// Headless QA for the volcano world (adapted from the CDP example).
// 1) start Chrome:  chrome --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --remote-debugging-port=9772 --window-size=1280,720 --user-data-dir=<tmp> about:blank
// 2) node shot.mjs <outDir> [stops=0,1,2] [extra js per shot]
//    loads http://localhost:8772/play/?w=volcano, prints console errors, jumps to each stop, saves PNGs + calls/triangles.
import { writeFileSync, mkdirSync } from 'fs';
const out = process.argv[2] || '.'; mkdirSync(out, { recursive: true });
const which = (process.argv[3] || '0,1,2,3,4,5,6').split(',');
const extra = process.argv[4] || '';
const url = process.env.URL || 'http://localhost:8772/play/?w=volcano';
const list = await (await fetch('http://127.0.0.1:9772/json/list')).json();
const page = list.find(p => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r); ws.onclose = (e) => { console.log('WS CLOSED', e.code, e.reason, logs.join('\n')); process.exit(1); }; setInterval(() => {}, 1000);
let id = 0; const pend = new Map(), logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded') logs.push('log.' + m.params.entry.level + ': ' + m.params.entry.text);
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
logs.length = 0; await send('Page.navigate', { url });
for (let i = 0; i < 60; i++) { await sleep(1000); if (await ev('!!(window.__liv && window.__volcano)')) break; }
await ev("document.getElementById('play-screen').click()"); await sleep(2500);
const res = [];
for (const w of which) {
  const [pos, look] = w.split('@'); const [yaw, pitch] = (look || '0_0').split('_');
  const js = (pos.startsWith('u') ? `__liv.at(${pos.slice(1)});` : `__liv.jump(${pos});`) + ` __liv.hideUI(); __volcano.look(${yaw || 0}, ${pitch || 0});`;
  await ev(js + extra); await sleep(4500);
  const info = await ev('JSON.stringify({ calls: __liv.info().calls, tris: __liv.info().triangles, fps: Math.round(__liv.fps) })');
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  const f = `${out}/stop-${w.replace(/[@.]/g, '_')}.png`; writeFileSync(f, Buffer.from(shot.result.data, 'base64'));
  res.push(w + ' ' + info); console.log(w, info, f);
}
console.log('--- console ---\n' + logs.filter(l => !/DevTools|Download the React/.test(l)).slice(0, 40).join('\n'));
ws.close(); process.exit(0);

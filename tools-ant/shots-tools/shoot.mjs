// Headless QA: node shoot.mjs <outDir> [shotsFile.json]
// Needs Chrome running with --remote-debugging-port=9885 and the local server on 8785.
import fs from 'fs';
const out = process.argv[2] || '.'; fs.mkdirSync(out, { recursive: true });
const shots = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : [];
const list = await (await fetch('http://127.0.0.1:' + (process.env.LIV_CDP || 9793) + '/json/list')).json();
const page = list.find(p => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded') logs.push('log.' + m.params.entry.level + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:' + (process.env.LIV_PORT || 8773) + '/play/?w=ant&noadapt=1' + (process.env.LIV_Q || '') + '&t=' + Date.now() });
for (let i = 0; i < 60; i++) { await sleep(500); if (await ev('!!(window.__liv && window.__ant)')) break; }
console.log('build', await ev('window.__ant && window.__ant.buildMs'));
await ev(`document.getElementById('play-screen').click(); __liv.hideUI(); 1`);
await sleep(800);
const results = [];
for (const s of shots) {
  if (s.js) await ev(s.js);
  await sleep(s.wait ?? 1800);
  const info = await ev('JSON.stringify(__liv.info())');
  if (s.name) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); fs.writeFileSync(`${out}/${s.name}.jpg`, Buffer.from(r.result.data, 'base64')); }
  const dbg = await ev('window.__dbg||""'); results.push(s.name + ' ' + info); console.log(s.name, info, dbg);
}
console.log('--- console ---\n' + logs.join('\n'));
ws.close(); process.exit(0);

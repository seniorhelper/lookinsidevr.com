// Headless shots of the creature bench (or the real ride). Run from the repo root inside the shared Chrome lock:
//   node tools/with-lock.mjs ocean-creatures node js/worlds/ocean/creatures/tools/shot.mjs <outDir> <plan.json> [path]
// path defaults to the bench page. plan: [{ "js": "...", "wait": ms, "name": "shot" }]
import fs from 'fs';
import { spawn } from 'child_process';
const out = process.argv[2] || '/tmp/cr-shots'; fs.mkdirSync(out, { recursive: true });
const plan = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const path = process.argv[4] || '/js/worlds/ocean/creatures/tools/test.html?still';
const ready = process.argv[5] || 'window.__cr && (window.__cr.ready || window.__cr.errors.length)';
const PORT = process.env.LIV_PORT || 8775, CDP = process.env.LIV_CDP_PORT || 9875, W = +(process.env.LIV_W || 960), H = +(process.env.LIV_H || 600);
fs.rmSync(`/tmp/cr-chrome-${CDP}`, { recursive: true, force: true });
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', '--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox',
  `--remote-debugging-port=${CDP}`, `--user-data-dir=/tmp/cr-chrome-${CDP}`, `--window-size=${W},${H}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let list = null; for (let i = 0; i < 40 && !list; i++) { await sleep(300); try { list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json(); } catch (e) {} }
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
try {
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${PORT}${path}${path.includes('?') ? '&' : '?'}t=${Date.now()}` });
  let ok = false; for (let i = 0; i < 300; i++) { await sleep(500); ok = await ev(ready); if (ok === true) break; }
  console.log('ready', ok);
  for (const s of plan) {
    if (s.js) { const r = await ev(s.js); if (r !== undefined && r !== 1 && r !== true) console.log('js>', typeof r === 'string' ? r : JSON.stringify(r)); }
    await sleep(s.wait ?? 300);
    if (s.name) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); fs.writeFileSync(`${out}/${s.name}.jpg`, Buffer.from(r.result.data, 'base64')); console.log('shot', s.name); }
  }
} finally {
  console.log('--- console (' + logs.length + ') ---\n' + logs.slice(0, 60).join('\n'));
  try { ws.close(); } catch (e) {} chrome.kill('SIGKILL'); await sleep(300); process.exit(0);
}

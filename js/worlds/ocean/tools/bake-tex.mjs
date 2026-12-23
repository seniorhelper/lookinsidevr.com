// Writes assets/ocean/env-*.png from the generators in tex.js (inside the shared Chrome lock, site served on LIV_PORT):
//   node js/worlds/ocean/tools/lock-run.mjs ocean-env node js/worlds/ocean/tools/bake-tex.mjs
import fs from 'fs';
import { spawn } from 'child_process';
const PORT = process.env.LIV_PORT || 8774, CDP = process.env.LIV_CDP_PORT || 9874, OUT = new URL('../../../../assets/ocean/', import.meta.url).pathname;
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', '--mute-audio', '--no-sandbox', `--remote-debugging-port=${CDP}`, `--user-data-dir=/tmp/oc-chrome-${CDP}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let list = null; for (let i = 0; i < 40 && !list; i++) { await sleep(300); try { list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json(); } catch (e) {} }
const ws = new WebSocket(list.find(p => p.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
try {
  await send('Page.navigate', { url: `http://localhost:${PORT}/js/worlds/ocean/tools/bake.html?t=${Date.now()}` });
  let res = null; for (let i = 0; i < 120 && !res; i++) { await sleep(500); const r = await send('Runtime.evaluate', { expression: 'window.__bake ? JSON.stringify(window.__bake) : null', returnByValue: true }); res = r.result?.result?.value; }
  const b = JSON.parse(res); for (const [k, v] of Object.entries(b)) { const f = OUT + 'env-' + k + (k.endsWith('.jpg') ? '' : '.png'); fs.writeFileSync(f, Buffer.from(v.split(',')[1], 'base64')); console.log(f, fs.statSync(f).size); }
} finally { ws.close(); chrome.kill('SIGKILL'); await sleep(200); process.exit(0); }

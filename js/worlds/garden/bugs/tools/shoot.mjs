// Headless screenshots for the garden animals (test pages or /play/).
//   node tools/with-lock.mjs ocean-env node js/worlds/guineapig/tools/qa.mjs <outDir> <plan.json>
// plan.json: [{ "js": "...", "wait": ms, "name": "shot-name" }, ...]  (js runs in the page; name = screenshot file)
import fs from 'fs';
import { spawn } from 'child_process';
const out = process.argv[2] || '/tmp/oc-shots'; fs.mkdirSync(out, { recursive: true });
const plan = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : [];
const PORT = process.env.LIV_PORT || 8774, CDP = process.env.LIV_CDP_PORT || 9874, W = +(process.env.LIV_W || 1280), H = +(process.env.LIV_H || 800);
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', '--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=user-gesture-required',
  `--remote-debugging-port=${CDP}`, `--user-data-dir=/tmp/oc-chrome-${CDP}`, `--window-size=${W},${H}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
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
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${PORT}${process.env.PAGE}` });
  let ok = false; for (let i = 0; i < 240; i++) { await sleep(500); ok = await ev('!!((window.__ready || (window.__liv && window.__liv.info)))'); if (ok === true || logs.some(l => /no v2 module|build failed|EXCEPTION/.test(l))) break; }
  console.log('loaded', ok);
  if (ok === true) { const PL = await ev('!window.__ready');
    if (PL) { await ev(`(document.getElementById('play-screen')||{click(){}}).click(); 1`); await sleep(1500); await ev('__liv.hideUI(); 1'); }
    for (const s of plan) {
      if (s.js) { const r = await ev(s.js); if (typeof r === 'string' && r.startsWith('data:image')) { fs.writeFileSync(`${out}/${s.name}.jpg`, Buffer.from(r.split(',')[1], 'base64')); continue; } if (r !== undefined && r !== 1 && r !== true) console.log('js>', typeof r === 'string' ? r : JSON.stringify(r)); }
      await sleep(s.wait ?? 2500);
      if (s.name) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(`${out}/${s.name}.jpg`, Buffer.from(r.result.data, 'base64'));
        console.log(s.name, PL ? await ev('JSON.stringify({ i: __liv.info(), u: __liv.u.toFixed(4) })') : ''); }
    }
  }
} finally {
  console.log('--- console (' + logs.length + ') ---\n' + logs.join('\n'));
  try { ws.close(); } catch (e) {} chrome.kill('SIGKILL'); await sleep(300); process.exit(0);
}

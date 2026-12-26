// Headless QA for the guinea pig home. Run from the repo root, inside the shared Chrome lock:
//   node tools/with-lock.mjs guineapig node js/worlds/guineapig/tools/qa.mjs <outDir> <plan.json>
// Serves the current folder itself on a spare port (or uses LIV_PORT if set). Launches its own muted headless Chrome and closes only that one.
// plan.json: [{ "js": "...", "wait": ms, "name": "shot-name" }, ...]  (js runs in the page; name = screenshot file)
import fs from 'fs'; import os from 'os'; import path from 'path'; import http from 'http';
import { spawn } from 'child_process';
const out = process.argv[2] || '/tmp/gd-shots'; fs.mkdirSync(out, { recursive: true });
const plan = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : [];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary' }; let bytes = 0;
const srv = http.createServer((q, a) => { let p = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); if (q.url.split('?')[0].endsWith('/')) p = path.join(p, 'index.html'); fs.readFile(p, (e, b) => { if (e) { a.writeHead(404); a.end(); } else { if (/guineapig/.test(p)) bytes += b.length; a.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(b); } }); }); if (!process.env.LIV_PORT) await new Promise(r => srv.listen(0, '127.0.0.1', r));
const EXE = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(f => fs.existsSync(f)), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-chrome-'));
const PORT = process.env.LIV_PORT || srv.address().port, CDP = process.env.LIV_CDP_PORT || 9874, W = +(process.env.LIV_W || 1280), H = +(process.env.LIV_H || 800);
const chrome = spawn(EXE, ['--headless=new', '--mute-audio', ...(process.platform === 'win32' ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']), '--autoplay-policy=user-gesture-required',
  `--remote-debugging-port=${CDP}`, `--user-data-dir=${DIR}`, `--window-size=${W},${H}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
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
  await send('Page.navigate', { url: `http://localhost:${PORT}/play/?w=guineapig&noadapt=1${process.env.LIV_Q || ''}&t=${Date.now()}` });
  let ok = false; for (let i = 0; i < 240; i++) { await sleep(500); ok = await ev('!!(window.__liv && window.__gp)'); if (ok === true || logs.some(l => /no v2 module|build failed|EXCEPTION/.test(l))) break; }
  console.log('loaded', ok, 'build ms', await ev('window.__gp && Math.round(window.__gp.buildMs)'), await ev('1'));
  if (ok === true) {
    await ev(`(document.getElementById('play-screen')||{click(){}}).click(); 1`); await sleep(1500); await ev('__liv.hideUI(); 1');
    if (plan.some(s => s.name && (s.stop !== undefined || s.u !== undefined))) await ev('__liv.qa.hold(true); 1');
    for (const s of plan) {
      if (s.stop !== undefined || s.u !== undefined) { const r = await ev(`(() => { const q = __liv.qa; ${s.js || ''}; ${s.stop !== undefined ? `__liv.jump(${s.stop});` : `__liv.at(${s.u}); q.begin();`} for (let i = 0; i < ${s.n || 40}; i++) q.step(0.1, 0, false); ${s.js2 || ''}; __liv.look(${(s.yaw || 0) * Math.PI / 180}, ${(s.pitch || 0) * Math.PI / 180}); const vis = q.ui.map(o => o.visible); ${s.ui ? '' : 'q.ui.forEach(o => { o.visible = false; o.traverse(c => c.layers.set(31)); }); q.rig.traverse(o => { if (o.isMesh && o.renderOrder >= 10) { o.userData.v0 = o.visible; o.visible = false; } });'} q.step(0.02, 0, true); const d = q.renderer.domElement.toDataURL(${s.png ? "'image/png'" : "'image/jpeg', 0.92"}); q.rig.traverse(o => { if (o.userData.v0 !== undefined) { o.visible = o.userData.v0; delete o.userData.v0; } }); q.ui.forEach((o, i) => o.visible = vis[i]); const f = q.renderer.info.render; return [d, f.calls, f.triangles, __liv.u.toFixed(4)]; })()`); if (!Array.isArray(r)) { console.log(s.name, 'FAILED', r); continue; } fs.writeFileSync(`${out}/${s.name}.${s.png ? 'png' : 'jpg'}`, Buffer.from(r[0].split(',')[1], 'base64')); console.log(s.name, "u", r[3], "calls", r[1], "tris", r[2]); continue; }
      if (s.js) { const r = await ev(s.js); if (r !== undefined && r !== 1 && r !== true) console.log('js>', typeof r === 'string' ? r : JSON.stringify(r)); }
      await sleep(s.wait ?? 2500);
      if (s.name) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(`${out}/${s.name}.jpg`, Buffer.from(r.result.data, 'base64'));
        console.log(s.name, await ev('JSON.stringify({ i: __liv.info(), u: __liv.u.toFixed(4), st: __liv.state, fps: Math.round(__liv.fps*10)/10 })')); }
    }
  }
} finally {
  if (bytes) console.log('guinea pig files served', (bytes / 1e6).toFixed(2), 'MB'); console.log('--- console (' + logs.length + ') ---\n' + logs.join('\n'));
  try { ws.close(); } catch (e) {} chrome.kill('SIGKILL'); srv.close(); await sleep(500); try { fs.rmSync(DIR, { recursive: true, force: true, maxRetries: 4 }); } catch (e) {} process.exit(0);
}

// Pictures of one cavy model with the ride's own shader. Test tool, not published. Run from the repo root:
//   node tools/with-lock.mjs fluffles node js/worlds/guineapig/tools/view.mjs <outDir> <plan.json> [model.bin] [w] [h]
// plan: [{ "name": "front", "az": 0, "el": 5, "d": 8, "at": [x,y,z], "fov": 30, "js": "code run first, V = viewer" }]
// Serves the repo itself on a spare port, starts its own muted headless Chrome and closes only that one.
import fs from 'fs'; import http from 'http'; import path from 'path'; import os from 'os'; import { spawn } from 'child_process';
const [out, planF, model = 'fluffles.bin', W = 900, H = 900] = process.argv.slice(2), plan = JSON.parse(fs.readFileSync(planF, 'utf8')); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg' }, root = process.cwd();
const srv = http.createServer((q, a) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, b) => { if (e) { a.writeHead(404); a.end(); } else { a.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(b); } }); }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(f => fs.existsSync(f)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fluffles-chrome-'));
const ch = spawn(exe, ['--headless=new', '--mute-audio', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + dir, `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' }), sleep = ms => new Promise(r => setTimeout(r, ms));
let code = 1; try {
  let dp = 0; for (let i = 0; i < 60 && !dp; i++) { await sleep(250); try { dp = +fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
  const pg = (await (await fetch(`http://127.0.0.1:${dp}/json/list`)).json()).find(p => p.type === 'page'), ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const pend = new Map(), logs = []; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend.get(m.id)?.(m); pend.delete(m.id); } else if (/exceptionThrown|consoleAPICalled|entryAdded/.test(m.method)) logs.push(JSON.stringify(m.params).slice(0, 900)); };
  const send = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? 'ERR ' + JSON.stringify(r.result.exceptionDetails.exception?.description) : r.result?.result?.value; };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Page.navigate', { url: `http://127.0.0.1:${port}/js/worlds/guineapig/tools/view.html?m=${model}&w=${W}&h=${H}` });
  let ok = 0; for (let i = 0; i < 80 && !ok; i++) { await sleep(250); ok = await ev('window.READY || 0'); }
  if (!ok) console.log('NOT READY'); else for (const o of plan) { const r = await ev(`(() => { ${o.js || ''}; return V.shot(${JSON.stringify(o)}); })()`); if (!Array.isArray(r)) { console.log(o.name, r); continue; } fs.writeFileSync(`${out}/${o.name}.jpg`, Buffer.from(r[0].split(',')[1], 'base64')); console.log(o.name, 'calls', r[1], 'tris', r[2]); }
  if (logs.length) console.log('console:\n' + logs.join('\n')); else console.log('console clean'); ws.close(); code = 0;
} finally { ch.kill(); srv.close(); await sleep(500); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch (e) {} process.exit(code); }

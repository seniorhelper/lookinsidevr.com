// Headless screenshot + stats tool for the body world (local testing only).
// usage: node shot.mjs <outDir> <shot> [<shot> ...]
//   shot = "stop:<i>[:yaw[:pitch]]"  or  "u:<0..1>[:yaw[:pitch]]"   (yaw/pitch in degrees)
// Needs: python -m http.server 8773 running in the worktree root.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const [outDir, ...shots] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9773;
const prof = outDir + '/chrome-prof';
const ch = spawn(CHROME, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`,
  '--window-size=1280,720', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let list;
for (let k = 0; k < 40; k++) { try { list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (list.length) break; } catch (e) {} await sleep(250); }
const page = list.find(p => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded') logs.push('log.' + m.params.entry.level + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || '')); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:8773/play/?w=body&dev=1' });
for (let k = 0; k < 120; k++) { await sleep(500); if (await ev('!!(window.__liv && window.__body)')) break; }
console.log('build ms:', await ev('window.__body && window.__body.buildMs'));
await ev("document.getElementById('play-screen').click()");
await sleep(500);
const stats = [];
for (const s of shots) {
  const [kind, v, yaw = '0', pitch = '0'] = s.split(':');
  if (kind === 'stop') await ev(`__liv.jump(${v})`); else await ev(`__liv.at(${v})`);
  await ev(`__body.face(__liv.u); __liv.hideUI(); __body.camera.rotation.set(${pitch}*Math.PI/180, ${yaw}*Math.PI/180, 0, 'YXZ'); 1`);
  await sleep(2500);
  await ev(`__body.face(__liv.u); __body.camera.rotation.set(${pitch}*Math.PI/180, ${yaw}*Math.PI/180, 0, 'YXZ'); 1`);
  await sleep(400);
  const info = await ev('JSON.stringify(__liv.info())');
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  const fn = `${outDir}/${s.replace(/[:.]/g, '_')}.jpg`;
  writeFileSync(fn, Buffer.from(shot.result.data, 'base64'));
  stats.push(s + ' ' + info); console.log(s, info, '->', fn);
}
console.log('--- console ---\n' + logs.join('\n'));
ws.close(); ch.kill(); process.exit(0);

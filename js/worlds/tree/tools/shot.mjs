// Headless screenshot + stats tool for the tree world.
// usage: node shot.mjs <outDir> '<json list of shots>'   shot = {name, stop?, u?, yaw?, pitch?, wait?}
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2]; const shots = JSON.parse(process.argv[3] || '[]'); mkdirSync(out, { recursive: true });
const PORT = 9795, URL = 'http://localhost:8775/play/?w=tree&noadapt=1';
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--remote-debugging-port=${PORT}`,
  '--window-size=1280,720', '--no-first-run', '--no-default-browser-check', '--mute-audio', `--user-data-dir=${out}/../chrome-prof`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let list; for (let i = 0; i < 40; i++) { try { list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (list.find(p => p.type === 'page')) break; } catch (e) {} await sleep(250); }
const page = list.find(p => p.type === 'page'); const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded') logs.push('log-' + m.params.entry.level + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || '')); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.AudioContext = undefined; window.webkitAudioContext = undefined; try { window.speechSynthesis.speak = () => {}; } catch (e) {}' });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
for (let i = 0; i < 120; i++) { await sleep(500); if (await ev('!!(window.__liv && window.__tree)')) break; }
await sleep(1500);
if (!(await ev('!!(window.__tree && window.__liv)'))) { console.log('NO __tree. LOGS:', logs.join(' || ')); chrome.kill(); process.exit(1); }
const stats = { build: logs.filter(l => l.includes('build ms')) };
await ev(`document.getElementById('overlay').hidden = true; __liv.hideUI(); 1`);
for (const sh of shots) {
  if (sh.eval) { console.log('EVAL', await ev(sh.eval)); continue; }
  if (sh.stop !== undefined) await ev(`__liv.jump(${sh.stop}); __liv.hideUI(); 1`); else await ev(`__liv.at(${sh.u}); 1`);
  if (sh.pre) console.log("PRE", await ev(sh.pre));
  await ev(`(() => { const T = __tree, f = T.mkF(); T.frameAt(__liv.u + 0.004, f); const a = Math.atan2(-f.T.x, -f.T.z); T.rig.quaternion.set(0, Math.sin(a/2), 0, Math.cos(a/2)); T.camera.rotation.set(${sh.pitch || 0}, ${sh.yaw || 0}, 0, 'YXZ'); return 1; })()`);
  await sleep(sh.wait || 2500);
  await ev(`(() => { const T = __tree, f = T.mkF(); T.frameAt(__liv.u + 0.004, f); const a = Math.atan2(-f.T.x, -f.T.z); T.rig.quaternion.set(0, Math.sin(a/2), 0, Math.cos(a/2)); return 1; })()`);
  await sleep(600);
  const info = await ev(`JSON.stringify({ u: +__liv.u.toFixed(3), calls: __liv.info().calls, tris: __liv.info().triangles, fps: Math.round(__liv.fps), progs: __tree.renderer.info.programs.length })`);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  writeFileSync(`${out}/${sh.name}.jpg`, Buffer.from(shot.result.data, 'base64'));
  stats[sh.name] = JSON.parse(info || '{}'); console.log(sh.name, info);
}
console.log('LOGS:\n' + logs.filter(l => !l.startsWith('debug')).join('\n'));
writeFileSync(`${out}/stats.json`, JSON.stringify({ stats, logs }, null, 1));
ws.close(); chrome.kill(); process.exit(0);

// Headless test helper (Chrome --remote-debugging-port=9771). Usage:
//   node shot.mjs load            -> open /play/?w=phone, start screen mode, print console errors + build log
//   node shot.mjs stop <i> <file> -> jump to stop i, hide UI, screenshot to file, print __liv.info()
//   node shot.mjs at <u> <file> [yawDeg] [pitchDeg]  -> place rider at u, screenshot
//   node shot.mjs eval "<js>"
const PORT = 9781, URL = 'http://localhost:8771/play/?w=phone';
const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let page = list.find(p => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded') logs.push('log ' + m.params.entry.level + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description ?? r.result; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const [cmd, a1, a2, a3, a4] = process.argv.slice(2);
async function shot(file) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); const fs = await import('fs'); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); }
if (cmd === 'load') {
  await send('Page.navigate', { url: URL + '&t=' + Date.now() });
  for (let i = 0; i < 60; i++) { await sleep(1000); const ok = await ev('!!(window.__liv && window.__phone)'); if (ok === true) break; }
  await ev("document.getElementById('play-screen') && document.getElementById('play-screen').click()");
  await sleep(2500);
  console.log(JSON.stringify(await ev('window.__phone ? __phone.info : null')), JSON.stringify(await ev('window.__liv ? __liv.info() : null')));
} else if (cmd === 'stop') {
  await ev(`__liv.hideUI(); __liv.jump(${a1}); 1`); await sleep(2500);
  await ev(`(function(){ const o=document.getElementById('overlay'); if(o) o.hidden=true; return 1; })()`);
  await sleep(800); await shot(a2); console.log('stop', a1, JSON.stringify(await ev('__liv.info()')));
} else if (cmd === 'at') {
  await ev(`__liv.hideUI(); __liv.set('speed',0); __liv.at(${a1}); 1`); await sleep(7000);
  await shot(a2); console.log('u', a1, JSON.stringify(await ev('__liv.info()')));
} else if (cmd === 'eval') { console.log(JSON.stringify(await ev(a1), null, 1)); }
await sleep(200);
console.log(logs.filter(l => !/^log verbose/.test(l)).join('\n'));
ws.close(); process.exit(0);

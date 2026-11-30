// node eval.mjs "<expr>"  -> evaluates in the open volcano page (headless Chrome on 9772)
const list = await (await fetch('http://127.0.0.1:9772/json/list')).json();
const page = list.find(p => p.type === 'page' && p.url.includes('volcano'));
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) { console.log(JSON.stringify(m.result.result.value ?? m.result, null, 0)); process.exit(0); } };
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: process.argv[2], awaitPromise: true, returnByValue: true } }));
setTimeout(() => { console.log('timeout'); process.exit(1); }, 60000);

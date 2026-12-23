// Tiny headless-Chrome driver for LookInsideVR QA (no dependencies; Node 24 has a global WebSocket).
// import { launch } from './cdp.mjs'; const b = await launch(9870); const p = await b.open(url); await p.eval('1+1'); await p.shot('x.png'); b.close();
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || (process.platform === 'linux' ? 'google-chrome' : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function launch(port = 9870, { width = 1280, height = 800 } = {}) {
  // never attach to someone else's Chrome: skip any debug port that already answers
  for (let k = 0; k < 50; k++, port++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); } catch (e) { break; } }
  const dir = mkdtempSync(join(tmpdir(), 'liv-cdp-'));
  const proc = spawn(CHROME, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required',
    `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${width},${height}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let ver = null;
  for (let i = 0; i < 60 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch (e) { await wait(250); } }
  if (!ver) throw new Error('chrome did not start');
  return {
    // opts.scripts: extra source strings run before the page's own code (tests only). opts.audio: keep the real (muted) audio context
    async open(url, opts = {}) {
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
      const page = await connect(t.webSocketDebuggerUrl);
      await page.send('Runtime.enable'); await page.send('Log.enable'); await page.send('Page.enable');
      await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true });
      for (const source of opts.scripts || []) await page.send('Page.addScriptToEvaluateOnNewDocument', { source });
      // tests are always silent: Chrome runs with --mute-audio, and pages get a no-op audio context and speech
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { ${opts.audio ? '' : 'window.AudioContext = undefined; window.webkitAudioContext = undefined;'} try { window.speechSynthesis.speak = () => {}; } catch (e) {}
        window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || 'inline'))); })();` });
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await page.goto(url); return page;
    },
    close() { try { proc.kill(); } catch (e) {} },
  };
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const errors = [], logs = []; const listeners = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); return; }
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' ');
      (m.params.type === 'error' ? errors : logs).push(`[console.${m.params.type}] ${text}`);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails; errors.push(`[exception] ${d.exception?.description || d.text}`);
    } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      errors.push(`[log] ${m.params.entry.text} ${m.params.entry.url || ''}`);
    }
    listeners.forEach(f => f(m));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  return {
    send, errors, logs,
    async goto(url) {
      const loaded = new Promise(r => { const f = m => { if (m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(f), 1); r(); } }; listeners.push(f); });
      await send('Page.navigate', { url }); await Promise.race([loaded, wait(20000)]);
    },
    async eval(expr, gesture = false) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: gesture });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async until(expr, ms = 10000, step = 150) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await this.eval(expr.startsWith('const u') ? `(() => { ${expr} })()` : expr)) return true; } catch (e) {} await wait(step); } return false; },
    async shot(file) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); },
    close() { try { ws.close(); } catch (e) {} },
  };
}
export { wait };

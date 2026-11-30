// Pop-up / stuck-state test for the classic worlds. Every panel must close by itself or via a gaze-dwell button.
// usage: (server running) node tools/popup-test.mjs [baseUrl] [worlds,comma,separated] [extraQuery]
import { launch, wait } from './cdp.mjs';

const BASE = process.argv[2] || 'http://localhost:8770';
const WORLDS = (process.argv[3] || 'body,tree,volcano,phone').split(',');
const EXTRA = process.argv[4] ?? 'classic=1';
const results = [];
const wrapC = c => `(() => { ${c.startsWith('const u') ? c : 'return ' + c} })()`;

const MONITOR = `(() => { if (window.__mon) return; const m = window.__mon = { v: [], tv: 0, last: performance.now(), frames: 0 };
  setInterval(() => { const u = __liv.ui(), now = performance.now(), dt = (now - m.last) / 1000; m.last = now;
    m.tv = u.toast ? m.tv + dt : 0; if (m.tv > 11.5) { m.v.push('toast stuck >11s: ' + u.toastTitle); m.tv = -999; }
    if (u.info !== (u.state === 'intro' || u.state === 'stop')) m.v.push('info panel vs state: ' + u.state + ' info=' + u.info);
    if (u.settings !== (u.state === 'settings')) m.v.push('settings vs state: ' + u.state);
  }, 100); })()`;

async function run(world) {
  const b = await launch(9770 + results.length);
  const log = [];
  const fail = msg => { log.push('FAIL ' + msg); };
  const ok = msg => log.push('ok   ' + msg);
  let p;
  try {
    p = await b.open(`${BASE}/play/?${EXTRA ? EXTRA + '&' : ''}w=${world}`);
    if (!await p.until('!!window.__liv && __liv.ui().state === "intro"', 30000)) throw new Error('ride never reached intro');
    await p.eval(MONITOR);
    const ui = () => p.eval('__liv.ui()');
    const away = () => p.eval('__liv.look(0, 1.1)');   // look up at nothing
    // gaze at a button until cond is true (dwell ~1.1 s); checks the button is the one the gaze ray actually hits
    async function gaze(label, cond, what, ms = 6000) {
      const t0 = Date.now(); let reached = false;
      while (Date.now() - t0 < ms) {
        if (Date.now() - t0 > 0 && await p.eval(wrapC(cond)) && reached) { await away(); ok(what); return true; }
        const aimed = await p.eval(`__liv.aim(${JSON.stringify(label)})`);
        if (!aimed && reached && await p.eval(wrapC(cond))) { await away(); ok(what); return true; }
        if (!aimed) { fail(`${what}: button "${label}" not visible (have: ${(await ui()).buttons.join(' | ')})`); await away(); return false; }
        const u = await ui(); if (u.hovered === label) reached = true;
        else if (u.hovered && Date.now() - t0 > 600) { fail(`${what}: gaze at "${label}" hits "${u.hovered}" instead`); await away(); return false; }
        if (await p.eval(wrapC(cond))) { await away(); ok(what); return true; }
        await wait(120);
      }
      await away(); fail(`${what}: timed out (reached=${reached}) ${JSON.stringify(await ui())}`); return false;
    }
    const S = 'const u=__liv.ui(); return';
    // intro -> settings -> back to intro
    await gaze('Comfort settings', `${S} u.state==='settings'`, 'intro: open settings');
    await gaze('Close settings', `${S} u.state==='intro' && u.info && !u.settings`, 'intro: close settings');
    await gaze('Start the ride', `${S} u.state==='ride' && !u.info`, 'intro: start ride');
    if (!await p.until(`!__liv.ui().toast`, 8000)) fail('start toast did not close in 8 s'); else ok('start toast closed by itself');
    // every stop: arrive, page a fact, continue
    const n = await p.eval('__liv.stops.length');
    for (let i = 0; i < n; i++) {
      await p.eval(`__liv.jump(${i})`);
      const u = await ui(); if (u.state !== 'stop' || !u.info) { fail(`stop ${i + 1}: panel not shown ${JSON.stringify(u)}`); continue; }
      if (i === 0) await gaze('Next fact', `__liv.ui().state==='stop'`, `stop 1: next fact`, 3000);
      await gaze('Continue ride', `${S} u.state==='ride' && !u.info`, `stop ${i + 1}/${n}: continue`);
    }
    // settings opened from a stop returns to the stop panel
    await p.eval('__liv.jump(1)');
    await gaze('Settings', `${S} u.state==='settings' && !u.info`, 'stop: open settings from HUD');
    await gaze('Close settings', `${S} u.state==='stop' && u.info`, 'stop: close settings back to stop');
    // pause while stopped, then Continue must resume (it used to stay paused)
    await gaze('Pause', `__liv.ui().paused`, 'HUD pause');
    await gaze('Continue ride', `${S} u.state==='ride' && !u.paused`, 'continue un-pauses');
    await gaze('Pause', `__liv.ui().paused`, 'HUD pause again');
    await gaze('Play', `!__liv.ui().paused`, 'HUD play');
    // map open / close
    await gaze('Map', `__liv.ui().map`, 'map open'); await wait(400);
    await gaze('Map', `!__liv.ui().map`, 'map close');
    // natural arrival: ride into the next stop on its own
    await p.eval(`__liv.set('speed', 2)`);
    const nx = await p.eval('__liv.ui().nextStop');
    await p.eval(`__liv.at(__liv.stops[${nx}].u - 0.012)`);
    if (await p.until(`${S} u.state==='stop' && u.currentStop===${nx} && u.info`, 90000, 300)) ok(`rode into stop ${nx + 1} on its own`); else fail(`never arrived at stop ${nx + 1}: ${JSON.stringify(await ui())}`);
    await gaze('Continue ride', `${S} u.state==='ride'`, 'continue after natural arrival');
    // "just ride" mode: the fact toast must close by itself
    await p.eval(`__liv.set('tour', 1)`);
    const nx2 = await p.eval('__liv.ui().nextStop');
    await p.eval(`__liv.at(__liv.stops[${nx2}].u - 0.006)`);
    if (await p.until(`__liv.ui().toast && __liv.ui().state==='ride'`, 60000, 200)) ok('just-ride toast shown');
    else fail('just-ride toast never shown');
    if (await p.until(`!__liv.ui().toast`, 12000)) ok('just-ride toast closed by itself'); else fail('just-ride toast stuck');
    await p.eval(`__liv.set('tour', 0)`);
    // recenter countdown toast closes
    await gaze('Recenter', `__liv.ui().toast`, 'recenter started');
    if (await p.until(`__liv.ui().toastTitle==='Centered'`, 6000)) ok('recentered'); else fail('recenter never finished');
    if (await p.until(`!__liv.ui().toast`, 5000)) ok('recenter toast closed'); else fail('recenter toast stuck');
    // a stop panel you looked away from comes back in front of you
    await p.eval('__liv.jump(0)'); await p.eval('__liv.look(2.2, 0)');
    if (await p.until(`Math.abs(Math.atan2(Math.sin(2.2-__liv.ui().uiYaw), Math.cos(2.2-__liv.ui().uiYaw))) < 0.3`, 8000)) ok('panel follows you after looking away'); else fail('panel stayed behind you');
    await p.eval('__liv.look(0, 0)');
    await gaze('Continue ride', `__liv.ui().state==='ride'`, 'continue after follow');
    // the real-speed lap (body only) can be ended early from the HUD
    if ((await p.eval(`__liv.ui().buttons`)).length && await p.eval(`(() => { __liv.openSettings(); return __liv.ui().buttons.some(l => l.startsWith('60-second')); })()`)) {
      await gaze('60-second real-speed lap (fast!)', `__liv.ui().state==='lap'`, 'lap started');
      await wait(2500);
      await gaze('End lap', `${S} u.state==='stop' && u.info`, 'lap ended early from HUD');
      await gaze('Continue ride', `${S} u.state==='ride'`, 'continue after lap');
    } else {
      await gaze('Close settings', `__liv.ui().state==='ride'`, 'close settings (no lap in this world)');
    }
    const st0 = (await ui()).state; await wait(1500);
    const mon = await p.eval('__mon.v'); mon.forEach(v => fail('monitor: ' + v));
    if (st0 !== 'ride') fail('ride did not end in ride state: ' + st0);
    p.errors.forEach(e => fail('console: ' + e));
    p.logs.filter(l => l.includes('did not match')).forEach(l => fail('guard fired: ' + l));
  } catch (e) { fail('crash: ' + e.message); }
  if (p) p.close(); b.close();
  const fails = log.filter(l => l.startsWith('FAIL'));
  results.push({ world, fails: fails.length, checks: log.length });
  console.log(`\n== ${world}: ${log.length - fails.length}/${log.length} passed`); log.forEach(l => console.log('  ' + l));
}

for (const w of WORLDS) await run(w);
const bad = results.filter(r => r.fails);
console.log('\nSUMMARY ' + results.map(r => `${r.world}:${r.checks - r.fails}/${r.checks}`).join('  ') + (bad.length ? '  -> FAIL' : '  -> PASS'));
process.exit(bad.length ? 1 : 0);

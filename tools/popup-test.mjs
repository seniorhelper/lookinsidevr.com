// Pop-up / stuck-state test (classic and v2 worlds; route-graph worlds also get the fork / choose-your-path checks).
// LIV_CDP_PORT sets the first debug port (default 9870). Every panel must close by itself or via a gaze-dwell button.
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
    if (u.choice !== undefined && u.choice !== (u.state === 'choose')) m.v.push('choice panel vs state: ' + u.state + ' choice=' + u.choice);
    if (u.map && (u.mapLife <= 0 || u.mapLife > 20.5)) m.v.push('map open without a running close timer: ' + u.mapLife);
    m.mv = u.map ? (m.mv || 0) + dt : 0; if (m.mv > 60) { m.v.push('map open for over 60 s'); m.mv = -999; }
  }, 100); })()`;

async function run(world) {
  const b = await launch(+(process.env.LIV_CDP_PORT || 9870) + results.length, { width: +(process.env.LIV_W || 1280), height: +(process.env.LIV_H || 800) });   // LIV_W/LIV_H: smaller = faster on software GL
  const log = [];
  const fail = msg => { log.push('FAIL ' + msg); };
  const ok = msg => log.push('ok   ' + msg);
  let p, lastUi = null;
  try {
    p = await b.open(`${BASE}/play/?${EXTRA ? EXTRA + '&' : ''}w=${world}`);
    if (!await p.until('!!window.__liv && __liv.ui().state === "intro"', 30000)) throw new Error('ride never reached intro');
    await p.eval(MONITOR);
    const ui = async () => (lastUi = await p.eval('__liv.ui()'));
    const away = () => p.eval('__liv.look(0, 1.1)');   // look up at nothing
    // gaze at a button until cond is true (dwell ~1.1 s); checks the button is the one the gaze ray actually hits
    // Gaze at a button and hold still until the dwell selects it exactly once, then look away and check cond.
    // Fails if the button is missing, if the gaze ray keeps hitting a different button, or if cond never holds.
    async function gaze(label, cond, what, ms = 8000) {
      const t0 = Date.now(); const n0 = (await ui()).actN; let wrong = 0, last = null;
      while (Date.now() - t0 < ms) {
        const aimed = await p.eval(`__liv.aim(${JSON.stringify(label)})`);
        const u = await ui();
        if (u.actN > n0) {   // selected: stop looking at it so it cannot repeat
          await away(); const sel = u.activations[u.activations.length - 1].split('@')[0];
          if (sel !== label) { fail(`${what}: gaze at "${label}" selected "${sel}" instead`); return false; }
          if (await p.until(wrapC(cond), 3000, 100)) { ok(what); return true; }
          fail(`${what}: "${label}" selected but expected result never came ${JSON.stringify(await ui())}`); return false;
        }
        if (!aimed) { fail(`${what}: button "${label}" not visible (have: ${u.buttons.join(' | ')})`); await away(); return false; }
        if (u.hovered && u.hovered !== label) { if (++wrong >= 4) { fail(`${what}: gaze at "${label}" keeps hitting "${u.hovered}"`); await away(); return false; } }
        else wrong = 0;
        last = u; await wait(100);
      }
      await away(); fail(`${what}: timed out ${JSON.stringify(last)}`); return false;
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
    // v3: the map can never trap the rider. Own gaze button; closes when a stop panel opens, on Continue, and by itself after 20 s.
    await gaze('Map', `__liv.ui().map`, 'map open again'); await wait(400);
    await gaze('Close map', `!__liv.ui().map`, 'map: closed with its own Close map button');
    await gaze('Map', `__liv.ui().map`, 'map open before a stop');
    await p.eval('__liv.jump(0)');
    if (await p.until(`${S} u.state==='stop' && u.info && !u.map`, 4000)) ok('map closed itself when the stop panel opened'); else fail('map stayed open over the stop panel ' + JSON.stringify(await ui()));
    await gaze('Map', `__liv.ui().map`, 'map can be opened at a stop');
    await wait(800);   // software GL needs a moment to upload the map texture; the hover must be fresh before the next gaze
    await gaze('Continue ride', `${S} u.state==='ride' && !u.map`, 'Continue closes the map');
    await gaze('Map', `__liv.ui().map`, 'map open for the timeout'); await away();
    const life0 = (await ui()).mapLife;
    if (life0 > 15 && life0 <= 20 && await p.until(`!__liv.ui().map`, 120000, 250)) ok(`map closed by itself (timer started at ${life0.toFixed(1)} s)`); else fail('map did not close by itself ' + JSON.stringify(await ui()));
    // v3: the View button switches to "Behind me" and back (fade to dark, switch, fade back)
    await gaze('View', `${S} u.view===1`, 'view: Behind me', 20000);
    await p.until(`__liv.perf().viewPhase===0`, 8000); await wait(1200);
    await gaze('View', `${S} u.view===0`, 'view: My eyes', 20000);
    await p.until(`__liv.perf().viewPhase===0`, 8000);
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
    // route-graph worlds: forks offer a choice of paths (gaze picks one, settings return to it, nobody gets stuck)
    if (await p.eval('!!__liv.route')) {
      const R = () => p.eval('__liv.route()');
      const trunks = (await R()).segs.filter(x => x.junction);
      const toFork = async t => { await p.eval(`__liv.goSeg(${JSON.stringify(t.id)}, ${t.len - 24})`); return p.until(`${S} u.state==='choose' && u.choice`, 30000, 150); };
      await p.eval(`__liv.set('speed', 1)`);
      for (const t of trunks) {
        const mapUp = t === trunks[0]; if (mapUp) await p.eval('__liv.showMap()');
        if (!await toFork(t)) { fail(`fork ${t.junction}: choice panel never opened ${JSON.stringify(await ui())}`); continue; }
        ok(`fork ${t.junction}: choice panel opened`);
        if (mapUp) { if ((await ui()).map) fail('map stayed open over the choice panel'); else ok('map closed itself when the choice panel opened'); }
        const r = await R(); const pick = r.choices.find(c => c.label !== r.def) || r.choices[0];
        if (r.choices.length < 2 || r.choices.length > 4) fail(`fork ${t.junction}: ${r.choices.length} choices`);
        const vb = (await ui()).buttons; if (!r.choices.every(c => vb.includes(c.label))) fail(`fork ${t.junction}: not every choice has a visible button ${JSON.stringify(vb)}`);
        await gaze(pick.label, `${S} u.state==='ride' && !u.choice`, `fork ${t.junction}: pick "${pick.label}" by gaze`);
        if ((await R()).chosen[t.junction] !== pick.seg) fail(`fork ${t.junction}: chosen ${JSON.stringify((await R()).chosen)} not ${pick.seg}`);
        if (await p.until(`__liv.route().seg === ${JSON.stringify(pick.seg)}`, 40000, 150)) ok(`fork ${t.junction}: rode onto ${pick.seg}`); else fail(`fork ${t.junction}: never entered ${pick.seg} ${JSON.stringify(await R())}`);
        if (!await p.until(`!__liv.ui().toast`, 11000)) fail(`fork ${t.junction}: pick toast stuck`);
      }
      // settings opened while choosing come back to the choice
      if (await toFork(trunks[0])) {
        await gaze('Settings', `${S} u.state==='settings' && !u.choice`, 'fork: open settings while choosing');
        await gaze('Close settings', `${S} u.state==='choose' && u.choice`, 'fork: close settings back to the choice');
        await p.eval('__liv.look(0, 1.1)');
        // nobody gets stuck: with no input the default branch is taken within ~10 s
        const rr0 = await R(); const def = rr0.choices.find(c => c.label === rr0.def);
        if (await p.until(`${S} u.state==='ride' && !u.choice`, 14000, 200)) ok('fork: default auto-picked after the countdown'); else fail('fork: stuck waiting for a choice');
        if (def && (await R()).chosen[trunks[0].junction] !== def.seg) fail(`fork: auto-pick took ${JSON.stringify((await R()).chosen)} not ${def.seg}`);
        if (await p.until(`!__liv.ui().toast`, 11000)) ok('fork: auto-pick toast closed by itself'); else fail('fork: auto-pick toast stuck');
      } else fail('fork: could not reopen the choice');
    }
    const st0 = (await ui()).state; await wait(1500);
    const mon = await p.eval('__mon.v'); mon.forEach(v => fail('monitor: ' + v));
    if (st0 !== 'ride') fail('ride did not end in ride state: ' + st0);
    p.errors.forEach(e => fail('console: ' + e));
    p.logs.filter(l => l.includes('did not match')).forEach(l => fail('guard fired: ' + l));
  } catch (e) { fail('crash: ' + e.message); if (p) { try { fail('url now: ' + await p.eval('location.href')); } catch (x) {} } if (lastUi) fail('last ui: ' + JSON.stringify(lastUi)); }
  if (p) p.close(); b.close();
  const fails = log.filter(l => l.startsWith('FAIL'));
  results.push({ world, fails: fails.length, checks: log.length });
  console.log(`\n== ${world}: ${log.length - fails.length}/${log.length} passed`); log.forEach(l => console.log('  ' + l));
}

for (const w of WORLDS) await run(w);
const bad = results.filter(r => r.fails);
console.log('\nSUMMARY ' + results.map(r => `${r.world}:${r.checks - r.fails}/${r.checks}`).join('  ') + (bad.length ? '  -> FAIL' : '  -> PASS'));
process.exit(bad.length ? 1 : 0);

// v3 engine test: Mission mode end to end, Explore mode stays calm, View toggle, ?perf=1, CSP, per-stop draw numbers.
// It injects its own test targets and quiz questions through the __liv QA hook, so nothing temporary lives in any world.
// usage: (server running) node tools/game-test.mjs [baseUrl] [worlds,comma,separated] [shotDir]      LIV_CDP_PORT sets the debug port
import { launch, wait } from './cdp.mjs';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:8771';
const WORLDS = (process.argv[3] || 'ant,body').split(',');
const OUT = process.argv[4] || '';
if (OUT) mkdirSync(OUT, { recursive: true });
const results = [];
const Q = i => JSON.stringify({ q: `Test question ${i + 1}: which word is second?`, choices: ['Alpha', 'Bravo', 'Charlie'], answer: 1, why: 'Bravo comes second. This question only exists in the automated test.' });

async function run(world) {
  const b = await launch(+(process.env.LIV_CDP_PORT || 9870), { width: +(process.env.LIV_W || 1280), height: +(process.env.LIV_H || 800) });
  const log = [], fail = m => log.push('FAIL ' + m), ok = m => log.push('ok   ' + m), note = m => log.push('     ' + m);
  let p;
  try {
    const open = async q => { if (p) p.close(); p = await b.open(`${BASE}/play/?w=${world}${q}`); if (!await p.until('!!window.__liv && __liv.ui().state === "intro"', 60000)) throw new Error('ride never reached intro'); };
    const ui = () => p.eval('__liv.ui()'), gs = () => p.eval('__liv.game.state()');
    const away = () => p.eval('__liv.look(0, 1.1)');
    const shot = async (name, face) => { if (OUT) { await p.eval(`document.getElementById('overlay').hidden = true; ${face ? '__liv.look(__liv.ui().uiYaw, 0.03);' : ''}`); await wait(900); await p.shot(`${OUT}/${world}-${name}.png`); } };
    async function gaze(label, cond, what, ms = 20000) {
      const t0 = Date.now(), n0 = (await ui()).actN;
      while (Date.now() - t0 < ms) {
        const aimed = await p.eval(`__liv.aim(${JSON.stringify(label)})`); const u = await ui();
        if (u.actN > n0) { await away(); if (await p.until(cond, 6000, 100)) { ok(what); return true; } fail(`${what}: selected, but the expected result never came ${JSON.stringify(await ui())}`); return false; }
        if (!aimed) { fail(`${what}: button "${label}" not visible (have: ${u.buttons.join(' | ')})`); return false; }
        await wait(100);
      }
      await away(); fail(`${what}: timed out`); return false;
    }
    async function find(i, what) {
      const t0 = Date.now();
      while (Date.now() - t0 < 20000) { await p.eval(`__liv.game.aim(${i})`); if ((await gs()).targets[i].found) { ok(what); return true; } await wait(100); }
      fail(`${what}: target ${i} never found ${JSON.stringify(await gs())}`); return false;
    }

    /* ---------- Mission mode ---------- */
    await open('&mode=mission&perf=1');
    let u = await ui(); u.mode === 'mission' ? ok('?mode=mission starts in Mission mode') : fail('mode is ' + u.mode);
    // worlds now ship their own missions, questions and targets: set them aside so the counts below are the test's own
    await p.eval(`__liv.game.isolate && __liv.game.isolate(); __liv.game.setQuiz(0, ${Q(0)}); __liv.game.setQuiz(1, ${Q(1)});`);
    await shot('1-intro-mission', true);
    await gaze('Start the ride', `__liv.ui().state === 'ride' && __liv.game.state().started`, 'mission: start the ride');
    await p.eval('__liv.togglePause()');
    const a = await p.eval('__liv.game.addTarget(5, { side: 0.7, up: 0.1 })'), c = await p.eval('__liv.game.addTarget(7, { side: -0.7, up: 0.3 })');
    let g = await gs(); const kinds = g.missions.map(m => m.kind + ':' + m.count).join(',');
    /quiz:2/.test(kinds) && /find:2/.test(kinds) ? ok('auto missions built: ' + g.missions.map(m => m.title).join(' | ')) : fail('auto missions wrong: ' + kinds);
    await wait(1500); g = await gs(); g.rings >= 1 ? ok(`soft rings on nearby targets: ${g.rings}`) : fail('no ring on a nearby unfound target ' + JSON.stringify(g.ringA));
    await p.eval(`__liv.game.aim(${a})`); await shot('2-target-ring');
    await find(a, 'mission: found target 1 by gaze');
    u = await ui(); u.toast && /1 of 2/.test(u.toastTitle) ? ok('find toast with counter: "' + u.toastTitle + '"') : fail('find toast missing: ' + JSON.stringify(u.toastTitle));
    await shot('3-found-toast');
    await find(c, 'mission: found target 2 by gaze');
    g = await gs(); g.score === 70 ? ok('score 70 after two finds + mission bonus') : fail('score ' + g.score);
    g.missions.find(m => m.kind === 'find').done ? ok('find mission complete') : fail('find mission not complete');
    (await ui()).state === 'ride' ? ok('finding never left the ride state') : fail('state changed while finding');
    await p.eval('__liv.togglePause()'); await away();
    // quiz: wrong answer first, the question comes back on the next visit, then right
    await p.eval('__liv.jump(0)');
    await gaze('Continue ride', `__liv.ui().state === 'quiz' && __liv.ui().quiz`, 'stop 1: Continue opens the question');
    await shot('4-quiz', true);
    await gaze('Alpha', `__liv.game.state().quizAnswered`, 'quiz: pick a wrong answer by gaze');
    (await gs()).quizRight === 0 ? ok('wrong answer scores nothing') : fail('wrong answer scored');
    await shot('5-quiz-wrong', true);
    await gaze('Continue ride', `__liv.ui().state === 'ride' && !__liv.ui().quiz`, 'quiz: continue after a wrong answer');
    await p.eval('__liv.jump(0)');
    await gaze('Continue ride', `__liv.ui().state === 'quiz'`, 'stop 1 again: the missed question is asked again');
    await gaze('Bravo', `__liv.game.state().quizRight === 1`, 'quiz: right answer by gaze');
    await shot('6-quiz-right', true);
    // settings opened from a question return to it
    await gaze('Settings', `__liv.ui().state === 'settings' && !__liv.ui().quiz`, 'quiz: open settings');
    await gaze('Close settings', `__liv.ui().state === 'quiz' && __liv.ui().quiz`, 'quiz: settings close back to the question');
    await gaze('Continue ride', `__liv.ui().state === 'ride'`, 'quiz: continue after a right answer');
    await p.eval('__liv.jump(1)');
    await gaze('Continue ride', `__liv.ui().state === 'quiz'`, 'stop 2: question');
    await gaze('Bravo', `__liv.game.state().allDone`, 'quiz: second right answer finishes every mission');
    await gaze('Continue ride', `__liv.ui().state === 'badge' && __liv.ui().badge`, 'badge panel opens after the last mission');
    await shot('7-badge', true);
    g = await gs(); g.saved.badge && g.saved.best === g.score ? ok(`progress saved: best ${g.saved.best}, badge earned`) : fail('progress not saved ' + JSON.stringify(g.saved));
    const ls = await p.eval(`JSON.parse(localStorage.getItem('liv-game')).worlds[${JSON.stringify(world)}]`);
    ls && ls.badge ? ok('localStorage holds the badge') : fail('localStorage: ' + JSON.stringify(ls));
    await gaze('Keep riding', `__liv.ui().state === 'ride' && !__liv.ui().badge`, 'badge: Keep riding');
    // a quiz nobody answers can be skipped by gaze
    await p.eval(`__liv.game.setQuiz(2, ${Q(2)}); __liv.jump(2)`);
    await gaze('Continue ride', `__liv.ui().state === 'quiz'`, 'stop 3: question');
    await gaze('Skip question', `__liv.ui().state === 'ride'`, 'quiz: Skip by gaze');

    /* ---------- View: My eyes / Behind me ---------- */
    await p.eval(`window.__vm = { max: 0, atSwitch: -1, last: __liv.ui().view }; setInterval(() => { const q = __liv.perf(); if (q.fade > __vm.max) __vm.max = q.fade; if (q.view !== __vm.last) { __vm.last = q.view; __vm.atSwitch = q.fade; } }, 16)`);
    await gaze('View', `__liv.ui().view === 1 && __liv.perf().viewPhase === 0`, 'View button: Behind me', 25000);
    const vm = await p.eval('__vm'); vm.max > 0.95 && vm.atSwitch > 0.95 ? ok(`view changed only while dark (fade ${vm.atSwitch.toFixed(2)} at the switch)`) : fail('view switch not hidden by the fade ' + JSON.stringify(vm));
    await p.eval('__liv.look(0, -0.12)'); await wait(1200); await shot('8-behind-me');
    await wait(1200);
    await gaze('View', `__liv.ui().view === 0 && __liv.perf().viewPhase === 0`, 'View button: back to My eyes', 25000);

    /* ---------- ?perf=1 ---------- */
    await wait(1500); const pf = await p.eval('__liv.perf()');
    pf.calls > 0 && pf.tris > 0 && pf.frameMs > 0 ? ok(`perf overlay numbers live: ${pf.calls} calls, ${pf.tris} tris, ${pf.frameMs} ms frame, app ${pf.appMs} ms (software GL), foveation ${pf.foveation}`) : fail('perf numbers empty ' + JSON.stringify(pf));
    await p.eval('__liv.look(-0.25, 0.12)'); await shot('9-perf');
    // draw numbers at every stop (the budget is 120 calls / 400k triangles)
    const n = await p.eval('__liv.stops.length'); const rows = [];
    for (let i = 0; i < n; i++) { await p.eval(`__liv.jump(${i}); __liv.look(0, 0)`); await wait(1600); const r = await p.eval('__liv.info()'); rows.push(`${i + 1}:${r.calls}c/${Math.round(r.triangles / 1000)}k`); }
    note('per stop (calls/triangles, UI included): ' + rows.join('  '));
    let csp = await p.eval('window.__csp'); csp.length ? fail('CSP violations: ' + csp.join('; ')) : ok('zero CSP violations (mission run)');
    p.errors.forEach(e => fail('console: ' + e)); p.errors.length = 0;

    /* ---------- Explore mode stays calm ---------- */
    await open('');
    u = await ui(); u.mode === 'explore' ? ok('default mode is Explore') : fail('default mode ' + u.mode);
    await gaze('Start the ride', `__liv.ui().state === 'ride'`, 'explore: start the ride');
    await p.eval('__liv.togglePause()'); await p.until('!__liv.ui().toast', 9000);
    const e = await p.eval('__liv.game.addTarget(5, { side: 0.7 })'); await wait(1200);
    (await gs()).rings === 0 ? ok('explore: no rings') : fail('explore shows rings');
    const t0 = Date.now(); let seen = false;
    while (Date.now() - t0 < 15000 && !seen) { await p.eval(`__liv.game.aim(${e})`); const x = await ui(); seen = x.toast && x.toastTitle === 'Test target'; await wait(100); }
    seen ? ok('explore: looking at a target shows its fact toast') : fail('explore: no fact toast');
    await shot('10-explore-fact');
    g = await gs(); u = await ui();
    g.score === 0 && !g.targets[e].found && u.state === 'ride' ? ok('explore: no score, nothing marked, ride state unchanged') : fail('explore changed state ' + JSON.stringify({ score: g.score, state: u.state }));
    await away(); await p.until('!__liv.ui().toast', 11000) ? ok('explore: fact toast closed by itself') : fail('fact toast stuck');
    csp = await p.eval('window.__csp'); csp.length ? fail('CSP violations: ' + csp.join('; ')) : ok('zero CSP violations (explore run)');
    p.errors.forEach(x => fail('console: ' + x));
  } catch (e) { fail('crash: ' + e.message); }
  if (p) p.close(); b.close();
  const fails = log.filter(l => l.startsWith('FAIL')), checks = log.filter(l => !l.startsWith('  ')).length;
  results.push({ world, fails: fails.length, checks });
  console.log(`\n== ${world}: ${checks - fails.length}/${checks} passed`); log.forEach(l => console.log('  ' + l));
}

for (const w of WORLDS) await run(w);
const bad = results.filter(r => r.fails);
console.log('\nSUMMARY ' + results.map(r => `${r.world}:${r.checks - r.fails}/${r.checks}`).join('  ') + (bad.length ? '  -> FAIL' : '  -> PASS'));
process.exit(bad.length ? 1 : 0);

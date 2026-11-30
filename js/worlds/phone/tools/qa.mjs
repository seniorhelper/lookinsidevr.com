// Phone world QA: waits for the shared Chrome lock, serves the worktree, screenshots every stop and a few in-between
// points, records __liv.info() (calls, triangles) and console errors, then cleans up (Chrome, server, lock).
// usage: node js/worlds/phone/tools/qa.mjs <outDir> [width height] [extraQuery] [rootDir]
//   env PHONE_SHOTS="stops,u:0.12,u:0.3"   (default: every stop + set transitions)
import { spawn } from 'node:child_process';
import { openSync, closeSync, writeSync, unlinkSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.argv[6] || join(HERE, '..', '..', '..', '..'));
const { launch, wait } = await import('file:///' + join(resolve(HERE, '..', '..', '..', '..'), 'tools', 'cdp.mjs').replace(/\\/g, '/'));
const OUT = process.argv[2] || 'shots'; mkdirSync(OUT, { recursive: true });
const W = +(process.argv[3] || 800), H = +(process.argv[4] || 500), EXTRA = process.argv[5] || '';
const LOCKS = ['C:/Users/zachw/Sites/lookinsidevr-wt/CHROME-LOCK', 'C:/Users/zachw/Sites/lookinsidevr-wt/CHROME-LOCK-2'];
const ME = process.env.PHONE_LOCK_NAME || 'phone2', PORT = +(process.env.PHONE_PORT || 8781), CDP = +(process.env.PHONE_CDP || 9801); let LOCK = null;

async function getLock() {
  const t0 = Date.now();
  for (;;) {
    for (const L of LOCKS) { try { const fd = openSync(L, 'wx'); writeSync(fd, ME); closeSync(fd); LOCK = L; return; } catch (e) {} }
    if (Date.now() - t0 > 20 * 60 * 1000) throw new Error('Chrome lock busy for 20 min');
    await wait(60000);
  }
}
await getLock();
let server = null, b = null, p_ = null; const log = [];
const done = () => { try { b && b.close(); } catch (e) {} try { server && server.kill(); } catch (e) {} try { if (LOCK && existsSync(LOCK) && readFileSync(LOCK, 'utf8').trim() === ME) unlinkSync(LOCK); } catch (e) {} };   // only ever remove our own lock
process.on('exit', done); process.on('SIGINT', () => { done(); process.exit(1); });
try {
  server = spawn('python', ['-m', 'http.server', String(PORT), '--directory', ROOT], { stdio: 'ignore' });
  await wait(1200);
  b = await launch(CDP, { width: W, height: H });
  const p = p_ = await b.open(`http://localhost:${PORT}/play/?w=phone${EXTRA ? '&' + EXTRA : ''}`);
  const t0 = Date.now();
  if (!await p.until('!!(window.__liv && window.__phone && __liv.ui().state === "intro")', 120000, 500)) throw new Error('never reached intro');
  log.push('load ms ' + (Date.now() - t0) + ' phone ' + JSON.stringify(await p.eval('__phone.info')));
  await p.eval(`(function(){ const o = document.getElementById('play-screen'); if (o) o.click(); return 1; })()`); await wait(1500);
  await p.eval(`(function(){ __liv.hideUI(); const o = document.getElementById('overlay'); if (o) o.hidden = true; __liv.set('speed', 0); return 1; })()`);
  const want = (process.env.PHONE_SHOTS || 'stops,u:0.02,u:0.075,u:0.135,u:0.36,u:0.475,u:0.6,u:0.7,u:0.94').split(',');
  const nStops = await p.eval('__liv.stops.length');
  const jobs = []; for (const w of want) { if (w === 'stops') for (let i = 0; i < nStops; i++) jobs.push({ stop: i }); else if (w.startsWith('u:')) { const [, u, y, pt] = w.split(':'); jobs.push({ u: +u, look: y !== undefined ? [+y, +(pt || 0)] : null }); } }
  const step = (pr, ms = 120000) => Promise.race([pr, wait(ms).then(() => { throw new Error('step timed out (Chrome stuck?)'); })]);
  for (const j of jobs) {
    if (j.stop !== undefined) await p.eval(`(function(){ __liv.jump(${j.stop}); __liv.hideUI(); return 1; })()`);
    else await p.eval(`(function(){ __liv.at(${j.u}); __liv.hideUI(); return 1; })()`);
    await wait(+(process.env.PHONE_WAIT || 6000));
    if (j.look) { await p.eval(`__liv.look(${j.look[0]}, ${j.look[1]})`); await wait(2500); }
    const name = j.stop !== undefined ? `stop${j.stop}` : `u${String(j.u).replace('.', '_')}` + (j.look ? '_look' : '');
    await step(p.shot(join(OUT, name + '.png')));
    log.push(name + ' ' + JSON.stringify(await p.eval('__liv.info()')) + ' fps ' + Math.round(await p.eval('__liv.fps')));
  }
  if (process.env.PHONE_EVAL) log.push('eval ' + JSON.stringify(await p.eval(process.env.PHONE_EVAL)));
  log.push('errors: ' + (p.errors.length ? p.errors.join('\n') : 'none'));
  log.push('logs: ' + p.logs.filter(l => !/verbose/.test(l)).slice(0, 30).join('\n'));
} catch (e) { log.push('FAIL ' + (e && e.stack || e)); try { log.push('errors: ' + p_.errors.join(' | ')); log.push('logs: ' + p_.logs.slice(-30).join(' | ')); } catch (e2) {} }
finally { done(); writeFileSync(join(OUT, 'qa-log.txt'), log.join('\n')); console.log(log.join('\n')); process.exit(0); }

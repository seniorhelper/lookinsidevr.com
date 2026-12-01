// Heading test: while riding, the view must point along the path (not at a wall).
// Rides each world at Quick speed for a while and records the worst angle between the rider's facing and the path tangent.
// usage: (server running) node tools/heading-test.mjs [baseUrl] [worlds,comma,separated] [seconds]
import { launch, wait } from './cdp.mjs';

const BASE = process.argv[2] || 'http://localhost:8765';
const WORLDS = (process.argv[3] || 'body,ant,volcano,phone,tree').split(',');
const SECS = +(process.argv[4] || 150);
let port = +(process.env.LIV_CDP_PORT || 9890);

for (const w of WORLDS) {
  const b = await launch(port++, { width: 480, height: 300 });
  try {
    const p = await b.open(`${BASE}/play/?w=${w}`);
    if (!await p.until('!!window.__liv && __liv.ui().state === "intro"', 40000)) throw new Error('never reached intro');
    for (let i = 0; i < 80 && (await p.eval('__liv.ui().state')) !== 'ride'; i++) { await p.eval('__liv.aim("Start the ride")'); await wait(150); }
    await p.eval('__liv.look(0, 1.1)');
    await p.eval('__liv.set("speed", 2)');
    const t0 = Date.now(); let worst = 0, at = '', n = 0; const hist = { lt15: 0, lt30: 0, lt60: 0, ge60: 0 };
    while (Date.now() - t0 < SECS * 1000) {
      const r = await p.eval('(() => { const u = __liv.ui(); return { st: u.state, h: __liv.heading(), seg: u.seg, u: (u.seg && __liv.route) ? Math.round(__liv.route().s) : __liv.ru(), sp: __liv.ui().state }; })()');
      if (r.st === 'stop') { await p.eval('__liv.aim("Continue ride")'); await wait(100); continue; }
      if (r.st === 'choose' || r.st === 'quiz') { await wait(300); continue; }
      if (r.st !== 'ride') { await wait(200); continue; }
      n++; const a = Math.abs(r.h);
      hist[a < 15 ? 'lt15' : a < 30 ? 'lt30' : a < 60 ? 'lt60' : 'ge60']++;
      if (a > 45) console.log(`  ${w} ${a} deg at ${r.seg || ""} ${r.u}`);
      if (a > worst) { worst = a; at = r.seg ? `${r.seg} u=${r.u}` : `u=${r.u}`; }
      await wait(250);
    }
    console.log(`${w}: worst ${worst} deg at ${at}; samples ${n}; ${JSON.stringify(hist)}`);
  } catch (e) { console.log(`${w}: ERROR ${e.message}`); }
  b.close();
}
process.exit(0);

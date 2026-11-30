// Headless QA for the volcano (v3): node js/worlds/volcano/tools/v3shot.mjs <outDir> <tag> [shots] [W] [H]
// shots: comma list of  <stop index | u0.123>@<yaw>_<pitch>. Uses tools/cdp.mjs (always --mute-audio), port LIV_CDP_PORT (9797).
// Prints console errors and __liv.info() calls/triangles for every shot. Needs the server on :8777.
import { launch, wait } from '../../../../tools/cdp.mjs';
const [out, tag = 'x', list = '0,1,2,3,4,5,6', W = '960', H = '540'] = process.argv.slice(2);
const b = await launch(+(process.env.LIV_CDP_PORT || 9797), { width: +W, height: +H });
try {
  const p = await b.open('http://localhost:' + (process.env.PORT || 8779) + '/play/?w=volcano' + (process.env.Q || ''));
  if (!await p.until('!!window.__liv && !!window.__volcano', 90000, 500)) throw new Error('world never built');
  await p.eval("document.getElementById('play-screen') && document.getElementById('play-screen').click()"); await wait(2500);
  for (const w of list.split(',')) {
    const [pos, look] = w.split('@'); const [yaw, pitch] = (look || '0_0').split('_');
    await p.eval((pos.startsWith('u') ? `__liv.at(${pos.slice(1)});` : `__liv.jump(${pos});`) + `__liv.hideUI(); __liv.look(${yaw || 0}, ${pitch || 0}); ${process.env.X || ''}`);
    await wait(+(process.env.WAIT || 3500));
    const info = await p.eval('JSON.stringify({ calls: __liv.info().calls, tris: __liv.info().triangles, u: +__liv.u.toFixed(3) })');
    const f = `${out}/${tag}-${w.replace(/[@.]/g, '_')}.png`; await p.shot(f); console.log(f, info);
  }
  console.log('ERRORS:', JSON.stringify(p.errors)); console.log('LOGS:', JSON.stringify(p.logs.slice(0, 12)));
} finally { b.close(); }

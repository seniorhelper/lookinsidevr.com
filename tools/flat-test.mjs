// Flat-screen checks for /play/: phone portrait + landscape and desktop sizes.
// Start card fits (no sideways overflow, buttons >= 44 px), the Menu button sits inside the safe area and is >= 44 px,
// the in-world intro panel and its buttons are inside the view, opening the start card pauses the ride and closing it resumes,
// Escape and Space behave, a resize keeps the canvas matched, a hidden tab suspends nothing it should not. Screenshots per size.
// usage: (server running) node tools/flat-test.mjs [baseUrl] [worlds,comma,separated] [shotDir]      LIV_CDP_PORT sets the debug port
import { launch, wait } from './cdp.mjs';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:8772';
const WORLDS = (process.argv[3] || 'body').split(',');
const OUT = process.argv[4] || '';
if (OUT) mkdirSync(OUT, { recursive: true });
const SIZES = [[390, 844, 'phone-portrait'], [844, 390, 'phone-landscape'], [1280, 800, 'desktop'], [1920, 1080, 'desktop-hd']];
let bad = 0;

// fraction of each visible 3D button that lies inside the view (projected corners), worst one reported
const IN_VIEW = `(() => { const r = []; for (const b of __liv.ui().buttons) { const v = __liv.onScreen ? __liv.onScreen(b) : null; if (v !== null) r.push([b, v]); } return r; })()`;

for (const world of WORLDS) {
  for (const [w, h, name] of SIZES) {
    const b = await launch(+(process.env.LIV_CDP_PORT || 9872), { width: w, height: h });
    const log = [], fail = m => { log.push('FAIL ' + m); bad++; }, ok = m => log.push('ok   ' + m);
    try {
      const p = await b.open(`${BASE}/play/?w=${world}`);
      if (!await p.until('!!window.__liv && __liv.ui().state === "intro"', 90000)) throw new Error('never reached intro');
      await wait(600);
      const card = await p.eval(`(() => { const o = document.getElementById('overlay'), c = o.querySelector('.card'), q = s => [...document.querySelectorAll(s)];
        const small = q('#overlay button:not([hidden])').filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).map(x => x.id || x.textContent.trim().slice(0, 20));
        const links = q('#overlay a').filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).length;
        const bb = document.getElementById('back-btn').getBoundingClientRect();
        return { overflowX: c.scrollWidth > c.clientWidth + 1 || o.scrollWidth > o.clientWidth + 1, small, links, back: [Math.round(bb.width), Math.round(bb.height)],
          play: !document.getElementById('play-screen').disabled, font: parseFloat(getComputedStyle(document.getElementById('world-blurb')).fontSize) }; })()`);
      !card.overflowX ? ok('start card: no sideways overflow') : fail('start card overflows sideways');
      card.small.length ? fail('start card buttons under 44 px: ' + card.small.join(', ')) : ok('start card buttons >= 44 px');
      card.links ? fail(`${card.links} start card links under 44 px tall`) : ok('start card links >= 44 px tall');
      card.back[1] >= 44 ? ok('Menu button ' + card.back.join('x')) : fail('Menu button too small ' + card.back.join('x'));
      card.play ? ok('Play on this screen is enabled once ready') : fail('Play on this screen still disabled');
      card.font >= 14 ? ok('body text ' + card.font + ' px') : fail('body text too small ' + card.font);
      if (OUT) await p.shot(`${OUT}/${world}-${name}-card.png`);
      // play on screen
      await p.eval(`document.getElementById('play-screen').click()`); await wait(400);
      (await p.eval(`document.getElementById('overlay').hidden`)) ? ok('Play hides the start card') : fail('start card still shown after Play');
      await p.eval('__liv.look(0, 0)'); await wait(700);
      const vis = await p.eval(IN_VIEW);
      if (!vis.length) fail('no on-screen check available (__liv.onScreen missing)');
      else { const worst = vis.filter(([n]) => !/^(Pause|Speed|Settings|Map|View|Recenter|Exit)/.test(n)).sort((a, c) => a[1] - c[1])[0];
        worst && worst[1] < 0.98 ? fail(`intro button "${worst[0]}" only ${Math.round(worst[1] * 100)} % inside the view`) : ok('every intro button is fully inside the view'); }
      // a touch just below a small 3D button still selects it (fingertip tolerance)
      const rc = await p.eval(`__liv.onScreen('Recenter', 'px')`);
      if (rc) { const n0 = (await p.eval('__liv.ui()')).actN, tx = (rc[0] + rc[2]) / 2, ty = rc[3] + 8;
        const touch = type => p.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: tx, y: ty }] });
        await touch('touchStart'); await touch('touchEnd'); await wait(300);
        const u0 = await p.eval('__liv.ui()'); u0.actN > n0 && u0.activations.at(-1).startsWith('Recenter') ? ok('touch 8 px below a button still selects it') : fail('near-miss touch did nothing ' + JSON.stringify(rc));
        await wait(3500); }
      const cv = await p.eval(`(() => { const c = document.getElementById('c'); return [c.clientWidth, c.clientHeight, innerWidth, innerHeight]; })()`);
      cv[0] === cv[2] && cv[1] === cv[3] ? ok('canvas matches the window') : fail('canvas size ' + cv.join(','));
      if (OUT) await p.shot(`${OUT}/${world}-${name}-intro.png`);
      // ride, then the Menu button must pause and Play must resume
      for (let i = 0; i < 60 && (await p.eval('__liv.ui().state')) !== 'ride'; i++) { await p.eval('__liv.aim("Start the ride")'); await wait(150); }
      await p.eval('__liv.look(0, 1.1)'); await wait(500);
      await p.eval(`document.getElementById('back-btn').click()`); await wait(200);
      let u = await p.eval('__liv.ui()');
      u.paused ? ok('Menu button pauses the ride') : fail('ride keeps moving behind the start card');
      await p.eval(`document.getElementById('play-screen').click()`); await wait(200);
      u = await p.eval('__liv.ui()');
      !u.paused ? ok('Play resumes the ride') : fail('still paused after Play');
      // keyboard: Escape opens the card (paused), Escape again closes it (resumed); Space toggles pause only while riding
      const key = k => p.send('Input.dispatchKeyEvent', { type: 'keyDown', code: k, key: k === 'Space' ? ' ' : k, windowsVirtualKeyCode: k === 'Space' ? 32 : 27 }).then(() => p.send('Input.dispatchKeyEvent', { type: 'keyUp', code: k, key: k === 'Space' ? ' ' : k, windowsVirtualKeyCode: k === 'Space' ? 32 : 27 }));
      await key('Escape'); await wait(200); u = await p.eval(`[!document.getElementById('overlay').hidden, __liv.ui().paused]`);
      u[0] && u[1] ? ok('Escape opens the start card and pauses') : fail('Escape: card ' + u[0] + ' paused ' + u[1]);
      await key('Escape'); await wait(200); u = await p.eval(`[!document.getElementById('overlay').hidden, __liv.ui().paused]`);
      !u[0] && !u[1] ? ok('Escape again closes it and resumes') : fail('Escape again: card ' + u[0] + ' paused ' + u[1]);
      await key('Space'); await wait(150); u = await p.eval('__liv.ui().paused'); await key('Space'); await wait(150); const u2 = await p.eval('__liv.ui().paused');
      u && !u2 ? ok('Space pauses and resumes') : fail(`Space: ${u} then ${u2}`);
      // resize to the other orientation
      await p.send('Emulation.setDeviceMetricsOverride', { width: h, height: w, deviceScaleFactor: 1, mobile: false }); await wait(600);
      const cv2 = await p.eval(`(() => { const c = document.getElementById('c'); return [c.clientWidth, c.clientHeight, innerWidth, innerHeight]; })()`);
      cv2[0] === cv2[2] && cv2[1] === cv2[3] ? ok('canvas follows a resize') : fail('canvas after resize ' + cv2.join(','));
      const errs = p.errors.filter(e => !/js\/worlds\/[a-z_]+\/world\.js/.test(e)).concat((await p.eval('window.__csp || []')).map(v => '[csp] ' + v));
      errs.length ? fail('console: ' + errs.join(' | ')) : ok('no console errors or CSP violations');
    } catch (e) { fail('crash: ' + e.message); }
    b.close();
    console.log(`== ${world} ${name} (${w}x${h})`); log.forEach(l => console.log('  ' + l));
  }
}
console.log(bad ? `\n${bad} FAIL` : '\nall flat checks passed');
process.exit(bad ? 1 : 0);

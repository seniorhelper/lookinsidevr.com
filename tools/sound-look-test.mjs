// World sounds (ctx.sfx) and the ocean's Realistic / Cartoon switch.   node tools/sound-look-test.mjs <base>     LIV_CDP_PORT: debug port
// Chrome runs muted; the audio graph is real. The looped file is a generated tone handed to fetch() by the test, nothing is added to the site.
import { launch, wait } from './cdp.mjs';
const BASE = process.argv[2] || 'http://localhost:8784', b = await launch(+(process.env.LIV_CDP_PORT || 9884), { width: 640, height: 400 });
let bad = 0, n = 0; const ok = (c, name, x = '') => { n++; if (!c) bad++; console.log(`${c ? '  ok  ' : '  FAIL'} ${name}${x !== '' ? '  [' + x + ']' : ''}`); };
const fake = `(() => { const f = window.fetch; window.fetch = (u, ...a) => { if (!String(u).includes('__tone.wav')) return f(u, ...a); const sr = 24000, N = sr * 2, d = new DataView(new ArrayBuffer(44 + N * 2)), w = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + N * 2, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, sr, true); d.setUint32(28, sr * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, N * 2, true);
  for (let i = 0; i < N; i++) d.setInt16(44 + i * 2, Math.sin(i / sr * 2765) * 8000, true); return Promise.resolve(new Response(d.buffer)); }; })();`;
const ready = p => p.until('window.__liv && !document.getElementById("play-screen").disabled', 100000, 300);
const p = await b.open(BASE + '/play/?w=ocean&noadapt=1', { audio: true, scripts: [fake] }); ok(await ready(p), 'ocean loads');
ok(!(await p.eval('__liv.qa.sfx.api.ready')) && (await p.eval('__liv.qa.sfx.api.tone({ freq: 500 })')) === false, 'silent, and safe to call, before the rider presses anything');
await p.eval('window.__lp = __liv.qa.sfx.api.loop("/__tone.wav", { vol: 0.2, fadeIn: 0.6 }); 1'); await wait(300); ok(!(await p.eval('__lp.playing')), 'a loop asked for early waits');
await p.eval('document.getElementById("play-screen").click(); 1', true); ok(await p.until('__lp.playing', 8000), 'the loop starts with the ride'); await wait(1200);
const g = await p.eval('__liv.qa.sfx.state().loops[0].gain'); ok(g > 0.19 && g < 0.21, 'it fades in to its volume', g);
const v2 = await p.eval('(() => { const s = __liv.qa.sfx; return [s.api.tone({ freq: 700, points: [[0.12, 1500], [0.3, 2600]], dur: 0.4, vol: 0.06, harmonics: [1, 0.3], vibrato: [28, 25] }), s.api.noise({ freq: 900, dur: 0.3, vol: 0.05 }), s.state().voices].join(); })()'); ok(v2 === 'true,true,2', 'tone and noise play, two voices running', v2);
ok(await p.until('__liv.qa.sfx.state().voices === 0', 6000), 'and both end');
ok((await p.eval('__liv.qa.sfx.api.tone({ freq: 500, at: { x: 9999, y: 0, z: 0 }, range: 20 })')) === false, 'far away sounds are skipped');
await p.eval('__liv.qa.sfx.api.loop("https://example.com/x.mp3"); 1'); await wait(200); ok(p.logs.some(l => /other sites are not allowed/.test(l)), 'files from another site are refused');
await p.eval('__liv.openSettings(); __liv.look(0, 0); 1'); ok(await p.eval('__liv.ui().buttons.includes("Realistic") && __liv.ui().buttons.includes("Cartoon")'), 'settings has the look row');
await p.eval('__liv.qa.press("sound", 0); 1'); ok(await p.until('__liv.qa.audio().master < 0.01', 6000), 'Sound: Off mutes everything'); await p.eval('__liv.qa.press("sound", 1); 1'); ok(await p.until('__liv.qa.audio().master > 0.5', 6000), 'Sound: On brings it back');
await p.eval('__lp.stop(0.2); 1'); await wait(100); ok(!(await p.eval('__lp.playing')), 'a loop stops when told');
// the switch on the start card
const card = await p.eval('JSON.stringify({ shown: !document.getElementById("look").hidden, on: document.querySelector("#look .on")?.textContent.trim(), links: [...document.querySelectorAll(".worlds a")].filter(a => /ocean|reef/i.test(a.href)).map(a => a.getAttribute("href")) })'); ok(/"shown":true,"on":"Cartoon","links":\["\/play\/\?w=reef"\]/.test(card), 'start card: Cartoon is on, the ocean is listed once and goes to the realistic look', card);
// in the ride: one press only explains, the second goes
await p.eval('__liv.qa.press("look", 0); 1'); ok(await p.eval('__liv.ui().toastTitle.includes("Realistic look")') && /w=ocean/.test(await p.eval('location.href')), 'first press explains and stays'); await p.eval('__liv.qa.press("look", 0); 1'); await wait(400); ok(/w=ocean/.test(await p.eval('location.href')), 'resting on it does nothing more');
await p.eval('__liv.qa.leaveButton(); __liv.qa.press("look", 0); 1'); await wait(1500); ok(/w=reef/.test(await p.eval('location.href')) && await p.eval('localStorage.getItem("liv-ocean-look")') === 'reef', 'a second look switches and is remembered'); p.close();
const c = await b.open(BASE + '/play/?w=reef'); await wait(2500); ok(await c.eval('!document.getElementById("look").hidden && document.querySelector("#look .on").textContent.trim() === "Realistic"'), 'reef card shows Realistic on'); await c.eval('document.querySelector("#look [data-w=ocean]").click(); 1'); await wait(1500);
ok(/w=ocean/.test(await c.eval('location.href')), 'its Cartoon button goes to the other look'); c.close();
const d = await b.open(BASE + '/play/?w=guineapig'); await ready(d); ok(await d.eval('document.getElementById("look").hidden && document.querySelector("a[data-look]").getAttribute("href") === "/play/?w=ocean" && document.querySelector("#next-ride a").getAttribute("href") === "/play/?w=ocean"'), 'other worlds: no switch, menu and next ride go to the remembered look'); ok(!d.errors.length, 'no console errors', d.errors.join(' | ')); d.close();
console.log(`${bad ? 'FAIL' : 'PASS'} ${n - bad}/${n}`); b.close(); process.exit(bad ? 1 : 0);

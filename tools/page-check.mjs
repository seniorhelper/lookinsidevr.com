// Loads site pages headless, reports console errors, and saves screenshots.
// usage: node tools/page-check.mjs [baseUrl] [outDir] [path1 path2 ...]     LIV_CDP_PORT sets the debug port (default 9890)
import { launch, wait } from './cdp.mjs';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:8770';
const OUT = process.argv[3] || 'tools/shots';
const DEFAULT = ['/', '/human-body/', '/inside-a-tree/', '/inside-a-volcano/', '/inside-a-smartphone/', '/inside-an-ant-colony/', '/schools/',
  '/play/?w=body', '/play/?w=tree', '/play/?w=volcano', '/play/?w=phone', '/play/?w=ant'];
const paths = process.argv.length > 4 ? process.argv.slice(4) : DEFAULT;
mkdirSync(OUT, { recursive: true });
const b = await launch(+(process.env.LIV_CDP_PORT || 9890), { width: 1280, height: 900 });
let bad = 0;
for (const path of paths) {
  const p = await b.open(BASE + path);
  const isPlay = path.startsWith('/play');
  if (isPlay) await p.until('!!window.__liv || document.getElementById("world-name").textContent !== "Loading…"', 30000);
  await wait(isPlay ? 2500 : 800);
  const title = await p.eval('document.title');
  const extra = isPlay ? await p.eval('window.__liv ? __liv.ui().state + " | " + JSON.stringify(__liv.info()) : document.getElementById("world-name").textContent') : '';
  const name = path.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
  await p.shot(`${OUT}/${name}.png`);
  // real errors only: a missing optional v2 module (404 on js/worlds/<id>/world.js) is expected before merge and is reported separately
  const csp = isPlay ? await p.eval('window.__csp || []') : [];   // Content-Security-Policy violations count as errors
  csp.forEach(v => p.errors.push('[csp] ' + v));
  const errs = p.errors.filter(e => !/js\/worlds\/[a-z_]+\/world\.js/.test(e));
  const missing = p.errors.length - errs.length;
  if (errs.length) bad++;
  console.log(`${errs.length ? 'FAIL' : 'ok  '} ${path}  "${title}" ${extra}${missing ? '  (v2 module not present: ' + missing + ' 404)' : ''}`);
  errs.forEach(e => console.log('      ' + e));
  p.close();
}
b.close();
console.log(bad ? `\n${bad} page(s) with console errors` : '\nzero console errors');
process.exit(bad ? 1 : 0);

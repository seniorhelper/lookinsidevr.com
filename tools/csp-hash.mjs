// Checks (or with --write, refreshes) the sha256 of the inline import map in play/index.html against its Content-Security-Policy.
// The hash must match the text between the <script type="importmap"> tags byte for byte, or the browser blocks module loading.
// usage: node tools/csp-hash.mjs [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file = new URL('../play/index.html', import.meta.url);
let html = readFileSync(file, 'utf8');
const m = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
if (!m) { console.error('no inline import map found'); process.exit(1); }
const hash = 'sha256-' + createHash('sha256').update(m[1], 'utf8').digest('base64');
const csp = html.match(/script-src 'self' '(sha256-[^']*)'/);
if (!csp) { console.error('no script-src hash found in the CSP meta tag'); process.exit(1); }
if (csp[1] === hash) { console.log('ok   ' + hash); process.exit(0); }
if (process.argv.includes('--write')) { html = html.replace(csp[0], `script-src 'self' '${hash}'`); writeFileSync(file, html); console.log('updated to ' + hash); process.exit(0); }
console.error(`MISMATCH  page has ${csp[1]}  import map is ${hash}`); process.exit(1);

// Same lock file and protocol as tools/with-lock.mjs (create with 'wx', always remove), but polls every 3 s so a short
// gap between another helper's runs is not missed. usage: node lock-run.mjs <name> <cmd> [args...]
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, unlinkSync } from 'node:fs';
const LOCK = process.env.LIV_LOCK || new URL('../../../../../CHROME-LOCK', import.meta.url).pathname;   // same file as tools/with-lock.mjs
const [name, cmd, ...args] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let got = false; const t0 = Date.now();
while (!got && Date.now() - t0 < 40 * 60000) { try { writeFileSync(LOCK, name, { flag: 'wx' }); got = true; } catch (e) { await sleep(3000); } }
if (!got) { console.error('no lock after 40 min'); process.exit(3); }
console.error('lock acquired after', Math.round((Date.now() - t0) / 1000), 's');
let code = 1;
try { code = spawnSync(cmd, args, { stdio: 'inherit', shell: false }).status ?? 1; }
finally { try { if (readFileSync(LOCK, 'utf8').trim() === name) unlinkSync(LOCK); } catch (e) {} }
process.exit(code);

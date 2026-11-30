// Runs one command while holding the shared headless-Chrome lock (only one test Chrome at a time on this PC).
// Waits for the lock (retry every 60 s, gives up after 20 min), always removes it afterwards, even if the command fails.
// usage: node tools/with-lock.mjs <helper-name> <command> [args...]      e.g.  node tools/with-lock.mjs engine node tools/popup-test.mjs http://localhost:8771 ant ""
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LOCK = process.env.LIV_LOCK || fileURLToPath(new URL('../../CHROME-LOCK', import.meta.url));
const [name, cmd, ...args] = process.argv.slice(2);
if (!name || !cmd) { console.error('usage: node tools/with-lock.mjs <helper-name> <command> [args...]'); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let got = false;
for (let i = 0; i <= 20 && !got; i++) {
  try { writeFileSync(LOCK, name, { flag: 'wx' }); got = true; }
  catch (e) { let who = '?'; try { who = readFileSync(LOCK, 'utf8').trim(); } catch (x) {} if (i === 20) break; console.error(`lock held by "${who}", waiting 60 s (${i + 1}/20)`); await sleep(60000); }
}
if (!got) { console.error('could not get the Chrome lock in 20 minutes'); process.exit(3); }
let code = 1;
try { code = spawnSync(cmd, args, { stdio: 'inherit', shell: false }).status ?? 1; }
finally { try { if (readFileSync(LOCK, 'utf8').trim() === name) unlinkSync(LOCK); } catch (e) {} }
process.exit(code);

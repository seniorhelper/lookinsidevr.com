// Local QA wrapper: takes one of the two shared Chrome lock slots, serves this worktree on 8778, runs one node script, then cleans up.
// usage: node tools-body/withlock.mjs <script.mjs> [args...]     (env LIV_BASE / LIV_CDP_PORT are set for the child)
import { spawn } from 'node:child_process';
import { writeFileSync, unlinkSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOCKS = [resolve(root, '..', 'CHROME-LOCK'), resolve(root, '..', 'CHROME-LOCK-2')], NAME = 'body2';
let LOCK = LOCKS[0];
const wait = ms => new Promise(r => setTimeout(r, ms));
let got = false;
for (let i = 0; i < 21 && !got; i++) {
  for (const l of LOCKS) { try { writeFileSync(l, NAME, { flag: 'wx' }); got = true; LOCK = l; break; } catch (e) { /* held: try the next slot */ } }
  if (!got) { console.log('both locks held by', LOCKS.map(l => existsSync(l) ? readFileSync(l, 'utf8').trim() : '?').join(' + '), '- waiting 60 s'); await wait(60000); }
}
if (!got) { console.log('LOCK TIMEOUT after 20 min'); process.exit(3); }
let srv = null, code = 1;
const done = () => { try { srv && srv.kill(); } catch (e) {} try { if (readFileSync(LOCK, 'utf8').trim() === NAME) unlinkSync(LOCK); } catch (e) {} };
process.on('SIGINT', () => { done(); process.exit(2); });
try {
  srv = spawn('python', ['-m', 'http.server', '8778', '--directory', root], { stdio: 'ignore' });
  await wait(1200);
  const [script, ...args] = process.argv.slice(2);
  code = await new Promise(r => { const c = spawn(process.execPath, [script, ...args], { cwd: root, stdio: 'inherit', env: { ...process.env, LIV_BASE: 'http://localhost:8778', LIV_CDP_PORT: '9798' } }); c.on('exit', r); });
} finally { done(); }
process.exit(code || 0);

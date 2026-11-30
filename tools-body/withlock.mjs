// Local QA wrapper: takes the shared one-Chrome lock, serves this worktree on 8774, runs one node script, then cleans up.
// usage: node tools-body/withlock.mjs <script.mjs> [args...]     (env LIV_BASE / LIV_CDP_PORT are set for the child)
import { spawn } from 'node:child_process';
import { writeFileSync, unlinkSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOCK = resolve(root, '..', 'CHROME-LOCK');
const wait = ms => new Promise(r => setTimeout(r, ms));
let got = false;
for (let i = 0; i < 21 && !got; i++) {
  try { writeFileSync(LOCK, 'body', { flag: 'wx' }); got = true; }
  catch (e) { console.log('lock held by', existsSync(LOCK) ? readFileSync(LOCK, 'utf8').trim() : '?', '- waiting 60 s'); await wait(60000); }
}
if (!got) { console.log('LOCK TIMEOUT after 20 min'); process.exit(3); }
let srv = null, code = 1;
const done = () => { try { srv && srv.kill(); } catch (e) {} try { if (readFileSync(LOCK, 'utf8').trim() === 'body') unlinkSync(LOCK); } catch (e) {} };
process.on('SIGINT', () => { done(); process.exit(2); });
try {
  srv = spawn('python', ['-m', 'http.server', '8774', '--directory', root], { stdio: 'ignore' });
  await wait(1200);
  const [script, ...args] = process.argv.slice(2);
  code = await new Promise(r => { const c = spawn(process.execPath, [script, ...args], { cwd: root, stdio: 'inherit', env: { ...process.env, LIV_BASE: 'http://localhost:8774', LIV_CDP_PORT: '9794' } }); c.on('exit', r); });
} finally { done(); }
process.exit(code || 0);

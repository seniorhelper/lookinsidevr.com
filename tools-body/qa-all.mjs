// Local QA: one lock hold, two jobs in a row (never two Chromes at once): screenshots + stats for every place, then the engine's pop-up test at 640x400.
// usage: node tools-body/withlock.mjs tools-body/qa-all.mjs <outDir> [shot ...]     (needs LIV_BASE / LIV_CDP_PORT from withlock.mjs)
import { spawn } from 'node:child_process';
const [outDir, ...shots] = process.argv.slice(2);
const run = (args, env = {}) => new Promise(r => { const c = spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, ...env } }); c.on('exit', r); });
const DEF = ['stop:0', 'stop:1', 'stop:2', 'stop:3', 'stop:4', 'stop:5', 'stop:6', 'stop:7', 'stop:8', 'stop:9', 'seg:marrow:95', 'seg:ivcLow:20', 'seg:ivcMid:20', 'seg:ivcHigh:30', 'seg:svc:20', 'seg:rheart:16', 'seg:lung:20', 'seg:lung:110',
  'seg:lheart:14', 'seg:brain:12', 'seg:brain:80', 'seg:arm:20', 'seg:arm:100', 'seg:aortaD:30', 'seg:liver:10', 'seg:liver:38', 'seg:liver:66', 'seg:liver:136', 'seg:kidney:30', 'seg:kidney:128', 'seg:leg:60', 'seg:leg:121', 'seg:leg:172', 'avatar:aortaD:30'];
const a = await run(['tools-body/shot.mjs', outDir, ...(shots.length ? shots : DEF)], { LIV_TRIS: '1' });
console.log('=== popup test (640x400) ===');
const b = await run(['tools/popup-test.mjs', process.env.LIV_BASE, 'body', ''], { LIV_W: '640', LIV_H: '400' });
console.log('shot exit', a, 'popup exit', b);
process.exit(a || b || 0);

// Steps the rider around the whole loop with __liv.at(u) (no stops), so every part of update() runs everywhere,
// and reports console errors, the culling state and draw numbers. Run inside the Chrome lock like qa.mjs:
//   node js/worlds/guineapig/tools/lock-run.mjs world-guineapig node js/worlds/guineapig/tools/lapcheck.mjs
import { spawnSync } from 'child_process';
import fs from 'fs';
const steps = [], N = 160;
steps.push({ js: 'window.__gpNoPop = 1; __liv.togglePause(); 1', wait: 300 });
for (let i = 0; i <= N; i++) steps.push({ js: `__liv.at(${(i / N).toFixed(4)}); 1`, wait: 650, ...(i % 20 === 0 ? { name: 'lap' + i } : {}) });
fs.writeFileSync('/tmp/gp-lap.json', JSON.stringify(steps));
const r = spawnSync(process.execPath, [new URL('./qa.mjs', import.meta.url).pathname, '/tmp/gp-lap', '/tmp/gp-lap.json'], { stdio: 'inherit' });
process.exit(r.status ?? 1);

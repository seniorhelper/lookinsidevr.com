// Writes the resting pose of the three castes (50 part matrices each) for build_bees.py.  node pose-dump.mjs <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { newPose, pose, FLOATS } from '../bees/rig.js';
const m = JSON.parse(readFileSync(new URL('./src/bees-v1.json', import.meta.url))), o = {}; for (const k in m.rig) { const f = new Float64Array(FLOATS); pose(f, m.rig[k], newPose(k)); o[k] = [...f].map(x => +x.toFixed(5)); } writeFileSync(process.argv[2], JSON.stringify(o));

// Checks the body route graph: segment lengths, tightest turn, steepest slope, fork angles,
// and the closest approach between segments that are not joined (so sets never poke into each other).
// usage: node tools-body/routecheck.mjs
import * as THREE from '../vendor/three/three.module.min.js';
import { SEGMENTS, JUNCTIONS } from '../js/worlds/body/route.js';

const segs = SEGMENTS.map(s => { const c = new THREE.CatmullRomCurve3(s.points.map(p => new THREE.Vector3(...p)), false, 'centripetal'); return { ...s, c, len: c.getLength() }; });
const byId = Object.fromEntries(segs.map(s => [s.id, s]));
const samp = s => { const n = Math.ceil(s.len / 2); const a = []; for (let i = 0; i <= n; i++) a.push(s.c.getPointAt(i / n)); return a; };
let total = 0;
for (const s of segs) {
  const n = Math.ceil(s.len / 0.5); let minR = 1e9, maxSlope = 0, at = 0;
  for (let i = 1; i < n; i++) {
    const a = s.c.getPointAt((i - 1) / n), b = s.c.getPointAt(i / n), c = s.c.getPointAt((i + 1) / n);
    const t1 = b.clone().sub(a), t2 = c.clone().sub(b); const ang = t1.angleTo(t2); const R = ang > 1e-6 ? t1.length() / ang : 1e9; if (R < minR) { minR = R; at = i / n * s.len; }
    const tt = c.clone().sub(a).normalize(); maxSlope = Math.max(maxSlope, Math.abs(tt.y) / Math.hypot(tt.x, tt.z));
  }
  total += s.len;
  console.log(`${s.id.padEnd(8)} len ${s.len.toFixed(0).padStart(4)} m   tightest turn R=${minR.toFixed(1)} m @${at.toFixed(0)}   max slope ${(maxSlope * 100).toFixed(0)}%`);
}
console.log('all segments', total.toFixed(0), 'm');
// default loop length (from rheart round the default choices)
let k = 'rheart', loop = 0, guard = 0; do { const s = byId[k]; loop += s.len; k = s.junction ? JUNCTIONS[s.junction].choices[JUNCTIONS[s.junction].default].seg : s.next; } while (k !== 'rheart' && guard++ < 50);
console.log('default loop', loop.toFixed(0), 'm =', (loop / 2 / 60).toFixed(1), 'min at Cruise');
// fork / merge angles
const dirAt = (s, t) => s.c.getTangentAt(t).normalize();
for (const [jid, j] of Object.entries(JUNCTIONS)) {
  const trunk = segs.find(s => s.junction === jid); const T = dirAt(trunk, 1);
  console.log('fork', jid, j.choices.map(c => c.label + ' ' + (T.angleTo(dirAt(byId[c.seg], 0)) * 57.3).toFixed(0) + 'deg').join(', '));
}
for (const s of segs) { const ins = segs.filter(o => (o.next === s.id)); if (ins.length > 1) console.log('merge into', s.id, ins.map(o => o.id + ' ' + (dirAt(o, 1).angleTo(dirAt(s, 0)) * 57.3).toFixed(0) + 'deg').join(', ')); }
// closest approach between segments, ignoring the parts within 30 m of a shared end point
const S = Object.fromEntries(segs.map(s => [s.id, samp(s)]));
const ends = s => [s.points[0], s.points[s.points.length - 1]].map(p => new THREE.Vector3(...p));
const rows = [];
for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
  const A = segs[i], B = segs[j]; const shared = ends(A).filter(p => ends(B).some(q => q.distanceTo(p) < 0.1));
  let best = 1e9, wa = null;
  for (const a of S[A.id]) { if (shared.some(p => p.distanceTo(a) < 30)) continue; for (const b of S[B.id]) { if (shared.some(p => p.distanceTo(b) < 30)) continue; const d = a.distanceTo(b); if (d < best) { best = d; wa = a; } } }
  rows.push([best, A.id, B.id, wa]);
}
rows.sort((a, b) => a[0] - b[0]);
console.log('closest pairs:'); rows.slice(0, 12).forEach(r => console.log(`  ${r[0].toFixed(1).padStart(6)} m  ${r[1]} / ${r[2]}  near ${r[3] ? r[3].toArray().map(v => v.toFixed(0)).join(',') : ''}`));

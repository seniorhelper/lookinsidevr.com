import { buildPath, MARKS, DEFAULT } from '../path.js';
const len = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } return s; };
const lim = { RAY: [55, 80], PAL: [40, 70], PALB: [25, 60], SPG: [50, 90], CAN: [60, 110], FIN: [18, 40] };
function cost(p) {
  const pts = buildPath(p), L = len(pts); const tgt = i => (i + 0.5) / 6 * L;
  const m = MARKS; const h = m.helix.s + (m.helixTop.s - m.helix.s) * 0.5;
  const ss = [m.stop0.s, h, m.stop2.s, m.stop3.s, m.stop4.s, m.stop5.s];
  let c = 0; ss.forEach((s, i) => c += (s - tgt(i)) ** 2);
  const r = m.rainStart, dx = -r.x, dz = -r.z, chord = Math.hypot(dx, dz);
  c += 4 * Math.max(0, chord - 55) ** 2 + 4 * Math.max(0, 35 - chord) ** 2;
  const ca = Math.atan2(dz, dx); const ang = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  c += 400 * ang(ca - r.h) ** 2 + 400 * ang(ca - 0) ** 2;
  for (const k in lim) c += 50 * (Math.max(0, lim[k][0] - p[k]) ** 2 + Math.max(0, p[k] - lim[k][1]) ** 2);
  for (const k of ['A1', 'A2', 'A3', 'TB', 'TP', 'TPB', 'TS', 'T1', 'T2', 'TF']) c += 300 * Math.max(0, Math.abs(p[k]) / ((k === 'T1' ? 1.6 : 1.1)) - 1) ** 2;
  return c;
}
let best = { ...DEFAULT }, bc = cost(best);
for (let it = 0; it < 60000; it++) {
  const p = { ...best }; const keys = Object.keys(p); const k = keys[Math.floor(Math.random() * keys.length)];
  p[k] += (Math.random() - 0.5) * (lim[k] ? 6 : 0.15) * (it < 30000 ? 1 : 0.3);
  const c = cost(p); if (c < bc) { bc = c; best = p; }
}
const r = {}; for (const k in best) r[k] = +best[k].toFixed(lim[k] ? 1 : 3);
console.log(bc.toFixed(1), JSON.stringify(r));

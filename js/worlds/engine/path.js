// The ride route. Each set has its own local frame: entry at (0,0,0) heading +X, y up, +Z to the rider's right-hand side
// of the turn direction. A turtle chains the sets with connector ducts and four gentle right turns, then two stretch
// lengths and a closing quarter-circle (in bright haze) close the loop exactly. Everything here is plain data + math.
import * as THREE from 'three';

// chamber geometry shared by the head set and the route (chamber coordinates: bore axis at x=z=0, deck at y=0)
export const CH = {
  bore: 15, roofH: 11, deckY: 0, wallBot: -42, tdc: -6, stroke: 30, valveR: 4.4, lift: 3,
  nI: [0.591, -0.807, 0], wI: [0.807, 0.591, 0], nE: [-0.591, -0.807, 0], wE: [-0.807, 0.591, 0],
  seats: [[-7.5, 5.5, 5.2, 'I'], [-7.5, 5.5, -5.2, 'I'], [7.5, 5.5, 5.2, 'E'], [7.5, 5.5, -5.2, 'E']],
  plug: [0, 11, 0], tip: [0, 9.7, 0],
  C: [74, -19, -5.2],            // chamber origin inside the head set's local frame
};

// Local key points per set: [x, y, z, tag?]. Tags name stops (s0..s7) and chamber phase anchors.
const c2h = (x, y, z, tag) => [x + CH.C[0], y + CH.C[1], z + CH.C[2], tag];
export const LOCAL = {
  outB: [[0, 0, 0], [26, 0, 0], [52, 0.3, 0], [66, 0.3, 0], [78, 0, 0]],
  airbox: [[0, 0, 0], [14, -1, 0], [30, -3, 0, 's0'], [50, -7, 0], [66, -14, 0], [80, -22, 0], [88, -26, 0], [96, -31, 0], [108, -36, 0], [122, -38, 0], [140, -38, 0]],
  throttle: [[0, 0, 0], [9, 0, 0], [17, 0, 0, 's1'], [23, 1.6, 0], [29, 6.4, 0], [36, 12.6, 0], [44, 17.4, 0], [53, 19.6, 0], [62, 20, 0]],
  top: [[0, 0, 0], [10, -1.5, 0], [28, -3, 0], [55, -3, 0], [78, -3, 0, 's2'], [96, -3.5, 0], [108, -4.5, 0.5], [118, -6.2, 3.5], [120.6, -9.3, 9],
    [121.5, -13, 16], [122, -18.5, 25], [122, -24, 33], [122.5, -28.5, 40], [124, -31.5, 46], [129, -33.5, 50.5], [137, -34.5, 52.5], [146, -35, 53]],
  crank: [[0, 0, 0], [12, -2, 2], [30, -5, 7], [50, -6, 10], [72, -6, 11, 's3'], [100, -6, 11], [122, -5.5, 10], [138, -3, 6], [152, -0.8, 1.5], [162, 0, 0]],
  pcv: [[0, 0, 0], [12, 0, 0], [24, 0, 0], [36, 0, 0]],
  plenum: [[0, 0, 0], [16, -0.5, 0.5], [36, -0.5, 2.5], [54, 0, 4.6], [64, 0, 5.2], [70, 0, 5.2]],
  // the cylinder: down the intake port beside the valve stem (never through it), out through the open valve's gap, a slow
  // spiral down the bore and back up (intake and compression), a stop under the spark plug, then out past the open exhaust valve
  head: [[0, 0, 0], [14, 0, 0], [28, 0, 0], [42, 0, 0, 's4'], [50, 0, 0.6], [56.5, -1.3, 2.2],
    c2h(-12.36, 14.34, 7.45), c2h(-9.7, 10.71, 7.45), c2h(-7.42, 7.42, 7.28), c2h(-4.63, 4.63, 8.32, 'q2'),
    c2h(1.5, 3.4, 10.2), c2h(5.74, 0, 8.19), c2h(9.27, -5, 2.48), c2h(8.23, -10.5, -4.75), c2h(2.46, -13.8, -9.18, 'bot'), c2h(-4.75, -12.4, -8.23),
    c2h(-8.98, -8.4, -2.41), c2h(-7.98, -4, 3.72), c2h(-4.2, -1.6, 5, 's5'),
    // from the spark-plug stop to the exhaust valve gap: one long, even curve (a Hermite sample, peak turn ~0.19 rad/m)
    // that swings wide around the open valve head and lines up with the port before it crosses the seat
    c2h(-2.67, -0.82, 5.13), c2h(-1.16, -0.14, 4.73), c2h(0.21, 0.42, 3.9), c2h(1.43, 0.91, 2.82), c2h(2.55, 1.4, 1.63),
    c2h(3.61, 1.96, 0.41), c2h(4.65, 2.64, -0.73), c2h(5.72, 3.53, -1.72), c2h(6.81, 4.67, -2.38, 'e2'), c2h(7.85, 5.98, -2.6), c2h(10.16, 9.13, -2.6), c2h(12.23, 11.96, -2.6), c2h(14.3, 14.78, -2.6),
    c2h(17.6, 17.2, -3.0), c2h(24.5, 18.9, -4.3), c2h(32, 19.5, -5.2)],
  cat: [[0, 0, 0], [8, 0, 0], [17, 0, 0, 's6'], [30, 0, 0], [46, 0, 0], [62, 0, 0], [76, 0, 0], [90, 0, 0]],
  muffler: [[0, 0, 0], [12, 0, 0], [27, 0, 0], [42, 0, 0, 's7'], [54, 0, 0], [63, 0, 0], [72, 0, 0]],
  outA: [[0, 0, 0], [12, 0, 0], [22, 0, 0], [33, 0.6, 0], [46, 2.5, 0], [60, 6, 0]],
};

/* ---------- turtle ---------- */
function plan(S1, S2, [d1, d2, d3, d4, d5]) {
  const pts = [], segs = []; let p = new THREE.Vector3(), h = 0;
  const fwd = () => new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), side = () => new THREE.Vector3(-Math.sin(h), 0, Math.cos(h));
  const push = (v, tag) => { const last = pts[pts.length - 1]; if (last && last.v.distanceTo(v) < 0.3) { if (tag) last.tag = tag; return; } pts.push({ v: v.clone(), tag }); };
  const begin = (kind, name, o) => { segs.push({ kind, name, i0: Math.max(0, pts.length - 1), ...o }); };
  const end = () => { segs[segs.length - 1].i1 = pts.length - 1; };
  const set = name => {
    const L = LOCAL[name], o = p.clone(), hh = h, f = fwd(), s = side();
    begin('set', name, { origin: o, h: hh });
    const toW = q => o.clone().addScaledVector(f, q[0]).addScaledVector(s, q[2]).add(new THREE.Vector3(0, q[1], 0));
    L.forEach(q => push(toW(q), q[3]));
    p = toW(L[L.length - 1]); end();
  };
  const ease = k => 0.5 - 0.5 * Math.cos(Math.PI * k);
  const go = (len, dy, duct) => { begin('duct', duct.name || 'duct', duct); const o = p.clone(), f = fwd(), n = Math.max(1, Math.ceil(len / 4));
    for (let i = 1; i <= n; i++) { const k = i / n; push(o.clone().addScaledVector(f, len * k).add(new THREE.Vector3(0, dy * ease(k), 0))); }
    p = pts[pts.length - 1].v.clone(); end(); };
  const turn = (deg, R, dy, duct) => { begin('duct', duct.name || 'duct', duct); const o = p.clone(), c = o.clone().addScaledVector(side(), R), a0 = h, A = deg * Math.PI / 180, n = Math.max(2, Math.ceil(Math.abs(A) * R / 4));
    for (let i = 1; i <= n; i++) { const k = i / n, a = a0 + A * k, f = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), sd = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
      push(c.clone().addScaledVector(sd, -R).add(new THREE.Vector3(0, dy * ease(k), 0))); void f; }
    h += A; p = pts[pts.length - 1].v.clone(); end(); };
  const plastic = { mat: 'plastic', r: 9, ribs: true }, hose = { mat: 'rubber', r: 4.5, ribs: true }, hot = { mat: 'hot', r: 5, shimmer: true }, pipe = { mat: 'pipe', r: 5 };
  set('outB'); go(10, 0, { ...plastic, name: 'snorkel' }); set('airbox');
  turn(90, 18, d1, { ...plastic, name: 'tube1' }); go(4, 0, plastic); set('throttle');
  go(S1, d2, { ...hose, name: 'breather' }); turn(90, 16, 0, hose); go(6, 0, hose); set('top');
  set('crank'); set('pcv'); go(8, 0, { ...hose, r: 4 }); go(S2, d3, { ...hose, r: 4, name: 'pcvhose' }); set('plenum');
  set('head'); go(6, 0, hot); turn(90, 16, d4 * 0.5, { ...hot, name: 'manifold' }); go(12, d4 * 0.5, hot); turn(90, 16, 0, hot); go(6, 0, hot); set('cat');
  go(18, 0, pipe); set('muffler'); go(24, d5, { ...pipe, name: 'tailpipe', blued: true }); set('outA');
  const E = p.clone(), hE = h;
  // closing: a smooth Hermite curve (in bright haze) from the end back to the start, heading east at both ends
  const close = () => { const s0 = segs.length; begin('duct', 'haze', { mat: 'none' }); const o = p.clone(), d = o.length(), m0 = fwd().multiplyScalar(d * 1.1), m1 = new THREE.Vector3(d * 1.1, 0, 0), n = Math.ceil(d / 4);
    for (let i = 1; i <= n; i++) { const t = i / n, h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t;
      const q = o.clone().multiplyScalar(h00).addScaledVector(m0, h10).addScaledVector(m1, h11); q.y = o.y * (1 - ease(t)); push(q); }
    end(); void s0; return pts; };
  return { pts, segs, E, hE, close };
}
// height balance: spread the net climb/drop over several ducts so the loop comes back to the start's height
const DY = [0.2, 0, 0.15, 0.3, 0.1];   // the closing leg in the haze absorbs the rest
const ta = plan(10, 10, [0, 0, 0, 0, 0]);
const S1 = Math.max(4, 10 + (0 - ta.E.z)), S2 = Math.max(10, 10 + (ta.E.x + 64));   // aim: end 64 m behind the start, in line with it
const t0 = plan(S1, S2, [0, 0, 0, 0, 0]), fix = -t0.E.y;
const R = plan(S1, S2, DY.map(k => k * fix)); R.close();
if (R.pts.length && R.pts[R.pts.length - 1].v.distanceTo(R.pts[0].v) < 0.5) R.pts.pop();   // the loop closes on the first point
export const ROUTE = { S1, S2, fix, E: R.E, hE: R.hE, segs: R.segs };
export const PTS = R.pts.map(q => [+q.v.x.toFixed(3), +q.v.y.toFixed(3), +q.v.z.toFixed(3)]);

/* ---------- arc-length u of every point (same closed centripetal curve the engine builds) ---------- */
export const CURVE = new THREE.CatmullRomCurve3(PTS.map(p => new THREE.Vector3(...p)), true, 'centripetal');
const n = PTS.length, DIV = 16, lens = CURVE.getLengths(n * DIV);
export const LEN = lens[lens.length - 1];
export const uOf = i => lens[Math.min(n * DIV, i * DIV)] / LEN;
export const TAG = {}; R.pts.forEach((q, i) => { if (q.tag) TAG[q.tag] = uOf(i); });
R.segs.forEach(s => { s.u0 = uOf(s.i0); s.u1 = s.i1 >= n ? 1 : uOf(s.i1); });
export const SEG = {}; R.segs.forEach(s => { if (s.kind === 'set') SEG[s.name] = s; });
export const path = () => PTS;

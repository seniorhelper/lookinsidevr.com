// Volcano world: pure math (no three.js). Terrain height, rivers and the ride path.
// Everything here is deterministic so path() (engine) and build() (world) agree.

export const SEA = -84;            // sea level (m)
export const RF = 34, RR = 64, RIM = 30;   // crater floor radius, rim radius, rim height
export const CH = { x: 0, y: -98, z: 0, rx: 58, top: 30, bot: 30, lake: -110 };  // magma chamber
export const SHAFT = { r: 19, y0: -78, y1: -14, ride: 9.5 };                  // conduit shaft (axis at x=z=0)
export const POND = { r: 11, y: -0.6 };
export const RC = 205, TUBE_R0 = 95, TERRACE_Y = SEA + 42;
const SPAN = { corr: 1.3, gal: 1.25, tun: 3.1, floor: 1.5, ramp: 1.4 };
const TURNS = 1.6;
const A_CRATER = 5.3 + TURNS * Math.PI * 2 + SPAN.corr + SPAN.gal + SPAN.tun + SPAN.floor;   // angle where the crater-floor swing ends
export const RIM_A = Math.atan2(Math.sin(A_CRATER + SPAN.ramp), Math.cos(A_CRATER + SPAN.ramp));   // rim exit / outer flank direction
export const TUBE_A = RIM_A + 0.44;                                   // direction of the lava tube and coast     // coast radius, rim exit angle, lava tube mouth radius
const MA = (TUBE_A - 0.12 + -0.6) / 2;
export const MANT = [Math.cos(MA) * 120, -94, Math.sin(MA) * 120];                     // mantle fissure stop area                                        // crater lava pond (centre 0,0)

/* ---------- small deterministic noise ---------- */
function h2(x, y) { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
const sm = t => t * t * (3 - 2 * t);
export function vnoise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
  return (a + (b - a) * xf) + ((c + (d - c) * xf) - (a + (b - a) * xf)) * yf;
}
function h3(x, y, z) { let n = (x * 374761393 + y * 668265263 + z * 1440662683) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
export function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), xf), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), xf), yf),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), xf), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), xf), yf), zf);
}
export function fbm3(x, y, z, oct = 3) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * (vnoise3(x * f, y * f, z * f) * 2 - 1); f *= 2.03; a *= 0.5; } return s; }
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- rivers on the outer flank (polylines, x/z) ---------- */
// R0: spills over a notch in the crater rim on the far side. R1: flank vent, runs beside the rider and into the lava tube.
// R2: flank vent to the south-east, far away (seen from the rim and the coast).
function riverLine(a0, r0, r1, wig, ph) {
  const pts = [];
  for (let r = r0; r <= r1; r += 6) { const a = a0 + wig * Math.sin(r / 47 + ph) + 0.4 * wig * Math.sin(r / 19 + ph * 2); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return pts;
}
export const RIVERS = [
  { pts: riverLine(RIM_A + Math.PI * 0.92, RR - 4, 250, 0.07, 1.0), w: 5.5 },
  { pts: riverLine(TUBE_A - 0.05, 70, 101, 0.01, 0.3), w: 3.6 },
  { pts: riverLine(RIM_A - 0.95, 88, 250, 0.06, 2.2), w: 5 }
];
function distSeg(px, pz, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0] - ax, bz = pts[i + 1][1] - az;
    const t = clamp(((px - ax) * bx + (pz - az) * bz) / (bx * bx + bz * bz), 0, 1);
    const dx = px - ax - bx * t, dz = pz - az - bz * t, d = dx * dx + dz * dz; if (d < best) best = d;
  }
  return Math.sqrt(best);
}
export function riverDist(x, z) { let d = 1e9, k = -1; for (let i = 0; i < RIVERS.length; i++) { const e = distSeg(x, z, RIVERS[i].pts) - RIVERS[i].w; if (e < d) { d = e; k = i; } } return [d, k]; }

/* ---------- terrain (outer mountain + crater) ---------- */
// crater wall: talus apron, cliff, bench, cliff, bench, rim slope. The benches wander in and out and in places
// collapse into rubble chutes, like the down-dropped blocks around a real summit crater.
const CW = [[0, 0], [0.2, 0.14], [0.26, 0.44], [0.48, 0.5], [0.55, 0.8], [0.78, 0.86], [1, 1]];
export function craterH(r, a) {
  const wob = 0.11 * Math.sin(a * 3 + 1.3) + 0.07 * Math.sin(a * 7 + 0.4) + 0.045 * Math.sin(a * 13 + 2.2);
  let t = clamp((r - RF) / (RR - RF), 0, 1); t = clamp(t + wob * 2.4 * t * (1 - t), 0, 1);
  let h = 1;
  for (let i = 0; i < 6; i++) if (t <= CW[i + 1][0]) { const k = (t - CW[i][0]) / (CW[i + 1][0] - CW[i][0]); h = CW[i][1] + (CW[i + 1][1] - CW[i][1]) * k; break; }
  const chute = sstep(0.55, 0.85, 0.5 + 0.5 * Math.sin(a * 5 + 0.7) * Math.sin(a * 2 + 2.0));
  h += (Math.pow(t, 0.85) - h) * chute * 0.8;
  return RIM * h;
}
export function baseH(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let y;
  if (r < RF) y = 0;
  else if (r < RR) y = craterH(r, a) + 0.5 * (vnoise2(x / 2.7, z / 2.7) - 0.5) * sstep(RF, RF + 4, r);
  else { const q = r - RR; y = RIM - 0.42 * q - 0.0006 * q * q; }
  // rim notch where river 0 spills out
  const da = Math.atan2(Math.sin(a - RIM_A - Math.PI * 0.92), Math.cos(a - RIM_A - Math.PI * 0.92));
  y -= 9 * Math.exp(-da * da * 140) * sstep(RF, RR, r) * (1 - sstep(RR + 20, RR + 60, r));
  // radial gullies and noise on the flanks
  const fl = sstep(RR - 6, RR + 30, r);
  y += fl * (2.2 * Math.sin(a * 11 + Math.sin(r / 40) * 1.5) + 4 * (vnoise2(x / 37, z / 37) - 0.5) + 1.6 * (vnoise2(x / 11, z / 11) - 0.5));
  y += (1 - fl) * 1.2 * (vnoise2(x / 9, z / 9) - 0.5);
  // coast: sea cliff then sea floor
  y = Math.min(y, TERRACE_Y - 2 - (r - RC) * 2.2);
  return Math.max(y, SEA - 14);
}
export function terrainH(x, z) {
  let y = baseH(x, z);
  const [d] = riverDist(x, z);
  if (d < 6) y -= 2.4 * (1 - sstep(-4, 6, d));      // channels
  return y;
}

/* ---------- ride path ---------- */
// Stops are spaced evenly in arc length by the engine, so this route was tuned (tools/pathcheck.mjs)
// so each stop lands in its set. Order: chamber, conduit, fumaroles, eruption, lava tube, coast, mantle.
export const PATH_TAG = {};   // filled with indices of named waypoints (for building sets)
export function buildPath() {
  const P = [], tag = (k) => { PATH_TAG[k] = P.length - 1; };
  const add = (x, y, z) => P.push([x, y, z]);
  // A. chamber: arrive from the east, glide around above the lava lake (ccw)
  for (let i = 0; i <= 13; i++) { const t = i / 13, a = -0.75 + t * 3.7, r = 36 - 4 * Math.sin(t * Math.PI); add(Math.cos(a) * r, -99 + 2.5 * Math.sin(t * 3.1), Math.sin(a) * r); if (i === 0) tag('chamberIn'); }
  // B. spiral in and up into the conduit shaft
  for (let i = 1; i <= 6; i++) { const t = i / 6, a = 2.95 + t * 1.9, r = 32 - (32 - SHAFT.ride) * sm(t); add(Math.cos(a) * r, -96 + 14 * t, Math.sin(a) * r); }
  tag('shaftIn');
  // C. helix up the shaft wall, magma column in the middle
  const a0 = 5.3, turns = TURNS, n = 24;
  for (let i = 1; i <= n; i++) { const t = i / n, a = a0 + t * turns * Math.PI * 2; add(Math.cos(a) * SHAFT.ride, -82 + 40 * t, Math.sin(a) * SHAFT.ride); }
  tag('shaftOut');
  const aE = a0 + turns * Math.PI * 2;      // exit angle
  // D. out of the shaft: corridor, then the long fumarole gallery
  for (let i = 1; i <= 9; i++) { const t = i / 9, a = aE + SPAN.corr * t, r = SHAFT.ride + (44 - SHAFT.ride) * sm(Math.min(1, t * 1.3)); add(Math.cos(a) * r, -42 + 8 * t, Math.sin(a) * r); }
  tag('galleryIn');
  const aG0 = aE + SPAN.corr;
  for (let i = 1; i <= 6; i++) { const t = i / 6, a = aG0 + SPAN.gal * t, r = 44 + 6 * Math.sin(t * Math.PI); add(Math.cos(a) * r, -34 + 0.8 * Math.sin(t * 6), Math.sin(a) * r); if (i === 3) tag('gallery'); }
  const aG = aG0 + SPAN.gal;
  // E. rising tunnel to the crater floor vent (curls around)
  for (let i = 1; i <= 9; i++) { const t = i / 9, a = aG + SPAN.tun * t, r = 44 - 16 * t; add(Math.cos(a) * r, -34 + 35.4 * sm(t), Math.sin(a) * r); }
  tag('vent');
  const aV = aG + SPAN.tun;
  // F. crater floor: head toward the fountain, swing around the pond
  for (let i = 1; i <= 8; i++) { const t = i / 8, a = aV + SPAN.floor * t * t, r = 28 - 8 * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2); add(Math.cos(a) * r, 2.4, Math.sin(a) * r); }
  tag('crater');
  const aC = aV + SPAN.floor;
  // G. ramp up the crater wall to the rim (ledge)
  const aRim = aC + SPAN.ramp;
  for (let i = 1; i <= 10; i++) { const t = i / 10, a = aC + (aRim - aC) * t, r = 20 + (RR + 1 - 20) * (0.35 * t + 0.65 * sm(t)); const x = Math.cos(a) * r, z = Math.sin(a) * r; add(x, 2.4 + (RIM + 2.3 - 2.4) * sm(t), z); }
  tag('rim');
  // H. over the rim, down beside river 1 and into its lava tube
  // traverse diagonally across the steep upper cone (keeps the descent gentle) toward river 1's tube mouth
  for (let i = 1; i <= 8; i++) { const t = i / 8, a = RIM_A + (TUBE_A - 0.12 - RIM_A) * sm(t), r = RR + 6 + (TUBE_R0 - RR - 6) * t; const x = Math.cos(a) * r, z = Math.sin(a) * r; add(x, baseH(x, z) + 2.4 - 6.5 * sstep(0.35, 1, t), z); }
  tag('tubeIn');
  // meandering tube down to the coast (meanders keep the slope gentle)
  const yIn = P[P.length - 1][1];
  for (let i = 1; i <= 16; i++) { const t = i / 16, r = TUBE_R0 + (RC - 6 - TUBE_R0) * t, a = TUBE_A - 0.12 + 0.12 * Math.sin(t * Math.PI * 2.2) * (1 - 0.6 * t); const x = Math.cos(a) * r, z = Math.sin(a) * r; add(x, Math.min(baseH(x, z) - 6, yIn + (TERRACE_Y + 1 - yIn) * t), z); }
  tag('tubeOut');
  // I. out onto the column terrace by the ocean entry, U-turn
  const cx = Math.cos(TUBE_A - 0.12) * RC, cz = Math.sin(TUBE_A - 0.12) * RC;
  const ox = Math.cos(TUBE_A - 0.12), oz = Math.sin(TUBE_A - 0.12), sx = -oz, sz = ox, at = (o, s, y) => add(cx + ox * o + sx * s, y, cz + oz * o + sz * s);
  const TY = TERRACE_Y; at(6, 2, TY); tag('coast'); at(18, -6, TY); at(21, -22, TY - 0.5); at(12, -34, TY - 1); at(-2, -36, TY - 2);
  tag('caveIn');
  // J. back down through the rock (the slow rock cycle), the hot mantle fissure, then up into the chamber
  const jx = cx - 2 * ox - 36 * sx, jz = cz - 2 * oz - 36 * sz;
  for (let i = 1; i <= 7; i++) { const t = i / 7, x = jx + (MANT[0] - jx) * t, z = jz + (MANT[2] - jz) * t, y = TERRACE_Y - 2 + (MANT[1] - TERRACE_Y + 2) * (0.75 * t + 0.25 * sm(t)); add(x, y, z); }
  tag('mantle');
  for (let i = 1; i <= 5; i++) { const t = i / 5, x = MANT[0] + (54 - MANT[0]) * t, z = MANT[2] + (-36 - MANT[2]) * t, y = MANT[1] + (-102 - MANT[1]) * sm(t); add(x, y, z); }
  return P;
}

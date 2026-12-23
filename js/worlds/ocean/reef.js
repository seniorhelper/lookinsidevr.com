// The reef: seabed and wall (one terrain), hard and soft corals, sponges, sea fans, sea whips, rubble, seagrass, and the
// hero pieces each stop needs (the anemone, the octopus den, the cleaning-station bommie, the parrotfish's coral, the
// giant clam, the polyp coral, the mooring line with its red floats). All built here from code, all original.
// Static pieces are merged per 40 m cell into a few big meshes (hard / soft / fans), so a whole cell costs 3-4 draws,
// and cells far from the rider are switched off by the engine's culling tick.
import * as THREE from 'three';
import { floorY, wallX, sandK, ss } from './path.js';
import { rng, fbm2, vnoise, atlasUV } from './tex.js';
import { patchMat } from './water.js';

const TAU = Math.PI * 2;
const lin = hex => new THREE.Color(hex);   // three converts hex (sRGB) to linear
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

/* =============================================================================================================
   tiny geometry builder: positions, uv (into the coral atlas), shade (baked light/AO multiplier), sway (metres)
   ============================================================================================================= */
class Geo {
  constructor() { this.p = []; this.uv = []; this.s = []; this.w = []; this.i = []; this.h = 0; }
  v(x, y, z, u, v, s, w) { this.p.push(x, y, z); this.uv.push(u, v); this.s.push(s); this.w.push(w); if (y > this.h) this.h = y; return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // smooth normals from the triangles
  finish(twoSided = false) {
    const n = new Float32Array(this.p.length), P = this.p, I = this.i;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz; }
    }
    for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
    this.n = n; this.twoSided = twoSided; this.tris = I.length / 3; return this;
  }
}
// a tapered tube from a to b (rings of `sides`), u around, v along; returns the end ring start index
function tube(g, a, b, r0, r1, sides, tile, s0, s1, w0, w1, segs = 1, bend = null) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length(); d.normalize();
  const t1 = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); const e1 = new THREE.Vector3().crossVectors(d, t1).normalize(), e2 = new THREE.Vector3().crossVectors(d, e1);
  const base = g.p.length / 3, P = new THREE.Vector3();
  for (let j = 0; j <= segs; j++) {
    const f = j / segs, r = r0 + (r1 - r0) * f; P.copy(a).addScaledVector(d, L * f); if (bend) P.addScaledVector(bend, Math.sin(f * Math.PI) * L * 0.12);
    for (let k = 0; k <= sides; k++) { const an = k / sides * TAU, cx = Math.cos(an) * r, cy = Math.sin(an) * r; const [u, v] = atlasUV(tile, k / sides, f);
      g.v(P.x + e1.x * cx + e2.x * cy, P.y + e1.y * cx + e2.y * cy, P.z + e1.z * cx + e2.z * cy, u, v, s0 + (s1 - s0) * f, w0 + (w1 - w0) * f); }
  }
  for (let j = 0; j < segs; j++) for (let k = 0; k < sides; k++) { const a0 = base + j * (sides + 1) + k, b0 = a0 + sides + 1; g.q(a0, a0 + 1, b0 + 1, b0); }
  return base + segs * (sides + 1);
}
function cap(g, ring, sides, tip, tile, s, w) { const [u, v] = atlasUV(tile, 0.5, 1); const c = g.v(tip.x, tip.y, tip.z, u, v, s, w); for (let k = 0; k < sides; k++) g.t(ring + k, ring + k + 1, c); }

/* ---------------- coral kits (unit size, base at the origin, +y up) ---------------- */
function kBranching(seed, { trunks = 3, depth = 2, len = 0.42, r = 0.05, spread = 0.55, tile = 1, sides = 4 } = {}) {
  const R = rng(seed), g = new Geo();
  const go = (p, d, L, rr, k, s) => {
    const e = p.clone().addScaledVector(d, L), bend = new THREE.Vector3(R() - 0.5, 0.2, R() - 0.5);
    const tip = k === 0, sEnd = tip ? 1.2 : 0.85 + 0.1 * (depth - k);
    const ring = tube(g, p, e, rr, rr * 0.78, sides, tile, s, sEnd, 0, 0, 1, bend);
    if (tip) { cap(g, ring, sides, e.clone().addScaledVector(d, rr * 1.2), tile, 1.3, 0); return; }
    const n = R() < 0.15 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const ax = new THREE.Vector3(R() - 0.5, 0, R() - 0.5).normalize(), nd = d.clone().applyAxisAngle(ax, (0.35 + R() * 0.4) * (i ? 1 : -1)); nd.y = Math.max(nd.y, 0.15) + 0.12; nd.normalize();
      go(e, nd, L * (0.75 + R() * 0.2), rr * 0.75, k - 1, sEnd);
    }
  };
  for (let t = 0; t < trunks; t++) { const a = t / trunks * TAU + R() * 0.8, tilt = spread * (0.4 + R() * 0.8); go(new THREE.Vector3(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05), new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)), len * (0.8 + R() * 0.4), r, depth, 0.55); }
  return g.finish();
}
function kTable(seed, lo = false) {
  const R = rng(seed), g = new Geo(), RS = lo ? 12 : 16, RR = lo ? 2 : 3, wob = [];
  const lob = 3 + ((R() * 3) | 0), ph0 = R() * 6; for (let k = 0; k <= RS; k++) wob.push(1 + 0.16 * Math.sin(k / RS * TAU * lob + ph0) + 0.07 * Math.sin(k / RS * TAU * 7 + ph0 * 2) + 0.05 * (R() - 0.5));
  wob[RS] = wob[0];
  const ring = tube(g, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.36, 0), 0.12, 0.08, 6, 6, 0.5, 0.7, 0, 0);
  void ring;
  const top = g.p.length / 3;
  for (let j = 0; j <= RR; j++) { const f = j / RR, r = 0.06 + f * 0.94; for (let k = 0; k <= RS; k++) { const a = k / RS * TAU, rr = r * (j ? wob[k] : 1); const [u, v] = atlasUV(2, k / RS, f);
    g.v(Math.cos(a) * rr, 0.38 + 0.05 * f + 0.1 * ss(0.75, 1, f) - 0.03 * f * f + 0.04 * f * Math.sin(a * 3 + ph0), Math.sin(a) * rr, u, v, 0.8 + 0.15 * f, 0); } }
  for (let j = 0; j < RR; j++) for (let k = 0; k < RS; k++) { const a = top + j * (RS + 1) + k, b = a + RS + 1; g.q(a, a + 1, b + 1, b); }
  const bot = g.p.length / 3;
  for (let j = 0; j <= RR; j++) { const f = j / RR, r = 0.06 + f * 0.94; for (let k = 0; k <= RS; k++) { const a = k / RS * TAU, rr = r * (j ? wob[k] : 1); const [u, v] = atlasUV(2, k / RS, f);
    g.v(Math.cos(a) * rr, 0.34 + 0.05 * f + 0.1 * ss(0.75, 1, f) - 0.03 * f * f - 0.03 * (1 - f) + 0.04 * f * Math.sin(a * 3 + ph0), Math.sin(a) * rr, u, v, 0.45, 0); } }
  for (let j = 0; j < RR; j++) for (let k = 0; k < RS; k++) { const a = bot + j * (RS + 1) + k, b = a + RS + 1; g.q(a, b, b + 1, a + 1); }
  // rim
  for (let k = 0; k < RS; k++) { const a = top + RR * (RS + 1) + k, b = bot + RR * (RS + 1) + k; g.q(a, a + 1, b + 1, b); }
  return g.finish();
}
function kDome(seed, tile, lumps, lobes = 1, sq = 0.72, lo = false) {
  const R = rng(seed), g = new Geo(), LA = lo ? 5 : 7, LO = lo ? 8 : 12;
  const lb = []; for (let i = 0; i < lobes; i++) lb.push([(R() - 0.5) * 0.9 * (lobes > 1), (R() - 0.5) * 0.9 * (lobes > 1), 0.65 + R() * 0.35]);
  for (let li = 0; li < lobes; li++) {
    const [ox, oz, rs] = lb[li], base = g.p.length / 3;
    for (let j = 0; j <= LA; j++) { const th = j / LA * 1.75; for (let k = 0; k <= LO; k++) { const ph = k / LO * TAU;
      let x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
      const n = 1 + lumps * (vnoise(x * 2.2 + 7 * li, z * 2.2 + y * 1.7, seed) - 0.5) * 2; x *= n * rs; z *= n * rs; y = y * n * rs * sq;
      if (y < 0) { const sp = 1 + (-y) * 0.6; x *= sp; z *= sp; y *= 0.25; }
      const [u, v] = atlasUV(tile, k / LO, j / LA);
      g.v(x + ox, y + 0.06, z + oz, u, v, 0.55 + 0.55 * ss(-0.05, 0.5, y), 0); } }
    for (let j = 0; j < LA; j++) for (let k = 0; k < LO; k++) { const a = base + j * (LO + 1) + k, b = a + LO + 1; g.q(a, a + 1, b + 1, b); }
  }
  return g.finish();
}
function kPlates(seed, lo = false) {
  const R = rng(seed), g = new Geo(), n = lo ? 3 : 4 + ((R() * 2) | 0);
  for (let p = 0; p < n; p++) {
    const a0 = p / n * TAU + R() * 0.6, rise = 0.15 + R() * 0.35, len = 0.5 + R() * 0.35, wid = 0.35 + R() * 0.2, curl = 0.25 + R() * 0.3;
    for (const side of [1, -1]) {
      const base = g.p.length / 3, S = lo ? 3 : 4, T = 2;
      for (let i = 0; i <= S; i++) for (let j = 0; j <= T; j++) {
        const s = i / S, t = j / T - 0.5, rad = 0.05 + s * len, ang = a0 + t * wid * (0.4 + s);
        const y = 0.05 + rise * s + curl * s * s * (0.5 - Math.abs(t)) * 0.6 + 0.02 * Math.sin(t * 9 + s * 5) + side * 0.012;
        const [u, v] = atlasUV(2, j / T, s);
        g.v(Math.cos(ang) * rad, y, Math.sin(ang) * rad, u, v, side > 0 ? 0.8 + 0.35 * s : 0.42, 0);
      }
      for (let i = 0; i < S; i++) for (let j = 0; j < T; j++) { const a = base + i * (T + 1) + j, b = a + T + 1; if (side > 0) g.q(a, a + 1, b + 1, b); else g.q(a, b, b + 1, a + 1); }
    }
  }
  return g.finish();
}
function kRock(seed, flat = 0.6, tile = 6, lo = false) { return kDome(seed, tile, 0.32, 1, flat, lo); }   // a smooth, lumpy boulder
function kRubble(seed) {   // a scatter of broken coral bits and pebbles, about 0.8 m across
  const R = rng(seed), g = new Geo();
  for (let k = 0; k < 6; k++) {
    const cx = (R() - 0.5) * 0.8, cz = (R() - 0.5) * 0.8, s = 0.025 + R() * 0.05, base = g.p.length / 3, yaw = R() * TAU;
    if (R() < 0.5) {   // a pebble: squashed octahedron
      const pts = [[1, 0, 0], [-1, 0, 0], [0, 0.7, 0], [0, -0.2, 0], [0, 0, 1], [0, 0, -1]];
      for (const [x, y, z] of pts) { const [u, v] = atlasUV(6, R(), R()); g.v(cx + (x * Math.cos(yaw) - z * Math.sin(yaw)) * s * 1.4, (y + 0.2) * s, cz + (x * Math.sin(yaw) + z * Math.cos(yaw)) * s, u, v, 0.55 + y * 0.6, 0); }
      for (const [a, b, c] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) g.t(base + a, base + b, base + c);
    } else {           // a broken branch lying on the bottom
      const a = new THREE.Vector3(cx, s * 0.8, cz), b = a.clone().add(new THREE.Vector3(Math.cos(yaw), 0.15, Math.sin(yaw)).multiplyScalar(0.08 + R() * 0.12));
      tube(g, a, b, s * 0.55, s * 0.4, 4, 1, 0.6, 0.85, 0, 0);
    }
  }
  return g.finish();
}
function kBarrel(seed, lo = false) {
  const R = rng(seed), g = new Geo(), A = lo ? 8 : 11, Y = lo ? 3 : 4, prof = y => 0.2 + 0.16 * Math.sin(y * 2.6) + 0.06 * y, H = 0.9 + R() * 0.3;
  for (const inner of [0, 1]) { const base = g.p.length / 3;
    for (let j = 0; j <= Y; j++) { const f = j / Y, y = f * H; for (let k = 0; k <= A; k++) { const a = k / A * TAU, rib = 1 + 0.08 * Math.sin(a * 9 + y * 3), r = prof(f) * rib * (inner ? 0.78 : 1);
      const [u, v] = atlasUV(4, k / A, f); g.v(Math.cos(a) * r, y, Math.sin(a) * r, u, v, inner ? 0.3 + 0.1 * f : 0.6 + 0.5 * f, 0); } }
    for (let j = 0; j < Y; j++) for (let k = 0; k < A; k++) { const a = base + j * (A + 1) + k, b = a + A + 1; if (inner) g.q(a, a + 1, b + 1, b); else g.q(a, b, b + 1, a + 1); }
  }
  const o = Y * (A + 1), i0 = (Y + 1) * (A + 1) + Y * (A + 1); for (let k = 0; k < A; k++) g.q(o + k, i0 + k, i0 + k + 1, o + k + 1);
  return g.finish();
}
function kTubes(seed) {
  const R = rng(seed), g = new Geo(), n = 3 + ((R() * 3) | 0);
  for (let t = 0; t < n; t++) { const a = R() * TAU, d = R() * 0.12, h = 0.3 + R() * 0.45, r = 0.04 + R() * 0.025, x = Math.cos(a) * d, z = Math.sin(a) * d, lean = new THREE.Vector3((R() - 0.5) * 0.25, 1, (R() - 0.5) * 0.25).normalize();
    const p0 = new THREE.Vector3(x, 0, z), p1 = p0.clone().addScaledVector(lean, h);
    const ring = tube(g, p0, p1, r * 0.9, r * 1.15, 6, 4, 0.55, 1.05, 0, 0.01, 1);
    const inner = tube(g, p1, p1.clone().addScaledVector(lean, -h * 0.5), r * 0.9, r * 0.75, 6, 4, 0.25, 0.08, 0.01, 0); void ring; void inner;
  }
  return g.finish();
}
function kLeather(seed, lo = false) {   // a toadstool leather coral: a stalk and a wavy, folded cap
  const R = rng(seed), g = new Geo(), A = lo ? 10 : 14, RR = lo ? 2 : 3;
  tube(g, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.22, 0), 0.13, 0.1, lo ? 5 : 7, 5, 0.6, 0.85, 0, 0.005);
  for (const under of [0, 1]) { const base = g.p.length / 3;
    for (let j = 0; j <= RR; j++) { const f = j / RR, r = 0.06 + f * 0.34; for (let k = 0; k <= A; k++) { const a = k / A * TAU;
      const y = 0.24 + 0.06 * f + 0.07 * f * Math.sin(a * 6 + seed) - under * 0.02 - 0.05 * f * f; const [u, v] = atlasUV(5, k / A, f);
      g.v(Math.cos(a) * r, y, Math.sin(a) * r, u, v, under ? 0.55 : 0.9 + 0.2 * f, 0.025 * f); } }
    for (let j = 0; j < RR; j++) for (let k = 0; k < A; k++) { const a = base + j * (A + 1) + k, b = a + A + 1; if (under) g.q(a, b, b + 1, a + 1); else g.q(a, a + 1, b + 1, b); }
  }
  void R; return g.finish();
}
function kWhips(seed) {   // a few sea whips: long thin rods that bend with the surge
  const R = rng(seed), g = new Geo(), n = 2 + ((R() * 3) | 0);
  for (let t = 0; t < n; t++) { const a = R() * TAU, h = 0.7 + R() * 0.7, p0 = new THREE.Vector3(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06);
    const p1 = p0.clone().add(new THREE.Vector3((R() - 0.5) * 0.4, h, (R() - 0.5) * 0.4));
    const ring = tube(g, p0, p1, 0.012, 0.006, 3, 5, 0.7, 1.05, 0, 0.18 * h, 4, new THREE.Vector3(R() - 0.5, 0, R() - 0.5)); cap(g, ring, 4, p1.clone().add(new THREE.Vector3(0, 0.01, 0)), 5, 1.05, 0.18 * h); }
  return g.finish();
}
function kGrass(seed, n = 12) {   // a clump of seagrass blades (ribbons), sway grows to the tips
  const R = rng(seed), g = new Geo(), S = 3;
  for (let b = 0; b < n; b++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.2 + R() * 0.25, w = 0.011 + R() * 0.006, yaw = R() * TAU, lean = (R() - 0.5) * 0.5;
    const cx = Math.cos(yaw), cz = Math.sin(yaw), base = g.p.length / 3;
    for (let j = 0; j <= S; j++) { const f = j / S, y = f * h, off = lean * f * f * h, ww = w * (1 - 0.35 * f); const [u, v] = atlasUV(7, 0.5, f);
      const px = x + off * -cz, pz = z + off * cx;
      g.v(px - cx * ww, y, pz - cz * ww, u, v, 0.55 + 0.6 * f, 0.09 * f * f * h * 2); g.v(px + cx * ww, y, pz + cz * ww, u, v, 0.55 + 0.6 * f, 0.09 * f * f * h * 2); }
    for (let j = 0; j < S; j++) { const a0 = base + j * 2; g.q(a0, a0 + 1, a0 + 3, a0 + 2); }
  }
  return g.finish(true);
}
function kAnemone(seed) {   // a magnificent-style sea anemone: a short column, the oral disc, ~170 finger-like tentacles
  const R = rng(seed), g = new Geo(), col = [], ten = [];
  // the column (shade < 0.5 flags "column colour" for the merge step)
  tube(g, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.08, 0), 0.2, 0.24, 16, 7, 0.32, 0.42, 0, 0);
  // the disc
  const base = g.p.length / 3, A = 18; for (let j = 0; j <= 2; j++) for (let k = 0; k <= A; k++) { const r = 0.24 * j / 2, a = k / A * TAU; const [u, v] = atlasUV(7, k / A, j / 2); g.v(Math.cos(a) * r, 0.085 - 0.015 * (1 - j / 2), Math.sin(a) * r, u, v, 0.48, 0); }
  for (let j = 0; j < 2; j++) for (let k = 0; k < A; k++) { const a = base + j * (A + 1) + k, b = a + A + 1; g.q(a, a + 1, b + 1, b); }
  // tentacles on concentric rings, longer toward the rim, leaning out
  for (let ring = 0; ring < 6; ring++) { const rr = 0.05 + ring * 0.04, n = Math.round(8 + ring * 9);
    for (let k = 0; k < n; k++) { const a = k / n * TAU + ring * 0.37 + R() * 0.1, len = 0.06 + ring * 0.008 + R() * 0.02, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const p0 = new THREE.Vector3(x, 0.085, z), d = new THREE.Vector3(Math.cos(a) * (0.3 + ring * 0.1), 1, Math.sin(a) * (0.3 + ring * 0.1)).normalize(), p1 = p0.clone().addScaledVector(d, len);
      const ringI = tube(g, p0, p1, 0.0085, 0.0095, 4, 7, 0.55, 1.0, 0, 0.012 + len * 0.15, 2, new THREE.Vector3(R() - 0.5, 0, R() - 0.5));
      cap(g, ringI, 4, p1.clone().addScaledVector(d, 0.008), 7, 1.15, 0.012 + len * 0.15); } }
  void col; void ten; return g.finish();
}
function kSphere(tile) { const g = new Geo(), LA = 8, LO = 12;
  for (let j = 0; j <= LA; j++) { const th = j / LA * Math.PI; for (let k = 0; k <= LO; k++) { const ph = k / LO * TAU, [u, v] = atlasUV(tile, k / LO, j / LA); g.v(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph), u, v, 0.7 + 0.35 * Math.cos(th), 0); } }
  for (let j = 0; j < LA; j++) for (let k = 0; k < LO; k++) { const a = j * (LO + 1) + k, b = a + LO + 1; g.q(a, a + 1, b + 1, b); }
  return g.finish(); }
// fan quad: 3 x 3 grid so the surge can curve it
function kFan() {
  const g = new Geo(), S = 3;
  for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const x = i / S - 0.5, y = j / S; g.v(x, y, 0.03 * Math.sin(x * 3), i / S, j / S, 0.8 + 0.3 * y, 0.08 * y * y); }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; g.q(a, a + 1, b + 1, b); }
  return g.finish(true);
}

/* =============================================================================================================
   merge buckets: one per cell and kind; placements appended with a matrix and a colour
   ============================================================================================================= */
class Bucket {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.w = []; this.i = []; this.v = 0; this.box = new THREE.Box3(); }
  add(k, M, col, col2 = null, shadeK = 1) {
    const e = M.elements, base = this.v, P = k.p, N = k.n, S = k.s, Wt = k.w, sc = Math.cbrt(Math.abs(M.determinant())) || 1;
    for (let q = 0, vi = 0; q < P.length; q += 3, vi++) {
      const x = P[q], y = P[q + 1], z = P[q + 2];
      const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = N[q], ny = N[q + 1], nz = N[q + 2]; let NX = e[0] * nx + e[4] * ny + e[8] * nz, NY = e[1] * nx + e[5] * ny + e[9] * nz, NZ = e[2] * nx + e[6] * ny + e[10] * nz; const l = Math.hypot(NX, NY, NZ) || 1;
      this.p.push(X, Y, Z); this.n.push(NX / l, NY / l, NZ / l); this.uv.push(k.uv[vi * 2], k.uv[vi * 2 + 1]); this.box.expandByPoint(_v.set(X, Y, Z));
      const s = S[vi] * shadeK, cc = col2 && S[vi] < 0.5 ? col2 : col, sb = col2 && S[vi] < 0.5 ? 1.9 : 1;
      this.c.push(cc.r * s * sb, cc.g * s * sb, cc.b * s * sb); this.w.push(Wt[vi] * sc);
    }
    for (let q = 0; q < k.i.length; q++) this.i.push(k.i[q] + base);
    this.v += P.length / 3;
  }
  geometry() {
    if (!this.v) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.w, 1));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
const _v = new THREE.Vector3();

/* =============================================================================================================
   the terrain: one surface for the reef flat, the wall and the sand flat. Each row (constant z) samples the seabed
   profile at equal steps of arc length, so the vertical wall gets as many vertices as the flats and no stretched
   triangles. On steep parts the surface is pushed in and out along its normal (ledges, bulges, gullies), except
   where a creature lives on the wall. UVs follow (z, arc length), so textures and normal maps work on the wall too.
   ============================================================================================================= */
export const TERRAIN = { x0: -58, x1: 128, z0: -58, z1: 100, ds: 1.0, dz: 1.0, cellZ: 40, cellS: 48 };
function steepAt(x, z) { const g = Math.abs(floorY(x + 0.25, z) - floorY(x - 0.25, z)) / 0.5; return ss(1.2, 3.5, g); }

export function buildTerrain(ctx, { W, tex, keepOut, aoAt }) {
  const { x0, x1, z0, z1, ds, dz } = TERRAIN, NZ = Math.round((z1 - z0) / dz) + 1, FX = 0.1;
  // arc length along each row, sampled finely, then inverted at equal steps
  const NFX = Math.round((x1 - x0) / FX) + 1, arc = new Float32Array(NFX), fy = new Float32Array(NFX);
  let M = 0; const rows = [];
  for (let r = 0; r < NZ; r++) {
    const z = z0 + r * dz; let s = 0;
    for (let i = 0; i < NFX; i++) { const x = x0 + i * FX, y = floorY(x, z); fy[i] = y; if (i) s += Math.hypot(FX, y - fy[i - 1]); arc[i] = s; }
    rows.push({ z, len: s }); if (s > M) M = s;
  }
  const NS = Math.ceil(M / ds) + 1;
  const P = new Float32Array(NZ * NS * 3), A = new Float32Array(NZ * NS), MX = new Float32Array(NZ * NS);
  for (let r = 0; r < NZ; r++) {
    const z = rows[r].z; let i = 0;
    for (let x = 0; x < NFX; x++) { const xx = x0 + x * FX, y = floorY(xx, z); fy[x] = y; arc[x] = x ? arc[x - 1] + Math.hypot(FX, y - fy[x - 1]) : 0; }
    const L = arc[NFX - 1];
    for (let k = 0; k < NS; k++) {
      const s = k / (NS - 1) * L; while (i < NFX - 2 && arc[i + 1] < s) i++;
      const f = (s - arc[i]) / Math.max(1e-6, arc[i + 1] - arc[i]); let x = x0 + (i + f) * FX, y = fy[i] + (fy[i + 1] - fy[i]) * f;
      const st = steepAt(x, z);
      if (st > 0.01) {   // relief on the wall: along the profile normal (nx, ny) in the x-y plane
        const ty = fy[i + 1] - fy[i], tl = Math.hypot(FX, ty), nx = -ty / tl, ny = FX / tl;
        let rel = (fbm2(y * 0.22, z * 0.18, 3, 61) - 0.5) * 2.2 + 0.9 * ss(0.55, 0.85, fbm2(y * 0.55 + 3, z * 0.045, 2, 62)) - 0.35;
        rel *= st * keepOut(x, y, z);
        x += nx * rel; y += ny * rel;
      }
      const q = (r * NS + k); P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z; A[q] = s;
      // rock vs sand: rock on steep ground and on the reef where the cover noise says so; sand on the flat and in channels
      const sk = sandK(x, z), cov = fbm2(x * 0.09, z * 0.09, 3, 5);
      MX[q] = Math.max(st, (1 - sk) * ss(0.4, 0.62, cov) * (x < 10 ? 0.35 : 1), y < -30 ? 1 : 0);
    }
  }
  // normals from the grid
  const Nn = new Float32Array(P.length), id = (r, k) => (Math.min(NZ - 1, Math.max(0, r)) * NS + Math.min(NS - 1, Math.max(0, k))) * 3;
  for (let r = 0; r < NZ; r++) for (let k = 0; k < NS; k++) {
    const a = id(r, k + 1), b = id(r, k - 1), c = id(r + 1, k), d = id(r - 1, k);
    const ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2], vx = P[c] - P[d], vy = P[c + 1] - P[d + 1], vz = P[c + 2] - P[d + 2];
    const nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;   // (row direction) x (arc direction): out of the rock
    const l = Math.hypot(nx, ny, nz) || 1, q = (r * NS + k) * 3; Nn[q] = nx / l; Nn[q + 1] = ny / l; Nn[q + 2] = nz / l;
  }

  // material: sand + rock blended by aMix (vertex), both through the same uv
  const mat = new THREE.MeshStandardMaterial({ map: tex.sand.map, normalMap: tex.sand.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92, metalness: 0, vertexColors: true });
  const rockU = { uRock: { value: tex.rock.map }, uRockN: { value: tex.rock.normal } };
  patchMat(mat, W, { key: 'terrain', extra: sh => {
    Object.assign(sh.uniforms, rockU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMix; varying float vMix;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRock, uRockN; varying float vMix;')
      .replace('#include <map_fragment>', `{ vec4 sc = texture2D(map, vMapUv); vec4 rc = texture2D(uRock, vMapUv * 0.62 + 0.31);
          float m = smoothstep(0.25, 0.75, vMix + (rc.r - 0.5) * 0.5);
          diffuseColor *= mix(sc, rc, m); }`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        'vec3 mapN = mix(texture2D( normalMap, vNormalMapUv ).xyz, texture2D( uRockN, vNormalMapUv * 0.62 + 0.31 ).xyz, smoothstep(0.25, 0.75, vMix)) * 2.0 - 1.0;'));
  } });

  // chunks: groups of rows (z) and arc ranges; triangles entirely deeper than -77 m are dropped (never seen)
  const chunks = [], RZ = TERRAIN.cellZ / dz, RS = TERRAIN.cellS / ds;
  for (let r0 = 0; r0 < NZ - 1; r0 += RZ) for (let k0 = 0; k0 < NS - 1; k0 += RS) {
    const r1 = Math.min(NZ - 1, r0 + RZ), k1 = Math.min(NS - 1, k0 + RS), nr = r1 - r0 + 1, nk = k1 - k0 + 1;
    const pos = new Float32Array(nr * nk * 3), nrm = new Float32Array(nr * nk * 3), uv = new Float32Array(nr * nk * 2), col = new Float32Array(nr * nk * 3), mx = new Float32Array(nr * nk), idx = [];
    for (let r = 0; r < nr; r++) for (let k = 0; k < nk; k++) {
      const q = (r0 + r) * NS + (k0 + k), o = r * nk + k;
      pos.set(P.subarray(q * 3, q * 3 + 3), o * 3); nrm.set(Nn.subarray(q * 3, q * 3 + 3), o * 3);
      uv[o * 2] = P[q * 3 + 2] * 0.4; uv[o * 2 + 1] = A[q] * 0.4; mx[o] = MX[q];
      const ao = aoAt(P[q * 3], P[q * 3 + 2], P[q * 3 + 1]), X = P[q * 3], Z = P[q * 3 + 2];
      const mk = sandK(X, Z) * ss(0.48, 0.6, fbm2(X * 0.11, Z * 0.11, 3, 71)) * 0.75;   // a green-brown cast under the seagrass meadows
      col[o * 3] = ao * (1 - 0.3 * mk); col[o * 3 + 1] = ao * (1 - 0.12 * mk); col[o * 3 + 2] = ao * (1 - 0.5 * mk);
    }
    for (let r = 0; r < nr - 1; r++) for (let k = 0; k < nk - 1; k++) {
      const a = r * nk + k, b = a + 1, c = a + nk, d = c + 1;
      if (pos[a * 3 + 1] < -77 && pos[b * 3 + 1] < -77 && pos[c * 3 + 1] < -77 && pos[d * 3 + 1] < -77) continue;
      idx.push(a, c, b, b, c, d);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMix', new THREE.BufferAttribute(mx, 1)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = 'terrain'; chunks.push(m);
  }
  // check that the triangle winding faces up (flip the whole set if not)
  return { chunks, mat };
}

/* =============================================================================================================
   palettes (sRGB hex; colours of living coral, sponges and fans)
   ============================================================================================================= */
const PAL = {
  branch: [0xc8a870, 0xa8c8e0, 0xb8a0d8, 0xa8c878, 0xe8dcc0, 0xd0b860, 0xc09080],
  table: [0xa89060, 0x88a8c0, 0xb89890, 0xa8a060, 0x98b8a0],
  brain: [0xc8b050, 0xa8a860, 0xb89a6a, 0xd8c890, 0xa890c0, 0xc0a080],
  boulder: [0xd0b058, 0xa888b0, 0xc8c0a8, 0xb89058, 0xc09080, 0x90b0c8],
  plate: [0x7c6448, 0x637c52, 0x8b7a5a],
  barrel: [0xa0482c, 0x8c3e2e, 0xb0603a],
  tubes: [0x9a50b0, 0xe0b830, 0x8048a0, 0xe08040, 0xd8d060],
  leather: [0xe8d8a8, 0xb8c890, 0xd8a8c0, 0xd8c890, 0xc0b0e0],
  whip: [0xd26a28, 0xc8a030, 0xb8302a],
  fan: [0x7d3c8c, 0xb32c20, 0xcf6a22, 0xc6a832, 0x9a4a96],
  rock: [0xc8bca8, 0xc8a8a0, 0xbcb4a4],
  grass: [0x84a040, 0x94aa48, 0x76923a, 0x9cae56]
};
const pick = (R, a) => { const c = lin(a[(R() * a.length) | 0]), k = 0.8 + R() * 0.35, l = (c.r + c.g + c.b) / 3, sat = 0.65 + R() * 0.3;   // a little duller and each colony its own shade
  return c.setRGB((l + (c.r - l) * sat) * k, (l + (c.g - l) * sat) * k, (l + (c.b - l) * sat) * k); };

/* =============================================================================================================
   build the whole reef
   ============================================================================================================= */
export function buildReef(ctx, { W, tex, A, pathD, pathEyeY, quality }) {
  const R = rng(1977), group = new THREE.Group(); group.name = 'reef'; const t0 = performance.now(), TT = [], mark = n => TT.push(n + ':' + Math.round(performance.now() - t0));
  const dens = 0.75 + 0.25 * quality;   // fewer small things at low quality (geometry is built once, never swapped)

  /* ---------- kits ---------- */
  const mk = lo => ({
    br: [0, 1, 2].map(i => kBranching(11 + i, lo ? { trunks: 5, depth: 1, sides: 3, len: 0.5 } : {})), brS: kBranching(21, { trunks: 5, depth: 1, len: 0.22, r: 0.04, spread: 0.35, sides: 3 }),
    finger: kBranching(31, { trunks: lo ? 5 : 7, depth: 0, len: 0.25, r: 0.05, spread: 0.3, tile: 3, sides: lo ? 3 : 4 }),
    table: [kTable(41, lo), kTable(42, lo)], brain: [kDome(51, 0, 0.14, 1, 0.72, lo), kDome(52, 0, 0.18, 1, 0.66, lo)], boulder: [kDome(61, 3, 0.18, lo ? 1 : 2, 0.8, lo), kDome(62, 3, 0.22, 1, 0.9, lo)],
    plates: [kPlates(71, lo), kPlates(72, lo)], rock: [kRock(81, 0.6, 6, true), kRock(82, 0.8, 6, true), kRock(83, 0.45, 6, true)], rubble: [kRubble(91), kRubble(92)],
    barrel: kBarrel(101, lo), tubes: [kTubes(111), kTubes(112)], leather: [kLeather(121, lo), kLeather(122, lo)], whips: [kWhips(131), kWhips(132)],
    grass: [kGrass(141, lo ? 8 : 14), kGrass(142, lo ? 10 : 18)], fan: kFan(), anemone: kAnemone(151)
  });
  const KH = mk(false), KL = mk(true); let K = KH; mark('kits');
  const KN = new Map(); for (const [set, tag] of [[KH, 'h'], [KL, 'l']]) for (const [k, v] of Object.entries(set)) (Array.isArray(v) ? v : [v]).forEach(q => KN.set(q, k + tag)); const KS = {};

  /* ---------- keep-out zones (creatures and hero pieces live there) ---------- */
  const st = n => A[n];
  const KEEP = [];   // [x, z, r] on the floor
  const keepP = (n, r, ahead = 0, right = 0) => { const a = st(n), fw = a.fwd, x = a.pos[0] + fw[0] * ahead - fw[2] * right, z = a.pos[2] + fw[2] * ahead + fw[0] * right; KEEP.push([x, z, r]); return [x, z]; };
  keepP('anemone', 1.0); keepP('octopus', 1.7); keepP('cleaning', 2.4); keepP('parrotfish', 2.6); keepP('crest', 1.6);
  keepP('sand', 5.5, 0.5, -2.6); keepP('sand', 2.5, 1.2, 2.2); keepP('sand', 2.5, -2.5, -1.2);   // garden eels, stingray resting spots
  // the moray's hole in the wall (same search the creature uses)
  const wz = st('wall').eye[2] + 3.5, wy = st('wall').eye[1] + 0.3; let mx = wallX(wz) - 3; for (let i = 0; i < 200; i++) { if (floorY(mx, wz) < wy) break; mx += 0.05; }
  const MORAY = [mx, wy, wz];
  const keepOut = (x, y, z) => { const d = Math.hypot(z - MORAY[2], (y - MORAY[1]) * 0.8); return ss(1.6, 3.2, d); };
  const blocked = (x, z, r) => { for (const [kx, kz, kr] of KEEP) if ((x - kx) ** 2 + (z - kz) ** 2 < (kr + r) ** 2) return true; return false; };

  /* ---------- cells ---------- */
  const CS = 30, cells = new Map();
  const cellOf = (x, z) => { const cx = Math.floor((x + 60) / CS), cz = Math.floor((z + 60) / CS), key = cx * 100 + cz;
    let c = cells.get(key); if (!c) { c = { cx: (cx + 0.5) * CS - 60, cz: (cz + 0.5) * CS - 60, hard: new Bucket(), soft: new Bucket(), fan: new Bucket() }; cells.set(key, c); } return c; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), T3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), NRM = new THREE.Vector3(), QY = new THREE.Quaternion();
  // AO splats on the seabed under everything placed (baked into the terrain's vertex colours)
  const AOS = [];
  function place(kind, kit, x, y, z, s, yaw, col, { tilt = 0.25, sy = 1, col2 = null, normal = null, ao = 1, shade = 1 } = {}) {
    NRM.set(0, 1, 0);
    if (normal) NRM.copy(normal); else { const e = 0.4; NRM.set(floorY(x - e, z) - floorY(x + e, z), 2 * e, floorY(x, z - e) - floorY(x, z + e)).normalize(); }
    Q.setFromUnitVectors(UP, NRM.lerp(UP, 1 - tilt).normalize()); QY.setFromAxisAngle(UP, yaw); Q.multiply(QY);
    M4.compose(T3.set(x, y, z), Q, S3.set(s, s * sy, s)); cellOf(x, z)[kind].add(kit, M4, col, col2, shade); { const n = KN.get(kit) || '?'; KS[n] = KS[n] || [0, 0]; KS[n][0]++; KS[n][1] += kit.tris; }
    if (ao > 0) AOS.push([x, z, s * ao]);
  }
  const g = (x, z) => floorY(x, z) - 0.04;

  /* ---------- hero pieces (fixed spots) ---------- */
  const heroes = {};
  // crest: the chromis' branching coral at the action point (they hide in it), a table coral beyond, the polyp boulder
  { const a = st('crest'); const x = a.pos[0], z = a.pos[2]; place('hard', K.br[0], x, g(x, z), z, 1.25, 0.3, lin(0xa4b6c0), { tilt: 0.1 });
    const fw = a.fwd; place('hard', K.table[0], x + fw[0] * 3.2 + fw[2] * 1.5, g(x + fw[0] * 3.2, z + fw[2] * 3.2), z + fw[2] * 3.2 - fw[0] * 1.5, 1.0, 1.1, lin(0x9c8c62), { tilt: 0.05 }); }
  // descent: a branching coral head for the chromis at the action point
  { const a = st('descent'); const x = a.pos[0], z = a.pos[2]; place('hard', K.br[1], x, g(x, z), z, 1.1, 1.7, lin(0xb59c74), { tilt: 0.1 }); place('hard', K.rock[0], x + 1.2, g(x + 1.2, z + 0.6) - 0.1, z + 0.6, 0.7, 0.4, lin(0xa89c8e)); }
  { const a = st('descent'); for (const [ah, rt] of [[3, 3.5], [7, -4], [10, 2.5], [1, -5.5], [12, 6]]) { const fw = a.fwd, x = a.eye[0] + fw[0] * ah - fw[2] * rt, z = a.eye[2] + fw[2] * ah + fw[0] * rt, y = floorY(x, z);
      if (blocked(x, z, 1)) continue; place('hard', K.boulder[(R() * 2) | 0], x, y - 0.08, z, 0.6 + R() * 0.4, R() * TAU, pick(R, PAL.boulder));
      place('hard', K.br[(R() * 3) | 0], x + 0.7, floorY(x + 0.7, z + 0.4) - 0.04, z + 0.4, 0.6 + R() * 0.3, R() * TAU, pick(R, PAL.branch));
      place('soft', K.leather[0], x - 0.6, floorY(x - 0.6, z - 0.5), z - 0.5, 0.6, R() * TAU, pick(R, PAL.leather), { tilt: 0 }); } }
  // anemone: the anemone itself, on a low rock, and a second chromis shelter ahead-left
  { const a = st('anemone'), x = a.pos[0], z = a.pos[2], y = a.pos[1] - 0.03, fy = floorY(x, z);
    // round 2: a coral-crusted rock lifts the anemone up close to the rider's eye (its top is the anchor point)
    place('hard', K.rock[1], x, fy - 0.1, z, 0.95, 0.4, lin(0xb0a090), { tilt: 0, sy: (y - fy + 0.18) / (0.95 * K.rock[1].h), ao: 1.3 });
    place('hard', K.brain[0], x - a.fwd[2] * 0.9, fy - 0.05, z + a.fwd[0] * 0.9, 0.55, 1.1, lin(0xc8b060));
    place('soft', K.leather[1], x + a.fwd[2] * 0.8 + a.fwd[0] * 0.5, fy + 0.2, z - a.fwd[0] * 0.8 + a.fwd[2] * 0.5, 0.7, 0.3, lin(0xb8a0d0), { tilt: 0 });
    place('soft', K.anemone, x, y, z, 1.0, 0, lin(0xd9c79a), { tilt: 0, col2: lin(0x8a2a4a), ao: 0.6 });
    const fw = a.fwd, sx = x + fw[0] * 1.8 + fw[2] * 2.2, sz = z + fw[2] * 1.8 - fw[0] * 2.2; place('hard', K.br[2], sx, g(sx, sz), sz, 1.0, 2.2, lin(0x8f6c9e), { tilt: 0.1 });
    heroes.anemone = new THREE.Vector3(x, y + 0.15, z); }
  // cleaning station: a coral bommie behind the turtle (away from the rider), crusted with sponges and small corals
  { const a = st('cleaning'), fw = a.fwd, x = a.pos[0] + fw[0] * 2.3, z = a.pos[2] + fw[2] * 2.3, y = floorY(x, z);
    place('hard', K.boulder[0], x, y - 0.15, z, 1.5, 0.5, lin(0xa98f5a), { tilt: 0, sy: Math.max(1.15, (a.pos[1] - 0.3 - y) / (1.5 * K.boulder[0].h)) });
    place('hard', K.rock[1], x - fw[2] * 1.4, y - 0.2, z + fw[0] * 1.4, 1.0, 1.2, lin(0xb4908e));
    place('hard', K.tubes[0], x + fw[2] * 0.9, y + 0.7, z - fw[0] * 0.9, 0.9, 0.2, lin(0x7a3f8a), { tilt: 0 });
    place('soft', K.leather[0], x - fw[2] * 0.6 - fw[0] * 0.5, y + 1.0, z + fw[0] * 0.6 - fw[2] * 0.5, 0.9, 0.9, lin(0xc8b890), { tilt: 0 });
    place('hard', K.brain[1], x + fw[2] * 1.9, floorY(x + fw[2] * 1.9, z - fw[0] * 1.9) - 0.05, z - fw[0] * 1.9, 0.6, 0.1, lin(0x8f8f55)); }
  // parrotfish: the boulder coral it bites (its top is at the stop's action point)
  { const a = st('parrotfish'), x = a.pos[0], z = a.pos[2], y = floorY(x, z), top = a.pos[1] - 0.04;
    place('hard', K.boulder[1], x, y - 0.06, z, 0.62, 0.7, lin(0xbba264), { tilt: 0, sy: (top - y + 0.06) / (0.62 * K.boulder[1].h) });
    place('hard', K.rubble[0], x + 1.3, y, z - 0.4, 1.2, 0, lin(0xd8d0c0), { ao: 0 }); place('hard', K.rubble[1], x - 0.8, y, z + 1.1, 1.0, 1, lin(0xd0c8b8), { ao: 0 }); }
  // octopus den: a horseshoe of rocks and a capstone behind the den mouth, a dark hollow, rubble all round
  { const a = st('octopus'), fw = a.fwd, x = a.pos[0], z = a.pos[2], y = a.pos[1], bx = x + fw[0] * 0.55, bz = z + fw[2] * 0.55;
    // round 2: a broad flat-topped rock ledge brings the den up near the rider's eye (wide enough for the octopus's hop to the right)
    { const lx = x - fw[2] * 0.5 + fw[0] * 0.2, lz = z + fw[0] * 0.5 + fw[2] * 0.2, fy = floorY(lx, lz);
      place('hard', K.rock[2], lx, fy - 0.1, lz, 1.55, 0.2, lin(0xa89c8e), { tilt: 0, sy: (y - fy + 0.12) / (1.55 * K.rock[2].h), ao: 1.2 }); }
    for (const [ah, rt, s, k] of [[0.5, 0.65, 0.5, 0], [0.75, -0.6, 0.55, 1], [1.0, 0.1, 0.6, 2]]) place('hard', K.rock[k], x + fw[0] * ah - fw[2] * rt, y - 0.05, z + fw[2] * ah + fw[0] * rt, s, ah * 3, lin(0xa89c8e), { tilt: 0.2 });
    place('hard', K.rock[2], bx, y + 0.42, bz, 0.72, 0.5, lin(0xb4908e), { tilt: 0, sy: 0.7 });
    // the hollow: a dark disc standing at the back of the den, facing the rider
    { const hk = new Geo(); for (let k = 0; k <= 12; k++) { const an = k / 12 * TAU; hk.v(Math.cos(an) * 0.3, 0.2 + Math.sin(an) * 0.18, 0, 0.5, 0.5, 0.05, 0); } const c0 = hk.v(0, 0.2, 0, 0.5, 0.5, 0.02, 0); for (let k = 0; k < 12; k++) hk.t(k, k + 1, c0); hk.finish();
      for (let q = 0; q < hk.n.length; q += 3) { hk.n[q] = 0; hk.n[q + 1] = 0; hk.n[q + 2] = 1; }
      M4.compose(T3.set(bx - fw[0] * 0.05, y - 0.02, bz - fw[2] * 0.05), Q.setFromAxisAngle(UP, Math.atan2(-fw[0], -fw[2])), S3.set(1, 1, 1)); cellOf(bx, bz).hard.add(hk, M4, lin(0x202020)); }
    for (let i = 0; i < 7; i++) { const an = R() * TAU, d = 1.2 + R() * 2.5, rx = x + Math.cos(an) * d, rz = z + Math.sin(an) * d; if (pathD(rx, rz) < 1.5) continue; place('hard', K.rubble[i % 2], rx, floorY(rx, rz), rz, 1 + R() * 0.6, R() * TAU, pick(R, PAL.rock), { ao: 0 }); }
    heroes.den = new THREE.Vector3(x, y + 0.25, z); }

  /* ---------- the reef flat: a jittered grid, denser close to the route ---------- */
  let nPlaced = 0;
  for (let gx = -40; gx < 104; gx += 1.1) for (let gz = -44; gz < 92; gz += 1.1) {
    const x = gx + (R() - 0.5) * 0.9, z = gz + (R() - 0.5) * 0.9, d = pathD(x, z);
    if (d > 26 && R() > 0.05) continue; if (d > 16 && R() > 0.12) continue; if (d > 12 && R() > 0.3) continue; if (d > 7 && R() > 0.62) continue; if (R() > dens) continue;
    K = d < 3 ? KH : KL;
    if (x > wallX(z) - 0.8) continue;
    const y = floorY(x, z), sk = sandK(x, z), clr = pathEyeY(x, z) - y;     // room under the route here
    let hmax = d < 3.2 ? clr - 1.1 : d < 6 ? clr - 0.4 : 9;
    if (hmax < 0.15) continue;
    const r0 = R();
    if (sk > 0.55) {                                   // the sand flat: seagrass meadows, the odd coral head
      if (blocked(x, z, 0.4)) continue;
      const meadow = fbm2(x * 0.11, z * 0.11, 3, 71);
      if (meadow > 0.56) { for (let k = 0; k < (d < 12 ? 3 : 1); k++) { const ox = x + (R() - 0.5) * 1.0, oz = z + (R() - 0.5) * 1.0; place('soft', K.grass[(R() * 2) | 0], ox, floorY(ox, oz) - 0.02, oz, 0.9 + R() * 0.6, R() * TAU, pick(R, PAL.grass), { tilt: 0.6, ao: 0 }); } }
      else if (r0 < 0.035 && d > 4) { place('hard', K.boulder[(R() * 2) | 0], x, y - 0.1, z, 0.6 + R() * 0.7, R() * TAU, pick(R, PAL.boulder)); place('hard', K.br[(R() * 3) | 0], x + 0.8, floorY(x + 0.8, z) - 0.05, z + 0.3, 0.6, R() * TAU, pick(R, PAL.branch)); }
      else if (r0 < 0.08) place('hard', K.rubble[(R() * 2) | 0], x, y, z, 0.8 + R() * 0.6, R() * TAU, pick(R, PAL.rock), { ao: 0 });
      continue;
    }
    const cov = fbm2(x * 0.09, z * 0.09, 3, 5) + (x > 15 && x < 40 ? 0.08 : 0) - (x < 10 ? 0.2 : 0) + (x > 70 ? 0.05 : 0) - sk * 0.4;
    if (blocked(x, z, 0.6)) continue;
    if (cov < (d < 12 ? 0.38 : 0.47)) {                                  // sand channels and rubble between the coral
      if (r0 < 0.22) place('hard', K.rubble[(R() * 2) | 0], x, y, z, 0.8 + R() * 0.7, R() * TAU, pick(R, PAL.rock), { ao: 0 });
      else if (r0 < 0.3) place('hard', K.rock[(R() * 3) | 0], x, y - 0.1, z, 0.25 + R() * 0.4, R() * TAU, pick(R, PAL.rock));
      continue;
    }
    // what grows here: crest (x 15..40) is branching and table country; deeper reef is mixed; near the lip plates, fans and whips
    const lip = wallX(z) - x, zone = x < 14 ? 0 : x < 40 ? 1 : lip < 7 ? 3 : 2, w = R();
    let kind = 'hard', kit, s, col, sy = 1, opt = {};
    if (zone === 1 && w < 0.38) { kit = K.br[(R() * 3) | 0]; s = 0.7 + R() * 0.8; col = pick(R, PAL.branch); }
    else if (zone === 1 && w < 0.47) { kit = K.table[(R() * 2) | 0]; s = 0.5 + R() * 0.8; col = pick(R, PAL.table); opt.tilt = 0.12; }
    else if (zone === 3 && w < 0.25) { kit = K.boulder[(R() * 2) | 0]; s = 0.5 + R() * 0.7; col = pick(R, PAL.boulder); }
    else if (zone === 3 && w < 0.42) { kind = 'fan'; kit = K.fan; s = 0.6 + R() * 0.8; col = pick(R, PAL.fan); opt = { tilt: 0, ao: 0.3 }; }
    else if (zone === 3 && w < 0.55) { kind = 'soft'; kit = K.whips[(R() * 2) | 0]; s = 0.8 + R() * 0.5; col = pick(R, PAL.whip); opt = { tilt: 0.1, ao: 0.2 }; }
    else if (w < 0.12) { kit = K.brain[(R() * 2) | 0]; s = 0.35 + R() * 0.5; col = pick(R, PAL.brain); }
    else if (w < 0.22) { kit = K.boulder[(R() * 2) | 0]; s = 0.4 + R() * 0.7; col = pick(R, PAL.boulder); }
    else if (w < 0.48) { kit = K.br[(R() * 3) | 0]; s = 0.5 + R() * 0.7; col = pick(R, PAL.branch); }
    else if (w < 0.56) { kit = K.finger; s = 0.6 + R() * 0.6; col = pick(R, PAL.boulder); }
    else if (w < 0.64) { kit = K.table[(R() * 2) | 0]; s = 0.4 + R() * 0.5; col = pick(R, PAL.table); opt.tilt = 0.15; }
    else if (w < 0.71) { kind = 'soft'; kit = K.leather[(R() * 2) | 0]; s = 0.6 + R() * 0.8; col = pick(R, PAL.leather); }
    else if (w < 0.77) { kit = R() < 0.4 ? K.barrel : K.tubes[(R() * 2) | 0]; s = 0.5 + R() * 0.6; col = pick(R, kit === K.barrel ? PAL.barrel : PAL.tubes); opt.tilt = 0.1; }
    else if (w < 0.83) { kind = 'fan'; kit = K.fan; s = 0.4 + R() * 0.6; col = pick(R, PAL.fan); opt = { tilt: 0, ao: 0.3 }; }
    else if (w < 0.9) { kind = 'soft'; kit = K.whips[(R() * 2) | 0]; s = 0.6 + R() * 0.4; col = pick(R, PAL.whip); opt = { tilt: 0.1, ao: 0.2 }; }
    else { kit = K.rock[(R() * 3) | 0]; s = 0.4 + R() * 0.7; col = pick(R, PAL.rock); }
    const h = (kit.h || 1) * s; if (h > hmax) s *= hmax / h;
    if (s < 0.12) continue;
    place(kind, kit, x, y - 0.03 * s, z, s, R() * TAU, col, { sy, ...opt }); nPlaced++;
    // a few small companions crowd around big colonies
    if (K === KH && R() < 0.12 && d > 2.5) { const ox = x + (R() - 0.5) * 1.2, oz = z + (R() - 0.5) * 1.2; if (!blocked(ox, oz, 0.3)) place('hard', R() < 0.5 ? K.brS : K.brain[0], ox, floorY(ox, oz) - 0.03, oz, 0.25 + R() * 0.3, R() * TAU, pick(R, R() < 0.5 ? PAL.branch : PAL.brain)); }
  }

  /* ---------- the wall: plates jutting out like shelves, fans standing out into the current, sponges and whips on ledges ---------- */
  const wallItems = [];
  const faceAt = (y, z) => { let a = wallX(z) - 4, b = wallX(z) + 9; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (floorY(m, z) > y) a = m; else b = m; } return (a + b) / 2; };
  const NW = new THREE.Vector3();
  for (let z = -40; z < 92; z += 0.95) for (let y = -11.5; y > -40; y -= 1.0) {
    const zz = z + (R() - 0.5) * 0.9, yy = y + (R() - 0.5) * 0.9, near = Math.abs(zz - 26) < 20 ? (yy > -27 ? 1.0 : 0.5) : 0.22;   // densest along the wall stop
    if (R() > near * dens) continue;
    const x = faceAt(yy, zz); if (steepAt(x, zz) < 0.5) continue;
    K = pathD(x, zz) < 10 && yy > -24 ? KH : KL;
    if (keepOut(x, yy, zz) < 0.9) continue;
    // where the terrain really is (same relief as the terrain mesh), and its normal
    const e = 0.3, xa = faceAt(yy + e, zz), xb = faceAt(yy - e, zz); NW.set(2 * e, xb - xa, 0).normalize(); if (NW.x < 0) NW.negate();
    const rel = ((fbm2(yy * 0.22, zz * 0.18, 3, 61) - 0.5) * 2.2 + 0.9 * ss(0.55, 0.85, fbm2(yy * 0.55 + 3, zz * 0.045, 2, 62)) - 0.35) * steepAt(x, zz) * keepOut(x, yy, zz);
    const px = x + NW.x * rel - 0.05, py = yy + NW.y * rel;
    const w = R();
    if (w < 0.2) place('hard', K.plates[(R() * 2) | 0], px, py, zz, 0.5 + R() * 0.5, R() * TAU, pick(R, PAL.plate), { normal: _v.set(1, 0.35, 0).normalize(), tilt: 0.75, ao: 0 });
    else if (w < 0.52) place('fan', K.fan, px + 0.05, py - 0.1, zz, 0.7 + R() * 1.0, Math.PI / 2 + (R() - 0.5) * 0.5, pick(R, PAL.fan), { normal: _v.set(1, 0.6, 0).normalize(), tilt: 0.45, ao: 0 });
    else if (w < 0.64) place('hard', R() < 0.5 ? K.barrel : K.tubes[(R() * 2) | 0], px, py, zz, 0.5 + R() * 0.6, R() * TAU, pick(R, R() < 0.5 ? PAL.barrel : PAL.tubes), { normal: _v.set(1, 0.8, 0).normalize(), tilt: 0.4, ao: 0 });
    else if (w < 0.74) place('soft', K.whips[(R() * 2) | 0], px, py, zz, 0.8 + R() * 0.6, R() * TAU, pick(R, PAL.whip), { normal: _v.set(1, 0.5, 0).normalize(), tilt: 0.6, ao: 0 });
    else if (w < 0.84) place('soft', K.leather[(R() * 2) | 0], px, py, zz, 0.6 + R() * 0.6, R() * TAU, pick(R, PAL.leather), { normal: _v.set(1, 0.9, 0).normalize(), tilt: 0.5, ao: 0 });
    else place('hard', K.rock[(R() * 3) | 0], px - 0.1, py, zz, 0.4 + R() * 0.6, R() * TAU, pick(R, PAL.rock), { normal: _v.set(1, 0.3, 0).normalize(), tilt: 0.5, ao: 0 });
    wallItems.push(1);
  }
  // the wall stop's big red sea fan (the torch shows its true colour) and orange sponges near it
  { const zz = st('wall').eye[2] + 8.5, yy = st('wall').eye[1] + 0.8, x = faceAt(yy, zz);
    place('fan', K.fan, x + 0.1, yy - 0.2, zz, 1.9, Math.PI / 2 + 0.25, lin(0xc0281c), { normal: _v.set(1, 0.4, 0).normalize(), tilt: 0.35, ao: 0 });
    place('hard', K.barrel, faceAt(yy - 1.4, zz - 1.5) - 0.1, yy - 1.4, zz - 1.5, 0.9, 0.3, lin(0xc05a2a), { normal: _v.set(1, 0.7, 0).normalize(), tilt: 0.4, ao: 0 });
    place('hard', K.tubes[1], faceAt(yy + 1.1, zz + 1.8) - 0.1, yy + 1.1, zz + 1.8, 1.1, 0.3, lin(0xd06a30), { normal: _v.set(1, 0.7, 0).normalize(), tilt: 0.4, ao: 0 });
    heroes.redFan = new THREE.Vector3(x + 0.6, yy + 0.7, zz); }

  // round 2: a proper seagrass meadow in front of the rider at the sand stop (garden eels and stingray spots kept clear)
  { const a = st('sand'), e = a.eye, fw = a.fwd; K = KH;
    for (let i = 0; i < 520; i++) { const ah = 1 + R() * 10, rt = (R() - 0.5) * 16, x = e[0] + fw[0] * ah - fw[2] * rt, z = e[2] + fw[2] * ah + fw[0] * rt;
      if (sandK(x, z) < 0.5 || blocked(x, z, 0.25) || fbm2(x * 0.5, z * 0.5, 2, 77) < 0.42) continue;
      place('soft', K.grass[i % 2], x, floorY(x, z) - 0.02, z, 1.0 + R() * 0.5, R() * TAU, pick(R, PAL.grass), { tilt: 0.6, ao: 0 }); } }
  // round 2: big plate-coral shelves and sponges right beside the rider on the wall
  { const e = st('wall').eye;
    for (let i = 0; i < 45; i++) { const zz = e[2] - 6 + R() * 22, yy = e[1] + 3 - R() * 9, x = faceAt(yy, zz), w = R();
      if (keepOut(x, yy, zz) < 0.9) continue;
      if (w < 0.3) place('hard', KH.plates[i % 2], x - 0.1, yy, zz, 0.6 + R() * 0.5, R() * TAU, pick(R, PAL.plate), { normal: _v.set(1, 0.3, 0).normalize(), tilt: 0.8, ao: 0 });
      else if (w < 0.65) place('fan', KH.fan, x + 0.05, yy - 0.1, zz, 0.9 + R() * 1.0, Math.PI / 2 + (R() - 0.5) * 0.6, pick(R, PAL.fan), { normal: _v.set(1, 0.6, 0).normalize(), tilt: 0.45, ao: 0 });
      else if (w < 0.85) place('hard', R() < 0.5 ? KH.barrel : KH.tubes[i % 2], x - 0.05, yy, zz, 0.6 + R() * 0.6, R() * TAU, pick(R, R() < 0.5 ? PAL.barrel : PAL.tubes), { normal: _v.set(1, 0.8, 0).normalize(), tilt: 0.4, ao: 0 });
      else place('soft', KH.leather[i % 2], x - 0.05, yy, zz, 0.7 + R() * 0.5, R() * TAU, pick(R, PAL.leather), { normal: _v.set(1, 0.9, 0).normalize(), tilt: 0.5, ao: 0 }); } }
  mark('placed');
  /* ---------- AO splat grid for the seabed ---------- */
  const AOG = 0.5, ax0 = -60, az0 = -60, AW = Math.ceil(190 / AOG), AH = Math.ceil(165 / AOG), aog = new Float32Array(AW * AH).fill(1);
  for (const [x, z, r] of AOS) { const rr = r * 1.25 + 0.25, i0 = Math.max(0, Math.floor((x - rr - ax0) / AOG)), i1 = Math.min(AW - 1, Math.ceil((x + rr - ax0) / AOG)), j0 = Math.max(0, Math.floor((z - rr - az0) / AOG)), j1 = Math.min(AH - 1, Math.ceil((z + rr - az0) / AOG));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(ax0 + i * AOG - x, az0 + j * AOG - z) / rr; if (d < 1) aog[j * AW + i] *= 1 - 0.45 * (1 - d * d); } }
  const aoAt = (x, z, y) => { const i = Math.round((x - ax0) / AOG), j = Math.round((z - az0) / AOG); let a = (i >= 0 && j >= 0 && i < AW && j < AH) ? aog[j * AW + i] : 1;
    a *= 0.8 + 0.2 * fbm2(x * 0.3, z * 0.3, 2, 81);  // soft mottling
    if (y < -20) a *= 0.75 + 0.25 * ss(-60, -20, y); return Math.max(0.35, a); };

  /* ---------- terrain ---------- */
  mark('ao'); const terr = buildTerrain(ctx, { W, tex, keepOut, aoAt }); mark('terrain');

  /* ---------- materials for the merged reef ---------- */
  const hardM = patchMat(new THREE.MeshStandardMaterial({ map: tex.atlas.map, normalMap: tex.atlas.normal, normalScale: new THREE.Vector2(1.2, 1.2), vertexColors: true, roughness: 0.82, metalness: 0 }), W, { key: 'hard' });
  const softM = patchMat(new THREE.MeshStandardMaterial({ map: tex.atlas.map, normalMap: tex.atlas.normal, vertexColors: true, roughness: 0.7, metalness: 0, side: THREE.DoubleSide }), W, { key: 'soft', sway: true });
  const fanM = patchMat(new THREE.MeshStandardMaterial({ map: tex.fan, vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.45 }), W, { key: 'fan', sway: true });

  const CELLS = []; let tris = 0;
  for (const c of cells.values()) {
    const meshes = [];
    for (const [k, m] of [['hard', hardM], ['soft', softM], ['fan', fanM]]) { const geo = c[k].geometry(); if (!geo) continue; const mesh = new THREE.Mesh(geo, m); mesh.name = 'reef-' + k; meshes.push(mesh); tris += geo.index.count / 3; }
    if (!meshes.length) continue;
    const grp = new THREE.Group(); meshes.forEach(m => grp.add(m)); group.add(grp);
    const box = new THREE.Box3(); for (const k of ['hard', 'soft', 'fan']) if (c[k].v) box.union(c[k].box);
    const sph = new THREE.Sphere(); box.getBoundingSphere(sph);
    CELLS.push({ obj: grp, c: sph.center.clone(), r: sph.radius });
  }
  for (const m of terr.chunks) { group.add(m); CELLS.push({ obj: m, c: m.geometry.boundingSphere.center.clone(), r: m.geometry.boundingSphere.radius }); }

  return { group, cells: CELLS, heroes, mats: { hardM, softM, fanM, terrain: terr.mat }, kits: K, stats: { KS, reefTris: tris, placed: nPlaced, wall: wallItems.length, TT: TT.join(' ') + ' meshes:' + Math.round(performance.now() - t0), kitTris: Object.fromEntries(Object.entries(KH).map(([k, v]) => [k, Array.isArray(v) ? v.map(q => q.tris) : v.tris])) }, moray: MORAY };
}

/* =============================================================================================================
   interactive hero pieces
   ============================================================================================================= */
// A giant clam: two fluted shell valves hinged at the bottom and the bright mantle between them. setClosed(true) makes it
// close slowly (as clams do when a shadow passes over them); it opens again by itself.
export function buildClam(W, tex, pos, yaw) {
  const grp = new THREE.Group(); grp.position.copy(pos); grp.rotation.y = yaw;
  const shellM = patchMat(new THREE.MeshStandardMaterial({ map: tex.atlas.map, normalMap: tex.atlas.normal, vertexColors: true, roughness: 0.75 }), W, { key: 'clam' });
  const mantleM = patchMat(new THREE.MeshStandardMaterial({ map: tex.atlas.map, vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), W, { key: 'mantle' });
  function valve(side) {
    const g = new Geo(), U = 16, V = 7;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const u = i / U, v = j / V, a = (u - 0.5) * Math.PI * 0.92, fl = Math.abs(Math.sin(u * Math.PI * 5));   // five big radial flutes
      const rim = 1 + 0.07 * fl * v;
      const x = Math.sin(a) * 0.38 * v * rim, y = Math.cos(a) * 0.32 * v * rim, z = side * (0.01 + (0.13 + 0.04 * fl) * Math.sin(v * Math.PI * 0.62) * (0.55 + 0.45 * Math.cos(a)));
      const [tu, tv] = atlasUV(2, u, v); g.v(x, y, z, tu, tv, 0.6 + 0.45 * v, 0);
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; if (side > 0) g.q(a, a + 1, b + 1, b); else g.q(a, b, b + 1, a + 1); }
    g.finish(); const bk = new Bucket(); bk.add(g, new THREE.Matrix4(), lin(0xd8d0bc)); return new THREE.Mesh(bk.geometry(), shellM);
  }
  const vA = valve(1), vB = valve(-1); grp.add(vA, vB);
  // mantle: a wavy band along the gape, patterned blue-teal with pale spots (shade < 0.5 = second colour)
  const g = new Geo(), U = 28, KK = 4; for (let i = 0; i <= U; i++) { const u = i / U, a = (u - 0.5) * Math.PI * 0.9, wv = 0.012 * Math.sin(u * 46); for (let k = 0; k <= KK; k++) { const s = k / KK - 0.5, e = 1 - Math.abs(s) * 2;
    const [tu, tv] = atlasUV(7, u, k / KK); const spot = Math.sin(u * 70) * Math.sin(s * 19 + 1) > 0.55;
    g.v(Math.sin(a) * (0.37 + wv), Math.cos(a) * 0.31 + 0.005 + 0.025 * e + wv, s * 0.36 * (0.75 + 0.25 * Math.cos(a)), tu, tv, spot ? 0.45 : (0.8 + 0.3 * e), 0); } }
  for (let i = 0; i < U; i++) for (let k = 0; k < KK; k++) { const a = i * (KK + 1) + k, b = a + KK + 1; g.q(a, b, b + 1, a + 1); }
  g.finish(true); const bk = new Bucket(); bk.add(g, new THREE.Matrix4(), lin(0x2a7fa8), lin(0x9fe3d8)); const mantle = new THREE.Mesh(bk.geometry(), mantleM); grp.add(mantle);
  let open = 1, want = 1, timer = 0;
  return {
    obj: grp,
    setClosed() { want = 0; timer = 6; },
    update(dt) {
      if (timer > 0) { timer -= dt; if (timer <= 0) want = 1; }
      open += (want - open) * Math.min(1, dt * (want < open ? 1.6 : 0.35));   // closes in about a second, opens slowly
      const a = 0.015 + 0.1 * open; vA.rotation.x = a; vB.rotation.x = -a; mantle.scale.set(0.97, 0.85 + 0.15 * open, 0.12 + 0.88 * open); mantle.position.y = -0.05 * (1 - open);
    }
  };
}

// A coral head covered in long-stalked polyps. setOut(true) makes them stretch out (slowly) and wave; they draw back in
// after a while, or at once if the rider rushes past.
export function buildPolypCoral(W, tex, pos, quality) {
  const grp = new THREE.Group(); grp.position.copy(pos);
  // the head itself (a dome, the polyps cover it)
  const dome = kDome(301, 3, 0.06, 1, 0.8), bk = new Bucket(); bk.add(dome, new THREE.Matrix4().makeScale(0.5, 0.5, 0.5), lin(0x8a8a5a));
  const head = new THREE.Mesh(bk.geometry(), patchMat(new THREE.MeshStandardMaterial({ map: tex.atlas.map, normalMap: tex.atlas.normal, vertexColors: true, roughness: 0.8 }), W, { key: 'polyphead' }));
  grp.add(head);
  // one polyp: a stalk and a crown of 6 tentacles (local +y out of the coral)
  const pg = new Geo(), tip = new THREE.Vector3(0, 1, 0);
  const ring = tube(pg, new THREE.Vector3(0, 0, 0), tip, 0.09, 0.07, 5, 5, 0.6, 0.9, 0, 0.3); void ring;
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, d = new THREE.Vector3(Math.cos(a) * 0.9, 0.6, Math.sin(a) * 0.9).normalize(); const r2 = tube(pg, tip, tip.clone().addScaledVector(d, 0.42), 0.04, 0.022, 3, 7, 1.0, 1.25, 0.3, 0.6); cap(pg, r2, 3, tip.clone().addScaledVector(d, 0.47), 7, 1.3, 0.6); }
  pg.finish();
  const geo = new THREE.BufferGeometry(); const n = Math.round(200 + 100 * quality);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pg.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(pg.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(pg.uv, 2));
  const c = lin(0x9bc07a); geo.setAttribute('color', new THREE.Float32BufferAttribute(pg.s.flatMap(s => [c.r * s, c.g * s * 1.05, c.b * s]), 3));
  geo.setAttribute('aSway', new THREE.Float32BufferAttribute(pg.w.map(w => w * 0.04), 1)); geo.setIndex(pg.i);
  const uExt = { value: 0.15 };
  const mat = patchMat(new THREE.MeshStandardMaterial({ map: tex.atlas.map, vertexColors: true, roughness: 0.6 }), W, { key: 'polyp', sway: true, extra: sh => {
    sh.uniforms.uExt = uExt;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uExt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y *= mix(0.08, 1.0, uExt); transformed.xz *= mix(0.55, 1.0, uExt);');
  } });
  const im = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const R = rng(303); let k = 0;
  for (let i = 0; i < n * 3 && k < n; i++) {
    // points on the dome surface (sampled from the head geometry's upper part)
    const th = Math.acos(1 - R() * 1.05), ph = R() * TAU; N.set(Math.sin(th) * Math.cos(ph), Math.cos(th) * 0.8, Math.sin(th) * Math.sin(ph)); if (N.y < 0.05) continue;
    const lump = 1 + 0.06 * (vnoise(N.x * 2.2, N.z * 2.2 + N.y * 1.7, 301) - 0.5) * 2;
    P.set(N.x * 0.5 * lump, N.y * 0.5 * lump + 0.03, N.z * 0.5 * lump); N.normalize();
    Q.setFromUnitVectors(UP, N); const s = 0.045 + R() * 0.02; M.compose(P, Q, S.set(s * 0.8, s * 1.7, s * 0.8)); im.setMatrixAt(k++, M);
  }
  im.count = k; im.computeBoundingSphere(); grp.add(im);
  let out = 0, want = 0, hold = 0;
  return {
    obj: grp, tris: (pg.i.length / 3) * k,
    setOut() { want = 1; hold = 30; },
    update(dt, rush) {
      if (hold > 0) { hold -= dt; if (hold <= 0) want = 0; }
      if (rush) want = 0;
      out += (want - out) * Math.min(1, dt * (want > out ? 0.55 : 1.2));
      uExt.value = 0.15 + 0.85 * out;
    }
  };
}

// The mooring line at the first stop: a buoy at the surface, a rope to a block on the sand, red floats every metre.
// The floats are the same red; the water takes the red out of the light on the way down, so the deep ones look brown-grey.
export function buildMooring(W, tex, top, bottomY) {
  const b = new Bucket(), M = new THREE.Matrix4();
  const rope = new Geo(); tube(rope, new THREE.Vector3(0, bottomY + 0.35, 0), new THREE.Vector3(0, -0.15, 0), 0.012, 0.012, 5, 7, 0.9, 0.9, 0, 0, 6); rope.finish(); b.add(rope, M.identity(), lin(0xe8e2d0));
  const ball = kSphere(7);   // a smooth round float
  const floats = [];
  for (let y = -0.7; y > bottomY + 0.6; y -= 1.0) { M.compose(new THREE.Vector3(0, y - 0.07, 0), new THREE.Quaternion(), new THREE.Vector3(0.09, 0.11, 0.09)); b.add(ball, M, lin(0xd01810)); floats.push(y); }
  // the buoy at the surface (white with an orange band, seen as a silhouette against the bright window)
  M.compose(new THREE.Vector3(0, -0.2, 0), new THREE.Quaternion(), new THREE.Vector3(0.26, 0.22, 0.26)); b.add(ball, M, lin(0xf0f0ea));
  // the block on the sand
  const blk = new Geo(); { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let y of [0, 1]) for (const [x, z] of s) blk.v(x * 0.3, bottomY + y * 0.35, z * 0.3, ...atlasUV(6, (x + 1) / 2, y), y ? 0.9 : 0.6, 0);
    blk.q(4, 7, 6, 5); for (let k = 0; k < 4; k++) { const a = k, c = (k + 1) % 4; blk.q(a, a + 4, c + 4, c); } blk.finish(); }
  b.add(blk, M.identity(), lin(0x8a8a80));
  const mat = patchMat(new THREE.MeshStandardMaterial({ map: tex.atlas.map, vertexColors: true, roughness: 0.55 }), W, { key: 'mooring' });
  const mesh = new THREE.Mesh(b.geometry(), mat); mesh.position.copy(top); mesh.name = 'mooring';
  return { obj: mesh, floats, deepest: new THREE.Vector3(top.x, top.y + floats[floats.length - 1], top.z) };
}

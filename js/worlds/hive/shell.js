// The wooden hive: weathered painted boxes, landing board, frames, inner cover, stand. Boards have soft edges, real grain and baked
// shade and sun (rays are cast against the boards once, while loading). Wax bits and brown propolis sit in the joints.
import * as THREE from 'three';
import { HIVE as H, LIGHT, lowerEdge } from './anchors.js';
import { LIGHT_GLSL, END } from './glsl.js';
import { combEdges } from './comb.js';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const VS = /* glsl */`attribute vec3 aT; attribute vec4 aK; attribute vec3 aCol; varying vec3 vP, vN, vT, vC; varying vec2 vU; varying vec4 vK;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; vT = aT; vU = uv; vK = aK; vC = aCol; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = /* glsl */`precision highp float; ${LIGHT_GLSL}
uniform sampler2D tC, tN, tMo; uniform vec4 uM;    // uM: normal strength, shine, wax (1) or wood (0), wear of the paint (0..1)
varying vec3 vP, vN, vT, vC; varying vec2 vU; varying vec4 vK;     // vK: shade, sun, light through, -
void main(){
  vec3 Vv = vP - cameraPosition; float dist = length(Vv); Vv /= dist; vec3 N = normalize(gl_FrontFacing ? vN : -vN), T = normalize(vT - N * dot(vT, N)), B = cross(N, T); vec3 tn = texture2D(tN, vU).xyz, mo = texture2D(tMo, vP.xy * 0.021 + vP.zz * vec2(0.017, 0.013)).rgb; float nf = 1.0 - ss(10.0, 45.0, dist);
  vec3 alb; float h = tn.z; vec3 n = N; // h of the paint: how much paint is left

  if (uM.z > 0.5) { alb = vC; n = normalize(N - (T * (tn.x - 0.5) + B * (tn.y - 0.5)) * 1.1 * nf); }
  else { alb = texture2D(tC, vU).rgb; if (uM.w < -0.5) alb = mix(vec3(dot(alb, vec3(0.33))) * vec3(1.28, 1.08, 0.84), alb, 0.55) * 1.10; if (uM.w > 0.5) { // scanned old paint: chips and cracks are in the texture; here come worn board edges, rain dirt low down, and the brown varnish thousands of feet leave around the door
      float lo = ss(11.0, -1.0, vP.y), ed = ss(0.15, 0.85, vK.w + 0.35 * (mo.b - 0.5)); alb = mix(alb, vec3(0.50, 0.425, 0.335) * (0.75 + 0.5 * mo.g), ed * 0.75); alb *= mix(vec3(1.0), vec3(0.74, 0.67, 0.55), lo * (0.25 + 0.55 * mo.g));
      vec2 dq = vec2(max(abs(vP.x) - 21.0, 0.0), max(abs(vP.y - 2.6) - 2.6, 0.0)); float st = exp(-dot(dq, dq) / (0.9 + 3.0 * mo.b)) * step(-2.4, vP.z) * ss(0.12, 0.62, mo.g + 0.45 * mo.b); alb = mix(alb, alb * vec3(0.62, 0.40, 0.22), st * 0.9); alb *= 0.93; } alb *= alb * vC * (0.86 + 0.28 * mo.g); n = normalize(N + (T * (tn.x * 2.0 - 1.0) + B * (tn.y * 2.0 - 1.0)) * uM.x * nf); }
  float ins = isIn(vP - N * 0.0 + vec3(0.0, 0.02, 0.0)), ao = vK.x; vec3 E, F, col = vec3(0.0);
  if (ins < 1.0) { vec3 L = uSunC * max(dot(n, uSun), 0.0) * vK.y + mix(uGndC, uSkyC, 0.5 + 0.5 * n.y) * ao * 0.95; vec3 Hh = normalize(uSun - Vv); col = alb * L + uSunC * vK.y * uM.y * pow(max(dot(n, Hh), 0.0), 22.0) * 0.25 * nf; if (uM.z > 0.5) col += alb * alb * uSunC * 0.35 * vK.z * vK.y; }
  if (ins > 0.0) { vec3 e1 = entrance(vP, n, 0.12, E), e2 = fillL(vP, n, 0.12, F); vec3 L = ambIn(vP, n) * ao + (e1 + e2) * mix(ao, 1.0, 0.45) + uSunC * vK.y * slotSun(vP) * max(dot(n, uSun), 0.0); { vec3 bd = vec3(clamp(vP.x, -18.0, 18.0), 0.0, -5.0) - vP; float b2 = dot(bd, bd); L += vec3(1.0, 0.80, 0.52) * 9.0 / (16.0 + b2) * wrp(dot(n, bd / sqrt(b2 + 0.01)), 0.5) * ss(-0.5, 1.5, vP.y) * mix(ao, 1.0, 0.5); }
    vec3 ci = alb * (L + alb * L * (1.0 - ao) * 0.7);
    if (uM.z > 0.5) { ci += alb * alb * vec3(1.35, 1.0, 0.62) * through(vP) * vK.z * 0.75; vec3 H1 = normalize(F - Vv); ci += uFill * 0.22 * pow(max(dot(n, H1), 0.0), 26.0) * nf / (1.0 + dist * dist / 85.0); }
    col = mix(col, ci, ins); }
  gl_FragColor = vec4(fogMix(col, vP, ins), 1.0); ${END} }`;

export function buildShell(ctx, U, T) {
  const group = new THREE.Group(); group.name = 'hive'; const R = rng(11), boxes = [];
  const bags = {}; const bag = k => bags[k] || (bags[k] = { p: [], n: [], u: [], t: [], c: [], k: [], i: [] });
  // one board: [x0, y0, z0, x1, y1, z1], a = grain axis (0 x, 1 y, 2 z), m = material, sz = texture size, seg = largest patch, skip = faces left out
  const board = (m, b, a, o = {}) => { boxes.push(b); const G = bag(m), sz = o.sz || 13, seg = o.seg || 3, bv = o.bv ?? 0.09, tint = o.tint || [1, 1, 1], u0 = R(), v0 = R(), tv = 0.92 + R() * 0.16;
    for (let ax = 0; ax < 3; ax++) for (const sd of [0, 1]) { if (o.skip && o.skip.includes(ax * 2 + sd)) continue; const [p, q] = ax === 0 ? [1, 2] : ax === 1 ? [2, 0] : [0, 1], lp = b[p + 3] - b[p], lq = b[q + 3] - b[q], np = Math.max(1, Math.ceil(lp / seg)), nq = Math.max(1, Math.ceil(lq / seg)), g = [];
      const line = (n, l) => { const r = [[0, 1]]; for (let i = 0; i <= n; i++) r.push([bv + (l - 2 * bv) * i / n, 0]); r.push([l, -1]); return r; }, LP = line(np, lp), LQ = line(nq, lq), base = G.p.length / 3, ga = a === ax ? (ax + 1) % 3 : a;
      for (const [x, ex] of LP) for (const [y, ey] of LQ) { const P = [0, 0, 0], N = [0, 0, 0], inset = ex || ey ? bv * 0.3 : 0; P[ax] = sd ? b[ax + 3] - inset : b[ax] + inset; P[p] = b[p] + x + ex * bv * 0.3; P[q] = b[q] + y + ey * bv * 0.3; N[ax] = sd ? 1 : -1; N[p] = -ex * 0.9; N[q] = -ey * 0.9; const l = Math.hypot(...N); G.p.push(...P); G.n.push(...N.map(v => v / l)); const tt = [0, 0, 0]; tt[ga] = 1; G.t.push(...tt); const oa = [0, 1, 2].find(k => k !== ax && k !== ga); G.u.push(P[ga] / sz + u0, P[oa] / sz + v0); G.c.push(...tint.map(v => v * tv)); G.k.push(1, 1, 0, ex || ey ? 1 : 0); }
      const W = LQ.length; for (let i = 0; i < LP.length - 1; i++) for (let j = 0; j < W - 1; j++) { const A = base + i * W + j, B = A + W; if (sd) G.i.push(A, B, A + 1, B, B + 1, A + 1); else G.i.push(A, A + 1, B, B, A + 1, B + 1); } } };
  const TAU2 = Math.PI * 2, X = H.X, wt = H.WT, sx = H.SLOT_X, sh = H.SLOT_H, W1 = [1, 1, 1];
  // lower box: front with the entrance slot, sides, back
  for (const [a, b] of [[sh, 14.92], [14.92, 24.32], [24.32, H.H]]) board('paint', [-X, a, -wt, X, b, 0], 0, { sz: 15, bv: 0.05 }); board('paint', [-X, 0, -wt, -sx, sh, 0], 0, { sz: 15 }); board('paint', [sx, 0, -wt, X, sh, 0], 0, { sz: 15 });
  board('paint', [-X, 0, H.ZB, -X + wt, H.H, -wt], 2, { sz: 15, seg: 5, skip: [1] }); board('paint', [X - wt, 0, H.ZB, X, H.H, -wt], 2, { sz: 15, seg: 5, skip: [0] });
  board('pine', [-X + wt, 0, H.ZB, X - wt, H.H, H.ZB + wt], 0, { seg: 5 }); // inside of the front wall: three planks with closed grooves, and the ledges the frames hang on (front and back)
  for (const [a, b, tn] of [[sh + 0.16, 14.91, [0.95, 0.9, 0.85]], [14.91, 24.31, [1.04, 0.97, 0.88]], [24.31, H.H, [0.9, 0.87, 0.84]]]) board('pine', [-X + wt + 0.01, a, -wt - 0.14, X - wt - 0.01, b, -wt + 0.03], 0, { seg: 4, bv: 0.07, tint: tn });
  board('pine', [-X + wt + 0.05, H.Y1 - 1.0, -wt - 0.85, X - wt - 0.05, H.Y1 - 0.01, -wt - 0.1], 0, { seg: 4, bv: 0.08, tint: [1.12, 1.04, 0.92] }); board('pine', [-X + wt + 0.05, H.Y1 - 1.0, H.ZB + wt - 0.05, X - wt - 0.05, H.Y1 - 0.01, H.ZB + wt + 0.7], 0, { seg: 4, bv: 0.08, tint: [1.12, 1.04, 0.92] });
  for (const sd of [-1, 1]) board('pine', [sd < 0 ? -X + wt + 0.01 : X - wt - 0.08, -0.4, H.ZB + wt - 0.05, sd < 0 ? -X + wt + 0.08 : X - wt - 0.01, H.H, -wt - 0.10], 2, { seg: 6, bv: 0.02 });
  // upper box and the roof
  for (const [a, b] of [[H.H, H.H + 9.62], [H.H + 9.62, H.H + 20]]) board('paint', [-X, a, H.ZB, X, b, -0.05], 0, { sz: 15, seg: 4, bv: 0.05 }); board('paint', [-X - 2.3, H.H + 17.5, H.ZB - 2, X + 2.3, H.H + 24, 2.2], 0, { sz: 17, seg: 4 }); board('gray', [-X - 2.5, H.H + 24.02, H.ZB - 2.2, X + 2.5, H.H + 24.7, 2.4], 2, { sz: 20, seg: 6 });
  board('paint', [-8, 24, -0.05, 8, 27.2, 1.9], 0, { sz: 13, seg: 2, bv: 0.2 }); board('paint', [-8, H.H + 9, -0.1, 8, H.H + 12.2, 1.85], 0, { sz: 13, seg: 2, bv: 0.2 });
  // nail heads, a little rusty
  const nail = (x, y, z, r = 0.34) => { const G = bag('gray'), b = G.p.length / 3, c = [0.62, 0.50, 0.42], u0 = R(); const put = (a, q, dz, nr) => { const X2 = Math.cos(a), Y2 = Math.sin(a), l = Math.hypot(nr, 1); G.p.push(x + X2 * q, y + Y2 * q, z + dz); G.n.push(X2 * nr / l, Y2 * nr / l, 1 / l); G.t.push(1, 0, 0); G.u.push(u0 + X2 * q * 0.1, Y2 * q * 0.1); G.c.push(...c); G.k.push(1, 1, 0, 0); }; for (const [q, dz, nr] of [[r, -0.02, 2], [r * 0.95, 0.13, 0.8], [0.001, 0.20, 0]]) for (let k = 0; k < 12; k++) put(k / 12 * TAU2, q, dz, nr); for (let j = 0; j < 2; j++) for (let k = 0; k < 12; k++) { const a = b + j * 12 + k, e = b + j * 12 + (k + 1) % 12; G.i.push(a, e, a + 12, e, e + 12, a + 12); } };
  for (const x of [-X + 1.1, X - 1.1]) for (const y of [3.2, 9, 15.5, 22, 29, H.H + 3, H.H + 9, H.H + 15]) nail(x + (R() - 0.5) * 0.3, y + (R() - 0.5) * 0.5, y < H.H ? 0 : -0.05); for (const x of [-6.3, 6.3]) { nail(x, 25.6, 1.9, 0.28); nail(x, H.H + 10.6, 1.85, 0.28); }
  // floor, landing board (three planks), stand
  board('pine', [-X, -2.2, H.ZB, X, 0, -0.02], 2, { sz: 12, seg: 2.6, tint: [0.92, 0.84, 0.74] }); for (const [a, b] of [[-24, -8.58], [-8.58, 7.12], [7.12, 24]]) board('gray', [a, -2.2, -0.02, b, 0, H.LAND], 0, { sz: 11, seg: 1.4, bv: 0.1, tint: [1.55, 1.42, 1.22] }); board('gray', [-24, -3.8, 1.2, 24, -2.36, 3.4], 0, { seg: 5 });
  for (const z of [-10, -66]) board('gray', [-X - 1, -5.8, z - 3, X + 1, -2.4, z + 3], 0, { sz: 14, seg: 5 }); for (const x of [-26, 26]) for (const z of [-10, -66]) board('gray', [x - 4, -14.5, z - 4, x + 4, -5.95, z + 4], 1, { sz: 14, seg: 4 });
  // inner cover and frames
  board('pine', [-X + wt, H.CEIL, H.ZB + wt - 0.05, X - wt, H.CEIL + 1, -wt - 0.10], 2, { seg: 4, tint: [0.95, 0.88, 0.78] });
  for (const k of [-2, -1, 0, 1, 2]) { const x = k * H.PITCH, o = { sz: 9, seg: Math.abs(k) < 2 ? 1.6 : 4, tint: [1.30, 1.22, 1.08] }; board('pine', [x - 1.75, H.Y1, H.ZB + wt - 0.05, x + 1.75, H.Y1 + H.TOP, -wt - 0.10], 2, o); board('pine', [x - 1.6, H.Y0 - H.BOT - 0.25, H.Z0, x + 1.6, H.Y1 + 0.5, H.Z0 + H.BAR], 1, o); board('pine', [x - 1.6, H.Y0 - H.BOT - 0.25, H.Z1 - H.BAR, x + 1.6, H.Y1 + 0.5, H.Z1], 1, o); board('pine', [x - 1.35, H.Y0 - H.BOT, H.Z1 - 0.5, x + 1.35, H.Y0, H.Z0 + 0.5], 2, o); }

  /* ---------- wax: open comb edges, middle wall, bits of bridge comb and propolis in the joints ---------- */
  const G = bag('wax'), age2 = (a, r = 1) => { const c = a < 0.5 ? [0, 1, 2].map(i => [0.90, 0.74, 0.44][i] + ([0.76, 0.46, 0.155][i] - [0.90, 0.74, 0.44][i]) * a * 2) : [0, 1, 2].map(i => [0.76, 0.46, 0.155][i] + ([0.33, 0.16, 0.055][i] - [0.76, 0.46, 0.155][i]) * (a * 2 - 1)); return c.map(v => v * r); };
  { const e = combEdges(), b = G.p.length / 3; for (let i = 0; i < e.p.length / 3; i++) { G.p.push(e.p[i * 3], e.p[i * 3 + 1], e.p[i * 3 + 2]); const n = [e.n[i * 3], e.n[i * 3 + 1], e.n[i * 3 + 2]], l = Math.hypot(...n) || 1; G.n.push(n[0] / l, n[1] / l, n[2] / l); G.t.push(1, 0, 0); G.u.push(e.p[i * 3] / 1.6 + e.p[i * 3 + 1] / 1.6, e.p[i * 3 + 2] / 1.6); G.c.push(...age2(e.c[i])); G.k.push(1, 1, 0.6, 0); G.i.push(b + i); } }
  const lump = (x, y, z, s, col, thr, flat = [1, 1, 1]) => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, b = G.p.length / 3, s1 = R() * 9; for (let i = 0; i < p.count; i++) { const X0 = p.getX(i), Y0 = p.getY(i), Z0 = p.getZ(i), r = 1 + 0.26 * Math.sin(X0 * 3 + s1) * Math.cos(Y0 * 2.6 + s1 * 2) + 0.14 * Math.sin(Z0 * 5.2 + X0 * 4 + s1); G.p.push(x + X0 * r * s * flat[0], y + Y0 * r * s * flat[1], z + Z0 * r * s * flat[2]); const n = [X0 / flat[0], Y0 / flat[1], Z0 / flat[2]], l = Math.hypot(...n); G.n.push(...n.map(v => v / l)); G.t.push(Math.abs(Y0) > 0.9 ? 1 : -Z0, 0, Math.abs(Y0) > 0.9 ? 0 : X0); G.u.push(X0 * s / 1.3 + s1, (Y0 + Z0 * 0.6) * s / 1.3); G.c.push(...col); G.k.push(1, 1, thr, 0); G.i.push(b + i); } };
  const PROP = [0.34, 0.125, 0.04], ends = [H.Z0, H.Z1];
  for (const k of [-1, 0, 1]) { const x = k * H.PITCH; for (const sd of [-1, 1]) { for (let i = 0; i < 26; i++) { const z = H.Z1 + 1 + R() * 58, pr = R() < 0.3; lump(x + sd * 1.45, H.Y1 - 0.12 + R() * 0.2, z, 0.12 + R() * 0.16, pr ? PROP : age2(0.15 + R() * 0.4), pr ? 0.1 : 0.7, [0.7, 0.8, 1.5 + R() * 1.6]); }
      for (const z of ends) for (let i = 0; i < 12; i++) { const pr = R() < 0.45, y = Math.max(H.Y0 + 1, z === H.Z0 ? lowerEdge(k, z - 0.6) + 0.6 : 0) + R() * 20; if (y > H.Y1 - 0.5) continue; lump(x + sd * 1.5, y, z + (z === H.Z0 ? -0.08 : 0.08), 0.1 + R() * 0.13, pr ? PROP : age2(0.2 + R() * 0.5), pr ? 0.1 : 0.7, [0.7, 1.4 + R() * 1.8, 0.8]); } }
    for (let i = 0; i < 9; i++) { const z = H.Z1 + 4 + R() * (k ? 54 : 34), y1 = lowerEdge(k, z) + 0.25; if (y1 > H.Y0 + 1.1) continue; lump(x + (R() - 0.5) * 1.2, (H.Y0 + y1) / 2, z, 0.22 + R() * 0.12, age2(0.3 + R() * 0.3), 0.8, [0.9, 1.5, 1.2]); } }
  for (let i = 0; i < 30; i++) { const x = -20 + R() * 40; lump(x, sh + 0.02, -wt - 0.02 - R() * 0.2, 0.05 + R() * 0.07, PROP, 0.1, [1.6 + R() * 2, 0.6, 0.7]); }
  // propolis and bits of burr comb on the inside of the front wall, thickest along the plank joints and under the ledge
  for (let i = 0; i < 70; i++) { const pr = R() < 0.6, jn = R() < 0.55, y = jn ? [14.91, 24.31, H.Y1 - 1.02][i % 3] + (R() - 0.5) * 0.12 : 6 + R() * 20; lump(-22 + R() * 44, y, -wt - (i % 3 === 2 && jn ? 0.5 : 0.15), 0.07 + R() * 0.13, pr ? PROP : age2(0.2 + R() * 0.5), pr ? 0.1 : 0.7, jn ? [1.5 + R() * 2.5, 0.7, 0.6] : [1, 1 + R(), 0.5]); }
  // crumbs of wax on the floor under the new comb
  for (let i = 0; i < 46; i++) lump(-3 + R() * 6, 0.03, -24 + R() * 18, 0.03 + R() * 0.07, age2(R() * 0.4), 0.5, [1.4, 0.45, 1]);

  /* ---------- baked shade and sun ---------- */
  const sun = new THREE.Vector3(...LIGHT.sunDir).normalize(), dirs = []; for (let i = 0; i < 22; i++) { const y = 1 - (i + 0.5) / 22, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const hit = (o, d, far, bs) => { let best = far; for (const b of bs) { let t0 = 0.02, t1 = best; for (let k = 0; k < 3; k++) { const iv = 1 / (d[k] || 1e-9); let a = (b[k] - o[k]) * iv, c = (b[k + 3] - o[k]) * iv; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) break; } if (t0 <= t1 && t0 < best) best = t0; } return best; };
  const solid = [...boxes, ...[-1, 0, 1].map(k => [k * H.PITCH - 1.45, k ? 4 : 10, H.Z1, k * H.PITCH + 1.45, H.Y1, H.Z0])], REACH = 11, near = solid.map(b => b);
  for (const key in bags) { const g = bags[key], n = g.p.length / 3, wax = key === 'wax'; const memo = new Map();
    for (let i = 0; i < n; i++) { const P = [g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]], N = [g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]], q = wax ? 2 : 25, id = P.map(v => Math.round(v * q)).join() + '|' + N.map(v => Math.round(v * 2)).join(); let e = memo.get(id);
      if (!e) { const o = P.map((v, k) => v + N[k] * 0.06), bs = near.filter(b => b[0] < o[0] + REACH && b[3] > o[0] - REACH && b[1] < o[1] + REACH && b[4] > o[1] - REACH && b[2] < o[2] + REACH && b[5] > o[2] - REACH); let s = 0, w = 0; for (const d of dirs) for (const sg of [1, -1]) { const dd = [d[0] * sg, d[1] * sg, d[2] * sg], c = dd[0] * N[0] + dd[1] * N[1] + dd[2] * N[2]; if (c <= 0.05) continue; w += c; const t = hit(o, dd, REACH, bs); s += c * Math.min(1, t / REACH) ** 0.7; }
        let lit = 0; if (P[2] > -wt - 9) { const js = [[0, 0], [0.03, 0.02], [-0.03, 0.02], [0.02, -0.03], [-0.02, -0.03]]; for (const [a, b] of js) lit += hit(o, [sun.x + a, sun.y + b, sun.z], 90, boxes) >= 90 ? 0.2 : 0; } else lit = P[2] > -12 ? 1 : 0; e = [0.10 + 0.90 * (s / (w || 1)), P[2] < -wt ? 1 : lit]; memo.set(id, e); }
      g.k[i * 4] = e[0]; g.k[i * 4 + 1] = e[1]; } }
  const TINT = 1; void TINT; const TX = { paint: [T.paintC, T.paintN, [1.0, 0.25, 0, 1]], pine: [T.pineC, T.pineN, [0.9, 0.12, 0, -1]], gray: [T.grayC, T.grayN, [1.25, 0.06, 0, 0]], wax: [T.wax, T.wax, [1, 0.3, 1, 0]] };
  // boards deep inside and boards outside are separate draws, so the outside can rest while the rider is in the hive
  for (const key in bags) { const g = bags[key], [c, n, m] = TX[key], mat = new THREE.ShaderMaterial({ name: 'solid-' + key, vertexShader: VS, fragmentShader: FS, side: key === 'wax' ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...U, tC: { value: c }, tN: { value: n }, tMo: { value: T.mott }, uM: { value: new THREE.Vector4(...m) } } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); geo.setAttribute('aT', new THREE.Float32BufferAttribute(g.t, 3)); geo.setAttribute('aCol', new THREE.Float32BufferAttribute(g.c, 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(g.k, 4)); geo.setIndex(g.i); const me = new THREE.Mesh(geo, mat); me.name = 'hive-' + key; me.renderOrder = -1; group.add(me); void W1; }
  return { group, boxes };
}

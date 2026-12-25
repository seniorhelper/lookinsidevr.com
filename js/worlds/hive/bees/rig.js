// The skeleton of a bee: turns a small set of pose numbers into one 3 x 4 matrix per body part. Pure numbers, no rendering, no allocation.
// Bee space: x forward, y up from the surface she stands on, z to her right. 1 unit = 8.7 mm. A body is made of hard parts, so every
// vertex follows exactly one part.
export const PARTS = 50, FLOATS = PARTS * 12;
export const P = { thorax: 0, head: 1, scape: 2, flag: 4, tong: 6, glos: 7, mand: 8, abd: 10, fore: 16, hind: 18, leg: 20 };
const V = () => new Float64Array(3), { sin, cos, sqrt, PI } = Math;
const nz = v => { const l = 1 / (sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1); v[0] *= l; v[1] *= l; v[2] *= l; return v; };
const cross = (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const set = (v, x, y, z) => { v[0] = x; v[1] = y; v[2] = z; return v; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k;
// affine 3x4 row-major in Float64Array(12)
const M = () => new Float64Array(12);
function mul(o, a, b) { for (let r = 0; r < 3; r++) { const q = r * 4, x = a[q], y = a[q + 1], z = a[q + 2], w = a[q + 3]; o[q] = x * b[0] + y * b[4] + z * b[8]; o[q + 1] = x * b[1] + y * b[5] + z * b[9]; o[q + 2] = x * b[2] + y * b[6] + z * b[10]; o[q + 3] = x * b[3] + y * b[7] + z * b[11] + w; } return o; }
// yaw about y, then pitch about z (+ = nose up), then roll about x
function euler(o, x, y, z, yaw, pitch, roll) { const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch), e = cos(roll), f = sin(roll);
  o[0] = a * c; o[1] = -a * d * e + b * f; o[2] = a * d * f + b * e; o[3] = x; o[4] = d; o[5] = c * e; o[6] = -c * f; o[7] = y; o[8] = -b * c; o[9] = b * d * e + a * f; o[10] = -b * d * f + a * e; o[11] = z; return o; }
const app = (o, m, x, y, z) => set(o, m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]);
const rot = (o, m, x, y, z) => set(o, m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z);
const _z = V();
function put(out, i, X, Y, O, sx = 1, sy = 1) { cross(_z, X, Y); const e = i * 12; for (let r = 0; r < 3; r++) { out[e + r * 4] = X[r] * sx; out[e + r * 4 + 1] = Y[r] * sy; out[e + r * 4 + 2] = _z[r] * sy; out[e + r * 4 + 3] = O[r]; } }
function putM(out, i, m) { const e = i * 12; for (let k = 0; k < 12; k++) out[e + k] = m[k]; }
// y axis = the part of `up` that is square to X
const ortho = (o, up, X) => { const d = up[0] * X[0] + up[1] * X[1] + up[2] * X[2]; return nz(set(o, up[0] - X[0] * d, up[1] - X[1] * d, up[2] - X[2] * d)); };

// feet in the resting stance: [x, z] for front, middle, hind; body height; joint slopes of the two foot parts
export const STANCE = {
  worker: { h: .385, feet: [[.56, .32], [-.17, .50], [-.82, .42]], p4: [.92, 1.0, .74], p5: [.32, .34, .28] },
  queen: { h: .41, feet: [[.63, .32], [-.17, .60], [-.86, .45]], p4: [.92, 1.0, .76], p5: [.30, .30, .26] },
  drone: { h: .43, feet: [[.60, .33], [-.16, .59], [-.82, .50]], p4: [.92, 1.0, .76], p5: [.30, .30, .26] }
};
export function newPose(kind) { const s = STANCE[kind], p = { x: 0, z: 0, h: s.h, yaw: 0, pitch: 0, roll: 0, hy: 0, hp: 0, hr: 0, hx: 0, ant: new Float64Array(6), tongue: 0, tonA: 0, mand: 0, abdP: 0, abdYaw: 0, curl: 0, breath: 0, wing: 0, wingLift: 0, wingShow: 1, feet: new Float64Array(18), p4: new Float64Array(6), p5: new Float64Array(6), out: new Float64Array(6), pole: new Float64Array(6) }; rest(p, kind); return p; }
// ant: [yaw, pitch, bend] for left and right
export function rest(p, kind) { const s = STANCE[kind]; p.x = p.z = p.yaw = p.pitch = p.roll = p.hy = p.hp = p.hr = p.hx = p.tonA = p.tongue = p.mand = p.abdP = p.abdYaw = p.curl = p.breath = p.wing = p.wingLift = 0; p.wingShow = 1; p.h = s.h;
  for (let g = 0; g < 2; g++) { p.ant[g * 3] = .62; p.ant[g * 3 + 1] = .42; p.ant[g * 3 + 2] = 1.0; for (let l = 0; l < 3; l++) { const i = g * 3 + l; p.feet[i * 3] = s.feet[l][0]; p.feet[i * 3 + 1] = 0; p.feet[i * 3 + 2] = s.feet[l][1] * (g ? 1 : -1); p.p4[i] = s.p4[l]; p.p5[i] = s.p5[l]; p.out[i] = 0; p.pole[i] = POLE[l]; } } return p; }

const POLE = [.80, .55, .75];
const Bd = M(), L = M(), C = M(), H = M(), Tm = M(), hip = V(), d = V(), F = V(), X = V(), Y = V(), up = V(), O4 = V(), O5 = V(), E = V(), K = V(), pole = V(), D = V(), X4 = V(), X5 = V(), U = V(), A = V();
// is the point a + (b - a) * f clear of thorax, head (front legs) and abdomen (hind legs) by r
const _p = V(), _l = V(), AB = [M(), M(), M(), M()];
const inv = (o, m, p) => { const x = p[0] - m[3], y = p[1] - m[7], z = p[2] - m[11]; return set(o, m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z); };
function free(R, a, b, f, l, r) {
  for (let k = 0; k < 3; k++) _p[k] = a[k] + (b[k] - a[k]) * f; const S = R.scale; inv(_l, Bd, _p); let x = _l[0] / (.225 * S + r), y = _l[1] / (.198 * S + r), z = _l[2] / (.206 * S + r); if (x * x + y * y + z * z < 1) return false;
  if (l === 0) { inv(_l, H, _p); x = (_l[0] - .075) / (.105 + r); y = _l[1] / (.178 + r); z = _l[2] / (.200 + r); return x * x + y * y + z * z >= 1; }
  if (l === 2) for (let i = 0; i < 4; i++) { inv(_l, AB[i], _p); if (_l[0] > .02 || _l[0] < R.abdX[i] - .02) continue; const w = R.abdM[i] + r, u = w * .87; if (_l[1] * _l[1] / (u * u) + _l[2] * _l[2] / (w * w) < 1) return false; }
  return true; }
export function pose(out, R, p) {
  euler(Bd, p.x, p.h, p.z, p.yaw, p.pitch, p.roll); putM(out, 0, Bd);
  // head
  euler(L, R.neck[0] + p.hx, R.neck[1], 0, p.hy, p.hp - .10, p.hr); mul(H, Bd, L); putM(out, P.head, H);
  for (let g = 0; g < 2; g++) { const s = g ? 1 : -1, a = p.ant[g * 3], b = p.ant[g * 3 + 1], c = p.ant[g * 3 + 2];
    rot(X, H, cos(b) * cos(a), sin(b), s * cos(b) * sin(a)); rot(up, H, -.3, 1, 0); ortho(Y, up, X); app(O4, H, R.scape[0][0], R.scape[0][1], s * R.scape[0][2]); put(out, P.scape + g, X, Y, O4);
    for (let k = 0; k < 3; k++) O4[k] += X[k] * (R.scape[1] - .006);
    const a2 = a * .62 + .05, b2 = b - c; rot(X, H, cos(b2) * cos(a2), sin(b2), s * cos(b2) * sin(a2)); rot(up, H, .3, 1, 0); ortho(Y, up, X); put(out, P.flag + g, X, Y, O4);
    // jaws: tips meet below the face plate; open = swing outward
    const m = p.mand; rot(X, H, .10, -.60 + .12 * m, -s * (.80 - .75 * m)); nz(X); rot(up, H, .97, .10, 0); cross(Y, up, X); if (g) set(Y, -Y[0], -Y[1], -Y[2]); nz(Y); app(O4, H, R.mand[0], R.mand[1], s * R.mand[2]); put(out, P.mand + g, X, Y, O4); }
  { const e = p.tongue, e2 = e * e * (3 - 2 * e); app(O4, H, lerp(.014, .028, e2) + (R.scale - 1) * .14, lerp(-.048, -.090, e2), 0); let a = lerp(-1.27, -1.36 + p.tonA, e2); rot(X, H, cos(a), sin(a), 0); rot(up, H, 1, .2, 0); ortho(Y, up, X); put(out, P.tong, X, Y, O4); for (let k = 0; k < 3; k++) O4[k] += X[k] * .124;
    a = lerp(-1.27 - 2.92, -1.50 + p.tonA * 1.1, e2); rot(X, H, cos(a), sin(a), 0); rot(up, H, sin(-a), cos(a), 0); ortho(Y, up, X); put(out, P.glos, X, Y, O4, lerp(.55, 1.12, e2)); }
  // abdomen: six plates, each hinged on the one before; breath slides them in and out
  euler(L, R.abd0[0], R.abd0[1], 0, p.abdYaw * .30, .072 + p.abdP, 0); mul(C, Bd, L); putM(out, P.abd, C); AB[0].set(C);
  for (let i = 1; i < 6; i++) { euler(L, R.abdX[i - 1] - p.breath * .006, 0, 0, p.abdYaw * .14, .028 + p.curl, 0); mul(Tm, C, L); C.set(Tm); putM(out, P.abd + i, C); if (i < 4) AB[i].set(C); }
  // wings: phi 0 = straight back over the abdomen, 1.57 = straight out
  for (let g = 0; g < 2; g++) { const s = g ? 1 : -1, w = p.wing;
    for (let k = 0; k < 2; k++) { const h = k ? R.hind : R.fore, phi = lerp(k ? .09 : .155, k ? 1.62 : 1.42, w), el = lerp((k ? .040 : .046) + p.wingLift + (g ? 0 : .050), .22, w), r = lerp(.065, .12, w);
      rot(X, Bd, -cos(phi) * cos(el), sin(el), s * sin(phi) * cos(el)); rot(up, Bd, 0, 1, 0); ortho(Y, up, X); cross(D, X, Y);   // D = local z; the front edge lies on -z (right) or +z (left)
      const cr = cos(r), sr = sin(r) * s; for (let q = 0; q < 3; q++) { const y = Y[q]; Y[q] = y * cr - D[q] * sr; }
      app(O4, Bd, h[0], h[1] + (g ? 0 : .008), s * h[2]); put(out, (k ? P.hind : P.fore) + g, X, nz(Y), O4, R.wing * p.wingShow, R.wing * p.wingShow); } }
  // legs
  for (let g = 0; g < 2; g++) { const s = g ? 1 : -1;
    for (let l = 0; l < 3; l++) { const i = g * 3 + l, G = R.legs[l], b = P.leg + i * 5; app(hip, Bd, G.hip[0], G.hip[1], s * G.hip[2]); set(F, p.feet[i * 3], p.feet[i * 3 + 1], p.feet[i * 3 + 2]);
      set(d, F[0] - hip[0], 0, F[2] - hip[2]); let hd = sqrt(d[0] * d[0] + d[2] * d[2]); if (hd < .02) set(d, 0, 0, s); nz(d); const tw = p.out[i]; if (tw) { const c = cos(tw), q = sin(tw), x = d[0]; d[0] = x * c - d[2] * q; d[2] = x * q + d[2] * c; }
      rot(U, Bd, 0, 1, 0); rot(O5, Bd, 0, 0, s); set(A, O5[0] * .62 + d[0] * .25 - U[0] * .78, O5[1] * .62 - U[1] * .78, O5[2] * .62 + d[2] * .25 - U[2] * .78); nz(A); rot(Y, Bd, l === 0 ? .8 : -.8, .2, 0); set(X, A[0], A[1], A[2]); ortho(Y, d, X); put(out, b, X, Y, hip);
      set(E, hip[0] + A[0] * .080, hip[1] + A[1] * .080, hip[2] + A[2] * .080);
      let p5 = p.p5[i], p4 = p.p4[i], fe = G.fem, ti = G.tib, D0 = 0; const mx = (fe + ti) * .992;
      for (let it = 0; it < 7; it++) { set(X5, d[0] * cos(p5), -sin(p5), d[2] * cos(p5)); set(X4, d[0] * cos(p4), -sin(p4), d[2] * cos(p4)); const q = G.tar + .026, r = -.0235;
        for (let k = 0; k < 3; k++) { const y5 = k === 1 ? cos(p5) : d[k] * sin(p5); O5[k] = F[k] - X5[k] * q - y5 * r; O4[k] = O5[k] - X4[k] * G.bas; }
        set(D, O4[0] - E[0], O4[1] - E[1], O4[2] - E[2]); D0 = sqrt(D[0] * D[0] + D[1] * D[1] + D[2] * D[2]); if (D0 <= mx) break; p4 *= O4[1] > E[1] - .1 ? .80 : 1.12; p5 *= .85; if (p4 > 1.35) p4 = 1.35; }
      if (D0 > mx) { const k = mx / D0; for (let q = 0; q < 3; q++) { const o = O4[q]; O4[q] = E[q] + D[q] * k; O5[q] += O4[q] - o; } D0 = mx; }
      const mn = Math.abs(fe - ti) + .05; if (D0 < mn) D0 = mn; nz(D);
      const ca = clamp((fe * fe + D0 * D0 - ti * ti) / (2 * fe * D0), -1, 1), sa = sqrt(1 - ca * ca), po = p.pole[i];
      let ok = false; for (let it = 0; it < 9 && !ok; it++) {        // swing the knee outward until thigh and shin clear the body
        rot(pole, Bd, (l === 0 ? -.38 : l === 2 ? .10 : -.24) - (l === 0 ? it * .07 : 0), 1, s * (po + it * .34)); ortho(pole, pole, D);
        for (let k = 0; k < 3; k++) K[k] = E[k] + (D[k] * ca + pole[k] * sa) * fe;
        ok = free(R, E, K, .55, l, .026) && free(R, E, K, 1, l, .026) && free(R, K, O4, .35, l, l === 2 ? .034 : .026) && free(R, K, O4, .75, l, l === 2 ? .034 : .026); }
      set(X, K[0] - E[0], K[1] - E[1], K[2] - E[2]); nz(X); ortho(Y, pole, X); put(out, b + 1, X, Y, E);
      set(X, O4[0] - K[0], O4[1] - K[1], O4[2] - K[2]); nz(X); ortho(Y, pole, X); put(out, b + 2, X, Y, K);
      set(up, 0, 1, 0); ortho(Y, up, X4); put(out, b + 3, X4, Y, O4); ortho(Y, up, X5); put(out, b + 4, X5, Y, O5); } }
  return out;
}

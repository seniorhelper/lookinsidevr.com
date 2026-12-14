// Geometry helpers for the engine world: swept ducts and rooms (seen from inside), port carving, flanges, merging,
// baked ambient occlusion in vertex colours. All original procedural geometry.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// Parallel frames along a polyline that keep "up" close to world up (no roll), so floors stay floors.
export function frames(pts) {
  const n = pts.length, T = [], S = [], U = [];
  let prevS = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = new THREE.Vector3().subVectors(b, a).normalize();
    const s = new THREE.Vector3().crossVectors(t, UP); if (s.lengthSq() < 0.02) s.copy(prevS); s.normalize(); prevS = s;
    const u = new THREE.Vector3().crossVectors(s, t).normalize(); T.push(t); S.push(s); U.push(u);
  }
  return { T, S, U };
}
// Resample a polyline by arc length (spacing ds), Catmull-Rom smoothed.
export function resample(pts, ds, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'); const L = c.getLength(), n = Math.max(2, Math.ceil(L / ds));
  const out = []; for (let i = 0; i <= n; i++) out.push(c.getPointAt(i / n)); return out;
}

/* Sweep a closed 2D ring (offsets [side, up] around the centre line) along pts. ring(i, sNorm) returns an array of [a, b]
   pairs (same count every time). Options: uvS (metres per texture repeat), ao(i, j, a, b) and col(i, j, p) -> [r,g,b],
   caps: [start, end] (polar fans, for rooms). Faces point toward the centre line (we look at them from inside). */
export function sweep(pts, ring, o = {}) {
  const F = frames(pts), n = pts.length, R0 = ring(0, 0), M = R0.length, uvS = o.uvS || 10, pos = [], uv = [], col = [], idx = [];
  const sAt = [0]; for (let i = 1; i < n; i++) sAt.push(sAt[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const Ltot = sAt[n - 1] || 1, P = new THREE.Vector3(), rings = [];
  for (let i = 0; i < n; i++) {
    const R = i === 0 ? R0 : ring(i, sAt[i] / Ltot); rings.push(R);
    let per = 0; const arc = [0]; for (let j = 1; j <= M; j++) { const a = R[j % M], b = R[j - 1]; per += Math.hypot(a[0] - b[0], a[1] - b[1]); arc.push(per); }
    for (let j = 0; j <= M; j++) { const [a, b] = R[j % M];
      P.copy(pts[i]).addScaledVector(F.S[i], a).addScaledVector(F.U[i], b); pos.push(P.x, P.y, P.z);
      uv.push(sAt[i] / uvS, arc[j] / uvS);
      const ao = o.ao ? o.ao(i, j % M, a, b, sAt[i]) : 1, c = o.col ? o.col(i, j % M, P, sAt[i]) : null;
      col.push((c ? c[0] : 1) * ao, (c ? c[1] : 1) * ao, (c ? c[2] : 1) * ao); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < M; j++) { const A = i * (M + 1) + j, B = (i + 1) * (M + 1) + j, C = B + 1, D = A + 1; idx.push(A, B, C, A, C, D); }
  const caps = o.caps || [false, false];
  [0, 1].forEach(end => { if (!caps[end]) return; const i = end ? n - 1 : 0, R = rings[i], K = o.capRings || 6;
    let ca = 0, cb = 0; R.forEach(p => { ca += p[0]; cb += p[1]; }); ca /= M; cb /= M;
    const base = pos.length / 3;
    for (let k = 0; k <= K; k++) for (let j = 0; j <= M; j++) { const f = k / K, [a0, b0] = R[j % M], a = ca + (a0 - ca) * f, b = cb + (b0 - cb) * f;
      P.copy(pts[i]).addScaledVector(F.S[i], a).addScaledVector(F.U[i], b); pos.push(P.x, P.y, P.z); uv.push(a / uvS, b / uvS);
      const ao = o.ao ? o.ao(i, j % M, a, b, sAt[i], f) : 1; col.push(ao, ao, ao); }
    for (let k = 0; k < K; k++) for (let j = 0; j < M; j++) { const A = base + k * (M + 1) + j, B = base + (k + 1) * (M + 1) + j, C = B + 1, D = A + 1; if (k === 0) idx.push(A, B, C); else idx.push(A, B, C, A, C, D); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  orient(g, (c, out) => { // reference point: nearest centre-line point
    let best = 1e18, bi = 0; for (let i = 0; i < n; i += Math.max(1, (n / 40) | 0)) { const d = c.distanceToSquared(pts[i]); if (d < best) { best = d; bi = i; } }
    const lo = Math.max(0, bi - 40), hi = Math.min(n - 1, bi + 40); for (let i = lo; i <= hi; i++) { const d = c.distanceToSquared(pts[i]); if (d < best) { best = d; bi = i; } }
    out.copy(pts[bi]); if (bi === 0) out.addScaledVector(F.T[0], 2); else if (bi === n - 1) out.addScaledVector(F.T[n - 1], -2); return out; });
  g.computeVertexNormals(); fixSeams(g, n, M, caps);
  g.userData.frames = F; g.userData.sAt = sAt; return g;
}
// make every triangle face its reference point (per triangle, so caps and walls are both right)
function orient(g, refFn) {
  const p = g.attributes.position, I = g.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(), r = new THREE.Vector3();
  for (let t = 0; t < I.length; t += 3) { a.fromBufferAttribute(p, I[t]); b.fromBufferAttribute(p, I[t + 1]); c.fromBufferAttribute(p, I[t + 2]);
    n.subVectors(b, a).cross(m.subVectors(c, a)); m.copy(a).add(b).add(c).multiplyScalar(1 / 3); refFn(m, r); r.sub(m);
    if (n.dot(r) < 0) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; } }
}
// the duplicated seam column gets the average normal (no lighting crease down the duct)
function fixSeams(g, n, M) {
  const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * (M + 1), b = a + M; const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
}
// Remove triangles inside cylinders (port holes through walls): holes = [{ p, d (unit), r, depth }]
export function carve(g, holes) {
  const p = g.attributes.position, I = g.index.array, keep = [], c = new THREE.Vector3(), v = new THREE.Vector3();
  // holes in flat end walls (snap: true): first push the wall vertices that sit inside the hole out onto its rim, so the
  // opening is a clean circle and no big wall triangle is left spanning it (the rider rides straight through these)
  holes.forEach(h => { if (!h.snap) return; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(h.p); const al = v.dot(h.d); if (Math.abs(al) > (h.depth || 6)) continue;
    v.addScaledVector(h.d, -al); const l = v.length(); if (l >= h.r || l < 1e-6) continue; v.multiplyScalar(h.r / l).add(h.p).addScaledVector(h.d, al); p.setXYZ(i, v.x, v.y, v.z); } });
  for (let t = 0; t < I.length; t += 3) {
    c.set(0, 0, 0); for (let k = 0; k < 3; k++) { c.x += p.getX(I[t + k]); c.y += p.getY(I[t + k]); c.z += p.getZ(I[t + k]); } c.multiplyScalar(1 / 3);
    let cut = false; for (const h of holes) { v.subVectors(c, h.p); const al = v.dot(h.d); if (Math.abs(al) > (h.depth || 6)) continue; v.addScaledVector(h.d, -al); if (v.length() < h.r) { cut = true; break; } }
    if (!cut) keep.push(I[t], I[t + 1], I[t + 2]);
  }
  g.setIndex(keep); return g;
}
// Ring polygon helpers (side, up offsets)
export const circle = (r, M = 24, cx = 0, cy = 0) => { const o = []; for (let j = 0; j < M; j++) { const a = j / M * Math.PI * 2; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; };
export function roundRect(z0, z1, y0, y1, rc, per = 5) { // counter-clockwise rounded rectangle
  const o = [], c = [[z1 - rc, y1 - rc, 0], [z0 + rc, y1 - rc, 1], [z0 + rc, y0 + rc, 2], [z1 - rc, y0 + rc, 3]];
  c.forEach(([cz, cy, q]) => { for (let k = 0; k <= per; k++) { const a = (q + k / per) * Math.PI / 2; o.push([cz + Math.cos(a) * rc, cy + Math.sin(a) * rc]); } });
  return o;
}
// split long straight edges of a profile so walls that get holes carved in them have enough triangles to hold a clean edge
export function densify(prof, step = 2.5) { const o = []; prof.forEach((p, i) => { const q = prof[(i + 1) % prof.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(d / step));
  if (i === prof.length - 1 && d < 1e-6) { o.push(p); return; } for (let k = 0; k < n; k++) o.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }); return o; }
// A straight room along local +X from x0 to x1 with a constant profile and closed ends (caps); holes carved later.
export function room(x0, x1, prof, o = {}) {
  const pts = []; const n = Math.max(2, Math.ceil((x1 - x0) / (o.step || 4))); for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(x0 + (x1 - x0) * i / n, 0, 0));
  return sweep(pts, () => prof, { caps: [true, true], uvS: o.uvS || 14, ao: o.ao, capRings: o.capRings || 8 });
}
// AO for a rounded-rect room: darker toward the corners of the profile and toward the end walls
export function roomAO(prof, x0, x1, k = 0.45, fall = 5) {
  let zmin = 1e9, zmax = -1e9, ymin = 1e9, ymax = -1e9; prof.forEach(([a, b]) => { zmin = Math.min(zmin, a); zmax = Math.max(zmax, a); ymin = Math.min(ymin, b); ymax = Math.max(ymax, b); });
  return (i, j, a, b, s, f) => { const dz = Math.min(a - zmin, zmax - a), dy = Math.min(b - ymin, ymax - b), x = x0 + s;
    let ao = 1 - k * Math.exp(-Math.min(dz, 1e3) / fall) * Math.exp(-Math.min(dy, 1e3) / fall) * 2.2;
    if (f === undefined) ao *= 1 - k * 0.6 * Math.exp(-Math.min(x - x0, x1 - x) / fall); else ao *= 1 - k * 0.5 * Math.pow(f, 6);
    return Math.max(0.35, ao); };
}
// flange ring hiding the seam where a duct meets a wall
export function flange(p, d, r, tube = 0.6) {
  const g = new THREE.TorusGeometry(r, tube, 8, 36); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
  g.applyQuaternion(q); g.translate(p.x, p.y, p.z); return withColor(g, 0.8);
}
export function withColor(g, v = 1) { if (!g.attributes.color) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(v); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } return g; }
// Vertex AO from height or any function of position
export function shade(g, fn) { const p = g.attributes.position, c = withColor(g).attributes.color, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = fn(v, i); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return g; }
export function tint(g, r, gg, b) { const c = withColor(g).attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * r, c.getY(i) * gg, c.getZ(i) * b); return g; }
// Merge indexed/non-indexed geometries that share position/normal/uv/color
export function merge(list) {
  let nv = 0, ni = 0; const gs = list.filter(Boolean).map(g => { g = g.index ? g : indexify(g); withColor(g); if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); nv += g.attributes.position.count; ni += g.index.count; return g; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new Uint32Array(ni); let ov = 0, oi = 0;
  gs.forEach(g => { P.set(g.attributes.position.array, ov * 3); N.set(g.attributes.normal.array, ov * 3); U.set(g.attributes.uv.array, ov * 2); C.set(g.attributes.color.array, ov * 3);
    const ix = g.index.array; for (let k = 0; k < ix.length; k++) I[oi + k] = ix[k] + ov; ov += g.attributes.position.count; oi += ix.length; });
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('uv', new THREE.BufferAttribute(U, 2)); m.setAttribute('color', new THREE.BufferAttribute(C, 3)); m.setIndex(new THREE.BufferAttribute(I, 1));
  m.computeBoundingSphere(); return m;
}
function indexify(g) { const n = g.attributes.position.count, I = []; for (let i = 0; i < n; i++) I.push(i); g.setIndex(I); return g; }
// place a geometry with a matrix (copy)
export function placed(g, m) { const c = g.clone(); c.applyMatrix4(m); return c; }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function mat(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); }
// matrix that maps local +Y onto direction d at point p
export function alongY(p, d, sx = 1, sy = 1, sz = 1) { _q.setFromUnitVectors(UP, d); return new THREE.Matrix4().compose(p, _q, _s.set(sx, sy, sz)); }
// Helix (coil spring) tube along local Y from 0 to h, radius R, wire radius w, turns
export function helix(R, h, w, turns, seg = 10) {
  const pts = [], n = Math.ceil(turns * 24); for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, t * h, Math.sin(a) * R)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, w, seg, false);
}
// Simple outward tube (seen from outside) along points, radius r
export function rod(pts, r, seg = 8, tubular = 0) { const c = new THREE.CatmullRomCurve3(pts); return new THREE.TubeGeometry(c, tubular || Math.max(4, pts.length * 4), r, seg, false); }
// box-projected UVs from world-ish positions (metres / s), picked per vertex by its normal's main axis
export function worldUV(g, s = 8) {
  if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ax >= ay && ax >= az) { uv[i * 2] = z / s; uv[i * 2 + 1] = y / s; } else if (ay >= az) { uv[i * 2] = x / s; uv[i * 2 + 1] = z / s; } else { uv[i * 2] = x / s; uv[i * 2 + 1] = y / s; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// flip triangles so normals face away from (out=true) or toward a reference point function
export function faceRef(g, ref, out = false) {
  const p = g.attributes.position, I = g.index ? g.index.array : null; if (!I) return g; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(), r = new THREE.Vector3();
  for (let t = 0; t < I.length; t += 3) { a.fromBufferAttribute(p, I[t]); b.fromBufferAttribute(p, I[t + 1]); c.fromBufferAttribute(p, I[t + 2]);
    n.subVectors(b, a).cross(m.subVectors(c, a)); m.copy(a).add(b).add(c).multiplyScalar(1 / 3); ref(m, r); r.sub(m); if ((n.dot(r) < 0) !== out) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; } }
  g.computeVertexNormals(); return g;
}
// grid surface: f(i/nu, j/nv) -> [x,y,z]; returns indexed geometry with uv = (i/nu, j/nv)
export function grid(nu, nv, f) {
  const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); pos.push(q[0], q[1], q[2]); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// The octopus: arms, web and suckers are re-expressed along eight bending chains so the vertex shader can curl them, walk
// them over the rock and trail them behind a jet; Octo decides what it does (sit and match the rock, creep, jet away, slink back).
import * as THREE from 'three';
import { pose, wrapA, cl, ss } from './core.js';
const SIT = 0.092, TAU = Math.PI * 2, R0 = 0.035, Y0 = 0.045;
const restPitch = q => -0.80 * (1 - ss(0.22, 0.52, q));

/* out: position = head and mantle: as it was; arms, suckers, web: x along, y up, z across the chain; normal in the same frame
   aFin = kind (0 head, 1 mantle, 2 arm, 3 sucker, 6 eye, 7 web), 0,0,0    aPiv = root angle, place along the arm 0..1, curl -1..1, arm length */
export function chainGeometry(e) {
  const g = e.g, m = e.m, nv = m.nv, R = m.R, P = g.attributes.position, N = g.attributes.normal, F = g.attributes.aFin, I = g.index, up = new Int32Array(nv).map((_, i) => i), find = x => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
  for (let i = 0; i < I.count; i += 3) { const a = find(I.getX(i)); up[find(I.getX(i + 1))] = a; up[find(I.getX(i + 2))] = a; }
  const parts = new Map(); for (let i = 0; i < nv; i++) { const r = find(i); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(i); }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), fin = new Float32Array(nv * 4), piv = new Float32Array(nv * 4), v = new THREE.Vector3(), w = new THREE.Vector3(), arms = [], rest = [];
  const get = (i, o) => o.set(P.getX(i) * R, P.getY(i) * R, P.getZ(i) * R);
  for (const s of parts.values()) { const k = F.getX(s[0]); if (k !== 2) { rest.push([k, s]); continue; }
    const rings = new Map(); for (const i of s) { const t = F.getY(i); if (!rings.has(t)) rings.set(t, []); rings.get(t).push(i); } const ts = [...rings.keys()].sort((a, b) => a - b), A = { s, ts, C: ts.map(t => { const c = new THREE.Vector3(); for (const i of rings.get(t)) c.add(get(i, v)); return c.multiplyScalar(1 / rings.get(t).length); }), T: [], N: [], B: [], of: new Map() };
    let len = 0; for (let j = 0; j < ts.length; j++) { const t = new THREE.Vector3().subVectors(A.C[Math.min(j + 1, ts.length - 1)], A.C[Math.max(j - 1, 0)]).normalize(); if (j) len += A.C[j].distanceTo(A.C[j - 1]); const n = (j ? A.N[j - 1].clone() : new THREE.Vector3(0, 1, 0)); n.addScaledVector(t, -n.dot(t)).normalize(); A.T.push(t); A.N.push(n); A.B.push(new THREE.Vector3().crossVectors(t, n)); for (const i of rings.get(ts[j])) A.of.set(i, j); }
    const c = A.C[Math.floor(ts.length / 3)]; A.th = Math.atan2(c.z, c.x); A.len = cl(len * 1.18, 0.60, 0.78); arms.push(A); }
  arms.sort((a, b) => a.th - b.th); arms.forEach((A, i) => { A.curl = [0.9, -0.7, 0.75, -1, 0.65, -0.85, 1, -0.6][i]; });
  const put = (i, A, j, kind) => { get(i, v).sub(A.C[j]); pos.set([v.dot(A.T[j]), v.dot(A.N[j]), v.dot(A.B[j])], i * 3); w.set(N.getX(i), N.getY(i), N.getZ(i)); nor.set([w.dot(A.T[j]), w.dot(A.N[j]), w.dot(A.B[j])], i * 3); fin[i * 4] = kind; piv.set([A.th, A.ts[j] / 255, A.curl, A.len], i * 4); };
  for (const A of arms) for (const i of A.s) put(i, A, A.of.get(i), 2);
  const restY = (r) => { let x = R0, y = Y0; const n = 24, ds = 0.66 / n; for (let i = 0; i < n; i++) { const f = restPitch((i + 0.5) / n); if (x + Math.cos(f) * ds > r) return [(i + (r - x) / (Math.cos(f) * ds)) / n, y + Math.sin(f) * (r - x) / Math.cos(f), f]; x += Math.cos(f) * ds; y += Math.sin(f) * ds; } return [1, y, 0]; };
  for (const [k, s] of rest) { const c = new THREE.Vector3(); for (const i of s) c.add(get(i, v)); c.multiplyScalar(1 / s.length);
    if (k === 3) { let A = arms[0], j = 0, b = 9; for (const a of arms) a.C.forEach((p, n) => { const d = p.distanceTo(c); if (d < b) { b = d; A = a; j = n; } }); for (const i of s) put(i, A, j, 3); }
    else if (k === 0 && c.y < 0.012) for (const i of s) { get(i, v); const r = Math.hypot(v.x, v.z), th = Math.atan2(v.z, v.x), [t, y, f] = restY(Math.max(r, R0)); w.set(N.getX(i), N.getY(i), N.getZ(i)); const h = w.x * Math.cos(th) + w.z * Math.sin(th), a = -w.x * Math.sin(th) + w.z * Math.cos(th); pos.set([0, cl(v.y - y, -0.045, 0.05), 0], i * 3); nor.set([h * Math.cos(f) + w.y * Math.sin(f), -h * Math.sin(f) + w.y * Math.cos(f), a], i * 3); fin[i * 4] = 7; piv.set([th, t, 0, 0.66], i * 4); }
    else for (const i of s) { get(i, v); pos.set([v.x, v.y, v.z], i * 3); nor.set([N.getX(i), N.getY(i), N.getZ(i)], i * 3); fin[i * 4] = k; } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aFin', new THREE.BufferAttribute(fin, 4)); g.setAttribute('aPiv', new THREE.BufferAttribute(piv, 4)); m.R = 1; return e;
}

/* uOcA = creeping 0..1, direction of travel (radians, in the body's frame), squeeze of the jet 0..1, how still and settled 0..1;
   uOcH = height of the rock under the arms: 8 directions at 0.30, then 8 at 0.62 (body lengths, from the body's origin); uOcC = right under it
   iM = step phase, jet 0..1, turn of the eyes, seed */
export const OCTO_HEAD = /* glsl */`
uniform vec4 uOcA; uniform float uOcH[16]; uniform float uOcC;
float ocFloor(float th, float r){ float f = mod(th, 6.2831853)/0.7853982; int a = int(floor(f)) % 8, b = (a + 1) % 8; float u = fract(f); u = u*u*(3.0 - 2.0*u);
  float h1 = mix(uOcH[a], uOcH[b], u), h2 = mix(uOcH[a + 8], uOcH[b + 8], u); return r < 0.30 ? mix(uOcC, h1, r/0.30) : mix(h1, h2, min((r - 0.30)/0.32, 1.15)); }
void ocArm(inout vec3 p, inout vec3 n, vec4 a, float ph, float J, float sd){
  float th = a.x, t = a.y, W = uOcA.x, ds = a.w*t/10.0, reach = cos(th - uOcA.y), step3 = ph + 3.0*th, psi = th, phi = 0.0, lx = 1.0 + W*0.20*cos(step3)*(0.6 + 0.4*reach) - 0.10*uOcA.z*J;
  vec3 c = vec3(cos(th)*${R0}, ${Y0}, sin(th)*${R0});
  for (int i = 0; i < 10; i++) { float q = (float(i) + 0.5)*0.1*t, q2 = q*q;
    float sit = th + a.z*(1.5*q2 + 3.4*q2*q2*q2*(1.2 + 0.8*sin(uTime*0.33 + th*2.0))) + (0.16 + 0.10*W)*q*sin(uTime*0.62 + 2.0*th - 5.0*q) + 0.10*q*sin(uTime*1.07 + 5.0*th - 9.0*q);
    sit += W*q*(0.75*sin(uOcA.y - th) + 0.40*sin(step3) - a.z*0.5*q);
    float jt = th + 0.25*q*sin(uTime*2.1 + 2.0*th - 4.0*q);
    psi = mix(sit, jt, J);
    float dn = -0.80*(1.0 - smoothstep(0.22, 0.52, q)) + 0.10*sin(uTime*0.8 + 3.0*th - 8.0*q)*q;
    phi = mix(dn, -1.38 + 0.42*uOcA.z*(1.0 - q) + 0.16*sin(uTime*5.0 + th - 6.0*q)*q, J);
    c += ds*lx*vec3(cos(phi)*cos(psi), sin(phi), cos(phi)*sin(psi)); }
  float r = length(c.xz), up = max(0.0, sin(step3)), tip = smoothstep(0.55, 1.0, t);
  float fl = ocFloor(atan(c.z, c.x), r) + 0.052*(1.0 - t) + 0.006 + W*0.13*up*sin(3.1416*min(t*1.1, 1.0)) + 0.085*tip*max(0.0, sin(uTime*0.47 + 2.0*th + sd))*(1.0 - 0.5*uOcA.w);
  c.y = mix(c.y, fl, smoothstep(0.16, 0.50, t)*(1.0 - J));
  vec3 T = vec3(cos(phi)*cos(psi), sin(phi), cos(phi)*sin(psi)), N = vec3(-sin(phi)*cos(psi), cos(phi), -sin(phi)*sin(psi)), B = vec3(-sin(psi), 0.0, cos(psi));
  p = c + T*p.x + N*p.y + B*p.z; n = T*n.x + N*n.y + B*n.z;
  if (J > 0.0) { mat2 m = rot2(1.42*J); p.y -= ${Y0}; p.xy = m*p.xy; p.y += ${Y0}; n.xy = m*n.xy; }
}
void ocBody(inout vec3 p, inout vec3 n, float kind, float J, float look, float sd){
  if (abs(kind - 6.0) < 0.5) { vec3 e = vec3(0.083, 0.098, p.z > 0.0 ? 0.121 : -0.121), v = p - e; mat2 m = rot2(clamp(look, -0.45, 0.45)); v.xz = m*v.xz; n.xz = m*n.xz; p = v + e; }
  float man = kind > 0.5 && kind < 1.5 ? smoothstep(0.06, -0.10, p.x) : 0.0, br = sin(uTime*1.45 + sd) + 0.35*sin(uTime*0.61);
  p += n*(0.0085*man*br*(1.0 - J) - 0.020*man*uOcA.z*J + 0.0045*uOcA.w*step(kind, 1.5)*sin(p.x*95.0)*sin(p.y*88.0 + 1.0)*sin(p.z*91.0));      // breathes; skin stands up in bumps while it plays rock
  float a = man*(0.05*sin(uTime*0.42) - 0.10*uOcA.x*sin(uTime*2.0)) + J*0.62*smoothstep(0.10, -0.06, p.x); vec3 j = vec3(0.02, 0.05, 0.0); p -= j; mat2 m = rot2(a); p.xy = m*p.xy; n.xy = m*n.xy;
  float s = 0.10*look + 0.08*man*sin(uTime*0.29); m = rot2(s); p.xz = m*p.xz; n.xz = m*n.xz; p += j;
}
`;
export const OCTO_MOVE = /* glsl */`{ if (kind > 1.5 && kind < 3.5 || kind > 6.5) ocArm(p, n, aPiv, ph, clamp(ef, 0.0, 1.0), sd); else ocBody(p, n, kind, clamp(ef, 0.0, 1.0), bend, sd); }`;
export const octoUniforms = () => ({ uOcA: { value: new THREE.Vector4(0, 0, 0, 1) }, uOcH: { value: new Float32Array(16).fill(-SIT) }, uOcC: { value: -SIT } });

// the true surface of rock and seabed around one place, read once from the triangles that are drawn (topY only knows half-metre cells)
export function rockField(scene, cx, cz, half, topY, step = 0.06) {
  const n = Math.ceil(2 * half / step) + 1, H = new Float32Array(n * n).fill(-1e4), x0 = cx - half, z0 = cz - half; let found = 0;
  scene.traverse(o => { if (!o.isMesh || !o.userData || o.userData.kind !== 'solid' || !o.geometry.index) return; const b = o.geometry.boundingBox; if (b && (b.min.x > cx + half || b.max.x < cx - half || b.min.z > cz + half || b.max.z < cz - half)) return;
    const P = o.geometry.attributes.position, A = P.array, I = o.geometry.index.array; if (P.itemSize !== 3 || P.isInterleavedBufferAttribute) return;
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b2 = I[t + 1] * 3, c = I[t + 2] * 3, ax = (A[a] - x0) / step, az = (A[a + 2] - z0) / step, bx = (A[b2] - x0) / step, bz = (A[b2 + 2] - z0) / step, dx = (A[c] - x0) / step, dz = (A[c + 2] - z0) / step;
      const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx))), i1 = Math.min(n - 1, Math.floor(Math.max(ax, bx, dx))), j0 = Math.max(0, Math.ceil(Math.min(az, bz, dz))), j1 = Math.min(n - 1, Math.floor(Math.max(az, bz, dz))); if (i0 > i1 || j0 > j1) continue; const D = (bx - ax) * (dz - az) - (dx - ax) * (bz - az); if (Math.abs(D) < 1e-9) continue;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = ((i - ax) * (dz - az) - (dx - ax) * (j - az)) / D, v = ((bx - ax) * (j - az) - (i - ax) * (bz - az)) / D; if (u < 0 || v < 0 || u + v > 1) continue; const y = A[a + 1] + u * (A[b2 + 1] - A[a + 1]) + v * (A[c + 1] - A[a + 1]); found++; if (y > H[j * n + i]) H[j * n + i] = y; } } });
  if (!found) return topY; for (let k = 0; k < n * n; k++) if (H[k] < -9e3) H[k] = topY(x0 + k % n * step, z0 + Math.floor(k / n) * step);
  return (x, z) => { const u = (x - x0) / step, v = (z - z0) / step, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > n - 2 || j > n - 2) return topY(x, z); const k = j * n + i, a = u - i, b = v - j; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b; };
}

const q = new THREE.Quaternion();
export class Octo {
  constructor(kit, R, spot, fwd, top, size, eye) { Object.assign(this, { kit, R, top, size, home: spot.slice(), x: spot[0], y: 0, z: spot[2], yaw: 0, st: 'sit', t: 5, ph: 0, J: 0, W: 0, k: 0, pale: 0, set: 1, look: 0, vx: 0, vy: 0, vz: 0, tr: 0, sq: 0, jt: 0, auto: 26, U: kit.octo, first: true, r: 0.45, spots: [], n: 0, ty: 0 });
    // its places: rather level rock in sight of the rider; the den is the best of them, the others are where it creeps to
    this.eye = eye; const all = this.seats = []; for (let i = -18; i <= 18; i++) for (let j = -18; j <= 18; j++) { const x = spot[0] + i * 0.11, z = spot[2] + j * 0.11, s = this.seat(x, z); if (s < 9) all.push([s, x, z]); }
    const L = all.map(p => [p[0] + 0.7 * Math.hypot(p[1] - spot[0], p[2] - spot[2]), p[1], p[2]]).sort((a, b) => a[0] - b[0]);
    if (L.length) { this.home[0] = L[0][1]; this.home[2] = L[0][2]; } const hx = this.home[0], hz = this.home[2], h0 = this.g(hx, hz); this.home[1] = h0;
    for (const [c, x, z] of L) { if (this.spots.length > 5) break; const d = Math.hypot(x - hx, z - hz); if (d < 0.34 || d > 0.9 || Math.abs(this.g(x, z) - h0) > 0.4 || Math.abs(this.g((x + hx) / 2, (z + hz) / 2) - h0) > 0.4 || this.spots.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.25)) continue; this.spots.push([x, z]); }
    if (!this.spots.length) this.spots.push([hx - 0.2 * fwd[1], hz + 0.2 * fwd[0]]); this.x = hx; this.z = hz; this.y = this.ty = h0 + SIT * size; }
  // height the body rests at: the highest rock under it
  g(x, z) { const t = this.top, r = 0.09; return Math.max(t(x, z), t(x + r, z) - 0.03, t(x - r, z) - 0.03, t(x, z + r) - 0.03, t(x, z - r) - 0.03); }
  // how good a seat is: 0 = level, right height, in plain sight; 9 and more = no
  seat(x, z) { const E = this.eye, h = this.g(x, z), D = Math.hypot(x - E[0], h - E[1], z - E[2]); if (D < 1.45 || D > 4.2) return 99; let rough = 0; for (let a = 0; a < 8; a++) rough += Math.abs(this.top(x + 0.26 * Math.cos(a * 0.785), z + 0.26 * Math.sin(a * 0.785)) - h); let hid = 0; for (const [up, near] of [[0.20, 0.1], [0.07, 0.16], [0.02, 0.30]]) for (let k = 1; k < 40; k++) { const f = k / 40 * (1 - near / D), y = E[1] + (h + up - E[1]) * k / 40; if (this.top(E[0] + (x - E[0]) * f, E[2] + (z - E[2]) * f) > y) { hid += up > 0.05 ? 9 : 0.5; break; } } return hid + rough / 8 * 2.5 + 0.4 * Math.abs(D - 1.9) + Math.max(0, h - E[1] + 0.12) * 4 + 0.9 * Math.max(0, E[1] - 0.35 - h); }
  hit(f = 1) { if (this.st === 'jet' || this.st === 'coil' || f < 0.2) return; this.st = 'coil'; this.t = 0.32; }
  step(dt, time, here, blush) {
    const R = this.R, S = this.size, D = Math.hypot(this.x - R.x, this.y - R.y, this.z - R.z); if (D > this.kit.melt + 1) { this.first = true; return; }
    if (this.first || R.jumped) { this.first = false; this.x = this.home[0]; this.z = this.home[2]; this.y = this.ty = this.g(this.x, this.z) + SIT * S; this.st = 'sit'; this.t = 4.5; this.J = this.W = 0; this.auto = 26; this.yaw = Math.atan2(-(R.z - this.z), R.x - this.x) + 0.5; }
    this.t -= dt; const rnd = Math.abs(Math.sin(time * 12.9898 + this.n * 4.1)) % 1, face = Math.atan2(-(R.z - this.z), R.x - this.x); let W = 0, J = 0, sp = 0, dx = 0, dz = 0, settled = 0, turn = 0.5, yawT = this.yaw;
    if (here) { this.auto -= dt; if (this.auto < 0 && this.st === 'sit') { this.auto = 48 + 30 * rnd; this.hit(); } } if (D < 1.02 + 0.2 * S && this.st !== 'jet') this.hit();
    if (this.st === 'sit') { settled = 1; yawT = face + 0.45 + 0.3 * Math.sin(time * 0.11); turn = 0.25; if (this.t < 0) { const s = this.spots[Math.floor(rnd * this.spots.length) % this.spots.length], back = Math.hypot(this.x - this.home[0], this.z - this.home[2]) > 0.3; this.gx = back ? this.home[0] : s[0]; this.gz = back ? this.home[2] : s[1]; this.st = 'creep'; this.t = 14; this.n++; } }
    if (this.st === 'creep') { dx = this.gx - this.x; dz = this.gz - this.z; const d = Math.hypot(dx, dz) + 1e-4; dx /= d; dz /= d; W = 1; sp = Math.min(this.far ? 0.42 : 0.13, d * 0.8 + 0.02) * (0.65 + 0.35 * Math.sin(this.ph)); yawT = face + 0.55 * Math.sin(time * 0.2); turn = 0.6; if (d < 0.05 || this.t < 0 && !this.far) { this.st = 'sit'; this.t = 7 + 8 * rnd; this.far = false; } }
    if (this.st === 'coil') { yawT = face; turn = 7; if (this.t < 0) { this.st = 'jet'; this.jt = 0; let b = 1e9, T = null; for (const p of this.seats) { const d = Math.hypot(p[1] - this.x, p[2] - this.z); if (d < 0.7 || d > 2.1) continue; const c = p[0] + 0.9 * Math.max(0, D - Math.hypot(p[1] - R.x, p[2] - R.z)) + 0.35 * Math.abs(d - 1.3) + 0.5 * Math.abs(Math.sin(p[1] * 7 + p[2] * 5 + this.n)); if (c < b) { b = c; T = p; } }      // it makes for another seat in plain sight
        if (!T) T = this.spots.map(p => [0, p[0], p[1]]).concat([[0, this.home[0], this.home[2]]]).sort((p, q) => Math.hypot(q[1] - this.x, q[2] - this.z) - Math.hypot(p[1] - this.x, p[2] - this.z))[0]; this.n++; this.gx = T[1]; this.gz = T[2]; const a = Math.atan2(-(this.gz - this.z), this.gx - this.x);
        this.dx = Math.cos(a); this.dz = -Math.sin(a); this.vy = 0.55; this.sp = 0.5; } }
    if (this.st === 'jet') { this.jt += dt; const c = this.jt % 0.62 / 0.62; this.sq += ((c < 0.3 ? 1 : 0) - this.sq) * Math.min(1, dt * 12); this.sp += ((c < 0.3 && this.jt < 1.5 ? 1.75 : 0.25) - this.sp) * Math.min(1, dt * (c < 0.3 ? 7 : 1.5)); J = this.jt < 2.1 ? 1 : 0; { const ex = this.gx - this.x, ez = this.gz - this.z, d = Math.hypot(ex, ez) + 1e-4; this.sp = Math.min(this.sp, d * 2.2 + 0.03); if (d > 0.12) { this.dx = ex / d; this.dz = ez / d; } } dx = this.dx; dz = this.dz; yawT = Math.atan2(dz, -dx); turn = 5; const nx = this.x + dx * this.sp * dt, nz = this.z + dz * this.sp * dt, f = this.g(nx, nz) + SIT * S; this.x = nx; this.z = nz; this.vy += ((this.jt < 1.0 ? 0.55 : -0.55) - this.vy) * Math.min(1, dt * 2.2); this.y += this.vy * dt; if (this.y < f + 0.02 && this.jt > 0.5) { this.y += (f + 0.02 - this.y) * Math.min(1, dt * 8); if (this.jt > 2.0) { this.st = 'sit'; this.t = 5; this.far = true; this.ty = this.y; } } }
    else { this.sq *= 1 - Math.min(1, dt * 4); this.x += dx * sp * dt; this.z += dz * sp * dt; this.ty += (this.g(this.x, this.z) + SIT * S - this.ty) * Math.min(1, dt * 2.5); this.y += (this.ty + (this.st === 'coil' ? 0.05 : 0.012 * W * Math.sin(this.ph * 2)) - this.y) * Math.min(1, dt * 7); }
    if (this.st === 'sit' && this.far && this.t < 0.1) { this.gx = this.home[0]; this.gz = this.home[2]; this.st = 'creep'; this.t = 20; }
    const e = (v, to, k) => v + (to - v) * Math.min(1, dt * k); this.W = e(this.W, W, 2.2); this.J = e(this.J, J, J ? 6 : 2.4); this.set = e(this.set, settled, settled ? 0.35 : 2); this.pale = e(this.pale, this.st === 'coil' || this.st === 'jet' && this.jt < 0.9 ? 1 : 0, this.st === 'coil' ? 9 : 1.4); this.k = e(this.k, Math.max(blush * (this.st === 'sit' ? 1 : 0), this.st === 'jet' && this.jt > 0.7 ? 1 : 0, 0.55 * W), 1.1); this.ph = (this.ph + dt * (1.2 + 1.9 * this.W) * (this.far ? 1.7 : 1)) % (TAU * 60);
    this.yaw = wrapA(this.yaw + cl(wrapA(yawT - this.yaw) * 2, -turn, turn) * dt); const rel = wrapA(face - this.yaw); this.look = e(this.look, cl(rel, -0.7, 0.7), 5); if (sp > 0.01) this.tr += wrapA(Math.atan2(dz, dx) + this.yaw - this.tr) * Math.min(1, dt * 3);
    const U = this.U, H = U.uOcH.value, k = Math.min(1, dt * 6), c0 = Math.cos(this.yaw), s0 = Math.sin(this.yaw); U.uOcA.value.set(this.W, this.tr, this.sq, this.set);
    for (let i = 0; i < 16; i++) { if (!R.jumped && (i + this.n + Math.round(time * 60)) % 4) continue; const a = (i % 8) / 8 * TAU, d = (i < 8 ? 0.30 : 0.62) * S, lx = Math.cos(a) * d, lz = Math.sin(a) * d, h = cl((this.top(this.x + lx * c0 + lz * s0, this.z - lx * s0 + lz * c0) - this.y) / S, i < 8 ? -0.26 : -0.46, i < 8 ? 0.14 : 0.24); H[i] += (h - H[i]) * (R.jumped ? 1 : Math.min(1, k * 4)); }
    U.uOcC.value = -SIT; const p = 1 + 0.55 * this.pale - 0.12 * this.W; this.kit.put(this.kit.sp.octopus, D, this.x, this.y, this.z, S, pose(q, this.yaw, 0, 0), this.ph, this.J, this.look, 0.37, p, p, p, this.k);
  }
}

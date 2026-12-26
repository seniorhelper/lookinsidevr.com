// Eggs and larvae at the bottom of their cells. They are simply there: full size as soon as the angle lets anybody look into the cell
// (the cells are deep, so beyond about 8 units only walls are seen; the lists reach 11).
import * as THREE from 'three';
import { LIGHT_GLSL, END } from '../glsl.js';
const TT = Math.tan(13 * Math.PI / 180), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// grain of rice, slightly bent (egg) or a fat ringed C (larva). Built standing on the cell floor, +z out of the cell.
function geo(path, rad, n, c, flat) {
  const P = [], N = [], ix = []; const at = t => path(t), T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
  const ring = (t, k, o) => { a.fromArray(at(Math.max(0, t - .01))); b.fromArray(at(Math.min(1, t + .01))); T.subVectors(b, a).normalize(); S.fromArray(flat).addScaledVector(T, -T.dot(S.fromArray(flat))).normalize(); U.crossVectors(T, S); p.fromArray(at(t)); const r = rad(t), h = k / c * Math.PI * 2; return o.copy(p).addScaledVector(S, Math.cos(h) * r).addScaledVector(U, Math.sin(h) * r); };
  const q = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i <= n; i++) for (let k = 0; k <= c; k++) { const t = i / n; ring(t, k, q); P.push(q.x, q.y, q.z); const e = .004; ring(Math.min(1, t + e), k, q1); ring(Math.max(0, t - e), k, q2); q1.sub(q2); ring(t, k + .02, q2); ring(t, k - .02, nn); q2.sub(nn); nn.crossVectors(q2, q1); p.fromArray(at(t)); q.sub(p); if (nn.lengthSq() < 1e-16) nn.subVectors(p, p.clone().fromArray(at(t < .5 ? .05 : .95))); else if (nn.dot(q) < 0) nn.negate(); nn.normalize(); N.push(nn.x, nn.y, nn.z); }
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { const A = i * (c + 1) + k, B = A + c + 1; ix.push(A, B, A + 1, B, B + 1, A + 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); return g;
}
const cap = (t, e) => Math.sqrt(Math.max(1e-5, 1 - Math.max(0, (e - t) / e, (t - 1 + e) / e) ** 2));
export const eggGeo = () => geo(t => [Math.sin(t * 2.2) * .020, .006 * t, .002 + t * .168], t => (.021 - .004 * t) * cap(t, .16), 10, 8, [0, 1, 0]);
export const larvaGeo = () => geo(t => { const a = .5 + t * 4.75, r = .128 + .008 * Math.sin(t * Math.PI); return [Math.cos(a) * r, Math.sin(a) * r, .100 + .006 * Math.cos(t * 6)]; }, t => { const f = t * 13, k = Math.abs(f - Math.round(f)) * 2; return (.046 + .050 * Math.sin(Math.PI * Math.min(1, t * 1.04 + .03)) ** .6) * (0.945 + .055 * Math.sqrt(k)) * cap(t, .13); }, 44, 10, [0, 0, 1]);

const VS = /* glsl */`precision highp float; attribute vec4 iM0, iM1, iM2, iA; varying vec3 vP, vN, vL; varying float vD;
void main(){ vec4 p = vec4(position, 1.0); float w = sin(iA.y * 6.283 + uT * 0.9 + position.x * 9.0) * 0.004 * iA.z; p.xy += w; vec3 q = vec3(dot(iM0, p), dot(iM1, p), dot(iM2, p)); vP = q; vN = vec3(dot(iM0.xyz, normal), dot(iM1.xyz, normal), dot(iM2.xyz, normal)); vL = position; vD = iA.x; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`;
const FS = /* glsl */`precision highp float; ${LIGHT_GLSL} varying vec3 vP, vN, vL; varying float vD;
void main(){ vec3 Vv = vP - cameraPosition; float dist = length(Vv); vec3 V = -Vv / dist, N = normalize(vN), E, F; vec3 c = vec3(1.95, 1.74, 1.34); float hole = mix(1.0, 0.68, clamp(vD, 0.0, 1.0)), nv = max(dot(N, V), 0.0);
  vec3 e2 = fillL(vP, N, 0.55, F), e1 = entrance(vP, N, 0.6, E) * 0.25; float ao = 0.42 + 0.58 * ss(0.0, 0.16, vL.z); if (abs(vD) > 0.0) { float a = atan(vL.y, vL.x); ao *= 0.86 + 0.14 * sqrt(0.5 + 0.5 * cos(a * 15.7)); } vec3 L = (ambIn(vP, vec3(0.0, 0.6, 0.0)) * 0.8 + e2 + e1) * hole * ao + vec3(1.35, 1.0, 0.62) * through(vP) * 0.20;
  vec3 col = c * (L + vec3(0.050, 0.040, 0.026) * hole) * mix(vec3(1.0, 0.80, 0.58), vec3(1.0), ao); col *= mix(1.12, 0.52, pow(1.0 - nv, 1.4)); col += c * vec3(0.10, 0.075, 0.040) * pow(1.0 - nv, 2.5); vec3 H = normalize(F + V); col += uFill * hole * (0.035 * pow(max(dot(N, H), 0.0), 16.0) + 0.05 * pow(max(dot(N, H), 0.0), 4.0) + 0.55 * pow(max(dot(N, H), 0.0), 90.0)) * (1.0 - ss(5.0, 11.0, dist)); col += envIn(reflect(-V, N), vP) * hole * (0.01 + 0.05 * pow(1.0 - nv, 4.0));
  gl_FragColor = vec4(fogMix(col, vP, 1.0), 1.0); ${END} }`;

export function buildBrood(U, uTime, COMBS, cellAt, COLS, ROWS, toWorld) {
  const mat = new THREE.ShaderMaterial({ name: 'brood', vertexShader: 'uniform float uT;\n' + VS.replace('precision highp float;', ''), fragmentShader: FS, uniforms: { ...U, uT: uTime } }), group = new THREE.Group(), lists = [], out = {}, MAX = [420, 420]; group.name = 'brood';
  for (const c of COMBS) { const L = []; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { cellAt(c, i, j, out); if (out.kind !== 'egg' && out.kind !== 'larva') continue; const k = out.kind === 'larva' ? 1 : 0, p = toWorld(c, out.x, out.y, 0), h = (i * 73 + j * 151) % 97 / 97, age = out.age ?? h; L.push(p[0], p[1], p[2], k, age, h); } lists.push({ c, L: new Float32Array(L) }); }
  const D = [eggGeo(), larvaGeo()].map((g, k) => { const a = {}; for (const n of ['iM0', 'iM1', 'iM2', 'iA']) { a[n] = new THREE.InstancedBufferAttribute(new Float32Array(MAX[k] * 4), 4); a[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a[n]); } const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = k ? 'larvae' : 'eggs'; group.add(m); return { g, a, m, n: 0 }; });
  const last = new THREE.Vector3(1e9, 0, 0);
  function update(eye, fwd) {
    if (eye.distanceToSquared(last) < .12 && fwd.dot(this.f || fwd) > .997) return; last.copy(eye); (this.f || (this.f = new THREE.Vector3())).copy(fwd); D[0].n = D[1].n = 0;
    for (const { c, L } of lists) { const h = (eye.x - c.origin[0]) * c.normal[0]; if (h < 0 || h > 11) continue; const us = c.uAxis[2], nx = c.normal[0];
      for (let e = 0; e < L.length; e += 6) { const dz = L[e + 2] - eye.z; if (dz > 11 || dz < -11) continue; const dy = L[e + 1] - eye.y, dx = L[e] - eye.x, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > 11 || dx * fwd.x + dy * fwd.y + dz * fwd.z < d * .15 - 1.8) continue; const k = L[e + 3], q = D[k]; if (q.n >= MAX[k]) continue;
        const age = L[e + 4], s = k ? .52 + .52 * age : 1, dep = k ? 1.22 - .30 * age : 1.262, a = L[e + 5] * 6.283, ca = Math.cos(a) * s, sa = Math.sin(a) * s, o = q.n++ * 4, y = L[e + 1] - dep * TT, x = L[e] - nx * dep;   // face axes: u = (0,0,us), v = (0,1,0), n = (nx,0,0)
        const m0 = q.a.iM0.array, m1 = q.a.iM1.array, m2 = q.a.iM2.array, A = q.a.iA.array; m0[o] = 0; m0[o + 1] = 0; m0[o + 2] = nx * s; m0[o + 3] = x; m1[o] = sa; m1[o + 1] = ca; m1[o + 2] = 0; m1[o + 3] = y; m2[o] = us * ca; m2[o + 1] = -us * sa; m2[o + 2] = 0; m2[o + 3] = L[e + 2]; A[o] = dep * .8; A[o + 1] = L[e + 5]; A[o + 2] = k; } }
    for (const q of D) { q.g.instanceCount = q.n; q.m.visible = q.n > 0; if (q.n) for (const n in q.a) { q.a[n].clearUpdateRanges(); q.a[n].addUpdateRange(0, q.n * 4); q.a[n].needsUpdate = true; } }
  }
  return { group, update, D };
}

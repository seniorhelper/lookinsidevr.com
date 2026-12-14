// Western honey bee (Apis mellifera) built in code: geometry (hero and crowd detail), materials (velvet hair, faceted
// compound eyes, glossy banded abdomen, veined wings, soft motion-blur wing discs) and an instanced swarm with slow,
// smooth motion. Scale: about 13 m from head to sting (1 m here is about 1 mm). Head toward -Z, back toward +Y.
import * as THREE from 'three';
import { hairTexture } from './tex.js';
import { maskSun } from './fx.js';

// ---------------------------------------------------------------- geometry builder
class Builder {
  constructor() { this.P = []; this.N = []; this.C = []; this.A = []; this.G = []; this.UV = []; this.I = []; this.n = 0; }
  // add a grid of rows x cols vertices; f(i, j) -> [x,y,z, r,g,b, part, rigType, rigW, u, v]; closedJ wraps columns
  grid(rows, cols, f, flip = false) {
    const base = this.n;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const v = f(i / rows, j / cols); this.P.push(v[0], v[1], v[2]); this.C.push(v[3], v[4], v[5]); this.A.push(v[6]); this.G.push(v[7], v[8]); this.UV.push(v[9] ?? j / cols, v[10] ?? i / rows); this.N.push(0, 0, 0); this.n++; }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = base + i * (cols + 1) + j, b = a + cols + 1;
      if (flip) this.I.push(a, a + 1, b, b, a + 1, b + 1); else this.I.push(a, b, a + 1, b, b + 1, a + 1); }
    return [base, this.n];
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.A, 1)); g.setAttribute('aRig', new THREE.Float32BufferAttribute(this.G, 2));
    // drop the zero-area triangles that grids make at the poles of closed shapes (no visible change, fewer triangles)
    const P = this.P, same = (a, b) => Math.abs(P[a * 3] - P[b * 3]) + Math.abs(P[a * 3 + 1] - P[b * 3 + 1]) + Math.abs(P[a * 3 + 2] - P[b * 3 + 2]) < 1e-5, I = [];
    for (let t = 0; t < this.I.length; t += 3) { const a = this.I[t], b = this.I[t + 1], c = this.I[t + 2]; if (!same(a, b) && !same(b, c) && !same(a, c)) I.push(a, b, c); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2)); g.setIndex(I); g.computeVertexNormals();
    // weld normals across the seam of closed grids (same position, same part) so shading is smooth
    const p = g.attributes.position, nn = g.attributes.normal, map = new Map();
    for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500) + ',' + this.A[i]; let L = map.get(k); if (!L) map.set(k, L = []); L.push(i); }
    map.forEach(L => { if (L.length < 2) return; let x = 0, y = 0, z = 0; L.forEach(i => { x += nn.getX(i); y += nn.getY(i); z += nn.getZ(i); }); const l = Math.hypot(x, y, z) || 1; L.forEach(i => nn.setXYZ(i, x / l, y / l, z / l)); });
    return g;
  }
}
const lerp = (a, b, t) => a + (b - a) * t;
const ssm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HEX = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const lin = c => c.map(v => Math.pow(v, 2.2));            // vertex colors are linear
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ellipsoid along Z from front pole (t = 0) to back pole (t = 1); shape(t, a) may return [dx, dy, scaleR]; col(t, a) -> [r,g,b,part]
function blob(B, c, r, seg, rings, col, shape, rig = [0, 0]) {
  return B.grid(rings, seg, (t, s) => {
    const th = t * Math.PI, a = s * Math.PI * 2, sh = shape ? shape(t, a) : [0, 0, 1];
    const x = Math.sin(th) * Math.cos(a) * r[0] * sh[2], y = Math.sin(th) * Math.sin(a) * r[1] * sh[2], z = -Math.cos(th) * r[2];
    const cc = col(t, a, x, y); return [c[0] + x + sh[0], c[1] + y + sh[1], c[2] + z, cc[0], cc[1], cc[2], cc[3], rig[0], rig[1], s, t];
  }, true);
}
// tapered tube through points (array of [x,y,z]); radii per point; rig weight grows along the tube
function tube(B, pts, rad, sides, colA, colB, part, rigType, flatX = 1) {
  const n = pts.length, V = (i) => new THREE.Vector3(...pts[i]);
  const T = [], Nn = [], Bn = []; const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) { const t = V(Math.min(n - 1, i + 1)).sub(V(Math.max(0, i - 1))).normalize(); T.push(t); const nn = Math.abs(t.dot(up)) > 0.9 ? new THREE.Vector3(1, 0, 0) : up; const b = new THREE.Vector3().crossVectors(t, nn).normalize(); Bn.push(b); Nn.push(new THREE.Vector3().crossVectors(b, t).normalize()); }
  B.grid(n - 1, sides, (ti, s) => {
    const i = Math.round(ti * (n - 1)), a = s * Math.PI * 2, p = V(i), r = rad[i];
    const o = Nn[i].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(Bn[i], Math.sin(a) * r * flatX);
    const cc = mixc(colA, colB, ti); return [p.x + o.x, p.y + o.y, p.z + o.z, cc[0], cc[1], cc[2], part, rigType, ti, s, ti];
  });
}

// part ids: 0 hair (velvet), 1 compound eye, 2 glossy cuticle, 3 wing (unused in body), 4 pollen load
const C_HAIR = lin(HEX(0xc89a5e)), C_HAIR_D = lin(HEX(0x7a5430)), C_DARK = lin(HEX(0x2a1c12)), C_AMBER = lin(HEX(0xc98a2c)), C_AMBER_D = lin(HEX(0x8a4f16)),
  C_EYE = lin(HEX(0x2b2420)), C_LEG = lin(HEX(0x3a2a1c)), C_BAND = lin(HEX(0xd9b77a)), C_POLLEN = lin(HEX(0xf0a020));

/* opts: hero (more detail), queen (long abdomen), pollen (pollen loads on the hind legs) */
export function beeGeometry(opts = {}) {
  const B = new Builder(), H = !!opts.hero, Q = !!opts.queen;
  const D = H ? { head: [22, 16], eye: [16, 10], thx: [22, 16], abd: [22, 28], ts: 6, fl: 7 } : { head: [6, 4], eye: [4, 3], thx: [7, 5], abd: [8, 7], ts: 3, fl: 2 };
  // head: a rounded triangle seen from the front, face tilted down
  blob(B, [0, 0.15, -5.0], [1.95, 1.8, 1.15], D.head[0], D.head[1], (t, a, x, y) => { const face = ssm(0.0, 0.35, 1 - t) * ssm(-1.2, 0.6, -y); return [...mixc(C_DARK, C_HAIR_D, face * 0.7), 0]; },
    (t, a) => [0, 0, 1 + 0.12 * Math.sin(a)], [0, 0]);
  // compound eyes: big kidney shapes on the sides
  for (const sx of [-1, 1]) blob(B, [sx * 1.32, 0.35, -5.0], [0.72, 1.45, 0.95], D.eye[0], D.eye[1], () => [...C_EYE, 1], (t, a) => [0, 0, 1 - 0.1 * Math.cos(a) * sx]);
  if (H) for (const o of [[0, 1.78, -4.85], [-0.42, 1.62, -4.6], [0.42, 1.62, -4.6]]) blob(B, o, [0.2, 0.16, 0.2], 8, 5, () => [...C_EYE, 1]);   // three ocelli
  // antennae (elbowed): scape up and forward, flagellum out and forward
  for (const sx of [-1, 1]) {
    tube(B, [[sx * 0.35, 0.55, -6.0], [sx * 0.5, 1.2, -6.9], [sx * 0.62, 1.65, -7.45]], [0.18, 0.16, 0.15], D.ts, C_LEG, C_LEG, 2, 7 + (sx > 0 ? 1 : 0));
    const fl = D.fl, pts = [], rd = []; for (let i = 0; i <= fl; i++) { const t = i / fl; pts.push([sx * (0.62 + t * 1.3), 1.65 + Math.sin(t * 2.2) * 0.55, -7.45 - t * 2.4]); rd.push(0.15 - t * 0.04); }
    tube(B, pts, rd, D.ts, C_LEG, C_DARK, 2, 7 + (sx > 0 ? 1 : 0));
  }
  if (H) for (const sx of [-1, 1]) tube(B, [[sx * 0.5, -0.9, -5.9], [sx * 0.35, -1.35, -6.2], [sx * 0.1, -1.45, -6.05]], [0.22, 0.17, 0.08], 5, C_AMBER_D, C_DARK, 2, 0);   // mandibles
  // thorax: big fuzzy barrel
  const TQ = Q ? 1.08 : 1;
  blob(B, [0, 0.25, -1.7], [2.15 * TQ, 2.05 * TQ, 2.5 * TQ], D.thx[0], D.thx[1], (t, a, x, y) => [...mixc(C_HAIR_D, C_HAIR, ssm(-1.5, 1.6, y) * 0.85), 0]);
  blob(B, [0, 0.0, 0.85], [0.65, 0.6, 0.55], H ? 10 : 4, H ? 6 : 2, () => [...C_DARK, 2]);   // petiole
  // abdomen: the banding (amber, dark rear margins, pale hair bands) is drawn by the shader from aT, so even the
  // crowd model with very few rings has crisp stripes
  const AL = Q ? 5.9 : 3.75, AR = Q ? 1.95 : 2.3, AC = 1.3 + AL;
  const ab0 = B.n;
  blob(B, [0, -0.25, AC], [AR, AR * 0.92, AL], D.abd[0], D.abd[1], (t) => (t < 0.06 ? [...C_HAIR_D, 0] : [...C_AMBER, 2]),
    (t) => { const seg = Math.max(0, (t - 0.06) / 0.94 * 6), k = seg - Math.floor(seg); const droop = -Math.pow(t, 2.2) * (Q ? 1.6 : 1.1); return [0, droop, 1 + (t > 0.06 ? 0.045 * k - 0.02 : 0) * (H ? 1 : 0)]; }, [9, 1]);
  const ab1 = B.n;
  // legs: front, middle, hind (hind tibia flattened into the pollen basket)
  const legs = [
    [[0.75, -1.35, -2.7], [2.15, -1.55, -3.55], [2.4, -2.75, -3.95], [2.55, -3.0, -4.7]],
    [[0.85, -1.45, -1.7], [2.85, -1.45, -1.55], [3.35, -2.75, -1.35], [3.65, -3.0, -0.8]],
    [[0.85, -1.45, -0.75], [2.75, -1.55, 0.45], [3.15, -2.55, 2.65], [3.3, -3.0, 3.7]]];
  legs.forEach((L, li) => { for (const sx of [-1, 1]) {
    const P = L.map(p => [p[0] * sx, p[1], p[2]]), rt = 1 + li * 2 + (sx > 0 ? 1 : 0), sd = D.ts;
    if (H) { tube(B, [P[0], P[1]], [0.42, 0.3], sd, C_HAIR_D, C_LEG, 0, rt);
      tube(B, [P[1], [(P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2, (P[1][2] + P[2][2]) / 2], P[2]], li === 2 ? [0.3, 0.55, 0.42] : [0.28, 0.26, 0.22], sd, C_LEG, C_LEG, 2, rt, li === 2 ? 0.45 : 1); }
    else tube(B, [P[0], P[1], P[2]], li === 2 ? [0.4, 0.3, 0.5] : [0.4, 0.28, 0.22], sd, C_HAIR_D, C_LEG, 2, rt);
    tube(B, [P[2], P[3]], [0.18, 0.1], sd, C_LEG, C_DARK, 2, rt);
    if (opts.pollen && li === 2) blob(B, [(P[1][0] + P[2][0]) / 2 + sx * 0.45, (P[1][1] + P[2][1]) / 2 - 0.05, (P[1][2] + P[2][2]) / 2], [0.95, 0.95, 1.35], H ? 12 : 5, H ? 8 : 3, () => [...C_POLLEN, 4], null, [rt, 0.7]);
  } });
  const g = B.geometry();
  // aT: position along the abdomen (0 front, 1 tip) for the shader's stripes; queens add 2; -1 elsewhere
  const aT = new Float32Array(g.attributes.position.count).fill(-1), uv = g.attributes.uv;
  for (let i = ab0; i < ab1; i++) aT[i] = uv.getY(i) + (Q ? 2 : 0);
  g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  // legs move with the hip fixed: weight 0 at the hip, 1 at the foot
  const rig = g.attributes.aRig, pos = g.attributes.position;
  for (let i = 0; i < rig.count; i++) { const tpe = rig.getX(i); if (tpe >= 1 && tpe <= 6) { const li = Math.floor((tpe - 1) / 2), hip = legs[li][0]; const d = Math.hypot(Math.abs(pos.getX(i)) - hip[0], pos.getY(i) - hip[1], pos.getZ(i) - hip[2]); rig.setY(i, Math.min(1, d / 4.2)); }
    if (tpe >= 7 && tpe <= 8) { const d = Math.hypot(pos.getY(i) - 0.55, pos.getZ(i) + 6.0); rig.setY(i, Math.min(1, d / 4)); }
    if (tpe === 9) rig.setY(i, ssm(1.5, AC + AL, pos.getZ(i))); }
  g.userData.abdomenEnd = AC + AL;
  return g;
}

// hairy parts only, pushed out along the normal in shells (for the fur coat)
export function shellGeometry(body, shells, step) {
  const P = body.attributes.position, N = body.attributes.normal, A = body.attributes.aPart, C = body.attributes.color, UV = body.attributes.uv, I = body.index.array;
  const keepV = new Int32Array(P.count).fill(-1), pos = [], nor = [], col = [], uv = [], sh = [], idx = [];
  let nv = 0; const tri = [];
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (A.getX(a) < 0.5 && A.getX(b) < 0.5 && A.getX(c) < 0.5 && body.attributes.aRig.getX(a) < 1) tri.push(a, b, c); }
  for (let s = 1; s <= shells; s++) {
    keepV.fill(-1); const base = nv;
    for (const v of tri) { if (keepV[v] >= 0) continue; keepV[v] = nv++; const o = step * s; pos.push(P.getX(v) + N.getX(v) * o, P.getY(v) + N.getY(v) * o, P.getZ(v) + N.getZ(v) * o); nor.push(N.getX(v), N.getY(v), N.getZ(v));
      col.push(C.getX(v) * 1.15, C.getY(v) * 1.12, C.getZ(v) * 1.05); uv.push(UV.getX(v) * 7, UV.getY(v) * 5); sh.push(s / shells); }
    for (const v of tri) idx.push(keepV[v]); void base;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aShell', new THREE.Float32BufferAttribute(sh, 1)); g.setIndex(idx);
  return g;
}

// folded wings lying over the abdomen (walking bees), as textured quads
export function foldedWingGeometry(queen) {
  const pos = [], uv = [], idx = []; let n = 0;
  const quad = (base, tip, width, lift) => { const dx = tip[0] - base[0], dz = tip[2] - base[2], l = Math.hypot(dx, dz), px = -dz / l * width * 0.5, pz = dx / l * width * 0.5;
    const v = [[base[0] - px, base[1], base[2] - pz], [base[0] + px, base[1], base[2] + pz], [tip[0] + px, tip[1] + lift, tip[2] + pz], [tip[0] - px, tip[1] + lift, tip[2] - pz]];
    v.forEach(p => pos.push(...p)); uv.push(0, 0.05, 0, 0.95, 1, 0.95, 1, 0.05); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  const len = queen ? 8.2 : 9.6;
  for (const sx of [-1, 1]) { quad([sx * 1.0, 2.0, -1.6], [sx * 1.9, 1.75, -1.6 + len], 3.4, -0.2); quad([sx * 0.9, 1.85, -0.9], [sx * 1.5, 1.6, -0.9 + len * 0.66], 2.2, -0.1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// wing-beat blur: one soft fan on each side, sweeping from forward-out to back-out (uv.x = radius 0..1, uv.y = sweep 0..1)
export function blurWingGeometry(R = 9.6, seg = 14) {
  const pos = [], uv = [], idx = []; let n = 0;
  for (const sx of [-1, 1]) {
    const c = [sx * 1.25, 1.9, -1.5], a0 = -1.05, a1 = 1.15;   // sweep angles from straight out sideways (radians, + = back)
    for (let j = 0; j <= seg; j++) { const s = j / seg, a = a0 + (a1 - a0) * s;
      for (let i = 0; i <= 2; i++) { const r = R * (0.12 + 0.88 * i / 2); pos.push(c[0] + sx * Math.cos(a) * r, c[1] + Math.sin(a * 0.7) * r * 0.08 + r * 0.06, c[2] + Math.sin(a) * r); uv.push(i / 2, s); } }
    for (let j = 0; j < seg; j++) for (let i = 0; i < 2; i++) { const a = n + j * 3 + i, b = a + 3; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    n += (seg + 1) * 3;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- materials
const NOISE_GLSL = `
float bH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float bN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bH(i), bH(i + vec3(1,0,0)), f.x), mix(bH(i + vec3(0,1,0)), bH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(bH(i + vec3(0,0,1)), bH(i + vec3(1,0,1)), f.x), mix(bH(i + vec3(0,1,1)), bH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const RIG_GLSL = `
  vPart = aPart; vObj = position; vT = aT;
  { float tp = aRig.x, w = aRig.y;
    if (tp > 0.5 && tp < 6.5) { float ph = aAnim.y + uTime * 7.5 + tp * 2.1 + (mod(tp, 2.0) < 0.5 ? 3.1416 : 0.0);
      transformed.z += sin(ph) * 0.6 * aAnim.x * w; transformed.y += max(0.0, cos(ph)) * 0.38 * aAnim.x * w; }
    if (tp > 6.5 && tp < 8.5) { transformed.x += sin(uTime * 1.3 + aAnim.y + tp) * 0.28 * w; transformed.y += sin(uTime * 1.7 + aAnim.y * 1.3 + tp * 2.0) * 0.22 * w; }
    if (tp > 8.5 && tp < 9.5) { transformed.y += sin(uTime * 2.2 + aAnim.y) * 0.1 * w; transformed *= 1.0 + 0.0; }
  }`;
export function beeMaterial(o) {
  const U = { uTime: o.uTime, uFuzz: { value: o.fuzz ?? 0.35 }, uWarm: { value: new THREE.Color(o.rim ?? 0xffd59a) } };
  // hero bees (guide, queen, rider's mount) get velvet sheen and a thin clear coat; crowds use cheaper standard shading
  const m = o.hero ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMap: o.envMap || null, envMapIntensity: 0.6,
      sheen: 1, sheenColor: new THREE.Color(0xe8c08a), sheenRoughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35 })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMap: o.envMap || null, envMapIntensity: 0.6 });
  m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); if (o.sun) maskSun(sh, o.sun);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; attribute vec2 aRig; attribute vec2 aAnim; attribute float aT; uniform float uTime; varying float vPart; varying vec3 vObj; varying float vT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + RIG_GLSL);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart; varying vec3 vObj; varying float vT; uniform float uFuzz; uniform vec3 uWarm;' + NOISE_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float isHair = 1.0 - step(0.5, vPart), isEye = step(0.5, vPart) * (1.0 - step(1.5, vPart)), isPollen = step(3.5, vPart);
  if (vT > -0.5) {   // abdomen stripes: six segments, amber in front, darker behind, pale hair band at the front of each
    float qn = step(1.5, vT), t = vT - 2.0 * qn, seg = clamp((t - 0.06) / 0.94 * 6.0, 0.0, 5.999), k = fract(seg), si = floor(seg);
    vec3 amber = vec3(0.58, 0.26, 0.026), dark = vec3(0.03, 0.014, 0.006), pale = vec3(0.69, 0.47, 0.19);
    vec3 base = mix(mix(amber, amber * 0.55, qn), mix(dark, amber, 0.2), step(3.0 + qn, si));
    float margin = smoothstep(0.66, 0.8, k), band = (1.0 - smoothstep(0.16, 0.24, k)) * (1.0 - qn) * step(0.06, t);
    vec3 c = mix(base, dark, margin * 0.85); c = mix(c, pale, band);
    if (t < 0.06) c = vec3(0.19, 0.088, 0.03);
    diffuseColor.rgb = c; isHair = max(band, 1.0 - step(0.06, t));
  }
  float fwc = length(fwidth(vObj));   // object units per pixel: fine noise fades to its average when it would alias
  float hn = mix(bN(vObj * 9.0), 0.5, smoothstep(0.15, 0.35, fwc * 9.0)) * 0.6 + mix(bN(vObj * 23.0), 0.5, smoothstep(0.15, 0.35, fwc * 23.0)) * 0.4;
  diffuseColor.rgb *= mix(1.0, 0.72 + 0.5 * hn, isHair);
  diffuseColor.rgb *= mix(1.0, 0.8 + 0.4 * mix(bN(vObj * 14.0), 0.5, smoothstep(0.15, 0.35, fwc * 14.0)), isPollen);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = isHair > 0.5 ? 0.88 : (isEye > 0.5 ? 0.18 : (isPollen > 0.5 ? 0.7 : 0.33));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { // compound-eye facets and hair fuzz as tiny height fields (bump from screen-space derivatives)
    vec2 q = vec2(vObj.y * 1.1547, vObj.z + vObj.y * 0.5774) * 7.0; vec2 fq = fract(q) - 0.5; float fac = (1.0 - dot(fq, fq) * 2.6) * isEye;
    // detail fades out once it gets smaller than a few pixels, so distant bees never sparkle or shimmer
    float fw = length(fwidth(vObj));
    float hh = fac * 0.06 * (1.0 - smoothstep(0.08, 0.16, fw * 7.0)) + isHair * (bN(vObj * 31.0) * 0.05) * (1.0 - smoothstep(0.08, 0.16, fw * 31.0))
             + isPollen * bN(vObj * 18.0) * 0.08 * (1.0 - smoothstep(0.08, 0.16, fw * 18.0));
    vec3 pp = -vViewPosition; vec3 dpx = dFdx(pp), dpy = dFdy(pp); float hx = dFdx(hh), hy = dFdy(hh);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    normal = normalize(abs(det) * normal - (hx * r1 + hy * r2) * sign(det)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float nv = abs(dot(normal, normalize(vViewPosition)));
    totalEmissiveRadiance += isHair * diffuseColor.rgb * uWarm * pow(1.0 - nv, 2.5) * uFuzz; }`);
    if (o.hero) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  material.sheenColor *= isHair;`);
  };
  m.customProgramCacheKey = () => 'liv-bee' + (o.hero ? 'h' : '') + (o.sun ? 's' : '');
  return m;
}
// fur shells (alpha-to-coverage, soft edges with the 4x MSAA eye buffers)
export function hairMaterial(o) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: hairTexture(256, 7), roughness: 0.9, metalness: 0, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, envMap: o.envMap || null, envMapIntensity: 0.4 });
  const U = { uWarm: { value: new THREE.Color(0xffd59a) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); if (o.sun) maskSun(sh, o.sun);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShell; varying float vShell;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShell = aShell;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShell; uniform vec3 uWarm;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a = diffuseColor.a * (1.25 - vShell * 0.7);\n#include <alphatest_fragment>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float nv = abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * uWarm * (0.12 + 0.5 * pow(1.0 - nv, 2.0)) * vShell; }');
  };
  m.customProgramCacheKey = () => 'liv-beehair' + (o.sun ? 's' : '');
  return m;
}
export function foldedWingMaterial(wingTex, envMap) {
  return new THREE.MeshPhysicalMaterial({ map: wingTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.18, metalness: 0, envMap, envMapIntensity: 0.9,
    iridescence: 0.7, iridescenceIOR: 1.3, iridescenceThicknessRange: [220, 480], color: 0xffffff });
}
// soft wing-beat discs: a faint translucent fan, a little denser at the two ends of the stroke where the wing slows,
// with a thin-film tint that shifts gently with the viewing angle (never a flicker: nothing in it moves faster than
// about 0.1 Hz). Seen edge-on a real wing-beat blur nearly disappears, so the disc fades out at grazing angles.
export function blurWingMaterial(uTime, strength = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsLib.fog, uTime, uK: { value: 0.3 * strength } }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying float vNV;
#include <common>
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 p = vec4(position, 1.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  vec4 mvPosition = modelViewMatrix * p; vec3 n = normalize(normalMatrix * mat3(
#ifdef USE_INSTANCING
  instanceMatrix
#else
  mat4(1.0)
#endif
  ) * normal); vNV = abs(dot(n, normalize(-mvPosition.xyz)));
  gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime, uK; varying vec2 vUv; varying float vNV;
#include <common>
#include <fog_pars_fragment>
void main(){
  float r = vUv.x, s = vUv.y;
  float ends = smoothstep(0.0, 0.2, s) * (1.0 - smoothstep(0.72, 1.0, s));          // soft start and end of the stroke
  float dense = 0.5 + 0.5 * ((1.0 - smoothstep(0.0, 0.32, s)) + smoothstep(0.68, 1.0, s));   // the wing lingers at the turn-arounds
  float streak = 0.8 + 0.2 * sin(s * 30.0 + r * 4.0 + uTime * 0.5);          // slow drift, under 0.1 Hz
  float edge = (1.0 - smoothstep(0.74, 1.0, r)) * smoothstep(0.02, 0.24, r);
  float tipLine = smoothstep(0.62, 0.8, r) * (1.0 - smoothstep(0.8, 0.96, r)) * 0.35;  // the fast wing tips trace a slightly denser rim
  float face = smoothstep(0.05, 0.6, vNV);                                     // edge-on: almost invisible
  float a = uK * ends * (dense * streak + tipLine) * edge * face;
  float film = 0.5 + 0.5 * sin(vNV * 7.0 + r * 4.0 + s * 2.0 + uTime * 0.15);
  vec3 col = mix(vec3(0.86, 0.92, 1.0), vec3(1.0, 0.88, 0.96), film) * 0.92;
  gl_FragColor = vec4(col, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
}

// ---------------------------------------------------------------- instanced swarm
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3(), _f = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
// write a bee matrix: position p, forward f (head direction), up u, uniform scale s
export function poseMatrix(out, p, f, u, s = 1) {
  _z.copy(f).multiplyScalar(-1).normalize(); _x.crossVectors(u, _z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
  out.makeBasis(_x.multiplyScalar(s), _y.multiplyScalar(s), _z.multiplyScalar(s)); out.setPosition(p); return out;
}
export class Swarm {
  // parts: [{ geo, mat }] drawn with one shared instance matrix; max = instances
  constructor(parts, max) {
    this.group = new THREE.Group(); this.max = max; this.items = []; this.dyn = []; this.meshes = [];
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    let im0 = null;
    parts.forEach(({ geo, mat }) => {
      const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setAttribute('aAnim', this.anim);
      const im = new THREE.InstancedMesh(g, mat, max); im.frustumCulled = false; im.count = 0;
      if (im0) im.instanceMatrix = im0.instanceMatrix; else im0 = im;
      this.meshes.push(im); this.group.add(im);
    });
    this.im = im0; this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  // item: { p, f, u, s, walk, fn(item, t, dt, matrix) } ; fn = per-frame driver (moving bees). Returns the item.
  add(it) { if (this.items.length >= this.max) return null; it.i = this.items.length; it.s = it.s || 1; this.items.push(it); if (it.fn) this.dyn.push(it);
    this.anim.setXY(it.i, it.walk || 0, (it.i * 2.399) % 6.283); poseMatrix(_m, it.p, it.f, it.u, it.s); this.im.setMatrixAt(it.i, _m);
    this.meshes.forEach(m => { m.count = this.items.length; }); return it; }
  update(dt, t) {
    if (!this.dyn.length) return;
    for (let k = 0; k < this.dyn.length; k++) { const it = this.dyn[k]; it.fn(it, t, dt, _m); this.im.setMatrixAt(it.i, _m); }
    this.im.instanceMatrix.needsUpdate = true;
  }
  setWalk(it, w) { this.anim.setX(it.i, w); this.anim.needsUpdate = true; }
}

// drivers -------------------------------------------------------------------------------------
// a bee walking on a vertical comb face (plane x = px, outward normal nx = +-1), wandering slowly inside a y/z box
export function wallWalker(px, nx, y, z, box, speed, R) {
  const it = { px, nx, y, z, th: R() * 6.283, sp: speed, box, ph: R() * 100, p: new THREE.Vector3(), f: new THREE.Vector3(), u: new THREE.Vector3(nx, 0, 0), walk: 1 };
  it.p.set(px + nx * 3.0, y, z); it.f.set(0, Math.sin(it.th), Math.cos(it.th));
  it.fn = (o, t, dt, m) => {
    const cy = (o.box[0] + o.box[1]) * 0.5, cz = (o.box[2] + o.box[3]) * 0.5;
    let turn = Math.sin(t * 0.37 + o.ph) * 0.35 + Math.sin(t * 0.11 + o.ph * 1.7) * 0.25;
    // steer back inside the box, smoothly
    const out = Math.max(0, Math.abs(o.y - cy) - (o.box[1] - o.box[0]) * 0.42) + Math.max(0, Math.abs(o.z - cz) - (o.box[3] - o.box[2]) * 0.42);
    if (out > 0) { const want = Math.atan2(cy - o.y, cz - o.z); let d = want - o.th; d = Math.atan2(Math.sin(d), Math.cos(d)); turn += Math.sign(d) * Math.min(1, out * 0.3) * 1.2; }
    o.th += turn * dt; const sp = o.sp * (0.6 + 0.4 * Math.sin(t * 0.23 + o.ph * 3.1));
    o.y += Math.sin(o.th) * sp * dt; o.z += Math.cos(o.th) * sp * dt;
    o.p.set(o.px + o.nx * 3.0, o.y, o.z); o.f.set(0, Math.sin(o.th), Math.cos(o.th)); poseMatrix(m, o.p, o.f, o.u, o.s);
  };
  return it;
}
// a bee flying a slow, smooth closed loop around center c (radii a, angular speed w); faces where it is going, banks a little
export function flyer(c, a, w, ph, s = 1) {
  const it = { c: c.clone(), a: a.clone(), w, ph, s, p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, -1), u: new THREE.Vector3(0, 1, 0) };
  const at = (o, t, out) => { const q = t * o.w + o.ph; return out.set(o.c.x + Math.sin(q) * o.a.x, o.c.y + Math.sin(q * 2.0 + o.ph) * o.a.y, o.c.z + Math.cos(q) * o.a.z); };
  it.fn = (o, t, dt, m) => { at(o, t, o.p); at(o, t + 0.25, _p); _f.subVectors(_p, o.p); if (_f.lengthSq() > 1e-6) o.f.copy(_f).normalize();
    const bank = Math.sign(o.w) * 0.25; o.u.set(0, 1, 0).addScaledVector(_s.crossVectors(o.f, o.u.set(0, 1, 0)), bank).normalize(); poseMatrix(m, o.p, o.f, o.u, o.s); };
  at(it, 0, it.p); return it;
}

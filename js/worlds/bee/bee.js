// A cartoon honey bee built in code: round fuzzy body, big glossy eyes, soft stripes, jointed legs with little round
// feet, and rounded see-through wings. Scale: about 16 m from antennae to tail (1 m here is about 1 mm). The head
// points to -Z, the back is +Y, and the soles of a standing bee are exactly at y = FOOT.
import * as THREE from 'three';
import { rng } from './tex.js';
import { maskSun } from './fx.js';

export const FOOT = -3.0;
// space a bee takes on a surface: a capsule along its axis (ahead toward the head, back toward the tail, radius).
// It covers antennae, legs and folded wings, so capsules that do not touch mean bees that do not touch.
export const CAP = { ahead: 4.6, back: 3.4, r: 4.5 };
export const QCAP = { ahead: 4.0, back: 10.2, r: 5.0 };

const HEX = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ssm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// part ids: 0 fuzz, 1 eye, 2 smooth skin (legs, antennae), 3 eye sparkle, 4 pollen, 5 striped abdomen
const C_FUZZ = HEX(0xf4b23a), C_FUZZ_D = HEX(0xb8691c), C_FACE = HEX(0xf9c85a), C_CAP = HEX(0x7a4418), C_EYE = HEX(0x160c08),
  C_LEG = HEX(0x3a2112), C_LEG_T = HEX(0x54301a), C_CHEEK = HEX(0xf0806a), C_MOUTH = HEX(0x4a1c10), C_POLLEN = HEX(0xffa718), C_WHITE = HEX(0xffffff);

class Builder {
  constructor() { this.P = []; this.N = []; this.C = []; this.A = []; this.G = []; this.T = []; this.I = []; this.n = 0; }
  v(p, n, c, part, rig, w, t = -1) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.C.push(c[0], c[1], c[2]); this.A.push(part); this.G.push(rig, w); this.T.push(t); return this.n++; }
  tri(a, b, c) { this.I.push(a, b, c); }
  // smooth ellipsoid with exact normals; front pole on -Z. col(n, t) -> color
  ball(c, r, seg, rings, col, part, o = {}) {
    const base = this.n, p = V(0, 0, 0), n = V(0, 0, 0), u = V(0, 0, 0);
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const t = i / rings, th = t * Math.PI, a = j / seg * Math.PI * 2;
      u.set(Math.sin(th) * Math.cos(a), Math.sin(th) * Math.sin(a), -Math.cos(th));
      p.set(u.x * r[0], u.y * r[1], u.z * r[2]); n.set(u.x / r[0], u.y / r[1], u.z / r[2]).normalize();
      if (o.q) { p.applyQuaternion(o.q); n.applyQuaternion(o.q); }
      p.add(c); this.v(p, n, typeof col === 'function' ? col(u, t) : col, part, o.rig || 0, o.w || 0, o.stripe ? o.stripe(t) : -1);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1;
      if (i > 0) this.tri(a, a + 1, b); if (i < rings - 1) this.tri(b, a + 1, b + 1); }
  }
  // smooth tube through control points; rad(t), col(t), w(t) for the rig
  tube(pts, segs, sides, rad, col, part, rig = 0, w = () => 0) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), fr = curve.computeFrenetFrames(segs, false), base = this.n, n = V(0, 0, 0), p = V(0, 0, 0);
    for (let i = 0; i <= segs; i++) { const t = i / segs, c = curve.getPointAt(t), r = rad(t);
      for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2; n.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); p.copy(c).addScaledVector(n, r);
        this.v(p, n, typeof col === 'function' ? col(t) : col, part, rig, w(t)); } }
    for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + sides + 1; this.tri(a, a + 1, b); this.tri(b, a + 1, b + 1); }
  }
  // short soft tufts standing on an ellipsoid: what makes the bee look fuzzy at the silhouette
  tufts(c, r, count, len, width, col, part, keep, R, stripe) {
    const u = V(0, 0, 0), p = V(0, 0, 0), n = V(0, 0, 0), tip = V(0, 0, 0), s = V(0, 0, 0), t2 = V(0, 0, 0), q = V(0, 0, 0);
    for (let k = 0; k < count; k++) {
      const y = 1 - 2 * (k + 0.5) / count, rr = Math.sqrt(1 - y * y), a = k * 2.39996; u.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      if (!keep(u)) continue;
      p.set(u.x * r[0], u.y * r[1], u.z * r[2]).multiplyScalar(0.97).add(c); n.set(u.x / r[0], u.y / r[1], u.z / r[2]).normalize();
      tip.copy(n).multiplyScalar(len * (0.7 + R() * 0.6)).add(p); tip.z += len * 0.55;
      s.crossVectors(n, V(0.3, 0.1, 1)).normalize(); t2.crossVectors(n, s).normalize();
      const cc = typeof col === 'function' ? col(u) : col, st = stripe ? stripe(u) : -1, ids = [];
      for (let m = 0; m < 3; m++) { const an = m / 3 * Math.PI * 2; q.copy(p).addScaledVector(s, Math.cos(an) * width).addScaledVector(t2, Math.sin(an) * width); ids.push(this.v(q, n, cc, part, 0, 0, st)); }
      const e = this.v(tip, n, mixc(cc, C_WHITE, 0.12), part, 0, 0, st);
      for (let m = 0; m < 3; m++) this.tri(ids[m], ids[(m + 1) % 3], e);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.A, 1));
    g.setAttribute('aRig', new THREE.Float32BufferAttribute(this.G, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.T, 1));
    g.setIndex(this.I); g.computeBoundingSphere(); return g;
  }
}

/* opts: hero (close-up detail), queen, pollen, fly (legs tucked), footY(x, z) -> height of the surface under a foot */
export function beeGeometry(opts = {}) {
  const B = new Builder(), H = !!opts.hero, Q = !!opts.queen, R = rng(Q ? 5 : 11);
  const D = H ? { head: [26, 18], thx: [18, 12], abd: [22, 22], eye: [16, 10], hl: [6, 4], leg: [10, 6], foot: [8, 5], ant: [8, 5] }
    : { head: [12, 9], thx: [9, 6], abd: [12, 10], eye: [8, 5], hl: [4, 3], leg: [4, 4], foot: [5, 3], ant: [3, 3] };
  // head: round and a little wide, golden face, brown cap on top
  const hc = V(0, 0.55, -4.45), hr = [2.45, 2.2, 1.95];
  const headCol = u => mixc(mixc(C_FUZZ, C_FACE, ssm(0.1, 0.7, -u.z)), C_CAP, ssm(0.72, 0.9, u.y));
  B.ball(hc, hr, D.head[0], D.head[1], headCol, 0);
  const onHead = (x, y, out = 0) => { const k = 1 - (x / hr[0]) ** 2 - (y / hr[1]) ** 2; return V(x, hc.y + y, hc.z - hr[2] * Math.sqrt(Math.max(0.02, k)) - out); };
  const faceQ = (x, y) => new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), V(x / hr[0] ** 2, y / hr[1] ** 2, -Math.sqrt(Math.max(0.02, 1 - (x / hr[0]) ** 2 - (y / hr[1]) ** 2)) / hr[2]).normalize());
  for (const sx of [-1, 1]) {
    // big friendly eyes with two sparkles each
    const e = onHead(sx * 1.08, 0.2, -0.12), q = faceQ(sx * 0.8, 0.15);
    B.ball(e, [0.78, 0.98, 0.42], D.eye[0], D.eye[1], C_EYE, 1, { q });
    const at = (x, y, z) => V(x, y, z).applyQuaternion(q).add(e);
    B.ball(at(-0.22, 0.36, -0.36), [0.25, 0.27, 0.1], D.hl[0], D.hl[1], C_WHITE, 3, { q });
    B.ball(at(0.24, -0.34, -0.36), [0.12, 0.12, 0.07], D.hl[0], D.hl[1], C_WHITE, 3, { q });
    // rosy cheek
    B.ball(onHead(sx * 1.55, -0.95, -0.05), [0.42, 0.26, 0.09], D.hl[0] + 2, D.hl[1], C_CHEEK, 2, { q: faceQ(sx * 1.55, -0.95) });
    // antenna: a soft curve ending in a round tip
    const a0 = V(sx * 0.55, hc.y + 1.9, hc.z - 0.9), a1 = V(sx * 0.95, hc.y + 3.0, hc.z - 1.6), a2 = V(sx * 1.45, hc.y + 3.25, hc.z - 2.9), a3 = V(sx * 1.8, hc.y + 2.85, hc.z - 3.9);
    B.tube([a0, a1, a2, a3], D.ant[0], D.ant[1], t => 0.17 - 0.05 * t, C_LEG, 2, sx > 0 ? 8 : 7, t => t);
    B.ball(a3, [0.34, 0.34, 0.4], D.foot[0], D.foot[1], C_LEG_T, 2, { rig: sx > 0 ? 8 : 7, w: 1 });
  }
  // the three small eyes on top of the head
  for (const o of [[0, 2.19, -4.75], [-0.45, 2.1, -4.3], [0.45, 2.1, -4.3]]) B.ball(V(...o), [0.19, 0.17, 0.19], D.hl[0] + 1, D.hl[1], C_EYE, 1);
  if (Q) {   // a small neat crown, set on the top of her head where it reads from any side
    const up = V(0, 0.64, -0.77), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up), base = hc.clone().add(V(0, 1.45, -1.55)), gold = HEX(0xf0a800);
    const at = (x, y, z) => V(x, y, z).applyQuaternion(q).add(base);
    B.tube([...Array(17)].map((_, i) => { const a = i / 16 * Math.PI * 2; return at(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72); }), 24, 6, () => 0.24, gold, 6);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + Math.PI / 2, x = Math.cos(a), z = Math.sin(a);
      B.tube([at(x * 0.72, 0.15, z * 0.72), at(x * 0.82, 0.62, z * 0.82), at(x * 0.95, 1.05, z * 0.95)], 4, 6, t => 0.27 - 0.17 * t, gold, 6);
      B.ball(at(x * 0.95, 1.12, z * 0.95), [0.17, 0.17, 0.17], 8, 6, HEX(0xffd030), 6); }
  }
  // smile
  B.tube([-0.55, -0.28, 0, 0.28, 0.55].map(x => onHead(x, -1.0 + x * x * 0.9, 0.02)), H ? 12 : 6, H ? 6 : 4, t => 0.05 + 0.055 * Math.sin(t * Math.PI), C_MOUTH, 2);
  // fuzzy thorax
  const tc = V(0, 0.35, -1.5), tr = Q ? [2.4, 2.25, 2.4] : [2.3, 2.15, 2.15];
  const thxCol = u => mixc(C_FUZZ_D, C_FUZZ, ssm(-0.5, 0.6, u.y + u.z * 0.3));
  B.ball(tc, tr, D.thx[0], D.thx[1], thxCol, 0);
  // plump abdomen; the stripes are drawn by the shader from aT (0 front .. 1 tail)
  const AL = Q ? 7.1 : 3.55, AR = Q ? [2.3, 2.2] : [2.55, 2.35], ac = V(0, 0.18, 0.2 + AL);
  const stripe = t => t + (Q ? 2 : 0);
  B.ball(ac, [AR[0], AR[1], AL], D.abd[0], D.abd[1], C_FUZZ, 5, { stripe });
  B.ball(V(0, 0.1, ac.z + AL - 0.15), [0.45, 0.42, 0.55], D.foot[0], D.foot[1], C_LEG, 2);
  // fuzz: hero bees are fluffy all over the back, crowd bees have a ruff round the shoulders
  const hair = H ? 1 : 0.1;
  B.tufts(tc, tr, Math.round(opts.soft ? 150 : H ? 460 : 60), opts.soft ? 0.34 : 0.55, H && !opts.soft ? 0.17 : 0.34, thxCol, 0, u => u.y > -0.55, R);
  if (H && !opts.soft) {
    B.tufts(hc, hr, 330, 0.32, 0.11, headCol, 0, u => u.z > -0.45 && u.y > -0.3, R);
    B.tufts(ac, [AR[0], AR[1], AL], 460, 0.36, 0.14, C_FUZZ, 5, u => u.y > -0.35 && u.z < 0.75, R, u => Math.acos(Math.max(-1, Math.min(1, -u.z))) / Math.PI + (Q ? 2 : 0));
  }
  // legs: hip, knee, ankle, round foot resting on the ground
  const legs = [
    { hip: [1.15, -1.25, -2.55], knee: [2.85, -0.75, -3.25], foot: [3.15, -4.3] },
    { hip: [1.3, -1.35, -1.4], knee: [3.45, -0.6, -1.35], foot: [3.85, -1.0] },
    { hip: [1.15, -1.3, -0.45], knee: [3.2, -0.55, 0.9], foot: [3.55, 2.7] }];
  legs.forEach((L, li) => { for (const sx of [-1, 1]) {
    const rig = 1 + li * 2 + (sx > 0 ? 1 : 0), hip = V(sx * L.hip[0], L.hip[1], L.hip[2]);
    let knee, foot;
    if (opts.fly) { knee = V(sx * (1.9 + li * 0.15), -2.35, L.hip[2] + [-0.7, 0.1, 1.2][li]); foot = V(sx * (1.55 + li * 0.2), -3.25, L.hip[2] + [-0.25, 0.8, 2.5][li]); }
    else { knee = V(sx * L.knee[0], L.knee[1], L.knee[2]); const fx = sx * L.foot[0], fz = L.foot[1];
      foot = V(fx, (opts.footY ? opts.footY(fx, fz) : FOOT) + 0.24, fz); }
    const mid = knee.clone().lerp(foot, 0.6); mid.x += sx * 0.3; if (!opts.fly) mid.y += 0.05;
    const w = t => t * t * (3 - 2 * t);
    B.tube([hip, knee, mid, foot], D.leg[0], D.leg[1], t => 0.4 - 0.2 * t + (li === 2 ? 0.1 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.3) / 0.5))) : 0), t => mixc(C_LEG_T, C_LEG, t), 2, opts.fly ? 0 : rig, w);
    B.ball(knee, [0.36, 0.36, 0.36], D.foot[0], D.foot[1], C_LEG_T, 2, { rig: opts.fly ? 0 : rig, w: 0.25 });
    B.ball(foot, [0.34, 0.24, 0.46], D.foot[0], D.foot[1], C_LEG, 2, { rig: opts.fly ? 0 : rig, w: 1 });
    if (opts.pollen && li === 2) B.ball(knee.clone().lerp(foot, 0.4).add(V(sx * 0.55, 0.1, 0)), [0.72, 0.85, 1.05], D.eye[0], D.eye[1], C_POLLEN, 4, { rig: opts.fly ? 0 : rig, w: 0.35 });
  } });
  return B.geometry();
}

// rounded wings. Folded: they lie on the back, above the abdomen and never in it. Raised: held up and out, fluttering.
export function wingGeometry(o = {}) {
  const pos = [], uv = [], nor = [], idx = []; let n = 0;
  const N = 20, len = o.queen ? 9.4 : 8.2;
  const wing = (root, axis, across, length, width, bow) => {
    const a = V(...axis).normalize(), s = V(...across).normalize(), up = new THREE.Vector3().crossVectors(a, s).normalize(); if (up.y < 0) up.negate();
    const r = V(...root), pt = (u, v) => r.clone().addScaledVector(a, u * length).addScaledVector(s, v * width).addScaledVector(up, bow * Math.sin(Math.PI * u));
    const c = pt(0.55, 0); pos.push(c.x, c.y, c.z); uv.push(0.55, 0.5); nor.push(up.x, up.y, up.z); const ci = n++;
    for (let k = 0; k <= N; k++) { const t = k / N * Math.PI * 2, u = 0.5 - 0.5 * Math.cos(t), v = Math.sin(t) * (0.5 * Math.pow(u, 0.45) * (1.12 - 0.25 * u));
      const p = pt(u, v); pos.push(p.x, p.y, p.z); uv.push(u, 0.5 + v); nor.push(up.x, up.y, up.z); n++; }
    for (let k = 0; k < N; k++) idx.push(ci, ci + 1 + k, ci + 2 + k);
  };
  for (const sx of [-1, 1]) {
    if (o.fly) { wing([sx * 1.0, 2.2, -1.9], [sx * 0.86, 0.42, 0.3], [sx * -0.2, -0.12, 0.97], len, 3.9, 0.5);
      wing([sx * 0.95, 2.0, -0.8], [sx * 0.66, 0.24, 0.72], [sx * -0.7, 0.05, 0.7], len * 0.66, 2.7, 0.3); }
    else { wing([sx * 0.8, 2.62, -1.7], [sx * 0.2, 0.02, 1], [sx, -0.2, -0.2], len, 3.1, 0.55);
      wing([sx * 1.2, 2.42, -0.9], [sx * 0.42, -0.04, 1], [sx, -0.22, -0.42], len * 0.66, 2.0, 0.35); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

// ---------------------------------------------------------------- materials
export function beeMaterial(o) {
  const U = { uTime: o.uTime, uFuzz: { value: o.fuzz ?? 0.4 } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, envMap: o.envMap || null, envMapIntensity: 0.55 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); if (o.sun) maskSun(sh, o.sun);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; attribute vec2 aRig; attribute vec2 aAnim; attribute float aT; uniform float uTime; varying float vPart; varying float vT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vPart = aPart; vT = aT;
  { float tp = aRig.x, w = aRig.y;
    if (tp > 0.5 && tp < 6.5) { float ph = aAnim.y + uTime * 5.0 + tp * 2.1 + (mod(tp, 2.0) < 0.5 ? 3.1416 : 0.0);
      transformed.z += sin(ph) * 0.5 * aAnim.x * w; transformed.y += max(0.0, cos(ph)) * 0.4 * aAnim.x * w; }
    if (tp > 6.5) { transformed.x += sin(uTime * 1.1 + aAnim.y + tp) * 0.22 * w; transformed.y += sin(uTime * 1.4 + aAnim.y * 1.3 + tp * 2.0) * 0.18 * w; } }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart; varying float vT; uniform float uFuzz;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float isFuzz = 1.0 - step(0.5, vPart), isEye = step(0.5, vPart) * (1.0 - step(1.5, vPart)), isGlint = step(2.5, vPart) * (1.0 - step(3.5, vPart));
  if (vPart > 4.5 && vPart < 5.5) {   // soft round stripes: gold and chocolate, edges exactly as soft as the pixel size asks
    float qn = step(1.5, vT), t = vT - 2.0 * qn, w = max(fwidth(t), 0.012);
    float f = mix(3.0, 4.0, qn), x = fract(t * f + 0.12), ww = w * f;
    float dark = smoothstep(0.52 - ww, 0.52 + ww, x) * (1.0 - smoothstep(0.96 - ww, 0.96 + ww, x));
    dark = mix(dark, 1.0, smoothstep(0.84, 0.88, t)); dark *= smoothstep(0.12, 0.18, t);
    vec3 gold = mix(vec3(0.91, 0.45, 0.03), vec3(0.62, 0.22, 0.015), qn), brown = vec3(0.052, 0.019, 0.006);
    diffuseColor.rgb = mix(gold, brown, dark * (1.0 - qn * 0.35));
    isFuzz = 1.0;
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = isFuzz > 0.5 ? 0.92 : (isEye > 0.5 ? 0.2 : 0.55);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.82, 0.55) * (isFuzz * (pow(1.0 - nv, 2.0) * uFuzz * 1.6 + 0.07)) + vec3(0.95) * isGlint + diffuseColor.rgb * 0.18 * step(5.5, vPart); }`);
  };
  m.customProgramCacheKey = () => 'liv-toonbee' + (o.sun ? 's' : '');
  return m;
}
// see-through wings with drawn veins; flap > 0 makes raised wings beat slowly and softly (a cartoon flutter)
export function wingMaterial(o) {
  const m = new THREE.MeshStandardMaterial({ map: o.map, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.25, metalness: 0, envMap: o.envMap || null, envMapIntensity: 0.8, emissive: 0x8aa4c0, emissiveIntensity: 0.22 });
  const U = { uTime: o.uTime, uFlap: { value: o.flap || 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); if (o.sun) maskSun(sh, o.sun);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aAnim; uniform float uTime, uFlap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += sin(uTime * 3.2 + aAnim.y) * uFlap * max(0.0, abs(position.x) - 1.0);');
  };
  m.customProgramCacheKey = () => 'liv-toonwing' + (o.sun ? 's' : '');
  return m;
}

// ---------------------------------------------------------------- instanced swarm
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
// write a bee matrix: position p, forward f (head direction), up u, uniform scale s
export function poseMatrix(out, p, f, u, s = 1) {
  _z.copy(f).multiplyScalar(-1).normalize(); _x.crossVectors(u, _z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
  out.makeBasis(_x.multiplyScalar(s), _y.multiplyScalar(s), _z.multiplyScalar(s)); out.setPosition(p); return out;
}
export class Swarm {
  // parts: [{ geo, mat }] drawn with one shared instance matrix; max = instances
  constructor(parts, max, name) {
    this.group = new THREE.Group(); this.group.name = name || 'swarm'; this.max = max; this.items = []; this.dyn = []; this.meshes = [];
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    let im0 = null;
    parts.forEach(({ geo, mat }, k) => {
      const g = new THREE.BufferGeometry(); for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.setIndex(geo.index); g.setAttribute('aAnim', this.anim);
      const im = new THREE.InstancedMesh(g, mat, max); im.frustumCulled = false; im.count = 0; im.name = (name || 'swarm') + '-' + k;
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
}

// a bee flying a slow, smooth closed loop around center c (radii a, angular speed w); faces where it is going, banks a little
export function flyer(c, a, w, ph, s = 1) {
  const it = { c: c.clone(), a: a.clone(), w, ph, s, p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, -1), u: new THREE.Vector3(0, 1, 0) };
  const at = (o, t, out) => { const q = t * o.w + o.ph; return out.set(o.c.x + Math.sin(q) * o.a.x, o.c.y + Math.sin(q * 2.0 + o.ph) * o.a.y, o.c.z + Math.cos(q) * o.a.z); };
  const n = new THREE.Vector3(), d = new THREE.Vector3();
  it.fn = (o, t, dt, m) => { at(o, t, o.p); at(o, t + 0.25, n); d.subVectors(n, o.p); if (d.lengthSq() > 1e-6) o.f.copy(d).normalize();
    o.u.set(0, 1, 0).addScaledVector(n.crossVectors(o.f, o.u), Math.sign(o.w) * 0.25).normalize(); poseMatrix(m, o.p, o.f, o.u, o.s); };
  at(it, 0, it.p); return it;
}

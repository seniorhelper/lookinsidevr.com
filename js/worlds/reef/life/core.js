// Shared parts of the reef animals: loads the packed meshes and skins, one swimming shader for every species, and
// instanced batches that are refilled each frame. Body axis: +x = head, +y = back, +z = the animal's right side; length 1.
import * as THREE from 'three';
import { patchWater } from '../water-glsl.js';

const BASE = '/assets/reef/life/';
export const MODE = { fish: 0, shark: 1, manta: 2, ray: 3, turtle: 4, octopus: 5, jelly: 6, eel: 7 };

/* ---------------- motion, in the vertex shader ----------------
   iA = position, length in metres   iQ = orientation   iM = stroke phase, effort 0..1.5, bend -1..1, seed 0..1   iT = tint, look */
const VERT = /* glsl */`
attribute vec4 aFin, aPiv, iA, iQ, iM, iT;
uniform float uMode, uR; uniform vec3 uEnvp; uniform vec2 uBody;
varying vec4 vLife; varying vec3 vRest;
vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void lifeMove(inout vec3 p, inout vec3 n){
  float ph = iM.x, ef = iM.y, bend = iM.z, sd = iM.w*6.283, kind = aFin.x, reach = aFin.y/255.0;
  if (uMode < 0.5) {                                                     // fishes: a wave that grows towards the tail, head steady
    float a = clamp(0.5 - p.x, 0.0, 1.0), k = 6.283/max(0.1, uBody.x), st = uBody.y*(0.16 + 0.84*ef);
    float u = clamp((a - 0.14)/0.32, 0.0, 1.0), w = u*u*(3.0 - 2.0*u), env = max(0.0, uEnvp.x + uEnvp.y*a + uEnvp.z*a*a), am = env*w;
    float gr = (env > 0.0 ? w*(uEnvp.y + 2.0*uEnvp.z*a) : 0.0) + env*(6.0/0.32)*u*(1.0 - u), f = ph - a*k;
    if (abs(kind - 4.0) < 0.5) {                                         // breast fins scull, harder when the fish hovers
      vec3 v = p - aPiv.xyz*uR; float hv = 1.0 - clamp(ef, 0.0, 1.0);
      float an = -sign(p.z)*reach*(0.12 + (0.14 + 0.36*hv)*(0.5 + 0.5*sin(uTime*(5.0 + 2.5*iM.w) + sd - 1.6*reach)));
      mat2 m = rot2(an); v.xz = m*v.xz; n.xz = m*n.xz; p = v + aPiv.xyz*uR;
    } else if (kind > 0.5 && kind < 3.5) {                               // soft fins trail behind the body
      p.z += 0.012*reach*sin(uTime*4.2 + sd - 13.0*a) + 0.035*reach*st*sin(f - 1.1);
    }
    float sp = max(0.0, a - 0.16), sl = st*(gr*sin(f) - am*k*cos(f));
    p.z += st*am*sin(f) + 0.42*bend*sp*sp; n.x += n.z*(sl + 0.84*bend*sp);
  } else if (uMode < 1.5) {                                              // sharks: slow heavy sweep, level head
    float t = max(0.0, 0.36 - p.x), a = ph - 4.6*t, b = 0.115*(0.30 + 0.70*ef), bn = 0.24*bend;
    p.z += t*t*(b*sin(a) + bn) - 0.006*sin(ph + 0.6)*smoothstep(0.2, 0.5, p.x);
    n.x += n.z*t*(2.0*(b*sin(a) + bn) - 4.6*t*b*cos(a));
    if (kind > 3.5 && kind < 4.5) p.y += 0.05*reach*(0.35*sin(ph*0.5 + sd) - bend*sign(p.z)*0.8);
  } else if (uMode < 2.5) {                                              // manta: slow beat, the tips follow late, then a glide
    float w = abs(p.z), s = ph - 3.3*w + 1.4*p.x, A = 0.98*ef, up = 0.34 - 0.10*ef;
    float curl = 0.35*w*w*w*ef;
    p.y += A*w*w*sin(s) + up*w*w + curl*sin(s - 1.2);
    float d = 2.0*w*(A*sin(s) + up) - 3.3*w*w*A*cos(s); n.z -= sign(p.z)*n.y*d; n.x -= n.y*1.4*w*w*A*cos(s);
    p.z -= sign(p.z)*0.22*w*w*w*abs(A*sin(s) + up)*2.0;
    if (kind > 3.5 && kind < 4.5) p.y += 0.02*reach*sin(ph*0.5 - 3.0*reach);
    float t = max(0.0, 0.1 - p.x); p.z += t*t*0.25*bend;
  } else if (uMode < 3.5) {                                              // stingray: a ripple runs along the edge of the disc
    float a = 0.5 - p.x, w = abs(p.z), e = smoothstep(0.05, 0.27, w), s = ph - 10.0*a - 1.2*w, A = 0.105*ef;
    p.y += A*e*e*sin(s) + 0.03*e*ef; n.z -= sign(p.z)*n.y*A*2.6*e*sin(s); n.x -= n.y*A*7.0*e*e*cos(s)*0.6;
    float t = max(0.0, a - 0.55); p.z += t*t*(0.5*bend + 0.22*sin(ph*0.33 - 5.0*t)); p.y += t*t*0.10*sin(ph*0.21 + 1.0);
  } else if (uMode < 4.5) {                                              // turtle: power strokes that run out along the flippers, then a glide
    float sd2 = sign(aPiv.z + p.z*1e-3), fr = reach, re = aFin.z/255.0, hd = aFin.w/255.0;
    if (abs(kind - 9.0) < 0.5) {                                         // the upper eyelid closes over the eye now and then
      float t = mod(uTime + sd*3.0, 6.3), b = smoothstep(0.0, 0.16, t)*(1.0 - smoothstep(0.30, 0.62, t)); vec3 v = p - aPiv.xyz*uR; mat2 m = rot2(sd2*b*1.05); v.yz = m*v.yz; n.yz = m*n.yz; p = v + aPiv.xyz*uR;
    }
    float g = ef*(0.58 + 0.42*sin(ph*0.23 + sd)), id = 1.0 - min(ef, 1.0), c = ph - 1.15*fr;
    if (fr > 0.0) {
      float w = smoothstep(0.0, 0.24, fr), fl = g*(0.02 + 0.66*sin(c)) + id*(0.10*sin(uTime*0.75 + sd - 1.4*fr + sd2*0.7) - 0.12) - 0.05;
      float sw = 0.10 + g*(0.22 - 0.36*sin(c - 0.55)) + 0.18*(ef - g) + id*(0.16 + 0.08*sin(uTime*0.55 + sd + sd2)) - bend*sd2*0.22;
      float tw = -g*0.72*cos(c) - 0.05 + id*0.12*sin(uTime*0.6 + sd + sd2);        // the leading edge turns down for the push, up on the way back
      vec3 a = aPiv.xyz*uR, v = p - a; mat2 T = rot2(-tw*smoothstep(0.04, 0.5, fr)); v.xy = T*v.xy; n.xy = T*n.xy; p = a + v;
      vec3 j = vec3(0.155, -0.030, sd2*0.110); p -= j; mat2 F = rot2(-sd2*fl*w), S = rot2(sd2*sw*w); p.yz = F*p.yz; n.yz = F*n.yz; p.xz = S*p.xz; n.xz = S*n.xz; p += j;
    } else if (re > 0.0) {                                               // hind flippers steer
      float w = smoothstep(0.0, 0.35, re), fl = 0.10*sin(ph*0.5 + sd2*0.8 - re)*ef + id*0.12*sin(uTime*0.6 + sd + sd2 - re) - 0.06, sw = 0.10*sin(uTime*0.45 + sd2 + sd) - bend*0.55*sd2*0.5;
      vec3 j = vec3(-0.330, -0.038, sd2*0.100); p -= j; mat2 F = rot2(-sd2*fl*w), S = rot2(sd2*sw*w); p.yz = F*p.yz; n.yz = F*n.yz; p.xz = S*p.xz; n.xz = S*n.xz; p += j;
    }
    if (hd > 0.0) {                                                      // the head turns to look, the neck follows softly
      float yw = (iT.w - 1.0)*hd + bend*0.25*hd, pt = hd*(0.05*sin(uTime*0.43 + sd) + g*0.05*sin(ph + 2.4)); vec3 j = vec3(0.235, -0.010, 0.0); p -= j; mat2 Y = rot2(yw), P = rot2(pt); p.xy = P*p.xy; n.xy = P*n.xy; p.xz = Y*p.xz; n.xz = Y*n.xz; p += j;
    }
    p.y += g*(0.016*sin(ph + 2.6) + 0.030*p.x*cos(ph + 2.2));
  } else if (uMode < 5.5) {                                              // octopus: breathing mantle, arms that keep feeling their way
    float r = length(p.xz), arm = smoothstep(0.12, 0.48, r), an = atan(p.z, p.x), q = floor(an*1.2732 + 0.5);
    float w1 = sin(uTime*0.55 + q*2.1 - r*9.0), w2 = sin(uTime*0.83 + q*1.3 - r*14.0);
    p.xz += vec2(-p.z, p.x)/max(r, 0.05)*(0.050*arm*w1 + 0.020*arm*w2) + p.xz/max(r, 0.05)*0.03*arm*sin(uTime*0.41 + q);
    p.y += 0.040*arm*arm*(0.5 + 0.5*sin(uTime*0.7 + q*1.7 - r*11.0))*step(0.02, r);
    float man = smoothstep(0.02, 0.14, p.y)*(1.0 - smoothstep(0.14, 0.24, r)), br = sin(uTime*1.5 + sd);
    p += n*0.0085*man*br*(1.0 - step(5.5, kind)) ; p.x += 0.014*man*sin(uTime*0.31) ; p.z += 0.014*man*sin(uTime*0.23 + 1.0);
  } else if (uMode < 6.5) {                                              // jellyfish: a quick squeeze, a slow opening, arms drift after
    float c = mod(ph, 6.2832)/6.2832, sq = smoothstep(0.0, 0.22, c)*(1.0 - smoothstep(0.24, 0.95, c));
    float r = length(p.xz)/0.44;
    if (kind < 1.5) { float rr = r*r; p.xz *= 1.0 - 0.26*sq*rr; p.y -= 0.13*sq*rr*r - 0.03*sq; p.y += 0.012*rr*sin(an3(p)*5.0 + uTime*0.7 + sd); }
    else { float t = reach; p.xz *= 1.0 - 0.18*sq*(1.0 - t); p.xz += 0.11*t*t*vec2(sin(ph*0.5 - 3.0*t + sd), cos(ph*0.37 - 2.6*t + sd)); p.y += 0.05*t*sq + 0.03*sq; }
  } else {                                                               // garden eel: stands out of the sand, bows into the current
    float a = clamp(0.5 - p.x, 0.0, 1.0), h = ef*0.62, s = h - a, y0 = p.y, z0 = p.z, sway = 0.16*sin(uTime*0.8 + sd) + 0.08*sin(uTime*1.9 + sd*2.0);
    vec2 c = vec2(0.0, min(s, 0.0)); float th = 0.0;
    if (s > 0.0) for (int i = 0; i < 9; i++) { float q = (float(i) + 0.5)/9.0*s, fromHead = h - q; th = (0.30 + sway + 0.25*bend)*q/0.6*1.6 + 0.95*smoothstep(0.20, 0.02, fromHead); c += vec2(sin(th), cos(th))*s/9.0; }
    if (s > 0.0) th = (0.30 + sway + 0.25*bend)*s/0.6*1.6 + 0.95*smoothstep(0.20, 0.02, a);
    float lat = 0.05*sin(uTime*1.1 + sd - 7.0*a)*max(s, 0.0)/0.6;
    vec3 T = vec3(sin(th), cos(th), 0.0), N = vec3(-cos(th), sin(th), 0.0);
    p = vec3(c, lat) + (N*y0 + vec3(0.0, 0.0, z0))*1.55; n = T*n.x + N*n.y + vec3(0.0, 0.0, n.z);
  }
}
`.replace('an3(p)', 'atan(p.z, p.x)');

const NORMAL = /* glsl */`
  vec3 lp = position*uR, ln = normal; vRest = lp; lifeMove(lp, ln); ln = normalize(ln);
  float kd = aFin.x; bool isFish = uMode < 0.5; float eye = step(10.5, kd);
  vLife = vec4(isFish ? step(0.5, kd)*(1.0 - eye)*(0.45 + 0.55*aFin.y/255.0) : (uMode < 1.5 ? step(0.5, kd)*(1.0 - step(9.5, kd))*0.25 : (uMode < 2.5 ? 0.45*smoothstep(0.12, 0.45, abs(position.z*uR)) : 0.0)), eye, iT.w, iM.w);
  vTint = iT.rgb; objectNormal = qrot(iQ, ln);`;
const POS = /* glsl */`transformed = iA.xyz + qrot(iQ, lp*iA.w);`;
const FHEAD = /* glsl */`
varying vec4 vLife; varying vec3 vRest, vTint; uniform float uOct, uWet; uniform vec4 uGrade;
float lifeA;`;
const COLOR = /* glsl */`
  diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, uGrade.w)*uGrade.rgb*vTint;
  lifeA = 1.0;
  if (uOct > 0.5) {                                                     // skin that changes: rock pattern, then a slow red-brown blush, then pale
    float m = diffuseColor.a, k = vLife.z; vec3 c = diffuseColor.rgb;
    float wv = clamp(k*1.7 - 0.7*clamp(length(vRest.xz)*2.0, 0.0, 1.0), 0.0, 1.0);
    if (m > 0.12) { vec3 red = mix(vec3(0.20, 0.050, 0.028), vec3(0.46, 0.17, 0.085), m); c = mix(c, red, smoothstep(0.0, 1.0, wv)*0.88); }
    diffuseColor.rgb = c; diffuseColor.a = 1.0;
  } else if (uOct > -0.5) { lifeA = clamp((diffuseColor.a - 0.42)/max(fwidth(diffuseColor.a), 1e-3) + 0.5, 0.0, 1.0); if (diffuseColor.a < 0.12) discard; diffuseColor.a = 1.0; }`;
const LIGHT = /* glsl */`
  { vec3 V = normalize(vWaterP - cameraPosition); float bk = max(dot(-wN, uSun), 0.0), vw = max(dot(V, uSun), 0.0);
    col += diffuseColor.rgb*vLife.x*(0.85*bk + 0.9*vw*vw*vw);
    col += diffuseColor.rgb*vec3(0.62, 0.60, 0.50)*max(-wN.y, 0.0)*0.55;            // light thrown back up by the pale sand
    if (uOct < -0.5) { float fr = 1.0 - abs(dot(V, wN)); col += diffuseColor.rgb*(0.55*fr + 0.8*vw*vw); gl_FragColor.a = clamp(diffuseColor.a*(0.75 + 1.5*fr*fr), 0.0, 0.9)*vLife.z; }
    else gl_FragColor.a = lifeA; }`;

export class Kit {
  constructor(ctx, W, quality) { this.ctx = ctx; this.W = W; this.q = quality; this.group = new THREE.Group(); this.group.name = 'reef-life'; this.sp = {}; this.batches = []; this.white = null; }
  async load(names, onStep) {
    const [man, bin] = await Promise.all([fetch(BASE + 'life.json').then(r => { if (!r.ok) throw Error('life.json'); return r.json(); }), fetch(BASE + 'life.bin').then(r => { if (!r.ok) throw Error('life.bin'); return r.arrayBuffer(); })]);
    // the hero turtle has its own files
    try { const [tm, tb] = await Promise.all([fetch(BASE + 'turtle2.json').then(r => r.json()), fetch(BASE + 'turtle2.bin').then(r => { if (!r.ok) throw Error('turtle2.bin'); return r.arrayBuffer(); })]); for (const k in tm) { tm[k].bin = tb; man[k] = tm[k]; } } catch (e) { console.warn('[reef-life] turtle missing', e && e.message); }
    this.man = man; this.bin = bin; const tl = new THREE.TextureLoader(); this.tex = {}; let k = 0;
    await Promise.all(names.map(async n => { try { const t = await tl.loadAsync(BASE + n + '.webp'); t.flipY = false; t.colorSpace = n.endsWith('-n') ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; this.tex[n] = t; } catch (e) { console.warn('[reef-life] skin missing: ' + n); } onStep && onStep(++k / names.length); }));
  }
  geo(key) {
    const m = this.man[key], b = m && m.bin || this.bin, g = new THREE.BufferGeometry(); if (!m) return null;
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, m.pos, m.nv * 4), 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, m.nor, m.nv * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, m.uv, m.nv * 2), 2, true)); g.setAttribute('aFin', new THREE.BufferAttribute(new Uint8Array(b, m.fin, m.nv * 4), 4, false));
    g.setAttribute('aPiv', new THREE.BufferAttribute(new Int16Array(b, m.piv, m.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, m.idx, m.ni), 1));
    return { g, m };
  }
  material(tex, m, mode, o) {
    const jelly = mode === MODE.jelly, oct = mode === MODE.octopus, nm = o.normal && this.tex[o.normal];
    const mat = new THREE.MeshStandardMaterial({ map: this.tex[tex] || null, roughness: o.rough ?? 0.46, metalness: 0, side: THREE.DoubleSide, envMapIntensity: o.env ?? 0.9 });
    if (nm) { mat.normalMap = nm; mat.normalScale.set(o.nk ?? 1, o.nk ?? 1); }
    if (jelly) { mat.transparent = true; mat.depthWrite = false; } else mat.alphaToCoverage = true;
    const uniforms = { uMode: { value: mode }, uR: { value: m.R }, uEnvp: { value: new THREE.Vector3(...m.env) }, uBody: { value: new THREE.Vector2(...m.body) }, uOct: { value: jelly ? -1 : oct ? 1 : 0 }, uWet: { value: o.wet ?? 1 }, uGrade: { value: new THREE.Vector4(...(o.grade || [1, 1, 1, 1])) } };
    patchWater(mat, this.W, { key: 'life', uniforms, vertexHead: 'varying vec3 vTint;\n' + VERT, normal: NORMAL, vertex: POS, fragmentHead: FHEAD, color: COLOR, light: LIGHT,
      onCompile: sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.62, vLife.x), 0.12, vLife.y);'); } });
    return mat;
  }
  // one species: hi = near mesh, lo = far mesh; nHi / nLo = most animals drawn with each
  species(name, o = {}) {
    const mode = MODE[o.mode || 'fish'], base = o.mesh || name, mk = (tag, n) => {
      const e = this.geo(base + '.' + tag); if (!e || !n) return null; const g = new THREE.InstancedBufferGeometry(); g.index = e.g.index; for (const k in e.g.attributes) g.setAttribute(k, e.g.attributes[k]);
      const arr = new Float32Array(n * 16), ib = new THREE.InstancedInterleavedBuffer(arr, 16, 1); ib.setUsage(THREE.DynamicDrawUsage);
      ['iA', 'iQ', 'iM', 'iT'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4))); g.instanceCount = 1;
      const mat = this.material(o.tex || name, e.m, mode, o), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.name = 'life-' + name + '-' + tag; if (mode === MODE.jelly) mesh.renderOrder = 4; this.group.add(mesh);
      return { mesh, g, arr, ib, n: 0, max: n, tris: e.m.ni / 3 };
    };
    const s = { name, mode, hi: mk('hi', o.nHi || 0), lo: mk('lo', o.nLo ?? 0), near: o.near ?? 5 }; if (s.hi) this.batches.push(s.hi); if (s.lo) this.batches.push(s.lo); return this.sp[name] = s;
  }
  begin() { for (const b of this.batches) b.n = 0; }
  put(s, d, x, y, z, size, q, ph, ef, bend, seed, r, g, b, look) {
    let t = s.hi && (!s.lo || d < s.near) && s.hi.n < s.hi.max ? s.hi : s.lo; if (!t || t.n >= t.max) { t = s.hi; if (!t || t.n >= t.max) return; }
    const a = t.arr, i = t.n++ * 16; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = size; a[i + 4] = q.x; a[i + 5] = q.y; a[i + 6] = q.z; a[i + 7] = q.w; a[i + 8] = ph; a[i + 9] = ef; a[i + 10] = bend; a[i + 11] = seed; a[i + 12] = r; a[i + 13] = g; a[i + 14] = b; a[i + 15] = look;
  }
  end() { let c = 0, t = 0; for (const b of this.batches) { const v = b.n > 0; b.mesh.visible = v; if (v) { b.g.instanceCount = b.n; b.ib.clearUpdateRanges(); b.ib.addUpdateRange(0, b.n * 16); b.ib.needsUpdate = true; c++; t += b.n * b.tris; } } this.calls = c; this.tris = t; }
}

const _e = new THREE.Euler(0, 0, 0, 'YZX');
// yaw 0 faces +x; pitch up is positive; roll > 0 leans to the animal's right
export function pose(q, yaw, pitch, roll) { _e.set(roll, yaw, pitch, 'YZX'); return q.setFromEuler(_e); }
export const wrapA = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export const cl = (x, a, b) => x < a ? a : x > b ? b : x;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// The wax. Near the rider every cell is real geometry: rounded rim, thin sloping walls, a filling with its own surface. Further away the
// same cell is a flat hexagon whose inside is worked out per pixel (the ray is followed into the cell), so both look the same
// where they change over and nothing pops. Domes flatten softly with distance before that.
import * as THREE from 'three';
import { COMBS, HIVE, CELL, PAD, COLS, ROWS, KINDS, cellAt, warp, waxAge, halfThick, lowerEdge, toWorld, DOME, HCAP } from './anchors.js';
import { LIGHT_GLSL, END } from './glsl.js';
export const SWITCH = 9.6; const HT = HIVE.CT / 2, A_IN = 0.272, R = CELL.pitch / Math.sqrt(3), f = x => Number(x).toFixed(4);
// a piece of wild comb the bees built on the back wall, where both corridors end (scenery only)
export const BACK = { id: 'BACK', origin: [-10.6, 4.0, HIVE.ZB + HIVE.WT + 1.0], uAxis: [1, 0, 0], vAxis: [0, 1, 0], normal: [0, 0, 1], width: 21.2, height: 23.4, sheet: 9 };
const BC = 34, BR = 43, backAt = (i, j, o) => { const x0 = 0.4 + i * CELL.pitch + (j & 1 ? CELL.pitch / 2 : 0), y0 = 0.36 + j * CELL.row, x = x0 - 10.6, y = y0, h = (a, b) => { const v = Math.sin(a * 91.7 + b * 47.3) * 43758.5; return v - Math.floor(v); }, wob = 0.7 * Math.sin(y * 0.8) + 0.4 * Math.sin(x * 1.9 + y); o.x = x0; o.y = y0; o.age = h(i, j); const low = 5.6 + 1.5 * Math.sin(x * 0.55 + 1.2) + 0.10 * (Math.abs(x) - 5) ** 2 + 0.3 * wob, d = Math.min(y - low, 23.2 - y, 10.4 - Math.abs(x)); o.d = d; o.kind = d < 0 || i < 0 || j < 0 || i >= BC || j >= BR ? 'none' : d < 0.8 + 1.6 * o.age ? 'empty' : y > 14 + wob * 2.2 + 2.4 * Math.sin(x * 0.9) + 2 * o.age ? 'honeycap' : o.age < 0.3 ? 'empty' : 'honey'; o.floor = o.kind === 'honeycap' ? 0 : o.kind === 'honey' ? -0.1 - 0.2 * o.age * o.age : -Math.min(0.85, 0.25 + Math.max(0, d) * 0.4); return o; };
const SK = { BACK: 7, A_R: 1, A_L: 2, B_R: 1, B_L: 4 };

const VS = /* glsl */`
precision highp float;
attribute vec3 aV; attribute vec2 aE;          // aV: point on the outer hexagon (x, y) and corner weight index; aE: ring scale, ring id
attribute vec4 aC, aF; attribute vec3 aO1, aO2;   // aC: x0, y0, kind, seed. aF: floor depth, wax age, -, edge. aO: plane offset at the six corners
uniform float uK, uUS, uZ0; uniform vec3 uLod;
varying vec3 vP, vF; varying vec2 vQ; varying float vD; flat varying vec4 vC, vG; varying float vPart, vOff, vR;
vec2 warpF(vec2 p){ float z = uZ0 + uUS * p.x, y = p.y; return vec2(p.x + uUS * (0.055 * sin(z * 0.9 + y * 0.35 + uK) + 0.04 * sin(y * 1.3 - z * 0.4 + uK * 2.0)), p.y + 0.05 * sin(z * 0.55 - y * 0.8 + uK * 3.0) + 0.035 * sin(z * 1.25 + y * 0.6 + uK)); }
float corner(float i){ int k = int(mod(i + 0.5, 6.0)); return k == 0 ? aO1.x : k == 1 ? aO1.y : k == 2 ? aO1.z : k == 3 ? aO2.x : k == 4 ? aO2.y : aO2.z; }
void main(){
  float kind = aC.z; vec2 v = aV.xy; float ring = aE.y, s = aE.x, d = 0.0; bool cap = abs(kind - 3.0) < 0.5 || abs(kind - 6.0) < 0.5; vPart = ring < 2.5 ? 0.0 : ring < 4.5 ? 1.0 : 2.0;
  float mid = (aO1.x + aO1.y + aO1.z + aO2.x + aO2.y + aO2.z) / 6.0, off = fract(aV.z) < 0.25 ? corner(aV.z) : 0.5 * (corner(floor(aV.z)) + corner(floor(aV.z) + 1.0)); off = mix(mid, off, ring > 6.5 ? 0.0 : s);
  vec3 cw = (modelMatrix * vec4(warpF(aC.xy), mid, 1.0)).xyz; float dist = distance(cw, uLod), h = 0.0;
  #ifdef FAR
    float on = step(${f(SWITCH)}, dist);
  #else
    float on = 1.0 - step(${f(SWITCH)}, dist), ease = 1.0 - smoothstep(5.0, 8.8, dist);
    if (ring > 0.5 && ring < 1.5) h = -0.004; if (ring > 1.5) d = cap ? 0.006 : min(0.045, aF.x); if (ring > 3.5) d = cap ? 0.012 : aF.x;
    if (cap && ring > 5.5) { float dm = (kind < 4.0 ? ${f(DOME)} : ${f(HCAP)}) * (0.8 + 0.4 * aC.w); h = dm * (ring > 6.5 ? 1.0 : 0.72) * ease; d = 0.0; }
    if (!cap && ring > 5.5) { if (kind > 4.5) d += 0.035 * ease * (ring > 6.5 ? 1.0 : 0.75); else if (kind > 3.5) d -= 0.05 * ease; else if (kind < 2.5) d += 0.06 * ease * (ring > 6.5 ? 1.0 : 0.45); }
  #endif
  vR = ring < 0.5 ? 0.0 : ring < 1.5 ? 0.5 : 1.0;
  #ifndef FAR
  if (ring > 0.5) { s *= 0.955 + 0.06 * fract(aC.w * 3.1); if (fract(aV.z) < 0.25) s *= ring < 3.5 ? 0.925 : ring < 5.5 ? 0.975 : 1.0; if (ring < 5.5) s *= 1.0 + 0.030 * sin(aC.w * 41.0 + aV.z * 2.6) + 0.018 * sin(aC.w * 97.0 + aV.z * 5.2); if (ring < 1.5) h += 0.016 * sin(aC.w * 60.0 + aV.z * 2.1); }
  #endif
  vec2 q = v * s; vQ = q; vD = d; vOff = off; vec2 xy = warpF(aC.xy + q); vF = vec3(xy, 0.0); xy.y -= d * ${f(Math.tan(CELL.tilt))};
  vec4 w = modelMatrix * vec4(xy, off + h - d, 1.0); vP = w.xyz; vC = aC; vG = aF;
  gl_Position = on > 0.5 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0); }`;

const FS = /* glsl */`
precision highp float;
${LIGHT_GLSL}
uniform sampler2D tWax, tHcap, tBcap, tMott, tPol, tPid; uniform vec3 uN; uniform mat3 uB; uniform vec4 uPoke, uPeek; uniform float uFace;   // uPoke: touched honey (face x, y, face, time). uPeek: the capped brood cell that shows who is inside
varying vec3 vP, vF; varying vec2 vQ; varying float vD; flat varying vec4 vC, vG; varying float vPart, vOff, vR;
const float O = ${f(CELL.pitch / 2)}, TT = ${f(Math.tan(CELL.tilt))};
vec3 toW(vec3 n){ return uB * n; }
vec3 pal(float s){ float k = floor(s * 9.0); return k < 1.0 ? vec3(0.95, 0.47, 0.045) : k < 2.0 ? vec3(0.96, 0.68, 0.10) : k < 3.0 ? vec3(0.88, 0.76, 0.40) : k < 4.0 ? vec3(0.62, 0.17, 0.04) : k < 5.0 ? vec3(0.58, 0.50, 0.12) : k < 6.0 ? vec3(0.90, 0.36, 0.03) : k < 7.0 ? vec3(0.80, 0.60, 0.22) : k < 8.0 ? vec3(0.42, 0.33, 0.30) : vec3(0.97, 0.80, 0.22); }
void main(){
  float A = ${f(A_IN)} * (0.955 + 0.06 * fract(vC.w * 3.1)), kind = vC.z, seed = vC.w, age = vG.y; vec3 vw = vP - cameraPosition; float dist = length(vw); vec3 Vd = vw / dist; vec3 vl = Vd * uB;   // view direction in face space
  bool cap = abs(kind - 3.0) < 0.5 || abs(kind - 6.0) < 0.5; vec2 q = vQ; float d = vD, part = vPart; vec3 n = vec3(0.0, 0.0, 1.0);
  vec3 g = vec3(q.x, 0.5 * q.x + 0.8660254 * q.y, -0.5 * q.x + 0.8660254 * q.y), ag = abs(g); float hd = max(ag.x, max(ag.y, ag.z));
  #ifdef FAR
    d = 0.0; part = hd > A ? 0.0 : 2.0;
    if (!cap && part > 1.0) { vec2 e = vl.xy / max(-vl.z, 0.02) + vec2(0.0, TT); vec3 ge = vec3(e.x, 0.5 * e.x + 0.8660254 * e.y, -0.5 * e.x + 0.8660254 * e.y); vec3 tk = (A * sign(ge + 1e-6) - g) / (ge + sign(ge + 1e-6) * 1e-4); float tm = min(tk.x, min(tk.y, tk.z)); part = tm < vG.x ? 1.0 : 2.0; d = min(tm, vG.x); q += e * d;
      g = vec3(q.x, 0.5 * q.x + 0.8660254 * q.y, -0.5 * q.x + 0.8660254 * q.y); ag = abs(g); hd = max(ag.x, max(ag.y, ag.z)); }
  #endif
  vec2 wn = ag.x >= max(ag.y, ag.z) - 1e-4 ? vec2(sign(g.x), 0.0) : ag.y >= ag.z ? vec2(0.5, 0.8660254) * sign(g.y) : vec2(-0.5, 0.8660254) * sign(g.z);
  float near = 1.0 - ss(4.5, 11.0, dist), midk = 1.0 - ss(12.0, 26.0, dist), r = length(q) / A; vec2 fp = vF.xy; vec3 mott = texture2D(tMott, (fp + vec2(d * 0.9, d * 0.55)) / 7.0).rgb;
  float al = dot(q, vec2(-wn.y, wn.x));                                                       // along the wall
  // ---- wax colour: fresh and pale, golden, or dark brown where many bees grew up
  float wo = clamp(age + (mott.g - 0.5) * 0.42 + (fract(seed * 11.3) - 0.5) * 0.16, 0.0, 1.0); vec3 wax = wo < 0.5 ? mix(vec3(0.84, 0.68, 0.40), vec3(0.66, 0.43, 0.19), ss(0.0, 0.5, wo)) : mix(vec3(0.66, 0.43, 0.19), vec3(0.23, 0.115, 0.048), ss(0.5, 1.0, wo)); wax *= (part < 0.5 ? 0.74 + 0.42 * mott.g : 0.86 + 0.16 * mott.g) * (0.86 + 0.24 * fract(seed * 5.7)); wax = mix(wax, wax * vec3(0.78, 0.60, 0.45), ss(0.42, 0.80, mott.b) * ss(0.15, 0.6, age) * (part < 0.5 ? 0.85 : 0.0)); vec3 alb = wax, trans = wax; float gloss = 0.16, ao = 1.0, sharp = 24.0, thin = 1.0, milk = 0.0;
  if (part < 0.5) { float t = clamp((hd - A) / (O - A), 0.0, 1.0); 
    #ifndef FAR
    t = 1.0 - vR; vec2 wr = normalize(mix(wn, q / max(r * A, 0.01), 0.7));
    #else
    vec2 wr = wn;
    #endif
    n = normalize(vec3(-wr * (1.0 - t) * (1.0 - t) * 1.7, 1.0)); alb *= mix(1.10, 0.92, age); alb = mix(alb, vec3(0.42, 0.16, 0.05), 0.35 * ss(0.62, 0.78, mott.b) * ss(0.2, 0.6, age)); thin = 0.85;
    #ifndef FAR
    n.xy -= (texture2D(tWax, fp / 1.6).xy - 0.5) * 0.9 * near;
    #endif
    if (cap) { alb = mix(alb, kind < 4.0 ? vec3(0.46, 0.27, 0.125) : vec3(0.76, 0.58, 0.33), 0.75); ao = 0.80; } gloss = 0.22; }
  else if (part < 1.5) { n = vec3(-normalize(mix(wn, q / max(r * A, 0.01), 0.75 * ss(0.09, 0.15, abs(al)) * exp(-d * 2.5))), 0.0); float k = d / 0.46; ao = 1.0 / (1.0 + k * k); ao = mix(ao, 1.0, 0.09); ao *= 0.72 + 0.28 * ss(0.157, 0.09, abs(al)); thin = 0.35 + 0.95 * exp(-d * 2.1); alb = mix(alb, alb * vec3(1.10, 0.80, 0.52), ss(0.1, 1.0, d)); trans = mix(wax, vec3(0.88, 0.50, 0.17), 0.35 + 0.3 * ss(0.0, 0.8, d));
    #ifndef FAR
    vec2 w = (texture2D(tWax, vec2(al + seed * 7.0, d) / 2.6).xy - 0.5) * near; n += vec3(-wn.y, wn.x, 0.0) * w.x * 0.10 + vec3(0.0, 0.0, 1.0) * (w.y * 0.22 + 0.055 * near * sin(d * 46.0 + 2.0 * sin(al * 9.0 + seed * 30.0)));
    #endif
  }
  else if (cap) { bool br = kind < 4.0; vec2 uv = fp / 5.0 + vec2(seed, fract(seed * 7.3)) * 3.0; vec2 gx = dFdx(fp) / 5.0, gy = dFdy(fp) / 5.0; vec3 tx = br ? textureGrad(tBcap, uv, gx, gy).xyz : textureGrad(tHcap, uv, gx, gy).xyz; float dm = br ? 0.62 : 0.20; n = vec3(q / A * dm * (0.4 + 0.6 * r), 1.0); n.xy -= (tx.xy * 2.0 - 1.0) * (br ? 0.75 : 1.15) * midk; ao = mix(0.66, 1.0, ss(1.03, 0.80, hd / A)) * mix(1.0, 0.55 + 0.9 * tx.z, midk * 0.8);
    if (br) { alb = mix(vec3(0.60, 0.385, 0.185), vec3(0.42, 0.235, 0.10), ss(0.35, 0.95, age * 0.7 + (seed - 0.5) * 0.5 + (mott.g - 0.5) * 0.8)); alb = mix(alb, vec3(0.72, 0.53, 0.30), 0.35 * ss(0.5, 0.0, r)); gloss = 0.03; thin = 0.12; sharp = 8.0;
      float pt = uTime - uPeek.w; if (pt > 0.0 && pt < 6.5 && abs(uPeek.z - uFace) < 0.5 && distance(vC.xy, uPeek.xy) < 0.1) {   // the lid turns glassy: a pupa, head to the lid, eyes already coloured, feelers and legs folded
        float op = ss(0.0, 0.9, pt) * ss(6.5, 5.2, pt); vec2 w = q / A + vl.xy / max(-vl.z, 0.3) * 0.30; w.y += 0.04 * sin(uTime * 1.3); float hd2 = length(w * vec2(1.0, 0.92) - vec2(0.0, 0.10)), body = ss(0.86, 0.72, length(w * vec2(1.05, 0.95))), head = ss(0.62, 0.56, hd2); vec2 e = vec2(abs(w.x), w.y);
        vec3 pc = mix(vec3(0.10, 0.045, 0.018), vec3(0.78, 0.70, 0.55) * (0.62 + 0.38 * ss(0.9, 0.3, length(w))), body); pc = mix(pc, vec3(0.80, 0.70, 0.52) * (0.58 + 0.50 * ss(0.65, 0.1, hd2)), head); pc *= 1.0 - 0.45 * head * ss(0.05, 0.0, abs(hd2 - 0.585)); float ey = length((e - vec2(0.42, 0.20)) * vec2(1.9, 1.0)); pc = mix(pc, vec3(0.30, 0.125, 0.115) * (1.0 + 0.5 * ss(0.12, 0.0, length(e - vec2(0.39, 0.30)))), ss(0.29, 0.24, ey) * head);
        float an = abs(e.x - 0.13 - 0.16 * ss(0.15, -0.5, w.y)); pc *= 1.0 - 0.38 * ss(0.05, 0.02, an) * ss(0.12, 0.02, w.y) * ss(-0.75, -0.6, w.y); pc *= 1.0 - 0.30 * ss(0.035, 0.0, abs(length(w - vec2(0.0, -0.25)) - 0.13)) * head; for (int k = 0; k < 3; k++) { float o = length((w - vec2(float(k - 1) * 0.10, 0.56 + (k == 1 ? -0.05 : 0.0))) * 1.0); pc = mix(pc, vec3(0.45, 0.20, 0.16), ss(0.045, 0.03, o)); }
        alb = mix(alb, pc, op); n = normalize(mix(n, vec3(w * 0.7 * head, 1.0), op)); gloss = mix(gloss, 0.45, op); sharp = mix(sharp, 70.0, op); ao = mix(ao, 0.9, op); thin = mix(thin, 0.7, op); trans = mix(trans, pc, op); } }
    else { float wt = ss(0.25, 0.75, mott.r) * 0.7 + 0.2 * step(0.86, seed); alb = mix(vec3(0.82, 0.69, 0.47), vec3(0.58, 0.32, 0.09), wt); alb = mix(alb, vec3(0.84, 0.68, 0.42), 0.6 * age); gloss = 0.14 + 0.25 * wt; thin = 0.30 + 0.5 * wt; trans = vec3(0.95, 0.62, 0.20); sharp = 18.0; } }
  else if (kind > 4.5) { // honey: a small curved lake, clinging to the walls
    float m = r * r * r; vec2 wv = vec2(sin(fp.x * 5.0 + seed * 40.0), cos(fp.y * 4.3 + seed * 23.0)) * 0.05; n = normalize(vec3(-q / A * (0.10 + 1.15 * m) + wv, 1.0)); { vec2 pv = fp - uPoke.xy; float pt = uTime - uPoke.w, pd = length(pv), on = step(0.0, pt) * exp(-pt * 1.1) * exp(-pd * 2.2) * step(abs(uPoke.z - uFace), 0.5); n = normalize(n + vec3(pv / max(pd, 0.03) * sin(pd * 30.0 - pt * 9.0) * 0.55 * on * ss(1.0, 0.6, r), 0.0)); }
    float dk = 0.15 + 0.6 * seed + 0.25 * age; alb = mix(vec3(0.78, 0.40, 0.060), vec3(0.30, 0.090, 0.010), dk);
    alb *= 0.62 + 0.55 * ss(0.1, 1.0, r); trans = vec3(1.0, 0.50, 0.06); gloss = 1.0; ao = mix(0.80, 1.0, ss(1.0, 0.7, r)); thin = 0.9 - 0.5 * dk; sharp = 190.0; }
  else if (kind > 3.5) { // bee bread: packed, matte, hundreds of tiny grains; one colour or two pressed together
    vec2 uv = fp / 1.25 + seed * 5.0, gx = dFdx(fp) / 1.25, gy = dFdy(fp) / 1.25; vec3 px = textureGrad(tPol, uv, gx, gy).xyz, id = textureGrad(tPid, uv, gx, gy).xyz; float gk = 1.0 - ss(5.0, 13.0, dist), s2 = fract(seed * 13.7), a2 = seed * 40.0;
    vec3 c1 = pal(s2), c2 = pal(fract(s2 + 0.31)); float side = ss(-0.05, 0.05, dot(q, vec2(cos(a2), sin(a2))) + (id.y - 0.5) * 0.16 - 0.02) * step(0.55, fract(seed * 7.9)); alb = mix(c1, c2, side) * vec3(0.92, 0.88, 0.80) * mix(1.0, 0.80 + 0.40 * id.x, gk);
    n = vec3(q / A * (0.10 + 0.42 * r * r) + vec2(sin(fp.x * 9.0 + a2), cos(fp.y * 8.0 + a2)) * 0.07 - (px.xy * 2.0 - 1.0) * 0.85 * gk, 1.0); ao = mix(1.0, 0.62 + 0.5 * px.z, gk) * mix(1.0, 0.50, ss(0.72, 1.02, hd / A)) / (1.0 + d * 0.7); gloss = 0.03; thin = 0.12; sharp = 8.0; }
  else { float k = d / 0.55; ao = 1.0 / (1.0 + k * k); vec2 dir = abs(q.x) * 0.577 > q.y * -1.0 && q.y < 0.18 ? vec2(sign(q.x) * 0.866, 0.5) : vec2(0.0, -1.0); n = normalize(vec3(-dir * 0.0 - q / A * 0.45, 1.0)); ao *= 1.25; thin = 0.28; alb *= 0.9;
    if (kind > 1.5) { milk = ss(1.0, 0.35, r + 0.16 * (mott.g - 0.5)) * (kind < 2.5 && kind > 1.5 ? 1.0 : 0.0); alb = mix(alb, vec3(0.80, 0.68, 0.48), milk * 0.62); gloss = mix(gloss, 0.45, milk); ao = mix(ao, 0.50, milk); sharp = 60.0; n = normalize(mix(n, vec3(-q * 0.5, 1.0), milk)); } }
  // ---- light
  vec3 N = normalize(toW(normalize(n))), P = vP - uN * 0.0, E, F; vec3 e1 = entrance(P, N, 0.25, E), e2 = fillL(P, N, 0.22, F);
  float dn = d; if (part > 0.5 && !cap && d > 0.02) { // walls shade the bottom when light comes from the side
    vec3 fl = F * uB; vec2 sh = q + fl.xy / max(fl.z, 0.12) * d + vec2(0.0, -TT * d); vec3 sg = abs(vec3(sh.x, 0.5 * sh.x + 0.8660254 * sh.y, -0.5 * sh.x + 0.8660254 * sh.y)); e2 *= mix(0.18, 1.0, ss(A + 0.10, A - 0.10, max(sg.x, max(sg.y, sg.z)))); e1 *= mix(0.12, 1.0, exp(-d * 5.0)); }
  vec3 Ed = ambIn(P, N) * ao + (e1 + e2) * mix(ao, 1.0, 0.35);
  if (P.z > -9.5) Ed += uSunC * 0.8 * slotSun(P) * max(dot(N, uSun), 0.0);
  vec3 col = alb * (Ed + alb * Ed * (1.0 - ao) * 0.9);
  float bk = through(P); vec3 tr = trans * trans * vec3(1.35, 1.0, 0.62) * bk * thin * (part < 0.5 ? 0.24 : part < 1.5 ? 0.95 : kind > 4.5 && !cap ? 0.55 : 0.30) * (1.0 - 0.72 * age); if (kind > 1.5 && kind < 4.5 && part > 1.5) tr *= 0.25; col += tr;
  // ---- shine
  vec3 Rv = reflect(Vd, N); float fr = 0.035 + 0.965 * pow(1.0 - max(dot(-Vd, N), 0.0), 5.0), sf = 1.0 - ss(9.0, 24.0, dist);
  if (gloss > 0.6) col += (envIn(Rv, P) * (fr + 0.02) + vec3(1.0, 0.90, 0.72) * (0.62 * ss(0.965, 0.992, dot(Rv, F)) + 0.38 * ss(0.95, 0.99, dot(Rv, E)) / (1.0 + dot(P.z, P.z) * 0.0012)) * (1.0 - ss(7.0, 15.0, dist))) * gloss * mix(1.0, 0.45, milk); else { vec3 H1 = normalize(F - Vd), H2 = normalize(E - Vd); col += gloss * ao * (0.35 * uFill * pow(max(dot(N, H1), 0.0), sharp) * 1.45 / (1.0 + dist * dist / 85.0) + 0.25 * vec3(1.0, 0.86, 0.64) * pow(max(dot(N, H2), 0.0), sharp) * (e1.x)) * sf; }
  // ---- far away and at a flat angle one pixel covers many walls: settle to the average colour of the patch
  #ifdef FAR
    float foot = dist / max(abs(vl.z), 0.03) / 900.0, k = 0.86 * ss(0.045, 0.17, foot); if (k > 0.0) { vec3 m = cap ? (kind < 4.0 ? vec3(0.50, 0.31, 0.15) : vec3(0.82, 0.66, 0.42)) : kind > 4.5 ? vec3(0.52, 0.24, 0.04) : kind > 3.5 ? alb * 0.7 : wax * 0.42; vec3 e3; vec3 Em = ambIn(P, uN) + entrance(P, uN, 0.25, e3) + fillL(P, uN, 0.22, e3); col = mix(col, m * Em * 0.9 + wax * wax * bk * 0.22 * (1.0 - 0.7 * age), k);
      float k2 = ss(0.10, 0.26, foot); if (k2 > 0.0) { float fh = mod(vG.z, 128.0) * 0.01, fc = mod(floor(vG.z / 128.0), 128.0) * 0.01, fb = floor(vG.z / 16384.0) * 0.01; vec3 wr = wax / (0.86 + 0.24 * fract(seed * 5.7)) * 0.98, oth = (cap || kind > 4.5) ? wr * 0.42 : mix(m, wr * 0.42, 0.5);
        vec3 M = fh * vec3(0.52, 0.24, 0.04) + fc * vec3(0.82, 0.66, 0.42) + fb * vec3(0.50, 0.31, 0.15) + max(1.0 - fh - fc - fb, 0.0) * oth; col = mix(col, M * Em * 0.9 + wr * wr * bk * 0.22 * (1.0 - 0.7 * age), k2); } }
  #endif
  gl_FragColor = vec4(fogMix(col, P, 1.0), 1.0);
  ${END}
}`;

export function buildComb(ctx, U, T) {
  const group = new THREE.Group(), cullables = [], mats = {}; group.name = 'comb';
  const pts = []; for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + k * Math.PI / 3, b = a + Math.PI / 6; pts.push([Math.cos(a) * R, Math.sin(a) * R, k], [Math.cos(b) * CELL.pitch / 2, Math.sin(b) * CELL.pitch / 2, k + 0.5]); }
  const s1 = (A_IN + 0.018) / (CELL.pitch / 2), s2 = A_IN / (CELL.pitch / 2), rings = [[1, 0], [s2, 2], [s2, 3], [s2, 4], [s2, 5], [s2 * 0.6, 6]];
  const nearG = (() => { const aV = [], aE = [], ix = []; const P6 = pts; rings.forEach(([s, id]) => P6.forEach(p => { aV.push(...p); aE.push(s, id); })); aV.push(0, 0, 0); aE.push(0, 7); const c = rings.length * 12;
    for (const r of [0, 2, 4]) for (let i = 0; i < 12; i++) { const a = r * 12 + i, b = r * 12 + (i + 1) % 12, A2 = a + 12, B2 = b + 12; ix.push(a, b, A2, b, B2, A2); } for (let i = 0; i < 12; i++) ix.push(5 * 12 + i, 5 * 12 + (i + 1) % 12, c); return { aV, aE, ix }; })();
  const farG = (() => { const aV = [], aE = [], ix = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]; for (let k = 0; k < 6; k++) { aV.push(...pts[k * 2]); aE.push(1, 0); } return { aV, aE, ix }; })();
  const tex = { tWax: { value: T.wax }, tHcap: { value: T.hcap }, tBcap: { value: T.bcap }, tMott: { value: T.mott }, tPol: { value: T.pollen }, tPid: { value: T.pollenId } };
  let faceNo = 0; const poke = { value: new THREE.Vector4(0, 0, -9, -100) }, peek = { value: new THREE.Vector4(0, 0, -9, -100) }; tex.uPoke = poke; tex.uPeek = peek;
  const fills = [], cell = {}, w = [0, 0], tri = { near: 0, cells: 0 };
  for (const c of [...COMBS, BACK]) {
    const us = c.uAxis[2], own = { uFace: { value: faceNo++ }, uK: { value: SK[c.id] }, uUS: { value: us || 1 }, uZ0: { value: c.origin[2] - HIVE.Z1 }, uN: { value: new THREE.Vector3(...c.normal) }, uB: { value: new THREE.Matrix3().set(c.uAxis[0], c.vAxis[0], c.normal[0], c.uAxis[1], c.vAxis[1], c.normal[1], c.uAxis[2], c.vAxis[2], c.normal[2]) } };
    const mk = far => new THREE.ShaderMaterial({ name: 'wax-' + (far ? 'far' : 'near'), vertexShader: VS, fragmentShader: FS, defines: far ? { FAR: 1 } : {}, uniforms: { ...U, ...tex, ...own } });
    const mN = mk(false), mF = mk(true); mats[c.id] = [mN, mF];
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...c.uAxis), new THREE.Vector3(...c.vAxis), new THREE.Vector3(...c.normal)).setPosition(...c.origin);
    const all = [], REC = new Float32Array(COLS * ROWS * 14).fill(-1);
    const bk = c === BACK, NC = bk ? BC : COLS, NR = bk ? BR : ROWS, PD = bk ? 0.4 : PAD; for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) { if (bk) backAt(i, j, cell); else cellAt(c, i, j, cell); if (cell.kind === 'none') continue; const x0 = PD + i * CELL.pitch + (j & 1 ? CELL.pitch / 2 : 0), y0 = 0.36 + j * CELL.row; let thinMax = 0; const o = [];
      for (let k = 0; k < 6; k++) { if (!bk) warp(c, x0 + pts[k * 2][0], y0 + pts[k * 2][1], w); const p = bk ? null : toWorld(c, w[0], w[1], 0), v = bk ? -0.75 * Math.max(0, 1 - Math.max(0, cell.d) / 2.2) ** 2 : c.sheet === 0 ? halfThick(0, p[2], p[1]) - HT : 0; o.push(v); thinMax = Math.min(thinMax, v); }
      const depth = bk ? -cell.floor : Math.min(-cell.floor, Math.max(0.12, CELL.depth + thinMax * 0.98)), rec = [x0, y0, KINDS.indexOf(cell.kind), cell.age, depth, bk ? 0.16 + 0.12 * cell.age : waxAge(c, cell.x, cell.y), 0, thinMax, ...o]; rec.ij = [i, j]; all.push(rec); REC.set(rec, (j * NC + i) * 14); }
    // what the neighbourhood holds (shares of honey, honey caps, brood caps): far away the cell settles to this, so no dotted pattern is left
    for (const rec of all) { const [i, j] = rec.ij; let n = 0, h = 0, hc = 0, bc = 0; for (let b = j - 2; b <= j + 2; b++) for (let a = i - 3; a <= i + 3; a++) { if (a < 0 || b < 0 || a >= NC || b >= NR) continue; const k = (b * NC + a) * 14, kd = REC[k + 2]; if (kd < 0 || (REC[k] - rec[0]) ** 2 + (REC[k + 1] - rec[1]) ** 2 > 1.9) continue; n++; if (kd === 5) h++; else if (kd === 6) hc++; else if (kd === 3) bc++; }
      rec[6] = Math.round(100 * h / n) + 128 * Math.round(100 * hc / n) + 16384 * Math.round(100 * bc / n); REC[(j * NC + i) * 14 + 6] = rec[6]; }
    const make = (G, L, mat, name) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aV', new THREE.Float32BufferAttribute(G.aV, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(G.aE, 2)); g.setAttribute('position', g.attributes.aV); g.setIndex(G.ix);
      const a = [4, 4, 3, 3].map(n => new Float32Array(L.length * n)); L.forEach((r, i) => { a[0].set(r.slice(0, 4), i * 4); a[1].set(r.slice(4, 8), i * 4); a[2].set(r.slice(8, 11), i * 3); a[3].set(r.slice(11, 14), i * 3); }); ['aC', 'aF', 'aO1', 'aO2'].forEach((n, k) => g.setAttribute(n, new THREE.InstancedBufferAttribute(a[k], k < 2 ? 4 : 3))); g.instanceCount = L.length;
      const bx = new THREE.Box3(); L.forEach(r => bx.expandByPoint(new THREE.Vector3(r[0], r[1], 0))); bx.expandByScalar(1.4); g.boundingBox = bx; g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.name = name; m.matrixAutoUpdate = false; m.matrix.copy(M); m.updateMatrixWorld(true); group.add(m); return m; };
    const fm = make(farG, all, mF, 'wax-far-' + c.id); fm.renderOrder = -2; tri.cells += all.length;
    // the near cells: one draw per face, refilled with the cells around the rider whenever the rider has moved a little
    const cap = 1200, m = make(nearG, all.slice(0, cap), mN, 'wax-near-' + c.id), g = m.geometry, at = ['aC', 'aF', 'aO1', 'aO2'].map(n => g.attributes[n]); at.forEach(q => q.setUsage(THREE.DynamicDrawUsage)); m.renderOrder = -4; m.frustumCulled = false; const last = new THREE.Vector3(1e9, 0, 0), lf = new THREE.Vector3(), e = [0, 0, 0];
    fills.push((eye, fwd, turn) => { e[0] = bk ? eye.x - c.origin[0] : (eye.z - c.origin[2]) * us; e[1] = eye.y - c.origin[1]; e[2] = bk ? eye.z - c.origin[2] : (eye.x - c.origin[0]) * c.normal[0]; const R2 = (SWITCH + 1.3) ** 2 - e[2] * e[2]; if (e[2] < -1.5 || R2 <= 0 || e[0] < -SWITCH - 2 || e[0] > c.width + SWITCH + 2) { m.visible = false; last.x = 1e9; return false; } m.visible = true; const mv = last.distanceToSquared(eye), dt = lf.dot(fwd); if (mv < 0.4 && dt > 0.988 || !turn && mv < 1.4 && dt > 0.94) return false; last.copy(eye); lf.copy(fwd);
      const fx = c.uAxis[0] * fwd.x + c.uAxis[2] * fwd.z, fy = fwd.y, f0 = -(c.normal[0] * fwd.x + c.normal[2] * fwd.z) * e[2] + 0.9;   // cells behind the rider's back are left out
      const r = Math.sqrt(R2), j0 = Math.max(0, Math.floor((e[1] - r - 0.4) / CELL.row)), j1 = Math.min(NR - 1, Math.ceil((e[1] + r) / CELL.row)), i0 = Math.max(0, Math.floor((e[0] - r - PD) / CELL.pitch) - 1), i1 = Math.min(NC - 1, Math.ceil((e[0] + r - PD) / CELL.pitch)); let n = 0;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = (j * NC + i) * 14; if (REC[k + 2] < 0 || (REC[k] - e[0]) ** 2 + (REC[k + 1] - e[1]) ** 2 > R2 || (REC[k] - e[0]) * fx + (REC[k + 1] - e[1]) * fy + f0 < 0 || n >= cap) continue; const A4 = at[0].array, B4 = at[1].array, C3 = at[2].array, D3 = at[3].array; for (let q = 0; q < 4; q++) { A4[n * 4 + q] = REC[k + q]; B4[n * 4 + q] = REC[k + 4 + q]; } for (let q = 0; q < 3; q++) { C3[n * 3 + q] = REC[k + 8 + q]; D3[n * 3 + q] = REC[k + 11 + q]; } n++; }
      g.instanceCount = n; for (const q of at) { q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = true; } return true; });
  }
  let first = 0; return { group, mats, tri, poke, peek, faces: Object.fromEntries([...COMBS, BACK].map((c, i) => [c.id, i])),
    // at most one face is refilled in a frame (the lists reach further than a rider moves meanwhile); after a jump all of them are
    fill: (eye, fwd) => { let free = true; for (let k = 0; k < fills.length; k++) { const i = (first + k) % fills.length; if (fills[i](eye, fwd, free)) { free = false; first = i + 1; } } } };
}
// the open edge of the comb (sheet: middle or side): a rounded band of wax between the two faces, and the middle wall
export function combEdges() {
  const out = { p: [], n: [], c: [], v: [] }, cell = {}, w = [0, 0], sm = new Map(), BUL = [0, 0.05, 0.10, 0.09];
  for (const c of [...COMBS, BACK]) { const bk = c === BACK, NC = bk ? BC : COLS, NR = bk ? BR : ROWS, PD = bk ? 0.4 : PAD, at = (i, j) => (i < 0 || j < 0 || i >= NC || j >= NR ? false : (bk ? backAt(i, j, cell) : cellAt(c, i, j, cell)).kind !== 'none');
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) { if (!at(i, j)) continue; const x0 = PD + i * CELL.pitch + (j & 1 ? CELL.pitch / 2 : 0), y0 = 0.36 + j * CELL.row, o = j & 1;
      const nb = [[i - 1 + o, j + 1], [i - 1, j], [i - 1 + o, j - 1], [i + o, j - 1], [i + 1, j], [i + o, j + 1]];       // neighbour across edge k (corner k to k + 1, counted from the top, turning left)
      for (let k = 0; k < 6; k++) { if (at(...nb[k])) continue; const q = [k, k + 1].map(m => { const a = Math.PI / 2 + m * Math.PI / 3; if (bk) return [x0 + Math.cos(a) * R, y0 + Math.sin(a) * R]; warp(c, x0 + Math.cos(a) * R, y0 + Math.sin(a) * R, w); return [w[0], w[1]]; }), am = Math.PI / 2 + (k + 0.5) * Math.PI / 3, nx = Math.cos(am), ny = Math.sin(am);
        for (const [x, y] of q) { const id = c.id + Math.round(x * 20) + ',' + Math.round(y * 20), v = sm.get(id) || [0, 0]; v[0] += nx; v[1] += ny; sm.set(id, v); }
        const ids = q.map(([x, y]) => c.id + Math.round(x * 20) + ',' + Math.round(y * 20)), age = bk ? 0.2 : waxAge(c, x0, y0), hts = q.map(([x, y]) => { if (bk) return 0.25; const p = toWorld(c, x, y, 0); return halfThick(c.sheet, p[2], p[1]); });
        const lev = [[0, 0, 0.75], [0.10, 0.035, 0.1], [0.5, 0.05, 0], [1, 0.03, 0]], V = lev.map(([t, b, nz], l) => q.map(([x, y], m) => { const P = bk ? [c.origin[0] + x, c.origin[1] + y, c.origin[2] - 0.75 - t * 0.27] : toWorld(c, x, y, -(HT - hts[m]) - t * hts[m]); return { P, id: ids[m], nz: bk ? 0 : c.normal[0] * nz, us: bk ? 0 : c.uAxis[2], ux: bk ? 1 : 0, b: BUL[l], q: [c.normal[0], l] }; }));
        for (let l = 0; l < 3; l++) { const a = V[l][0], b = V[l][1], d = V[l + 1][0], e = V[l + 1][1]; for (const v of [a, d, b, b, d, e]) { out.v.push(v); out.c.push(age); } } } } }
  // one soft rounded lip instead of folded paper: push each corner out along the averaged direction
  for (const v of out.v) { const a = sm.get(v.id), l = Math.hypot(...a) || 1, ax = a[0] / l, ay = a[1] / l; out.p.push(v.P[0] + ax * v.ux * v.b, v.P[1] + ay * v.b, v.P[2] + ax * v.us * v.b); out.n.push(v.nz + ax * v.ux, ay, ax * v.us); }
  return out;
}
void lowerEdge;

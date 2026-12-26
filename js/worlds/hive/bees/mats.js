// Materials of the bees: body, hair, wings, wing blur, soft contact shade, brood. They use the same light as the wax and the wood (glsl.js).
import * as THREE from 'three';
import { LIGHT_GLSL, END } from '../glsl.js';

// every vertex follows one hard part; the parts of all bees live in one float texture, one row per bee
const POSE = /* glsl */`
precision highp float; precision highp sampler2D;
attribute vec4 iM0, iM1, iM2, iA, iC;      // iM: place of the bee. iA: row, size of the near detail (0..1), tint, own number. iC: colour of the load / free
uniform sampler2D uParts; uniform float uQ; uniform vec3 uEye;
varying vec3 vP, vN; varying vec2 vU; varying vec4 vK;
vec4 r0, r1, r2;
void part(float b){ int x = int(b + 0.5) * 3, y = int(iA.x); r0 = texelFetch(uParts, ivec2(x, y), 0); r1 = texelFetch(uParts, ivec2(x + 1, y), 0); r2 = texelFetch(uParts, ivec2(x + 2, y), 0);
#ifdef FAR
  float f = fract(iA.x); if (f > 0.001) { r0 = mix(r0, texelFetch(uParts, ivec2(x, y + 1), 0), f); r1 = mix(r1, texelFetch(uParts, ivec2(x + 1, y + 1), 0), f); r2 = mix(r2, texelFetch(uParts, ivec2(x + 2, y + 1), 0), f); }
#endif
}
vec3 bee(vec3 p){ vec4 q = vec4(p, 1.0); return vec3(dot(r0, q), dot(r1, q), dot(r2, q)); }
vec3 beeD(vec3 d){ return vec3(dot(r0.xyz, d), dot(r1.xyz, d), dot(r2.xyz, d)); }
vec3 world(vec3 p){ vec4 q = vec4(p, 1.0); return vec3(dot(iM0, q), dot(iM1, q), dot(iM2, q)); }
vec3 worldD(vec3 d){ return vec3(dot(iM0.xyz, d), dot(iM1.xyz, d), dot(iM2.xyz, d)); }
#define BUP vec3(iM0.y, iM1.y, iM2.y)
`;
const LIT = /* glsl */`
precision highp float;
${LIGHT_GLSL}
varying vec3 vP, vN; varying vec2 vU; varying vec4 vK;
// change of model: both models are drawn for a moment, each in its own share of the pixels, so nothing jumps. f > 0: this share comes in, f < 0: the other one
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
bool cut(float f){ return f > 0.0 ? ign(gl_FragCoord.xy) >= f : f < 0.0 ? ign(gl_FragCoord.xy) < -f : false; }
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.1416 * d * d); }
float spec(vec3 N, vec3 V, vec3 L, float a){ vec3 H = normalize(L + V); return min(ggx(max(dot(N, H), 0.0), a) * 0.25 / max(max(dot(L, H), 0.0) * (a * 2.0 + 0.5), 0.1), 6.0); }
vec3 skyC(vec3 R){ return mix(uGndC * 0.7, mix(uFogO * 1.1, uSkyC * 1.25, ss(0.0, 0.6, R.y)), ss(-0.25, 0.12, R.y)); }
`;

// under the coat the skin sits a little deeper, so it never shows through the coarser fur layers
const BODY_VS = POSE + /* glsl */`
attribute vec4 aP, aN, aB; attribute vec2 aU; varying vec4 vC; varying vec3 vL;
void main(){ part(aB.x * 255.0); float kd = aB.z * 255.0 / 60.0, sk = step(1.5, kd) * step(kd, 2.5), th = aB.x > 0.002 ? 0.10 : 1.0; vec3 p = aP.xyz * uQ + aN.xyz * mix(0.044 * th, -0.017 * max(th, 0.35), iA.y) * sk; vec3 w = world(bee(p)); vP = w; vN = worldD(beeD(aN.xyz)); vU = aU; vK = vec4(mix(1.0, aB.y, mix(0.75, 1.0, iA.y)) * (1.0 - 0.30 * sk * iA.y), kd, dot(normalize(vN), normalize(BUP)), iA.z); vC = iC; vL = aP.xyz * uQ;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
// body: vK = shade, kind (1 abdomen, 2 skin under hair, 3 eye, 0 legs), up-facing, tint
const BODY_FS = LIT + /* glsl */`
uniform sampler2D tC, tN; varying vec4 vC; varying vec3 vL;
#ifdef LOAD
float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
#endif
// the eye: thousands of small lenses in a honeycomb. Gives the way from the middle of the nearest lens (-1..1)
vec2 lens(vec2 p){ vec2 r = vec2(1.0, 1.7320508), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h; return dot(a, a) < dot(b, b) ? a : b; }
void main(){
#ifndef LOAD
  if (cut(vC.w)) discard;
#endif
  vec3 Vv = vP - cameraPosition; float dist = length(Vv); vec3 V = -Vv / dist, N = normalize(vN); float near = 1.0 - ss(5.0, 13.0, dist);
  vec3 c = texture2D(tC, vU).rgb, tn = texture2D(tN, vU).xyz; c *= c; float kind = vK.y, isA = step(0.5, kind) * step(kind, 1.5), isH = step(1.5, kind) * step(kind, 2.5), isE = step(2.5, kind);
#ifdef LOAD
  { float g1 = vn(vL * 95.0 + 40.0), g2 = vn(vL * 210.0 + 90.0); c = vC.rgb * (0.62 + 0.42 * g1 + 0.40 * mix(0.5, g2, near)); tn = vec3(0.5, 0.5, 0.96); } isA = 0.0; isH = 0.0; isE = 0.0;
#else
  c *= mix(vec3(1.0), vec3(0.58, 0.52, 0.48), vC.x * (isA * 0.55 + isH * 0.75));                                       // old foragers: worn and darker
  { float lm = dot(c, vec3(0.35, 0.5, 0.15)); c = mix(c, c * vec3(0.46, 0.38, 0.34), vC.z * isA * ss(0.02, 0.10, lm)); }   // every family has its own share of amber
  { float qn = vC.y, lum = dot(c, vec3(0.35, 0.5, 0.15)); c = mix(c, mix(c, vec3(0.60, 0.25, 0.06) * (0.30 + 1.7 * lum), 0.80), qn * isA); c = mix(c, c * 1.45 + vec3(0.045, 0.020, 0.005), qn * (1.0 - isA) * (1.0 - isH) * (1.0 - isE)); }   // the queen: bare orange-brown abdomen with weak bands, lighter legs
#endif
  c *= vK.w; vec2 t = (tn.xy * 2.0 - 1.0) * near * 1.1;
  vec2 uv = vU; float facet = 0.0;
  if (isE > 0.5) { uv = vec2(vL.y, atan(vL.x - 0.045, abs(vL.z) - 0.055) * 0.085) / 0.0040; vec2 fw = fwidth(uv); facet = 1.0 - ss(0.25, 0.75, max(fw.x, fw.y)); vec2 e = lens(uv); t = e * 1.5 * facet; c = mix(vec3(0.016, 0.010, 0.008), vec3(0.050, 0.025, 0.015), pow(1.0 - max(dot(N, V), 0.0), 1.5)) * mix(1.0, 1.25 - 1.6 * dot(e, e), facet); }
  { vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(uv), uy = dFdy(uv); vec3 a = cross(dy, N), b = cross(N, dx); vec3 T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); N = normalize(N + (T * t.x - B * t.y) * k); }
  float ao = vK.x, rough = clamp(tn.z + 0.22 * (1.0 - near), 0.3, 1.0); rough = mix(rough, 0.46, isE); ao = mix(ao, 1.0, isE * 0.25); float nv = max(dot(N, V), 0.0), ins = isIn(vP), a = rough * rough, open = ss(0.12, 0.55, ao), fr = 0.035 + 0.34 * (1.0 - rough) * pow(1.0 - max(nv, 0.18), 5.0); vec3 R = reflect(-V, N), col = vec3(0.0), E, F;
  vec3 thru = c * (isA * 1.0 + (1.0 - isA) * (1.0 - isH) * (1.0 - isE) * 0.7) * (1.0 + 1.2 * isA * pow(1.0 - nv, 3.0));                          // light through the amber parts
  if (ins < 1.0) { float nl = dot(N, uSun); vec3 L = uSunC * open * (max(nl, 0.0) + isH * 0.15) + mix(uGndC, uSkyC, 0.5 + 0.5 * N.y) * vec3(1.0, 0.88, 0.72) * ao; float bk = pow(max(dot(-V, uSun) * 0.5 + 0.5, 0.0), 2.0) * ss(-0.95, 0.1, nl) * (1.0 - ss(0.1, 0.7, nl));
    col = c * L + thru * uSunC * bk * 0.55 * open; col += uSunC * spec(N, V, uSun, a) * 0.10 * max(nl, 0.0) * open + mix(skyC(R), vec3(0.62, 0.60, 0.54), 0.45) * fr * ao * (1.15 - rough) * 1.2; }
  if (ins > 0.0) { vec3 e1 = entrance(vP, N, 0.12 + 0.2 * isH, E), e2 = fillL(vP, N, 0.10 + 0.2 * isH, F); vec3 gl = vec3(1.35, 1.0, 0.62) * through(vP); vec3 L = ambIn(vP, N) * ao + (e1 + e2) * mix(ao, 1.0, 0.35) + gl * 0.16 * ss(0.5, -0.9, vK.z) * (0.25 + ao); vec3 ci = c * L + thru * gl * 0.16 * (1.0 - ss(0.0, 0.9, nv));
    if (vP.z > -9.5) ci += c * uSunC * 0.8 * slotSun(vP) * max(dot(N, uSun), 0.0) * open;
    ci += (length(e2) * 0.62 * uFill * spec(N, V, F, a) + length(e1) * 0.5 * vec3(1.0, 0.86, 0.64) * spec(N, V, E, a)) * 0.13 * mix(ao, 1.0, 0.3); ci += mix(envIn(R, vP) * 0.35, ambIn(vP, R) * 0.8, ss(0.3, 0.75, rough)) * fr * 1.6 * ao; col = mix(col, ci * 1.70, ins); }
  float rim = pow(1.0 - nv, 2.5) * isH; col += c * rim * 1.0 * (0.3 + ao) * mix((uSkyC * 0.8 + uSunC * 0.25) * vec3(0.9, 0.74, 0.54), vec3(0.62, 0.42, 0.22), ins);   // the soft edge of short hair
  gl_FragColor = vec4(fogMix(col, vP, ins), 1.0); ${END} }`;

const HAIR_VS = POSE + /* glsl */`
attribute vec4 aP, aO, aN, aB, aC; attribute vec2 aU; varying vec4 vC; varying float vD, vAge; varying vec4 vDu;   // iA.y: how much of the coat is drawn (it fades, it never grows). iC: x age, z pollen dust, w change of model
void main(){ part(aB.x * 255.0); float g = iA.y; vAge = iC.x; vec3 p = (aP.xyz - aO.xyz * iC.x * (0.25 + 0.45 * fract(aB.w * 7.3))) * uQ; vec3 w = world(bee(p)); vP = w; vN = worldD(beeD(aN.xyz)); vU = aU; vK = vec4(aB.y, aB.z, aB.w, g); vC = vec4(aC.rgb * iA.z, aC.a); if (iC.w != 0.0) vK.w *= iC.w > 0.0 ? iC.w : 1.0 + iC.w; vD = distance(w, uEye); vDu = vec4(aP.xyz * uQ, iC.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
// hair: soft light by the body normal, dark roots, bright tips, strong glow against the light
const HAIR_FS = LIT + /* glsl */`
uniform sampler2D tH, tP; varying vec4 vC; varying float vD, vAge; varying vec4 vDu;
void main(){
  vec4 h = texture2D(tH, vU); vec2 sz = vU * vec2(1024.0, 512.0); vec2 dx = dFdx(sz), dy = dFdy(sz); float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
  float fine = ss(0.0, 1.3, lod), a0 = h.a * (1.0 + lod * 0.30), al = mix(clamp((a0 - 0.40) / max(fwidth(a0) * 0.9, 0.12) + 0.5, 0.0, 1.0), clamp(a0 * 1.25, 0.0, 1.0), fine) * (1.0 - 0.45 * ss(0.55, 1.0, vK.y)); vec3 gn = normalize(cross(dFdx(vP), dFdy(vP))); al *= ss(0.04, 0.32, abs(dot(gn, normalize(cameraPosition - vP)))); float rn = vK.z;
  if (vC.a > 0.5) {   // the dense short pile: thin layers above the skin, each shows the hairs that reach this high
    vec2 pu = vU * 8.0, px = dFdx(pu) * 512.0, py = dFdy(pu) * 512.0; float lp = max(0.0, 0.5 * log2(max(dot(px, px), dot(py, py)))); vec4 pl = texture2D(tP, pu); float wd = 0.07 + 0.09 * lp; al = clamp((pl.r + 0.05 * lp - vK.y * (1.0 + 0.5 * vAge)) / wd + 0.5, 0.0, 1.0); al *= 1.0 - 0.35 * ss(0.7, 1.0, vK.y); rn = pl.g; h.r = 0.42 + 0.42 * pl.g; }
  else { if (vAge > 0.35 && vK.z < (vAge - 0.35) * 0.8) discard; al *= (1.0 - 0.98 * ss(0.0, 0.7, lod) * ss(0.32, 0.62, abs(dot(normalize(vN), normalize(cameraPosition - vP))))) * (1.0 - 0.35 * ss(1.3, 2.6, lod)); }   // from further off the tufts only fray the outline, the pile does the rest
  if (vK.w < 0.999) al *= clamp(vK.w * 1.25 - 0.25 * ign(gl_FragCoord.xy), 0.0, 1.0);
  if (al < 0.10) discard;
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float t = vK.y, ao = mix(vK.x, 1.0, 0.35 * t), ins = isIn(vP), open = ss(0.10, 0.5, ao);
  vec3 c = vC.rgb * vC.rgb * (0.55 + 0.62 * h.r) * mix(0.26, 1.22, ss(0.0, 0.95, t)) * (0.78 + 0.44 * rn) * mix(1.0, 0.72, vAge), col = vec3(0.0), E, F; float nv = dot(N, V), edge = 1.0 - abs(nv);
  if (vDu.w > 0.0) { vec3 gq = floor(vDu.xyz * 70.0); float dq = fract(sin(dot(gq, vec3(12.9898, 78.233, 37.719))) * 43758.5453); c = mix(c, vec3(0.95, 0.62, 0.06) * (0.75 + 0.5 * h.r), vDu.w * step(0.60, dq) * ss(0.25, 0.7, t)); }   // pollen grains caught in the fur
  if (ins < 1.0) { float nl = dot(N, uSun), wr = max((nl + 0.45) / 1.45, 0.0), bk = pow(max(-dot(V, uSun), 0.0), 3.0); vec3 L = uSunC * (wr * wr * 0.95 * open + (0.10 + 1.7 * bk) * t * (0.35 + 0.65 * edge) * ss(-0.6, 0.3, nl)) + mix(uGndC, uSkyC, 0.5 + 0.5 * N.y) * vec3(1.0, 0.86, 0.68) * ao * 0.92; col = c * L * 0.70 * vec3(1.0, 0.86, 0.66); }
  if (ins > 0.0) { vec3 e1 = entrance(vP, N, 0.45, E), e2 = fillL(vP, N, 0.40, F); float b1 = pow(max(-dot(V, E), 0.0), 2.0); vec3 gl = vec3(1.35, 1.0, 0.62) * through(vP); vec3 L = ambIn(vP, N) * ao + (e1 + e2) * mix(ao, 1.0, 0.45) + (vec3(1.0, 0.86, 0.64) * b1 * 1.3 + gl * 0.75) * t * edge; L += uSunC * 0.8 * (vP.z > -9.5 ? slotSun(vP) : 0.0) * max((dot(N, uSun) + 0.4) / 1.4, 0.0) * open; col = mix(col, c * L * 1.45, ins); }
  gl_FragColor = vec4(fogMix(col, vP, ins), min(al, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const WING_VS = POSE + /* glsl */`
attribute vec4 aP, aN, aB; attribute vec2 aU;
void main(){ part(aB.x * 255.0); vec3 w = world(bee(aP.xyz * uQ)); vP = w; vN = worldD(beeD(aN.xyz)); vU = aU; vK = vec4(iA.z, iA.w, iC.x, iC.w); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
const WING_FS = LIT + /* glsl */`
uniform sampler2D tW;
void main(){
  vec4 w = texture2D(tW, vU); vec3 Vv = vP - cameraPosition; float dist = length(Vv); vec3 V = -Vv / dist, N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float nv = dot(N, V), f = 1.0 - nv, ins = isIn(vP); vec3 c = w.rgb * w.rgb, col = vec3(0.0), E, F, R = reflect(-V, N);
  float ripple = sin(vU.x * 60.0 + vU.y * 23.0) * 0.5 + sin(vU.y * 90.0 - vU.x * 17.0) * 0.5; vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.02, 0.34, 0.66) + f * 1.5 + vU.x * 1.7 + vU.y * 2.1 + ripple * 0.05)); film = mix(vec3(0.62), film, 0.34);
  float fr = 0.075 + 0.55 * pow(f, 4.0), mem = 1.0 - ss(0.35, 0.8, w.a), keep = 1.0 - ss(6.0, 20.0, dist), gone = (1.0 - ss(10.0, 13.6, dist)) * (vK.w > 0.0 ? vK.w : 1.0 + vK.w); if (vK.z > 0.45) { float q = vK.y * 40.0, bite = 0.5 + 0.28 * sin(vU.y * 61.0 + q) + 0.22 * sin(vU.y * 137.0 + q * 2.3); if (vU.x > 0.995 - 0.16 * (vK.z - 0.3) * bite) discard; } vec3 sh;
  if (ins < 1.0) { float nl = abs(dot(N, uSun)), bk = max(-dot(V, uSun), 0.0); col = c * (uSunC * (nl * 0.5 + bk * 0.6) + uSkyC * 0.55) * vec3(0.74, 0.64, 0.50); sh = skyC(R) * fr * film * 0.6 + uSunC * spec(N, V, uSun, 0.12) * film * 0.05; }
  if (ins > 0.0) { vec3 e1 = entrance(vP, N, 0.5, E), e2 = fillL(vP, N, 0.5, F); vec3 ci = c * (ambIn(vP, N) + e1 + e2 + vec3(1.35, 1.0, 0.62) * through(vP) * 0.5) * 1.5, si = envIn(R, vP) * fr * film * 1.5 + (length(e2) * uFill * spec(N, V, F, 0.09) + length(e1) * spec(N, V, E, 0.09)) * film * 0.055; col = mix(col, ci, ins); sh = mix(sh, si, ins); }
  float a = clamp(w.a + 0.16 * mem * (1.0 - ins) + f * f * 0.20 * mem, 0.0, 0.96), s = max(sh.r, max(sh.g, sh.b)) * (0.35 + 0.65 * keep); sh *= 0.35 + 0.65 * keep;
  float A = clamp(a + min(s, 0.6) * mem, 0.0, 0.97); vec3 o = (col * a + sh) / A; gl_FragColor = vec4(fogMix(o, vP, ins), A * gone); ${END} }`;

// beating wings: a soft, steady, see-through fan with no strobe. x = 0..1 along the wing, y = -1..1 through the stroke
const FAN_VS = /* glsl */`precision highp float; attribute vec4 iM0, iM1, iM2, iA; varying vec2 q; varying float vA; varying vec3 vP, vN; varying vec2 vU; varying vec4 vK;   // iA: half stroke, length, strength, -
void main(){ q = position.xy; vA = iA.z; float th = q.y * iA.x, r = q.x * iA.y; vec4 p = vec4(cos(th) * r, 0.0, 0.0, 1.0); p.y = sin(th) * r; p.z = (0.10 + 0.05 * q.y) * q.x * (1.0 - q.x) * iA.y; vec3 w = vec3(dot(iM0, p), dot(iM1, p), dot(iM2, p)); vP = w; vN = vec3(iM0.z, iM1.z, iM2.z); vU = q; vK = vec4(0.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
const FAN_FS = LIT + /* glsl */`varying vec2 q; varying float vA;
void main(){ float ay = abs(q.y), dens = 0.22 + 0.36 * ss(0.30, 0.78, ay); dens *= 1.0 - ss(0.72, 1.0, ay); float ch = ss(0.02, 0.16, q.x) * (1.0 - ss(0.74 + 0.12 * (1.0 - ay), 1.0, q.x)) * (0.55 + 0.45 * ss(0.1, 0.7, q.x)); float st = 0.86 + 0.14 * sin(q.x * 30.0 + sin(q.y * 3.0) * 1.5);
  float ins = isIn(vP), al = dens * ch * st * vA * mix(0.92, 0.62, ins); if (al < 0.004) discard; vec3 c = mix((uSkyC * 0.34 + uSunC * 0.10) * vec3(1.0, 0.90, 0.74), ambIn(vP, vec3(0.0, 1.0, 0.0)) * 0.9 + uFill * 0.16, ins); c *= vec3(1.0, 0.95, 0.85); gl_FragColor = vec4(fogMix(c, vP, ins), al); ${END} }`;

const SHADE_VS = /* glsl */`precision highp float; attribute vec4 iM0, iM1, iM2, iA; varying vec2 q; varying float o; void main(){ q = position.xy; o = iA.x; vec4 p = vec4(position.x, 0.0, position.y, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(dot(iM0, p), dot(iM1, p), dot(iM2, p), 1.0); }`;
const SHADE_FS = /* glsl */`precision highp float; varying vec2 q; varying float o; void main(){ float r = dot(q, q), a = o * pow(max(0.0, 1.0 - r), 1.7); if (a < 0.004) discard; gl_FragColor = vec4(0.050, 0.022, 0.006, a); }`;

export function makeMats(U, tex, parts, q) {
  const base = { ...U, uParts: { value: parts }, uQ: { value: q } }, t = { tC: { value: tex.color }, tN: { value: tex.normal }, tH: { value: tex.hair }, tP: { value: tex.pile }, tW: { value: tex.wing } }, mk = (name, vs, fs, o = {}, d = {}) => new THREE.ShaderMaterial({ name: 'bee-' + name, vertexShader: vs, fragmentShader: fs, uniforms: { ...base, ...t }, defines: d, ...o });
  return {
    body: mk('body', BODY_VS, BODY_FS), far: mk('far', BODY_VS, BODY_FS, {}, { FAR: 1 }), load: mk('load', BODY_VS, BODY_FS, {}, { LOAD: 1 }),
    hair: mk('hair', HAIR_VS, HAIR_FS, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })   // the picture itself stays solid: only the coverage is soft, so the page never shines through the fur
,
    wing: mk('wing', WING_VS, WING_FS, { side: THREE.DoubleSide, transparent: true, depthWrite: false }), wingFar: mk('wingfar', WING_VS, WING_FS, { side: THREE.DoubleSide, transparent: true, depthWrite: false }, { FAR: 1 }),
    fan: mk('fan', FAN_VS, FAN_FS, { side: THREE.DoubleSide, transparent: true, depthWrite: false }), shade: mk('shade', SHADE_VS, SHADE_FS, { side: THREE.DoubleSide, transparent: true, depthWrite: false })
  };
}

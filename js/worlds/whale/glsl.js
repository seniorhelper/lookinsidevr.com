// Shaders of the blue whale ride. The open water model is the one of the reef ride, tuned for the deep blue.
import * as THREE from 'three';
export const OUT = /* glsl */`
  gl_FragColor = vec4(max(col, 0.0), A);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
// ---- the sea: colour lost with depth and distance, moving caustics, and a soft veil that hides the moment of crossing the surface
export const WATER = /* glsl */`
uniform float uTime, uCauK, uLift; uniform sampler2D uCauTex; uniform vec3 uSunW, uKd, uKv, uScatH, uScatU, uScatD; uniform vec4 uVeil; uniform vec2 uCut;
vec3 waterScatter(vec3 d, float eyeDepth){
  float y = d.y; vec3 c = y > 0.0 ? mix(uScatH, uScatU, pow(y, 1.35)) : mix(uScatH, uScatD, pow(-y, 0.62));
  float s = max(dot(d, uSunW), 0.0), s2 = s*s; c += uScatU*(0.30*s2*s2 + 0.35*pow(s, 24.0))*smoothstep(-0.25, 0.6, y);
  vec2 h = normalize(d.xz + 1e-5); c *= 1.0 + 0.22*dot(h, normalize(uSunW.xz))*(1.0 - abs(y));
  return c*exp(-uKd*vec3(1.0, 2.3, 1.5)*max(eyeDepth, 0.0));
}
float waterCaustics(vec3 wp, vec3 n){
  float dep = max(uLift - wp.y, 0.0); vec2 p = wp.xz + uSunW.xz/uSunW.y*dep; float b = min(dep*0.07, 2.2); vec2 dr = vec2(uTime*0.021, uTime*0.013);
  float a = texture2D(uCauTex, p*0.115 + dr, b).r, c = texture2D(uCauTex, mat2(0.819,0.574,-0.574,0.819)*p*0.083 - dr*1.2 + 0.37, b).r;
  return 1.0 + uCauK*exp(-dep*0.035)*smoothstep(0.05, 0.75, dot(n, uSunW))*(min(a, c)*3.6 - 0.62);
}
vec3 veil(vec3 col, float dist){ return mix(col, uVeil.rgb, uVeil.a*(1.0 - exp(-dist*3.0))); }
vec3 applyWater(vec3 col, vec3 wp, vec3 n){
  vec3 v = wp - cameraPosition; float dist = length(v); v /= max(dist, 1e-3); float dep = max(uLift - wp.y, 0.0);
  vec3 T = exp(-uKv*dist)*(1.0 - smoothstep(uCut.x, uCut.y, dist));
  return veil(col*exp(-uKd*dep)*waterCaustics(wp, n)*T + waterScatter(v, max(uLift - cameraPosition.y, 0.0))*(1.0 - T), dist);
}`;
export const RAYS = /* glsl */`
float rn(float x){ float i = floor(x), f = x - i; f = f*f*(3.0 - 2.0*f); return mix(fract(sin(i*91.7)*4375.5), fract(sin((i + 1.0)*91.7)*4375.5), f); }
float sunRays(vec3 d){ vec3 a = normalize(cross(uSunW, vec3(0.0, 0.0, 1.0))), b = cross(uSunW, a); float g = atan(dot(d, a), dot(d, b)), c = dot(d, uSunW), s = abs(fract(g*0.1591549) - 0.5)*28.0;
  float n = rn(s*2.0 + uTime*0.05)*0.6 + rn(s*4.7 - uTime*0.07 + 31.0)*0.4; return smoothstep(0.35, 0.95, n)*smoothstep(-0.1, 0.75, c)*(1.0 - smoothstep(0.88, 0.99, c)); }
vec3 farSea(vec3 d){ float dep = max(uLift - cameraPosition.y, 0.0); return waterScatter(d, dep) + uScatU*sunRays(d)*0.20*exp(-dep*0.03); }`;
// ---- the air: painted sky with a low golden sun
export const AIR = /* glsl */`
uniform sampler2D uSky; uniform vec3 uSunA; uniform float uSkyK;
vec3 skyCol(vec3 d, float lod){ float y = clamp(d.y, 0.002, 1.0); vec2 uv = vec2(atan(d.z, d.x)*0.15915494 + 0.5, asin(y)*0.63661977); vec3 c = textureLod(uSky, uv, lod).rgb; return c*(0.84 + 0.45*c*c); }
vec3 airHaze(vec3 col, vec3 v, float dist){ float k = 1.0 - exp(-dist*0.0024); return mix(col, skyCol(normalize(vec3(v.x, 0.03, v.z)), 5.0), k); }`;
export const WAVE = /* glsl */`
vec3 swell(vec2 p, float t){ // height and slope of the long waves
  vec3 r = vec3(0.0);
  #define W(dx, dz, k, a, s) { float q = dot(p, vec2(dx, dz))*k + t*s; r += vec3(a*sin(q), a*k*cos(q)*vec2(dx, dz)); }
  W(0.86, 0.51, 0.11, 0.42, 0.62) W(0.40, 0.92, 0.19, 0.20, 0.83) W(-0.62, 0.78, 0.31, 0.10, 1.05) W(0.98, -0.20, 0.52, 0.055, 1.35) W(0.30, -0.95, 0.83, 0.03, 1.7)
  return r; }`;
export function sharedUniforms(uTime, tx) {
  return { uTime, uCauTex: { value: tx.cau }, uSunW: { value: new THREE.Vector3(0.40, 0.82, 0.41).normalize() }, uKd: { value: new THREE.Vector3(0.040, 0.0120, 0.0085) }, uKv: { value: new THREE.Vector3(0.078, 0.034, 0.027) },
    uScatH: { value: new THREE.Vector3(0.013, 0.125, 0.255) }, uScatU: { value: new THREE.Vector3(0.090, 0.46, 0.64) }, uScatD: { value: new THREE.Vector3(0.002, 0.022, 0.075) }, uCauK: { value: .8 }, uLift: { value: 0 }, uCut: { value: new THREE.Vector2(42, 64) }, uVeil: { value: new THREE.Vector4(0.5, 0.7, 0.72, 0) },
    uSky: { value: tx.sky }, uSunA: { value: new THREE.Vector3(0.5865, 0.2250, 0.7782).normalize() }, uSkyK: { value: 1 }, uNz: { value: tx.noise }, uWn: { value: tx.wn } };
}
// ---- living tissue: wet, soft, lit by a few glows; shape and light access are sculpted into the mesh (aL = open, thin, ridge, tint)
export const TISSUE_VS = /* glsl */`
attribute vec4 aL; uniform float uTime, uPulse; uniform vec4 uBreath; varying vec3 vP, vQ, vN; varying vec4 vL;
#ifdef TWO
attribute vec3 aOpen, aON; uniform float uOpen;
#endif
#ifdef SWELL
uniform float uSwell, uBow; uniform vec3 uSwC;
#endif
#ifdef CHEEK
uniform vec2 uJaw; uniform float uBow; attribute float aT;
#endif
void main(){ vec3 p = position; vN = normal; vL = aL;
#ifdef TWO
  p = mix(p, aOpen, smoothstep(0.0, 1.0, uOpen)); vN = mix(normal, aON, smoothstep(0.0, 1.0, uOpen));
#endif
#ifdef SWELL
  p.z *= 1.0 + uBow*smoothstep(72.0, 50.0, p.x - uSwC.x); p.y -= uSwell*3.2*smoothstep(-1.5, -9.0, p.y - uSwC.y)*smoothstep(0.0, 22.0, p.x - uSwC.x)*smoothstep(74.0, 56.0, p.x - uSwC.x); p.z *= 1.0 + 0.20*uSwell*smoothstep(-0.5, -7.0, p.y - uSwC.y)*smoothstep(0.0, 22.0, p.x - uSwC.x)*smoothstep(70.0, 50.0, p.x - uSwC.x);
#endif
#ifdef CHEEK
  { p.z *= 1.0 + uBow*aT*smoothstep(12.0, -10.0, position.x); float a = mix(uJaw.x, uJaw.y, aT), ca = cos(a), sa = sin(a); p.xy = mat2(ca, sa, -sa, ca)*p.xy; vN.xy = mat2(ca, sa, -sa, ca)*vN.xy; p.z += sign(p.z)*sin(aT*3.1416)*(abs(uJaw.x) + uJaw.y)*0.8*smoothstep(0.0, 14.0, -position.x); }
#endif
  vec3 q = p; float w = sin(p.x*0.16 + p.z*0.11 + uTime*uBreath.y) + 0.5*sin(p.y*0.21 - p.x*0.07 + uTime*uBreath.y*0.7 + 2.0);
  p += normal*(uBreath.x*w - uPulse);
  vec4 wp = modelMatrix*vec4(p, 1.0); vP = wp.xyz; vQ = q; vN = mat3(modelMatrix)*vN; gl_Position = projectionMatrix*viewMatrix*wp; }`;
const TISSUE_SRC = /* glsl */`
#ifndef TINT
#define TINT vL.w
#endif
uniform sampler2D tT; uniform float uTime, uSc, uBump, uWet, uThin; uniform vec3 uHol, uRid, uTin, uVes, uA, uB, uC, uGlow, uHaze; uniform float uHazeD;
#ifdef PLEAT
uniform vec3 uSwC;
#endif
uniform vec4 uL0, uL1, uL2; uniform vec3 uC0, uC1, uC2; uniform vec4 uVeil; uniform float uVesK;
varying vec3 vP, vQ, vN; varying vec4 vL;
#ifdef DAY
uniform vec4 uDay; uniform float uDayX; uniform vec2 uSea; uniform sampler2D uNz;
WATERHERE
#endif
vec3 dn(vec2 uv, out float v){ vec3 t = texture2D(tT, uv).rgb; v = t.b; return vec3(t.rg*2.0 - 1.0, 0.0); }
void main(){
  vec3 N0 = normalize(vN), N = N0, V = cameraPosition - vP; float dist = length(V); V /= dist;
#ifdef TWO
  if (dot(N, V) < 0.0) { N = -N; N0 = N; }
#endif
  vec3 w = pow(abs(N0), vec3(4.0)); w /= w.x + w.y + w.z; float a, b, c, d, e, f; vec3 q = vQ*uSc, q2 = vQ.yzx*uSc*3.7;
  vec3 nx = dn(q.yz, a), ny = dn(q.xz, b), nz = dn(q.yx, c); vec3 mx = dn(q2.xy, d), my = dn(q2.zy, e), mz = dn(q2.xz, f);
  
#ifdef DAY
  float far = 1.0/(1.0 + dist*0.02 + dist*dist*0.006);
#else
  float far = 1.0/(1.0 + dist*0.03);
#endif
  vec3 g = vec3(0.0, nx.x, nx.y)*w.x + vec3(ny.x, 0.0, ny.y)*w.y + vec3(nz.y, nz.x, 0.0)*w.z; vec3 g2 = vec3(0.0, mx.x, mx.y)*w.x + vec3(my.y, 0.0, my.x)*w.y + vec3(mz.y, mz.x, 0.0)*w.z;
  N = normalize(N0 + (g*far + g2*0.85*far*far)*uBump);
  vec3 d3 = w.x > w.y && w.x > w.z ? texture2D(tT, q.yz*12.0).rgb : (w.y > w.z ? texture2D(tT, q.xz*12.0).rgb : texture2D(tT, q.yx*12.0).rgb); float mk = smoothstep(16.0, 3.0, dist), mic = mix(0.8, 0.35 + 1.1*d3.g, mk); { vec2 e = (d3.rg*2.0 - 1.0)*0.55*mk*uBump; N = normalize(N + (w.x > w.y && w.x > w.z ? vec3(0.0, e) : (w.y > w.z ? vec3(e.x, 0.0, e.y) : vec3(e.y, e.x, 0.0)))); }
  float ves = (a*w.x + b*w.y + c*w.z), fine = (d*w.x + e*w.y + f*w.z);
  float ao = vL.x, thin = vL.y, rid = vL.z;
  float mott = 0.5 + 0.5*sin(vQ.x*0.31 + 1.7*sin(vQ.y*0.27 + vQ.z*0.19)) * sin(vQ.z*0.23 + 1.3*sin(vQ.x*0.17));
  vec3 alb = mix(uHol, uRid, clamp(rid*0.85 + 0.15*mott, 0.0, 1.0)); alb = mix(alb, uTin, TINT); alb *= (0.80 + 0.36*mott)*(1.0 + (d3.r + d3.g - 1.0)*0.55*mk);
#ifdef SKIN
  float sk = SKIN;
#else
  float sk = 0.0;
#endif
  vec3 skA = vec3(0.0); vec3 skC = vec3(0.0);
  alb = mix(alb, uVes, clamp(smoothstep(0.10, 0.55, ves)*uVesK*(0.45 + 0.75*mott) + fine*uVesK*0.45*far, 0.0, 0.85)*(1.0 - sk));
#ifdef GUM
  { float gw = abs(vQ.z)/17.0; alb *= 1.0 - 0.72*smoothstep(0.50, 0.70, gw)*smoothstep(150.0, 138.0, vQ.x); }
#endif
  // light that reaches a hollow has been through tissue: it turns redder instead of black
  vec3 occ = pow(vec3(ao), vec3(1.15, 1.85, 1.65)); vec3 amb = N.y > 0.0 ? mix(uB, uA, N.y) : mix(uB, uC, -N.y); vec3 lit = amb*occ; vec3 sp = vec3(0.0); float nv = max(dot(N, V), 0.0);
  float so = smoothstep(0.12, 0.65, ao);
  #define LGT(L, C) { vec3 l = L.xyz - vP; float r2 = dot(l, l); l *= inversesqrt(r2); float at = 1.0/(1.0 + r2/(L.w*L.w)); float nl = dot(N, l), wr = max((nl + 0.40)/1.40, 0.0); lit += C*at*(wr*wr*mix(vec3(1.0, 0.72, 0.66), vec3(1.0), wr))*mix(occ, vec3(1.0), 0.25); lit += C*at*thin*uThin*uGlow*pow(max(dot(-V, l)*0.5 + 0.5, 0.0), 2.0); vec3 h = normalize(l + V); float nh = max(dot(N, h), 0.0); sp += C*at*so*step(0.0, nl + 0.2)*(0.055*pow(nh, 14.0) + 0.42*pow(nh, 80.0)*mic); }
  LGT(uL0, uC0) LGT(uL1, uC1) LGT(uL2, uC2)
#ifdef DAY
  { float k = uDay.w*exp(-max(vP.x - uDayX, 0.0)*0.035); vec3 l = normalize(vec3(-0.85, 0.42, 0.18)); float wr = max((dot(N, l) + 0.5)/1.5, 0.0); lit += uDay.rgb*k*(0.25 + wr*wr*1.6)*occ; sp += uDay.rgb*k*so*0.5*pow(max(dot(N, normalize(l + V)), 0.0), 40.0); }
#endif
  float fr = pow(1.0 - nv, 4.0); vec3 R = reflect(-V, N); vec3 env = (R.y > 0.0 ? mix(uB, uA, R.y) : mix(uB, uC, -R.y))*1.6;
  
#ifdef DAY
  sp *= exp(-dist*0.06);
#endif
  vec3 col = alb*lit + uGlow*thin*uThin*0.16*amb + (sp*uWet + env*so*(0.030 + 0.30*fr)*uWet) + mix(uRid, vec3(1.0), 0.3)*amb*so*pow(1.0 - nv, 2.0)*0.20;
  float hz = 1.0 - exp(-max(dist - 2.0, 0.0)*uHazeD); vec3 hc = uHaze;
#ifdef SKIN
  if (sk > 0.001) { // slate skin of the whale outside, lit by the sea like the whale of stop 2
    vec3 sn = texture2D(uNz, vQ.xy*0.021 + vQ.z*0.006).rgb, sm = texture2D(uNz, vQ.xz*0.052 + vQ.y*0.013).rgb; float mt = smoothstep(0.42, 0.75, sn.r*0.55 + sm.g*0.45)*0.75 + smoothstep(0.55, 0.8, sm.r)*0.25; skA = mix(vec3(0.030, 0.055, 0.076), vec3(0.165, 0.225, 0.255), mt);
    vec3 sN = N0;
#ifdef PLEAT
    { float th = atan(vQ.y - uSwC.y + 3.0, abs(vQ.z) + 0.001), ph = th*30.0, gr = smoothstep(0.35, 1.0, cos(ph)), pm = smoothstep(-1.6, -3.2, vQ.y - uSwC.y); sN = normalize(sN + vec3(0.0, cos(th), -sin(th)*sign(vQ.z))*sin(ph)*0.55*pm); skA = mix(skA, vec3(0.20, 0.26, 0.285), 0.45*pm)*(1.0 - 0.55*gr*pm); }
#endif
    float sup = sN.y*0.5 + 0.5; skC = skA*(mix(vec3(0.045, 0.10, 0.16), vec3(0.62, 0.86, 0.95), sup*sup)*1.15 + vec3(3.0, 2.85, 2.5)*max(dot(sN, uSunW), 0.0)*waterCaustics(vP, sN)) + vec3(0.10, 0.20, 0.25)*pow(1.0 - max(dot(V, sN), 0.0), 3.0)*(0.35 + sup)*0.6; skC += vec3(0.8, 0.9, 0.95)*pow(max(dot(sN, normalize(uSunW + V)), 0.0), 30.0)*0.10;
  }
#endif
#ifdef DAY
  { vec3 ws = farSea(-V); float dpt = smoothstep(16.0, 66.0, vQ.x - 90.0); col += alb*vec3(1.05, 0.98, 0.92)*uSea.x*occ*(0.30 + 0.45*nv + 0.55*max(N.y, 0.0))*(1.0 - 0.8*dpt); col = mix(col, vec3(0.045, 0.018, 0.022), dpt*uSea.x*0.85); hc = mix(uHaze, mix(ws, vec3(0.012, 0.030, 0.045), dpt*0.85), uSea.x); hz = max(hz*(1.0 - 0.45*uSea.x), uSea.y); hc = mix(hc, ws, uSea.y); }
#endif
#ifdef SKIN
  col = mix(col, skC, sk);
#endif
  col = mix(col, hc, hz); col = mix(col, uVeil.rgb, uVeil.a*(1.0 - exp(-dist*0.55))); float A = 1.0; ${OUT} }`;
export const TISSUE_FS = TISSUE_SRC.replace('WATERHERE', (WATER + RAYS).replace('uniform float uTime, uCauK, uLift;', 'uniform float uCauK, uLift;').replace(', uScatD; uniform vec4 uVeil;', ', uScatD;'));

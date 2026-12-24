// The blue whale seen from outside: one sculpted body, moved by a slow wave that runs down to the flukes.
import * as THREE from 'three';
import { WATER, RAYS, AIR, OUT } from './glsl.js';
const VS = /* glsl */`
attribute float aK; uniform float uTime, uPh, uAmp, uArch, uBend; varying vec3 vP, vN, vT, vO; varying vec2 vUv; varying float vK, vS;
float wv(float x){ float s = clamp((9.0 - x)/23.0, 0.0, 1.3); return uAmp*(1.25*s*s*sin(uPh - s*2.3) + 0.10*sin(uPh + 1.1)); }
void main(){ vec3 p = position, n = normal; vK = aK; vUv = uv; vO = position; vS = position.z < 0.0 ? -1.0 : 1.0;
  float e = 0.25, y0 = wv(p.x), sl = (wv(p.x + e) - wv(p.x - e))/(2.0*e); if (aK > 1.5 && aK < 2.5) sl += uAmp*0.16*cos(uPh - 2.9)*smoothstep(-12.6, -14.2, p.x);                 // the flukes lag and flex
  if (aK > 0.5 && aK < 1.5) { float o = max(abs(p.z) - 1.4, 0.0); float f = 0.09*sin(uPh*0.5 + 0.6); p.y += o*f*1.4; p.x -= o*0.10*sin(uPh*0.5); }
  float ax = p.x; sl += -2.0*uArch*(ax - 2.0); y0 += -uArch*(ax - 2.0)*(ax - 2.0); float sz = 2.0*uBend*ax; p.z += uBend*ax*ax;
  p.x -= sl*(p.y)*0.9; p.y += y0; n = normalize(vec3(n.x - sl*n.y - sz*n.z, n.y + sl*n.x, n.z + sz*n.x)); vec3 t = normalize(vec3(-1.0, -sl, -sz));
  vec4 w = modelMatrix*vec4(p, 1.0); vP = w.xyz; vN = mat3(modelMatrix)*n; vT = mat3(modelMatrix)*t; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FS = air => /* glsl */`
#define PIX
${air ? AIR + 'uniform vec4 uVeil; uniform float uTime;' : WATER + RAYS}
uniform sampler2D tC, tN; uniform float uFade; varying vec3 vP, vN, vT, vO; varying vec2 vUv; varying float vK, vS;
void main(){ vec3 N = normalize(vN), v = vP - cameraPosition; float dist = length(v); v /= dist; float A = 1.0, wet = 1.0; vec3 al;
  if (vK > 2.5 && vK < 3.5) { // the eye: dark brown iris, soft wide pupil, wet
    vec2 q = vUv*2.0 - 1.0; float r = length(q); float pu = smoothstep(0.30, 0.24, length(q*vec2(0.72, 1.35))); al = mix(vec3(0.075, 0.038, 0.018), vec3(0.15, 0.082, 0.040), smoothstep(0.2, 0.5, r)*(0.6 + 0.4*sin(atan(q.y, q.x)*23.0))); al = mix(al, vec3(0.004), pu); al = mix(al, vec3(0.045, 0.030, 0.024), smoothstep(0.58, 0.74, r)); wet = 1.6; al *= 0.8; al *= 0.5 + 0.5*smoothstep(0.95, 0.6, r);
  } else { al = texture2D(tC, vUv).rgb; al = pow(al, vec3(1.45))*vec3(0.98, 1.05, 1.12); vec3 m = texture2D(tN, vUv).xyz*2.0 - 1.0; vec3 T = normalize(vT - N*dot(N, vT)), B = cross(T, N)*vS; if (vK > 3.5) al *= 0.95; if (vK > 0.5 && vK < 2.5) al *= 0.55; if (vK < 0.5) { al *= 1.0 - 0.38*smoothstep(0.42, 0.10, length(vO.xy - vec2(8.45, 0.13))); N = normalize(N + (T*m.x - B*m.y)*mix(0.75, 1.9, smoothstep(0.25, 1.0, length(vO.xy - vec2(8.45, 0.15))))*(1.0/(1.0 + dist*0.012))); }
    al *= 0.90 + 0.22*(texture2D(tC, vUv*vec2(7.3, 5.1)).g*2.0); al *= mix(1.0, 0.62, smoothstep(-0.2, -1.9, vO.y)*smoothstep(2.4, 1.2, abs(vO.x - 5.6))*step(vK, 0.5)*0.6); }
${air ? /* glsl */`
  float nl = max(dot(N, uSunA), 0.0); vec3 sk = skyCol(normalize(vec3(N.x, abs(N.y)*0.8 + 0.2, N.z)), 6.0); vec3 R = reflect(v, N); float fr = 0.03 + 0.75*pow(1.0 - max(dot(-v, N), 0.0), 4.0); vec3 rf = R.y > 0.0 ? skyCol(R, 3.6) : vec3(0.10, 0.15, 0.19); rf = mix(rf, vec3(dot(rf, vec3(0.333))), 0.5);
  vec3 col = al*vec3(0.92, 0.96, 1.0)*(mix(sk, vec3(dot(sk, vec3(0.333))), 0.55)*0.70*(0.45 + 0.55*clamp(N.y + 0.4, 0.0, 1.0)) + vec3(2.1, 1.72, 1.36)*nl) + rf*fr*wet*0.36; vec3 h = normalize(uSunA - v); float nh = max(dot(N, h), 0.0); col += vec3(1.0, 0.85, 0.68)*(pow(nh, 60.0)*0.6 + pow(nh, 12.0)*0.06)*step(0.0, dot(vN, uSunA) + 0.1)*wet; col = airHaze(col, v, dist); col = mix(col, uVeil.rgb, max(uVeil.a, uFade));`
  : /* glsl */`
  float up = N.y*0.5 + 0.5; vec3 amb = mix(vec3(0.060, 0.125, 0.185), vec3(0.62, 0.86, 0.95), mix(up, up*up, 0.6)); float nl = max(dot(N, uSunW), 0.0); al *= mix(1.0, 0.72, smoothstep(0.3, -0.7, vN.y)); float rim = pow(1.0 - max(dot(-v, N), 0.0), 3.0);
  vec3 col = al*(amb*1.05 + vec3(2.9, 2.75, 2.45)*nl) + vec3(0.10, 0.20, 0.25)*rim*(0.35 + up)*0.7; vec3 h = normalize(uSunW - v); col += vec3(0.8, 0.9, 0.95)*pow(max(dot(N, h), 0.0), 28.0)*0.10*wet; if (vK > 2.5 && vK < 3.5) col = col*0.75 + vec3(0.85, 0.95, 1.0)*smoothstep(0.986, 0.996, dot(N, normalize(vec3(0.12, 0.62, 0.0) - v*0.78)));
  vec3 W1 = applyWater(col, vP, normalize(mix(vN, N, 0.5))); vec3 far = mix(waterScatter(v, max(uLift - cameraPosition.y, 0.0)) + uScatU*sunRays(v)*0.20*exp(-max(uLift - cameraPosition.y, 0.0)*0.03), uVeil.rgb, uVeil.a); float hzz = smoothstep(uCut.x*0.6, uCut.y, dist); col = mix(mix(W1, far, hzz), far, uFade);`}
  ${OUT} }`;
export function whaleKit(W, tC, tN) {
  const make = (geo, air, name) => { const U = { ...W, tC: { value: tC }, tN: { value: tN }, uPh: { value: 0 }, uAmp: { value: 1 }, uArch: { value: 0 }, uBend: { value: 0 }, uFade: { value: 0 } }; const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS(air), fog: false }); const o = new THREE.Mesh(geo, m); o.name = name; o.frustumCulled = false; o.userData.U = U; return o; };
  return { make };
}

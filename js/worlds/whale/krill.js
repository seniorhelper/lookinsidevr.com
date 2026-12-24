// Krill: a few sculpted ones near the rider, a cloud of simpler ones, and far glints. All of them grow as the rider shrinks.
import * as THREE from 'three';
import { WATER, OUT } from './glsl.js';
const VS = inside => /* glsl */`
attribute vec2 aK; attribute vec4 iA, iB; uniform float uTime, uGrow, uShow; varying vec3 vP, vN, vO; varying vec2 vK; varying float vR;
void main(){ vec3 p = position, n = normal; float ph = iB.z; vK = aK; vO = position; vR = iB.w;
  if (aK.x > 3.5 && aK.x < 4.5) { float b = sin(uTime*7.0 + ph + floor(aK.y)*0.9); p.x += b*0.030*fract(aK.y)*1.0; }                       // paddles beat in a wave
  if (aK.x > 1.5 && aK.x < 2.5) p.y += 0.05*sin(uTime*1.3 + ph + p.x*5.0)*max(p.x - 0.4, 0.0);
  float cu = 0.05*sin(uTime*1.1 + ph); p.y += cu*min(p.x, 0.0)*min(p.x, 0.0)*3.0; p.z += 0.03*sin(uTime*2.1 + ph + p.x*4.0)*(0.4 - p.x);
  float s = iA.w*uGrow*smoothstep(iB.w*0.7, iB.w*0.7 + 0.3, uShow); p *= s; float cy = cos(iB.x + 0.25*sin(uTime*0.23 + ph)), sy = sin(iB.x + 0.25*sin(uTime*0.23 + ph)), cp = cos(iB.y), sp = sin(iB.y); p = vec3(cp*p.x - sp*p.y, sp*p.x + cp*p.y, p.z); n = vec3(cp*n.x - sp*n.y, sp*n.x + cp*n.y, n.z); p = vec3(cy*p.x + sy*p.z, p.y, -sy*p.x + cy*p.z); n = vec3(cy*n.x + sy*n.z, n.y, -sy*n.x + cy*n.z);
  vec3 c = iA.xyz + vec3(cy, 0.0, -sy)*(0.7*sin(uTime*0.31 + ph*1.7)) + 0.35*vec3(sin(uTime*0.43 + ph), sin(uTime*0.57 + ph*2.0), cos(uTime*0.37 + ph)); vec3 d = c - cameraPosition; float l = length(d), mn = 1.15 + s*0.75; c += d/max(l, 0.01)*max(mn - l, 0.0);
  vP = c + p; vN = n; float ok = step(0.001, s); gl_Position = ok > 0.5 ? projectionMatrix*viewMatrix*vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const FS = inside => /* glsl */`
${inside ? 'uniform float uTime; uniform vec4 uVeil; uniform vec3 uHaze; uniform float uHazeD;' : WATER}
varying vec3 vP, vN, vO; varying vec2 vK; varying float vR;
void main(){ float A = 1.0; vec3 N = normalize(vN), v = vP - cameraPosition; float dist = length(v); v /= dist; if (dot(N, v) > 0.0) N = -N; float k = vK.x, nv = max(dot(-v, N), 0.0);
  // a glassy shell with red-orange freckles and the darker meal inside
  float dots = smoothstep(0.55, 0.95, sin(vO.x*95.0 + sin(vO.y*70.0)*2.0)*sin(vO.y*88.0 + vO.z*61.0 + sin(vO.x*40.0))); float seg = smoothstep(0.75, 1.0, cos(vO.x*58.0)*0.5 + 0.5)*step(vO.x, 0.05); vec3 shell = mix(vec3(0.93, 0.36, 0.22), vec3(0.78, 0.10, 0.04), clamp(dots*0.8 + seg*0.45 + 0.25*vR, 0.0, 1.0)); float gut = smoothstep(0.05, 0.0, abs(vO.y - 0.085))*smoothstep(-0.05, 0.15, vO.x)*smoothstep(0.34, 0.2, vO.x);
  shell = mix(shell, vec3(0.45, 0.16, 0.05), gut*0.7*step(k, 0.5)); if (k > 0.5 && k < 1.5) shell = vec3(0.012); if (k > 1.5) shell = mix(vec3(0.95, 0.40, 0.25), vec3(1.0, 0.70, 0.55), 0.35);
  float open = k < 0.5 ? 0.30 + 0.45*nv*nv : (k < 1.5 ? 0.0 : 0.38);                                                                                   // how much of the background shines through
${inside ? /* glsl */`
  vec3 bg = uHaze*1.1; vec3 L = normalize(vec3(0.2, 0.9, 0.3)); vec3 col = shell*(vec3(0.20, 0.10, 0.08) + vec3(0.95, 0.60, 0.38)*(0.15 + 0.85*max(dot(N, L), 0.0))); col = mix(col, bg + shell*0.5, open*0.6); if (k < 0.5 || k > 1.5) col += vec3(1.0, 0.26, 0.05)*(0.75 + 0.18*sin(uTime*0.8 + vR*30.0))*(0.10 + 0.90*nv*nv)*(1.0 - 0.6*dots)*0.62; col += vec3(1.0, 0.9, 0.8)*pow(max(dot(reflect(v, N), L), 0.0), 24.0)*0.55; col = mix(col, uHaze, 1.0 - exp(-max(dist - 2.0, 0.0)*uHazeD)); col = mix(col, uVeil.rgb, uVeil.a);`
  : /* glsl */`
  vec3 bg = waterScatter(v, max(uLift - cameraPosition.y, 0.0))/max(exp(-uKd*max(uLift - vP.y, 0.0)), vec3(0.3)); float up = N.y*0.5 + 0.5; float th = pow(max(dot(v, uSunW), 0.0), 2.0); vec3 col = shell*(mix(vec3(0.16, 0.26, 0.33), vec3(0.75, 0.95, 1.0), up) + vec3(1.9, 1.75, 1.5)*(max(dot(N, uSunW), 0.0)*0.8 + th*0.7 + 0.12)); col = mix(col, bg*0.9 + shell*0.30, open*0.85); col += vec3(0.85, 1.0, 1.05)*(pow(max(dot(reflect(v, N), uSunW), 0.0), 30.0)*0.8 + pow(1.0 - nv, 4.0)*0.12); col *= vec3(1.75, 0.95, 0.80); col = applyWater(col, vP, vec3(0.0, 0.6, 0.0));`}
  ${OUT} }`;
export function krillCloud(W, g0, list, name, inside, extra = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of ['position', 'normal', 'aK']) g.setAttribute(k, g0.attributes[k]); const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4); list.forEach((l, i) => { a.set(l.slice(0, 4), i * 4); b.set(l.slice(4, 8), i * 4); }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = list.length;
  const U = { ...W, uGrow: { value: 1 }, uShow: { value: 1 }, ...extra }; const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS(inside), fragmentShader: FS(inside), side: THREE.DoubleSide, fog: false })); o.name = name; o.frustumCulled = false; o.userData.U = U; return o;
}
// far glints of the swarm
export function krillGlints(W, n, box) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n); let q = 23; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const c = r(); a[i * 3] = box[0] + (box[1] - box[0]) * r(); a[i * 3 + 1] = box[2] + (box[3] - box[2]) * (r() * .5 + r() * .5); a[i * 3 + 2] = box[4] + (box[5] - box[4]) * r(); b[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aR', new THREE.BufferAttribute(b, 1)); const U = { ...W, uGrow: { value: 1 }, uShow: { value: 1 }, uScale: { value: 700 } };
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, vertexShader: `uniform float uTime, uGrow, uShow, uScale; attribute float aR; varying float vA, vG, vR; varying vec3 vP; void main(){ vR = aR; vec3 p = position + 0.8*vec3(sin(uTime*0.3 + aR*50.0), sin(uTime*0.4 + aR*70.0), cos(uTime*0.35 + aR*60.0)); vP = p; vec4 mv = viewMatrix*vec4(p, 1.0); float d = length(mv.xyz), px = uGrow*0.42*(0.6 + aR)*uScale/max(d, 0.1); vA = smoothstep(7.0, 12.0, d)*min(px*px/3.0, 1.0)*uShow; vG = 0.5 + 0.5*sin(uTime*0.35 + aR*90.0); gl_PointSize = clamp(px, 2.2, 15.0); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: WATER + `varying float vA, vG, vR; varying vec3 vP; void main(){ vec2 q = gl_PointCoord*2.0 - 1.0; { float a = vR*40.0 + vG*0.35; q = mat2(cos(a), sin(a), -sin(a), cos(a))*q; } q.y = (q.y + 0.35*q.x*q.x - 0.10)*(3.4 - 1.2*q.x); float A = smoothstep(1.0, 0.35, dot(q, q))*vA*0.9; if (A < 0.02) discard; vec3 col = applyWater(mix(vec3(3.6, 0.36, 0.12), vec3(3.4, 1.0, 0.62), vG*vG*vG*0.7), vP, vec3(0.0, 0.6, 0.0)); ${OUT} }` }));
  o.name = 'far krill'; o.frustumCulled = false; o.renderOrder = 5; o.userData.U = U; return o;
}

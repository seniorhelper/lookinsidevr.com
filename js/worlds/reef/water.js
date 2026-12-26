// The big water pieces: the endless blue (dome), the surface seen from below, light shafts, marine snow and bubbles.
import * as THREE from 'three';
import { GLSL_WATER, GLSL_SURGE } from './water-glsl.js';

const OUT = `gl_FragColor = vec4(max(col, 0.0), A);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5)/200.0;`;   // dither: no banding in the blue
const HEAD = GLSL_SURGE + GLSL_WATER;

// soft rays of light fanning out from the sun, drawn into the water colour itself (no overdraw)
const RAYS = /* glsl */`
float rn(float x){ float i = floor(x), f = x - i; f = f*f*(3.0 - 2.0*f); return mix(fract(sin(i*91.7)*4375.5), fract(sin((i + 1.0)*91.7)*4375.5), f); }
float sunRays(vec3 d){
  vec3 a = normalize(cross(uSun, vec3(0.0, 0.0, 1.0))), b = cross(uSun, a); float g = atan(dot(d, a), dot(d, b)), c = dot(d, uSun);
  float s = abs(fract(g*0.1591549) - 0.5)*2.0*14.0;
  float n = rn(s*2.0 + uTime*0.05)*0.6 + rn(s*4.7 - uTime*0.07 + 31.0)*0.4;
  return smoothstep(0.35, 0.95, n)*smoothstep(-0.1, 0.75, c)*(1.0 - smoothstep(0.88, 0.99, c));
}`;

export function waterDome(W) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...W, uRay: { value: 0.085 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: HEAD + RAYS + `uniform float uRay; varying vec3 vD; void main(){ vec3 d = normalize(vD); float A = 1.0; float dep = max(-cameraPosition.y, 0.0);
      vec3 col = waterScatter(d, dep); col += uScatU*sunRays(d)*uRay*exp(-dep*0.05)*smoothstep(0.32, 0.65, d.y); ${OUT} }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), m); o.frustumCulled = false; o.renderOrder = 2; return o;
}

export function seaSurface(W, nrm) {
  // rings that get wider with distance, centred on the rider
  const R = [0]; for (let r = 0.8; r < 190; r *= 1.22) R.push(r); const S = 48, P = [], I = [];
  for (const r of R) for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S, c = a + S, d = b + S; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ uniforms: { ...W, uN: { value: nrm }, uRay: { value: 0.085 }, uBounce: { value: new THREE.Vector3(0.07, 0.25, 0.27) } }, side: THREE.DoubleSide, fog: false,
    vertexShader: `uniform float uTime; varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position, 1.0);
      w.y += 0.10*sin(w.x*0.31 + w.z*0.12 + uTime*0.8) + 0.07*sin(w.z*0.43 - w.x*0.21 + uTime*1.05) + 0.03*sin(w.x*1.1 + uTime*1.5); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: HEAD + RAYS + `uniform sampler2D uN; uniform vec3 uBounce; uniform float uRay; varying vec3 vP;
      void main(){ vec3 v = vP - cameraPosition; float dist = length(v); v /= dist; float A = 1.0; float dep = max(-cameraPosition.y, 0.0);
        vec2 p = vP.xz;
        vec2 g = (texture2D(uN, p*0.031 + uTime*vec2(0.010, 0.005)).xy - 0.5)*0.20;                          // the swell: metres long
        g += (texture2D(uN, mat2(0.8,0.6,-0.6,0.8)*p*0.105 - uTime*vec2(0.024, -0.014)).xy - 0.5)*0.24;          // wind waves
        g += (texture2D(uN, mat2(0.28,0.96,-0.96,0.28)*p*0.43 + uTime*vec2(0.050, 0.060)).xy - 0.5)*0.30/(1.0 + dist*0.16);   // ripples, gone far away so nothing sparkles
        vec3 n = -normalize(vec3(-g.x*1.15, 1.0, -g.y*1.15));                                                    // facing down, at the diver
        float c = max(dot(-v, n), 0.0); float k = 1.0 - 1.777*(1.0 - c*c);                                          // Snell: k < 0 = total internal reflection
        float ct = sqrt(max(k, 0.0)); float wd = 0.09 + 0.014*dist, F = 1.0 - 0.97*smoothstep(-wd, 0.40 + wd, k);   // the edge of the bright window: ragged with waves near, soft far away
        vec3 T = normalize(1.333*v + (1.333*c - ct)*n);                                           // the ray in the air
        float up = clamp(T.y, 0.0, 1.0);
        vec3 sky = mix(vec3(0.09, 0.36, 0.48), vec3(0.17, 0.50, 0.63), pow(up, 0.7))*(0.92 + 2.0*(g.x*uSun.x + g.y*uSun.z));
        vec3 sa = normalize(vec3(uSun.x*1.333, sqrt(max(1.0 - 1.777*(1.0 - uSun.y*uSun.y), 0.05)), uSun.z*1.333)); float sd = max(dot(T, sa), 0.0);
        sky += vec3(1.0, 0.95, 0.84)*(min(pow(sd, 180.0)*7.0, 5.0) + pow(sd, 22.0)*0.75);
        // waves are lenses: a moving web of brighter lines on the underside of the surface
        float web = min(texture2D(uCauTex, p*0.085 + uTime*vec2(0.007, 0.004)).r, texture2D(uCauTex, mat2(0.75,0.66,-0.66,0.75)*p*0.063 - uTime*vec2(0.005, 0.008)).r)/(1.0 + dist*0.05); sky += vec3(0.55, 0.85, 0.85)*web*1.6;
        vec3 r = reflect(v, n); r.y = min(r.y, -0.02); r = normalize(r);
        vec3 refl = waterScatter(r, 0.0)*1.15 + uBounce*exp(-dep*0.16)*pow(-r.y, 0.7);                           // the underside mirrors the water and the bright sand
        float gl = pow(max(dot(normalize(vec3(r.x, -r.y, r.z)), uSun), 0.0), 9.0); refl += uScatU*gl*0.55; refl *= 0.86 + 0.9*clamp(g.x*uSun.x*2.0 + g.y*uSun.z*2.0 + 0.16, 0.0, 0.5);   // slopes that lean to the sun are brighter
        refl += uScatU*web*0.45; vec3 col = mix(sky*vec3(0.92, 1.0, 1.0), refl, F);
        vec3 Tr = exp(-uKv*vec3(0.75)*dist)*(1.0 - smoothstep(uMelt.x, uMelt.y, dist));      // melts like the reef does, so a far rock and the far surface end in the same blue
         col = col*Tr + (waterScatter(v, dep) + uScatU*sunRays(v)*uRay*exp(-dep*0.05)*smoothstep(0.32, 0.65, v.y))*(1.0 - Tr);
        ${OUT} }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; return o;
}

// a few broad beams that stand in the world, so they slide past as you swim: soft edges, very faint, never near the eye
export function lightShafts(W, n = 5) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  const s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const q = Math.sin(i * 78.2 + 3) * 4375.5, w = Math.sin(i * 12.9 + 7) * 4375.5; s.set([q - Math.floor(q), w - Math.floor(w), (i * 0.618) % 1, 0.6 + 0.8 * ((i * 0.37) % 1)], i * 4); }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const U = { ...W, uC: { value: new THREE.Vector3() }, uAmt: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `uniform float uTime; uniform vec3 uC, uSun; attribute vec4 aS; varying vec2 vU; varying float vA;
      void main(){ vec2 b = (fract(aS.xy - uC.xz/28.0 + 0.5) - 0.5)*28.0; vec3 top = vec3(uC.x + b.x, 0.0, uC.z + b.y); vec3 dir = -uSun/uSun.y; float len = 15.0;
        vec3 p = top + dir*(1.0 - position.y)*len; vec3 v = p - cameraPosition; vec3 side = normalize(cross(dir, v)); p += side*position.x*2.3*aS.w;
        float d = length((top + dir*max(-uC.y, 1.0) - uC).xz); vA = smoothstep(5.0, 10.0, d)*(1.0 - smoothstep(12.0, 18.0, d))*(0.65 + 0.35*sin(uTime*0.23 + aS.z*40.0));
        vU = vec2(position.x, position.y); gl_Position = d > 5.0 && d < 18.0 ? projectionMatrix*viewMatrix*vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }   // never drawn near the rider`,
    fragmentShader: `uniform float uTime, uAmt; uniform sampler2D uCauTex; uniform vec3 uScatU; varying vec2 vU; varying float vA;
      void main(){ float e = 1.0 - vU.x*vU.x; float s = texture2D(uCauTex, vec2(vU.x*0.13 + vU.y*0.02, uTime*0.004), 5.0).r; float a = e*e*e*smoothstep(0.0, 0.7, vU.y)*smoothstep(1.0, 0.8, vU.y)*vA*uAmt*(0.3 + 2.2*s);
        gl_FragColor = vec4(uScatU*a*0.020, 1.0);
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; o.userData.U = U; return o;
}

// marine snow: a box of specks that wraps around the rider and drifts with the shared current
export function marineSnow(W, n, box, size, near) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { a[i * 3] = r(); a[i * 3 + 1] = r(); a[i * 3 + 2] = r(); b[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aR', new THREE.BufferAttribute(b, 1));
  const U = { ...W, uC: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uBox: { value: box }, uSize: { value: size }, uNear: { value: near }, uScale: { value: 700 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false,
    vertexShader: GLSL_SURGE + `uniform vec3 uC, uDrift; uniform float uBox, uSize, uNear, uScale; attribute float aR; varying float vA; varying vec3 vP;
      void main(){ vec3 q = position + (uDrift + vec3(0.0, -uTime*0.012*(0.5 + aR), 0.0))/uBox; vec3 p = (fract(q - uC/uBox) - 0.5)*uBox + uC; p += waterSurge(p, aR)*0.5;
        vec4 mv = viewMatrix*vec4(p, 1.0); float d = length(mv.xyz); float s = uSize*(0.45 + aR*aR*1.3); float px = s*uScale/max(d, 0.1);
        vA = smoothstep(uNear, uNear*1.8, d)*(1.0 - smoothstep(uBox*0.34, uBox*0.5, d))*min(px*px/2.6, 1.0)*(p.y < -0.15 ? 1.0 : 0.0); vP = p; gl_PointSize = clamp(px, 1.6, 9.0); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: HEAD + `varying float vA; varying vec3 vP; void main(){ vec2 q = gl_PointCoord*2.0 - 1.0; float A = max(1.0 - dot(q, q), 0.0); A *= A*vA*0.55; if (A < 0.01) discard;
      vec3 col = applyWater(vec3(0.62, 0.66, 0.60), vP, vec3(0.0, 1.0, 0.0)); ${OUT} }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; o.userData.U = U; o.userData.max = n; return o;
}

// bubbles: camera-facing discs shaded as spheres of air. The rim is a mirror (total internal reflection), the middle is
// almost clear, big ones flatten and wobble while they rise. exhale(): a breath beside the rider. seep: a natural stream.
export function bubbles(W, max, seepPos) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  const pr = new Float32Array(max * 4), ex = new Float32Array(max * 2); const aP = new THREE.InstancedBufferAttribute(pr, 4).setUsage(THREE.DynamicDrawUsage), aE = new THREE.InstancedBufferAttribute(ex, 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP); g.setAttribute('aE', aE); g.instanceCount = max;
  const m = new THREE.ShaderMaterial({ uniforms: { ...W }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float uTime; attribute vec4 aP; attribute vec2 aE; varying vec2 vU; varying vec3 vP; varying float vF, vW;
      void main(){ vec4 mv = viewMatrix*vec4(aP.xyz, 1.0); float big = smoothstep(0.006, 0.022, aP.w); float wob = sin(uTime*7.0 + aE.x*40.0)*0.10*big;
        vec2 q = position.xy*aP.w; q *= vec2(1.0 + 0.30*big + wob, 1.0 - 0.28*big - wob); float d = length(mv.xyz); vF = aE.y*smoothstep(0.55, 0.75, d); vW = big;
        mv.xy += q; vU = position.xy; vP = aP.xyz; gl_Position = aP.w > 0.0 ? projectionMatrix*mv : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: HEAD + `varying vec2 vU; varying vec3 vP; varying float vF, vW;
      void main(){ float r2 = dot(vU, vU); if (r2 > 1.0) discard; float z = sqrt(1.0 - r2); vec3 nv = vec3(vU, z); vec3 n = normalize((vec4(nv, 0.0)*viewMatrix).xyz);
        vec3 v = normalize(vP - cameraPosition); float r = sqrt(r2); float dep = max(-vP.y, 0.0);
        vec3 rf = reflect(v, n); float tir = smoothstep(0.60, 0.86, r);                                          // beyond 49 degrees the bubble wall is a mirror
        vec3 e = waterScatter(rf, dep)*1.25; e += vec3(0.80, 0.98, 1.0)*smoothstep(0.52, 0.80, rf.y)*1.1;        // it mirrors the bright window overhead
        float sp = pow(max(dot(rf, uSun), 0.0), 60.0)*1.6; float inn = pow(max(dot(normalize(vec3(n.x, -n.y, n.z)), uSun), 0.0), 14.0)*(1.0 - r2)*0.55;
        vec3 col = mix(waterScatter(normalize(v - n*0.7), dep)*1.1, e, tir) + vec3(1.0, 0.98, 0.92)*(sp + inn);
        float A = clamp(0.10 + 0.80*tir + sp + inn*0.8, 0.0, 0.95)*smoothstep(1.0, 0.93, r)*vF;
        ${OUT} }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 7;
  const B = []; for (let i = 0; i < max; i++) B.push({ on: 0, x: 0, y: 0, z: 0, r: 0, r0: 0, s: Math.random(), a: 0, vx: 0, vz: 0, t: 0, seep: 0 });
  let head = 0, seepT = 0; const nx = () => { for (let k = 0; k < max; k++) { head = (head + 1) % max; if (!B[head].on) return B[head]; } return null; };
  const spawn = (x, y, z, r, vx, vz, seep) => { const b = nx(); if (!b) return; b.on = 1; b.x = x; b.y = y; b.z = z; b.r0 = r; b.r = r; b.a = 0; b.vx = vx; b.vz = vz; b.t = 0; b.seep = seep; };
  let ex0 = 0, exT = 0, exN = 0; const E = new THREE.Vector3(), EV = new THREE.Vector3();
  if (seepPos) for (let i = 0; i < 26; i++) { spawn(seepPos.x, seepPos.y + i * 0.42, seepPos.z, 0.003 + Math.random() * 0.005, 0, 0, 1); }
  return { obj: o,
    exhale() { exT = 1.5; exN = 0; }, setMouth(p, v) { E.copy(p); EV.copy(v); },
    update(dt, t, sx, sz, eye) {
      if (exT > 0) { exT -= dt; ex0 += dt * (16 + 14 * Math.sin((1.5 - exT) * 2.1)); while (ex0 > 1 && exN < 30) { ex0 -= 1; exN++; const c = Math.random(), r = c < 0.22 ? 0.012 + Math.random() * 0.012 : 0.0025 + Math.random() * 0.006;
        spawn(E.x + (Math.random() - 0.5) * 0.05, E.y + (Math.random() - 0.5) * 0.04, E.z + (Math.random() - 0.5) * 0.05, r, EV.x + (Math.random() - 0.5) * 0.10, EV.z + (Math.random() - 0.5) * 0.10, 0); } }
      if (seepPos && Math.abs(seepPos.x - eye.x) + Math.abs(seepPos.z - eye.z) < 45) { seepT -= dt; if (seepT < 0) { seepT = 0.10 + Math.random() * 0.5; spawn(seepPos.x + (Math.random() - 0.5) * 0.08, seepPos.y, seepPos.z + (Math.random() - 0.5) * 0.08, 0.0025 + Math.random() ** 2 * 0.007, 0, 0, 1); } }
      let k = 0;
      for (let i = 0; i < max; i++) { const b = B[i]; if (!b.on) { pr[i * 4 + 3] = 0; continue; } k++;
        b.t += dt; const vy = 0.17 + Math.min(0.22, b.r * 9), w = Math.min(1, b.r * 70), f = 5 + 40 * (0.02 - Math.min(0.02, b.r)) * 5; const dr = Math.exp(-1.6 * dt); b.vx *= dr; b.vz *= dr;
        b.x += (b.vx + sx * 0.16 + Math.cos(t * f + b.s * 50) * 0.07 * w) * dt; b.z += (b.vz + sz * 0.16 + Math.sin(t * f * 0.9 + b.s * 90) * 0.07 * w) * dt; b.y += vy * dt;
        b.r = b.r0 * (1 + Math.min(0.5, b.t * 0.035)); b.a = Math.min(1, b.t * 5);
        // never closer than 0.7 m to the eyes: they slide around the rider
        const dx = b.x - eye.x, dy = b.y - eye.y, dz = b.z - eye.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < 0.5625) { const d = Math.sqrt(d2) + 1e-4, p = 0.75 / d; b.x = eye.x + dx * p; b.y = eye.y + dy * p; b.z = eye.z + dz * p; }
        const lim = b.y > -0.12 || b.t > 26 || (!b.seep && d2 > 400); if (lim) b.on = 0; const fade = Math.min(1, Math.max(0, (-0.12 - b.y) * 3));
        pr[i * 4] = b.x; pr[i * 4 + 1] = b.y; pr[i * 4 + 2] = b.z; pr[i * 4 + 3] = b.on ? b.r : 0; ex[i * 2] = b.s; ex[i * 2 + 1] = b.a * fade; }
      aP.needsUpdate = true; aE.needsUpdate = true; return k; } };
}

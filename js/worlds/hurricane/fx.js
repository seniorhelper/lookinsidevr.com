// Effects that follow the rider (rain streaks, drifting motes) and the small "actors": sun shafts, seabirds,
// dropsondes on parachutes and weather buoys. Every animation is slow and smooth; nothing flashes or strobes.
import * as THREE from 'three';
import { glowTex, merge, tint, aoY } from './tex.js';
import { waveH } from './sky.js';

const FOGU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);

/* Rain: thin streaks in a box that travels with the rider (wrapping at the faded edge of the box, never in view).
   Each streak is a camera-facing ribbon stretched along its own velocity (slanted by the wind). Low alpha, random
   spacing, so it reads as rain and never as a pattern. uRain (0..1) fades it in and out along the ride. */
export function rain(n, U) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const P = new Float32Array(n * 4); let s = 99; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { P[i * 4] = R(); P[i * 4 + 1] = R(); P[i * 4 + 2] = R(); P[i * 4 + 3] = R(); }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, fog: true,
    uniforms: { ...FOGU(), uTime: U.uTime, uC: { value: new THREE.Vector3() }, uRain: U.uRain, uWind3: U.uWind3, uLit: U.uCLit, uShade: U.uCShade, uN: { value: n } },
    vertexShader: `attribute vec4 aP; uniform float uTime, uRain, uN; uniform vec3 uC, uWind3; varying float vA; varying vec2 vUv;
#include <common>
#include <fog_pars_vertex>
void main(){
  const float BOX = 32.0;
  vec3 vel = vec3(0.0, -9.0 - aP.w * 2.0, 0.0) + uWind3;
  vec3 b = aP.xyz * BOX + vel * uTime;
  vec3 p = uC + mod(b - uC + 0.5 * BOX, BOX) - 0.5 * BOX;
  vec3 ax = normalize(vel); vec3 toC = normalize(cameraPosition - p); vec3 sd = normalize(cross(ax, toC) + vec3(1e-5, 0.0, 0.0));
  float len = 1.1 + aP.w * 0.7;
  vec3 w = p + ax * position.y * len + sd * position.x * 0.011;
  vUv = uv;
  float d = length(p - uC) / (0.5 * BOX);
  float cd = length(cameraPosition - p);
  // nothing closer than about 3 m (no streak whipping past the eyes), faint and thin: rain, never a pattern
  vA = uRain * (1.0 - smoothstep(0.6, 1.0, d)) * smoothstep(2.5, 6.0, cd) * step(aP.w, uRain * 1.2) * 0.16;
  vec4 mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
  if (vA < 0.002) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uLit, uShade; varying float vA; varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main(){ float a = vA * (1.0 - abs(vUv.x - 0.5) * 2.0) * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
  if (a < 0.002) discard;
  gl_FragColor = vec4(mix(uShade, uLit, 0.45) * 1.25 + 0.05, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'rain';
  return { obj: mesh, mat: m, setCenter(v) { m.uniforms.uC.value.copy(v); } };
}

/* Drifting motes (warm sea vapour, cloud droplets carried up in an updraft): points in a box that follows the rider. */
export function motes(n, box, size, color, U, opts = {}) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), S = new Float32Array(n);
  let s = 1234 + n; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { P[i * 3] = R(); P[i * 3 + 1] = R(); P[i * 3 + 2] = R(); S[i] = 0.5 + R(); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...FOGU(), uTime: U.uTime, uC: { value: new THREE.Vector3() }, uBox: { value: box }, uSize: { value: size }, uScale: U.uPS, uCol: { value: new THREE.Color(color) },
      uAmt: { value: 0 }, uSun: U.uSunDir, uSunK: { value: opts.sunK ?? 0 }, uDrift: { value: new THREE.Vector3(...(opts.drift || [0.4, 0.15, 0.2])) }, uMap: { value: glowTex() }, uFloor: { value: opts.floor ?? -1e5 } },
    vertexShader: `attribute float aS; uniform float uTime, uBox, uSize, uScale, uAmt, uSunK, uFloor; uniform vec3 uC, uDrift, uSun; varying float vA;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec3 b = position * uBox + uDrift * uTime * (0.6 + 0.4 * aS) + vec3(sin(uTime * 0.21 + aS * 17.0), sin(uTime * 0.17 + aS * 11.0), cos(uTime * 0.19 + aS * 7.0)) * 1.2;
  vec3 p = uC + mod(b - uC + 0.5 * uBox, uBox) - 0.5 * uBox;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  float d = length(p - uC) / (0.5 * uBox);
  vA = (1.0 - smoothstep(0.7, 1.0, d)) * smoothstep(0.0, 3.0, -mvPosition.z) * step(aS, 0.5 + uAmt) * uAmt * step(uFloor, p.y);
  vec3 V = normalize(-mvPosition.xyz); vec3 L = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
  vA *= 1.0 + uSunK * pow(max(dot(-V, L), 0.0), 4.0) * 3.0;
  gl_PointSize = min(uSize * aS * uScale / max(-mvPosition.z, 0.5), 48.0);
  gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uCol; uniform sampler2D uMap; varying float vA;
#include <common>
#include <fog_pars_fragment>
void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; if (a < 0.003) discard; gl_FragColor = vec4(uCol * a, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.name = 'motes';
  return { obj: p, mat: m, setCenter(v) { m.uniforms.uC.value.copy(v); } };
}

/* Sun shafts: soft additive cones along the sun direction, brightest where they cross, drifting very slowly. */
export function shafts(list, dir, U, color = 0xfff0c8, k = 0.08) {
  if (!list.length) { const e = new THREE.Group(); e.name = 'shafts-none'; return { obj: e, mat: null }; }
  const geos = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
  for (const s of list) {
    const g = new THREE.CylinderGeometry(s.r1, s.r0, s.len, 18, 1, true); const a = new Float32Array(g.attributes.position.count);
    for (let i = 0; i < a.length; i++) a[i] = g.attributes.position.getY(i) / s.len + 0.5;
    g.setAttribute('aL', new THREE.BufferAttribute(a, 1)); g.deleteAttribute('uv'); g.applyQuaternion(q); g.translate(s.p.x, s.p.y, s.p.z); geos.push(g);
  }
  const g = mergeAttr(geos, ['position', 'normal', 'aL']);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
    uniforms: { ...FOGU(), uTime: U.uTime, uCol: { value: new THREE.Color(color) }, uK: { value: k }, uAmt: { value: 1 } },
    vertexShader: `attribute float aL; varying float vL; varying float vNV; varying vec3 vW;
#include <common>
#include <fog_pars_vertex>
void main(){ vL = aL; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; vec3 n = normalize(normalMatrix * normal);
  vNV = abs(dot(n, normalize(-mvPosition.xyz))); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uCol; uniform float uTime, uK, uAmt; varying float vL; varying float vNV; varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
void main(){ float edge = pow(vNV, 2.2); float ends = smoothstep(0.0, 0.25, vL) * (1.0 - smoothstep(0.55, 1.0, vL));
  float drift = 0.75 + 0.25 * sin(vW.x * 0.03 + vW.z * 0.025 + uTime * 0.18);
  float a = edge * ends * drift * uK * uAmt; gl_FragColor = vec4(uCol * a, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#ifdef USE_FOG
  float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor.rgb *= 1.0 - fogFactor;
#endif
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'shafts'; return { obj: mesh, mat: m };
}

export function mergeAttr(geos, names) {
  const out = new THREE.BufferGeometry(); let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; }
  for (const k of names) { const sz = geos[0].attributes[k].itemSize, a = new Float32Array(nv * sz); let o = 0; for (const g of geos) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, sz)); }
  const idx = new Uint32Array(ni); let o = 0, base = 0; for (const g of geos) { for (let i = 0; i < g.index.count; i++) idx[o++] = g.index.array[i] + base; base += g.attributes.position.count; }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere(); return out;
}

/* Seabirds: a flock gliding in slow circles (positions computed on the GPU from per-bird circle parameters, so no
   per-frame CPU work). Long narrow wings, a slow lazy flap now and then. birdPos() mirrors the shader on the CPU
   for the few birds that are "find" targets. */
function birdGeo() {
  const g = [];
  const body = new THREE.CapsuleGeometry(0.09, 0.5, 4, 8); body.rotateX(Math.PI / 2); g.push(tint(body, 0xf2f2ee));
  const head = new THREE.SphereGeometry(0.085, 8, 6); head.translate(0, 0.03, -0.33); g.push(tint(head, 0xf6f6f2));
  const beak = new THREE.ConeGeometry(0.03, 0.14, 5); beak.rotateX(-Math.PI / 2); beak.translate(0, 0.02, -0.47); g.push(tint(beak, 0xe0a030));
  const tail = new THREE.ConeGeometry(0.1, 0.26, 4); tail.rotateX(Math.PI / 2); tail.scale(1.4, 0.25, 1); tail.translate(0, 0, 0.38); g.push(tint(tail, 0xe8e8e4));
  for (const sgn of [-1, 1]) {   // each wing: inner (pale) and outer (dark tip) panel, gently cambered
    const w = new THREE.PlaneGeometry(1, 0.26, 6, 1); w.rotateX(-Math.PI / 2); w.translate(0.5, 0, 0);
    const p = w.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x * 1.05 * sgn); p.setY(i, Math.sin(x * Math.PI) * 0.04); p.setZ(i, p.getZ(i) * (1 - x * 0.55) + x * 0.06); }
    w.computeVertexNormals(); tint(w, 0xeeeeea);
    const c = w.attributes.color; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > 0.72) c.setXYZ(i, 0.12, 0.12, 0.14);
    g.push(w);
  }
  const m = merge(g); const p = m.attributes.position, wa = new Float32Array(p.count); for (let i = 0; i < p.count; i++) wa[i] = Math.max(0, Math.abs(p.getX(i)) - 0.1);
  m.setAttribute('aW', new THREE.BufferAttribute(wa, 1)); return m;
}
export function birds(list, U, scale = 1) {   // list: [{cx, cz, r, h, ph, sp}] in the parent group's frame
  const base = birdGeo(), g = new THREE.InstancedBufferGeometry(); g.index = base.index;
  for (const k of ['position', 'normal', 'color', 'aW']) g.setAttribute(k, base.attributes[k]);
  const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 4);
  list.forEach((b, i) => { A.set([b.cx, b.cz, b.r, b.h], i * 4); B.set([b.ph, b.sp, b.s ?? scale, b.fl ?? 0], i * 4); });
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = list.length;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(list[0].cx, list[0].h, list[0].cz), 1e4);
  const m = new THREE.ShaderMaterial({ fog: true, vertexColors: true,
    uniforms: { ...FOGU(), uTime: U.uTime, uSunDir: U.uSunDir, uLit: U.uSunC, uAmb: U.uCShade },
    vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute float aW; uniform float uTime; varying vec3 vN; varying vec3 vC;
#include <common>
#include <fog_pars_vertex>
void main(){
  float a = iB.x + uTime * iB.y;
  vec3 c = vec3(iA.x + cos(a) * iA.z, iA.w + sin(a * 0.37 + iB.x) * 2.0, iA.y + sin(a) * iA.z);
  vec3 fw = normalize(vec3(-sin(a), 0.0, cos(a)) * sign(iB.y));
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  float bank = 0.22 * sign(iB.y);
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) * cos(bank) + rt * sin(bank)); rt = cross(fw, up);
  // mostly gliding: a lazy flap burst every few seconds
  float burst = smoothstep(0.6, 1.0, sin(uTime * 0.35 + iB.x * 3.0));
  float flap = sin(uTime * 4.2 + iB.x * 7.0) * 0.32 * burst + 0.05;
  vec3 p = position; p.y += aW * aW * flap * 1.6;
  vec3 w = c + (rt * (-p.x) + up * p.y + fw * (-p.z)) * iB.z;
  vN = normalize(rt * (-normal.x) + up * normal.y + fw * (-normal.z)); vC = color;
  vec4 mvPosition = viewMatrix * modelMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uSunDir, uLit, uAmb; varying vec3 vN; varying vec3 vC;
#include <common>
#include <fog_pars_fragment>
void main(){ float d = abs(dot(normalize(vN), uSunDir)); vec3 c = vC * (uAmb * 0.9 + uLit * d * 0.55);
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'birds';
  return { obj: mesh, list };
}
export function birdPos(b, t, out) { const a = b.ph + t * b.sp; out.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(a * 0.37 + b.ph) * 2, b.cz + Math.sin(a) * b.r); return out; }

/* Dropsondes: a slim instrument tube hanging under a small square-cone parachute (orange and white). They drift down
   slowly, sway a little and turn; at the sea they shrink away and start again from the top while too small to see. */
function sondeGeo() {
  const g = [];
  const tube = new THREE.CylinderGeometry(0.035, 0.035, 0.42, 10); tube.translate(0, -0.95, 0); g.push(tint(tube, 0xf4f4f0));
  const nose = new THREE.ConeGeometry(0.035, 0.08, 10); nose.rotateX(Math.PI); nose.translate(0, -1.2, 0); g.push(tint(nose, 0xff7a2a));
  const band = new THREE.CylinderGeometry(0.037, 0.037, 0.06, 10); band.translate(0, -0.82, 0); g.push(tint(band, 0x2a7fd0));
  const canopy = new THREE.ConeGeometry(0.32, 0.24, 4, 1, true); canopy.translate(0, 0.12, 0); canopy.rotateY(Math.PI / 4);
  const p = canopy.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = Math.floor(((Math.atan2(p.getZ(i), p.getX(i)) + Math.PI) / (Math.PI / 2)) + 0.5) % 2; c.push(...(k ? [1, 0.45, 0.12] : [0.96, 0.96, 0.94])); }
  canopy.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); canopy.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2)); g.push(canopy);
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, l = new THREE.CylinderGeometry(0.004, 0.004, 0.8, 3); l.translate(0, -0.4, 0);
    l.rotateZ(Math.cos(a) * 0.36); l.rotateX(-Math.sin(a) * 0.36); l.translate(0, 0.02, 0); g.push(tint(l, 0xdddddd)); }
  return merge(g);
}
export function sondes(list, env, U, scale = 3) {   // list: [{x, z, top, bot, ph, sp}]
  const geo = sondeGeo();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, envMap: env, envMapIntensity: 0.7, side: THREE.DoubleSide, emissive: 0x331a08, emissiveIntensity: 0.4 });
  const I = new THREE.InstancedMesh(geo, mat, list.length); I.name = 'sondes'; I.frustumCulled = false; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const anchors = list.map(() => new THREE.Object3D());
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  function update(t) {
    for (let i = 0; i < list.length; i++) { const d = list[i], span = d.top - d.bot, per = span / d.sp + 8, c = ((t + d.ph) % per + per) % per;
      const fall = Math.min(1, c / (per - 8)), y = d.top - span * fall;
      let k = 1; if (c > per - 8) k = Math.max(0, 1 - (c - (per - 8)) / 3); if (c < 3) k = Math.min(k, c / 3);   // shrink away at the bottom, grow at the top
      p.set(d.x + Math.sin(t * 0.3 + i) * 1.5, y, d.z + Math.cos(t * 0.27 + i * 2) * 1.5);
      e.set(Math.sin(t * 0.6 + i) * 0.08, t * 0.25 + i, Math.cos(t * 0.5 + i) * 0.08); q.setFromEuler(e); s.setScalar(scale * k + 1e-4);
      m.compose(p, q, s); I.setMatrixAt(i, m); anchors[i].position.copy(p); anchors[i].visible = k > 0.5; }
    I.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { obj: I, anchors, update, mat };
}

/* A moored weather buoy: a yellow disc hull, a short mast with wind sensors, solar panels and a steady soft light.
   It rides the same swell as the sea shader. */
export function buoy(env, scale = 1) {
  const g = [];
  const hull = new THREE.CylinderGeometry(1.5, 1.35, 0.7, 28); hull.translate(0, 0.05, 0); g.push(aoY(tint(hull, 0xf2c21a), -0.3, 0.4, 0.4));
  const deck = new THREE.CylinderGeometry(1.3, 1.5, 0.12, 28); deck.translate(0, 0.46, 0); g.push(tint(deck, 0xe9e2c8));
  const fender = new THREE.TorusGeometry(1.52, 0.09, 6, 32); fender.rotateX(Math.PI / 2); fender.translate(0, 0.1, 0); g.push(tint(fender, 0x2a2a30));
  const box = new THREE.BoxGeometry(0.9, 0.5, 0.7); box.translate(0, 0.77, 0); g.push(tint(box, 0xf0eee6));
  const mast = new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8); mast.translate(0, 2.0, 0); g.push(tint(mast, 0xc8ccd2));
  const tri = [[0.55, 1.6], [-0.55, 1.6]]; tri.forEach(([x, y]) => { const leg = new THREE.CylinderGeometry(0.03, 0.03, 1.4, 5); leg.rotateZ(x > 0 ? -0.38 : 0.38); leg.translate(x * 0.5, y - 0.3, 0); g.push(tint(leg, 0xc8ccd2)); });
  for (const sgn of [-1, 1]) { const pan = new THREE.BoxGeometry(0.06, 0.7, 0.9); pan.rotateZ(sgn * 0.5); pan.translate(sgn * 0.62, 1.55, 0); g.push(tint(pan, 0x1c2a4a)); }
  const arm = new THREE.BoxGeometry(1.2, 0.05, 0.05); arm.translate(0, 3.2, 0); g.push(tint(arm, 0xc8ccd2));
  for (const sgn of [-1, 1]) { const cup = new THREE.CylinderGeometry(0.08, 0.08, 0.28, 8); cup.translate(sgn * 0.6, 3.36, 0); g.push(tint(cup, 0xf4f4f4));
    const vane = new THREE.BoxGeometry(0.03, 0.16, 0.34); vane.translate(sgn * 0.6, 3.6, 0.12); g.push(tint(vane, 0xf4f4f4)); }
  const lamp = new THREE.SphereGeometry(0.1, 10, 8); lamp.translate(0, 3.5, 0); g.push(tint(lamp, 0xfff2c0));
  const geo = merge(g); geo.scale(scale, scale, scale);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05, envMap: env, envMapIntensity: 0.9 });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'buoy';
  let x = 0, z = 0;
  return { obj: mesh, mat, place(px, pz) { x = px; z = pz; mesh.position.set(px, 0, pz); },
    update(t, amp, wx, wz) {   // wx, wz: the buoy's world position (waves live in world space)
      const h = waveH(wx, wz, t, amp), hx = waveH(wx + 1.5, wz, t, amp) - h, hz = waveH(wx, wz + 1.5, t, amp) - h;
      mesh.position.set(x, h, z); mesh.rotation.set(Math.atan2(hz, 1.5) * 0.8, 0, -Math.atan2(hx, 1.5) * 0.8); } };
}

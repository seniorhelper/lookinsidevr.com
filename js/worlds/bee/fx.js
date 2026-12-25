// Effects: pollen motes and dust drifting in the light, sun shafts, soft bokeh glows, slow honey drips, warm air
// rising over the brood, the daylight of the entrance slot, and the sunlight mask that keeps the inside of the box
// dark except where light really comes through the entrance.
import * as THREE from 'three';
import { HIVE } from './path.js';
import { glowTexture } from './tex.js';

// ---- sunlight mask (no shadow maps): inside the box, sunlight only reaches points whose ray toward the sun leaves
// through the entrance slot. Call from a material's onBeforeCompile.
export function maskSun(sh, sunDir) {
  sh.uniforms.uSunDirM = { value: sunDir };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSunWp;')
    .replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 sp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
    sp = instanceMatrix * sp;
#endif
    vSunWp = (modelMatrix * sp).xyz; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSunWp; uniform vec3 uSunDirM;
float bSunVis(vec3 p){
  float inBox = step(abs(p.x), ${(200 - HIVE.WT + 2).toFixed(1)}) * step(p.z, -0.5) * step(${(HIVE.ZB + 0.5).toFixed(1)}, p.z) * step(-1.0, p.y) * step(p.y, ${(HIVE.H2 + 2).toFixed(1)});
  float t = -p.z / max(uSunDirM.z, 0.05); vec3 q = p + uSunDirM * t;
  float through = (1.0 - smoothstep(${(HIVE.ENT_W - 3).toFixed(1)}, ${(HIVE.ENT_W + 3).toFixed(1)}, abs(q.x))) * smoothstep(-2.0, 2.0, q.y) * (1.0 - smoothstep(${(HIVE.ENT_H - 2).toFixed(1)}, ${(HIVE.ENT_H + 2).toFixed(1)}, q.y));
  return mix(1.0, through, inBox); }`)
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.split('getDirectionalLightInfo( directionalLight, directLight );').join('getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= bSunVis(vSunWp);'));
}

// Additive glows are written premultiplied (rgb already times alpha) and drawn with premultipliedAlpha: true, so
// what they add to the frame is exactly rgb. Fog must fade an additive glow out (never tint it toward the fog
// color, which would make far glows add fog-colored light), so they use this instead of <fog_fragment>.
export const ADD_FOG = `
#ifdef USE_FOG
#ifdef FOG_EXP2
  gl_FragColor.rgb *= exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
#else
  gl_FragColor.rgb *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
#endif
#endif`;

// ---- drifting motes: N points wrapped in a box that follows the rider (wrap happens at the faded edge, never in view)
export function motes(n, box, size, color, U, opts = {}) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), S = new Float32Array(n);
  let s = 1234 + n; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { P[i * 3] = R(); P[i * 3 + 1] = R(); P[i * 3 + 2] = R(); S[i] = 0.5 + R(); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uTime: U.uTime, uC: { value: new THREE.Vector3() }, uBox: { value: box }, uSize: { value: size }, uScale: U.uPointScale, uCol: { value: new THREE.Color(color) },
      uAmt: { value: 1 }, uSun: { value: opts.sun || new THREE.Vector3(0, 1, 0) }, uSunK: { value: opts.sunK ?? 0 }, uDrift: { value: new THREE.Vector3(...(opts.drift || [0.4, 0.15, 0.2])) }, uMap: { value: glowTexture() },
      uGain: { value: opts.gain ?? 1 }, uNear: { value: opts.near ?? 6 }, uMaxPx: { value: opts.maxPx ?? 48 } },
    vertexShader: `attribute float aS; uniform float uTime, uBox, uSize, uScale, uAmt, uSunK, uNear, uMaxPx; uniform vec3 uC, uDrift, uSun; varying float vA;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec3 b = position * uBox + uDrift * uTime * (0.6 + 0.4 * aS) + vec3(sin(uTime * 0.21 + aS * 17.0), sin(uTime * 0.17 + aS * 11.0), cos(uTime * 0.19 + aS * 7.0)) * 1.2;
  vec3 p = uC + mod(b - uC + 0.5 * uBox, uBox) - 0.5 * uBox;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  float d = length(p - uC) / (0.5 * uBox);
  // each mote eases in or out over its own short ramp as uAmt changes (never pops), and fades out close to the eye
  vA = (1.0 - smoothstep(0.7, 1.0, d)) * smoothstep(1.0, uNear, -mvPosition.z) * clamp((0.5 + uAmt - aS) * 6.0, 0.0, 1.0);
  // brighter when the camera looks toward the sun through them (forward scattering, capped)
  vec3 V = normalize(-mvPosition.xyz); vec3 L = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
  vA *= 1.0 + uSunK * pow(max(dot(-V, L), 0.0), 4.0) * 1.5;
  gl_PointSize = min(uSize * aS * uScale / max(-mvPosition.z, 0.5), uMaxPx);
  gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uCol; uniform float uGain; uniform sampler2D uMap; varying float vA;
#include <common>
#include <fog_pars_fragment>
void main(){ float a = min(texture2D(uMap, gl_PointCoord).a * vA, 1.5) * uGain; if (a < 0.003) discard; gl_FragColor = vec4(uCol * a, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
${ADD_FOG}
}` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.matrixAutoUpdate = false; p.name = 'motes';
  return { obj: p, mat: m, setCenter(v) { m.uniforms.uC.value.copy(v); } };
}

// ---- god rays: soft additive cones along the sun direction
export function shafts(list, dir, U, color = 0xfff0c8, opts = {}) {
  const geos = [];
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
  for (const s of list) {   // s: { p (center), len, r0, r1 }
    const g = new THREE.CylinderGeometry(s.r1, s.r0, s.len, 20, 1, true); const a = new Float32Array(g.attributes.position.count);
    for (let i = 0; i < a.length; i++) a[i] = g.attributes.position.getY(i) / s.len + 0.5;
    g.setAttribute('aL', new THREE.BufferAttribute(a, 1)); g.applyQuaternion(q); g.translate(s.p.x, s.p.y, s.p.z); geos.push(g);
  }
  const g = merge(geos);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, side: THREE.DoubleSide, fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uTime: U.uTime, uCol: { value: new THREE.Color(color) }, uK: { value: opts.k ?? 0.05 }, uEnds: { value: new THREE.Vector2(...(opts.ends || [0.25, 0.6])) } },
    vertexShader: `attribute float aL; varying float vL; varying float vNV; varying vec3 vW; varying float vDepth;
#include <common>
#include <fog_pars_vertex>
void main(){ vL = aL; vW = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal);
  vNV = abs(dot(n, normalize(-mvPosition.xyz))); vDepth = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uCol; uniform float uTime, uK; uniform vec2 uEnds; varying float vL; varying float vNV; varying vec3 vW; varying float vDepth;
#include <common>
#include <fog_pars_fragment>
void main(){ float vNear = smoothstep(6.0, 40.0, vDepth);   // per pixel, so a shaft the rider flies through never fills the view
  float edge = pow(vNV, 2.2); float ends = smoothstep(0.0, uEnds.x, vL) * (1.0 - smoothstep(uEnds.y, 1.0, vL));
  float drift = 0.75 + 0.25 * sin(vW.x * 0.05 + vW.z * 0.04 + uTime * 0.25);   // about 0.04 Hz
  float a = edge * ends * drift * uK * vNear; gl_FragColor = vec4(uCol * a, a);   // vNear: a shaft wall never fills the view up close
#include <tonemapping_fragment>
#include <colorspace_fragment>
${ADD_FOG}
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'shafts'; mesh.matrixAutoUpdate = false; return mesh;
}

// ---- soft glow sprites (bokeh): additive Points with their own size, color and slow breathing
export function glows(items, U, opts = {}) {
  const n = items.length, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n), PH = new Float32Array(n);
  items.forEach((it, i) => { P.set([it.p.x, it.p.y, it.p.z], i * 3); const c = new THREE.Color(it.c); C.set([c.r, c.g, c.b], i * 3); S[i] = it.s; PH[i] = i * 1.7; });
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setAttribute('aPh', new THREE.BufferAttribute(PH, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: opts.depthTest ?? true, blending: THREE.AdditiveBlending, premultipliedAlpha: true, fog: opts.fog ?? true, vertexColors: true,
    uniforms: { ...THREE.UniformsLib.fog, uTime: U.uTime, uScale: U.uPointScale, uK: { value: opts.k ?? 0.5 }, uMap: { value: glowTexture() } },
    vertexShader: `attribute float aS; attribute float aPh; uniform float uTime, uScale; varying vec3 vC; varying float vB;
#include <common>
#include <fog_pars_vertex>
void main(){ vC = color; vB = 0.8 + 0.2 * sin(uTime * 0.6 + aPh); vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vB *= smoothstep(4.0, 24.0, -mvPosition.z);   // fade out close to the eye
  gl_PointSize = min(aS * uScale / max(-mvPosition.z, 1.0), 160.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D uMap; uniform float uK; varying vec3 vC; varying float vB;
#include <common>
#include <fog_pars_fragment>
void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; float soft = 1.0 - smoothstep(0.0, 1.0, r); soft *= soft;   // soft round glow
  float a = soft * uK * vB; if (a < 0.003) discard; gl_FragColor = vec4(vC * a, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
${ADD_FOG}
}` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.matrixAutoUpdate = false; p.name = 'glows'; return p;
}

// ---- slow honey drips hanging from cell rims: each grows, lets go, sinks slowly and fades; restarts from nothing
export function drips(spots, env, U) {
  const geo = new THREE.SphereGeometry(1, 12, 10); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = y < 0 ? 1 : 1 - y * 0.65; p.setXYZ(i, p.getX(i) * k, y < 0 ? y : y * 2.4, p.getZ(i) * k); } geo.computeVertexNormals(); geo.translate(0, -1, 0); }
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xc8780c, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.4, emissive: 0x8a3e00, emissiveIntensity: 0.6, sheen: 0 });
  const I = new THREE.InstancedMesh(geo, mat, spots.length); I.frustumCulled = false; I.name = 'drips'; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const st = spots.map((sp, i) => ({ p: sp.clone(), ph: i * 3.7 }));
  function update(t) {
    for (let i = 0; i < st.length; i++) { const d = st[i], c = ((t + d.ph) % 16) / 16;      // 16-second cycle
      let sy, fall = 0, sc;
      if (c < 0.7) { const k = c / 0.7; sc = 0.15 + 0.85 * Math.sqrt(k); sy = sc * (0.8 + k * 1.4); }
      else { const k = (c - 0.7) / 0.3; sc = 1 - k * 0.95; sy = 2.2 - k * 1.6; fall = k * k * 14; }
      p.copy(d.p); p.y -= fall; s.set(0.55 * sc, 0.55 * sy, 0.55 * sc); m.compose(p, q, s); I.setMatrixAt(i, m);
    }
    I.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { obj: I, update };
}

// ---- daylight in the entrance slot, seen from inside: a glowing panel that ignores the dark hive fog
export function entranceGlow() {
  const H = HIVE, g = new THREE.PlaneGeometry(H.ENT_W * 2, H.ENT_H, 1, 1);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uK; varying vec2 vUv; varying float vD;
#include <common>
void main(){ vec2 q = vec2((vUv.x - 0.5) * 2.0, vUv.y * 1.08);
  float r = pow(q.x * q.x * q.x * q.x + q.y * q.y, 0.5);
  float e = (1.0 - smoothstep(0.35, 1.0, r)) * smoothstep(0.0, 0.18, vUv.y) * smoothstep(3.0, 22.0, vD) * (1.0 - smoothstep(75.0, 135.0, vD));   // far away it melts into the warm air
  vec3 c = mix(vec3(1.0, 0.86, 0.55), vec3(1.0, 0.95, 0.8), 1.0 - r) * 1.7; gl_FragColor = vec4(c, e * uK);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.position.set(0, H.ENT_H / 2, -1.0); mesh.rotation.y = Math.PI; mesh.name = 'entrance-day'; return { obj: mesh, mat: m };
}

export function merge(geos) {
  const out = new THREE.BufferGeometry(); const names = Object.keys(geos[0].attributes); let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  for (const k of names) { const sz = geos[0].attributes[k].itemSize, a = new Float32Array(nv * sz); let o = 0; for (const g of geos) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, sz)); }
  const idx = new Uint32Array(ni); let o = 0, base = 0; for (const g of geos) { const n = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) idx[o++] = g.index.array[i] + base; else for (let i = 0; i < n; i++) idx[o++] = base + i; base += n; }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere(); return out;
}

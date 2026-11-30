// Volcano world: materials. PBR rock with baked lava light, procedural lava, effect shaders.
import * as THREE from 'three';

export const U = { time: { value: 0 }, lightMul: { value: 1 } };   // shared uniforms (updated by world update)

/* ---------- rock: MeshStandardMaterial + baked lava light (aLight), crust/wet/glow attributes (aFx) ---------- */
// aLight: vec3 lava light baked per vertex at load (soft bounce, dark falloff). aILight: same per instance.
// aFx.x crust (sulfur / ash coat), aFx.y wet/glassy (low roughness), aFx.z glow in cracks (>1 = solid glow tip)
export function rockMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? 0xffffff, map: o.map || null, normalMap: o.normalMap || null, roughnessMap: o.orm || null, aoMap: o.orm || null,
    roughness: o.roughness ?? 1, metalness: 0, envMapIntensity: o.env ?? 0.5, aoMapIntensity: 1,
    normalScale: new THREE.Vector2(o.ns ?? 1.2, o.ns ?? 1.2), flatShading: !!o.flat
  });
  const crust = new THREE.Color(o.crust ?? 0xd8b21a), glow = new THREE.Color(o.glow ?? 0xff5a10).multiplyScalar(o.glowI ?? 3);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uLightMul = U.lightMul;
    sh.uniforms.uCrust = { value: crust }; sh.uniforms.uGlow = { value: glow }; sh.uniforms.uWetR = { value: o.wetR ?? 0.1 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aLight; attribute vec3 aFx; varying vec3 vLight; varying vec3 vFx; varying vec3 vGN;
#ifdef USE_INSTANCING
attribute vec3 aILight;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLight = aLight; vFx = aFx;
#ifdef USE_INSTANCING
vLight += aILight;
#endif`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
vGN = normalize(transformedNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTime; uniform float uLightMul; uniform vec3 uCrust; uniform vec3 uGlow; uniform float uWetR;
varying vec3 vLight; varying vec3 vFx; varying vec3 vGN;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float crackM = 0.0; float patM = 0.5;
#ifdef USE_MAP
crackM = texture2D(map, vMapUv).a;
#endif
#ifdef USE_ROUGHNESSMAP
patM = texture2D(roughnessMap, vRoughnessMapUv).r;
#endif
float crustK = smoothstep(0.05, 0.3, vFx.x * 1.1 - (1.0 - patM) * 0.9 + 0.12) * step(0.02, vFx.x);
diffuseColor.rgb = mix(diffuseColor.rgb, uCrust * (0.3 + 1.0 * patM * patM) * (1.0 - crackM * 0.6), crustK);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, uWetR, clamp(vFx.y, 0.0, 1.0) * (1.0 - crustK));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float nf = clamp(dot(normal, normalize(vGN)), 0.0, 1.0);
  float ao = 1.0;
  #ifdef USE_AOMAP
  ao = texture2D(aoMap, vAoMapUv).r;
  #endif
  totalEmissiveRadiance += diffuseColor.rgb * vLight * uLightMul * (0.25 + 0.75 * nf * nf) * (0.45 + 0.55 * ao);
  float gk = max(crackM * crackM * smoothstep(0.12, 0.6, vFx.z), max(vFx.z - 1.0, 0.0));
  totalEmissiveRadiance += uGlow * gk * (0.8 + 0.2 * sin(uTime * 0.6 + vFx.z * 9.0)) * (1.0 - crustK);
}`);
  };
  m.customProgramCacheKey = () => 'volc-rock';
  return m;
}
// make sure a geometry carries the attributes the rock shader reads (zeros if absent)
export function ensureRockAttrs(geo) {
  const n = geo.attributes.position.count;
  if (!geo.attributes.aLight) geo.setAttribute('aLight', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  if (!geo.attributes.aFx) geo.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return geo;
}

/* ---------- lava: drifting crust plates, glowing cracks, hot cores, cooling edges, slow bubbles ---------- */
const LAVA_COMMON = `
uniform float uTime; uniform vec2 uFlow; uniform float uScale; uniform float uHot; uniform float uBright; uniform vec3 uLakeC; uniform float uLakeR; uniform float uWidth;
varying vec2 vP; varying float vEdge; varying float vBulge; varying vec3 vW;
vec2 lh2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
`;
const LAVA_VERT = LAVA_COMMON + `
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vBulge = 0.0;
#ifdef LAKE
  vP = wp.xz; vEdge = clamp((uLakeR - length(wp.xz - uLakeC.xz)) / 9.0, 0.0, 1.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i), per = 7.0 + fi * 1.9, tt = uTime / per + fi * 0.37, cyc = floor(tt), ph = fract(tt);
    vec2 c = uLakeC.xz + (lh2(vec2(cyc, fi * 7.0 + 1.0)) - 0.5) * uLakeR * 1.1;
    vec2 dd = wp.xz - c; float rad = 2.0 + 1.4 * lh2(vec2(fi, cyc)).x;
    float grow = smoothstep(0.0, 0.62, ph) * (1.0 - smoothstep(0.62, 0.7, ph));
    vBulge += grow * exp(-dot(dd, dd) / (rad * rad));
    wp.y += grow * exp(-dot(dd, dd) / (rad * rad)) * rad * 0.5;
  }
  wp.y += 0.18 * sin(wp.x * 0.11 + uTime * 0.35) * sin(wp.z * 0.09 + uTime * 0.27);
#else
  vP = vec2(uv.x, uv.y * uWidth); vEdge = clamp((1.0 - abs(uv.y * 2.0 - 1.0)) * 2.2, 0.0, 1.0);
#ifdef COLUMN
  vEdge = 1.0;
#endif
#endif
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const LAVA_FRAG = LAVA_COMMON + `
#include <common>
#include <fog_pars_fragment>
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lh2(i).x, lh2(i + vec2(1.0, 0.0)).x, f.x), mix(lh2(i + vec2(0.0, 1.0)).x, lh2(i + vec2(1.0, 1.0)).x, f.x), f.y); }
vec2 vor(vec2 p, float t) {
  vec2 g = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)); vec2 h = lh2(g + o);
    vec2 pt = o + 0.5 + 0.4 * sin(t + 6.2831 * h) - f; float d = dot(pt, pt);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(sqrt(d1), sqrt(d2));
}
void main() {
  vec2 p = vP * uScale;
  p += 0.03 * vec2(sin(p.y * 2.3 + uTime * 1.6), sin(p.x * 2.1 - uTime * 1.25));     // heat shimmer wobble on the surface
  vec2 q = p - uFlow * uTime;
#ifdef RIVER
  q.x *= 0.45;                                   // plates stretched along the flow
#endif
  vec2 qw = q + (vec2(vn(q * 0.42 + 7.3), vn(q * 0.42 + 1.7)) - 0.5) * 1.5;        // domain warp: irregular plates
  qw += (vec2(vn(q * 1.9 + 3.3), vn(q * 1.9 + 9.1)) - 0.5) * 0.32;                  // wiggly crack lines
  float t = uTime * 0.1;
  vec2 v = vor(qw, t); float edge = v.y - v.x;
  vec2 v2 = vor(qw * 2.4 + 3.1, t * 1.3); float edge2 = v2.y - v2.x;
  float hn = vn(q * 0.3 + vec2(uTime * 0.02, -uTime * 0.015)) * 0.65 + vn(q * 0.85 - uTime * 0.035) * 0.35;
  float heat = (hn - 0.5) * 2.0 + uHot + vBulge * 0.6;
#ifdef LAKE
  float dc = length(vW.xz - uLakeC.xz) / max(uLakeR, 1.0);
  heat += 0.45 * exp(-dc * dc * 9.0);                       // hot upwelling in the middle
  for (int i = 0; i < 3; i++) {      // popped bubble: a slowly spreading bright ring that fades
    float fi = float(i), per = 7.0 + fi * 1.9, tt = uTime / per + fi * 0.37, cyc = floor(tt), ph = fract(tt);
    vec2 c = uLakeC.xz + (lh2(vec2(cyc, fi * 7.0 + 1.0)) - 0.5) * uLakeR * 1.1;
    float rad = 2.0 + 1.4 * lh2(vec2(fi, cyc)).x, d = length(vW.xz - c);
    float k = smoothstep(0.62, 0.66, ph) * (1.0 - smoothstep(0.66, 0.95, ph));
    float rr = rad * (0.6 + (ph - 0.62) * 9.0);
    heat = max(heat, k * exp(-(d - rr) * (d - rr) * 1.5) * 0.95);
    heat = max(heat, k * (1.0 - smoothstep(0.0, rad * 0.8, d)));
  }
#endif
  heat = clamp(heat, 0.0, 1.0) * mix(0.45, 1.0, vEdge);
  float wide = 0.012 + 0.12 * heat * heat + 0.035 * vn(qw * 3.0);
  float crack = 1.0 - smoothstep(0.0, wide, edge);
  float crack2 = (1.0 - smoothstep(0.0, wide * 0.45, edge2)) * smoothstep(0.45, 0.85, heat) * 0.75;
  float molten = smoothstep(0.8, 0.99, heat);
  float g = clamp(max(crack, crack2) + molten, 0.0, 1.0);
  float temp = g * (0.3 + 0.9 * heat) * (0.85 + 0.3 * vn(qw * 1.7 + t));
  vec3 hot = vec3(0.4, 0.02, 0.0) * smoothstep(0.0, 0.25, temp) + vec3(2.2, 0.42, 0.025) * smoothstep(0.2, 0.7, temp) + vec3(2.3, 1.15, 0.22) * smoothstep(0.72, 1.15, temp);
  float thin = exp(-edge * 10.0) * heat;
  float rope = 0.82 + 0.18 * sin(dot(qw, vec2(11.0, 4.0)) + vn(qw * 2.2) * 7.0);          // ropy wrinkles on the crust
  vec3 crust = vec3(0.017, 0.014, 0.013) * (0.55 + 0.9 * vn(qw * 6.0)) * rope + vec3(0.36, 0.04, 0.0) * thin * 0.45;
  vec3 V = normalize(cameraPosition - vW);
  crust += vec3(0.05, 0.02, 0.012) * pow(1.0 - max(V.y, 0.0), 5.0);                        // faint glassy sheen at grazing angles
  vec3 col = mix(crust, hot, smoothstep(0.0, 0.3, g));
  col = mix(col * vec3(0.9, 0.35, 0.22), col, vEdge);
  gl_FragColor = vec4(col * uBright, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function lavaMat(o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uFlow: { value: new THREE.Vector2(...(o.flow || [0.04, 0.02])) }, uScale: { value: o.scale ?? 0.22 }, uHot: { value: o.hot ?? 0.5 }, uBright: { value: o.bright ?? 1 },
      uLakeC: { value: new THREE.Vector3(...(o.c || [0, 0, 0])) }, uLakeR: { value: o.r ?? 50 }, uWidth: { value: o.width ?? 4 } }]),
    vertexShader: LAVA_VERT, fragmentShader: LAVA_FRAG, fog: true, side: o.lake ? THREE.FrontSide : THREE.DoubleSide, defines: o.lake ? { LAKE: 1 } : o.column ? { COLUMN: 1 } : o.river ? { RIVER: 1 } : {}
  });
  m.uniforms.uTime = U.time;
  return m;
}

/* ---------- billboard sprite particles (steam, ash plume, blue sulfur flames) ---------- */
// one InstancedBufferGeometry quad per particle; all motion in the vertex shader from uTime (no CPU updates)
const SPRITE_VERT = `
attribute vec3 aOrigin; attribute vec4 aP; attribute vec4 aS; attribute vec3 aWarm; attribute vec3 aCool;
uniform float uTime; uniform vec3 uWind;
varying vec2 vUv; varying float vA; varying vec3 vCol;
#include <common>
#include <fog_pars_vertex>
void main() {
  float life = aP.y, age = fract(uTime / life + aP.x);
  vec3 h = fract(vec3(aP.x * 17.31, aP.x * 31.77, aP.x * 7.13)) - 0.5;
  vec3 wp = aOrigin + h * aP.w * vec3(1.0, 0.25, 1.0) * (0.35 + age) + vec3(0.0, aP.z * life * (age - 0.25 * age * age), 0.0)
          + uWind * age * age * life + vec3(sin(uTime * 0.31 + aP.x * 20.0), 0.0, cos(uTime * 0.27 + aP.x * 13.0)) * age * aP.w * 0.25;
  float size = mix(aS.x, aS.y, sqrt(age));
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  float rot = aP.x * 6.283 + uTime * 0.15 * h.x;
  vec2 c = position.xy; c = vec2(c.x * cos(rot) - c.y * sin(rot), c.x * sin(rot) + c.y * cos(rot));
  mvPosition.xy += c * size;
  float dist = -mvPosition.z;
  vA = aS.w * smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.5, 1.0, age)) * smoothstep(size * 0.35 + 0.6, size * 0.9 + 2.5, dist);
  vCol = mix(aWarm, aCool, smoothstep(0.0, aS.z, age));
  vUv = position.xy + 0.5;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SPRITE_FRAG = `
uniform sampler2D uTex; varying vec2 vUv; varying float vA; varying vec3 vCol;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uTex, vUv);
  float a = t.a * vA; if (a < 0.004) discard;
  gl_FragColor = vec4(vCol * (0.55 + 0.6 * t.r), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function spriteMat(tex, additive) {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTex: { value: tex }, uWind: { value: new THREE.Vector3(-0.6, 0, 0.25) } }]),
    vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG, fog: true, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  m.uniforms.uTex.value = tex; m.uniforms.uTime = U.time; return m;
}

/* ---------- embers / ash motes: points wrapped in a box around the rider ---------- */
const MOTE_VERT = `
attribute vec4 aE; uniform float uTime; uniform vec3 uCam; uniform float uBox; uniform float uDensity; uniform float uPx; uniform float uDir;
varying float vB; varying float vHot;
void main() {
  vec3 p = position * uBox;
  p.y += uTime * aE.y * uDir;
  p.x += sin(uTime * 0.5 + aE.x * 30.0) * 1.3 + uTime * 0.25; p.z += cos(uTime * 0.43 + aE.x * 17.0) * 1.3;
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float flick = 0.55 + 0.45 * sin(uTime * (1.5 + aE.z * 2.0) + aE.x * 40.0);
  float r = length(p - uCam);
  vB = flick * step(aE.x, uDensity) * smoothstep(0.5, 1.6, -mv.z) * (1.0 - smoothstep(uBox * 0.32, uBox * 0.5, r));
  vHot = aE.z;
  gl_PointSize = clamp(aE.w * uPx / max(-mv.z, 0.1), 1.2, 7.0);
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_FRAG = `
uniform vec3 uColor; uniform vec3 uColor2; varying float vB; varying float vHot;
void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vB; if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, uColor2, vHot) * a, a); }`;
export function moteMat(o) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uCam: { value: new THREE.Vector3() }, uBox: { value: o.box ?? 34 }, uDensity: { value: 1 }, uPx: { value: o.px ?? 700 }, uDir: { value: o.dir ?? 1 },
      uColor: { value: new THREE.Color(...o.c1) }, uColor2: { value: new THREE.Color(...o.c2) } },
    vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false,
    blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  m.uniforms.uTime = U.time; return m;
}

/* ---------- lava fountain blobs: ballistic arcs in the vertex shader ---------- */
const FOUNT_VERT = `
attribute vec4 aF; attribute vec4 aG; uniform float uTime; uniform vec3 uBase; varying float vT; varying vec3 vN; varying float vK;
#include <common>
#include <fog_pars_vertex>
void main() {
  float per = aG.x, t = fract(uTime / per + aF.z) * per;
  float g = 7.0, vy = aF.y, vh = aF.w;
  vec3 c = uBase + vec3(aG.y, 0.0, aG.z) + vec3(cos(aF.x) * vh * t, vy * t - 0.5 * g * t * t, sin(aF.x) * vh * t);
  float tLand = 2.0 * vy / g;
  vT = t / tLand; float alive = step(t, tLand);
  vec3 vel = vec3(cos(aF.x) * vh, vy - g * t, sin(aF.x) * vh);
  // stretch slightly along velocity
  vec3 pos = position * aG.w * alive * (1.0 - 0.4 * smoothstep(0.7, 1.0, vT));
  float sp = length(vel); vec3 vd = vel / max(sp, 0.001);
  pos += vd * dot(pos, vd) * min(sp * 0.16, 2.6);
  vN = normalize(normalMatrix * normal); vK = aG.w;
  vec4 mvPosition = viewMatrix * vec4(c + pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FOUNT_FRAG = `
varying float vT; varying vec3 vN; varying float vK;
#include <common>
#include <fog_pars_fragment>
void main() {
  float cool = smoothstep(0.15, 1.0, vT);
  vec3 col = mix(vec3(2.0, 0.62, 0.09), vec3(0.55, 0.05, 0.0), cool);
  col *= 0.35 + 0.65 * pow(abs(vN.z), 0.6);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function fountainMat(base) {
  const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uBase: { value: base } }]), vertexShader: FOUNT_VERT, fragmentShader: FOUNT_FRAG, fog: true });
  m.uniforms.uBase.value = base; m.uniforms.uTime = U.time; return m;
}

/* ---------- lava drips from stalactites: hang, swell, fall ---------- */
const DRIP_VERT = `
attribute vec3 aD; uniform float uTime; uniform float uPx; varying float vB;
void main() {
  float ph = fract(uTime / aD.x + aD.y);
  vec3 p = position; float fall = max(0.0, ph - 0.78) * aD.x;
  p.y -= 0.5 * 9.0 * fall * fall;
  float sw = smoothstep(0.0, 0.78, ph);
  vB = (0.35 + 0.65 * sw) * (1.0 - step(aD.z, 0.5 * 9.0 * fall * fall));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp((0.05 + 0.07 * sw) * uPx / max(-mv.z, 0.1), 1.5, 9.0);
  gl_Position = projectionMatrix * mv;
}`;
const DRIP_FRAG = `varying float vB; void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vB; if (a < 0.02) discard; gl_FragColor = vec4(vec3(2.2, 0.8, 0.12) * a, a); }`;
export function dripMat() {
  const m = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 700 } }, vertexShader: DRIP_VERT, fragmentShader: DRIP_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.uniforms.uTime = U.time; return m;
}

/* ---------- night sky: gradient, Milky Way band, glow over the eruption ---------- */
const SKY_VERT = `varying vec3 vD; void main() { vD = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`;
const SKY_FRAG = `
uniform vec3 uHor; uniform vec3 uTop; uniform vec3 uGlowDir; uniform vec3 uGlowC; uniform float uK; varying vec3 vD;
float h1(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.0);
  vec3 col = mix(uHor, uTop, pow(y, 0.55));
  float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.55, -0.76))) / 0.16, 2.0));
  float n = n3(d * 9.0) * 0.6 + n3(d * 23.0) * 0.4;
  col += vec3(0.05, 0.055, 0.075) * band * smoothstep(0.35, 0.8, n) * smoothstep(0.02, 0.2, y);
  float gd = max(dot(d, normalize(uGlowDir)), 0.0);
  col += uGlowC * pow(gd, 6.0) * (0.4 + 0.6 * smoothstep(0.35, -0.05, d.y));
  gl_FragColor = vec4(col * uK, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function skyMat() {
  return new THREE.ShaderMaterial({ uniforms: { uHor: { value: new THREE.Color(0.012, 0.014, 0.024) }, uTop: { value: new THREE.Color(0.0015, 0.002, 0.007) },
    uGlowDir: { value: new THREE.Vector3(0, 0.3, 1) }, uGlowC: { value: new THREE.Color(0.22, 0.06, 0.015) }, uK: { value: 1 } },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
}
const STAR_VERT = `attribute vec2 aS; uniform float uTime; uniform float uPx; varying float vB;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vB = aS.x * (0.75 + 0.25 * sin(uTime * (0.4 + aS.y) + aS.y * 50.0)) * smoothstep(-0.02, 0.12, normalize(position).y);
  gl_PointSize = clamp(aS.x * 2.6, 1.6, 3.4) * uPx; gl_Position = projectionMatrix * mv; gl_Position.z = gl_Position.w * 0.99998; }`;
const STAR_FRAG = `uniform float uK; varying float vB; void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vB * uK; gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * a, a); }`;
export function starMat() {
  const m = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uK: { value: 1 } }, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  m.uniforms.uTime = U.time; return m;
}

/* ---------- sea at night: dark water, lava glow reflected around the ocean entry ---------- */
const SEA_VERT = `varying vec3 vW;
#include <common>
#include <fog_pars_vertex>
void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SEA_FRAG = `uniform float uTime; uniform vec3 uEntry; varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
float hh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vW.xz;
  float w = nn(p * 0.35 + vec2(uTime * 0.2, uTime * 0.13)) * 0.6 + nn(p * 1.1 - vec2(uTime * 0.31, -uTime * 0.17)) * 0.4;
  vec3 V = normalize(cameraPosition - vW);
  float fres = pow(1.0 - max(V.y, 0.0), 4.0);
  vec3 col = vec3(0.004, 0.007, 0.011) + vec3(0.012, 0.016, 0.03) * fres;
  float d = length(p - uEntry.xz);
  float glow = exp(-d / 34.0) * (0.35 + 0.9 * smoothstep(0.45, 0.85, w)) + exp(-d / 9.0) * 0.8;
  col += vec3(1.3, 0.32, 0.05) * glow * (0.35 + 0.65 * fres);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function seaMat(entry) {
  const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uEntry: { value: entry } }]), vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, fog: true });
  m.uniforms.uEntry.value = entry; m.uniforms.uTime = U.time; return m;
}

/* ---------- heat shimmer: faint wavy additive veils above hot lava ---------- */
const SHIM_VERT = `varying vec2 vUv; uniform float uTime; void main() { vUv = uv; vec3 p = position; p.x += sin(uv.y * 9.0 + uTime * 2.1) * 0.25 * uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const SHIM_FRAG = `varying vec2 vUv; uniform float uTime; uniform float uK;
void main() { float s = sin(vUv.x * 40.0 + sin(vUv.y * 7.0 - uTime * 2.4) * 3.0 + uTime * 0.8) * 0.5 + 0.5;
  float a = s * s * (1.0 - vUv.y) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * uK;
  gl_FragColor = vec4(vec3(1.0, 0.42, 0.12) * a, a); }`;
export function shimmerMat(k = 0.05) {
  const m = new THREE.ShaderMaterial({ uniforms: { uK: { value: k } }, vertexShader: SHIM_VERT, fragmentShader: SHIM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  m.uniforms.uTime = U.time; return m;
}

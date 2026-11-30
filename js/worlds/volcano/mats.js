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
    sh.uniforms.uCrust = { value: crust }; sh.uniforms.uCrust2 = { value: new THREE.Color(o.crust2 ?? 0x8a8478) }; sh.uniforms.uFringe = { value: new THREE.Color(o.fringe ?? 0x3a2a1c) }; sh.uniforms.uGlow = { value: glow }; sh.uniforms.uAsh = { value: o.ash ?? 0 }; sh.uniforms.uWetR = { value: o.wetR ?? 0.1 }; sh.uniforms.uRMin = { value: o.rMin ?? 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aLight; attribute vec3 aFx; varying vec3 vLight; varying vec3 vFx; varying vec3 vGN; varying float vUp;
#ifdef USE_INSTANCING
attribute vec3 aILight;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLight = aLight; vFx = aFx;
#ifdef USE_INSTANCING
vLight += aILight;
#endif`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
vGN = normalize(transformedNormal); vUp = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz).y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTime; uniform float uLightMul; uniform vec3 uCrust; uniform vec3 uGlow; uniform float uWetR; uniform float uRMin; uniform vec3 uCrust2; uniform vec3 uFringe;
varying vec3 vLight; varying vec3 vFx; varying vec3 vGN; varying float vUp; uniform float uAsh;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float crackM = 0.0; float patM = 0.5;
#ifdef WALLTEX
crackM = texture2D(roughnessMap, vRoughnessMapUv).b;
#elif defined(USE_MAP)
crackM = texture2D(map, vMapUv).a;
#endif
#ifdef USE_ROUGHNESSMAP
patM = texture2D(roughnessMap, vRoughnessMapUv).r;
#endif
float crustK = smoothstep(0.05, 0.45, vFx.x * 1.1 - (1.0 - patM) * 0.6) * step(0.02, vFx.x);   // wide soft edge: no speckle
vec3 crustC = uCrust * (0.3 + 1.0 * patM * patM) * (1.0 - crackM * 0.6);
crustC = mix(crustC, uCrust2, smoothstep(0.62, 0.85, patM) * smoothstep(0.4, 0.9, vFx.x));
diffuseColor.rgb = mix(diffuseColor.rgb, crustC, crustK);
diffuseColor.rgb = mix(diffuseColor.rgb, uFringe, crustK * (1.0 - crustK) * 2.4 * step(0.02, vFx.x));
float ashK = uAsh * smoothstep(0.55, 0.9, vUp) * smoothstep(0.25, 0.6, patM + 0.25 * (1.0 - crackM));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.08, 0.077) * (0.7 + 0.6 * patM), ashK);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = max(mix(roughnessFactor, uWetR, clamp(vFx.y, 0.0, 1.0) * (1.0 - crustK)), uRMin);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float nf = clamp(dot(normal, normalize(vGN)), 0.0, 1.0);
  float ao = 1.0;
  #ifdef USE_AOMAP
  ao = texture2D(aoMap, vAoMapUv).r;
  #endif
  totalEmissiveRadiance += diffuseColor.rgb * vLight * uLightMul * (0.25 + 0.75 * nf * nf) * (0.45 + 0.55 * ao);
  float gk = max(crackM * crackM * smoothstep(0.12, 0.6, vFx.z), max(vFx.z - 1.0, 0.0));
  totalEmissiveRadiance += uGlow * gk * (0.35 + 0.65 * patM) * (0.8 + 0.2 * sin(uTime * 0.6 + vFx.z * 9.0)) * (1.0 - crustK);
}`);
  };
  if (o.wall) m.defines = Object.assign(m.defines || {}, { WALLTEX: 1 });
  m.customProgramCacheKey = () => 'volc-rock' + (o.wall ? 'w' : '');
  m.userData.ash = o.ash ?? 0;
  return m;
}
// make sure a geometry carries the attributes the rock shader reads (zeros if absent)
export function ensureRockAttrs(geo) {
  const n = geo.attributes.position.count;
  if (!geo.attributes.aLight) geo.setAttribute('aLight', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  if (!geo.attributes.aFx) geo.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return geo;
}

/* ---------- lava: baked crust plates (assets/volcano/crust_*.png) driven by a heat field ---------- */
// crust_a: R distance to the nearest seam, G plate id, B skin height. crust_n: RG wrinkle normal, B smooth noise.
// Seams open with heat: white-yellow core -> orange -> cherry -> dull red under the thin crust beside them -> black skin.
// The skin is lit like rock: glow from the nearest vent, a dim ambient, a grazing reflection and (outdoors) the moon.
const LAVA_COMMON = `
uniform float uTime; uniform vec2 uFlow; uniform float uScale; uniform float uHot; uniform float uBright; uniform vec3 uLakeC; uniform float uLakeR; uniform float uWidth;
varying vec2 vP; varying float vEdge; varying float vBulge; varying vec3 vW; varying float vHotK; varying float vShade;
vec2 lh2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
`;
const LAVA_VERT = LAVA_COMMON + `
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vBulge = 0.0; vHotK = 0.0; vShade = 1.0;
#ifdef TOE
  // a pahoehoe toe: crusted lobe whose front (+x in object space) is still cracking open and glowing; breathes very slowly
  vec3 pp = position * (1.0 + 0.03 * sin(uTime * 0.25 + instanceMatrix[3].x));
  wp = modelMatrix * instanceMatrix * vec4(pp, 1.0);
  vHotK = smoothstep(0.1, 0.9, position.x) * (0.55 + 0.45 * sin(uTime * 0.15 + instanceMatrix[3].z * 0.7));
  vShade = 0.3 + 0.7 * clamp(normal.y * 0.8 + 0.3, 0.0, 1.0);
#endif
#ifdef LAKE
  vP = wp.xz; vEdge = clamp((uLakeR - length(wp.xz - uLakeC.xz)) / 7.0, 0.0, 1.0);
  for (int i = 0; i < 3; i++) {      // slow gas domes that swell, then burst
    float fi = float(i), per = 7.0 + fi * 1.9, tt = uTime / per + fi * 0.37, cyc = floor(tt), ph = fract(tt);
    vec2 c = uLakeC.xz + (lh2(vec2(cyc, fi * 7.0 + 1.0)) - 0.5) * uLakeR * 1.1;
    vec2 dd = wp.xz - c; float rad = 2.0 + 1.4 * lh2(vec2(fi, cyc)).x;
    float grow = smoothstep(0.0, 0.62, ph) * (1.0 - smoothstep(0.62, 0.7, ph));
    vBulge += grow * exp(-dot(dd, dd) / (rad * rad));
    wp.y += grow * exp(-dot(dd, dd) / (rad * rad)) * rad * 0.5;
  }
  wp.y += 0.14 * sin(wp.x * 0.11 + uTime * 0.35) * sin(wp.z * 0.09 + uTime * 0.27);
#elif defined(TOE)
  vP = vec2(wp.x + wp.y * 0.8, wp.z - wp.y * 0.6) * 1.7; vEdge = 1.0;
#else
  vP = vec2(uv.x, uv.y * uWidth); vEdge = clamp((1.0 - abs(uv.y * 2.0 - 1.0)) * 2.2, 0.0, 1.0);
#ifdef COLUMN
  vEdge = 1.0;
#endif
#ifdef JET
  // the fountain jet sways and pulses slowly (well under 1 Hz), widest motion at the top
  vEdge = 1.0; float jy = uv.x * 0.13;
  wp.xz *= 1.0 + 0.22 * jy * sin(uTime * 2.3 + uv.x * 1.4);
  wp.x += 0.5 * jy * jy * sin(uTime * 1.1); wp.z += 0.5 * jy * jy * cos(uTime * 0.83);
#endif
#endif
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const LAVA_FRAG = LAVA_COMMON + `
uniform sampler2D uCA; uniform sampler2D uCN;
uniform vec3 uAmb; uniform vec3 uRefl; uniform vec3 uKeyPos; uniform vec3 uKeyC; uniform vec3 uMoonDir; uniform vec3 uMoonC;
#include <common>
#include <fog_pars_fragment>
// blackbody-style ramp (emissive, authored for ACES): 0 black crust, ~0.3 dull dark red (~650 C), ~0.5 cherry red (~800 C),
// ~0.75 orange (~1000 C), 1 yellow-white (~1150 C)
vec3 bb(float k) {
  k = clamp(k, 0.0, 1.25);
  vec3 c = vec3(0.13, 0.006, 0.0) * smoothstep(0.04, 0.3, k);
  c = mix(c, vec3(0.8, 0.055, 0.004), smoothstep(0.25, 0.5, k));
  c = mix(c, vec3(2.2, 0.48, 0.035), smoothstep(0.45, 0.75, k));
  c = mix(c, vec3(3.3, 1.75, 0.42), smoothstep(0.7, 0.98, k));
  c = mix(c, vec3(4.2, 3.1, 1.5), smoothstep(0.98, 1.2, k));
  return c;
}
void main() {
  vec2 p = vP * uScale;
#ifdef RIVER
  p.x *= 0.5;                                    // plates stretched along the flow
#endif
  // two slow noise taps: they warp the plate pattern (hides the tile) and make the heat field
  float n1 = texture2D(uCN, p * 0.19 + vec2(0.11, 0.37) + uTime * vec2(0.0011, -0.0007)).b;
  float n2 = texture2D(uCN, p * 0.47 + vec2(0.63, 0.21) - uTime * vec2(0.0013, 0.0009) - uFlow * uTime * 0.4).b;
  vec2 warp = vec2(n1 - 0.5, n2 - 0.5) * 0.22;
  float heat = (n1 * 0.55 + n2 * 0.45 - 0.5) * 2.6 + uHot + vBulge * 0.6 + vHotK * 0.5;
#ifdef RIVER
  // two-phase flow: the middle of the channel runs faster than the banks, so plates shear, tear and re-form
  float per = 16.0, f0 = fract(uTime / per), f1 = fract(uTime / per + 0.5), w0 = 1.0 - abs(2.0 * f0 - 1.0);
  vec2 vel = uFlow * (0.35 + 0.65 * vEdge), base = p + warp - uFlow * 0.45 * uTime;
  vec3 ca = mix(texture2D(uCA, base - vel * per * (f1 - 0.5) + vec2(0.37, 0.61)).rgb, texture2D(uCA, base - vel * per * (f0 - 0.5)).rgb, w0);
  vec3 cn = mix(texture2D(uCN, base - vel * per * (f1 - 0.5) + vec2(0.37, 0.61)).rgb, texture2D(uCN, base - vel * per * (f0 - 0.5)).rgb, w0);
  ca.r = ca.r * 1.25 - 0.03;                      // blending two plate sets softens the seams: tighten them again
#else
  vec2 uvc = p + warp - uFlow * uTime;
  vec3 ca = texture2D(uCA, uvc).rgb, cn = texture2D(uCN, uvc).rgb;
#endif
  float d = ca.r, id = ca.g, h = ca.b;
#ifdef LAKE
  // upwelling on the upstream side: thin fresh skin, wide seams; the crust thickens as it drifts away and sinks at the far shore
  vec2 fd = normalize(uFlow + vec2(1e-5)), rel = (vW.xz - uLakeC.xz) / max(uLakeR, 1.0);
  float along = dot(rel, fd);
  heat += 0.5 * exp(-dot(rel + fd * 0.5, rel + fd * 0.5) * 7.0) - 0.22 * smoothstep(-0.2, 0.9, along);
  for (int i = 0; i < 3; i++) {      // burst gas dome: a slowly spreading bright ring that fades
    float fi = float(i), per = 7.0 + fi * 1.9, tt = uTime / per + fi * 0.37, cyc = floor(tt), ph = fract(tt);
    vec2 c = uLakeC.xz + (lh2(vec2(cyc, fi * 7.0 + 1.0)) - 0.5) * uLakeR * 1.1;
    float rad = 2.0 + 1.4 * lh2(vec2(fi, cyc)).x, dd = length(vW.xz - c);
    float k = smoothstep(0.62, 0.66, ph) * (1.0 - smoothstep(0.66, 0.95, ph));
    float rr = rad * (0.6 + (ph - 0.62) * 9.0);
    heat = max(heat, k * exp(-(dd - rr) * (dd - rr) * 1.5) * 0.95);
    heat = max(heat, k * (1.0 - smoothstep(0.0, rad * 0.8, dd)));
  }
#endif
  heat = clamp(heat + (id - 0.5) * 0.22, 0.0, 1.0) * mix(0.4, 1.0, vEdge);     // young thin plates beside old cold rafts
  // seam: half-width grows with heat; temperature falls off across it, then seeps dull red under the thin crust beside it
  float h2 = heat * heat, w = 0.022 + 0.07 * heat + 0.6 * h2 * h2, x = d / w;
  float T = exp(-x * x * 1.3) * (0.5 + 0.72 * heat);
  T += 0.3 * exp(-x * 1.5) * heat;
  float molten = smoothstep(0.84, 1.0, heat);                                    // crust gone: open, flowing lava
  T = max(T, molten * (0.8 + 0.35 * h));
  T *= 0.88 + 0.24 * n2;
#ifdef TOE
  T = max(T, vHotK * smoothstep(0.55, 0.2, d) * 1.05);
#endif
#ifdef JET
  T = 0.6 + 0.55 * h * (0.55 + 0.9 * n2) + 0.12 * d;      // streaky open lava, never a flat white shape
#endif
  vec3 hot = bb(T);
  // the skin: dark glassy basalt, wrinkles from the baked normal, lit by the vent glow, ambient, grazing reflection, moon
  vec3 N = normalize(vec3((cn.r - 0.5) * 1.5, 1.0, (cn.g - 0.5) * 1.5));
  vec3 V = normalize(cameraPosition - vW);
  float ndv = max(dot(N, V), 0.0), fres = pow(1.0 - ndv, 4.0);
  float old = smoothstep(0.25, 0.8, id) * (1.0 - heat);                           // old rafts: dusty, matte, greyer
  vec3 alb = mix(vec3(0.016, 0.015, 0.016), vec3(0.06, 0.055, 0.052), old) * (0.7 + 0.6 * h);
  float gloss = (1.0 - old) * (0.35 + 0.65 * smoothstep(0.45, 0.7, h));          // silvery glass on rope crests
  float ao = 0.35 + 0.65 * smoothstep(0.15, 0.6, h);
  vec3 kd = uKeyPos - vW; float kl = length(kd); kd /= kl;
  float katt = 1.0 / (1.0 + kl * kl * 0.004);
  vec3 Hk = normalize(kd + V);
  vec3 crust = alb * (uAmb * ao + uKeyC * katt * max(dot(N, kd) * 0.8 + 0.2, 0.0));
  crust += uKeyC * katt * pow(max(dot(N, Hk), 0.0), 28.0) * gloss * 0.22;
  crust += uRefl * fres * (0.25 + 0.75 * gloss) * ao;
  vec3 Hm = normalize(uMoonDir + V);
  crust += uMoonC * (alb * max(dot(N, uMoonDir), 0.0) + pow(max(dot(N, Hm), 0.0), 60.0) * gloss * 0.5);
  crust += bb(0.5) * alb * 7.0 * exp(-x * 1.1) * heat;                           // seam glow spilling onto the lips of the plates
#ifdef TOE
  crust *= vShade;
#endif
  vec3 col = crust * (1.0 - smoothstep(0.3, 0.62, T)) + hot;
  col = mix(col * vec3(0.9, 0.4, 0.25), col, vEdge);
  gl_FragColor = vec4(col * uBright, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export const LAVA_TEX = { a: null, n: null };   // set by world.js once the baked crust maps are loaded
export function lavaMat(o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uFlow: { value: new THREE.Vector2(...(o.flow || [0.04, 0.02])).multiplyScalar(0.1) }, uScale: { value: (o.scale ?? 0.22) * 0.1 }, uHot: { value: o.hot ?? 0.5 }, uBright: { value: o.bright ?? 1 },
      uLakeC: { value: new THREE.Vector3(...(o.c || [0, 0, 0])) }, uLakeR: { value: o.r ?? 50 }, uWidth: { value: o.width ?? 4 },
      uAmb: { value: new THREE.Color(...(o.amb || [0.5, 0.16, 0.05])) }, uRefl: { value: new THREE.Color(...(o.refl || [0.1, 0.03, 0.01])) },
      uKeyPos: { value: new THREE.Vector3(...(o.key || [0, 0, 0])) }, uKeyC: { value: new THREE.Color(...(o.keyC || [0, 0, 0])) },
      uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonC: { value: new THREE.Color(...(o.moonC || [0, 0, 0])) }, uCA: { value: null }, uCN: { value: null } }]),
    vertexShader: LAVA_VERT, fragmentShader: LAVA_FRAG, fog: true, side: o.lake ? THREE.FrontSide : THREE.DoubleSide, defines: o.lake ? { LAKE: 1 } : o.jet ? { JET: 1 } : o.column ? { COLUMN: 1 } : o.river ? { RIVER: 1 } : o.toe ? { TOE: 1 } : {}
  });
  m.uniforms.uTime = U.time; m.uniforms.uCA.value = LAVA_TEX.a; m.uniforms.uCN.value = LAVA_TEX.n;
  if (o.moon) m.uniforms.uMoonDir.value = o.moon;
  return m;
}

/* ---------- billboard sprite particles (steam, ash plume, blue sulfur flames) ---------- */
// one InstancedBufferGeometry quad per particle; all motion in the vertex shader from uTime (no CPU updates)
const SPRITE_VERT = `
attribute vec3 aOrigin; attribute vec4 aP; attribute vec4 aS; attribute vec3 aWarm; attribute vec3 aCool;
uniform float uTime; uniform vec3 uWind; uniform float uAtlas;
varying vec2 vUv; varying float vA; varying vec3 vWarm; varying vec3 vCool; varying float vLy; varying float vHotK;
#include <common>
#include <fog_pars_vertex>
void main() {
  float life = aP.y, age = fract(uTime / life + aP.x);
  vec3 h = fract(vec3(aP.x * 17.31, aP.x * 31.77, aP.x * 7.13)) - 0.5;
  // rise that slows as the puff cools, spread that grows, a slow curl, then the wind takes it
  vec3 wp = aOrigin + h * aP.w * vec3(1.0, 0.25, 1.0) * (0.35 + age) + vec3(0.0, aP.z * life * (age - 0.3 * age * age), 0.0)
          + uWind * age * age * life + vec3(sin(uTime * 0.21 + aP.x * 20.0), 0.0, cos(uTime * 0.17 + aP.x * 13.0)) * age * aP.w * 0.3;
  float size = mix(aS.x, aS.y, sqrt(age));
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  float rot = aP.x * 6.283 + age * 0.9 * sign(h.x);          // slow roll over the whole life (well under 1 turn)
  vec2 c = position.xy; c = vec2(c.x * cos(rot) - c.y * sin(rot), c.x * sin(rot) + c.y * cos(rot));
  mvPosition.xy += c * size;
  float dist = -mvPosition.z;
  // fade in, fade out, and fade away before a puff can fill the eye
  vA = aS.w * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.45, 1.0, age)) * smoothstep(size * 0.35 + 0.6, size * 0.9 + 2.5, dist);
  vHotK = 1.0 - smoothstep(0.0, aS.z, age);
  vWarm = aWarm; vCool = aCool; vLy = position.y + 0.5;
  float cell = floor(fract(aP.x * 7.0) * 4.0);
  vUv = mix(position.xy + 0.5, (position.xy + 0.5) * 0.5 + vec2(mod(cell, 2.0), floor(cell / 2.0)) * 0.5, uAtlas);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SPRITE_FRAG = `
uniform sampler2D uTex; varying vec2 vUv; varying float vA; varying vec3 vWarm; varying vec3 vCool; varying float vLy; varying float vHotK;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uTex, vUv);
  float a = t.a * vA; if (a < 0.004) discard;
  // lit from below by the lava: the underside keeps the warm glow longer than the top
  vec3 cool = vCool * (0.5 + 0.7 * t.r) * (0.75 + 0.45 * vLy);
  vec3 warm = vWarm * (0.55 + 0.6 * t.r);
  gl_FragColor = vec4(mix(cool, warm, clamp(vHotK * (0.45 + 0.75 * (1.0 - vLy)), 0.0, 1.0)), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function spriteMat(tex, additive, atlas = false) {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTex: { value: tex }, uWind: { value: new THREE.Vector3(-0.6, 0, 0.25) }, uAtlas: { value: atlas ? 1 : 0 } }]),
    vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG, fog: true, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  m.uniforms.uTex.value = tex; m.uniforms.uTime = U.time; return m;
}

/* ---------- embers / ash motes: points wrapped in a box around the rider ---------- */
const MOTE_VERT = `
attribute vec4 aE; uniform float uTime; uniform vec3 uCam; uniform float uBox; uniform float uDensity; uniform float uPx; uniform float uDir; uniform float uCool;
varying float vB; varying float vHot;
void main() {
  vec3 p = position * uBox;
  p.y += uTime * aE.y * uDir;
  p.x += sin(uTime * 0.3 + aE.x * 30.0) * 1.3 + uTime * 0.18; p.z += cos(uTime * 0.26 + aE.x * 17.0) * 1.3;
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float flick = 0.7 + 0.3 * sin(uTime * (0.5 + aE.z * 0.9) + aE.x * 40.0);   // < 0.25 Hz, gentle
  float r = length(p - uCam);
  float life = fract(uTime * 0.05 * (0.6 + aE.y) + aE.x * 7.0);
  vB = flick * step(aE.x, uDensity) * smoothstep(0.5, 1.6, -mv.z) * (1.0 - smoothstep(uBox * 0.32, uBox * 0.5, r)) * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.7, 1.0, life) * uCool);
  vHot = mix(aE.z, 1.0 - life, uCool);
  gl_PointSize = clamp(aE.w * uPx / max(-mv.z, 0.1), 1.2, 7.0);
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_FRAG = `
uniform vec3 uColor; uniform vec3 uColor2; varying float vB; varying float vHot;
void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vB; if (a < 0.01) discard;
  vec3 c = mix(uColor, uColor2, vHot) * mix(1.0, 0.25 + 0.75 * vHot, step(0.5, 1.0));
  gl_FragColor = vec4(c * a, a); }`;
export function moteMat(o) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uCool: { value: o.cool ? 1 : 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: o.box ?? 34 }, uDensity: { value: 1 }, uPx: { value: o.px ?? 700 }, uDir: { value: o.dir ?? 1 },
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
  pos += vd * dot(pos, vd) * min(sp * 0.3, 4.0);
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
  float cool = smoothstep(0.1, 1.0, vT) * (0.7 + 0.3 * vK * 4.0);
  float face = abs(vN.z);
  float k = (1.0 - cool) * (0.8 + 0.2 * face) + 0.12;
  vec3 col = vec3(2.7, 1.55, 0.45) * smoothstep(0.72, 1.0, k) + vec3(2.1, 0.5, 0.04) * smoothstep(0.42, 0.75, k) * (1.0 - smoothstep(0.75, 1.0, k)) + vec3(0.6, 0.04, 0.0) * smoothstep(0.15, 0.45, k);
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
uniform vec3 uHor; uniform vec3 uTop; uniform vec3 uGlowDir; uniform vec3 uGlowC; uniform float uK; uniform vec3 uMoon; varying vec3 vD;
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
  // the moon: a soft disc with faint maria, a wide halo that lights the ash haze
  float md = dot(d, normalize(uMoon));
  float disc = smoothstep(0.99955, 0.99975, md);
  col += vec3(0.75, 0.78, 0.85) * disc * (0.75 + 0.25 * n3(d * 400.0));
  col += vec3(0.05, 0.06, 0.08) * pow(max(md, 0.0), 60.0) + vec3(0.012, 0.015, 0.022) * pow(max(md, 0.0), 6.0);
  gl_FragColor = vec4(col * uK, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function skyMat() {
  return new THREE.ShaderMaterial({ uniforms: { uHor: { value: new THREE.Color(0.03, 0.036, 0.058) }, uTop: { value: new THREE.Color(0.003, 0.005, 0.014) }, uMoon: { value: new THREE.Vector3(-0.5, 0.42, 0.6) },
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

/* ---------- heat haze: a few faint warm veils that drift upward slowly above hot lava (no screen-space refraction) ---------- */
// Soft noise scrolls up at ~0.3 m/s and the veil sways a few cm at < 0.2 Hz: reads as rising hot air, never flickers.
const HAZE_VERT = `varying vec2 vUv; varying float vFade; uniform float uTime;
void main() { vUv = uv; vec3 p = position; p.x += sin(uv.y * 3.0 + uTime * 0.9) * 0.12 * uv.y;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vFade = smoothstep(2.0, 7.0, -mv.z); gl_Position = projectionMatrix * mv; }`;
const HAZE_FRAG = `varying vec2 vUv; varying float vFade; uniform float uTime; uniform float uK; uniform vec3 uC; uniform sampler2D uN; uniform vec2 uRep;
void main() {
  vec2 q = vUv * uRep;
  float n = texture2D(uN, q * vec2(1.0, 0.6) + vec2(uTime * 0.012, -uTime * 0.05)).r * texture2D(uN, q * vec2(0.6, 0.35) + vec2(-uTime * 0.008, -uTime * 0.03) + 0.37).r;
  float a = n * (1.0 - vUv.y) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * uK * vFade;
  gl_FragColor = vec4(uC * a, a); }`;
export function shimmerMat(k = 0.05, noise, rep = [3, 1], color = [1.0, 0.42, 0.14]) {
  const m = new THREE.ShaderMaterial({ uniforms: { uK: { value: k }, uN: { value: noise }, uRep: { value: new THREE.Vector2(...rep) }, uC: { value: new THREE.Color(...color) } },
    vertexShader: HAZE_VERT, fragmentShader: HAZE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  m.uniforms.uTime = U.time; return m;
}

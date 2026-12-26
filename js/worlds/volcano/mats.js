// Volcano world: materials. PBR rock with baked lava light, procedural lava, effect shaders.
import * as THREE from 'three';

export const U = { time: { value: 0 }, lightMul: { value: 1 } };   // shared uniforms (updated by world update)

/* ---------- rock: MeshStandardMaterial + CC0 scanned rock mapped in world space + baked lava light (aLight), crust/wet/glow (aFx) ---------- */
// Triplanar (projected along the three world axes) so nothing stretches or stripes, whatever the mesh UVs are, and texel
// density stays even. <set>_a = albedo, <set>_n = RG normal + B occlusion (tools/bake_tex.py).
// aLight: vec3 lava light baked per vertex at load (soft bounce, dark falloff). aILight: same per instance.
// aFx.x crust (sulfur / ash coat), aFx.y wet/glassy (low roughness), aFx.z glow in cracks (>1 = solid glow tip)
export const ROCK_TEX = {};   // { basalt, cinder, flows }: { a, n, mean } set by world.js
export function rockMat(o = {}) {
  const set = o.set ? ROCK_TEX[o.set] : null;
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? 0xffffff, roughness: o.roughness ?? (set ? 0.9 : 1), metalness: 0, envMapIntensity: o.env ?? 0.5, flatShading: !!o.flat,
    normalMap: set ? null : (o.normalMap || null), normalScale: new THREE.Vector2(o.ns ?? 1.2, o.ns ?? 1.2)
  });
  const crust = new THREE.Color(o.crust ?? 0xd8b21a), glow = new THREE.Color(o.glow ?? 0xff5a10).multiplyScalar(o.glowI ?? 3);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uLightMul = U.lightMul;
    sh.uniforms.uCrust = { value: crust }; sh.uniforms.uCrust2 = { value: new THREE.Color(o.crust2 ?? 0x8a8478) }; sh.uniforms.uFringe = { value: new THREE.Color(o.fringe ?? 0x3a2a1c) }; sh.uniforms.uGlow = { value: glow }; sh.uniforms.uAsh = { value: o.ash ?? 0 }; sh.uniforms.uWetR = { value: o.wetR ?? 0.1 }; sh.uniforms.uRMin = { value: o.rMin ?? 0 };
    if (set) { sh.uniforms.tRA = { value: set.a }; sh.uniforms.tRN = { value: set.n }; sh.uniforms.uTile = { value: 1 / (o.tile ?? 3.2) }; sh.uniforms.uMean = { value: set.mean }; sh.uniforms.uNS = { value: o.ns ?? 1.0 }; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aLight; attribute vec3 aFx; varying vec3 vLight; varying vec3 vFx; varying vec3 vWn; varying vec3 vWp; varying float vUp;
#ifdef USE_INSTANCING
attribute vec3 aILight;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLight = aLight; vFx = aFx;
#ifdef USE_INSTANCING
vLight += aILight;
#endif`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
vWn = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz); vUp = vWn.y;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 w4 = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  w4 = instanceMatrix * w4;
#endif
  vWp = (modelMatrix * w4).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTime; uniform float uLightMul; uniform vec3 uCrust; uniform vec3 uGlow; uniform float uWetR; uniform float uRMin; uniform vec3 uCrust2; uniform vec3 uFringe;
varying vec3 vLight; varying vec3 vFx; varying vec3 vWn; varying vec3 vWp; varying float vUp; uniform float uAsh;
#ifdef TRI
uniform sampler2D tRA; uniform sampler2D tRN; uniform float uTile; uniform float uMean; uniform float uNS;
#endif`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float crackM = 0.0; float patM = 0.5; float rAO = 1.0; float macro = 1.0; vec3 rockN = vWn;
#ifdef TRI
{
  vec3 wn = normalize(vWn), w = wn * wn; w *= w * w; w /= (w.x + w.y + w.z);
  vec3 q = vWp * uTile, qx = dFdx(q), qy = dFdy(q), alb = vec3(0.0), nw = vec3(0.0); float ao = 0.0, sum = 0.0;
  if (w.x > 0.06) { vec3 n = textureGrad(tRN, q.zy, qx.zy, qy.zy).rgb; alb += textureGrad(tRA, q.zy, qx.zy, qy.zy).rgb * w.x; vec2 t = (n.xy * 2.0 - 1.0) * uNS; nw += vec3(wn.x, t.y + wn.y, t.x + wn.z) * w.x; ao += n.b * w.x; sum += w.x; }
  if (w.y > 0.06) { vec3 n = textureGrad(tRN, q.xz, qx.xz, qy.xz).rgb; alb += textureGrad(tRA, q.xz, qx.xz, qy.xz).rgb * w.y; vec2 t = (n.xy * 2.0 - 1.0) * uNS; nw += vec3(t.x + wn.x, wn.y, t.y + wn.z) * w.y; ao += n.b * w.y; sum += w.y; }
  if (w.z > 0.06) { vec3 n = textureGrad(tRN, q.xy, qx.xy, qy.xy).rgb; alb += textureGrad(tRA, q.xy, qx.xy, qy.xy).rgb * w.z; vec2 t = (n.xy * 2.0 - 1.0) * uNS; nw += vec3(t.x + wn.x, t.y + wn.y, wn.z) * w.z; ao += n.b * w.z; sum += w.z; }
  alb /= sum; rAO = ao / sum; rockN = normalize(nw);
  // one large-scale tap of the same scan breaks the repeat and gives lighter and darker flows
  vec2 mq = vec2(q.x + q.y * 0.61, q.z - q.y * 0.79) * 0.137;
  // read from a small mip (soft blobs only): a single flat projection must never carry detail, or it smears into stripes
  vec3 mc3 = (texture2D(tRA, mq, 4.0).rgb + texture2D(tRA, vec2(q.z + q.x * 0.53, q.y + q.x * 0.71) * 0.093 + 0.37, 4.0).rgb) * 0.5;
  macro = clamp(1.0 + (dot(mc3, vec3(0.2126, 0.7152, 0.0722)) / uMean - 1.0) * 2.4, 0.35, 2.0);
  diffuseColor.rgb *= alb * mix(1.0, macro, 0.55);
  patM = clamp(dot(alb, vec3(0.2126, 0.7152, 0.0722)) / uMean * 0.42 + (macro - 1.0) * 0.22, 0.0, 1.0);
  crackM = smoothstep(0.52, 0.22, rAO);
}
#endif
float crustK = smoothstep(0.06, 0.34, vFx.x * 1.15 - (1.0 - patM) * 0.62 - max(1.3 - macro, 0.0) * 0.45) * step(0.02, vFx.x);
vec3 crustC = uCrust * (0.25 + 1.1 * patM * patM) * (0.55 + 0.45 * rAO);
crustC = mix(crustC, uCrust2 * (0.3 + patM), smoothstep(0.5, 0.85, patM) * smoothstep(0.4, 0.9, vFx.x));
diffuseColor.rgb = mix(diffuseColor.rgb, crustC, crustK * 0.92);
diffuseColor.rgb = mix(diffuseColor.rgb, uFringe * (0.4 + patM), crustK * (1.0 - crustK) * 2.0 * step(0.02, vFx.x));
float ashK = uAsh * smoothstep(0.55, 0.92, rockN.y) * smoothstep(0.1, 0.7, rAO * 0.55 + macro * 0.3);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.088, 0.084, 0.08) * (0.55 + 0.9 * patM), ashK);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
// fresh glassy basalt near lava is patchy and glossy; weathered rock stays matte (never a uniform plastic sheen)
roughnessFactor = max(mix(roughnessFactor, uWetR, clamp(vFx.y, 0.0, 1.0) * (1.0 - crustK) * smoothstep(0.85, 1.5, macro) * rAO), uRMin);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef TRI
normal = normalize((viewMatrix * vec4(rockN, 0.0)).xyz);
#endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float nf = clamp(dot(normal, normalize((viewMatrix * vec4(vWn, 0.0)).xyz)), 0.0, 1.0);
  totalEmissiveRadiance += diffuseColor.rgb * vLight * uLightMul * 1.05 * (0.2 + 0.8 * nf * nf) * (0.15 + 0.85 * rAO) * mix(0.65, 1.25, smoothstep(0.6, 1.5, macro));
  float gk = max(crackM * smoothstep(0.12, 0.6, vFx.z) * smoothstep(1.0, 1.55, macro + vFx.z * 0.3), max(vFx.z - 1.0, 0.0));
  totalEmissiveRadiance += uGlow * gk * (0.35 + 0.65 * patM) * (0.86 + 0.14 * sin(uTime * 0.5 + vFx.z * 9.0 + macro * 3.0)) * (1.0 - crustK);
}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
reflectedLight.indirectDiffuse *= rAO; reflectedLight.indirectSpecular *= rAO * rAO; reflectedLight.directDiffuse *= mix(1.0, rAO, 0.6); reflectedLight.directSpecular *= rAO;`);
  };
  if (set) m.defines = Object.assign(m.defines || {}, { TRI: 1 });
  m.customProgramCacheKey = () => 'volc-rock2' + (set ? 't' : '');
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
  vHotK = smoothstep(0.45, 1.05, position.x) * (0.36 + 0.24 * sin(uTime * 0.15 + instanceMatrix[3].z * 0.7));   // mostly skinned over: only the front cracks glow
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
    wp.y += grow * exp(-dot(dd, dd) / (rad * rad)) * rad * 0.28;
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
  vec3 c = vec3(0.1, 0.003, 0.0) * smoothstep(0.04, 0.3, k);
  c = mix(c, vec3(0.55, 0.022, 0.001), smoothstep(0.25, 0.52, k));
  c = mix(c, vec3(1.7, 0.22, 0.008), smoothstep(0.48, 0.78, k));
  c = mix(c, vec3(3.0, 0.9, 0.08), smoothstep(0.76, 1.0, k));
  c = mix(c, vec3(3.8, 2.3, 0.75), smoothstep(1.0, 1.22, k));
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
  // a broad, very slow temperature field: whole reaches of the flow have gone dark while others are freshly torn open
  float nT = texture2D(uCN, p * 0.071 + vec2(0.29, 0.83) - uTime * vec2(0.0006, 0.0004)).b;
  float heat = (n1 * 0.55 + n2 * 0.45 - 0.5) * 2.6 + (nT - 0.5) * 1.5 + uHot + vBulge * 0.45 + vHotK * 0.5;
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
  heat += 0.26 * exp(-dot(rel + fd * 0.5, rel + fd * 0.5) * 9.0) - 0.22 * smoothstep(-0.2, 0.9, along);
  for (int i = 0; i < 3; i++) {      // burst gas dome: a slowly spreading bright ring that fades
    float fi = float(i), per = 7.0 + fi * 1.9, tt = uTime / per + fi * 0.37, cyc = floor(tt), ph = fract(tt);
    vec2 c = uLakeC.xz + (lh2(vec2(cyc, fi * 7.0 + 1.0)) - 0.5) * uLakeR * 1.1;
    float rad = 2.0 + 1.4 * lh2(vec2(fi, cyc)).x, dd = length(vW.xz - c);
    float k = smoothstep(0.62, 0.66, ph) * (1.0 - smoothstep(0.66, 0.95, ph));
    float rr = rad * (0.6 + (ph - 0.62) * 9.0);
    float torn = 0.55 + 0.9 * n2;
    heat = max(heat, k * exp(-(dd - rr) * (dd - rr) * 2.5) * 0.66 * torn);
    heat = max(heat, k * (1.0 - smoothstep(0.0, rad * 0.55, dd)) * 0.8 * torn);
  }
#endif
  heat = clamp(heat + (id - 0.5) * 0.22, 0.0, 1.0) * mix(0.4, 1.0, vEdge);     // young thin plates beside old cold rafts
  // seam: half-width grows with heat; temperature falls off across it, then seeps dull red under the thin crust beside it
  float h2 = heat * heat, w = 0.012 + 0.055 * heat + 0.55 * h2 * h2, x = d / w;
  // along one crack the temperature wanders: dull red for most of it, orange in places, yellow only at the hottest tears
  float along2 = texture2D(uCN, p * 1.9 + warp * 3.0 + uTime * vec2(0.0021, -0.0016)).b;
  float T = exp(-x * x * 1.3) * (0.34 + 0.7 * heat + (along2 - 0.5) * 0.85);
  T += 0.24 * exp(-x * 1.5) * heat;
  float molten = smoothstep(0.9, 1.08, heat + (n2 - 0.5) * 0.5);                                    // crust gone: open, flowing lava
  T = max(T, molten * (0.55 + 0.45 * h + (along2 - 0.5) * 1.1));
  T *= 0.88 + 0.24 * n2;
#ifdef TOE
  T = max(T, vHotK * smoothstep(0.55, 0.2, d) * 1.05);
#endif
#ifdef JET
  // ragged, torn jet: holes and dark clots rise slowly through it and it frays away toward the top (never a smooth spike)
  float j1 = texture2D(uCN, vec2(vP.y * 0.21, vP.x * 0.075 - uTime * 0.13)).b, j2 = texture2D(uCN, vec2(vP.y * 0.47 + 0.3, vP.x * 0.19 - uTime * 0.16)).b, hf = clamp(vP.x / 5.5, 0.0, 1.0);
  if (j1 * 0.55 + j2 * 0.45 < 0.3 + hf * 0.34) discard;
  T = 0.56 + (j2 - 0.5) * 1.9 + (1.0 - hf) * 0.22 + (h - 0.5) * 0.2;
#endif
#ifdef FALL
  // a narrow, fast flow: streaked along its length with torn rafts of dark crust riding on it
  vec2 sq = vec2(vP.x * 0.055 - uTime * uFlow.x * 1.0, vP.y * 0.62);
  float s1 = texture2D(uCN, sq + warp * 0.4).b, s2 = texture2D(uCN, sq * vec2(2.3, 2.1) - vec2(uTime * uFlow.x * 0.4, 0.0) + 0.41).b;
  float raft = smoothstep(0.46, 0.56, texture2D(uCN, sq * vec2(1.4, 0.9) + vec2(0.13, 0.57)).b + (1.0 - vEdge) * 0.3);
  T = clamp(uHot * 0.62 + (s1 - 0.5) * 1.5 + (s2 - 0.5) * 0.9, 0.12, 1.05) * (1.0 - raft * 0.78);
#endif
  vec3 hot = bb(T);
  // the skin: dark glassy basalt, wrinkles from the baked normal, lit by the vent glow, ambient, grazing reflection, moon
  vec3 cn2 = texture2D(uCN, p * 3.7 + warp * 2.0 + vec2(0.17, 0.71)).rgb;      // finer ropy wrinkles, close up
  vec3 N = normalize(vec3((cn.r - 0.5) * 2.0 + (cn2.r - 0.5) * 0.7, 1.0, (cn.g - 0.5) * 2.0 + (cn2.g - 0.5) * 0.7));
  vec3 V = normalize(cameraPosition - vW);
  float ndv = max(dot(N, V), 0.0), fres = pow(1.0 - ndv, 4.0);
  float old = smoothstep(0.25, 0.8, id) * (1.0 - heat);                           // old rafts: dusty, matte, greyer
  vec3 alb = mix(vec3(0.014, 0.0135, 0.015), vec3(0.062, 0.058, 0.056), old) * (0.55 + 0.9 * h) * (0.5 + n2);
  float gloss = (1.0 - old) * (0.35 + 0.65 * smoothstep(0.45, 0.7, h));          // silvery glass on rope crests
  float ao = 0.35 + 0.65 * smoothstep(0.15, 0.6, h);
  vec3 kd = uKeyPos - vW; float kl = length(kd); kd /= kl;
  float katt = 1.0 / (1.0 + kl * kl * 0.004);
  vec3 Hk = normalize(kd + V);
  vec3 crust = alb * (uAmb * ao + uKeyC * katt * max(dot(N, kd) * 0.8 + 0.2, 0.0));
  crust += uKeyC * katt * pow(max(dot(N, Hk), 0.0), 22.0) * gloss * 0.3;
  crust += uRefl * (fres + 0.12 * max(N.z * 0.5 + N.x * 0.5, 0.0)) * (0.25 + 0.95 * gloss) * ao;   // silvery glass sheen on the skin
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
    vertexShader: LAVA_VERT, fragmentShader: LAVA_FRAG, fog: true, side: o.lake ? THREE.FrontSide : THREE.DoubleSide, defines: o.lake ? { LAKE: 1 } : o.fall ? { FALL: 1 } : o.jet ? { JET: 1 } : o.column ? { COLUMN: 1 } : o.river ? { RIVER: 1 } : o.toe ? { TOE: 1 } : {}
  });
  m.uniforms.uTime = U.time; m.uniforms.uCA.value = LAVA_TEX.a; m.uniforms.uCN.value = LAVA_TEX.n;
  if (o.moon) m.uniforms.uMoonDir.value = o.moon;
  return m;
}

/* ---------- smoke and steam: a few big soft cards, eroded by slowly rolling noise and lit like a volume ---------- */
// one InstancedBufferGeometry quad per card; all motion in the vertex shader from uTime (no CPU updates).
// Cards are born already near full size, low behind the ground (faded by world height) and dissolve away: nothing inflates.
const SPRITE_VERT = `
attribute vec3 aOrigin; attribute vec4 aP; attribute vec4 aS; attribute vec3 aWarm; attribute vec3 aCool;
uniform float uTime; uniform vec3 uWind;
varying vec2 vC; varying vec2 vQ; varying float vA; varying vec3 vWarm; varying vec3 vCool; varying float vHotK; varying float vAge; varying float vH;
#include <common>
#include <fog_pars_vertex>
void main() {
  float life = aP.y, age = fract(uTime / life + aP.x);
  vec3 h = fract(vec3(aP.x * 17.31, aP.x * 31.77, aP.x * 7.13)) - 0.5;
  vec3 wp = aOrigin + h * aP.w * vec3(1.0, 0.25, 1.0) * (0.35 + age) + vec3(0.0, aP.z * life * (age - 0.3 * age * age), 0.0)
          + uWind * age * age * life + vec3(sin(uTime * 0.21 + aP.x * 20.0), 0.0, cos(uTime * 0.17 + aP.x * 13.0)) * age * aP.w * 0.3;
  float size = mix(mix(aS.x, aS.y, 0.45), aS.y, age);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  float rot = aP.x * 6.283 + age * 0.7 * sign(h.x);
  vec2 c = position.xy * 2.0;                                        // -1..1
  vec2 off = c * size * 0.5;
  mvPosition.xy += off;
  // world height of this corner: the card melts into whatever it rises from (no hard edge against the ground)
  float wy = wp.y + (vec4(off, 0.0, 0.0) * viewMatrix).y;
  vH = (wy - (aOrigin.y - 0.35)) / max(size * 0.2, 0.5);
  float dist = -mvPosition.z;
  vA = aS.w * smoothstep(0.0, 0.2, age) * (1.0 - smoothstep(0.5, 1.0, age)) * smoothstep(size * 0.3 + 0.6, size * 0.9 + 3.0, dist);
  vHotK = 1.0 - smoothstep(0.0, aS.z, age);
  vWarm = aWarm; vCool = aCool; vAge = age; vC = c;
  vec2 rc = vec2(c.x * cos(rot) - c.y * sin(rot), c.x * sin(rot) + c.y * cos(rot));
  vQ = rc * 0.27 + h.xy * 3.0;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SPRITE_FRAG = `
uniform sampler2D uTex; uniform float uTime; varying vec2 vC; varying vec2 vQ; varying float vA; varying vec3 vWarm; varying vec3 vCool; varying float vHotK; varying float vAge; varying float vH;
#include <common>
#include <fog_pars_fragment>
void main() {
  float r = length(vC);
  if (r > 1.0 || vH < 0.0) discard;
  vec2 roll = vec2(uTime * 0.006, -uTime * 0.011);
  float big = texture2D(uTex, vQ + roll).r;
  vec2 warp = vec2(big - 0.5) * 0.22;
  float fine = texture2D(uTex, vQ * 2.7 + warp - roll * 1.7).g;
  float n = big * 0.65 + fine * 0.35;
  float body = (1.0 - r * r);
  float d = smoothstep(0.02, 0.55, body * 0.9 + (n - 0.5) * 2.4 - vAge * 0.35);
  float a = d * vA * smoothstep(0.92, 0.62, r) * clamp(vH, 0.0, 1.0);
  if (a < 0.004) discard;
  // volume shading: thinner noise just below / above means this part faces the lava / the sky
  float nb = texture2D(uTex, vQ + roll + warp * 0.3 - vec2(vC.x * 0.0, 0.0) + vec2(0.0, -0.035)).r;
  float relief = clamp((big - nb) * 4.5 + 0.5, 0.0, 1.0);
  float under = clamp(0.62 - vC.y * 0.5 + (0.5 - relief) * 1.1, 0.0, 1.0);
  float top = clamp(0.45 + vC.y * 0.45 + (relief - 0.5) * 1.1, 0.0, 1.0);
  vec3 cool = vCool * (0.35 + 1.15 * top) * (0.75 + 0.5 * fine);
  vec3 warm = vWarm * (0.2 + 0.85 * under) * (0.65 + 0.7 * fine);
  gl_FragColor = vec4(mix(cool, warm, clamp(vHotK * (0.25 + 0.95 * under), 0.0, 1.0)), a);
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

/* ---------- soft glow around the hottest lava (stands in for bloom; steady, never pulses) ---------- */
// instanced cards pulled toward the eye along the view ray (same size on screen), so they do not cut hard into the ground
const HALO_VERT = `
attribute vec3 aPos; attribute vec2 aSize; attribute vec3 aCol; varying vec2 vC; varying vec3 vCol;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = viewMatrix * vec4(aPos, 1.0);
  float z = max(-mvPosition.z, 0.001);
  mvPosition.xy += position.xy * 2.0 * aSize;
  float pull = min(aSize.y * 0.8, z * 0.35);
  mvPosition.xyz *= (z - pull) / z;
  vC = position.xy * 2.0;
  vCol = aCol * smoothstep(aSize.y * 0.4, aSize.y * 1.8 + 3.0, z);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const HALO_FRAG = `
varying vec2 vC; varying vec3 vCol;
#include <common>
#include <fog_pars_fragment>
void main() {
  float r2 = dot(vC, vC); if (r2 > 1.0) discard;
  float a = (1.0 - r2); a *= a * a;
  vec3 col = vCol * a;
  #ifdef USE_FOG
  col *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth * 0.5);
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
export function haloMat() {
  return new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}

/* ---------- embers rising on the heat from the lava: each cools from orange to deep red as it climbs ---------- */
const EMBER_VERT = `
attribute vec4 aE; attribute float aSpread; uniform float uTime; uniform float uPx; varying float vB; varying float vK;
void main() {
  float life = aE.y, age = fract(uTime / life + aE.x);
  float a1 = aE.x * 137.0, a2 = aE.x * 71.0;
  vec3 p = position + vec3(sin(a1) * aSpread * fract(aE.x * 13.7), 0.0, cos(a2) * aSpread * fract(aE.x * 29.3));
  p.y += aE.z * life * (age - 0.25 * age * age);
  p.x += sin(uTime * 0.7 + a1 + age * 7.0) * (0.15 + age * 1.4) + age * age * life * -0.25;
  p.z += cos(uTime * 0.55 + a2 + age * 6.0) * (0.15 + age * 1.4);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vB = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.55, 1.0, age)) * (0.45 + 0.55 * fract(aE.x * 53.0)) * smoothstep(0.6, 1.8, -mv.z);
  vK = clamp(1.0 - age * (1.0 + aE.w), 0.0, 1.0);
  gl_PointSize = clamp((0.025 + 0.06 * aE.w * aE.w) * uPx / max(-mv.z, 0.1), 1.3, 8.0);
  gl_Position = projectionMatrix * mv;
}`;
const EMBER_FRAG = `varying float vB; varying float vK;
void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.08, d) * vB; if (a < 0.01) discard;
  vec3 c = mix(vec3(0.35, 0.012, 0.0), vec3(1.9, 0.33, 0.015), smoothstep(0.0, 0.55, vK)); c = mix(c, vec3(3.0, 1.5, 0.35), smoothstep(0.65, 1.0, vK));
  gl_FragColor = vec4(c * a, a); }`;
export function emberMat() {
  const m = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 750 } }, vertexShader: EMBER_VERT, fragmentShader: EMBER_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.uniforms.uTime = U.time; return m;
}

/* ---------- drifting motes: stray embers and ash flakes wrapped in a box around the rider ---------- */
const MOTE_VERT = `
attribute vec4 aE; uniform float uTime; uniform vec3 uCam; uniform float uBox; uniform float uDensity; uniform float uPx; uniform float uDir; uniform float uCool;
varying float vB; varying float vHot; varying vec2 vRot;
void main() {
  vec3 p = position * uBox;
  p.y += uTime * aE.y * uDir;
  p.x += sin(uTime * 0.3 + aE.x * 30.0) * 1.3 + uTime * 0.18; p.z += cos(uTime * 0.26 + aE.x * 17.0) * 1.3;
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float r = length(p - uCam);
  float life = fract(uTime * 0.05 * (0.6 + aE.y) + aE.x * 7.0);
  vB = step(aE.x, uDensity) * smoothstep(0.5, 1.6, -mv.z) * (1.0 - smoothstep(uBox * 0.32, uBox * 0.5, r)) * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.7, 1.0, life) * uCool);
  vHot = mix(aE.z, 1.0 - life, uCool);
  float an = aE.x * 50.0 + uTime * (0.2 + aE.z * 0.5); vRot = vec2(cos(an), sin(an));
  gl_PointSize = clamp(aE.w * uPx / max(-mv.z, 0.1), 1.2, 7.0);
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_FRAG = `
uniform vec3 uColor; uniform vec3 uColor2; varying float vB; varying float vHot; varying vec2 vRot;
void main() { vec2 q = gl_PointCoord - 0.5; q = vec2(q.x * vRot.x - q.y * vRot.y, q.x * vRot.y + q.y * vRot.x); q.y *= 1.9;   // flat tumbling flakes, not round dots
  float a = smoothstep(0.5, 0.18, length(q)) * vB; if (a < 0.01) discard;
  vec3 c = mix(uColor, uColor2, vHot);
  gl_FragColor = vec4(c * a, a); }`;
export function moteMat(o) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uCool: { value: o.cool ? 1 : 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: o.box ?? 34 }, uDensity: { value: 1 }, uPx: { value: o.px ?? 700 }, uDir: { value: o.dir ?? 1 },
      uColor: { value: new THREE.Color(...o.c1) }, uColor2: { value: new THREE.Color(...o.c2) } },
    vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false,
    premultipliedAlpha: true, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  m.uniforms.uTime = U.time; return m;
}

/* ---------- lava fountain clots: ragged molten gobs on ballistic arcs, dark skin forming as they fly ---------- */
const FOUNT_VERT = `
attribute vec4 aF; attribute vec4 aG; uniform float uTime; uniform vec3 uBase; varying float vT; varying vec3 vN; varying float vK; varying vec3 vO;
#include <common>
#include <fog_pars_vertex>
void main() {
  float per = aG.x, t = fract(uTime / per + aF.z) * per;
  float g = 7.0, vy = aF.y, vh = aF.w;
  vec3 c = uBase + vec3(aG.y, 0.0, aG.z) + vec3(cos(aF.x) * vh * t, vy * t - 0.5 * g * t * t, sin(aF.x) * vh * t);
  float tLand = 2.0 * vy / g;
  vT = t / tLand; float alive = step(t, tLand);
  vec3 vel = vec3(cos(aF.x) * vh, vy - g * t, sin(aF.x) * vh);
  // lumpy, never a capsule: each gob is squashed and bumped its own way and tumbles
  float sd = aF.x * 7.0 + aF.z * 31.0;
  float an = sd + t * (1.0 + fract(sd) * 2.0);
  vec3 q = position * (1.0 + 0.55 * sin(position.x * 4.1 + sd) * sin(position.y * 3.3 + sd * 1.7) * sin(position.z * 3.7 + sd * 2.3) + 0.25 * sin(position.x * 9.0 + position.z * 7.0 + sd));
  q.xy = mat2(cos(an), sin(an), -sin(an), cos(an)) * q.xy;
  vec3 pos = q * aG.w * alive * (1.0 - 0.4 * smoothstep(0.7, 1.0, vT));
  float sp = length(vel); vec3 vd = vel / max(sp, 0.001);
  pos += vd * dot(pos, vd) * min(sp * 0.14, 1.8);
  vN = normalize(normalMatrix * normalize(q)); vK = aG.w; vO = position * 2.3 + sd;
  vec4 mvPosition = viewMatrix * vec4(c + pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FOUNT_FRAG = `
varying float vT; varying vec3 vN; varying float vK; varying vec3 vO;
#include <common>
#include <fog_pars_fragment>
void main() {
  float cool = smoothstep(0.05, 0.95, vT) * (0.75 + 0.3 * vK * 4.0);
  float n = sin(vO.x * 2.1 + sin(vO.y * 3.0)) * sin(vO.y * 2.6 + sin(vO.z * 2.0)) * sin(vO.z * 2.3 + vO.x);
  float face = abs(vN.z);
  float k = clamp(1.04 - cool * 0.78 - smoothstep(-0.25, 0.3, n) * (0.15 + cool * 0.55) - (1.0 - face) * 0.14, 0.08, 1.0);
  vec3 col = vec3(0.025, 0.012, 0.01) + vec3(0.5, 0.025, 0.0) * smoothstep(0.15, 0.45, k) + vec3(1.5, 0.3, 0.012) * smoothstep(0.42, 0.72, k) + vec3(1.5, 1.0, 0.25) * smoothstep(0.76, 1.0, k);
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
uniform vec3 uHor; uniform vec3 uTop; uniform vec3 uGlowDir; uniform vec3 uGlowC; uniform float uK; uniform vec3 uMoon; uniform float uTime; uniform sampler2D uN; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.0);
  vec3 col = mix(uHor, uTop, pow(y, 0.55));
  float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.55, -0.76))) / 0.16, 2.0));
  vec2 bq = vec2(atan(d.z, d.x) * 0.95, d.y * 1.7);
  col += vec3(0.04, 0.045, 0.062) * band * smoothstep(0.3, 0.75, texture2D(uN, bq * 1.3).r * 0.6 + texture2D(uN, bq * 3.1).g * 0.4) * smoothstep(0.02, 0.2, y);
  // the moon: a lit sphere with dark seas and craters, partly veiled by thin ash cloud
  vec3 M = normalize(uMoon), mr = normalize(cross(M, vec3(0.0, 1.0, 0.0))), mu = cross(mr, M);
  float md = dot(d, M);
  float disc = 0.0; vec3 mc = vec3(0.0);
  if (md > 0.998) {
    vec2 q = vec2(dot(d, mr), dot(d, mu)) / 0.026; float rr = dot(q, q);
    if (rr < 1.0) {
      vec3 sn = vec3(q, sqrt(1.0 - rr));
      float lit = smoothstep(-0.04, 0.35, dot(sn, normalize(vec3(-0.62, 0.22, 0.75))));
      vec2 mq = q / (1.0 + sn.z * 0.6);
      float maria = smoothstep(0.42, 0.62, texture2D(uN, mq * 0.36 + 0.21).r);
      float crat = texture2D(uN, mq * 1.15 + 0.57).g;
      mc = vec3(0.62, 0.6, 0.56) * (1.0 - 0.42 * maria) * (0.72 + 0.56 * crat) * (0.6 + 0.4 * sn.z) * (0.03 + lit);
      disc = smoothstep(1.0, 0.9, rr);
    }
  }
  col = mix(col, mc + col, disc);
  col += vec3(0.04, 0.048, 0.064) * pow(max(md, 0.0), 220.0) + vec3(0.012, 0.015, 0.022) * pow(max(md, 0.0), 10.0);
  // drifting cloud and ash: grey-blue where the moon catches it, warm from below near the crater
  vec2 cq = d.xz / (y + 0.22);
  float c1 = texture2D(uN, cq * 0.21 + uTime * vec2(0.0016, 0.0005)).r, c2 = texture2D(uN, cq * 0.57 - uTime * vec2(0.0007, 0.0012)).g;
  float cloud = smoothstep(0.5, 0.78, c1 * 0.68 + c2 * 0.32) * smoothstep(-0.02, 0.14, d.y);
  float gd = max(dot(d, normalize(uGlowDir)), 0.0);
  vec3 cc = vec3(0.012, 0.014, 0.02) + vec3(0.09, 0.1, 0.13) * pow(max(md, 0.0), 14.0) + uGlowC * pow(gd, 3.0) * 0.55 * (1.0 - smoothstep(0.1, 0.65, y));
  col = mix(col, cc, cloud * 0.82);
  col += uGlowC * pow(gd, 6.0) * (0.4 + 0.6 * smoothstep(0.35, -0.05, d.y));
  gl_FragColor = vec4(col * uK, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function skyMat(noise) {
  const m = new THREE.ShaderMaterial({ uniforms: { uN: { value: noise }, uTime: { value: 0 }, uHor: { value: new THREE.Color(0.03, 0.036, 0.058) }, uTop: { value: new THREE.Color(0.003, 0.005, 0.014) }, uMoon: { value: new THREE.Vector3(-0.5, 0.42, 0.6) },
    uGlowDir: { value: new THREE.Vector3(0, 0.3, 1) }, uGlowC: { value: new THREE.Color(0.22, 0.06, 0.015) }, uK: { value: 1 } },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
  m.uniforms.uTime = U.time; return m;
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

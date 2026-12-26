// Red harvester ant (Pogonomyrmex barbatus). Meshes, maps and hairs are made in Blender by /tools-ant/ant_build.py
// (lofted anatomy -> sculpted high-poly -> baked normal / albedo*AO / gloss -> LODs -> combed hair strands).
// Legs, antennae, head and gaster are animated in the vertex shader, so a whole crowd is one instanced draw per LOD.
// Local space: +z forward (head), +y up, feet on y = 0. Worker length about 1.4 m (about 200x life size).
// Bodies are closed, opaque meshes wound outward (front faces out). The first export was inside-out, which culled the near wall
// of every body part and let the rider look through the ants; the .bin files are corrected. ant_nrm.png was baked against the old
// inward normals, hence normalScale (-1, -1). See NEEDS-FROM-ENGINE.md before rebuilding the assets.
import * as THREE from 'three';
const V = '?v=8.1';   // raise together with the site's key whenever a mesh or map changes

// ---- tiny loader for the binary mesh format written by ant_build.py: 'LIVM' u32 jsonLen json f32-attrs... indices
export async function loadMesh(url) {
  const b = await (await fetch(url + V)).arrayBuffer(), dv = new DataView(b), jl = dv.getUint32(4, true);
  if (dv.getUint32(0, true) !== 0x4d56494c) throw new Error('not a LIVM mesh: ' + url);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, jl))), g = new THREE.BufferGeometry(); let o = 8 + jl;
  for (const [name, size] of h.attrs) { g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(b, o, h.v * size), size)); o += h.v * size * 4; }
  g.setIndex(new THREE.BufferAttribute(h.index === 'u16' ? new Uint16Array(b, o, h.icount) : new Uint32Array(b, o, h.icount), 1));
  g.computeBoundingSphere(); g.boundingSphere.radius += 0.6; return g;
}
export function loadTex(url, srgb, renderer, repeat) {
  return new THREE.TextureLoader().loadAsync(url + V).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
}
export async function loadAntAssets(base, renderer) {
  const [lod0, lod1, lod2, queen, hair, col, nrm] = await Promise.all([loadMesh(base + 'ant_lod0.bin'), loadMesh(base + 'ant_lod1.bin'), loadMesh(base + 'ant_lod2.bin'),
    loadMesh(base + 'queen_lod0.bin'), loadMesh(base + 'ant_hair.bin'), loadTex(base + 'ant_col.png', true, renderer), loadTex(base + 'ant_nrm.png', false, renderer)]);
  return { lod0, lod1, lod2, queen, hair, col, nrm };
}

// ---- shared rig (GLSL). Instanced aAnim = (leg amplitude 0..1, leg phase in radians, antenna rate, antennation 0..1).
// The leg phase is integrated on the CPU per ant (crowd.js), so a change of walking speed can never make legs jump or race,
// and amplitude / antennation are eased values: every pose change is continuous. uFold = 1 folds the limbs (pupa).
const RIG = `
attribute vec3 aRig; attribute vec3 aPivot; attribute vec3 aPivot2; attribute vec4 aAnim;
uniform float uTime; uniform float uFold;
varying float vThin;
mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
void rig(inout vec3 p, inout vec3 n) {
  float rid = aRig.x, w = aRig.y, gz = aRig.z, meet = aAnim.w;
  float on = aAnim.x, ph = aAnim.y, seed = fract(aAnim.z * 7.31) * 6.2832;
  float bob = (0.006 * sin(2.0 * ph) - 0.004) * on;                 // the body dips with every step
  vThin = (rid > -0.5 && rid < 7.5) ? 1.0 : 0.0;
  if (rid > -0.5 && rid < 5.5) {                                     // legs: alternating tripod gait
    float sd = sign(aPivot.x); float pair = floor(rid / 2.0); float grp = mod(pair + (sd > 0.0 ? 0.0 : 1.0), 2.0);
    float lp = ph + grp * 3.14159;
    float sw = sin(lp) * (pair > 0.5 && pair < 1.5 ? 0.3 : 0.24) * on + (1.0 - on) * 0.025 * sin(uTime * 0.6 + seed * 3.0 + rid);
    vec3 q = p - aPivot;
    if (uFold > 0.5) { q.x *= 0.3; q.y = q.y * 0.4 - 0.05 * w; q.z = q.z * 0.55 - 0.08 * w; }
    mat3 R = rotY(-sw * sd); q = R * q; n = R * n;
    q.y += max(0.0, cos(lp)) * 0.055 * on * smoothstep(0.3, 0.9, w);
    p = aPivot + q; p.y += bob * (1.0 - smoothstep(0.1, 0.55, w));
    return;
  }
  p.y += bob;
  if (gz > 0.0) { vec3 c = vec3(0.0, 0.24, -0.27); float a = (0.035 * sin(ph * 2.0 + 1.0) * on + 0.025 * sin(uTime * 0.5 + seed)) * gz; mat3 R = rotX(a); p = c + R * (p - c); n = R * n; }
  if (rid > 5.5) {
    if (rid < 7.5) {                                                 // antennae: sweep at the socket, flex at the elbow
      float side = sign(aPivot.x); float t = uTime * aAnim.z + seed * 1.7 + side;
      float sweep = 0.22 * sin(t * 1.3) + 0.08 * sin(t * 3.7 + 1.0), nod = -0.04 + 0.13 * sin(t * 0.9 + 0.5), flex = 0.22 * sin(t * 2.3 + side);
      // antennation (two ants greeting): antennae reach forward and tap about once a second; blended in and out smoothly
      sweep = mix(sweep, 0.28 + 0.12 * sin(uTime * (4.2 + seed * 0.25) + side * 1.7 + seed), meet); nod = mix(nod, 0.42 + 0.1 * sin(uTime * (5.4 + seed * 0.3) + side + seed * 2.0), meet); flex = mix(flex, 0.35, meet);
      if (uFold > 0.5) { sweep = -0.9; nod = 1.0; flex = 0.6; }
      mat3 Re = rotX(flex * step(0.5, w)); p = aPivot2 + Re * (p - aPivot2); n = Re * n;
      mat3 Rs = rotY(sweep * side) * rotX(nod); p = aPivot + Rs * (p - aPivot); n = Rs * n;
    }
    // head turns: slow looks around, steadier while walking, still while touching antennae
    vec3 neck = vec3(0.0, 0.245, 0.30);
    float hy = (0.12 * sin(uTime * 0.41 + seed * 2.1) + 0.05 * sin(uTime * 1.13 + seed)) * (1.0 - 0.6 * on) * (1.0 - 0.7 * meet);
    float hp = 0.06 * sin(uTime * 0.29 + seed) + 0.12 * meet;
    mat3 Rh = rotY(hy) * rotX(hp); p = neck + Rh * (p - neck); n = Rh * n;
  }
}`;

function commonUniforms(o) {
  return { uTime: o.uTime || { value: 0 }, uFold: { value: o.fold || 0 }, uRim: { value: 0.4 }, uFuzz: { value: o.fuzz || 0 }, uFill: { value: o.fill || 0.14 }, uRimCol: { value: new THREE.Color(o.rimCol || 0xffd7a0) },
    uSunDir: o.sunDir || { value: new THREE.Vector3(0.8, 0.34, -0.5).normalize() }, uSunI: o.sunI || { value: 1 }, uPale: { value: o.pale || 0 } };
}

// Chitin: baked albedo*AO (rgb) + gloss (a), baked normal map, clearcoat, warm translucency on thin parts when backlit.
// o.hero: physical material with a clearcoat lobe (guide, avatar, queen, close-up ants). Crowd ants use the standard model:
// one specular lobe, far cheaper per pixel, and they are never close enough for the coat to read.
export function antMaterial(o = {}) {
  const base = { map: o.col, normalMap: o.nrm || null, normalScale: new THREE.Vector2(-1, -1), roughness: 0.5, metalness: 0, envMap: o.envMap || null, envMapIntensity: 0.5, vertexColors: !!o.vertexColors };
  const m = o.hero ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.2 }) : new THREE.MeshStandardMaterial(base);
  const U = commonUniforms(o); m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + RIG)
      .replace('#include <begin_vertex>', 'vec3 transformed = rp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 rp = position; rig(rp, objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uRim; uniform float uFuzz; uniform vec3 uRimCol; uniform vec3 uSunDir; uniform float uSunI; uniform float uPale; uniform float uFill; varying float vThin; float gGloss;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
gGloss = diffuseColor.a; diffuseColor.a = 1.0; diffuseColor.rgb *= 0.95;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.85, 0.76) * (0.8 + 0.4 * diffuseColor.r), uPale);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(0.86, 0.34, smoothstep(0.15, 0.85, gGloss));`)
      .replace('#include <lights_physical_fragment>', o.hero ? `#include <lights_physical_fragment>
material.clearcoat = 0.3 * smoothstep(0.55, 0.8, gGloss) * (1.0 - 0.6 * uPale); material.clearcoatRoughness = mix(0.5, 0.22, gGloss);` : '#include <lights_physical_fragment>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 vv = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(vv, normal), 0.0, 1.0), 3.0);
  vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  float back = pow(max(dot(-vv, L), 0.0), 6.0) * vThin;            // light shining through thin legs and antennae
  totalEmissiveRadiance += uRimCol * fr * uRim * 0.25 + vec3(0.7, 0.46, 0.2) * pow(fr, 1.6) * uFuzz * (0.04 + 0.46 * uSunI) + diffuseColor.rgb * vec3(1.0, 0.45, 0.2) * back * 1.6 * uSunI + diffuseColor.rgb * uFill * (1.0 - uSunI); }   // underground: a soft fill on the whole body, little edge glow, so ants read as solid`);
  };
  m.customProgramCacheKey = () => 'liv-ant3' + (o.hero ? 'h' : 's');
  return m;
}

// Hair: view-facing ribbons along combed strands, alpha-to-coverage (no sorting), Kajiya-Kay style highlight along the strand.
export function hairMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.color || 0xa87436, roughness: 0.55, metalness: 0, envMap: o.envMap || null, envMapIntensity: 0.6, side: THREE.DoubleSide, alphaToCoverage: true });
  const U = commonUniforms(o); m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + RIG + `
attribute vec3 aTan; attribute vec4 aHair; attribute float aHK; varying vec2 vH; varying vec3 vTW; varying vec3 vWH; varying float vHA;`)
      .replace('#include <beginnormal_vertex>', `vec3 rp = position; vec3 tl = aTan; rig(rp, tl);
mat4 IM = modelMatrix;
#ifdef USE_INSTANCING
IM = modelMatrix * instanceMatrix;
#endif
mat3 M3 = mat3(IM); vec3 wp = (IM * vec4(rp, 1.0)).xyz; vec3 tw = normalize(M3 * tl); vec3 vw = normalize(cameraPosition - wp);
vec3 sw = normalize(cross(tw, vw)); float s2 = dot(M3[0], M3[0]);
// a strand is never drawn thinner than about 1.5 pixels (it fades instead), so hair cannot shimmer; aHK fades a whole coat
float sc = sqrt(s2), wdt = aHair.z * (1.0 - aHair.y) * sc, wMin = distance(cameraPosition, wp) * 0.0016, wUse = max(wdt, wMin);
vHA = aHK * min(1.0, wdt / wUse + 0.2);
rp += (transpose(M3) * sw) / s2 * wUse / sc * aHair.x;
vec3 objectNormal = (transpose(M3) * normalize(cross(sw, tw))) / s2;
vH = aHair.xy; vTW = tw; vWH = wp;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = rp;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uSunDir; uniform float uSunI; varying vec2 vH; varying vec3 vTW; varying vec3 vWH; varying float vHA;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb *= mix(0.5, 1.1, vH.y);
diffuseColor.a = clamp((1.0 - vH.x * vH.x) * 1.4, 0.0, 1.0) * (1.0 - smoothstep(0.6, 1.0, vH.y)) * 0.9 * vHA;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 V = normalize(cameraPosition - vWH); vec3 H = normalize(uSunDir + V); float th = dot(vTW, H);
  float kk = pow(sqrt(max(0.0, 1.0 - th * th)), 90.0); float back = pow(max(dot(-V, uSunDir), 0.0), 6.0);
  totalEmissiveRadiance += (vec3(1.0, 0.86, 0.6) * kk * 0.3 + diffuseColor.rgb * vec3(1.2, 0.8, 0.4) * back * 1.6) * uSunI; }`)
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);');
  };
  m.customProgramCacheKey = () => 'liv-hair3';
  return m;
}

// Every nth strand of a hair set (a strand is one connected ribbon; a new one starts where the root parameter drops back to 0).
export function thinHair(base, keep = 3) {
  const g = new THREE.BufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  const ix = base.index.array, H = base.attributes.aHair.array, sid = new Int32Array(H.length / 4), out = []; let strand = -1, last = 2;
  for (let v = 0; v < sid.length; v++) { const y = H[v * 4 + 1]; if (y < last - 1e-6 && y < 1e-6 && last > 1e-6) strand++; sid[v] = Math.max(0, strand); last = y; }
  for (let t = 0; t < ix.length; t += 3) if (sid[ix[t]] % keep === 0) out.push(ix[t], ix[t + 1], ix[t + 2]);
  g.setIndex(out); g.boundingSphere = base.boundingSphere; return g;
}
// Each instanced mesh needs its own aAnim buffer; wrap the shared vertex buffers in a fresh geometry.
export function instanceGeo(base, count, anim, fade) {
  const g = new THREE.BufferGeometry();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.setIndex(base.index); g.boundingSphere = base.boundingSphere;
  g.setAttribute('aAnim', anim || new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
  if (base.attributes.aHair) g.setAttribute('aHK', fade || new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1));
  return g;
}

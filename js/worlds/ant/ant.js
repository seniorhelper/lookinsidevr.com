// Red harvester ant (Pogonomyrmex barbatus). Meshes, maps and hairs are made in Blender by /tools-ant/ant_build.py
// (lofted anatomy -> sculpted high-poly -> baked normal / albedo*AO / gloss -> LODs -> combed hair strands).
// Legs, antennae, head and gaster are animated in the vertex shader, so a whole crowd is one instanced draw per LOD.
// Local space: +z forward (head), +y up, feet on y = 0. Worker length about 1.4 m (about 200x life size).
import * as THREE from 'three';

// ---- tiny loader for the binary mesh format written by ant_build.py: 'LIVM' u32 jsonLen json f32-attrs... indices
export async function loadMesh(url) {
  const b = await (await fetch(url)).arrayBuffer(), dv = new DataView(b), jl = dv.getUint32(4, true);
  if (dv.getUint32(0, true) !== 0x4d56494c) throw new Error('not a LIVM mesh: ' + url);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, jl))), g = new THREE.BufferGeometry(); let o = 8 + jl;
  for (const [name, size] of h.attrs) { g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(b, o, h.v * size), size)); o += h.v * size * 4; }
  g.setIndex(new THREE.BufferAttribute(h.index === 'u16' ? new Uint16Array(b, o, h.icount) : new Uint32Array(b, o, h.icount), 1));
  g.computeBoundingSphere(); g.boundingSphere.radius += 0.6; return g;
}
export function loadTex(url, srgb, renderer, repeat) {
  return new THREE.TextureLoader().loadAsync(url).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
}
export async function loadAntAssets(base, renderer) {
  const [lod0, lod1, lod2, queen, hair, col, nrm] = await Promise.all([loadMesh(base + 'ant_lod0.bin'), loadMesh(base + 'ant_lod1.bin'), loadMesh(base + 'ant_lod2.bin'),
    loadMesh(base + 'queen_lod0.bin'), loadMesh(base + 'ant_hair.bin'), loadTex(base + 'ant_col.png', true, renderer), loadTex(base + 'ant_nrm.png', false, renderer)]);
  return { lod0, lod1, lod2, queen, hair, col, nrm };
}

// ---- shared rig (GLSL). Instanced aAnim = (gait rad/s, phase, antenna rate, mode). mode 1 = antennation, 3 = folded pupa.
const RIG = `
attribute vec3 aRig; attribute vec3 aPivot; attribute vec3 aPivot2; attribute vec4 aAnim;
uniform float uWalk; uniform float uTime; uniform float uFold;
varying float vThin;
mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
void rig(inout vec3 p, inout vec3 n) {
  float rid = aRig.x, w = aRig.y, gz = aRig.z, mode = aAnim.w + uFold * 3.0;
  float on = step(0.001, aAnim.x);
  float ph = uWalk * aAnim.x + aAnim.y;
  float bob = (0.006 * sin(2.0 * ph) - 0.004) * on;                 // the body dips with every step
  vThin = (rid > -0.5 && rid < 7.5) ? 1.0 : 0.0;
  if (rid > -0.5 && rid < 5.5) {                                     // legs: alternating tripod gait
    float sd = sign(aPivot.x); float pair = floor(rid / 2.0); float grp = mod(pair + (sd > 0.0 ? 0.0 : 1.0), 2.0);
    float lp = ph + grp * 3.14159;
    float sw = sin(lp) * (pair > 0.5 && pair < 1.5 ? 0.3 : 0.24) * on + (1.0 - on) * 0.025 * sin(uTime * 0.6 + aAnim.y * 3.0 + rid);
    vec3 q = p - aPivot;
    if (mode > 2.5) { q.x *= 0.3; q.y = q.y * 0.4 - 0.05 * w; q.z = q.z * 0.55 - 0.08 * w; }
    mat3 R = rotY(-sw * sd); q = R * q; n = R * n;
    q.y += max(0.0, cos(lp)) * 0.055 * on * smoothstep(0.3, 0.9, w);
    p = aPivot + q; p.y += bob * (1.0 - smoothstep(0.1, 0.55, w));
    return;
  }
  p.y += bob;
  if (gz > 0.0) { vec3 c = vec3(0.0, 0.24, -0.27); float a = (0.035 * sin(ph * 2.0 + 1.0) * on + 0.025 * sin(uTime * 0.5 + aAnim.y)) * gz; mat3 R = rotX(a); p = c + R * (p - c); n = R * n; }
  if (rid > 5.5) {
    if (rid < 7.5) {                                                 // antennae: sweep at the socket, flex at the elbow
      float side = sign(aPivot.x); float t = uTime * aAnim.z + aAnim.y * 1.7 + side;
      float sweep = 0.22 * sin(t * 1.3) + 0.08 * sin(t * 3.7 + 1.0), nod = -0.04 + 0.13 * sin(t * 0.9 + 0.5), flex = 0.22 * sin(t * 2.3 + side);
      if (mode > 0.5 && mode < 1.5) { sweep = 0.28 + 0.16 * sin(uTime * 9.0 + side * 1.7); nod = 0.42 + 0.14 * sin(uTime * 12.0 + side); flex = 0.35; }
      if (mode > 2.5) { sweep = -0.9; nod = 1.0; flex = 0.6; }
      mat3 Re = rotX(flex * step(0.5, w)); p = aPivot2 + Re * (p - aPivot2); n = Re * n;
      mat3 Rs = rotY(sweep * side) * rotX(nod); p = aPivot + Rs * (p - aPivot); n = Rs * n;
    }
    // head turns: slow looks around, steadier while walking, still while touching antennae
    vec3 neck = vec3(0.0, 0.245, 0.30);
    float hy = (0.12 * sin(uTime * 0.41 + aAnim.y * 2.1) + 0.05 * sin(uTime * 1.13 + aAnim.y)) * (1.0 - 0.6 * on) * (mode > 0.5 ? 0.3 : 1.0);
    float hp = 0.06 * sin(uTime * 0.29 + aAnim.y) + (mode > 0.5 && mode < 1.5 ? 0.12 : 0.0);
    mat3 Rh = rotY(hy) * rotX(hp); p = neck + Rh * (p - neck); n = Rh * n;
  }
}`;

function commonUniforms(o) {
  return { uWalk: { value: 0 }, uTime: o.uTime || { value: 0 }, uFold: { value: o.fold || 0 }, uRim: { value: 0.4 }, uFuzz: { value: o.fuzz || 0 }, uRimCol: { value: new THREE.Color(o.rimCol || 0xffd7a0) },
    uSunDir: o.sunDir || { value: new THREE.Vector3(0.8, 0.34, -0.5).normalize() }, uSunI: o.sunI || { value: 1 }, uPale: { value: o.pale || 0 } };
}

// Chitin: baked albedo*AO (rgb) + gloss (a), baked normal map, clearcoat, warm translucency on thin parts when backlit.
export function antMaterial(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ map: o.col, normalMap: o.nrm || null, normalScale: new THREE.Vector2(1, 1), roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.2,
    envMap: o.envMap || null, envMapIntensity: 0.5, vertexColors: !!o.vertexColors });
  const U = commonUniforms(o); m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + RIG)
      .replace('#include <begin_vertex>', 'vec3 transformed = rp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 rp = position; rig(rp, objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uRim; uniform float uFuzz; uniform vec3 uRimCol; uniform vec3 uSunDir; uniform float uSunI; uniform float uPale; varying float vThin; float gGloss;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
gGloss = diffuseColor.a; diffuseColor.a = 1.0; diffuseColor.rgb *= 0.95;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.85, 0.76) * (0.8 + 0.4 * diffuseColor.r), uPale);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(0.86, 0.34, smoothstep(0.15, 0.85, gGloss));`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.clearcoat = 0.3 * smoothstep(0.55, 0.8, gGloss) * (1.0 - 0.6 * uPale); material.clearcoatRoughness = mix(0.5, 0.22, gGloss);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 vv = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(vv, normal), 0.0, 1.0), 3.0);
  vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  float back = pow(max(dot(-vv, L), 0.0), 6.0) * vThin;            // light shining through thin legs and antennae
  totalEmissiveRadiance += uRimCol * fr * uRim * 0.25 + vec3(0.7, 0.46, 0.2) * pow(fr, 1.6) * uFuzz * (0.15 + 0.35 * uSunI) + diffuseColor.rgb * vec3(1.0, 0.45, 0.2) * back * 1.6 * uSunI; }`);
  };
  m.customProgramCacheKey = () => 'liv-ant2';
  return m;
}

// Hair: view-facing ribbons along combed strands, alpha-to-coverage (no sorting), Kajiya-Kay style highlight along the strand.
export function hairMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.color || 0xa87436, roughness: 0.55, metalness: 0, envMap: o.envMap || null, envMapIntensity: 0.6, side: THREE.DoubleSide, alphaToCoverage: true });
  const U = commonUniforms(o); m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + RIG + `
attribute vec3 aTan; attribute vec4 aHair; varying vec2 vH; varying vec3 vTW; varying vec3 vWH;`)
      .replace('#include <beginnormal_vertex>', `vec3 rp = position; vec3 tl = aTan; rig(rp, tl);
mat4 IM = modelMatrix;
#ifdef USE_INSTANCING
IM = modelMatrix * instanceMatrix;
#endif
mat3 M3 = mat3(IM); vec3 wp = (IM * vec4(rp, 1.0)).xyz; vec3 tw = normalize(M3 * tl); vec3 vw = normalize(cameraPosition - wp);
vec3 sw = normalize(cross(tw, vw)); float s2 = dot(M3[0], M3[0]);
float wdt = aHair.z * (1.0 - aHair.y);
rp += (transpose(M3) * sw) / s2 * wdt * aHair.x;
vec3 objectNormal = (transpose(M3) * normalize(cross(sw, tw))) / s2;
vH = aHair.xy; vTW = tw; vWH = wp;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = rp;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uSunDir; uniform float uSunI; varying vec2 vH; varying vec3 vTW; varying vec3 vWH;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb *= mix(0.5, 1.1, vH.y);
diffuseColor.a = clamp((1.0 - vH.x * vH.x) * 1.4, 0.0, 1.0) * (1.0 - smoothstep(0.6, 1.0, vH.y)) * 0.9;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 V = normalize(cameraPosition - vWH); vec3 H = normalize(uSunDir + V); float th = dot(vTW, H);
  float kk = pow(sqrt(max(0.0, 1.0 - th * th)), 90.0); float back = pow(max(dot(-V, uSunDir), 0.0), 6.0);
  totalEmissiveRadiance += (vec3(1.0, 0.86, 0.6) * kk * 0.3 + diffuseColor.rgb * vec3(1.2, 0.8, 0.4) * back * 1.6) * uSunI; }`)
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);');
  };
  m.customProgramCacheKey = () => 'liv-hair2';
  return m;
}

// Each instanced mesh needs its own aAnim buffer; wrap the shared vertex buffers in a fresh geometry.
export function instanceGeo(base, count, anim) {
  const g = new THREE.BufferGeometry();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.setIndex(base.index); g.boundingSphere = base.boundingSphere;
  g.setAttribute('aAnim', anim || new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
  return g;
}

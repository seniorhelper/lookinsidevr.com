// The shared water of the reef world. Every material (rock, coral, sand, fish) goes through patchWater(), so everything
// sits in the same water: colour is lost with depth and with viewing distance (red first, then green), haze takes the
// colour of the light scattered into the line of sight (bright towards the sun, deep blue looking down and out), and the
// sun is focused by the waves into moving caustics.
//
// Use:  import { patchWater } from '../water-glsl.js';
//       patchWater(material, W);                                  // any MeshStandard/Physical/Lambert/Basic material
//       patchWater(material, W, { key:'fish', uniforms:{...}, vertexHead:'...', vertex:'/* edit `transformed`, vec3 */',
//                                 normal:'/* edit objectNormal */', fragmentHead:'...', color:'/* edit diffuseColor */',
//                                 light:'/* edit col (linear light leaving the surface) before the water */', back:0.35, caustics:1, gloss:0.25 });
//   W = the uniforms object made by waterUniforms(uTime, causticsTexture); buildLife receives the same object as env.W.
//   Lights (one sun, one hemisphere, scene.environment) are in the scene already: do not add lights or fog.
// ShaderMaterials: put GLSL_WATER in the fragment shader, merge W into the uniforms and call
//   color = applyWater(color, worldPos)  or  applyWater(color, worldPos, worldNormal)   (linear light, before tone mapping).
// Vertex shaders: GLSL_SURGE gives vec3 waterSurge(vec3 worldPos, float phase): metres of sway for a tip that is fully soft.

import * as THREE from 'three';

export function waterUniforms(uTime, cauTex) {
  return {
    uTime, uCauTex: { value: cauTex },
    uSun: { value: new THREE.Vector3(0.34, 0.9, -0.27).normalize() },
    uKd: { value: new THREE.Vector3(0.040, 0.0120, 0.0090) },     // light lost per metre of depth (as a white-balanced dive camera sees it)
    uKv: { value: new THREE.Vector3(0.190, 0.098, 0.082) },       // light lost per metre of viewing distance: red goes first, then green (about 22 m visibility)
    uMelt: { value: new THREE.Vector2(16, 29) },                  // metres: past x the last contrast fades, at y a thing IS the water colour. Nothing may be switched on, off or resized nearer than y
    uScatH: { value: new THREE.Vector3(0.014, 0.150, 0.285) },    // scattered light looking level, just under the surface
    uScatU: { value: new THREE.Vector3(0.100, 0.470, 0.640) },    // looking up
    uScatD: { value: new THREE.Vector3(0.002, 0.030, 0.085) },    // looking down
    uCauK: { value: 1 },                                          // caustics strength
    uTorch: { value: 0 }, uTorchDir: { value: new THREE.Vector3(0, 0, -1) },
    uSurge: { value: new THREE.Vector4(1, 0, 0.25, 0.22) }        // xy = direction (x,z), z = steady lean, w = back-and-forth size (m)
  };
}

export const GLSL_SURGE = /* glsl */`
#ifndef WATER_SURGE
#define WATER_SURGE
uniform float uTime; uniform vec4 uSurge;
// one slow swell (about 7 s) that travels across the reef, a longer one under it, and a small eddy that differs per plant
vec3 waterSurge(vec3 p, float phase){
  float w = dot(p.xz, uSurge.xy);
  float s = sin(uTime*0.90 - w*0.22 + phase*0.6) + 0.45*sin(uTime*0.37 - w*0.09 + 1.7);
  float e = sin(uTime*1.7 + phase*6.283 + p.x*1.3 + p.y*2.1), g = cos(uTime*1.3 + phase*4.1 + p.z*1.7);
  vec2 d = uSurge.xy*(uSurge.z*0.35 + s*uSurge.w) + vec2(-uSurge.y, uSurge.x)*e*0.035 + uSurge.xy*g*0.02;
  return vec3(d.x, -0.35*dot(d, d), d.y);
}
#endif
`;
// the same field on the CPU (out = [x, y, z] metres)
export function surgeAt(W, x, y, z, phase, out) {
  const t = W.uTime.value, s4 = W.uSurge.value, w = x * s4.x + z * s4.y;
  const s = Math.sin(t * 0.9 - w * 0.22 + phase * 0.6) + 0.45 * Math.sin(t * 0.37 - w * 0.09 + 1.7);
  const e = Math.sin(t * 1.7 + phase * 6.283 + x * 1.3 + y * 2.1), g = Math.cos(t * 1.3 + phase * 4.1 + z * 1.7);
  const a = s4.z * 0.35 + s * s4.w + g * 0.02; out[0] = s4.x * a - s4.y * e * 0.035; out[2] = s4.y * a + s4.x * e * 0.035;
  out[1] = -0.35 * (out[0] * out[0] + out[2] * out[2]); return out;
}

export const GLSL_WATER = /* glsl */`
#ifndef WATER_GLSL
#define WATER_GLSL
#ifndef WATER_SURGE
uniform float uTime;
#endif
uniform sampler2D uCauTex; uniform vec3 uSun, uKd, uKv, uScatH, uScatU, uScatD, uTorchDir; uniform float uCauK, uTorch; uniform vec2 uMelt;
// light scattered towards the eye along an endless line of sight; d = view direction, eyeDepth in metres
vec3 waterScatter(vec3 d, float eyeDepth){
  float y = d.y;
  vec3 c = y > 0.0 ? mix(uScatH, uScatU, pow(y, 1.35)) : mix(uScatH, uScatD, pow(-y, 0.62));
  float s = max(dot(d, uSun), 0.0); float s2 = s*s;
  c += uScatU * (0.30*s2*s2 + 0.35*pow(s, 24.0)) * smoothstep(-0.25, 0.6, y);       // the glow around the sun
  vec2 h = normalize(d.xz + 1e-5); c *= 1.0 + 0.16*dot(h, normalize(uSun.xz))*(1.0 - abs(y));   // brighter on the sunny side
  return c * exp(-uKd*vec3(1.0, 2.3, 1.5)*max(eyeDepth, 0.0));
}
// sun focused by waves: 1 = plain sunlight, about 0.6 between the lines and 2 in them; n = world normal
float waterCaustics(vec3 wp, vec3 n){
  float dep = max(-wp.y, 0.0); vec2 p = wp.xz + uSun.xz/uSun.y*dep; float b = min(dep*0.09, 2.2);
  vec2 dr = vec2(uTime*0.021, uTime*0.013);
  float a = texture2D(uCauTex, p*0.23 + dr, b).r, c = texture2D(uCauTex, mat2(0.819,0.574,-0.574,0.819)*p*0.171 - dr*1.2 + 0.37, b).r;
  float m = min(a, c);
  float k = uCauK*exp(-dep*0.055)*smoothstep(0.05, 0.75, dot(n, uSun));
  return 1.0 + k*(m*3.4 - 0.62);
}
vec3 applyWater(vec3 col, vec3 wp, vec3 n){
  vec3 v = wp - cameraPosition; float dist = length(v); v /= max(dist, 1e-3);
  float dep = max(-wp.y, 0.0);
  vec3 lit = exp(-uKd*dep)*waterCaustics(wp, n);
  float cone = smoothstep(0.86, 0.985, dot(v, uTorchDir));
  lit += uTorch*cone*vec3(1.25, 1.1, 0.95)*3.0/(1.0 + dist*dist*0.10);
  vec3 T = exp(-uKv*dist)*(1.0 - smoothstep(uMelt.x, uMelt.y, dist));      // everything has melted into the blue before it is culled
  return col*lit*T + waterScatter(v, max(-cameraPosition.y, 0.0))*(1.0 - T);
}
vec3 applyWater(vec3 col, vec3 wp){ vec3 n = normalize(cross(dFdx(wp), dFdy(wp))); return applyWater(col, wp, n); }
#endif
`;

// Adds the shared water to a three.js material. Materials with the same `key` share one shader program (keep keys few).
export function patchWater(mat, W, o = {}) {
  mat.fog = false; mat.dithering = true;
  const back = o.back || 0;                                        // thin things let light through (leaves, fins, soft coral)
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, W, o.uniforms || {});
    let v = sh.vertexShader, f = sh.fragmentShader;
    v = v.replace('#include <common>', '#include <common>\nvarying vec3 vWaterP;\n' + GLSL_SURGE + (o.vertexHead || ''));
    if (o.normal) v = v.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.normal);
    if (o.vertex) v = v.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vertex);
    v = v.replace('#include <project_vertex>', '#include <project_vertex>\n vWaterP = cameraPosition + (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;');
    f = f.replace('#include <common>', '#include <common>\nvarying vec3 vWaterP;\n' + GLSL_SURGE + GLSL_WATER + (o.fragmentHead || ''));
    if (o.color) f = f.replace('#include <alphatest_fragment>', o.color + '\n#include <alphatest_fragment>');
    f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= ' + (o.gloss ?? 0.25).toFixed(3) + ';');      // wet things under water have almost no shine: water and skin bend light nearly alike
    if (o.fade) { sh.uniforms.uFd = o.fade; f = f.replace('#include <common>', '#include <common>\nuniform vec2 uFd;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (uFd.y*(fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - uFd.x) > 0.0) discard;'); }   // soft dither while a stretch changes detail
    const lit = /void main[\s\S]*#include <normal_fragment_begin>/.test(f);
    f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    { vec3 col = gl_FragColor.rgb; ${lit ? 'vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);' : 'vec3 wN = vec3(0.0, 1.0, 0.0);'}
      ${back ? `{ float bk = max(dot(-wN, uSun), 0.0), vw = max(dot(normalize(vWaterP - cameraPosition), uSun), 0.0); col += diffuseColor.rgb * ${back.toFixed(3)} * (bk*0.9 + 0.8*vw*vw*vw); }` : ''}
      ${o.light || ''}
      gl_FragColor.rgb = applyWater(col, vWaterP, ${o.caustics === 0 ? 'vec3(0.0, -1.0, 0.0)' : (back ? 'normalize(mix(wN, vec3(0.0, 1.0, 0.0), 0.5))' : 'wN')}); }`);
    sh.vertexShader = v; sh.fragmentShader = f; if (o.onCompile) o.onCompile(sh);
  };
  const key = 'reefwater|' + (o.key || 'plain') + '|' + back + '|' + (o.caustics === 0 ? 0 : 1) + '|' + (o.gloss ?? 0.25) + (o.fade ? '|fade' : '');
  mat.customProgramCacheKey = () => key;
  return mat;
}

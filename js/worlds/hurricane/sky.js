// Sky dome and ocean. Both read the same "mood" uniforms (set every frame from a table along the ride), so the sea
// reflects exactly the sky you see. No textures are redrawn per frame. Everything moves slowly.
import * as THREE from 'three';

// shared sky colour: horizon -> zenith gradient, a soft glow around the sun, and a bright limb below the horizon
// when the sea is bent away (the "high above the storm" set).
export const SKY_GLSL = `
uniform vec3 uSunDir; uniform vec3 uSkyZen; uniform vec3 uSkyHor; uniform vec3 uSunGlow; uniform float uLimb;
vec3 skyCol(vec3 d){
  float h = d.y;
  vec3 c = mix(uSkyHor, uSkyZen, pow(smoothstep(-0.02, 0.62, h), 0.75));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunGlow * (pow(s, 5.0) * 0.32 + pow(s, 40.0) * 0.45);
  c = mix(c, uSkyHor * 1.08, (1.0 - smoothstep(-0.16, 0.0, h)) * uLimb);
  return c;
}`;

export function skyDome(U) {
  // the haze is mixed in after the colour-space step, exactly the way three mixes its fog, so the horizon of the
  // sky and the far edge of the sea meet in the very same colour
  const m = new THREE.ShaderMaterial({ depthWrite: false, fog: true, side: THREE.BackSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSunDir: U.uSunDir, uSkyZen: U.uSkyZen, uSkyHor: U.uSkyHor, uSunGlow: U.uSunGlow, uLimb: U.uLimb, uSunDisk: U.uSunDisk,
      uHorFog: U.uHorFog, uSkyFog: U.uSkyFog, uDip: U.uDip },
    vertexShader: `varying vec3 vD;
#include <fog_pars_vertex>
void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; gl_Position.z = p.w * 0.99999;
#ifdef USE_FOG
  vFogDepth = 1.0;
#endif
}`,
    fragmentShader: `${SKY_GLSL}
uniform float uSunDisk; uniform float uHorFog; uniform float uSkyFog; uniform float uDip; varying vec3 vD;
#include <common>
#include <fog_pars_fragment>
void main(){ vec3 d = normalize(vD);
  vec3 c = skyCol(d);
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunGlow * smoothstep(0.99955, 0.99985, s) * uSunDisk;                      // the sun's disc, soft edged
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#ifdef USE_FOG
  float hz = uHorFog * (1.0 - smoothstep(uDip - 0.02, uDip + 0.13, d.y));          // haze at the horizon matches the fog on the sea
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, max(hz, uSkyFog));            // inside a cloud: all haze
#endif
}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10; s.name = 'sky'; s.matrixAutoUpdate = false; return s;
}

/* The ocean: one polar grid (dense under the rider, coarse at the horizon) that follows the rider. Waves are computed
   in world space, so they never slide with the grid; height is faded out with distance (no swimming far away).
   Shading: analytic swell normals + two drifting detail normal maps (faded with distance so nothing shimmers),
   Fresnel sky reflection, a soft sun highlight, light scattered through the crests, wind-driven whitecaps and foam streaks. */
const WAVES = [  // direction (deg), wavelength (m), steepness share
  [12, 64, 0.30], [-28, 41, 0.22], [47, 27, 0.16], [-61, 17, 0.12], [83, 11, 0.08], [-7, 7.3, 0.06]];
export const WAVE_JS = WAVES.map(([a, l, k]) => { const r = a * Math.PI / 180; return { dx: Math.cos(r), dz: Math.sin(r), k: 2 * Math.PI / l, w: Math.sqrt(9.81 * 2 * Math.PI / l), a: l * k * 0.025 }; });
const WAVE_GLSL = `
const int NW = ${WAVE_JS.length};
// fp = the patch of sea one pixel (or one grid cell) covers, in metres: waves much shorter than that are faded out,
// so far water never sparkles or swims with detail the screen cannot show
vec3 waveHN(vec2 p, float t, float amp, float fp){   // x: height, yz: slope (dh/dx, dh/dz)
  vec3 r = vec3(0.0);
${WAVE_JS.map(w => `  { float ph = dot(vec2(${w.dx.toFixed(4)}, ${w.dz.toFixed(4)}), p) * ${w.k.toFixed(5)} - t * ${w.w.toFixed(5)}; float a = ${w.a.toFixed(5)} * amp * (1.0 - smoothstep(${(0.08 * 2 * Math.PI / w.k).toFixed(3)}, ${(0.25 * 2 * Math.PI / w.k).toFixed(3)}, fp));
    r.x += a * sin(ph); float c = a * ${w.k.toFixed(5)} * cos(ph); r.y += c * ${w.dx.toFixed(4)}; r.z += c * ${w.dz.toFixed(4)}; }`).join('\n')}
  return r;
}`;
// same swell in JavaScript (so buoys ride the real waves)
export function waveH(x, z, t, amp) { let h = 0; for (const w of WAVE_JS) h += w.a * amp * Math.sin((w.dx * x + w.dz * z) * w.k - t * w.w); return h; }

export function oceanMesh(U, tex) {
  // polar grid
  const pos = [], idx = []; let r = 0, step = 0.55; const rings = [0]; while (r < 3300) { r += step; step *= 1.042; rings.push(r); }
  const NS = 192; pos.push(0, 0, 0);
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < NS; j++) { const a = j / NS * Math.PI * 2; pos.push(Math.cos(a) * rings[i], 0, Math.sin(a) * rings[i]); }
  for (let j = 0; j < NS; j++) idx.push(0, 1 + (j + 1) % NS, 1 + j);
  for (let i = 1; i < rings.length - 1; i++) for (let j = 0; j < NS; j++) {
    const a = 1 + (i - 1) * NS + j, b = 1 + (i - 1) * NS + (j + 1) % NS, c = a + NS, d = b + NS; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4000);
  const m = new THREE.ShaderMaterial({ fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uSunDir: U.uSunDir, uSkyZen: U.uSkyZen, uSkyHor: U.uSkyHor, uSunGlow: U.uSunGlow, uLimb: U.uLimb,
      uSunC: U.uSunC, uDeep: U.uDeep, uScat: U.uScat, uAmp: U.uAmp, uFoam: U.uFoam, uOceanY: U.uOceanY, uCurve: U.uCurve, uSpec: U.uSpec,
      uNrm: { value: tex.normal }, uFoamT: { value: tex.foam }, uWind: U.uWind },
    vertexShader: `uniform float uTime, uAmp, uOceanY, uCurve; varying vec3 vW; varying float vH; varying float vDist;
${WAVE_GLSL}
#include <common>
#include <fog_pars_vertex>
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  float dist = length(w.xz - cameraPosition.xz);
  float fade = 1.0 - smoothstep(180.0, 700.0, dist);
  vec3 hn = waveHN(w.xz, uTime, uAmp, 0.55 + 0.042 * dist);                       // the grid gets coarser with distance
  vH = hn.x / max(uAmp, 0.05);
  w.y = uOceanY + hn.x * fade - dist * dist * uCurve;
  vW = w.xyz; vDist = dist;
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `${SKY_GLSL}
uniform float uTime, uAmp, uFoam, uSpec; uniform vec3 uSunC, uDeep, uScat; uniform vec2 uWind; uniform sampler2D uNrm, uFoamT;
varying vec3 vW; varying float vH; varying float vDist;
${WAVE_GLSL}
#include <common>
#include <fog_pars_fragment>
void main(){
  vec3 V = normalize(cameraPosition - vW);
  float fp = vDist * 0.0016 / max(V.y, 0.04);
  vec3 hn = waveHN(vW.xz, uTime, uAmp, fp);
  float far = smoothstep(60.0, 900.0, vDist);
  vec2 sl = hn.yz * (1.0 - far * 0.85);
  // detail ripples: two layers drifting with the wind, faded with distance
  vec2 q = vW.xz;
  vec3 n1 = texture2D(uNrm, q * 0.031 + uWind * uTime * 0.010).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(uNrm, q * 0.083 - vec2(uWind.y, -uWind.x) * uTime * 0.016).xyz * 2.0 - 1.0;
  float dk = (1.0 - smoothstep(25.0, 420.0, vDist)) * (0.35 + 0.65 * min(uAmp, 1.5));
  sl += (n1.xy * 0.55 + n2.xy * 0.4) * 0.22 * dk;
  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
  float ndv = max(dot(N, V), 0.0);
  float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 refl = skyCol(R);
  // water body: deep colour lit by the sky, plus light scattered through the sunlit side of each swell
  vec3 L = uSunDir;
  float sss = max(vH, 0.0) * (0.4 + 0.6 * max(dot(L, -V) * 0.5 + 0.5, 0.0)) * max(L.y + 0.15, 0.0);
  vec3 body = uDeep * (0.55 + 0.45 * max(L.y, 0.0)) + uScat * sss * 0.6;
  vec3 c = mix(body, refl, F);
  // sun: a soft highlight that never sparkles into single pixels
  float sp = max(dot(R, L), 0.0);
  // far away the sun's path widens and softens instead of breaking into pixel sparkles (the way a real glitter path does)
  float gl = 1.0 + fp * 2.5;
  c += uSunC * (pow(sp, 260.0 / gl) * 2.4 / pow(gl, 0.8) + pow(sp, 22.0) * 0.06) * uSpec * (1.0 - far * 0.5);
  // whitecaps on the crests and streaks of foam blown along the wind
  vec2 fq = vec2(dot(q, uWind), dot(q, vec2(-uWind.y, uWind.x)));
  float fm = texture2D(uFoamT, q * 0.045 + uWind * uTime * 0.02).r;
  float streak = texture2D(uFoamT, vec2(fq.x * 0.006, fq.y * 0.05) + vec2(uTime * 0.004, 0.0)).r;
  float crest = smoothstep(0.45 - uFoam * 0.35, 1.0, vH + (fm - 0.5) * 0.5);
  float foam = (crest * fm + streak * smoothstep(0.35, 1.0, uFoam) * 0.55) * uFoam * (1.0 - far * 0.7);
  vec3 foamC = mix(uSkyHor, vec3(1.0), 0.55) * (0.55 + 0.45 * max(L.y, 0.0)) + uSunC * 0.12;
  c = mix(c, foamC, clamp(foam, 0.0, 0.85));
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'ocean'; mesh.frustumCulled = false; mesh.renderOrder = -9;
  return { mesh, mat: m, tris: idx.length / 3 };
}

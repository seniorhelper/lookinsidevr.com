// Ground for the ant world: baked macro sand (tools-ant/ground_build.py), a compacted foraging trail,
// world-locked 3D sand grains around the rider, and packed soil for the tunnels and chambers (tools-ant/soil_build.py).
import { noise3 } from './tex.js';

const HASH = `float gHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }`;

export async function imagePixels(url) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, bmp.width, bmp.height).data; bmp.close && bmp.close(); return { w: c.width, h: c.height, d };
}
export function sampleSoilH(P, u, v) { const x = ((Math.floor(u * P.w) % P.w) + P.w) % P.w, y = ((Math.floor(v * P.h) % P.h) + P.h) % P.h; return P.d[(y * P.w + x) * 4 + 3] / 255; }

// info texture over the 200 m surface: R = ground height (matches the mesh), G = trail, B = nest disc, A = not-the-hole
// heightAt(x, z): the rendered surface height (coarse mesh or the fine patch around the mound); mask(x, z): 0 where no loose grains may sit
export function buildGround({ THREE, heightAt, mask, GS, pathDist2D, ss, sandA, sandN, macro, envMap }) {
  const N = 512, data = new Uint16Array(N * N * 4), H = new Float32Array(N * N), toH = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * GS - GS / 2, z = (j + 0.5) / N * GS - GS / 2, r = Math.hypot(x, z), k = (j * N + i) * 4, h = heightAt(x, z);
    const pd = pathDist2D(x, z)[0];
    H[j * N + i] = h; data[k] = toH(h); data[k + 1] = toH(1 - ss(2.3, 3.7, pd)); data[k + 2] = toH(1 - ss(11, 15.5, r)); data[k + 3] = toH(mask(x, z));
  }
  const info = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType); info.magFilter = info.minFilter = THREE.LinearFilter; info.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMap, envMapIntensity: 0.35 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSandA: { value: sandA }, uSandN: { value: sandN }, uMacro: { value: macro }, uInfo: { value: info } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vNw;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; varying vec3 vNw; uniform sampler2D uSandA, uSandN, uMacro, uInfo; ${HASH}
vec4 gN1, gN2, gNt; float gBl, gTrail, gGloss, gTw, gDist; const mat2 GROT = mat2(0.8, -0.6, 0.6, 0.8);`)
      .replace('#include <map_fragment>', `
{ vec4 inf = texture2D(uInfo, (vWP.xz + 100.0) / 200.0); gTrail = inf.g; float disc = inf.b;
  vec2 g1 = vec2(vWP.x, -vWP.z) / 1.7, g2 = GROT * g1 * 0.71 + vec2(0.37, 0.11);
  gBl = smoothstep(0.3, 0.7, gNoise(vWP.xz * 0.23) * 0.7 + gNoise(vWP.xz * 0.9) * 0.3);
  vec4 a1 = texture2D(uSandA, g1), a2 = texture2D(uSandA, g2);
  gN1 = texture2D(uSandN, g1); gN2 = texture2D(uSandN, g2);
  vec4 sa = mix(a1, a2, gBl);
  // the trail: worn to finer, compacted grains (same set at a finer scale), darker, with dust packed between
  vec2 gt = g1 * 2.4 + vec2(0.53, 0.21); gTw = smoothstep(0.3, 0.85, gTrail); gNt = texture2D(uSandN, gt);
  sa = mix(sa, texture2D(uSandA, gt), gTw); vec3 alb = sa.rgb; float h = sa.a;
  vec3 dust = vec3(0.30, 0.22, 0.16);
  alb = mix(alb, mix(alb * 0.8, dust, 0.55 * (1.0 - smoothstep(0.15, 0.6, h))), gTrail * 0.8);
  alb *= mix(1.0, 1.07, disc * (1.0 - gTrail));
  diffuseColor.rgb *= alb * texture2D(uMacro, (vWP.xz + 100.0) / 200.0).rgb * 1.3;
  gGloss = mix(gN1.a, gN2.a, gBl) * (1.0 - 0.5 * gTrail); gDist = distance(cameraPosition, vWP); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(mix(0.95, 0.4, gGloss * gGloss), smoothstep(3.0, 16.0, gDist) * 0.85);')
      .replace('#include <normal_fragment_maps>', `
{ vec2 n1 = gN1.xy * 2.0 - 1.0, n2 = transpose(GROT) * (gN2.xy * 2.0 - 1.0);
  vec2 nxy = mix(mix(n1, n2, gBl), gNt.xy * 2.0 - 1.0, gTw) * (1.0 - 0.35 * gTrail) * 1.25; float nz = sqrt(max(0.05, 1.0 - dot(nxy, nxy)));
  vec3 Ng = normalize(vNw), T = normalize(vec3(1.0, 0.0, 0.0) - Ng * Ng.x), B = normalize(cross(Ng, T));   // B = -z on flat ground
  vec3 nW = normalize(T * nxy.x + B * nxy.y + Ng * nz);
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`);
  };
  mat.customProgramCacheKey = () => 'liv-ground3';
  return { mat, info: { tex: info, H, N, GS } };
}

// world-locked 3D grains near the rider: two wrapped tiles, shaped by the trail (pushed to the edges) and the nest disc (gravel)
export function buildGrains({ THREE, info, envMap, R, geoNear, geoFar }) {
  const PAL = [['#a39b90', 0.85], ['#8f887d', 0.8], ['#b3ab9f', 0.85], ['#a08070', 0.45], ['#8e7060', 0.4], ['#3e3a37', 0.5], ['#302c2a', 0.55], ['#93765a', 0.25], ['#86684a', 0.2], ['#765c42', 0.2], ['#d8d0b8', 1.0]];
  const W = [10, 8, 8, 6, 5, 3, 2, 6, 5, 4, 0.6], WS = W.reduce((a, b) => a + b, 0);
  const cam = { value: new THREE.Vector3() };
  const mk = (geo, n, T, fade, rMin, rMax) => {
    const im = new THREE.InstancedMesh(geo, null, n), aG = new Float32Array(n * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), z = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = rMin + (rMax - rMin) * R() * R(); q.setFromEuler(e.set(R() * 6.3, R() * 6.3, R() * 6.3)); m.compose(z, q, s.set(r, r * (0.6 + R() * 0.4), r * (0.8 + R() * 0.4))); im.setMatrixAt(i, m);
      let pick = R() * WS, k = 0; while (pick > W[k]) { pick -= W[k]; k++; }
      c.set(PAL[k][0]).multiplyScalar(0.85 + R() * 0.3); im.setColorAt(i, c);
      aG[i * 4] = R() * T; aG[i * 4 + 1] = R() * T; aG[i * 4 + 2] = PAL[k][1]; aG[i * 4 + 3] = r;
    }
    im.geometry = geo.clone(); im.geometry.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 4));
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, envMap, envMapIntensity: 0.5 });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uInfo: { value: info.tex }, uCam: cam, uT: { value: T }, uFade: { value: new THREE.Vector4(...fade) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform sampler2D uInfo; uniform vec3 uCam; uniform float uT; uniform vec4 uFade; attribute vec4 aG; varying float vGl; varying float vAO; float gScale; vec3 gPos;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position;
{ vec2 rel = mod(aG.xy - uCam.xz + 0.5 * uT, uT) - 0.5 * uT; vec2 wxz = uCam.xz + rel; float d = length(rel);
  vec4 inf = texture2D(uInfo, (wxz + 100.0) / 200.0); float trail = inf.g, berm = smoothstep(0.05, 0.4, trail) * (1.0 - smoothstep(0.45, 0.8, trail));
  float sc = (1.0 - smoothstep(uFade.x, uFade.y, d)) * smoothstep(uFade.z, uFade.w, d) * inf.a;
  sc *= mix(1.0, 0.22, smoothstep(0.55, 0.95, trail)) * (1.0 + 0.7 * berm) * (1.0 + 0.7 * inf.b * (1.0 - trail));
  gScale = sc; gPos = vec3(wxz.x, inf.r - 0.3 * aG.w * sc, wxz.y); vGl = aG.z; vAO = smoothstep(-0.9, 0.6, position.y); }`)
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition.xyz = mvPosition.xyz * gScale + gPos;
mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl; varying float vAO;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.45 + 0.55 * vAO;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.92, 0.45, vGl * vGl);')   // no mirror-like grains: tiny glints flicker
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.06 * smoothstep(0.7, 0.9, vGl);');   // quartz: light scattered inside the grain
    };
    mat.customProgramCacheKey = () => 'liv-grain2';
    im.material = mat; im.frustumCulled = false; im.matrixAutoUpdate = false;
    im.onBeforeRender = (r, s, camera) => { cam.value.setFromMatrixPosition(camera.matrixWorld); };
    return im;
  };
  return [mk(geoNear, 480, 5.2, [1.9, 2.5, -1, 0], 0.018, 0.075), mk(geoFar, 1700, 13, [5.4, 6.4, 1.8, 2.5], 0.025, 0.09)];
}

// Packed nest soil. Baked set (tools-ant/soil_build.py): albedo*AO + height, tangent normal + gloss.
// Vertex colour carries the baked light and corner occlusion, vertex attribute aWet the damp patches (darker, a little shiny).
// mode 'uv': tunnels, one projection along the tube (2 texture reads). mode 'room': chambers, floor/roof planar + wall wrap (4 reads).
export function soilMaterial({ THREE, soilA, soilN, envMap, mode }) {
  const room = mode === 'room';
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.BackSide, envMap, envMapIntensity: 0.12, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSoilA: { value: soilA }, uSoilN: { value: soilN } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSuv; attribute float aWet; varying vec2 vSuv; varying float vWet; varying vec3 vW; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSuv = aSuv; vWet = aWet; vW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vSuv; varying float vWet; varying vec3 vW; varying vec3 vWN; uniform sampler2D uSoilA, uSoilN; vec4 sNt; float sK; vec3 sNg;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ sNg = normalize(vWN);
#ifdef FLIP_SIDED
  sNg = -sNg;
#endif
  ${room ? `sK = smoothstep(0.45, 0.8, abs(sNg.y)); vec2 pu = vW.xz * 0.55;
  vec4 ts = mix(texture2D(uSoilA, vSuv), texture2D(uSoilA, pu), sK); sNt = mix(texture2D(uSoilN, vSuv), texture2D(uSoilN, pu), sK);`
    : `sK = 0.0; vec4 ts = texture2D(uSoilA, vSuv); sNt = texture2D(uSoilN, vSuv);`}
  float wet = clamp(vWet + (0.5 - ts.a) * 0.5, 0.0, 1.0);            // water sits in the low spots between grains first
  diffuseColor.rgb *= ts.rgb * mix(1.12, 0.62, wet); sNt.a = mix(sNt.a * 0.5, 0.35 + 0.65 * sNt.a, wet); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.97, 0.52, sNt.a * sNt.a);')
      .replace('#include <normal_fragment_maps>', `
{ vec2 nxy = (sNt.xy * 2.0 - 1.0) * 1.35;
  ${room ? `vec3 Tw = normalize(mix(normalize(vec3(-sNg.z, 0.0, sNg.x) + vec3(1e-4, 0.0, 0.0)), vec3(1.0, 0.0, 0.0), sK)); Tw = normalize(Tw - sNg * dot(Tw, sNg));
  vec3 Bw = mix(cross(sNg, Tw), cross(Tw, sNg) * sign(sNg.y + 1e-4), sK);
  vec3 nW = normalize(Tw * nxy.x + Bw * nxy.y + sNg * sqrt(max(0.05, 1.0 - dot(nxy, nxy))));
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`
    : `vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 st0 = dFdx(vSuv), st1 = dFdy(vSuv);
  vec3 q1p = cross(q1, sNg), q0p = cross(sNg, q0); vec3 Tw = q1p * st0.x + q0p * st1.x, Bw = q1p * st0.y + q0p * st1.y;
  float det = max(dot(Tw, Tw), dot(Bw, Bw)), sc = det == 0.0 ? 0.0 : inversesqrt(det);
  vec3 nW = normalize(Tw * (nxy.x * sc) + Bw * (nxy.y * sc) + sNg * sqrt(max(0.05, 1.0 - dot(nxy, nxy))));
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`} }`);
  };
  m.customProgramCacheKey = () => 'liv-soil3' + mode;
  return m;
}
export { noise3 };

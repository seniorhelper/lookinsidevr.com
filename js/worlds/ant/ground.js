// Ground for the ant world: baked macro sand (tools-ant/ground_build.py) with parallax, a compacted foraging trail,
// world-locked 3D sand grains around the rider, and triplanar moist soil for the tunnels.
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
export function buildGround({ THREE, groundGeo, GN, GS, pathDist2D, ss, HOLE, sandA, sandN, macro, envMap }) {
  const N = 512, data = new Uint16Array(N * N * 4), H = new Float32Array(N * N), pos = groundGeo.attributes.position, G1 = GN + 1, toH = THREE.DataUtils.toHalfFloat;
  const meshH = (x, z) => {   // exact height of the plane's triangles (a,b,d / b,c,d split)
    const fx = Math.min(GN - 1e-4, Math.max(0, (x + GS / 2) / GS * GN)), fz = Math.min(GN - 1e-4, Math.max(0, (z + GS / 2) / GS * GN));
    const ix = Math.floor(fx), iz = Math.floor(fz), t = fx - ix, u = fz - iz;
    const a = pos.getY(iz * G1 + ix), b = pos.getY((iz + 1) * G1 + ix), c = pos.getY((iz + 1) * G1 + ix + 1), d = pos.getY(iz * G1 + ix + 1);
    return t + u <= 1 ? a + t * (d - a) + u * (b - a) : c + (1 - t) * (b - c) + (1 - u) * (d - c);
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * GS - GS / 2, z = (j + 0.5) / N * GS - GS / 2, r = Math.hypot(x, z), k = (j * N + i) * 4, h = meshH(x, z);
    const pd = pathDist2D(x, z)[0];
    H[j * N + i] = h; data[k] = toH(h); data[k + 1] = toH(1 - ss(2.3, 3.7, pd)); data[k + 2] = toH(1 - ss(11, 15.5, r)); data[k + 3] = toH(ss(HOLE + 0.25, HOLE + 1.1, r));
  }
  const info = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType); info.magFilter = info.minFilter = THREE.LinearFilter; info.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMap, envMapIntensity: 0.35 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSandA: { value: sandA }, uSandN: { value: sandN }, uMacro: { value: macro }, uInfo: { value: info } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vNw;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; varying vec3 vNw; uniform sampler2D uSandA, uSandN, uMacro, uInfo; ${HASH}
vec4 gN1, gN2, gNt; float gBl, gTrail, gGloss, gTw; const mat2 GROT = mat2(0.8, -0.6, 0.6, 0.8);`)
      .replace('#include <map_fragment>', `
{ vec4 inf = texture2D(uInfo, (vWP.xz + 100.0) / 200.0); gTrail = inf.g; float disc = inf.b;
  vec3 Vw = normalize(cameraPosition - vWP);
  vec2 g1 = vec2(vWP.x, -vWP.z) / 1.7, g2 = GROT * g1 * 0.71 + vec2(0.37, 0.11);
  gBl = smoothstep(0.3, 0.7, gNoise(vWP.xz * 0.23) * 0.7 + gNoise(vWP.xz * 0.9) * 0.3);
  float h0 = mix(texture2D(uSandA, g1).a, texture2D(uSandA, g2).a, gBl);
  vec2 par = vec2(Vw.x, -Vw.z) / max(Vw.y, 0.35) * (h0 - 0.5) * 0.012 * (1.0 - 0.7 * gTrail);   // offset parallax
  vec4 a1 = texture2D(uSandA, g1 + par), a2 = texture2D(uSandA, g2 + GROT * par * 0.71);
  gN1 = texture2D(uSandN, g1 + par); gN2 = texture2D(uSandN, g2 + GROT * par * 0.71);
  vec4 sa = mix(a1, a2, gBl);
  // the trail: worn to finer, compacted grains (same set at a finer scale), darker, with dust packed between
  vec2 gt = g1 * 2.4 + vec2(0.53, 0.21); gTw = smoothstep(0.3, 0.85, gTrail); gNt = texture2D(uSandN, gt);
  sa = mix(sa, texture2D(uSandA, gt), gTw); vec3 alb = sa.rgb; float h = sa.a;
  // the trail: compacted and darker, fine dust packed between flattened grains
  vec3 dust = vec3(0.30, 0.22, 0.16);
  alb = mix(alb, mix(alb * 0.8, dust, 0.55 * (1.0 - smoothstep(0.15, 0.6, h))), gTrail * 0.8);
  alb *= mix(1.0, 1.07, disc * (1.0 - gTrail));
  diffuseColor.rgb *= alb * texture2D(uMacro, (vWP.xz + 100.0) / 200.0).rgb * 1.3;
  gGloss = mix(gN1.a, gN2.a, gBl) * (1.0 - 0.5 * gTrail); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.28, gGloss * gGloss);')
      .replace('#include <normal_fragment_maps>', `
{ vec2 n1 = gN1.xy * 2.0 - 1.0, n2 = transpose(GROT) * (gN2.xy * 2.0 - 1.0);
  vec2 nxy = mix(mix(n1, n2, gBl), gNt.xy * 2.0 - 1.0, gTw) * (1.0 - 0.35 * gTrail) * 1.25; float nz = sqrt(max(0.05, 1.0 - dot(nxy, nxy)));
  vec3 Ng = normalize(vNw), T = normalize(vec3(1.0, 0.0, 0.0) - Ng * Ng.x), B = normalize(cross(Ng, T));   // B = -z on flat ground
  vec3 nW = normalize(T * nxy.x + B * nxy.y + Ng * nz);
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`);
  };
  mat.customProgramCacheKey = () => 'liv-ground2';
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
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.9, 0.18, vGl * vGl);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.06 * smoothstep(0.7, 0.9, vGl);');   // quartz: light scattered inside the grain
    };
    mat.customProgramCacheKey = () => 'liv-grain';
    im.material = mat; im.frustumCulled = false; im.matrixAutoUpdate = false;
    im.onBeforeRender = (r, s, camera) => { cam.value.setFromMatrixPosition(camera.matrixWorld); };
    return im;
  };
  return [mk(geoNear, 1000, 5.2, [1.9, 2.5, -1, 0], 0.018, 0.075), mk(geoFar, 1700, 13, [5.4, 6.4, 1.8, 2.5], 0.025, 0.09)];
}

// moist packed soil, triplanar: baked albedo*AO + normal; darker and wetter deeper down; smoother floor where ants walk
export function soilMaterial({ THREE, soilA, soilN, envMap }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.BackSide, envMap, envMapIntensity: 0.14 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSoilA: { value: soilA }, uSoilN: { value: soilN } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; varying vec3 vWN; uniform sampler2D uSoilA, uSoilN; vec3 sBw; float sWet, sFloor;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 Nn = normalize(vWN);
#ifdef FLIP_SIDED
  Nn = -Nn;
#endif
  sBw = pow(abs(Nn), vec3(4.0)); sBw /= (sBw.x + sBw.y + sBw.z); const float S = 0.55;
  vec4 ts = texture2D(uSoilA, vW.zy * S) * sBw.x + texture2D(uSoilA, vW.xz * S) * sBw.y + texture2D(uSoilA, vW.xy * S) * sBw.z;
  sWet = smoothstep(-3.5, -14.0, vW.y); sFloor = smoothstep(0.55, 0.85, Nn.y);
  diffuseColor.rgb *= ts.rgb * mix(2.0, 1.35, sWet) * mix(1.0, 0.86, sFloor); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.96, 0.52, sWet) * mix(1.0, 0.88, sFloor);')
      .replace('#include <normal_fragment_maps>', `
{ vec3 Nn = normalize(vWN);
#ifdef FLIP_SIDED
  Nn = -Nn;
#endif
  float k = 1.5 * mix(1.0, 0.45, sFloor);
  vec2 tx = texture2D(uSoilN, vW.zy * 0.55).xy * 2.0 - 1.0, ty = texture2D(uSoilN, vW.xz * 0.55).xy * 2.0 - 1.0, tz = texture2D(uSoilN, vW.xy * 0.55).xy * 2.0 - 1.0;
  vec3 nW = normalize(Nn + k * (sBw.x * vec3(0.0, tx.y, tx.x) + sBw.y * vec3(ty.x, 0.0, ty.y) + sBw.z * vec3(tz.x, tz.y, 0.0)));
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'liv-soil2';
  return m;
}
export { noise3 };

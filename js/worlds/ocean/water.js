// The water itself: the colour of the sea in every direction, light absorption with depth, caustics, the dive torch,
// soft surge sway, the underside of the moving surface (with Snell's window), and god rays.
// One set of shared uniforms (W) drives every material the environment owns, so the whole reef darkens and turns
// bluer together as the rider goes deeper, and nothing is recomputed on the CPU per pixel.
import * as THREE from 'three';

// ---------------------------------------------------------------------------------------------------------------
// shared uniforms (values are set every frame by world.js from the rider's depth; no allocation)
export function waterUniforms(uTime, cauTex) {
  return {
    uTime,
    uCau: { value: cauTex }, uCauK: { value: 1.0 }, uCauN: { value: null },
    uSun: { value: new THREE.Vector3(0.34, 0.9, -0.27).normalize() },   // toward the light, under water
    uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
    uAbs: { value: new THREE.Vector3(0.3, 0.06, 0.03) },              // per metre absorption (r, g, b) used for the look
    uCamDepth: { value: 3 },
    uTorch: { value: 0 }, uTorchDir: { value: new THREE.Vector3(0, 0, -1) },
    uFogD: { value: 0.036 },
    uWUp: { value: new THREE.Color(0.2, 0.62, 0.66) }, uWMid: { value: new THREE.Color(0.03, 0.27, 0.36) }, uWDeep: { value: new THREE.Color(0.003, 0.03, 0.07) },
    uSurge: { value: new THREE.Vector2(0.8, 0.6) },
    uDemo: { value: 1 }
  };
}

// the colour of open water seen in direction d (linear, before tone mapping)
const WATER_FN = /* glsl */`
uniform vec3 uWUp, uWMid, uWDeep, uSun, uSunCol; uniform float uFogD;
vec3 ocWater(vec3 d){
  float y = d.y;
  vec3 c = y > 0.0 ? mix(uWMid, uWUp, pow(y, 0.75)) : mix(uWMid, uWDeep, pow(-y, 0.55));
  float s = max(dot(d, uSun), 0.0);
  c += uSunCol * uWMid * (pow(s, 6.0) * 0.9 + pow(s, 40.0) * 0.8);   // light scattered toward the eye around the sun direction
  return c;
}`;

const V_PARS = /* glsl */`
uniform float uTime; uniform vec2 uSurge; varying vec3 vWP;
#ifdef OC_SWAY
attribute float aSway;
#endif`;
const V_PROJECT = /* glsl */`
vec4 wp4 = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wp4 = instanceMatrix * wp4;
#endif
wp4 = modelMatrix * wp4;
#ifdef OC_SWAY
{ float ph = wp4.x * 0.21 + wp4.z * 0.17;
  float s = sin(uTime * 0.85 + ph) * 0.75 + sin(uTime * 2.1 + ph * 1.7) * 0.25;   // a slow surge with a little chop on top
  vec2 o = uSurge * (s * aSway);
  wp4.xz += o; wp4.y -= dot(o, o) * 0.35; }
#endif
vWP = wp4.xyz;
vec4 mvPosition = viewMatrix * wp4;
gl_Position = projectionMatrix * mvPosition;`;

const F_PARS = /* glsl */`
uniform float uTime, uCauK, uCamDepth, uTorch, uDemo; uniform sampler2D uCau, uCauN; uniform vec3 uAbs, uTorchDir; varying vec3 vWP;
${WATER_FN}
float ocCau(vec2 p){ vec2 w = texture2D(uCauN, p * 0.035 + vec2(uTime * 0.011, -uTime * 0.008)).xy - 0.5;   // a smooth slow warp makes the net morph
  return texture2D(uCau, p * 0.11 + vec2(uTime * 0.006, uTime * 0.004) + w * 0.16).r * 1.25; }`;

// after all lights: caustics on up-facing surfaces, absorption for the extra depth below/above the rider, then the torch
const F_LIGHT = /* glsl */`
{ vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float dpt = max(0.0, -vWP.y);
  float up = max(0.0, wn.y * 0.85 + 0.15);
  vec2 cp = vWP.xz + uSun.xz * dpt * 0.3;
  reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * ocCau(cp) * up * uCauK * exp(-dpt * 0.075) * 1.6;
  vec3 ab = min(exp(-uAbs * (dpt - uCamDepth) * uDemo), vec3(1.8));   // the sun is already tinted for the rider's depth: add the difference
  vec3 ai = exp(-uAbs * dpt * 0.8);                                   // light from the water around: absorbed on its way down
  reflectedLight.directDiffuse *= ab; reflectedLight.directSpecular *= ab; reflectedLight.indirectDiffuse *= ai; reflectedLight.indirectSpecular *= ai;
  if (uTorch > 0.001) {
    vec3 tv = vWP - cameraPosition; float tr = length(tv); tv /= max(tr, 1e-3);
    float cone = smoothstep(0.82, 0.97, dot(tv, uTorchDir));
    float face = max(0.0, dot(wn, -tv)) * 0.8 + 0.2;
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.96, 0.9) * (uTorch * cone * face * 12.0 / (1.0 + tr * tr * 0.07)) * exp(-uAbs * tr * 0.45);
  }
}`;
// before output: light lost on the way to the eye, then the water colour in that direction (exp2 fog)
const F_FOG = /* glsl */`
{ vec3 vd = vWP - cameraPosition; float r = length(vd); vd /= max(r, 1e-3);
  outgoingLight *= exp(-uAbs * r * 0.45);
  float f = 1.0 - exp(-uFogD * uFogD * r * r);
  outgoingLight = mix(outgoingLight, ocWater(vd), f); }`;

// Patch a MeshStandard/Physical material with the water look. opts: { sway: bool, key: string, extra: (shader) => {} }
export function patchMat(mat, W, { sway = false, key = 'w', extra = null } = {}) {
  mat.fog = false; if (mat.envMapIntensity === 1) mat.envMapIntensity = 0.8;
  mat.onBeforeCompile = sh => {
    for (const k of ['uTime', 'uCau', 'uCauN', 'uCauK', 'uSun', 'uSunCol', 'uAbs', 'uCamDepth', 'uTorch', 'uTorchDir', 'uFogD', 'uWUp', 'uWMid', 'uWDeep', 'uSurge', 'uDemo']) sh.uniforms[k] = W[k];
    let vs = sh.vertexShader, fs = sh.fragmentShader;
    vs = (sway ? '#define OC_SWAY\n' : '') + vs.replace('#include <common>', '#include <common>\n' + V_PARS).replace('#include <project_vertex>', V_PROJECT);
    fs = fs.replace('#include <common>', '#include <common>\n' + F_PARS).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + F_LIGHT)
      .replace('#include <opaque_fragment>', F_FOG + '\n#include <opaque_fragment>');
    sh.vertexShader = vs; sh.fragmentShader = fs;
    if (extra) extra(sh);
  };
  mat.customProgramCacheKey = () => 'ocean-' + key + (sway ? '-s' : '');
  return mat;
}

// ---------------------------------------------------------------------------------------------------------------
// the open-water dome: follows the camera, drawn first, gives the colour of the sea in every direction
export function waterDome(W) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uWUp: W.uWUp, uWMid: W.uWMid, uWDeep: W.uWDeep, uSun: W.uSun, uSunCol: W.uSunCol, uFogD: W.uFogD },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vD; ${WATER_FN}
      void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(ocWater(d), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m);
  mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.name = 'water-dome';
  return mesh;
}

// ---------------------------------------------------------------------------------------------------------------
// the underside of the sea surface, seen from below. Inside Snell's window (the circle overhead where light from the
// sky gets in) you see a bright, rippling sky and the sun; outside it the surface is a mirror for the deep water below.
export function seaSurface(W, nrmTex) {
  const U = { uTime: W.uTime, uN: { value: nrmTex }, uWUp: W.uWUp, uWMid: W.uWMid, uWDeep: W.uWDeep, uSun: W.uSun, uSunCol: W.uSunCol, uFogD: W.uFogD, uBright: { value: 1 } };
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uBright; uniform sampler2D uN; varying vec3 vWP; ${WATER_FN}
      void main(){
        vec2 p = vWP.xz;
        vec3 n1 = texture2D(uN, p * 0.045 + vec2(uTime * 0.012, uTime * 0.007)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uN, p * 0.11 - vec2(uTime * 0.016, -uTime * 0.01)).xyz * 2.0 - 1.0;
        vec3 n = normalize(vec3(n1.x + n2.x * 0.6, 3.2, n1.y + n2.y * 0.6));   // surface normal pointing up (into the air)
        vec3 V = vWP - cameraPosition; float r = length(V); V /= r;           // looking up through the water
        float ci = dot(V, n);                                                  // cos of the angle of incidence from below
        float eta = 1.333, k = 1.0 - eta * eta * (1.0 - ci * ci);
        vec3 col;
        if (k > 0.0) {
          vec3 T = normalize(eta * V - (eta * ci - sqrt(k)) * n);              // the ray continues into the air
          float sky = clamp(T.y, 0.0, 1.0);
          vec3 skyC = mix(vec3(1.55, 1.75, 1.85), vec3(0.75, 1.15, 1.6), sky);
          float sd = max(dot(T, normalize(vec3(uSun.x * 1.35, uSun.y, uSun.z * 1.35))), 0.0);
          skyC += uSunCol * (pow(sd, 350.0) * 14.0 + pow(sd, 18.0) * 0.9);
          float fr = smoothstep(0.0, 0.22, k);                                 // the rim of the window: more and more reflection
          col = mix(ocWater(reflect(V, n)) * 0.9, skyC * uBright, fr);
        } else {
          col = ocWater(reflect(V, n)) * 0.9 + uWMid * 0.15;                   // total internal reflection: a mirror of the deep
        }
        float f = 1.0 - exp(-uFogD * uFogD * r * r * 0.55);
        col = mix(col, ocWater(V), f);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, fog: false, depthWrite: true });
  const g = new THREE.PlaneGeometry(520, 520, 1, 1).rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'sea-surface'; mesh.renderOrder = -5;
  mesh.userData.U = U;
  return mesh;
}

// ---------------------------------------------------------------------------------------------------------------
// god rays: soft shafts of sunlight slanting down from the surface. One instanced draw; the shafts live in a box that
// wraps around the rider (so there are always some around), turn to face the eye about their own axis, fade near the
// eye (no big bright planes over the face), fade with depth and breathe very slowly (period 15-30 s, flash safe).
export function godRays(W, n = 22) {
  const R = Math.random;
  const geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1, 1, 8); base.translate(0, -0.5, 0);   // x: -0.5..0.5 across, y: 0..-1 along the shaft
  geo.index = base.index; geo.setAttribute('position', base.attributes.position);
  const off = new Float32Array(n * 4), prm = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { off[i * 4] = (R() - 0.5) * 70; off[i * 4 + 1] = 0; off[i * 4 + 2] = (R() - 0.5) * 70; off[i * 4 + 3] = R() * 100;
    prm[i * 4] = 1.5 + R() * 3.0; prm[i * 4 + 1] = 16 + R() * 18; prm[i * 4 + 2] = 0.2 + R() * 0.25; prm[i * 4 + 3] = R(); }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); geo.setAttribute('aPrm', new THREE.InstancedBufferAttribute(prm, 4));
  geo.instanceCount = n;
  const U = { uTime: W.uTime, uC: { value: new THREE.Vector3() }, uSun: W.uSun, uSunCol: W.uSunCol, uAmt: { value: 1 }, uN: { value: n }, uFloor: { value: -20 } };
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute vec4 aOff, aPrm; uniform vec3 uC, uSun; uniform float uTime, uAmt, uN, uFloor; varying float vA, vX, vY;
      void main(){
        vec3 A = -normalize(vec3(uSun.x * 0.75, uSun.y, uSun.z * 0.75));          // down the shaft
        vec3 top = vec3(aOff.x, -0.2, aOff.z);
        top.xz += uTime * vec2(0.05, 0.03);
        top.xz = mod(top.xz - uC.xz + 35.0, 70.0) - 35.0 + uC.xz;
        float len = aPrm.y, w = aPrm.x;
        vec3 mid = top + A * len * 0.5; vec3 toC = normalize(cameraPosition - mid);
        vec3 S = normalize(cross(A, toC));
        float along = -position.y;                                                // 0 at the surface .. 1 at the bottom
        vec3 p = top + A * (along * len) + S * position.x * w * (1.0 + along * 0.6);
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        float br = 0.55 + 0.45 * sin(uTime * (0.21 + aPrm.w * 0.15) + aOff.w);
        vA = aPrm.z * br * uAmt * smoothstep(2.5, 7.0, d) * (1.0 - smoothstep(14.0, 34.0, d)) * smoothstep(0.0, 0.08, along) * (1.0 - smoothstep(0.25, 0.9, along))
             * step(float(gl_InstanceID), uN - 0.5) * smoothstep(uFloor + 0.5, uFloor + 5.0, p.y);
        vec3 vd = normalize(p - cameraPosition); vA *= smoothstep(0.05, 0.45, vd.y);   // seen looking up, not as blobs on the horizon
        vX = position.x * 2.0; vY = along; }`,
    fragmentShader: `uniform vec3 uSunCol; varying float vA, vX, vY;
      void main(){ float e = 1.0 - vX * vX; e *= e; gl_FragColor = vec4(uSunCol * vec3(0.75, 0.95, 0.95) * e * vA * 0.28, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.name = 'god-rays'; mesh.renderOrder = 2;
  mesh.userData.U = U; mesh.userData.max = n;
  return mesh;
}

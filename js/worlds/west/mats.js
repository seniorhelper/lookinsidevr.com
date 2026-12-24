// Materials of the town. One light model for everything: baked sun masks (morning, noon, evening), baked sky light and sun bounce,
// one moving sun, and dusty air that glows towards the sun.
import * as THREE from 'three';

export function airUniforms(uTime) {
  return { uTime, uSunW: { value: new THREE.Vector3(0.9, 0.3, 0.1) }, uW: { value: new THREE.Vector3(1, 0, 0) }, uSunI: { value: new THREE.Color(4, 3, 2) }, uSky: { value: new THREE.Color(.7, .75, .85) }, uGnd: { value: new THREE.Color(.4, .3, .2) },
    uAir: { value: 0.006 }, uAirCol: { value: new THREE.Color(.9, .8, .66) }, uAirSun: { value: new THREE.Color(1.6, 1.1, .6) }, uGust: { value: 0.4 }, uDustCol: { value: new THREE.Color(.36, .27, .18) } };
}
export const AIR_PARS = `
uniform float uAir, uGust; uniform vec3 uAirCol, uAirSun, uSunW;
vec3 westAir(vec3 c, vec3 p) { vec3 v = p - cameraPosition; float d = length(v); v /= max(d, 1e-3); float low = exp(-max(p.y, 0.0) * 0.09);
  float f = 1.0 - exp(-d * uAir * (0.35 + 0.95 * low) - d * d * uAir * uAir * 0.9); float m = max(dot(v, uSunW), 0.0); float g = m * m; g = g * g * 0.55 + pow(m, 24.0) * 0.75;
  return mix(c, uAirCol + uAirSun * g, min(f, 0.985)); }
`;
const GLSL_LIGHT = `
uniform vec3 uW, uSunI, uSky, uGnd, uDustCol; uniform float uTime;`;

const V_ATTR = `attribute vec2 aLm; attribute vec4 aCol, aBrd, aLay; varying vec2 vT, vLm; varying vec4 vCol, vBrd; varying vec3 vMis; varying vec3 vWp; flat varying float vLay;\n`;
const V_BODY = `#include <begin_vertex>
  vT = uv; vLm = aLm; vCol = aCol; vBrd = aBrd * 16.0; vLay = floor(aLay.x + 0.5); vMis = vec3(aLay.y / 96.0, aLay.z / 255.0, aLay.w / 255.0);
  #ifdef USE_INSTANCING
    vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`;
const TBN = `
vec3 bump(vec3 N, vec3 p, vec2 u, vec2 n, float k) { vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(u), s1 = dFdy(u); vec3 q1p = cross(q1, N), q0p = cross(N, q0); vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float det = max(dot(T, T), dot(B, B)); float sc = det == 0.0 ? 0.0 : faceDirection_ * inversesqrt(det); return normalize(T * (n.x * k * sc) + B * (n.y * k * sc) + N * sqrt(max(1.0 - dot(n, n) * k * k, 0.05))); }`;
// opts.room: lit by the room's own colour light map instead of sun and sky
export function townMat(U, T, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, envMapIntensity: opts.room ? 1 : 0.9, side: THREE.FrontSide });
  if (opts.env) m.envMap = opts.env;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uArr: { value: T.arr }, uNrm: { value: T.nrm }, uUtil: { value: T.util }, uLa: { value: opts.room ? T.room : T.sun }, uLb: { value: T.bounce }, uRoomK: opts.roomK || { value: 6 }, uAdd: { value: opts.sunAdd || 0 } });
    s.vertexShader = V_ATTR + s.vertexShader.replace('#include <begin_vertex>', V_BODY);
    let f = 'precision highp sampler2DArray;\nuniform sampler2DArray uArr, uNrm; uniform sampler2D uUtil, uLa, uLb; uniform float uRoomK, uAdd; varying vec2 vT, vLm; varying vec4 vCol, vBrd; varying vec3 vMis, vWp; flat varying float vLay; float faceDirection_ = 1.0; float gPaint = 0.0, gDust = 0.0; vec3 gN;' + GLSL_LIGHT + AIR_PARS + TBN + '\n' + s.fragmentShader;
    f = f.replace('#include <map_fragment>', `
      vec3 tx = texture(uArr, vec3(vT, vLay)).rgb * vMis.x; vec3 ut = texture2D(uUtil, vec2(vT.x * 0.55, vT.y * 1.9) + vCol.rg * 5.0).rgb; vec3 lo = texture2D(uUtil, vWp.xz * 0.07 + vWp.y * vec2(0.113, 0.171)).rgb;
      float lum = dot(tx, vec3(0.35, 0.45, 0.2)); vec3 pc = vCol.rgb * vCol.rgb * (vCol.rgb * 0.3 + 0.7);
      float cov = vCol.a - 0.16 * (lo.g - 0.45) * step(vCol.a, 0.97); float fw = clamp(fwidth(ut.r), 0.03, 0.4); gPaint = vCol.a >= 0.99 ? 1.0 : smoothstep(ut.r - fw, ut.r + fw, cov) * step(0.004, vCol.a);
      vec3 paint = pc * clamp(0.60 + 0.40 * lum / 0.17, 0.55, 1.18) * (0.88 + 0.24 * lo.g); paint = mix(paint, vec3(dot(paint, vec3(0.4))) * vec3(1.05, 1.0, 0.9), 0.10);
      if (abs(vLay - 6.0) < 0.5) tx = mix(tx, vec3(0.155, 0.122, 0.092) * mix(vMis.x, 1.0, 0.75), 0.80 * smoothstep(7.0, 26.0, distance(vWp, cameraPosition)));     // rows of shingles melt together far away instead of shimmering
      vec3 al = mix(tx, paint, gPaint); al *= 1.0 - 0.45 * (1.0 - gPaint) * step(0.02, vCol.a) * (1.0 - smoothstep(0.0, 0.10, ut.r - cov));
      if (vBrd.z > 0.05) { float a = vBrd.x, L = vBrd.z, b = vBrd.y, W = vBrd.w; float ea = min(a, L - a), eb = min(b, W - b); float ds = min(ea, L > 0.9 ? abs(mod(a, 0.61) - 0.305) + 0.05 : 9.0); float d = length(vec2(ds - 0.05, eb - min(0.034, W * 0.25))); float w = fwidth(d);
        float vis = 1.0 - smoothstep(0.004, 0.012, w); al = mix(al, vec3(0.045, 0.030, 0.022), (1.0 - smoothstep(0.0042, 0.0042 + max(w, 0.0015), d)) * vis * 0.92); al = mix(al, al * vec3(0.62, 0.47, 0.36), exp(-d * d * 1700.0) * 0.55 * vis);
        al *= 0.72 + 0.28 * smoothstep(0.0, 0.022, eb); al *= 0.66 + 0.34 * smoothstep(0.0, 0.03, ea); }
      al *= 0.86 + 0.24 * lo.b;
      #ifndef ROOM
        gDust = clamp((1.0 - smoothstep(0.0, 0.85, vWp.y)) * (0.35 + 0.75 * lo.g) * 0.75 + smoothstep(0.55, 1.0, normalize(vNormal * mat3(viewMatrix)).y) * (0.20 + 0.45 * lo.b), 0.0, 0.8) * (abs(vLay - 8.0) < 0.5 ? 0.22 : 1.0); al = mix(al, uDustCol * (0.8 + 0.4 * lo.r), gDust * (1.0 - vMis.z));
      #endif
      diffuseColor.rgb = al;`).replace('#include <color_fragment>', '');
    f = f.replace('#include <roughnessmap_fragment>', `vec3 nr = texture(uNrm, vec3(vT, vLay)).rgb; float roughnessFactor = clamp(mix(0.42 + 0.55 * nr.z, 0.50 + 0.38 * nr.z, gPaint) + gDust * 0.2, 0.38, 1.0); roughnessFactor = mix(roughnessFactor, 0.46 + 0.25 * lo.b + 0.3 * gDust, step(0.3, vMis.y));`);
    f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMis.y * (1.0 - gDust * 0.8); bool mirror = vMis.y > 0.95; if (mirror) { roughnessFactor = 0.12; diffuseColor.rgb = vec3(0.62, 0.60, 0.55) * (0.75 + 0.35 * lo.b); }');
    f = f.replace('#include <normal_fragment_maps>', 'faceDirection_ = gl_FrontFacing ? 1.0 : -1.0; if (!mirror) normal = bump(normal, -vViewPosition, vT, nr.xy * 2.0 - 1.0, mix(1.0, 0.55, gPaint));');
    f = f.replace('#include <emissivemap_fragment>', `if (vMis.z > 0.8) totalEmissiveRadiance += vec3(3.4, 1.75, 0.62); else if (vMis.z > 0.3) { float gl = 0.55 + 0.45 * sin(uTime * 0.5 + lo.b * 9.0 + vWp.x * 7.0); vec3 co = texture2D(uUtil, vWp.xz * 1.7 + vWp.y).rgb; float h = smoothstep(0.32, 0.72, co.b * 0.75 + co.g * 0.35 + 0.05 * gl); totalEmissiveRadiance += mix(vec3(0.10, 0.012, 0.002), vec3(3.4, 1.05, 0.16), h * h); diffuseColor.rgb *= 0.5; }`);
    f = f.replace('#include <lights_fragment_end>', opts.room ? `#include <lights_fragment_end>
      vec3 rl = texture2D(uLa, vLm).rgb; rl = rl * rl * uRoomK; reflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular = vec3(0.0); reflectedLight.indirectDiffuse = rl * diffuseColor.rgb * 0.3183 * (1.0 - metalnessFactor); float occ = clamp(dot(rl, vec3(0.22)), 0.08, 1.2); reflectedLight.indirectSpecular *= mirror ? 1.0 : occ;` : `#include <lights_fragment_end>
      vec4 la = texture2D(uLa, vLm); vec3 lb = texture2D(uLb, vLm).rgb; float su = min(dot(la.rgb, uW) + uAdd, 1.0), sk = la.a * la.a; vec3 wn = inverseTransformDirection(normal, viewMatrix); reflectedLight.directDiffuse *= su; reflectedLight.directSpecular *= su * 0.6;
      vec3 e = sk * mix(uGnd, uSky, 0.55 + 0.45 * wn.y) + dot(lb * lb, uW) * 0.6 * uSunI * vec3(1.0, 0.86, 0.68); reflectedLight.indirectDiffuse = e * diffuseColor.rgb * 0.3183 * (1.0 - metalnessFactor); reflectedLight.indirectSpecular *= sk * 0.92 + 0.05;`);
    f = f.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = westAir(gl_FragColor.rgb, vWp);\n#include <tonemapping_fragment>');
    s.fragmentShader = (opts.room ? '#define ROOM\n' : '') + f;
  };
  m.customProgramCacheKey = () => 'west-town' + (opts.room ? 'R' : 'S'); return m;
}
// old window panes: slightly wavy, a faint picture of the sky, dusty corners
export function glassMat(U, env) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0d1210, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, envMap: env, envMapIntensity: 1.1 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vWp; varying vec2 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vT = uv;');
    s.fragmentShader = 'varying vec3 vWp; varying vec2 vT;' + AIR_PARS + s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 p = vWp * 5.0; vec3 w = vec3(sin(p.y * 1.7 + sin(p.x * 1.1) + p.z), sin(p.x * 1.3 + p.y * 0.8), sin(p.y * 2.1 + p.z * 1.4)); normal = normalize(normal + 0.022 * (viewMatrix * vec4(w, 0.0)).xyz); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= 0.25; reflectedLight.directDiffuse *= 0.2;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n { float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 4.0); gl_FragColor.a = 0.16 + 0.55 * fr; gl_FragColor.rgb = outgoingLight * (1.0 + 1.5 * fr) / max(gl_FragColor.a, 0.2) * 0.55; }`).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = westAir(gl_FragColor.rgb, vWp);\n#include <tonemapping_fragment>'); };
  m.customProgramCacheKey = () => 'west-glass'; return m;
}
// the earth: street with wheel ruts, hoof prints and boot prints in front of the shops, dusty yards, dry short grass outside
export function groundMat(U, T) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0.6 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { gA: { value: T.dirt }, gAn: { value: T.dirtN }, gB: { value: T.dust }, gBn: { value: T.dustN }, gP: { value: T.plain }, gS: { value: T.street }, uUtil: { value: T.util }, gSun: { value: T.grSun }, gSky: { value: T.grSky } });
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    let f = 'uniform sampler2D gA, gAn, gB, gBn, gP, gS, uUtil, gSun, gSky; varying vec3 vWp; vec2 gNn; float gR = 1.0, gWet = 0.0;' + GLSL_LIGHT + AIR_PARS + s.fragmentShader;
    f = f.replace('#include <map_fragment>', `
      vec2 q = vWp.xz; vec3 lo = texture2D(uUtil, q * 0.021).rgb, md = texture2D(uUtil, q * 0.093 + 0.37).rgb; float az = abs(q.y + 0.5 * sin(q.x * 0.13));
      float west = smoothstep(-64.0, -50.0, q.x); float half_ = mix(2.3, 8.9, west) + (lo.g - 0.5) * 1.2; float cz = mix(-5.0 * smoothstep(-52.0, -70.0, q.x), 0.0, west); float street = (1.0 - smoothstep(half_ - 1.4, half_ + 0.9, abs(q.y - cz))) * (1.0 - smoothstep(60.0, 72.0, q.x)) * smoothstep(-150.0, -96.0, q.x);
      float yard = (1.0 - smoothstep(24.0, 38.0, abs(q.y) + (md.g - 0.5) * 14.0)) * smoothstep(-78.0, -50.0, q.x + (md.g - 0.5) * 22.0) * (1.0 - smoothstep(62.0, 80.0, q.x)); vec2 pn = q - vec2(-53.5, -24.0); yard = max(yard, 1.0 - smoothstep(9.0, 15.0, max(abs(pn.x) - 1.0, abs(pn.y)) + (md.g - 0.5) * 5.0)); vec2 cp = q - vec2(-79.5, -1.0); yard = max(yard, 1.0 - smoothstep(6.0, 13.0, length(cp) + (md.g - 0.5) * 7.0));
      yard = max(yard, 1.0 - smoothstep(5.0, 12.0, length((q - vec2(-64.0, 3.0)) * vec2(0.55, 1.0)) + (md.g - 0.5) * 7.0)); float bare = clamp(max(street, yard * 0.92), 0.0, 1.0);
      vec3 a = texture2D(gA, q * 0.37).rgb, b = texture2D(gB, q * 0.61 + 0.2).rgb, an = texture2D(gAn, q * 0.37).rgb, bn = texture2D(gBn, q * 0.61 + 0.2).rgb; a = mix(a, texture2D(gA, q.yx * 0.113).rgb, 0.35);
      vec3 st = texture2D(gS, vec2(q.x / 8.0 + 0.02 * sin(q.y * 0.4), (q.y + 8.4) / 16.8)).rgb; float inSt = street * smoothstep(8.6, 7.9, abs(q.y)); 
      float dust = smoothstep(0.30, 0.72, md.g * 0.55 + lo.g * 0.35 + (st.b - 0.55) * 0.5 * inSt + 0.38 * smoothstep(6.4, 8.4, abs(q.y)) * street); vec3 al = mix(a, b, dust);
      vec3 pl = texture2D(gP, q * 0.23).rgb; pl = mix(pl, texture2D(gP, q * 0.041).rgb, 0.5) * mix(vec3(0.84, 0.82, 0.70), vec3(1.0, 0.95, 0.80), lo.b); al = mix(pl * 0.93, al, smoothstep(0.25, 0.75, bare + (pl.g - 0.35) * 0.5));
      gNn = mix(an.xy, bn.xy, dust) * 2.0 - 1.0; gNn *= 0.75; gNn = mix(gNn, gNn * 0.8 + (st.xy * 2.0 - 1.0) * 1.15, inSt); al *= mix(1.0, 0.74 + 0.42 * st.b, inSt); al *= 0.84 + 0.30 * lo.g; gR = mix(an.b, bn.b, dust);
      // damp earth and shallow puddles by the troughs
      float w = 0.0; vec3 pd[5]; pd[0] = vec3(-23.4, 6.9, 1.5); pd[1] = vec3(-17.6, -9.9, 1.4); pd[2] = vec3(12.0, -5.9, 1.5); pd[3] = vec3(-55.5, -18.9, 1.8); pd[4] = vec3(33.0, 5.2, 2.0); for (int i = 0; i < 5; i++) { vec2 o = (q - pd[i].xy) * vec2(0.75, 1.15); w = max(w, 1.0 - length(o) / pd[i].z); } w += (st.b - 0.62) * -0.55 + (md.b - 0.5) * 0.35; float damp = smoothstep(-0.25, 0.35, w), pud = smoothstep(0.30, 0.38, w); al *= 1.0 - 0.52 * damp; gNn *= 1.0 - 0.98 * pud; gWet = pud; al *= 1.0 - 0.35 * pud; gR = mix(mix(gR, 0.62, damp), 0.10, pud);
      diffuseColor.rgb = al;`);
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(gR, mix(0.72, 0.10, gWet));').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(inverseTransformDirection(normal, viewMatrix) + vec3(gNn.x, 0.0, gNn.y) * 1.25), 0.0)).xyz);');
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      vec2 gu = vec2((vWp.x + 96.0) / 162.0, (vWp.z + 36.0) / 72.0); vec4 gs = texture2D(gSun, clamp(gu, 0.0, 1.0)); float su = dot(gs.rgb, uW), sk = texture2D(gSky, clamp(gu, 0.0, 1.0)).r; reflectedLight.directDiffuse *= su; reflectedLight.directSpecular *= su * mix(0.12, 0.8, gWet); vec2 f1 = vWp.xz - vec2(-1.0, 15.6), f2 = vWp.xz - vec2(-81.5, -6.9); vec3 fl = vec3(1.0, 0.45, 0.14) * (2.4 / (1.0 + dot(f1, f1) * 0.55) * step(9.0, vWp.z) + 5.0 / (1.0 + dot(f2, f2) * 0.7)); if (vWp.z > 12.1 && vWp.x > -8.0 && vWp.x < 3.0) sk *= 1.8; reflectedLight.indirectDiffuse = (sk * uSky + 0.05 * uSunI + fl) * diffuseColor.rgb * 0.3183; reflectedLight.indirectSpecular *= sk * mix(0.25, 1.0, gWet);`)
      .replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = westAir(gl_FragColor.rgb, vWp);\n#include <tonemapping_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'west-ground'; return m;
}
export function skyMat(U, T) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, sLow: { value: T.skyLow }, sNoon: { value: T.skyNoon }, uDim: { value: 1 }, uAz: { value: new THREE.Vector2(0, 0) }, uPure: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D sLow, sNoon; uniform vec3 uW, uTint, uSunI; uniform float uDim, uPure; uniform vec2 uAz; varying vec3 vD;` + AIR_PARS + `
      vec3 sk(sampler2D t, vec3 d, float s) { float a = atan(d.z, d.x) - s; float u = a / 6.2831853 + 0.5; vec2 q = vec2(u, (1.5707963 - asin(clamp(d.y, -1.0, 1.0))) / 1.62316); vec2 dx = vec2(dFdx(q.x), dFdx(q.y)), dy = vec2(dFdy(q.x), dFdy(q.y)); dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5); q.x = fract(q.x); vec3 c = textureGrad(t, vec2(q.x, min(q.y, 0.995)), dx, dy).rgb; c = pow(c, vec3(1.0)); return c * 0.95 / max(1.0 - c * 0.95 * 0.35, 0.3); }
      void main() { vec3 d = normalize(vD); vec3 c = vec3(0.0); if (uW.y < 0.999) c += (1.0 - uW.y) * sk(sLow, d, uAz.x); if (uW.y > 0.001) c += uW.y * sk(sNoon, d, uAz.y); c *= uTint * uDim; float m = max(dot(d, uSunW), 0.0); c += uSunI * (pow(m, 900.0) * 0.9 + pow(m, 60.0) * 0.06) * uDim * uPure;
        float h = exp(-max(d.y, 0.0) * 13.0); float g = m * m; g = g * g * 0.55 + pow(m, 24.0) * 0.75; c = mix(c, uAirCol + uAirSun * g, h * clamp(uAir * 110.0, 0.0, 0.96)); gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

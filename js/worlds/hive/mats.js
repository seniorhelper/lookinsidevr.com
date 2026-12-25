// Materials of the meadow. Every surface shares one light model: a low morning sun, light glowing THROUGH leaves and petals
// when you look towards it, soft shade thrown by the grass (one baked top-down shade map, looked up along the sun
// direction), and darkness gathering near the soil.
import * as THREE from 'three';

export function gardenUniforms(uTime, LIGHT, shadeTex, size, cx, cz) {
  return { uTime, uSunW: { value: new THREE.Vector3(...LIGHT.sunDir).normalize() }, uShade: { value: shadeTex }, uShadeR: { value: new THREE.Vector4(cx, cz, 1 / size, 0) }, uWind: { value: 1 }, uSunG: { value: 1 }, uHemG: { value: 1 }, uVeins: { value: null } };
}
const SHADE = `
#define GY (-13.0)
uniform float uSunG, uHemG;
uniform sampler2D uShade; uniform vec4 uShadeR; uniform vec3 uSunW; varying vec3 vWp;
float gShade() { vec2 g = vWp.xz - uSunW.xz / uSunW.y * (vWp.y - GY); float s = texture2D(uShade, (g - uShadeR.xy) * uShadeR.z + 0.5).r; return mix(mix(0.16, 1.0, s), 1.0, smoothstep(3.0, 17.0, vWp.y - GY)); }
float gAO() { return mix(0.34, 1.0, smoothstep(-0.6, 9.0, vWp.y - GY)); }`;

// opts: trans (light through the surface), tint (its colour), ground (no height fade), veins (micro detail strength), sway ('static' | null)
export function gardenMat(params, U, opts = {}) {
  const m = new THREE.MeshStandardMaterial(params), key = JSON.stringify([opts.trans || 0, opts.ground || 0, opts.veins || 0, opts.sway || '', opts.blade || 0, opts.crumb || 0, opts.noRelief || 0]);
  const tint = { value: new THREE.Vector3(...(opts.tint || [1.0, 1.25, 0.45])) }, trans = { value: opts.trans || 0 }, veins = { value: opts.veins || 0 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, opts.uniforms || {}, { uTint: tint, uTrans: trans, uVeinK: veins });
    let vh = 'uniform float uTime, uWind; varying vec3 vWp;\n'; const tan = opts.blade || opts.sway === 'static' && !opts.noRelief; if (tan) vh += 'varying vec3 vTx;\n' + (opts.blade ? '' : 'attribute vec3 aT;\n');
    if (opts.sway === 'static') vh += 'attribute float aSway;\n';
    if (opts.blade) vh += 'attribute vec4 aP; attribute vec4 aB; varying vec3 vTone;\n';
    s.vertexShader = vh + s.vertexShader;
    if (opts.blade) {
      // one blade = a true circular arc: position.x = -1..1 across, position.y = 0..1 along. aP = base xyz + yaw, aB = height, half width, bend, phase
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `
        float bw = aB.z + uWind * (0.045 * sin(uTime * 0.8 + aB.w + aP.x * 0.05) + 0.02 * sin(uTime * 1.9 + aB.w * 2.7)); float ba = bw * position.y, bs = sin(ba), bc = cos(ba);
        float cy = cos(aP.w), sy = sin(aP.w); float fold = 0.42;
        vec3 objectNormal = normalize(vec3(-position.x * fold * 1.3, -bs, bc)); objectNormal = vec3(objectNormal.x * cy + objectNormal.z * sy, objectNormal.y, -objectNormal.x * sy + objectNormal.z * cy);
        #ifdef USE_TANGENT
        vec3 objectTangent = vec3(1.0, 0.0, 0.0);
        #endif`)
        .replace('#include <begin_vertex>', `
        float prof = aB.y * mix(0.5, 1.0, smoothstep(0.0, 0.22, position.y)) * pow(max(1.0 - pow(position.y, 3.2), 0.0), 0.8); float cup = abs(position.x) * prof * fold;
        vec3 q = vec3(position.x * prof, aB.x * bs / bw - bs * cup, aB.x * (1.0 - bc) / bw + bc * cup);
        vec3 transformed = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy) + aP.xyz;
        vTx = (modelViewMatrix * vec4(cy, 0.0, -sy, 0.0)).xyz;
        vTone = vec3(1.0 + 0.34 * fract(aB.w * 1.71), 0.88 + 0.24 * fract(aB.w * 2.93), 0.8 + 0.4 * fract(aB.w * 0.77)); if (fract(aB.w * 4.13) > 0.94) vTone = vec3(1.75, 1.28, 0.95);`);
    } else if (opts.sway === 'static') {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        ${tan ? 'vTx = (modelViewMatrix * vec4(aT, 0.0)).xyz;' : ''}
        { float ph = position.x * 0.045 + position.z * 0.06; float k = aSway * uWind; transformed += k * vec3(0.42 * sin(uTime * 0.62 + ph) + 0.12 * sin(uTime * 1.7 + ph * 3.0), 0.05 * sin(uTime * 0.9 + ph * 2.0), 0.30 * sin(uTime * 0.51 + ph * 1.3)); }`);
    }
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif
      #include <project_vertex>`);
    s.fragmentShader = SHADE + '\nuniform vec3 uTint; uniform float uTrans, uVeinK; uniform sampler2D uVeins;\n' + (opts.blade ? 'varying vec3 vTone;\n' : '') + (tan ? 'varying vec3 vTx; uniform sampler2D uRelief; uniform float uReliefK;\n' : '') + (opts.fragHead || '') + s.fragmentShader;
    if (opts.map) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', opts.map).replace('#include <color_fragment>', '');
    if (tan) { s.uniforms.uRelief = { value: opts.relief }; s.uniforms.uReliefK = { value: opts.reliefK || 0.8 }; s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 rn = texture2D(uRelief, vMapUv, 0.8).xyz * 2.0 - 1.0; vec3 tx = normalize(vTx - normal * dot(vTx, normal)); vec3 ty = cross(normal, tx) * faceDirection; float k = uReliefK * (1.0 - smoothstep(18.0, 50.0, vViewPosition.z)); normal = normalize(normal + (tx * rn.x + ty * rn.y) * k * faceDirection); }`); }
    if (opts.normal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', opts.normal);
    if (opts.blade) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, 0.9);\n diffuseColor.rgb *= vTone;');
    if (opts.veins) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float vd = 1.0 - smoothstep(5.0, 16.0, vViewPosition.z); if (vd > 0.01) diffuseColor.rgb *= mix(1.0, texture2D(uVeins, vMapUv * vec2(34.0, 25.5)).r * 1.78, uVeinK * vd); }');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float gs = gShade(), ga = ${opts.ground ? '1.0' : 'gAO()'};
      reflectedLight.directDiffuse *= gs * uSunG; reflectedLight.directSpecular *= gs * uSunG; reflectedLight.indirectDiffuse *= uHemG * ga${opts.ground ? ' * mix(0.6, 1.0, gs)' : ''}; reflectedLight.indirectSpecular *= ga * mix(0.35, 1.0, gs);
      #if NUM_DIR_LIGHTS > 0
      { float through = max(dot(-normal, directionalLights[0].direction), 0.0); float fwd = 0.55 + 0.9 * pow(max(dot(-geometryViewDir, directionalLights[0].direction), 0.0), 4.0);
        reflectedLight.directDiffuse += uTrans * through * fwd * gs * uSunG * directionalLights[0].color * diffuseColor.rgb * uTint * 0.318; }
      #endif`);
  };
  m.customProgramCacheKey = () => 'meadow' + key + (opts.id || '');
  return m;
}
export function groundMat(U, tex) {
  // two photo-scanned soils (crumbly earth, bark mulch) mixed by painted masks, a second scale to hide the repeat, green algae/moss film
  return gardenMat({ map: tex.soilC, normalMap: tex.soilN, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.94, metalness: 0, vertexColors: true, envMapIntensity: 0.55 }, U, { ground: 1, id: 'g',
    uniforms: { uMC: { value: tex.mulchC }, uMN: { value: tex.mulchN }, uMossC: { value: tex.mossC } },
    fragHead: 'uniform sampler2D uMC, uMN, uMossC; float gMix;\n',
    map: `{ vec2 p = vWp.xz; vec3 a = min(texture2D(map, p / 9.0).rgb, vec3(0.22, 0.17, 0.12)), a2 = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * p / 31.0).rgb; vec3 m = min(texture2D(uMC, p / 13.0).rgb, vec3(0.16, 0.11, 0.08));
        float la = dot(a, vec3(0.33)); gMix = smoothstep(0.35, 0.65, vColor.r + (dot(m, vec3(0.33)) - la) * 1.6); vec3 c = mix(a * (0.7 + 9.0 * dot(a2, vec3(0.33))), m * 2.0, gMix);
        vec3 ms = texture2D(uMossC, p / 6.0).rgb; float mk = smoothstep(0.4, 0.75, vColor.g + (la - 0.06) * 2.0); c = mix(c, ms * 0.8, mk); diffuseColor.rgb *= c * vColor.b * 1.3; }`,
    normal: `{ vec2 p = vWp.xz; vec3 mn = mix(texture2D(normalMap, p / 9.0).xyz, texture2D(uMN, p / 13.0).xyz, gMix) * 2.0 - 1.0; mn.xy *= normalScale * (1.0 - smoothstep(14.0, 60.0, vViewPosition.z));
        normal = normalize(normal + (viewMatrix * vec4(mn.x, 0.0, -mn.y, 0.0)).xyz); }`.replace('normalScale *', '1.4 *') });
}

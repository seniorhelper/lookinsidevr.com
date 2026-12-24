// Materials of the Jurassic plain. Every surface shares one light model: a low morning sun, light glowing THROUGH leaves when you look
// towards it, soft dappled shade thrown by the trees (one baked top-down shade map, looked up along the sun direction), and air that
// gets milkier with distance and near the damp ground, warmer towards the sun.
import * as THREE from 'three';

export const LOD_A = 30, LOD_D = 56, LOW_D = 33;      // metres: whole trees and small ferns end here
export function sceneUniforms(uTime, LIGHT, size, cx, cz) {
  return { uTime, uSunW: { value: new THREE.Vector3(...LIGHT.sunDir).normalize() }, uShade: { value: null }, uShadeR: { value: new THREE.Vector4(cx, cz, 1 / size, 0) }, uWind: { value: 1 }, uSunFog: { value: new THREE.Color() }, uLodEye: { value: new THREE.Vector3(1e4, 0, 0) }, uMist: { value: 0.40 }, uToday: { value: 0 } };
}
const HEAD = `
uniform sampler2D uShade; uniform vec4 uShadeR; uniform vec3 uSunW, uSunFog; uniform float uMist; varying vec3 vWp;
float gShade() { vec2 g = vWp.xz - uSunW.xz / uSunW.y * vWp.y; float s = texture2D(uShade, clamp((g - uShadeR.xy) * uShadeR.z + 0.5, 0.0, 1.0)).r; return mix(mix(0.05, 1.0, s), 1.0, smoothstep(7.0, 22.0, vWp.y)); }`;
export const FOG = `
#ifdef USE_FOG
  { float fd = length(vWp - cameraPosition), ff = 1.0 - exp(-fogDensity * fogDensity * fd * fd); vec3 fv = (vWp - cameraPosition) / max(fd, 0.001);
    float low = exp(-max(vWp.y - 0.6, 0.0) * 0.17) * (0.62 + 0.38 * sin(vWp.x * 0.071 + 1.7 * sin(vWp.z * 0.053)) * sin(vWp.z * 0.083 + vWp.x * 0.031)); ff = 1.0 - (1.0 - ff) * (1.0 - uMist * low * (1.0 - exp(-max(fd - 7.0, 0.0) * 0.017)));
    float sg = max(dot(fv, uSunW), 0.0); vec3 fc = mix(fogColor, uSunFog, sg * sg * sg); gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff); }
#endif`;
const NOFLIP = THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '').replace(/tbn\[0\] \*= faceDirection;\s*tbn\[1\] \*= faceDirection;/, '');
const FLIP = THREE.ShaderChunk.normal_fragment_begin;

// opts: trans (light through the surface), tint (its colour), sway, soft (keep crown normals on both faces), ground, map / normal / fragHead (shader parts), id
export function dinoMat(params, U, opts = {}) {
  const m = new THREE.MeshStandardMaterial(params), alp = { value: opts.leaf || 0 }, tint = { value: new THREE.Vector3(...(opts.tint || [1.0, 1.25, 0.45])) }, trans = { value: opts.trans || 0 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, opts.uniforms || {}, { uTint: tint, uTrans: trans, uAlp: alp });
    s.vertexShader = 'uniform float uTime, uWind; varying vec3 vWp;\n' + (opts.sway ? 'attribute float aSway;\n' : '') + (opts.vertHead || '') + s.vertexShader;
    if (opts.sway) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float ph = position.x * 0.13 + position.z * 0.17, k = aSway * uWind; transformed += k * vec3(0.30 * sin(uTime * 0.55 + ph) + 0.10 * sin(uTime * 1.45 + ph * 3.1), 0.07 * sin(uTime * 0.85 + ph * 2.0), 0.22 * sin(uTime * 0.47 + ph * 1.3) + 0.06 * sin(uTime * 1.2 + position.y)); }`);
    // small ferns sink into the ground far away; whole trees dissolve into their far version, and back, over a slow 8 m band (through the edge smoothing samples, so no dots)
    if (opts.low) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y -= 1.5 * smoothstep(${(opts.low - 11).toFixed(1)}, ${opts.low.toFixed(1)}, distance(position.xz, cameraPosition.xz));`);
    if (opts.fade) { s.vertexShader = 'attribute vec2 aRoot; uniform vec3 uLodEye; varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float dq = distance(aRoot, uLodEye.xz) + 6.0 * fract(sin(dot(aRoot, vec2(12.99, 78.23))) * 43758.5); vFade = clamp((dq - ${LOD_A.toFixed(1)}) / ${(LOD_D - LOD_A).toFixed(1)}, 0.0, 1.0);${opts.fade < 0 ? ' transformed.xz += normalize(aRoot - uLodEye.xz) * 1.1 * (1.0 - vFade);' : ''} }`);
      // the light version grows outward from the trunk behind the detailed tree, then the detailed one gives way from its tips inward: always one connected tree, fixed to the world, so nothing crawls over the picture
      s.vertexShader = s.vertexShader.replace('varying float vFade;', 'varying float vFade; varying vec2 vRel;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRel = position.xz - aRoot;');
      s.fragmentShader = 'varying float vFade; varying vec2 vRel;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      { vec3 cq = vWp * 1.6; float w = 0.5 + 0.167 * (sin(cq.x + 1.3 * sin(cq.y * 0.7)) + sin(cq.y * 1.3 + cq.z) + sin(cq.z * 1.1 - cq.x * 0.6)); float rr = clamp(length(vRel) / 11.0, 0.0, 1.0);
        float q = ${opts.fade > 0 ? '1.0 - smoothstep(0.0, 0.16, vFade * 2.0 - 1.0 - 0.84 * ((1.0 - rr) * 0.82 + w * 0.18))' : 'smoothstep(0.0, 0.16, vFade * 2.0 - 0.84 * (rr * 0.82 + w * 0.18))'}; diffuseColor.a *= q; if (diffuseColor.a < 0.03) discard; }`); }
    if (opts.vert) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + opts.vert);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif
      #include <project_vertex>`);
    let f = HEAD + '\nuniform vec3 uTint; uniform float uTrans, uAlp;\n' + (opts.fragHead || '') + s.fragmentShader;
    if (opts.map) f = f.replace('#include <map_fragment>', opts.map).replace('#include <color_fragment>', '');
    // thin leaves keep their cover in the distance instead of melting away
    if (opts.leaf) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n { vec2 tx = vMapUv * vec2(textureSize(map, 0)); vec2 dx = dFdx(tx), dy = dFdy(tx); diffuseColor.a *= 1.0 + uAlp * max(0.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0.0); }');
    f = f.replace('#include <normal_fragment_begin>', opts.soft ? NOFLIP : FLIP);
    if (opts.normal) f = f.replace('#include <normal_fragment_maps>', opts.normal);
    if (opts.rough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + opts.rough);
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float gs = gShade();
      reflectedLight.directDiffuse *= gs; reflectedLight.directSpecular *= gs; reflectedLight.indirectDiffuse *= mix(0.55, 1.0, gs)${opts.fill ? ' * ' + opts.fill.toFixed(2) : ''}; reflectedLight.indirectSpecular *= mix(0.4, 1.0, gs);${opts.soft ? ' reflectedLight.directSpecular *= 0.06; reflectedLight.indirectSpecular *= 0.4;' : ''}
      #if NUM_DIR_LIGHTS > 0
      if (uTrans > 0.0) { vec3 sd = directionalLights[0].direction; float through = max(dot(-normal, sd) * 0.7 + 0.3, 0.0); float fwd = 0.45 + 1.1 * pow(max(dot(-geometryViewDir, sd), 0.0), 3.0);
        reflectedLight.directDiffuse += uTrans * through * fwd * gs * directionalLights[0].color * diffuseColor.rgb * uTint * 0.318; }
      #endif`).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', FOG + '\n#include <tonemapping_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'dino' + JSON.stringify([!!opts.trans, !!opts.sway, !!opts.soft, !!opts.leaf, opts.low || 0, opts.fade || 0, opts.id || '']);
  return m;
}
export function groundMat(U, tex, PR) {
  // forest litter with moss, wet river mud and pebbles (all photo-scanned) mixed by painted masks and height; banded red, green and grey mudstone tints on the
  // banks; a second larger scale hides the repeat. PR = rectangle of the footprint layer. uToday turns the mud with the prints into pale rock.
  return dinoMat({ map: tex.litterC, normalMap: tex.litterN, roughness: 0.95, metalness: 0, vertexColors: true, envMapIntensity: 0.6 }, U, { id: 'g',
    uniforms: { uMC: { value: tex.mudC }, uMN: { value: tex.mudN }, uGC: { value: tex.gravelC }, uGN: { value: tex.gravelN }, uPr: { value: tex.prints }, uPrR: { value: new THREE.Vector4(...PR) } },
    fragHead: 'uniform sampler2D uMC, uMN, uGC, uGN, uPr; uniform vec4 uPrR; uniform float uToday; float gMud, gGrav, gWet; vec4 gPr;\n',
    map: `{ vec2 p = vWp.xz, q = mat2(0.8, 0.6, -0.6, 0.8) * p; float dist = length(vWp - cameraPosition), fr = smoothstep(9.0, 40.0, dist);
        vec3 l = mix(texture2D(map, p / 2.7).rgb, texture2D(map, q / 13.0).rgb, 0.3 + 0.5 * fr), big = texture2D(map, q / 47.0).rgb, md = mix(texture2D(uMC, p / 3.1).rgb, texture2D(uMC, q / 15.0).rgb, 0.3 + 0.5 * fr), gv = mix(texture2D(uGC, p / 1.7).rgb, texture2D(uGC, q / 9.0).rgb, 0.15 + 0.6 * fr);
        float la = dot(l, vec3(0.33)), bl = dot(big, vec3(0.33)); gMud = smoothstep(0.32, 0.68, vColor.r + (la - 0.09) * 1.6); gGrav = smoothstep(0.35, 0.65, vColor.g + (dot(gv, vec3(0.33)) - 0.17) * 1.1);
        float band = 0.5 + 0.5 * sin(vWp.y * 5.2 + 1.4 * sin(p.x * 0.05) + 1.1 * sin(p.y * 0.07)); vec3 ms = mix(vec3(1.32, 0.86, 0.68), vec3(0.88, 1.06, 0.86), band); ms = mix(vec3(1.0), ms, 0.75 * vColor.b);
        gWet = 1.0 - smoothstep(0.05, 1.15, vWp.y + (dot(md, vec3(0.33)) - 0.1) * 2.0); float mk = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.x * 0.43 + 1.9 * sin(p.y * 0.31)) * sin(p.y * 0.52 + 1.3 * sin(p.x * 0.23)) + (la - 0.09) * 2.2); l *= mix(vec3(1.06, 0.92, 0.80), vec3(0.74, 0.90, 0.62), mk * 0.8) * (0.45 + 5.4 * bl); md *= ms * (0.75 + 2.6 * bl);
        gPr = vec4(0.5, 0.5, 1.0, 0.0); vec2 pu = (p - uPrR.xy) / uPrR.zw + 0.5; float inP = step(max(abs(pu.x - 0.5), abs(pu.y - 0.5)), 0.499); if (inP > 0.5) { gPr = texture2D(uPr, pu); gPr.a = 1.0 - gPr.a; gPr.b *= 1.3; }
        md *= mix(1.0, gPr.b, 0.85); l = mix(l, vec3(0.052, 0.074, 0.028) * (0.45 + 6.0 * la), fr * 0.72); vec3 c = mix(l, md, gMud); c = mix(c, gv, gGrav); c *= mix(1.0, 0.50, gWet * (1.0 - 0.35 * gGrav)); 
        vec3 rock = vec3(0.36, 0.29, 0.21) * (0.6 + 3.4 * dot(md, vec3(0.33))) * mix(1.0, gPr.b, 0.7); float td = uToday * inP * smoothstep(0.0, 0.16, 0.5 - max(abs(pu.x - 0.5), abs(pu.y - 0.5))); c = mix(c, rock, td); gWet *= 1.0 - td; gPr.a *= 1.0 - td;
        c = mix(c, vec3(0.045, 0.045, 0.035), gPr.a * 0.75); diffuseColor.rgb = c; }`,
    normal: `{ vec2 p = vWp.xz; vec3 mn = mix(mix(texture2D(normalMap, p / 2.7).xyz, texture2D(uMN, p / 3.1).xyz, gMud), texture2D(uGN, p / 1.7).xyz, gGrav) * 2.0 - 1.0; mn.xy *= 1.25 * (1.0 - smoothstep(5.0, 34.0, vViewPosition.z)) * (1.0 - gPr.a);
        mn.xy += (gPr.xy * 2.0 - 1.0) * 2.1; normal = normalize(normal + (viewMatrix * vec4(mn.x, 0.0, -mn.y, 0.0)).xyz); }`,
    rough: 'roughnessFactor = mix(mix(0.96, 0.62, gMud * 0.6), 0.34, gWet * (1.0 - 0.4 * gGrav)); roughnessFactor = mix(roughnessFactor, 0.12, gPr.a);' });
}
export function waterMat(U, tex) {
  return dinoMat({ color: 0xffffff, normalMap: tex.waterN, roughness: 0.2, metalness: 0, transparent: true, envMapIntensity: 1.25 }, U, { id: 'w', vertHead: 'attribute float aDepth; varying float vDep;\n', vert: 'vDep = aDepth;',
    fragHead: 'varying float vDep; uniform float uTime; float gRip;\n',
    map: `{ float d = max(vDep, 0.0); vec3 shallow = vec3(0.150, 0.135, 0.085), deep = vec3(0.030, 0.052, 0.042); diffuseColor.rgb = mix(shallow, deep, 1.0 - exp(-d * 2.4)); diffuseColor.a = smoothstep(0.0, 0.10, d) * mix(0.55, 0.97, 1.0 - exp(-d * 3.4)); gRip = length(vWp - cameraPosition); }`,
    normal: `{ vec2 p = vWp.xz; vec2 f = vec2(uTime * 0.10, uTime * 0.018); vec2 n = texture2D(normalMap, p / 3.4 - f).xy + texture2D(normalMap, (mat2(0.8, 0.6, -0.6, 0.8) * p) / 7.9 - f * 0.7).xy - 1.0; vec2 n2 = texture2D(normalMap, p / 31.0 - f * 0.2).xy * 2.0 - 1.0;
        float k = 0.34 * (1.0 - smoothstep(6.0, 60.0, gRip)); vec3 wn = normalize(vec3(n.x * k + n2.x * 0.10, 1.0, n.y * k + n2.y * 0.10)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`,
    rough: 'roughnessFactor = mix(0.16, 0.34, smoothstep(4.0, 70.0, gRip));' });
}

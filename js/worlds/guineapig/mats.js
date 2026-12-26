// Shared surface shader for the guinea pig ride: photo-scanned materials with baked contact shade (a top-down shade map per
// place), light glowing through grass and leaves, wind, bending hay and grass blades, and Fluffles' own soft shadow.
import * as THREE from 'three';
export const PIG = { value: new THREE.Vector4(0, 0, 0, 0) };   // x, z, yaw, strength of the shadow under Fluffles
export const PIXEL = { value: 0.0014 };   // size of one screen pixel, one metre from the eye
export function placeUniforms(uTime, sun, shade, size, cx, cz) { return { uTime, uSunW: { value: new THREE.Vector3(...sun).normalize() }, uShade: { value: shade }, uShadeR: { value: new THREE.Vector4(cx, cz, 1 / size, 0) }, uPig: PIG, uPx: PIXEL }; }
const HEAD = `
uniform sampler2D uShade; uniform vec4 uShadeR, uPig; uniform vec3 uSunW; varying vec3 vWp;
float pigShade() { vec2 d = vWp.xz - uPig.xy; float c = cos(uPig.z), s = sin(uPig.z); vec2 q = vec2(d.x * c - d.y * s, d.x * s + d.y * c) / vec2(1.75, 3.2); float e = length(q); return 1.0 - uPig.w * 0.80 * smoothstep(1.35, 0.25, e) * smoothstep(1.6, 0.2, vWp.y - 0.4); }
float mapShade(float hf) { vec2 g = vWp.xz - uSunW.xz / uSunW.y * vWp.y * hf; vec2 u = (g - uShadeR.xy) * uShadeR.z + 0.5; float s = texture2D(uShade, u).r; vec2 e = abs(u - 0.5); return mix(s, 0.8, smoothstep(0.46, 0.5, max(e.x, e.y))); }`;
// the window side of the room is warm and bright, the far side cooler and dim; inside the carrier it is dusky
const HOMEL = `
float inCarrier() { vec3 d = (vWp - vec3(67.5, 4.5, 17.8)) / vec3(4.50, 4.55, 6.6); vec3 a = abs(d); return smoothstep(1.02, 0.97, max(a.x, max(a.y, a.z))) * smoothstep(-1.0, 0.1, d.z); }
vec3 homeWin(vec3 nv) { vec3 n = normalize((vec4(nv, 0.0) * viewMatrix).xyz), w = vec3(7.5, 20.0, 1.0) - vWp; float f = 0.5 + 0.5 * dot(n, normalize(w)); return mix(vec3(0.40, 0.42, 0.46), vec3(1.20, 1.13, 1.02), f * f) * (1.0 - 0.55 * inCarrier()); }
`;
// opts: place 'home' | 'wild'; ground (contact shade from the map, both light kinds); nodir (no sun reaches it); trans + tint (light through it);
// blade / hay (instanced bent strips); sway (instanced, by height); map, normal (shader overrides); head (extra declarations); uniforms; id
export function mat(params, U, opts = {}) {
  const m = new (opts.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(params), key = 'gp' + (opts.id || '') + [opts.place || 'wild', opts.ground || 0, opts.nodir || 0, opts.blade || 0, opts.hay || 0, opts.sway || 0, opts.tuft || 0, opts.fade ? 1 : 0, opts.trans ? 1 : 0].join('_');
  const tint = { value: new THREE.Vector3(...(opts.tint || [1.1, 1.2, 0.5])) }, trans = { value: opts.trans || 0 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, opts.uniforms || {}, { uTint: tint, uTrans: trans });
    s.vertexShader = 'uniform float uTime; varying vec3 vWp;\n' + (opts.blade ? 'uniform float uPx; attribute vec4 aP; attribute vec4 aB; varying vec3 vTone;\n' : '') + s.vertexShader;
    if (opts.blade) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `
        float bw = aB.z + 0.05 * sin(uTime * 0.75 + aP.x * 0.07 + aP.z * 0.05) * smoothstep(0.5, 6.0, aB.x) + 0.018 * sin(uTime * 1.7 + aB.w * 2.7), ba = bw * position.y, bs = sin(ba), bc = cos(ba), cy = cos(aP.w), sy = sin(aP.w), fold = 0.45;
        vec3 objectNormal = normalize(vec3(-position.x * fold * 1.3, -bs, bc)); objectNormal = vec3(objectNormal.x * cy + objectNormal.z * sy, objectNormal.y, -objectNormal.x * sy + objectNormal.z * cy);
        #ifdef USE_TANGENT
        vec3 objectTangent = vec3(1.0, 0.0, 0.0);
        #endif`).replace('#include <begin_vertex>', `
        float prof = aB.y * mix(0.38, 1.0, smoothstep(0.0, 0.3, position.y)) * pow(max(1.0 - pow(position.y, 2.6), 0.0), 0.8), cup = abs(position.x) * prof * fold; prof = max(prof, 0.7 * uPx * distance(cameraPosition, aP.xyz) * (1.0 - pow(position.y, 8.0)));   // never thinner than a pixel, so far grass cannot shimmer
        vec3 q = vec3(position.x * prof, aB.x * bs / bw - bs * cup, aB.x * (1.0 - bc) / bw + bc * cup), transformed = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy) + aP.xyz;
        float rA = fract(aB.w * 1.71), rB = fract(aB.w * 4.13), dry = smoothstep(0.45, 0.62, rB); vec3 gr = vec3(1.05 + 0.45 * rA, 1.0 + 0.2 * rA, 0.75), st = vec3(2.9, 1.85, 1.55) * (0.75 + 0.4 * rA);
        vTone = mix(gr, st, clamp(dry + 0.55 * smoothstep(0.55, 1.0, position.y), 0.0, 1.0)); vTone *= mix(0.40, 1.0, smoothstep(0.0, 0.28, position.y));`);
    if (opts.tuft) { s.vertexShader = 'attribute float aVar; varying float vLift;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2((uv.x * 0.96 + 0.02 + aVar) * 0.25, uv.y); vLift = uv.y;')
      .replace('#include <beginnormal_vertex>', 'vec3 tc = instanceMatrix[3].xyz, tv = normalize(cameraPosition - tc), tr = normalize(vec3(tv.z, 0.0, -tv.x)), tu = cross(tv, tr); vec3 objectNormal = normalize(vec3(0.0, 0.8, 0.0) + tr * position.x * 0.9 + tu * position.y * 0.6 + tv * 0.35);')
      .replace('#include <begin_vertex>', 'vec3 transformed = (tr * position.x + tu * position.y + tv * 0.08) ;\n vFar = 1.0 - smoothstep(15.0, 25.0, distance(cameraPosition, tc));   // far tufts dissolve into the rug, which carries on the pattern; they never change size'); s.vertexShader = 'varying float vFar;\n' + s.vertexShader; }
    // far thin stems dissolve sample by sample (alpha to coverage) instead of shimmering; they never grow or shrink
    if (opts.fade) { s.vertexShader = 'varying float vFar;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n        vFar = 1.0 - smoothstep(${opts.fade[0].toFixed(1)}, ${opts.fade[1].toFixed(1)}, distance(cameraPosition, instanceMatrix[3].xyz));`); }
    if (opts.rustle) s.vertexShader = 'uniform vec4 uRustle;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 o = instanceMatrix[3].xyz; float k = uRustle.w * smoothstep(6.0, 0.5, distance(o, uRustle.xyz)); transformed += k * vec3(0.0, sin(uTime * 23.0 + o.x * 9.0 + position.x * 3.0), sin(uTime * 19.0 + o.z * 7.0 + position.x * 2.0)) * vec3(0.0, 0.030, 0.045); }`);   // a tap on the pile
    if (opts.cut) s.vertexShader = 'attribute float aCut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n        transformed.x = max(transformed.x, aCut);');   // the part already eaten ends at his teeth
    if (opts.vhead) s.vertexShader = opts.vhead + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + opts.vmain);
    if (opts.sway) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 o = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float k = position.y * position.y * ${(+opts.sway).toFixed(4)}; transformed.xz += k * vec2(sin(uTime * 0.75 + o.x * 0.07 + o.z * 0.05), 0.7 * sin(uTime * 0.9 + o.x * 0.11)); }`);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif
      #include <project_vertex>`);
    const win = opts.place === 'home' && !opts.lit && !opts.ground && !opts.nodir; s.fragmentShader = HEAD + (win ? HOMEL : '') + '\nuniform vec3 uTint; uniform float uTrans;\n' + (opts.blade ? 'varying vec3 vTone;\n' : '') + (opts.fade || opts.tuft ? 'varying float vFar;\n' : '') + (opts.head || '') + s.fragmentShader;
    if (opts.map) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', opts.map); if (opts.colorOff) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '');
    if (opts.fade) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if (vFar < 0.02) discard; diffuseColor.a = vFar;'); if (opts.surf) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', opts.surf).replace('#include <metalnessmap_fragment>', '');
    if (opts.normal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', opts.normal);
    if (opts.blade) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '{ vec4 tb = texture2D(map, vMapUv * vec2(1.0, 0.35), 1.2); diffuseColor.rgb *= mix(vec3(dot(tb.rgb, vec3(0.4, 0.5, 0.1))) * vec3(1.0, 0.95, 0.62), tb.rgb, 0.45) * 1.0 * vTone; }');
    const home = opts.place === 'home', sh = opts.lit ? opts.lit[0] : opts.nodir ? '0.0' : home ? (opts.ground ? 'mapShade(0.0)' : 'mix(mapShade(0.0), 1.0, smoothstep(0.4, 7.0, vWp.y)) * (1.0 - 0.85 * inCarrier())') : (opts.ground ? 'mapShade(1.0)' : 'mix(mapShade(1.0), 1.0, smoothstep(4.0, 13.0, vWp.y))');
    const amb = opts.lit ? opts.lit[1] : opts.nodir ? 'pigShade()' : home ? (opts.ground ? '(0.25 + 0.75 * mapShade(0.0)) * pigShade()' : '(0.55 + 0.45 * smoothstep(0.0, 3.5, vWp.y)) * pigShade()') : (opts.ground ? '(0.62 + 0.38 * gs) * pigShade()' : opts.noh ? '1.0' : 'mix(0.42, 1.0, smoothstep(-0.4, 6.5, vWp.y))');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float gs = ${sh}${opts.ground ? ' * pigShade()' : ''}, ga = ${amb};
      reflectedLight.directDiffuse *= gs; reflectedLight.directSpecular *= gs; reflectedLight.indirectDiffuse *= ga; reflectedLight.indirectSpecular *= ga * mix(0.5, 1.0, gs);
      ${win ? 'reflectedLight.indirectDiffuse *= homeWin(normal);' : ''}
      #if NUM_DIR_LIGHTS > 0
      ${opts.trans ? `{ float through = max(dot(-normal, directionalLights[0].direction), 0.0), fwd = 0.55 + 0.9 * pow(max(dot(-geometryViewDir, directionalLights[0].direction), 0.0), 4.0); reflectedLight.directDiffuse += uTrans * through * fwd * gs * directionalLights[0].color * diffuseColor.rgb * uTint * 0.318; }` : ''}
      #endif`);
  };
  if (m.alphaToCoverage) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }   // soft edges must not leave holes in the picture's alpha
  m.customProgramCacheKey = () => key; return m;
}
const A = new URL('../../../assets/guineapig/', import.meta.url).href;
export async function loadTex(name, { srgb = false, repeat = true, aniso = 4, flip = true } = {}) {
  try { const r = await fetch(A + name); if (!r.ok) throw new Error('missing ' + name);
    const bmp = await createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(bmp); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t;
  } catch (e) { console.warn('[guineapig] ' + name, e); const d = new THREE.DataTexture(new Uint8Array(/_n/.test(name) ? [128, 128, 255, 255] : [150, 135, 110, 255]), 1, 1); if (srgb) d.colorSpace = THREE.SRGBColorSpace; d.needsUpdate = true; return d; }
}
// the kitchen: one mesh with a colour, a baked light value and a surface (roughness, metal, wood, tile) at every vertex, plus the floor's light map
export async function loadKitchen(name) {
  const r = await fetch(A + name); if (!r.ok) throw new Error('missing ' + name); const buf = await r.arrayBuffer(), hl = new Uint32Array(buf, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), n = h.n; let o = 4 + hl; const g = new THREE.BufferGeometry();
  const at = (T, b, nm) => { const a = new THREE.BufferAttribute(new T(buf, o, n * 4), 4, nm); o += n * 4 * b; return a; }; g.setAttribute('position', at(Int16Array, 2, true)); g.setAttribute('normal', at(Int8Array, 1, true)); g.setAttribute('aKc', at(Uint8Array, 1, true)); g.setAttribute('aKs', at(Uint8Array, 1, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, o, h.ni), 1)); o += h.ni * 4; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.45, 0.25, 0), 1.2); return { geo: g, scale: h.scale, floor: new Uint8Array(buf, o, h.floor * h.floor), size: h.floor };
}
export const RUSTLE = { value: new THREE.Vector4(0, 0, 0, 0) };   // where a pile was tapped, and how much it still moves
export const loadJson = async n => (await fetch(A + n)).json(); export const ASSETS = A;
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
// merge plain geometries into one, each painted with a colour or a function (position, normal) -> [r,g,b]
export function merge(list) {
  let nv = 0, ni = 0; for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new Uint32Array(ni); let o = 0, k = 0;
  for (const [g, col] of list) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = p.count; for (let i = 0; i < c; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), d = n.getZ(i); P.set([x, y, z], (o + i) * 3); N.set([a, b, d], (o + i) * 3); if (u) T.set([u.getX(i), u.getY(i)], (o + i) * 2); C.set(typeof col === 'function' ? col([x, y, z], [a, b, d]) : col || [1, 1, 1], (o + i) * 3); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.getX(i) + o; else for (let i = 0; i < c; i++) I[k++] = i + o; o += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
// one bent hay stem: a thin 3-sided stalk with a kink and a leaf-like flat end; length 1 along x, unit radius scaled per instance
export function hayStem(k, seg = 5) {
  const R = rng(90 + k * 7), p = [], n = [], uv = [], ix = [], bend = (R() - 0.5) * 1.5, kink = 0.3 + R() * 0.4, kb = (R() - 0.5) * 0.45, wv = R() * 6, wide = k % 3 === 2 ? 2.4 : 1; let x = -0.5, y = 0, z = 0, a = -bend / 2, b = 0;
  for (let j = 0; j <= seg; j++) { const t = j / seg; if (j) { a += bend / seg + (t > kink && t - 1 / seg <= kink ? kb : 0); b = 0.2 * Math.sin(t * 5 + wv); x += Math.cos(a) / seg; y += Math.sin(a) / seg; z += b / seg; } const r = 0.0085 * (1 - 0.55 * t) * (j === seg ? 0.35 : 1);
    for (let i = 0; i <= 3; i++) { const q = i / 3 * TAU, c = Math.cos(q), s = Math.sin(q); p.push(x - Math.sin(a) * c * r, y + Math.cos(a) * c * r, z + s * r * wide); n.push(-Math.sin(a) * c, Math.cos(a) * c, s); uv.push(i / 3 * 0.12 + k * 0.13, t * 0.9); } }
  for (let j = 0; j < seg; j++) for (let i = 0; i < 3; i++) { const q = j * 4 + i; ix.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
export const HAYCOL = [[0.60, 0.58, 0.30], [0.50, 0.56, 0.26], [0.72, 0.65, 0.40], [0.42, 0.52, 0.22], [0.80, 0.70, 0.46], [0.36, 0.46, 0.18]];
// place hay stems: spots = [x, y, z, yaw, pitch, length, thickness, shade]
export function hayMesh(spots, material, kinds = 4, seg = 5) {
  const out = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), P = V(), S = V();
  for (let k = 0; k < kinds; k++) { const L = spots.filter((_, i) => i % kinds === k); if (!L.length) continue; const im = new THREE.InstancedMesh(hayStem(k, seg), material, L.length); L.forEach((s, i) => { e.set((i * 2.4) % 6.28, s[3], s[4], 'YZX'); q.setFromEuler(e); M.compose(P.set(s[0], s[1], s[2]), q, S.set(s[5], s[5] * 0.6 + s[6] * 2, s[5] * 0.6 + s[6] * 2)); im.setMatrixAt(i, M); const h = HAYCOL[(i * 7 + k) % 6], v = (s[7] ?? 1) * (0.8 + 0.4 * ((i * 0.618) % 1)); im.setColorAt(i, c.setRGB(h[0] * v, h[1] * v, h[2] * v)); }); im.computeBoundingSphere(); im.name = 'hay'; out.push(im); }
  return out;
}
export const vary = (p, f) => Math.sin(p[0] * f + 1.3 * Math.sin(p[2] * f * 0.7)) * Math.sin(p[2] * f * 1.1 + p[1] * f);

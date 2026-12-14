// Shared helpers for the atom world: geometry builders, material tweaks (instanced jiggle / tumble done on the GPU),
// soft additive glow shaders and point sparkles. Flash safety: every animated glow here changes slowly (well under 1 Hz).
import * as THREE from 'three';

// fog for custom additive shaders: they fade to black in the haze (instead of turning fog-colored), so nothing glows through it
export const fogU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
export const FOGK = `uniform float fogDensity; float fogK(float d){ return exp(-fogDensity * fogDensity * d * d); }`;
export const HASH = `float hsh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`;

// rounded cube (edges bevelled with radius r, unit size), with per-face 0..1 UVs from BoxGeometry
export function roundedBox(r = 0.06, seg = 6) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), p = g.attributes.position, h = 0.5 - r, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z)));
    v.sub(c); const l = v.length(); if (l > 1e-6) v.multiplyScalar(r / l); v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

// merge geometries that share attributes (position, normal, plus uv/color when all have them)
export function merge(list) {
  const keys = ['position', 'normal', 'uv', 'color'].filter(k => list.every(g => g.attributes[k]));
  let nv = 0, ni = 0; list.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const out = new THREE.BufferGeometry(), arrs = {}; keys.forEach(k => arrs[k] = new Float32Array(nv * list[0].attributes[k].itemSize));
  const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let ov = 0, oi = 0;
  for (const g of list) { const n = g.attributes.position.count;
    keys.forEach(k => arrs[k].set(g.attributes[k].array, ov * g.attributes[k].itemSize));
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[oi++] = a[i] + ov; } else for (let i = 0; i < n; i++) idx[oi++] = i + ov;
    ov += n; }
  keys.forEach(k => out.setAttribute(k, new THREE.BufferAttribute(arrs[k], list[0].attributes[k].itemSize))); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
// give a geometry a flat vertex color (so merged parts keep their own color)
export function tint(g, col) { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; }

/* Instanced motion on the GPU (no per-frame CPU work). Seeded by each instance's position.
   jiggle: small wobble in place (amp meters, f = base frequency in Hz). tumble: slow rotation about a random axis plus a wander. */
export function addMotion(mat, { uTime, jiggle = 0, freq = 0.8, tumble = 0, wander = 0, key = 'm', rim = null, rimPow = 2.5 }) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime; if (rim) sh.uniforms.uRim = { value: rim };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float uTime; ${HASH}
mat3 rotAx(vec3 a, float t){ a = normalize(a); float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(c + a.x*a.x*k, a.y*a.x*k + a.z*s, a.z*a.x*k - a.y*s,  a.x*a.y*k - a.z*s, c + a.y*a.y*k, a.z*a.y*k + a.x*s,  a.x*a.z*k + a.y*s, a.y*a.z*k - a.x*s, c + a.z*a.z*k); }
vec3 seedPos(){
#ifdef USE_INSTANCING
  return instanceMatrix[3].xyz;
#else
  return vec3(0.0);
#endif
}
float seedScale(){
#ifdef USE_INSTANCING
  return length(instanceMatrix[0].xyz);
#else
  return 1.0;
#endif
}
mat3 motionRot(){ vec3 ip = seedPos(); float h1 = hsh(ip), h2 = hsh(ip + 3.1), h3 = hsh(ip + 7.7);
  return rotAx(vec3(h1 - 0.5, h2 - 0.5, h3 - 0.5) + vec3(0.0, 0.01, 0.0), uTime * ${tumble.toFixed(3)} * (0.5 + h2) + h3 * 6.283); }`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(normal);
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(tangent.xyz);
#endif
${tumble ? 'objectNormal = motionRot() * objectNormal;' : ''}`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
{ vec3 ip = seedPos(); float h = hsh(ip) * 6.283, f = ${freq.toFixed(3)} * (0.75 + 0.5 * hsh(ip + 1.3)), sc = max(seedScale(), 1e-3);
  ${tumble ? 'transformed = motionRot() * transformed;' : ''}
  vec3 off = vec3(sin(uTime * f * 6.283 + h), sin(uTime * f * 5.1 + h * 1.7), sin(uTime * f * 5.7 + h * 2.3)) * ${jiggle.toFixed(3)};
  off += vec3(sin(uTime * 0.21 + h), sin(uTime * 0.17 + h * 2.1), sin(uTime * 0.19 + h * 1.3)) * ${wander.toFixed(3)};
  transformed += off / sc; }`);
    if (rim) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), ${rimPow.toFixed(2)}); outgoingLight += uRim * fr; }
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'atomMotion-' + key;
  return mat;
}

// rim glow only (fresnel), for plain meshes
export function addRim(mat, col, pow = 2.5, key = 'r') {
  mat.onBeforeCompile = sh => { sh.uniforms.uRim = { value: new THREE.Color(col) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), ${pow.toFixed(2)}); outgoingLight += uRim * fr; }
#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => 'atomRim-' + key; return mat;
}

/* Twinkling sparkles: small soft points that fade in and out slowly at random times (each one < 0.3 Hz, small).
   attributes: position, aS = (phase, speed, size, colorMix). uPS = pixels per meter (ctx.pointScale). */
export function sparkleMat({ uTime, colA, colB, bright = 1, near = 1.0, far = 60, sharp = 6, keep = 0, drift = 0 }) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...fogU(), uTime, uPS: { value: 400 }, uA: { value: new THREE.Color(colA) }, uB: { value: new THREE.Color(colB) }, uBright: { value: bright }, uColor: { value: new THREE.Color(colA) } },
    vertexShader: `attribute vec4 aS; uniform float uTime, uPS; varying float vA; varying float vM; ${FOGK}
      void main(){ vec3 p = position + vec3(sin(uTime * 0.13 + aS.x * 3.0), sin(uTime * 0.09 + aS.x * 5.0), cos(uTime * 0.11 + aS.x * 7.0)) * ${drift.toFixed(2)};
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
        float tw = 0.5 + 0.5 * sin(uTime * aS.y + aS.x); tw = mix(pow(tw, ${sharp.toFixed(1)}), 1.0, ${keep.toFixed(2)});
        float px = aS.z * uPS / max(d, 0.1);
        vA = tw * smoothstep(${near.toFixed(2)}, ${(near * 2.5).toFixed(2)}, d) * (1.0 - smoothstep(${(far * 0.6).toFixed(1)}, ${far.toFixed(1)}, d)) * min(1.0, px / 2.5) * fogK(d);
        vM = aS.w; gl_PointSize = clamp(px, 2.5, 28.0); }`,
    fragmentShader: `uniform vec3 uA, uB; uniform float uBright; varying float vA; varying float vM;
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q); float a = exp(-r * r * 22.0) + 0.35 * exp(-r * r * 6.0) * (1.0 - smoothstep(0.35, 0.5, r));
        gl_FragColor = vec4(mix(uA, uB, vM) * a * vA * uBright, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
export function sparklePoints(list, mat) {   // list: [x,y,z, phase, speed, size, mix] * n
  const n = list.length / 7, pos = new Float32Array(n * 3), s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { pos.set(list.slice(i * 7, i * 7 + 3), i * 3); s.set(list.slice(i * 7 + 3, i * 7 + 7), i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  g.computeBoundingSphere(); const p = new THREE.Points(g, mat); p.frustumCulled = false; return p;
}

/* Soft additive glow material for meshes (cards, cones, tubes): color * fade by uv / view angle, with scene fog. */
export function glowCardMat({ color, intensity = 1, mode = 'card', uTime, flow = 0, side = THREE.DoubleSide, fog = true, haze = null }) {
  const fs = {
    card: 'float a = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y)) * sin(3.14159 * vUv.x);',
    // shaft: crossed soft cards. Fade a card out when seen edge-on (no thin bright line) and as the eye comes within a few
    // meters (no sudden glow filling the view while the pod glides through a beam); two soft streaks break up the flat look.
    shaft: 'float a = pow(sin(3.14159 * clamp(vUv.x, 0.0, 1.0)), 2.0) * smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y))' +
      ' * smoothstep(0.08, 0.5, abs(dot(normalize(vN), normalize(vV)))) * smoothstep(2.5, 10.0, length(vV))' +
      ' * (0.78 + 0.22 * sin(vUv.x * 9.0 + vUv.y * 2.0) * sin(vUv.x * 4.0 - 1.3));',
    tube: 'float a = (0.55 + 0.45 * sin(6.283 * (vUv.x * 3.0 - uTime * ' + flow.toFixed(3) + '))) * pow(max(abs(dot(normalize(vN), normalize(vV))), 0.0), 1.5) * smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));',
    ring: 'float a = pow(max(abs(dot(normalize(vN), normalize(vV))), 0.0), 1.2);',
    fresnel: 'float a = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);'
  }[mode];
  const u = { uCol: { value: new THREE.Color(color) }, uI: { value: intensity }, uTime: uTime || { value: 0 }, uColor: { value: new THREE.Color(color) } };
  if (fog) Object.assign(u, THREE.UniformsUtils.clone(THREE.UniformsLib.fog));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side, fog,
    uniforms: u,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vN = normalMatrix * normal; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uI, uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <fog_pars_fragment>
      void main(){ ${fs} gl_FragColor = vec4(uCol * a * uI, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  if (fog) fadeGlowInFog(m);
  // haze: [d0, d1] also fades the glow out as the fog thickens from density d0 to d1 (for glows that reach into the transition haze)
  if (fog && haze) m.fragmentShader = m.fragmentShader.replace('gl_FragColor.rgb *= 1.0 - fogF;', `gl_FragColor.rgb *= (1.0 - fogF) * (1.0 - smoothstep(${haze[0].toFixed(4)}, ${haze[1].toFixed(4)}, fogDensity));`);
  return m;
}
// fog_fragment mixes toward fog color; for additive glows we want them to fade to black instead
export function fadeGlowInFog(mat) {
  mat.fragmentShader = mat.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogF = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.rgb *= 1.0 - fogF;
  #endif`);
  return mat;
}

// soft glow billboard (one sprite)
export function glowSprite(tex, color, size, opacity = 1, fog = true) {
  const m = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog });
  if (fog) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor.rgb *= 1.0 - fogF;
    #endif`); }; m.customProgramCacheKey = () => 'atomGlowSprite'; }
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
}

// closest distance from a local point to a polyline (local path samples [x,y,z,...])
export function pathDist(P, x, y, z) { let b = 1e9; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2 + (P[i + 2] - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); }
// turn a plane (normal +z) about y so it faces the point (x, z)
export function faceTo(o, x, z) { o.rotation.y = Math.atan2(x - o.position.x, z - o.position.z); return o; }
// a text sign mesh (canvas texture made once)
export function sign(tex, w, h, fadeFar = 0) { const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: true });
  if (fadeFar) {   // fade in with distance instead of appearing all at once when its group switches on
    mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
#ifdef USE_FOG
  gl_FragColor.a *= 1.0 - smoothstep(${(fadeFar * 0.65).toFixed(1)}, ${fadeFar.toFixed(1)}, vFogDepth);
#endif`); };
    mat.customProgramCacheKey = () => 'atomSignFade-' + fadeFar; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.renderOrder = 3; return m; }

/* Fade a big lit surface (the desk top, the lab floor) into the fog color toward the two ends of its set, along the
   set's local x. Each set is shown only between the middles of the hazes before and after it, and these surfaces run
   right under the rider there; fully fogged at the swap, they can't pop. x = position.x + off (mesh local x -> set x).
   a0..a1 = fade on the entry side (a0 fully fogged), b0..b1 = fade on the exit side (b1 fully fogged). */
export function edgeFog(mat, { off = 0, a0, a1, b0, b1, key = 'e' }) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vEdgeX;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vEdgeX = position.x + ${off.toFixed(2)};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEdgeX;')
      .replace('#include <fog_fragment>', `#include <fog_fragment>
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, max(1.0 - smoothstep(${a0.toFixed(1)}, ${a1.toFixed(1)}, vEdgeX), smoothstep(${b0.toFixed(1)}, ${b1.toFixed(1)}, vEdgeX)));
#endif`);
  };
  mat.customProgramCacheKey = () => 'atomEdge-' + key;
  return mat;
}

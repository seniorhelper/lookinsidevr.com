// Guinea pigs: Fluffles and the wild cavies. One skinned mesh each (skin, thousands of combed hair tufts, ears, eyes with
// lids, nails, whiskers; Fluffles also has a lower jaw, teeth, tongue and lips that move) drawn in a single call, with a hair shader: two broad sheens along the hair, soft wrap light, rim
// light and window reflections in the eyes. The model files are original work made for this ride
// (assets/guineapig). Fluffles is built in Blender by tools/build_fluffles.py.
import * as THREE from 'three';
const A = new URL('../../../assets/guineapig/', import.meta.url).href;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export async function loadCavy(file) {
  const r = await fetch(A + file); if (!r.ok) throw new Error('missing ' + file);
  const buf = await r.arrayBuffer(), hl = new Uint32Array(buf, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), n = h.n; let o = 4 + hl;
  const take = (T, k, b) => { const a = new T(buf, o, n * k); o += n * k * b; return a; }, g = new THREE.BufferGeometry(), at = (a, k, nm) => new THREE.BufferAttribute(a, k, nm);
  g.setAttribute('position', at(take(Int16Array, 4, 2), 4, true)); g.setAttribute('normal', at(take(Int8Array, 4, 1), 4, true)); g.setAttribute('aTan', at(take(Int8Array, 4, 1), 4, true)); g.setAttribute('aCol', at(take(Uint8Array, 4, 1), 4, true));
  g.setAttribute('uv', at(take(Uint16Array, 2, 2), 2, true)); g.setAttribute('aMisc', at(take(Uint8Array, 4, 1), 4, false)); g.setAttribute('skinIndex', at(take(Uint8Array, 4, 1), 4, false)); g.setAttribute('skinWeight', at(take(Uint8Array, 4, 1), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, o, h.ni), 1)); g.boundingSphere = new THREE.Sphere(V3(0, 0.22 / h.scale, 0), 0.75 / h.scale); g.boundingBox = new THREE.Box3(V3(-1, -0.1, -1), V3(1, 1, 1));
  return { geo: g, info: h };
}
export async function loadHair(renderer) {
  const r = await fetch(A + 'hair.webp'), bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(bmp); t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; if (renderer) renderer.initTexture(t); return t;
}
// light: { key:[x,y,z] to the light, keyC:[r,g,b], rim, rimC, sky, gnd, bounce } in world space. eyeWin: 1 = window panes in the eyes, 0 = sun and sky
export function cavyLight(o) { const c = a => ({ value: V3(...a) }), d = a => ({ value: V3(...a).normalize() }); return { uKey: d(o.key), uKeyC: c(o.keyC), uRim: d(o.rim), uRimC: c(o.rimC), uSky: c(o.sky), uGnd: c(o.gnd), uWin: { value: o.eyeWin ?? 1 }, uSheen: { value: o.sheen ?? 1 } }; }
// edges are softened through sample coverage; this keeps the picture's own alpha at 1, so no edge can glow or let the page through
const KEEP = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
// His whiskers are drawn after the coat with ordinary soft blending, so a hair finer than a pixel fades smoothly instead of breaking into dashes.
function whiskerMaterial(m) { return new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, transparent: true, depthWrite: false, ...KEEP, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: { SOFT: 1 }, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader }); }
export function cavyMaterial(hair, light, scale, tick = 0) {
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, fog: true, ...KEEP,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tHair: { value: hair }, ...light, uPx: { value: 0.0012 }, uShade: { value: 1 }, uTick: { value: tick }, uFade: { value: 1 } },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <skinning_pars_vertex>
      attribute vec3 aTan; attribute vec4 aCol; attribute vec4 aMisc; uniform float uPx;
      varying vec3 vN, vT, vC, vW; varying vec2 vU; varying float vKind, vRnd, vAO, vFade, vWhite, vBare;
      void main() {
        vec3 objectNormal = normal, transformed = position; vU = uv; vKind = aMisc.x / 40.0; vRnd = aMisc.y / 255.0; vWhite = aMisc.z / 255.0; vBare = aMisc.w / 255.0; vC = pow(aCol.rgb, vec3(2.2)); vAO = aCol.a; vFade = 1.0;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vec4 tt = skinMatrix * vec4(aTan, 0.0); vec3 T = (bindMatrixInverse * tt).xyz;
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0); vN = normalize(mat3(modelMatrix) * objectNormal); vT = normalize(mat3(modelMatrix) * T);
        if (vKind > 2.5) {   // whisker: a thin ribbon that always faces the eye and never gets thinner than a pixel
          vec3 V = cameraPosition - wp.xyz; float dist = length(V), ms = length(modelMatrix[0].xyz) , w = 0.00062 * (1.0 - 0.86 * uv.y) * ms * ${scale.toFixed(4)}, px = uPx * dist; vec3 S = normalize(cross(vT, V)); 
          #ifdef SOFT
          float ww = max(w, px * 0.5) + px * 0.75; vFade = min(1.0, w / (px * 0.55)) * (1.0 - 0.75 * uv.y * uv.y);
          #else
          float ww = max(w, px); vFade = clamp(w / px, 0.0, 1.0); vFade *= vFade *  (1.0 - 0.5 * uv.y);
          #endif
          wp.xyz += S * (uv.x - 0.5) * 2.0 * ww; vN = normalize(V / dist + S * (uv.x - 0.5) * 1.4); }
        vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D tHair; uniform vec3 uKey, uKeyC, uRim, uRimC, uSky, uGnd; uniform float uWin, uSheen, uShade, uTick, uFade;
      varying vec3 vN, vT, vC, vW; varying vec2 vU; varying float vKind, vRnd, vAO, vFade, vWhite, vBare;
      float hs(vec3 T, vec3 H, float e) { float d = dot(T, H); return pow(max(1.0 - d * d, 0.0), e * 0.5) * smoothstep(-1.0, 0.0, d); }
      vec3 room(vec3 r) {   // what the wet eye mirrors: a bright window with a cross bar (home), or the sun and a pale sky (outdoors)
        float up = r.y * 0.5 + 0.5; vec3 c = mix(uGnd * 0.3, uSky * 0.8, smoothstep(0.35, 0.8, up));
        vec3 k = uKey, s = normalize(cross(vec3(0.0, 1.0, 0.0), k)), t = cross(k, s); float f = dot(r, k); vec2 q = vec2(dot(r, s), dot(r, t)) / max(f, 0.05);
        float win = step(0.0, f) * smoothstep(0.42, 0.36, abs(q.x)) * smoothstep(0.52, 0.46, abs(q.y)) * (0.25 + 0.75 * smoothstep(0.02, 0.05, abs(q.x))) * (0.25 + 0.75 * smoothstep(0.02, 0.05, abs(q.y)));
        float sun = smoothstep(0.955, 0.975, f) + 0.25 * smoothstep(0.75, 1.0, f); return c + mix(sun * 2.6, win * 1.9, uWin) * uKeyC; }
      void main() {
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN), T = normalize(vT), col; float alpha = 1.0;
        if (vKind > 1.5 && vKind < 2.5) {   // eye
          if (dot(N, V) < 0.0) N = -N; vec3 ax = T; float a = vU.x * 3.14159; float pup = smoothstep(0.62, 0.50, a), rimd = smoothstep(1.15, 0.85, a);
          vec3 iris = mix(vec3(0.018, 0.010, 0.006), vec3(0.042, 0.022, 0.012), smoothstep(0.5, 0.95, a)) * rimd; iris = mix(iris, vec3(0.004), pup); float jet = step(uTick, 0.5); iris *= mix(1.0, 0.45, jet);
          float nv = max(dot(N, V), 0.0), fr = 0.04 + mix(0.5, 0.22, jet) * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, N);
          vec3 L = uSky * (0.5 + 0.5 * N.y) * 0.6 + uKeyC * max(dot(N, uKey), 0.0) * 0.5 + uGnd * 0.3; col = iris * L + room(R) * fr * 2.1; float lid = smoothstep(0.55, 1.0, N.y * 0.75 + 0.25); col *= 1.0 - 0.45 * lid; col *= mix(1.0, 0.55, smoothstep(1.0, 1.5, a));
          { vec3 Hc = normalize(uKey * 0.7 + vec3(0.0, 0.55, 0.0) + V * 0.9); float ca = acos(clamp(dot(N, Hc), -1.0, 1.0)), sz = max(0.13, 1.1 * length(fwidth(N))); col += vec3(1.0, 0.98, 0.94) * 1.5 * smoothstep(sz, sz * 0.55, ca); }   // a catchlight that never gets smaller than about two pixels
        } else {
          float hair = step(0.4, vKind) * step(vKind, 0.6), whisk = step(2.5, vKind), skin = step(0.8, vKind) * (1.0 - whisk); vec3 alb = vC; float jit = (vRnd - 0.5) * 0.05, depth = 1.0, hr = 0.5;
          if (hair > 0.5) { vec4 h = texture2D(tHair, vU, 0.15); float cov = h.r * smoothstep(0.0, 0.16, vU.y + (h.g - 0.6) * 0.16); alpha = clamp((cov - 0.38) / max(fwidth(cov), 0.26) + 0.5, 0.0, 1.0); if (alpha < 0.08) discard; hr = h.g; alb *= 0.45 + 0.85 * h.g; if (uTick > 0.5) { float q = fract(h.g * 7.3 + vRnd * 3.1), y = vU.y; alb *= mix(1.0, 0.24, step(0.45, q) * smoothstep(0.50, 0.68, y)); alb *= 1.0 + 0.55 * smoothstep(0.30, 0.45, y) * (1.0 - smoothstep(0.55, 0.72, y)); } jit += (h.g - 0.6) * 0.50; depth = 0.30 + 1.05 * h.g * (0.75 + 0.25 * h.b); if (uTick < 0.5) { depth = mix(depth, 0.80, 0.85 * vBare); jit *= 1.0 - 0.75 * vBare; } }
          if (vKind < 0.4) { depth = 0.85; hr = 0.6; }
          if (uTick < 0.5 && (hair > 0.5 || vKind < 0.3) && vWhite >= 0.0) { float q = 0.5 * fract(vRnd * 7.7) + 0.5 * smoothstep(0.35, 0.9, hr), under = vBare * smoothstep(0.15, -0.35, N.y), w = smoothstep(0.22, 0.78, vWhite + (q - 0.5) * 0.66 * (1.0 - 0.6 * under)); vec3 dark = vec3(0.0036, 0.0034, 0.0035) * (0.85 + 0.3 * hr), cream = vec3(0.47, 0.41, 0.335) * (0.80 + 0.32 * hr) * (1.0 - 0.45 * under); float skinned = hair > 0.5 ? 0.0 : clamp(max(vKind / 0.3, vBare), 0.0, 1.0); alb = mix(mix(dark, cream, w), alb, skinned); }
          if (whisk > 0.5) { alpha = vFade;
            #ifdef SOFT
            float e = abs(vU.x - 0.5) * 2.0; alpha *= 1.0 - smoothstep(0.15, 1.0, e); alb *= mix(0.10, 1.0, smoothstep(0.0, 0.45, vU.y));
            #else
            if (alpha < 0.03) discard; alpha = min(1.0, ceil(alpha * 4.0) * 0.25 + 0.01);
            #endif
          }
          if (!gl_FrontFacing && skin > 0.5) N = -N; if (hair > 0.5 && dot(N, V) < 0.0) N = normalize(N + V * (0.02 - dot(N, V)));
          float nl = dot(N, uKey), nr = dot(N, uRim), wrap = max((nl + 0.35) / 1.35, 0.0), ao = vAO * uShade, nv = clamp(dot(N, V), 0.0, 1.0);
          vec3 amb = mix(uGnd, uSky, 0.5 + 0.5 * N.y) * ao;
          col = alb * (uKeyC * wrap * wrap * mix(0.45, 1.0, ao) + amb + uRimC * max(nr + 0.2, 0.0) * 0.5 * ao) * depth;
          if (hair > 0.5 || vKind < 0.4) {
            if (uTick < 0.5) jit = (vRnd - 0.5) * 0.012 + (hr - 0.6) * 0.16 * step(0.4, vKind) * (1.0 - 0.7 * vBare);
            vec3 T1 = normalize(T + N * (0.10 + jit * 0.30)), T2 = normalize(T + N * (-0.16 + jit * 0.40)); float lum = dot(alb, vec3(0.33)); vec3 tint = mix(vec3(1.0, 0.95, 0.88), alb / max(lum, 0.004) * 0.6 + 0.4, 0.45);
            if (uTick < 0.5) tint = mix(vec3(0.985, 0.99, 1.0), tint, smoothstep(0.03, 0.2, lum)); float furry = 1.0 - (hair > 0.5 ? 0.0 : vBare); tint *= furry; vec3 kc = uTick < 0.5 ? mix(vec3(dot(uKeyC, vec3(0.3, 0.5, 0.2))), uKeyC, 0.3) : uKeyC, Hk = normalize(uKey + V), Hr = normalize(uRim + V), Hs = normalize(vec3(0.0, 1.0, 0.0) + V);
            float jet = uTick < 0.5 ? 1.0 - smoothstep(0.02, 0.15, lum) : 0.0, cheek = hair * vBare, lock = mix(1.0, 0.90 + 0.20 * fract(vRnd * 5.3), jet * step(0.4, vKind) * (1.0 - cheek));   // jet black, glossy: tight bright streaks along the hair, almost no broad haze
            float sk = (hs(T1, Hk, mix(46.0, 58.0 - 34.0 * cheek, jet)) * mix(0.030, 0.052 - 0.020 * cheek, jet)) * lock + hs(T2, Hk, 9.0) * mix(0.016, 0.0030, jet), sr = hs(T1, Hr, mix(40.0, 64.0 - 38.0 * cheek, jet)) * mix(0.040, 0.046 - 0.020 * cheek, jet) * lock + hs(T2, Hr, 9.0) * mix(0.022, 0.0036, jet), sa = hs(T2, Hs, 9.0) * mix(0.011, 0.0022, jet) + jet * lock * hs(T1, Hs, 60.0) * 0.010;
            sk *= mix(1.0, 0.10 + 2.3 * pow(max(dot(N, Hk), 0.0), 12.0), jet); sr *= mix(1.0, 0.10 + 1.9 * pow(max(dot(N, Hr), 0.0), 10.0), jet); sa *= mix(1.0, 0.15 + 2.4 * pow(max(dot(N, Hs), 0.0), 12.0), jet);   // the gloss is a band where the coat faces the light, not a whole lit side
            col += uSheen * depth * tint * (kc * sk * smoothstep(-0.15, 0.45, nl) + uRimC * sr * smoothstep(-0.25, 0.35, nr) + uSky * sa * (0.35 + 0.65 * smoothstep(-0.3, 0.9, N.y))) * ao;
            vec3 Hg = normalize(vec3(0.0, -1.0, 0.0) + V); col += uSheen * depth * tint * (uTick < 0.5 ? vec3(dot(uGnd, vec3(0.33))) : uGnd) * (0.012 + 0.030 * hs(T2, Hg, 6.0)) * mix(1.0, 0.22, jet) * smoothstep(0.45, -0.75, N.y) * mix(0.45, 1.0, ao);   // light thrown back up by the floor
            col += uRimC * pow(1.0 - nv, 3.5) * mix(0.10, 0.035, jet) * smoothstep(-0.3, 0.6, nr) * ao;
            if (vBare > 0.01 && hair < 0.5) { float wd = pow(max(dot(N, Hk), 0.0), 40.0); col += vBare * (uKeyC * wd * 0.055 + uSky * 0.05 * pow(1.0 - nv, 4.0)) * ao; }   // moist bare skin: nose, lips, eye rims
          } else if (whisk > 0.5) { col = alb * (uKeyC * 0.35 + uSky * 0.42 + uRimC * 0.25); }
          else { vec3 H = normalize(uKey + V); float wet = step(1.25, vKind) * step(vKind, 1.35), sp = pow(max(dot(N, H), 0.0), mix(26.0, 90.0, wet)) * (vKind > 1.05 && vKind < 1.15 ? 0.012 : mix(0.10, 0.45, wet)); col += (uKeyC * sp + uSky * 0.03 * pow(1.0 - nv, 4.0)) * ao; float bk = max(dot(-N, uKey), 0.0); if (vKind > 1.05 && vKind < 1.15) col += alb * vec3(1.5, 0.55, 0.42) * uKeyC * bk * 0.16; }
        }
        if (uFade < 0.02) discard; gl_FragColor = vec4(max(col, 0.0), alpha * uFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  return m;
}
// One animal: bones, a behaviour mixer (all motion is eased, nothing snaps) and a soft blob shadow handled by the caller.
// Timing never repeats: chewing, sniffing, ear flicks, blinks and weight shifts each run on their own clock with random lengths.
const LIPS = [['lipL', 1], ['lipR', -1]], EYEAX = [0.9, 0.14, 0.34], LEGS = [['flL', 'ffL', 0, 0], ['hlR', 'hfR', 0.5, 1], ['flR', 'ffR', Math.PI, 0], ['hlL', 'hfL', Math.PI + 0.5, 1]];
export class Cavy {
  constructor(model, material, size = 1, seed = 1) {
    const h = model.info, bones = h.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; return o; }); this.rest = h.bones.map(b => V3(...b.v)); this.b = {}; this.size = size; this.info = h;
    h.bones.forEach((b, i) => { bones[i].position.copy(this.rest[i]); if (b.p >= 0) { bones[i].position.sub(this.rest[b.p]); bones[b.p].add(bones[i]); } this.b[b.n] = bones[i]; }); this.p0 = {}; for (const k in this.b) this.p0[k] = this.b[k].position.clone();
    this.obj = new THREE.Group(); this.body = new THREE.Group(); this.obj.add(this.body); this.body.scale.setScalar(size);
    // positions are stored as -1..1 (times info.scale): the bind matrix undoes that, so bones work in model units (length 1)
    const mesh = this.mesh = new THREE.SkinnedMesh(model.geo, material); let soft = null;
    if (h.jawMax) { const g = model.geo, ix = g.index.array, k = g.attributes.aMisc; let s = ix.length; while (s > 0 && k.getX(ix[s - 1]) > 100) s -= 3; g.clearGroups(); g.addGroup(0, s, 0); g.addGroup(s, ix.length - s, 1); soft = whiskerMaterial(material); mesh.material = [material, soft]; }
    this.body.add(bones[0], mesh); mesh.scale.setScalar(h.scale); this.obj.updateMatrixWorld(true);
    this.skel = new THREE.Skeleton(bones); mesh.bind(this.skel, mesh.matrixWorld); mesh.name = 'cavy'; mesh.boundingSphere = model.geo.boundingSphere.clone(); mesh.onBeforeRender = (r, s, c) => { const u = material.uniforms.uPx; if (u) u.value = (c.isArrayCamera ? 1 : 1) * 1.1 / ((r.getDrawingBufferSize(this._sz || (this._sz = new THREE.Vector2())).y || 900) * 0.5 * c.projectionMatrix.elements[5]); if (material.uniforms.uFade.value !== this.fade) { material.uniforms.uFade.value = this.fade; material.uniformsNeedUpdate = true; if (soft) soft.uniformsNeedUpdate = true; } };
    this.fade = 1; this.eye = V3(...h.eye); this.t = seed * 17.3; this.seed = seed; this.w = { munch: 0, walk: 0, sniff: 0, look: 0, graze: 0, freeze: 0, hop: 0, pet: 0 }; this.goal = { munch: 0, walk: 0, sniff: 0.4, look: 0, graze: 0, freeze: 0, pet: 0 }; this.phase = 0; this.hopT = -1; this.yaw = 0; this.pitch = 0; this.roll = 0; this.blinkT = 2 + seed % 3; this.blink = 0; this.turn = 0; this._v = V3(); this._q = new THREE.Quaternion(); this.speed = 0; this.neck = 0.55;
    // the mouth and the small habits
    this.jaw = h.jawMax || 0; this.lidA = h.lidA || 1.30; this.open = 0; this.chew = 0; this.chewAmp = 0; this.chewGoal = 1; this.chewT = 0; this.rate = 26; this.side = 1; this.yawnT = -1; this.wheekT = -1; this.wheekN = 2; this.flick = [-1, -1]; this.flickT = 3 + seed % 4; this.sniffP = 0; this.sniffV = 24; this.lean = 0; this.leanGoal = 0; this.leanT = 2; this.petSide = 0; this.air = 0; this.bite = 0; this.reach = false; this._r = (seed * 48271) % 2147483647 || 7;
    this.lidAx = {}; const e = V3(...model.geo.userData.eyeAx || EYEAX).normalize(); for (const [n, s] of [['lidL', 1], ['lidR', -1]]) this.lidAx[n] = V3(0, 1, 0).cross(V3(e.x * s, e.y, e.z)).normalize();
  }
  rnd() { this._r = this._r * 48271 % 2147483647; return this._r / 2147483647; }
  set(o) { Object.assign(this.goal, o); }
  hop() { if (this.hopT < 0) this.hopT = 0; }
  yawn() { if (this.jaw && this.yawnT < 0 && this.wheekT < 0) this.yawnT = 0; }        // a long, wide yawn that shows the front teeth
  wheek(n = 2) { if (this.jaw && this.wheekT < 0 && this.yawnT < 0) { this.wheekT = 0; this.wheekN = n; } }   // the call: n quick wide openings of the mouth
  // target: world point the head turns to when goal.look > 0. speed: walking speed in body lengths a second
  update(dt, target) {
    const b = this.b, w = this.w, g = this.goal, S = Math.sin; this.t += dt; const t = this.t, ez = 1 - Math.exp(-dt * 2.6); for (const k in g) w[k] += (g[k] - w[k]) * ez; const live = 1 - 0.93 * w.freeze, pet = w.pet;
    // breathing: quick and shallow in the flanks, a little deeper while he is petted
    const bp = t * (2.6 - 0.7 * pet), br = (S(bp) + 0.25 * S(bp * 2 + 0.6)) * (0.35 + 0.65 * live); b.chest.scale.set(1 + 0.007 * br, 1 + 0.006 * br, 1); b.hips.scale.set(1 + 0.014 * br, 1 + 0.008 * br, 1); b.head.scale.set(1 / (1 + 0.007 * br), 1 / (1 + 0.006 * br), 1);
    // weight shifts: now and then he leans to one side and settles
    this.leanT -= dt; if (this.leanT < 0) { this.leanT = 2.5 + 5 * this.rnd(); this.leanGoal = (this.rnd() - 0.5) * 2; } this.lean += ((this.leanGoal * (1 - w.walk) * live + this.petSide * pet * 1.6) - this.lean) * (1 - Math.exp(-dt * 1.4));
    // the mouth: a yawn, a call or chewing, never two at once
    let yawn = 0, call = 0;
    if (this.yawnT >= 0) { this.yawnT += dt; const q = this.yawnT; yawn = ss(0.05, 1.0, q) * (1 - ss(1.55, 2.15, q)); if (q > 2.3) this.yawnT = -1; }
    if (this.wheekT >= 0) { this.wheekT += dt; const q = this.wheekT, L = 0.52, i = Math.floor(q / L), f = q - i * L; call = i < this.wheekN ? ss(0, 0.12, f) * (1 - ss(0.30, 0.50, f)) : 0; if (i >= this.wheekN) this.wheekT = -1; }
    this.bite += ((this.reach ? 0.34 : 0) - this.bite) * (1 - Math.exp(-dt * 4)); const mu = w.munch * live * (1 - Math.max(yawn, call)); this.chewT -= dt; if (this.chewT < 0) { const rest = this.chewGoal > 0.5 && this.rnd() < 0.45; this.chewGoal = rest ? 0.06 : 0.75 + 0.35 * this.rnd(); this.chewT = rest ? 0.35 + 0.8 * this.rnd() : 1.2 + 2.8 * this.rnd(); this.rate = 24 + 6 * this.rnd(); if (this.rnd() < 0.35) this.side = -this.side; }
    this.chewAmp += (this.chewGoal - this.chewAmp) * (1 - Math.exp(-dt * 7)); this.chew += dt * this.rate; const c = this.chew, ch = mu * this.chewAmp;
    if (this.jaw) {   // Fluffles: drop, slide to one side, grind back up, about four times a second
      const drop = Math.max(0, S(c)), slide = S(c - 0.9) * this.side, want = Math.max(yawn, call * 0.52, this.bite); this.open = want; b.jaw.rotation.set(this.jaw * want + ch * (0.045 + 0.105 * drop), 0.075 * slide * ch, 0); b.jaw.position.copy(this.p0.jaw); b.jaw.position.x += 0.0052 * slide * ch; b.jaw.position.z -= 0.004 * want;
      const lift = want * 0.0075 + ch * 0.0018 * drop, tw = w.sniff * live * 0.0010; for (const [n, s] of LIPS) { const l = b[n]; l.position.copy(this.p0[n]); l.position.y += lift + tw * S(this.sniffP + s * 0.5) + ch * 0.0012 * S(c + s); l.position.x += s * (want * 0.0035 + ch * 0.0010 * slide); l.rotation.set(-0.10 * want, s * (0.05 * w.sniff * live * S(this.sniffP * 0.5 + s) + 0.10 * want), 0); }
    } else { b.jaw.rotation.set(0.075 * mu * this.chewAmp * (0.5 + 0.5 * S(c)), 0.045 * S(c + 1.1) * mu * this.chewAmp, 0); }
    // head: look, graze, sniff
    let ty = 0.10 * S(t * 0.31 + this.seed) * live, tp = 0.03 * S(t * 0.43 + this.seed * 2) * live; if (target && w.look > 0.01) { this._v.copy(target); this.body.worldToLocal(this._v); this._v.sub(this.rest[3]); const yw = Math.atan2(this._v.x, this._v.z), pt = Math.atan2(this._v.y, Math.hypot(this._v.x, this._v.z)); ty = ty * (1 - w.look) + cl(yw, -this.neck, this.neck) * w.look; tp = tp * (1 - w.look) + cl(-pt + 0.05, -0.32, 0.22) * w.look; }
    tp += 0.30 * w.graze + pet * 0.05; const eh = 1 - Math.exp(-dt * 2.2); this.yaw += (ty + this.petSide * pet * 0.22 - this.yaw) * eh; this.pitch += (tp - this.pitch) * eh; this.roll += (-this.petSide * pet * 0.16 - this.roll) * eh; const sn = w.sniff * live * (1 - 0.6 * pet); this.sniffV += ((17 + 12 * (0.5 + 0.5 * S(t * 0.83 + this.seed) * S(t * 0.37))) - this.sniffV) * Math.min(1, dt * 2); this.sniffP += dt * this.sniffV; const sp = this.sniffP;
    b.head.rotation.set(this.pitch * 0.75 + 0.010 * S(sp * 0.5) * sn * (0.5 + 0.5 * S(t * 0.7)) + 0.012 * ch * S(c + 0.6) - 0.24 * yawn - 0.16 * call, this.yaw * 0.72, this.yaw * -0.10 + this.roll + 0.008 * ch * S(c * 0.5), 'YXZ'); b.chest.rotation.set(this.pitch * 0.18 - 0.03 * yawn, this.yaw * 0.22, 0.020 * this.lean); b.head.position.copy(this.p0.head);
    const nt = sn * (0.45 + 0.55 * cl(0.5 + S(t * 0.9 + this.seed) + 0.5 * S(t * 2.3))); b.nose.rotation.set(-0.055 * nt * S(sp) - 0.02 * ch * S(c), 0.03 * nt * S(sp * 0.5), 0); b.nose.position.copy(this.p0.nose); b.nose.position.y += 0.0016 * nt * S(sp) + 0.004 * this.open;
    // ears: a quick flick of one ear at odd moments; laid back a little while petted or holding still
    this.flickT -= dt; if (this.flickT < 0) { this.flickT = 2.5 + 6 * this.rnd(); if (live > 0.5) this.flick[this.rnd() < 0.5 ? 0 : 1] = 0; } let fL = 0, fR = 0; for (let i = 0; i < 2; i++) if (this.flick[i] >= 0) { this.flick[i] += dt; const q = this.flick[i], v = S(q * 34) * Math.exp(-q * 7); if (i) fR = v; else fL = v; if (q > 0.7) this.flick[i] = -1; }
    const ef = 0.05 * S(t * 0.8 + this.seed) * live + 0.10 * w.freeze + 0.10 * pet, ea = -0.10 * w.look + 0.10 * yawn; b.earL.rotation.set(ea + 0.10 * fL, 0.10 * pet, -ef + 0.24 * fL); b.earR.rotation.set(ea + 0.10 * fR, -0.10 * pet, ef - 0.24 * fR);
    // slow blinks; eyes half closed while petted, nearly shut at the top of a yawn, wide open when startled
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink += dt / 0.36; if (this.blink >= 1) { this.blink = 0; this.blinkT = (this.rnd() < 0.15 ? 0.25 : 3 + 5 * this.rnd()) * (1 + 2 * w.freeze); } } const bl = Math.max(S(Math.PI * cl(this.blink)), pet * (0.50 + 0.06 * S(t * 0.6)), yawn * 0.85), la = this.lidA * bl; b.lidL.quaternion.setFromAxisAngle(this.lidAx.lidL, la); b.lidR.quaternion.setFromAxisAngle(this.lidAx.lidR, la);
    // walk: diagonal pairs, body sway; the caller moves obj and sets this.speed so that the feet match the ground
    const wk = w.walk; this.phase += dt * this.speed * 5.4; const ph = this.phase; for (let i = 0; i < 4; i++) { const L = LEGS[i], p = ph + L[2], q = S(p), l = Math.max(0, Math.cos(p)), up = b[L[0]]; up.rotation.x = -q * (L[3] ? 0.40 : 0.46) * wk; b[L[1]].rotation.x = (q * 0.30 + l * 0.38) * wk; up.position.copy(this.p0[L[0]]); up.position.y += l * 0.020 * wk; }
    b.hips.rotation.set(0, 0.035 * S(ph) * wk + this.turn * 0.2, 0.03 * S(ph + 0.6) * wk + 0.022 * this.lean); b.root.position.set(0.006 * this.lean, 0.006 * Math.abs(S(ph)) * wk, 0);
    // popcorn: a small crouch, a straight jump with a wiggle, a soft landing
    if (this.hopT >= 0) { this.hopT += dt; const q = this.hopT, cr = ss(0, 0.16, q) * (1 - ss(0.16, 0.26, q)) + ss(0.62, 0.70, q) * (1 - ss(0.70, 0.98, q)) * 0.8, a = cl((q - 0.20) / 0.44), y = 4 * a * (1 - a) * 0.20; b.root.position.y += y - 0.022 * cr; b.hips.rotation.y += S(a * Math.PI * 2) * 0.22 * (a > 0 && a < 1 ? 1 : 0); b.hips.rotation.x = -0.10 * S(a * Math.PI); b.flL.rotation.x -= 0.5 * S(a * Math.PI); b.flR.rotation.x -= 0.5 * S(a * Math.PI); b.hlL.rotation.x += 0.6 * S(a * Math.PI); b.hlR.rotation.x += 0.6 * S(a * Math.PI); this.air = y * this.size; if (q > 1) { this.hopT = -1; this.air = 0; } }
  }
}

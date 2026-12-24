// Guinea pigs: Fluffles and the wild cavies. One skinned mesh each (skin, about 9,000 combed hair tufts, ears, eyes with
// lids, nails, whiskers) drawn in a single call, with a hair shader: two broad sheens along the hair, soft wrap light, rim
// light and window reflections in the eyes. The model files are original work sculpted for this ride (assets/guineapig).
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
export function cavyMaterial(hair, light, scale, tick = 0) {
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, fog: true, ...KEEP,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tHair: { value: hair }, ...light, uPx: { value: 0.0012 }, uShade: { value: 1 }, uTick: { value: tick } },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <skinning_pars_vertex>
      attribute vec3 aTan; attribute vec4 aCol; attribute vec4 aMisc; uniform float uPx;
      varying vec3 vN, vT, vC, vW; varying vec2 vU; varying float vKind, vRnd, vAO, vFade, vWhite;
      void main() {
        vec3 objectNormal = normal, transformed = position; vU = uv; vKind = aMisc.x / 40.0; vRnd = aMisc.y / 255.0; vWhite = aMisc.z / 255.0; vC = pow(aCol.rgb, vec3(2.2)); vAO = aCol.a; vFade = 1.0;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vec4 tt = skinMatrix * vec4(aTan, 0.0); vec3 T = (bindMatrixInverse * tt).xyz;
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0); vN = normalize(mat3(modelMatrix) * objectNormal); vT = normalize(mat3(modelMatrix) * T);
        if (vKind > 2.5) {   // whisker: a thin ribbon that always faces the eye and never gets thinner than a pixel
          vec3 V = cameraPosition - wp.xyz; float dist = length(V), ms = length(modelMatrix[0].xyz) , w = 0.00062 * (1.0 - 0.86 * uv.y) * ms * ${scale.toFixed(4)}, px = uPx * dist; vec3 S = normalize(cross(vT, V)); float ww = max(w, px); vFade = clamp(w / px, 0.0, 1.0); vFade *= vFade *  (1.0 - 0.5 * uv.y); wp.xyz += S * (uv.x - 0.5) * 2.0 * ww; vN = normalize(V / dist + S * (uv.x - 0.5) * 1.4); }
        vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D tHair; uniform vec3 uKey, uKeyC, uRim, uRimC, uSky, uGnd; uniform float uWin, uSheen, uShade, uTick;
      varying vec3 vN, vT, vC, vW; varying vec2 vU; varying float vKind, vRnd, vAO, vFade, vWhite;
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
          vec3 iris = mix(vec3(0.018, 0.010, 0.006), vec3(0.042, 0.022, 0.012), smoothstep(0.5, 0.95, a)) * rimd; iris = mix(iris, vec3(0.004), pup);
          float nv = max(dot(N, V), 0.0), fr = 0.04 + 0.5 * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, N);
          vec3 L = uSky * (0.5 + 0.5 * N.y) * 0.6 + uKeyC * max(dot(N, uKey), 0.0) * 0.5 + uGnd * 0.3; col = iris * L + room(R) * fr * 2.1; float lid = smoothstep(0.55, 1.0, N.y * 0.75 + 0.25); col *= 1.0 - 0.45 * lid; col *= mix(1.0, 0.55, smoothstep(1.0, 1.5, a));
          { vec3 Hc = normalize(uKey * 0.7 + vec3(0.0, 0.55, 0.0) + V * 0.9); float ca = acos(clamp(dot(N, Hc), -1.0, 1.0)), sz = max(0.13, 1.1 * length(fwidth(N))); col += vec3(1.0, 0.98, 0.94) * 1.5 * smoothstep(sz, sz * 0.55, ca); }   // a catchlight that never gets smaller than about two pixels
        } else {
          float hair = step(0.4, vKind) * step(vKind, 0.6), whisk = step(2.5, vKind), skin = step(0.8, vKind) * (1.0 - whisk); vec3 alb = vC; float jit = (vRnd - 0.5) * 0.05, depth = 1.0, hr = 0.5;
          if (hair > 0.5) { vec4 h = texture2D(tHair, vU, 0.15); float cov = h.r * smoothstep(0.0, 0.16, vU.y + (h.g - 0.6) * 0.16); alpha = clamp((cov - 0.38) / max(fwidth(cov), 0.26) + 0.5, 0.0, 1.0); if (alpha < 0.08) discard; hr = h.g; alb *= 0.45 + 0.85 * h.g; if (uTick > 0.5) { float q = fract(h.g * 7.3 + vRnd * 3.1), y = vU.y; alb *= mix(1.0, 0.24, step(0.45, q) * smoothstep(0.50, 0.68, y)); alb *= 1.0 + 0.55 * smoothstep(0.30, 0.45, y) * (1.0 - smoothstep(0.55, 0.72, y)); } jit += (h.g - 0.6) * 0.50; depth = 0.30 + 1.05 * h.g * (0.75 + 0.25 * h.b); }
          if (vKind < 0.4) { depth = 0.85; hr = 0.6; }
          if (uTick < 0.5 && (hair > 0.5 || vKind < 0.3) && vWhite >= 0.0) { float q = 0.5 * fract(vRnd * 7.7) + 0.5 * smoothstep(0.35, 0.9, hr), w = smoothstep(0.22, 0.78, vWhite + (q - 0.5) * 0.66); vec3 dark = vec3(0.0104, 0.0101, 0.0103) * (0.85 + 0.3 * hr), cream = vec3(0.47, 0.41, 0.335) * (0.80 + 0.32 * hr); float skinned = hair > 0.5 ? 0.0 : clamp(vKind / 0.3, 0.0, 1.0); alb = mix(mix(dark, cream, w), alb, skinned); }
          if (whisk > 0.5) { alpha = vFade; if (alpha < 0.03) discard; }
          if (!gl_FrontFacing && skin > 0.5) N = -N; if (hair > 0.5 && dot(N, V) < 0.0) N = normalize(N + V * (0.02 - dot(N, V)));
          float nl = dot(N, uKey), nr = dot(N, uRim), wrap = max((nl + 0.35) / 1.35, 0.0), ao = vAO * uShade, nv = clamp(dot(N, V), 0.0, 1.0);
          vec3 amb = mix(uGnd, uSky, 0.5 + 0.5 * N.y) * ao;
          col = alb * (uKeyC * wrap * wrap * mix(0.45, 1.0, ao) + amb + uRimC * max(nr + 0.2, 0.0) * 0.5 * ao) * depth;
          if (hair > 0.5 || vKind < 0.4) {
            vec3 T1 = normalize(T + N * (0.10 + jit * 0.30)), T2 = normalize(T + N * (-0.16 + jit * 0.40)); float lum = dot(alb, vec3(0.33)); vec3 tint = mix(vec3(1.0, 0.95, 0.88), alb / max(lum, 0.004) * 0.6 + 0.4, 0.45);
            if (uTick < 0.5) tint = mix(vec3(0.985, 0.99, 1.0), tint, smoothstep(0.03, 0.2, lum)); vec3 kc = uTick < 0.5 ? mix(vec3(dot(uKeyC, vec3(0.3, 0.5, 0.2))), uKeyC, 0.3) : uKeyC, Hk = normalize(uKey + V), Hr = normalize(uRim + V), Hs = normalize(vec3(0.0, 1.0, 0.0) + V);
            float sk = hs(T1, Hk, 46.0) * 0.030 + hs(T2, Hk, 9.0) * 0.016, sr = hs(T1, Hr, 40.0) * 0.040 + hs(T2, Hr, 9.0) * 0.022, sa = hs(T2, Hs, 9.0) * 0.011;
            col += uSheen * depth * tint * (kc * sk * smoothstep(-0.15, 0.45, nl) + uRimC * sr * smoothstep(-0.25, 0.35, nr) + uSky * sa * (0.35 + 0.65 * smoothstep(-0.3, 0.9, N.y))) * ao;
            vec3 Hg = normalize(vec3(0.0, -1.0, 0.0) + V); col += uSheen * depth * tint * (uTick < 0.5 ? vec3(dot(uGnd, vec3(0.33))) : uGnd) * (0.012 + 0.030 * hs(T2, Hg, 6.0)) * smoothstep(0.45, -0.75, N.y) * mix(0.45, 1.0, ao);   // light thrown back up by the floor
            col += uRimC * pow(1.0 - nv, 3.5) * 0.10 * smoothstep(-0.3, 0.6, nr) * ao;
          } else if (whisk > 0.5) { col = alb * (uKeyC * 0.35 + uSky * 0.42 + uRimC * 0.25); }
          else { vec3 H = normalize(uKey + V); float sp = pow(max(dot(N, H), 0.0), 26.0) * (vKind > 1.05 && vKind < 1.15 ? 0.012 : 0.10); col += (uKeyC * sp + uSky * 0.03 * pow(1.0 - nv, 4.0)) * ao; float bk = max(dot(-N, uKey), 0.0); if (vKind > 1.05 && vKind < 1.15) col += alb * vec3(1.5, 0.55, 0.42) * uKeyC * bk * 0.16; }
        }
        gl_FragColor = vec4(max(col, 0.0), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  return m;
}
// One animal: bones, a behaviour mixer (all motion is eased, nothing snaps) and a soft blob shadow handled by the caller.
export class Cavy {
  constructor(model, material, size = 1, seed = 1) {
    const h = model.info, bones = h.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; return o; }); this.rest = h.bones.map(b => V3(...b.v)); this.b = {}; this.size = size;
    h.bones.forEach((b, i) => { bones[i].position.copy(this.rest[i]); if (b.p >= 0) { bones[i].position.sub(this.rest[b.p]); bones[b.p].add(bones[i]); } this.b[b.n] = bones[i]; }); this.p0 = {}; for (const k in this.b) this.p0[k] = this.b[k].position.clone();
    this.obj = new THREE.Group(); this.body = new THREE.Group(); this.obj.add(this.body); this.body.scale.setScalar(size);
    // positions are stored as -1..1 (times info.scale): the bind matrix undoes that, so bones work in model units (length 1)
    const mesh = this.mesh = new THREE.SkinnedMesh(model.geo, material); this.body.add(bones[0], mesh); mesh.scale.setScalar(h.scale); this.obj.updateMatrixWorld(true);
    this.skel = new THREE.Skeleton(bones); mesh.bind(this.skel, mesh.matrixWorld); mesh.name = 'cavy'; mesh.boundingSphere = model.geo.boundingSphere.clone(); mesh.onBeforeRender = (r, s, c) => { const u = material.uniforms.uPx; if (u) u.value = (c.isArrayCamera ? 1 : 1) * 1.1 / ((r.getDrawingBufferSize(this._sz || (this._sz = new THREE.Vector2())).y || 900) * 0.5 * c.projectionMatrix.elements[5]); };
    this.eye = V3(...h.eye); this.t = seed * 17.3; this.seed = seed; this.w = { munch: 0, walk: 0, sniff: 0, look: 0, graze: 0, freeze: 0, hop: 0 }; this.goal = { munch: 0, walk: 0, sniff: 0.4, look: 0, graze: 0, freeze: 0 }; this.phase = 0; this.hopT = -1; this.yaw = 0; this.pitch = 0; this.blinkT = 2 + seed % 3; this.blink = 0; this.turn = 0; this._v = V3(); this._q = new THREE.Quaternion(); this.speed = 0; this.neck = 0.55;
  }
  set(o) { Object.assign(this.goal, o); }
  hop() { if (this.hopT < 0) this.hopT = 0; }
  // target: world point the head turns to when goal.look > 0. speed: walking speed in body lengths a second
  update(dt, target) {
    const b = this.b, w = this.w, g = this.goal, S = Math.sin; this.t += dt; const t = this.t, ez = 1 - Math.exp(-dt * 2.6); for (const k in g) w[k] += (g[k] - w[k]) * ez; const live = 1 - 0.93 * w.freeze;
    const br = S(t * 2.1) * live; b.chest.scale.setScalar(1 + 0.008 * br); b.hips.scale.setScalar(1 + 0.011 * S(t * 2.1 - 0.5) * live); b.head.scale.setScalar(1 / (1 + 0.008 * br));
    // head: look, graze, sniff
    let ty = 0.10 * S(t * 0.31 + this.seed) * live, tp = 0.03 * S(t * 0.43 + this.seed * 2) * live; if (target && w.look > 0.01) { this._v.copy(target); this.body.worldToLocal(this._v); this._v.sub(this.rest[3]); const yw = Math.atan2(this._v.x, this._v.z), pt = Math.atan2(this._v.y, Math.hypot(this._v.x, this._v.z)); ty = ty * (1 - w.look) + cl(yw, -this.neck, this.neck) * w.look; tp = tp * (1 - w.look) + cl(-pt + 0.05, -0.32, 0.22) * w.look; }
    tp += 0.30 * w.graze; const eh = 1 - Math.exp(-dt * 2.2); this.yaw += (ty - this.yaw) * eh; this.pitch += (tp - this.pitch) * eh; const sn = w.sniff * live;
    b.head.rotation.set(this.pitch * 0.75 + 0.012 * S(t * 11) * sn * (0.5 + 0.5 * S(t * 0.7)), this.yaw * 0.72, this.yaw * -0.10, 'YXZ'); b.chest.rotation.set(this.pitch * 0.18, this.yaw * 0.22, 0); b.head.position.copy(this.p0.head);
    const mu = w.munch, mc = S(t * 15.5) * mu * live; b.jaw.rotation.set(0.075 * mu * (0.5 + 0.5 * S(t * 15.5)), 0.045 * S(t * 15.5 + 1.1) * mu, 0); const nt = sn * (0.55 + 0.45 * S(t * 0.9 + this.seed)); b.nose.rotation.set(-0.055 * nt * S(t * 21) - 0.03 * mc, 0.03 * nt * S(t * 10.5), 0); b.nose.position.copy(this.p0.nose); b.nose.position.y += 0.0016 * nt * S(t * 21);
    const ef = 0.05 * S(t * 0.8 + this.seed) + 0.16 * Math.max(0, S(t * 0.37 + this.seed * 3) - 0.86) * 7 * S(t * 19) * 0.35; b.earL.rotation.set(-0.10 * w.look, 0, -ef * live - 0.10 * w.freeze); b.earR.rotation.set(-0.10 * w.look, 0, ef * live + 0.10 * w.freeze);
    // slow blinks
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink += dt / 0.34; if (this.blink >= 1) { this.blink = 0; this.blinkT = 3.5 + 4 * Math.abs(S(t * 3.1)); } } const bl = S(Math.PI * cl(this.blink)) , la = 1.30 * bl; this._v.set(0, 1, 0); for (const [n, s] of [['lidL', 1], ['lidR', -1]]) { const ax = this._ax || (this._ax = {}); if (!ax[n]) { const e = V3(...this.mesh.geometry.userData.eyeAx || [0.9, 0.14, 0.34]).normalize(); e.x *= s; ax[n] = V3(0, 1, 0).cross(e).normalize(); } b[n].quaternion.setFromAxisAngle(ax[n], la); }
    // walk: diagonal pairs, body sway; the caller moves obj and sets this.speed so that the feet match the ground
    const wk = w.walk; this.phase += dt * this.speed * 5.4; const ph = this.phase, leg = (up, ft, p, hind) => { const c = S(p), l = Math.max(0, Math.cos(p)); b[up].rotation.x = -c * (hind ? 0.40 : 0.46) * wk; b[ft].rotation.x = (c * 0.30 + l * 0.38) * wk; b[up].position.copy(this.p0[up]); b[up].position.y += l * 0.020 * wk; };
    leg('flL', 'ffL', ph, 0); leg('hlR', 'hfR', ph + 0.5, 1); leg('flR', 'ffR', ph + Math.PI, 0); leg('hlL', 'hfL', ph + Math.PI + 0.5, 1); b.hips.rotation.set(0, 0.035 * S(ph) * wk + this.turn * 0.2, 0.03 * S(ph + 0.6) * wk); b.root.position.y = 0.006 * Math.abs(S(ph)) * wk;
    // popcorn: a small crouch, a straight jump with a wiggle, a soft landing
    if (this.hopT >= 0) { this.hopT += dt; const q = this.hopT, cr = ss(0, 0.16, q) * (1 - ss(0.16, 0.26, q)) + ss(0.62, 0.70, q) * (1 - ss(0.70, 0.98, q)) * 0.8, a = cl((q - 0.20) / 0.44), y = 4 * a * (1 - a) * 0.20; b.root.position.y += y - 0.022 * cr; b.hips.rotation.y += S(a * Math.PI * 2) * 0.22 * (a > 0 && a < 1 ? 1 : 0); b.hips.rotation.x = -0.10 * S(a * Math.PI); for (const k of ['flL', 'flR']) b[k].rotation.x += -0.5 * S(a * Math.PI); for (const k of ['hlL', 'hlR']) b[k].rotation.x += 0.6 * S(a * Math.PI); this.air = y * this.size; if (q > 1) { this.hopT = -1; this.air = 0; } } else b.hips.rotation.x = 0;
  }
}

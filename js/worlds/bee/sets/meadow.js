// The meadow in front of the hive, seen at bee scale: wildflowers as wide as houses on stems that vanish down into
// warm haze, translucent veined petals glowing where the sun shines through them, stamens dusted with pollen, nectar
// droplets, towering grass, and a sky with a low warm sun. (Bee flowers here are blue, violet, yellow and white:
// bees cannot see red.)
import * as THREE from 'three';
import { rng, petalTextures, pollenTextures, waxTextures } from '../tex.js';

export const SUN_DIR = new THREE.Vector3(-0.5, 0.48, 0.72).normalize();
export const HERO = { x: -13, y: 25, z: 198, r: 22 };   // under stop 1, ahead and below; the ride glides about 17 m over its petals

// ---- sky: gradient dome, sun disk and glow, green haze below the horizon (no ground: it is 40 cm below)
export function skyMesh(U) {
  const m = new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN_DIR }, uFade: U.uSkyFade, uFogC: U.uSkyFog, uFogK: U.uSkyMix }, depthWrite: false, fog: false, side: THREE.BackSide,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; gl_Position.z = p.w * 0.9999; }`,
    fragmentShader: `uniform vec3 uSun; uniform float uFade; uniform vec3 uFogC; uniform float uFogK; varying vec3 vD;
#include <common>
void main(){ vec3 d = normalize(vD); float h = d.y;
  vec3 zen = vec3(0.32, 0.55, 0.86), hor = vec3(0.98, 0.86, 0.66), low = vec3(0.74, 0.74, 0.5);
  vec3 c = mix(hor, zen, smoothstep(0.0, 0.55, h));
  c = mix(c, mix(hor, low, (1.0 - smoothstep(-0.35, 0.0, h))), step(h, 0.0));
  float az = atan(d.x, d.z);
  // puffy clouds: a few clusters of round puffs
  float cl = 0.0;
  for (int i = 0; i < 6; i++) { float fi = float(i), ca = fi * 1.13 - 3.0, ch = 0.2 + 0.09 * fract(fi * 0.618);
    float da = atan(sin(az - ca), cos(az - ca));
    for (int j = 0; j < 4; j++) { float fj = float(j) - 1.5;
      vec2 q = vec2(da - fj * 0.065, (h - ch - 0.022 * (1.0 - abs(fj) / 1.5)) * 1.35);
      cl = max(cl, 1.0 - smoothstep(0.035, 0.075, length(q) + abs(fj) * 0.008)); } }
  c = mix(c, vec3(1.0, 0.97, 0.93), cl * 0.85);
  // rolling meadow hills, far then near, sprinkled with flowers
  float h1 = 0.035 + 0.035 * sin(az * 3.0 + 1.0) + 0.018 * sin(az * 7.0 + 2.0), h2 = -0.045 + 0.038 * sin(az * 4.0 + 4.0) + 0.016 * sin(az * 9.0);
  float k1 = 1.0 - smoothstep(h1 - 0.004, h1 + 0.004, h), k2 = 1.0 - smoothstep(h2 - 0.004, h2 + 0.004, h);
  c = mix(c, mix(vec3(0.62, 0.72, 0.55), vec3(0.5, 0.66, 0.38), smoothstep(0.0, 0.12, h1 - h)), k1);
  c = mix(c, mix(vec3(0.5, 0.68, 0.24), vec3(0.3, 0.46, 0.12), smoothstep(0.0, 0.4, h2 - h)), k2);
  vec2 g = vec2(az * 38.2, h * 46.0), gi = floor(g), gf = fract(g) - 0.5;
  float rn = fract(sin(dot(gi, vec2(12.9898, 78.233))) * 43758.5453), dot1 = (1.0 - smoothstep(0.12, 0.3, length(gf))) * step(0.82, rn) * k2;
  c = mix(c, rn > 0.94 ? vec3(1.0, 0.95, 0.9) : (rn > 0.88 ? vec3(1.0, 0.8, 0.25) : vec3(0.6, 0.55, 0.95)), dot1 * 0.8 * (1.0 - smoothstep(-0.5, -0.2, -h - 0.6)));
  float s = max(dot(d, normalize(uSun)), 0.0);
  c += vec3(1.0, 0.82, 0.55) * (pow(s, 8.0) * 0.35 + pow(s, 64.0) * 0.6) + vec3(1.0, 0.95, 0.85) * smoothstep(0.9993, 0.9997, s) * 6.0;
  gl_FragColor = vec4(c * uFade, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogC, 1.0)).rgb, uFogK);   // same color as the fog background
}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), m); s.frustumCulled = false; s.renderOrder = -5; s.name = 'sky'; return s;
}

// ---- translucent plant material: backlit glow through petals and leaves, veins showing
function plantMat(opts, U) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: opts.rough ?? 0.55, metalness: 0, map: opts.map || null, normalMap: opts.normal || null, envMap: opts.env, envMapIntensity: 0.55, vertexColors: !!opts.vc });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSun: { value: SUN_DIR }, uSunCol: U.uSunCol, uTrans: { value: opts.trans ?? 1 }, uTime: U.uTime });
    if (opts.sway) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { // slow breeze: whole plants lean a little, tips more than bases (well under 0.2 Hz)
    vec4 ip = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef USE_INSTANCING
    ip = instanceMatrix * ip;
#endif
    float w = sin(uTime * 0.45 + ip.x * 0.013 + ip.z * 0.011) * 0.6 + sin(uTime * 0.23 + ip.z * 0.02) * 0.4;
    transformed.x += w * ${opts.sway.toFixed(3)} * max(0.0, position.y); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun; uniform vec3 uSunCol; uniform float uTrans;')
      .replace('#include <map_fragment>', opts.map ? `#include <map_fragment>
  float vein = sampledDiffuseColor.a; float base = 1.0 - smoothstep(0.0, 0.3, vMapUv.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.95, 1.0), base * ${(opts.paleBase ?? 0.6).toFixed(2)});
  diffuseColor.rgb *= 1.0 - vein * ${(opts.veinDark ?? 0.25).toFixed(2)} * (1.0 - base * 0.3);` : 'float vein = 0.0;\n#include <map_fragment>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 L = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); vec3 V = normalize(vViewPosition);
    float through = pow(clamp(dot(-V, L), 0.0, 1.0), 2.5) * 0.8 + clamp(dot(-normal, L), 0.0, 1.0) * 0.35;
    totalEmissiveRadiance += diffuseColor.rgb * uSunCol * through * uTrans * (1.0 - vein * 0.55); }`);
  };
  m.customProgramCacheKey = () => 'liv-bee-plant' + (opts.map ? 'm' : '') + (opts.sway || 0);
  return m;
}

// ---- geometry helpers
function petalGeo() {   // radial along +x (0..1), width along z, cupped upward; uv.y = base->tip
  const S = 14, A = 8, pos = [], uv = [], idx = [];
  for (let i = 0; i <= S; i++) for (let j = 0; j <= A; j++) {
    const v = i / S, u = j / A, w = (0.18 + 0.82 * Math.pow(Math.sin(Math.min(1, v / 0.68) * Math.PI / 2), 0.9)) * (v > 0.68 ? Math.sqrt(Math.max(0.0016, 1 - ((v - 0.68) / 0.32) ** 2)) : 1), x = (u - 0.5) * w;
    pos.push(v, x * x * 0.9 + v * v * 0.22 + Math.sin(v * 9 + u * 3) * 0.006, x); uv.push(u, v);
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bladeGeo(seg, curve, widthF) {   // along +y 0..1, width along x
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) { const v = i / seg, w = widthF(v), bend = curve * v * v; pos.push(-w / 2, v, bend, w / 2, v, bend); uv.push(0, v, 1, v); }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function domeGeo(bumps) {   // flower center: low dome with floret bumps, vertex colors from rim (green-gold) to middle
  const g = new THREE.SphereGeometry(1, 20, 6, 0, Math.PI * 2, 0, Math.PI * 0.5); const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
    const b = bumps ? Math.pow(Math.abs(Math.sin(r * 26 + a * 0) * Math.sin(a * 21 + r * 30)), 0.5) * 0.06 : 0; p.setXYZ(i, x * (1 + b), y * 0.38 + b * 0.5, z * (1 + b));
    const t = Math.min(1, r * 1.1); col.push(0.75 + 0.25 * t, 0.55 + 0.25 * t, 0.12 + 0.05 * t); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function tubeGeo(sides, segs, taper) { const g = new THREE.CylinderGeometry(taper, 1, 1, sides, segs, true); g.translate(0, 0.5, 0); return g; }
function cloverGeo(R) {   // a ball of small tubular florets, pale pink-white tips, greener at the base
  const pos = [], col = [], idx = []; let n = 0; const N = 70;
  for (let k = 0; k < N; k++) { const t = (k + 0.5) / N, y = 1 - t * 1.6, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996; const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    const droop = y < 0.1 ? (0.1 - y) * 0.9 : 0; const tip = d.clone().add(new THREE.Vector3(0, -droop, 0)).normalize();
    const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0.3, 1, 0.2)).normalize(), up = new THREE.Vector3().crossVectors(side, d).normalize();
    const base = d.clone().multiplyScalar(0.25), end = tip.clone().multiplyScalar(1.0), w = 0.09;
    for (const [p, cc] of [[base, [0.55, 0.62, 0.35]], [end, y < 0.1 ? [0.82, 0.72, 0.62] : [0.98, 0.92, 0.95]]]) for (let s = 0; s < 4; s++) { const q = s / 4 * Math.PI * 2; const o = side.clone().multiplyScalar(Math.cos(q) * w * (p === end ? 1.5 : 0.8)).addScaledVector(up, Math.sin(q) * w * (p === end ? 1.5 : 0.8));
      pos.push(p.x + o.x, p.y + o.y, p.z + o.z); col.push(...cc); }
    for (let s = 0; s < 4; s++) { const m = (s + 1) % 4; idx.push(n + s, n + 4 + s, n + m, n + 4 + s, n + 4 + m, n + m); }
    idx.push(n + 4, n + 5, n + 6, n + 4, n + 6, n + 7); n += 8; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.scale(R, R, R); return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
function im(geo, mat, n, name) { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.name = name; m.matrixAutoUpdate = false; return m; }
function put(I, pos, rot, scl, col) { _e.set(rot[0], rot[1], rot[2], 'YXZ'); _q.setFromEuler(_e); _m.compose(_v.set(...pos), _q, _s.set(...scl)); I.setMatrixAt(I.count, _m); if (col && I.instanceColor !== undefined) I.setColorAt(I.count, col); I.count++; }

export function buildMeadow(ctx, env, U, pathPts) {
  const group = new THREE.Group(); group.name = 'meadow';
  const R = rng(2024);
  const pt = petalTextures(256), pol = pollenTextures(128), wx = waxTextures(64);
  const petalMat = plantMat({ map: pt.map, normal: pt.normal, env, trans: 1.1, rough: 0.5, sway: 0.004 }, U);
  const greenMat = plantMat({ env, trans: 0.35, rough: 0.6, sway: 0.06, vc: false }, U);
  const centerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, map: pol.map, normalMap: pol.normal, envMap: env, envMapIntensity: 0.5 });
  const antherMat = new THREE.MeshStandardMaterial({ roughness: 0.85, map: pol.map, normalMap: pol.normal, normalScale: new THREE.Vector2(2, 2), envMap: env, envMapIntensity: 0.5, emissive: 0x3a2400, emissiveIntensity: 0.4 });
  const filMat = plantMat({ env, trans: 1.3, rough: 0.4 }, U);
  const nectarMat = new THREE.MeshPhysicalMaterial({ color: 0xfff4d0, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 1.6, emissive: 0x7a5a10, emissiveIntensity: 0.25, transparent: true, opacity: 0.8 });
  const cloverMat = plantMat({ env, trans: 0.9, rough: 0.6, vc: true, sway: 0.002 }, U);
  void wx;

  const petals = im(petalGeo(), petalMat, 520, 'petals'), centers = im(domeGeo(true), centerMat, 60, 'centers'), fil = im(tubeGeo(5, 3, 0.7), filMat, 600, 'filaments'),
    anth = im(new THREE.SphereGeometry(1, 6, 4), antherMat, 600, 'anthers'), stems = im(tubeGeo(8, 6, 0.75).translate(0, -1, 0), greenMat, 120, 'stems'),
    leaves = im(bladeGeo(10, 0.25, v => Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.02))), 0.7) * 0.5), greenMat, 280, 'leaves'),
    grass = im(bladeGeo(12, 0.2, v => 0.2 * Math.pow(Math.max(0, 1 - v), 0.55) * (0.75 + 0.25 * Math.min(1, v * 3))), greenMat, 420, 'grass'),
    nectar = im(new THREE.SphereGeometry(1, 14, 10), nectarMat, 40, 'nectar'), clover = im(cloverGeo(1), cloverMat, 12, 'clover');
  [petals, centers, fil, anth, stems, leaves, grass, nectar, clover].forEach(m => group.add(m));

  // keep the view from stop 1 down to the hero flower clear (no grass blade or stem across the shot)
  const v0 = (ctx.stops && ctx.stops[0] && ctx.curve) ? ctx.curve.getPointAt(ctx.stops[0].u) : new THREE.Vector3(HERO.x + 25, 40, HERO.z - 14);
  const vdx = HERO.x - v0.x, vdz = HERO.z - v0.z, vl = Math.hypot(vdx, vdz) || 1;
  const inShot = (x, z, pad) => { const t = Math.max(-0.1, Math.min(1.9, ((x - v0.x) * vdx + (z - v0.z) * vdz) / (vl * vl)));
    return Math.hypot(x - v0.x - vdx * t, z - v0.z - vdz * t) < pad + 10 * t; };
  // distance from a point to the ride path (sampled)
  const near = (x, y, z) => { let d = 1e9; for (const p of pathPts) d = Math.min(d, Math.hypot(p.x - x, p.y - y, p.z - z)); return d; };
  const flowers = [];
  const BLUE = [0x5a78e0, 0x6a6ae8, 0x4f8ae6, 0x8a6ae0], VIOLET = [0x9a5ad8, 0xb07ae8, 0x7a4ac8], YEL = [0xf2c21a, 0xf5d030, 0xe8b010], WHITE = [0xf4f0ea];
  // five-petal flower: center c, radius r, tilt (rx, rz), color
  function five(c, r, tilt, colHex, hero) {
    const yaw = R() * 6.283; _c.setHex(colHex);
    for (let k = 0; k < 5; k++) { const a = yaw + k * 1.2566 + (R() - 0.5) * 0.08; const col = _c.clone().offsetHSL((R() - 0.5) * 0.02, 0, (R() - 0.5) * 0.05);
      // petal base sits just outside the center; rotate around y, then lean up
      const lean = 0.05 + R() * 0.07;
      putTilted(petals, c, tilt, [Math.cos(a) * r * 0.08, 0, -Math.sin(a) * r * 0.08], [0, a, lean], [r * 0.95, r * 0.9, r * 0.75], col);
    }
    putTilted(centers, c, tilt, [0, r * 0.03, 0], [0, 0, 0], [r * 0.16, r * 0.16, r * 0.16], _c.setRGB(0.9, 0.95, 0.75));
    const nS = hero ? 10 : 8;
    for (let k = 0; k < nS; k++) { const a = yaw + k / nS * 6.283 + 0.3, rr = r * 0.07, h = r * (0.22 + R() * 0.06), out = 0.35;
      // filament leaning outward, anther at the tip
      const tx = Math.cos(a) * (rr + h * out), tz = -Math.sin(a) * (rr + h * out);
      putTilted(fil, c, tilt, [Math.cos(a) * rr, r * 0.04, -Math.sin(a) * rr], [0, a, -Math.atan(out)], [r * 0.012, h, r * 0.012], null);
      putTilted(anth, c, tilt, [tx, r * 0.04 + h, tz], [0, a, 0.4], [r * 0.03, r * 0.028, r * 0.055], null);
    }
    if (hero) for (let k = 0; k < 5; k++) { const a = yaw + k * 1.2566 + 0.63, d = r * 0.2; putTilted(nectar, c, tilt, [Math.cos(a) * d, r * 0.03, -Math.sin(a) * d], [0, 0, 0], [r * 0.022, r * 0.016, r * 0.022], null); }
    flowers.push({ c, r });
  }
  function daisy(c, r, tilt, colHex) {
    const yaw = R() * 6.283, n = 16 + Math.floor(R() * 6); _c.setHex(colHex);
    for (let k = 0; k < n; k++) { const a = yaw + k / n * 6.283; putTilted(petals, c, tilt, [Math.cos(a) * r * 0.22, 0, -Math.sin(a) * r * 0.22], [0, a, -0.05 - R() * 0.12], [r * 0.8, r * 0.5, r * 0.2], _c.clone().offsetHSL(0, 0, (R() - 0.5) * 0.06)); }
    putTilted(centers, c, tilt, [0, r * 0.02, 0], [0, 0, 0], [r * 0.3, r * 0.42, r * 0.3], _c.setRGB(1, 0.85, 0.5));
    flowers.push({ c, r });
  }
  const _t = new THREE.Matrix4(), _l = new THREE.Matrix4(), _p = new THREE.Vector3();
  function putTilted(I, c, tilt, off, rot, scl, col) {
    if (I.count >= I.count + 0 && I.count >= I.instanceMatrix.count) return;
    _t.makeRotationFromEuler(_e.set(tilt[0], 0, tilt[1], 'XYZ')); _p.set(...off).applyMatrix4(_t).add(_v.set(c.x, c.y, c.z));
    _q.setFromEuler(_e.set(rot[0], rot[1], rot[2], 'YXZ')); _l.compose(_p, _q, _s.set(...scl)); _l.premultiply(_t.setPosition(0, 0, 0)); _l.setPosition(_p);
    I.setMatrixAt(I.count, _l); if (col) I.setColorAt(I.count, col); I.count++;
  }
  function stem(c, r, h) { // from the flower head down into the haze, with a gentle lean and a couple of leaves
    const len = c.y + 420, lean = (R() - 0.5) * 0.06;
    put(stems, [c.x, c.y, c.z], [0, 0, lean], [r * 0.14, len, r * 0.14], _c.setRGB(0.35, 0.55, 0.2));
    for (let k = 0; k < 6; k++) { const y = c.y - 26 - k * 30 - R() * 26, ry = k * 2.4 + R(), up = 0.55 + R() * 0.45, s = r * (1.5 + R() * 0.8), L = s * 2.4;
      // a leaf only goes where it cannot reach the ride path
      if (near(c.x, y + L * 0.4, c.z) < L + 8) continue; put(leaves, [c.x + lean * (c.y - y), y, c.z], [0, ry, up], [s, L, s], null); }
    void h;
  }
  // hero flower at stop 1: blue, facing up and a little toward the approaching rider
  const hero = new THREE.Vector3(HERO.x, HERO.y, HERO.z);
  five(hero, HERO.r, [0.06, -0.04], 0x5f72e8, true); stem(hero, HERO.r);
  // two cheerful daisies to fly out to (the last stop looks at the first)
  for (const [x, y, z, r, hex] of [[9, 9, 104, 14, 0xf5cc18], [68, 6, 112, 11, 0xf4f0ea], [-22, 0, 126, 12, 0x9a6ae8]]) { const c = new THREE.Vector3(x, y, z); daisy(c, r, [-0.5, 0], hex); stem(c, r); }
  // the rest of the meadow
  let tries = 0;
  while (flowers.length < 37 && tries++ < 3000) {
    const x = -300 + R() * 600, z = 70 + R() * 520, y = -90 + R() * 190, r = 9 + R() * 20;
    if (z < 100 && Math.abs(x) < 240) continue;                                   // keep clear of the hive front
    if (near(x, y, z) < r + 16) continue;
    if (y > HERO.y - 45 && inShot(x, z, r + 14)) continue;
    if (flowers.some(f => Math.hypot(f.c.x - x, f.c.y - y, f.c.z - z) < (f.r + r) * 1.25)) continue;
    const c = new THREE.Vector3(x, y, z), tilt = [(R() - 0.5) * 0.5, (R() - 0.5) * 0.5], k = R();
    if (k < 0.35) five(c, r, tilt, BLUE[Math.floor(R() * BLUE.length)]);
    else if (k < 0.55) five(c, r, tilt, VIOLET[Math.floor(R() * VIOLET.length)]);
    else if (k < 0.72) five(c, r * 0.8, tilt, WHITE[0]);
    else daisy(c, r, tilt, YEL[Math.floor(R() * YEL.length)]);
    stem(c, r);
  }
  // clover heads (white clover is a favorite bee flower)
  for (let k = 0, t = 0; k < 10 && t < 600; t++) { const x = -260 + R() * 520, z = 90 + R() * 380, y = -60 + R() * 110, r = 8 + R() * 4;
    if (z < 110 && Math.abs(x) < 240) continue; if (near(x, y, z) < r + 14) continue; if (y > HERO.y - 45 && inShot(x, z, r + 12)) continue; if (flowers.some(f => Math.hypot(f.c.x - x, f.c.y - y, f.c.z - z) < f.r + r + 6)) continue;
    put(clover, [x, y, z], [(R() - 0.5) * 0.4, R() * 6.283, 0], [r, r, r], null); flowers.push({ c: new THREE.Vector3(x, y, z), r }); put(stems, [x, y - r * 0.8, z], [0, 0, 0], [r * 0.15, 430, r * 0.15], null); k++; }
  // grass blades: huge ribbons rising out of the haze
  // a blade is a tall ribbon (up to about 7 m wide with its bend): keep the whole height of it clear of the ride
  for (let k = 0; k < 400; k++) { const x = -420 + R() * 840, z = 40 + R() * 640, top = -130 + R() * 215, h = top + 420 + R() * 40;
    const ex = (R() - 0.5) * 0.08, ey = R() * 6.283, sx = 60 + R() * 50, base = top - h;
    if (z < 130 && Math.abs(x) < 230) continue;
    // where the leaning, bending blade really is at height yq (it drifts up to about 25 m from its base by the top)
    const at = (yq, o) => { const v = (yq - base) / h, off = (yq - base) * Math.sin(ex) + 7.2 * v * v * Math.cos(ex); o[0] = x + off * Math.sin(ey); o[1] = z + off * Math.cos(ey); return o; };
    let bad = false; const q = [0, 0];
    for (let yq = top; yq > top - 240 && !bad; yq -= 12) { at(yq, q);
      for (const pp of pathPts) if (Math.abs(pp.y - yq) < 14 && Math.hypot(pp.x - q[0], pp.z - q[1]) < 18) { bad = true; break; }
      if (yq > HERO.y - 60 && inShot(q[0], q[1], 16)) bad = true; }
    if (bad) continue;
    put(grass, [x, base, z], [ex, ey, 0], [sx, h, 60], null); }
  // colors for the plant instances that were not given one
  for (const I of [stems, leaves, grass]) { for (let i = 0; i < I.count; i++) { _c.setHSL(0.27 + R() * 0.06, 0.55 + R() * 0.2, 0.2 + R() * 0.1); I.setColorAt(i, _c); } }
  for (let i = 0; i < grass.count; i++) grass.setColorAt(i, _c.setHSL(0.26 + R() * 0.07, 0.72, 0.22 + R() * 0.13));
  for (let i = 0; i < clover.count; i++) clover.setColorAt(i, _c.setRGB(1, 1, 1));
  for (const I of [petals, centers, fil, anth, stems, leaves, grass, nectar, clover]) { I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; I.computeBoundingSphere(); }
  // anchors for find targets
  const anchors = { nectar: hero.clone().add(new THREE.Vector3(0, HERO.r * 0.05, 0)), anthers: hero.clone().add(new THREE.Vector3(0, HERO.r * 0.25, 0)) };
  return { group, flowers, anchors, mats: [petalMat, greenMat, centerMat, antherMat, filMat, nectarMat, cloverMat] };
}

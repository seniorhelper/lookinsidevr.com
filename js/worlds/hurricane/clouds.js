// Clouds without ray marching: "lit impostor" puffs. Each puff is a camera-facing sprite whose texture stores the
// lump's surface normal, so it is shaded like a 3D shape (sunlit side, shadow side, silver lining when the sun is
// behind it). Every puff also carries a baked self-shadow value (how much cloud lies between it and the sun),
// computed once at build. One InstancedBufferGeometry per cloud system, sorted back to front every few frames
// (insertion sort on a nearly sorted list, no allocation). Puffs fade out well before they reach the rider.
// Also here: lit cloud walls (the eyewall stadium) and soft rain curtains.
import * as THREE from 'three';
import { rng, noise3 } from './tex.js';

const F = 12;   // floats per puff: x y z size | rot variant shade height | priority dark alpha seed

const PUFF_VS = `attribute vec4 i1; attribute vec4 i2; attribute vec4 i3;
uniform float uTime, uSpin, uQ, uNear, uOpacity, fogDensity, uConeOn; uniform vec2 uAxis; uniform vec2 uRise; uniform vec3 uSunDir; uniform vec4 uCone;
varying vec2 vUv; varying vec3 vLd; varying float vSh; varying float vH; varying float vDk; varying float vA; varying float vFog; varying float vWy; varying float vWall;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec3 p = i1.xyz; float s = i1.w;
  float an = uTime * uSpin, ca = cos(an), sa = sin(an); vec2 d = p.xz - uAxis;
  p.xz = uAxis + vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
  s *= 1.0 + 0.05 * sin(uTime * 0.11 + i3.w * 6.283);                       // slow billowing
  float rise = 1.0;
  if (uRise.y > 0.0) { float f = fract(uTime * uRise.x / uRise.y + i3.w); p.y += f * uRise.y; s *= 0.6 + f * 0.8; rise = sin(f * 3.14159); }
  vec3 wc = (modelMatrix * vec4(p, 1.0)).xyz;
  vec3 toC = cameraPosition - wc; float dist = max(length(toC), 1e-3); toC /= dist;
  // world-up billboard (clouds do not roll when the rider tilts their head); near the vertical, ease to the view's right
  vec3 rA = cross(vec3(0.0, 1.0, 0.0), toC); float la = length(rA);
  vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 rB = cr - toC * dot(cr, toC);
  vec3 right = normalize(rA + rB * (1.0 - smoothstep(0.12, 0.4, la)) * 0.6 + vec3(1e-5, 0.0, 0.0));
  vec3 up = cross(toC, right);
  float r = i2.x, cr2 = cos(r), sr2 = sin(r);
  vec2 c = position.xy; vec2 cc = vec2(cr2 * c.x - sr2 * c.y, sr2 * c.x + cr2 * c.y) * 2.0 * s;
  vec3 wp = wc + right * cc.x + up * cc.y;
  vec3 Ld = vec3(dot(right, uSunDir), dot(up, uSunDir), dot(toC, uSunDir));
  vLd = vec3(cr2 * Ld.x + sr2 * Ld.y, -sr2 * Ld.x + cr2 * Ld.y, Ld.z);
  vUv = (uv + vec2(mod(i2.y, 2.0), floor(i2.y * 0.5))) * 0.5;
  float near = smoothstep(uNear, uNear * 2.6, dist - s * 0.75);
  vFog = 1.0 - exp(-fogDensity * fogDensity * dist * dist);
  // lost in the haze: a puff that would come out as pure fog colour is not drawn at all (saves fill, looks the same)
  vA = i3.z * uOpacity * near * step(i3.x, uQ) * rise * (1.0 - smoothstep(0.95, 0.996, vFog));
  vSh = i2.z; vH = i2.w; vDk = i3.y;
  // soft contact: puffs fade out where they would cut into the sea or into the eyewall (no hard intersection lines)
  vWy = wp.y;
  vWall = uConeOn > 0.5 ? uCone.z + uCone.w * max(wp.y, 0.0) - length(wp.xz - uCone.xy) : 1e4;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  if (vA < 0.003) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
#include <fog_vertex>
}`;
const PUFF_FS = `uniform sampler2D uMap; uniform vec3 uLit, uShade, uBase; uniform float uSilver, uDark, uSeaY, uAmp;
varying vec2 vUv; varying vec3 vLd; varying float vSh; varying float vH; varying float vDk; varying float vA; varying float vFog; varying float vWy; varying float vWall;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec4 tx = texture2D(uMap, vUv);
  float a = tx.a * vA * smoothstep(0.0, 1.2 + 1.8 * uAmp, vWy - uSeaY) * smoothstep(0.0, 22.0, vWall); if (a < 0.004) discard;
  vec3 n = vec3(tx.rg * 2.0 - 1.0, 0.0); n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
  float ndl = dot(n, vLd);
  float lit = clamp(ndl * 0.55 + 0.5, 0.0, 1.0) * vSh;
  vec3 c = mix(uShade, uLit, lit);
  c *= mix(uBase, vec3(1.0), smoothstep(0.0, 0.65, vH));
  c *= 0.84 + 0.2 * (n.y * 0.5 + 0.5);                                     // skylight from above, darker undersides
  c *= 0.9 + 0.1 * smoothstep(0.05, 0.5, tx.b);                             // crevices between lumps a touch deeper
  float fwd = pow(max(-vLd.z, 0.0), 5.0);
  float thin = 1.0 - smoothstep(0.08, 0.6, tx.a);
  c += uLit * fwd * thin * uSilver * (0.35 + 0.65 * vSh);
  c *= 1.0 - clamp(vDk + uDark, 0.0, 1.0) * 0.6;
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, vFog);
#endif
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

/* list: [{x,y,z,s,rot,v,sh,h,pri,dk,am,seed}], local to the parent group. opts: { spin, axis:[x,z], near, opacity, name, U } */
export function makePuffs(list, opts) {
  const U = opts.U, n = list.length;
  let cx = 0, cy = 0, cz = 0; list.forEach(p => { cx += p.x; cy += p.y; cz += p.z; }); cx /= n; cy /= n; cz /= n;
  if (opts.spin) { cx = opts.axis[0]; cz = opts.axis[1]; }
  const src = new Float32Array(n * F);
  list.forEach((p, i) => { src.set([p.x - cx, p.y - cy, p.z - cz, p.s, p.rot ?? 0, p.v ?? 0, p.sh ?? 1, p.h ?? 0.5, p.pri ?? 0, p.dk ?? 0, p.am ?? 1, p.seed ?? (i * 0.618) % 1], i * F); });
  const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(src), F, 1); ib.setUsage(THREE.DynamicDrawUsage);
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  g.setAttribute('i1', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('i2', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('i3', new THREE.InterleavedBufferAttribute(ib, 4, 8));
  g.instanceCount = n;
  let rmax = 0; list.forEach(p => { rmax = Math.max(rmax, Math.hypot(p.x - cx, p.y - cy, p.z - cz) + p.s * 1.5); });
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), opts.spin ? rmax + 50 : rmax);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uSpin: { value: opts.spin || 0 }, uAxis: { value: new THREE.Vector2(0, 0) }, uRise: { value: new THREE.Vector2(...(opts.rise || [0, 0])) },
      uQ: U.uQ, uNear: { value: opts.near ?? 14 }, uOpacity: opts.opacityU || { value: opts.opacity ?? 1 }, uSunDir: U.uSunDir, uMap: { value: U.puffTex },
      uLit: U.uCLit, uShade: U.uCShade, uBase: U.uCBase, uSilver: U.uSilver, uDark: opts.dark || U.uCDark,
      uSeaY: U.uOceanY, uAmp: U.uAmp, uCone: { value: new THREE.Vector4(0, 0, opts.cone ? opts.cone[0] : 0, opts.cone ? opts.cone[1] : 0) }, uConeOn: { value: 0 } },
    vertexShader: PUFF_VS, fragmentShader: PUFF_FS });
  const mesh = new THREE.Mesh(g, mat); mesh.name = opts.name || 'puffs'; mesh.position.set(cx, cy, cz); mesh.renderOrder = opts.order ?? 0;
  // sorting state
  const order = new Int32Array(n), key = new Float32Array(n), dst = ib.array; for (let i = 0; i < n; i++) order[i] = i;
  const inv = new THREE.Matrix4(), cam = new THREE.Vector3(); let invOk = false;
  function sort(camWorld, t) {
    if (!invOk) { mesh.updateWorldMatrix(true, false); inv.copy(mesh.matrixWorld).invert(); invOk = true; }
    cam.copy(camWorld).applyMatrix4(inv);
    if (opts.spin) { const a = -t * opts.spin, c = Math.cos(a), s = Math.sin(a), x = cam.x, z = cam.z; cam.x = c * x + s * z; cam.z = -s * x + c * z; }
    for (let i = 0; i < n; i++) { const o = i * F, dx = src[o] - cam.x, dy = src[o + 1] - cam.y, dz = src[o + 2] - cam.z; key[i] = dx * dx + dy * dy + dz * dz; }
    for (let i = 1; i < n; i++) { const o = order[i], k = key[o]; let j = i - 1; while (j >= 0 && key[order[j]] < k) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    for (let j = 0; j < n; j++) { const a = order[j] * F, b = j * F; for (let q = 0; q < F; q++) dst[b + q] = src[a + q]; }
    ib.needsUpdate = true;
  }
  // the wall fade needs the cone's axis in world space (the mesh sits on the axis when it spins)
  const placeCone = () => { if (!opts.cone) return; mesh.updateWorldMatrix(true, false); const o = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    mat.uniforms.uCone.value.x = o.x; mat.uniforms.uCone.value.y = o.z; mat.uniforms.uConeOn.value = 1; };
  return { mesh, mat, sort, count: n, refresh() { invOk = false; placeCone(); } };
}

/* Baked self-shadow for a group of puffs: light that reaches a puff falls off with the cloud lying toward the sun
   (counted from the other puffs near that ray) and with how far it sits on the shadow side of its cloud. */
export function bakeShade(list, sun, opts = {}) {
  const n = list.length, k = opts.k ?? 0.32, minSh = opts.min ?? 0.22;
  let cx = 0, cy = 0, cz = 0; list.forEach(p => { cx += p.x; cy += p.y; cz += p.z; }); cx /= n; cy /= n; cz /= n;
  for (let i = 0; i < n; i++) {
    const p = list[i]; let occ = 0;
    for (let j = 0; j < n; j++) { if (j === i) continue; const q = list[j];
      const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, t = dx * sun.x + dy * sun.y + dz * sun.z;
      if (t <= 0) continue; const px = dx - sun.x * t, py = dy - sun.y * t, pz = dz - sun.z * t, d2 = px * px + py * py + pz * pz, r = q.s * 0.9;
      if (d2 < r * r) occ += (1 - d2 / (r * r)) * Math.min(1, q.s / 18); }
    const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, dl = Math.hypot(dx, dy, dz) || 1, face = (dx * sun.x + dy * sun.y + dz * sun.z) / dl;
    p.sh = Math.max(minSh, Math.exp(-occ * k) * (0.72 + 0.28 * face));
  }
  return list;
}

/* A cumulus tower: a flat dark base, a column of billowing lumps that narrows a little with height, and a
   cauliflower top. (x, z) = foot, base = cloud base height, H = height, W = radius. Puffs never come closer to the
   ride than `clear` (checked with dist(x, y, z)). */
export function cumulus(out, R, x, z, base, H, W, opts = {}) {
  const sizeK = opts.sizeK ?? 0.42, list = [], dist = opts.dist, clear = opts.clear ?? 0, n3 = opts.n3;
  const levels = Math.max(3, Math.round(H / (W * 0.5)));
  const lean = opts.lean ?? [0, 0];
  for (let l = 0; l <= levels; l++) {
    const f = l / levels, y = base + f * H;
    const top = f > 0.82, w = W * (top ? 0.95 - (f - 0.82) * 2.2 : (0.82 + 0.18 * Math.sin(f * 7 + x * 0.01))) * (l === 0 ? 1.08 : 1);
    const ox = x + lean[0] * f * H, oz = z + lean[1] * f * H;
    const ring = Math.max(3, Math.round(2 * Math.PI * w / (W * sizeK * 1.25)));
    for (let k = 0; k < ring; k++) {
      const a = (k + R() * 0.6) / ring * Math.PI * 2, rr = w * (0.75 + R() * 0.35);
      const s = W * sizeK * (0.75 + R() * 0.55) * (l === 0 ? 1.1 : 1);
      const p = { x: ox + Math.cos(a) * rr, y: y + (R() - 0.5) * W * 0.25 + (l === 0 ? W * 0.15 : 0), z: oz + Math.sin(a) * rr, s, rot: R() * 6.283, v: Math.floor(R() * 4), h: f, dk: opts.dk ?? 0, pri: R() * (opts.priK ?? 0.6), am: 1 };
      if (l === 0) { p.y = base + s * 0.35; p.v = 3; }                     // flat-ish base
      if (dist && dist(p.x, p.y, p.z) < p.s + clear) continue;
      list.push(p);
    }
    // core lumps so the tower never looks hollow
    if (l % 2 === 0) { const p = { x: ox + (R() - 0.5) * w * 0.4, y, z: oz + (R() - 0.5) * w * 0.4, s: W * 0.62, rot: R() * 6.283, v: Math.floor(R() * 4), h: f, dk: opts.dk ?? 0, pri: 0, am: 1 };
      if (!(dist && dist(p.x, p.y, p.z) < p.s + clear)) list.push(p); }
  }
  // cauliflower crown: a few extra lumps on top
  const crown = 3 + Math.floor(R() * 4);
  for (let k = 0; k < crown; k++) { const a = R() * 6.283, rr = W * 0.35 * R();
    const p = { x: x + lean[0] * H + Math.cos(a) * rr, y: base + H + W * 0.15 + R() * W * 0.25, z: z + lean[1] * H + Math.sin(a) * rr, s: W * sizeK * (0.8 + R() * 0.5), rot: R() * 6.283, v: Math.floor(R() * 3), h: 1, dk: opts.dk ?? 0, pri: R() * 0.4, am: 1 };
    if (!(dist && dist(p.x, p.y, p.z) < p.s + clear)) list.push(p); }
  if (n3) list.forEach(p => { p.x += (n3(p.x * 0.02, p.y * 0.02, p.z * 0.02) - 0.5) * W * 0.3; });
  out.push(...list); return list;
}

/* A lit wall of cloud as a surface of revolution (the eyewall). rOf(y) = radius at height y, lumps baked in.
   The inside face is lit by the sun; creases and the low parts are darkened (baked AO in vertex colours).
   Near the rider the wall dissolves (discard) so flying out of it looks like leaving a cloud, not a sheet. */
export function cloudWall(U, tex, { rOf, y0, y1, segU = 200, segV = 46, seed = 5, lump = 16, k = 0, name = 'wall', uRep = 14, near = 12 }) {
  const n3 = noise3(seed), pos = [], nor = [], uv = [], col = [], idx = [];
  const NU = segU, NV = segV, P = new Float32Array((NU + 1) * (NV + 1) * 3);
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const f = j / NV, y = y0 + (y1 - y0) * f, a = i / NU * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    // big billows (stacked thunderstorm towers) and a lip that rolls outward at the top
    const b = (n3(ca * 2.2 + 3, y * 0.012, sa * 2.2) - 0.5) * 2 + (n3(ca * 6 + 9, y * 0.035, sa * 6) - 0.5) * 0.8;
    const lip = Math.pow(Math.max(0, f - 0.78) / 0.22, 2) * 60;
    const r = rOf(y) + b * lump + lip - (f < 0.04 ? 0 : 0);
    const yy = y + (f > 0.9 ? -Math.pow((f - 0.9) / 0.1, 2) * 18 : 0) + b * lump * 0.35 * f;
    const o = (j * (NU + 1) + i) * 3; P[o] = ca * r; P[o + 1] = yy; P[o + 2] = sa * r;
    uv.push(i / NU * uRep, y / 120);
    const ao = (0.55 + 0.45 * Math.min(1, (y - y0) / 90)) * (0.78 + 0.22 * Math.max(-1, Math.min(1, b)));
    col.push(ao, ao, ao);
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b2 = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b2, b2, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // computeVertexNormals leaves a seam at u = 0 / 1: average the two columns
  const nn = g.attributes.normal; for (let j = 0; j <= NV; j++) { const a = j * (NU + 1), b2 = a + NU;
    const x = nn.getX(a) + nn.getX(b2), y = nn.getY(a) + nn.getY(b2), z = nn.getZ(a) + nn.getZ(b2), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b2, x / l, y / l, z / l); }
  // normals must face the axis (the rider looks at the inside)
  { const p = g.attributes.position; let s = 0; for (let i = 0; i < p.count; i += 97) s += nn.getX(i) * p.getX(i) + nn.getZ(i) * p.getZ(i); if (s > 0) { for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); const ia = g.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } } }
  const m = new THREE.ShaderMaterial({ fog: true, side: THREE.FrontSide, vertexColors: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSunDir: U.uSunDir, uLit: U.uCLit, uShade: U.uCShade, uBase: U.uCBase, uDark: U.uCDark,
      uWallT: { value: tex.wall }, uNear: { value: near }, uHaze: U.uHaze },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vC; varying vec3 vT;
#include <common>
#include <fog_pars_vertex>
void main(){ vUv = uv; vC = color; vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vT = normalize(cross(vec3(0.0, 1.0, 0.0), vN) + vec3(1e-5, 0.0, 0.0));
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uSunDir, uLit, uShade, uBase; uniform float uDark, uNear, uHaze; uniform sampler2D uWallT;
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vC; varying vec3 vT;
#include <common>
#include <fog_pars_fragment>
void main(){
  float dist = length(cameraPosition - vW);
  vec4 t1 = texture2D(uWallT, vUv * vec2(1.0, 1.0)), t2 = texture2D(uWallT, vUv * vec2(3.1, 2.7) + vec2(0.37, 0.11));
  float h = t1.b * 0.6 + t2.b * 0.4;
  // near the rider the wall breaks up into ragged lumps (by its own height texture) instead of a hard round hole
  // inside the white haze between sets the opening grows (smoothly, with the haze), so the wall is never close enough
  // to be seen when the set is swapped in or out
  float n0 = uNear + 55.0 * uHaze;
  float a = smoothstep(n0, n0 + uNear * 1.2 + 15.0 * uHaze, dist); if (a < 0.08 + 0.84 * (1.0 - h)) discard;
  vec2 bn = (t1.rg * 2.0 - 1.0) * 0.75 + (t2.rg * 2.0 - 1.0) * 0.5;
  vec3 B = vec3(0.0, 1.0, 0.0);
  vec3 N = normalize(vN + vT * bn.x * 0.9 + B * bn.y * 0.9);
  float ndl = dot(N, uSunDir);
  float lit = clamp(ndl * 0.6 + 0.42, 0.0, 1.0);
  float occ = vC.r * (0.72 + 0.28 * h);
  vec3 c = mix(uShade, uLit, lit * occ) * mix(uBase, vec3(1.0), smoothstep(0.0, 0.55, vC.r - 0.45));
  vec3 V = normalize(cameraPosition - vW);
  float rim = pow(1.0 - abs(dot(N, V)), 3.0) * max(dot(-V, uSunDir), 0.0);
  c += uLit * rim * 0.35;
  c *= 1.0 - uDark * 0.6;
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = name; mesh.renderOrder = -2;
  return { mesh, mat: m, tris: idx.length / 3 };
}

/* Wall bump texture: billowy height (cauliflower lumps) with its normal, 512 px, tiles in both directions. */
export function wallTex(fbmField, toTex) {
  const S = 512, a = fbmField(S, 6, 4, 5, 151, 0.55), b = fbmField(S, 20, 14, 3, 157), H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) { const bil = 1 - Math.abs(a[i] - 0.5) * 2; H[i] = Math.pow(bil, 0.7) * 0.75 + b[i] * 0.25; }
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x;
    const l = H[y * S + (x - 1 + S) % S], r = H[y * S + (x + 1) % S], u = H[((y - 1 + S) % S) * S + x], dn = H[((y + 1) % S) * S + x];
    let nx = (l - r) * 6, ny = (u - dn) * 6, nz = 1; const il = 1 / Math.hypot(nx, ny, nz);
    d[i * 4] = (nx * il * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny * il * 0.5 + 0.5) * 255; d[i * 4 + 2] = H[i] * 255; d[i * 4 + 3] = 255; }
  return toTex(d, S, false, 8);
}

/* Rain curtains: soft grey veils hanging under a cloud, made of falling streaks (slow drift, low contrast, never a
   regular stripe). pts = [[x, z], ...] along the curtain; top/bottom heights; width of the ribbon is along pts. */
export function rainCurtain(U, tex, pts, top, bot, opts = {}) {
  const pos = [], uv = [], idx = []; let s = 0;
  for (let i = 0; i < pts.length; i++) { if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const t = (pts[i][2] ?? top); pos.push(pts[i][0], bot, pts[i][1], pts[i][0], t, pts[i][1]); uv.push(s, 0, s, 1); }
  const n = pts.length; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((v, i) => i % 2 ? v : v / s), 2)); g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, fog: true, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uN: { value: tex.noise }, uLit: U.uCLit, uShade: U.uCShade, uA: { value: opts.alpha ?? 0.42 },
      uLen: { value: s }, uH: { value: top - bot }, uNear: { value: opts.near ?? 18 } },
    vertexShader: `varying vec2 vUv; varying float vD;
#include <common>
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vD = length(cameraPosition - w.xyz); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime, uA, uLen, uH, uNear; uniform sampler2D uN; uniform vec3 uLit, uShade; varying vec2 vUv; varying float vD;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec2 q = vec2(vUv.x * uLen / 34.0, vUv.y * uH / 260.0 + uTime * 0.016);
  float st = texture2D(uN, q).a * 0.6 + texture2D(uN, q * vec2(2.3, 1.7) + vec2(0.31, uTime * 0.011)).a * 0.4;
  float veil = texture2D(uN, vec2(vUv.x * uLen / 160.0, 0.37 + uTime * 0.002)).r;
  float a = uA * (0.55 + 0.45 * st) * smoothstep(0.25, 0.7, veil) * smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
  a *= smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x)) * smoothstep(uNear, uNear * 2.5, vD);
  if (a < 0.003) discard;
  vec3 c = mix(uShade, uLit, 0.28) * 0.9;
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = opts.name || 'rain-curtain'; return { mesh, mat: m };
}
export { rng };

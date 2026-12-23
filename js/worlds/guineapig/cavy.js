// Guinea pigs, built in code: Fluffles (smooth short coat, glossy black, white blaze and muzzle) and his wild cousins
// (Cavia aperea, short brown agouti coats). One deformed sphere for body + head, closed petal ears and little pink feet,
// all in one mesh; eyes and whiskers are two more draws. Everything moves in the vertex shader (breathing, nose twitch,
// chewing, ear flicks, head down to graze, little stepping feet, squash and stretch), driven by a few uniforms per animal,
// so a pose change never allocates and never rebuilds geometry. Units: world metres (1 m = 4 cm real). Nose points to +z.
import * as THREE from 'three';
import { ss, lerp } from './tex.js';

const LH = 2.75;   // half body length (nose to rump about 5.7 m = 23 cm real)
// smooth interpolation through knots
function knots(T, V) { return t => { if (t <= T[0]) return V[0]; for (let i = 1; i < T.length; i++) if (t <= T[i]) { const k = (t - T[i - 1]) / (T[i] - T[i - 1]), s = k * k * (3 - 2 * k); return V[i - 1] + (V[i] - V[i - 1]) * s; } return V[V.length - 1]; }; }
const KT = [-1, -0.55, -0.1, 0.3, 0.55, 0.8, 1];
const W = knots(KT, [1.32, 1.45, 1.45, 1.2, 1.2, 1.02, 0.86]);
const H = knots(KT, [1.12, 1.36, 1.4, 1.18, 1.1, 0.95, 0.8]);
const YC = knots(KT, [1.3, 1.48, 1.5, 1.45, 1.47, 1.33, 1.2]);
const YB = knots([-1, 0, 0.4, 0.8, 1], [0.24, 0.1, 0.22, 0.56, 0.85]);   // flat belly line
const gs = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
// the body surface: t along the body (-1 rump .. 1 nose), (side, up) a direction around the body axis (unit circle)
export function shapeAt(t, side, up, out = [0, 0, 0]) {
  const rho = Math.sqrt(Math.max(1e-6, 1 - t * t)), sx = side * rho, sy = up * rho;
  const sp = v => Math.sign(v) * Math.pow(Math.abs(v), 0.85) * Math.pow(rho, 0.15);   // fuller, loaf-like cross-section
  let X = sp(sx) * W(t), Y = YC(t) + sp(sy) * H(t);
  X *= (1 + 0.1 * gs(t, 0.62, 0.12) * ss(0.1, -0.5, up)) * (1 - 0.06 * gs(t, 0.33, 0.1));   // cheeks, a hint of a neck
  Y += -0.18 * Math.max(0, up) * gs(t, 0.33, 0.1) + 0.1 * Math.max(0, up) * gs(t, 0.6, 0.12);
  const yb = YB(t); if (Y < yb) Y = yb - (yb - Y) * 0.15;
  let Z = t * LH; if (t > 0.82) Z = LH * (0.82 + (t - 0.82) * 0.55); if (t < -0.85) Z = LH * (-0.85 + (t + 0.85) * 0.75);
  const fr = ss(0.9, 1, t); Z += fr * (0.09 * gs(up, 0.15, 0.25) * gs(side, 0, 0.35) - 0.06 * gs(up, -0.38, 0.12) * gs(side, 0, 0.22));
  out[0] = X; out[1] = Y; out[2] = Z; return out;
}

// coat painters: (t along body -1 rump .. 1 nose, side -1..1, up -1..1, X world) -> rgb (linear)
const BLACK = [0.026, 0.025, 0.029], WHITE = [0.82, 0.81, 0.78], NOSE = [0.32, 0.22, 0.22];
function fluffCoat(t, side, up, X, out) {
  let c = BLACK.slice();
  // the blaze: a white stripe from the nose up the forehead between the eyes, to between the ears
  const bw = knots([0.34, 0.46, 0.62, 0.75, 0.9, 1], [0.0, 0.19, 0.15, 0.15, 0.2, 0.28])(t);
  const blaze = (1 - ss(bw * 0.75, bw * 1.15, Math.abs(X))) * ss(0.05, 0.3, up) * ss(0.36, 0.42, t);
  // white muzzle and chin
  const muzzle = Math.max(ss(0.83, 0.9, t) * ss(-0.2, 0.25, -up + 0.15), ss(0.72, 0.82, t) * ss(0.3, 0.55, -up));
  const w = Math.max(blaze, muzzle);
  for (let k = 0; k < 3; k++) c[k] = lerp(c[k], WHITE[k], w);
  // nose leather and the little mouth line
  const nose = ss(0.955, 0.985, t) * (1 - ss(0.25, 0.5, Math.abs(up - 0.05))) * (1 - ss(0.35, 0.6, Math.abs(side)));
  for (let k = 0; k < 3; k++) c[k] = lerp(c[k], NOSE[k], nose);
  const mouth = ss(0.9, 0.95, t) * (1 - ss(0.05, 0.12, Math.abs(up + 0.42))) * (1 - ss(0.2, 0.35, Math.abs(side)));
  for (let k = 0; k < 3; k++) c[k] = lerp(c[k], 0.03, mouth * 0.8);
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
}
function wildCoat(t, side, up, X, out) {
  // agouti: darkest along the spine, warmer brown on the flanks, paler belly (camouflage in dry grass)
  const back = ss(0.2, 0.95, up), belly = ss(-0.15, -0.75, up);
  let r = lerp(0.2, 0.11, back), g = lerp(0.135, 0.075, back), b = lerp(0.075, 0.042, back);
  r = lerp(r, 0.34, belly); g = lerp(g, 0.27, belly); b = lerp(b, 0.19, belly);
  const face = ss(0.8, 0.95, t) * ss(-0.1, -0.5, up); r = lerp(r, 0.3, face * 0.6); g = lerp(g, 0.24, face * 0.6); b = lerp(b, 0.17, face * 0.6);
  const nose = ss(0.955, 0.985, t) * (1 - ss(0.25, 0.5, Math.abs(up - 0.05))) * (1 - ss(0.35, 0.6, Math.abs(side)));
  r = lerp(r, 0.09, nose); g = lerp(g, 0.06, nose); b = lerp(b, 0.05, nose);
  out[0] = r; out[1] = g; out[2] = b;
}

function bodyGeometry(wild, seg) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.66)); g.rotateX(Math.PI / 2);   // poles on z: +1 nose, -1 rump
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), reg = new Float32Array(n * 4), foot = new Float32Array(n), o = [0, 0, 0];
  const q = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const sx = p.getX(i), sy = p.getY(i), t = p.getZ(i), rho = Math.sqrt(Math.max(1e-6, 1 - t * t)), side = sx / rho, up = sy / rho;
    shapeAt(t, side, up, q); const X = q[0]; p.setXYZ(i, q[0], q[1], q[2]);
    (wild ? wildCoat : fluffCoat)(t, side, up, X, o); col[i * 3] = o[0]; col[i * 3 + 1] = o[1]; col[i * 3 + 2] = o[2];
    reg[i * 4] = ss(0.2, 0.42, t); reg[i * 4 + 1] = ss(0.86, 0.98, t); reg[i * 4 + 2] = ss(0.66, 0.8, t) * ss(-0.15, -0.5, up); reg[i * 4 + 3] = 0;
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aReg', new THREE.BufferAttribute(reg, 4)); g.setAttribute('aFoot', new THREE.BufferAttribute(foot, 1));
  return g;
}
// one closed petal ear: flattened ellipsoid, drooping outward and back from the top of the head
function earGeometry(sd, wild) {
  const g = new THREE.SphereGeometry(1, 18, 12); g.scale(0.5, 0.06, 0.5);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + (x * x + z * z) * 0.18); }
  g.translate(0.45, 0, 0);   // hinge at the inner edge
  g.rotateZ(-0.85); g.rotateY(-0.45); if (sd < 0) g.scale(-1, 1, 1);
  const b = shapeAt(0.42, 0.5 * sd, 0.87); g.translate(b[0] - sd * 0.12, b[1] + 0.02, b[2]);
  g.computeVertexNormals();
  const n = p.count, col = new Float32Array(n * 3), reg = new Float32Array(n * 4), foot = new Float32Array(n).fill(-1), N = g.attributes.normal;
  for (let i = 0; i < n; i++) { const inner = ss(0.1, 0.7, N.getY(i)) * 0.6; const base = wild ? [0.06, 0.042, 0.032] : [0.03, 0.028, 0.03]; const pink = [0.3, 0.2, 0.19];
    for (let k = 0; k < 3; k++) col[i * 3 + k] = lerp(base[k], pink[k] * (wild ? 0.45 : 0.25), inner);
    const dx = Math.abs(p.getX(i) - b[0]); reg[i * 4] = 1; reg[i * 4 + 3] = sd * ss(0.1, 0.8, dx); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aReg', new THREE.BufferAttribute(reg, 4)); g.setAttribute('aFoot', new THREE.BufferAttribute(foot, 1));
  return g;
}
function footGeometry(k, wild) {
  const front = k < 2, sd = k % 2 ? -1 : 1, g = new THREE.SphereGeometry(1, 14, 9);
  g.scale(front ? 0.15 : 0.12, front ? 0.08 : 0.06, front ? 0.22 : 0.26); g.translate(sd * (front ? 0.45 : 0.55), front ? 0.08 : 0.06, front ? 1.28 : -0.55);
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), reg = new Float32Array(n * 4), foot = new Float32Array(n).fill(k + 1);
  const c = wild ? [0.1, 0.075, 0.06] : [0.42, 0.31, 0.3];
  for (let i = 0; i < n; i++) { const toe = ss(0.05, 0.2, p.getZ(i) - (front ? 1.28 : -0.55)); for (let q = 0; q < 3; q++) col[i * 3 + q] = c[q] * (1 + toe * 0.25); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aReg', new THREE.BufferAttribute(reg, 4)); g.setAttribute('aFoot', new THREE.BufferAttribute(foot, 1));
  return g;
}
function mergeAll(list) {
  const names = ['position', 'normal', 'uv', 'color', 'aReg', 'aFoot'], geos = list.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0; geos.forEach(g => { n += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  for (const nm of names) { const sz = geos[0].attributes[nm].itemSize, arr = new Float32Array(n * sz); let o = 0; geos.forEach(g => { arr.set(g.attributes[nm].array, o); o += g.attributes[nm].array.length; }); out.setAttribute(nm, new THREE.BufferAttribute(arr, sz)); }
  return out;
}
function eyeGeometry() {
  const list = [-1, 1].map(sd => { const e = shapeAt(0.6, 0.8 * sd, 0.6), g = new THREE.SphereGeometry(0.2, 20, 14); g.scale(0.7, 1, 1); g.translate(e[0] - sd * 0.09, e[1] - 0.02, e[2]); return g; });
  const g = mergeAll(list.map(q => { const n = q.attributes.position.count; q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); const r = new Float32Array(n * 4); for (let i = 0; i < n; i++) r[i * 4] = 1; q.setAttribute('aReg', new THREE.BufferAttribute(r, 4)); q.setAttribute('aFoot', new THREE.BufferAttribute(new Float32Array(n), 1)); return q; }));
  return g;
}
function whiskerGeometry(R) {
  const pos = [], reg = [], foot = [];
  for (const sd of [-1, 1]) for (let k = 0; k < 9; k++) { const a = -0.5 + k * 0.12 + (R() - 0.5) * 0.06, y0 = shapeAt(0.93, 0.62, -0.15)[1] + (k % 3) * 0.06 - 0.06, len = 0.9 + R() * 0.6;
    const wb = shapeAt(0.93, 0.62 * sd, -0.15), x0 = wb[0], z0 = wb[2]; pos.push(x0, y0, z0, x0 + sd * Math.cos(a) * len, y0 + Math.sin(a) * len * 0.5 - 0.08, z0 + 0.25 - Math.abs(Math.sin(a)) * 0.3 - len * 0.15);
    reg.push(1, 0.6, 0, 0, 1, 0.6, 0, 0); foot.push(0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aReg', new THREE.Float32BufferAttribute(reg, 4)); g.setAttribute('aFoot', new THREE.Float32BufferAttribute(foot, 1));
  return g;
}

// vertex shader pose: uPose = (breath phase, squash, head dip, walk phase), uPose2 = (walk amp, nose, chew, ear)
const FUR_PARS = `varying vec3 vObjP; float gpH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gpN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gpH(i), gpH(i + vec3(1,0,0)), f.x), mix(gpH(i + vec3(0,1,0)), gpH(i + vec3(1,1,0)), f.x), f.y), mix(mix(gpH(i + vec3(0,0,1)), gpH(i + vec3(1,0,1)), f.x), mix(gpH(i + vec3(0,1,1)), gpH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const POSE_PARS = `attribute vec4 aReg; attribute float aFoot; uniform vec4 uPose; uniform vec4 uPose2; uniform vec3 uShell;
mat3 gpHead(){ float a = uPose.z * aReg.x; float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }`;
const POSE_NORMAL = `{ objectNormal = gpHead() * objectNormal; }`;
const POSE_VERT = `{
  float fm = (abs(aFoot) < 0.5 ? 1.0 : 0.0) * (1.0 - 0.8 * aReg.y);
  vec3 p = transformed;
#ifdef GP_FUR
  p += objectNormal * (uShell.z * fm); p.z -= uShell.z * fm * 0.95;   // coat layers: out along the normal, swept back toward the rump
#endif
  float br = sin(uPose.x) * 0.018 * (1.0 - aReg.x);
  p.x *= 1.0 + br; p.y = 1.4 + (p.y - 1.4) * (1.0 + br);
  float fo = (aFoot < 0.5) ? 0.0 : ((abs(aFoot - 1.0) < 0.1 || abs(aFoot - 4.0) < 0.1) ? 0.0 : 3.14159);
  float isF = step(0.5, aFoot);
  p.z += uPose2.x * 0.24 * sin(uPose.w + fo) * isF;
  p.y += uPose2.x * 0.14 * max(0.0, cos(uPose.w + fo)) * isF;
  p.y += uPose2.x * 0.05 * abs(sin(uPose.w)) * (1.0 - isF);
  p.y += aReg.y * uPose2.y * 0.04; p.z += aReg.y * uPose2.y * 0.025;
  p.y -= aReg.z * uPose2.z * 0.06;
  p.y += abs(aReg.w) * uPose2.w * 0.16; p.x += aReg.w * uPose2.w * 0.06;
  vec3 piv = vec3(0.0, 1.55, 0.85); p = piv + gpHead() * (p - piv);
  float sq = uPose.y; p.y *= (1.0 - sq); p.xz *= (1.0 + sq * 0.5);
  transformed = p; }`;
export function poseMaterial(mat, key, U = null, shell = null) {
  U = U || { uPose: { value: new THREE.Vector4() }, uPose2: { value: new THREE.Vector4() } };
  mat.userData.U = U; const uShell = { value: shell || new THREE.Vector3(1, 0, 0) }; mat.userData.shellU = uShell;
  const tick = key === 'w' ? 0.55 : 0.16;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uPose = mat.userData.U.uPose; sh.uniforms.uPose2 = mat.userData.U.uPose2; sh.uniforms.uShell = uShell;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjP;\n' + POSE_PARS)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + POSE_NORMAL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjP = position;\n' + POSE_VERT).replace('#include <common>', '#define GP_FUR\n#include <common>');
    // fine hairs lying along the body (stretched noise along z), plus agouti ticking on the wild coat
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uShell;\n' + FUR_PARS)
      // hairs scatter the light: break the smooth highlight into fine streaks along the lie of the coat (base layer only)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uShell.y < 0.5) { vec3 fq = vec3(vObjP.x * 46.0, vObjP.y * 46.0, vObjP.z * 6.0);
          normal = normalize(normal + vec3(gpN(fq) - 0.5, gpN(fq + 19.7) - 0.5, gpN(fq + 41.3) - 0.5) * 0.55); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float h1 = gpN(vec3(vObjP.x * 34.0, vObjP.y * 34.0, vObjP.z * 4.0)), h2 = gpN(vec3(vObjP.x * 90.0, vObjP.y * 90.0, vObjP.z * 9.0));
          diffuseColor.rgb *= 1.0 - ${tick.toFixed(2)} * 0.5 + ${tick.toFixed(2)} * (h1 * 0.6 + h2 * 0.4);
          diffuseColor.rgb *= mix(0.6, 1.0, uShell.x);   // roots sit in shade, tips catch the light
          if (uShell.y > 0.5) { float hd = gpN(vec3(vObjP.x * 64.0, vObjP.y * 64.0, vObjP.z * 12.0)); if (hd < 0.3 + 0.52 * uShell.x) discard; } }`);
  };
  mat.customProgramCacheKey = () => 'gp-pose2-' + key;
  return U;
}

export function cavyKit({ envMap, fur, R, seg = 72 }) {
  const geoF = mergeAll([bodyGeometry(false, seg), earGeometry(1, false), earGeometry(-1, false), ...[0, 1, 2, 3].map(k => footGeometry(k, false))]);
  const geoW = mergeAll([bodyGeometry(true, Math.round(seg * 0.8)), earGeometry(1, true), earGeometry(-1, true), ...[0, 1, 2, 3].map(k => footGeometry(k, true))]);
  const eyeGeo = eyeGeometry(), whiskGeo = whiskerGeometry(R);
  const furF = { vertexColors: true, roughness: 0.6, metalness: 0, sheen: 1, sheenColor: new THREE.Color(0.3, 0.31, 0.37), sheenRoughness: 0.5, envMap, envMapIntensity: 0.4, specularIntensity: 0.4 };
  const furW = { vertexColors: true, roughness: 0.74, metalness: 0, sheen: 0.8, sheenColor: new THREE.Color(0.55, 0.45, 0.3), sheenRoughness: 0.6, envMap, envMapIntensity: 0.6, specularIntensity: 0.3 };
  const eyeP = { color: 0x010101, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMap, envMapIntensity: 0.7 };
  const SHELLS = 5, shadowGeo = new THREE.PlaneGeometry(1, 1);
  const shadowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; void main(){ float d = length(vU) * 2.0; float a = smoothstep(1.0, 0.25, d); gl_FragColor = vec4(0.03, 0.025, 0.03, a * a * 0.5); }' });
  function make(wild, opts = {}) {
    const bodyMat = new THREE.MeshPhysicalMaterial(wild ? furW : furF), U = poseMaterial(bodyMat, wild ? 'w' : 'f');
    const eyeMat = new THREE.MeshPhysicalMaterial(eyeP); eyeMat.userData.U = U; poseShare(eyeMat, U, 'e');
    const whMat = new THREE.LineBasicMaterial({ color: wild ? 0x1c1712 : 0x141414, transparent: true, opacity: 0.6 }); poseShare(whMat, U, 'l');
    const g = new THREE.Group(), body = new THREE.Mesh(wild ? geoW : geoF, bodyMat), eyes = new THREE.Mesh(eyeGeo, eyeMat), wh = new THREE.LineSegments(whiskGeo, whMat);
    // the pose moves vertices outside the static bounds a little: use generous spheres so culling never clips a hop
    for (const m of [body, eyes, wh]) { m.frustumCulled = true; }
    // soft contact shadow so the animal sits on the floor instead of floating over it
    const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.035, 0.1); sh.scale.set(3.5, 6.6, 1); sh.renderOrder = -1; const extra = [sh];
    // hero coat: a few see-through layers of fine hairs over the body give a soft, furry edge (Fluffles only; costs 5 draws)
    if (opts.hero) { bodyMat.userData.shellU.value.set(0, 0, 0);
      for (let i = 1; i <= SHELLS; i++) { const k = i / SHELLS, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMap, envMapIntensity: 0.25 });
        poseMaterial(m, wild ? 'ws' : 'fs', U, new THREE.Vector3(k, 1, k * (wild ? 0.06 : 0.062)));
        const sm = new THREE.Mesh(wild ? geoW : geoF, m); sm.frustumCulled = true; extra.push(sm); } }
    g.userData.shadow = sh;
    body.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 4.6); eyeGeo.boundingSphere = body.geometry.boundingSphere; whiskGeo.boundingSphere = body.geometry.boundingSphere;
    g.add(body, eyes, wh); for (const m of extra) g.add(m);
    return new Cavy(g, U, opts);
  }
  return { make, geoF, geoW };
}
function poseShare(mat, U, key) {
  mat.userData.U = U;
  mat.onBeforeCompile = sh => { sh.uniforms.uPose = U.uPose; sh.uniforms.uPose2 = U.uPose2; sh.uniforms.uShell = { value: new THREE.Vector3(1, 0, 0) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + POSE_PARS).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + POSE_NORMAL).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + POSE_VERT); };
  mat.customProgramCacheKey = () => 'gp-pose2-' + key;
}

// One animal: owns its pose and little habits (sniffing, ear flicks, chewing, a popcorn now and then).
// Movement (position / heading) is set by whoever drives it. update() never allocates.
export class Cavy {
  constructor(group, U, { scale = 1, seed = 1 } = {}) {
    this.obj = group; this.U = U; this.scale = scale; group.scale.setScalar(scale);
    this.seed = seed; this.t = seed * 3.7; this.breath = seed; this.walkPh = 0; this.walkAmp = 0; this.wantWalk = 0;
    this.dip = 0; this.wantDip = 0; this.chew = 0; this.chewOn = 0; this.sniff = 0; this.sniffT = 1 + (seed % 3); this.ear = 0; this.earT = 2 + (seed % 5); this.earV = 0;
    this.pop = -1; this.popH = 1.5; this.yaw = 0; this.lift = 0; this.frozen = 0; this.wheek = 0; this.headUp = 0;
    this.base = new THREE.Vector3();
  }
  popcorn(h = 1.6) { if (this.pop < 0) { this.pop = 0; this.popH = h; } }
  // speed: metres per second over the ground (drives the legs)
  update(dt, speed = 0) {
    this.t += dt; const fz = this.frozen;
    const live = 1 - fz;
    this.breath += dt * lerp(5.5, 9, Math.min(1, Math.abs(speed) / 3)) * (fz ? 0.55 : 1);
    // legs: about 3 strides a second at most, so they never blur into flicker
    this.walkAmp += ((speed > 0.15 ? Math.min(1, speed / 1.2) : 0) * live - this.walkAmp) * Math.min(1, dt * 4);
    this.walkPh += dt * Math.min(19, 4 + Math.abs(speed) * 6) * (this.walkAmp > 0.01 ? 1 : 0);
    // sniff bursts
    this.sniffT -= dt; if (this.sniffT < 0) { this.sniffOn = !this.sniffOn; this.sniffT = this.sniffOn ? 0.8 + ((this.t * 7.13) % 1.5) : 1.2 + ((this.t * 3.31) % 3); }
    this.sniff += ((this.sniffOn ? 1 : 0) * live - this.sniff) * Math.min(1, dt * 6);
    // ear flicks
    this.earT -= dt; if (this.earT < 0 && !fz) { this.earV = 1; this.earT = 2.5 + ((this.t * 5.7) % 4); }
    this.earV = Math.max(0, this.earV - dt * 3.2); this.ear = Math.sin(this.earV * Math.PI) * 0.9;
    // grazing / chewing
    if (!fz) this.dip += (this.wantDip - this.dip) * Math.min(1, dt * 1.6);
    this.chew += ((this.chewOn ? 1 : 0) * live - this.chew) * Math.min(1, dt * 5);
    // popcorn: a quick hop straight up with a little twist, squash on take-off and landing
    let sq = 0, hop = 0, tw = 0;
    if (this.pop >= 0) { this.pop += dt; const T = 0.62, k = this.pop / T;
      if (k < 0.12) sq = 0.12 * Math.sin(k / 0.12 * Math.PI);
      else if (k < 0.88) { const q = (k - 0.12) / 0.76; hop = this.popH * Math.sin(q * Math.PI); tw = Math.sin(q * Math.PI * 2) * 0.35; sq = -0.06 * Math.sin(q * Math.PI); }
      else if (k < 1.1) sq = 0.1 * Math.sin((k - 0.88) / 0.22 * Math.PI);
      else this.pop = -1; }
    const U = this.U.uPose.value, U2 = this.U.uPose2.value;
    U.x = this.breath; U.y = sq; U.z = this.dip - this.headUp * 0.18; U.w = this.walkPh;
    U2.x = this.walkAmp; U2.y = this.sniff * Math.sin(this.t * 15) ; U2.z = this.chew * (0.5 + 0.5 * Math.sin(this.t * 8.5)); U2.w = this.ear;
    const o = this.obj; o.position.set(this.base.x, this.base.y + (hop + this.lift) * this.scale, this.base.z); o.rotation.set(0, this.yaw + tw, 0);
    const sd = o.userData.shadow; if (sd) sd.position.y = 0.035 - (hop + this.lift);
  }
}

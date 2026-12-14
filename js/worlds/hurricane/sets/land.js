// Set 7: landfall. The storm has moved ashore and is falling apart over land, cut off from the warm ocean water that
// fed it. The sky is clearing to a golden afternoon; the last broken storm clouds drift away inland trailing thin rain.
// Below: a beach with surf, dunes, a small coastal town with palm trees, and a weather radar on its tower.
import * as THREE from 'three';
import { cumulus, bakeShade, rainCurtain } from '../clouds.js';
import { birds, buoy } from '../fx.js';
import { noise3, merge, tint, aoY, groundSet, sst } from '../tex.js';

// the coastline runs diagonally across the view: sea ahead-left, land ahead-right. s(x, z) = metres inland.
const NX = 0.57, NZ = 0.82, X0 = -20;                       // inland direction (unit) and a point on the shore
const wig = t => 30 * Math.sin(t * 0.004 + 1) + 10 * Math.sin(t * 0.013 + 2);
const along = (x, z) => (x - X0) * NZ - z * NX;
const inland = (x, z) => (x - X0) * NX + z * NZ + wig(along(x, z));
const TC = [450, 300], TW = 3200;                           // terrain centre and size

function makeHeight(n3) {
  return (x, z) => {
    const s = inland(x, z); let h;
    if (s < 0) h = Math.max(-7, s * 0.07);
    else { h = Math.min(s * 0.05, 1.3);
      h += 2.6 * sst(28, 55, s) * (1 - sst(80, 130, s)) * (0.5 + n3(x * 0.03, 0, z * 0.03));       // dunes
      h += 9 * sst(60, 320, s) * n3(x * 0.004, 3, z * 0.004) + 3 * sst(60, 200, s) * n3(x * 0.017, 7, z * 0.017); }
    const e = Math.max(Math.abs(x - TC[0]), Math.abs(z - TC[1])) / (TW / 2);       // the far edge of the land dips under the sea
    return h + (-7 - h) * sst(0.86, 1.0, e);
  };
}

function terrain(K, H, n3) {
  const W = TW, N = 180, g = new THREE.PlaneGeometry(W, W, N, N); g.rotateX(-Math.PI / 2); g.translate(TC[0], 0, TC[1]);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), uv = g.attributes.uv;
  const C = { wet: [0.5, 0.44, 0.35], sand: [0.86, 0.77, 0.6], dune: [0.66, 0.64, 0.42], grass: [0.34, 0.48, 0.25], wood: [0.2, 0.32, 0.17], field: [0.52, 0.56, 0.3] };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = H(x, z), s = inland(x, z); p.setY(i, y);
    let k = mix(C.wet, C.sand, sst(-2, 10, s)); k = mix(k, C.dune, sst(40, 75, s)); k = mix(k, C.grass, sst(80, 140, s));
    const f = n3(x * 0.006, 11, z * 0.006); k = mix(k, C.wood, sst(0.58, 0.68, f) * sst(120, 200, s)); k = mix(k, C.field, sst(0.62, 0.7, n3(x * 0.009, 17, z * 0.009)) * sst(200, 260, s) * 0.8);
    const v = 0.9 + 0.2 * n3(x * 0.05, 21, z * 0.05); c.setRGB(k[0] * v, k[1] * v, k[2] * v); col.set([c.r, c.g, c.b], i * 3);
    uv.setXY(i, x / 9, z / 9);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const gs = groundSet(); for (const t of [gs.map, gs.normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: gs.map, normalMap: gs.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.92, metalness: 0, envMap: K.env, envMapIntensity: 0.5 });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'land'; return mesh;
}

// a soft line of surf along the beach (foam texture drifting in and out very slowly)
function surf(K) {
  const pos = [], uv = [], idx = []; const n = 220;
  for (let i = 0; i <= n; i++) { const t = -1300 + i / n * 2600, w = wig(t), bx = X0 + t * NZ - NX * w, bz = -t * NX - NZ * w;
    pos.push(bx - NX * 26, 0.12, bz - NZ * 26, bx + NX * 3, 0.12, bz + NZ * 3); uv.push(0, t / 30, 1, t / 30); }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: K.U.uTime, uF: { value: K.tex.foam }, uLit: K.U.uSunC },
    vertexShader: `varying vec2 vUv;
#include <common>
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime; uniform sampler2D uF; uniform vec3 uLit; varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main(){
  float wash = 0.5 + 0.5 * sin(uTime * 0.25 + vUv.y * 0.7);                // the wash creeps up the sand and back, slowly
  float edge = smoothstep(0.55 + wash * 0.3, 0.4 + wash * 0.3, vUv.x) * smoothstep(0.0, 0.25, vUv.x);
  float f = texture2D(uF, vec2(vUv.x * 0.8 + uTime * 0.004, vUv.y)).r;
  float a = edge * (0.25 + 0.6 * f); if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(0.92, 0.95, 0.96) * (0.6 + 0.25 * uLit / max(1.0, max(uLit.r, max(uLit.g, uLit.b)))), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'surf'; mesh.renderOrder = -1; return mesh;
}

function houses(K, H, R, n3) {
  const walls = new THREE.BoxGeometry(1, 1, 1); walls.translate(0, 0.5, 0);
  const roof = new THREE.ConeGeometry(0.78, 0.55, 4, 1); roof.rotateY(Math.PI / 4); roof.translate(0, 1.27, 0);
  const env = K.env, mw = new THREE.MeshStandardMaterial({ roughness: 0.8, envMap: env, envMapIntensity: 0.6 }), mr = new THREE.MeshStandardMaterial({ roughness: 0.7, envMap: env, envMapIntensity: 0.6 });
  const spots = [];
  for (let tries = 0; tries < 900 && spots.length < 64; tries++) {
    const t = -200 + R() * 800, d = 70 + Math.pow(R(), 1.6) * 380, w = wig(t), x = X0 + t * NZ + NX * (d - w), z = -t * NX + NZ * (d - w);
    if (n3(x * 0.006, 11, z * 0.006) > 0.58) continue;
    if (spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 22)) continue;
    spots.push([x, z]);
  }
  const n = spots.length, W = new THREE.InstancedMesh(walls, mw, n), Rf = new THREE.InstancedMesh(roof, mr, n);
  const wallC = [0xf4efe4, 0xf3e3b5, 0xcfe3ef, 0xf2c7b4, 0xe8efe6, 0xf6f0d8], roofC = [0xb5654a, 0x7d8590, 0x5b6570, 0xa8503a, 0x8a7a68];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
  spots.forEach(([x, z], i) => {
    const w = 9 + R() * 5, d = 8 + R() * 4, h = 5 + R() * 3.5; p.set(x, H(x, z) - 0.4, z); e.set(0, (R() < 0.5 ? 0 : Math.PI / 2) + (R() - 0.5) * 0.2, 0); q.setFromEuler(e);
    s.set(w, h, d); m.compose(p, q, s); W.setMatrixAt(i, m); W.setColorAt(i, c.set(wallC[Math.floor(R() * wallC.length)]));
    Rf.setMatrixAt(i, m); Rf.setColorAt(i, c.set(roofC[Math.floor(R() * roofC.length)]));
  });
  W.name = 'houses'; Rf.name = 'roofs'; return [W, Rf];
}

function palms(K, H, R) {
  const parts = [];
  const tr = new THREE.CylinderGeometry(0.16, 0.26, 7, 7, 6); tr.translate(0, 3.5, 0);
  const p = tr.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 7; p.setX(i, p.getX(i) + y * y * 1.1); }
  tr.computeVertexNormals(); parts.push(aoY(tint(tr, 0x8a7458), 0, 3, 0.3));
  for (let k = 0; k < 8; k++) { const f = new THREE.PlaneGeometry(0.7, 3.4, 1, 5); f.translate(0, 1.7, 0); const fp = f.attributes.position;
    for (let i = 0; i < fp.count; i++) { const y = fp.getY(i) / 3.4; fp.setZ(i, -y * y * 1.6); fp.setX(i, fp.getX(i) * (1 - y * 0.75)); }
    f.rotateX(-Math.PI / 2 + 0.55); f.rotateY(k / 8 * Math.PI * 2); f.translate(1.1, 7, 0); f.computeVertexNormals(); parts.push(tint(f, k % 2 ? 0x3f7a35 : 0x4d8a3c)); }
  const geo = merge(parts);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMap: K.env, envMapIntensity: 0.5 });
  const n = 90, I = new THREE.InstancedMesh(geo, mat, n); I.name = 'palms';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const t = -300 + R() * 900, d = 30 + Math.pow(R(), 1.5) * 260, w = wig(t), x = X0 + t * NZ + NX * (d - w), z = -t * NX + NZ * (d - w), k = 0.9 + R() * 0.5;
    v.set(x, H(x, z) - 0.2, z); e.set(0, R() * 6.28, 0); q.setFromEuler(e); s.setScalar(k); m.compose(v, q, s); I.setMatrixAt(i, m); }
  return I;
}

function radar(K, H) {
  const parts = [], x = 150, z = 70, y = H(x, z);
  const tower = new THREE.CylinderGeometry(1.2, 2.6, 26, 4, 1); tower.rotateY(Math.PI / 4); tower.translate(0, 13, 0); parts.push(aoY(tint(tower, 0xc9ccd0), 0, 10, 0.3));
  for (let k = 0; k < 4; k++) { const b = new THREE.BoxGeometry(5.4 - k * 0.8, 0.3, 0.3); b.translate(0, 4 + k * 6, 0); parts.push(tint(b, 0xb0b4ba)); const b2 = b.clone(); b2.rotateY(Math.PI / 2); parts.push(b2); }
  const deck = new THREE.CylinderGeometry(3.4, 3.4, 0.6, 16); deck.translate(0, 26.3, 0); parts.push(tint(deck, 0xb8bcc2));
  const dome = new THREE.SphereGeometry(4.6, 28, 18); dome.translate(0, 30.5, 0); parts.push(tint(dome, 0xf6f6f4));
  const hut = new THREE.BoxGeometry(6, 3, 4); hut.translate(5, 1.5, 4); parts.push(tint(hut, 0xe8e6e0));
  const geo = merge(parts); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, envMap: K.env, envMapIntensity: 0.8 }));
  m.position.set(x, y - 0.3, z); m.name = 'radar'; return m;
}

export async function buildLand(K) {
  const { R, g } = K, n3 = K.n3, H = makeHeight(n3);
  g.add(terrain(K, H, n3)); g.add(surf(K));
  await K.tick();
  for (const o of houses(K, H, R, n3)) g.add(o);
  g.add(palms(K, H, R)); g.add(radar(K, H));
  // the old storm, far inland and falling apart: dark, ragged clouds trailing thin rain
  const old = [], broken = [];
  for (let i = 0; i < 9; i++) { const x = 900 + R() * 600, z = -250 + R() * 700, W = 40 + R() * 30;
    const l = cumulus([], R, x, z, 60 + R() * 20, 90 + R() * 120, W, { sizeK: 0.7, dk: 0.3 + R() * 0.15, priK: 0.9 }); bakeShade(l, K.sunL, { min: 0.25 }); old.push(...l); }
  for (const zz of [-120, 250]) g.add(rainCurtain(K.U, K.tex, [[1050, zz - 90], [1150, zz - 30], [1250, zz + 40], [1350, zz + 90]], 70, 0, { alpha: 0.32, near: 60, name: 'old-storm-rain' }).mesh);
  // broken clouds left behind, sunlit and drifting
  for (let i = 0; i < 14; i++) { const a = (R() - 0.5) * 2.6, d = 320 + R() * 700, x = Math.cos(a) * d * 0.9 + 100, z = Math.sin(a) * d, W = 22 + R() * 22;
    const l = cumulus([], R, x, z, 80 + R() * 30, W * (1 + R()), W, { sizeK: 0.55, dist: K.dist, clear: 50, priK: 0.8 }); bakeShade(l, K.sunL); broken.push(...l); }
  K.puffs(old, { name: 'old-storm', near: 60 });
  K.puffs(broken, { name: 'broken-clouds', near: 40 });
  // gulls along the beach and an offshore buoy
  const fl = birds([{ cx: -20, cz: 60, r: 40, h: 16, ph: 0, sp: 0.12, s: 1.4 }, { cx: -20, cz: 60, r: 46, h: 19, ph: 1.6, sp: 0.12, s: 1.4 }, { cx: 10, cz: -80, r: 35, h: 14, ph: 3, sp: -0.15, s: 1.4 }, { cx: 10, cz: -80, r: 30, h: 12, ph: 4.4, sp: -0.15, s: 1.4 }], K.U);
  g.add(fl.obj);
  const b = buoy(K.env, 1.4); b.place(-40, -60); g.add(b.obj); K.target(b.obj, 'buoy', 4.5, 120);
  const wp = new THREE.Vector3();
  return { update(dt, t) { b.obj.getWorldPosition(wp); b.update(t, K.U.uAmp.value, wp.x, wp.z); b.obj.position.y += K.U.uOceanY.value; } };
}

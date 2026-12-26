// Stand-alone page for the animals: plain water, a sand floor, the real route. ?i=stop index. window.T drives it from qa.
import * as THREE from 'three';
import { ANCHORS, WATER, floorY } from '../../anchors.js';
import { routePoints } from '../../path.js';
import { waterUniforms, patchWater, GLSL_WATER } from '../../water-glsl.js';
import { buildLife } from '../index.js';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement); renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 400), uTime = { value: 0 };
const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const a = x / 256 * 6.283, b = y / 256 * 6.283; const v = Math.abs(Math.sin(a * 3 + 1.3 * Math.sin(b * 2)) + Math.sin(b * 4 + 1.1 * Math.sin(a * 3 + 1)) + Math.sin((a + b) * 3 + Math.sin(a * 2))) / 3; const c = 255 * Math.pow(1 - v, 5); im.data.set([c, c, c, 255], (y * 256 + x) * 4); } g.putImageData(im, 0, 0);
const cau = new THREE.CanvasTexture(cv); cau.wrapS = cau.wrapT = THREE.RepeatWrapping; const W = waterUniforms(uTime, cau);
const sun = new THREE.DirectionalLight(0xfff4e0, 3.2); sun.position.copy(W.uSun.value).multiplyScalar(50); scene.add(sun, new THREE.HemisphereLight(0xbfe8ff, 0x5a6a60, 1.5));
{ const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float y=normalize(p).y;gl_FragColor=vec4(mix(vec3(.10,.22,.26),vec3(.75,1.05,1.15),smoothstep(-.1,.9,y)),1.);}' }))); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(s, 0.04).texture; }
const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({ side: 1, depthWrite: false, uniforms: W, vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec3 p;' + GLSL_WATER + 'void main(){gl_FragColor=vec4(waterScatter(normalize(p-cameraPosition),-cameraPosition.y),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); dome.renderOrder = -9; scene.add(dome);
{ const n = 220, geo = new THREE.PlaneGeometry(170, 110, n, n); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) + 50); p.setZ(i, p.getZ(i) + 26); p.setY(i, floorY(p.getX(i), p.getZ(i))); } geo.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0xb9ad90, roughness: 1 }); patchWater(m, W, {}); scene.add(new THREE.Mesh(geo, m)); }
const curve = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'centripetal'); curve.arcLengthDivisions = 1500; const L = curve.getLength();
const mkF = () => ({ pos: new THREE.Vector3(), T: new THREE.Vector3() }), frameAt = (u, f) => { u -= Math.floor(u); curve.getPointAt(u, f.pos); curve.getTangentAt(u, f.T); return f; };
const NM = Object.keys(ANCHORS), stops = NM.map(n => ({ u: ANCHORS[n].u })), f = mkF(); let u = 0, state = 'ride', v = 0;
const t0 = performance.now(), life = await buildLife({ THREE, scene, camera, renderer, L, frameAt, mkF, wrap: x => x - Math.floor(x), stops, quality: 1 }, { ANCHORS, WATER, W, uniforms: { uTime }, quality: 1, floorY }); console.log('build ms', Math.round(performance.now() - t0), life.stats().fish);
const look = new THREE.Vector3(); let aim = null;
const step = dt => { uTime.value += dt; u = (u + v * dt / L) % 1; frameAt(u, f); camera.position.copy(f.pos); if (aim) look.copy(f.pos).add(new THREE.Vector3(...aim)); else look.copy(f.pos).add(f.T); camera.lookAt(look); camera.updateMatrixWorld(); life.update(dt, uTime.value, u, v, state); };
window.T = { THREE, NM, life, api: window.__reefLife, L,
  stop(i, sec, view) { u = stops[i].u; v = 0; state = 'stop'; aim = view || ANCHORS[NM[i]].look; let n = Math.max(1, Math.round(sec * 30)); for (let k = 0; k < n; k++) step(1 / 30); return this.draw(); },
  go(sec, vel, a) { state = 'ride'; v = vel; aim = a || null; for (let k = 0; k < sec * 30; k++) step(1 / 30); return this.draw(); },
  more(sec) { for (let k = 0; k < sec * 30; k++) step(1 / 30); return this.draw(); },
  fov(x) { camera.fov = x; camera.updateProjectionMatrix(); }, look(a) { aim = a; },
  at(o, dist, yaw, h) { camera.position.set(o.x + Math.cos(yaw) * dist, o.y + h, o.z + Math.sin(yaw) * dist); camera.lookAt(o.x, o.y, o.z); camera.updateMatrixWorld(); renderer.render(scene, camera); return 1; },
  draw() { renderer.render(scene, camera); return JSON.stringify({ c: renderer.info.render.calls, t: renderer.info.render.triangles, ...life.stats(), prog: renderer.info.programs.length }); }, renderer, scene, camera, step };
window.READY = 1;
// walks the whole ride at `n` points and measures the nearest animal body (a rod from head to tail, plus body radius) to the eye
window.T.check = (n = 400, vel = 2.2) => { const api = window.T.api, out = []; let worst = 99, at = '', big = 99, bigAt = ''; const BIG = { shark: .13, whaleshark: .17, manta: .1 }, WIDE = { turtle: .3, ray: .2, jelly: .42, octopus: .4, manta: .3 };
  aim = null; state = 'ride'; let ms = 0, sub = 6, dt = L / n / vel / sub, hold = 0;
  for (let k = 0; k < n; k++) { const near = stops.findIndex(s => { let d = Math.abs(s.u - u); d = Math.min(d, 1 - d); return d < 0.5 / n; }); const reps = near >= 0 ? 20 * 6 : 1;   // hover 20 s at each stop
    for (let h = 0; h < reps; h++) { if (near >= 0) { v = 0; state = 'stop'; } else { v = vel; state = 'ride'; } for (let j = 0; j < sub; j++) { const t = performance.now(); step(near >= 0 ? 1 / 36 : dt); ms += performance.now() - t; hold++; }
      const p = camera.position; for (const name in api.kit.sp) for (const b of [api.kit.sp[name].hi, api.kit.sp[name].lo]) if (b) for (let i = 0; i < b.n; i++) { const a = b.arr, o = i * 16, S = a[o + 3], x = 1 - 2 * (a[o + 5] ** 2 + a[o + 6] ** 2), y = 2 * (a[o + 4] * a[o + 5] + a[o + 6] * a[o + 7]), z = 2 * (a[o + 4] * a[o + 6] - a[o + 5] * a[o + 7]); let dx = p.x - a[o], dy = p.y - a[o + 1], dz = p.z - a[o + 2]; const t = name === 'eel' ? 0 : Math.max(-S / 2, Math.min(S / 2, dx * x + dy * y + dz * z)); const d = Math.hypot(dx - x * t, dy - y * t, dz - z * t) - S * (WIDE[name] || BIG[name] || 0.08); if (d < worst) { worst = d; at = name + ' u=' + u.toFixed(3); } if (BIG[name] && d < big) { big = d; bigAt = name + ' u=' + u.toFixed(3); } } }
    if (near >= 0) { u = (stops[near].u + 0.6 / n) % 1; } }
  return JSON.stringify({ worst: +worst.toFixed(2), at, big: +big.toFixed(2), bigAt, stepMs: +(ms / hold).toFixed(2) }); };

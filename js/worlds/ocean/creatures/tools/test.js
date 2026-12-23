// Standalone test bench for the ocean creatures (not published). Simple water lighting stand-in, seabed from path.js.
import * as THREE from 'three';
import { ANCHORS, WATER } from '../../anchors.js';
import { floorY } from '../../path.js';
import { buildCreatures } from '../index.js';
document.body.style.margin = '0';
const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(), fogC = new THREE.Color().setRGB(...WATER.fogColor);
scene.background = fogC; scene.fog = new THREE.FogExp2(fogC, 0.028);
const camera = new THREE.PerspectiveCamera(72, W / H, 0.05, 400);
const rig = new THREE.Group(); scene.add(rig); rig.add(camera);
scene.add(new THREE.HemisphereLight(0x9fdcff, 0x1d4a55, 1.3));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.6); sun.position.set(...WATER.sunDir).multiplyScalar(50); scene.add(sun);
// env map: bright surface above, blue all round, dark below
const es = new THREE.Scene(); const sg = new THREE.SphereGeometry(10, 32, 16), cols = [];
for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 10; const c = new THREE.Color().setRGB(0.03 + 0.9 * Math.max(0, y) ** 3, 0.25 + 0.75 * Math.max(0, y) ** 2, 0.33 + 0.6 * Math.max(0, y) ** 2).multiplyScalar(y < 0 ? 0.4 + 0.6 * (1 + y) : 1); cols.push(c.r, c.g, c.b); }
sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(es, 0.04).texture;
// seabed patch around every anchor
const fg = new THREE.PlaneGeometry(260, 140, 260, 140); fg.rotateX(-Math.PI / 2); fg.translate(60, 0, 25);
const fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) fp.setY(i, Math.max(-60, floorY(fp.getX(i), fp.getZ(i)))); fg.computeVertexNormals();
const floor = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xb8a888, roughness: 0.95 })); scene.add(floor);
const uTime = { value: 0 };
const qFns = [];
const ctx = { THREE, scene, camera, rig, renderer, quality: +(new URLSearchParams(location.search).get('q') || 1), onQuality: f => qFns.push(f), pointScale: H / (2 * Math.tan(36 * Math.PI / 180)),
  tick: () => new Promise(r => setTimeout(r, 0)), progress() {}, stops: [] };
const env = { ANCHORS, WATER, uniforms: { uTime }, quality: ctx.quality, causticsTex: null };
let cr = null, t = 0, running = !new URLSearchParams(location.search).has('still');
const look = new THREE.Vector3();
window.__cr = {
  ready: false, errors: [],
  go(name, o = {}) { const a = ANCHORS[name]; const e = o.eye || a.eye; rig.position.set(...e); look.set(...(o.at || a.pos)); camera.position.set(0, 0, 0); camera.lookAt(look); if (o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix(); } return 1; },
  cam(eye, at, fov) { rig.position.set(...eye); camera.lookAt(new THREE.Vector3(...at)); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } return 1; },
  step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) { t += dt; uTime.value = t; cr.update(dt, t, 0, null, 'ride'); } renderer.render(scene, camera); const r = renderer.info.render; return { calls: r.calls - 1, tris: r.triangles - fg.index.count / 3 }; },
  // put the camera dist metres from instance i of a named mesh (or an Object3D actor), at yaw/pitch degrees around it
  focus(name, i = 0, dist = 0.3, yaw = 90, pitch = 10, fov = 50) { let m = null; scene.traverse(o => { if (o.name === name && !m) m = o; }); if (!m) return 'no ' + name;
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    if (m.isInstancedMesh) { const M = new THREE.Matrix4(); m.getMatrixAt(i, M); M.decompose(p, q, sc); } else { m.getWorldPosition(p); m.getWorldQuaternion(q); }
    const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q); fw.y = 0; fw.normalize(); const ya = Math.atan2(fw.x, fw.z) + yaw * Math.PI / 180, pa = pitch * Math.PI / 180;
    rig.position.set(p.x + Math.sin(ya) * Math.cos(pa) * dist, p.y + Math.sin(pa) * dist, p.z + Math.cos(ya) * Math.cos(pa) * dist); camera.lookAt(p); camera.fov = fov; camera.updateProjectionMatrix(); renderer.render(scene, camera); return 1; },
  stop() { running = false; return 1; }, quality(q) { qFns.forEach(f => f(q)); return 1; },
  get cr() { return cr; }, scene, camera, rig, THREE
};
(async () => {
  try { cr = await buildCreatures(ctx, env); window.__cr.ready = true; window.__cr.info = { actors: Object.keys(cr.actors), targets: cr.targets.map(x => x.id), cull: cr.cullables.length, ms: Math.round(window.__oceanCreatures.ms) }; }
  catch (e) { window.__cr.errors.push(String(e && e.stack || e)); }
  let last = performance.now();
  const loop = () => { if (running && cr) { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; uTime.value = t; cr.update(dt, t, 0, null, 'ride'); renderer.render(scene, camera); } requestAnimationFrame(loop); };
  window.__cr.go('crest'); loop();
})();

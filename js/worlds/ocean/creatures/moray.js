// Giant moray (Gymnothorax javanicus) at a crevice in the reef wall: only the front ~60 cm shows, the rest of its
// 2 m body stays in the hole. Brown with dark leopard spots, a darker patch at the gill opening, a low fin running along
// the back. It sways its head slowly and opens and closes its mouth again and again: that is how it breathes
// (pumping water over its gills), not a threat.
import * as THREE from 'three';
import { makeFish, knots, ss, srgb, mix3, vnoise, setFishMatrix, TAU } from './lib.js';

export const LEN = 2.0;
const C = srgb;
const hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
function morayHead(K) {
  // long body; the part that shows is u > 0.68 (front 30% of the body)
  const spec = { cf: 0.04, p: 1, nU: 40, nA: 14, fr: 1,
    h: knots([0, 0.5, 0.82, 0.92, 0.97, 1], [0.03, 0.036, 0.036, 0.03, 0.017, 0.006]),
    w: knots([0, 0.5, 0.82, 0.92, 0.97, 1], [0.022, 0.03, 0.03, 0.025, 0.013, 0.005]),
    yc: knots([0, 0.9, 1], [0, 0.0, -0.004]), jaw: { u0: 0.9 },
    dorsal: [{ u0: 0.05, u1: 0.88, h: knots([0, 0.5, 1], [0.01, 0.014, 0.004]), sweep: 0.2 }],
    caudal: { type: 'round', spread: 0.02, len: 1 },
    eye: { u: 0.965, a: 0.95, r: 0.0045, paint: true, iris: 0xb0a040 } };
  const base = C(0x6a5a32), dark = C(0x1e180c), belly = C(0x8a7a4a), mouth = C(0x3a1e1a);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a), z = P[2] * 60, y = (P[1] + Math.sin(a) * 0.01) * 60 + a * 3, iz = Math.floor(z), iy = Math.floor(y);
    mix3(base, belly, ss(-0.2, -0.9, up), o);
    const d = Math.hypot(z - iz - 0.2 - hash(iz, iy) * 0.6, y - iy - 0.2 - hash(iy, iz) * 0.6); mix3(o, dark, (1 - ss(0.25, 0.38, d)) * 0.85, o);
    mix3(o, dark, (1 - ss(0.012, 0.02, Math.abs(u - 0.885))) * ss(-0.6, 0.2, -Math.abs(up)) * 0.9, o);   // the gill opening
    if (u > 0.9) mix3(o, mouth, (1 - ss(0.05, 0.2, Math.abs(up + 0.05))) * ss(0.905, 0.93, u), o);
    const n = vnoise(P[2] * 90, P[1] * 90); o[0] *= 0.9 + n * 0.2; o[1] *= 0.9 + n * 0.2; o[4] = 0.35;   // slimy, glossy skin
  }, (k, fx, fy, o) => { mix3(base, dark, 0.4, o); o[3] = 1; o[4] = 0.4; }, { key: 'moray', max: 1, swim: [3, 1.2, 0, 0.05], scales: [1, 1] });
}
export async function build(K) {
  const st = K.stop('wall'), sp = morayHead(K), group = new THREE.Group(); group.name = 'moray-crevice';
  group.add(sp.mesh); sp.count = 1;
  // find the wall face beside the rider: walk out from the reef toward open water until the seabed drops past depth y
  let wallX = null; try { const m = await import('../path.js'); wallX = m.wallX; } catch (e) { /* fall back */ }
  const z = st.eye.z + 3.5, y = st.eye.y + 0.3;
  let x = (wallX ? wallX(z) : st.eye.x - 6) - 3;
  for (let i = 0; i < 200; i++) { if (K.floor(x, z, 'wall') < y) break; x += 0.05; }
  const hole = new THREE.Vector3(x - 0.05, y, z);
  const out = new THREE.Vector3(1, 0.15, -0.15).normalize();   // pointing out of the wall, a bit up
  const P = new THREE.Vector3(), fw = new THREE.Vector3();
  sp.mesh.boundingSphere = new THREE.Sphere(hole.clone(), 3); sp.mesh.frustumCulled = true;
  const tg = new THREE.Object3D(); group.add(tg);
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(hole, 45) }],
    actors: { moray: tg },
    targets: [{ id: 'moray', label: 'Giant moray', obj: tg, radius: 0.3, range: 12 }],
    update(dt, t) {
      if (!group.visible) return;
      // head sways slowly; it reaches out a little and draws back now and then
      const reach = 0.55 + 0.1 * Math.sin(t * 0.21);
      fw.copy(out); fw.z += Math.sin(t * 0.35) * 0.25; fw.y += Math.sin(t * 0.27 + 1) * 0.12; fw.normalize();
      P.copy(hole).addScaledVector(fw, reach - LEN * 0.5);
      sp.mesh.material.userData.U.uJaw.value = 0.006 * (0.5 + 0.5 * Math.sin(t * 2.2));   // breathing: mouth opens and closes
      setFishMatrix(sp, 0, P, fw, LEN, t * 0.8, 0.15, Math.sin(t * 0.35) * 0.01);
      tg.position.copy(hole).addScaledVector(fw, reach * 0.8);
    }
  };
}

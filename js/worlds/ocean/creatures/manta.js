// Reef manta ray (Mobula alfredi), 3.5 m wingspan here (they reach about 5 m). Black back with pale shoulder patches,
// white underside with a dark wing margin, a few dark belly spots and the gill slits, a wide mouth at the front with the
// two cephalic fins rolled up like horns (unrolled while it feeds). It glides in slow circles above the wall stop with
// unhurried wing beats (about one every 4-5 seconds), the outer wing following the stroke.
import * as THREE from 'three';
import { ss, lerp, srgb, mix3, fbm, vnoise, TAU, cl } from './lib.js';
import { rayMesh } from './ray.js';

export const SPAN = 3.5;
const C = srgb;
export async function build(K) {
  const S = SPAN / 2;
  // plan shape: broad head, leading edge bowed forward then swept to pointed, backward-curving wing tips (sickle wings)
  const zf = r => 0.6 - 0.06 * ss(0.0, 0.18, r) - 0.95 * Math.pow(Math.max(0, r - 0.14) / 0.86, 1.6), zb = r => -0.55 + 0.12 * ss(0.1, 0.35, r) - 0.25 * Math.pow(r, 3.2) + 0.18 * Math.max(0, r - 0.35);
  const zMin = -0.85, zMax = 0.62;
  const black = C(0x15171b), dark = C(0x24262b), pale = C(0xc9cdd0), white = C(0xf1f2ee);
  const o = { S, zf, zb, zMin, zMax, nX: 44, nC: 16, size: [1024, 512],
    thick: (r, c) => { const body = 0.26 * Math.pow(Math.max(0, 1 - (r / 0.2) ** 2), 0.6), wing = 0.05 * Math.pow(1 - r, 1.3); return (Math.max(body, wing) + 0.006) * Math.pow(Math.sin(Math.PI * Math.min(1, c * 0.95 + 0.05)), 0.5); },
    tail: { len: 0.55, r: 0.022 }, ceph: { x: 0.3, w: 0.13, len: 0.38 },
    paintTop: (u, v, out) => { const x = (u - 0.5) * 2 * S, z = lerp(zMin, zMax, v), r = Math.abs(x) / S;
      mix3(black, dark, fbm(x * 3, z * 3, 3) * 0.6, out);
      // shoulder patches: pale wedges behind the head on each side, their front edge running parallel to the mouth
      const sx = Math.abs(x), patch = ss(0.18, 0.3, sx) * (1 - ss(0.62, 0.85, sx)) * ss(-0.15, 0.05, z - 0.0 + sx * 0.35) * (1 - ss(0.18, 0.3, z + sx * 0.1));
      mix3(out, pale, patch * 0.8, out); out[4] = 0.45; },
    paintBot: (u, v, out) => { const x = (u - 0.5) * 2 * S, z = lerp(zMin, zMax, v), r = Math.abs(x) / S, sx = Math.abs(x);
      mix3(white, C(0xe0e4e2), fbm(x * 4, z * 4, 2) * 0.4, out);
      mix3(out, C(0x3a3d42), ss(0.72, 0.95, r) * 0.8, out);                                                         // dark wing margin
      const slits = sx > 0.12 && sx < 0.24 && z > -0.05 && z < 0.32 ? (1 - ss(0.006, 0.014, Math.abs(((z + 0.05) / 0.37 * 5) % 1 - 0.5) * 0.074)) : 0;   // five gill slits
      mix3(out, C(0x5a5e64), slits * 0.8, out);
      const sp = vnoise(x * 9 + 11, z * 9 + 5); mix3(out, C(0x1a1c20), ss(0.86, 0.9, sp) * (1 - ss(0.25, 0.4, sx)) * ss(-0.3, -0.05, z) * 0.9, out);   // belly spots
      mix3(out, C(0x26282c), (1 - ss(0.0, 0.05, zf(r) - z)) * (1 - ss(0.2, 0.3, sx)), out);                         // the mouth along the front edge
      out[4] = 0.4; } };
  const { mesh, U } = rayMesh(K, o, 'manta');
  const group = new THREE.Group(); group.name = 'manta-ray'; group.add(mesh);
  const st = K.stop('wall');
  // round 2: a slow circle right over the rider (about 3 m above), kept off the wall on the right
  const C0 = st.eye.clone().addScaledVector(st.fwd, 2).addScaledVector(st.right, -2.5); C0.y = st.eye.y + 3.0;
  const R = 4.2; let a = 0.5, ph = 0, feed = 0;
  const P = new THREE.Vector3(), prev = new THREE.Vector3(), fw = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion();
  const pos = (a, out) => out.set(C0.x + Math.cos(a) * R, C0.y + Math.sin(a * 2) * 0.6, C0.z + Math.sin(a) * R * 0.8);
  pos(a, P);
  const tg = new THREE.Object3D(); mesh.add(tg);
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(C0, 55) }],
    actors: { manta: mesh },
    targets: [{ id: 'manta', label: 'Manta ray', obj: tg, radius: 1.6, range: 35 }],
    update(dt) {
      if (!group.visible) return;
      a += dt * 0.75 / R;   // about 0.75 m/s
      prev.copy(P); pos(a, P);
      fw.subVectors(P, prev); if (fw.lengthSq() > 1e-10) fw.normalize();
      ph += dt * TAU / 4.5;
      e.set(-Math.asin(cl(fw.y, -0.5, 0.5)) - Math.cos(ph) * 0.04, Math.atan2(fw.x, fw.z), -0.18, 'YXZ'); q.setFromEuler(e); mesh.quaternion.slerp(q, Math.min(1, dt * 2));
      mesh.position.copy(P); mesh.position.y += Math.sin(ph) * 0.06;   // body rises a little on each downstroke
      feed = 0.5 + 0.5 * Math.sin(a * 1.7);
      U.uRay.value.set(ph, 0.62, 0, ss(0.6, 0.9, feed)); U.uRay2.value.set(1, 0, 1, 0);
    }
  };
}

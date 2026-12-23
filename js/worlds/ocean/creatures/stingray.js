// Southern stingray (Hypanus americanus), disc about 1.2 m wide: a rhomboid disc, olive-grey-brown above, white below,
// eyes and spiracles on top, and a long whip tail. On the sand flat it rests half buried; when the rider comes near
// (or after a while) it lifts off in a puff of sand, ripples away low over the bottom with waves running down the
// edges of its disc, and settles again with a second, smaller puff.
import * as THREE from 'three';
import { ss, lerp, srgb, mix3, fbm, vnoise, TAU, cl, Puff } from './lib.js';
import { rayMesh } from './ray.js';

export const DISC = 1.2;
const C = srgb;
export async function build(K) {
  const S = DISC / 2, zf = r => 0.56 - 0.56 * Math.pow(r, 1.05) + 0.04 * Math.sin(r * Math.PI), zb = r => -0.52 + 0.5 * Math.pow(r, 0.95), zMin = -0.55, zMax = 0.6;
  const top = C(0x6b6450), topD = C(0x4c4636), white = C(0xf2f0ea);
  const eyes = [[0.11, 0.3], [-0.11, 0.3]];
  const o = { S, zf, zb, zMin, zMax, nX: 34, nC: 18, size: [512, 256],
    thick: (r, c) => (0.11 * Math.pow(Math.max(0, 1 - (r / 0.45) ** 2), 0.7) + 0.012 * (1 - r) + 0.004) * Math.pow(Math.sin(Math.PI * Math.min(1, c * 0.96 + 0.04)), 0.45),
    tail: { len: 1.5, r: 0.016 },
    paintTop: (u, v, out) => { const x = (u - 0.5) * 2 * S, z = lerp(zMin, zMax, v);
      mix3(top, topD, fbm(x * 5, z * 5, 4) * 0.7, out); mix3(out, C(0x8a8268), ss(0.3, 0.0, Math.abs(x)) * 0.15, out);
      for (const e of eyes) { const d = Math.hypot(x - e[0], z - e[1]); mix3(out, C(0x0a0a08), 1 - ss(0.018, 0.024, d), out); if (d < 0.02) out[4] = 0.05;
        const sd = Math.hypot(x - e[0] * 1.1, z - e[1] + 0.06); mix3(out, C(0x2a2618), (1 - ss(0.015, 0.022, sd)) * 0.9, out); }   // spiracles behind the eyes
      if (out[4] === 0.5) out[4] = 0.55; },
    paintBot: (u, v, out) => { const x = (u - 0.5) * 2 * S, z = lerp(zMin, zMax, v); mix3(white, C(0xe6e0d6), fbm(x * 6, z * 6, 2) * 0.4, out);
      mix3(out, C(0x8a8478), ss(0.8, 1, Math.abs(x) / S) * 0.5, out); out[4] = 0.45; },
    height: (u, v, isTop) => isTop ? fbm(u * 60, v * 30, 3) * 0.4 : 0 };
  const { mesh, U } = rayMesh(K, o, 'stingray');
  const group = new THREE.Group(); group.name = 'stingray-flat'; group.add(mesh);
  const st = K.stop('sand');
  const spots = [K.at(st, 0.4, 0.5, 0), K.at(st, 2.6, -2.2, 0)];   // round 2: right in front of the rider   // two resting places on the flat
  const puff = new Puff(K, { n: 90, color: 0xd9cfb6, size: 0.12, opacity: 0.6, spread: 0.9, rise: 0.45, life: 5 });
  const puff2 = new Puff(K, { n: 50, color: 0xd9cfb6, size: 0.09, opacity: 0.5, spread: 0.6, rise: 0.25, life: 4 });
  group.add(puff.obj, puff2.obj);
  let mode = 0, t = 0, from = 0, ph = 0, rest = 6;   // 0 resting, 1 swimming
  const P = new THREE.Vector3().copy(spots[0]), A = new THREE.Vector3(), B = new THREE.Vector3(), fw = new THREE.Vector3(1, 0, 0), prev = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion();
  let yaw = Math.atan2(spots[1].x - spots[0].x, spots[1].z - spots[0].z) + 0.6;
  const tg = new THREE.Object3D(); mesh.add(tg);
  const hb = 0.035;   // resting: disc sits this far into the sand
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(st.pos, 80) }],
    actors: { stingray: mesh },
    targets: [{ id: 'stingray', label: 'Southern stingray', obj: tg, radius: 0.6, range: 16 }],
    update(dt) {
      if (!group.visible) return;
      t += dt; prev.copy(P);
      if (mode === 0) {
        P.copy(spots[from]); P.y = K.floor(P.x, P.z, 'sand') + 0.045 - hb;
        const near = K.near(P, 3.2) && K.rspd > 0.2;
        if ((t > rest || near) && t > 2) { mode = 1; t = 0; A.copy(P); B.copy(spots[1 - from]); puff.fire(P.x, P.y, P.z); }
        U.uRay.value.set(ph += dt * 0.6, 0.012, 1, 0); U.uRay2.value.set(1, 0.06, 0.2, 0);
      } else {
        // 9 s swim: lift, glide low across, settle
        const k = Math.min(1, t / 9), lift = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.55 + 0.06;
        P.lerpVectors(A, B, ss(0, 1, k)); P.x += Math.sin(k * Math.PI) * 1.2 * B.z / Math.max(1, Math.abs(B.z)) * 0; P.y = K.floor(P.x, P.z, 'sand') + 0.05 + lift;
        fw.subVectors(B, A).normalize(); yaw += (Math.atan2(fw.x, fw.z) - yaw) * Math.min(1, dt * 1.5);
        ph += dt * TAU * 0.7; U.uRay.value.set(ph, 0.09 * ss(0, 0.08, k) * (1 - ss(0.85, 1, k)) + 0.01, 1, 0); U.uRay2.value.set(1, 0, 1, 0);
        if (k >= 1) { mode = 0; t = 0; from = 1 - from; rest = 8 + (from ? 4 : 0); puff2.fire(P.x, P.y, P.z); yaw += 0.5; }
      }
      e.set(mode ? -0.05 : 0, yaw, 0, 'YXZ'); q.setFromEuler(e); mesh.quaternion.slerp(q, Math.min(1, dt * 3)); mesh.position.copy(P);
      puff.update(dt, K.pointScale()); puff2.update(dt, K.pointScale());
    }
  };
}

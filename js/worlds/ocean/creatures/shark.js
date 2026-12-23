// Blacktip reef shark (Carcharhinus melanopterus), about 1.5 m: rounded snout, tall first dorsal fin with a black tip
// over a pale band, black tips on the pectoral fins and the lower tail lobe, tan-grey back, white belly with a pale
// flank stripe. It cruises a slow loop along the wall below and beyond the rider, side-on, unhurried, never turning
// toward the rider: if the rider comes within ~6 m its path eases further away.
import * as THREE from 'three';
import { makeFish, knots, ss, lerp, srgb, mix3, vnoise, setFishMatrix, TAU, cl } from './lib.js';

export const LEN = 1.5;
const C = srgb;
function sharkSpecies(K) {
  const spec = { cf: 0.24, p: 1.0, nU: 34, nA: 18, fr: 1.2,
    h: knots([0, 0.08, 0.25, 0.5, 0.7, 0.85, 0.94, 1], [0.022, 0.03, 0.06, 0.082, 0.08, 0.06, 0.035, 0.008]),
    w: knots([0, 0.08, 0.25, 0.5, 0.7, 0.85, 0.94, 1], [0.018, 0.024, 0.05, 0.072, 0.072, 0.06, 0.038, 0.01]),
    yc: knots([0, 0.5, 0.9, 1], [0.0, 0.0, -0.005, -0.012]),
    dorsal: [{ u0: 0.5, u1: 0.66, h: knots([0, 0.2, 0.6, 1], [0.0, 0.05, 0.12, 0.09]), sweep: 0.95 }, { u0: 0.14, u1: 0.19, h: knots([0, 0.5, 1], [0.0, 0.02, 0.025]), sweep: 0.8 }],
    anal: [{ u0: 0.12, u1: 0.17, h: knots([0, 0.5, 1], [0.0, 0.02, 0.022]), sweep: 0.8 }, { u0: 0.3, u1: 0.36, h: knots([0, 0.5, 1], [0.0, 0.03, 0.035]), sweep: 0.9 }],
    caudal: { type: 'hetero', spread: 0.07, len: 1.0 },
    pec: { u: 0.66, a: 2.05, len: 0.17, wid: 0.09, down: 0.35, out: 0.75 },
    eye: { u: 0.9, a: 1.3, r: 0.0095, paint: true, iris: 0x8a7a40 } };
  const back = C(0x7d7666), flank = C(0x9c9786), belly = C(0xeeeee6), black = C(0x0b0b0c), pale = C(0xd8d6cc);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a);
    mix3(flank, back, ss(0.0, 0.7, up), o); mix3(o, belly, ss(-0.15, -0.45, up), o);
    mix3(o, pale, (1 - ss(0.03, 0.08, Math.abs(up + 0.1 - (u - 0.4) * 0.3))) * ss(0.2, 0.35, u) * (1 - ss(0.55, 0.65, u)) * 0.5, o);   // the pale flank stripe
    // five gill slits behind the head
    const gz = (u - 0.79) / 0.06; if (gz > 0 && gz < 1 && Math.abs(up) < 0.55) { const f = gz * 5 - Math.floor(gz * 5); mix3(o, C(0x504a40), (1 - ss(0.07, 0.17, Math.abs(f - 0.5))) * 0.7, o); }
    const n = vnoise(P[2] * 40, P[1] * 40); o[0] *= 0.95 + n * 0.1; o[1] *= 0.95 + n * 0.1; o[2] *= 0.95 + n * 0.1; o[4] = 0.5;
  }, (k, fx, fy, o) => {
    if (k === 'dorsal') { mix3(back, C(0x8a8474), fy, o); mix3(o, pale, (1 - ss(0.05, 0.12, Math.abs(fy - 0.66))) * ss(0.3, 0.6, fx) * 0.8, o); mix3(o, black, ss(0.74, 0.8, fy), o); }
    else if (k === 'caudal') { const q = fy * 2 - 1; mix3(back, flank, 0.3, o); mix3(o, black, q < 0 ? ss(0.55, 0.7, fx) : ss(0.8, 0.9, fx) * ss(0.6, 0.9, q), o); }
    else if (k === 'pec') { mix3(back, flank, fy * 0.3, o); mix3(o, black, ss(0.72, 0.82, fy), o); }
    else { mix3(back, flank, 0.4, o); mix3(o, black, ss(0.6, 0.75, fy) * 0.6, o); }
    o[3] = 1; o[4] = 0.5;
  }, { key: 'shark', max: 1, swim: [4.5, 1.6, 0.25, 0.07], size: [1024, 512], scales: [90, 40] });
}

export async function build(K) {
  const S_ = { n: false, nA: false };   // "rider just arrived" flags
  const st = K.stop('wall'), sp = sharkSpecies(K), group = new THREE.Group(); group.name = 'reef-shark';
  group.add(sp.mesh); if (sp.eyes) group.add(sp.eyes); sp.count = 1;
  // loop: an elongated oval along the wall, below the rider's depth and out beyond the action point
  // round 2: an oval on the open-water side, close: it comes up along the wall toward the rider and passes 2-6 m to their left
  const C0 = st.eye.clone().addScaledVector(st.fwd, 6).addScaledVector(st.right, -4); C0.y = st.eye.y - 1.3;
  const ax = st.fwd.clone(), sd = st.right.clone(), RZ = 8, RX = 2;
  sp.mesh.boundingSphere = new THREE.Sphere(C0.clone(), RZ + 4); sp.mesh.frustumCulled = true;
  const P = new THREE.Vector3(), prev = new THREE.Vector3(), fw = new THREE.Vector3(), off = new THREE.Vector3(), push = new THREE.Vector3(), d = new THREE.Vector3();
  let a = 1.2, ph = 0, bend = 0;
  const loop = (a, out) => out.copy(C0).addScaledVector(ax, Math.cos(a) * RZ).addScaledVector(sd, Math.sin(a) * RX).setY(C0.y + Math.sin(a * 2 + 0.5) * 0.6);
  loop(a, P);
  const tg = new THREE.Object3D(); group.add(tg);
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(C0, 55) }],
    actors: { reefShark: tg },
    targets: [{ id: 'reef-shark', label: 'Blacktip reef shark', obj: tg, radius: 0.8, range: 30 }],
    update(dt) {
      if (!group.visible) return;
      { const nr = K.near(st.eye, 6); if (nr && !S_.n) a = 1.3; S_.n = nr; }
      a += dt * 0.55 / ((RZ + RX) * 0.5);   // about 0.55 m/s, a calm cruise
      prev.copy(P); loop(a, P);
      // keep a respectful distance: if the rider is within 6 m, ease the whole path away from them
      d.subVectors(P, K.rider); const dl = d.length(); push.set(0, 0, 0); if (dl < 2.2) push.copy(d).multiplyScalar((2.2 - dl) / Math.max(dl, 0.5)); push.y *= 0.3;
      off.lerp(push, Math.min(1, dt * 0.6)); P.add(off);
      const oy = Math.atan2(fw.x, fw.z); fw.subVectors(P, prev); if (fw.lengthSq() > 1e-10) fw.normalize(); else fw.set(1, 0, 0);
      let dy = Math.atan2(fw.x, fw.z) - oy; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU;
      bend += (cl(-dy / Math.max(dt, 1e-3) * 0.06, -0.035, 0.035) - bend) * Math.min(1, dt * 2);
      ph += dt * TAU * 0.6;   // slow, steady tail beats
      setFishMatrix(sp, 0, P, fw, LEN, ph, 1, bend, -bend * 2);
      tg.position.copy(P);
    }
  };
}

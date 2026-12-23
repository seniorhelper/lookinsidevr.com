// A pair of ocellaris clownfish (Amphiprion ocellaris) living in their sea anemone at the anemone stop.
// Orange with three white bars edged in thin black lines, rounded fins with black margins, about 8 cm long.
// They weave in loops just above and among the tentacles with the typical waddling clownfish swim (lots of pectoral
// fin work), and dart down into the tentacles when the rider moves in close, coming back out after a few seconds.
import * as THREE from 'three';
import { makeFish, knots, ss, lerp, srgb, mix3, vnoise, setFishMatrix, TAU } from './lib.js';

export const LEN = 0.1;   // metres
const C = srgb;
function clownSpecies(K) {
  const spec = { cf: 0.2, p: 0.92, nU: 20, nA: 14, fr: 0.8,
    h: knots([0, 0.12, 0.35, 0.55, 0.78, 0.92, 1], [0.055, 0.075, 0.15, 0.16, 0.14, 0.09, 0.02]),
    w: knots([0, 0.15, 0.45, 0.7, 0.9, 1], [0.025, 0.035, 0.07, 0.075, 0.05, 0.012]),
    yc: knots([0, 0.5, 1], [0.0, 0.004, -0.015]),
    dorsal: [{ u0: 0.12, u1: 0.44, h: knots([0, 0.15, 0.6, 1], [0.03, 0.085, 0.08, 0.04]), sweep: 0.25 },
             { u0: 0.46, u1: 0.76, h: knots([0, 0.4, 0.8, 1], [0.04, 0.055, 0.05, 0.02]), sweep: 0.3 }],
    anal: [{ u0: 0.1, u1: 0.36, h: knots([0, 0.4, 1], [0.035, 0.08, 0.035]), sweep: 0.25 }],
    caudal: { type: 'round', spread: 0.11, len: 1 },
    pec: { u: 0.66, a: 1.9, len: 0.12, wid: 0.075, down: 0.15, out: 0.4 },
    pelvic: { u: 0.62, a: 2.75, len: 0.08, wid: 0.04, down: 0.6, out: 0.15 },
    eye: { u: 0.85, a: 1.12, r: 0.036, paint: true, iris: 0xd0641a, ring: 0x101010 } };
  const orange = C(0xf0600c), deep = C(0xd24a06), white = C(0xf6f4ef), black = C(0x0a0a0a);
  const z0 = -0.5 + spec.cf, Lb = 1 - spec.cf;
  // three bars, centre along u, bulging forward in the middle of the side (real ocellaris shape)
  const bars = [[0.765, 0.035, 0.035], [0.45, 0.04, 0.06], [0.085, 0.028, 0.0]];
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a), y = P[1];
    mix3(orange, deep, ss(0.5, 1, up) * 0.35, o); mix3(o, C(0xf59a40), ss(0, -0.9, up) * 0.35, o);
    for (const [c, wd, bulge] of bars) {
      const hy = spec.h(u) || 0.01, yn = cl1((y - spec.yc(u)) / hy), cc = c + bulge * (1 - yn * yn);
      const d = Math.abs(u - cc), wv = wd * (0.85 + 0.15 * (1 - yn * yn));
      const wh = 1 - ss(wv, wv + 0.006, d), edge = (1 - ss(wv + 0.012, wv + 0.02, d)) * (1 - wh);
      mix3(o, black, edge * 0.95, o); mix3(o, white, wh, o);
    }
    const n = vnoise(P[2] * 140, P[1] * 140); o[0] *= 0.94 + n * 0.12; o[1] *= 0.94 + n * 0.12; o[4] = 0.3;
  }, (k, fx, fy, o) => {
    mix3(orange, C(0xff7a20), fy, o);
    const edgeAt = k === 'caudal' ? fx : fy, m = ss(0.78, 0.86, edgeAt);
    mix3(o, black, m, o); if (k !== 'pec') mix3(o, white, ss(0.95, 0.99, edgeAt) * 0.7, o);
    o[3] = k === 'pec' ? 0.85 : 0.97 - ss(0.96, 1, edgeAt) * 0.6; o[4] = 0.4;
  }, { key: 'clownfish', max: 2, swim: [5, 1.6, 2.4, 0.06], scales: [24, 14] });
}
const cl1 = x => x < -1 ? -1 : x > 1 ? 1 : x;

export async function build(K) {
  const st = K.stop('anemone'), sp = clownSpecies(K), group = new THREE.Group(); group.name = 'clownfish-pair';
  group.add(sp.mesh); if (sp.eyes) group.add(sp.eyes); sp.count = 2;
  const home = st.pos.clone();   // round 2: the anemone sits on a rock whose top is the anchor point, close to the rider
  const top = st.a.anemoneTop ?? 0.18;   // height of the tentacle crown above the seabed (environment may provide it)
  sp.mesh.boundingSphere = new THREE.Sphere(home.clone(), 1.5); sp.mesh.frustumCulled = true; if (sp.eyes) { sp.eyes.boundingSphere = sp.mesh.boundingSphere; sp.eyes.frustumCulled = true; }
  const fish = [0, 1].map(i => ({ p: new THREE.Vector3(), prev: new THREE.Vector3(), fw: new THREE.Vector3(1, 0, 0), ph: i * 2, t: i * 4.1, hide: 0, len: LEN * (i ? 0.82 : 1), bend: 0, yaw: 0 }));
  const tg = new THREE.Object3D(); group.add(tg);
  const tmp = new THREE.Vector3();
  let scare = 0;
  function place(f, dt) {
    // a lazy figure-of-eight over the anemone, never more than ~35 cm from its centre, weaving up and down among the tentacles
    f.t += dt * (0.35 + 0.5 * scare);
    const a = f.t, r = 0.26 * (1 - f.hide * 0.6);
    const x = Math.sin(a) * r, z = Math.sin(a * 2) * r * 0.55, y = top + 0.08 + 0.07 * Math.sin(a * 1.3 + f.ph) - f.hide * (top + 0.02);
    f.prev.copy(f.p); f.p.set(home.x + x * st.fwd.x - z * st.fwd.z, home.y + y, home.z + x * st.fwd.z + z * st.fwd.x);
    if (dt > 0) { tmp.subVectors(f.p, f.prev); const l = tmp.length(); if (l > 1e-5) { const oyaw = Math.atan2(f.fw.x, f.fw.z); f.fw.lerp(tmp.multiplyScalar(1 / l), Math.min(1, dt * 6)).normalize(); let dy = Math.atan2(f.fw.x, f.fw.z) - oyaw; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU; f.bend += (Math.max(-0.08, Math.min(0.08, -dy / dt * 0.04)) - f.bend) * Math.min(1, dt * 6); } }
    f.ph += dt * (14 + scare * 10);
  }
  fish.forEach(f => { place(f, 0); place(f, 0.03); });
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(home, 70) }],
    actors: { clownfish: tg },
    targets: [{ id: 'clownfish', label: 'Clownfish', obj: tg, radius: 0.35, range: 9 }],
    update(dt) {
      if (!group.visible) return;
      const d = Math.sqrt(home.distanceToSquared(K.rider));
      // dart in when the rider is close and still moving; come back out once things are calm
      const want = d < 3.8 && K.rspd > 0.3 ? 1 : d < 0.9 ? 1 : 0;
      scare += (want - scare) * Math.min(1, dt * (want ? 4 : 0.4));
      for (let i = 0; i < 2; i++) { const f = fish[i]; f.hide += (ss(0.2, 0.7, scare) - f.hide) * Math.min(1, dt * (scare > f.hide ? 5 : 0.8)); place(f, dt);
        setFishMatrix(sp, i, f.p, f.fw, f.len, f.ph, 0.75 + scare * 0.25, f.bend); }
      tg.position.copy(home); tg.position.y += top + 0.05;
    }
  };
}

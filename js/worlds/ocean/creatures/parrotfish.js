// A terminal-phase (adult male) parrotfish, about 50 cm: blue-green with salmon-edged big scales, pink-orange stripes
// round the mouth and eye, a lunate tail with long tips, and the fused teeth at the front that make the "beak".
// It swims to the coral at the parrotfish stop, takes a few hard scraping bites (head jerks, a small dust puff at the
// coral), cruises off, and a little later a fine plume of white sand leaves its vent and drifts down: the sand it makes.
import * as THREE from 'three';
import { makeFish, knots, ss, lerp, srgb, mix3, vnoise, setFishMatrix, Puff, TAU, cl } from './lib.js';

export const LEN = 0.5;
const C = srgb;
function parrotSpecies(K) {
  const spec = { cf: 0.19, p: 0.9, nU: 26, nA: 18, fr: 1,
    h: knots([0, 0.1, 0.3, 0.55, 0.78, 0.9, 0.97, 1], [0.05, 0.075, 0.14, 0.15, 0.135, 0.1, 0.06, 0.02]),
    w: knots([0, 0.15, 0.45, 0.7, 0.88, 0.97, 1], [0.025, 0.04, 0.075, 0.078, 0.06, 0.035, 0.012]),
    yc: knots([0, 0.6, 0.9, 1], [0.0, 0.004, -0.01, -0.03]),
    dorsal: [{ u0: 0.1, u1: 0.72, h: knots([0, 0.5, 1], [0.04, 0.045, 0.035]), sweep: 0.35 }],
    anal: [{ u0: 0.08, u1: 0.38, h: knots([0, 0.5, 1], [0.035, 0.045, 0.03]), sweep: 0.35 }],
    caudal: { type: 'lunate', spread: 0.17, len: 1.05 },
    pec: { u: 0.7, a: 1.8, len: 0.12, wid: 0.06, down: 0.12, out: 0.45 },
    pelvic: { u: 0.62, a: 2.8, len: 0.07, wid: 0.035, down: 0.6, out: 0.1 },
    eye: { u: 0.86, a: 1.0, r: 0.022, paint: true, iris: 0xd06a20, ring: 0x2a8a6a } };
  const green = C(0x1fa38a), teal = C(0x147a8a), salmon = C(0xe0856a), pink = C(0xf08aa0), beakC = C(0x8fe0d0), belly = C(0x7fd0c0);
  return makeFish(K, spec, (u, a, P, o) => {
    const up = Math.cos(a), y = P[1];
    mix3(green, teal, ss(0.3, 1, up) * 0.6, o); mix3(o, belly, ss(-0.2, -0.9, up) * 0.5, o);
    // big scales with salmon-pink edges
    const row = Math.floor((a / TAU) * 24), fv = (a / TAU) * 24 - row, s = u * 16 + (row % 2) * 0.5 + 1.2 * (fv - 0.5) * (fv - 0.5), f = s - Math.floor(s);
    mix3(o, salmon, ss(0.72, 0.9, f) * (1 - ss(0.9, 1, f)) * 0.75 * ss(0.1, 0.25, u) * (1 - ss(0.82, 0.88, u)), o);
    // head: pink-orange stripes round the mouth and through the eye, green between
    const hd = ss(0.8, 0.86, u);
    if (hd > 0) { const s1 = 1 - ss(0.008, 0.014, Math.abs(y - (-0.005 + (u - 0.9) * 0.3))), s2 = 1 - ss(0.008, 0.014, Math.abs(y + 0.045 + (u - 0.9) * 0.2));
      mix3(o, pink, Math.max(s1, s2) * hd, o); }
    // the beak: fused teeth, pale blue-green, at the very front
    const bk = ss(0.955, 0.975, u) * (1 - ss(0.008, 0.02, Math.abs(y + 0.03)) * 0.6);
    mix3(o, beakC, bk, o); o[4] = lerp(0.38, 0.22, bk);
    const n = vnoise(P[2] * 60, P[1] * 60); o[0] *= 0.92 + n * 0.16; o[1] *= 0.92 + n * 0.16; o[2] *= 0.92 + n * 0.16;
  }, (k, fx, fy, o) => {
    if (k === 'caudal') { const yy = Math.abs(fy * 2 - 1); mix3(green, teal, fx, o); mix3(o, pink, (1 - ss(0.04, 0.09, Math.abs(fx - 0.55 - yy * 0.2))) * 0.8, o); mix3(o, C(0x3ad0e0), ss(0.85, 0.97, yy), o); o[3] = 0.97; }
    else if (k === 'pec') { mix3(teal, C(0x5ab0e0), fy, o); mix3(o, pink, ss(0.8, 0.95, fy), o); o[3] = 0.8; }
    else { mix3(C(0xd87060), C(0x2ab0b0), ss(0.2, 0.5, fy), o); mix3(o, C(0x40c0f0), ss(0.85, 0.95, fy), o); o[3] = 0.95 - ss(0.94, 1, fy) * 0.5; }
    o[4] = 0.4;
  }, { key: 'parrotfish', max: 1, swim: [5, 1.9, 1.6, 0.055], size: [1024, 512], scales: [16, 12] });
}

export async function build(K) {
  const S_ = { n: false, nA: false };   // "rider just arrived" flags
  const st = K.stop('parrotfish'), sp = parrotSpecies(K), group = new THREE.Group(); group.name = 'parrotfish-stop';
  group.add(sp.mesh); if (sp.eyes) group.add(sp.eyes); sp.count = 1;
  // the coral it bites: the stop's action point, on the coral top (environment builds the coral there)
  const bite = st.pos.clone(); const fl = K.floor(bite.x, bite.z, 'parrotfish'); if (bite.y < fl + 0.3) bite.y = fl + 0.35;
  const sand = new Puff(K, { n: 70, color: 0xf2ecdc, size: 0.05, opacity: 0.7, spread: 0.25, rise: -0.4, life: 7 });
  const dust = new Puff(K, { n: 30, color: 0xd8d0bc, size: 0.035, opacity: 0.55, spread: 0.12, rise: 0.12, life: 2.5 });
  group.add(sand.obj, dust.obj);
  sp.mesh.boundingSphere = new THREE.Sphere(bite.clone(), 7); sp.mesh.frustumCulled = true;
  const P = new THREE.Vector3(), prev = new THREE.Vector3(), fw = new THREE.Vector3(1, 0, 0), aim = new THREE.Vector3(), d = new THREE.Vector3(), vent = new THREE.Vector3();
  const side = st.right.clone().add(st.fwd).multiplyScalar(-Math.SQRT1_2);   // round 2: on the near-left of the coral head, seen three-quarter on   // it feeds on the far side of the coral head, side-on to the rider
  // a 26 s loop: cruise in (0-6), bite x3 (6-11), back off and cruise a lazy circle (11-26) and release sand at ~15 s
  let t = 3, ph = 0, bend = 0, fired = false;
  const circleC = bite.clone().addScaledVector(side, 1.6); circleC.y += 0.5;
  function target(t, out) {
    const k = t % 26;
    if (k < 6) { const a = (k / 6) * Math.PI * 0.9 + 1.2; out.set(circleC.x + Math.cos(a) * 1.6, lerp(circleC.y, bite.y + 0.05, ss(2, 6, k)), circleC.z + Math.sin(a) * 1.6); out.lerp(aim.copy(bite).addScaledVector(side, LEN * 0.55), ss(3.5, 6, k)); return 0; }
    if (k < 11) { out.copy(bite).addScaledVector(side, LEN * 0.53); out.y += 0.03; return 1; }
    const a = ((k - 11) / 15) * TAU * 0.9 + 4.4; out.set(circleC.x + Math.cos(a) * 1.8, circleC.y + 0.3 * Math.sin((k - 11) * 0.4), circleC.z + Math.sin(a) * 1.8); out.lerp(aim.copy(bite).addScaledVector(side, LEN * 0.6), 1 - ss(11, 13, k)); return 2;
  }
  target(t, P); prev.copy(P);
  const tg = new THREE.Object3D(); group.add(tg);
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(bite, 75) }],
    actors: { parrotfish: tg },
    targets: [{ id: 'parrotfish', label: 'Parrotfish', obj: tg, radius: 0.45, range: 14 }],
    update(dt) {
      if (!group.visible) return;
      { const nr = K.near(bite, 4.5); if (nr && !S_.n) t = 2; S_.n = nr; }   // cruise in and bite as the rider arrives
      t += dt; const k = t % 26; prev.copy(P); const mode = target(t, aim.set(0, 0, 0));
      d.subVectors(aim, P); P.addScaledVector(d, Math.min(1, dt * (mode === 1 ? 3 : 0.9)));
      // heading: along the motion, but nose to the coral while biting
      if (mode === 1 || (mode === 0 && k > 4.5)) d.subVectors(bite, P); else d.subVectors(P, prev);
      if (d.lengthSq() > 1e-8) { d.normalize(); d.y = cl(d.y, -0.5, 0.5); const oy = Math.atan2(fw.x, fw.z); fw.lerp(d, Math.min(1, dt * 3)).normalize(); let dy = Math.atan2(fw.x, fw.z) - oy; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU; bend += (cl(-dy / Math.max(dt, 1e-3) * 0.05, -0.08, 0.08) - bend) * Math.min(1, dt * 6); }
      // the bite: a hard little forward jerk with a head shake, three times, a puff of coral dust each time
      let jerk = 0; if (mode === 1) { const b = (k - 6) / 5 * 3, f = b - Math.floor(b); jerk = Math.sin(Math.min(1, f / 0.35) * Math.PI) * (f < 0.35 ? 1 : 0); if (f < 0.05 && dust.age > 1.2) dust.fire(bite.x, bite.y, bite.z); }
      P.addScaledVector(fw, jerk * 0.012);
      ph += dt * (mode === 1 ? 6 + jerk * 10 : 9);
      setFishMatrix(sp, 0, P, fw, LEN, ph, mode === 1 ? 0.35 : 0.85, bend + jerk * 0.03 * Math.sin(t * 30));
      // sand: a fine white plume from the vent, a few seconds after the meal
      if (k > 15 && k < 15.3 && !fired) { fired = true; vent.copy(P).addScaledVector(fw, -LEN * 0.18); vent.y -= LEN * 0.08; sand.fire(vent.x, vent.y, vent.z); sand.U.uDir.value.copy(fw).multiplyScalar(-0.5); }
      if (k < 1) fired = false;
      if (sand.obj.visible && sand.age < 1.5) { vent.copy(P).addScaledVector(fw, -LEN * 0.18); vent.y -= LEN * 0.08; sand.obj.position.lerp(vent, 0.15); }
      sand.update(dt, K.pointScale()); dust.update(dt, K.pointScale());
      tg.position.copy(P);
    }
  };
}

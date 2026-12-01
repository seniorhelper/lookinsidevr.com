// Organ set pieces (second realism pass): each place has ONE signature you can recognise in a glance.
//   kidney = a knot of podocyte-wrapped capillary loops in the golden cup of Bowman's capsule
//   lungs  = bright, airy honeycomb of air sacs seen through the thin capillary wall
//   liver  = a sieve wall full of holes, brown liver cells right behind it, star-shaped Kupffer cells on the wall
//   brain  = a sealed glassy capillary paved with teal astrocyte end-feet, neurons as silhouettes in the indigo haze
//   muscle = a capillary running between big striated muscle fibres
// Anatomy and sources: ANATOMY-NOTES.md ("v3 pass 2"). H = helpers handed over by sets.js.
import { ringTube, curveRings, mergeGeos, blob, mergeVerts, noise3 } from './geo.js';
import { rand, seed } from './tex.js';

/* star-shaped cell: lumpy body with tapering arms. droop > 0 bends the arms toward -Y, so they hug whatever the cell sits on (+Y = away from that surface) */
export function starCell(THREE, o = {}) {
  const arms = o.arms ?? 6, len = o.len ?? 1.6, body = o.body ?? 0.6, flat = o.flat ?? 0.5, droop = o.droop ?? 0.3, w = o.w ?? 0.2, sd = o.sd ?? 1, squash = o.squash ?? 1;
  const geos = [blob(THREE, body, 2, 0.14, 1.6, sd, [1, flat, 1])];
  for (let k = 0; k < arms; k++) {
    const a = k / arms * 6.2832 + Math.sin(k * 7.3 + sd) * 0.3, L = len * (0.65 + 0.55 * Math.abs(Math.sin(k * 3.1 + sd * 2))), pts = [], bend = Math.sin(k * 5.1 + sd) * 0.5;
    for (let q = 0; q <= 5; q++) { const t = q / 5, rr = body * 0.3 + L * t, wob = (Math.sin(t * 4 + k) * 0.14 + bend * t * t) * L; pts.push([Math.cos(a) * rr - Math.sin(a) * wob, -droop * L * t * t - body * flat * 0.2, Math.sin(a) * rr + Math.cos(a) * wob]); }
    geos.push(ringTube(THREE, curveRings(THREE, pts, L / 6, t => w * (0.12 + 0.88 * Math.pow(1 - t, 1.6)) * (1 + 0.5 * Math.pow(1 - t, 6))), 7, { inward: false, around: 1, texLen: 3 }));
  }
  const g = mergeGeos(THREE, geos);
  if (squash !== 1) { g.scale(1, squash, 1); g.computeVertexNormals(); }
  return g;
}
const scaleUV = (geo, su, sv) => { const a = geo.attributes.uv.array; for (let q = 0; q < a.length; q += 2) { a[q] *= su; a[q + 1] *= sv; } return geo; };

/* ======================= KIDNEY: a glomerulus in Bowman's capsule ======================= */
export function kidney(H, i) {
  const { THREE, C, P, rAt, R, V, group, add, extTube, drift, tgt, tissue, U, T, qq, m4, sv, qY, basisAt, B2 } = H;
  seed(707); const g = group(i);
  basisAt(i, 0, B2); const X = B2.X.clone(), Y = B2.Y.clone(), Tn = B2.T.clone();
  // the tuft (ball of loops) sits beside the ride path: our own capillary is one of its outer loops, with the open cup on the other side
  const cen = P(i, 0, -7.6, -5.6), RC = 21, RT = 8.2;
  const path = []; for (let dm = -32; dm <= 32; dm += 1) path.push(P(i, dm, 0, 0));
  const pd = V();
  const pathDist = p => { let b = 1e9, bq = 0; for (let q = 0; q < path.length; q++) { const d = path[q].distanceToSquared(p); if (d < b) { b = d; bq = q; } } pd.copy(path[bq]); return Math.sqrt(b); };
  const clear = (p, keep) => { const d = pathDist(p); if (d < keep) p.addScaledVector(V().subVectors(p, pd).normalize(), keep - d); return p; };

  // Bowman's capsule: the cup. Holes where our capillary goes in and out (the vascular pole) and where the filtered fluid drains (the urinary pole).
  const capMat = tissue(THREE, U, { map: T.endo.map, nmap: T.endo.nmap, color: 0xffe8b8, rough: 0.42, sss: 0xffd070, sssAmt: 1.0, thin: 0.6,
    rim: 0.3, rimCol: 0xfff0c8, holes: true, caustic: true, causAmt: 0.55, causScale: [3, 2], side: THREE.BackSide, env: 0.9 });
  let hk = 0;
  for (const sgn of [-1, 1]) { let lo = 0, hi = 36 * sgn; for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (P(i, mid, 0, 0).distanceTo(cen) < RC) lo = mid; else hi = mid; } const h = P(i, lo, 0, 0); capMat.userData.holes[hk++].set(h.x, h.y, h.z, rAt(i, lo) + 0.9); }
  const dU = V().copy(X).multiplyScalar(0.72).addScaledVector(Y, 0.6).addScaledVector(Tn, 0.34).normalize(), hU = V().copy(cen).addScaledVector(dU, RC);
  capMat.userData.holes[hk++].set(hU.x, hU.y, hU.z, 4.55);
  const capsule = new THREE.Mesh(scaleUV(new THREE.SphereGeometry(RC, 48, 30), 7, 4), capMat); capsule.position.copy(cen); add(g, capsule);
  // the start of the kidney tubule, leading away from the cup
  { const pts = [0, 7, 15, 24].map(d => V().copy(cen).addScaledVector(dU, RC - 0.55 + d).addScaledVector(Tn, d * d * 0.012).toArray());
    const tub = ringTube(THREE, curveRings(THREE, pts, 1.2, t => 4.75 - 1.2 * t), 24, { inward: true, around: 3, texLen: 7, disp: (q, a, Rg) => 1 + 0.05 * Math.sin(a * 9 + Rg.s * 0.7) });
    add(g, new THREE.Mesh(tub, tissue(THREE, U, { map: T.endo.map, nmap: T.endo.nmap, color: 0xd89858, rough: 0.6, sss: 0xff9040, sssAmt: 0.9, thin: 0.5, rim: 0.3, rimCol: 0xffd8a0, env: 0.6 }))); }

  // the glomerular tuft: capillary loops knotted into a ball, every loop coated in interlocking podocyte feet
  const loops = [], onLoop = [], d = V();
  for (let k = 0; k < 19; k++) {
    d.set(rand() - .5, rand() - .5, rand() - .5).normalize(); const pts = [], ph = rand() * 6;
    for (let q = 0; q <= 8; q++) {
      d.x += R(-0.42, 0.42); d.y += R(-0.42, 0.42); d.z += R(-0.42, 0.42); d.normalize();
      const p = clear(V().copy(cen).addScaledVector(d, RT * (0.5 + 0.5 * Math.pow(Math.sin(q * 0.9 + ph), 2))), 4.9);
      pts.push(p.toArray()); if (q > 0 && q < 8) onLoop.push(p);
    }
    loops.push(extTube(pts, t => 1.3 + 0.1 * Math.sin(t * 19 + k), 14, 0.6));
  }
  const loopMat = tissue(THREE, U, { map: T.podo.map, nmap: T.podo.nmap, normal: 1.1, color: 0xffffff, rough: 0.5, sss: 0xff4a28, sssAmt: 1.25, thin: 0.9,
    rim: 0.35, rimCol: 0xffe8c8, env: 0.7 });
  add(g, new THREE.Mesh(mergeGeos(THREE, loops), loopMat));
  // podocyte cell bodies: each sits on a loop and sends arms down around it
  const podMat = tissue(THREE, U, { color: 0xf4dfc0, rough: 0.55, sss: 0xffa070, sssAmt: 0.9, thin: 0.5, rim: 0.35, rimCol: 0xfff0d8, env: 0.7 });
  const pods = [];
  for (let k = 0; k < onLoop.length && pods.length < 40; k += 3) { const p = onLoop[k], n = V().subVectors(p, cen).normalize(), w = V().copy(p).addScaledVector(n, 1.6); if (pathDist(w) > 4.4) pods.push({ w, n }); }
  const pm = new THREE.InstancedMesh(starCell(THREE, { arms: 6, len: 2.0, body: 0.72, flat: 0.75, droop: 0.55, w: 0.34, sd: 5 }), podMat, pods.length);
  pods.forEach((p, k) => { qq.setFromUnitVectors(qY, p.n); H.q2.setFromAxisAngle(qY, rand() * 6.28); qq.multiply(H.q2); const s = R(0.85, 1.15); m4.compose(p.w, qq, sv.set(s, s, s)); pm.setMatrixAt(k, m4); });
  add(g, pm);
  // filtrate: clear fluid squeezed out of the loops, drifting across the cup toward the drain
  const fs = [], fe = [], fc = [], straw = new THREE.Color(0x9a8450);
  for (let k = 0; k < 260; k++) { const p = onLoop[Math.floor(rand() * onLoop.length)], n = V().subVectors(p, cen).normalize();
    fs.push(V().copy(p).addScaledVector(n, 1.6)); fe.push(V().copy(hU).addScaledVector(dU, -R(0, 5)).add(V().set(R(-3, 3), R(-3, 3), R(-3, 3)))); fc.push(straw); }
  g.add(drift(fs, fe, fc, 0.05, 0.03));
  tgt(V().copy(cen).addScaledVector(V().subVectors(P(i, 2, 0, 0), cen).normalize(), 3), g, { tag: 'organ', label: 'Kidney filter (glomerulus)', fact: 'Each kidney has about a million of these filters, called nephrons.', radius: 4.5 });
  if (pods.length) { let bp = pods[0], ref = P(i, 5, 0, 0); pods.forEach(p => { if (p.w.distanceTo(ref) < bp.w.distanceTo(ref)) bp = p; });
    tgt(bp.w.clone(), g, { tag: 'organ', label: 'Podocyte (foot cell)', fact: 'Podocytes wrap their finger-like feet around the filter capillaries. Fluid leaves the blood through tiny slits between the feet.', radius: 1.7 }); }
  tgt(V().copy(hU).addScaledVector(dU, -1), g, { tag: 'organ', label: "Bowman's capsule drain", fact: "The filtered fluid collects in this cup, called Bowman's capsule, then drains into a long tube.", radius: 4 });
  return { group: g, anchor: P(i, 3, 6, 9) };
}

/* ======================= LUNGS: the capillary runs in the thin wall between air sacs ======================= */
export function lungs(H, i) {
  const { THREE, P, rAt, R, V, group, add, drift, tgt, tissue, U, T, qq, m4, sv, qY, basisAt, B2 } = H;
  seed(404); const g = group(i);
  // each air sac is drawn as its inner surface only: from our capillary you look straight into bright, hollow cups (one opaque layer, no blended shells)
  const sacs = [];
  const push = (dm, a, r, D) => { const x = Math.cos(a) * D, y = Math.sin(a) * D; sacs.push({ dm, x, y, r, w: P(i, dm, x, y), ax: P(i, dm, 0, 0) }); };
  for (let c = 0; c < 9; c++) for (let j = 0; j < 3; j++) { const r = R(5.6, 8.4); push(-25 + c * 6.3 + j * 2.1 + R(-0.8, 0.8), c * 1.05 + j * 2.094 + R(-0.25, 0.25), r, r + Math.max(rAt(i, -25 + c * 6.3), 2.5) + 0.75 + R(0, 0.7)); }
  for (let c = 0; c < 13; c++) { const r = R(6, 9); push(-26 + c * 4.4 + R(-1, 1), c * 2.4 + 1.05 + R(-0.3, 0.3), r, r + R(11, 15)); }
  const alvMat = tissue(THREE, U, { map: T.net.map, nmap: T.net.nmap, normal: 0.8, color: 0xffffff, rough: 0.3, env: 1.0, sss: 0xff9a8c, sssAmt: 1.25, thin: 0.85, glow: 0x3c3034,
    rim: 0.55, rimCol: 0xe6f0ff, side: THREE.BackSide });
  const sacG = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7);   // a sphere made from a cube: six even texture patches, no pinched poles
  { const sp = sacG.attributes.position, sn = sacG.attributes.normal; for (let q = 0; q < sp.count; q++) { sv.set(sp.getX(q), sp.getY(q), sp.getZ(q)).normalize(); sp.setXYZ(q, sv.x, sv.y, sv.z); sn.setXYZ(q, sv.x, sv.y, sv.z); } }
  const am = new THREE.InstancedMesh(sacG, alvMat, sacs.length);
  sacs.forEach((s, k) => { qq.setFromAxisAngle(sv.set(rand() - .5, rand() - .5, rand() - .5).normalize(), rand() * 6);
    m4.compose(s.w, qq, sv.set(s.r * R(0.92, 1.1), s.r * R(0.92, 1.1), s.r * R(0.92, 1.1))); am.setMatrixAt(k, m4); });
  add(g, am);
  // macrophages ("dust cells") crawling on the far wall of some sacs
  const macMat = tissue(THREE, U, { color: 0xe8dcc8, rough: 0.6, sss: 0xffb0a0, sssAmt: 0.8, thin: 0.5, rim: 0.35, rimCol: 0xffffff, env: 0.6 });
  const macs = [];
  for (let k = 1; k < 27 && macs.length < 7; k += 4) { const s = sacs[k], out = V().subVectors(s.w, s.ax).normalize().add(V().set(R(-0.5, 0.5), R(-0.5, 0.5), R(-0.5, 0.5))).normalize(); macs.push({ w: V().copy(s.w).addScaledVector(out, s.r * 0.86), n: out.clone().negate() }); }
  const mm = new THREE.InstancedMesh(starCell(THREE, { arms: 6, len: 1.3, body: 0.75, flat: 0.6, droop: 0.12, w: 0.3, sd: 8, squash: 0.7 }), macMat, macs.length);
  macs.forEach((m, k) => { qq.setFromUnitVectors(qY, m.n); m4.compose(m.w, qq, sv.set(1, 1, 1)); mm.setMatrixAt(k, m4); });
  add(g, mm);
  // oxygen in (pale blue-white), carbon dioxide out (dim violet)
  const st = [], en = [], co = [], o2 = new THREE.Color(0xc8f2ff), co2 = new THREE.Color(0x8a6aa0);
  for (let k = 0; k < 300; k++) { const s = sacs[Math.floor(rand() * 27)], dir = V().subVectors(s.ax, s.w).normalize();
    const surf = V().copy(s.w).addScaledVector(dir, s.r * R(0.55, 0.98)).add(V().set(R(-2, 2), R(-2, 2), R(-2, 2))), core = V().copy(s.ax).add(V().set(R(-1.2, 1.2), R(-1.2, 1.2), R(-1.2, 1.2)));
    if (k < 220) { st.push(surf); en.push(core); co.push(o2); } else { st.push(core); en.push(surf); co.push(co2); } }
  g.add(drift(st, en, co, 0.085, 0.085));
  { let bs = sacs[0]; for (let k = 0; k < 27; k++) if (Math.abs(sacs[k].dm - 7) < Math.abs(bs.dm - 7)) bs = sacs[k];
    tgt(bs.w.clone(), g, { tag: 'organ', label: 'Lung air sac (alveolus)', fact: 'Oxygen passes into your blood through walls far thinner than a human hair.', radius: bs.r * 0.8 }); }
  if (macs.length) tgt(macs[Math.min(2, macs.length - 1)].w.clone(), g, { tag: 'organ', label: 'Dust cell (macrophage)', fact: 'Macrophages crawl over your air sacs and swallow dust and germs that you breathe in.', radius: 1.8 });
  return { group: g, anchor: P(i, 8, -8, 12) };
}

/* ======================= LIVER: a sinusoid, the leaky sieve between blood and liver cells ======================= */
export function liver(H, i) {
  const { THREE, P, rAt, R, V, group, add, tgt, tissue, U, T, qq, m4, sv, qY, basisAt, B2 } = H;
  seed(606); const g = group(i);
  // hepatocytes: big many-sided cells packed in a one-cell-thick sleeve right behind the sieve wall (the narrow gap between is the space of Disse)
  const cubeG = (() => { let gg = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4).toNonIndexed(); gg = mergeVerts(THREE, gg); const p = gg.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), l = Math.hypot(x, y, z), n = noise3(x * 3, y * 3, z * 3) - 0.5; const f = 0.5; p.setXYZ(k, (x + (x / l * 0.62 - x) * f) * (1 + n * 0.1), (y + (y / l * 0.62 - y) * f) * (1 + n * 0.1), (z + (z / l * 0.62 - z) * f) * (1 + n * 0.1)); } gg.computeVertexNormals(); return gg; })();
  const hepMat = tissue(THREE, U, { nmap: T.marrow.nmap, normal: 0.9, color: 0xffffff, rough: 0.6, sss: 0xc86a28, sssAmt: 0.45, thin: 0.5, rim: 0.15, rimCol: 0xd8a070, env: 0.5 });
  const hp = [0x7c4426, 0x6c3820, 0x8a4e2a, 0x603018, 0x7a4a22].map(c => new THREE.Color(c));
  const cells = [], NA = 9;
  for (let row = 0, dm = -23; dm <= 26; dm += 3.35, row++) for (let a = 0; a < NA; a++) cells.push({ dm: dm + R(-0.2, 0.2), a: (a + (row % 2) * 0.5) / NA * 6.2832 + R(-0.05, 0.05), rho: rAt(i, dm) + 2.45 + R(-0.12, 0.25) });
  const hm = new THREE.InstancedMesh(cubeG, hepMat, cells.length), mb = new THREE.Matrix4(), rd = V(), tg = V();
  cells.forEach((c, k) => { const w = P(i, c.dm, Math.cos(c.a) * c.rho, Math.sin(c.a) * c.rho); basisAt(i, c.dm, B2);
    rd.copy(B2.X).multiplyScalar(Math.cos(c.a)).addScaledVector(B2.Y, Math.sin(c.a)); tg.crossVectors(B2.T, rd);
    mb.makeBasis(rd, tg, B2.T); qq.setFromRotationMatrix(mb); m4.compose(w, qq, sv.set(R(3.0, 3.4), c.rho * 6.2832 / NA / 1.08, R(3.0, 3.3))); hm.setMatrixAt(k, m4); hm.setColorAt(k, hp[Math.floor(rand() * hp.length)]); });
  add(g, hm);
  // Kupffer cells: star-shaped macrophages that live on the inside of the sinusoid wall
  const kupMat = tissue(THREE, U, { color: 0xf2e2e6, rough: 0.55, sss: 0xffa0b8, sssAmt: 0.9, thin: 0.5, rim: 0.45, rimCol: 0xffffff, env: 0.7 });
  const NK = 8, kup = new THREE.InstancedMesh(starCell(THREE, { arms: 7, len: 1.7, body: 0.7, flat: 0.62, droop: -0.07, w: 0.36, sd: 3, squash: 0.62 }), kupMat, NK), n = V(); let hero = null;
  for (let k = 0; k < NK; k++) { const dm = -20 + k * 5.6 + R(-1.5, 1.5), a = k * 2.3 + R(-0.4, 0.4), rr = rAt(i, dm) - 0.34; const w = P(i, dm, Math.cos(a) * rr, Math.sin(a) * rr); n.subVectors(P(i, dm, 0, 0), w).normalize();
    qq.setFromUnitVectors(qY, n); H.q2.setFromAxisAngle(qY, rand() * 6.28); qq.multiply(H.q2); m4.compose(w, qq, sv.set(1, 1, 1)); kup.setMatrixAt(k, m4); if (k === 4) hero = w.clone(); }
  add(g, kup);
  tgt(P(i, 3, Math.cos(0.5) * (rAt(i, 3) + 1.2), Math.sin(0.5) * (rAt(i, 3) + 1.2)), g, { tag: 'organ', label: 'Liver cells (hepatocytes)', fact: 'The liver can regrow lost tissue. It is one of the few organs that can regenerate.', radius: 1.8 });
  if (hero) tgt(hero, g, { tag: 'organ', label: 'Kupffer cell', fact: "Kupffer cells are the liver's clean-up crew. They catch germs and worn-out red blood cells.", radius: 1.3 });
  return { group: g, anchor: P(i, 12, 0, 7) };
}

/* ======================= BRAIN: a sealed capillary (blood-brain barrier), astrocyte end-feet, neurons in the haze ======================= */
export function brain(H, i) {
  const { THREE, P, rAt, R, V, group, add, extTube, drift, tgt, tissue, U, T, qq, m4, sv, qY, basisAt, B2 } = H;
  seed(505); const g = group(i, 20);
  // end-feet: flat pads plastered on the outside of the capillary, covering most of it
  const astMat = tissue(THREE, U, { color: 0x86cdb8, rough: 0.5, sss: 0x40e8b8, sssAmt: 0.8, thin: 0.6, rim: 0.45, rimCol: 0xc8fff0, env: 0.7, emissive: 0x04201a });
  const pads = [], n = V();
  for (let row = 0, dm = -23; dm <= 23; dm += 1.5, row++) for (let a = 0; a < 8; a++) { if (rand() < 0.16) continue;
    const ang = (a + (row % 2) * 0.5) / 8 * 6.2832 + R(-0.1, 0.1), d2 = dm + R(-0.2, 0.2), rr = rAt(i, d2) + 0.2; basisAt(i, d2, B2);
    n.copy(B2.X).multiplyScalar(Math.cos(ang)).addScaledVector(B2.Y, Math.sin(ang)); pads.push({ w: P(i, d2, Math.cos(ang) * rr, Math.sin(ang) * rr), n: n.clone(), s: R(0.66, 0.9) }); }
  // one pad: a soft low dome with a round outline (lathe), so no facets show
  const padG = new THREE.LatheGeometry([[0.001, 0.26], [0.45, 0.23], [0.8, 0.14], [1.0, 0.02], [0.85, -0.06], [0.001, -0.06]].map(q => new THREE.Vector2(q[0], q[1])), 20);
  const pm = new THREE.InstancedMesh(padG, astMat, pads.length);
  pads.forEach((p, k) => { qq.setFromUnitVectors(qY, p.n); H.q2.setFromAxisAngle(qY, rand() * 6.28); qq.multiply(H.q2); m4.compose(p.w, qq, sv.set(p.s, 1, p.s * R(0.8, 1.15))); pm.setMatrixAt(k, m4); });
  add(g, pm);
  // astrocytes: star-shaped cells a little way out, each reaching to the vessel with several stalks that end in those pads
  const asts = [], stalks = [];
  for (let k = 0; k < 7; k++) { const dm = -21 + k * 7 + R(-1.5, 1.5), a = k * 2.5 + R(-0.4, 0.4), D = R(6.6, 8.6), c = P(i, dm, Math.cos(a) * D, Math.sin(a) * D); asts.push(c);
    pads.map(p => [p, p.w.distanceTo(c)]).sort((x, y) => x[1] - y[1]).slice(0, 5).forEach(([p]) => {
      const mid = V().lerpVectors(c, p.w, 0.55).add(V().set(R(-0.6, 0.6), R(-0.6, 0.6), R(-0.6, 0.6))), end = V().copy(p.w).addScaledVector(p.n, 0.1);
      stalks.push(extTube([c.toArray(), mid.toArray(), end.toArray()], t => 0.13 + 0.12 * (1 - t) + 0.3 * Math.pow(t, 6), 6, 0.6)); }); }
  add(g, new THREE.Mesh(mergeGeos(THREE, stalks), astMat));
  const sm2 = new THREE.InstancedMesh(starCell(THREE, { arms: 9, len: 3.0, body: 0.8, flat: 0.9, droop: 0.05, w: 0.26, sd: 11 }), astMat, asts.length);
  asts.forEach((c, k) => { qq.setFromAxisAngle(sv.set(rand() - .5, rand() - .5, rand() - .5).normalize(), rand() * 6); m4.compose(c, qq, sv.set(1, 1, 1)); sm2.setMatrixAt(k, m4); });
  add(g, sm2);
  // neurons: far enough out that the haze turns them into soft silhouettes; slow signals travel along them
  const geos = [], sparks = [];
  const walk = (start, dir0, nn, step, wob) => { const pts = [start.toArray()], p = start.clone(), d = dir0.clone(); for (let k = 0; k < nn; k++) { d.x += R(-wob, wob); d.y += R(-wob, wob); d.z += R(-wob, wob); d.normalize(); p.addScaledVector(d, step); pts.push(p.toArray()); } return pts; };
  for (let nI = 0; nI < 6; nI++) {
    const dm = -22 + nI * 8.8 + R(-2, 2), a = nI * 2.4 + 0.8 + R(-0.5, 0.5), D = R(12, 16.5);
    const c = P(i, dm, Math.cos(a) * D, Math.sin(a) * D), ph = rand();
    const soma = blob(THREE, 1.7, 2, 0.12, 1.8, nI * 1.3, [1, 1.35, 1]);
    soma.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(qq.setFromAxisAngle(sv.set(rand() - .5, rand() - .5, rand() - .5).normalize(), rand() * 3)).setPosition(c));
    soma.setAttribute('aSig', new THREE.BufferAttribute(new Float32Array(soma.attributes.position.count * 2).map((v, q) => q % 2 ? ph : 0), 2));
    geos.push(soma);
    if (nI === 3) tgt(c.clone(), g, { tag: 'organ', label: 'Brain neuron', fact: 'Your brain has about 86 billion neurons, the nerve cells that send signals.', radius: 2.6 });
    for (let k = 0; k < 5; k++) {
      const d0 = V().set(rand() - .5, rand() - .5, rand() - .5).normalize();
      const pts = walk(V().copy(c).addScaledVector(d0, 1.1), d0, 6, R(1.6, 2.4), 0.5);
      geos.push(extTube(pts, t => 0.46 * (1 - t) + 0.06, 6, 0.7, [0, ph + k * 0.13]));
      const mid = V().fromArray(pts[3]), d1 = V().set(rand() - .5, rand() - .5, rand() - .5).normalize();
      const sub = walk(mid, d1, 4, 1.5, 0.6); geos.push(extTube(sub, t => 0.22 * (1 - t) + 0.05, 5, 0.7, [5, ph + k * 0.21]));
      sparks.push(V().fromArray(pts[pts.length - 1]), V().fromArray(sub[sub.length - 1]));
    }
    const ad = V().copy(c).sub(P(i, dm, 0, 0)).normalize().addScaledVector(V().set(rand() - .5, rand() - .5, rand() - .5), 0.8).normalize();
    geos.push(extTube(walk(V().copy(c).addScaledVector(ad, 1.2), ad, 8, 3.6, 0.22), t => 0.26 + 0.03 * Math.sin(t * 60), 6, 0.8, [0, ph]));
  }
  const neuMat = tissue(THREE, U, { color: 0x7a68a8, rough: 0.5, sss: 0x8050ff, sssAmt: 0.7, thin: 0.6, rim: 0.7, rimCol: 0xc8b0ff, signal: true, sigCol: 0x7fe8ff, env: 0.5, emissive: 0x140a26 });
  add(g, new THREE.Mesh(mergeGeos(THREE, geos), neuMat));
  g.add(drift(sparks, sparks, sparks.map(() => new THREE.Color(rand() < 0.5 ? 0x8ff0ff : 0xffd27f)), 0.2, 0.06));
  { let bp = pads[0], ref = P(i, 4, 2, 2.2); pads.forEach(p => { if (p.w.distanceTo(ref) < bp.w.distanceTo(ref)) bp = p; });
    tgt(bp.w.clone(), g, { tag: 'organ', label: 'Astrocyte end-foot', fact: 'Star-shaped cells called astrocytes wrap their "feet" around brain capillaries. They are part of the blood-brain barrier.', radius: 1.3 }); }
  return { group: g, anchor: P(i, 6, 9, -7) };
}

/* ======================= MUSCLE (leg): a capillary running between striated muscle fibres ======================= */
export function muscle(H, i) {
  const { THREE, C, P, rAt, R, V, group, add, extTube, tgt, tissue, U, T, qq, m4, sv, qY, basisAt, B2, extMat } = H;
  seed(1111); const g = group(i), ext = C.SET[i].ext, fib = [], nuc = [], caps = [];
  const NF = 6, RF = 2.05;
  for (let k = 0; k < NF; k++) { const a = k / NF * 6.2832 + 0.3, D = Math.max(rAt(i, 0), 0.8) + RF + 0.55 + (k % 2) * 0.35, pts = [];
    for (let q = 0; q <= 6; q++) { const dm = -ext - 2 + (2 * ext + 4) * q / 6; pts.push(P(i, dm, Math.cos(a) * D, Math.sin(a) * D).toArray()); }
    const tube = extTube(pts, () => RF, 16, 0.9); scaleUV(tube, 6 / 4.5, 3); fib.push(tube);
    // nuclei sit flattened at the edge of each fibre, just under its skin
    for (let q = 0; q < 5; q++) { const dm = R(-ext, ext), aa = a + Math.PI + R(-0.9, 0.9), c = P(i, dm, Math.cos(a) * D + Math.cos(aa) * RF * 0.98, Math.sin(a) * D + Math.sin(aa) * RF * 0.98);
      basisAt(i, dm, B2); nuc.push({ w: c, t: B2.T.clone() }); }
    if (k % 3 === 0) { const a2 = a + 0.52, D2 = D + 1.7, p2 = []; for (let q = 0; q <= 6; q++) { const dm = -ext + 2 * ext * q / 6; p2.push(P(i, dm, Math.cos(a2) * D2, Math.sin(a2) * D2 + 0.2 * Math.sin(q * 1.9)).toArray()); } caps.push(extTube(p2, () => 0.42, 7, 1.0)); }
  }
  const fibMat = tissue(THREE, U, { map: T.stri.map, nmap: T.stri.nmap, normal: 0.8, color: 0xffffff, rough: 0.5, sss: 0xd02820, sssAmt: 0.8, thin: 0.5, rim: 0.25, rimCol: 0xffc8b8, env: 0.7 });
  add(g, new THREE.Mesh(mergeGeos(THREE, fib), fibMat));
  add(g, new THREE.Mesh(mergeGeos(THREE, caps), extMat));
  const nucMat = tissue(THREE, U, { color: 0x8a5a9a, rough: 0.5, sss: 0x9050c0, sssAmt: 0.7, rim: 0.3, rimCol: 0xd0a0ff, env: 0.6 });
  const nm = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.06, 1.5, 2.2, [0.12, 1, 0.34]), nucMat, nuc.length);
  nuc.forEach((q, k) => { qq.setFromUnitVectors(qY, q.t); m4.compose(q.w, qq, sv.set(0.7, R(0.55, 0.75), 0.7)); nm.setMatrixAt(k, m4); });
  add(g, nm);
  tgt(P(i, 2, Math.cos(0.3) * 2.2, Math.sin(0.3) * 2.2), g, { tag: 'organ', label: 'Muscle fibre', fact: 'Muscle fibres look striped under a microscope. Tiny capillaries run alongside them to bring oxygen.', radius: 1.6 });
  return { group: g, anchor: P(i, 5, 0, 5) };
}

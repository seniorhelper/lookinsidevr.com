// Blood: tumbling biconcave red cells, crawling white cells, platelets, a single-file "train" that squeezes through
// the capillaries, and a faint plasma haze. All InstancedMesh / Points. Nothing pops: cells fade in and out by size at the
// ends of their window, and the detail swap happens far away in the haze with hysteresis.
import { rbcGeo, blob, noise3 } from './geo.js';
import { tissue } from './mats.js';

export function makeBlood(C) {
  const { THREE, scene, U, radS, route, oxyKS, kindAt, softDot, quality } = C;
  // blood lives in a window around the rider, measured along the route actually being ridden (route.rel / relFrame)
  const RS = { k: 0, s: 0 };
  const radAtD = d => { route.rel(d, RS); return radS(RS.k, RS.s); };
  const oxyAtD = (d, out) => { route.rel(d, RS); return oxyKS(RS.k, RS.s, out); };
  // veins sag into an oval (the wall's short axis is 0.8 of its radius), so everything keeps inside the short axis there
  const ovalAt = (it, d, dt) => { route.rel(d, RS); it.ov += ((kindAt(RS.k, RS.s) === 'vein' ? 0.8 : 1) - it.ov) * Math.min(1, dt * 1.5); return it.ov; };
  const mkF = () => ({ pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() });
  const q = Math.max(0.5, Math.min(1, quality));
  const TOTAL = Math.round(260 * q), NEAR = Math.min(TOTAL, 120), FAR = TOTAL, BACK = 24, FWD = 62, WIN = BACK + FWD;

  // thickness map for the disc: thin centre glows when back-lit, thick rim stays deep red
  const tw = 4, th = 64, td = new Uint8Array(tw * th * 4);
  for (let y = 0; y < th; y++) { const v = y / (th - 1), a = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * v), 0.7); for (let x = 0; x < tw; x++) { const o = (y * tw + x) * 4; td[o] = td[o + 1] = td[o + 2] = 255; td[o + 3] = a * 255; } }
  const thick = new THREE.DataTexture(td, tw, th, THREE.RGBAFormat); thick.needsUpdate = true; thick.magFilter = thick.minFilter = THREE.LinearFilter;

  // soft, slightly waxy membrane: a thin wet film, not a plastic shell
  const rbcMat = tissue(THREE, U, { map: thick, rough: 0.48, clearcoat: 0.3, ccRough: 0.3, sss: 0xff2a14, sssAmt: 0.8, thin: 0.95, thinTint: 0.8, rim: 0.18, rimCol: 0xff8a70, env: 0.8 });
  const near = new THREE.InstancedMesh(rbcGeo(THREE, 0.5, 6, 18), rbcMat, NEAR);
  const far = new THREE.InstancedMesh(rbcGeo(THREE, 0.5, 5, 12), rbcMat, FAR);
  // in a capillary the cells fold into a cup ("parachute") shape: bend the disc so its rim trails behind
  const PSEG = 30, para = rbcGeo(THREE, 0.5, 10, PSEG), pp0 = para.attributes.position;
  for (let k = 0; k < pp0.count; k++) { const x = pp0.getX(k), z = pp0.getZ(k), r2 = (x * x + z * z) / 0.25; pp0.setY(k, pp0.getY(k) - 0.34 * r2 + 0.05 * r2 * Math.sin(Math.atan2(z, x) * 2)); }
  para.computeVertexNormals();
  { const nn = para.attributes.normal, row = pp0.count / (PSEG + 1);   // weld the lathe seam so the shading has no line
    for (let j = 0; j < row; j++) { const a = j, b = PSEG * row + j, x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l); } }
  const train = new THREE.InstancedMesh(para, rbcMat, 12);
  [near, far, train].forEach(m => { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 0, 0)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); });

  // white blood cells: bigger, pale and ruffled, with the lobed nucleus showing through as a mauve shadow
  const NW = 6, wg = blob(THREE, 1.0, 3, 0.2, 3.4, 3.3), wp = wg.attributes.position, wc = new Float32Array(wp.count * 3);
  for (let k = 0; k < wp.count; k++) { const x = wp.getX(k), y = wp.getY(k), z = wp.getZ(k);
    const n = noise3(x * 1.3 + 4, y * 1.3, z * 1.3), m = Math.min(1, Math.max(0, (n - 0.5) / 0.14)), g = 0.94 + 0.06 * noise3(x * 6, y * 6, z * 6);
    wc[k * 3] = (0.86 - 0.34 * m) * g; wc[k * 3 + 1] = (0.78 - 0.42 * m) * g; wc[k * 3 + 2] = (0.82 - 0.24 * m) * g; }
  wg.setAttribute('color', new THREE.BufferAttribute(wc, 3));
  const wbcMat = tissue(THREE, U, { vertexColors: true, color: 0xffffff, rough: 0.62, clearcoat: 0.25, ccRough: 0.4,
    sss: 0xffb0c0, sssAmt: 0.9, thin: 0.5, rim: 0.4, rimCol: 0xfff0f8, env: 0.7 });
  const wbc = new THREE.InstancedMesh(wg, wbcMat, NW); wbc.frustumCulled = false; wbc.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(wbc);
  const wbcT = [];
  if (C.game) for (let i = 0; i < NW; i++) { const o = new THREE.Object3D(); scene.add(o); wbcT.push(o);
    C.targets.push({ obj: o, opt: { tag: 'wbc', label: 'White blood cell', fact: 'White blood cells are part of your immune system. They help your body fight infections.', radius: 1.2 } }); }
  const pltMat = tissue(THREE, U, { color: 0xe8d6b0, rough: 0.5, sss: 0xffa040, sssAmt: 0.6, rim: 0.3, rimCol: 0xffe0a0, env: 0.8 });
  const pg = blob(THREE, 1, 1, 0.22, 1.8, 7.1, [0.2, 0.07, 0.16]);
  const plt = new THREE.InstancedMesh(pg, pltMat, Math.round(64 * q)); plt.frustumCulled = false; plt.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(plt);

  // plasma haze: a few soft straw-coloured motes wrapped around the camera in the shader (no per-frame buffer writes, small on screen)
  const MOTES = Math.round(420 * q), HALF = 13;
  const mp = new Float32Array(MOTES * 3); for (let i = 0; i < mp.length; i++) mp[i] = (Math.random() * 2 - 1) * HALF;
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const mm = new THREE.PointsMaterial({ map: softDot, color: 0xffd9a0, size: 0.09, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const uCam = { value: new THREE.Vector3() };
  mm.onBeforeCompile = sh => { sh.uniforms.uCam = uCam; sh.uniforms.uHalf = { value: HALF };
    sh.vertexShader = 'uniform vec3 uCam; uniform float uHalf;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = mod(position - uCam + uHalf, 2.0*uHalf) - uHalf + uCam;'); };
  mm.customProgramCacheKey = () => 'bodyMotes';
  const motes = new THREE.Points(mg, mm); motes.frustumCulled = false; scene.add(motes);

  // tiny fat droplets (chylomicrons): after a meal, fat from the gut reaches the blood through the lymph, which empties into the big veins near the top
  // of the chest. So they show up in the superior vena cava (ANATOMY-NOTES.md), as pale yellow specks in the plasma.
  const FATN = Math.round(170 * q), fp = new Float32Array(FATN * 3); for (let i = 0; i < fp.length; i++) fp[i] = (Math.random() * 2 - 1) * HALF;
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const fm = new THREE.PointsMaterial({ map: softDot, color: 0xffeeb0, size: 0.17, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
  fm.onBeforeCompile = mm.onBeforeCompile; fm.customProgramCacheKey = () => 'bodyMotes';
  const fat = new THREE.Points(fg, fm); fat.frustumCulled = false; fat.visible = false; scene.add(fat);
  const svcK = C.IX.svc; let fatA = 0;

  // the hero moment: in the small veins just past an organ, one white cell rolls along the wall, flattens, and squeezes out between two wall cells
  const sm0 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const heroes = [];
  [['kidney', 134], ['liver', 141], ['arm', 88.5], ['leg', 177], ['marrow', 91], ['brain', 82]].forEach(([id, sS]) => {
    const k = C.IX[id], g = C.SG[k]; if (k === undefined || sS > g.len - 29 || kindAt(k, sS) !== 'vein') return;
    const b = C.mkB(); C.basisS(k, sS, b);
    heroes.push({ k, sS, p0: b.p.clone(), rd: b.X.clone(), tg: b.Y.clone(), T: b.T.clone(), wallR: radS(k, sS), qb: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b.X, b.Y, b.T)),
      ql: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b.Y, b.T, b.X)) });
  });
  const heroM = new THREE.InstancedMesh(wg, wbcMat, Math.max(1, heroes.length)); heroM.frustumCulled = false; heroM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(heroM);
  const lipMat = tissue(THREE, U, { color: 0xd8a0b0, rough: 0.4, sss: 0xc03060, sssAmt: 0.9, thin: 0.6, rim: 0.4, rimCol: 0xffd0e0, env: 0.8 });
  const lipM = new THREE.InstancedMesh(new THREE.TorusGeometry(0.66, 0.2, 7, 18), lipMat, Math.max(1, heroes.length)); lipM.frustumCulled = false; lipM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(lipM);
  heroM.count = lipM.count = heroes.length;
  heroes.forEach(h => { if (C.game) C.targets.push({ pos: h.p0.clone().addScaledVector(h.rd, h.wallR - 0.7), opt: { tag: 'wbc', label: 'White cell squeezing out', fact: 'White blood cells can squeeze out between the cells of a vessel wall to reach germs in the tissue outside.', radius: 1.3 } }); });
  const hq = new THREE.Quaternion(), YA = new THREE.Vector3(0, 1, 0);

  const mkItem = (big) => ({ d: Math.random() * WIN - BACK, fr: Math.sqrt(Math.random()), a: Math.random() * 6.283, v: 0.85 + Math.random() * 0.35, nf: false, ov: 1,
    ax: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), ang: Math.random() * 6, sp: (0.25 + Math.random() * 0.6) * (big ? 1 : 2) });
  const cells = []; for (let i = 0; i < TOTAL; i++) cells.push(mkItem(true));
  const plts = []; for (let i = 0; i < plt.count; i++) plts.push(mkItem(false));
  const wbcs = []; for (let i = 0; i < NW; i++) wbcs.push({ d: -BACK + (i + Math.random() * 0.6) * WIN / NW, a: Math.random() * 6.283, ang: 0, ov: 1 });

  const f = mkF(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), q2 = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  const Y = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), rad = new THREE.Vector3();

  function place(d, a, rr, out) { route.relFrame(d, f); return out.copy(f.pos).addScaledVector(f.N, Math.cos(a) * rr).addScaledVector(f.B, Math.sin(a) * rr); }
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // cells shrink to nothing at both ends of the window (far ahead in the haze, and behind the rider), so recycling is never seen
  const ends = d => sm(-BACK, -BACK + 5, d) * (1 - sm(FWD - 6, FWD, d));

  function update(dt, t, riderVel, flowBase, camPos) {
    uCam.value.copy(camPos);
    let ni = 0, fi = 0;
    for (let i = 0; i < cells.length; i++) {
      const it = cells[i];
      const r0 = radAtD(it.d);
      const flow = flowBase * it.v * (r0 > 6 ? 0.7 : 1) * (1.22 - 0.5 * it.fr * it.fr);   // laminar flow: fastest in the middle of the vessel, slowest along the wall
      it.d += (flow - riderVel) * dt;
      if (it.d < -BACK) it.d += WIN; else if (it.d > FWD) it.d -= WIN;
      const r = radAtD(it.d);
      const rmax = Math.max(0, r * ovalAt(it, it.d, dt) - 0.75);
      let rr = it.fr * rmax;
      const ad = Math.abs(it.d), bub = Math.min(rmax, r > 6 ? 3.2 : 2.1);
      if (ad < 4.2) rr = Math.max(rr, bub * Math.sqrt(1 - (ad / 4.2) * (ad / 4.2)));
      if (r > 6) it.a += dt * 0.09 * it.v;
      place(it.d, it.a, rr, p);
      it.ang += it.sp * dt; qt.setFromAxisAngle(it.ax, it.ang);
      const s = sm(1.5, 2.1, r) * ends(it.d) * (i % 5 < 3 ? 1 - C.orgW(RS.k, RS.s) : 1); sc.set(s, s, s);   // in an organ's exchange vessels the blood thins out
      m4.compose(p, qt, sc);
      oxyAtD(it.d, col);
      if (ad < 22) it.nf = true; else if (ad > 26) it.nf = false;   // detail swap far off in the haze, with hysteresis
      if (it.nf && ni < NEAR) { near.setMatrixAt(ni, m4); near.setColorAt(ni, col); ni++; }
      else if (fi < FAR) { far.setMatrixAt(fi, m4); far.setColorAt(fi, col); fi++; }
    }
    near.count = ni; far.count = fi;
    near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true; near.instanceColor.needsUpdate = far.instanceColor.needsUpdate = true;

    for (let i = 0; i < plts.length; i++) {
      const it = plts[i];
      it.d += (flowBase * it.v * 1.1 - riderVel) * dt;
      if (it.d < -BACK) it.d += WIN; else if (it.d > FWD) it.d -= WIN;
      const r = radAtD(it.d), rmax = Math.max(0, r * ovalAt(it, it.d, dt) - 0.4);
      let rr = (0.55 + 0.45 * it.fr) * rmax; const ad = Math.abs(it.d);
      if (ad < 3) rr = Math.max(rr, Math.min(rmax, 1.6));
      place(it.d, it.a, rr, p); it.ang += it.sp * dt; qt.setFromAxisAngle(it.ax, it.ang);
      const s = sm(1.0, 1.6, r) * ends(it.d); sc.set(s, s, s); m4.compose(p, qt, sc); plt.setMatrixAt(i, m4);
    }
    plt.instanceMatrix.needsUpdate = true;

    // white cells roll slowly along the wall (they are stickier than red cells)
    for (let i = 0; i < wbcs.length; i++) {
      const it = wbcs[i];
      it.d += (0.3 - riderVel) * dt; if (it.d < -BACK) it.d += WIN; else if (it.d > FWD) it.d -= WIN;
      const r = radAtD(it.d);
      const vis = sm(2.0, 2.7, r) * ends(it.d);
      place(it.d, it.a, Math.max(0, r * ovalAt(it, it.d, dt) - 0.9), p);
      it.ang += dt * 0.35; rad.copy(f.N).multiplyScalar(Math.cos(it.a)).addScaledVector(f.B, Math.sin(it.a));
      tmp.crossVectors(f.T, rad).normalize(); qt.setFromAxisAngle(tmp, it.ang);
      sc.set(vis * 0.9, vis * 0.8, vis * 0.9); m4.compose(p, qt, sc); wbc.setMatrixAt(i, m4);
      if (wbcT.length) { wbcT[i].position.copy(p); wbcT[i].visible = vis > 0.6; }
    }
    wbc.instanceMatrix.needsUpdate = true;

    // fat droplets fade in along the superior vena cava
    fatA += ((route.seg === svcK ? 1 : 0) - fatA) * Math.min(1, dt * 0.7); fm.opacity = 0.8 * fatA; fat.visible = fatA > 0.02;

    // the white cell that leaves the blood: roll (one slow turn), flatten against the wall, then sink out through a puckered gap
    for (let i = 0; i < heroes.length; i++) {
      const h = heroes[i], d = route.seg === h.k ? route.s - h.sS : -99, qv = sm0(-22, 1.5, d);
      const roll = sm0(0, 0.4, qv), sq = sm0(0.35, 0.55, qv), sink = sm0(0.5, 1, qv), big = 1 - 0.22 * sink;
      p.copy(h.p0).addScaledVector(h.T, -3.2 * (1 - roll)).addScaledVector(h.rd, h.wallR - 0.82 + 0.25 * sq + 0.95 * sink);
      hq.setFromAxisAngle(YA, roll * 6.2831853); qt.copy(h.qb).multiply(hq);
      sc.set(0.9 * big * (1 - 0.38 * sq), 0.9 * big * (1 + 0.22 * sq), 0.9 * big * (1 + 0.22 * sq)); m4.compose(p, qt, sc); heroM.setMatrixAt(i, m4);
      const lp = sm0(0.42, 0.62, qv); p.copy(h.p0).addScaledVector(h.rd, h.wallR - 0.04); sc.set(lp, lp, 0.3 + 0.7 * lp); m4.compose(p, h.ql, sc); lipM.setMatrixAt(i, m4);
    }
    if (heroes.length) { heroM.instanceMatrix.needsUpdate = true; lipM.instanceMatrix.needsUpdate = true; }

    // single file through the capillary: a queue of cells that moves with you; each one is squeezed longer where the vessel pinches in
    let anyTrain = false;
    for (let k = 0; k < 12; k++) {
      const d = (k < 8 ? 2.7 + k * 2.15 : -(2.9 + (k - 8) * 2.15));
      const r = radAtD(d);
      const s = 1 - sm(1.4, 2.0, r); if (s > 0) anyTrain = true;
      const fit = Math.min(1.08, Math.max(0.6, (r - 0.2) / 0.5)), stretch = Math.pow(1.08 / fit, 1.9);
      route.relFrame(d, f);
      p.copy(f.pos).addScaledVector(f.B, Math.sin(t * 0.5 + k * 1.7) * 0.07).addScaledVector(f.N, Math.cos(t * 0.43 + k * 2.3) * 0.07);
      qt.setFromUnitVectors(Y, f.T); q2.setFromAxisAngle(f.N, (k % 2 ? 0.25 : 0.95) * (k % 4 < 2 ? 1 : -1) + 0.06 * Math.sin(t * 0.5 + k)); qt.premultiply(q2);   // each cell rides a little askew (the "slipper" shape)
      q2.setFromAxisAngle(Y, t * 0.22 + k); qt.multiply(q2);
      sc.set(s * fit, s * stretch * (1.0 + 0.05 * Math.sin(t * 0.9 + k)), s * fit * (1 - 0.06 * Math.sin(t * 0.7 + k * 1.3))); m4.compose(p, qt, sc);
      train.setMatrixAt(k, m4); oxyAtD(d, col); train.setColorAt(k, col);
    }
    train.count = anyTrain ? 12 : 0; train.instanceMatrix.needsUpdate = true; train.instanceColor.needsUpdate = true;
  }
  return { update, thick, meshes: [near, far, train, wbc, plt, motes] };
}

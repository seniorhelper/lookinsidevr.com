// Blood: tumbling biconcave red cells (near = detailed, far = light), crawling white cells, platelets,
// a single-file "train" for the capillary squeeze, and faint amber plasma motes. All InstancedMesh / Points.
import { rbcGeo, blob } from './geo.js';
import { tissue } from './mats.js';

export function makeBlood(C) {
  const { THREE, scene, U, radS, route, oxyKS, softDot, quality } = C;
  // blood lives in a window around the rider, measured along the route actually being ridden (route.rel / relFrame)
  const RS = { k: 0, s: 0 };
  const radAtD = d => { route.rel(d, RS); return radS(RS.k, RS.s); };
  const oxyAtD = (d, out) => { route.rel(d, RS); return oxyKS(RS.k, RS.s, out); };
  const mkF = () => ({ pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() });
  const q = Math.max(0.5, Math.min(1, quality));
  const NEAR = 50, FAR = Math.round(210 * q), BACK = 24, FWD = 62, WIN = BACK + FWD;

  // thickness map for the disc: thin centre glows when back-lit, thick rim stays deep red
  const tw = 4, th = 64, td = new Uint8Array(tw * th * 4);
  for (let y = 0; y < th; y++) { const v = y / (th - 1), a = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * v), 0.7); for (let x = 0; x < tw; x++) { const o = (y * tw + x) * 4; td[o] = td[o + 1] = td[o + 2] = 255; td[o + 3] = a * 255; } }
  const thick = new THREE.DataTexture(td, tw, th, THREE.RGBAFormat); thick.needsUpdate = true; thick.magFilter = thick.minFilter = THREE.LinearFilter;

  const rbcMat = tissue(THREE, U, { map: thick, rough: 0.3, clearcoat: 1, ccRough: 0.08, sheen: 0.35, sheenColor: 0xff7a6a, sheenRough: 0.35,
    sss: 0xff2412, sssAmt: 1.25, thin: 0.95, rim: 0.32, rimCol: 0xff4a3a, env: 1.1 });
  const near = new THREE.InstancedMesh(rbcGeo(THREE, 0.5, 10, 24), rbcMat, NEAR);
  const far = new THREE.InstancedMesh(rbcGeo(THREE, 0.5, 5, 13), rbcMat, FAR);
  // in a capillary the cells fold into a cup ("parachute") shape: bend the disc so its rim trails behind
  const para = rbcGeo(THREE, 0.5, 10, 24), pp0 = para.attributes.position;
  for (let q = 0; q < pp0.count; q++) { const x = pp0.getX(q), z = pp0.getZ(q), r2 = (x * x + z * z) / 0.25; pp0.setY(q, pp0.getY(q) - 0.32 * r2); }
  para.computeVertexNormals();
  const train = new THREE.InstancedMesh(para, rbcMat, 12);
  [near, far, train].forEach(m => { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 0, 0)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); });

  const wbcMat = tissue(THREE, U, { color: 0xf3e6ea, rough: 0.55, clearcoat: 0.6, ccRough: 0.3, sheen: 0.8, sheenColor: 0xfff0f8, sheenRough: 0.6,
    sss: 0xffb0c0, sssAmt: 0.7, thin: 0.3, rim: 0.35, rimCol: 0xffe0ff, env: 0.7 });
  const wbc = new THREE.InstancedMesh(blob(THREE, 1.0, 3, 0.16, 2.6, 3.3), wbcMat, 5); wbc.frustumCulled = false; scene.add(wbc);
  const pltMat = tissue(THREE, U, { color: 0xe6d2a4, rough: 0.45, clearcoat: 0.7, sss: 0xffa040, sssAmt: 0.6, rim: 0.3, rimCol: 0xffe0a0, env: 0.8 });
  const pg = blob(THREE, 1, 2, 0.22, 1.8, 7.1, [0.2, 0.07, 0.16]);
  const plt = new THREE.InstancedMesh(pg, pltMat, Math.round(64 * q)); plt.frustumCulled = false; scene.add(plt);

  // plasma motes: static points wrapped around the camera in the shader (no per-frame buffer writes)
  const MOTES = Math.round(700 * q), HALF = 13;
  const mp = new Float32Array(MOTES * 3); for (let i = 0; i < mp.length; i++) mp[i] = (Math.random() * 2 - 1) * HALF;
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const mm = new THREE.PointsMaterial({ map: softDot, color: 0xffb070, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const uCam = { value: new THREE.Vector3() };
  mm.onBeforeCompile = sh => { sh.uniforms.uCam = uCam; sh.uniforms.uHalf = { value: HALF };
    sh.vertexShader = 'uniform vec3 uCam; uniform float uHalf;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = mod(position - uCam + uHalf, 2.0*uHalf) - uHalf + uCam;'); };
  mm.customProgramCacheKey = () => 'bodyMotes';
  const motes = new THREE.Points(mg, mm); motes.frustumCulled = false; scene.add(motes);

  const mkItem = (big) => ({ d: Math.random() * WIN - BACK, fr: Math.sqrt(Math.random()), a: Math.random() * 6.283, v: 0.85 + Math.random() * 0.35,
    ax: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), ang: Math.random() * 6, sp: (0.25 + Math.random() * 0.6) * (big ? 1 : 2) });
  const cells = []; for (let i = 0; i < NEAR + FAR; i++) cells.push(mkItem(true));
  const plts = []; for (let i = 0; i < plt.count; i++) plts.push(mkItem(false));
  const wbcs = []; for (let i = 0; i < 5; i++) wbcs.push({ d: -BACK + (i + Math.random() * 0.6) * WIN / 5, a: Math.random() * 6.283, ang: 0 });

  const f = mkF(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), q2 = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), ZERO = new THREE.Vector3(0, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), rad = new THREE.Vector3();

  function place(d, a, rr, out) { route.relFrame(d, f); return out.copy(f.pos).addScaledVector(f.N, Math.cos(a) * rr).addScaledVector(f.B, Math.sin(a) * rr); }
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function update(dt, t, riderVel, flowBase, camPos) {
    uCam.value.copy(camPos);
    let ni = 0, fi = 0;
    for (let i = 0; i < cells.length; i++) {
      const it = cells[i];
      const r0 = radAtD(it.d);
      const flow = flowBase * it.v * (r0 > 6 ? 0.7 : 1);
      it.d += (flow - riderVel) * dt;
      if (it.d < -BACK) it.d += WIN; else if (it.d > FWD) it.d -= WIN;
      const r = radAtD(it.d);
      const rmax = Math.max(0, r - 0.75);
      let rr = it.fr * rmax;
      const ad = Math.abs(it.d), bub = Math.min(rmax, r > 6 ? 3.2 : 2.1);
      if (ad < 4.2) rr = Math.max(rr, bub * Math.sqrt(1 - (ad / 4.2) * (ad / 4.2)));
      if (r > 6) it.a += dt * 0.09 * it.v;
      place(it.d, it.a, rr, p);
      it.ang += it.sp * dt; qt.setFromAxisAngle(it.ax, it.ang);
      const s = sm(1.5, 2.1, r); sc.set(s, s, s);
      m4.compose(p, qt, sc);
      oxyAtD(it.d, col);
      if (ad < 13 && ni < NEAR) { near.setMatrixAt(ni, m4); near.setColorAt(ni, col); ni++; }
      else if (fi < FAR) { far.setMatrixAt(fi, m4); far.setColorAt(fi, col); fi++; }
    }
    near.count = ni; far.count = fi;
    near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true; near.instanceColor.needsUpdate = far.instanceColor.needsUpdate = true;

    for (let i = 0; i < plts.length; i++) {
      const it = plts[i];
      it.d += (flowBase * it.v * 1.1 - riderVel) * dt;
      if (it.d < -BACK) it.d += WIN; else if (it.d > FWD) it.d -= WIN;
      const r = radAtD(it.d), rmax = Math.max(0, r - 0.4);
      let rr = (0.55 + 0.45 * it.fr) * rmax; const ad = Math.abs(it.d);
      if (ad < 3) rr = Math.max(rr, Math.min(rmax, 1.6));
      place(it.d, it.a, rr, p); it.ang += it.sp * dt; qt.setFromAxisAngle(it.ax, it.ang);
      const s = sm(1.0, 1.6, r); sc.set(s, s, s); m4.compose(p, qt, sc); plt.setMatrixAt(i, m4);
    }
    plt.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < wbcs.length; i++) {
      const it = wbcs[i];
      it.d += (0.3 - riderVel) * dt; if (it.d < -BACK) it.d += WIN; else if (it.d > FWD) it.d -= WIN;
      const r = radAtD(it.d);
      const vis = r > 2.2 && r < 7 && Math.abs(it.d) > 5 ? 1 : 0;
      place(it.d, it.a, Math.max(0, r - 1.05), p);
      it.ang += dt * 0.35; rad.copy(f.N).multiplyScalar(Math.cos(it.a)).addScaledVector(f.B, Math.sin(it.a));
      tmp.crossVectors(f.T, rad).normalize(); qt.setFromAxisAngle(tmp, it.ang);
      sc.set(vis, vis * 0.85, vis); m4.compose(p, qt, sc); wbc.setMatrixAt(i, m4);
    }
    wbc.instanceMatrix.needsUpdate = true;

    // single file through the capillary: a queue of cells that moves with you
    let anyTrain = false;
    for (let k = 0; k < 12; k++) {
      const d = (k < 8 ? 2.7 + k * 2.15 : -(2.9 + (k - 8) * 2.15));
      const r = radAtD(d);
      const s = 1 - sm(1.4, 2.0, r); if (s > 0) anyTrain = true;
      route.relFrame(d, f);
      p.copy(f.pos).addScaledVector(f.B, Math.sin(t * 0.7 + k) * 0.05).addScaledVector(f.N, Math.cos(t * 0.6 + k * 2) * 0.05);
      qt.setFromUnitVectors(Y, f.T); q2.setFromAxisAngle(Y, t * 0.3 + k); qt.multiply(q2);
      sc.set(s * 0.86, s * (1.0 + 0.08 * Math.sin(t * 1.3 + k)), s * 0.86); m4.compose(p, qt, sc);
      train.setMatrixAt(k, m4); oxyAtD(d, col); train.setColorAt(k, col);
    }
    train.count = anyTrain ? 12 : 0; train.instanceMatrix.needsUpdate = true; train.instanceColor.needsUpdate = true;
  }
  void ZERO;
  return { update, meshes: [near, far, train, wbc, plt, motes] };
}

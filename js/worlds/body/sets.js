// The set pieces: bone marrow, right heart, lungs, left heart, brain, liver, kidney, toes.
// Everything is placed relative to the ride path (dm = metres along the path from the stop, x/y = across it).
import { ringTube, curveRings, mergeGeos, blob, mergeVerts, strutGeo, noise3 } from './geo.js';
import { rand, seed } from './tex.js';
import { kidney, lungs, liver, brain, muscle } from './organs.js';

export function buildSets(C) {
  const { THREE, scene, SET, radS, basisS, mkB, sm, tissue, U, T, cullables, inVis, riderDm } = C;
  const tgt = (pos, parent, opt) => { if (C.targets) C.targets.push({ pos, parent, opt }); };
  const B = mkB(), B2 = mkB();
  const V = () => new THREE.Vector3();
  // everything is placed relative to a set's own segment: dm = metres from the set centre, x/y = across the vessel
  const basisAt = (i, dm, o) => basisS(SET[i].k, SET[i].s0 + dm, o);
  const P = (i, dm, x, y, out = V()) => { basisAt(i, dm, B); return out.copy(B.p).addScaledVector(B.X, x).addScaledVector(B.Y, y); };
  const rAt = (i, dm) => radS(SET[i].k, SET[i].s0 + dm);
  const R = (a, b) => a + (b - a) * rand();
  const fogD = { value: 0.03 };
  C.fogD = fogD;

  function group(i, extra = 0) {
    const g = new THREE.Group(); scene.add(g);
    // shown only when the route says it can be seen AND some part of it is within haze range of the rider (straight-line, like the fog)
    const S = SET[i], pts = []; for (let dm = -S.ext; dm <= S.ext + 0.01; dm += S.ext / 3) pts.push(P(i, dm, 0, 0));
    const close = () => { for (let q = 0; q < pts.length; q++) if (pts[q].distanceToSquared(C.camPos) < 5600) return true; return false; };
    cullables.push({ obj: g, test: () => inVis(S.k, S.s0 - S.ext - 8 - extra, S.s0 + S.ext + 8 + extra) && close() });
    return g;
  }
  const add = (g, mesh) => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); g.add(mesh); return mesh; };

  // shared materials
  const extMat = tissue(THREE, U, { map: T.endo.map, nmap: T.endo.nmap, color: 0xd0646a, rough: 0.4, sss: 0xff3a24, sssAmt: 1.0, thin: 0.8,
    rim: 0.35, rimCol: 0xffa090, flow: true, flowSpeed: 0.3, env: 0.9 });
  // marrow cells: soft, slightly granular and translucent, not plastic
  const cellMat = tissue(THREE, U, { nmap: T.marrow.nmap, normal: 1.1, color: 0xf4e4ea, rough: 0.72, sss: 0xff4a6a, sssAmt: 1.35, thin: 0.85, rim: 0.22, rimCol: 0xffb0c8, env: 0.45 });
  const threadMat = tissue(THREE, U, { color: 0xffe8dc, rough: 0.3, clearcoat: 1, ccRough: 0.1, sss: 0xffa080, sssAmt: 0.8, rim: 0.5, rimCol: 0xfff0e8, env: 1.2 });
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); unitCyl.translate(0, 0.5, 0);

  // tube through world points (outward normals, for things you look AT)
  function extTube(pts, rFn, radial = 10, step = 0.6, sig, disp) {
    const rings = curveRings(THREE, pts, step, rFn);
    const g = ringTube(THREE, rings, radial, { inward: false, around: 1, texLen: 6, pulse: !!sig, disp });
    if (sig) { const s = g.attributes.aS.array, a = new Float32Array(s.length * 2); for (let k = 0; k < s.length; k++) { a[k * 2] = s[k] + sig[0]; a[k * 2 + 1] = sig[1]; } g.deleteAttribute('aS'); g.deleteAttribute('aR'); g.setAttribute('aSig', new THREE.BufferAttribute(a, 2)); }
    return g;
  }
  // instanced strings between two points (chordae, reticular fibres)
  const qY = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), sv = new THREE.Vector3(), dv = new THREE.Vector3();
  function setStrand(mesh, k, a, b, r) { dv.subVectors(b, a); const len = dv.length(); qq.setFromUnitVectors(qY, dv.multiplyScalar(1 / Math.max(len, 1e-4))); sv.set(r, len, r); m4.compose(a, qq, sv); mesh.setMatrixAt(k, m4); }

  // drifting / twinkling points (oxygen, filtrate, synapse sparkles): one draw call, shader-animated
  function drift(starts, ends, cols, size, speed) {
    const n = starts.length, pos = new Float32Array(n * 3), end = new Float32Array(n * 3), col = new Float32Array(n * 3), sd = new Float32Array(n);
    for (let k = 0; k < n; k++) { starts[k].toArray(pos, k * 3); ends[k].toArray(end, k * 3); cols[k].toArray(col, k * 3); sd[k] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uSize: { value: size }, uSpeed: { value: speed }, uFogD: fogD }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aEnd; attribute vec3 aCol; attribute float aSeed; uniform float uTime, uSize, uSpeed, uFogD; varying float vA; varying vec3 vC;
        void main(){ float f = fract(uTime*uSpeed*(0.7+0.6*aSeed) + aSeed); vec3 p = mix(position, aEnd, f); vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
        float d = -mv.z; gl_PointSize = clamp(uSize * projectionMatrix[1][1] * 650.0 / max(d, 0.5), 1.0, 48.0); vA = sin(3.14159*f) * exp(-uFogD*uFogD*d*d); vC = aCol; }`,
      fragmentShader: `varying float vA; varying vec3 vC; void main(){ vec2 c = gl_PointCoord*2.0-1.0; float a = max(0.0, 1.0-dot(c,c)); gl_FragColor = vec4(vC, a*a*vA); }` });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  }

  const out = [];

  /* ======================= 0. BONE MARROW: spongy trabecular bone, cells being born, warm light ======================= */
  {
    const i = 0; seed(101); const g = group(i);
    const nodes = [];
    for (let k = 0; k < 170 && nodes.length < 120; k++) {
      const dm = R(-29, 29), rc = rAt(i, dm); if (rc < 6.5) continue;
      const a = R(0, 6.283), rho = R(4.6, rc - 1.2);
      nodes.push({ dm, x: Math.cos(a) * rho, y: Math.sin(a) * rho, a, rho, rc, r: R(0.35, 0.8), w: P(i, dm, Math.cos(a) * rho, Math.sin(a) * rho) });
    }
    const struts = [], seen = new Set();
    const okLine = (A, Bn) => { for (let t = 0.2; t < 0.9; t += 0.2) { const x = A.x + (Bn.x - A.x) * t, y = A.y + (Bn.y - A.y) * t; if (Math.hypot(x, y) < 3.9) return false; } return true; };
    nodes.forEach((A, ia) => {
      const nb = nodes.map((Bn, ib) => [ib, A.w.distanceTo(Bn.w)]).filter(e => e[0] !== ia && e[1] < 10.5).sort((a, b) => a[1] - b[1]).slice(0, 3);
      nb.forEach(([ib]) => { const key = Math.min(ia, ib) + '-' + Math.max(ia, ib); if (seen.has(key) || !okLine(A, nodes[ib])) return; seen.add(key); struts.push([A.w, nodes[ib].w, Math.min(A.r, nodes[ib].r)]); });
      if (A.rc - A.rho < 4) struts.push([A.w, P(i, A.dm, Math.cos(A.a) * A.rc * 1.08, Math.sin(A.a) * A.rc * 1.08), A.r * 1.2]);
    });
    const boneMat = tissue(THREE, U, { map: T.bone.map, nmap: T.bone.nmap, normal: 1.0, color: 0xffffff, rough: 0.5, clearcoat: 0.6, ccRough: 0.25, env: 0.8,
      sss: 0xff8a50, sssAmt: 1.1, thin: 0.75, rim: 0.3, rimCol: 0xffd8b0 });
    const sm1 = new THREE.InstancedMesh(strutGeo(THREE, 7), boneMat, struts.length);
    struts.forEach((s, k) => setStrand(sm1, k, s[0], s[1], s[2]));
    add(g, sm1);
    const nm = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.22, 1.6, 4.4), boneMat, nodes.length);
    nodes.forEach((n, k) => { qq.setFromAxisAngle(sv.set(rand() - .5, rand() - .5, rand() - .5).normalize(), rand() * 6); const s = n.r * 1.55; m4.compose(n.w, qq, sv.set(s, s * R(0.8, 1.2), s)); nm.setMatrixAt(k, m4); });
    add(g, nm);
    // marrow cells: blood-forming islands nestled on the bone, plus big glossy fat cells
    const pal = [0xb88a9c, 0xc89aa0, 0xa87088, 0xd0a8a4, 0xb04a58, 0x96607e].map(c => new THREE.Color(c));
    const cells = [];
    nodes.forEach(n => { if (rand() < 0.5) return; const c = 3 + Math.floor(rand() * 5); for (let k = 0; k < c; k++) {
      const a = n.a + R(-0.35, 0.35), rho = Math.max(3.5, n.rho + R(-2.2, 1.6)), dm = n.dm + R(-2, 2);
      cells.push({ w: P(i, dm, Math.cos(a) * rho, Math.sin(a) * rho), s: R(0.32, 0.62), c: pal[Math.floor(rand() * pal.length)] }); } });
    const cm = new THREE.InstancedMesh(blob(THREE, 1, 1, 0.07, 2.2, 1.1), cellMat, cells.length);   // small and many: 80 triangles each, smooth-shaded
    cells.forEach((c, k) => { qq.identity(); m4.compose(c.w, qq, sv.set(c.s, c.s * 0.92, c.s)); cm.setMatrixAt(k, m4); cm.setColorAt(k, c.c); });
    add(g, cm);
    const fatMat = tissue(THREE, U, { color: 0xe2cc90, rough: 0.12, clearcoat: 1, ccRough: 0.03, env: 1.3, sss: 0xffb050, sssAmt: 0.7, thin: 0.6, rim: 0.8, rimCol: 0xfff0c0 });
    const fats = [];
    for (let k = 0; k < 60 && fats.length < 30; k++) { const dm = R(-27, 27), rc = rAt(i, dm); if (rc < 8) continue; const a = R(0, 6.283), rho = R(rc - 4.5, rc - 1); fats.push({ w: P(i, dm, Math.cos(a) * rho, Math.sin(a) * rho), s: R(1.4, 2.7) }); }
    const fm = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.05, 1.4, 8.2), fatMat, fats.length);
    fats.forEach((f, k) => { qq.identity(); m4.compose(f.w, qq, sv.set(f.s, f.s, f.s)); fm.setMatrixAt(k, m4); });
    add(g, fm);
    // erythroblasts pushing out their nucleus (how a new red cell is born)
    const ebs = [];
    for (let k = 0; k < 10; k++) { const dm = -24 + k * 5 + R(-1, 1), a = R(0, 6.283), rho = R(4.0, 5.2); const w = P(i, dm, Math.cos(a) * rho, Math.sin(a) * rho);
      basisAt(i, dm, B2); const out = V().copy(B2.X).multiplyScalar(-Math.cos(a)).addScaledVector(B2.Y, -Math.sin(a)).addScaledVector(B2.T, 0.5).normalize(); ebs.push({ w, out, ph: rand() * 6 }); }
    // where the two marrow sinuses run (same curve as the tubes below), so young cells can be shown pushing into them
    const sinusAt = (sI, dm, out) => { const k = (dm + 30) / 7.5, rc = rAt(i, dm), rho = Math.min(rc - 1.5, 8 + 2 * Math.sin(k + sI)), a = (sI ? 2.3 : -0.9) + 0.25 * Math.sin(k * 0.9 + sI); return P(i, dm, Math.cos(a) * rho, Math.sin(a) * rho, out); };
    const buds = [];
    for (let k = 0; k < 14; k++) { const sI = k % 2, dm = -24 + k * 3.6 + R(-1, 1), c = sinusAt(sI, dm, V()), n = V().subVectors(P(i, dm, 0, 0), c).normalize().add(V().set(R(-0.7, 0.7), R(-0.7, 0.7), R(-0.7, 0.7))).normalize(); buds.push({ w: c.addScaledVector(n, 1.2 + R(0, 0.25)), n }); }
    const ebBody = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.06, 2, 3.7), cellMat, ebs.length + buds.length);
    const nucMat = tissue(THREE, U, { color: 0x6a2a78, rough: 0.35, clearcoat: 1, ccRough: 0.1, sss: 0x9040c0, sssAmt: 0.8, rim: 0.4, rimCol: 0xd090ff, env: 1 });
    const ebNuc = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.12, 2.5, 6.1), nucMat, ebs.length);
    const ebCol = new THREE.Color(0xe0606c);
    ebs.forEach((e, k) => { m4.compose(e.w, qq.identity(), sv.set(0.62, 0.56, 0.62)); ebBody.setMatrixAt(k, m4); ebBody.setColorAt(k, ebCol); });
    // brand-new red cells squeezing through the sinus wall into the blood (half in, half out)
    const budCol = new THREE.Color(0xd23a44);
    buds.forEach((b, k) => { qq.setFromUnitVectors(qY, b.n); m4.compose(b.w, qq, sv.set(0.5, 0.36, 0.5)); ebBody.setMatrixAt(ebs.length + k, m4); ebBody.setColorAt(ebs.length + k, budCol); });
    // a megakaryocyte: the giant cell that sheds platelets. It sits against a sinus and reaches a beaded arm into it.
    { const c0 = sinusAt(0, 3, V()), ax = P(i, 3, 0, 0), side = V().crossVectors(V().subVectors(c0, ax).normalize(), B.T).normalize(), mc = V().copy(c0).addScaledVector(side, 3.5);
      const big = blob(THREE, 2.25, 3, 0.14, 1.5, 6.6); big.translate(mc.x, mc.y, mc.z);
      const arm = extTube([V().lerpVectors(mc, c0, 0.45).toArray(), V().lerpVectors(mc, c0, 0.72).addScaledVector(B.T, 0.5).toArray(), V().copy(c0).addScaledVector(B.T, 1.1).toArray(), V().copy(c0).addScaledVector(B.T, 2.6).toArray()], t => 0.2 + 0.2 * Math.pow(Math.abs(Math.sin(t * 16)), 2) + 0.35 * Math.pow(1 - t, 4), 8, 0.22);
      const megaMat = tissue(THREE, U, { nmap: T.marrow.nmap, normal: 1.0, color: 0xcdb4dc, rough: 0.62, sss: 0x9a50c0, sssAmt: 1.0, thin: 0.6, rim: 0.35, rimCol: 0xf0d8ff, env: 0.5 });
      add(g, new THREE.Mesh(mergeGeos(THREE, [big, arm]), megaMat));
      tgt(mc.clone(), g, { tag: 'organ', label: 'Megakaryocyte (platelet maker)', fact: 'This giant cell is a megakaryocyte. It sheds tiny pieces called platelets, which help your blood clot.', radius: 2.4 }); }
    add(g, ebBody); add(g, ebNuc); ebNuc.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // glistening reticular fibres between neighbouring trabeculae
    const fib = [];
    for (let k = 0; k < 200 && fib.length < 46; k++) { const A = nodes[Math.floor(rand() * nodes.length)], Bn = nodes[Math.floor(rand() * nodes.length)]; const d = A.w.distanceTo(Bn.w); if (A === Bn || d > 8 || d < 2.5 || !okLine(A, Bn)) continue; fib.push([A.w, Bn.w]); }
    const fbm = new THREE.InstancedMesh(unitCyl, threadMat, fib.length); fib.forEach((f, k) => setStrand(fbm, k, f[0], f[1], 0.04)); add(g, fbm);
    // two marrow sinusoids passing by
    const tubes = [];
    for (let s = 0; s < 2; s++) { const pts = []; const a0 = s ? 2.3 : -0.9; for (let k = 0; k <= 8; k++) { const dm = -30 + k * 7.5, rc = rAt(i, dm), rho = Math.min(rc - 1.5, 8 + 2 * Math.sin(k + s)); const a = a0 + 0.25 * Math.sin(k * 0.9 + s); pts.push(P(i, dm, Math.cos(a) * rho, Math.sin(a) * rho).toArray()); } tubes.push(extTube(pts, () => 1.3, 12)); }
    add(g, new THREE.Mesh(mergeGeos(THREE, tubes), extMat));
    const anchor = P(i, 12, 0, 7);
    tgt(nodes[Math.floor(nodes.length / 2)].w.clone(), g, { tag: 'organ', label: 'Bone marrow', fact: 'Red blood cells are made in red bone marrow, the soft tissue inside your bones.', radius: 2.5 });
    const p3 = V();
    out[i] = { group: g, anchor, update(dt, t) {
      for (let k = 0; k < ebs.length; k++) { const e = ebs[k]; const s = 0.5 + 0.5 * Math.sin(t * 0.35 + e.ph); p3.copy(e.w).addScaledVector(e.out, 0.2 + 0.42 * s * s); m4.compose(p3, qq.identity(), sv.set(0.27, 0.27, 0.27)); ebNuc.setMatrixAt(k, m4); }
      ebNuc.instanceMatrix.needsUpdate = true; } };
  }

  /* ======================= 1 & 3. THE HEART: beating ventricle, spongy trabeculae, papillary muscles, chordae and valves ======================= */
  function heart(i, left) {
    seed(left ? 303 : 202); const S = SET[i], g = group(i);
    const HM = T.muscle, LF = T.leaflet || T.endo;
    // muscle strands under glistening endocardium
    const muscleMat = tissue(THREE, U, { map: HM.map, nmap: HM.nmap, normal: 1.0, color: 0xffffff, rough: 0.4, clearcoat: 0.7, ccRough: 0.16,
      env: 1.0, sss: 0xd0241c, sssAmt: 0.6, thin: 0.5, rim: 0.2, rimCol: 0xffc0b0 });
    const cordMat = tissue(THREE, U, { color: 0xfff1e4, rough: 0.34, clearcoat: 1, ccRough: 0.1, sss: 0xffb090, sssAmt: 0.5, thin: 0.6, rim: 0.5, rimCol: 0xfffaf2, env: 1.3 });
    const valves = [], bp = V(), e = V(), p = V(), e2 = V();
    // each valve gets its own soft light on the far side, so the thin leaflets glow through (back-lit) as you approach
    function valve(dmV, n, lenK, semilunar, label, fact) {
      const ra = rAt(i, dmV) * 0.97; basisAt(i, dmV, B2);
      const Bp = B2.p.clone(), X = B2.X.clone(), Y = B2.Y.clone(), Tt = B2.T.clone();
      const A = 20, Tn = 14, len = ra * lenK, pos = [], cl = [], uv = [], idx = [], edges = [], col = [], rimR = semilunar ? 0.085 : 0.11, RN = 5;
      for (let k = 0; k < n; k++) {
        const c0 = k * 6.2832 / n + (semilunar ? 0.5 : 0.2), base = pos.length / 3;
        for (let tq = 0; tq <= Tn; tq++) for (let aq = 0; aq <= A; aq++) {
          const a = aq / A, t = tq / Tn, al = c0 + (a - 0.5) * 6.2832 / n * 0.985, sa = Math.sin(Math.PI * a);
          e.copy(X).multiplyScalar(Math.cos(al)).addScaledVector(Y, Math.sin(al));
          // open: the leaflet hangs downstream like a soft funnel, free edge gently scalloped
          // the free edge is scalloped (three soft lobes per leaflet) and the belly of each cusp curves into the stream
          const cleft = semilunar ? 0 : Math.pow(Math.abs(Math.cos(a * Math.PI * 3)), 5), sc = (0.46 + 0.54 * Math.pow(sa, 0.7)) * (1 - 0.16 * cleft * t * t), scal = semilunar ? 0 : 0.03 * Math.sin(a * Math.PI * 7) * t * t;
          p.copy(Bp).addScaledVector(e, ra * (1 - (semilunar ? 0.24 : 0.12 + 0.22 * sa) * t - scal - (semilunar ? 0.1 : 0.13) * Math.sin(Math.PI * t) * sa)).addScaledVector(Tt, len * t * sc);
          pos.push(p.x, p.y, p.z);
          // shut: the belly billows a little upstream, then the free margin folds downstream where the leaflets press together
          const reach = semilunar ? 0.97 : 0.95 - 0.05 * (1 - sa), fold = sm(0.62, 1, t);
          const cr = ra * (1 - reach * sm(0, 0.86, t) * (0.985 - 0.03 * (1 - sa)));
          const ax = semilunar ? len * (0.45 * t - 1.25 * Math.sin(Math.PI * Math.min(1, t * 1.08)) * Math.pow(sa, 0.65)) : len * (-0.36 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (0.35 + 0.65 * sa) * (0.8 + 0.2 * Math.abs(Math.sin(a * Math.PI * 3))) + 0.3 * fold);
          p.copy(Bp).addScaledVector(e, Math.max(0.05, cr)).addScaledVector(Tt, ax);
          // the line where the leaflets meet is never straight: a semilunar valve closes with a slight swirl, an AV valve along a curved "smile"
          { const kk = 1 - Math.min(1, (cr / ra) * (cr / ra));
            if (semilunar) { const sw = 0.55 * kk * kk, c1 = Math.cos(sw), s1 = Math.sin(sw); e2.subVectors(p, Bp); const ex = e2.dot(X), ey = e2.dot(Y), ez = e2.dot(Tt); p.copy(Bp).addScaledVector(X, ex * c1 - ey * s1).addScaledVector(Y, ex * s1 + ey * c1).addScaledVector(Tt, ez); }
            else p.addScaledVector(X, Math.cos(0.2) * 0.3 * ra * kk).addScaledVector(Y, Math.sin(0.2) * 0.3 * ra * kk); }
          cl.push(p.x, p.y, p.z); uv.push(a * (semilunar ? 1 : 2), t);
          // baked soft shading: creases near the commissures and the hinge are darker, the free edge is thick and white
          const pillow = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, t * 1.04)) * sa), 0.5), wEdge = sm(0.8, 0.98, t), ao = (semilunar ? 0.4 + 0.6 * pillow : 0.5 + 0.5 * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, t * 1.2)) * (0.3 + 0.7 * sa)))) * (0.8 + 0.2 * sm(0, 0.12, t));
          col.push(ao * (0.97 + 0.03 * wEdge) + 0.25 * wEdge * (1 - ao), ao * (0.84 + 0.14 * wEdge) + 0.25 * wEdge * (1 - ao), ao * (0.8 + 0.15 * wEdge) + 0.25 * wEdge * (1 - ao));
        }
        for (let tq = 0; tq < Tn; tq++) for (let aq = 0; aq < A; aq++) { const q0 = base + tq * (A + 1) + aq; idx.push(q0, q0 + 1, q0 + A + 1, q0 + 1, q0 + A + 2, q0 + A + 1); }
        // the thickened free margin: a rounded white rim that follows the edge in both the open and the shut shape
        { const eb = base + Tn * (A + 1), rb = pos.length / 3;
          for (let aq = 0; aq <= A; aq++) { const a = aq / A, al = c0 + (a - 0.5) * 6.2832 / n * 0.985, j = (eb + aq) * 3, rr = rimR * (0.75 + 0.5 * Math.sin(Math.PI * a) + (semilunar ? 0.9 * Math.exp(-Math.pow((a - 0.5) / 0.07, 2)) : 0));
            e.copy(X).multiplyScalar(Math.cos(al)).addScaledVector(Y, Math.sin(al));
            for (let w = 0; w < RN; w++) { const ph = w / RN * 6.2832, ce = Math.cos(ph) * rr, st = Math.sin(ph) * rr;
              pos.push(pos[j] + e.x * ce + Tt.x * st, pos[j + 1] + e.y * ce + Tt.y * st, pos[j + 2] + e.z * ce + Tt.z * st);
              cl.push(cl[j] + e.x * ce + Tt.x * st, cl[j + 1] + e.y * ce + Tt.y * st, cl[j + 2] + e.z * ce + Tt.z * st); uv.push(a * (semilunar ? 1 : 2), 0.97); col.push(1, 0.97, 0.93); } }
          for (let aq = 0; aq < A; aq++) for (let w = 0; w < RN; w++) { const q0 = rb + aq * RN + w, q1 = rb + aq * RN + (w + 1) % RN; idx.push(q0, q0 + RN, q1, q1, q0 + RN, q1 + RN); } }
        if (!semilunar) for (let q = 0; q < 13; q++) { const a = 0.05 + 0.9 * q / 12; edges.push({ vi: base + (Tn - (q % 3 === 1 ? 2 : 0)) * (A + 1) + Math.round(a * A), al: c0 + (a - 0.5) * 6.2832 / n * 0.985 }); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(cl, 3)); gc.setIndex(idx); gc.computeVertexNormals();
      geo.morphAttributes.position = [gc.attributes.position]; geo.morphAttributes.normal = [gc.attributes.normal];
      const mat = tissue(THREE, U, { vertexColors: true, map: LF.map, nmap: LF.nmap, normal: 1.3, color: 0xf0dad0, rough: 0.4, clearcoat: 0.6, ccRough: 0.14,
        sss: 0xff8468, sssAmt: 1.2, thin: 1.0, rim: 0.12, rimCol: 0xfff2e6, side: THREE.DoubleSide, env: 1.0,
        backPos: Bp.clone().addScaledVector(Tt, ra * 1.6), backI: 0.6, backCol: 0xffc8b0 });
      const mesh = new THREE.Mesh(geo, mat); mesh.morphTargetInfluences = [0]; add(g, mesh);
      const ring = new THREE.TorusGeometry(ra * 1.0, 0.1, 8, 56); ring.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Tt).setPosition(Bp));
      const v = { mesh, dmV, semilunar, edges, open: new Float32Array(pos), closed: new Float32Array(cl), ring, c: 0 };
      valves.push(v);
      if (C.targets) C.targets.push({ pos: Bp.clone().addScaledVector(Tt, len * 0.35), parent: g, opt: { tag: 'valve', label, fact, radius: ra * 0.8 } });
      return v;
    }
    const half = S.ext;
    const inV = left ? valve(S.vIn - S.s0, 2, 1.0, false, 'Mitral valve', 'The mitral valve has two flaps. The other heart valves have three.')
      : valve(S.vIn - S.s0, 3, 0.9, false, 'Tricuspid valve', 'The tricuspid valve has three flaps. It lets blood into the right ventricle.');
    const outV = left ? valve(S.vOut - S.s0, 3, 0.6, true, 'Aortic valve', 'This valve is the door to the aorta, the largest artery in your body.')
      : valve(S.vOut - S.s0, 3, 0.6, true, 'Pulmonary valve', 'This valve has three cup-shaped flaps. It opens to send blood to the lungs.');
    // the fibrous ring (annulus) each valve hangs from
    add(g, new THREE.Mesh(mergeGeos(THREE, [inV.ring, outV.ring]), tissue(THREE, U, { color: 0xe2a69c, rough: 0.45, sss: 0xff6a50, sssAmt: 0.7, thin: 0.6, rim: 0.2, rimCol: 0xffd0c0, env: 0.9 })));

    // papillary muscles: thick columns rooted in the wall, each ending in two or three heads where the chordae attach
    const nP = left ? 2 : 3, heads = [], mus = [];
    const lump = (amp, f) => (q, a, Rg) => 1 + (noise3(Rg.p[0] * f + a * 0.7, Rg.p[1] * f, Rg.p[2] * f) - 0.5) * amp + 0.05 * Math.sin(a * 5 + Rg.s * 0.8);
    for (let k = 0; k < nP; k++) {
      const a = k * 6.2832 / nP + (left ? 1.0 : 0.9) + 3.1416 / (left ? 2 : 3);
      const dmB = inV.dmV + 13, rcB = rAt(i, dmB) * 1.15, dmT = inV.dmV + 8.2, rcT = rAt(i, dmT) * 0.5;
      const base = P(i, dmB, Math.cos(a) * rcB, Math.sin(a) * rcB), tip = P(i, dmT, Math.cos(a) * rcT, Math.sin(a) * rcT);
      const mid = V().lerpVectors(base, tip, 0.5).add(V().set(R(-0.5, 0.5), R(-0.5, 0.5), R(-0.5, 0.5)));
      mus.push(extTube([base.toArray(), mid.toArray(), tip.toArray()], t => 1.95 - 1.15 * Math.pow(t, 0.7) + 0.5 * Math.pow(1 - t, 6), 16, 0.45, null, lump(0.28, 0.5)));
      // roots: buttresses that spread into the trabeculae of the wall
      for (let q = 0; q < 3; q++) { const ra2 = a + R(-0.3, 0.3), root = P(i, dmB + R(-3.5, 4.5), Math.cos(ra2) * rcB * 1.02, Math.sin(ra2) * rcB * 1.02);
        mus.push(extTube([root.toArray(), V().lerpVectors(root, mid, 0.5).addScaledVector(V().subVectors(base, mid), 0.25).toArray(), V().lerpVectors(base, tip, 0.42).toArray()], t => 0.75 - 0.3 * Math.sin(t * 3.1416), 9, 0.5, null, lump(0.25, 0.7))); }
      const nH = 2 + (k % 2);
      for (let q = 0; q < nH; q++) {
        const off = V().set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(0.75), ht = V().copy(tip).add(off).addScaledVector(V().subVectors(tip, base).normalize(), 0.9);
        mus.push(extTube([V().lerpVectors(base, tip, 0.8).toArray(), V().copy(tip).addScaledVector(off, 0.5).toArray(), ht.toArray()], t => 0.66 - 0.3 * t, 10, 0.3, null, lump(0.2, 0.9)));
        { const cap = blob(THREE, 0.5, 2, 0.14, 2.2, k * 3 + q, [1, 1, 1]); cap.translate(ht.x, ht.y, ht.z); mus.push(cap); }
        heads.push({ tip: ht, a });
      }
    }

    // chordae tendineae: each head sends a few cords toward the leaflet edge; every cord splits into finer strands before it attaches
    const angD = (x, y) => Math.abs(((x - y) % 6.2832 + 9.4248) % 6.2832 - 3.1416);
    const byHead = heads.map(() => []);
    inV.edges.forEach(ed => { let bi = 0, bd = 1e9; heads.forEach((h, k) => { const d = angD(h.a, ed.al) + 0.12 * byHead[k].length; if (d < bd) { bd = d; bi = k; } }); byHead[bi].push(ed); });
    const cords = [];   // { head tip, the leaflet points it serves, where it splits }
    byHead.forEach((list, k) => { for (let q = 0; q < list.length; q += 3) cords.push({ tip: heads[k].tip, es: list.slice(q, q + 3), f: R(0.5, 0.68) }); });
    let nStr = 0; cords.forEach(c => { nStr += 1 + c.es.length; });
    const cyl = new THREE.CylinderGeometry(0.5, 1, 1, 7, 4, true); cyl.translate(0, 0.5, 0);
    { const cp = cyl.attributes.position; for (let q = 0; q < cp.count; q++) { const y = cp.getY(q), f = 1 + 1.6 * Math.pow(1 - y, 6) + 0.5 * Math.pow(y, 8); cp.setX(q, cp.getX(q) * f); cp.setZ(q, cp.getZ(q) * f); } cyl.computeVertexNormals(); }   // each cord flares where it leaves the muscle head and again where it meets the leaflet
    const ch = new THREE.InstancedMesh(cyl, cordMat, nStr); ch.instanceMatrix.setUsage(THREE.DynamicDrawUsage); add(g, ch);

    // muscle bridges: the moderator band (right ventricle only) and free trabeculae that lift off the wall and rejoin it
    const bandPts = (dm0, a0, dm1, a1, bow) => { const pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6, dm = dm0 + (dm1 - dm0) * t, a = a0 + (a1 - a0) * t, rc = rAt(i, dm) * (1.17 - (bow + 0.1) * Math.sin(Math.PI * t)); pts.push(P(i, dm, Math.cos(a) * rc, Math.sin(a) * rc).toArray()); } return pts; };
    if (!left) mus.push(extTube(bandPts(4, 4.2, 9, 5.9, 0.45), t => 0.75 + 0.35 * Math.pow(Math.abs(t * 2 - 1), 2), 14, 0.4, null, lump(0.2, 0.6)));
    mus.push(extTube(bandPts(-6, 1.2, 3, 0.3, 0.22), t => 0.45 + 0.25 * Math.pow(Math.abs(t * 2 - 1), 2), 10, 0.5, null, lump(0.2, 0.7)));
    for (let k = 0; k < (left ? 44 : 38); k++) { const d0 = R(-half * 0.55, half * 0.42), d1 = d0 + R(5, 13) * (rand() < 0.5 ? 1 : -1) * 0.8, a0 = R(0, 6.283), a1 = a0 + R(-0.9, 0.9), w = R(0.26, 0.6);
      if (Math.min(rAt(i, d0), rAt(i, d1)) < 6.5) continue;
      mus.push(extTube(bandPts(d0, a0, d1, a1, R(0.03, 0.16)), t => w * (0.75 + 0.75 * Math.pow(Math.abs(t * 2 - 1), 2.5)), 10, 0.6, null, lump(0.22, 0.8))); }
    add(g, new THREE.Mesh(mergeGeos(THREE, mus), muscleMat));
    const anchor = P(i, 3, -4.5, 6.5);
    const a = V(), b = V();
    const edgeAt = (ed, k, out) => { const o = inV.open, c = inV.closed, j = ed.vi * 3; return out.set(o[j] + (c[j] - o[j]) * k, o[j + 1] + (c[j + 1] - o[j + 1]) * k, o[j + 2] + (c[j + 2] - o[j + 2]) * k); };
    return { group: g, anchor, update(dt, t, beat) {
      const ph = beat - Math.floor(beat);
      const rdm = riderDm(i);
      // AV valves shut during the squeeze (lub), outflow valves open then ease shut (dub); eased so nothing snaps
      const cAV = sm(0.0, 0.16, ph) * (1 - sm(0.40, 0.62, ph));
      const cSL = 1 - sm(0.06, 0.22, ph) * (1 - sm(0.36, 0.56, ph));
      valves.forEach(v => { const target = (v.semilunar ? cSL : cAV) * 0.94 * sm(4, 11, Math.abs(rdm - v.dmV)); v.c += (target - v.c) * Math.min(1, dt * 14); v.mesh.morphTargetInfluences[0] = v.c; });
      let q = 0;
      for (let k = 0; k < cords.length; k++) {
        const c = cords[k]; bp.set(0, 0, 0);
        for (let w = 0; w < c.es.length; w++) bp.add(edgeAt(c.es[w], inV.c, a));
        bp.multiplyScalar(1 / c.es.length).lerp(c.tip, 1 - c.f); b.copy(bp);
        setStrand(ch, q++, c.tip, b, 0.15);
        for (let w = 0; w < c.es.length; w++) setStrand(ch, q++, b, edgeAt(c.es[w], inV.c, a), 0.085);
      }
      ch.instanceMatrix.needsUpdate = true;
    } };
  }
  out[1] = heart(1, false);
  out[3] = heart(3, true);

  /* ======================= 2, 4, 5, 6, 10. LUNGS, BRAIN, LIVER, KIDNEY, MUSCLE: see organs.js ======================= */
  {
    const H = { THREE, C, P, rAt, R, V, group, add, extTube, setStrand, drift, tgt, tissue, U, T, qq, q2: new THREE.Quaternion(), m4, sv, dv, qY, basisAt, B2, extMat, unitCyl };
    out[2] = lungs(H, 2); out[4] = brain(H, 4); out[5] = liver(H, 5); out[6] = kidney(H, 6);
    if (SET[10]) out[10] = muscle(H, 10);
  }

  /* ======================= 8. FINGERTIP: hairpin capillary loops in the dermal papillae, under the fingerprint ridges ======================= */
  {
    const i = 8; seed(808); const g = group(i);
    // epidermis seen through the thin vessel wall: a ridged ceiling (fingerprint ridges) of pale layered skin
    const sheet = new THREE.PlaneGeometry(46, 30, 120, 60), sp = sheet.attributes.position;
    const skinMat = tissue(THREE, U, { color: 0xe8b8a4, nmap: T.endo.nmap, normal: 0.5, rough: 0.55, sss: 0xff8060, sssAmt: 1.0, thin: 0.6, rim: 0.3, rimCol: 0xffd0c0, env: 0.7, side: THREE.DoubleSide });
    const sv2 = V();
    for (let q = 0; q < sp.count; q++) { const x = sp.getX(q), y = sp.getY(q); const ridge = Math.pow(0.5 + 0.5 * Math.sin(x * 0.55 + Math.sin(y * 0.08) * 2.0), 2.2); P(i, y * 1.3, x * 0.9, 9.5 - ridge * 2.2, sv2); sp.setXYZ(q, sv2.x, sv2.y, sv2.z); }
    sheet.computeVertexNormals(); add(g, new THREE.Mesh(sheet, skinMat));
    // dermal papillae (soft bumps rising under each ridge), each holding a hairpin capillary loop
    const papMat = tissue(THREE, U, { color: 0xd88a84, nmap: T.endo.nmap, normal: 0.6, rough: 0.45, clearcoat: 0.7, ccRough: 0.2, sss: 0xff5040, sssAmt: 1.1, thin: 0.7, rim: 0.4, rimCol: 0xffb0a0, env: 0.8, transparent: true, fresAlpha: true, opMin: 0.35, opMax: 0.9, depthWrite: false });
    const paps = [], loops = [];
    for (let row = -3; row <= 3; row++) for (let c = 0; c < 9; c++) {
      const x = row * 5.7 + R(-0.5, 0.5), dm = -18 + c * 4.5 + R(-0.6, 0.6); if (Math.abs(x) < 3.2) continue;
      const base = P(i, dm, x, 2.8), top = P(i, dm, x * 0.92, 7.2); paps.push({ base, top });
      const pts = []; for (let q = 0; q <= 10; q++) { const ang = q / 10 * Math.PI, hh = Math.sin(ang); pts.push(P(i, dm + Math.cos(ang) * 0.55, x * (1 - 0.08 * hh), 3.0 + hh * 3.9).toArray()); }
      loops.push(extTube(pts, t => 0.2 + 0.05 * Math.sin(t * 3.14), 7, 0.25));
    }
    const pg = new THREE.SphereGeometry(1, 16, 12); pg.translate(0, 1, 0);
    const pm = new THREE.InstancedMesh(pg, papMat, paps.length); pm.renderOrder = 2;
    paps.forEach((q, k) => { dv.subVectors(q.top, q.base); const h = dv.length(); qq.setFromUnitVectors(qY, dv.normalize()); m4.compose(q.base, qq, sv.set(1.3, h * 0.55, 1.3)); pm.setMatrixAt(k, m4); });
    add(g, pm); add(g, new THREE.Mesh(mergeGeos(THREE, loops), extMat));
    // wavy collagen fibres of the dermis below
    const fibs = []; for (let k = 0; k < 70; k++) { const a = R(0, 6.283), rr = R(3.2, 9), dm = R(-20, 20); fibs.push([P(i, dm, Math.cos(a) * rr, Math.min(1.5, Math.sin(a) * rr)), P(i, dm + R(-4, 4), Math.cos(a + R(-0.6, 0.6)) * rr, Math.min(1.5, Math.sin(a) * rr - R(0, 2)))]); }
    const colMat = tissue(THREE, U, { color: 0xdcb4a4, rough: 0.35, clearcoat: 0.6, ccRough: 0.2, sss: 0xffc0a0, sssAmt: 0.6, rim: 0.5, rimCol: 0xfff4e8, env: 0.9 });
    const fm = new THREE.InstancedMesh(unitCyl, colMat, fibs.length); fibs.forEach((f, k) => setStrand(fm, k, f[0], f[1], 0.035)); add(g, fm);
    tgt(paps[Math.floor(paps.length / 2)].top.clone(), g, { tag: 'organ', label: 'Fingertip capillary loop', fact: 'Under your fingerprints, tiny capillaries make hairpin loops that reach up toward the skin.', radius: 2.0 });
    out[i] = { group: g, anchor: P(i, 6, 0, 8) };
  }

  /* ======================= 9. THE GUT: inside an intestinal villus, finger-like villi all around ======================= */
  {
    const i = 9; seed(909); const g = group(i);
    const vm = tissue(THREE, U, { map: T.net.map, nmap: T.net.nmap, normal: 0.7, color: 0xffd0c0, rough: 0.36, clearcoat: 0.5, ccRough: 0.15, sss: 0xff6a50, sssAmt: 1.2, thin: 0.5, rim: 0.6, rimCol: 0xffd8c8, env: 1.0 });
    const lp = []; for (let k = 0; k <= 12; k++) { const t = k / 12; lp.push(new THREE.Vector2(Math.max(0.02, 1 - Math.pow(t, 3)) * (1 + 0.04 * Math.sin(t * 20)), t)); }
    const vg = new THREE.LatheGeometry(lp, 18);
    const vil = [];
    for (let k = 0; k < 90 && vil.length < 40; k++) { const a = R(0, 6.283), rr = R(4.5, 11), dm = R(-17, 17); if (vil.some(v => Math.hypot(v.dm - dm, v.x - Math.cos(a) * rr, v.y - Math.sin(a) * rr) < 3.4)) continue; vil.push({ dm, x: Math.cos(a) * rr, y: Math.sin(a) * rr }); }
    const im = new THREE.InstancedMesh(vg, vm, vil.length);
    vil.forEach((v, k) => { const base = P(i, v.dm, v.x * 1.6, v.y * 1.6), tip = P(i, v.dm + R(-1, 1), v.x * 0.7, v.y * 0.7); dv.subVectors(base, tip); const h = dv.length(); qq.setFromUnitVectors(qY, dv.normalize()); m4.compose(tip, qq, sv.set(R(1.1, 1.5), h, R(1.1, 1.5))); im.setMatrixAt(k, m4); });
    add(g, im);
    // the lacteal: the pale lymph vessel in the core of our villus, right beside the capillary. Fat from food goes into it, not into the blood.
    { const pts = []; for (let k = 0; k <= 8; k++) { const dm = -15 + k * 3.75; pts.push(P(i, dm, -(rAt(i, dm) + 1.15) * 0.8, -(rAt(i, dm) + 1.15) * 0.6 + 0.25 * Math.sin(k * 1.3)).toArray()); }
      const lac = extTube(pts, t => 0.82 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) + 0.12, 12, 0.7);
      add(g, new THREE.Mesh(lac, tissue(THREE, U, { map: T.endo.map, nmap: T.endo.nmap, color: 0xfff2c8, rough: 0.35, sss: 0xffe890, sssAmt: 1.2, thin: 0.8, glow: 0x3a341c, rim: 0.5, rimCol: 0xfffbe0, env: 0.9 })));
      tgt(P(i, 0, -(rAt(i, 0) + 1.15) * 0.8, -(rAt(i, 0) + 1.15) * 0.6), g, { tag: 'organ', label: 'Lacteal (lymph vessel)', fact: 'Fat from your food does not go straight into the blood. It enters this pale lymph vessel, called a lacteal, in the middle of each villus.', radius: 1.2 }); }
    out[i] = { group: g, anchor: P(i, 6, -4, 8) };
  }

  /* ======================= VEIN VALVES: two thin cusps in a valve sinus; open as you pass, drift shut behind you ======================= */
  {
    const vMat = tissue(THREE, U, { color: 0xd89098, nmap: T.endo.nmap, normal: 0.4, rough: 0.34, clearcoat: 0.6, ccRough: 0.12, sss: 0xff4a58, sssAmt: 1.4, thin: 0.95,
      rim: 0.6, rimCol: 0xffc8d0, side: THREE.DoubleSide, env: 1.1, transparent: true, fresAlpha: true, opMin: 0.28, opMax: 0.85, depthWrite: false });
    const BB = mkB(), e = V(), p = V();
    C.SG.forEach(seg => { const list = (C.PROF[seg.id] && C.PROF[seg.id].vvalves) || []; list.forEach((sV, vi) => {
      const ra = radS(seg.k, sV) * 0.97; basisS(seg.k, sV, BB);
      const A = 14, Tn = 10, len = ra * 1.5, pos = [], cl = [], uv = [], idx = [];
      for (let c = 0; c < 2; c++) {
        const c0 = c * Math.PI + vi * 0.7, base = pos.length / 3;
        for (let tq = 0; tq <= Tn; tq++) for (let aq = 0; aq <= A; aq++) {
          const a = aq / A, t = tq / Tn, al = c0 + (a - 0.5) * Math.PI * 0.98;
          e.copy(BB.X).multiplyScalar(Math.cos(al)).addScaledVector(BB.Y, Math.sin(al) * 0.8);
          const bulge = 0.75 + 0.25 * Math.sin(Math.PI * a);
          p.copy(BB.p).addScaledVector(e, ra * (1 - 0.1 * t)).addScaledVector(BB.T, len * t * bulge); pos.push(p.x, p.y, p.z);   // open: lying against the wall
          const cr = ra * (1 - t * (0.99 - 0.04 * Math.sin(Math.PI * a)));
          p.copy(BB.p).addScaledVector(e, cr).addScaledVector(BB.T, len * (0.55 * t + 0.25 * Math.sin(Math.PI * t) * Math.sin(Math.PI * a))); cl.push(p.x, p.y, p.z);   // shut: the cusps meet in the middle
          uv.push(a, t);
        }
        for (let tq = 0; tq < Tn; tq++) for (let aq = 0; aq < A; aq++) { const q0 = base + tq * (A + 1) + aq; idx.push(q0, q0 + 1, q0 + A + 1, q0 + 1, q0 + A + 2, q0 + A + 1); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(cl, 3)); gc.setIndex(idx); gc.computeVertexNormals();
      geo.morphAttributes.position = [gc.attributes.position]; geo.morphAttributes.normal = [gc.attributes.normal];
      const mesh = new THREE.Mesh(geo, vMat); mesh.morphTargetInfluences = [0]; mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
      // the thickened ridge (agger) where the cusps attach
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ra, 0.16, 8, 48), vMat); ring.applyMatrix4(new THREE.Matrix4().makeBasis(BB.X, BB.Y, BB.T).setPosition(BB.p)); ring.frustumCulled = false; scene.add(ring);
      cullables.push({ obj: mesh, test: () => inVis(seg.k, sV - 24, sV + 24) }); cullables.push({ obj: ring, test: () => inVis(seg.k, sV - 24, sV + 24) });
      C.updates.push((dt, t) => {
        if (!mesh.visible) return;
        const d = C.route.seg === seg.k ? C.route.s - sV : 1e9;
        let c = 0.45 + 0.25 * Math.sin(t * 1.7 + vi);              // slow muscle-pump rhythm when you are far away
        if (Math.abs(d) < 30) c = d < 0 ? c * sm(3, 14, -d) : Math.max(c * 0.3, 0.75 * sm(2, 12, d));   // pushed open as you come through, drifts shut behind you
        mesh.morphTargetInfluences[0] = c;
      });
    }); });
  }

  /* ======================= 7. THE TOES: capillary squeeze, single file (the cells are in blood.js) ======================= */
  out[7] = { group: null, anchor: null };
  return out;
}

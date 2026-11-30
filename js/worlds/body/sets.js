// The set pieces: bone marrow, right heart, lungs, left heart, brain, liver, kidney, toes.
// Everything is placed relative to the ride path (dm = metres along the path from the stop, x/y = across it).
import { ringTube, curveRings, mergeGeos, blob, mergeVerts, strutGeo, noise3 } from './geo.js';
import { rand, seed } from './tex.js';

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
    const sm1 = new THREE.InstancedMesh(strutGeo(THREE, 9), boneMat, struts.length);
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
    const cm = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.09, 2.2, 1.1), cellMat, cells.length);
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
    const ebBody = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.06, 2, 3.7), cellMat, ebs.length);
    const nucMat = tissue(THREE, U, { color: 0x6a2a78, rough: 0.35, clearcoat: 1, ccRough: 0.1, sss: 0x9040c0, sssAmt: 0.8, rim: 0.4, rimCol: 0xd090ff, env: 1 });
    const ebNuc = new THREE.InstancedMesh(blob(THREE, 1, 2, 0.12, 2.5, 6.1), nucMat, ebs.length);
    const ebCol = new THREE.Color(0xe0606c);
    ebs.forEach((e, k) => { m4.compose(e.w, qq.identity(), sv.set(0.62, 0.56, 0.62)); ebBody.setMatrixAt(k, m4); ebBody.setColorAt(k, ebCol); });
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
    const valves = [], bp = V(), e = V(), p = V();
    // each valve gets its own soft light on the far side, so the thin leaflets glow through (back-lit) as you approach
    function valve(dmV, n, lenK, semilunar, label, fact) {
      const ra = rAt(i, dmV) * 0.97; basisAt(i, dmV, B2);
      const Bp = B2.p.clone(), X = B2.X.clone(), Y = B2.Y.clone(), Tt = B2.T.clone();
      const A = 20, Tn = 14, len = ra * lenK, pos = [], cl = [], uv = [], idx = [], edges = [];
      for (let k = 0; k < n; k++) {
        const c0 = k * 6.2832 / n + (semilunar ? 0.5 : 0.2), base = pos.length / 3;
        for (let tq = 0; tq <= Tn; tq++) for (let aq = 0; aq <= A; aq++) {
          const a = aq / A, t = tq / Tn, al = c0 + (a - 0.5) * 6.2832 / n * 0.985, sa = Math.sin(Math.PI * a);
          e.copy(X).multiplyScalar(Math.cos(al)).addScaledVector(Y, Math.sin(al));
          // open: the leaflet hangs downstream like a soft funnel, free edge gently scalloped
          const sc = 0.72 + 0.28 * sa, scal = semilunar ? 0 : 0.035 * Math.sin(a * Math.PI * 7) * t * t;
          p.copy(Bp).addScaledVector(e, ra * (1 - (semilunar ? 0.26 : 0.2) * t - scal - 0.05 * Math.sin(Math.PI * t) * sa)).addScaledVector(Tt, len * t * sc);
          pos.push(p.x, p.y, p.z);
          // shut: the belly billows a little upstream, then the free margin folds downstream where the leaflets press together
          const reach = semilunar ? 0.97 : 0.95 - 0.05 * (1 - sa), fold = sm(0.62, 1, t);
          const cr = ra * (1 - reach * sm(0, 0.86, t) * (0.985 - 0.03 * (1 - sa)));
          const ax = semilunar ? len * (0.4 * t - 0.8 * Math.sin(Math.PI * Math.min(1, t * 1.08)) * Math.pow(sa, 0.8)) : len * (-0.2 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (0.35 + 0.65 * sa) + 0.3 * fold);
          p.copy(Bp).addScaledVector(e, Math.max(0.05, cr)).addScaledVector(Tt, ax);
          cl.push(p.x, p.y, p.z); uv.push(a * (semilunar ? 1 : 2), t);
        }
        for (let tq = 0; tq < Tn; tq++) for (let aq = 0; aq < A; aq++) { const q0 = base + tq * (A + 1) + aq; idx.push(q0, q0 + 1, q0 + A + 1, q0 + 1, q0 + A + 2, q0 + A + 1); }
        if (!semilunar) for (let q = 0; q < 9; q++) { const a = 0.06 + 0.88 * q / 8; edges.push({ vi: base + (Tn - (q % 3 === 1 ? 2 : 0)) * (A + 1) + Math.round(a * A), al: c0 + (a - 0.5) * 6.2832 / n * 0.985 }); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(cl, 3)); gc.setIndex(idx); gc.computeVertexNormals();
      geo.morphAttributes.position = [gc.attributes.position]; geo.morphAttributes.normal = [gc.attributes.normal];
      const mat = tissue(THREE, U, { map: LF.map, nmap: LF.nmap, normal: 1.3, color: 0xf0dad0, rough: 0.4, clearcoat: 0.6, ccRough: 0.14,
        sss: 0xff8468, sssAmt: 1.2, thin: 1.0, rim: 0.12, rimCol: 0xfff2e6, side: THREE.DoubleSide, env: 1.0,
        backPos: Bp.clone().addScaledVector(Tt, ra * 1.6), backI: 0.9, backCol: 0xffc8b0 });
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
        mus.push(extTube([V().lerpVectors(base, tip, 0.8).toArray(), V().copy(tip).addScaledVector(off, 0.5).toArray(), ht.toArray()], t => 0.62 - 0.4 * t, 10, 0.3, null, lump(0.2, 0.9)));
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
    const cyl = new THREE.CylinderGeometry(0.8, 1, 1, 7, 1, true); cyl.translate(0, 0.5, 0);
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
        setStrand(ch, q++, c.tip, b, 0.06);
        for (let w = 0; w < c.es.length; w++) setStrand(ch, q++, b, edgeAt(c.es[w], inV.c, a), 0.036);
      }
      ch.instanceMatrix.needsUpdate = true;
    } };
  }
  out[1] = heart(1, false);
  out[3] = heart(3, true);

  /* ======================= 2. THE LUNGS: alveoli as translucent bubbles in a capillary net ======================= */
  {
    const i = 2; seed(404); const g = group(i);
    const alvMat = tissue(THREE, U, { map: T.net.map, nmap: T.net.nmap, normal: 0.6, color: 0xffffff, rough: 0.22, clearcoat: 1, ccRough: 0.05, env: 1.3, sss: 0xff6a74, sssAmt: 1.3, thin: 0.3,
      rim: 0.6, rimCol: 0xffd6dc, transparent: true, fresAlpha: true, opMin: 0.55, opMax: 1.0, depthWrite: false });
    const sph = [];
    for (let c = 0; c < 13; c++) {
      const dm = -33 + c * 5.4 + R(-1.5, 1.5), a = R(0, 6.283), D = R(8.5, 19);
      for (let k = 0; k < 9; k++) {
        const r = R(2.2, 4.2), oa = a + R(-0.5, 0.5), oD = D + R(-3, 4), odm = dm + R(-4, 4);
        if (oD - r < 4.4) continue;
        if (sph.some(s => Math.hypot(s.dm - odm, s.x - Math.cos(oa) * oD, s.y - Math.sin(oa) * oD) < (s.r + r) * 0.78)) continue;
        sph.push({ dm: odm, x: Math.cos(oa) * oD, y: Math.sin(oa) * oD, r, w: P(i, odm, Math.cos(oa) * oD, Math.sin(oa) * oD) });
      }
    }
    const am = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), alvMat, sph.length);
    sph.forEach((s, k) => { qq.setFromAxisAngle(sv.set(rand() - .5, rand() - .5, rand() - .5).normalize(), rand() * 6); m4.compose(s.w, qq, sv.set(s.r, s.r, s.r)); am.setMatrixAt(k, m4); });
    am.renderOrder = 1; add(g, am);
    // capillaries hugging the alveoli
    const caps = [];
    for (let k = 0; k < 16; k++) { const s = sph[Math.floor(rand() * sph.length)]; basisAt(i, s.dm, B2); const ax = V().set(rand() - .5, rand() - .5, rand() - .5).normalize(), p1 = V().crossVectors(ax, B2.T).normalize(), p2 = V().crossVectors(ax, p1);
      const pts = []; for (let q = 0; q <= 10; q++) { const ang = q / 10 * 4.2; pts.push(V().copy(s.w).addScaledVector(p1, Math.cos(ang) * (s.r + 0.3)).addScaledVector(p2, Math.sin(ang) * (s.r + 0.3)).addScaledVector(ax, Math.sin(q * 0.8) * 0.4).toArray()); }
      caps.push(extTube(pts, () => 0.32, 8, 0.5)); }
    add(g, new THREE.Mesh(mergeGeos(THREE, caps), extMat));
    // oxygen in (pale blue-white), carbon dioxide out (dim violet)
    const st = [], en = [], co = [], o2 = new THREE.Color(0xbfefff), co2 = new THREE.Color(0x8a6aa0);
    for (let k = 0; k < 300; k++) { const s = sph[Math.floor(rand() * sph.length)]; const dir = V().set(-s.x, -s.y, 0).normalize(); const surf = P(i, s.dm, s.x + dir.x * s.r, s.y + dir.y * s.r); const core = P(i, s.dm + R(-2, 2), R(-1.2, 1.2), R(-1.2, 1.2));
      if (k < 210) { st.push(surf); en.push(core); co.push(o2); } else { st.push(core); en.push(surf); co.push(co2); } }
    g.add(drift(st, en, co, 0.09, 0.09));
    { let bs = sph[0]; sph.forEach(q => { if (Math.abs(q.dm - 6) + Math.hypot(q.x, q.y) * 0.3 < Math.abs(bs.dm - 6) + Math.hypot(bs.x, bs.y) * 0.3) bs = q; });
      tgt(bs.w.clone(), g, { tag: 'organ', label: 'Lung air sac (alveolus)', fact: 'Oxygen passes into your blood through walls far thinner than a human hair.', radius: bs.r }); }
    out[i] = { group: g, anchor: P(i, 9, -7, 11) };
  }

  /* ======================= 4. THE BRAIN: neurons with slow travelling signals, astrocytes hugging the vessel ======================= */
  {
    const i = 4; seed(505); const g = group(i, 20);
    const geos = [], sparks = [];
    const rv = 2.6;
    for (let nI = 0; nI < 7; nI++) {
      const dm = -26 + nI * 8.5 + R(-2, 2), a = nI * 2.4 + R(-0.5, 0.5), D = R(6.5, 11);
      const c = P(i, dm, Math.cos(a) * D, Math.sin(a) * D), ph = rand();
      const soma = blob(THREE, 1.5, 3, 0.12, 1.8, nI * 1.3, [1, 1.35, 1]);
      soma.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(qq.setFromAxisAngle(sv.set(rand() - .5, rand() - .5, rand() - .5).normalize(), rand() * 3)).setPosition(c));
      soma.setAttribute('aSig', new THREE.BufferAttribute(new Float32Array(soma.attributes.position.count * 2).map((v, q) => q % 2 ? ph : 0), 2));
      geos.push(soma);
      if (nI === 3) tgt(c.clone(), g, { tag: 'organ', label: 'Brain neuron', fact: 'Your brain has about 86 billion neurons, the nerve cells that send signals.', radius: 2.2 });
      const walk = (start, dir0, n, step, wob) => { const pts = [start.toArray()], p = start.clone(), d = dir0.clone(); for (let k = 0; k < n; k++) { d.x += R(-wob, wob); d.y += R(-wob, wob); d.z += R(-wob, wob); d.normalize(); p.addScaledVector(d, step); pts.push(p.toArray()); } return pts; };
      for (let k = 0; k < 6; k++) {
        const d0 = V().set(rand() - .5, rand() - .5, rand() - .5).normalize();
        const pts = walk(V().copy(c).addScaledVector(d0, 1.0), d0, 6, R(1.4, 2.2), 0.5);
        geos.push(extTube(pts, t => 0.42 * (1 - t) + 0.05, 7, 0.55, [0, ph + k * 0.13]));
        const mid = V().fromArray(pts[3]), d1 = V().set(rand() - .5, rand() - .5, rand() - .5).normalize();
        const sub = walk(mid, d1, 4, 1.4, 0.6); geos.push(extTube(sub, t => 0.2 * (1 - t) + 0.04, 6, 0.5, [5, ph + k * 0.21]));
        sparks.push(V().fromArray(pts[pts.length - 1]), V().fromArray(sub[sub.length - 1]));
      }
      // the axon: long, gently curving away
      const ad = V().copy(c).sub(P(i, dm, 0, 0)).normalize().addScaledVector(V().set(rand() - .5, rand() - .5, rand() - .5), 0.8).normalize();
      const ax = walk(V().copy(c).addScaledVector(ad, 1.2), ad, 10, 3.6, 0.22);
      geos.push(extTube(ax, t => 0.24 + 0.03 * Math.sin(t * 60), 8, 0.6, [0, ph]));
    }
    // astrocytes: star-shaped helper cells whose end-feet wrap the vessel (part of the blood-brain barrier)
    for (let k = 0; k < 4; k++) {
      const dm = -18 + k * 12, a = R(0, 6.283), c = P(i, dm, Math.cos(a) * 6.2, Math.sin(a) * 6.2);
      const soma = blob(THREE, 0.9, 2, 0.2, 2.4, 9 + k); soma.translate(c.x, c.y, c.z);
      soma.setAttribute('aSig', new THREE.BufferAttribute(new Float32Array(soma.attributes.position.count * 2).fill(-1), 2)); geos.push(soma);
      for (let q = 0; q < 8; q++) {
        let end;
        if (q < 4) { const ea = a + R(-0.9, 0.9); end = P(i, dm + R(-4, 4), Math.cos(ea) * (rv + 0.2), Math.sin(ea) * (rv + 0.2)); }
        else end = V().copy(c).add(V().set(R(-6, 6), R(-6, 6), R(-6, 6)));
        const mid = V().lerpVectors(c, end, 0.5).add(V().set(R(-1, 1), R(-1, 1), R(-1, 1)));
        geos.push(extTube([c.toArray(), mid.toArray(), end.toArray()], t => q < 4 ? 0.22 + 0.25 * Math.pow(t, 6) : 0.2 * (1 - t) + 0.03, 6, 0.5, [0, -1]));
      }
    }
    const neuMat = tissue(THREE, U, { color: 0xb88ac8, rough: 0.36, clearcoat: 0.5, ccRough: 0.15, sss: 0xb050ff, sssAmt: 0.8, thin: 0.6,
      rim: 0.9, rimCol: 0xe0b8ff, signal: true, sigCol: 0x7fe8ff, env: 0.9, emissive: 0x2a1040 });
    add(g, new THREE.Mesh(mergeGeos(THREE, geos), neuMat));
    const sc = sparks.map(() => new THREE.Color(rand() < 0.5 ? 0x8ff0ff : 0xffd27f));
    g.add(drift(sparks, sparks, sc, 0.22, 0.06));
    out[i] = { group: g, anchor: P(i, 6, 9, -7) };
  }

  /* ======================= 5. THE LIVER: hepatocyte plates seen through a fenestrated sinusoid ======================= */
  {
    const i = 5; seed(606); const g = group(i);
    const cubeG = (() => { let gg = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4).toNonIndexed(); gg = mergeVerts(THREE, gg); const p = gg.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), l = Math.hypot(x, y, z), n = noise3(x * 3, y * 3, z * 3) - 0.5; const f = 0.55; p.setXYZ(k, (x + (x / l * 0.62 - x) * f) * (1 + n * 0.1), (y + (y / l * 0.62 - y) * f) * (1 + n * 0.1), (z + (z / l * 0.62 - z) * f) * (1 + n * 0.1)); } gg.computeVertexNormals(); return gg; })();
    const hepMat = tissue(THREE, U, { nmap: T.marrow.nmap, normal: 0.8, color: 0xffffff, rough: 0.5, clearcoat: 0.5, ccRough: 0.25, sss: 0xff6030, sssAmt: 0.6, thin: 0.5, rim: 0.15, rimCol: 0xffa070, env: 0.7 });
    const hp = [0x8a3a26, 0x7c3020, 0x96462c, 0x70281c].map(c => new THREE.Color(c));
    const cells = [];
    for (let pl = 0; pl < 4; pl++) { const th = Math.PI / 4 + pl * Math.PI / 2; for (let row = 0; row < 4; row++) { const rho = 4.5 + row * 3.25; for (let dm = -27; dm <= 27; dm += 3.3) { const j = R(-0.3, 0.3); cells.push({ dm: dm + R(-0.3, 0.3), x: Math.cos(th + j * 0.05) * (rho + j), y: Math.sin(th + j * 0.05) * (rho + j), th }); } } }
    const hm = new THREE.InstancedMesh(cubeG, hepMat, cells.length);
    const mb = new THREE.Matrix4();
    cells.forEach((c, k) => { const w = P(i, c.dm, c.x, c.y); basisAt(i, c.dm, B2); mb.makeBasis(B2.X, B2.Y, B2.T); qq.setFromRotationMatrix(mb); const q2 = new THREE.Quaternion().setFromAxisAngle(B2.T, c.th); qq.premultiply(q2); m4.compose(w, qq, sv.set(R(2.9, 3.3), R(1.6, 1.9), R(2.9, 3.4))); hm.setMatrixAt(k, m4); hm.setColorAt(k, hp[Math.floor(rand() * hp.length)]); });
    add(g, hm);
    // neighbouring sinusoids in the gaps between plates
    const tubes = [];
    for (let s = 0; s < 4; s++) { const th = s * Math.PI / 2, pts = []; for (let k = 0; k <= 8; k++) { const dm = -30 + k * 7.5, rho = 8.4 + Math.sin(k * 0.8 + s) * 0.6; pts.push(P(i, dm, Math.cos(th) * rho, Math.sin(th) * rho).toArray()); } tubes.push(extTube(pts, () => 1.9, 14)); }
    add(g, new THREE.Mesh(mergeGeos(THREE, tubes), extMat));
    // Kupffer cells (the liver's clean-up crew) clinging to the inside of our sinusoid
    const kupMat = tissue(THREE, U, { color: 0xf0d8dc, rough: 0.5, clearcoat: 0.4, ccRough: 0.3, sss: 0xffa0b0, sssAmt: 0.8, rim: 0.4, rimCol: 0xfff0f0, env: 0.8 });
    const kup = new THREE.InstancedMesh(blob(THREE, 1, 3, 0.2, 2.0, 2.2, [1.3, 0.45, 1.0]), kupMat, 9);
    for (let k = 0; k < 9; k++) { const dm = -22 + k * 5.5 + R(-2, 2), a = R(0, 6.283), rr = rAt(i, dm) - 0.32; const w = P(i, dm, Math.cos(a) * rr, Math.sin(a) * rr); const n = V().subVectors(P(i, dm, 0, 0), w).normalize(); qq.setFromUnitVectors(qY, n); m4.compose(w, qq, sv.set(0.9, 0.9, 0.9)); kup.setMatrixAt(k, m4); }
    add(g, kup);
    tgt(P(i, 5, Math.cos(Math.PI / 4) * 6.2, Math.sin(Math.PI / 4) * 6.2), g, { tag: 'organ', label: 'Liver cells (hepatocytes)', fact: 'The liver can regrow lost tissue. It is one of the few organs that can regenerate.', radius: 2.6 });
    out[i] = { group: g, anchor: P(i, 14, 0, 6) };
  }

  /* ======================= 6. THE KIDNEY: inside a glomerulus, in Bowman's capsule ======================= */
  {
    const i = 6; seed(707); const g = group(i);
    const cen = P(i, 0, 0, -2), RC = 21;
    const capMat = tissue(THREE, U, { map: T.endo.map, nmap: T.endo.nmap, color: 0xffd2b0, rough: 0.4, clearcoat: 0.9, ccRough: 0.15, sss: 0xffa050, sssAmt: 1.1, thin: 0.6,
      rim: 0.25, rimCol: 0xffd0a0, holes: true, caustic: true, causAmt: 0.5, side: THREE.BackSide, env: 0.9 });
    // holes where our capillary passes through the capsule wall
    let hk = 0;
    for (const sgn of [-1, 1]) { let lo = 0, hi = 34 * sgn; for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (P(i, mid, 0, 0).distanceTo(cen) < RC) lo = mid; else hi = mid; } const h = P(i, lo, 0, 0); capMat.userData.holes[hk++].set(h.x, h.y, h.z, rAt(i, lo) + 0.8); }
    const capsule = new THREE.Mesh(new THREE.SphereGeometry(RC, 56, 36), capMat); capsule.position.copy(cen); add(g, capsule);
    // the glomerular tuft: other capillary loops all around ours
    const loops = [], podo = [], fs = [], fe = [], fc = [], gold = new THREE.Color(0xffd890);
    for (let k = 0; k < 9; k++) {
      const a0 = R(0, 6.283), pts = [];
      for (let q = 0; q <= 7; q++) { const t = q / 7, dm = -13 + 26 * t, a = a0 + Math.sin(t * 3.1416) * R(1.2, 2.2) * (k % 2 ? 1 : -1), rho = 3.6 + Math.sin(t * 3.1416) * R(4, 10); pts.push(P(i, dm, Math.cos(a) * rho, Math.sin(a) * rho).toArray()); }
      loops.push(extTube(pts, () => 1.25, 12, 0.5));
      for (let q = 0; q < 5; q++) { const pp = V().fromArray(pts[1 + Math.floor(rand() * 6)]).add(V().set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(1.5)); podo.push(pp); }
      for (let q = 0; q < 30; q++) { const pp = V().fromArray(pts[1 + Math.floor(rand() * 6)]); const d = V().subVectors(pp, cen).normalize(); fs.push(V().copy(pp).addScaledVector(d, 1.3)); fe.push(V().copy(pp).addScaledVector(d, R(6, 11)).add(V().set(R(-2, 2), R(-2, 2), R(-2, 2)))); fc.push(gold); }
    }
    add(g, new THREE.Mesh(mergeGeos(THREE, loops), extMat));
    const podMat = tissue(THREE, U, { color: 0xf3d6c8, rough: 0.45, clearcoat: 0.4, ccRough: 0.3, sss: 0xffa080, sssAmt: 0.8, rim: 0.4, rimCol: 0xffe8d8, env: 0.8 });
    const pm = new THREE.InstancedMesh(blob(THREE, 1, 3, 0.18, 2.0, 5.5, [1.2, 0.6, 1.0]), podMat, podo.length);
    podo.forEach((p, k) => { qq.setFromAxisAngle(sv.set(rand() - .5, rand() - .5, rand() - .5).normalize(), rand() * 6); m4.compose(p, qq, sv.set(0.8, 0.8, 0.8)); pm.setMatrixAt(k, m4); });
    add(g, pm);
    g.add(drift(fs, fe, fc, 0.1, 0.07));
    tgt(podo[Math.floor(podo.length / 2)].clone(), g, { tag: 'organ', label: 'Kidney filter (glomerulus)', fact: 'Each kidney has about a million of these filters, called nephrons.', radius: 2.2 });
    out[i] = { group: g, anchor: P(i, 4, -7, 9) };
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
      cullables.push({ obj: mesh, test: () => inVis(seg.k, sV - 70, sV + 70) }); cullables.push({ obj: ring, test: () => inVis(seg.k, sV - 70, sV + 70) });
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

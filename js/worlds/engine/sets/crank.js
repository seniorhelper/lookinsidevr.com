// The crankcase: the crankshaft swings four connecting rods, pistons slide in their bores overhead, warm amber oil
// pools in the pan and droplets fly off the counterweights. Then the crankcase ventilation (PCV) valve.
import * as THREE from 'three';
import { room, roomAO, roundRect, densify, carve, flange, merge, sweep, withColor, helix, circle, rod } from '../geo.js';
import { motes, droplets } from '../fx.js';
import { rng } from '../tex.js';
import { CAM_W } from './top.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; x.updateMatrix(); return x; };
const AX = { y: -24, z: -18 }, THROW = 10, ROD = 32, CYL = [26, 62, 98, 134], PH = [0, Math.PI, Math.PI, 0];

// darken a geometry's vertex colours toward its lower edge (soft contact shading)
function shadeY(g, y0, y1, k) { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const f = k + (1 - k) * THREE.MathUtils.smoothstep(p.getY(i), y0, y1); c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); } return g; }

function web(phase) {   // crank web + counterweight, extruded along X, thickness 2.4
  const s = new THREE.Shape(), n = 40, pts = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI * 0.62 + i / n * Math.PI * 0.76; pts.push([Math.cos(a) * 11.5, Math.sin(a) * 11.5]); }   // counterweight arc (away from the pin)
  for (let i = 0; i <= n; i++) { const a = -Math.PI * 0.55 + i / n * Math.PI * 1.1; pts.push([THROW + Math.cos(a) * 4.6, Math.sin(a) * 4.6]); }   // round end around the pin
  // order: pin end first (ccw), then counterweight
  const ord = pts.slice(n + 1).concat(pts.slice(0, n + 1));
  ord.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -1.2); g.rotateY(Math.PI / 2);      // extrusion along X; shape x -> -Z, shape y -> Y
  g.rotateX(Math.PI / 2);                                // shape +x (the pin side) now points +Y
  g.rotateX(phase); return withColor(g);
}

export function crank(K, g) {
  const M = K.M, R = rng(13);
  const prof = densify(roundRect(-40, 40, -46, 12, 8, 5), 3);
  const rm = room(0, 162, prof, { ao: roomAO(prof, 0, 162, 0.5, 6), uvS: 12, step: 3 });
  const holes = [{ p: V(0, 0, 0), d: V(1, 0, 0), r: 12, depth: 3, snap: true }, { p: V(162, 0, 0), d: V(1, 0, 0), r: 1e4, depth: 0.02 }];
  CYL.forEach(x => holes.push({ p: V(x, 12, AX.z), d: V(0, 1, 0), r: 12.35, depth: 3, snap: true }));   // a hair inside the liner, so no sliver of sky shows
  carve(rm, holes); g.add(mesh(rm, M.castOil));
  // far end wall, rebuilt as one clean face with a round PCV opening (the room's own coarse cap could not hold a small hole)
  { const sh = new THREE.Shape(prof.map(([a, b]) => new THREE.Vector2(a, b))), ho = new THREE.Path(); ho.absarc(0, 0, 4.3, 0, Math.PI * 2, true); sh.holes.push(ho);
    const ew = new THREE.ShapeGeometry(sh, 48), ep = ew.attributes.position, uv = ew.attributes.uv, c = new Float32Array(ep.count * 3);
    for (let i = 0; i < ep.count; i++) { const a = ep.getX(i), b = ep.getY(i), f = Math.min(1, Math.max(Math.abs(a) / 40, Math.abs(b + 17) / 29)), k = Math.max(0.35, (1 - 0.25 * Math.pow(f, 6)) * (0.8 + 0.2 * Math.min(1, Math.hypot(a, b) / 9)));
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; uv.setXY(i, a / 12, b / 12); }
    ew.setAttribute('color', new THREE.BufferAttribute(c, 3)); ew.rotateY(-Math.PI / 2); ew.translate(162, 0, 0); g.add(mesh(ew, M.castOil)); }
  g.add(mesh(flange(V(161.7, 0, 0), V(1, 0, 0), 4.4, 0.45), M.rubber));
  // six hex bolts holding the ventilation fitting to the end wall
  { const bl = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3, b = withColor(new THREE.CylinderGeometry(0.55, 0.55, 0.45, 6)); b.rotateZ(Math.PI / 2); b.translate(161.75, Math.sin(a) * 6.3, Math.cos(a) * 6.3); bl.push(b);
      const w = withColor(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 16)); w.rotateZ(Math.PI / 2); w.translate(161.95, Math.sin(a) * 6.3, Math.cos(a) * 6.3); bl.push(w); }
    g.add(mesh(merge(bl), M.steel)); }
  // cylinder liners overhead (honed bores), seen from below
  const lin = CYL.map(x => { const pts = [V(x, 11.5, AX.z), V(x, 26, AX.z), V(x, 42, AX.z)]; return sweep(pts, () => circle(12.5, 40), { caps: [false, true], uvS: 10, ao: (i, j, a, b, s, f) => (f !== undefined ? 0.12 : [0.75, 0.6, 0.3][i]) }); });   // capped: nothing shows past the pistons
  g.add(mesh(merge(lin), M.bore));
  // the crankshaft: main journals, pins, webs with counterweights; one mesh turning about X
  const parts = [];
  [6, 44, 80, 116, 152].forEach(x => { const j = withColor(new THREE.CylinderGeometry(4, 4, 7, 28)); j.rotateZ(Math.PI / 2); j.translate(x, 0, 0); parts.push(j); });
  CYL.forEach((x, k) => { const ph = PH[k];
    const pin = withColor(new THREE.CylinderGeometry(3.4, 3.4, 7, 24)); pin.rotateZ(Math.PI / 2); pin.translate(x, Math.cos(ph) * THROW, Math.sin(ph) * THROW); parts.push(pin);
    [-4.7, 4.7].forEach(dx => { const w = web(ph); w.translate(x + dx, 0, 0); parts.push(w); }); });
  const nose = withColor(new THREE.CylinderGeometry(2.6, 2.6, 8, 20)); nose.rotateZ(Math.PI / 2); nose.translate(-1, 0, 0); parts.push(nose);
  const crankM = new THREE.Mesh(merge(parts), M.forged); crankM.position.set(0, AX.y, AX.z); g.add(crankM);
  // main bearing caps under each main journal, tied together by a cast ladder frame, each cap held by two big bolts.
  // Bearing shells show as a thin bronze-coloured band where the cap meets the journal.
  { const cp = [], bolts = [], MAINS = [6, 44, 80, 116, 152];
    MAINS.forEach(x => {
      const sh = new THREE.Shape(); sh.moveTo(-7.5, -11); sh.lineTo(7.5, -11); sh.lineTo(7.5, -2.5); sh.absarc(0, 0, 4.25, 0, Math.PI, true); sh.lineTo(-7.5, -2.5); sh.lineTo(-7.5, -11);
      const capG = new THREE.ExtrudeGeometry(sh, { depth: 4.4, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 2, curveSegments: 12 });
      capG.translate(0, 0, -2.2); capG.rotateY(Math.PI / 2); capG.translate(x, AX.y, AX.z); withColor(capG);
      { const c = capG.attributes.color, p = capG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) - AX.y; c.setXYZ(i, 0.62 + 0.38 * THREE.MathUtils.smoothstep(y, -11, -3), 0.6 + 0.38 * THREE.MathUtils.smoothstep(y, -11, -3), 0.58 + 0.36 * THREE.MathUtils.smoothstep(y, -11, -3)); } }
      cp.push(capG);
      const shell = withColor(new THREE.TorusGeometry(4.12, 0.16, 6, 32, Math.PI), 0.9); shell.rotateY(Math.PI / 2); shell.rotateX(Math.PI); shell.translate(x, AX.y, AX.z); bolts.push(shell);
    });
    // the ladder frame: two long cast rails under the caps, clear of the counterweights' swing (radius 11.5)
    [-5.4, 5.4].forEach(dz => { const rail = withColor(new THREE.BoxGeometry(150, 2.2, 2.6)); rail.translate(79, AX.y - 12.6, AX.z + dz); shadeY(rail, AX.y - 13.7, AX.y - 11.5, 0.7); cp.push(rail);
      MAINS.forEach(x => { const hd = withColor(new THREE.CylinderGeometry(1.15, 1.15, 1.0, 6)); hd.translate(x, AX.y - 14.2, AX.z + dz); bolts.push(hd); }); });
    g.add(mesh(merge(cp), M.cast));
    g.add(mesh(merge(bolts), M.steel));
    // oil pickup: a bent tube from the ladder frame down to a round strainer sitting in the oil
    const tube = withColor(rod([V(80, AX.y - 10.8, AX.z + 1.5), V(80.6, AX.y - 14.5, AX.z + 3), V(84, -39, AX.z + 8.5), V(88, -38.7, AX.z + 12)], 0.85, 12, 28), 0.8);
    const cup = withColor(new THREE.LatheGeometry([[0.01, 0.1], [3.2, 0.1], [3.6, 0.6], [3.6, 1.6], [1.0, 2.2], [0.95, 2.7]].map(([r, y]) => new THREE.Vector2(r, y)), 36), 0.85); cup.translate(89.5, -40.6, AX.z + 12.6);
    g.add(mesh(merge([tube, cup]), M.steel));
  }
  // rods and pistons (instanced, 4 each)
  const rodG = (() => { const p = [];
    const big = withColor(new THREE.CylinderGeometry(5.2, 5.2, 3.4, 28)); big.rotateZ(Math.PI / 2); p.push(big);
    const small = withColor(new THREE.CylinderGeometry(2.6, 2.6, 3, 20)); small.rotateZ(Math.PI / 2); small.translate(0, ROD, 0); p.push(small);
    const web2 = withColor(new THREE.BoxGeometry(1.2, ROD - 6, 3.0)); web2.translate(0, ROD / 2, 0); p.push(web2);
    [-1.25, 1.25].forEach(z => { const f = withColor(new THREE.BoxGeometry(2.6, ROD - 7, 0.6)); f.translate(0, ROD / 2, z); p.push(f); });
    [-3.6, 3.6].forEach(z => { const b = withColor(new THREE.CylinderGeometry(0.8, 0.8, 4, 6)); b.rotateZ(Math.PI / 2); b.translate(0, -1.5, z); p.push(b); });
    return merge(p); })();
  const pisG = (() => { const p = []; const sk = withColor(new THREE.CylinderGeometry(12.2, 12.2, 15, 48, 4)); sk.translate(0, 1.5, 0);
    const c = sk.attributes.color, pp = sk.attributes.position; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); const k = (y > 6 && y < 8.8) ? 0.45 : 1; c.setXYZ(i, k, k, k); }
    p.push(sk); const boss = withColor(new THREE.CylinderGeometry(3.4, 3.4, 13, 20)); boss.rotateZ(Math.PI / 2); p.push(boss); return merge(p); })();
  const rods = new THREE.InstancedMesh(rodG, M.forged, 4), pis = new THREE.InstancedMesh(pisG, M.alu, 4);
  rods.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pis.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rods.frustumCulled = pis.frustumCulled = false; g.add(rods); g.add(pis);
  // the oil pan pool: dark amber, glossy, rippling slowly
  const pool = withColor(new THREE.PlaneGeometry(162, 80, 1, 1)); pool.rotateX(-Math.PI / 2); pool.translate(81, -40, 0);
  { const uv = pool.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 4.5); }
  const poolM = new THREE.Mesh(pool, M.oil); poolM.matrixAutoUpdate = false; poolM.updateMatrix(); g.add(poolM);
  const pa = new THREE.Object3D(); pa.position.set(72, -40, 14); g.add(pa); K.target(pa, 'oilPan', 6);
  const ca = new THREE.Object3D(); ca.position.set(98, AX.y, AX.z + 8); g.add(ca); K.target(ca, 'oilCrank', 6);
  // oil droplets flung off the counterweights, plus slow drips from the ceiling (one draw)
  const NO = 900, drops = droplets({ n: NO, R, size: 0.16, color: 0x8a4c0c, gravity: -7, life: 2.4, alpha: 0.95, emit: (i, p, v) => {
    if (i % 5 === 4) { p.set(8 + R() * 146, 11, -34 + R() * 34); v.set(0, -0.5, 0); return; }
    const k = (R() * 4) | 0, a = R() * Math.PI * 2, rr = 11.5; p.set(CYL[k] + (R() - 0.5) * 10, AX.y + Math.cos(a) * rr, AX.z + Math.sin(a) * rr);
    const sp = 3 + R() * 4; v.set((R() - 0.5) * 1.5, -Math.sin(a) * sp + 2, Math.cos(a) * sp); if (v.z > 0) v.z *= 0.45; } });
  drops.geometry.setDrawRange(0, NO); g.add(drops); K.scaleable.push([drops, NO]);
  const mo = motes({ box: new THREE.Box3(V(2, -38, -38), V(160, 10, 38)), n: Math.round(260 * K.q), color: 0xffa040, size: 0.07, drift: [0.2, -0.1, 0.05], R, alpha: 0.35 });
  g.add(mo); K.scaleable.push([mo, 260]);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(0, 0, 0), s = V(1, 1, 1);
  let vis = true;
  return {
    setVisible(v) { vis = v; },
    update(dt, t) {
      if (!vis) return;
      const th = t * CAM_W * 2;     // crankshaft: twice the camshaft speed
      crankM.rotation.x = th; crankM.updateMatrix();
      for (let k = 0; k < 4; k++) { const a = PH[k] + th, py = Math.cos(a) * THROW, pz = Math.sin(a) * THROW, yp = py + Math.sqrt(ROD * ROD - pz * pz);
        e.set(Math.atan2(-pz, yp - py), 0, 0); q.setFromEuler(e); p.set(CYL[k], AX.y + py, AX.z + pz); m4.compose(p, q, s); rods.setMatrixAt(k, m4);
        q.identity(); p.set(CYL[k], AX.y + yp, AX.z); m4.compose(p, q, s); pis.setMatrixAt(k, m4); }
      rods.instanceMatrix.needsUpdate = true; pis.instanceMatrix.needsUpdate = true;
      K.M.tex.ripple.offset.set(t * 0.013, t * 0.008);
    } };
}

/* ---------------- the PCV valve ---------------- */
export function pcv(K, g) {
  const M = K.M;
  const body = []; for (let i = 0; i <= 18; i++) body.push(V(-1 + i * 2, 0, 0)); body.push(V(36.2, 0, 0));   // reaches into the hose's mouth: no open ring at the joint
  g.add(mesh(sweep(body, i => circle(i > 2 && i < 16 ? 4.3 : i > 17 ? 3.96 : 4.0, 32), { uvS: 6, ao: i => (i > 2 && i < 16 ? 0.95 : 0.7) }), M.steel));
  const sp = withColor(helix(3.3, 18, 0.34, 7, 8)); sp.rotateZ(-Math.PI / 2); sp.translate(7, 0, 0);
  const seat = withColor(new THREE.TorusGeometry(3.4, 0.55, 12, 36)); seat.rotateY(Math.PI / 2); seat.translate(28, 0, 0);
  const cup = withColor(new THREE.TorusGeometry(3.4, 0.4, 10, 36)); cup.rotateY(Math.PI / 2); cup.translate(6.6, 0, 0);
  g.add(mesh(merge([sp, seat, cup]), M.alu));
  const a = new THREE.Object3D(); a.position.set(16, 0, 0); g.add(a); K.target(a, 'pcv', 4);
  return { update() {} };
}

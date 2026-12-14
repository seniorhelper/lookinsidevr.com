// Top of the engine: under the cam cover, two camshafts with egg-shaped lobes press bucket tappets and valve springs.
// At the front, the timing chain loops from the big camshaft sprocket down a sloping chest to the small crankshaft
// sprocket (half the size, so the crank turns twice per cam turn). Everything turns slowly and smoothly.
import * as THREE from 'three';
import { room, roomAO, roundRect, carve, flange, merge, sweep, withColor, helix } from '../geo.js';
import { motes } from '../fx.js';
import { rng } from '../tex.js';
import { localCurve } from './intake.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; x.updateMatrix(); return x; };
export const CAM_W = Math.PI * 2 / 40;       // camshaft: one slow turn every 40 s
const CYL = [18, 46, 74, 102], ORDER_PHASE = [0, 270, 90, 180];   // firing order 1-3-4-2 -> cam quarter turns
const lobeR = d => 3 + 1.9 * Math.pow(Math.max(0, Math.cos(d)), 2.2);

function gearShape(r, teeth, depth) {
  const s = new THREE.Shape(), n = teeth * 10;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, w = Math.cos(a * teeth), rr = r + 0.42 * Math.sign(w) * Math.pow(Math.abs(w), 0.6); const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.32, 0, Math.PI * 2, true); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -depth / 2); g.rotateY(Math.PI / 2); return withColor(g);
}

export function top(K, g) {
  const M = K.M, R = rng(11);
  const prof = roundRect(-24, 24, -22, 8, 7, 5);
  const rm = room(0, 136, prof, { ao: roomAO(prof, 0, 136, 0.5, 5), uvS: 12 });   // runs on past the timing chest's mouth, so the chest's open top end always looks back into the cover
  carve(rm, [{ p: V(0, 0, 0), d: V(1, 0, 0), r: 4.7, depth: 3, snap: true }, { p: V(122, -18, 24), d: V(0, -0.6, 0.8).normalize(), r: 11, depth: 9 }]);
  g.add(mesh(rm, M.castOil));
  { const sh = new THREE.Shape(); sh.moveTo(-16, -16); sh.lineTo(16, -16); sh.lineTo(16, 6); sh.lineTo(-16, 6); sh.closePath();   // flat face inside the entry wall,
    const h = new THREE.Path(); h.absarc(0, 0, 4.7, 0, Math.PI * 2, true); sh.holes.push(h);                                        // so the hose's hole is a clean round cut
    const b = withColor(new THREE.ShapeGeometry(sh, 24), 0.85); b.rotateY(Math.PI / 2); b.translate(0.1, 0, 0); g.add(mesh(b, M.castOil)); }
  // the cover's cast detail: stiffening ribs across the ceiling, bolt bosses along both walls, and the black rubber gasket
  // line where the cover sits on the cylinder head. All merged, so they add two draws.
  { const cd = [], gk = [flange(V(0.3, 0, 0), V(1, 0, 0), 4.8, 0.45)];
    [19, 46, 74, 100].forEach(x => { const rb = withColor(new THREE.BoxGeometry(1.3, 1.5, 33)); rb.translate(x, 7.35, 0);
      const p = rb.attributes.position, c = rb.attributes.color; for (let i = 0; i < p.count; i++) { const k = p.getY(i) > 7.5 ? 0.55 : 0.9; c.setXYZ(i, k, k, k); } cd.push(rb); });
    for (let x = 10; x <= 114; x += 26) [-1, 1].forEach(sd => { const b = withColor(new THREE.CylinderGeometry(1.5, 1.7, 1.6, 16), 0.85); b.rotateX(Math.PI / 2); b.translate(x, -4.5, sd * 23.3); cd.push(b);
      const hole = withColor(new THREE.CircleGeometry(0.6, 12), 0.15); hole.rotateY(sd > 0 ? Math.PI : 0); hole.translate(x, -4.5, sd * 22.48); cd.push(hole); });
    g.add(mesh(merge(cd), M.castOil));
    [[-1, 3, 121], [1, 3, 108]].forEach(([sd, x0, x1]) => { const gs = withColor(new THREE.BoxGeometry(x1 - x0, 0.8, 0.5)); gs.translate((x0 + x1) / 2, -8.2, sd * 23.85); gk.push(gs); });   // the +Z run stops at the timing-chest opening
    g.add(mesh(merge(gk), M.rubber)); }

  // camshafts (axis along X), one mesh each
  const lobeBase = (() => { const s = new THREE.Shape(), n = 64; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = lobeR(a); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (!i) s.moveTo(x, y); else s.lineTo(x, y); }
    const e = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 4 });
    e.translate(0, 0, -1.2); e.rotateY(Math.PI / 2);   // extrusion -> X; profile angle 0 -> -Z
    e.rotateX(Math.PI / 2); return withColor(e); })();                                  // nose now points +Y
  const cams = [], lobes = [];
  [[11, 0], [-11, 100]].forEach(([z, off], ci) => {
    const parts = [];
    const shaftG = withColor(new THREE.CylinderGeometry(1.6, 1.6, 115.5, 20)); shaftG.rotateZ(Math.PI / 2); shaftG.translate(59.75, 0, 0);   // ends in the sprocket hub, clear of the ride parts.push(shaftG);
    [6, 32, 60, 88, 112].forEach(x => { const j = withColor(new THREE.CylinderGeometry(2.3, 2.3, 3, 24)); j.rotateZ(Math.PI / 2); j.translate(x, 0, 0); parts.push(j); });
    CYL.forEach((cx, k) => [-3.6, 3.6].forEach(dx => { const psi = THREE.MathUtils.degToRad(-ORDER_PHASE[k] + off); const l = lobeBase.clone(); l.rotateX(psi); l.translate(cx + dx, 0, 0); parts.push(l); lobes.push({ x: cx + dx, z, psi, cam: ci }); }));
    const cm = new THREE.Mesh(merge(parts), M.alu); cm.position.set(0, -12, z); g.add(cm); cams.push(cm);
  });
  // bearing caps and pedestals, plug tubes, tappet bosses (static)
  const st = [], dk = [];
  [6, 32, 60, 88, 112].forEach(x => [11, -11].forEach(z => {
    const cap = withColor(new THREE.BoxGeometry(4.2, 3.4, 8.5)); cap.translate(x, -8.9, z); st.push(cap);
    const ped = withColor(new THREE.BoxGeometry(4.2, 8.4, 8.5)); ped.translate(x, -17.6, z); st.push(ped);
    [-3, 3].forEach(dz => { const b = withColor(new THREE.CylinderGeometry(0.75, 0.75, 0.8, 6)); b.translate(x, -6.8, z + dz); st.push(b); }); }));
  CYL.forEach(cx => { const t = withColor(new THREE.CylinderGeometry(2.1, 2.1, 14, 24, 1, true)); t.translate(cx, -15, 0); st.push(t);
    const rim = withColor(new THREE.TorusGeometry(2.1, 0.3, 8, 24)); rim.rotateX(Math.PI / 2); rim.translate(cx, -8, 0); st.push(rim);
    const c = withColor(new THREE.CircleGeometry(2.0, 20)); c.rotateX(-Math.PI / 2); c.translate(cx, -8.4, 0); dk.push(c); });
  lobes.forEach(l => { const b = withColor(new THREE.TorusGeometry(2.55, 0.35, 8, 24)); b.rotateX(Math.PI / 2); b.translate(l.x, -21.7, l.z); st.push(b); });
  g.add(mesh(merge(st), M.cast)); g.add(mesh(merge(dk), M.dark));
  const wellAnchor = new THREE.Object3D(); wellAnchor.position.set(74, -8, 0); g.add(wellAnchor); K.target(wellAnchor, 'plugWell', 3);
  // tappets and springs (instanced, moved by the lobes)
  const tg = withColor(new THREE.CylinderGeometry(2.2, 2.2, 2, 24)), sg = withColor(helix(1.65, 1, 0.24, 5, 6));
  const taps = new THREE.InstancedMesh(tg, M.steel, lobes.length), springs = new THREE.InstancedMesh(sg, M.steel, lobes.length);
  taps.instanceMatrix.setUsage(THREE.DynamicDrawUsage); springs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  taps.frustumCulled = springs.frustumCulled = false; g.add(taps); g.add(springs);
  const anchorSpring = new THREE.Object3D(); anchorSpring.position.set(46 + 3.6, -19, 11); g.add(anchorSpring); K.target(anchorSpring, 'camValve', 3);
  // oil: a drop clinging under a bearing cap and a few glossy puddles on the floor
  const drop = withColor(new THREE.SphereGeometry(0.55, 16, 12)); drop.scale(1, 1.45, 1); drop.translate(60, -11.3, 15.6);
  const pud = []; for (let i = 0; i < 7; i++) { const c = withColor(new THREE.CircleGeometry(1, 24)); c.scale(2 + R() * 4, 1.5 + R() * 2.5, 1); c.rotateX(-Math.PI / 2); c.translate(8 + i * 16 + R() * 6, -21.94, (R() - 0.5) * 22); pud.push(c); }
  g.add(mesh(merge([drop]), M.oil)); g.add(mesh(merge(pud), K.oilFilm));
  const dropAnchor = new THREE.Object3D(); dropAnchor.position.set(60, -11.3, 15.6); g.add(dropAnchor); K.target(dropAnchor, 'oilCam', 2.5);

  /* ---- the timing chest: a sloping tunnel down the front of the engine ---- */
  const lc = localCurve('top'), tp = [];
  for (let i = 0; i <= 200; i++) { const v = lc.getPoint(i / 200); if (v.z > 17) tp.push(v); }   // starts far enough inside the cover that its whole open end sits within the room
  tp.push(tp[tp.length - 1].clone().add(V(3, 0, 0)));
  const tprof = roundRect(-10, 10, -9, 9, 5, 4);
  const chg = sweep(tp, () => tprof, { uvS: 10, ao: (i, j, a, b) => 1 - 0.35 * Math.exp(-(10 - Math.abs(a)) / 3) * Math.exp(-(9 - Math.abs(b)) / 3) * 2 });
  g.add(mesh(chg, M.castOil));
  // the chest's mounting face on the cover wall: a flat cast plate with the tunnel's own outline cut out of it, so the
  // round hole in the wall (wider than the tunnel where the wall meets it at a slant) leaves no open gap around the chest
  { const ZW = 23.9, P = chg.attributes.position, I = chg.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), cut = [];
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { a.fromBufferAttribute(P, I[t + k]); b.fromBufferAttribute(P, I[t + (k + 1) % 3]);
      if ((a.z - ZW) * (b.z - ZW) < 0) { const f = (ZW - a.z) / (b.z - a.z); cut.push([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]); } }
    const cx = cut.reduce((s, q) => s + q[0], 0) / cut.length, cy = cut.reduce((s, q) => s + q[1], 0) / cut.length;
    cut.sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
    const sh = new THREE.Shape(); sh.moveTo(cx - 13.5, cy - 14); sh.lineTo(cx + 13.5, cy - 14); sh.lineTo(cx + 13.5, 1); sh.lineTo(cx - 13.5, 1); sh.closePath();   // the part below the floor is never seen
    const hp = new THREE.Path(); cut.forEach((q, i) => i ? hp.lineTo(q[0], q[1]) : hp.moveTo(q[0], q[1])); hp.closePath(); sh.holes.push(hp);
    const pl = withColor(new THREE.ShapeGeometry(sh), 0.8); pl.scale(1, 1, -1); pl.translate(0, 0, ZW); g.add(mesh(pl, M.castOil)); }
  // sprockets (plane x = 116): big one on the intake camshaft, small one on the crankshaft
  const A = { y: -12, z: 11, r: 7 }, B = { y: -33, z: 44, r: 3.5 };
  const camSp = new THREE.Mesh(merge([gearShape(A.r, 30, 1.1), (() => { const h = withColor(new THREE.CylinderGeometry(2.6, 2.6, 2.2, 24)); h.rotateZ(Math.PI / 2); return h; })()]), M.steel);
  camSp.position.set(116, A.y, A.z); g.add(camSp);
  const crSp = new THREE.Mesh(merge([gearShape(B.r, 15, 1.1), (() => { const h = withColor(new THREE.CylinderGeometry(1.4, 1.4, 2.4, 20)); h.rotateZ(Math.PI / 2); return h; })()]), M.steel);
  crSp.position.set(116, B.y, B.z); g.add(crSp);
  // chain loop = convex hull around both sprockets (at pitch-line radius + half link), resampled finely
  const hullPts = []; [A, B].forEach(c => { for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; hullPts.push([c.y + Math.cos(a) * (c.r + 0.2), c.z + Math.sin(a) * (c.r + 0.2)]); } });
  hullPts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], hi = [];
  for (const p of hullPts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = hullPts.length - 1; i >= 0; i--) { const p = hullPts[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  const hull = lo.slice(0, -1).concat(hi.slice(0, -1));            // counter-clockwise in (y, z): same sense as +X rotation
  const cum = [0]; for (let i = 1; i <= hull.length; i++) { const a = hull[i - 1], b = hull[i % hull.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  // chain guides: a fixed guide shoe along one straight run, a sprung tensioner shoe along the other (black nylon)
  { const gp = [], cy = (A.y + B.y) / 2, cz = (A.z + B.z) / 2; let spans = [];
    for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); spans.push([l, a, b]); }
    spans.sort((p, q) => q[0] - p[0]); spans.slice(0, 2).forEach(([l, a, b], k) => {
      const dy = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, my = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let ny = -dz, nz = dy; if ((my - cy) * ny + (mz - cz) * nz < 0) { ny = -ny; nz = -nz; }
      const shoe = withColor(new THREE.BoxGeometry(2.0, 0.9, l * 0.78), 1.6); const m = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, ny, nz), V(0, dy, dz)); shoe.applyMatrix4(m); shoe.translate(116, my + ny * 0.95, mz + nz * 0.95); gp.push(shoe);
      if (k === 1) { const body = withColor(new THREE.CylinderGeometry(0.9, 0.9, 3.2, 14), 1.2); body.applyMatrix4(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, ny, nz), V(0, dy, dz))); body.translate(116, my + ny * 2.9, mz + nz * 2.9); gp.push(body); }
      else [-0.38, 0.38].forEach(f => { const bt = withColor(new THREE.CylinderGeometry(0.45, 0.45, 2.6, 6), 2.2); bt.rotateZ(Math.PI / 2); bt.translate(116, my + dy * l * f + ny * 0.95, mz + dz * l * f + nz * 0.95); gp.push(bt); });
    });
    g.add(mesh(merge(gp), M.plastic)); }
  const LC = cum[cum.length - 1], PITCH = 2 * Math.PI * A.r / 30, NL = Math.round(LC / PITCH), pitch = LC / NL;
  const lp = []; { const pl = withColor(new THREE.BoxGeometry(0.22, 1.5, 0.62)); [-0.45, 0.45].forEach(x => { const c = pl.clone(); c.translate(x, 0, 0); lp.push(c); });
    [-0.66, 0.66].forEach(y => { const pin = withColor(new THREE.CylinderGeometry(0.2, 0.2, 1.25, 8)); pin.rotateZ(Math.PI / 2); pin.translate(0, y, 0); lp.push(pin); }); }
  const links = new THREE.InstancedMesh(merge(lp), M.steel, NL); links.instanceMatrix.setUsage(THREE.DynamicDrawUsage); links.frustumCulled = false; g.add(links);
  const chainAnchor = new THREE.Object3D(); chainAnchor.position.set(116, -36.8, 44); g.add(chainAnchor);
  const cdrop = withColor(new THREE.SphereGeometry(0.4, 14, 10)); cdrop.scale(1, 1.5, 1); cdrop.translate(116.7, -37.5, 44); g.add(mesh(cdrop, M.oil)); K.target(chainAnchor, 'oilChain', 2.5);
  const mo = motes({ box: new THREE.Box3(V(2, -21, -22), V(122, 6, 22)), n: Math.round(240 * K.q), color: 0xffb04a, size: 0.07, drift: [0.4, 0.05, 0.1], R, alpha: 0.35 });
  g.add(mo); K.scaleable.push([mo, 240]);

  // scratch objects (no allocation in update)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), s = V(1, 1, 1), bx = V(1, 0, 0), by = V(0, 0, 0), bz = V(0, 0, 0);
  const at = (d, outP, outT) => { d = ((d % LC) + LC) % LC; let lo2 = 0, hi2 = cum.length - 1; while (hi2 - lo2 > 1) { const mid = (lo2 + hi2) >> 1; if (cum[mid] <= d) lo2 = mid; else hi2 = mid; }
    const a = hull[lo2], b = hull[(lo2 + 1) % hull.length], k = (d - cum[lo2]) / (cum[lo2 + 1] - cum[lo2] || 1);
    outP.set(116, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); outT.set(0, b[0] - a[0], b[1] - a[1]).normalize(); };
  let vis = true;
  return {
    setVisible(v) { vis = v; },
    update(dt, t) {
      if (!vis) return;
      const th = t * CAM_W;
      cams[0].rotation.x = th; cams[1].rotation.x = th; camSp.rotation.x = th; crSp.rotation.x = th * 2;
      cams[0].updateMatrix(); cams[1].updateMatrix(); camSp.updateMatrix(); crSp.updateMatrix();
      for (let i = 0; i < lobes.length; i++) { const l = lobes[i], lift = lobeR(Math.PI - (l.psi + th)) - 3;
        p.set(l.x, -16 - lift, l.z); m4.compose(p, q.identity(), s.set(1, 1, 1)); taps.setMatrixAt(i, m4);
        p.set(l.x, -22, l.z); m4.compose(p, q, s.set(1, 5 - lift, 1)); springs.setMatrixAt(i, m4); }
      taps.instanceMatrix.needsUpdate = true; springs.instanceMatrix.needsUpdate = true;
      const off = th * A.r;
      for (let i = 0; i < NL; i++) { at(i * pitch + off, p, by); bz.crossVectors(bx, by); m4.makeBasis(bx, by, bz); m4.setPosition(p); links.setMatrixAt(i, m4); }
      links.instanceMatrix.needsUpdate = true;
    } };
}

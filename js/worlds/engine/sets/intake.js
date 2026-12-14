// Air intake: the air box with its pleated paper filter (a folded landscape), then the throttle body with its
// butterfly plate. All coordinates are the set's local frame (entry at the origin, heading +X).
import * as THREE from 'three';
import { room, roomAO, roundRect, carve, flange, merge, sweep, grid, withColor, circle } from '../geo.js';
import { motes, shaft } from '../fx.js';
import { LOCAL } from '../path.js';
import { rng, fbm } from '../tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const line = (x0, x1, step, y = 0, z = 0) => { const o = [], n = Math.ceil((x1 - x0) / step); for (let i = 0; i <= n; i++) o.push(V(x0 + (x1 - x0) * i / n, y, z)); return o; };
export const localCurve = name => new THREE.CatmullRomCurve3(LOCAL[name].map(q => V(q[0], q[1], q[2])), false, 'centripetal');
const mesh = (g, m, o = {}) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = o.dyn || false; if (!o.dyn) x.updateMatrix(); return x; };

/* ---------------- the air box ---------------- */
export function airbox(K, g) {
  const R = rng(7), M = K.M;
  const prof = roundRect(-42, 42, -48, 14, 6, 5);
  const box = room(0, 140, prof, { ao: roomAO(prof, 0, 140, 0.45, 6), uvS: 12 });
  carve(box, [{ p: V(0, 0, 0), d: V(1, 0, 0), r: 9.2, depth: 3, snap: true }, { p: V(140, -38, 0), d: V(1, 0, 0), r: 9.2, depth: 3, snap: true }]);
  g.add(mesh(box, M.plastic));
  // flat bosses inside both end walls around the inlet and outlet holes: the walls' coarse end triangles lose too much
  // around a carved hole, and these keep the ends closed with a clean round opening
  { const boss = (cy, y0, y1, x, sd) => { const sh = new THREE.Shape(); sh.moveTo(-34, y0); sh.lineTo(34, y0); sh.lineTo(34, y1); sh.lineTo(-34, y1); sh.closePath();
      const h = new THREE.Path(); h.absarc(0, cy, 9.2, 0, Math.PI * 2, true); sh.holes.push(h); const b = withColor(new THREE.ShapeGeometry(sh, 24), 0.85); b.rotateY(sd * Math.PI / 2); b.translate(x, 0, 0); return b; };
    g.add(mesh(merge([boss(0, -24, 13.9, 0.1, 1), boss(-38, -47.9, -12, 139.9, -1)]), M.plastic)); }
  g.add(mesh(merge([flange(V(0.4, 0, 0), V(1, 0, 0), 9.4, 0.8), flange(V(139.6, -38, 0), V(1, 0, 0), 9.4, 0.8)]), M.rubber));

  // the pleated paper: a zig-zag sheet with soft rounded folds, ridges 12 m apart, spanning the whole box
  const tri = z => { const f = ((z / 12) % 1 + 1) % 1, t = 1 - Math.abs(f * 2 - 1), c = (1 - Math.cos(Math.PI * 2 * z / 12)) / 2; return t * 0.55 + c * 0.45; };
  const sheetY = z => -26 + 18 * tri(z);
  const noise = fbm(64, 4, 3, 5);
  const sheet = grid(70, 168, (i, j) => { const x = i * 140, z = -42 + j * 84; return [x, sheetY(z), z]; });
  { const p = sheet.attributes.position, uv = sheet.attributes.uv, c = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), tz = tri(z), nz = noise[((Math.floor(x / 140 * 63) & 63) * 64) + (Math.floor((z + 42) / 84 * 63) & 63)];
      const ao = 0.5 + 0.5 * tz, dust = Math.max(0, 1 - x / 110) * 0.35 * (0.6 + nz * 0.8), edge = 1 - 0.35 * Math.exp(-Math.min(x, 140 - x) / 5);
      c[k * 3] = ao * edge * (1 - dust * 0.25); c[k * 3 + 1] = ao * edge * (1 - dust * 0.3); c[k * 3 + 2] = ao * edge * (1 - dust * 0.36);
      uv.setXY(k, x / 12, z * 1.9 / 12); }
    sheet.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  // where the rider squeezes through: a ragged gap between the fibres
  const cross = V(88, -26, 0), dir = V(16, -9, 0).normalize();
  carve(sheet, [{ p: cross, d: dir, r: 4.4, depth: 5 }, { p: V(78, -21.5, 0), d: dir, r: 3.6, depth: 6 }]);   // the tear runs back up the fold, so the paper never brushes the rider
  g.add(mesh(sheet, M.paper));

  // loose fibres around the gap (one instanced draw)
  const e1 = V(0, 0, 1), e2 = new THREE.Vector3().crossVectors(dir, e1).normalize();
  const fg = withColor(new THREE.CylinderGeometry(0.08, 0.08, 1, 5, 1)), NF = 140, fib = new THREE.InstancedMesh(fg, M.paper, NF);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1), p = V(0, 0, 0), up = V(0, 1, 0), a = V(0, 0, 0), col = new THREE.Color();
  const cross2 = V(78, -21.5, 0);
  for (let i = 0; i < NF; i++) { const two = i % 3 === 0, an = R() * Math.PI * 2, rr = two ? 3.3 + R() * 2.2 : 2.7 + R() * 3.2; p.copy(two ? cross2 : cross).addScaledVector(e1, Math.cos(an) * rr).addScaledVector(e2, Math.sin(an) * rr).addScaledVector(dir, (R() - 0.5) * 1.6);
    const tang = new THREE.Vector3().addScaledVector(e1, -Math.sin(an)).addScaledVector(e2, Math.cos(an)); a.copy(tang).addScaledVector(dir, (R() - 0.5) * 0.8).addScaledVector(V(Math.cos(an), 0, 0), (R() - 0.5) * 0.8).normalize();
    q.setFromUnitVectors(up, a); const L = 2.5 + R() * 4.5, w = 0.6 + R() * 0.9; m4.compose(p, q, s.set(w, L, w)); fib.setMatrixAt(i, m4);
    fib.setColorAt(i, col.setRGB(0.9 + R() * 0.1, 0.85 + R() * 0.1, 0.7 + R() * 0.1)); }
  g.add(fib);

  // trapped dust grains sitting in the folds of the dirty side
  const dg = withColor(new THREE.IcosahedronGeometry(1, 0)), ND = 280, dust = new THREE.InstancedMesh(dg, K.dustMat, ND);
  for (let i = 0; i < ND; i++) { const x = 4 + R() * 120, z = R() < 0.6 ? Math.round((R() * 84 - 42) / 12) * 12 + (R() - 0.5) * 3 : R() * 80 - 40, sc = 0.25 + Math.pow(R(), 2.5) * 1.3;
    p.set(x, sheetY(z) + sc * 0.55, z); q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)); m4.compose(p, q, s.set(sc * (0.7 + R() * 0.6), sc * (0.5 + R() * 0.5), sc * (0.7 + R() * 0.6)));
    if (x > 66 && x < 96 && Math.abs(z) < 7) { m4.setPosition(x < 81 ? 40 : 110, sheetY(18) + sc * 0.55, 18); }   // keep the rider's lane clear (moved, not hidden at the origin)
    dust.setMatrixAt(i, m4); const t = 0.45 + R() * 0.35; dust.setColorAt(i, col.setRGB(t * 1.05, t, t * 0.86)); }
  g.add(dust);

  // daylight pouring in through the inlet, and dust drifting with the air
  g.add(shaft(V(-1, 0, 0), V(80, -16, 0), 7, 24, 0xfff0d6, 0.2));
  K.glows.add(V(0.6, 0, 0), 9, 0xfff3e0, 0.55, 0.03);
  const mo = motes({ box: new THREE.Box3(V(2, -22, -38), V(136, 12, 38)), n: Math.round(520 * K.q), color: 0xffe2b0, size: 0.09, drift: [1.4, -0.12, 0], R, alpha: 0.55 });
  g.add(mo); K.scaleable.push([mo, 520]);
  return { update() {} };
}

/* ---------------- the throttle body ---------------- */
export function throttle(K, g) {
  const R = rng(9), M = K.M;
  const rib = x => 0.22 * (0.5 + 0.5 * Math.cos(Math.PI * 2 * x / 3));
  const tp = line(-2, 41, 1);   // the tube runs on past the side hose, so the hose leaves through plastic, not through the bore
  const tube = sweep(tp, i => circle(9 + rib(tp[i].x), 36), { uvS: 10, ao: (i) => 0.75 + 0.25 * Math.min(1, (tp[i].x + 2) / 6) });
  const hc = localCurve('throttle'), hp = []; for (let i = 0; i <= 60; i++) { const v = hc.getPoint(i / 60); if (v.x > 27.3) hp.push(v); }   // starts low enough that its whole open end sits inside the tube hp.push(hp[hp.length - 1].clone().add(V(2, 0, 0)));
  const hd = hp[1].clone().sub(hp[0]).normalize(), hx = hp.find(v => v.x > 29) || hp[0];   // the wall hole stays where the hose crosses the wall
  carve(tube, [{ p: hx.clone().addScaledVector(hd, 1.5), d: hd, r: 4.7, depth: 6 }]);
  g.add(mesh(tube, M.plastic));
  const bp = line(41.5, 62, 1);
  g.add(mesh(sweep(bp, () => circle(8, 40), { uvS: 6, ao: i => 0.65 + 0.35 * Math.sin(Math.PI * i / (bp.length - 1)) }), M.alu));
  const ring = withColor(new THREE.RingGeometry(7.9, 9.3, 40, 1)); ring.rotateY(-Math.PI / 2); ring.translate(41.6, 0, 0);
  const cap = withColor(new THREE.CircleGeometry(8.2, 40)); cap.rotateY(-Math.PI / 2); cap.translate(61.6, 0, 0);
  g.add(mesh(merge([ring]), M.cast)); g.add(mesh(cap, M.dark));
  // the air-flow sensor ahead of the throttle: a slim housing hanging from the top of the tube, with a small open
  // channel where a fine heated wire sits in the air stream (shape is generic; the fact it illustrates is on the stop)
  { const hs = withColor(new THREE.BoxGeometry(3.6, 4.2, 1.4), 1.3); hs.translate(24, 7.0, -5.2);
    const hole = withColor(new THREE.BoxGeometry(1.6, 1.2, 1.5), 0.25); hole.translate(24.2, 5.6, -5.2);
    const cap = withColor(new THREE.BoxGeometry(4.4, 0.8, 2.2), 1.1); cap.translate(24, 8.9, -5.2);
    g.add(mesh(merge([hs, cap]), M.plastic)); g.add(mesh(hole, M.dark));
    const wire = withColor(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6)); wire.rotateX(Math.PI / 2); wire.translate(24.2, 5.6, -5.2); g.add(mesh(wire, M.steel)); }
  // the butterfly plate on its shaft, with two screws (rotates about local Z)
  const plate = withColor(new THREE.CylinderGeometry(7.82, 7.82, 0.42, 56, 1)); plate.rotateZ(Math.PI / 2);
  const sc1 = withColor(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12)); sc1.rotateZ(Math.PI / 2); const sc2 = sc1.clone(); sc1.translate(-0.33, 2.8, 0); sc2.translate(-0.33, -2.8, 0);
  const sh = withColor(new THREE.CylinderGeometry(0.55, 0.55, 16.5, 14)); sh.rotateX(Math.PI / 2);
  const pivot = new THREE.Group(); pivot.position.set(51.5, 0, 0); g.add(pivot);
  const pm = new THREE.Mesh(merge([plate, sc1, sc2, sh]), M.alu); pivot.add(pm);
  K.target(pivot, 'throttle', 6);
  // the side hose up to the top of the engine
  const hose = sweep(hp, i => circle(4.5 + 0.15 * Math.cos(i * 1.1), 28), { uvS: 6 });
  g.add(mesh(hose, M.rubber));
  g.add(mesh(flange(hp[0].clone().addScaledVector(hd, 0.6), hd, 4.7, 0.45), M.rubber));
  const mo = motes({ box: new THREE.Box3(V(-2, -7, -7), V(38, 7, 7)), n: Math.round(220 * K.q), color: 0xdfe9ff, size: 0.06, drift: [3.2, 0, 0], R, alpha: 0.45 });
  g.add(mo); K.scaleable.push([mo, 220]);
  return { update(dt, t) { pivot.rotation.z = THREE.MathUtils.degToRad(14 + 56 * (0.5 - 0.5 * Math.cos(Math.PI * 2 * t / 9))); } };
}

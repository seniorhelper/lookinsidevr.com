// Intake plenum, then the cylinder head: a cast aluminium runner with the fuel injector misting into it, the intake
// valve, the combustion chamber (pent roof, honed bore, piston, spark plug, flame front) and the exhaust valve and port.
// The four-stroke cycle is tied to where the rider is, so each stroke happens as you pass; at the chamber stop it keeps
// cycling slowly (one cycle every 8 s, one gentle flame per cycle).
import * as THREE from 'three';
import { room, roomAO, roundRect, carve, flange, merge, sweep, withColor, circle, grid, faceRef, rod } from '../geo.js';
import { motes, spray, droplets, flameMesh } from '../fx.js';
import { rng, fbm } from '../tex.js';
import { CH, LOCAL, TAG, LEN, CURVE } from '../path.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; x.updateMatrix(); return x; };

/* ---------------- plenum ---------------- */
export function plenum(K, g) {
  const M = K.M, R = rng(17);
  const prof = roundRect(-22, 22, -16, 16, 6, 5);
  const rm = room(0, 70, prof, { ao: roomAO(prof, 0, 70, 0.45, 5), uvS: 12 });
  const RZ = [-15.6, -5.2, 5.2, 15.6];
  carve(rm, [{ p: V(0, 0, 0), d: V(1, 0, 0), r: 4.3, depth: 3, snap: true }, { p: V(0, 2, -10), d: V(1, 0, 0), r: 8.2, depth: 3, snap: true }, ...RZ.map(z => ({ p: V(70, 0, z), d: V(1, 0, 0), r: 4.6, depth: 3, snap: true }))]);
  g.add(mesh(rm, M.cast));
  // bellmouths: flared trumpet lips on the runners
  const bell = []; RZ.forEach(z => { const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(new THREE.Vector2(4.6 + 2.6 * Math.pow(1 - k, 2), -2.2 * (1 - k) + 0.4 * k)); }
    const l = withColor(new THREE.LatheGeometry(pts, 40)); l.rotateZ(Math.PI / 2); l.translate(69.6, 0, z); bell.push(l); });
  bell.push(flange(V(0.3, 0, 0), V(1, 0, 0), 4.4, 0.45));
  g.add(mesh(merge(bell), M.alu));
  // the other three runners: short capped stubs (seen through their bellmouths)
  const stubs = RZ.filter(z => z !== 5.2).map(z => sweep([V(69, 0, z), V(80, 0, z), V(90, -2, z)], () => circle(4.6, 24), { caps: [false, true], uvS: 8, ao: (i, j, a, b, s, f) => (f !== undefined ? 0.15 : Math.max(0.15, 1 - s / 18)) }));
  g.add(mesh(merge(stubs), M.cast));
  // the back of the throttle plate, seen through its opening
  const tb = withColor(new THREE.CircleGeometry(8.2, 40)); tb.rotateY(Math.PI / 2); tb.translate(-1.2, 2, -10);
  g.add(mesh(tb, M.dark));
  const plate = withColor(new THREE.CylinderGeometry(7.8, 7.8, 0.4, 40)); plate.rotateZ(Math.PI / 2); plate.rotateZ(0.5); plate.translate(-0.6, 2, -10);
  g.add(mesh(plate, M.alu));
  const mo = motes({ box: new THREE.Box3(V(2, -14, -20), V(68, 14, 20)), n: Math.round(200 * K.q), color: 0xdfe8ff, size: 0.06, drift: [1.6, 0, 0.2], R, alpha: 0.4 });
  g.add(mo); K.scaleable.push([mo, 200]);
  return { update() {} };
}

/* ---------------- cylinder head ---------------- */
const n3 = a => V(a[0], a[1], a[2]);
export function head(K, g) {
  const M = K.M, R = rng(19);
  const C = n3(CH.C), nI = n3(CH.nI), nE = n3(CH.nE);
  const ch = new THREE.Group(); ch.position.copy(C); g.add(ch); ch.updateMatrix(); ch.matrixAutoUpdate = false;
  const seat = CH.seats.map(s => V(s[0], s[1], s[2]));         // chamber coords
  const toH = v => v.clone().add(C);
  // --- runner and intake port (head coords), tapering into the rider's intake valve seat (chamber z = +5.2)
  const sI = toH(seat[0]);
  const rp = [V(-2, 0, 0), V(14, 0, 0), V(30, 0, 0), V(44, 0, 0), V(50, 0, 0), V(57, -1.5, 0), sI.clone().addScaledVector(nI, -10), sI.clone().addScaledVector(nI, -5), sI.clone().addScaledVector(nI, -0.2)];
  const rc = new THREE.CatmullRomCurve3(rp, false, 'centripetal'), rpts = rc.getSpacedPoints(80);
  const runner = sweep(rpts, (i, s) => circle(THREE.MathUtils.lerp(4.8, 4.45, THREE.MathUtils.smoothstep(s, 0.6, 1)), 36), { uvS: 9, ao: (i, j, a, b, s) => 0.8 + 0.2 * Math.sin(Math.min(1, s / 70) * 3) });
  g.add(mesh(runner, M.cast));
  // fuel injector: nozzle poking through the top of the port, aimed at the valve
  const tip = V(54.5, 3.45, 0), idir = sI.clone().sub(tip).normalize();
  const nz = withColor(new THREE.CylinderGeometry(0.35, 0.75, 1.6, 20)); const qn = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), idir); nz.applyQuaternion(qn);
  nz.translate(tip.x - idir.x * 0.8, tip.y - idir.y * 0.8, tip.z - idir.z * 0.8);
  const boss = withColor(new THREE.TorusGeometry(1.1, 0.35, 10, 24)); boss.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), idir)); boss.translate(tip.x - idir.x * 1.5, tip.y - idir.y * 1.5, tip.z);
  g.add(mesh(merge([nz, boss]), M.steel));
  const mist = spray({ origin: tip, dir: idir, flow: idir, n: Math.round(700 * K.q), period: 3.6, on: 1.3, life: 3.0, speed: 7, spread: 0.2, size: 0.07, color: 0xf6eccc, R });
  g.add(mist); K.scaleable.push([mist, 700]);

  // --- combustion chamber (chamber coords)
  const B = CH.bore, H = CH.roofH, roofY = (x) => H * (1 - Math.min(1, Math.abs(x) / B));
  const soot = fbm(64, 4, 3, 23), sootAt = (x, z) => soot[(Math.floor((x / B * 0.5 + 0.5) * 63) & 63) * 64 + (Math.floor((z / B * 0.5 + 0.5) * 63) & 63)];
  // bore wall: from below the piston's lowest point up to where it meets the roof
  const wall = grid(64, 26, (u, v) => { const a = u * Math.PI * 2, x = Math.cos(a) * B, z = Math.sin(a) * B, top = roofY(x); return [x, THREE.MathUtils.lerp(CH.wallBot, top, v), z]; });
  { const uv = wall.attributes.uv, p = wall.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), top = roofY(x), k = 1 - 0.45 * Math.exp(-(top - y) / 3) - 0.3 * Math.exp(-(y - CH.wallBot) / 6) - (y > CH.tdc ? 0.25 * sootAt(x, p.getZ(i)) : 0);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = Math.max(0.2, k); uv.setXY(i, uv.getX(i) * 9.4, y / 10); }
    wall.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  faceRef(wall, (m, out) => out.set(0, m.y, 0));
  ch.add(mesh(wall, M.bore));
  // pent roof with the four valve seats and the spark plug hole carved out
  const roof = grid(64, 22, (u, v) => { const a = u * Math.PI * 2, r = v * B, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, roofY(x), z]; });
  { const p = roof.attributes.position, uv = roof.attributes.uv, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 0.95 - 0.55 * sootAt(x, z) * (x > 0 ? 1 : 0.6) - 0.25 * Math.pow(Math.hypot(x, z) / B, 4);
      c[i * 3] = k; c[i * 3 + 1] = k * 0.97; c[i * 3 + 2] = k * 0.93; uv.setXY(i, x / 8, z / 8); }
    roof.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  carve(roof, [...CH.seats.map(s => ({ p: V(s[0], s[1], s[2]), d: n3(s[3] === 'I' ? CH.nI : CH.nE), r: CH.valveR, depth: 3, snap: true })), { p: V(0, H, 0), d: V(0, 1, 0), r: 1.45, depth: 3, snap: true }]);
  faceRef(roof, (m, out) => out.set(m.x, m.y - 10, m.z));
  ch.add(mesh(roof, M.cast));
  // valve seat rings
  const rings = CH.seats.map(s => { const t = withColor(new THREE.TorusGeometry(CH.valveR + 0.05, 0.32, 8, 40)); t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n3(s[3] === 'I' ? CH.nI : CH.nE))); t.translate(s[0], s[1], s[2]); return t; });
  ch.add(mesh(merge(rings), M.steel));
  // ports above the other three valves (stubs) and the rider's exhaust port (sooty)
  const stubPort = (s, n, w) => { const sp = V(s[0], s[1], s[2]); return sweep([sp.clone().addScaledVector(n, -0.2), sp.clone().addScaledVector(n, -6), sp.clone().addScaledVector(n, -11).addScaledVector(w, -3)], () => circle(CH.valveR + 0.05, 28), { caps: [false, true], uvS: 6, ao: (i, j, a, b, sAt, f) => (f !== undefined ? 0.12 : Math.max(0.2, 1 - sAt / 12)) }); };
  ch.add(mesh(merge([stubPort(CH.seats[1], nI, n3(CH.wI)), stubPort(CH.seats[2], nE, n3(CH.wE))]), M.cast));
  const sE = seat[3], xp = [sE.clone().addScaledVector(nE, -0.2), sE.clone().addScaledVector(nE, -5), sE.clone().addScaledVector(nE, -10), V(17, 17.5, -5.2), V(24, 19, -5.2), V(32, 19.5, -5.2), V(35, 19.5, -5.2)];
  const xc = new THREE.CatmullRomCurve3(xp, false, 'centripetal'), xpts = xc.getSpacedPoints(40);
  ch.add(mesh(sweep(xpts, (i, s) => circle(THREE.MathUtils.lerp(4.45, 5, THREE.MathUtils.smoothstep(s, 0, 0.5)), 32), { uvS: 7, ao: (i, j, a, b, s) => 0.7 + 0.3 * Math.min(1, s / 12) }), M.soot));
  // valves (instanced: two intake, two exhaust). Local +Y runs up the stem, away from the chamber.
  const prof = [[0, 0], [3.9, 0], [4.35, 0.25], [4.3, 0.55], [3.2, 1.0], [1.9, 1.8], [1.05, 3.0], [0.78, 4.4], [0.75, 22], [0, 22.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const vg = withColor(new THREE.LatheGeometry(prof, 40)); const valves = new THREE.InstancedMesh(vg, M.steel, 4);
  valves.instanceMatrix.setUsage(THREE.DynamicDrawUsage); valves.frustumCulled = false;
  [[0.95, 0.95, 0.97], [0.95, 0.95, 0.97], [0.55, 0.42, 0.42], [0.55, 0.42, 0.42]].forEach((c, i) => valves.setColorAt(i, new THREE.Color(c[0], c[1], c[2])));
  ch.add(valves);
  // valve guides: bronze-colored bosses where the two stems the rider passes leave the port (the stems slide through them)
  ch.add(mesh(merge([0, 3].map(i => { const sd = seat[i], n = i < 2 ? nI : nE, gd = withColor(new THREE.CylinderGeometry(1.35, 1.6, 3.2, 20), 0.75);
    gd.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n.clone().negate())); const c = sd.clone().addScaledVector(n, -20.2); gd.translate(c.x, c.y, c.z); return gd; })), M.steel));
  // piston: crown with carbon deposits and valve reliefs, plus the top ring land
  const crown = grid(48, 20, (u, v) => { const a = u * Math.PI * 2, r = v * (B - 0.15), x = Math.cos(a) * r, z = Math.sin(a) * r;
    let y = -0.35 * Math.pow(1 - v, 2); CH.seats.forEach(s => { const d = Math.hypot(x - s[0] * 0.85, z - s[2]); y -= 0.45 * THREE.MathUtils.smoothstep(4.6 - d, 0, 0.8); }); return [x, y, z]; });
  { const p = crown.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = sootAt(x * 1.3, z * 1.3), k = THREE.MathUtils.lerp(0.95, 0.08, THREE.MathUtils.smoothstep(d, 0.35, 0.62)) * (1 - 0.3 * Math.pow(Math.hypot(x, z) / B, 6));
      c[i * 3] = k; c[i * 3 + 1] = k * 0.95; c[i * 3 + 2] = k * 0.9; } crown.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  faceRef(crown, (m, out) => out.set(m.x, m.y + 10, m.z));
  const land = withColor(new THREE.CylinderGeometry(B - 0.15, B - 0.15, 9, 64, 3, true)); land.translate(0, -4.6, 0);
  { const c = land.attributes.color, p = land.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = (y > -1.6 && y < -1.0) || (y > -3.6 && y < -3.0) ? 0.3 : 0.85; c.setXYZ(i, k, k, k); } }
  const piston = new THREE.Mesh(merge([crown, land]), M.alu); ch.add(piston);
  // spark plug: ceramic insulator tip, centre electrode, ground strap, threaded shell
  const ins = withColor(new THREE.LatheGeometry([[0, 10.25], [0.32, 10.3], [0.55, 10.9], [0.8, 11.8], [0, 11.8]].map(([r, y]) => new THREE.Vector2(r, y)), 24));
  ch.add(mesh(ins, M.ceramic));
  const el = withColor(new THREE.CylinderGeometry(0.11, 0.11, 0.55, 8)); el.translate(0, 10.0, 0);
  const strap = withColor(rod([V(1.22, 11.0, 0), V(1.22, 9.95, 0), V(0.9, 9.5, 0), V(0, 9.5, 0)], 0.14, 6, 16));
  const shell = withColor(new THREE.TorusGeometry(1.3, 0.22, 8, 28)); shell.rotateX(Math.PI / 2); shell.translate(0, 11.05, 0);
  ch.add(mesh(merge([el, strap, shell]), M.steel));
  // plug well: the threaded hole the plug sits in, closed above the plug so nothing shows past it
  ch.add(mesh(sweep([V(0, 10.4, 0), V(0, 12.2, 0), V(0, 13.6, 0)], () => circle(1.5, 24), { caps: [false, true], uvS: 4, ao: (i, j, a, b, s, f) => (f !== undefined ? 0.1 : [0.6, 0.35, 0.15][i]) }), M.cast));
  const plugA = new THREE.Object3D(); plugA.position.set(0, 10.2, 0); ch.add(plugA); K.target(plugA, 'plug', 2.5);
  const ia = new THREE.Object3D(), ea = new THREE.Object3D(); ia.position.set(-5.7, 3.4, 5.2); ea.position.set(5.7, 3.4, -5.2); ch.add(ia); ch.add(ea); K.target(ia, 'intake', 4); K.target(ea, 'exhaust', 4);
  // spark (tiny glow at the gap) and the flame front
  const gl = K.glows, chToHead = (v, out = V(0, 0, 0)) => out.copy(v).add(C); const sparkI = gl.add(chToHead(V(0, 9.75, 0)), 0.01, 0x9fc4ff, 0, 0);
  const flame = flameMesh(); flame.position.set(0, 9.6, 0); flame.scale.setScalar(0.01); flame.visible = false; ch.add(flame);
  const sparks = droplets({ n: 40, R, size: 0.05, color: 0xffc070, gravity: -1.2, life: 1.6, additive: true, alpha: 0.9, emit: (i, p, v) => { p.set((R() - 0.5) * 0.3, 9.75, (R() - 0.5) * 0.3); v.set((R() - 0.5) * 1.2, -R() * 0.8, (R() - 0.5) * 1.2); } });
  sparks.material.uniforms.uGain.value = 0; ch.add(sparks);
  gl.add(chToHead(V(9.5, 3, -5.2)), 5, 0xff5a20, 0.18, 0.08);   // warm exhaust side
  gl.add(chToHead(V(-9, 3, 5.2)), 5, 0x6aa0ff, 0.12, 0.08);   // cool intake side

  // --- phase mapping: rider position -> four-stroke phase (0..4); 0 = TDC start of intake
  const keys = [[TAG.q2, 0.5], [TAG.bot, 1.0], [TAG.s5, 2.0], [TAG.e2, 3.5]];
  const phaseOf = u => { if (u <= keys[0][0]) return keys[0][1] - (keys[0][0] - u) * LEN / 40; if (u >= keys[3][0]) return Math.min(3.98, keys[3][1] + (u - keys[3][0]) * LEN / 40);
    for (let i = 0; i < 3; i++) if (u <= keys[i + 1][0]) { const k = (u - keys[i][0]) / (keys[i + 1][0] - keys[i][0]); return keys[i][1] + (keys[i + 1][1] - keys[i][1]) * k; } return 0; };
  const liftAt = (ph, open, close) => { const span = close - open; let x = ((ph - open) % 4 + 4) % 4; if (x > span) return 0; const s = Math.sin(Math.PI * x / span); return CH.lift * s * s; };
  const pistonY = ph => CH.tdc - CH.stroke * (1 - Math.cos(Math.PI * ph)) / 2;
  // rider-path samples (chamber coords) for clearance guards
  const sU0 = TAG.q2 - 14 / LEN, sU1 = TAG.e2 + 6 / LEN, NS = 160, samp = [], tmp = V(0, 0, 0);
  for (let i = 0; i <= NS; i++) { const u = sU0 + (sU1 - sU0) * i / NS; samp.push([u, CURVE.getPointAt(u).clone()]); }
  let rideLocal = V(0, 0, 0); const invCh = new THREE.Matrix4();
  // world -> chamber transform is set once the set group is placed (world.js calls bind())
  const bind = () => { g.updateMatrixWorld(true); ch.updateMatrixWorld(true); invCh.copy(ch.matrixWorld).invert(); samp.forEach(s => s[1].applyMatrix4(invCh)); report(); };
  // valve-gap guard. The rider's own valves (0 intake, 3 exhaust) are held wide open (4.6 m) while the rider rides past them,
  // so the gap between the seat and the valve head is roomy; any other valve is never allowed to swing down onto the rider.
  // Lift changes are rate-limited so nothing snaps.
  const OPEN = 4.6, curLift = [0, 0, 0, 0], LOOK = 6 / LEN;
  const guard = (rl, si, u, lift) => { const s = CH.seats[si], n = si < 2 ? nI : nE; tmp.set(rl.x - s[0], rl.y - s[1], rl.z - s[2]); const along = tmp.dot(n), lat = Math.sqrt(Math.max(0, tmp.lengthSq() - along * along));
    if (si === 0 || si === 3) { const k = si === 0 ? TAG.q2 : TAG.e2; if (Math.abs(u - k) * LEN > 16 || along < -14 || along > 10 || lat > 8) return lift;   // only on the rider's own pass
      // while the rider is inside the gap, the head stays a good 3 m beyond them (it moves with them, never toward them)
      const w = 1 - THREE.MathUtils.smoothstep(lat, CH.valveR + 1.2, CH.valveR + 2.8);
      return Math.max(lift, OPEN + w * Math.min(4.2, Math.max(0, along + 3.2 - OPEN))); }
    if (lat < CH.valveR + 2 && along > -1) return Math.min(lift, Math.max(0, along - 1.6)); return lift; };
  // clearance report at build (console only)
  const report = () => { let worst = 1e9, at = 0; samp.forEach(([u, pl]) => { const r = Math.hypot(pl.x, pl.z); if (r >= B || pl.y >= roofY(pl.x)) return;   // in the ports (checked by the clearance tool instead)
      const inHole = CH.seats.some(s => { tmp.set(pl.x - s[0], pl.y - s[1], pl.z - s[2]); const n = s[3] === 'I' ? nI : nE, al = tmp.dot(n); return Math.sqrt(Math.max(0, tmp.lengthSq() - al * al)) < CH.valveR + 0.4 && al < 1; });
      const d = Math.min(B - r, inHole ? 1e9 : (roofY(pl.x) - pl.y) * 0.8); if (d < worst) { worst = d; at = u; } }); K.report.push('chamber: closest bore wall/roof ' + worst.toFixed(2) + ' m at u ' + at.toFixed(4)); };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), s1 = V(1, 1, 1), up = V(0, 1, 0), negN = [nI.clone().negate(), nE.clone().negate()];
  const lampP = V(0, 0, 0), plugW = V(0, 9.6, 0), sparkPos = V(0, 9.75, 0);
  let extra = 0, lastU = -1, catching = false, vis = true, flameT = 99, lastPh = 0;
  const st = { phase: 0, flame: 0, lamp: lampP, flameOn: 0 };
  return {
    bind, state: st,
    setVisible(v) { vis = v; },
    update(dt, t, u, riderPos) {
      if (!vis) return;
      // rider speed from u (works whatever the engine passes as velocity)
      const du = lastU < 0 ? 0 : Math.abs(u - lastU); lastU = u; const v = dt > 0 ? du * LEN / dt : 0;
      const nearStop = Math.abs(u - TAG.s5) * LEN < 1.5;
      if (nearStop && v < 0.25) { extra += dt * 0.5; catching = false; }                         // one full cycle every 8 s while parked
      else if (extra > 0) { const target = Math.ceil(extra / 4 - 1e-6) * 4, rem = target - extra; const dist = Math.max(0.5, (TAG.e2 - u) * LEN - 2);
        const rate = Math.min(3, Math.max(0.5, rem / Math.max(0.6, dist / Math.max(v, 0.4)))); extra = Math.min(target, extra + rate * dt); catching = rem > 0.02; if (extra >= target - 1e-6) { extra = 0; catching = false; } }
      const base = phaseOf(u), ph = ((base + extra) % 4 + 4) % 4; st.phase = ph;
      // rider in chamber coords
      rideLocal.copy(riderPos).applyMatrix4(invCh);
      // piston (kept 3 m below the rider at all times)
      piston.position.y = Math.min(pistonY(ph), rideLocal.y - 3); piston.updateMatrix();
      // valves
      for (let i = 0; i < 4; i++) { const intake = i < 2; let lift = guard(rideLocal, i, u, intake ? liftAt(ph, -0.05, 1.05) : liftAt(ph, 2.95, 4.05));
        // the rider's own valve also looks 6 m ahead along the path, so it is already out of the way before the rider gets there
        if (i === 0 || i === 3) for (let k = 0; k < samp.length; k++) { const su = samp[k][0]; if (su > u && su < u + LOOK) lift = guard(samp[k][1], i, su, lift); }
        const mx = 5 * Math.min(dt, 0.1); lift = curLift[i] = THREE.MathUtils.clamp(lift, curLift[i] - mx, curLift[i] + mx);
        const sd = CH.seats[i]; p.set(sd[0], sd[1], sd[2]).addScaledVector(intake ? nI : nE, lift); q.setFromUnitVectors(up, negN[intake ? 0 : 1]); m4.compose(p, q, s1); valves.setMatrixAt(i, m4); }
      valves.instanceMatrix.needsUpdate = true;
      // spark and flame: starts as the phase crosses 2.0 (top of compression); never during a catch-up
      if (lastPh < 2.0 && ph >= 2.0 && ph < 2.3 && !catching) flameT = 0;
      lastPh = ph; flameT += dt;
      const ft = flameT, sp = ft < 0.35 ? Math.sin(Math.PI * ft / 0.35) : 0;
      gl.set(sparkI, chToHead(sparkPos, p), 0.6 + sp * 0.9, sp * 1.6);
      sparks.material.uniforms.uGain.value = ft < 1.6 ? (1 - ft / 1.6) : 0;
      const grow = THREE.MathUtils.smoothstep(ft, 0.15, 2.0), fade = 1 - THREE.MathUtils.smoothstep(ft, 1.6, 3.6);
      const on = ft < 3.6 ? grow * fade : 0; st.flame = on;
      flame.visible = on > 0.002; if (flame.visible) { flame.scale.setScalar(0.6 + 4.2 * grow); flame.position.y = 9.6 - 1.2 * grow; flame.material.uniforms.uHeat.value = grow; flame.material.uniforms.uA.value = on * 0.55; }
      st.flameOn = on; lampP.copy(plugW).applyMatrix4(ch.matrixWorld);
    } };
}

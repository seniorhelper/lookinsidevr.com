// The freight wagon, the buggy and the windmill. The wagon waits by the harness shop.
import * as THREE from 'three';
import { RIDES, STOP_U, routeAt, groundH, uAtNode } from './anchors.js';
export function buildMotion(ctx, town, fx) {
  const { scene, camera } = ctx, curve = P => { const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'); c.arcLengthDivisions = 400; return { c, L: c.getLength() }; };
  const vehicle = (name, rf, rb, bz, tw) => { const obj = new THREE.Group(), body = town.part(name), w = []; obj.name = 'west-' + name + '-group'; obj.add(body); for (const [n, r, z] of [['F', rf, 0], ['B', rb, bz]]) for (const s of [-1, 1]) { const g = new THREE.Group(), p = town.part(name + '_wheel' + n); if (s < 0) p.rotation.y = Math.PI; g.add(p); g.position.set(s * tw, r, z); obj.add(g); w.push([g, r, s]); } scene.add(obj); const seat = new THREE.Object3D(); obj.add(seat); return { obj, wheels: w, seat, speed: 0 }; };
  const wagon = vehicle('wagon', 0.52, 0.64, -2.1, 0.80), buggy = vehicle('buggy', 0.55, 0.62, -1.42, 0.74); wagon.seat.position.set(-0.22, 1.76, 0.2); buggy.seat.position.set(0, 1.13, -0.72);
  wagon.team = [[-0.62, 2.35], [0.62, 2.35]]; wagon.hitch = 0.72; buggy.team = [[0, 1.75]]; buggy.hitch = 0.9;
  buggy.obj.position.set(28.0, groundH(28, -6.5), -6.5); buggy.obj.rotation.y = -Math.PI / 2;
  // the chuck wagon stands at the camp (its canvas belongs to the camp geometry); it never moves
  const chuck = vehicle('wagon', 0.52, 0.64, -2.1, 0.80); chuck.obj.name = 'west-chuck-wagon'; chuck.obj.position.set(-87.6, groundH(-87.6, -10.2), -10.2); chuck.obj.rotation.y = 0.95; chuck.obj.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  const A = curve(RIDES.wagon.pts), B = curve(RIDES.wagonBack.pts), p = new THREE.Vector3(), q = new THREE.Vector3(), cp = new THREE.Vector3(); let leg = 0, s = 0, v = 0, yaw = 0, first = true, puffT = 0, turn = 0, lastU = 0;
  const WB = 2.1, uB0 = STOP_U[8] + 0.004, uB1 = 0.985;
  function place(dt) { const K = leg === 0 ? A : B; K.c.getPointAt(Math.min(s / K.L, 1), p); K.c.getPointAt(Math.max(0, s - WB) / K.L, q); let y = s < WB + 0.05 ? null : Math.atan2(p.x - q.x, p.z - q.z); if (y === null) { K.c.getTangentAt(0, q); y = Math.atan2(q.x, q.z); } let d = y - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += first ? d : d * Math.min(1, dt * 2.5); first = false; const o = wagon.obj; const hb = groundH(p.x - Math.sin(yaw) * WB, p.z - Math.cos(yaw) * WB), hf = groundH(p.x, p.z); o.position.set(p.x, hf, p.z); o.rotation.set(Math.atan2(hb - hf, WB), yaw, 0.006 * Math.sin(s * 1.9) * Math.min(1, v), 'YXZ'); }
  place(0);
  function update(dt, t, u, vel, state) {
    camera.getWorldPosition(cp); let go = false; const K = leg === 0 ? A : B, wp = wagon.obj.position, dist = Math.hypot(wp.x - cp.x, wp.z - cp.z);
    // The wagon keeps to the south side of the street, which the ride line never touches between stop 1 and stop 3. It rolls out when the ride
    // comes to stop 2, passes it about 3.5 m away, leaves town to the southwest, and comes back in while the rider is out at the pen and the camp.
    const near2 = u > STOP_U[1] - 0.022 && u < STOP_U[1] + 0.004, top = 1.55;
    if (leg === 0) { if (s < 0.01) go = near2 && (state === 'stop' || (vel || 0) < 1.6); else go = s < K.L - 0.05; if (s >= K.L - 0.05 && u > uB0 && u < uB1) { leg = 1; s = 0; v = 0; first = true; } } else { go = s < K.L - 0.05; if (s >= K.L - 0.05) { leg = 0; s = 0; v = 0; first = true; } }
    // hold while the ride is close in front of the team
    const fx_ = Math.sin(yaw), fz = Math.cos(yaw), ax = cp.x - (wp.x + fx_ * 3.4), az = cp.z - (wp.z + fz * 3.4), ahead = ax * fx_ + az * fz, side = Math.abs(ax * fz - az * fx_); if (ahead > -1.0 && ahead < 9 && side < 2.7) go = false; const left = K.L - s; const want = go ? Math.min(top, 0.25 + left * 0.35) : 0; v += Math.max(-1.6 * dt, Math.min(0.55 * dt, want - v)); if (v < 0.002) v = 0; s = Math.min(K.L, s + v * dt); if (v > 0 || first) place(dt); wagon.speed = v; turn = v * dt;
    for (const [g, r, sd] of wagon.wheels) g.rotation.x += turn / r;
    puffT += v * dt; if (puffT > 0.42 && dist < 60) { puffT = 0; const c = Math.cos(yaw), sn = Math.sin(yaw); for (const [lx, lz] of [[-0.8, -2.5], [0.8, -2.5]]) fx.dust(wp.x + lx * c + lz * sn, wp.y, wp.z - lx * sn + lz * c, 0.9); }
    lastU = u;
  }
  return { wagon, buggy, chuck, update, reset() { leg = 0; s = 0; v = 0; first = true; place(0); } };
}
export function buildMill(ctx, town) {
  const { scene } = ctx, head = new THREE.Group(), wheel = town.part('millwheel'), tail = town.part('milltail'); head.position.set(-39.5, 9.0, -24); wheel.position.z = 0.45; head.add(wheel, tail); head.rotation.y = -Math.PI / 2 + 0.5; scene.add(head); let a = 0; const hold = new THREE.Group(); 
  return { obj: head, update(dt, t, g) { a = 0.55 + 0.5 * g; wheel.children[0].parent.rotation.z -= a * dt; head.rotation.y = -Math.PI / 2 + 0.5 + 0.10 * Math.sin(t * 0.07); } };
}

// Outside the car, in daylight: in front of the giant front grille (start of the loop) and behind the car at the
// tailpipe (end of the loop). Both sit on one shared stretch of asphalt, built in world space.
import * as THREE from 'three';
import { merge, sweep, withColor, circle, roundRect, worldUV, flange, rod } from '../geo.js';
import { motes, shaft, spray, shimmerMat } from '../fx.js';
import { rng } from '../tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; x.updateMatrix(); return x; };
const box = (x0, x1, y0, y1, z0, z1) => { const b = withColor(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
export const GROUND_Y = -45;

export function outside(K, g, OB, OA) {
  const M = K.M, R = rng(31), GY = GROUND_Y;
  // shared asphalt (one plane) with a soft darker patch under the car
  const cx = (OA.x + OB.x) / 2, gw = Math.abs(OB.x - OA.x) + 700;
  const ground = withColor(new THREE.PlaneGeometry(gw, 700, 40, 20)); ground.rotateX(-Math.PI / 2); ground.translate(cx, GY, (OA.z + OB.z) / 2);
  { const p = ground.attributes.position, c = ground.attributes.color, uv = ground.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i);
      const under = x > OA.x + 6 && x < OB.x + 66 ? 0.45 + 0.55 * THREE.MathUtils.smoothstep(Math.abs(z - OB.z), 60, 140) : 1; c.setXYZ(i, under, under, under); uv.setXY(i, x / 9, z / 9); } }
  g.add(mesh(ground, M.asphalt));
  // two wide painted parking lines far out in front of the tailpipe (soft, low contrast)
  const lines = merge([0, 1].map(k => { const l = withColor(new THREE.PlaneGeometry(220, 7)); l.rotateX(-Math.PI / 2); l.translate(OA.x + 140, GY + 0.08, OA.z + (k ? 95 : -95)); return l; }));
  const lm = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: true });
  g.add(mesh(lines, lm));

  /* front of the car (OB frame): body panel with a grille opening, slats and dividers, a dark engine bay behind */
  const o = OB, body = [box(64, 70, 24, 110, -180, 180), box(64, 70, GY, -24, -180, 180), box(64, 70, -24, 24, -180, -70), box(64, 70, -24, 24, 70, 180)].map(b => b.translate(o.x, o.y, o.z));
  const bodyG = merge(body); worldUV(bodyG, 20); g.add(mesh(bodyG, M.paint));
  const slat = (() => { const s = new THREE.Shape(); roundRect(-4, 4, -1.2, 1.2, 1.1, 4).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const e = new THREE.ExtrudeGeometry(s, { depth: 140, bevelEnabled: false, curveSegments: 4 }); e.translate(66, 0, -70); return withColor(e); })();
  const sl = [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5].map(y => slat.clone().translate(o.x, o.y + y, o.z));
  [-35, 35].forEach(z => sl.push(box(62.5, 69.5, -24, 24, z - 1.2, z + 1.2).translate(o.x, o.y, o.z)));
  const slG = merge(sl); worldUV(slG, 6); g.add(mesh(slG, M.plastic));
  // dark engine bay behind the grille: a back wall with the air duct passing through it
  const bs = new THREE.Shape(); bs.moveTo(-180, GY - o.y); bs.lineTo(180, GY - o.y); bs.lineTo(180, 110); bs.lineTo(-180, 110); bs.lineTo(-180, GY - o.y);
  const bh = new THREE.Path(); bh.absarc(0, 0, 9.5, 0, Math.PI * 2, true); bs.holes.push(bh);
  const bayG = withColor(new THREE.ShapeGeometry(bs, 24), 0.22); bayG.rotateY(-Math.PI / 2); bayG.translate(o.x + 87, o.y, o.z); worldUV(bayG, 16);
  g.add(mesh(bayG, M.plastic));
  // snorkel bellmouth (air duct mouth) behind the grille
  const bp = []; for (let i = 0; i <= 12; i++) { const k = i / 12; bp.push(new THREE.Vector2(9 + 4.5 * Math.pow(1 - k, 2.2), -4 * (1 - k))); }
  const bell = withColor(new THREE.LatheGeometry(bp, 48)); bell.rotateZ(Math.PI / 2); bell.translate(o.x + 74, o.y, o.z);
  const snout = sweep([V(o.x + 73.5, o.y, o.z), V(o.x + 79, o.y, o.z)], () => circle(9, 40), { uvS: 8 });
  g.add(mesh(merge([bell, snout]), M.plastic));
  // the engine bay behind the grille: two coolant hoses and a wiring loom held by clips, kept well clear of the air duct
  { const P = (x, y, z) => V(o.x + x, o.y + y, o.z + z), parts = [];
    const hoseA = [P(85, 20, -75), P(82, 17, -45), P(80, 18, -22), P(83, 24, 0), P(86, 25, 20)], hoseB = [P(85, -28, 70), P(81, -20, 45), P(80, -19, 25), P(84, -26, 5)];
    [hoseA, hoseB].forEach(h => { parts.push(withColor(rod(h, 2.1, 14, 40), 0.85));
      [0, 1].forEach(e => { const p = h[e ? h.length - 1 : 0], q = h[e ? h.length - 2 : 1], d = q.clone().sub(p).normalize(), cl = withColor(new THREE.TorusGeometry(2.25, 0.32, 8, 24), 1.4);
        cl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d)); const c = p.clone().addScaledVector(d, 1.5); cl.translate(c.x, c.y, c.z); parts.push(cl); }); });
    const loom = [P(86.3, 31, -95), P(86.3, 29, -40), P(85.8, 31, 25), P(86.3, 12, 62), P(86.3, -22, 64)];
    parts.push(withColor(rod(loom, 0.9, 10, 60), 0.7));
    const lc = new THREE.CatmullRomCurve3(loom); for (let k = 1; k < 9; k++) { const p = lc.getPoint(k / 9), d = lc.getTangent(k / 9), cl = withColor(new THREE.TorusGeometry(1.15, 0.3, 6, 18), 0.9);
      cl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d)); cl.translate(p.x, p.y, p.z); parts.push(cl); }
    g.add(mesh(merge(parts), M.rubber)); }
  // sun shafts through the grille gaps
  [[0, -30], [9, 20], [-9, 48], [0, 52]].forEach(([y, z]) => g.add(shaft(V(o.x + 63, o.y + y, o.z + z), V(o.x + 84, o.y + y - 9, o.z + z + 4), 2.2, 4.5, 0xfff1d8, 0.14)));
  const m1 = motes({ box: new THREE.Box3(V(o.x - 70, o.y - 40, o.z - 70), V(o.x + 62, o.y + 40, o.z + 70)), n: Math.round(420 * K.q), color: 0xfff0d0, size: 0.1, drift: [1.2, 0.08, 0.15], R, alpha: 0.45 });
  g.add(m1); K.scaleable.push([m1, 420]);

  /* behind the car (OA frame): tailpipe tip under the bumper, the underbody overhead */
  const a = OA;
  const rear = [box(-2, 6, 8, 110, -180, 180), box(-160, 6, 8, 10, -180, 180)].map(b => b.translate(a.x, a.y, a.z));
  const rearG = merge(rear); worldUV(rearG, 20); g.add(mesh(rearG, M.paint));
  const tipIn = sweep([V(a.x - 1, a.y, a.z), V(a.x + 12, a.y, a.z)], () => circle(5, 40), { uvS: 6, col: (i) => (i ? [0.75, 0.7, 0.95] : [0.9, 0.85, 0.8]) });
  const tipOut = withColor(new THREE.CylinderGeometry(5.6, 5.6, 14, 40, 1, true)); tipOut.rotateZ(Math.PI / 2); tipOut.translate(a.x + 5, a.y, a.z);
  const lip = flange(V(a.x + 12, a.y, a.z), V(1, 0, 0), 5.3, 0.4);
  g.add(mesh(merge([tipIn, tipOut, lip]), M.steel));
  const wisp = spray({ origin: V(a.x + 12.5, a.y, a.z), dir: V(1, 0.08, 0), flow: V(1, 0.25, 0), n: Math.round(260 * K.q), period: 2.6, on: 2.6, life: 4.5, speed: 3.5, spread: 0.35, size: 0.35, color: 0x9aa4ae, R });
  wisp.material.uniforms.uGain.value = 0.18; g.add(wisp); K.scaleable.push([wisp, 260]);
  const sh = new THREE.Mesh(withColor(new THREE.PlaneGeometry(22, 10)), shimmerMat(0xffe0c0, 0.06)); sh.position.set(a.x + 22, a.y + 2, a.z); sh.renderOrder = 5; sh.updateMatrix(); sh.matrixAutoUpdate = false; g.add(sh);
  const m2 = motes({ box: new THREE.Box3(V(a.x + 8, a.y - 30, a.z - 60), V(a.x + 130, a.y + 40, a.z + 60)), n: Math.round(300 * K.q), color: 0xfff0d0, size: 0.1, drift: [0.8, 0.1, -0.1], R, alpha: 0.4 });
  g.add(m2); K.scaleable.push([m2, 300]);
  return { update() {} };
}

// The animals of "Inside a Garden". Public API: buildBugs(ctx, env) -> { update(dt, t, u, riderVel, state), cullables, targets }.
// Every animal keeps its own calm routine; feet are matched to ground speed; nothing comes closer than about 2 m to the route.
import * as THREE from 'three';
import { Kit, Hero, Herd, S100, ss, damp, rng, wob, basis } from './core.js';
import { LOOKS } from './looks.js';
import { Worm } from './worm.js';
import { ANCHORS, ANT_TRAIL, STEM, BIGLEAF, WEB, DAISY, BFLOWER, BEETLE, TOAD, WORM, LICE } from './paths.js';
import { groundH } from '../path.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v3(0, 1, 0), TAU = Math.PI * 2;
const STRIDE = { ant: .473, louse: .161, ladybug: .128, beetle: .724, bee: .359 };     // world metres walked in one step cycle, measured from the clips
const a = v3(), b = v3(), c = v3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion();
const gN = (x, z, o) => { const e = .25; return o.set(groundH(x - e, z) - groundH(x + e, z), 2 * e, groundH(x, z - e) - groundH(x, z + e)).normalize(); };
const curve3 = (pts, closed) => { const k = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'); k.arcLengthDivisions = 400; k.L = k.getLength(); return k; };

export async function buildBugs(ctx, env) {
  const kit = new Kit(ctx, env), cam = ctx.camera, eye = v3(); let animals = [];
  const names = ['red-wood-ant', 'pill-woodlouse', 'seven-spot', 'green-peach-aphid', 'garden-snail', 'larva-small-white', 'cross-orbweaver', 'white-tailed-bumblebee', 'monarch', 'marmalade-hoverfly', 'violet-ground-beetle', 'common-toad', 'dragonfly'];
  const G = Object.fromEntries(await Promise.all(names.map(async n => [n, await kit.load(n)])));
  const hero = (n, opt = {}) => G[n] ? new Hero(kit, G[n], { ...LOOKS[n], ...opt }) : null;
  const targets = [], add = (o) => { if (o) animals.push(o); };
  const tgt = (id, label, obj) => targets.push({ id, label, obj });
  const near = (p) => eye.distanceTo(p);
  const legs = (n, k = 6) => { const o = []; for (const s of 'LR') for (let i = 1; i <= k / 2; i++) o.push(`Leg${s}${i}Tarsus`); return o; };

  // ---------------------------------------------------------------- ground beetle: closed walk, stops to feel with its antennae
  add((() => { const h = hero('violet-ground-beetle'); if (!h) return null; const k = curve3(BEETLE.map(([x, z]) => v3(x, groundH(x, z), z)), true), F = legs('b'); let s = k.L * .93, v = 0; tgt('beetle', 'Ground beetle', h.root);
    h.up.copy(UP);
    return { range: 40, at: () => h.pos, h, step(dt, t) { const cyc = t % 17, go = 1 - ss(5.2, 6, cyc) + ss(8.6, 9.6, cyc), want = .85 * go * (.9 + .15 * wob(t * .4, 1)); v = damp(v, want, 3, dt); s = (s + v * dt) % k.L; const u = s / k.L; k.getPointAt(u, h.pos); k.getTangentAt(u, a); h.pos.x += -a.z * .12 * wob(t * .3, 3); h.pos.z += a.x * .12 * wob(t * .3, 3); h.pos.y = groundH(h.pos.x, h.pos.z) + .01;
      gN(h.pos.x, h.pos.z, b); h.up.lerp(b, 1 - Math.exp(-4 * dt)).normalize(); h.fwd.lerp(a, 1 - Math.exp(-3 * dt)); const w = ss(.03, .3, v); h.weights({ walk: w, idle: 1 - w }); h.act.walk.timeScale = 0; h.act.walk.time = (h.act.walk.time + v * dt / STRIDE.beetle * h.act.walk.getClip().duration) % h.act.walk.getClip().duration; h.step(dt);
      const still = 1 - w * .6; h.turn('AntennaL', 0, .30 * wob(t * 2.1, 1) * still, .22 * wob(t * 2.7, 4)); h.turn('AntennaR', 0, .30 * wob(t * 2.0, 2) * still, .22 * wob(t * 2.5, 5)); h.turn('Head', 0, .14 * wob(t * .7, 2), .06 * wob(t * .9, 1)); h.place(); h.ground(F, [3.6, 2.4, .62, .55]); } }; })());

  // ---------------------------------------------------------------- hoverfly: hangs in the air, drifts, darts softly to a new spot
  add((() => { const h = hero('marmalade-hoverfly', { scale: 1.1 }); if (!h) return null; h.pos.set(24.5, 3.2, -11); tgt('hoverfly', 'Hoverfly', h.root); const spots = [[24.5, 3.2, -11.0], [25.3, 3.6, -11.7], [24.0, 3.35, -12.0], [24.8, 2.95, -11.4]].map(p => v3(...p)); let i = 0, hold = 4, yaw = 2.4, vel = v3(), prev = h.pos.clone();
    h.weights({ hover: 1 }); const L = h.kit;
    return { range: 38, at: () => h.pos, h, step(dt, t) { hold -= dt; if (hold < 0) { i = (i + 1) % spots.length; hold = 4 + 3 * Math.abs(wob(t, 3)); } prev.copy(h.pos); a.copy(spots[i]); a.x += .10 * wob(t * 1.3, 1); a.y += .07 * wob(t * 1.6, 2); a.z += .10 * wob(t * 1.1, 3);
      b.subVectors(a, h.pos); vel.addScaledVector(b, 9 * dt).multiplyScalar(Math.exp(-4.6 * dt)); if (vel.length() > 2.4) vel.setLength(2.4); h.pos.addScaledVector(vel, dt); c.subVectors(eye, h.pos); const d = c.length(); if (d < 2.4) h.pos.addScaledVector(c, -(2.4 - d) * Math.min(1, dt * 2) / d);
      const want = Math.atan2(-(eye.z - h.pos.z), eye.x - h.pos.x) + .85 + .25 * wob(t * .35, 5); let dy = want - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * (1 - Math.exp(-1.5 * dt)); h.fwd.set(Math.cos(yaw), .10 + .04 * wob(t, 2), -Math.sin(yaw)); h.up.set(vel.x * .16, 1, vel.z * .16).normalize(); h.act.hover.timeScale = .25; h.step(dt);
      for (const s of ['ForewingL', 'ForewingR', 'ForewingLFlex', 'ForewingRFlex']) { const B = h.bones[s]; B.quaternion.identity(); } h.place(); h.wing.material.userData.u.uWing.value.x = .07; wings(h, 'ForewingL', 'ForewingR', 1.0, .98, .85, .22); } }; })());

  // blur fans left and right, set at the wing hinges, tilted with the body
  function wings(h, l, r, half, len, alpha, tilt, off = 0) { h.root.updateMatrixWorld(true); a.copy(h.fwd).normalize(); b.copy(h.up).addScaledVector(a, -h.up.dot(a)).normalize(); c.crossVectors(a, b);
    for (const s of [1, -1]) { h.bonePos(s > 0 ? r : l, _p); const e = m4.elements; const ct = Math.cos(tilt), st = Math.sin(tilt);       // x' = forward tipped down, z' = out along the wing
      const fx = a.x * ct - b.x * st, fy = a.y * ct - b.y * st, fz = a.z * ct - b.z * st, ux = b.x * ct + a.x * st, uy = b.y * ct + a.y * st, uz = b.z * ct + a.z * st; const ox = c.x * s + b.x * .16, oy = c.y * s + b.y * .16, oz = c.z * s + b.z * .16;
      e[0] = fx; e[1] = fy; e[2] = fz; e[3] = 0; e[4] = ux; e[5] = uy; e[6] = uz; e[7] = 0; e[8] = ox; e[9] = oy; e[10] = oz; e[11] = 0; e[12] = _p.x + a.x * off; e[13] = _p.y + a.y * off; e[14] = _p.z + a.z * off; e[15] = 1; kit.fan(m4, half, len, alpha, .5); } }

  // ---------------------------------------------------------------- ants: two lanes on one trail, some carrying bits
  add((() => { if (!G['red-wood-ant']) return null; const N = 24, H = new Herd(kit, G['red-wood-ant'], N, [['walk', 48], ['idle', 48]], { ...LOOKS['red-wood-ant'], radius: 26 }), k = curve3(ANT_TRAIL.slice(1, 7).map(p => v3(...p)), false), r = rng(3), A = []; H.mesh.boundingSphere.center.set(52, 0, -4);
    const bit = new THREE.CircleGeometry(1, 16); { const p = bit.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = 1 + .05 * Math.sin(i * 2.4) + .10 * Math.sin(i * .9); p.setXYZ(i, x * k, y * k * .62, .30 * x * x - .18 * y + .08 * Math.sin(x * 4.)); } bit.computeVertexNormals(); }
    const cm = new THREE.InstancedMesh(bit, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .7, envMap: kit.envMap, envMapIntensity: .5 }), N); cm.frustumCulled = false; cm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); kit.group.add(cm); const cols = [0x86b83c, 0xa3c450, 0xd6b070, 0xf0e2bc, 0x74a838, 0xc08a50].map(x => new THREE.Color(x));
    for (let i = 0; i < N; i++) { const dir = i % 2 ? -1 : 1; A.push({ s: (Math.floor(i / 2) + r() * .55) / (N / 2) * k.L, dir, sc: .84 + r() * .26, v0: .72 + r() * .2, v: .7, ph: r(), ph2: r(), w: 0, off: (dir > 0 ? .30 : -.34) + (r() - .5) * .12, stop: 3 + r() * 14, load: dir < 0 && r() < .72, tint: .8 + r() * .35, seed: r() * 50, bit: .10 + r() * .09, f: v3(1, 0, 0), up: v3(0, 1, 0), p: v3() }); cm.setColorAt(i, cols[i % 6]); }
    const mark = new THREE.Object3D(); kit.group.add(mark); tgt('ants', 'Ant trail', mark); mark.position.set(48, groundH(48, -6.4) + .2, -6.4);
    return { range: 48, at: () => mark.position, set show(v) { H.mesh.visible = cm.visible = v; }, step(dt, t) { let n = 0;
      for (let i = 0; i < N; i++) { const o = A[i]; o.stop -= dt; let want = o.v0; if (o.stop < 0) { want = 0; if (o.stop < -1.1 - (o.seed % 1.3)) o.stop = 6 + (o.seed * 7 + t) % 12; }
        let gap = 9; for (let j = 0; j < N; j++) if (j !== i && A[j].dir === o.dir) { let d = (A[j].s - o.s) * o.dir; if (d < 0) d += k.L; if (d < gap) gap = d; } want *= ss(.8, 1.4, gap); o.v = damp(o.v, want, 5, dt); o.s += o.v * o.dir * dt; if (o.s > k.L) o.s -= k.L; if (o.s < 0) o.s += k.L;
        const u = o.s / k.L; k.getPointAt(u, o.p); k.getTangentAt(u, a).multiplyScalar(o.dir); const lat = o.off + .10 * wob(o.s * .55, o.seed); o.p.x += -a.z * lat * o.dir; o.p.z += a.x * lat * o.dir; a.x += -a.z * .16 * Math.cos(o.s * 1.1 + o.seed); o.p.y = groundH(o.p.x, o.p.z) + .008; gN(o.p.x, o.p.z, b); o.up.lerp(b, .2).normalize(); o.f.lerp(a, 1 - Math.exp(-6 * dt)).normalize();
        const sc = o.sc * ss(0, .9, Math.min(o.s, k.L - o.s)); o.ph += o.v * dt / (STRIDE.ant * o.sc); o.ph2 += dt / 2; o.w = damp(o.w, 1 - ss(.02, .2, o.v), 6, dt); if (sc < .02) { H.set(i, o.p, o.f, o.up, .0001, 0, 0, 0, 1); m4.makeScale(0, 0, 0); m4.toArray(cm.instanceMatrix.array, i * 16); continue; }
        H.set(i, o.p, o.f, o.up, sc, o.ph, o.ph2, o.w, o.tint); kit.shadow(o.p, o.up, o.f, 1.05 * sc, .62 * sc, .6);
        if (o.load) { b.copy(o.p).addScaledVector(o.f, .60 * sc).addScaledVector(o.up, .27 * sc + .02 * Math.sin(o.ph * TAU)); c.copy(o.up).multiplyScalar(.9).addScaledVector(o.f, .5); basis(m4, b, o.f, c, o.bit * sc * 1.25, o.bit * sc * 1.25, o.bit * sc * 1.25); } else m4.makeScale(0, 0, 0); m4.toArray(cm.instanceMatrix.array, i * 16); }
      H.commit(); cm.instanceMatrix.needsUpdate = true; } }; })());

  // ---------------------------------------------------------------- woodlice: potter about; the nearest one rolls into a ball for a while
  add((() => { if (!G['pill-woodlouse']) return null; const N = LICE.length, rest = {}, segs = []; for (let i = 0; i <= 10; i++) segs.push('Tergite' + i);
    const curl = (name, f, B) => { if (name !== 'curl') return; const e = ss(0, 1, f), kap = Math.max(1e-4, e / .00228), yb = .0029; if (!rest.Head) for (const n in B) if (B[n].parent === B.Thorax) rest[n] = { p: B[n].position.clone(), q: B[n].quaternion.clone() };
      let low = 0; for (const n of segs) { const s = rest[n].p.x + .0007; low = Math.min(low, yb - (1 - Math.cos(kap * s)) / kap + .0019 * Math.cos(kap * s)); }
      for (const n in rest) { const o = rest[n], leg = /Leg/.test(n), s = o.p.x + .0007, th = kap * s, off = o.p.y * (1 - .5 * e); B[n].position.set(Math.sin(th) / kap - .0007 * (1 - e) + Math.sin(th) * off, -(1 - Math.cos(th)) / kap + Math.cos(th) * off, o.p.z * (leg ? 1 - .45 * e : 1)); q4.setFromAxisAngle(v3(0, 0, 1), -th); B[n].quaternion.copy(q4).multiply(o.q); if (leg || /Flag/.test(n)) B[n].scale.setScalar(1 - .72 * e); if (n === 'Head') { B[n].scale.setScalar(1 - .35 * e); B[n].position.x -= Math.sin(th) * .0012 * e; B[n].position.y -= Math.cos(th) * .0012 * e; } }
      B.Thorax.position.y = .0029 - low * .98; };
    const H = new Herd(kit, G['pill-woodlouse'], N, [['walk', 40], ['curl', 40]], { ...LOOKS['pill-woodlouse'], pose: curl, radius: 7 }); H.mesh.boundingSphere.center.set(69.4, 0, 15); const r = rng(8), A = LICE.map(([x, z], i) => ({ x, z, i, r: .38 + r() * .25, th: r() * 6, sc: i ? .74 + r() * .28 : 1.02, ph: r(), v: 0, f: v3(1, 0, 0), up: v3(0, 1, 0), p: v3(x, 0, z), c: 0, seed: r() * 30, dir: r() < .5 ? -1 : 1, hold: 0 })); const mark = new THREE.Object3D(); kit.group.add(mark); tgt('woodlouse', 'Pill woodlouse', mark);
    return { range: 34, at: () => mark.position, set show(v) { H.mesh.visible = v; }, step(dt, t) { for (const o of A) { const d = eye.distanceTo(o.p); if (o.i === 0) { if (d < 5.2 && o.hold <= -6) o.hold = 9; o.hold -= dt; if (o.hold < -40) o.hold = -40; } const want = o.i === 0 && o.hold > 0 ? 1 : 0; o.c += Math.max(-dt / 3.2, Math.min(dt / 1.3, want - o.c)); const go = ss(-.25, .1, wob(t * .22, o.seed)) * (o.c < .01 ? 1 : 0); o.v = damp(o.v, .24 * go, 4, dt); o.th += o.dir * o.v * dt / o.r;
        const R = o.r * (1 + .25 * Math.sin(o.th * 2 + o.seed)); o.p.set(o.x + Math.cos(o.th) * R, 0, o.z + Math.sin(o.th) * R); o.p.y = groundH(o.p.x, o.p.z) + .005; a.set(-Math.sin(o.th) * o.dir, 0, Math.cos(o.th) * o.dir); o.f.lerp(a, 1 - Math.exp(-4 * dt)).normalize(); gN(o.p.x, o.p.z, b); o.up.lerp(b, .1).normalize(); o.ph += o.v * dt / (STRIDE.louse * o.sc); H.set(o.i, o.p, o.f, o.up, o.sc, o.ph, Math.min(.9999, ss(0, 1, o.c)), ss(0, .06, o.c), .75 + (o.seed % 1) * .45); kit.shadow(o.p, o.up, o.f, (1.75 - .8 * o.c) * o.sc, .98 * o.sc, .72); }
      mark.position.copy(A[0].p); mark.position.y += .3; H.commit(); } }; })());

  // ---------------------------------------------------------------- earthworm
  add((() => { const w = new Worm(kit, WORM, groundH); w.gy = groundH; tgt('worm', 'Earthworm', w.head); return { range: 36, at: () => w.head.position, set show(v) { w.mesh.visible = w.heap.visible = v; }, step(dt, t) { w.update(dt, t); }, seek: s => w.set(s) }; })());

  // ---------------------------------------------------------------- common toad: sits in the shade, breathes, blinks slowly
  add((() => { const h = hero('common-toad'); if (!h) return null; h.pos.set(TOAD.x, groundH(TOAD.x, TOAD.z) + .02, TOAD.z); h.fwd.set(Math.cos(TOAD.yaw), 0, -Math.sin(TOAD.yaw)); tgt('toad', 'Common toad', h.root);
    drape(kit, h.pos, h.fwd, 13.5, 11.5, .86, h.root);
    return { range: 46, at: () => h.pos, h, step(dt, t) { h.act.idle.timeScale = .8; h.step(dt); h.turn('Skull', .02 * wob(t * .3, 1), .03 * wob(t * .23, 2), .015 * wob(t * .31, 3)); h.place();  h.ground(['ForeRFoot', 'ForeLFoot', 'HindRFoot', 'HindLFoot'], [1, 1, 0, 2.6]); } }; })());

  // ---------------------------------------------------------------- ladybug and aphids on the round stem
  const onStem = (ang, y, o, n) => { n.set(Math.cos(ang), 0, Math.sin(ang)); return o.set(STEM.x + n.x * STEM.r, y, STEM.z + n.z * STEM.r); };
  const face = Math.atan2(ANCHORS.stem.eye[2] - STEM.z, ANCHORS.stem.eye[0] - STEM.x), yS = 13.1;
  add((() => { if (!G['green-peach-aphid']) return null; const N = 26, sc = 1.12, H = new Herd(kit, G['green-peach-aphid'], N, [['idle', 40], ['feed', 32]], { ...LOOKS['green-peach-aphid'], mat: { ...LOOKS['green-peach-aphid'].mat, bend: STEM.r / S100 / sc }, scale: sc, radius: 3 }); H.mesh.boundingSphere.center.set(STEM.x, yS + 1.6, STEM.z); const r = rng(21), A = [];
    for (let i = 0, tries = 0; i < N && tries < 4000; tries++) { const ang = face + (r() + r() - 1) * 1.75, y = yS + .95 + r() * 1.75 + (r() < .12 ? .5 : 0), s = i < 4 ? 1.15 : .55 + r() * .5; if (A.some(o => Math.hypot((o.ang - ang) * STEM.r, o.y - y) < .17 * (o.s + s))) continue; const p = v3(), n = v3(); onStem(ang, y, p, n); const tl = Math.PI + (r() - .5) * 1.5; A.push({ ang, y, s, p, n, tl, f: v3(-Math.sin(ang) * Math.sin(tl), Math.cos(tl), Math.cos(ang) * Math.sin(tl)), ph: r(), ph2: r(), sd: r() * 40, tint: .8 + r() * .4 }); i++; }
    const mark = new THREE.Object3D(); mark.position.set(STEM.x, yS + 1.7, STEM.z).add(v3(Math.cos(face), 0, Math.sin(face)).multiplyScalar(.45)); kit.group.add(mark); tgt('aphids', 'Green aphids', mark);
    return { range: 26, at: () => mark.position, set show(v) { H.mesh.visible = v; }, step(dt, t) { A.forEach((o, i) => { o.ph += dt / 2.78; o.ph2 += dt / 1.65; const w = ss(-.2, .3, wob(t * .25, o.sd)); b.copy(o.f); const j = .10 * wob(t * .4, o.sd); b.x += -Math.sin(o.ang) * j; b.z += Math.cos(o.ang) * j; H.set(i, o.p, b, o.n, o.s, o.ph, o.ph2, w, o.tint); kit.shadow(o.p, o.n, o.f, .27 * o.s, .19 * o.s, .5); }); H.commit(A.length); } }; })());
  add((() => { const h = hero('seven-spot', { bend: 0 }); if (!h) return null; h.body.material.userData.u.uBend.value = STEM.r / h.scale; tgt('ladybug', 'Seven-spot ladybird', h.root); const F = legs(); let s = 0, v = 0; const PTS = []; // path on the unrolled stem (x = around, y = up): up the near side, a look at the aphids, back down the side
    for (const [x, y] of [[-.05, -1.0], [.0, -.35], [.05, .25], [-.02, .52], [-.24, .62], [-.42, .40], [-.45, -.1], [-.42, -.8], [-.32, -1.35], [-.15, -1.4]]) PTS.push(v3(x, y, 0)); const k = curve3(PTS, true), n = v3();
    const put = (dt, u) => { k.getPointAt(u, a); k.getTangentAt(u, c); const ang = face + a.x / STEM.r; onStem(ang, yS + a.y, h.pos, n); h.up.copy(n); b.set(-Math.sin(ang) * c.x, c.y, Math.cos(ang) * c.x); if (h.fwd.dot(b) < -.9) h.fwd.copy(b); h.fwd.lerp(b, 1 - Math.exp(-4 * dt)).normalize(); };
    put(9, 0);
    return { range: 26, at: () => h.pos, h, reset() { s = 0; }, step(dt, t) { const u = s / k.L, stop = Math.exp(-Math.pow((u - .36) / .02, 2)) * .0 + ss(.05, .3, wob(t * .33, 4)); v = damp(v, .19 * (1 - .92 * stop) * (1 - .55 * Math.exp(-Math.pow((u - .38) / .08, 2))), 3, dt); s = (s + v * dt) % k.L; put(dt, s / k.L); const w = ss(.01, .07, v); h.weights({ walk: w, idle: 1 - w }); const cl = h.act.walk.getClip().duration; h.act.walk.timeScale = 0; h.act.walk.time = (h.act.walk.time + v * dt / STRIDE.ladybug * cl) % cl; h.step(dt);
      h.turn('Head', 0, .16 * wob(t * .8, 1), .10 * wob(t * .6, 3)); h.turn('ScapeL', 0, .4 * wob(t * 2.2, 1), .25 * wob(t * 1.9, 2)); h.turn('ScapeR', 0, .4 * wob(t * 2.0, 5), .25 * wob(t * 2.1, 6)); h.place(); kit.shadow(h.pos, h.up, h.fwd, 1.05, .74, .7); } }; })());

  // ---------------------------------------------------------------- the big leaf: snail gliding, caterpillar nibbling at the edge
  const cy = Math.cos(BIGLEAF.yaw), sy = Math.sin(BIGLEAF.yaw), flat = env.leafY || (() => 20.6), LG = leafGrid(ctx.scene, kit.group), leafY = (x, z) => { const h = LG(x, z); return Number.isNaN(h) ? flat(x, z) : h; }, lN = (x, z, o) => { const e = .9; return o.set(leafY(x - e, z) - leafY(x + e, z), 2 * e, leafY(x, z - e) - leafY(x, z + e)).normalize(); };
  const inLeaf = (lx, lz, o) => o.set(BIGLEAF.c[0] + lx * cy + lz * sy, 0, BIGLEAF.c[2] - lx * sy + lz * cy);        // leaf plane (along, across) to world
  add((() => { const h = hero('garden-snail', { scale: .62 }); if (!h) return null; tgt('snail', 'Garden snail', h.root); let s = 1.2, ph = 0; const from = v3(), to = v3(); inLeaf(-4.6, .9, from); inLeaf(3.4, 1.2, to); const dir = v3().subVectors(to, from), L = dir.length(); dir.normalize();
    h.fwd.copy(dir); const slime = slimeTrail(kit, from, dir, L, leafY, lN); h.act.crawl.timeScale = .7;
    return { range: 44, at: () => h.pos, h, set show(v) { h.show(v); slime.mesh.visible = v; }, reset() { s = 1.2; }, step(dt, t) { const v = .085 * (1 - ss(L - 2.5, L - .3, s)) * (.8 + .2 * Math.sin(t * .9)); s += v * dt; h.pos.copy(from).addScaledVector(dir, s); lN(h.pos.x, h.pos.z, b); h.up.lerp(b, dt > .04 ? 1 : 1 - Math.exp(-2 * dt)).normalize(); h.pos.y = 0; for (let i = 2; i < 11; i++) h.pos.y += leafY(h.pos.x + h.fwd.x * (i - 6) * .36, h.pos.z + h.fwd.z * (i - 6) * .36) / 9; h.pos.y += .03; h.weights({ crawl: 1 }); h.step(dt);
      for (let i = 0; i < 13; i++) { const q = (i - 6) * .36; a.copy(h.pos).addScaledVector(h.fwd, q); h.shift('Pedal' + i, Math.max(-.3, Math.min(.3, (leafY(a.x, a.z) + .03 - a.y - q * h.slope(h.fwd)))) / h.scale); }
      h.turn('OpticalL', .16 * wob(t * .5, 1), .18 * wob(t * .42, 2), .16 * wob(t * .37, 3)); h.turn('OpticalR', .16 * wob(t * .47, 4), .18 * wob(t * .39, 5), .16 * wob(t * .41, 6)); h.turn('Head', 0, .10 * wob(t * .2, 7), .05 * wob(t * .3, 8)); h.turn('Shell', .02 * Math.sin(t * .9), 0, .02 * Math.sin(t * .9 + 1)); h.place(); a.copy(h.pos).addScaledVector(h.fwd, .1); kit.shadow(a, h.up, h.fwd, 6.2, 2.5, .8); slime.set(s - 2.0); } }; })());
  add((() => { const h = hero('larva-small-white'); if (!h) return null; tgt('caterpillar', 'Caterpillar', h.root); const e = v3(60.4, 0, 57.6), d = v3(.10, 0, -1).normalize(); for (let i = 0; i < 60 && !Number.isNaN(LG(e.x + d.x * .1, e.z + d.z * .1)); i++) e.addScaledVector(d, .1); h.fwd.set(.42, 0, -.9).normalize(); if (e.z < 53.4) { e.z = 56; } h.pos.copy(e).addScaledVector(h.fwd, -1.32); for (let i = 0; i < 20 && [-1.2, -.5, .3, 1].some(q => Number.isNaN(LG(h.pos.x + h.fwd.x * q, h.pos.z + h.fwd.z * q))); i++) h.pos.addScaledVector(h.fwd, -.1); h.edge = e;
    return { range: 40, at: () => h.pos, h, step(dt, t) { h.pos.y = leafY(h.pos.x, h.pos.z) + .03; lN(h.pos.x, h.pos.z, h.up); h.weights({ idle: 1 }); h.act.idle.timeScale = .7; h.step(dt); const eat = ss(-.35, .0, wob(t * .3, 2)), sw = Math.sin(t * .75), ch = Math.max(0, Math.sin(t * 7.5)) * eat;   // the head sweeps down along the edge while the jaws work
      h.turn('Head', 0, .22 * sw * eat + .1 * wob(t * .3, 5), -.28 * eat + .16 * sw * eat); h.turn('JawL', 0, .35 * ch, 0); h.turn('JawR', 0, -.35 * ch, 0); h.turn('Ring1', 0, .10 * sw * eat, -.08 * eat); h.place(); kit.shadow(h.pos, h.up, h.fwd, 3.2, 1.0, .75); } }; })());

  // ---------------------------------------------------------------- orb-web spider: head down at the hub
  add((() => { const h = hero('cross-orbweaver', { scale: 1.12 }); if (!h) return null; tgt('spider', 'Cross orbweaver', h.root); const n = v3(...WEB.n).normalize(); h.up.copy(n); h.fwd.set(0, -1, 0).addScaledVector(n, n.y).normalize(); const p0 = v3(...WEB.c).addScaledVector(n, .05);
    return { range: 48, at: () => h.pos, h, step(dt, t) { h.pos.copy(p0).addScaledVector(n, env.webSway ? env.webSway(t) : 0); h.act.idle.timeScale = .35; h.step(dt); h.turn('Opisthosoma', 0, .02 * wob(t * .4, 1), .035 * Math.sin(t * 1.1)); h.turn('LegL1Femur', 0, .05 * ss(.45, .8, wob(t * .5, 3)), 0); h.turn('LegR2Femur', 0, .05 * ss(.5, .8, wob(t * .45, 8)), 0); h.place(); } }; })());

  // ---------------------------------------------------------------- bumblebee: arrives, lands on the daisy, works the disc, leaves
  add((() => { const h = hero('white-tailed-bumblebee', { scale: 1 }); if (!h) return null; tgt('bee', 'Bumblebee', h.root); const n = v3(...DAISY.n).normalize(), top = v3(...ANCHORS.flower.perch[0].p), X = v3(1, 0, 0).addScaledVector(n, -n.x).normalize(), Z = v3().crossVectors(X, n), disc = (ang, r, o, h2 = 0) => o.copy(top).addScaledVector(X, Math.cos(ang) * r).addScaledVector(Z, Math.sin(ang) * r).addScaledVector(n, h2);
    const land = v3(); disc(1.7, .34, land, .03); const a1 = land.clone().add(v3(.4, 1.0, 1.0)); const inn = curve3([v3(24, 36, 92), v3(14, 33, 80), v3(3, 31.5, 72), v3(5.4, 30.2, 65), v3(7.2, 29.6, 61.4), a1, land], false), out = curve3([land, land.clone().add(v3(-.3, 1.0, .9)), v3(4, 30.8, 63), v3(-4, 33, 72), v3(2, 38, 92)], false);
    let T = 4, vel = v3(), prev = land.clone(), ang = 1.7, yaw = v3(1, 0, 0), roll = 0, fw = 0, v = 0; const F = legs(); const TI = 9, ON = 30, TO = 8, GAP = 9, ALL = TI + ON + TO + GAP;
    return { range: 70, at: () => top, h, reset() { T = 2.5; }, seek(x) { T = x; }, step(dt, t) { T += dt; if (T > ALL) { T -= ALL; ang = 1.7; } let fly = 0, sc = 1;
      prev.copy(h.pos); if (T < TI) { const u = T / TI, e = 1 - Math.pow(1 - u, 2.2); inn.getPointAt(Math.min(1, e), h.pos); h.pos.addScaledVector(n, .05 * wob(t * 2, 1) * (1 - ss(.85, 1, u))); h.pos.x += .12 * wob(t * 1.4, 3) * (1 - ss(.8, .97, u)); fly = 1 - ss(TI - .15, TI + .3, T); sc = ss(0, 1.5, T); }
      else if (T < TI + ON) { const w = T - TI; const go = ss(-.1, .25, wob(w * .55, 6)) * ss(.8, 1.6, w) * (1 - ss(ON - 1.6, ON - .8, w)); v = damp(v, .17 * go, 5, dt); ang += v * dt / .36; disc(ang, .34 + .06 * Math.sin(ang * 1.7 - 2.89), h.pos, .03); fly = Math.max(1 - ss(0, .45, w), ss(ON - .5, ON, w)); }
      else if (T < TI + ON + TO) { const u = (T - TI - ON) / TO; if (u < .02) { out.points[0].copy(h.pos); } out.getPointAt(Math.min(1, u * u * (1.6 - .6 * u)), h.pos); if (u < .12) h.pos.lerp(prev, 1 - ss(0, .12, u)); fly = 1; sc = 1 - ss(.85, 1, u); } else { h.root.visible = false; h.pos.set(2, 38, 92); return; }
      h.root.visible = true; fw = damp(fw, fly, 9, dt); if (T >= TI && T < TI + ON) { a.copy(X).multiplyScalar(-Math.sin(ang)).addScaledVector(Z, Math.cos(ang)); h.fwd.lerp(a, 1 - Math.exp(-4 * dt)).normalize(); b.copy(n); roll = damp(roll, 0, 5, dt); }
      else { vel.lerp(a.subVectors(h.pos, prev).multiplyScalar(1 / Math.max(dt, 1e-3)), 1 - Math.exp(-5 * dt)); a.copy(vel); a.y *= .35; if (a.length() > .25) { a.normalize(); const turn = h.fwd.x * a.z - h.fwd.z * a.x; roll = damp(roll, Math.max(-.5, Math.min(.5, turn * 1.6)), 3, dt); h.fwd.lerp(a, 1 - Math.exp(-2.6 * dt)).normalize(); } b.copy(UP).applyAxisAngle(h.fwd, roll); if (T < TI) b.lerp(n, ss(TI - 1.2, TI, T)).normalize(); }
      h.up.lerp(b, 1 - Math.exp(-6 * dt)).normalize(); const w = ss(.02, .1, v) * (1 - fw), cl = h.act.walk.getClip().duration; h.weights({ flight: fw, walk: w, idle: Math.max(0, 1 - fw - w) }); h.act.flight.timeScale = .12; h.act.walk.timeScale = 0; h.act.walk.time = (h.act.walk.time + v * dt / STRIDE.bee * cl) % cl; h.step(dt);
      const on = 1 - fw; h.turn('Head', 0, .12 * wob(t * .9, 1) * on, -.22 * on * ss(-.2, .3, wob(t * 1.3, 2))); h.turn('AntennaL', 0, .3 * wob(t * 2.2, 3), .2 * wob(t * 1.8, 1)); h.turn('AntennaR', 0, .3 * wob(t * 2.0, 6), .2 * wob(t * 2.1, 4)); h.turn('Abdomen', 0, .03 * wob(t * .7, 3), .05 * Math.sin(t * 2.6) * on); h.place(sc); h.wing.material.userData.u.uWing.value.x = .85 * (1 - .84 * ss(.1, .8, fw)); if (fw > .02) wings(h, 'ForewingL', 'ForewingR', .95, 1.12, .95 * ss(.05, .7, fw), .30); if (fw < .95) h.ground(F, [2, 1.2, .55, .26], on, p => { c.subVectors(p, top); p.addScaledVector(n, -c.dot(n)); return c.length() < 1.35; }); } }; })());

  // ---------------------------------------------------------------- monarch: slow open and close of the wings
  add((() => { const h = hero('monarch'); if (!h) return null; tgt('butterfly', 'Monarch butterfly', h.root); const n = v3(...BFLOWER.n).normalize(); h.pos.set(...ANCHORS.butterfly.perch[0].p).addScaledVector(n, .02); h.up.copy(n); a.set(...ANCHORS.butterfly.eye).sub(h.pos).setY(0).normalize(); h.fwd.copy(a).applyAxisAngle(UP, .62); const F = legs(); let o = .4;
    return { range: 95, at: () => h.pos, h, step(dt, t) { h.weights({ idle: 1 }); h.act.idle.timeScale = .4; h.step(dt); const k = .5 - .5 * Math.cos(t * .62 + .5 * Math.sin(t * .21)), ang = .02 + 1.12 * (k * k * (3 - 2 * k)) + .02 * wob(t * 2, 1), hind = .02 + 1.08 * ss(.03, 1, k);   // 0 = flat open, 1.1 = nearly closed over the back
      h.turn('ForewingL', ang, 0, 0); h.turn('ForewingR', -ang, 0, 0); h.turn('HindwingL', hind, 0, 0); h.turn('HindwingR', -hind, 0, 0); h.turn('FlagellumL', .1 * wob(t * .8, 1), .1 * wob(t * .7, 2), 0); h.turn('FlagellumR', .1 * wob(t * .75, 3), .1 * wob(t * .8, 4), 0); h.turn('Head', 0, .06 * wob(t * .4, 3), 0); h.place(); h.ground(F, [4.4, 2.4, .5, .4], 1, p => { c.subVectors(p, h.pos); p.addScaledVector(n, -c.dot(n)); }); } }; })());

  // ---------------------------------------------------------------- dragonfly: wide, slow patrol high up, mostly gliding
  add((() => { const h = hero('dragonfly'); if (!h) return null; tgt('dragonfly', 'Dragonfly', h.root); const k = curve3([[-31, 49, -2], [-39, 48.5, -1], [-46, 49.5, -7], [-45, 50.5, -16], [-37, 50.5, -21], [-28, 50, -17], [-25, 49.5, -9]].map(p => v3(...p)), true); let s = k.L * .72, roll = 0, beat = 0;
    return { range: 110, at: () => h.pos, h, step(dt, t) { const burst = ss(.15, .5, wob(t * .6, 2)); s = (s + dt * (4.6 + 1.6 * burst)) % k.L; const u = s / k.L; k.getPointAt(u, h.pos); h.pos.y += .5 * wob(t * .5, 1); k.getTangentAt(u, a); k.getTangentAt((u + .06) % 1, b); const turn = a.x * b.z - a.z * b.x; roll = damp(roll, Math.max(-.6, Math.min(.6, turn * 1.3)), 1.5, dt); h.fwd.lerp(a, 1 - Math.exp(-4 * dt)).normalize(); h.up.copy(UP).applyAxisAngle(h.fwd, roll); h.act.hover.timeScale = 0; h.weights({ hover: 1 }); h.step(dt); beat += dt * (5 + 3 * burst);   // glide with a small, slow shiver of the wings
      const f = .05 * Math.sin(beat * 1.2) * (.4 + burst), d = .10; for (const [w, sg, p] of [['ForewingL', 1, 0], ['ForewingR', -1, 0], ['HindwingL', 1, 1], ['HindwingR', -1, 1]]) { const B = h.bones[w]; B.quaternion.setFromEuler(E.set(sg * (d + (p ? -f : f)), sg * (p ? .04 : -.03), 0)); } for (let i = 2; i < 8; i++) h.turn('Abdomen' + i, 0, .012 * wob(t * .8, i * .2), .008 * Math.sin(t * 1.1 - i * .4)); h.place(); } }; })());

  // ---------------------------------------------------------------- per frame
  let clock = 0; const shown = new Map(), away = new Map();
  function update(dt, t) { dt = Math.min(.05, Math.max(0, dt || 0)); clock += dt; if (kit.uTime && !env.uniforms) kit.uTime.value = clock; cam.getWorldPosition(eye); kit.begin();
    for (const o of animals) { const d = near(o.at()), was = shown.get(o), on = d < o.range + (was ? 3 : 0); if (on !== was) { shown.set(o, on); if ('show' in o) o.show = on; else o.h.show(on); if (on && o.reset && (away.get(o) || 0) > 20) o.reset(); } if (!on) { away.set(o, (away.get(o) || 0) + dt); continue; } away.set(o, 0); o.step(dt, clock); }
    kit.end(); }
  // run every animal once so the first frame has sane poses, then report
  for (let i = 0; i < 3; i++) for (const o of animals) { kit.begin(); o.step(.02, 1 + i * .02); } kit.end();
  // upload every texture and build every shader now, not during the ride
  const R = ctx.renderer; if (R && R.initTexture) { const seen = new Set(); kit.group.traverse(o => { const m = o.material; if (!m) return; for (const x of [m.map, m.normalMap, m.userData && m.userData.u && m.userData.u.uBones && m.userData.u.uBones.value, kit.detail]) if (x && !seen.has(x)) { seen.add(x); try { R.initTexture(x); } catch (e) { /* uploaded on first use instead */ } } }); try { R.compile(kit.group, cam, ctx.scene); } catch (e) { /* compiled on first use instead */ } }
  return { update, cullables: [], targets, animals, kit, failed: kit.failed };
}
const _p = v3(), E = new THREE.Euler();

// heights of the broad leaf, read from the scenery meshes once (0.2 m grid); NaN outside the leaf
function leafGrid(scene, skip) {
  const x0 = BIGLEAF.c[0] - 10, z0 = BIGLEAF.c[2] - 8, C = .2, W = 100, D = 80, y0 = BIGLEAF.c[1] - 1.6, y1 = BIGLEAF.c[1] + 1.4, H = new Float32Array(W * D).fill(NaN), p = [v3(), v3(), v3()], n = v3(); scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry.attributes.position) return; for (let q = o; q; q = q.parent) if (q === skip) return; const A = o.geometry.attributes.position, ix = o.geometry.index, N = ix ? ix.count : A.count; if (A.isInterleavedBufferAttribute) return;
    for (let i = 0; i < N; i += 3) { let ok = true; for (let k = 0; k < 3 && ok; k++) { p[k].fromBufferAttribute(A, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); const q = p[k]; ok = q.x > x0 && q.x < x0 + W * C && q.z > z0 && q.z < z0 + D * C && q.y > y0 && q.y < y1; } if (!ok) continue; n.subVectors(p[1], p[0]).cross(a.subVectors(p[2], p[0])); const l = n.length(); if (l < 1e-6 || Math.abs(n.y) / l < .55) continue;
      const [A1, B1, C1] = p, det = (B1.z - C1.z) * (A1.x - C1.x) + (C1.x - B1.x) * (A1.z - C1.z); if (Math.abs(det) < 1e-9) continue; const ia = Math.floor((Math.min(A1.x, B1.x, C1.x) - x0) / C), ib = Math.ceil((Math.max(A1.x, B1.x, C1.x) - x0) / C), ja = Math.floor((Math.min(A1.z, B1.z, C1.z) - z0) / C), jb = Math.ceil((Math.max(A1.z, B1.z, C1.z) - z0) / C);
      for (let j = Math.max(0, ja); j <= Math.min(D - 1, jb); j++) for (let g = Math.max(0, ia); g <= Math.min(W - 1, ib); g++) { const x = x0 + g * C, z = z0 + j * C, u = ((B1.z - C1.z) * (x - C1.x) + (C1.x - B1.x) * (z - C1.z)) / det, w = ((C1.z - A1.z) * (x - C1.x) + (A1.x - C1.x) * (z - C1.z)) / det, t = 1 - u - w; if (u < -.001 || w < -.001 || t < -.001) continue; const y = u * A1.y + w * B1.y + t * C1.y, k = j * W + g; if (!(H[k] > y)) H[k] = y; } } });
  // keep only the leaf itself: grow outward from a point on it, never across a step (other leaves pass close by)
  const keep = new Uint8Array(W * D), st = [Math.round((58.2 - z0) / C) * W + Math.round((57.4 - x0) / C)]; if (Number.isNaN(H[st[0]])) st.length = 0; else keep[st[0]] = 1; while (st.length) { const k = st.pop(), i = k % W, j = (k / W) | 0; for (const [g, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = i + g, Y = j + q, m = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= D || keep[m] || !(Math.abs(H[m] - H[k]) < .13)) continue; keep[m] = 1; st.push(m); } } for (let k = 0; k < H.length; k++) if (!keep[k]) H[k] = NaN;
  return (x, z) => { const fx = (x - x0) / C, fz = (z - z0) / C, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= W - 1 || j >= D - 1) return NaN; let s = 0, w = 0; for (let q = 0; q < 4; q++) { const h = H[(j + (q >> 1)) * W + i + (q & 1)], g = ((q & 1) ? fx - i : 1 - fx + i) * ((q >> 1) ? fz - j : 1 - fz + j); if (!Number.isNaN(h)) { s += h * g; w += g; } } return w > .5 ? s / w : NaN; };
}

// one big soft shadow that follows the bumps of the soil (for the toad)
function drape(kit, p, f, len, wid, op) {
  const N = 20, P = [], C = [], ix = [], sh = kit.uShade.value; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N * 2 - 1, v = j / N * 2 - 1, x = p.x + f.x * u * len / 2 - f.z * v * wid / 2, z = p.z + f.z * u * len / 2 + f.x * v * wid / 2; P.push(x, groundH(x, z) + .07, z); C.push(sh.r, sh.g, sh.b, op * Math.pow(Math.max(0, 1 - u * u - v * v), 1.1)); if (i < N && j < N) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.renderOrder = 1; kit.group.add(m); return m;
}

// thin glossy ribbon the snail leaves behind
function slimeTrail(kit, from, dir, L, leafY, lN) {
  const N = 40, W = 1.5, p = [], n = [], uv = [], ix = [], side = v3(-dir.z, 0, dir.x), q = v3(), nn = v3(), back = 3.2;
  for (let i = 0; i <= N; i++) for (const s of [-1, -.4, .4, 1]) { q.copy(from).addScaledVector(dir, -back + (L + back) * i / N).addScaledVector(side, s * W * .5 * (.9 + .1 * Math.sin(i * 1.7))); lN(q.x, q.z, nn); p.push(q.x, leafY(q.x, q.z) + .03, q.z); n.push(nn.x, nn.y, nn.z); uv.push(-back + (L + back) * i / N, s); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const u = { uS: { value: 0 }, uSun: kit.uSun, uSunCol: kit.uSunCol, uSky: kit.uSky, uDetail: { value: kit.detail } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec2 q;varying vec3 w,n;void main(){q=uv;w=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 q;varying vec3 w,n;uniform float uS;uniform vec3 uSun,uSunCol,uSky;uniform sampler2D uDetail;
#include <common>
void main(){ vec3 d=texture2D(uDetail,w.xz*.12).rgb-.5; vec3 N=normalize(n+vec3(d.g,0.,d.b)*.35),V=normalize(cameraPosition-w); vec3 H=normalize(V+uSun); float f=.04+.96*pow(1.-max(0.,dot(N,V)),5.); float s=pow(max(0.,dot(N,H)),60.); float a=(1.-smoothstep(.6,1.,abs(q.y)))*(1.-smoothstep(uS-.5,uS,q.x))*smoothstep(-3.2,-1.5,q.x);
 vec3 c=uSky*(f*.8+.06)+uSunCol*s*.6; gl_FragColor=vec4(c,a*clamp(.10+f+s*.6,0.,.7));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; mesh.frustumCulled = true; kit.group.add(mesh); return { mesh, set(s) { u.uS.value = s; } };
}

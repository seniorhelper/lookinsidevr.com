// The animals of "Inside the Time of the Dinosaurs". buildLife(ctx, env) -> { update, targets, cullables }
import * as THREE from 'three';
import { Kit, Shadow, ss, damp, rng, cl, wob } from './core.js';
import { Rig } from './rig.js';
import { buildSmall } from './small.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), yawOf = (x, z) => Math.atan2(x, z);

// smooth line on the ground with even steps
class Trail {
  constructor(pts) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[2])), false, 'centripetal'); this.L = c.getLength(); this.n = Math.ceil(this.L / .5); this.p = c.getSpacedPoints(this.n); }
  at(s, o) { const f = cl(s / this.L) * this.n, i = Math.min(this.n - 1, Math.floor(f)), k = f - i, a = this.p[i], b = this.p[i + 1], i0 = Math.max(0, i - 6), i1 = Math.min(this.n, i + 7); o.x = a.x + (b.x - a.x) * k; o.z = a.z + (b.z - a.z) * k; const p = this.p[i0], q = this.p[i1], r = this.p[Math.min(this.n, i1 + 1)], p2 = this.p[Math.min(i0 + 1, this.n)]; const y0 = yawOf(q.x - p.x, q.z - p.z), y1 = yawOf(r.x - p2.x, r.z - p2.z); let d = y1 - y0; d -= Math.round(d / 6.2832) * 6.2832; o.yaw = y0 + d * k; return o; }
}
// speed that eases in and out
class Walker { constructor(rig, trail, off, v) { this.rig = rig; this.tr = trail; this.off = off; this.vmax = v; this.v = 0; this.s = off; this.o = { x: 0, z: 0, yaw: 0 }; this.y = null; trail.at(off, this.o); rig.place(this.o.x, this.o.z, this.o.yaw); this.y = this.o.yaw; }
  step(dt, want) { this.v = damp(this.v, want, .9, dt); if (this.v < .02 && !want) this.v = 0; this.s = Math.min(this.tr.L, this.s + this.v * dt); if (this.s >= this.tr.L) { this.v = 0; } const o = this.tr.at(this.s, this.o); let d = o.yaw - this.y; d -= Math.round(d / 6.2832) * 6.2832; this.y = o.yaw; this.rig.place(o.x, o.z, o.yaw); this.turn = dt ? cl(d / dt, -.5, .5) : 0; return this.v; }
  reset(s) { this.s = s; this.v = 0; this.tr.at(s, this.o); this.y = this.o.yaw; this.rig.place(this.o.x, this.o.z, this.o.yaw); } }

export async function buildLife(ctx, env) {
  const kit = new Kit(ctx, env), { ANCHORS: A, HERD_PATHS: H, groundH: G } = env, targets = [], cam = ctx.camera, rider = V(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), rigs = [], shadows = [];
  const [stego, brachio, allo, diplo] = await Promise.all(['stego', 'brachio', 'allo', 'diplo'].map(n => kit.load(n)));
  const add = (sp, o) => { if (!sp) return null; const a = sp.make(o); a.mesh.name = o.name || sp.name; a.mesh.userData.low = sp.geo[Math.min(1, sp.geo.length - 1)]; const r = new Rig(kit, a, o); r.far = o.far || 90; r.need = 0; rigs.push(r); return r; };
  const shade = (r, size, o = {}) => { if (!r) return; const s = new Shadow(kit, r.sp, size, o); s.rig = r; s.list = (o.group || [r]).map(q => q.mesh); s.fade = size < 6 ? 30 : 70; s.mesh.userData.r = size; shadows.push(s); r.shadow = s; };
  const mark = (id, r, radius, bone) => { if (r) targets.push({ id, obj: r.B[bone || 'spine1'], radius }); };
  const headAt = (r, x, z, yaw) => { r.place(x, z, yaw); for (let i = 0; i < 3; i++) { r.update(.01); r.mesh.updateMatrixWorld(true); r.headPos(tmp); r.place(r.pos.x + x - tmp.x, r.pos.z + z - tmp.z, yaw); } }, tmp = V(), look = V();

  // --- Stegosaurus: grazes, looks up, swings its tail
  const st = add(stego, { seed: 1, name: 'stegosaurus', env: 1.25 }); if (st) { const a = A.stego; st.place(a.pos[0], a.pos[2], yawOf(1, -.55)); st.side = .55; st.tilt = -.08; shade(st, 13, { res: 512, grid: 26 }); mark('stegosaurus', st, 2.2); }
  const st2 = add(stego, { seed: 5, scale: .8, lod: 1, name: 'stegosaurus-2', tint: 0xd8cfc0, far: 120 }); if (st2) { const a = A.stego; st2.place(a.pos[0] + 13, a.pos[2] + 15, a.yaw + 2.3); shade(st2, 11, { res: 128, grid: 12 }); }
  // --- Brachiosaurus: the head is placed at the canopy anchor, the body stands under it
  const br = add(brachio, { seed: 2, scale: .97, name: 'brachiosaurus', far: 220 }); if (br) { const a0 = A.canopy, a = { yaw: a0.yaw, pos: [a0.pos[0] + 1.0, a0.pos[1], a0.pos[2] + 1.3] }; let lo = -.05, hi = .16; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; br.neckPose = br.neck.map(() => m); br.headLevel = -m * br.neck.length; br.want.hp = br.cur.hp = br._hp = br.headLevel; headAt(br, a.pos[0], a.pos[2], a.yaw); br.mesh.updateMatrixWorld(true); br.headPos(tmp); if (tmp.y > a.pos[1] - .1) lo = m; else hi = m; } headAt(br, a.pos[0], a.pos[2], a.yaw); shade(br, 24, { res: 512, grid: 30 }); mark('brachiosaurus', br, .8, 'head'); }
  // --- Diplodocus herd
  const TG = new Trail(H.giants), herd = [[0, 1, 0, 0xffffff], [-19, .9, 1, 0xe9e2d4], [-33, .62, 1, 0xf6ead2], [-47, .97, 1, 0xd9d6cc]].map(([off, scale, lod, tint], i) => { const r = add(diplo, { seed: i + 2, scale, lod, tint, phase: i * .37, name: 'diplodocus-' + i, far: 210, env: 2.0 }); if (!r) return null; const w = new Walker(r, TG, off + 52, 1.05); w.base = off + 52; shade(r, 27 * scale, { res: 256, grid: 20 }); mark('diplodocus-' + i, r, 2); return w; }).filter(Boolean);
  // --- herds far across the river
  const TF = new Trail(H.dawnFar), far = [[30, 1, diplo], [52, .85, diplo], [66, .6, diplo], [112, .95, brachio], [146, .8, brachio]].map(([off, scale, sp], i) => { const r = add(sp, { seed: i + 9, scale, lod: sp && sp.geo.length - 1, tint: 0xcfc8ba, phase: i * .29, name: 'far-herd-' + i, far: 330, env: 2.4 }); if (!r) return null; r.slow = 1; const w = new Walker(r, TF, off, .55 + .1 * (i % 2)); w.base = off; if (i === 1) targets.push({ id: 'herd', obj: r.B.spine1, radius: 9 }); return w; }).filter(Boolean);
  // --- Allosaurus
  const TH = new Trail(H.hunter), al = add(allo, { seed: 4, name: 'allosaurus', far: 130, env: 1.3, tint: 0xe0d2c0 }), hw = al && new Walker(al, TH, 3, 1.25); let hs = 0, ht = 0, mid = 0; if (al) { shade(al, 13, { res: 512, grid: 26 }); mark('allosaurus', al, 1.6); const e = A.hunter.eye; let b = 1e9; for (let s = 0; s < TH.L; s += .5) { TH.at(s, hw.o); const d = Math.hypot(hw.o.x - e[0], hw.o.z - e[2]); if (d < b) { b = d; mid = s; } } mid = Math.max(6, mid - 4.5); hw.reset(3); }

  const small = await buildSmall(kit, { add, shade, mark, targets, A });
  // soft low thumps of big feet
  const thump = (vol, f) => (r, L) => { const p = r.B[L.k === 'hind' ? 'foot' + L.s : 'hand' + L.s]; if (!p || !ctx.sfx) return; if (p.getWorldPosition(tmp).distanceTo(rider) > 45) return; try { ctx.sfx.tone({ freq: f, points: [[.12, f * .7], [.3, f * .55]], dur: .42, vol, harmonics: [1, .3], attack: .03, at: { x: tmp.x, y: tmp.y, z: tmp.z }, range: 48 }); } catch (e) { /* no sound */ } };
  for (const w of herd) w.rig.onStep = thump(.16, 46); if (al) al.onStep = thump(.10, 58);
  const seen = r => { sph.copy(r.sp.sphere); sph.radius *= r.sc; sph.center.multiplyScalar(r.sc); const c = Math.cos(r.yaw), s = Math.sin(r.yaw), x = sph.center.x * c + sph.center.z * s, z = -sph.center.x * s + sph.center.z * c; sph.center.set(r.pos.x + x, r.gy + sph.center.y, r.pos.z + z); return fr.intersectsSphere(sph); };
  let frame = 0, first = true;

  function update(dt, t, u, rv, state) {
    dt = Math.min(dt, .1); frame++; cam.getWorldPosition(rider); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const S = ctx.stops || [], uo = k => (S[k] && S[k].u) ?? 9, near = (x, z) => Math.hypot(x - rider.x, z - rider.z);
    // Stegosaurus moods: graze low, chew, look at the rider for a while
    if (st) { const d = near(st.pos.x, st.pos.z), c = (t * .045) % 1, gr = ss(.0, .06, c) * (1 - ss(.55, .62, c)), lk = d < 17 && c > .60; st.look = lk ? look.copy(rider) : null; st.want.ny = Math.sin(t * .31) * .35 * (.4 + gr); st.want.np = gr * .72; st.want.hp = gr * .30; st.want.jaw = (gr > .5 || c > .8 ? Math.max(0, Math.sin(t * 4.2)) * .11 : 0) * ss(-.2, .5, Math.sin(t * .7)); }
    if (st2) { const g = .5 + .5 * Math.sin(t * .13 + 2); st2.want.np = .7 * g; st2.want.ny = Math.sin(t * .2) * .4; st2.want.jaw = Math.max(0, Math.sin(t * 3.7)) * .08 * g; }
    // Brachiosaurus: chews, reaches into the leaves, then looks the rider in the eye
    if (br) { const d = near(br.pos.x, br.pos.z), c = (t * .036 + .55) % 1, eye = d < 32, h = br.headLevel; br.side = .85 + .55 * ss(.30, .22, c) * ss(.0, .06, c) + .10 * Math.sin(t * .27); br.tilt = -.10 + .05 * Math.sin(t * .19); br.look = eye ? look.copy(rider) : null; br.want.hp = h + (eye ? 0 : Math.sin(t * .23) * .10); br.want.hy = eye ? 0 : Math.sin(t * .17) * .30; br.want.hr = eye ? Math.sin(t * .4) * .07 : 0; br.want.ny = eye ? 0 : -.14 + .10 * Math.sin(t * .19); br.want.np = -.03 + .03 * Math.sin(t * .15); const chew = ss(-.3, .3, Math.sin(t * .5 + 1)); br.want.jaw = chew * (.05 + .05 * Math.sin(t * 3.3)); br.want.hr += chew * Math.sin(t * 1.65) * .02; }
    // herd: starts walking when the ride comes near, stands and feeds before and after
    if (herd.length) { const on = u > uo(4) + .004 && u < uo(7) || first; for (let i = 0; i < herd.length; i++) { const w = herd[i], r = w.rig, end = TG.L + (w.base - herd[0].base) - 2; const go = u > uo(4) + .004 && u < uo(7) && w.s < end, v = w.step(dt, go ? w.vmax : 0); r.v = v; r.turn = w.turn; r.want.np = v > .2 ? .02 : .30 + .22 * Math.sin(t * .12 + i * 2); r.want.ny = v > .2 ? .10 * Math.sin(t * .2 + i) : .5 * Math.sin(t * .09 + i * 1.7); r.want.hp = -r.want.np * .2; r.want.jaw = v > .2 ? 0 : Math.max(0, Math.sin(t * 3 + i)) * .07; r.look = i !== 3 && near(r.pos.x, r.pos.z) < 34 && Math.sin(t * .25 + i * 2) > .2 ? look.copy(rider) : null; if ((u < uo(4) - .03 || u > uo(8)) && w.s > w.base + 1 && near(r.pos.x, r.pos.z) > 75 && !seen(r)) w.reset(w.base); } }
    for (let i = 0; i < far.length; i++) { const w = far[i], v = w.step(dt, w.s < TF.L - 4 ? w.vmax : 0); w.rig.v = v; w.rig.turn = w.turn; if (w.s >= TF.L - 5 && !seen(w.rig)) w.reset(w.base); }
    // Allosaurus: waits among the trees, walks out, stops, looks, sniffs, walks on
    if (al) { const d = near(al.pos.x, al.pos.z), go = u > uo(6) + (uo(7) - uo(6)) * .38 && u < uo(8) + .02; ht += dt; let want = 0; al.want.np = al.want.ny = al.want.hp = 0; al.want.jaw = 0; al.look = null; al.side = .28;
      if (hs === 0) { if (go) { hs = 1; ht = 0; } al.want.ny = Math.sin(t * .3) * .5; }
      else if (hs === 1) { want = hw.vmax; if (hw.s > mid - 1.0) { hs = 2; ht = 0; } al.want.ny = Math.sin(t * .5) * .18; }
      else if (hs === 2) { al.look = d < 40 ? look.copy(rider) : null; const sn = ss(3, 4, ht) * (1 - ss(7.5, 8.5, ht)); al.want.hp = -.10 * sn + .035 * sn * Math.sin(ht * 7); al.want.hr = .16 * Math.sin(ht * .8) * ss(.8, 2, ht); al.want.jaw = .10 * sn * (.6 + .4 * Math.sin(ht * 3.5)); if (ht > 12.5) { hs = 3; ht = 0; al.want.hr = 0; } }
      else if (hs === 3) { want = hw.s < TH.L - 1 ? hw.vmax : 0; if (ht < 2.5) al.look = look.copy(rider); al.want.np = .12 * ss(3, 6, ht); al.want.ny = Math.sin(t * .4) * .25; if (!want) hs = 4; }
      else { al.want.ny = Math.sin(t * .3) * .5; al.want.np = .3 + .2 * Math.sin(t * .2); if (!go && d > 60 && !seen(al)) { hs = 0; hw.reset(3); } }
      al.v = hw.step(dt, want); al.turn = hw.turn; }
    small.update(dt, t, u, rider, first);
    // pose the ones that can be seen
    for (const r of rigs) { const d = near(r.pos.x, r.pos.z), vis = d < r.far; r.mesh.visible = vis || first; r.need += dt; if (!r.mesh.visible) continue; const s = first || seen(r); if (!s && d > 25) { if (r.need > .5) { r.update(Math.min(.5, r.need), r.v || 0, r.turn || 0); r.need = 0; } continue; } if (r.slow && !first && frame % 2) continue; r.update(Math.min(.25, r.need), r.v || 0, r.turn || 0); r.need = 0; }
    // refresh ground shadows: close ones every frame in turn, far ones hidden
    let k = 0; for (const s of shadows) { const r = s.rig, d = near(r.pos.x, r.pos.z), on = r.mesh.visible && d < s.fade * 1.35; s.mesh.visible = on || first; s.uni.uOp.value = .66 * (1 - ss(s.fade, s.fade * 1.35, d)); if (!s.mesh.visible) continue; if (first || ((frame + k++) % 3 === 0 && seen(r)) || (r.v > .1 && d < 30)) s.draw(s.list, r.pos.x, r.pos.z, r.gy); }
    first = false;
  }
  update(.016, 0, 0, null, 'intro');
  if (kit.failed.length) console.warn('[dino-life] missing:', kit.failed.join(', '));
  return { update, targets, cullables: [], kit, rigs, shadows, debug: { hw, herd, far, get hs() { return hs; }, set hs(v) { hs = v; ht = 0; } } };
}

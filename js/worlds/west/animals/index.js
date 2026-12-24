// The animals of "Inside the Old West": horses under saddle and in harness, longhorn cattle, a ranch dog, hens, a cat, birds. buildAnimals(ctx, env) -> { update, targets, cullables }
import * as THREE from 'three';
import { Herd } from './herd.js';
import { cl, ss, damp, rng } from './core.js';
import * as TOWN from '../anchors.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), yawOf = (x, z) => Math.atan2(x, z), wrapA = d => d - Math.round(d / 6.283185) * 6.283185;

// smooth line on the ground with even steps
export class Trail {
  constructor(pts, loop = false) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[2])), loop, 'centripetal'); this.loop = loop; this.L = c.getLength(); this.n = Math.ceil(this.L / .25); this.p = c.getSpacedPoints(this.n); }
  at(s, o) { if (this.loop) s = ((s % this.L) + this.L) % this.L; const f = cl(s / this.L) * this.n, i = Math.min(this.n - 1, Math.floor(f)), k = f - i, P = this.p, n = this.n, q = this.loop ? j => P[((j % n) + n) % n] : j => P[cl(j, 0, n)], a = q(i), b = q(i + 1); o.x = a.x + (b.x - a.x) * k; o.z = a.z + (b.z - a.z) * k; const w = 5, y0 = yawOf(q(i + w).x - q(i - w).x, q(i + w).z - q(i - w).z), y1 = yawOf(q(i + 1 + w).x - q(i + 1 - w).x, q(i + 1 + w).z - q(i + 1 - w).z); o.yaw = y0 + wrapA(y1 - y0) * k; return o; }
}
const HORSES = {   // coat, tack, markings, size
  brushed: { coat: 'bay', sock: [0, 0, .27, .20], idle: .8, noRest: true, gloss: .7, dust: .3 }, livery1: { coat: 'sorrel', tack: 'saddle', sock: [.17, 0, .30, .26] }, livery2: { coat: 'buckskin', tack: 'saddle' }, stall1: { coat: 'brown' }, stall2: { coat: 'grey' },
  boarding1: { coat: 'brown', tack: 'saddle', sock: [0, .16, 0, .22] }, store1: { coat: 'bay', tack: 'saddle', sock: [.15, 0, 0, .25] }, hotel1: { coat: 'grey', tack: 'saddle', tint: 0xe6e2da }, buggy: { coat: 'bay', tack: 'harness', sock: [0, 0, .2, 0] }, wagonL: { coat: 'brown', tack: 'harness', scale: 1.05 }, wagonR: { coat: 'bay', tack: 'harness', scale: 1.04, sock: [0, .15, .2, .2] },
  camp1: { coat: 'sorrel', tack: 'saddle', sock: [.18, .18, .3, .3] }, pen1: { coat: 'buckskin', tack: 'saddle' }, riderIn: { coat: 'bay', tack: 'saddle', sock: [.16, 0, .28, .24], noRest: true }, cowboyPast: { coat: 'grey', tack: 'saddle', noRest: true }
};
const RIDER_SEAT = [0, 1.575, .075];

export async function buildAnimals(ctx, env) {
  const links = env.links || (env.links = {}), H = env.HORSE_SPOTS || TOWN.HORSE_SPOTS, R = env.RIDES || TOWN.RIDES, LIGHT = env.LIGHT, G = env.groundH || TOWN.floorH, floor = TOWN.floorH || G, IN = TOWN.INDOOR || {};
  // places for riders and drivers exist from the first moment, so that the people can be seated while the horses still load
  const saddles = links.saddles || (links.saddles = {}), sid = ['riderIn', 'cowboyPast', ...H.filter(h => HORSES[h.id]?.tack === 'saddle').map(h => h.id)]; for (const id of sid) if (!saddles[id]) { const o = new THREE.Object3D(); o.name = 'saddle-' + id; o.visible = true; o.userData = { stirrups: [[.362, .66 - RIDER_SEAT[1], .215 - RIDER_SEAT[2]], [-.362, .66 - RIDER_SEAT[1], .215 - RIDER_SEAT[2]]], reins: [.04, .17, .33], horn: [0, .14, .28], speed: 0, phase: 0 }; ctx.scene.add(o); saddles[id] = o; }
  const herd = new Herd(ctx, env), K = herd.kit, U = K.uSun.value, targets = [], cam = ctx.camera, rider = V(), tmp = V(), look = V(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), all = []; if (!env.uniforms) env.uniforms = { uTime: { value: 0 } };
  await herd.load(); if (ctx.tick) await ctx.tick();
  const add = (id, o) => { const g = herd.make('horse', { ...o, name: 'horse-' + id }); if (!g) return null; g.id = id; g.need = 0; g.v = 0; g.turn = 0; g.far = /store1|hotel1|buggy|stall/.test(id) ? 58 : 105; g.kind = 'horse'; g.r0 = rng(g.seed * 71 + 5); all.push(g); if (saddles[id] && g.tack) { const b = g.B.spine1, a = g.sp.at.spine1, s = saddles[id]; b.add(s); s.position.set(RIDER_SEAT[0] - a[0], RIDER_SEAT[1] - a[1], RIDER_SEAT[2] - a[2]); s.userData.horse = g; } return g; };
  const mark = (id, g, bone, radius) => { if (g) targets.push({ id, obj: g.B[bone], radius }); };
  const stand = [], by = {}; let seed = 3;
  for (const h of H) { const o = HORSES[h.id] || {}, inn = h.inside && IN[h.inside], g = add(h.id, { ...o, seed: seed++, indoor: inn }); if (!g) continue; by[h.id] = g; g.spot = h; g.ground = floor; g.place(h.pos[0], h.pos[2], h.yaw); if (h.team) { g.team = h.team; g.o.noRest = false; } else stand.push(g); g.mt = 2 + g.r0() * 6; g.mood = 'idle'; }
  // riders on horseback
  const riders = []; for (const id of ['riderIn', 'cowboyPast']) { const p = R[id]; if (!p) continue; const g = add(id, { ...HORSES[id], seed: seed++ }); if (!g) continue; by[id] = g; const w = { g, id, tr: new Trail(p.pts), s: 0, v: 0, max: p.speed, startU: p.startU ?? 0, o: { x: 0, z: 0, yaw: 0 }, on: false, p }; w.tr.at(0, w.o); g.place(w.o.x, w.o.z, w.o.yaw); g.y0 = w.o.yaw; riders.push(w); }
  // shadows: horses that stand together share one
  const groups = [[['brushed'], 5], [['livery1', 'livery2'], 7], [['boarding1'], 5.4], [['store1'], 5.4], [['hotel1'], 5.4], [['buggy'], 5.4], [['wagonL', 'wagonR'], 7], [['camp1'], 8], [['pen1'], 7], [['riderIn'], 7], [['cowboyPast'], 8]];
  const addShadow = (l, size, o = {}) => { if (!l.length) return null; const s = herd.shadow(l, size, { res: 384, grid: 16, op: .6, ...o }); s.fade = o.fade || 34; return s; }; for (const [ids, size] of groups) addShadow(ids.map(i => by[i]).filter(Boolean), size);
  mark('horse-brushed', by.brushed, 'neck2', .8); mark('horse-rail', by.livery1, 'neck2', .8); mark('horse-rider', by.riderIn, 'spine1', 1); mark('horse-wagon', by.wagonL, 'spine1', 1.1); mark('horse-buggy', by.buggy, 'spine1', 1);

  // small dust puffs under moving hooves: the town's dust if it offers it, else our own few soft puffs
  const puffs = makePuffs(K), puff = (g, L, v) => { const h = g.B[(L.fo ? 'hooff' : 'hoofh') + L.s]; h.getWorldPosition(tmp); if (tmp.distanceTo(rider) > 45 || (g.spot && g.spot.inside)) return; const a = cl(.35 + v * .25); if (typeof links.dust === 'function') links.dust(tmp.x, g.gy + .03, tmp.z, a); else puffs.add(tmp.x, g.gy + .05, tmp.z, a); };
  for (const g of all) g.onStep = puff;
  const extra = []; for (const f of [['./cattle.js', 'buildCattle'], ['./dog.js', 'buildDog'], ['./small.js', 'buildSmall']]) { try { const m = await import(f[0]); const x = await m[f[1]]({ ctx, env, herd, kit: K, all, addShadow, targets, Trail, floor, G, rider, links, puff, TOWN }); if (x) extra.push(x); } catch (e) { console.warn('[west-animals]', f[0], e && e.message); } if (ctx.tick) await ctx.tick(); }

  const seen = g => { sph.copy(g.sp.sphere); sph.radius *= g.sc; const c = Math.cos(g.yaw), s = Math.sin(g.yaw), q = sph.center, x = (q.x * c + q.z * s) * g.sc, z = (-q.x * s + q.z * c) * g.sc; q.set(g.pos.x + x, g.gy + q.y * g.sc, g.pos.z + z); return fr.intersectsSphere(sph); };
  // what a standing horse does next
  const MOODS = [['idle', 5], ['look', 4], ['doze', 3], ['sniff', 2], ['side', 3]];
  function mood(g, dt, t, d) {
    g.mt -= dt; if (g.mt < 0) { let r = g.r0() * 17, i = 0; while (r > MOODS[i][1]) r -= MOODS[i++][1]; g.mood = MOODS[i][0]; g.mt = 5 + g.r0() * 9; g.ms = g.r0() < .5 ? -1 : 1; } let m = g.mood; if (d < 8 && (m === 'doze' || m === 'sniff')) m = 'look'; const W = g.want; g.look = null; g.doze = 0; W.ny = W.np = W.hp = W.hr = W.jaw = 0; const team = g.team || g.tack && g.sp0;
    if (m === 'look' && d < 26) { g.look = look.copy(rider); g.side = .30 + .15 * Math.sin(t * .2 + g.seed); W.np = -.03; }
    else if (m === 'doze') { W.np = .30; W.hp = .02; g.doze = .42 + .08 * Math.sin(t * .4); }
    else if (m === 'sniff') { const down = g.spot && g.spot.rail ? .42 : g.team ? .3 : .75; W.np = down; W.hp = -.15 + .04 * Math.sin(t * 2.2); W.ny = .25 * g.ms * Math.sin(t * .4); W.jaw = Math.max(0, Math.sin(t * 5)) * .05; }
    else if (m === 'side') { W.ny = .55 * g.ms; W.np = .05; } else { W.np = .06 + .05 * Math.sin(t * .11 + g.seed); W.ny = .16 * Math.sin(t * .17 + g.seed * 2); }
    if (g.graze) { const c = (t * .03 + g.seed * .13) % 1, k = ss(0, .06, c) * (1 - ss(.72, .8, c)); if (k > .02) { g.look = null; g.doze = 0; W.np = 1.42 * k; W.hp = -.10 * k; W.ny = .22 * Math.sin(t * .25) * k; W.jaw = k * Math.max(0, Math.sin(t * 6)) * .07; } }
    if (g.drink) { const c = (t * .028 + g.seed * .21) % 1, k = ss(0, .07, c) * (1 - ss(.42, .5, c)); if (k > .02) { g.look = null; g.doze = 0; W.np = g.drink * k; W.hp = .05 * k; W.ny = 0; W.jaw = k * Math.max(0, Math.sin(t * 4)) * .03; } }
  }
  if (by.camp1) by.camp1.graze = true; if (by.pen1) by.pen1.o.neck = .1; if (by.livery2) by.livery2.drink = links.troughAt?.livery ? 1.0 : 0; if (by.boarding1) by.boarding1.drink = 0;

  // a team walks in front of its wagon: places come from the town
  const teamAt = (g, i, W, dt) => { const o = W.obj, p = (W.team || [[-.62, 1.9], [.62, 1.9]])[i] || [0, 1.9]; o.updateWorldMatrix(true, false); tmp.set(p[0], 0, p[1]).applyMatrix4(o.matrixWorld); const e = o.matrixWorld.elements, yaw = yawOf(e[8], e[10]), v = +W.speed || 0; const dy = g.y0 === undefined ? 0 : wrapA(yaw - g.y0); g.y0 = yaw; g.turn = dt ? cl(dy / dt, -.6, .6) : 0; if (g.pos.distanceToSquared(tmp.setY(0)) > 9) for (const L of g.legs) L.wx = undefined; g.place(tmp.x, tmp.z, yaw); g.v = Math.abs(v); g.on = o.visible !== false; };
  let first = true, frame = 0, uPrev = 0; const lt = {};

  function update(dt, t, u, rv, state) {
    dt = Math.min(dt || 0, .1); frame++; cam.getWorldPosition(rider); cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    const L = LIGHT && LIGHT.at ? LIGHT.at(u, lt) : null; if (L) { U.set(...L.sunDir).normalize(); K.uSunCol.value.setRGB(...L.sunColor).multiplyScalar(L.sunIntensity); } if (env.ownTime) K.uTime.value = t; K.uWind.value = .5 + .3 * Math.sin(t * .23) + .2 * Math.sin(t * .61);
    const near = g => Math.hypot(g.pos.x - rider.x, g.pos.z - rider.z);
    for (const g of stand) { const d = near(g); g.d = d; if (d < 60) mood(g, dt, t, d); }
    for (const k of ['wagon', 'buggy']) { const W = links[k], l = k === 'wagon' ? [by.wagonL, by.wagonR] : [by.buggy]; l.forEach((g, i) => { if (!g) return; if (W && W.obj) teamAt(g, i, W, dt); else if (k === 'wagon') g.on = false; else g.on = true; g.d = near(g); if (g.d < 60) { mood(g, dt, t, g.d); if (g.v > .05) { g.want.np = .02; g.want.ny = 0; g.look = null; g.doze = 0; } } }); }
    // horseback: start when the ride has come far enough, slow down near the rider, wait at the end
    for (const w of riders) { const g = w.g, d = near(g), go = w.startU > .9 ? (u > w.startU || u < .25) : (u > w.startU && u < w.startU + .35); if (go && !w.on) { w.on = true; if (d > 30 || !seen(g) || w.s === 0) { w.s = u < .02 && !w.ran ? 24 : 0; w.ran = true; w.v = 0; w.tr.at(w.s, w.o); g.place(w.o.x, w.o.z, w.o.yaw); for (const l of g.legs) l.wx = undefined; } } if (!go && w.on && d > 60) w.on = false;
      const left = w.tr.L - w.s, block = d < 6 && Math.cos(wrapA(yawOf(rider.x - g.pos.x, rider.z - g.pos.z) - g.yaw)) > .2, want = !w.on || left < .05 || (block && d < 4.2) ? 0 : w.max * cl(left / 2, .25, 1) * (block ? ss(3.8, 6, d) : 1); w.v = damp(w.v, want, 1.1, dt); if (w.v < .06 && !want) w.v = 0; w.s = Math.min(w.tr.L, w.s + w.v * dt); w.tr.at(w.s, w.o); const dy = wrapA(w.o.yaw - g.yaw); g.turn = dt ? cl(dy / dt, -.6, .6) : 0; g.place(w.o.x, w.o.z, w.o.yaw); g.v = w.v; g.d = d; g.on = w.on || w.s > 0 || w.startU > .9; const s = saddles[w.id]; if (s) { s.userData.speed = w.v; s.userData.phase = g.phase; }
      if (w.v > .1) { g.look = d < 14 && Math.sin(t * .35) > .3 ? look.copy(rider) : null; g.want.np = .04; g.want.ny = 0; g.doze = 0; } else mood(g, dt, t, d); }
    for (const x of extra) x.update(dt, t, u, state, first);
    // pose the ones that can be seen
    for (const g of all) { const d = g.d = near(g), fd = g.on === false ? 0 : d < Math.max(g.far, 95) * (g.fade ? 1.15 : 1.1) ? 1 : 0; g.fade = first ? 1 : fd; // no fading: they are switched only far off, in the haze const vis = g.fade > 0; for (let i = 0; i < g.mats.length; i++) g.mats[i].userData.u.uFade.value = i === 0 || !g.hair && !g.tack ? g.fade : g.fade * (i === 1 ? ss(62, 50, d) : ss(50, 38, d)); g.mesh.visible = vis || first; g.need += dt; if (!g.mesh.visible) continue;
      const lv = g.lv || 0, nl = d > (lv >= 2 ? 52 : 58) ? 2 : d > (g.kind === 'steer' ? (lv >= 1 ? 13 : 16) : lv >= 1 ? 22 : 26) ? 1 : 0; if (nl !== lv && g.sp.geo.length > 1) { g.lv = nl; g.mesh.geometry = g.sp.geo[Math.min(nl, g.sp.geo.length - 1)]; if (g.tack) { g.tack.geometry = g.tackSp.geo[Math.min(nl, g.tackSp.geo.length - 1)]; }  }
      if (g.tack) g.tack.visible = d < 62 || first; if (g.hair) g.hair.visible = d < 62 || first;
      const s = first || seen(g); g.inView = s; if (!s && d > 14) { if (g.need > .4) { g.update(Math.min(.4, g.need), g.v || 0, g.turn || 0); g.need = 0; } continue; } if (d > 40 && !first && (frame + g.seed) % 2) continue; if (g.kind === 'steer' && d > 22 && !first && (frame + g.seed) % 2) continue; g.update(Math.min(.2, g.need), g.v || 0, g.turn || 0); g.need = 0; }
    // sun or shade: what reaches the chest of each animal, from the town's baked light
    if (links.sunAt) for (let i = 0; i < all.length; i++) { const g = all[i]; if (!g.mesh.visible || (g.spot && g.spot.inside)) continue; if (first || (frame + i) % 6 === 0) { const q = Math.min(9, 1 / Math.max(.05, U.y)) * g.sc * .75 * (g.kind === 'dog' ? .3 : 1); g.litT = cl(links.sunAt(g.pos.x - U.x * q, g.pos.z - U.z * q)); if (g.lit === undefined) g.lit = g.litT; } g.lit = damp(g.lit ?? 1, g.litT ?? 1, 2.5, dt); for (const m of g.mats) m.userData.u.uLit.value = g.lit; }
    // ground shadows: at most two pictures are redrawn per frame, moving and near animals first
    const op = L ? cl(L.sunIntensity / 3) : 1; let n = 0; for (const s of herd.shadows) { let d = 1e9, on = false, mv = false; for (const g of s.rigs) { if (g.mesh.visible) { d = Math.min(d, g.d); on = true; if (g.v > .05) mv = true; } } on = on && d < s.fade * 1.3; s.mesh.visible = on || first; s.uni.uOp.value = .62 * op * (1 - ss(s.fade, s.fade * 1.3, d)) * (s.rigs[0].lit ?? 1); if (!s.mesh.visible) continue; s.age = (s.age || 0) + (mv ? 6 : 1) * (d < 14 ? 2 : 1) * (s.rigs.some(g => g.inView) ? 1 : .1); }
    if (first) herd.drawShadows(true); else for (; n < 2; n++) { let b = null; for (const s of herd.shadows) if (s.mesh.visible && s.age > (b ? b.age : 1.5)) b = s; if (!b) break; b.age = 0; herd.drawOne(b); }
    for (const x of extra) if (x.after) x.after(U, op, first); puffs.update(dt, first); first = false; uPrev = u;
  }
  try { herd.warm(); } catch (e) { console.warn('[west-animals] warm-up', e); }
  update(.016, 0, 0, null, 'intro');
  if (K.failed.length) console.warn('[west-animals] missing:', K.failed.join(', '));
  const out = { update, targets, cullables: [], herd, by, all, riders, extra }; if (typeof window !== 'undefined') window.__westAnimals = out; return out;
}

// a few soft puffs of street dust
function makePuffs(K) {
  const N = 24, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const P = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), A = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('aP', P); g.setAttribute('aA', A); g.instanceCount = N;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: K.uDust, uS: K.uSunCol }, vertexShader: 'attribute vec4 aP; attribute vec2 aA; varying vec2 q; varying float a; void main(){ q=position.xy; a=aA.x; vec4 c=viewMatrix*vec4(aP.xyz,1.); a*=smoothstep(1.4,3.,-c.z); c.xy+=position.xy*aP.w; gl_Position=projectionMatrix*c; }', fragmentShader: 'varying vec2 q; varying float a; uniform vec3 uC,uS; void main(){ float r=dot(q,q); if(r>1.) discard; float s=(1.-r); gl_FragColor=vec4(uC*(vec3(.30,.33,.38)+uS*.17),s*s*a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' })); m.frustumCulled = false; m.name = 'hoof-dust'; m.renderOrder = 3; K.group.add(m);
  const life = new Float32Array(N), str = new Float32Array(N); let k = 0; return { mesh: m, add(x, y, z, a) { k = (k + 1) % N; P.setXYZW(k, x, y, z, .06); life[k] = 1; str[k] = a; }, update(dt, first) { let on = first; for (let i = 0; i < N; i++) { if (life[i] <= 0) { A.setX(i, 0); P.setW(i, 0); continue; } on = true; life[i] -= dt / 1.7; const q = 1 - life[i]; P.setW(i, .07 + .34 * Math.sqrt(Math.max(0, q))); P.setY(i, P.getY(i) + dt * .10 * life[i]); A.setX(i, Math.max(0, life[i]) * ss(0, .12, q) * .20 * str[i]); } m.visible = on; if (on) { P.needsUpdate = A.needsUpdate = true; } } };
}

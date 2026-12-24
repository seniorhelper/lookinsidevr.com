// The people of "Inside the Old West": buildPeople(ctx, env) -> { update, targets, cullables }
// Bodies: photographed and scanned people (see assets/west/people/ASSET-CREDITS.md), dressed for the 1880s; movement: motion capture plus hand poses made for each place.
import * as THREE from 'three';
import { personMaterial, shadowMesh } from './skin.js';

const DIR = new URL('../../../../assets/west/people/', import.meta.url).href, VER = new URL(import.meta.url).search, NB = 80;
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// who talks with whom (they take turns), who can tip a hat, tints that make a second person out of the same clothes
const TALK = [['shopkeeper', 'customer1', 'customer2'], ['chat1', 'chat2'], ['teacher', 'child1', 'child2'], ['cowboy1', 'cowboy2'], ['table1a', 'table1b'], ['barkeep', 'barguest'], ['camper1', 'camper2', 'cook']];
const TIP = { cowboy1: 1, chat2: 1, child2: 1, benchman: 1, stablehand: 0 };
const TINT = { customer1: [.80, .92, 1.12], sweeper: [.92, .9, .84], barguest: [.85, .95, 1.1], stableboy: [.82, .86, .92], table2a: [1.15, .95, .85], camper1: [1.06, 1, .9], camper2: [.86, .86, .9], engineer: [.78, .84, 1.0], child1: [.8, .95, 1.1], smithhelp: [.9, .86, .82], walk_yard: [.88, .95, .82], walk_platform: [.85, .92, 1.1], walk_northEast: [.72, .92, .86], rider2: [1, .95, .85] };
const HAT = { M2: [.176, .050], M3: [.205, .050], M4: [.255, .032], M5: [.150, .056], M6: [.200, .050], M7: [.185, .048], M9: [.150, .056], M10: [.165, .054], M11: [.195, .050], M12: [.195, .050], W4: [.175, .056], W5: [.150, .150] };

export async function buildPeople(ctx, env) {
  const U = env.uniforms, scene = ctx.scene, cam = ctx.camera, man = await (await fetch(DIR + 'people.json' + VER)).json(), clipBuf = await (await fetch(DIR + 'clips.bin' + VER)).arrayBuffer();
  const ids = Object.keys(man.spots).filter(k => k[0] !== '_' && man.chars[man.spots[k].char]), used = [...new Set(ids.map(k => man.spots[k].char))], N = ids.length, FPS = man.fps;
  const parent = man.rig.parent, NAME = man.rig.names, ix = Object.fromEntries(NAME.map((n, i) => [n, i]));
  // the line the rider travels: nobody may stand on it when he comes
  let route = null; try { route = (await import('../path.js' + VER)).routeDense; } catch (e) { /* stage without a route */ }
  // ---- shared: bones of everybody in one float texture, the weave of cloth
  const boneData = new Float32Array(NB * 3 * 4 * N), bones = new THREE.DataTexture(boneData, NB * 3, N, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
  const tl = new THREE.TextureLoader(), aniso = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy()), tex = (f, srgb) => new Promise((ok, no) => tl.load(DIR + f + VER, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; ok(t); }, undefined, no));
  const weave = await tex('weave.webp', false); weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  const need = n => U[n] || (U[n] = { value: 0 }), air = env.mist && env.mist.uniforms ? Object.fromEntries(['uAir', 'uGust', 'uAirCol', 'uAirSun', 'uSunW'].map(k => [k, U[k]])) : {};
  if (!U.uSunW) { U.uSunW = { value: new THREE.Vector3(...env.LIGHT.sunDir).normalize() }; U.uW = { value: new THREE.Vector3(1, 0, 0) }; const c = env.LIGHT.sunColor, I = env.LIGHT.sunIntensity; U.uSunI = { value: new THREE.Color(c[0] * I, c[1] * I, c[2] * I) }; U.uSky = { value: new THREE.Color(...env.LIGHT.sky) }; U.uGnd = { value: new THREE.Color(...env.LIGHT.ground) }; } need('uTime');
  const kit = { U, bones, weave, air, mist: env.mist ? env.mist.pars : null };
  // ---- light: outside = the sun and sky of the town, inside = the fixed light of the room
  const C3 = (a, k = 1) => new THREE.Color(a[0] * k, a[1] * k, a[2] * k), rooms = {}, one = { value: new THREE.Vector3(1, 0, 0) };
  const outside = { L: U.uSunW, Lc: U.uSunI, Sk: U.uSky, Gr: U.uGnd, W: U.uW, amb: 1.0 }, camp = { ...outside, fire: new THREE.Vector3(-81.5, .45, -6.9), fireC: new THREE.Color(1.5, .52, .14) };
  const room = k => { if (rooms[k]) return rooms[k]; const r = env.INDOOR && env.INDOOR[k]; if (!r) return outside; return rooms[k] = { inside: 1, L: { value: new THREE.Vector3(...r.key).normalize() }, Lc: { value: C3(r.keyColor, r.keyIntensity * 1.9) }, Sk: { value: C3(r.ambient, 3.1) }, Gr: { value: C3(r.ground, 2.6) }, W: one, amb: 1, fire: r.fire ? new THREE.Vector3(...r.fire) : null, fireC: r.fire ? new THREE.Color(2.2, .75, .2) : null }; };
  const office = { inside: 1, L: { value: new THREE.Vector3(-.35, .45, -.82).normalize() }, Lc: { value: C3([1, .93, .82], 2.3) }, Sk: { value: C3([.62, .56, .46], 2.2) }, Gr: { value: C3([.40, .30, .20], 2.0) }, W: one, amb: 1 };
  // ---- load the characters
  const chars = {}, load = async k => { const [buf, c, n] = await Promise.all([fetch(DIR + k + '.bin' + VER).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); }), tex(k + '_c.webp', true), tex(k + '_n.webp', false)]), m = man.chars[k];
    const lods = m.lods.map(l => { const at = (T, o, s, norm) => new THREE.BufferAttribute(new T(buf, o, l.n * s), s, norm); const p = at(Int16Array, l.o_p, 4, true); return { p, o: at(Int8Array, l.o_o, 4, true), u: at(Uint16Array, l.o_u, 2, true), b: at(Uint8Array, l.o_b, 4, false), w: at(Uint8Array, l.o_w, 4, true), a: at(Uint8Array, l.o_a, 4, true), i: new Uint16Array(buf, l.o_i, l.ni), parts: l.parts }; }); chars[k] = { m, c, n, lods }; };
  { const q = used.slice(); let fail = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const k = q.shift(); try { await load(k); } catch (e) { fail++; console.warn('[west-people] character missing', k, e && e.message); } if (ctx.tick) await ctx.tick(); } })); }
  // ---- clips
  const clip = c => c._ || (c._ = { n: c.n, dyn: c.dyn, q0: new Int16Array(clipBuf, c.o0, NB * 4), q: new Int16Array(clipBuf, c.o1, c.n * c.dyn.length * 4), T: new Float32Array(clipBuf, c.oT, c.n * 3) });
  const rig = k => { const r = man.rig[k]; return r._ || (r._ = { q: new Float32Array(r.q), t: new Float32Array(r.t), ib: new Float32Array(r.ib) }); };
  const LQ = new Float32Array(NB * 4), LB = new Float32Array(NB * 4), RT = new Float32Array(3), RB = new Float32Array(3), W = new Float32Array(NB * 12);
  function sample(c, t, Q, R) { const n = c.n, f = ((t * FPS) % n + n) % n, a = f | 0, b = (a + 1) % n, w = f - a, q0 = c.q0, q = c.q, D = c.dyn, L = D.length; for (let i = 0; i < NB * 4; i++) Q[i] = q0[i];
    let ia = a * L * 4, ib = b * L * 4; for (let d = 0; d < L; d++, ia += 4, ib += 4) { const o = D[d] * 4; let s = q[ia] * q[ib] + q[ia + 1] * q[ib + 1] + q[ia + 2] * q[ib + 2] + q[ia + 3] * q[ib + 3] < 0 ? -w : w; for (let j = 0; j < 4; j++) Q[o + j] = q[ia + j] * (1 - w) + q[ib + j] * s; }
    for (let j = 0; j < 3; j++) R[j] = c.T[a * 3 + j] * (1 - w) + c.T[b * 3 + j] * w; }
  function mixQ(A, B, w, from = 0, to = NB) { for (let i = from * 4; i < to * 4; i += 4) { const s = A[i] * B[i] + A[i + 1] * B[i + 1] + A[i + 2] * B[i + 2] + A[i + 3] * B[i + 3] < 0 ? -w : w; for (let j = 0; j < 4; j++) A[i + j] = A[i + j] * (1 - w) + B[i + j] * s; } }
  // ---- people
  const people = [], by = {}, isM = c => c[0] === 'M', links = env.links || {}, TIPC = man.spots._hattip ? clip(man.spots._hattip.clip) : null, armR = [ix['R Clavicle'], ix['R Finger42'] + 1];
  const J = { neck: ix.Neck, head: ix.Head, eyeL: ix.LEye, eyeR: ix.REye, tL: ix.LEyeBlinkTop, tR: ix.REyeBlinkTop, bL: ix.LEyeBlinkBottom, bR: ix.REyeBlinkBottom, jaw: ix.MJaw, cL: ix.LMouthCorner, cR: ix.RMouthCorner, br: ix.MMiddleEyebrow, brL: ix.LInnerEyebrow, brR: ix.RInnerEyebrow };
  const sunT = man.sun || {}, idleClip = { M: man.spots.child2, W: man.spots.teacher };
  ids.forEach((id, row) => {
    let s = man.spots[id]; const ch = chars[s.char]; if (!ch) return; const pl = env.PLACE && env.PLACE[id]; if (pl) s = { ...s, pos: pl.slice(0, 3), yaw: pl[3] }; const spot = env.SPOTS.find(q => q.id === id) || {}, inside = typeof spot.inside === 'string' ? spot.inside : null, lit = inside ? room(inside) : id === 'operator' ? office : id === 'cook' || id === 'camper1' || id === 'camper2' ? camp : outside;
    const mat = personMaterial(kit, ch, lit); mat.uniforms.uRow.value = row; mat.uniforms.uS.value = ch.m.s; if (TINT[id]) mat.uniforms.uTint.value.setRGB(...TINT[id]); const hat = HAT[s.char]; if (hat) mat.uniforms.uHatR.value = hat[0];
    const geos = ch.lods.map(l => { const g = new THREE.BufferGeometry(); g.setAttribute('position', l.p); g.setAttribute('aO', l.o); g.setAttribute('uv', l.u); g.setAttribute('aB', l.b); g.setAttribute('aW', l.w); g.setAttribute('aA', l.a); const want = ['', id]; if (!(s.hide && s.hide.includes('apron'))) want.push('~apron', '~aband'); let n = 0; for (const w of want) if (l.parts[w]) n += l.parts[w][1]; const I = new Uint16Array(n); n = 0; for (const w of want) if (l.parts[w]) { I.set(l.i.subarray(l.parts[w][0], l.parts[w][0] + l.parts[w][1]), n); n += l.parts[w][1]; } g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2.0); return g; });
    const mesh = new THREE.Mesh(geos[0], mat); mesh.name = 'person-' + id; mesh.frustumCulled = true; mesh.renderOrder = 0; const r0 = rng(row * 977 + 13);
    const p = { id, row, s, ch, mat, geos, mesh, lod: 0, clip: clip(s.clip), rig: rig(isM(s.char) ? 'm' : 'w'), t0: s.strike ? 0 : r0() * 20, r: r0, pos: new THREE.Vector3(...(s.pos || [0, 0, 0])), yaw: s.yaw || 0, inside, head: new THREE.Object3D(), hat, on: s.on, wp: new THREE.Vector3(), tick: row,
      ly: 0, lp: 0, vy: 0, vp: 0, ey: 0, ep: 0, ty: 0, tp: 0, sacT: 0, sx: 0, sy: 0, blinkT: 1 + r0() * 4, blink: 0, mode: 'free', modeT: 1 + r0() * 3, talk: 0, jaw: 0, tipT: -1, tipDone: -99, seen: 0, near: 0, k: 1 };
    mesh.position.copy(p.pos); mesh.rotation.y = p.yaw; const sm = pl && !inside && links.sunMask ? [links.sunMask(pl[0], pl[2])] : sunT[id]; if (sm && !inside && id !== 'operator') mat.uniforms.uMask.value.set(...sm[0]); p.sun = sm;
    if (s.on) { const seat = s.on === 'wagon' ? links.seats && links.seats.wagon : links.saddles && links.saddles[s.on]; if (!seat) return; mesh.position.set(0, 0, 0); mesh.rotation.y = 0; seat.add(mesh); p.seat = seat; } else scene.add(mesh);
    if (s.walk) { const pts = env.WALKS && env.WALKS[id.slice(5)]; if (!pts) { scene.remove(mesh); return; } p.path = pts.map(q => new THREE.Vector3(...q)); p.seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const d = p.path[i].distanceTo(p.path[i - 1]); p.seg.push([L, d]); L += d; } p.L = L; p.d = r0() * L; p.dir = r0() < .5 ? -1 : 1; p.v = 0; p.vmax = s.speed; p.ph = 0; p.idle = clip(idleClip[isM(s.char) ? 'M' : 'W'].clip); p.pause = 0;
      if (route) for (let d = 0; d <= L; d += .1) { let i = 0; while (i < p.seg.length - 1 && d > p.seg[i][0] + p.seg[i][1]) i++; const k = (d - p.seg[i][0]) / p.seg[i][1], a = p.path[i], b = p.path[i + 1], x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; if (route.some(q => (q[0] - x) ** 2 + (q[2] - z) ** 2 < 3.4)) { if (!p.block) p.block = [d, d, 0, 0]; p.block[1] = d; p.block[2] = x; p.block[3] = z; } } }
    mesh.add(p.head); people.push(p); by[id] = p;
  });
  const groups = TALK.map(g => ({ m: g.map(k => by[k]).filter(Boolean), i: 0, t: 2 })).filter(g => g.m.length > 1);
  const sh = shadowMesh(kit, people.length); scene.add(sh.mesh); const floor = env.floorH || env.groundH || (() => 0);
  // ---- small maths on flat arrays: rows of 3x4 matrices
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(new THREE.Vector3(), 1.35), eye = new THREE.Vector3(), tmp = new THREE.Vector3(), inv = new THREE.Matrix4(), M3 = new Float32Array(9);
  const rotYX = (y, x) => { const cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x); M3[0] = cy; M3[1] = sy * sx; M3[2] = sy * cx; M3[3] = 0; M3[4] = cx; M3[5] = -sx; M3[6] = -sy; M3[7] = cy * sx; M3[8] = cy * cx; };
  const spinW = i => { const o = i * 12; for (let c = 0; c < 3; c++) { const a = W[o + c], b = W[o + 4 + c], d = W[o + 8 + c]; W[o + c] = M3[0] * a + M3[1] * b + M3[2] * d; W[o + 4 + c] = M3[3] * a + M3[4] * b + M3[5] * d; W[o + 8 + c] = M3[6] * a + M3[7] * b + M3[8] * d; } };
  const F = new Float32Array(9); // rows: right, up, forward of the head in model space
  const aboutEye = (i, e, ax, ay, az, an) => { const o = i * 12, q = e * 12, px = W[q + 3], py = W[q + 7], pz = W[q + 11], c = Math.cos(an), s = Math.sin(an), k = 1 - c; const r0 = c + ax * ax * k, r1 = ax * ay * k - az * s, r2 = ax * az * k + ay * s, r3 = ay * ax * k + az * s, r4 = c + ay * ay * k, r5 = ay * az * k - ax * s, r6 = az * ax * k - ay * s, r7 = az * ay * k + ax * s, r8 = c + az * az * k; W[o + 3] -= px; W[o + 7] -= py; W[o + 11] -= pz; for (let j = 0; j < 4; j++) { const a = W[o + j], b = W[o + 4 + j], d = W[o + 8 + j]; W[o + j] = r0 * a + r1 * b + r2 * d; W[o + 4 + j] = r3 * a + r4 * b + r5 * d; W[o + 8 + j] = r6 * a + r7 * b + r8 * d; } W[o + 3] += px; W[o + 7] += py; W[o + 11] += pz; };
  function local(i, Q, t, r, root) { const o = i * 4; let x = Q[o], y = Q[o + 1], z = Q[o + 2], w = Q[o + 3]; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= l; y *= l; z *= l; w *= l;
    const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), d = 2 * (x * y + z * w), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - x * w), g = 2 * (x * z - y * w), h = 2 * (y * z + x * w), k = 1 - 2 * (x * x + y * y), q = i * 12, p = parent[i];
    if (p < 0) { W[q] = a; W[q + 1] = b; W[q + 2] = c; W[q + 3] = root[0]; W[q + 4] = d; W[q + 5] = e; W[q + 6] = f; W[q + 7] = root[1]; W[q + 8] = g; W[q + 9] = h; W[q + 10] = k; W[q + 11] = root[2]; return; }
    const s = p * 12, tx = t[i * 3], ty = t[i * 3 + 1], tz = t[i * 3 + 2]; for (let v = 0; v < 12; v += 4) { const A = W[s + v], B = W[s + v + 1], D = W[s + v + 2]; W[q + v] = A * a + B * d + D * g; W[q + v + 1] = A * b + B * e + D * h; W[q + v + 2] = A * c + B * f + D * k; W[q + v + 3] = A * tx + B * ty + D * tz + W[s + v + 3]; } }
  function pose(p, t, dt) {
    const r = p.rig; sample(p.clip, p.path ? p.ph : t + p.t0, LQ, RT);
    if (p.path && p.k < .999) { sample(p.idle, t + p.t0, LB, RB); mixQ(LQ, LB, 1 - p.k); for (let j = 0; j < 3; j++) RT[j] = RT[j] * p.k + RB[j] * (1 - p.k); }
    let tip = 0; if (p.tipT >= 0 && TIPC) { p.tipT += dt; tip = ss(0, .75, p.tipT) * (1 - ss(1.25, 2.1, p.tipT)); if (p.tipT > 2.2) p.tipT = -1; else { sample(TIPC, p.tipT, LB, RB); mixQ(LQ, LB, tip, armR[0], armR[1]); } }
    const far = p.lod > 0, u = p.mat.uniforms; for (let i = 0; i < NB; i++) { local(i, LQ, r.t, r, RT);
      if (i === J.neck) { rotYX(p.ly * .38, p.lp * .4 + tip * .10); spinW(i); } else if (i === J.head) { rotYX(p.ly * .62, p.lp * .6 + tip * .16); spinW(i); for (let j = 0; j < 3; j++) { F[j] = W[J.head * 12 + j * 4]; } } }
    // head axes from the rest pose
    const h = J.head * 12, ib = r.ib; const hx = [0, 0, 0]; // (kept tiny: only used below)
    const col = (x, y, z, o) => { const a = ib[h] * x + ib[h + 1] * y + ib[h + 2] * z, b = ib[h + 4] * x + ib[h + 5] * y + ib[h + 6] * z, c = ib[h + 8] * x + ib[h + 9] * y + ib[h + 10] * z; F[o] = W[h] * a + W[h + 1] * b + W[h + 2] * c; F[o + 1] = W[h + 4] * a + W[h + 5] * b + W[h + 6] * c; F[o + 2] = W[h + 8] * a + W[h + 9] * b + W[h + 10] * c; }; col(1, 0, 0, 0); col(0, 1, 0, 3); col(0, 0, 1, 6);
    p.hx = W[h + 3]; p.hy = W[h + 7]; p.hz = W[h + 11]; p.hf = [F[6], F[7], F[8]]; p.head.position.set(p.hx + F[6] * .08 + F[3] * .06, p.hy + F[7] * .08 + F[4] * .06, p.hz + F[8] * .08 + F[5] * .06);
    if (!far) {
      const ey = p.ey + p.sx, ep = p.ep + p.sy; for (const e of [J.eyeL, J.eyeR]) { aboutEye(e, e, F[3], F[4], F[5], ey); aboutEye(e, e, F[0], F[1], F[2], ep); }
      const b = p.blink, up = cl(ep * .55 + b * .56 + .10, -.2, .66), lo = cl(ep * .25 - b * .12, -.2, .15); aboutEye(J.tL, J.eyeL, F[0], F[1], F[2], up); aboutEye(J.tR, J.eyeR, F[0], F[1], F[2], up); aboutEye(J.bL, J.eyeL, F[0], F[1], F[2], lo); aboutEye(J.bR, J.eyeR, F[0], F[1], F[2], lo);
      if (p.jaw > .002) { const kids = p.jawKids || (p.jawKids = NAME.map((n, i) => i).filter(i => { let q = i; while (q >= 0) { if (q === J.jaw) return true; q = parent[q]; } return false; })); for (const i of kids) if (i !== J.jaw) aboutEye(i, J.jaw, F[0], F[1], F[2], p.jaw); aboutEye(J.jaw, J.jaw, F[0], F[1], F[2], p.jaw); for (const i of [J.cL, J.cR]) { const o = i * 12; W[o + 7] -= p.jaw * .022; } }
      if (p.brow) for (const i of [J.br, J.brL, J.brR]) W[i * 12 + 7] += p.brow * .003;
    }
    // skin matrices
    let o = p.row * NB * 12; for (let i = 0; i < NB; i++) { const q = i * 12; for (let v = 0; v < 12; v += 4) { const a = W[q + v], b = W[q + v + 1], c = W[q + v + 2]; boneData[o++] = a * ib[q] + b * ib[q + 4] + c * ib[q + 8]; boneData[o++] = a * ib[q + 1] + b * ib[q + 5] + c * ib[q + 9]; boneData[o++] = a * ib[q + 2] + b * ib[q + 6] + c * ib[q + 10]; boneData[o++] = a * ib[q + 3] + b * ib[q + 7] + c * ib[q + 11] + W[q + v + 3]; } }
    if (p.hat) { const e = p.mesh.matrixWorld.elements, y = .099 + p.hat[1], hz = p.hat[1] > .1 ? .05 : .0; tmp.set(p.hx + F[3] * y + F[6] * hz, p.hy + F[4] * y + F[7] * hz, p.hz + F[5] * y + F[8] * hz).applyMatrix4(p.mesh.matrixWorld); u.uHatC.value.copy(tmp); u.uHatN.value.set(e[0] * F[3] + e[4] * F[4] + e[8] * F[5], e[1] * F[3] + e[5] * F[4] + e[9] * F[5], e[2] * F[3] + e[6] * F[4] + e[10] * F[5]).normalize(); }
  }
  // ---- attention: partner, rider, or nothing special; the eyes go first, the head follows
  function mind(p, t, dt, d) {
    p.modeT -= dt; const near = d < 6.2 && !p.s.strike; if (near && !p.near) { p.near = 1; p.seen = t; if (p.mode !== 'rider') { p.modeT = Math.min(p.modeT, .5 + p.r() * .9); p.next = 'rider'; } } else if (d > 7.5) p.near = 0;
    if (p.modeT <= 0) { if (p.next === 'rider' || (near && p.mode !== 'rider' && p.r() < .55)) { p.mode = 'rider'; p.modeT = 2.6 + p.r() * 2.6; if (TIP[p.id] && TIPC && t - p.tipDone > 45) { p.tipDone = t; p.tipT = -.0001; p.tipWait = .7; } } else if (p.partner && p.r() < .82) { p.mode = 'partner'; p.modeT = 3 + p.r() * 5; } else { p.mode = 'free'; p.modeT = 1.5 + p.r() * 3; } p.next = null; }
    let on = 0, x = 0, y = 0, z = 0; if (p.mode === 'rider') { on = 1; tmp.copy(eye); } else if (p.mode === 'partner' && p.partner) { on = 1; tmp.copy(p.partner.wp); }
    let ty = 0, tp = 0; if (on) { inv.copy(p.mesh.matrixWorld).invert(); tmp.applyMatrix4(inv); x = tmp.x - (p.hx || 0); y = tmp.y - (p.hy || 1.6) - .08; z = tmp.z - (p.hz || 0); const L = Math.hypot(x, z), by = p.baseY || 0, bp = p.baseP || 0; let wy = Math.atan2(x, z) - by; wy = Math.atan2(Math.sin(wy), Math.cos(wy)); const wp = -Math.atan2(y, L) - bp; if (Math.abs(wy) < 1.75) { ty = cl(wy, -1.05, 1.05); tp = cl(wp, -.45, .5); p.wy = wy; p.wp_ = wp; } else on = 0; }
    p.gaze = on; const lim = p.s.strike || p.id === 'pianist' || p.id === 'operator' ? .45 : 1; ty *= lim; tp *= lim; // busy hands: a short look only
    const w = 3.4, acc = (a, v, b) => (b - a) * w * w - 2 * w * v; p.vy += acc(p.ly, p.vy, ty) * dt; p.ly += p.vy * dt; p.vp += acc(p.lp, p.vp, tp) * dt; p.lp += p.vp * dt;
    const wantEy = on ? cl(p.wy - p.ly, -.48, .48) : 0, wantEp = on ? cl(p.wp_ - p.lp, -.30, .34) : .03, k = 1 - Math.exp(-dt * 26); p.ey += (wantEy - p.ey) * k; p.ep += (wantEp - p.ep) * k;
    p.sacT -= dt; if (p.sacT <= 0) { p.sacT = .5 + p.r() * 2.2; const a = on ? .022 : .10; p.tx = (p.r() - .5) * 2 * a; p.tz = (p.r() - .5) * a; if (!on && p.r() < .3) p.blinkT = Math.min(p.blinkT, .05); } p.sx += ((p.tx || 0) - p.sx) * k; p.sy += ((p.tz || 0) - p.sy) * k;
    p.blinkT -= dt; if (p.blinkT <= 0) { p.blinkT = 1.8 + p.r() * 4.2; p.bl = 0; } if (p.bl !== undefined && p.bl >= 0) { p.bl += dt; p.blink = p.bl < .07 ? p.bl / .07 : cl(1 - (p.bl - .09) / .13); if (p.bl > .24) { p.bl = -1; p.blink = 0; } }
    const say = p.talk > 0 ? ss(0, .3, p.talk) : 0, syl = Math.max(0, .5 + .55 * Math.sin(t * 24.3 + p.row) + .45 * Math.sin(t * 14.9 + p.row * 2.1)) * (Math.sin(t * 2.3 + p.row) > -.72 ? 1 : 0); p.jaw += (say * syl * .105 - p.jaw) * (1 - Math.exp(-dt * 22)); p.brow = say * Math.max(0, Math.sin(t * 1.1 + p.row));
    if (p.tipWait > 0) { p.tipWait -= dt; p.tipT = p.tipWait <= 0 ? 0 : -1; }
  }
  for (const g of groups) g.m.forEach((p, i) => { p.partner = g.m[(i + 1) % g.m.length]; });
  function walk(p, dt, t) { // stroll, turn at the ends, wait for the rider
    const px = p.pos.x - eye.x, pz = p.pos.z - eye.z, d = Math.hypot(px, pz); let want = p.vmax; if (d < 3.4) want *= cl((d - 2.3) / 1.1); let left = p.dir > 0 ? p.L - p.d : p.d; const B = p.block; if (B && Math.hypot(B[2] - eye.x, B[3] - eye.z) < 24) { if (p.d <= B[0] && p.dir > 0) left = B[0] - p.d; else if (p.d >= B[1] && p.dir < 0) left = p.d - B[1]; else if (p.d > B[0] && p.d < B[1]) want = p.vmax * 1.3; } if (p.pause > 0) { p.pause -= dt; want = 0; if (p.pause <= 0) p.dir *= -1; } else if (left < .05) { p.pause = 2.5 + p.r() * 4; want = 0; } else want *= cl(left / .7 + .12);
    p.v += (want - p.v) * Math.min(1, dt * 3); p.d = cl(p.d + p.v * p.dir * dt, 0, p.L); let i = 0; while (i < p.seg.length - 1 && p.d > p.seg[i][0] + p.seg[i][1]) i++; const a = p.path[i], b = p.path[i + 1], k = p.seg[i][1] ? (p.d - p.seg[i][0]) / p.seg[i][1] : 0; const y0 = p.pos.y; p.pos.lerpVectors(a, b, k); p.pos.y = floor(p.pos.x, p.pos.z); p.pos.y = y0 + cl(p.pos.y - y0, -dt * 1.2, dt * 1.2);
    const yw = Math.atan2((b.x - a.x) * p.dir, (b.z - a.z) * p.dir); let dy = yw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const st = cl(dy, -dt * 1.5, dt * 1.5); p.yaw += st; const turning = Math.abs(dy) > .15 ? .35 : 0, sp = Math.max(p.v, turning); p.ph += dt * sp / p.vmax; p.k += (ss(.05, .35, sp / p.vmax) - p.k) * Math.min(1, dt * 5); if (Math.abs(dy) > .5) p.d -= p.v * p.dir * dt; p.mesh.position.copy(p.pos); p.mesh.rotation.y = p.yaw;
    if (p.sun && p.sun.length > 1) { const f = p.d / p.L * (p.sun.length - 1), i0 = Math.min(f | 0, p.sun.length - 2), w = f - i0, A = p.sun[i0], B = p.sun[i0 + 1], m = p.mat.uniforms.uMask.value; m.set(A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w, A[2] + (B[2] - A[2]) * w); }
  }
  let strikeN = -1, frame = 0; const seesRoom = (p, e) => { const b = p.inside && env.INDOOR && env.INDOOR[p.inside] && env.INDOOR[p.inside].box; if (!b) return true; const dx = Math.max(b[0] - e.x, 0, e.x - b[1]), dz = Math.max(b[2] - e.z, 0, e.z - b[3]); return Math.hypot(dx, dz) < (p.inside === 'store' || p.inside === 'saloon' ? 34 : 60); };
  const smith = by.smith; let cnt = { shown: 0, tris: 0 };
  function update(dt, t) {
    dt = Math.min(dt, .1); frame++; cam.updateMatrixWorld(); cam.getWorldPosition(eye); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm); const xr = ctx.renderer.xr && ctx.renderer.xr.isPresenting; cnt.shown = 0; cnt.tris = 0; let dirty = false;
    for (const g of groups) { g.t -= dt; if (g.t <= 0) { g.i = (g.i + 1 + (g.m.length > 2 && g.m[0].r() < .4 ? 1 : 0)) % g.m.length; g.t = 2.2 + g.m[0].r() * 4; g.m.forEach((p, i) => { p.talk = i === g.i ? .01 : 0; if (i !== g.i) p.partner = g.m[g.i]; else p.partner = g.m[(i + 1) % g.m.length]; }); } const s = g.m[g.i]; if (s) s.talk = g.t > .5 ? s.talk + dt : 0; }
    if (smith) { const n = Math.floor((t + smith.t0) / smith.s.strike); if (n !== strikeN) { strikeN = n; const w = smith.wp; if (Math.hypot(w.x - eye.x, w.z - eye.z) < 30 && links.strike) links.strike(); } }
    people.forEach((p, i) => {
      if (p.path) walk(p, dt, t); p.mesh.updateWorldMatrix(true, false); const e = p.mesh.matrixWorld.elements; p.wp.set(e[12], e[13] + (p.on ? .72 : p.hy || 1.6), e[14]); if (p.hx !== undefined) p.wp.set(p.hx, p.hy + .08, p.hz).applyMatrix4(p.mesh.matrixWorld); const d = p.wp.distanceTo(eye); sph.center.set(e[12], e[13] + (p.on ? .1 : .9), e[14]); sph.radius = 2.6;
      p.mesh.visible = d < 95 && seesRoom(p, eye); let vis = p.mesh.visible && frustum.intersectsSphere(sph); // the renderer leaves out what is beside the view; bodies outside it only rest
      const L = p.lod, l = d > (L === 2 ? 46 : 50) ? 2 : d > (L >= 1 ? 22 : 25) ? 1 : 0; if (l !== L) { p.lod = l; p.mesh.geometry = p.geos[l]; }
      const ip = i * 4; if (p.seat || !vis && d > 60) { sh.pos.array[ip + 3] = 0; } else { sh.pos.array[ip] = e[12]; sh.pos.array[ip + 1] = (p.path || p.inside ? p.pos.y : floor(e[12], e[14])) + .012; sh.pos.array[ip + 2] = e[14]; sh.pos.array[ip + 3] = (p.hy || 1.6) + .22; const m = p.mat.uniforms.uMask.value; sh.msk.array[ip] = p.inside ? 0 : m.x; sh.msk.array[ip + 1] = p.inside ? 0 : m.y; sh.msk.array[ip + 2] = p.inside ? 0 : m.z; if ((frame + i) % 31 === 0 || !p.len) p.len = reach(p); sh.msk.array[ip + 3] = p.len; }
      if (!vis) return; cnt.shown++; cnt.tris += p.geos[l].index.count / 3; const every = d < 18 ? 1 : d < 45 ? 2 : 3; p.acc = (p.acc || 0) + dt; if (p.first && (frame + p.row) % every) return; p.first = 1; const s = p.acc; p.acc = 0; if (d < 26) mind(p, t, Math.min(s, .05), d); else { p.ly *= .9; p.lp *= .9; p.jaw = 0; }
      // direction of the head in the clip itself, so that looking is relative to it
      pose(p, t, s); const f = p.hf; if (f) { const y = Math.atan2(f[0], f[2]) - p.ly, q = -Math.asin(cl(f[1], -1, 1)) - p.lp; p.baseY = p.baseY === undefined ? y : p.baseY + (y - p.baseY) * .3; p.baseP = p.baseP === undefined ? q : p.baseP + (q - p.baseP) * .3; } dirty = true;
    });
    if (dirty) bones.needsUpdate = true; sh.pos.needsUpdate = sh.msk.needsUpdate = true;
  }
  function reach(p) { const L = U.uSunW.value, h = Math.hypot(L.x, L.z) || 1, dx = -L.x / h, dz = -L.z / h, y = p.pos.y; for (let s = .5; s < 8; s += .5) if (Math.abs(floor(p.pos.x + dx * s, p.pos.z + dz * s) - floor(p.pos.x, p.pos.z)) > .12) return Math.max(.25, s - .5); return 8; }
  // first pose of everybody, so that nobody is ever seen in the modelling pose
  cam.getWorldPosition(eye); for (const p of people) { p.mesh.updateWorldMatrix(true, false); pose(p, 0, 0); } bones.needsUpdate = true;
  // every level of detail goes to the graphics chip now, in one pixel behind the loading picture, not during the ride
  try { const R = ctx.renderer, ws = new THREE.Scene(), wc = new THREE.PerspectiveCamera(), size = R.getSize(new THREE.Vector2()), ac = R.autoClear; for (const p of people) for (const g of p.geos) { const m = new THREE.Mesh(g, p.mat); m.frustumCulled = false; m.position.z = -60; ws.add(m); } R.setScissorTest(true); R.setScissor(0, 0, 1, 1); R.setViewport(0, 0, 1, 1); R.autoClear = false; R.render(ws, wc); R.autoClear = ac; R.setScissorTest(false); R.setScissor(0, 0, size.x, size.y); R.setViewport(0, 0, size.x, size.y); } catch (e) { console.warn('[west-people] warm-up skipped', e); }
  const targets = people.filter(p => ['shopkeeper', 'smith', 'operator', 'teacher', 'cowboy1', 'cowboy2', 'cook', 'pianist', 'stablehand'].includes(p.id)).map(p => ({ id: p.id, obj: p.head, radius: .45 }));
  return { update, targets, cullables: [], people, by, info: cnt, shadows: sh.mesh };
}

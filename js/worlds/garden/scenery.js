// The garden's scenery: soil with crumbs and grit, a forest of real-proportioned grass blades, plants made from photo-scanned
// leaves, flower heads, a dewy orb web, dew drops, drifting pollen and the out-of-focus garden behind it all.
import * as THREE from 'three';
import { groundH, routeAt, routeDense } from './path.js';
import { ANCHORS, STEM, BIGLEAF, WEB, DAISY, BFLOWER, LIGHT, ANT_TRAIL } from './anchors.js';
import { KEEPOUT } from './bugs/paths.js';
import { gardenUniforms, gardenMat, groundMat } from './mats.js';

const A = new URL('../../../assets/garden/', import.meta.url).href, TAU = Math.PI * 2;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

async function loadTex(name, { srgb = false, repeat = true, aniso = 4 } = {}) {
  const r = await fetch(A + name); if (!r.ok) throw new Error('missing ' + name);
  const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
const json = async n => (await fetch(A + n)).json();

const kept = (x, z, m = 0) => KEEPOUT.some(k => (k.x - x) ** 2 + (k.z - z) ** 2 < (k.r + m) ** 2);
// how far a point is from the sight line of any stop (so nothing stands between the rider and the animal)
function nearSight(x, y, z, r) {
  for (const k in ANCHORS) { const a = ANCHORS[k], ex = a.eye[0], ey = a.eye[1], ez = a.eye[2], dx = a.pos[0] - ex, dy = a.pos[1] - ey, dz = a.pos[2] - ez, L2 = dx * dx + dy * dy + dz * dz;
    const t = cl(((x - ex) * dx + (y - ey) * dy + (z - ez) * dz) / L2, 0, 1.02), w = r * (0.35 + 0.65 * t); if ((ex + dx * t - x) ** 2 + (ey + dy * t - y) ** 2 + (ez + dz * t - z) ** 2 < w * w) return true; }
  return false;
}

/* ---------- a growing list of triangles, merged into one draw per area ---------- */
class Bag {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.s = []; this.i = []; this.t = []; }
  get count() { return this.p.length / 3; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1)); g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 1; return g; }
}
const T_ = V(0, 0, 0), N_ = V(0, 0, 0), S_ = V(0, 0, 0), P_ = V(0, 0, 0), Q_ = V(0, 0, 0);
// a leaf: a grid that follows a bending midrib. base point, heading (yaw), start pitch above the horizontal, length, total bend (radians, + = down),
// cup (edges up), roll, wave (edge ripples). The outline and veins are the photo's own.
export function leaf(bag, R, o) {
  const [u0, v0, u1, v1, asp] = o.rect, L = o.len, W = L * asp * (o.wide || 1), nu = o.nu || 4, nv = o.nv || 10, b0 = bag.count, col = o.col || [1, 1, 1], sw = o.sway ?? 0.5, ph = R() * 6;
  let x = o.p[0], y = o.p[1], z = o.p[2]; const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), ro = o.roll || 0;
  for (let j = 0; j <= nv; j++) { const t = j / nv, pit = o.pitch - o.bend * (o.late ? t * t : t); if (j) { const st = L / nv; x += Math.cos(pit) * sy * st; z += Math.cos(pit) * cy * st; y += Math.sin(pit) * st; }
    T_.set(Math.cos(pit) * sy, Math.sin(pit), Math.cos(pit) * cy); S_.set(cy, 0, -sy); N_.crossVectors(T_, S_).negate(); if (N_.y < 0 && Math.abs(pit) < 1.5) N_.negate();
    if (ro) { Q_.copy(S_).multiplyScalar(Math.cos(ro)).addScaledVector(N_, Math.sin(ro)); N_.multiplyScalar(Math.cos(ro)).addScaledVector(S_, -Math.sin(ro)); S_.copy(Q_); }
    for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, cup = (o.cup || 0) * u * u * W * 0.5 + (o.wave || 0) * Math.abs(u) * Math.sin(t * 9 + ph + u * 1.3) * W * 0.12, slope = (o.cup || 0) * u * 2;
      P_.set(x, y, z).addScaledVector(S_, u * W * 0.5).addScaledVector(N_, cup); let yy = P_.y; if (o.lay) yy = Math.max(yy, groundH(P_.x, P_.z) + 0.05 + 0.04 * Math.abs(u));
      bag.p.push(P_.x, yy, P_.z); Q_.copy(N_).addScaledVector(S_, -slope).normalize(); bag.n.push(Q_.x, Q_.y, Q_.z); bag.uv.push(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * t); bag.c.push(...col); bag.s.push(sw * t); bag.t.push(S_.x, S_.y, S_.z); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b0 + j * (nu + 1) + i, b = a + nu + 1; bag.i.push(a, a + 1, b, b, a + 1, b + 1); }
  return [x, y, z];
}
// a stem: a tube through points, radius r0 -> r1; uses the grass texture's long fibres
export function stem(bag, pts, r0, r1, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), ns = o.seg || Math.max(6, Math.round(curve.getLength() / 1.6)), nr = o.radial || 8, b0 = bag.count, col = o.col || [1, 1, 1], len = curve.getLength(); let U0 = V(1, 0, 0);
  for (let j = 0; j <= ns; j++) { const t = j / ns, p = curve.getPoint(t), T = curve.getTangent(t); N_.copy(U0).addScaledVector(T, -U0.dot(T)).normalize(); U0.copy(N_); S_.crossVectors(T, N_); const r = r0 + (r1 - r0) * t + (o.flare || 0) * Math.pow(1 - t, 8);
    for (let i = 0; i <= nr; i++) { const a = i / nr * TAU, ca = Math.cos(a), sa = Math.sin(a), rb = r * (1 + (o.ridge ?? 0.05) * Math.cos(a * (o.ridges || 5))); bag.p.push(p.x + (N_.x * ca + S_.x * sa) * rb, p.y + (N_.y * ca + S_.y * sa) * rb, p.z + (N_.z * ca + S_.z * sa) * rb); bag.n.push(N_.x * ca + S_.x * sa, N_.y * ca + S_.y * sa, N_.z * ca + S_.z * sa); bag.uv.push(i / nr * (o.rep || 1), 0.18 + 0.56 * Math.abs(((t * len / 26) % 2) - 1)); bag.t.push(-N_.x * sa + S_.x * ca, -N_.y * sa + S_.y * ca, -N_.z * sa + S_.z * ca); bag.c.push(...col); bag.s.push((o.sway ?? 0.6) * t * (o.swayPow ? t : 1)); } }
  for (let j = 0; j < ns; j++) for (let i = 0; i < nr; i++) { const a = b0 + j * (nr + 1) + i, b = a + nr + 1; bag.i.push(a, b, a + 1, b, b + 1, a + 1); }
}

export async function buildScenery(ctx, { uTime, prog, tick }) {
  const { scene } = ctx, R = rng(77), group = new THREE.Group(); scene.add(group);
  const [soilC, soilN, mulchC, mulchN, mossC, leafC, leafN, bladeC, bladeN, veins, back, rects, fl, fb] = await Promise.all([
    loadTex('soil_c.jpg', { srgb: true }), loadTex('soil_n.jpg'), loadTex('mulch_c.jpg', { srgb: true }), loadTex('mulch_n.jpg'), loadTex('moss_c.jpg', { srgb: true }), loadTex('leaves_c.webp', { srgb: true, repeat: false }), loadTex('leaves_n.jpg', { repeat: false }),
    loadTex('blade_c.jpg', { srgb: true }), loadTex('blade_n.jpg'), loadTex('veins.jpg'), loadTex('backdrop.jpg', { srgb: true, repeat: false, aniso: 1 }), json('leaves.json'), json('flowers.json'), fetch(A + 'flowers.bin').then(r => r.arrayBuffer())]);
  prog(0.3); await tick();

  /* ---------- sky, reflections, light ---------- */
  back.mapping = THREE.EquirectangularReflectionMapping; scene.background = back; const env = ctx.pmrem.fromEquirectangular(back).texture; scene.environment = env;
  scene.fog = new THREE.FogExp2(new THREE.Color(0x66703f), 0.0070);
  const sunDir = V(...LIGHT.sunDir).normalize(), sun = new THREE.DirectionalLight(new THREE.Color(...LIGHT.sunColor), LIGHT.sunIntensity); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color(...LIGHT.sky), new THREE.Color(...LIGHT.ground), LIGHT.hemi); scene.add(hemi);

  /* ---------- shade map: every blade and leaf is drawn as its shadow, seen from above ---------- */
  const SH = 1024, SZ = 190, CX = 24, CZ = 22, cv = document.createElement('canvas'); cv.width = cv.height = SH; const g2 = cv.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, SH, SH); g2.lineCap = 'round';
  const sx = x => (x - CX) / SZ * SH + SH / 2, sl = -sunDir.x / sunDir.y, slz = -sunDir.z / sunDir.y;
  const shadeLine = (x0, y0, z0, x1, y1, z1, w, a) => { g2.strokeStyle = `rgba(0,0,0,${a})`; g2.lineWidth = Math.max(1, w / SZ * SH); g2.beginPath(); g2.moveTo(sx(x0 + sl * y0), sx(z0 + slz * y0 - CZ + CX)); g2.lineTo(sx(x1 + sl * y1), sx(z1 + slz * y1 - CZ + CX)); g2.stroke(); };
  const shadeTex = new THREE.CanvasTexture(cv); shadeTex.flipY = false; shadeTex.anisotropy = 4;
  const U = gardenUniforms(uTime, LIGHT, shadeTex, SZ, CX, CZ); U.uVeins.value = veins;

  /* ---------- ground ---------- */
  const LIT = [69, 14], litter = (x, z) => ss(20, 7, Math.hypot(x - LIT[0], z - LIT[1])), mossy = (x, z) => ss(0.15, 0.7, Math.sin(x * 0.11 + 1.2) * Math.sin(z * 0.093 + 0.4) + 0.3 * Math.sin(x * 0.33 + z * 0.21));
  { const mk = (size, seg, y0, cx, cz) => { const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(cx, 0, cz), p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, groundH(x, z) * (y0 ? 0.4 : 1) + y0); const d = Math.sqrt((x - 20) ** 2 + (z - 10) ** 2); c[i * 3] = cl(litter(x, z) * 0.9 + 0.22 * (Math.sin(x * 0.07) * Math.cos(z * 0.06))); c[i * 3 + 1] = Math.max(mossy(x, z) * 0.75 * ss(3, 9, routeAt(x, z, y0 ? 99 : 0).d), ss(75, 130, d) * 0.9); c[i * 3 + 2] = 1; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
    const mat = groundMat(U, { soilC, soilN, mulchC, mulchN, mossC }); const near = new THREE.Mesh(mk(150, 110, 0, 24, 22), mat), far = new THREE.Mesh(mk(640, 40, -0.9, 24, 22), mat); near.renderOrder = 1; far.renderOrder = 2; group.add(near, far); }
  prog(0.38); await tick();

  /* ---------- crumbs of soil and grit ---------- */
  { const n3 = (x, y, z) => { const h = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }, f = Math.floor, ix = f(x), iy = f(y), iz = f(z), s = t => t * t * (3 - 2 * t), u = s(x - ix), v = s(y - iy), w = s(z - iz), m = (a, b, t) => a + (b - a) * t; return m(m(m(h(ix, iy, iz), h(ix + 1, iy, iz), u), m(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), u), v), m(m(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), u), m(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), u), v), w) - 0.5; };
    // a lump of earth: a ball with chipped flat sides, clumps and pits; crevices darker
    const lump = (det, k) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, seed = k * 7.7 + 3, c = new Float32Array(p.count * 3), sq = [[1, 0.72, 0.86], [1.12, 0.8, 0.78], [0.92, 0.86, 1.08]][k], cuts = []; for (let i = 0; i < 7; i++) { const a = i * 2.4 + k, y = 1 - (i + 0.5) / 3.5, r = Math.sqrt(1 - y * y); cuts.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.62 + 0.2 * ((i * 0.37 + k * 0.21) % 1)]); }
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let r = 1; for (const q of cuts) { const d = x * q[0] + y * q[1] + z * q[2]; if (d > 0.2) r = Math.min(r, q[3] / d + 0.06); } const a = n3(x * 2.2 + seed, y * 2.2, z * 2.2), b2 = n3(x * 5.1, y * 5.1 + seed, z * 5.1), e = n3(x * 11, y * 11, z * 11 + seed); r *= 1 + 0.34 * a + 0.24 * b2 + 0.13 * e; p.setXYZ(i, x * r * sq[0], y * r * sq[1], z * r * sq[2]); const ao = cl(0.72 + 1.0 * b2 + 0.9 * e + 0.25 * y, 0.3, 1.3); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = ao; }
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.36 + k * 0.3, uv.getY(i) * 0.2 + k * 0.1); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      const pos = p.array, m = new Map(), nr = new Float32Array(pos.length), key = i => pos[i * 3].toFixed(3) + ',' + pos[i * 3 + 1].toFixed(3) + ',' + pos[i * 3 + 2].toFixed(3); g.computeVertexNormals(); const fn = g.attributes.normal.array; for (let i = 0; i < p.count; i++) { const kk = key(i), e = m.get(kk) || [0, 0, 0]; for (let q = 0; q < 3; q++) e[q] += fn[i * 3 + q]; m.set(kk, e); } for (let i = 0; i < p.count; i++) { const e = m.get(key(i)), l = Math.hypot(...e) || 1; for (let q = 0; q < 3; q++) nr[i * 3 + q] = 0.6 * e[q] / l + 0.4 * fn[i * 3 + q]; } g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); return g; };
    const base = [0, 1, 2].map(k => lump(1, k)), big = [0, 1, 2].map(k => lump(3, k)), bigs = [[], [], []];
    const mat = gardenMat({ map: soilC, vertexColors: true, color: 0xffffff, roughness: 0.95, envMapIntensity: 1.1 }, U, { crumb: 1, id: 'c' });
    const spots = [[2, -3, 14, 260], [49, -4, 14, 260], [67, 11, 15, 240], [24, -8, 15, 210]], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    spots.forEach(([cx, cz, rad, n], si) => { for (let k = 0; k < 3; k++) { const im = new THREE.InstancedMesh(base[k], mat, n / 3 | 0); let j = 0, guard = 0; while (j < im.count && guard++ < 9000) { const a = R() * TAU, r = Math.sqrt(R()) * rad, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, rt = routeAt(x, z), lowRoute = rt.y < 8 ? rt.d : 9; let s = 0.07 + 0.2 * R() ** 3; if (R() < 0.05 && lowRoute > 2.2) s = 0.35 + 0.65 * R(); if (lowRoute < 1.2) s = Math.min(s, 0.13);
          let onTrail = 9; for (const t of ANT_TRAIL) onTrail = Math.min(onTrail, Math.hypot(t[0] - x, t[2] - z)); if (s > 0.16 && kept(x, z, s)) continue; if (s > 0.2 && (onTrail < 2.6 || Object.values(ANCHORS).some(b => Math.hypot(b.pos[0] - x, b.pos[2] - z) < 2.4 && b.pos[1] < 5))) continue;
          e.set(R() * 6, R() * 6, R() * 6); q.setFromEuler(e); M.compose(P_.set(x, groundH(x, z) + s * 0.28, z), q, S_.set(s, s, s)); im.setMatrixAt(j, M); const g = R(); if (g > 0.9 && s < 0.2) c.setRGB(4.2, 3.9, 3.4); else if (g > 0.72) c.setRGB(2.7, 2.2, 1.7); else c.setScalar(1.5 + R() * 0.9); if (s > 0.3) { if (bigs[k].length < 14) bigs[k].push([M.clone(), c.clone()]); else continue; } if (s <= 0.3) im.setColorAt(j, c); if (s > 0.25) { g2.fillStyle = 'rgba(0,0,0,.5)'; g2.beginPath(); g2.ellipse(sx(x), sx(z - CZ + CX), s * 1.25 / SZ * SH, s * 1.25 / SZ * SH, 0, 0, 7); g2.fill(); } if (s <= 0.3) j++; }
        im.count = j; im.computeBoundingSphere(); im.renderOrder = 0; group.add(im); } });
    bigs.forEach((L, k) => { if (!L.length) return; const im = new THREE.InstancedMesh(big[k], mat, L.length); L.forEach(([m, col], i) => { im.setMatrixAt(i, m); im.setColorAt(i, col); }); im.computeBoundingSphere(); group.add(im); }); }
  prog(0.46); await tick();

  /* ---------- grass ---------- */
  const leafParams = { map: leafC, roughness: 0.62, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, envMapIntensity: 0.7 };
  const bladeM = gardenMat({ map: bladeC, roughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.75 }, U, { blade: 1, relief: bladeN, reliefK: 0.7, trans: 2.9, tint: [1.15, 1.35, 0.35] });
  { const strip = (nv, nu) => { const p = [], uv = [], n = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv; p.push(i / nu * 2 - 1, Math.min(t, 0.9995), 0); uv.push(i / nu, t); n.push(0, 0, 1); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } return { p, uv, n, ix }; };
    const LOD = [strip(13, 4), strip(6, 2), strip(3, 2)], lists = new Map(), arc = (b, t) => { const a = b.bend * t, y = b.h * Math.sin(a) / b.bend, zz = b.h * (1 - Math.cos(a)) / b.bend; return [b.x + zz * Math.sin(b.yaw), b.y + y, b.z + zz * Math.cos(b.yaw)]; };
    const dense = (x, z) => { const d = Math.hypot(x - 26, z + 8); let k = 0.9; k *= ss(3, 9, Math.hypot(x - 2, z + 2)) * 0.8 + 0.2; k *= ss(5, 12, Math.hypot(x - 50, z + 3)) * 0.85 + 0.15; k *= ss(7, 17, Math.hypot(x - LIT[0], z - LIT[1])); k *= 1 + 0.5 * ss(18, 6, d); return k; };
    const tryBlade = (x, z, hMul, far) => { if (!far && kept(x, z, 0.3)) return null; const h = (7 + 12 * R() ** 1.3) * hMul, b = { x, z, y: groundH(x, z) - 0.7, h, w: Math.min(0.10 + 0.16 * R() ** 1.4 + h * 0.008, h * 0.026), yaw: R() * TAU, bend: 0.3 + 1.7 * R() ** 1.3, ph: R() * 40 };
      if (!far) { for (let k = 0; k <= 12; k++) { const q = arc(b, k / 12); const rt = routeAt(q[0], q[2], q[1]); if (rt.d < 1.15 + b.w + 0.25 * (k / 12) + (k / 12) * 0.05 * h * 0.4) return null; if (nearSight(q[0], q[1], q[2], 1.5)) return null;
          for (const [c, r] of [[BIGLEAF.c, 8], [WEB.c, 6], [DAISY.c, 4.6], [BFLOWER.c, 4]]) if (Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < r) return null; if (Math.hypot(q[0] - STEM.x, q[2] - STEM.z) < 1.2) return null; } }
      return b; };
    const add = (b, d) => { const l = d < 7 ? 0 : d < 22 ? 1 : 2, cell = d > 45 ? 'f' + ((Math.atan2(b.z - 22, b.x - 24) + Math.PI) / TAU * 5 | 0) : (b.x < 22 ? 0 : b.x < 50 ? 1 : 2) + (b.z < 24 ? 0 : 3), key = l + '_' + cell; if (!lists.has(key)) lists.set(key, []); lists.get(key).push(b); };
    let n = 0, guard = 0; while (n < 2300 && guard++ < 12000) { const x = -42 + R() * 138, z = -42 + R() * 138; if (R() > dense(x, z)) continue; const rt = routeAt(x, z), b = tryBlade(x, z, rt.y > 16 && rt.d < 12 ? 0.8 : 1); if (!b) continue; const low = routeAt(x, z, 2).d; add(b, low); n++; for (let k = 0; k < 6; k++) { const p = arc(b, k / 6), q = arc(b, (k + 1) / 6), w = b.w * 2 * (1 - k / 7); shadeLine(p[0], p[1] - b.y, p[2], q[0], q[1] - b.y, q[2], w * 1.3, 0.62 - 0.07 * k); } }
    for (let i = 0; i < 2300; i++) { const a = R() * TAU, r = 62 + 130 * R() ** 0.8, x = 24 + Math.cos(a) * r, z = 22 + Math.sin(a) * r, b = tryBlade(x, z, 1.15, true); b.w *= 1.7; b.y -= 0.8; add(b, 99); }
    for (const [key, L] of lists) { const s = LOD[+key[0]], g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); g.setIndex(s.ix);
      const aP = new Float32Array(L.length * 4), aB = new Float32Array(L.length * 4), box = new THREE.Box3(); L.forEach((b, i) => { aP.set([b.x, b.y, b.z, b.yaw], i * 4); aB.set([b.h, b.w, b.bend, b.ph], i * 4); for (const t of [0, 0.5, 1]) box.expandByPoint(P_.set(...arc(b, t))); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4)); g.instanceCount = L.length; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2;
      const m = new THREE.Mesh(g, bladeM); m.renderOrder = +key[0] - 3; group.add(m); }
    group.userData.blades = n; }
  prog(0.6); await tick();

  /* ---------- plants from photo-scanned leaves ---------- */
  const bags = { low: new Bag(), stem: new Bag(), top: new Bag(), farA: new Bag(), farB: new Bag(), farC: new Bag() }, sb = { near: new Bag(), top: new Bag(), far: new Bag() }, RC = rects, dew = [];
  const GREEN = () => { const k = 1.15 + R() * 0.5; return [k * (0.92 + R() * 0.2), k, k * (0.85 + R() * 0.2)]; };
  const clearLeaf = (p, len, yaw, pitch, bend, w, own) => { let x = p[0], y = p[1], z = p[2]; for (let k = 0; k <= 8; k++) { const t = k / 8, pt = pitch - bend * t; if (k) { x += Math.cos(pt) * Math.sin(yaw) * len / 8; z += Math.cos(pt) * Math.cos(yaw) * len / 8; y += Math.sin(pt) * len / 8; } if (y < 7 && kept(x, z, w * 0.3)) return false; if (k && !own && y > 3 && Math.hypot(x - STEM.x, z - STEM.z) < 1.2 + w * 0.6) return false; if (routeAt(x, z, y).d < (y > 3 ? 2.6 : 1.3) + w * 0.55 || nearSight(x, y, z, 1.3 + w * 0.5)) return false; } return true; };
  // a rosette or bush of leaves standing on the soil
  const plant = (bag, x, z, kinds, n, len, pit, bend, far) => { const y = groundH(x, z) - (far ? 0.9 : 0.1), a0 = R() * TAU; for (let i = 0; i < n; i++) { const k = kinds[R() * kinds.length | 0], L = len * (0.65 + R() * 0.6), yaw = a0 + i * 2.4 + R() * 0.4, pt = pit + (R() - 0.5) * 0.4, bd = bend * (0.7 + R() * 0.6), w = L * RC[k][4]; const p = [x + Math.sin(yaw) * 0.3, y, z + Math.cos(yaw) * 0.3]; if (!far && !clearLeaf(p, L, yaw, pt, bd, w)) continue;
      leaf(bag, R, { rect: RC[k], p, yaw, pitch: pt, bend: bd, len: L, cup: 0.25 + R() * 0.25, wave: far ? 0 : 0.5, col: GREEN(), sway: 0.6, nu: far ? 2 : 4, nv: far ? 5 : 11 });
      if (!far) for (let q = 0; q < 5; q++) { const t = q / 5, d = L * t * Math.cos(pt - bd * t * 0.5); shadeLine(p[0] + Math.sin(yaw) * d, Math.sin(pt - bd * t * .5) * L * t, p[2] + Math.cos(yaw) * d, p[0] + Math.sin(yaw) * d * 1.2, Math.sin(pt - bd * t * .5) * L * t, p[2] + Math.cos(yaw) * d * 1.2, w * 0.7, 0.35); } } };
  const DAND = ['dandA', 'dandB', 'dandC', 'dandD'], DOCK = ['dock1', 'dock3', 'dock4', 'dock2'];
  plant(bags.low, 11, -14, DAND, 9, 15, 0.95, 1.5); plant(bags.low, -9, -14, DOCK, 7, 13, 1.1, 1.5); plant(bags.low, -13, 10, DAND, 9, 16, 0.9, 1.4); plant(bags.low, 39, -22, DOCK, 8, 15, 1.15, 1.5); plant(bags.low, 60, -14, DAND, 9, 15, 1.0, 1.5); plant(bags.low, 80, 3, DOCK, 8, 16, 1.2, 1.6); plant(bags.low, 34, 7, DAND, 8, 14, 0.95, 1.4); plant(bags.low, 83, 21, ['nett1', 'nett2', 'cela1'], 9, 9, 1.0, 1.3); plant(bags.low, 17, 9, ['cela1', 'cela1', 'peri1'], 9, 7, 1.2, 1.4); plant(bags.low, 54, 17, DOCK, 7, 13, 1.1, 1.5);
  plant(bags.top, 44, 40, DOCK, 10, 20, 1.2, 1.3); plant(bags.top, 20, 38, DAND, 10, 18, 1.1, 1.4); plant(bags.top, 8, 24, DOCK, 9, 18, 1.15, 1.4); plant(bags.top, -34, 30, DAND, 9, 18, 1.0, 1.4); plant(bags.top, -32, -8, DOCK, 9, 18, 1.1, 1.4); plant(bags.top, 60, 78, DOCK, 9, 22, 1.25, 1.2); plant(bags.top, 12, 78, DAND, 9, 20, 1.1, 1.3);
  for (let i = 0; i < 110; i++) { const a = i / 110 * TAU + R() * 0.1, r = 74 + R() * 120, x = 24 + Math.cos(a) * r, z = 22 + Math.sin(a) * r; plant([bags.farA, bags.farB, bags.farC][i / 110 * 3 | 0], x, z, R() < 0.5 ? DOCK : DAND, 9, 22 + R() * 16, 1.2, 1.1, true); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r = 165 + R() * 45; plant([bags.farA, bags.farB, bags.farC][i / 60 * 3 | 0], 24 + Math.cos(a) * r, 22 + Math.sin(a) * r, DOCK, 6, 52 + R() * 26, 1.25, 1.0, true); }
  // mosses: little fir-tree sprigs in cushions on the damp soil
  for (const [mx, mz, mr, n] of [[7, 3.5, 3, 46], [-4, -6, 3, 34], [28, -14.5, 3.5, 40], [57, 6.5, 2.6, 34], [73, 9, 3, 34], [40, -1, 3, 30]]) for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * mr, x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r, k = 'moss' + (1 + (R() * 5 | 0)), h = 1.0 + R() * 0.9; if (kept(x, z, 0.3) || routeAt(x, z, groundH(x, z) + 1).d < 1.5 || nearSight(x, groundH(x, z) + h, z, 0.9)) continue;
    for (const dy of [0, 1.57]) leaf(bags.low, R, { rect: RC[k], p: [x, groundH(x, z) - 0.35, z], yaw: a + dy + 1, pitch: 1.5, bend: 0.25, len: h + 0.4, col: [2.0, 2.0, 1.7], sway: 0.05, nu: 1, nv: 3 }); }
  // leaf litter: fallen leaves lying, curling and propped on one another
  const DEAD = ['dockY', 'periY1', 'periY2', 'periY3', 'dockY', 'dockY']; for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 3 + Math.sqrt(R()) * 17, x = LIT[0] + Math.cos(a) * r, z = LIT[1] + Math.sin(a) * r, k = DEAD[R() * DEAD.length | 0], L = k === 'dockY' ? 6 + R() * 6 : 4 + R() * 3.5, yaw = R() * TAU, d = routeAt(x, z).d, prop = d > 6 ? 0.1 + R() * 0.5 : 0.02 + R() * 0.06, bend = d > 6 ? prop * 2 + R() * 0.5 : prop * 2, w = L * RC[k][4], y = groundH(x, z) + 0.12; if (!clearLeaf([x, y + 0.2, z], L, yaw, prop, bend, w * 0.7) || Math.hypot(x - 69.2, z - 14.2) < 2.2) continue;
    const b = 0.55 + R() * 0.7; leaf(bags.low, R, { rect: RC[k], p: [x, y, z], yaw, pitch: prop, bend, len: L, cup: d > 6 ? 0.7 * R() : 0.12, wave: 0.6, col: [1.25 * b, 0.85 * b, 0.7 * b], sway: 0, lay: 1, nv: 12 }); g2.fillStyle = 'rgba(0,0,0,.35)'; g2.beginPath(); g2.ellipse(sx(x + Math.sin(yaw) * L / 2), sx(z + Math.cos(yaw) * L / 2 - CZ + CX), L * .5 / SZ * SH, w * .5 / SZ * SH, Math.PI / 2 - yaw, 0, 7); g2.fill(); }
  for (let i = 0; i < 26; i++) { const x = -8 + R() * 90, z = -18 + R() * 34, L = 7 + R() * 9, yaw = R() * TAU, y = groundH(x, z) + 0.1; if (!clearLeaf([x, y, z], L, yaw, 0.03, 0.06, 0.8)) continue; leaf(bags.low, R, { rect: RC[R() < 0.6 ? 'dry1' : 'dry2'], p: [x, y, z], yaw, pitch: 0.05, bend: 0.1, len: L, cup: 0.4, col: [0.9, 0.78, 0.6], sway: 0, lay: 1, nu: 2, nv: 12 }); }
  // twigs
  const BR = [0.85, 0.42, 0.2]; for (const [x0, z0, x1, z1, r, h] of [[70, 26, 86, 20.5, 0.55, 0.5], [34, -15, 45, -19, 0.35, 0.3], [-6, 5, 5, 8, 0.32, 0.3], [78, 12, 80, 27, 0.4, 0.4]]) stem(sb.near, [0, 0.33, 0.66, 1].map((t, i) => { const x = x0 + (x1 - x0) * t + (i % 2) * 0.5, z = z0 + (z1 - z0) * t - (i % 2) * 0.4; return [x, groundH(x, z) + h + r * 0.2, z]; }), r, r * 0.7, { col: BR, sway: 0, ridge: 0.09, ridges: 7, radial: 10, rep: 2 });
  // the hero stem the ride climbs past, with leaves held out on stalks
  const gy = groundH(STEM.x, STEM.z); stem(sb.near, [[STEM.x, gy - 0.4, STEM.z], [STEM.x, 12, STEM.z], [STEM.x + 0.05, 22, STEM.z], [STEM.x + 0.2, STEM.y1, STEM.z]], STEM.r * 1.12, STEM.r * 0.8, { sway: 0, flare: 0.3, radial: 14, seg: 34, ridge: 0.045, ridges: 6, rep: 2, col: [1.15, 1.15, 1.0] });
  [[7, 0.6, 13, 'nett1'], [10.2, 2.9, 12, 'nett2'], [17.5, 0.9, 13, 'nett1'], [19.5, -0.4, 14, 'nett1'], [24, 2.2, 13, 'nett2'], [28, 0.2, 13, 'nett1'], [31, 3.6, 12, 'nett1'], [33.6, 1.6, 10, 'nett2'], [33.8, 4.8, 10, 'nett1']].forEach(([y, yaw, L, k]) => { const p = [STEM.x + Math.sin(yaw) * STEM.r * 0.7, y, STEM.z + Math.cos(yaw) * STEM.r * 0.7]; if (!clearLeaf(p, L, yaw, 0.55, 0.9, L * 0.6, 1)) return; leaf(bags.stem, R, { rect: RC[k], p, yaw, pitch: 0.55, bend: 0.95, len: L, cup: 0.35, wave: 0.7, col: GREEN(), sway: 0.25, nu: 6, nv: 14 }); });
  // the broad leaf under the snail: almost flat, on its own stalk
  { const c = BIGLEAF.c, yaw = 1.9, L = 17, bend = 0.12; const st = [c[0] - Math.sin(yaw) * L * 0.5, c[1] - 0.12, c[2] - Math.cos(yaw) * L * 0.5]; leaf(bags.stem, R, { rect: RC.dock3, p: st, yaw, pitch: bend / 2, bend, len: L, wide: 1.05, cup: 0.05, wave: 0.12, col: [1.45, 1.5, 1.3], sway: 0, nu: 8, nv: 18 }); stem(sb.near, [st, [st[0] - 3.6, st[1] - 2.2, st[2] + 1.6], [st[0] - 5.2, 8, st[2] + 3.4], [st[0] - 5.6, -0.5, st[2] + 3.8]], 0.26, 0.42, { sway: 0, radial: 9, col: [1.2, 0.95, 0.85] });
    leaf(bags.stem, R, { rect: RC.dock1, p: [st[0] - 5.2, 9, st[2] + 3.4], yaw: 3.2, pitch: 0.8, bend: 1.1, len: 17, cup: 0.3, wave: 0.6, col: GREEN(), sway: 0.3, nu: 5, nv: 14 }); }
  prog(0.7); await tick();

  /* ---------- flowers ---------- */
  const fgeo = {}; for (const e of fl) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(fb, e.p, e.nv * 3), 3, true)); const q = new Int8Array(fb, e.n, e.nv * 4), c = new Uint8Array(fb, e.c, e.nv * 4), nn = new Int8Array(e.nv * 3), cc = new Float32Array(e.nv * 3); for (let i = 0; i < e.nv; i++) for (let k = 0; k < 3; k++) { nn[i * 3 + k] = q[i * 4 + k]; cc[i * 3 + k] = (c[i * 4 + k] / 255) ** 2; }
      g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(fb, e.i, e.ni), 1)); g.computeBoundingSphere(); fgeo[e.name] = { g, s: e.scale }; }
  const petalM = { daisy: gardenMat({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.8 }, U, { trans: 0.9, tint: [1.0, 0.98, 0.86], id: 'p' }) }; petalM.poppy = gardenMat({ vertexColors: true, color: 0xd8b0a8, roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.7 }, U, { trans: 1.1, tint: [1.1, 0.6, 0.5], id: 'p' }); petalM.cosmos = gardenMat({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide, envMapIntensity: 0.8 }, U, { trans: 1.8, tint: [1.1, 0.9, 0.95], id: 'p' }); petalM.cornflower = petalM.cosmos;
  const HEADS = [];   // [kind, x, y, z, radius, normal]
  const head = (kind, x, y, z, r, n) => { HEADS.push([kind, x, y, z, r, n]); };
  head('daisy', ...DAISY.c, DAISY.r, DAISY.n); head('cosmos', BFLOWER.c[0], BFLOWER.c[1], BFLOWER.c[2], BFLOWER.r * 1.25, BFLOWER.n);
  const free = (x, y, z, r) => routeAt(x, z, y).d > r + 1.7 && !nearSight(x, y, z, r + 0.8) && !HEADS.some(h => Math.hypot(h[1] - x, h[2] - y, h[3] - z) < h[4] + r + 0.8) && Math.hypot(x - WEB.c[0], y - WEB.c[1], z - WEB.c[2]) > WEB.r + r + 1.5;
  let tries = 0; const want = { daisy: 32, poppy: 16, cosmos: 15, cornflower: 14 }, tot = { daisy: 0, poppy: 0, cosmos: 0, cornflower: 0 }, kinds = Object.keys(want);
  while (tries++ < 4000 && kinds.some(k => tot[k] < want[k])) { const k = kinds[tries % 4]; if (tot[k] >= want[k]) continue; const hiZone = R() < 0.34, i = (hiZone ? 0.62 + R() * 0.26 : R()) * routeDense.length | 0, p = routeDense[i]; const a = R() * TAU, d = 5 + 26 * R(), x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d, r = { daisy: 2.6 + R() * 1.2, poppy: 4 + R() * 1.4, cosmos: 3.2 + R(), cornflower: 2.3 + R() * 0.7 }[k], y = hiZone ? 28 + R() * 15 : 19 + R() * 18; if (!free(x, y, z, r)) continue; if (kept(x, z, 3)) continue; const n = [sunDir.x * 0.5 + (R() - 0.5) * 0.5, 0.75 + R() * 0.3, sunDir.z * 0.5 + (R() - 0.5) * 0.5], l = Math.hypot(...n); 
    const il = 1 / Math.hypot(...n), sxx = x - n[0] * il * 3.4, szz = z - n[2] * il * 3.4; let ok = !kept(sxx, szz, 0.5); for (let q = 0; q <= 10; q++) { const yy = y * q / 10; if (routeAt(sxx, szz, yy).d < 3.2 || nearSight(sxx, yy, szz, 2.2)) ok = false; } if (!ok) continue; head(k, x, y, z, r, n.map(v => v / l)); tot[k]++; }
  { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), q2 = new THREE.Quaternion(); const sets = {};
    for (const [k, x, y, z, r, n] of HEADS) { const d = routeAt(x, z, y).d, lod = d < 8 ? '0' : d < 20 ? 'm' : '1', zone = z > 24 ? 'n' : 's', key = `${k}|${lod}|${zone}`; (sets[key] = sets[key] || []).push([x, y, z, r, n]);
      const gx = x - n[0] * 3.4, gz = z - n[2] * 3.4, gyy = groundH(gx, gz) - 1.4, near = d < 16; stem(near ? sb.top : sb.far, [[gx, gyy, gz], [gx + (R() - 0.5), y * 0.45, gz + (R() - 0.5)], [x - n[0] * 1.9, y - n[1] * 2.2, z - n[2] * 1.9], [x - n[0] * r * 0.07, y - n[1] * r * 0.07, z - n[2] * r * 0.07]], 0.3, 0.17, { sway: 0, radial: near ? 8 : 5, seg: near ? 16 : 8, col: [1.05, 1.1, 0.95] }); shadeLine(gx, 0, gz, x, y, z, 0.5, 0.35); shadeLine(x - 0.5, y, z, x + 0.5, y, z, r * 1.7, 0.4); }
    // heads near the route switch between a full and a lighter mesh about 25 m away, where the difference cannot be seen
    const near = {}, mat4 = ([x, y, z, r, n], i, gs, out) => { q.setFromUnitVectors(up, P_.set(...n)); q2.setFromAxisAngle(up, i * 2.1); q.multiply(q2); const s = r * gs; return out.compose(P_.set(x, y, z), q, S_.set(s, s, s)); };
    for (const key in sets) { const [k, lod] = key.split('|'), L = sets[key]; if (lod !== '1') { (near[k] = near[k] || []).push(...L); continue; } const G = fgeo[k + 1], im = new THREE.InstancedMesh(G.g, petalM[k], L.length); L.forEach((h, i) => im.setMatrixAt(i, mat4(h, i, G.s, M))); im.computeBoundingSphere(); group.add(im); }
    const TIER = ['0', 'm', '1'], EDGE = [20, 48];
    const packs = Object.keys(near).map(k => { const L = near[k]; return { im: TIER.map(l => { const im = new THREE.InstancedMesh(fgeo[k + l].g, petalM[k], L.length); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; group.add(im); return im; }), on: L.map(() => -1), P: L.map(h => V(h[0], h[1], h[2])), m: TIER.map(l => L.map((h, i) => mat4(h, i, fgeo[k + l].s, new THREE.Matrix4()))) }; }), cnt = [0, 0, 0];
    // one version per flower for the whole ride, chosen from its closest approach: a head never changes shape in view
    group.userData.lod = eye => { if (packs.done) return; packs.done = true; for (const p of packs) { let ch = false; for (let i = 0; i < p.P.length; i++) { const h = p.P[i], d = routeAt(h.x, h.z, h.y).d, o = p.on[i]; let w = 2; for (let e = 0; e < 2; e++) if (d < EDGE[e]) { w = e; break; } if (w !== o) { p.on[i] = w; ch = true; } } if (!ch) continue; cnt[0] = cnt[1] = cnt[2] = 0; for (let i = 0; i < p.P.length; i++) { const w = p.on[i]; p.im[w].setMatrixAt(cnt[w]++, p.m[w][i]); } for (let w = 0; w < 3; w++) { p.im[w].count = cnt[w]; p.im[w].visible = cnt[w] > 0; p.im[w].instanceMatrix.needsUpdate = true; } } };
    group.userData.lod(V(...ANCHORS.soil.eye)); }
  // foliage leaves on the flower stems, between and under the heads
  HEADS.forEach(([k, x, y, z, r, n], i) => { const d = routeAt(x, z, y).d; if (d > 20) return; const gx = x - n[0] * 3.4, gz = z - n[2] * 3.4; for (let j = 0; j < 3; j++) { const yy = y * (0.28 + j * 0.2), yaw = R() * TAU, L = 8 + R() * 5, kk = ['dock2', 'dandC', 'peri1', 'peri2', 'dandD'][R() * 5 | 0], p = [gx, yy, gz]; if (clearLeaf(p, L, yaw, 0.8, 1.2, L * RC[kk][4]) && free(gx, yy, gz, 1)) leaf(bags.top, R, { rect: RC[kk], p, yaw, pitch: 0.8, bend: 1.25, len: L, cup: 0.3, wave: 0.5, col: GREEN(), sway: 0.2, nu: 4, nv: 9 }); } });
  prog(0.78); await tick();

  const leafM = gardenMat(leafParams, U, { sway: 'static', relief: leafN, reliefK: 0.9, trans: 2.3, tint: [1.15, 1.3, 0.4], veins: 0.55 }), farLeafM = gardenMat({ ...leafParams }, U, { sway: 'static', noRelief: 1, trans: 2.1, tint: [1.15, 1.3, 0.4], id: 'f' });
  for (const k in bags) if (bags[k].count) { const m = new THREE.Mesh(bags[k].geo(), k.startsWith('far') ? farLeafM : leafM); m.renderOrder = k.startsWith('far') ? 4 : 0; group.add(m); }
  const stemM = gardenMat({ map: bladeC, roughness: 0.6, vertexColors: true, envMapIntensity: 0.7 }, U, { sway: 'static', relief: bladeN, reliefK: 0.6, trans: 0.35, id: 's' });
  for (const k in sb) if (sb[k].count) group.add(new THREE.Mesh(sb[k].geo(), stemM));

  /* ---------- the orb web: silk drawn into a mip-mapped texture (never shimmers), dew strung along it ---------- */
  const webN = V(...WEB.n).normalize(), webQ = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), webN), webP = V(...WEB.c), drops = [];
  { const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), spokes = 25, ang = [], RR = WEB.r + 1.2, px = S / 2 / RR; let a = 0; for (let i = 0; i < spokes; i++) { ang.push(a); a += TAU / spokes * (0.8 + 0.4 * R()); } const sc = TAU / a; for (let i = 0; i < spokes; i++) ang[i] *= sc;
    x.lineCap = 'round'; x.translate(S / 2, S / 2); x.strokeStyle = 'rgba(235,240,232,.75)'; x.lineWidth = 2.1; const lim = ang.map(() => WEB.r * (0.9 + 0.12 * R())); ang.forEach((t, i) => { const r = i % 4 === 0 ? RR : lim[i]; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(t) * r * px, Math.sin(t) * r * px); x.stroke(); });
    x.lineWidth = 1.7; x.strokeStyle = 'rgba(235,240,232,.62)'; let r = 0.32; const turns = 24; for (let k = 0; k < turns * spokes; k++) { const i = k % spokes, j = (i + 1) % spokes, r0 = r; r += (r < 1.0 ? 0.10 : 0.205) / spokes; if (r > 1.0 && r < 1.45) { if (i === 0) r = 1.45; continue; } if (r0 > lim[i] || r > lim[j]) continue; const x0 = Math.cos(ang[i]) * r0, y0 = Math.sin(ang[i]) * r0, x1 = Math.cos(ang[j]) * r, y1 = Math.sin(ang[j]) * r, sag = 0.965; const mx = (x0 + x1) / 2 * sag, my = (y0 + y1) / 2 * sag; x.beginPath(); x.moveTo(x0 * px, y0 * px); x.quadraticCurveTo(mx * px, my * px, x1 * px, y1 * px); x.stroke(); if (r > 1.45 && R() < 0.62) { const t = R(), X = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, Y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1; drops.push([X, Y, 0.045 + 0.055 * R() ** 2]); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(RR * 2, RR * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.0, 0.98, 0.9) })); m.position.copy(webP); m.quaternion.copy(webQ); m.renderOrder = 6; group.add(m);
    ang.forEach((t, i) => { if (i % 4) return; P_.set(Math.cos(t) * RR, Math.sin(t) * RR, 0).applyQuaternion(webQ).add(webP); }); }
  // the two stalks the web hangs between
  { const s = V(1, 0, 0).applyQuaternion(webQ); for (const sd of [-1, 1]) { const x = webP.x + s.x * sd * 6.1, z = webP.z + s.z * sd * 6.1; stem(sb.web = new Bag(), [[x, -1, z], [x + 0.3 * sd, 15, z], [x, 27, z], [x + 1.2 * sd, 40, z + 0.6]], 0.42, 0.2, { sway: 0, radial: 9, col: [1.05, 1.1, 0.9] }); group.add(new THREE.Mesh(sb.web.geo(), stemM)); } }

  /* ---------- dew: glassy beads (the garden upside down inside each one) ---------- */
  { const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#2c3a1c'); g.addColorStop(0.45, '#6f8a3e'); g.addColorStop(0.62, '#c9dcb0'); g.addColorStop(1, '#eef6ff'); x.fillStyle = g; x.fillRect(0, 0, S, S); g = x.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5); g.addColorStop(0, 'rgba(20,30,10,0)'); g.addColorStop(0.75, 'rgba(20,30,10,.28)'); g.addColorStop(1, 'rgba(225,238,240,.8)'); x.fillStyle = g; x.fillRect(0, 0, S, S); g = x.createRadialGradient(S * 0.36, S * 0.27, 0, S * 0.36, S * 0.27, S * 0.11); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,250,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    const mt = new THREE.CanvasTexture(c); mt.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshMatcapMaterial({ matcap: mt }), g3 = new THREE.IcosahedronGeometry(1, 2); g3.setAttribute('normal', g3.attributes.position.clone()); const M = new THREE.Matrix4(), q = new THREE.Quaternion();
    const w = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat, drops.length); drops.forEach(([X, Y, s], i) => { P_.set(X, Y, 0).applyQuaternion(webQ).add(webP); M.compose(P_, q, S_.set(s, s * 1.08, s)); w.setMatrixAt(i, M); }); w.computeBoundingSphere(); group.add(w);
    // beads resting on the big leaf, away from the snail's track
    const L = []; for (let i = 0; i < 30; i++) { const a = R() * TAU, r = 0.55 + 0.4 * R(), x2 = BIGLEAF.c[0] + Math.cos(a) * r * 6, z2 = BIGLEAF.c[2] + Math.sin(a) * r * 3.4; if (Math.abs(z2 - 58.7) < 1.7) continue; L.push([x2, BIGLEAF.c[1] + 0.16, z2, 0.10 + 0.22 * R() ** 2]); }
    const b = new THREE.InstancedMesh(g3, mat, L.length); L.forEach(([x2, y2, z2, s], i) => { M.compose(P_.set(x2, y2 + s * 0.45, z2), q, S_.set(s, s * 0.8, s)); b.setMatrixAt(i, M); }); b.computeBoundingSphere(); group.add(b); }
  prog(0.84); await tick();

  /* ---------- pollen and dust in the sunbeams ---------- */
  const moteU = { uTime, uC: { value: V(0, 0, 0) }, uScale: { value: 600 }, uSunW: U.uSunW };
  { const n = 260, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = R() * 36; p[i * 3 + 1] = R() * 20; p[i * 3 + 2] = R() * 36; s[i] = R() * 100; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: moteU, vertexShader: `attribute float aS; uniform float uTime, uScale; uniform vec3 uC, uSunW; varying float vA; void main(){ vec3 p = position + vec3(uTime * 0.16 + sin(uTime * 0.11 + aS) * 1.5, uTime * 0.05 + sin(uTime * 0.07 + aS * 1.7), cos(uTime * 0.09 + aS) * 1.5); vec3 b = vec3(36.0, 20.0, 36.0); p = mod(p - uC + b * 0.5, b) - b * 0.5; float ed = 1.0 - max(max(abs(p.x) / 18.0, abs(p.y) / 10.0), abs(p.z) / 18.0); p += uC;
      vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv; float bl = 0.25 + 0.9 * pow(max(dot(normalize(p - cameraPosition), uSunW), 0.0), 3.0); vA = 0.55 * bl * smoothstep(1.5, 3.5, d) * smoothstep(0.0, 0.25, ed) * smoothstep(0.0, 2.0, p.y + 0.5); gl_PointSize = clamp(uScale * 0.05 / d, 2.0, 8.0); }`,
      fragmentShader: `varying float vA; void main(){ float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)) * vA; gl_FragColor = vec4(1.0, 0.95, 0.78, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 7; group.add(m); }

  // soften the shade map (penumbra): shrink and enlarge once, no filter needed
  { const c2 = document.createElement('canvas'); c2.width = c2.height = 512; const x = c2.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, 512, 512); g2.globalAlpha = 0.5; g2.imageSmoothingQuality = 'high'; for (const [dx, dz] of [[-1.5, 0], [1.5, 0], [0, 1.5]]) g2.drawImage(c2, dx, dz, SH, SH); g2.globalAlpha = 1; shadeTex.needsUpdate = true; }
  // top surface of the big leaf (used by the snail)
  const leafY = () => BIGLEAF.c[1] + 0.02;
  return { group, U, env, moteU, leafY, sun, hemi, heads: HEADS, lod: group.userData.lod };
}

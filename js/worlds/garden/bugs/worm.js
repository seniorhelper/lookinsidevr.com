// Earthworm made from scratch: a tapered, ringed tube that slides from one burrow to another. Muscle waves run from head to
// tail; the body moves forward where it is thin and stretched and grips the soil where it is short and thick.
import * as THREE from 'three';
import { bodyMaterial } from './mat.js';
import { rng, ss } from './core.js';
const LEN = 7.6, RAD = .27, RINGS = 150, SEG = 14;
function textures() {
  const W = 1024, H = 64, a = new Uint8Array(W * H * 4), n = new Uint8Array(W * H * 4), r = rng(5), seg = 118; const jit = Array.from({ length: seg + 1 }, () => r());
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) {
    const u = x / W, s = u * seg, f = s - Math.floor(s), j = jit[Math.floor(s)], top = .5 + .5 * Math.cos((y / H) * Math.PI * 2);        // v = 0 is the back
    const groove = Math.exp(-Math.pow((f < .5 ? f : 1 - f) / .13, 2)), sad = ss(.22, .245, u) * (1 - ss(.32, .345, u)), head = 1 - ss(0, .2, u);
    let c = [168, 104, 92]; const back = [112, 58, 58], pale = [205, 150, 132]; c = c.map((v, i) => v + (back[i] - v) * top * (.55 + .4 * head) + (pale[i] - v) * (1 - top) * .6);
    c = c.map((v, i) => v + ([205, 128, 98][i] - v) * sad * .75); const vein = Math.exp(-Math.pow(Math.min(y, H - y) / 2.6, 2)) * (1 - sad) * .3; const m = (1 - groove * .20 * (1 - sad * .6)) * (.93 + .14 * j) * (1 - vein);
    a.set([c[0] * m, c[1] * m, c[2] * m, 255], k); const d = (f < .5 ? 1 : -1) * groove * .42 * (1 - sad * .5); n.set([128 + 100 * d, 128, 255 * (.40 + groove * .2), 255], k);
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, W, H); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { map: mk(a, true), normalMap: mk(n, false) };
}
export class Worm {
  constructor(kit, pts, groundH) {
    this.kit = kit; const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = 220; this.len = c.getLength(); this.P = []; const total = this.len, out = 3;   // 3 m of path inside each burrow
    for (let i = 0; i <= n; i++) { const s = -out + (total + out * 2) * i / n, u = Math.min(1, Math.max(0, s / total)), p = c.getPointAt(u), t = c.getTangentAt(u), over = s < 0 ? -s : s > total ? s - total : 0; if (over) p.addScaledVector(t, (s < 0 ? -1 : 1) * over * .55);
      const edge = Math.min(s, total - s), y = groundH(p.x, p.z) + RAD * .86 - (edge < .9 ? Math.pow((.9 - edge) / .9, 2) * .62 : 0) - (over ? over * .75 : 0) + .10 * Math.exp(-Math.pow((edge - 1.4) / .6, 2)); this.P.push([p.x, y, p.z]); }
    this.out = out; this.total = total + out * 2; this.n = n;
    const g = this.g = new THREE.BufferGeometry(), vc = (RINGS + 1) * (SEG + 1); this.pos = new Float32Array(vc * 3); this.nor = new Float32Array(vc * 3); const uv = new Float32Array(vc * 2), col = new Float32Array(vc * 3), ix = [];
    for (let i = 0, k = 0; i <= RINGS; i++) for (let j = 0; j <= SEG; j++, k++) { uv[k * 2] = i / RINGS; uv[k * 2 + 1] = j / SEG; const a = Math.cos(j / SEG * Math.PI * 2), ao = Math.sqrt(.42 + .58 * ss(-1, .25, a)); col.fill(ao, k * 3, k * 3 + 3); if (i < RINGS && j < SEG) { const b = k + SEG + 1; ix.push(k, k + 1, b, b, k + 1, b + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix);
    const mid = this.P[n >> 1]; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...mid), 7);
    this.mesh = new THREE.Mesh(g, bodyMaterial(kit, textures(), { grain: 2.2, grainAmt: .06, env: .8, floor: .3, wrap: .16, sss: 0x7a3020, rough: .9 })); kit.group.add(this.mesh);
    this.head = new THREE.Object3D(); this.head.position.set(...mid); kit.group.add(this.head); this.t = 0; this.set(LEN * .78);
    // cast heaps around the two burrow mouths
    const r = rng(9), pg = new THREE.IcosahedronGeometry(1, 1), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const h = Math.sin(pp.getX(i) * 7 + pp.getY(i) * 5) * Math.cos(pp.getZ(i) * 6 + 1) * .16; pp.setXYZ(i, pp.getX(i) * (1 + h), pp.getY(i) * (.72 + h), pp.getZ(i) * (1 + h)); } pg.computeVertexNormals();
    const N = 64, heap = this.heap = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, envMap: kit.envMap, envMapIntensity: .5 }), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cc = new THREE.Color();
    for (let i = 0; i < N; i++) { const end = i % 2, p = end ? pts[pts.length - 1] : pts[0], a = r() * 6.283, d = .34 + Math.pow(r(), 1.5) * .75, s = .07 + r() * .10 * (1.3 - d * .6), x = p[0] + Math.cos(a) * d, z = p[1] + Math.sin(a) * d; q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)); m.compose(new THREE.Vector3(x, groundH(x, z) + s * .35 + Math.max(0, .5 - d) * .25, z), q, new THREE.Vector3(s, s, s)); heap.setMatrixAt(i, m); const v = .5 + r() * .5; heap.setColorAt(i, cc.setRGB(.115 * v, .078 * v, .05 * v)); }
    heap.computeBoundingSphere(); kit.group.add(heap);
  }
  set(head) { this.h = head; this.fresh = true; }
  at(s, o) { const f = Math.min(this.n - 1.001, Math.max(0, (s + this.out) / this.total * this.n)), i = Math.floor(f), t = f - i, a = this.P[i], b = this.P[i + 1]; o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; }
  update(dt, t) {
    const v = .15, k = 2.5, A = .13, w = v / A; this.h += v * dt; this.t += dt; if (this.h > this.len + LEN + 2) this.h = -.4;          // fully underground: start again
    const a = OA, b = OB, pos = this.pos, nor = this.nor; let q = 0; const spine = this.S || (this.S = new Float32Array((RINGS + 1) * 4));
    for (let i = 0; i <= RINGS; i++) { const l = i / RINGS * LEN, ph = w * this.t - k * l, s = this.h - l + A * Math.sin(ph), st = 1 + A * k * Math.cos(ph); this.at(s, a); const f = i / RINGS;
      const taper = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - f / .075), 2))) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (f - .93) / .07), 2))) * (.82 + .18 * ss(0, .22, f)) * (1 - .18 * ss(.35, 1, f)), clit = 1 + .10 * ss(.215, .245, f) * (1 - ss(.32, .35, f));
      const nose = f < .12 ? (1 - f / .12) : 0; a[0] += Math.sin(this.t * .9 - f * 6) * .10 * nose; a[2] += Math.cos(this.t * .7 - f * 5) * .10 * nose; a[1] += nose * nose * (.06 + .06 * Math.sin(this.t * .8)); spine.set([a[0], a[1], a[2], RAD * taper * clit / Math.sqrt(st)], i * 4); }
    for (let i = 0; i <= RINGS; i++) { const p = Math.max(0, i - 1) * 4, n = Math.min(RINGS, i + 1) * 4, c = i * 4; let dx = spine[p] - spine[n], dy = spine[p + 1] - spine[n + 1], dz = spine[p + 2] - spine[n + 2]; let L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
      let sx = -dz, sz = dx; L = Math.hypot(sx, sz) || 1; sx /= L; sz /= L; const ux = -sz * dy, uy = sz * dx - sx * dz, uz = sx * dy, r = spine[c + 3], slope = (spine[n + 3] - spine[p + 3]) / L * .5;
      for (let j = 0; j <= SEG; j++, q += 3) { const t2 = j / SEG * 6.28318, cs = Math.cos(t2), sn = Math.sin(t2), fl = cs < 0 ? .86 : 1; const nx = ux * cs + sx * sn, ny = uy * cs, nz = uz * cs + sz * sn; pos[q] = spine[c] + nx * r * fl; pos[q + 1] = spine[c + 1] + ny * r * fl; pos[q + 2] = spine[c + 2] + nz * r * fl; nor[q] = nx; nor[q + 1] = ny; nor[q + 2] = nz; } }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.normal.needsUpdate = true; this.head.position.set(spine[60 * 4], spine[60 * 4 + 1], spine[60 * 4 + 2]);
    for (let i = 4; i < RINGS; i += 9) { const c = i * 4, l = Math.hypot(spine[c - 16] - spine[c + 16], spine[c - 14] - spine[c + 18]) || 1; _f.set((spine[c - 16] - spine[c + 16]) / l, 0, (spine[c - 14] - spine[c + 18]) / l); const lift = spine[c + 1]; const gy = this.gy(spine[c], spine[c + 2]); if (lift < gy - .1) continue; _p.set(spine[c], gy, spine[c + 2]); this.kit.shadow(_p, UP, _f, 1.0, .95, .5 * ss(gy - .1, gy + .15, lift)); }
  }
}
const OA = [0, 0, 0], OB = [0, 0, 0], _p = new THREE.Vector3(), _f = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

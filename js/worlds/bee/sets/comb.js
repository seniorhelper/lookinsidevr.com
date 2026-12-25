// The comb: four hero faces of real hexagonal cells (two corridors the rider flies down), with honey, nectar, bee bread,
// eggs, curled larvae and capped cells built into the same merged chunks. One material draws every chunk, so each
// 37 m chunk is one draw call. Kinds (aK): 0 wax, 1 honey, 2 pollen, 3 egg/larva/royal jelly, 4 brood cap, 5 nectar.
import * as THREE from 'three';
import { HIVE, CORR_A, CORR_B } from '../path.js';
import { rng, fbm3, waxTextures } from '../tex.js';

const H = HIVE, R = H.R, W = Math.sqrt(3) * R, T = 0.42;            // T = wall thickness
const TILT = Math.tan(11 * Math.PI / 180);                         // cells slope upward toward the opening
export const CHUNK = 37;
// pollen colors: bee bread comes in many colors depending on the flowers
const POLLEN = [0xffc024, 0xff8a1c, 0xf0dc3a, 0xf0762a, 0xb4c43c, 0xf0582c, 0xb06ac0, 0xffe678, 0xe89a30].map(h => new THREE.Color(h));

// zone of each hero face: brood nest center/radius (an ellipse in y/z), and special patches
function faceZones(side) {
  if (side === 'A') return { yc: 88, zc: -245, ry: 46, rz: 95 };
  return { yc: 40, zc: -300, ry: 32, rz: 80 };
}
// what is in the cell at (y, z) on a face of corridor A or B
function cellKind(face, y, z, r) {
  const Z = faceZones(face.corr);
  const n = fbm3(y * 0.03, z * 0.03, face.seed) - 0.5;
  const d = Math.hypot((y - Z.yc) / Z.ry, (z - Z.zc) / Z.rz) + n * 0.25;
  // dance floor (lower front of corridor A): mostly empty cells, worn smooth
  if (face.corr === 'A' && Math.hypot((y - 46) / 34, (z + 176) / 40) < 1) return r < 0.85 ? 'empty' : (r < 0.93 ? 'nectar' : 'pollen');
  // fresh nectar and empty cells near the entrance, low down
  if (z > -120 && y < 70) { if (face.corr === 'A' && Math.hypot((y - 34) / 18, (z + 92) / 26) < 1) return r < 0.7 ? 'pollen' : 'honey'; return r < 0.45 ? 'empty' : (r < 0.85 ? 'nectar' : 'honey'); }
  if (d < 0.55) return r < 0.9 ? 'cappedBrood' : (r < 0.95 ? 'larva' : 'empty');
  if (d < 0.75) return r < 0.82 ? 'larva' : (r < 0.9 ? 'cappedBrood' : 'egg');
  if (d < 1.0) return r < 0.7 ? 'egg' : (r < 0.85 ? 'larva' : 'empty');
  if (d < 1.22) return r < 0.82 ? 'pollen' : 'honey';
  if (d < 1.55 || y < 75) return r < 0.6 ? 'honey' : (r < 0.8 ? 'nectar' : 'cappedHoney');
  return r < 0.85 ? 'cappedHoney' : 'honey';
}

// ---------------------------------------------------------------- geometry writer
class Out { constructor() { this.p = []; this.nm = []; this.c = []; this.uv = []; this.k = []; this.g = []; this.i = []; this.n = 0; }
  v(x, y, z, col, k, g, nx = 0, ny = 0, nz = 0) { this.p.push(x, y, z); this.nm.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); this.uv.push(z * 0.11, y * 0.11); this.k.push(k); this.g.push(g); return this.n++; }
  t(a, b, c) { if (a !== b && b !== c && a !== c) this.i.push(a, b, c); }
  // smooth normals for the parts that did not bring their own (larvae, eggs)
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 1)); g.setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 1));
    g.setIndex(this.i); g.computeVertexNormals(); const n = g.attributes.normal, m = this.nm;
    for (let i = 0; i < this.n; i++) if (m[i * 3] || m[i * 3 + 1] || m[i * 3 + 2]) n.setXYZ(i, m[i * 3], m[i * 3 + 1], m[i * 3 + 2]);
    g.computeBoundingSphere(); return g; } }

// A cell's mouth is a hexagon with round corners: three points at each corner of the true hexagon. The outer edge stays an
// exact hexagon, so neighbors meet without the slightest gap. Deep down, where it is dim, six points are enough.
const DEG = Math.PI / 180, COR = [...Array(6)].map((_, n) => 90 * DEG + n * 60 * DEG);
const hexR = d => Math.cos(30 * DEG) / Math.cos(30 * DEG - Math.abs(d) * DEG);
const shape = list => ({ a: list.map(p => p[0]), c: list.map(p => Math.cos(p[0])), s: list.map(p => Math.sin(p[0])), r: list.map(p => p[1]) });
const P18 = shape(COR.flatMap(c => [[c - 17 * DEG, hexR(17)], [c, 0.935], [c + 17 * DEG, hexR(17)]])), P6 = shape(COR.map(c => [c, 0.9]));
const cos6 = COR.map(Math.cos), sin6 = COR.map(Math.sin);
const _c = new THREE.Color(), _w = new THREE.Color();
let TONE = null;   // (y, z, which) -> wax color and glow at a point: a smooth function, so cells blend into each other
// a ring at radius r, depth d behind the face; tilt = how far its normal leans toward the cell axis
function ring(o, f, y, z, r, d, k, which, gk, tilt, col, p = P18) {
  const out = { id: [], a: p.a };
  for (let n = 0; n < p.a.length; n++) {
    const py = y + p.s[n] * r * p.r[n] - d * TILT, pz = z + p.c[n] * r * p.r[n];
    const l = Math.hypot(1 - tilt, tilt); let c = col;
    let g = gk; if (!c) { g = TONE(py + d * TILT, pz, which, _w) * gk; c = _w; }
    out.id.push(o.v(f.x - f.s * d, py, pz, c, k, g, f.s * (1 - tilt) / l, -p.s[n] * tilt / l, -p.c[n] * tilt / l));
  }
  return out;
}
// the exact hexagon shared with the neighbors
function rim(o, f, y, z, k = 0) {
  const out = { id: [], a: COR };
  for (let n = 0; n < 6; n++) { const py = y + sin6[n] * R, pz = z + cos6[n] * R, g = TONE(py, pz, 0, _w); out.id.push(o.v(f.x - f.s * 0.02, py, pz, _w, k, g, f.s, 0, 0)); }
  return out;
}
// stitch two rings, whatever their point counts, walking round both by angle
function band(o, A, B, flip) {
  const na = A.id.length, nb = B.id.length, at = (Q, i) => Q.a[i % Q.id.length] + (i >= Q.id.length ? 2 * Math.PI : 0);
  let i = 0, j = 0;
  while (i < na || j < nb) {
    if (i < na && (j >= nb || at(A, i + 1) <= at(B, j + 1))) { const p = A.id[i % na], q = A.id[(i + 1) % na], c = B.id[j % nb]; if (flip) o.t(p, c, q); else o.t(p, q, c); i++; }
    else { const p = B.id[j % nb], q = B.id[(j + 1) % nb], c = A.id[i % na]; if (flip) o.t(p, q, c); else o.t(p, c, q); j++; }
  }
}
function fan(o, A, c, flip) { const n = A.id.length; for (let i = 0; i < n; i++) { const a = A.id[i], b = A.id[(i + 1) % n]; if (flip) o.t(a, c, b); else o.t(a, b, c); } }

// one cell; f = { x (face plane), s (outward normal sign) }
function cell(o, f, y, z, kind, r) {
  const fl = f.s > 0;          // winding so faces point outward
  const capped = kind === 'cappedHoney' || kind === 'cappedBrood', filled = kind === 'honey' || kind === 'nectar' || kind === 'pollen';
  if (capped) {
    // a lid of new wax, gently domed, warm cream (brood lids are tan and a little fuzzy looking)
    const brood = kind === 'cappedBrood', K = brood ? 4 : 0, gg = brood ? 0.3 : 0.75, top = brood ? -1.0 : -0.8;
    if (brood) _c.setHSL(0.078, 0.66, 0.42 + r * 0.06); else _c.setHSL(0.108 + r * 0.008, 1.0, 0.66 + r * 0.05);
    const a = rim(o, f, y, z, K), e = ring(o, f, y, z, R - T * 1.0, -0.02, K, 0, gg, -0.22, _c), m = ring(o, f, y, z, R * 0.55, top * 0.8, K, 0, gg, -0.3, _c, P6);
    const cc = o.v(f.x - f.s * top, y, z, _c, K, gg, f.s, 0, 0); band(o, a, e, fl); band(o, e, m, fl); fan(o, m, cc, fl);
    return;
  }
  // a plump rounded lip
  const a = rim(o, f, y, z), c = ring(o, f, y, z, R - T * 1.3, 0.1, 0, 0, 1.15, 0.7); band(o, a, c, fl);
  const rr = R - T * 1.45;
  if (filled) {
    const lvl = kind === 'honey' ? 0.08 + r * 0.3 : kind === 'nectar' ? 0.45 + r * 0.3 : 0.3 + r * 0.22;     // depth of the surface from the rim
    const dpt = H.DEPTH * lvl + (kind === 'pollen' ? 0.4 : 0), K = kind === 'honey' ? 1 : kind === 'nectar' ? 5 : 2;
    if (K === 1) _c.setHSL(0.083 + r * 0.022, 0.97, 0.34 + r * 0.12); else if (K === 5) _c.setHSL(0.125, 0.85, 0.52); else _c.copy(POLLEN[Math.floor(r * 97) % POLLEN.length]);
    const g = K === 2 ? 0.12 : 0.55 + 0.45 * (1 - lvl), bulge = K === 2 ? 1.5 + r : 0.1;
    // the wet wall down to the surface carries the same kind all the way, so no other kind shows between the two
    const w = ring(o, f, y, z, R - T * 1.3, 0.1, K, 0, g * 0.3, 0.7, _c);
    const e = ring(o, f, y, z, rr, dpt - (K === 2 ? 0.1 : 0.4), K, 0, g * 0.45, K === 2 ? 0 : 0.45, _c);        // the meniscus climbs the wall
    band(o, w, e, fl);
    const cc = o.v(f.x - f.s * (dpt - bulge), y - dpt * TILT, z, _c, K, g, f.s, 0, 0);
    if (K === 2) { const m = ring(o, f, y, z, rr * 0.6, dpt - bulge * 0.7, K, 0, g * 0.85, -0.6, _c, P6); band(o, e, m, fl); fan(o, m, cc, fl); } else fan(o, e, cc, fl);
    return;
  }
  // an open cell: inner walls, darker and warmer deep down
  const d1 = ring(o, f, y, z, R - T * 1.7, H.DEPTH, 0, 1, 1.5, 0.93, null, P6); band(o, c, d1, fl);
  { const g = TONE(y, z, 1, _w); const ctr = o.v(f.x - f.s * (H.DEPTH + 1.0), y - (H.DEPTH + 1.0) * TILT, z, _w, 0, g * 1.1, f.s, 0, 0); fan(o, d1, ctr, fl); }
  if (kind === 'egg') {
    // a tiny white egg standing on end at the bottom of the cell
    _c.setRGB(0.95, 0.93, 0.86); const base = H.DEPTH + 0.4, L = 1.7, er = 0.32, b0 = o.n;
    for (let i = 0; i <= 3; i++) { const t = i / 3, rad = Math.sin(t * Math.PI) * er + 0.02, dd = base - t * L; for (let n = 0; n < 6; n++) o.v(f.x - f.s * dd, y - dd * TILT + sin6[n] * rad, z + cos6[n] * rad, _c, 3, 0.3); }
    for (let i = 0; i < 3; i++) { const p = b0 + i * 6, q = p + 6; for (let n = 0; n < 6; n++) { const m2 = (n + 1) % 6; if (fl) { o.t(p + n, p + m2, q + n); o.t(q + n, p + m2, q + m2); } else { o.t(p + n, q + n, p + m2); o.t(q + n, q + m2, p + m2); } } }
  } else if (kind === 'larva') larva(o, f, y, z, r, fl);
}
// a plump creamy larva curled into a C on a bed of jelly, high enough in the cell to be seen, fast asleep and smiling
function larva(o, f, y, z, r, fl) {
  const dpt = H.DEPTH * 0.4;
  _c.setRGB(1.0, 0.82, 0.42); const e = ring(o, f, y, z, R - T * 1.3, dpt, 3, 0, 0.3, 0.1, _c); const cc = o.v(f.x - f.s * (dpt + 0.2), y - dpt * TILT, z, _c, 3, 0.3, f.s, 0, 0); fan(o, e, cc, fl);
  const Rc = 0.98, tr = 0.86, segs = 16, sides = 10, span = 4.4, b0 = o.n;
  const a0 = 1.9 + (r - 0.5) * 0.7;                        // the head end sits up and to one side
  const radAt = u => tr * Math.sqrt(Math.max(0.03, 1 - Math.pow(Math.abs(u - 0.4) / 0.62, 2.6))) * (1 - 0.18 * u);
  let head = null;
  for (let i = 0; i <= segs; i++) { const u = i / segs, a = a0 + u * span, rad = radAt(u) * (1 + (i % 2 ? -0.035 : 0.035));   // soft rings
    const ca = Math.cos(a), sa = Math.sin(a); _c.setRGB(1.0, 0.94 - 0.05 * (i % 2), 0.72 - 0.07 * (i % 2));
    for (let n = 0; n < sides; n++) { const q = n / sides * Math.PI * 2, ax = Math.cos(q), rd = Math.sin(q), dd = dpt - 0.6 - ax * rad;
      o.v(f.x - f.s * dd, y - dd * TILT + sa * (Rc + rd * rad), z + ca * (Rc + rd * rad), _c, 3, 0.55, f.s * ax, sa * rd, ca * rd); }
    if (i === 2) head = { y: y + sa * Rc, z: z + ca * Rc, d: dpt - 0.6 - rad - 0.1 }; }
  for (let i = 0; i < segs; i++) { const p = b0 + i * sides, q = p + sides; for (let n = 0; n < sides; n++) { const m2 = (n + 1) % sides; if (fl) { o.t(p + n, q + n, p + m2); o.t(q + n, q + m2, p + m2); } else { o.t(p + n, p + m2, q + n); o.t(q + n, p + m2, q + m2); } } }
  for (const [i, last] of [[0, false], [segs, true]]) { const p = b0 + i * sides; for (let n = 1; n < sides - 1; n++) { if (last === fl) o.t(p, p + n, p + n + 1); else o.t(p, p + n + 1, p + n); } }
  // the sleepy face: two closed eyes and a tiny smile, drawn just above the head (seen from either side of the comb)
  _c.setRGB(0.16, 0.05, 0.02);
  const arc = (cy, cz, rad, from, to, w) => { let prev = null; for (let k = 0; k <= 5; k++) { const a = from + (to - from) * k / 5, x = f.x - f.s * head.d;
    const i0 = o.v(x, head.y + cy + Math.sin(a) * (rad - w) - head.d * TILT, head.z + cz + Math.cos(a) * (rad - w), _c, 4, 0, f.s, 0, 0), i1 = o.v(x, head.y + cy + Math.sin(a) * (rad + w) - head.d * TILT, head.z + cz + Math.cos(a) * (rad + w), _c, 4, 0, f.s, 0, 0);
    if (prev) { o.t(prev[0], prev[1], i0); o.t(i0, prev[1], i1); o.t(prev[0], i0, prev[1]); o.t(i0, i1, prev[1]); } prev = [i0, i1]; } };
  arc(0.16, -0.3, 0.19, 1.15 * Math.PI, 1.85 * Math.PI, 0.055); arc(0.16, 0.3, 0.19, 1.15 * Math.PI, 1.85 * Math.PI, 0.055);
  arc(-0.17, 0, 0.16, 1.2 * Math.PI, 1.8 * Math.PI, 0.045);
}

// ---------------------------------------------------------------- material
export function combMaterial(envMap, uniforms) {
  const tx = waxTextures(256);
  // standard (not physical) shading: the comb fills most of the view inside the hive, so it must stay cheap on the GPU
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: tx.map, normalMap: tx.normal, normalScale: new THREE.Vector2(0.18, 0.18), roughness: 0.5, metalness: 0, envMap, envMapIntensity: 0.9 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; attribute float aG; varying float vS; varying float vK; varying float vG; varying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvK = aK; vG = aG; vS = sign(objectNormal.x); vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vS; varying float vK; varying float vG; varying vec3 vWp; uniform float uGlow; uniform vec3 uGlowCol; uniform float uTime;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  float kHoney = 1.0 - step(0.5, abs(vK - 1.0)), kPol = 1.0 - step(0.5, abs(vK - 2.0)), kPearl = 1.0 - step(0.5, abs(vK - 3.0)),
        kCap = 1.0 - step(0.5, abs(vK - 4.0)), kNec = 1.0 - step(0.5, abs(vK - 5.0)), kLiq = kHoney + kNec, kWax = 1.0 - step(0.5, vK);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = kWax * 0.4 + kLiq * 0.1 + kPol * 0.82 + kPearl * 0.3 + kCap * 0.85;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(mix(normal, nonPerturbedNormal, kLiq * 0.85 + kPearl * 0.7));
  float kFar = smoothstep(34.0, 90.0, length(vViewPosition));
  normal = normalize(mix(normal, normalize((viewMatrix * vec4(vS, 0.0, 0.0, 0.0)).xyz), kFar * 0.8));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.47, 0.085), kFar * 0.6);
  roughnessFactor = mix(roughnessFactor, 0.7, kFar);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    // warm light glowing through thin wax walls, amber depth glow inside honey, a faint pearl glow on larvae
    vec3 wax = diffuseColor.rgb * vec3(1.25, 0.9, 0.55) * vG * uGlow * (0.6 + 0.5 * (1.0 - nv)) * (kWax + kCap * 0.7);
    float slosh = 0.85 + 0.15 * sin(vWp.y * 0.7 + vWp.z * 0.5 + uTime * 0.35);
    // honey is juicy: deep amber at the edge, a golden heart, and a warm round highlight that stays put in the liquid
    vec3 honey = diffuseColor.rgb * vec3(1.5, 1.05, 0.5) * vG * (0.3 + 0.8 * nv * nv) * slosh * uGlow * (kHoney + kNec * 0.45);
    vec3 H0 = normalize(normalize(vViewPosition) + (viewMatrix * vec4(0.0, 0.75, 0.66, 0.0)).xyz);
    honey += vec3(1.0, 0.82, 0.5) * pow(max(dot(normal, H0), 0.0), 60.0) * kLiq * 0.75 * (1.0 - smoothstep(60.0, 130.0, length(vViewPosition)));
    vec3 pearl = diffuseColor.rgb * 0.34 * uGlow * kPearl;
    totalEmissiveRadiance += wax + honey + pearl; }`)
      ;
  };
  m.customProgramCacheKey = () => 'liv-bee-comb';
  return m;
}

// ---------------------------------------------------------------- build
// returns { group, chunks: [{ mesh, z0, z1, corr }], cellAt(face, kind, near) for placing targets }
export function buildComb(ctx, envMap, U) {
  const mat = combMaterial(envMap, U);
  const faces = [ { corr: 'A', x: -49 + H.CT / 2, s: 1, seed: 1 }, { corr: 'A', x: -H.CT / 2, s: -1, seed: 2 },
                  { corr: 'B', x: H.CT / 2, s: 1, seed: 3 }, { corr: 'B', x: 49 - H.CT / 2, s: -1, seed: 4 } ];
  const group = new THREE.Group(); group.name = 'comb';
  const chunks = [], found = {};
  const pale = [new THREE.Color(0xffd66a), new THREE.Color(0x9a5208)], worn = [new THREE.Color(0xf0ae44), new THREE.Color(0x70340a)];
  const nCh = Math.ceil((H.CZ0 - H.CZ1 + 12) / CHUNK);
  for (const f of faces) {
    const R0 = rng(77 + f.seed * 31), Z = faceZones(f.corr), outs = [];
    for (let c = 0; c < nCh; c++) outs.push(new Out());
    // old brood comb is darker (cocoons left behind); comb that only ever held honey stays pale
    TONE = (y, z, which, out) => { const old = Math.max(0, Math.min(1, 1.35 - Math.hypot((y - Z.yc) / Z.ry, (z - Z.zc) / Z.rz))); out.copy(pale[which]).lerp(worn[which], old); return 0.3 + 0.55 * fbm3(y * 0.025, z * 0.025, f.seed + 9); };
    for (let j = 0; ; j++) {
      const y = H.CY0 + R * 0.5 + j * 1.5 * R; if (y > H.CY1 - R * 0.3) break;
      for (let i = 0; ; i++) {
        const z = H.CZ0 + W * 0.3 - i * W - (j % 2) * W * 0.5; if (z < H.CZ1 - W * 0.3) break;
        const r = R0(); const kind = cellKind(f, y, z, r);
        const ci = Math.min(nCh - 1, Math.max(0, Math.floor((H.CZ0 + 6 - z) / CHUNK)));
        cell(outs[ci], f, y, z, kind, R0());
        // remember a few cells of each kind (for find targets), keyed by face
        const key = f.corr + f.s + kind; (found[key] || (found[key] = [])).push([f.x + f.s * 1.5, y, z]);
      }
    }
    outs.forEach((o, c) => { if (!o.n) return; const mesh = new THREE.Mesh(o.geo(), mat); mesh.name = 'comb' + f.corr + c; mesh.matrixAutoUpdate = false; group.add(mesh);
      chunks.push({ mesh, z0: H.CZ0 + 6 - c * CHUNK, z1: H.CZ0 + 6 - (c + 1) * CHUNK, corr: f.corr, face: f }); });
  }
  // nearest cell of a kind to a point, on the faces of a corridor
  function cellNear(corr, kind, p) { let best = null, bd = 1e9; for (const k in found) { if (!k.startsWith(corr) || !k.endsWith(kind)) continue;
      for (const q of found[k]) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < bd) { bd = d; best = q; } } } return best; }
  return { group, chunks, mat, cellNear, faces };
}

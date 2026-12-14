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
const POLLEN = [0xe8b020, 0xf08a1c, 0xd9c23a, 0xb86a26, 0x8f8a3c, 0xc84a2a, 0x7a5a8a, 0xe0d070, 0xa0743a].map(h => new THREE.Color(h));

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
class Out { constructor() { this.p = []; this.c = []; this.uv = []; this.k = []; this.g = []; this.i = []; this.n = 0; }
  v(x, y, z, col, k, g) { this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.uv.push(z * 0.11, y * 0.11); this.k.push(k); this.g.push(g); return this.n++; }
  t(a, b, c) { this.i.push(a, b, c); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 1)); g.setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 1));
    g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g; } }
const HXA = [...Array(6)].map((_, n) => Math.PI / 2 + n * Math.PI / 3);
const cos6 = HXA.map(Math.cos), sin6 = HXA.map(Math.sin);
const _c = new THREE.Color(), _c2 = new THREE.Color();
// ring of 6 at radius r, depth d (along -s from the face), center (y, z); returns first index
function ring(o, f, y, z, r, d, col, k, g) { const b = o.n; for (let n = 0; n < 6; n++) o.v(f.x - f.s * d, y + sin6[n] * r - d * TILT, z + cos6[n] * r, col, k, g); return b; }
function band(o, a, b, flip) { for (let n = 0; n < 6; n++) { const m = (n + 1) % 6; if (flip) { o.t(a + n, b + n, a + m); o.t(b + n, b + m, a + m); } else { o.t(a + n, a + m, b + n); o.t(b + n, a + m, b + m); } } }
function fan(o, a, c, flip) { for (let n = 0; n < 6; n++) { const m = (n + 1) % 6; if (flip) o.t(a + n, c, a + m); else o.t(a + n, a + m, c); } }

// one cell; f = { x (face plane), s (outward normal sign) }
function cell(o, f, y, z, kind, r, wax, glow) {
  const fl = f.s > 0;          // winding so faces point outward
  const dark = wax.dark;
  _c.copy(wax.rim); const a = ring(o, f, y, z, R + 0.02, 0, _c, 0, glow);
  const b = ring(o, f, y, z, R - T * 0.5, -0.22, _c, 0, glow);
  _c2.copy(wax.rim).lerp(wax.wall, 0.3); const c = ring(o, f, y, z, R - T, 0.25, _c2, 0, glow);
  band(o, a, b, fl); band(o, b, c, fl);
  // inner walls: lighter near the rim, darker deep down (baked occlusion); wall glow grows with depth (thin wax lit through).
  // A wax cap seals the cell mouth completely, and honey, nectar and bee bread hide the cell bottom, so those parts are
  // only built where they can be seen (saves about a third of the comb's triangles).
  const capped = kind === 'cappedHoney' || kind === 'cappedBrood', filled = kind === 'honey' || kind === 'nectar' || kind === 'pollen';
  if (!capped) {
    const c1 = ring(o, f, y, z, R - T, 0.25, _c2, 0, glow * 1.1);
    _c.copy(dark); const d1 = ring(o, f, y, z, R - T * 1.15, H.DEPTH, _c, 0, glow * 1.6);
    band(o, c1, d1, fl);
    if (!filled) { const ctr = o.v(f.x - f.s * (H.DEPTH + 1.0), y - (H.DEPTH + 1.0) * TILT, z, dark, 0, glow * 1.1); fan(o, d1, ctr, fl); }
  }
  // contents
  const rr = R - T * 1.1;
  if (kind === 'honey' || kind === 'nectar' || kind === 'pollen') {
    const lvl = kind === 'honey' ? 0.15 + r * 0.55 : kind === 'nectar' ? 0.55 + r * 0.3 : 0.45 + r * 0.25;     // depth of the surface from the rim
    const dpt = H.DEPTH * lvl, K = kind === 'honey' ? 1 : kind === 'nectar' ? 5 : 2;
    if (K === 1) _c.setHSL(0.085 + r * 0.02, 0.9, 0.2 + r * 0.12); else if (K === 5) _c.setHSL(0.13, 0.55, 0.55); else _c.copy(POLLEN[Math.floor(r * 97) % POLLEN.length]);
    const g = K === 2 ? 0 : 0.5 + 0.5 * (1 - lvl);
    const e = ring(o, f, y, z, rr, dpt - (K === 2 ? 0.1 : 0.45), _c, K, g * 0.4);                 // meniscus climbs the wall
    const m = ring(o, f, y, z, rr * 0.6, dpt - (K === 2 ? 0.25 : 0.05), _c, K, g * 0.8);
    const cc = o.v(f.x - f.s * dpt, y - dpt * TILT, z, _c, K, g); band(o, e, m, fl); fan(o, m, cc, fl);
  } else if (kind === 'cappedHoney' || kind === 'cappedBrood') {
    const brood = kind === 'cappedBrood';
    if (brood) _c.setHSL(0.08, 0.45, 0.32 + r * 0.08); else _c.setHSL(0.12, 0.38, 0.8 + r * 0.06);
    const K = brood ? 4 : 0, d0 = brood ? 0.35 : 0.5;
    const e = ring(o, f, y, z, R - T * 0.6, d0, _c, K, brood ? 0.15 : 0.35);
    const m = ring(o, f, y, z, R * 0.55, brood ? -0.35 : 0.42, _c, K, brood ? 0.2 : 0.4);
    const cc = o.v(f.x - f.s * (brood ? -0.6 : 0.36), y, z, _c, K, brood ? 0.2 : 0.4); band(o, e, m, fl); fan(o, m, cc, fl);
  } else if (kind === 'egg') {
    // a tiny white egg standing on end at the bottom of the cell
    _c.setRGB(0.92, 0.9, 0.84); const base = H.DEPTH + 0.4, L = 1.7, er = 0.32, b0 = o.n;
    for (let i = 0; i <= 3; i++) { const t = i / 3, rad = Math.sin(t * Math.PI) * er + 0.02, dd = base - t * L; for (let n = 0; n < 6; n++) o.v(f.x - f.s * dd, y - dd * TILT + sin6[n] * rad, z + cos6[n] * rad, _c, 3, 0.3); }
    for (let i = 0; i < 3; i++) { const p = b0 + i * 6, q = p + 6; for (let n = 0; n < 6; n++) { const m2 = (n + 1) % 6; if (fl) { o.t(p + n, p + m2, q + n); o.t(q + n, p + m2, q + m2); } else { o.t(p + n, q + n, p + m2); o.t(q + n, q + m2, p + m2); } } }
  } else if (kind === 'larva') {
    // royal-jelly pool plus a curled, segmented, pearly larva (bigger ones fill the cell bottom)
    const size = 0.35 + r * 0.6, dpt = H.DEPTH - 0.2;
    _c.setRGB(0.95, 0.93, 0.85); const e = ring(o, f, y, z, rr, dpt, _c, 3, 0.25); const cc = o.v(f.x - f.s * (dpt + 0.2), y - dpt * TILT, z, _c, 3, 0.25); fan(o, e, cc, fl);
    const Rc = rr * 0.62 * size + 0.4, tr = 0.55 + size * 0.95, segs = 7, sides = 5, b0 = o.n, ph = r * 6.283;
    for (let i = 0; i <= segs; i++) { const a = ph + (i / segs) * 5.2, bump = 1 + 0.12 * Math.cos(i * 3.1416 * 1.0), rad = tr * bump * (0.65 + 0.35 * Math.sin((i / segs) * Math.PI));
      const cy = Math.sin(a) * Rc, cz = Math.cos(a) * Rc; const ty = Math.cos(a), tz = -Math.sin(a);
      _c.setRGB(0.97, 0.95, 0.9 - 0.04 * (i % 2));
      for (let n = 0; n < sides; n++) { const q = n / sides * Math.PI * 2, ox = Math.cos(q) * rad, orad = Math.sin(q) * rad; const dd = dpt - tr - ox;
        o.v(f.x - f.s * dd, y - dd * TILT + cy + (cy / Rc) * orad, z + cz + (cz / Rc) * orad, _c, 3, 0.45); void ty; void tz; } }
    for (let i = 0; i < segs; i++) { const p = b0 + i * sides, q = p + sides; for (let n = 0; n < sides; n++) { const m2 = (n + 1) % sides; if (fl) { o.t(p + n, q + n, p + m2); o.t(q + n, q + m2, p + m2); } else { o.t(p + n, p + m2, q + n); o.t(q + n, p + m2, q + m2); } } }
  }
}

// ---------------------------------------------------------------- material
export function combMaterial(envMap, uniforms) {
  const tx = waxTextures(256);
  // standard (not physical) shading: the comb fills most of the view inside the hive, so it must stay cheap on the GPU
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: tx.map, normalMap: tx.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.5, metalness: 0, envMap, envMapIntensity: 0.9 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; attribute float aG; varying float vK; varying float vG; varying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvK = aK; vG = aG; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vK; varying float vG; varying vec3 vWp; uniform float uGlow; uniform vec3 uGlowCol; uniform float uTime;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  float kHoney = 1.0 - step(0.5, abs(vK - 1.0)), kPol = 1.0 - step(0.5, abs(vK - 2.0)), kPearl = 1.0 - step(0.5, abs(vK - 3.0)),
        kCap = 1.0 - step(0.5, abs(vK - 4.0)), kNec = 1.0 - step(0.5, abs(vK - 5.0)), kLiq = kHoney + kNec, kWax = 1.0 - step(0.5, vK);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = kWax * 0.42 + kLiq * 0.06 + kPol * 0.85 + kPearl * 0.2 + kCap * 0.78;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(mix(normal, nonPerturbedNormal, kLiq * 0.85 + kPearl * 0.7));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    // warm light glowing through thin wax walls, amber depth glow inside honey, a faint pearl glow on larvae
    vec3 wax = uGlowCol * vG * uGlow * (0.55 + 0.45 * (1.0 - nv)) * kWax;
    float slosh = 0.85 + 0.15 * sin(vWp.y * 0.7 + vWp.z * 0.5 + uTime * 0.35);
    vec3 honey = diffuseColor.rgb * vec3(1.6, 1.05, 0.45) * vG * (0.35 + 0.65 * nv) * slosh * uGlow * (kHoney + kNec * 0.5);
    vec3 pearl = vec3(0.95, 0.9, 0.82) * 0.08 * uGlow * kPearl;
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
  const waxPale = { rim: new THREE.Color(0xf3dc9a), wall: new THREE.Color(0xe6b85c), dark: new THREE.Color(0x5a3410) },
        waxOld = { rim: new THREE.Color(0xd9a45a), wall: new THREE.Color(0xb07028), dark: new THREE.Color(0x3a1e08) };
  const wax = { rim: new THREE.Color(), wall: new THREE.Color(), dark: new THREE.Color() };
  const nCh = Math.ceil((H.CZ0 - H.CZ1 + 12) / CHUNK);
  for (const f of faces) {
    const R0 = rng(77 + f.seed * 31), Z = faceZones(f.corr), outs = [];
    for (let c = 0; c < nCh; c++) outs.push(new Out());
    for (let j = 0; ; j++) {
      const y = H.CY0 + R * 0.5 + j * 1.5 * R; if (y > H.CY1 - R * 0.3) break;
      for (let i = 0; ; i++) {
        const z = H.CZ0 + W * 0.3 - i * W - (j % 2) * W * 0.5; if (z < H.CZ1 - W * 0.3) break;
        const r = R0(); const kind = cellKind(f, y, z, r);
        // old brood comb is darker (cocoons left behind); comb that only ever held honey stays pale
        const dB = Math.hypot((y - Z.yc) / Z.ry, (z - Z.zc) / Z.rz), old = Math.max(0, Math.min(1, 1.35 - dB));
        wax.rim.copy(waxPale.rim).lerp(waxOld.rim, old); wax.wall.copy(waxPale.wall).lerp(waxOld.wall, old); wax.dark.copy(waxPale.dark).lerp(waxOld.dark, old);
        const glow = 0.35 + 0.65 * fbm3(y * 0.02, z * 0.02, f.seed + 9);
        const ci = Math.min(nCh - 1, Math.max(0, Math.floor((H.CZ0 + 6 - z) / CHUNK)));
        cell(outs[ci], f, y, z, kind, R0(), wax, glow);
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

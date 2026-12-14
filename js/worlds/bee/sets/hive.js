// The hive box: a weathered, painted wooden beehive standing on a stand above the meadow. Outside: white paint worn
// through to silver wood. Inside: raw pine smeared with propolis, frame bars, the inner cover, plain comb sheets
// beyond the two corridors, and the bright entrance slot.
import * as THREE from 'three';
import { HIVE } from '../path.js';
import { woodTextures, hexFarTextures, waxTextures } from '../tex.js';

const H = HIVE;
// box faces with world-scaled uv (grain runs along the longer side); pick(nx,ny,nz,cx,cy,cz) -> bucket index
class Buckets { constructor(n) { this.b = [...Array(n)].map(() => ({ p: [], nm: [], uv: [], c: [], i: [], n: 0 })); }
  quad(k, P, N, UV, col) { const o = this.b[k]; for (let j = 0; j < 4; j++) { o.p.push(...P[j]); o.nm.push(...N); o.uv.push(...UV[j]); o.c.push(...col[j]); }
    o.i.push(o.n, o.n + 1, o.n + 2, o.n, o.n + 2, o.n + 3); o.n += 4; }
  geo(k) { const o = this.b[k]; if (!o.n) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setIndex(o.i); g.computeBoundingSphere(); return g; } }
// ao(x,y,z) -> brightness 0..1 baked into vertex color
function box(B, x0, x1, y0, y1, z0, z1, pick, s = 60, ao = () => 1, uvRot = false) {
  const F = [ [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]], [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
    [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]], [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
    [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]] ];
  for (const [N, P] of F) {
    const cx = (P[0][0] + P[2][0]) / 2, cy = (P[0][1] + P[2][1]) / 2, cz = (P[0][2] + P[2][2]) / 2, k = pick(N, cx, cy, cz); if (k < 0) continue;
    // in-plane axes: choose the two coordinates that vary
    const UV = P.map(p => { let a, b; if (N[0]) { a = p[2]; b = p[1]; } else if (N[1]) { a = p[0]; b = p[2]; } else { a = p[0]; b = p[1]; }
      const sp = [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)]; const vertGrain = N[1] === 0 && sp[1] > Math.max(N[0] ? sp[2] : sp[0], 1) * 1.5;
      if (uvRot || vertGrain) [a, b] = [b, a]; return [a / s, b / s]; });
    const col = P.map(p => { const v = ao(p[0], p[1], p[2]); return [v, v, v]; });
    B.quad(k, P, N, UV, col);
  }
}
const inside = (x, y, z) => Math.abs(x) < 200 - H.WT + 0.01 && z < -H.WT + 0.01 && z > H.ZB + H.WT - 0.01 && y > -0.01 && y < H.H2 + 0.01;

export function buildHive(ctx, envOut, envIn) {
  const group = new THREE.Group(); group.name = 'hive';
  const paintT = woodTextures(512, 1, 5), rawT = woodTextures(512, 0, 9), hexT = hexFarTextures(128), waxT = waxTextures(128);
  const painted = new THREE.MeshStandardMaterial({ map: paintT.map, normalMap: paintT.normal, roughnessMap: paintT.rough, roughness: 1, metalness: 0, vertexColors: true, envMap: envOut, envMapIntensity: 0.7, normalScale: new THREE.Vector2(1.2, 1.2) });
  const raw = new THREE.MeshStandardMaterial({ map: rawT.map, normalMap: rawT.normal, roughnessMap: rawT.rough, roughness: 1, metalness: 0, vertexColors: true, envMap: envIn, envMapIntensity: 0.6 });
  const combFar = new THREE.MeshStandardMaterial({ map: hexT.map, normalMap: hexT.normal, color: 0xd9a050, roughness: 0.5, metalness: 0, vertexColors: true, envMap: envIn, envMapIntensity: 0.5, emissive: 0x3a1a04, emissiveIntensity: 0.6 });
  const B = new Buckets(3);   // 0 painted outside, 1 raw inside, 2 far comb
  const outer = (N, cx, cy, cz) => inside(cx + N[0], cy + N[1], cz + N[2]) ? 1 : 0;
  // interior occlusion: darker toward the floor corners and far from the entrance
  const aoIn = (x, y, z) => 0.45 + 0.55 * Math.min(1, (y + 8) / 80) * (0.55 + 0.45 * Math.min(1, (z + 420) / 400)) * (0.7 + 0.3 * (1 - Math.abs(x) / 200));
  const aoOut = (x, y) => 0.75 + 0.25 * Math.min(1, (y + 40) / 120);
  const ao = (x, y, z) => inside(x * 0.999, y, z) || (Math.abs(x) <= 181.5 && z < -18 && z > -386 && y >= -0.5 && y < 351) ? aoIn(x, y, z) : aoOut(x, y);
  const HX = 200, WT = H.WT, ZB = H.ZB;
  // bottom board with landing board in front
  box(B, -HX, HX, -22, 0, ZB, -WT, outer, 60, ao); box(B, -HX, HX, -22, 0, -WT, H.LAND, () => 0, 60, ao);
  // front wall around the entrance slot
  box(B, -HX, HX, H.ENT_H, H.H1 - 0.6, -WT, 0, outer, 60, ao);
  box(B, -HX, -H.ENT_W, 0, H.ENT_H, -WT, 0, outer, 60, ao); box(B, H.ENT_W, HX, 0, H.ENT_H, -WT, 0, outer, 60, ao);
  // side and back walls (brood box), then the second box with a seam groove between them
  for (const [y0, y1] of [[0, H.H1 - 0.6], [H.H1 + 0.6, H.H2]]) {
    box(B, -HX, -HX + WT, y0, y1, ZB, -WT, outer, 60, ao); box(B, HX - WT, HX, y0, y1, ZB, -WT, outer, 60, ao);
    box(B, -HX + WT, HX - WT, y0, y1, ZB, ZB + WT, outer, 60, ao);
    if (y0 > 0) box(B, -HX, HX, y0, y1, -WT, 0, outer, 60, ao);
  }
  box(B, -HX, HX, H.H1 - 0.6, H.H1 + 0.6, ZB + 1.5, -1.5, (N) => (N[1] ? -1 : 0), 60, () => 0.25);       // the dark seam line
  // hand grips: shallow dark recesses cut into each side
  for (const sx of [-1, 1]) for (const yc of [120, 295]) box(B, sx * HX - (sx > 0 ? 0.5 : -0.5) - (sx > 0 ? 0 : 0), sx * HX + (sx > 0 ? 0.2 : -0.2), yc - 7, yc + 7, -250, -150, (N) => (N[0] * sx > 0 ? 0 : -1), 60, () => 0.35);
  // outer cover (overhangs), stand legs into the haze
  box(B, -HX - 12, HX + 12, H.H2, H.H2 + 22, ZB - 12, 12, outer, 60, (x, y) => (y < H.H2 + 1 ? 0.5 : 0.95));
  for (const [x, z] of [[-170, 40], [170, 40], [-170, -370], [170, -370]]) box(B, x - 22, x + 22, H.GROUND - 30, -22, z - 22, z + 22, () => 0, 60, (xx, y) => 0.5 + 0.5 * Math.min(1, (y - H.GROUND) / 300), true);
  box(B, -195, 195, -60, -22, 20, 60, () => 0, 60, () => 0.6); box(B, -195, 195, -60, -22, -390, -350, () => 0, 60, () => 0.6);
  // inner cover (ceiling over the brood box)
  box(B, -HX + WT, HX - WT, H.H1 - 1.0, H.H1 + 8, ZB + WT, -WT, () => 1, 60, ao);
  // frames: top bars, front and back end bars, bottom bars (raw wood)
  for (let k = H.KMIN; k <= H.KMAX; k++) {
    const x = k * H.P, hw = 13.5;
    box(B, x - hw, x + hw, H.CY1, H.CY1 + H.TOP, ZB + WT - 0.5, -WT + 0.5, () => 1, 60, ao);
    box(B, x - hw, x + hw, H.CY0 - H.BOT, H.CY0 + 1.2, H.CZ1 + 5.4, H.CZ0 - 5.4, () => 1, 60, ao);
    box(B, x - hw, x + hw, H.CY0 - H.BOT, H.CY1, H.CZ0 - 5.4, H.CZ0 + H.BAR, () => 1, 60, ao, true);
    box(B, x - hw, x + hw, H.CY0 - H.BOT, H.CY1, H.CZ1 - H.BAR, H.CZ1 + 5.4, () => 1, 60, ao, true);
    // plain comb sheets for the combs the rider never flies beside (and the backs of the outer hero combs)
    const far = (x0, x1) => box(B, x0, x1, H.CY0, H.CY1, H.CZ1, H.CZ0, (N) => (N[0] ? 2 : -1), 1, (xx, y, z) => 0.6 + 0.4 * Math.min(1, (y - 20) / 60));
    if (Math.abs(k) >= 2) far(x - H.CT / 2, x + H.CT / 2);
    if (k === -1) far(x - H.CT / 2, x + H.CT / 2 - 11.6);
    if (k === 1) far(x - H.CT / 2 + 11.6, x + H.CT / 2);
  }
  // far comb uv: one hex tile = sqrt(3) R across, 3 R tall
  const gFar = B.geo(2); { const p = gFar.attributes.position, uv = gFar.attributes.uv; const tw = Math.sqrt(3) * H.R, th = 3 * H.R; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / tw, p.getY(i) / th); }
  const meshes = { painted: new THREE.Mesh(B.geo(0), painted), raw: new THREE.Mesh(B.geo(1), raw), far: new THREE.Mesh(gFar, combFar) };
  for (const k in meshes) { meshes[k].matrixAutoUpdate = false; meshes[k].name = 'hive-' + k; group.add(meshes[k]); }
  void waxT;
  return { group, meshes, mats: { painted, raw, combFar } };
}

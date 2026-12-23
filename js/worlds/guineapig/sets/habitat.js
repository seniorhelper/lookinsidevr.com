// The dream habitat: a roomy grid-and-tray cage (the kind many owners build from wire grid panels and a plastic tray),
// lined with fleece and laid out as a playground that rises in front of the rider at the stop: a fleece forest and a
// raised wheatgrass planter close by, a clear tunnel the rider rides through, a cardboard castle, willow balls, a stick
// bridge, a dig box of paper shreds, a row of hideys, and at the back a wooden hay loft (grip-rung ramps, low rails,
// overflowing hay rack, water bottle with a slow drip, cuddle cup) under a string of steady warm lights.
import * as THREE from 'three';
import { HAB, LOFT } from '../path.js';
import { merge, tint, roundBox, printedFleece, fleeceNormal, ss, lerp, woodTextures, cardboardTextures, willowTextures } from '../tex.js';
import { strandGeo, HAY_COLS } from './home.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const PI = Math.PI;

export function buildHabitat(ctx, { R, envMap, pathD, uTime, mats }) {
  const group = new THREE.Group(); group.name = 'habitat';
  const out = { group, finds: [], anchors: {}, updaters: [] };
  const { x0, x1, z0, z1, tray } = HAB, FY = 0.3;
  /* ---------- tray (corrugated plastic) with door gaps ---------- */
  {
    const parts = [], bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g); };
    bx(x1 - x0, 0.25, z1 - z0, (x0 + x1) / 2, 0.125, (z0 + z1) / 2);
    bx(-4.5 - x0, tray, 0.25, (x0 - 4.5) / 2, tray / 2, z0); bx(x1 - 4.5, tray, 0.25, (x1 + 4.5) / 2, tray / 2, z0);   // north wall, door gap x -4.5..4.5
    bx(x1 - x0, tray, 0.25, (x0 + x1) / 2, tray / 2, z1);
    bx(0.25, tray, z1 - z0, x1, tray / 2, (z0 + z1) / 2);
    bx(0.25, tray, 33 - z0, x0, tray / 2, (z0 + 33) / 2); bx(0.25, tray, z1 - 41, x0, tray / 2, (z1 + 41) / 2);           // west wall, tunnel gap z 33..41
    const g = merge(parts.map(q => tint(q, 0xffffff)));
    const m = new THREE.MeshStandardMaterial({ color: 0xa9c7ea, roughness: 0.45, envMap, envMapIntensity: 0.6 });
    // fine flutes of corrugated plastic
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.93 + 0.07 * smoothstep(0.2, 0.8, abs(sin((vWp.x + vWp.z) * 7.0)));'); };
    m.customProgramCacheKey = () => 'gp-coro';
    group.add(new THREE.Mesh(g, m));
  }
  /* ---------- fleece liner (bright print) ---------- */
  const fleN = fleeceNormal();
  {
    const tex = printedFleece(['#5fb0c4', '#f39ab8', '#ffd25e', '#8fd18a', '#b8a0f0', '#ffffff'], R, 22); tex.repeat.set(7, 6); fleN.repeat.set(9, 8);
    const g = new THREE.PlaneGeometry(x1 - x0 - 0.6, z1 - z0 - 0.6, 30, 24); g.rotateX(-PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.04 * Math.sin(p.getX(i) * 0.7) * Math.sin(p.getZ(i) * 0.5));
    g.computeVertexNormals();
    const m = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.95, sheen: 1, sheenColor: new THREE.Color(0.5, 0.5, 0.55), sheenRoughness: 0.6, normalMap: fleN, normalScale: new THREE.Vector2(1.0, 1.0), envMap, envMapIntensity: 0.2 });
    const liner = new THREE.Mesh(g, m); liner.position.set((x0 + x1) / 2, FY - 0.02, (z0 + z1) / 2); group.add(liner);
  }
  /* ---------- wire grid walls (thin coated wires, one instanced draw) ---------- */
  {
    const wire = new THREE.CylinderGeometry(0.06, 0.06, 1, 6, 1, true);
    const m = new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.35, metalness: 0.6, envMap, envMapIntensity: 0.9 });
    const list = [], P = 0.9, GH = HAB.grid + 0.3;
    const gap = (x, z, y) => (z < z0 + 0.5 && Math.abs(x) < 4.5) || (x < x0 + 0.5 && z > 33 && z < 41 && y < 7.2);
    const side = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / P), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let i = 0; i <= n; i++) { const x = ax + dx * i * P, z = az + dz * i * P; let ya = 0; while (ya < GH) { let yb = ya; while (yb < GH && !gap(x, z, yb + 0.05)) yb += 0.25; if (yb > ya + 0.3) list.push([x, (ya + yb) / 2, z, yb - ya, 0, true]); ya = yb + 0.25; while (ya < GH && gap(x, z, ya)) ya += 0.25; } }
      for (let r = 1; r <= Math.round(GH / P); r++) { const y = r * P - 0.2; let s = 0; while (s < len) { let e = s; while (e < len && !gap(ax + dx * e, az + dz * e, y)) e += 0.3; if (e > s + 0.4) list.push([ax + dx * (s + e) / 2, y, az + dz * (s + e) / 2, e - s, Math.atan2(dz, dx), false]); s = e + 0.3; while (s < len && gap(ax + dx * s, az + dz * s, y)) s += 0.3; } } };
    side(x0, z0, x1, z0); side(x1, z0, x1, z1); side(x1, z1, x0, z1); side(x0, z1, x0, z0);
    const im = new THREE.InstancedMesh(wire, m, list.length);
    list.forEach(([x, y, z, len, yaw, vert], i) => { if (vert) _q.identity(); else _q.setFromEuler(_e.set(0, -yaw, PI / 2)); _m.compose(_v.set(x, y, z), _q, _s.set(1, len, 1)); im.setMatrixAt(i, _m); });
    group.add(im);
  }
  return finishHabitat(ctx, { R, envMap, pathD, uTime, mats, group, out, fleN, FY });
}

// (split for readability) the playground: loft and ramps, clear tunnel, fleece forest, planter, castle, willow, bridge,
// dig box, hideys, hay rack, bottle, cuddle cup, steady fairy lights, contact shadows
function finishHabitat(ctx, { R, envMap, pathD, uTime, mats, group, out, fleN, FY }) {
  const LY = HAB.loftY, LF = LOFT;
  const wt = woodTextures(R), cb = cardboardTextures(R), wl = willowTextures();
  wt.map.repeat.set(2, 1); wt.normal.repeat.set(2, 1);
  const wood = new THREE.MeshStandardMaterial({ map: wt.map, normalMap: wt.normal, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.62, envMap, envMapIntensity: 0.45, vertexColors: true });
  const card = new THREE.MeshStandardMaterial({ map: cb.map, normalMap: cb.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.92, envMap, envMapIntensity: 0.25, vertexColors: true });
  const willow = new THREE.MeshStandardMaterial({ map: wl.map, normalMap: wl.normal, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, envMap, envMapIntensity: 0.3 });
  wl.map.repeat.set(4, 2); wl.normal.repeat.set(4, 2);
  const shadows = [], blob = (x, z, w, d, rot = 0, y = FY + 0.03) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-PI / 2); g.rotateY(rot); g.translate(x, y, z); shadows.push(g); };
  const woodParts = [], cardParts = [];
  // box with uvs scaled so the wood grain runs along its longest side and is not stretched
  const wbox = (w, h, d, x, y, z, col = 0xffffff, list = woodParts, rz = 0, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, dims = [w, h, d].sort((a, b) => b - a), L = dims[0], M = dims[1];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 6, uv.getY(i) * M / 3 + (x * 0.13) % 1);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); list.push(tint(g, col)); return g; };

  /* ---------- the hay loft and its two ramps (grip rungs, low side rails) ---------- */
  {
    const cx = (LF.x0 + LF.x1) / 2, cz = (LF.z0 + LF.z1) / 2, lw = LF.x1 - LF.x0, ld = LF.z1 - LF.z0;
    for (let k = 0; k < 7; k++) wbox(lw, 0.4, ld / 7 - 0.1, cx, LY - 0.2, LF.z0 + (k + 0.5) * ld / 7, k % 2 ? 0xead2b4 : 0xffffff);   // planks run along x, grain along each plank
    for (const [x, z] of [[LF.x0 + 0.4, LF.z0 + 0.4], [LF.x1 - 0.4, LF.z0 + 0.4], [LF.x0 + 0.4, LF.z1 - 0.4], [LF.x1 - 0.4, LF.z1 - 0.4], [cx, LF.z0 + 0.4], [cx, LF.z1 - 0.4]]) { wbox(0.7, LY - FY - 0.4, 0.7, x, (LY + FY - 0.4) / 2, z, 0xd9c09a); blob(x, z, 2.2, 2.2); }
    // low rails with posts; openings where the ramps meet the loft
    const rail = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0); const g = new THREE.BoxGeometry(len, 0.22, 0.22); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 6);
      g.rotateY(-a); g.translate((x0 + x1) / 2, LY + 1.0, (z0 + z1) / 2); woodParts.push(tint(g, 0xe8d2b0)); const n = Math.max(1, Math.round(len / 1.6));
      for (let k = 0; k <= n; k++) wbox(0.2, 1.0, 0.2, lerp(x0, x1, k / n), LY + 0.5, lerp(z0, z1, k / n), 0xe8d2b0); };
    rail(LF.x0, LF.z0, -0.2, LF.z0); rail(4.2, LF.z0, LF.x1, LF.z0); rail(LF.x1, LF.z0, LF.x1, LF.z1); rail(LF.x0, LF.z1, LF.x1, LF.z1); rail(LF.x0, LF.z0, LF.x0, 39.2); rail(LF.x0, 43.8, LF.x0, LF.z1);
    // ramps: (from floor) up along +z at x = 2, and down along -x at z = 41.5
    const ramp = (x0, z0, x1, z1, ya, yb) => { const run = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(yb - ya, run), len = Math.hypot(run, yb - ya), yaw = Math.atan2(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, my = (ya + yb) / 2;
      const put = (g, side, up) => { g.rotateX(-ang); g.translate(side, up, 0); g.rotateY(yaw); g.translate(mx, my, mz); return g; };
      { const g = new THREE.BoxGeometry(4.2, 0.3, len); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.7, uv.getY(i) * len / 6); woodParts.push(tint(put(g, 0, -0.18), 0xffffff)); }
      for (let k = 1; k < Math.floor(len / 0.6); k++) { const g = new THREE.BoxGeometry(3.9, 0.16, 0.2); g.translate(0, 0.05, -len / 2 + k * 0.6); woodParts.push(tint(put(g, 0, 0), 0xc99a62)); }
      for (const sd of [-1, 1]) { const g = new THREE.BoxGeometry(0.22, 0.55, len); g.translate(0, 0.25, 0); woodParts.push(tint(put(g, sd * 2.1, 0), 0xe0c8a0)); }
      blob(mx, mz, 5.5, run + 2, yaw); };
    ramp(2, 27.5, 2, LF.z0, FY, LY); ramp(LF.x0, 41.5, -16.5, 41.5, LY, FY);
    blob(cx, cz, lw + 2, ld + 2, 0, FY + 0.02);
  }
  /* ---------- the clear tunnel the rider rides through (Fluffles runs alongside, outside) ---------- */
  {
    const TZ0 = 17.6, TZ1 = 26.6, TR = 2.55, cy = FY + TR - 0.02;
    const tg = new THREE.CylinderGeometry(TR, TR, TZ1 - TZ0, 40, 1, true); tg.rotateX(PI / 2); tg.translate(2, cy, (TZ0 + TZ1) / 2);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xd8eeff, roughness: 0.03, transparent: true, opacity: 0.22, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMap, envMapIntensity: 1.6 });
    group.add(new THREE.Mesh(tg, glass));
    const ribs = []; for (let z = TZ0; z <= TZ1 + 0.01; z += 2.25) { const r = new THREE.TorusGeometry(TR + 0.05, z === TZ0 || z > TZ1 - 0.1 ? 0.22 : 0.09, 8, 40); r.translate(2, cy, z); ribs.push(r); }
    group.add(new THREE.Mesh(merge(ribs, ['position', 'normal']), new THREE.MeshPhysicalMaterial({ color: 0x8fd3f0, roughness: 0.25, clearcoat: 0.6, envMap, envMapIntensity: 0.9 })));
    blob(2, (TZ0 + TZ1) / 2, 6.5, TZ1 - TZ0 + 1.5);
    out.anchors.clearTube = { x: 2, z0: TZ0, z1: TZ1 };
  }
  /* ---------- fleece forest: strips hanging from a frame; they part around the rider as you pass ---------- */
  const riderU = { value: new THREE.Vector3(0, -100, 0) }; out.riderU = riderU;
  {
    const F = { x0: 3.4, x1: 11, z0: 12.2, z1: 19, y: 7.4 };
    const frame = [], bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); frame.push(tint(g, 0xffffff)); };
    for (const [x, z] of [[F.x0, F.z0], [F.x1, F.z0], [F.x0, F.z1], [F.x1, F.z1]]) bx(0.3, F.y, 0.3, x, F.y / 2 + FY, z);
    bx(F.x1 - F.x0, 0.3, 0.3, (F.x0 + F.x1) / 2, F.y + FY, F.z0); bx(F.x1 - F.x0, 0.3, 0.3, (F.x0 + F.x1) / 2, F.y + FY, F.z1);
    for (let k = 0; k <= 8; k++) bx(0.12, 0.12, F.z1 - F.z0, F.x0 + (F.x1 - F.x0) * k / 8, F.y + FY, (F.z0 + F.z1) / 2);
    group.add(new THREE.Mesh(merge(frame), new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.4, envMap, envMapIntensity: 0.6, vertexColors: true })));
    const strip = new THREE.PlaneGeometry(0.55, 1, 1, 10); strip.translate(0, -0.5, 0);
    const cols = [0xf6a6c1, 0x9fd3f2, 0xfde58a, 0xb6e8b0, 0xcdb4f5, 0xffc48f, 0x8ad1c9, 0xff9fb0].map(c => new THREE.Color(c));
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0.7, 0.7, 0.7), sheenRoughness: 0.5, side: THREE.DoubleSide, envMap, envMapIntensity: 0.3, normalMap: fleN, normalScale: new THREE.Vector2(0.9, 0.9) });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.uniforms.uRider = riderU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uRider;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { float k = -position.y; vec2 base = instanceMatrix[3].xz; float ph = base.x * 0.7 + base.y * 0.53;
          transformed.x += k * k * 0.1 * sin(uTime * 0.6 + ph); transformed.z += k * k * 0.07 * sin(uTime * 0.47 + ph * 1.3);
          // part around the rider: the lower part of each strip swings away (in world space, so undo the instance yaw)
          vec2 d = base - uRider.xz; float dl = length(d) + 1e-3; float push = smoothstep(3.4, 0.9, dl) * 2.4 * pow(k, 1.4);
          vec2 wpush = d / dl * push; mat2 iy = mat2(instanceMatrix[0].x, instanceMatrix[2].x, instanceMatrix[0].z, instanceMatrix[2].z);
          vec2 lp = iy * wpush; transformed.x += lp.x; transformed.z += lp.y; transformed.y += push * 0.25 * k; }`); };
    m.customProgramCacheKey = () => 'gp-forest2';
    const pts = []; for (let i = 0; i < 900 && pts.length < 120; i++) { const x = F.x0 + 0.4 + R() * (F.x1 - F.x0 - 0.8), z = F.z0 + 0.4 + R() * (F.z1 - F.z0 - 0.8); if (pathD(x, z) < 0.5) continue; pts.push([x, z]); }
    const im = new THREE.InstancedMesh(strip, m, pts.length);
    pts.forEach(([x, z], i) => { const len = 4.4 + R() * 1.6; _q.setFromEuler(_e.set(0, R() * PI, 0)); _m.compose(_v.set(x, F.y + FY - 0.1, z), _q, _s.set(1, len, 1)); im.setMatrixAt(i, _m); im.setColorAt(i, cols[(R() * cols.length) | 0]); });
    im.frustumCulled = false; group.add(im); out.finds.push(['forest', (F.x0 + F.x1) / 2, 4, (F.z0 + F.z1) / 2, 4]);
  }
  /* ---------- raised wheatgrass planter beside the path, grass at the rider's eye level ---------- */
  {
    const P = { x: -3.7, z: 11.2, w: 3.2, d: 4.6, top: 1.55 };
    wbox(P.w, 1.1, P.d, P.x, P.top - 0.55, P.z, 0xf0dcc0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) wbox(0.45, P.top - 1.1 - FY + 0.05, 0.45, P.x + sx * (P.w / 2 - 0.3), (P.top - 1.1 + FY) / 2, P.z + sz * (P.d / 2 - 0.3), 0xd8bf98);
    blob(P.x, P.z, P.w + 2, P.d + 2);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(P.w - 0.3, 0.1, P.d - 0.3), new THREE.MeshStandardMaterial({ color: 0x4a3224, roughness: 1 })); soil.position.set(P.x, P.top + 0.02, P.z); group.add(soil);
    const bl = new THREE.PlaneGeometry(0.07, 1, 1, 4); bl.translate(0, 0.5, 0); { const p = bl.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * 0.85)); p.setZ(i, y * y * 0.18); } } bl.computeVertexNormals();
    const gm = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55, envMap, envMapIntensity: 0.4 });
    gm.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.12;'); }; gm.customProgramCacheKey = () => 'gp-wheat';
    const n = 1100, im = new THREE.InstancedMesh(bl, gm, n), gc = [0x5fae3a, 0x6dbb44, 0x4f9a30, 0x7cc452, 0x88c95a].map(c => new THREE.Color(c));
    for (let i = 0; i < n; i++) { const x = P.x + (R() - 0.5) * (P.w - 0.4), z = P.z + (R() - 0.5) * (P.d - 0.4); _q.setFromEuler(_e.set((R() - 0.5) * 0.3, R() * 6.3, (R() - 0.5) * 0.3)); _m.compose(_v.set(x, P.top + 0.05, z), _q, _s.set(1, 1.1 + R() * 0.9, 1)); im.setMatrixAt(i, _m); im.setColorAt(i, gc[(R() * gc.length) | 0]); }
    group.add(im);
  }
  /* ---------- cardboard castle: arched doors, four towers, crenellated top ---------- */
  const CS = { x: -6.6, z: 25.2, s: 6.4, h: 4.6 };
  {
    const half = CS.s / 2;
    const archWall = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.lineTo(-w / 2, 0);
      const hole = new THREE.Path(); hole.moveTo(-1.25, 0.05); hole.lineTo(1.25, 0.05); hole.lineTo(1.25, 1.7); hole.absarc(0, 1.7, 1.25, 0, PI, false); hole.lineTo(-1.25, 0.05); sh.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: false }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7 + 0.5, uv.getY(i) / 6 * 0.94); return g.index ? g.toNonIndexed() : g; };
    const front = archWall(CS.s, CS.h); front.translate(CS.x, FY, CS.z - half);                       // faces the rider (north)
    const east = archWall(CS.s, CS.h); east.rotateY(PI / 2); east.translate(CS.x + half, FY, CS.z);
    cardParts.push(tint(front, 0xffffff), tint(east, 0xffffff));
    wbox(CS.s, CS.h, 0.18, CS.x, FY + CS.h / 2, CS.z + half, 0xffffff, cardParts); wbox(0.18, CS.h, CS.s, CS.x - half, FY + CS.h / 2, CS.z, 0xffffff, cardParts);
    wbox(CS.s - 0.3, 0.15, CS.s - 0.3, CS.x, FY + CS.h - 0.1, CS.z, 0xd9c0a0, cardParts);
    // crenellations along the four walls
    for (let k = 0; k < 5; k++) { const t = -half + 0.6 + k * (CS.s - 1.2) / 4;
      wbox(0.7, 0.75, 0.2, CS.x + t, FY + CS.h + 0.37, CS.z - half, 0xffffff, cardParts); wbox(0.7, 0.75, 0.2, CS.x + t, FY + CS.h + 0.37, CS.z + half, 0xffffff, cardParts);
      wbox(0.2, 0.75, 0.7, CS.x - half, FY + CS.h + 0.37, CS.z + t, 0xffffff, cardParts); wbox(0.2, 0.75, 0.7, CS.x + half, FY + CS.h + 0.37, CS.z + t, 0xffffff, cardParts); }
    // towers (rolled cardboard tubes) with their own merlons
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const tx = CS.x + sx * half, tz = CS.z + sz * half, th = CS.h + 1.4;
      const c = new THREE.CylinderGeometry(1.05, 1.05, th, 20, 1, false); const uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.1, uv.getY(i) * 0.94); c.translate(tx, FY + th / 2, tz); cardParts.push(tint(c, 0xf4e6d2));
      for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; wbox(0.5, 0.6, 0.18, tx + Math.cos(a) * 0.92, FY + th + 0.3, tz + Math.sin(a) * 0.92, 0xf4e6d2, cardParts).rotateY(0); }
      blob(tx, tz, 3, 3); }
    // the dark inside seen through the arches
    const inside = new THREE.Mesh(new THREE.BoxGeometry(CS.s - 0.5, CS.h - 0.2, CS.s - 0.5), new THREE.MeshBasicMaterial({ color: 0x2a1c12, side: THREE.BackSide })); inside.position.set(CS.x, FY + CS.h / 2, CS.z); group.add(inside);
    blob(CS.x, CS.z, CS.s + 3, CS.s + 3);
    out.anchors.castleDoor = new THREE.Vector3(CS.x + 1.2, FY, CS.z - half - 2.6); out.anchors.castleIn = new THREE.Vector3(CS.x, FY, CS.z + 0.8);
    out.finds.push(['castle', CS.x, FY + 3, CS.z, 4.2]);
  }
  /* ---------- willow balls and a stick bridge ---------- */
  {
    const balls = []; for (const [x, z, r] of [[-1.9, 18.4, 1.35], [-5.4, 28.6, 0.95], [7.4, 29.2, 1.1]]) { const g = new THREE.SphereGeometry(r, 24, 16); g.translate(x, FY + r, z); balls.push(g); blob(x, z, r * 2.6, r * 2.6); }
    // a woven igloo hidey (half dome) in the row of hideys
    { const g = new THREE.SphereGeometry(2.4, 28, 12, 0, PI * 2, 0, PI / 2); g.scale(1, 0.85, 1); g.translate(18.6, FY, 19); balls.push(g); blob(18.6, 19, 6, 6); }
    group.add(new THREE.Mesh(merge(balls, ['position', 'normal', 'uv']), willow));
    // stick bridge: a row of round sticks on two cords, bowed into an arch
    const sticks = []; for (let k = 0; k < 15; k++) { const t = k / 14, z = 26.4 + t * 5.4, y = FY + 0.15 + Math.sin(t * PI) * 1.6; const c = new THREE.CylinderGeometry(0.17, 0.17, 3.2, 8); c.rotateZ(PI / 2); c.rotateX(Math.cos(t * PI) * 0.55); c.translate(-15.5, y, z); sticks.push(tint(c, R() < 0.5 ? 0x8a6a48 : 0x9c7a52)); }
    group.add(new THREE.Mesh(merge(sticks, ['position', 'normal', 'uv', 'color']), wood)); blob(-15.5, 29.1, 4.5, 7);
  }
  /* ---------- dig box with paper shreds ---------- */
  {
    const D = { x: 9.6, z: 23.6, w: 4.6, d: 3.6, h: 1.5 };
    wbox(D.w, 0.12, D.d, D.x, FY + 0.06, D.z, 0xffffff, cardParts);
    wbox(D.w, D.h, 0.12, D.x, FY + D.h / 2, D.z - D.d / 2, 0xffffff, cardParts); wbox(D.w, D.h, 0.12, D.x, FY + D.h / 2, D.z + D.d / 2, 0xffffff, cardParts);
    wbox(0.12, D.h, D.d, D.x - D.w / 2, FY + D.h / 2, D.z, 0xffffff, cardParts); wbox(0.12, D.h, D.d, D.x + D.w / 2, FY + D.h / 2, D.z, 0xffffff, cardParts);
    blob(D.x, D.z, D.w + 2.5, D.d + 2.5);
    const sh = new THREE.BoxGeometry(0.75, 0.025, 0.1, 3, 1, 1); { const p = sh.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 6) * 0.05); } sh.computeVertexNormals();
    const pm = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, envMap, envMapIntensity: 0.3 }), pc = [0xf4f1ea, 0xfbf6e0, 0xe8f1f8, 0xf8e4ec, 0xeae0cc].map(c => new THREE.Color(c));
    const n = 650, im = new THREE.InstancedMesh(sh, pm, n);
    for (let i = 0; i < n; i++) { const spill = i > 560, a = R() * 6.3, x = spill ? D.x + Math.cos(a) * (D.w / 2 + R() * 1.2) : D.x + (R() - 0.5) * (D.w - 0.4), z = spill ? D.z + Math.sin(a) * (D.d / 2 + R() * 1.2) : D.z + (R() - 0.5) * (D.d - 0.4);
      const y = spill ? FY + 0.03 : FY + 0.15 + R() * 1.35 * (1 - Math.abs(x - D.x) / D.w); _q.setFromEuler(_e.set(R() * 3, R() * 6.3, R() * 3)); _m.compose(_v.set(x, y, z), _q, _s.setScalar(0.8 + R() * 0.6)); im.setMatrixAt(i, _m); im.setColorAt(i, pc[(R() * pc.length) | 0]); }
    group.add(im); out.finds.push(['digbox', D.x, FY + 1.2, D.z, 3]);
  }
  /* ---------- the row of hideys along the east wall: wooden house, woven igloo (above), fleece cave, cardboard tube hut ---------- */
  {
    const H = { x: 18.4, z: 12.6 };
    const shape = new THREE.Shape(); shape.moveTo(-2.6, 0); shape.lineTo(2.6, 0); shape.lineTo(2.6, 3); shape.lineTo(0, 4.7); shape.lineTo(-2.6, 3); shape.lineTo(-2.6, 0);
    const hole = new THREE.Path(); hole.moveTo(-1.2, 0); hole.lineTo(1.2, 0); hole.lineTo(1.2, 1.4); hole.absarc(0, 1.4, 1.2, 0, PI, false); hole.lineTo(-1.2, 0); shape.holes.push(hole);
    const fr = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }), bk = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }); bk.translate(0, 0, -4.8);
    const roofA = new THREE.BoxGeometry(3.5, 0.32, 5.6); roofA.rotateZ(Math.atan2(1.7, 2.6)); roofA.translate(-1.3, 3.95, -2.25); const roofB = roofA.clone(); roofB.scale(-1, 1, 1);
    const sA = new THREE.BoxGeometry(0.32, 3, 4.8); sA.translate(-2.45, 1.5, -2.25); const sB = sA.clone(); sB.translate(4.9, 0, 0);
    const parts = [fr, bk, roofA, roofB, sA, sB].map(q => { const g = q.index ? q.toNonIndexed() : q; const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5); return tint(g, 0xffffff); });
    const g = merge(parts, ['position', 'normal', 'uv', 'color']); g.computeVertexNormals(); g.rotateY(-PI / 2); g.translate(H.x, FY, H.z); woodParts.push(g); blob(H.x, H.z, 6, 6.5);
    out.finds.push(['hidey', H.x, 2.5, H.z, 3]);
    // fleece cave (soft half shell, open toward the room)
    const cave = new THREE.SphereGeometry(2.2, 28, 14, PI * 0.15, PI * 1.7, 0, PI / 2); cave.scale(1, 0.9, 1.1); cave.rotateY(PI / 2); cave.translate(18.6, FY, 25);
    group.add(new THREE.Mesh(cave, new THREE.MeshPhysicalMaterial({ color: 0xe58fb0, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(1, 0.8, 0.9), sheenRoughness: 0.5, side: THREE.DoubleSide, normalMap: fleN, envMap, envMapIntensity: 0.3 }))); blob(18.6, 25, 5.5, 5.5);
    // cardboard tube hut lying on its side
    const tube = new THREE.CylinderGeometry(1.8, 1.8, 4.4, 28, 1, true); const uv = tube.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.8, uv.getY(i) * 0.94);
    tube.rotateZ(PI / 2); tube.translate(18.2, FY + 1.8, 31); cardParts.push(tint(tube, 0xf0dcc4)); blob(18.2, 31, 5.5, 4.5);
    // a short fleece tunnel on the west side
    const tg = new THREE.CylinderGeometry(2.2, 2.2, 6.5, 24, 1, true); tg.rotateZ(PI / 2); const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) if (tp.getY(i) < -1.5) tp.setY(i, -1.5 - (tp.getY(i) + 1.5) * 0.2);
    tg.computeVertexNormals(); const tun = new THREE.Mesh(tg, new THREE.MeshPhysicalMaterial({ color: 0x5fb3a6, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0.6, 0.9, 0.85), sheenRoughness: 0.5, side: THREE.DoubleSide, normalMap: fleN, envMap, envMapIntensity: 0.3 }));
    tun.position.set(-19, FY + 1.8, 15); tun.rotation.y = 0.35; group.add(tun); blob(-19, 15, 8, 5, 0.35);
  }
  /* ---------- up on the loft: overflowing hay rack, water bottle with a slow drip, cuddle cup ---------- */
  {
    const HR = { x: 6, z: LF.z1 - 0.9 };
    const rack = []; for (let k = 0; k <= 10; k++) { const c = new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5); c.translate(0, 1.3, 0); c.rotateX(0.3); c.translate(HR.x - 3 + k * 0.6, LY, HR.z - 0.2); rack.push(c); }
    { const c = new THREE.CylinderGeometry(0.06, 0.06, 6.2, 5); c.rotateZ(PI / 2); c.translate(HR.x, LY + 2.45, HR.z - 0.95); rack.push(c); }
    group.add(new THREE.Mesh(merge(rack, ['position', 'normal']), new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.35, metalness: 0.6, envMap })));
    const sg = strandGeo(4, 0.12), n = 560, im = new THREE.InstancedMesh(sg, mats.hay, n);
    for (let i = 0; i < n; i++) { const spill = i > 380, x = HR.x + (R() - 0.5) * (spill ? 8 : 6), z = spill ? HR.z - 1 - R() * 4 : HR.z - 0.4 - R() * 1.2, y = spill ? LY + 0.08 + R() * 0.15 : LY + 0.4 + R() * 2.8;
      _q.setFromEuler(_e.set(R() * 3, R() * 3, spill ? (R() - 0.5) * 0.2 : R() * 3)); _m.compose(_v.set(x, y, z), _q, _s.set(2 + R() * 2.4, 0.035, 0.035)); im.setMatrixAt(i, _m); im.setColorAt(i, HAY_COLS[(R() * HAY_COLS.length) | 0]); }
    group.add(im); out.finds.push(['hayrack', HR.x, LY + 1.8, HR.z, 3]);
    // water bottle hung on the back grid, sipper reaching over the loft
    const B = { x: 12.5, z: HAB.z1 - 1.5, y0: LY + 3.2, h: 7 };
    const bottleG = new THREE.CylinderGeometry(1.3, 1.3, B.h, 28, 1, false); bottleG.translate(0, B.h / 2, 0);
    const bottle = new THREE.Mesh(bottleG, new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, envMap, envMapIntensity: 1.4, depthWrite: false }));
    bottle.position.set(B.x, B.y0, B.z); group.add(bottle);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, B.h * 0.6, 24), new THREE.MeshPhysicalMaterial({ color: 0x9fd0f0, roughness: 0.02, transparent: true, opacity: 0.45, envMap, envMapIntensity: 1.2, depthWrite: false }));
    water.position.set(B.x, B.y0 + B.h * 0.3 + 0.1, B.z); group.add(water);
    const metal = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.2, metalness: 1, envMap, envMapIntensity: 1.2 });
    const cap = new THREE.CylinderGeometry(1.4, 1.05, 0.9, 24); cap.translate(0, -0.45, 0);
    const tube = new THREE.CylinderGeometry(0.16, 0.16, 2.4, 10); tube.rotateX(-0.5); tube.translate(0, -1.8, -0.6);
    const ball = new THREE.SphereGeometry(0.19, 10, 8); ball.translate(0, -2.85, -1.15);
    const holder = new THREE.TorusGeometry(1.4, 0.08, 6, 24); holder.rotateX(PI / 2); holder.translate(0, 4.5, 0);
    const mm = new THREE.Mesh(merge([cap, tube, ball, holder], ['position', 'normal']), metal); mm.position.set(B.x, B.y0, B.z); group.add(mm);
    const tip = new THREE.Vector3(B.x, B.y0 - 3.06, B.z - 1.15);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0xdff1ff, roughness: 0.0, transparent: true, opacity: 0.8, envMap, envMapIntensity: 1.8, clearcoat: 1 }));
    group.add(drop); drop.position.copy(tip);
    out.updaters.push((dt, t) => { const k = (t % 5) / 5; if (k < 0.8) { const s = 0.3 + k / 0.8 * 0.9; drop.scale.set(s, s * (1 + k * 0.4), s); drop.position.set(tip.x, tip.y - 0.12 * s, tip.z); }
      else { const f = (k - 0.8) / 0.2, y = tip.y - 0.2 - f * f * (tip.y - LY - 0.2); drop.scale.set(1.1, 1.3, 1.1); drop.position.set(tip.x, y, tip.z); } });
    out.anchors.bottle = new THREE.Vector3(B.x, B.y0 + 3, B.z); out.anchors.sipper = tip.clone();
    out.finds.push(['bottle', B.x, B.y0 + 2, B.z, 2.6]);
    const prof = [[0, 0], [2.0, 0], [2.6, 0.4], [2.7, 1.4], [2.3, 1.6], [2.0, 0.6], [0, 0.45]].map(([r, y]) => new THREE.Vector2(r, y));
    const cup = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshPhysicalMaterial({ color: 0x8e6fc9, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0.8, 0.7, 1), sheenRoughness: 0.5, normalMap: fleN, envMap, envMapIntensity: 0.3 }));
    cup.position.set(12.5, LY, 39.5); group.add(cup); blob(12.5, 39.5, 6.5, 6.5, 0, LY + 0.02);
    out.anchors.loftSpot = new THREE.Vector3(8, LY, 39.5);
  }
  /* ---------- steady warm lights strung along the loft rail and over the castle (no blinking) ---------- */
  {
    const pts = [];
    const string = (ax, ay, az, bx, by, bz, n, sag) => { for (let k = 0; k <= n; k++) { const t = k / n; pts.push([lerp(ax, bx, t), lerp(ay, by, t) - Math.sin(t * PI) * sag, lerp(az, bz, t)]); } };
    string(LF.x0, LY + 1.1, LF.z0 - 0.1, -0.3, LY + 1.1, LF.z0 - 0.1, 6, 0.35); string(4.3, LY + 1.1, LF.z0 - 0.1, LF.x1, LY + 1.1, LF.z0 - 0.1, 9, 0.45);
    string(CS.x - 3.6, FY + 6.4, CS.z - 3.4, CS.x + 3.6, FY + 6.4, CS.z - 3.4, 7, 0.6);
    string(3.4, 7.7, 12.2, 11, 7.7, 12.2, 8, 0.5);
    const bulb = new THREE.SphereGeometry(0.13, 10, 8), cols = [new THREE.Color(1.9, 1.05, 0.35), new THREE.Color(2.0, 0.9, 0.4), new THREE.Color(1.7, 1.2, 0.45)];
    const bm = new THREE.InstancedMesh(bulb, new THREE.MeshBasicMaterial({ fog: true }), pts.length);
    pts.forEach((p, i) => { _m.makeTranslation(p[0], p[1], p[2]); bm.setMatrixAt(i, _m); bm.setColorAt(i, cols[i % 3]); }); group.add(bm);
    // soft halos (steady, small, additive)
    const pos = new Float32Array(pts.length * 3); pts.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; });
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const glow = new THREE.Points(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uScale: { value: 600 } },
      vertexShader: 'uniform float uScale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uScale * 0.55 / -mv.z, 2.0, 48.0); }',
      fragmentShader: 'void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)); gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a * a * 0.35, 1.0); }' }));
    glow.frustumCulled = false; group.add(glow); out.glow = glow;
  }
  group.add(new THREE.Mesh(merge(woodParts, ['position', 'normal', 'uv', 'color']), wood));
  group.add(new THREE.Mesh(merge(cardParts, ['position', 'normal', 'uv', 'color']), card));
  { const sm = new THREE.MeshBasicMaterial({ map: mats.blob, color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    group.add(new THREE.Mesh(merge(shadows, ['position', 'normal', 'uv']), sm)); }
  // hay and paper bits scattered over the fleece (life on the floor close to the eye)
  { const sg = strandGeo(3, 0.1), n = 420, im = new THREE.InstancedMesh(sg, mats.hay, n);
    for (let i = 0; i < n; i++) { const x = HAB.x0 + 1 + R() * (HAB.x1 - HAB.x0 - 2), z = HAB.z0 + 1 + R() * (HAB.z1 - HAB.z0 - 2); _q.setFromEuler(_e.set(R() * 3, R() * 6.3, (R() - 0.5) * 0.1, 'YXZ'));
      _m.compose(_v.set(x, FY + 0.06, z), _q, _s.set(1.6 + R() * 2.4, 0.03, 0.03)); im.setMatrixAt(i, _m); im.setColorAt(i, HAY_COLS[(R() * HAY_COLS.length) | 0]); }
    group.add(im); }
  void ss; void ctx;
  out.anchors.loft = new THREE.Vector3(8, LY + 1, 40);
  return out;
}

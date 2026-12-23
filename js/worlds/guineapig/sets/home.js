// The real home, recreated from the family's video: a kitchen floor, cream cabinets with dark iron handles towering
// overhead, the white mesh pop-up playpen with pink trim, its pink fabric floor, the loop-pile rug, the cream carrier
// base with slot vents that Fluffles uses as his hidey, the lime-green hay box with timothy hay, the snuffle mat,
// navy and patterned fleece, and a veggie dish. All geometry and textures are made here in code.
import * as THREE from 'three';
import { PEN, CAB, WALLX, TUBE_R, ROUTE, TUNNEL1, TUNNEL2 } from '../path.js';
import { wovenTextures, merge, tint, floorAO, roundBox, rugTextures, floorTextures, meshTex, fleeceNormal, printedFleece, ss, lerp, pfbm, hash } from '../tex.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const PI = Math.PI;

// curved hay strand: a 3-sided tube bent in one plane, length 1 along x, radius 1 (scaled per instance)
export function strandGeo(segs, bend) {
  const sides = 3, pos = [], nor = [], col = [], idx = [];
  for (let i = 0; i <= segs; i++) { const s = i / segs, x = s - 0.5, y = bend * (1 - (2 * s - 1) ** 2) * 0.5, slope = -bend * 2 * (2 * s - 1);
    const tx = 1, ty = slope, tl = Math.hypot(tx, ty), nxA = -ty / tl, nyA = tx / tl, taper = 1 - 0.35 * s ** 2;
    for (let k = 0; k < sides; k++) { const a = k / sides * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nx = nxA * ca, ny = nyA * ca, nz = sa; pos.push(x + nx * taper, y + ny * taper, nz * taper); nor.push(nx, ny, nz);
      const node = Math.exp(-(((s - 0.37) / 0.025) ** 2)) * 0.25, tip = ss(0.75, 1, s) * 0.25; col.push(1 - node + tip, 1 - node + tip * 0.9, 1 - node + tip * 0.6); } }
  for (let i = 0; i < segs; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides, c = a + sides, d = b + sides; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
export function hayMaterial(envMap) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, envMap, envMapIntensity: 0.7 });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.07;'); };
  m.customProgramCacheKey = () => 'gp-hay'; return m;
}
export const HAY_COLS = [0xc7c08a, 0xa9b066, 0x93a25a, 0xd6c98e, 0xb9a463, 0x8f9a55, 0xc9bd7a, 0x7e8a4c].map(c => new THREE.Color(c));

export function buildHome(ctx, { R, envMap, pathD, mats }) {
  const group = new THREE.Group(); group.name = 'home';
  const out = { group, finds: [], anchors: {} };
  /* ---------- room: floor, walls, ceiling, window ---------- */
  const fl = floorTextures(R); fl.map.repeat.set(10, 10); fl.normal.repeat.set(10, 10);
  const floorMat = new THREE.MeshStandardMaterial({ map: fl.map, normalMap: fl.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.42, envMap, envMapIntensity: 0.6 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-PI / 2), floorMat); floor.position.set(27, 0, 14); group.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.85, envMap, envMapIntensity: 0.3 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.5, envMap, envMapIntensity: 0.5 });
  const walls = [], trims = [];
  const box = (list, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); list.push(g); };
  // west wall with two pet-door holes for the tunnels
  const holes = [[18], [-44]].map(([z]) => [z - TUBE_R - 0.3, z + TUBE_R + 0.3]).sort((a, b) => a[0] - b[0]);
  let z0 = -67; for (const [a, b] of holes) { box(walls, 3, 60, a - z0, WALLX - 1.5, 30, (z0 + a) / 2); box(walls, 3, 60 - 7, b - a, WALLX - 1.5, 30 + 3.5, (a + b) / 2); z0 = b; }
  box(walls, 3, 60, 164 - z0, WALLX - 1.5, 30, (z0 + 97) / 2 + 0.0);
  box(walls, 160, 60, 3, 55, 30, CAB.wall - 1.5);        // north (behind the cabinets)
  box(walls, 3, 60, 164, 101.5, 30, 15);                 // east
  box(walls, 160, 60, 3, 55, 30, 98.5);                  // south
  box(walls, 160, 2, 170, 55, 61, 15);                   // ceiling
  for (const g of walls) tint(g, 0xffffff);
  group.add(new THREE.Mesh(merge(walls), wallMat));
  // baseboards (with the same two holes)
  z0 = -52; for (const [a, b] of holes) { if (a > z0) box(trims, 0.6, 2.4, a - z0, WALLX + 0.3, 1.2, (z0 + a) / 2); z0 = b; } box(trims, 0.6, 2.4, 97 - z0, WALLX + 0.3, 1.2, (z0 + 97) / 2);
  box(trims, 0.6, 2.4, 150, 100.2, 1.2, 22); box(trims, 145, 2.4, 0.6, 27, 1.2, 97.2);
  // the tunnels pass through the wall: soft fabric collars hide the cut
  group.add(new THREE.Mesh(merge(trims), trimMat));
  // window on the east wall: bright daylight panel and frame
  const win = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.4), fog: false }));
  win.position.set(99.9, 36, -18); win.rotation.y = -PI / 2; group.add(win);
  const wf = []; box(wf, 1, 1.4, 31.4, 99.5, 47.7, -18); box(wf, 1, 1.4, 31.4, 99.5, 24.3, -18); box(wf, 1, 24.8, 1.4, 99.5, 36, -33.7); box(wf, 1, 24.8, 1.4, 99.5, 36, -2.3); box(wf, 1, 22, 0.8, 99.5, 36, -18);
  wf.forEach(g => tint(g, 0xffffff)); group.add(new THREE.Mesh(merge(wf), trimMat));
  // ceiling light
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.5, 1.2, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.7), fog: false }));
  lamp.position.set(18, 59.4, -8); group.add(lamp);

  /* ---------- cabinets: base run with drawers and doors, countertop, upper cabinets ---------- */
  {
    const carc = [], doors = [], iron = [], top = [];
    const x0 = CAB.x0, x1 = 100, zf = CAB.z, bay = 19;
    box(carc, x1 - x0, 2.6, 13.2, (x0 + x1) / 2, 1.3, zf - 1.8 - 6.6);                     // toe kick (recessed)
    box(carc, x1 - x0, 19, 15, (x0 + x1) / 2, 2.6 + 9.5, zf - 7.5 - 0.5);                  // carcass
    box(top, x1 - x0 + 1.6, 1.2, 16.4, (x0 + x1) / 2, 22.0, zf - 8.2 + 0.8);              // countertop slab
    box(carc, x1 - x0, 11.4, 0.6, (x0 + x1) / 2, 22.6 + 5.7, CAB.wall + 0.3);              // backsplash
    box(carc, x1 - x0, 19, 7.5, (x0 + x1) / 2, 34 + 9.5, CAB.wall + 3.75);                 // upper carcass
    box(carc, x1 - x0, 1, 8, (x0 + x1) / 2, 53.5, CAB.wall + 4);                           // crown
    // one raised-panel door: slab + raised center panel with soft bevel
    const door = (w, h, x, y, z) => { const s = roundBox(w, h, 0.6, 0.18, 2); s.translate(x, y, z + 0.3); doors.push(s);
      const p = roundBox(w - 2.6, h - 2.6, 0.5, 0.35, 3); p.translate(x, y, z + 0.6); doors.push(p); };
    // iron pull: a turned bar with a ball at each end and a bead in the middle, on two short posts
    const prof = [[0, 0], [0.16, 0.02], [0.2, 0.16], [0.12, 0.3], [0.1, 0.6], [0.13, 1.2], [0.22, 1.5], [0.13, 1.8], [0.1, 2.4], [0.12, 2.7], [0.2, 2.84], [0.16, 2.98], [0, 3]].map(([r, y]) => new THREE.Vector2(r, y));
    const pull = (x, y, z) => { const g = new THREE.LatheGeometry(prof, 12); g.translate(x, y - 1.5, z + 1.15); iron.push(g);
      for (const yy of [y - 1.15, y + 1.15]) { const c = new THREE.CylinderGeometry(0.09, 0.11, 0.6, 8); c.rotateX(PI / 2); c.translate(x, yy, z + 0.85); iron.push(c); } };
    for (let bx = x0; bx < x1 - 1; bx += bay) {
      const w = Math.min(bay, x1 - bx), cx = bx + w / 2;
      door(w - 0.5, 3.2, cx, 18.7, zf);                       // drawer
      pull(cx - 0, 18.7, zf); // drawer pull (turned sideways below)
      const dw = (w - 0.5) / 2 - 0.15; door(dw, 13.6, cx - dw / 2 - 0.15, 9.7, zf); door(dw, 13.6, cx + dw / 2 + 0.15, 9.7, zf);
      pull(cx - 1.3, 13.2, zf + 0.3); pull(cx + 1.3, 13.2, zf + 0.3);
      // uppers
      const uz = CAB.wall + 7.5; door(dw, 18.4, cx - dw / 2 - 0.15, 43.5, uz); door(dw, 18.4, cx + dw / 2 + 0.15, 43.5, uz);
      pull(cx - 1.3, 37.3, uz + 0.3); pull(cx + 1.3, 37.3, uz + 0.3);
    }
    // drawer pulls lie horizontal: rotate the ones at drawer height
    // (built vertical above, then turned here so the code stays simple)
    for (const g of iron) { g.computeBoundingBox(); const b = g.boundingBox; if (b.min.y > 16.5 && b.max.y < 21) { const c = new THREE.Vector3(); b.getCenter(c); const px = Math.round(c.x * 2) / 2; g.translate(-px, -18.7, 0); g.rotateZ(PI / 2); g.translate(px, 18.7, 0); } }
    const cream = new THREE.MeshStandardMaterial({ color: 0xece3c8, roughness: 0.5, envMap, envMapIntensity: 0.55, vertexColors: true });
    const carcG = merge(carc.map(g => tint(g, 0xffffff))); floorAO(carcG, 0, 6, 0.4);
    const doorG = merge(doors.map(g => tint(g, 0xffffff)));
    // baked soft shading: door panels a touch darker low down (light comes from the ceiling)
    floorAO(doorG, 2, 20, 0.72);
    group.add(new THREE.Mesh(carcG, cream), new THREE.Mesh(doorG, cream));
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.38, metalness: 0.85, envMap, envMapIntensity: 1.0 });
    group.add(new THREE.Mesh(merge(iron.map(g => g.index ? g.toNonIndexed() : g).map(g => { g.deleteAttribute('uv'); return g; }), ['position', 'normal']), ironMat));
    const topMat = new THREE.MeshStandardMaterial({ color: 0x8c7f70, roughness: 0.3, envMap, envMapIntensity: 0.8 });
    group.add(new THREE.Mesh(merge(top), topMat));
    out.anchors.handle = new THREE.Vector3(x0 + bay * 2 + 1.3 + 9.5 - 0.2, 13.2, zf + 1.4);
  }

  /* ---------- playpen: 8 mesh panels with sagging pink-bound top edges; east and south doors open; a hole for tunnel 2 ---------- */
  const penMat = new THREE.MeshStandardMaterial({ map: meshTex(), transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.8, envMap, envMapIntensity: 0.4, color: 0xf6f4f0 });
  penMat.map.repeat.set(54, 30);
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe8a7b6, roughness: 0.75, envMap, envMapIntensity: 0.4 });
  const V = k => { const a = (22.5 + 45 * k) * PI / 180; return [PEN.x + Math.cos(a) * PEN.r, PEN.z + Math.sin(a) * PEN.r]; };
  const topH = s => PEN.h - 1.3 * Math.sin(PI * s);
  const t2 = ROUTE.slice(TUNNEL2[0], TUNNEL2[1] + 1);
  const holeC = new THREE.Vector2(12.5, -32.5);
  const panels = [], trimG = [];
  for (let k = 0; k < 8; k++) {
    const [ax, az] = V(k), [bx, bz] = V(k + 1), mid = (22.5 + 45 * k + 22.5) % 360;
    const door = Math.abs(mid - 0) < 1 || Math.abs(mid - 360) < 1 || Math.abs(mid - 90) < 1;
    // pink edge binding along the top (and bottom) of every face, and a seam strip at every corner
    const NS = 16;
    const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: NS + 1 }, (_, i) => { const s = i / NS; return new THREE.Vector3(lerp(ax, bx, s), door ? PEN.h - 0.3 : topH(s), lerp(az, bz, s)); })), NS, 0.38, 6, false); trimG.push(rim);
    const bot = new THREE.BoxGeometry(Math.hypot(bx - ax, bz - az), 0.7, 0.3); bot.rotateY(-Math.atan2(bz - az, bx - ax)); bot.translate((ax + bx) / 2, 0.35, (az + bz) / 2); if (!door) trimG.push(bot);
    const seam = new THREE.BoxGeometry(1.1, PEN.h, 0.25); seam.rotateY(-Math.atan2(bz - az, bx - ax)); seam.translate(ax, PEN.h / 2, az); trimG.push(seam);
    if (door) { // rolled-up door flap at the top
      const roll = new THREE.CylinderGeometry(0.75, 0.75, Math.hypot(bx - ax, bz - az) - 1.4, 16); roll.rotateZ(PI / 2); roll.rotateY(-Math.atan2(bz - az, bx - ax)); roll.translate((ax + bx) / 2, PEN.h - 1.2, (az + bz) / 2); trimG.push(roll); continue; }
    const g = new THREE.PlaneGeometry(1, 1, 24, 12), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const s = p.getX(i) + 0.5, v = p.getY(i) + 0.5; p.setXYZ(i, lerp(ax, bx, s), v * topH(s), lerp(az, bz, s)); uv.setXY(i, s, v * topH(s) / PEN.h); }
    let geo = g;
    // cut the tunnel's doorway out of the north-east face
    const cx = (ax + bx) / 2, cz = (az + bz) / 2; if (Math.hypot(cx - holeC.x, cz - holeC.y) < 8) { const ix = g.index.array, keep = [];
      for (let t = 0; t < ix.length; t += 3) { let x = 0, y = 0, z = 0; for (let q = 0; q < 3; q++) { x += p.getX(ix[t + q]) / 3; y += p.getY(ix[t + q]) / 3; z += p.getZ(ix[t + q]) / 3; } if (Math.hypot(x - holeC.x, z - holeC.y, (y - TUBE_R) * 1.0) < TUBE_R + 0.35) continue; keep.push(ix[t], ix[t + 1], ix[t + 2]); }
      g.setIndex(keep); }
    g.computeVertexNormals(); panels.push(geo);
  }
  void t2;
  group.add(new THREE.Mesh(merge(panels, ['position', 'normal', 'uv']), penMat));
  group.add(new THREE.Mesh(merge(trimG.map(g => { g.deleteAttribute && g.attributes.uv && 0; return g; }), ['position', 'normal']), pinkMat));
  // pink fabric floor of the playpen
  const fleN = fleeceNormal();
  { const shape = new THREE.Shape(); for (let k = 0; k <= 8; k++) { const [x, z] = V(k); k ? shape.lineTo(x, -z) : shape.moveTo(x, -z); }
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-PI / 2); g.translate(0, 0.06, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    const wv = wovenTextures(); wv.map.repeat.set(5, 5); wv.normal.repeat.set(5, 5);   // a plain-weave fabric floor, not flat pink
    const m = new THREE.MeshStandardMaterial({ color: 0xeeb8be, map: wv.map, roughness: 0.88, normalMap: wv.normal, normalScale: new THREE.Vector2(0.55, 0.55), envMap, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    group.add(new THREE.Mesh(g, m)); }

  /* ---------- the loop-pile rug ---------- */
  {
    const rt = rugTextures(R); rt.normal.repeat.set(11, 14.4); rt.ao.repeat.set(11, 14.4);
    const W = 13, Dp = 17, g = new THREE.PlaneGeometry(W, Dp, 52, 68); g.rotateX(-PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = Math.min(W / 2 - Math.abs(x), Dp / 2 - Math.abs(z));
      const lift = 0.06 + 0.26 * ss(0, 0.45, edge) + 0.18 * Math.max(0, pfbm(x / 40 + 0.5, z / 40 + 0.5, 2, 2, 4) - 0.45) * ss(0.5, 2, edge); p.setY(i, lift); }
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: rt.map, normalMap: rt.normal, normalScale: new THREE.Vector2(0.9, 0.9), aoMap: rt.ao, aoMapIntensity: 1, roughness: 0.95, envMap, envMapIntensity: 0.25 });
    const rug = new THREE.Mesh(g, m); rug.position.set(2, 0, -16); rug.rotation.y = 0.06; group.add(rug);
    out.rugH = (x, z) => { const lx = x - 2, lz = z + 16; return Math.abs(lx) < W / 2 && Math.abs(lz) < Dp / 2 ? 0.32 : 0.06; };
  }

  /* ---------- the carrier hidey: cream plastic shell, slot vents, rim with dark knobs, open door end facing south ---------- */
  const CAR = { x: 0, z: -29, w: 8, l: 12, h: 7.5, rot: Math.PI / 2 };   // door faces east (+x)
  out.carrier = CAR;
  {
    const g = roundBox(CAR.w, CAR.h, CAR.l, 1.1, 10), p = g.attributes.position, ix = g.index.array, keep = [];
    // remove the door opening (front = +z end)
    for (let t = 0; t < ix.length; t += 3) { let x = 0, y = 0, z = 0; for (let q = 0; q < 3; q++) { x += p.getX(ix[t + q]) / 3; y += p.getY(ix[t + q]) / 3; z += p.getZ(ix[t + q]) / 3; }
      if (z > CAR.l / 2 - 0.5 && Math.abs(x) < 2.9 && y > -CAR.h / 2 + 0.2 && y < 2.6) continue; keep.push(ix[t], ix[t + 1], ix[t + 2]); }
    g.setIndex(keep); g.translate(0, CAR.h / 2, 0);
    const m = new THREE.MeshStandardMaterial({ color: 0xe2dccb, roughness: 0.55, side: THREE.DoubleSide, envMap, envMapIntensity: 0.5 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON;
        float slot(float a, float y0, float y1, float pitch, float w){ float c = mod(a + pitch * 0.5, pitch) - pitch * 0.5; float r = w * 0.5; float yc = clamp(vOP.y, y0 + r, y1 - r); return length(vec2(c, vOP.y - yc)) - r; }`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          { vec3 n = normalize(vON); float d = 1.0;
            if (abs(n.x) > 0.8 && abs(vOP.z) < 4.6) { d = min(slot(vOP.z, 4.5, 6.7, 0.92, 0.42), slot(vOP.z, 1.0, 3.1, 0.92, 0.42)); }
            if (n.z < -0.8 && abs(vOP.x) < 2.6) { d = min(d, slot(vOP.x, 4.5, 6.7, 0.92, 0.42)); }
            if (d < 0.0) discard; }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb *= 0.5; diffuseColor.rgb *= 0.8 + 0.2 * smoothstep(0.0, 3.0, vOP.y);');
    };
    m.customProgramCacheKey = () => 'gp-carrier';
    const shell = new THREE.Mesh(g, m); shell.position.set(CAR.x, 0, CAR.z); shell.rotation.y = CAR.rot; group.add(shell);
    // rim lip at mid height, the knobs, the carry handle on top and a frame around the door opening
    const parts = [], knobs = [];
    const lip = roundBox(CAR.w + 0.9, 0.55, CAR.l + 0.9, 0.25, 2); lip.translate(0, 3.95, 0);
    // open the lip at the door
    { const lp = lip.attributes.position, li = lip.index.array, kk = []; for (let t = 0; t < li.length; t += 3) { let x = 0, z = 0; for (let q = 0; q < 3; q++) { x += lp.getX(li[t + q]) / 3; z += lp.getZ(li[t + q]) / 3; } if (z > CAR.l / 2 - 0.2 && Math.abs(x) < 3.0) continue; if (Math.abs(x) < CAR.w / 2 - 0.1 && Math.abs(z) < CAR.l / 2 - 0.1) continue; kk.push(li[t], li[t + 1], li[t + 2]); } lip.setIndex(kk); }
    parts.push(lip);
    for (const [fx, fy, fw, fh] of [[-3.0, 3.3, 0.8, 6.0], [3.0, 3.3, 0.8, 6.0], [0, 6.05, 6.8, 0.7], [0, 0.3, 6.8, 0.6]]) { const b = roundBox(fw, fh, 0.6, 0.12, 1); b.translate(fx, fy, CAR.l / 2 - 0.1); parts.push(b); }
    const hdl = new THREE.TorusGeometry(2.2, 0.32, 8, 24, PI); hdl.rotateY(PI / 2); hdl.translate(0, CAR.h + 0.25, 0); parts.push(hdl);
    for (const sx of [-1, 1]) for (const z of [-4, 0, 4]) { const k = new THREE.CylinderGeometry(0.22, 0.26, 0.6, 10); k.translate(sx * (CAR.w / 2 + 0.25), 4.5, z); knobs.push(k); }
    for (const x of [-2.5, 2.5]) { const k = new THREE.CylinderGeometry(0.22, 0.26, 0.6, 10); k.translate(x, 4.5, -CAR.l / 2 - 0.25); knobs.push(k); }
    const pm = new THREE.Mesh(merge(parts.map(q => q.index ? q.toNonIndexed() : q), ['position', 'normal']), new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.5, envMap, envMapIntensity: 0.5 }));
    pm.position.set(CAR.x, 0, CAR.z); pm.rotation.y = CAR.rot; group.add(pm);
    const km = new THREE.Mesh(merge(knobs, ['position', 'normal']), new THREE.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.6, envMap, envMapIntensity: 0.4 })); km.position.set(CAR.x, 0, CAR.z); km.rotation.y = CAR.rot; group.add(km);
    out.anchors.carrierDoor = new THREE.Vector3(CAR.x + CAR.l / 2, 1.5, CAR.z);
  }

  /* ---------- fleece: navy blanket bunched in front of / inside the carrier, patterned brown fleece bed inside ---------- */
  function cloth(w, d, nx, nz, folds, seed) {
    const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z));
      const h = folds * (pfbm(x / 60 + 0.5, z / 60 + 0.5, 3, 3, seed) - 0.35) * ss(0, 1.5, e) + 0.25 * Math.sin(x * 1.3 + seed) * Math.sin(z * 0.9) * ss(0, 1, e); p.setY(i, Math.max(0.08, h)); }
    g.computeVertexNormals(); return g;
  }
  const navy = new THREE.MeshPhysicalMaterial({ color: 0x1b2340, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0.35, 0.4, 0.6), sheenRoughness: 0.5, normalMap: fleN, normalScale: new THREE.Vector2(0.5, 0.5), envMap, envMapIntensity: 0.25 });
  { const g = cloth(9, 10, 40, 44, 2.6, 3); g.translate(CAR.x - 0.5, 0.05, CAR.z + 0.5); group.add(new THREE.Mesh(g, navy)); }
  { const g = cloth(8, 7, 30, 26, 1.8, 7); g.rotateY(0.5); g.translate(12, 0.05, -31.5); group.add(new THREE.Mesh(g, navy)); }
  const printed = new THREE.MeshPhysicalMaterial({ map: printedFleece(['#6b4a2e', '#3e78b8', '#d98a3a', '#1a1612', '#86b6de'], R), roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0.5, 0.4, 0.3), sheenRoughness: 0.5, normalMap: fleN, normalScale: new THREE.Vector2(0.5, 0.5), envMap, envMapIntensity: 0.25 });
  printed.map.repeat.set(2, 2);
  { const g = cloth(9, 6.6, 34, 26, 1.4, 11); g.translate(CAR.x - 1, 0.4, CAR.z); group.add(new THREE.Mesh(g, printed)); }

  /* ---------- hay box (lime green plastic) and timothy hay ---------- */
  const BIN = { x: -11, z: -31, w: 6, d: 4.2, h: 2.4, rot: 0.32 };
  {
    const outer = roundBox(BIN.w, BIN.h, BIN.d, 0.35, 3), inner = roundBox(BIN.w - 0.5, BIN.h, BIN.d - 0.5, 0.25, 3);
    inner.translate(0, 0.25, 0); const ii = inner.index.array; for (let t = 0; t < ii.length; t += 3) { const a = ii[t + 1]; ii[t + 1] = ii[t + 2]; ii[t + 2] = a; }
    const np = inner.attributes.normal; for (let i = 0; i < np.count; i++) np.setXYZ(i, -np.getX(i), -np.getY(i), -np.getZ(i));
    // open top: drop the outer top face and the inner top face
    for (const g of [outer, inner]) { const p = g.attributes.position, ix = g.index.array, kk = []; for (let t = 0; t < ix.length; t += 3) { let y = 0; for (let q = 0; q < 3; q++) y += p.getY(ix[t + q]) / 3; if (y > BIN.h / 2 - 0.05 + (g === inner ? 0.25 : 0)) continue; kk.push(ix[t], ix[t + 1], ix[t + 2]); } g.setIndex(kk); }
    const lipG = new THREE.TorusGeometry(1, 0.14, 6, 4); void lipG;
    const g = merge([outer, inner], ['position', 'normal']); g.translate(0, BIN.h / 2, 0);
    const m = new THREE.MeshPhysicalMaterial({ color: 0x9fd23a, roughness: 0.32, clearcoat: 0.3, envMap, envMapIntensity: 0.8, side: THREE.DoubleSide });
    const bin = new THREE.Mesh(g, m); bin.position.set(BIN.x, 0.06, BIN.z); bin.rotation.y = BIN.rot; group.add(bin);
  }
  // hay: the pile heaped in and around the box, spilling south-east, plus strands scattered over the whole floor
  const hayMat = mats.hay;
  const g5 = strandGeo(5, 0.05), g5b = strandGeo(5, 0.16), g3 = strandGeo(3, 0.08);
  const pileH = (x, z) => {
    const a = Math.hypot((x - BIN.x) / 4.6, (z - BIN.z) / 3.8), b = Math.hypot((x - (-12.5)) / 6.8, (z - (-25.5)) / 5.8), c = Math.hypot((x - (-16)) / 4, (z - (-30)) / 4);
    return Math.max(5.8 * (1 - a * a), 5.2 * (1 - b * b), 3.6 * (1 - c * c), 0);
  };
  const clearOK = (x, y, z) => { const d = pathD(x, z); return !(d < 1.7 && y < 4.5) && !(d < 1.1); };
  const placeStrands = (n, geo, rule, maxTries) => {
    const im = new THREE.InstancedMesh(geo, hayMat, n); let q = 0, tries = 0;
    const tmp = new THREE.Vector3(), dir = new THREE.Vector3();
    while (q < n && tries++ < maxTries) {
      const s = rule(); if (!s) continue; const [x, y, z, len, th, yaw, tilt, roll] = s;
      _q.setFromEuler(_e.set(roll, yaw, tilt, 'YZX')); dir.set(1, 0, 0).applyQuaternion(_q);
      let ok = true; for (const k of [-0.5, 0, 0.5]) { tmp.set(x + dir.x * len * k, y + dir.y * len * k, z + dir.z * len * k); if (!clearOK(tmp.x, tmp.y, tmp.z) || tmp.y < 0.05) { ok = false; break; } }
      if (!ok) continue;
      _m.compose(_v.set(x, y, z), _q, _s.set(len, th, th)); im.setMatrixAt(q, _m); im.setColorAt(q, HAY_COLS[(R() * HAY_COLS.length) | 0]); q++;
    }
    im.count = q; im.instanceMatrix.needsUpdate = true; return im;
  };
  const pileRule = () => { const x = -21 + R() * 18, z = -36 + R() * 17, h = pileH(x, z); if (h <= 0.05) return null; const y = 0.15 + R() * h;
    return [x, y, z, 2.4 + R() * 2.6, 0.03 + R() * 0.025, R() * PI * 2, (R() - 0.5) * 0.9 * (1 - y / 7), R() * PI]; };
  const pile1 = placeStrands(3100, g5, pileRule, 60000); const pile2 = placeStrands(1200, g5b, pileRule, 30000);
  const scatter = placeStrands(900, g3, () => { const a = R() * PI * 2, r = Math.sqrt(R()) * 17, x = PEN.x + Math.cos(a) * r, z = PEN.z + Math.sin(a) * r; return [x, 0.12 + R() * 0.15, z, 2 + R() * 2.5, 0.03 + R() * 0.02, R() * PI * 2, (R() - 0.5) * 0.08, R() * PI]; }, 4000);
  group.add(pile1, pile2, scatter); out.hay = [pile1, pile2];
  // timothy seed heads poking out of the pile
  { const sh = new THREE.CylinderGeometry(0.11, 0.08, 1.5, 12, 24); const p = sh.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), b = 1 + 0.3 * Math.abs(Math.sin(y * 40)) * Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5 + y * 9)); p.setX(i, p.getX(i) * b); p.setZ(i, p.getZ(i) * b); }
    sh.computeVertexNormals(); tint(sh, 0xffffff);
    const im = new THREE.InstancedMesh(sh, hayMat, 24); let q = 0;
    for (let i = 0; i < 400 && q < 24; i++) { const x = -20 + R() * 16, z = -36 + R() * 15, h = pileH(x, z); if (h < 2) continue; const y = h * (0.75 + R() * 0.25); if (!clearOK(x, y, z) || pathD(x, z) < 3.5) continue;
      _q.setFromEuler(_e.set((R() - 0.5) * 2.4, R() * 6, (R() - 0.5) * 2.4)); _m.compose(_v.set(x, y, z), _q, _s.setScalar(0.9 + R() * 0.5)); im.setMatrixAt(q, _m); im.setColorAt(q++, new THREE.Color(0xb7a978)); }
    im.count = q; group.add(im); }
  out.finds.push(['hay', BIN.x, 4, BIN.z, 3]);
  out.pileH = pileH; out.bin = BIN;

  /* ---------- snuffle mat: felt base with knotted fleece strips ---------- */
  {
    const SM = { x: 10, z: -8, s: 5.6 };
    const base = new THREE.Mesh(roundBox(SM.s, 0.25, SM.s, 0.1, 1), new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.95 })); base.position.set(SM.x, 0.18, SM.z); group.add(base);
    // a knotted strip: a squashed tube bent into an upside-down U (both ends stick up)
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.35, 0.9, 0), new THREE.Vector3(-0.3, 0.3, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.3, 0.3, 0), new THREE.Vector3(0.38, 0.95, 0)]);
    const tg = new THREE.TubeGeometry(curve, 8, 0.2, 4, false); tg.scale(1, 1, 1.8); tint(tg, 0xffffff);
    const cols = [0x3f7cc0, 0x8ec0e8, 0xe08a3c, 0x6b4a2e, 0x1d1a18, 0x2f5f9a].map(c => new THREE.Color(c));
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0.5, 0.5, 0.5), sheenRoughness: 0.5, envMap, envMapIntensity: 0.3 });
    const n = 230, im = new THREE.InstancedMesh(tg, m, n);
    for (let i = 0; i < n; i++) { const x = SM.x + (R() - 0.5) * (SM.s - 0.5), z = SM.z + (R() - 0.5) * (SM.s - 0.5); _q.setFromEuler(_e.set((R() - 0.5) * 0.7, R() * 6.3, (R() - 0.5) * 0.7)); _m.compose(_v.set(x, 0.3, z), _q, _s.set(1.1 + R() * 0.5, 0.9 + R() * 0.6, 1.2)); im.setMatrixAt(i, _m); im.setColorAt(i, cols[(R() * cols.length) | 0]); }
    group.add(im); out.finds.push(['snuffle', SM.x, 1, SM.z, 3]);
  }

  /* ---------- veggie bar: a ceramic dish with bell pepper strips and a romaine leaf ---------- */
  {
    const D = { x: -3.2, z: -7.8, y: 0.32 }; out.anchors.dish = new THREE.Vector3(D.x, 1.2, D.z);
    const prof = [[0, 0.05], [1.4, 0.05], [1.65, 0.2], [1.75, 0.75], [1.6, 0.8], [1.45, 0.3], [0, 0.28]].map(([r, y]) => new THREE.Vector2(r, y));
    const dish = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), new THREE.MeshPhysicalMaterial({ color: 0xf2efe6, roughness: 0.15, clearcoat: 1, envMap, envMapIntensity: 1 }));
    dish.position.set(D.x, D.y, D.z); group.add(dish);
    // pepper strip: a curved, lobed slice of pepper wall; skin color outside, paler flesh inside
    const strip = (col, flesh) => { const g = new THREE.BoxGeometry(1, 1, 1, 10, 2, 8), p = g.attributes.position, c = new Float32Array(p.count * 3);
      const C = new THREE.Color(col), F = new THREE.Color(flesh);
      for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 0.55, r = 1 + p.getY(i) * 0.16, z = p.getZ(i) * 1.6, lobe = 1 + 0.04 * Math.sin(a * 9);
        const skin = p.getY(i) > 0; p.setXYZ(i, Math.sin(a) * r * lobe, Math.cos(a) * r * lobe - 1, z);
        const cc = skin ? C : F; c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
    const pm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15, envMap, envMapIntensity: 1 });
    const strips = [];
    [[0xc8141a, 0xf2b0a0], [0xf2c218, 0xf8eaa0], [0x3d8a22, 0xc8e0a0], [0xd01a18, 0xf4b8a8], [0xf0b014, 0xfaf0b0], [0x2f7a1c, 0xd0e4a8]].forEach(([c, f], i) => {
      const g = strip(c, f), a = i * 1.05 + 0.3, rr = 0.6 + (i % 3) * 0.3; g.rotateZ((R() - 0.5) * 0.6); g.rotateY(a + 0.9); g.translate(D.x + Math.cos(a) * rr, D.y + 0.5 + (i % 2) * 0.25, D.z + Math.sin(a) * rr); strips.push(g); });
    group.add(new THREE.Mesh(merge(strips, ['position', 'normal', 'color']), pm));
    // romaine leaf: ruffled blade with a pale midrib
    const lg = new THREE.PlaneGeometry(2.0, 4.2, 12, 24), lp = lg.attributes.position, lc = new Float32Array(lp.count * 3);
    for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i), w = 1 - Math.abs(x) / 1.0; const rib = Math.exp(-((x / 0.12) ** 2));
      lp.setXYZ(i, x * (0.6 + 0.4 * ss(-2.1, 1, y)), y, -0.5 * x * x + 0.12 * Math.sin(y * 4 + x * 6) * (1 - w) + rib * 0.08);
      const g0 = lerp(0.18, 0.45, rib), k = ss(-2, 2, y); lc[i * 3] = lerp(0.12, 0.62, rib) * (0.8 + 0.2 * k); lc[i * 3 + 1] = lerp(0.42 + 0.12 * k, 0.78, rib); lc[i * 3 + 2] = lerp(0.08, g0, rib); }
    lg.setAttribute('color', new THREE.BufferAttribute(lc, 3)); lg.computeVertexNormals(); lg.rotateX(-PI / 2 + 0.25); lg.rotateY(-0.7); lg.translate(D.x + 1.5, D.y + 0.7, D.z - 0.8);
    group.add(new THREE.Mesh(lg, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide, envMap, envMapIntensity: 0.8 })));
    out.finds.push(['pepper', D.x, D.y + 0.9, D.z, 2.4]);
  }
  // soft baked contact shadows under the big props (one draw)
  { const sg = [], blob = (x, z, w, d, rot = 0, y = 0.08) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-PI / 2); g.rotateY(rot); g.translate(x, y, z); sg.push(g); };
    blob(CAR.x, CAR.z, CAR.l + 3, CAR.w + 3, CAR.rot, 0.08); blob(BIN.x, BIN.z, BIN.w + 2.5, BIN.d + 2.5, BIN.rot); blob(-3.2, -7.8, 5, 5, 0, 0.36);
    const sm = new THREE.MeshBasicMaterial({ map: mats.blob, color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    group.add(new THREE.Mesh(merge(sg, ['position', 'normal', 'uv']), sm)); }
  out.anchors.pen = new THREE.Vector3(PEN.x, 8, PEN.z);
  return out;
}

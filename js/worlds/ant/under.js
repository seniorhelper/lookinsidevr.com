// Underground build for the ant world: chambers (wide, flat-floored rooms) and the tunnels between them.
// The rider's eye is always EYE above the tunnel floor, so the floor, its crumbs and the walls pass close by (no floating).
// Where a tunnel climbs to the surface its rings are cut off at ground level, which makes the entrance a real, open trench
// that closes over the rider; everywhere else the tube is closed, so nothing of the sky can show underground.
import * as THREE from 'three';
import { fbm3, noise3 } from './tex.js';
import * as PR from './props.js';

export const TUN = { RX: 1.42, RT: 1.2, RB: 0.55, RAD: 28, TILES: 6 };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function mergeSimple(geos) {
  let n = 0, m = 0; geos.forEach(g => { n += g.attributes.position.count; m += g.index.count; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(m); let o = 0, io = 0;
  geos.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.array[i] + o; o += g.attributes.position.count; io += g.index.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// damp patches: soil air is close to 100 % humid, and water collects in blotches and in the deeper rooms
const wetAt = (x, y, z) => Math.min(1, ss(0.44, 0.66, fbm3(x * 0.22 + 9, y * 0.45, z * 0.22, 3)) * 0.8 + ss(-3.5, -14, y) * 0.3);

export function buildUnderground(E) {
  const { scene, R, NS, PX, PY, PZ, SX, SZ, und, L, frameAt, mkF, stops, idxU, ground, EYE, pebMat, pebCols, soilTun, soilRoom, rootMat, beadMat } = E;
  const f = mkF(), colTmp = new THREE.Color(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
  const chambers = [];
  const CH = { 3: { R: 6.2, H: 2.5, off: 0.6 }, 4: { R: 9.5, H: 3.2, off: 1.2 }, 5: { R: 9, H: 3.0, off: -1.0 }, 6: { R: 11.5, H: 4.2, off: 2.2 } };
  for (const k in CH) { const st = stops[k], i = idxU(st.u), o = CH[k];
    frameAt(st.u, f); const tl = Math.hypot(f.T.x, f.T.z);
    chambers.push({ c: new THREE.Vector3(PX[i] + SX[i] * o.off, 0, PZ[i] + SZ[i] * o.off), floor: PY[i] - EYE, R: o.R, H: o.H, Tx: f.T.x / tl, Tz: f.T.z / tl, slope: f.T.y / tl, glow: k == 6 ? 1.5 : 1, zone: +k }); }
  const floorAt = (ch, x, z) => { const nd = Math.min(1, Math.hypot(x - ch.c.x, z - ch.c.z) / ch.R); return ch.floor + ch.slope * ((x - ch.c.x) * ch.Tx + (z - ch.c.z) * ch.Tz) + 0.35 * (1 - Math.sqrt(1 - nd * nd)); };
  const inside = (ch, x, y, z, k = 1) => { const nd = Math.hypot(x - ch.c.x, z - ch.c.z) / (ch.R * k); if (nd >= 1) return false; const base = ch.floor + ch.slope * ((x - ch.c.x) * ch.Tx + (z - ch.c.z) * ch.Tz); return y > base - 1.2 && y < base + 0.35 + ch.H * Math.sqrt(1 - nd * nd) + 0.5; };

  const zoneGroups = {}; [3, 4, 5, 6].forEach(k => { const g = new THREE.Group(); scene.add(g); zoneGroups[k] = g; });
  chambers.forEach(ch => {
    const g = new THREE.SphereGeometry(1, 56, 24), p = g.attributes.position, uv = g.attributes.uv; const col = new Float32Array(p.count * 3), suv = new Float32Array(p.count * 2), wet = new Float32Array(p.count);
    const around = Math.round(Math.PI * 2 * ch.R * 0.55);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let wx = ch.c.x + x * ch.R, wz = ch.c.z + z * ch.R;
      const n = fbm3(wx * 0.35, y * 2, wz * 0.35, 3), n2 = noise3(wx * 1.3, y * 5, wz * 1.3);
      const wall = y > 0 ? 1 : Math.max(0, 1 + y * 1.6);
      const rr = 1 + ((n - 0.5) * 0.16 + (n2 - 0.5) * 0.05) * wall; wx = ch.c.x + x * ch.R * rr; wz = ch.c.z + z * ch.R * rr;
      const tilt = ch.slope * ((wx - ch.c.x) * ch.Tx + (wz - ch.c.z) * ch.Tz);
      const wy = (y > 0 ? y * ch.H * (1 + (n - 0.5) * 0.25) : y * 0.35 + (n - 0.5) * 0.07 + (n2 - 0.5) * 0.03) + ch.floor + 0.35 + tilt;
      p.setXYZ(i, wx, wy, wz);
      // baked light: warm glow pooling on the floor and lower walls, pockets darker, and a soft dark line where wall meets floor
      const corner = Math.exp(-Math.pow((y - 0.02) / 0.13, 2)), floorK = y < 0 ? 1 : Math.max(0, 1 - y * 1.3);
      const ao = (0.6 + 0.62 * n) * (1 - 0.38 * corner) * (0.6 + 0.4 * floorK) * ch.glow;
      colTmp.setRGB(1.0, 0.9, 0.8).multiplyScalar(ao);
      col[i * 3] = colTmp.r; col[i * 3 + 1] = colTmp.g; col[i * 3 + 2] = colTmp.b;
      suv[i * 2] = uv.getX(i) * around; suv[i * 2 + 1] = wy * 0.55; wet[i] = wetAt(wx, wy, wz);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSuv', new THREE.BufferAttribute(suv, 2)); g.setAttribute('aWet', new THREE.BufferAttribute(wet, 1)); g.deleteAttribute('uv');
    // holes where the route enters and leaves
    const holes = [];
    for (let i = 0; i < NS; i++) { const j = (i + 1) % NS; const a = inside(ch, PX[i], PY[i], PZ[i], 0.97), b = inside(ch, PX[j], PY[j], PZ[j], 0.97); if (a !== b) holes.push(new THREE.Vector3(PX[i], PY[i] + 0.05, PZ[i])); }
    ch.holes = holes;
    const ix = g.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2];
      _v.set((p.getX(a) + p.getX(b) + p.getX(c)) / 3, (p.getY(a) + p.getY(b) + p.getY(c)) / 3, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3);
      let cut = false; for (const h of holes) if (_v.distanceTo(h) < 1.75) { cut = true; break; } if (!cut) keep.push(a, b, c); }
    g.setIndex(keep); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, soilRoom); ch.mesh = mesh; zoneGroups[ch.zone].add(mesh);
  });

  // tunnels: lumpy tube with a trodden floor, built ring by ring along the route between chambers
  const tunnels = [], { RX, RT, RB, RAD, TILES } = TUN, step = Math.max(1, Math.round(0.3 / (L / NS)));
  {
    let cur = null;
    const flush = () => { if (cur && cur.rings.length > 2) tunnels.push(cur); cur = null; };
    const inCh = i => chambers.some(ch => inside(ch, PX[i], PY[i], PZ[i], 1.0) || inside(ch, PX[i], PY[i] - 0.7, PZ[i], 1.04) || inside(ch, PX[i], PY[i] + 1.2, PZ[i], 1.04));
    const lead = 3 * step;   // a tunnel that reaches the surface starts a little early, under the ground skin, so no seam can open
    for (let i = 0; i < NS; i += step) {
      const tube = (und[i] || und[(i + lead) % NS] || und[(i - lead + NS) % NS]) && !inCh(i);
      if (!tube) { flush(); continue; }
      if (!cur) cur = { rings: [], u0: i / NS, open0: !und[i] };
      cur.rings.push(i); cur.u1 = i / NS; cur.open1 = !und[i];
    }
    flush();
  }
  const mouths = [];   // { x, z, rings: [{cx, cy, cz, tx, tz, sx, sz, upy}] } for cutting the ground open over a surfacing tunnel
  const crumbCols = [0x5a3d28, 0x6b4a30, 0x7a5638, 0x4a3020, 0x8a6a48, 0x3e2a1c].map(c => new THREE.Color(c));
  const crumbGeo = PR.pebbleGeo(0, 11), wallPebGeo = PR.pebbleGeo(1, 9), beadGeo = new THREE.IcosahedronGeometry(1, 1);
  tunnels.forEach(tn => {
    const n = tn.rings.length, W = RAD + 1, pos = new Float32Array(n * W * 3), col = new Float32Array(n * W * 3), suv = new Float32Array(n * W * 2), wet = new Float32Array(n * W), cl = new Uint8Array(n * W), idx = [];
    const sAt = new Float32Array(n); for (let r = 1; r < n; r++) { const i = tn.rings[r], j = tn.rings[r - 1]; sAt[r] = sAt[r - 1] + Math.hypot(PX[i] - PX[j], PY[i] - PY[j], PZ[i] - PZ[j]); }
    const len = sAt[n - 1]; tn.len = len; const open = tn.open0 || tn.open1, mouth = open ? { rings: [] } : null;
    // cut a ring off at the drawn ground: walking up each wall from the floor, the first vertex above ground is moved onto the
    // ground line and everything above it collapses onto that point, so the rim of the open trench is a clean line, not a staircase
    const AB = Math.round(RAD * 0.75);
    const clipRing = base => { for (let side = 0; side < 2; side++) { let hit = -1, prev = base + AB;
      for (let k = 1; k <= RAD / 2; k++) { const a = side ? (AB + k) % RAD : AB - k, o = base + a;
        if (hit < 0) { const gy = ground(pos[o * 3], pos[o * 3 + 2]) + 0.03;
          if (pos[o * 3 + 1] > gy) { const yb = pos[prev * 3 + 1], gb = ground(pos[prev * 3], pos[prev * 3 + 2]) + 0.03, den = (pos[o * 3 + 1] - yb) - (gy - gb), t = den > 1e-6 ? Math.min(1, Math.max(0, (gb - yb) / den)) : 1;
            for (let c = 0; c < 3; c++) pos[o * 3 + c] = pos[prev * 3 + c] + (pos[o * 3 + c] - pos[prev * 3 + c]) * t; hit = o; cl[o] = 1; } else prev = o; }
        else { pos[o * 3] = pos[hit * 3]; pos[o * 3 + 1] = pos[hit * 3 + 1]; pos[o * 3 + 2] = pos[hit * 3 + 2]; cl[o] = 1; }
        if (a === 0) { const o2 = base + RAD; pos[o2 * 3] = pos[o * 3]; pos[o2 * 3 + 1] = pos[o * 3 + 1]; pos[o2 * 3 + 2] = pos[o * 3 + 2]; cl[o2] = cl[o]; } } } };
    tn.rings.forEach((i, r) => {
      const s = sAt[r]; frameAt(i / NS, f); const sx = SX[i], sz = SZ[i];
      // up vector perpendicular to the tangent: side x T
      const ux = sz * f.T.y, uy = sx * f.T.z - sz * f.T.x, uz = -sx * f.T.y, ul = Math.hypot(ux, uy, uz) || 1, sg = Math.sign(uy || 1), upx = ux / ul * sg, upy = Math.abs(uy / ul), upz = uz / ul * sg;
      const k = RB * upy - EYE, cx = PX[i] + upx * k, cy = PY[i] + upy * k, cz = PZ[i] + upz * k;
      const fromMouth = open ? (tn.open0 && tn.open1 ? Math.min(s, len - s) : tn.open0 ? s : len - s) : 1e3, dayK = Math.exp(-fromMouth / 6.5);
      if (mouth && fromMouth < 16 && und[i]) { const tl = Math.hypot(f.T.x, f.T.z) || 1; mouth.rings.push({ cx, cy, cz, tx: f.T.x / tl, tz: f.T.z / tl, sx, sz, upy }); }
      for (let a = 0; a <= RAD; a++) {
        const ang = a / RAD * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang), fl = ss(-0.3, -0.72, sa);
        let lx = ca * RX, ly = sa * (sa > 0 ? RT : RB);
        const wx0 = cx + sx * lx + upx * ly, wy0 = cy + upy * ly, wz0 = cz + sz * lx + upz * ly;
        const nz = fbm3(wx0 * 0.55, wy0 * 0.55, wz0 * 0.55, 3), n2 = noise3(wx0 * 2.1, wy0 * 2.1, wz0 * 2.1);
        const d = 1 + ((nz - 0.5) * 0.36 + (n2 - 0.5) * 0.1) * (1 - fl) + ((nz - 0.5) * 0.05 + (n2 - 0.5) * 0.035) * fl; lx *= d; ly *= fl > 0.99 ? 1 + (n2 - 0.5) * 0.06 : d;
        const o = r * W + a;
        let x = cx + sx * lx + upx * ly, y = cy + upy * ly, z = cz + sz * lx + upz * ly;
        pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z;
        suv[o * 2] = s / 1.36; suv[o * 2 + 1] = a / RAD * TILES; wet[o] = wetAt(x, y, z) * (1 - dayK);
        // baked light and occlusion: pockets darker, a soft dark line in the corner where the wall meets the floor, roof a bit darker
        const corner = Math.exp(-Math.pow((sa + 0.5) / 0.2, 2)) * Math.min(1, Math.abs(ca) * 1.6);
        const ao = (0.58 + 0.7 * nz) * (1 - 0.36 * corner) * (sa > 0 ? 1 - 0.22 * sa : 1);
        colTmp.setRGB(1.0, 0.9, 0.8).multiplyScalar(ao);
        colTmp.r += dayK * 0.5; colTmp.g += dayK * 0.5; colTmp.b += dayK * 0.48;
        col[o * 3] = colTmp.r; col[o * 3 + 1] = colTmp.g; col[o * 3 + 2] = colTmp.b;
        if (r < n - 1 && a < RAD) idx.push(o, o + W, o + 1, o + 1, o + W, o + W + 1);
      }
      if (fromMouth < 30) clipRing(r * W);
    });
    let keep = idx; if (open) { keep = []; for (let t = 0; t < idx.length; t += 3) if (!(cl[idx[t]] && cl[idx[t + 1]] && cl[idx[t + 2]])) keep.push(idx[t], idx[t + 1], idx[t + 2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSuv', new THREE.BufferAttribute(suv, 2)); g.setAttribute('aWet', new THREE.BufferAttribute(wet, 1)); g.setIndex(keep); g.computeVertexNormals();
    { // make sure the faces point outward (the soil is drawn from inside)
      const r0 = Math.floor(n / 2), mi = r0 * W + Math.floor(RAD * 0.75), ri = tn.rings[r0], nm = g.attributes.normal;
      const dot = (pos[mi * 3] - PX[ri]) * nm.getX(mi) + (pos[mi * 3 + 1] - PY[ri]) * nm.getY(mi) + (pos[mi * 3 + 2] - PZ[ri]) * nm.getZ(mi);
      if (dot < 0) { for (let q = 0; q < keep.length; q += 3) { const t = keep[q + 1]; keep[q + 1] = keep[q + 2]; keep[q + 2] = t; } g.setIndex(keep); g.computeVertexNormals(); } }
    const mesh = new THREE.Mesh(g, soilTun), grp = new THREE.Group(); grp.add(mesh); scene.add(grp); tn.group = grp;
    if (mouth && mouth.rings.length) mouths.push(mouth);
    // loose crumbs, dug pellets and sand grains along the floor (thickest at the edges, where feet push them), pebbles bedded in the walls
    const floorA = []; for (let a = 0; a <= RAD; a++) { const sa = Math.sin(a / RAD * Math.PI * 2); if (sa < -0.55) floorA.push(a); }
    const nc = Math.round(len * 9), cm = new THREE.InstancedMesh(crumbGeo, pebMat, nc); let q = 0;
    for (let c = 0; c < nc; c++) { const r = Math.floor(R() * (n - 1)), a = floorA[Math.floor(R() * floorA.length)], ca = Math.cos(a / RAD * Math.PI * 2); if (R() > 0.25 + Math.abs(ca)) continue;
      const o = r * W + a; if (cl[o] || cl[o + W]) continue; const t = R(), szr = R(), sz = 0.02 + szr * szr * 0.075;
      _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(pos[o * 3] + (pos[o * 3 + W * 3] - pos[o * 3]) * t + (R() - 0.5) * 0.08, pos[o * 3 + 1] + (pos[o * 3 + W * 3 + 1] - pos[o * 3 + 1]) * t + sz * 0.3, pos[o * 3 + 2] + (pos[o * 3 + W * 3 + 2] - pos[o * 3 + 2]) * t + (R() - 0.5) * 0.08), _q, _s.set(sz * (0.8 + R() * 0.5), sz * (0.6 + R() * 0.3), sz * (0.8 + R() * 0.5)));
      cm.setMatrixAt(q, _m); cm.setColorAt(q++, R() < 0.72 ? crumbCols[(R() * crumbCols.length) | 0] : colTmp.copy(pebCols[(R() * pebCols.length) | 0]).multiplyScalar(0.8)); }
    cm.count = q; grp.add(cm);
    const np = Math.round(len * 0.7), pm = new THREE.InstancedMesh(wallPebGeo, pebMat, np); q = 0;
    for (let c = 0; c < np; c++) { const vi = Math.floor(R() * (n - 1)) * W + Math.floor(R() * RAD); if (cl[vi]) continue; const sz = 0.04 + R() * R() * 0.13;
      _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]), _q, _s.set(sz, sz * 0.8, sz)); pm.setMatrixAt(q, _m); pm.setColorAt(q++, colTmp.copy(pebCols[(R() * pebCols.length) | 0]).lerp(crumbCols[2], 0.45)); }
    pm.count = q; grp.add(pm);
    // root hairs breaking through the roof, some with a bead of condensation in the damp, deep tunnels
    const roots = [], beads = [], topA = Math.round(RAD / 4);
    for (let r = 4; r < n - 4; r += 1 + Math.floor(R() * 14)) { const a = topA + Math.round((R() - 0.5) * RAD * 0.3), o = r * W + a; if (cl[o] || Math.abs(Math.cos(a / RAD * Math.PI * 2)) < 0.16) continue;
      const p0 = new THREE.Vector3(pos[o * 3], pos[o * 3 + 1] + 0.08, pos[o * 3 + 2]), ln = 0.3 + R() * 0.4, gg = PR.rootletGeo(p0, ln, r, R); roots.push(gg);
      if (p0.y < -7 && R() < 0.6) { const pp = gg.attributes.position, li = pp.count - 3; beads.push([pp.getX(li), pp.getY(li) - 0.02, pp.getZ(li), 0.022 + R() * 0.02]); } }
    if (roots.length) { const rm = new THREE.Mesh(mergeSimple(roots), rootMat); grp.add(rm); }
    if (beads.length) { const bm = new THREE.InstancedMesh(beadGeo, beadMat, beads.length); beads.forEach((b, i) => { _m.compose(_v.set(b[0], b[1], b[2]), _q.identity(), _s.set(b[3], b[3] * 1.25, b[3])); bm.setMatrixAt(i, _m); }); grp.add(bm); }
  });

  // is the ground open here? (a surfacing tunnel pokes through it)  h = ground height at (x, z)
  const openAt = (x, z, h) => { for (const m of mouths) for (const g of m.rings) { const dx = x - g.cx, dz = z - g.cz, al = dx * g.tx + dz * g.tz; if (Math.abs(al) > 0.3) continue; const lat = dx * g.sx + dz * g.sz; if (Math.abs(lat) > RX * 0.8) continue;
    if (g.cy + g.upy * RT * 0.9 * Math.sqrt(1 - (lat / RX) * (lat / RX)) > h) return true; } return false; };

  // roots: pale tap roots crossing chambers and rootlets hanging from the ceilings (merged per zone), beads of water in the deep rooms
  chambers.forEach(ch => { const geos = [], beads = [], top = ch.floor + ch.H * 0.92;
    const nr = ch.zone === 3 ? 3 : 2;
    for (let k = 0; k < nr; k++) { const a = R() * 3.14, dx = Math.cos(a), dz = Math.sin(a), sag = 0.15 + R() * 0.35;
      geos.push(PR.rootGeo([new THREE.Vector3(ch.c.x + dx * ch.R * 1.15, top + 0.6, ch.c.z + dz * ch.R * 1.15), new THREE.Vector3(ch.c.x + dx * ch.R * 0.4 + (R() - 0.5) * 2, top - sag, ch.c.z + dz * ch.R * 0.4), new THREE.Vector3(ch.c.x - dx * ch.R * 0.3, top - sag * 0.8, ch.c.z - dz * ch.R * 0.3 + (R() - 0.5) * 2), new THREE.Vector3(ch.c.x - dx * ch.R * 1.15, top + 0.4, ch.c.z - dz * ch.R * 1.15)], 0.2 + R() * 0.1, 0.1, k)); }
    const si = idxU(stops[ch.zone].u);
    for (let k = 0; k < 12; k++) { const a = R() * 6.28, r = R() * ch.R * 0.8, x = ch.c.x + Math.cos(a) * r, z = ch.c.z + Math.sin(a) * r; if (Math.hypot(x - PX[si], z - PZ[si]) < 2.2) continue; const y0 = floorAt(ch, x, z) + ch.H * (0.95 - (r / ch.R) ** 2 * 0.5), len = 0.5 + R() * 1.0;
      geos.push(PR.rootGeo([new THREE.Vector3(x, y0 + 0.3, z), new THREE.Vector3(x + (R() - 0.5) * 0.4, y0 - len * 0.5, z + (R() - 0.5) * 0.4), new THREE.Vector3(x + (R() - 0.5) * 0.6, y0 - len, z + (R() - 0.5) * 0.6)], 0.06, 0.018, k + 9));
      if (ch.zone >= 5) { const pp = geos[geos.length - 1].attributes.position, li = pp.count - 4; beads.push([pp.getX(li), pp.getY(li) - 0.03, pp.getZ(li), 0.03 + R() * 0.025]); } }
    zoneGroups[ch.zone].add(new THREE.Mesh(mergeSimple(geos), rootMat));
    if (beads.length) { const bm = new THREE.InstancedMesh(beadGeo, beadMat, beads.length); beads.forEach((b, i) => { _m.compose(_v.set(b[0], b[1], b[2]), _q.identity(), _s.set(b[3], b[3] * 1.25, b[3])); bm.setMatrixAt(i, _m); }); zoneGroups[ch.zone].add(bm); } });

  return { chambers, tunnels, zoneGroups, floorAt, inside, openAt, chamberOf: k => chambers.find(c => c.zone === k) };
}

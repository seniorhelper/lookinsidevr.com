// Volcano world: geometry builders (caves swept along the ride, chamber, shaft, terrain, instanced props)
import * as THREE from 'three';
import { fbm3, terrainH, clamp, sstep, CH, SHAFT, POND } from './path.js';
import { ensureRockAttrs } from './mats.js';

/* ---------- baked lava light: emitters in a spatial hash, sampled per vertex at load ---------- */
export class LightField {
  constructor(cell = 30) { this.cell = cell; this.map = new Map(); this.count = 0; }
  key(i, j, k) { return (i * 73856093) ^ (j * 19349663) ^ (k * 83492791); }
  add(x, y, z, r, g, b, rad) {
    const c = this.cell, k = this.key(Math.floor(x / c), Math.floor(y / c), Math.floor(z / c));
    let a = this.map.get(k); if (!a) { a = []; this.map.set(k, a); } a.push(x, y, z, r, g, b, Math.min(rad, c / 3)); this.count++;
  }
  sample(x, y, z, nx, ny, nz, out, o = 0) {
    const c = this.cell, ci = Math.floor(x / c), cj = Math.floor(y / c), ck = Math.floor(z / c); let R = 0, G = 0, B = 0;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (let k = ck - 1; k <= ck + 1; k++) {
      const a = this.map.get(this.key(i, j, k)); if (!a) continue;
      for (let e = 0; e < a.length; e += 7) {
        const dx = a[e] - x, dy = a[e + 1] - y, dz = a[e + 2] - z, d2 = dx * dx + dy * dy + dz * dz, rad = a[e + 6], r2 = rad * rad;
        if (d2 > 9 * r2) continue;
        const d = Math.sqrt(d2) + 1e-4, ndl = (dx * nx + dy * ny + dz * nz) / d;
        const k2 = r2 / (d2 + r2) * (1 - sstep(2 * rad, 3 * rad, d)) * (0.2 + 0.8 * Math.max(0, ndl));
        R += a[e + 3] * k2; G += a[e + 4] * k2; B += a[e + 5] * k2;
      }
    }
    out[o] = R; out[o + 1] = G; out[o + 2] = B;
  }
}
export function bakeLight(geo, field, extra) {
  const p = geo.attributes.position, n = geo.attributes.normal, cnt = p.count, L = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) {
    field.sample(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), L, i * 3);
    if (extra) extra(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), L, i * 3);
  }
  geo.setAttribute('aLight', new THREE.BufferAttribute(L, 3));
}


/* flip triangle winding if the normal at vertex i points away from (cx,cy,cz) (we want inside-facing walls) */
export function faceToward(g, i, cx, cy, cz) {
  const p = g.attributes.position, n = g.attributes.normal;
  const d = (cx - p.getX(i)) * n.getX(i) + (cy - p.getY(i)) * n.getY(i) + (cz - p.getZ(i)) * n.getZ(i);
  if (d < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } for (let k = 0; k < n.array.length; k++) n.array[k] = -n.array[k]; }
  return g;
}

/* inverted (inside-facing) mesh from a vertex grid rows x cols; fixes the seam normals */
function gridGeometry(pos, uv, fx, rows, cols, wrapSeam) {
  const g = new THREE.BufferGeometry(), idx = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, b, c, b, d, c);           // winding chosen so normals face the inside
  }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aFx', new THREE.BufferAttribute(fx, 3));
  g.computeVertexNormals();
  if (wrapSeam) {
    const n = g.attributes.normal;
    for (let i = 0; i < rows; i++) { const a = i * cols, b = a + cols - 1; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  }
  return g;
}

/* ---------- cave swept along the ride path with a varying cross-section ---------- */
// prof(s) -> { rx, ry, cx, cy, floor, amp, fx:[crust,wet,glow], clampT }
// returns geometry + "anchors" (sample wall points for props: ceiling / floor / wall)
export function sweepCave(curve, L, s0, s1, prof, seg = 48, ds = 1.25) {
  const nR = Math.max(2, Math.round((s1 - s0) / ds) + 1), cols = seg + 1;
  const pos = new Float32Array(nR * cols * 3), uv = new Float32Array(nR * cols * 2), fx = new Float32Array(nR * cols * 3);
  const P = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), Up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const anchors = { ceil: [], floor: [], wall: [] };
  for (let i = 0; i < nR; i++) {
    const s = s0 + (s1 - s0) * i / (nR - 1), u = ((s / L) % 1 + 1) % 1;
    curve.getPointAt(u, P); curve.getTangentAt(u, T);
    S.crossVectors(T, Y).normalize(); Up.crossVectors(S, T).normalize();
    const pr = prof(s), per = Math.PI * (pr.rx + pr.ry), rep = Math.max(1, Math.round(per / 3.2));
    for (let j = 0; j < cols; j++) {
      const th = -Math.PI / 2 + Math.PI + (j / seg) * Math.PI * 2;      // seam on the ceiling
      const c = Math.cos(th), sn = Math.sin(th);
      let lx = c * pr.rx, ly = sn * pr.ry; let nlx = c / pr.rx, nly = sn / pr.ry;
      if (ly < -pr.floor) { ly = -pr.floor + (ly + pr.floor) * 0.12; nlx *= 0.3; nly = -1; }
      const x0 = P.x + S.x * (lx + pr.cx) + Up.x * (ly + pr.cy), y0 = P.y + S.y * (lx + pr.cx) + Up.y * (ly + pr.cy), z0 = P.z + S.z * (lx + pr.cx) + Up.z * (ly + pr.cy);
      const nl = Math.hypot(nlx, nly) || 1, nx = (S.x * nlx + Up.x * nly) / nl, ny = (S.y * nlx + Up.y * nly) / nl, nz = (S.z * nlx + Up.z * nly) / nl;
      const isFloor = ly <= -pr.floor + 0.01;
      let dsp = fbm3(x0 / 7.5, y0 / 7.5, z0 / 7.5, 3) * pr.amp + fbm3(x0 / 2.4, y0 / 2.4, z0 / 2.4, 2) * pr.amp * 0.28;
      if (pr.bench && !isFloor) { const h1 = -0.3 * pr.ry + 0.3 * fbm3(x0 / 9, 0, z0 / 9, 2), h2 = 0.25 * pr.ry; dsp -= pr.bench * (Math.exp(-(((ly - h1) / 0.35) ** 2)) + 0.6 * Math.exp(-(((ly - h2) / 0.3) ** 2))); dsp += pr.bench * 0.5 * sstep(h1, h1 - 0.6, ly) * 0; }
      let x = x0 + nx * dsp * (isFloor ? 0.3 : 1), y = y0 + ny * dsp * (isFloor ? 0.3 : 1), z = z0 + nz * dsp * (isFloor ? 0.3 : 1);
      if (pr.clampT) { const th2 = terrainH(x, z) - 0.6; if (y > th2) y = th2; }
      const k = (i * cols + j);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      uv[k * 2] = s / 3.2; uv[k * 2 + 1] = (j / seg) * rep;
      fx[k * 3] = pr.fx[0]; fx[k * 3 + 1] = pr.fx[1] * (isFloor ? 0.5 : 1); fx[k * 3 + 2] = pr.fx[2];
      if ((i % 3) === 0 && (j % 4) === 0) {
        const a = sn > 0.75 ? anchors.ceil : isFloor ? anchors.floor : anchors.wall;
        a.push({ x, y, z, nx: -nx, ny: -ny, nz: -nz, s });
      }
    }
  }
  const geo = gridGeometry(pos, uv, fx, nR, cols, true);
  const mi = Math.floor(nR / 2); curve.getPointAt((((s0 + s1) / 2 / L) % 1 + 1) % 1, P);
  faceToward(geo, mi * cols + Math.floor(seg / 4), P.x, P.y, P.z);
  return { geo, anchors };
}

/* ---------- magma chamber: lumpy ellipsoid with strata, an entrance horn and a collar up into the shaft ---------- */
export function chamberPoint(th, ph, out) {
  const dx = Math.cos(ph) * Math.cos(th), dy = Math.sin(ph), dz = Math.cos(ph) * Math.sin(th);
  const k = 1 + 0.15 * fbm3(dx * 2.1 + 5, dy * 2.1, dz * 2.1, 3) + 0.05 * fbm3(dx * 7, dy * 7, dz * 7, 2);
  let x = dx * CH.rx * k, y = dy * (dy > 0 ? CH.top : CH.bot) * k, z = dz * CH.rx * k;
  const strata = 1 + 0.035 * Math.sin(y * 0.55 + 2 * fbm3(dx * 3, dy * 3, dz * 3, 2));     // old lava layers
  x *= strata; z *= strata;
  out[0] = CH.x + x; out[1] = CH.y + y; out[2] = CH.z + z; return out;
}
export function buildChamber(entryDir, nLat = 90, nLon = 180) {
  const rows = nLat + 1, cols = nLon + 1, pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), fx = new Float32Array(rows * cols * 3), p = [0, 0, 0];
  for (let i = 0; i < rows; i++) {
    const ph = -Math.PI / 2 + Math.PI * i / nLat;
    for (let j = 0; j < cols; j++) {
      const th = Math.PI * 2 * j / nLon; chamberPoint(th, ph, p);
      let x = p[0] - CH.x, y = p[1] - CH.y, z = p[2] - CH.z;
      // entrance horn toward the return tunnel
      const l = Math.hypot(x, y, z), ang = Math.acos(clamp((x * entryDir.x + y * entryDir.y + z * entryDir.z) / l, -1, 1));
      if (ang < 0.24) { const f = 1 + 0.9 * (1 - ang / 0.24) ** 2; x *= f; y *= f; z *= f; }
      // collar: the dome top opens into the conduit shaft
      const rho = Math.hypot(x, z), cr = SHAFT.r + 3.5;
      if (y > 0 && rho < cr + 4) { const t = clamp((cr + 4 - rho) / 4, 0, 1); const nr = Math.max(rho, cr) ; const sc = rho > 0.01 ? nr / rho : 1; x *= sc; z *= sc; if (rho < 0.01) { x = cr * Math.cos(th); z = cr * Math.sin(th); } y += t * 22; }
      const k = i * cols + j;
      pos[k * 3] = x + CH.x; pos[k * 3 + 1] = y + CH.y; pos[k * 3 + 2] = z + CH.z;
      uv[k * 2] = j / nLon * 15; uv[k * 2 + 1] = i / nLat * 6;
      const yy = y + CH.y;
      fx[k * 3] = 0; fx[k * 3 + 1] = 0.35 + 0.5 * sstep(CH.lake + 9, CH.lake + 1, yy); fx[k * 3 + 2] = 0.02 + 0.98 * sstep(CH.lake + 9, CH.lake + 0.5, yy);
    }
  }
  // reverse winding vs sweep (lat/long grid runs the other way)
  const g = new THREE.BufferGeometry(), idx = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aFx', new THREE.BufferAttribute(fx, 3));
  g.computeVertexNormals();
  return faceToward(g, Math.floor(rows / 2) * cols + 7, CH.x, CH.y, CH.z);
}

/* ---------- conduit shaft: rough vertical pipe, exit horn toward the gallery, closes into darkness above ---------- */
export function buildShaft(exitAng, exitY, y0 = SHAFT.y0, y1 = SHAFT.y1, seg = 84) {
  const dy = 1.4, rows = Math.round((y1 - y0) / dy) + 1, cols = seg + 1;
  const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), fx = new Float32Array(rows * cols * 3);
  for (let i = 0; i < rows; i++) {
    const y = y0 + (y1 - y0) * i / (rows - 1);
    for (let j = 0; j < cols; j++) {
      const th = Math.PI * 2 * j / seg, c = Math.cos(th), s = Math.sin(th);
      let r = SHAFT.r * (1 + 0.13 * fbm3(c * 1.6 + 3, y / 9, s * 1.6, 3) + 0.04 * fbm3(c * 5, y / 2.5, s * 5, 2)) * (1 + 0.04 * Math.sin(y * 0.8 + th * 2));
      let da = Math.atan2(Math.sin(th - exitAng), Math.cos(th - exitAng));
      const hy = (y - exitY) / 6.5, ha = da / 0.42;
      if (Math.abs(hy) < 1 && Math.abs(ha) < 1) r += 13 * (1 - hy * hy) ** 2 * (1 - ha * ha) ** 2;
      r *= 1 - sstep(y1 - 10, y1, y) * 0.92;                      // closes above, lost in the dark
      r += sstep(y0 + 8, y0, y) * 4;                               // flare where it meets the chamber
      const k = i * cols + j;
      pos[k * 3] = c * r; pos[k * 3 + 1] = y; pos[k * 3 + 2] = s * r;
      uv[k * 2] = j / seg * 30; uv[k * 2 + 1] = y / 3.2;
      fx[k * 3] = 0; fx[k * 3 + 1] = 0.45; fx[k * 3 + 2] = 0.06;
    }
  }
  const g = new THREE.BufferGeometry(), idx = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aFx', new THREE.BufferAttribute(fx, 3));
  g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i < rows; i++) { const a = i * cols, b = a + cols - 1, x = n.getX(a) + n.getX(b), yv = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, yv, z) || 1; n.setXYZ(a, x / l, yv / l, z / l); n.setXYZ(b, x / l, yv / l, z / l); }
  const mi = Math.floor(rows / 3) * cols + 3; return faceToward(g, mi, 0, g.attributes.position.getY(mi), 0);
}

/* ---------- outer mountain: polar grid on the given ring radii, carved under the exterior ride ---------- */
// Normals are computed over the whole grid, then the grid is cut into parts (crater floor / wall / flank) that share
// their boundary rows, so each part can have its own UV layout and material without a lighting seam.
export function buildTerrain(carve, fxFn, radii, NA, parts) {
  const rows = radii.length, cols = NA + 1, pos = new Float32Array(rows * cols * 3), fx = new Float32Array(rows * cols * 3), f3 = [0, 0, 0];
  for (let i = 0; i < rows; i++) {
    const r = radii[i];
    for (let j = 0; j < cols; j++) {
      const a = Math.PI * 2 * j / NA, x = Math.cos(a) * r, z = Math.sin(a) * r;
      let y = terrainH(x, z); y = carve(x, y, z);
      const k = i * cols + j; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      fxFn(x, y, z, f3); fx[k * 3] = f3[0]; fx[k * 3 + 1] = f3[1]; fx[k * 3 + 2] = f3[2];
    }
  }
  const mkIdx = (i0, i1, flip) => { const idx = []; for (let i = i0; i < i1; i++) for (let j = 0; j < cols - 1; j++) { const a = (i - i0) * cols + j, b = a + 1, c = a + cols, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } return idx; };
  const full = new THREE.BufferGeometry(); full.setAttribute('position', new THREE.BufferAttribute(pos, 3)); full.setIndex(mkIdx(0, rows - 1, false)); full.computeVertexNormals();
  const flip = full.attributes.normal.getY(cols * 5 + 3) < 0;
  if (flip) { full.setIndex(mkIdx(0, rows - 1, true)); full.computeVertexNormals(); }
  const nrm = full.attributes.normal.array;
  for (let i = 0; i < rows; i++) { const a = (i * cols) * 3, b = (i * cols + cols - 1) * 3, x = nrm[a] + nrm[b], y = nrm[a + 1] + nrm[b + 1], z = nrm[a + 2] + nrm[b + 2], l = Math.hypot(x, y, z) || 1; nrm[a] = nrm[b] = x / l; nrm[a + 1] = nrm[b + 1] = y / l; nrm[a + 2] = nrm[b + 2] = z / l; }
  full.dispose();
  return parts.map(({ i0, i1, uv }) => {
    const n = (i1 - i0 + 1) * cols, o = i0 * cols * 3, g = new THREE.BufferGeometry(), uvs = new Float32Array(n * 2), t2 = [0, 0];
    for (let i = i0; i <= i1; i++) for (let j = 0; j < cols; j++) { const k = i * cols + j, q = (i - i0) * cols + j; uv(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], radii[i], j / NA, t2); uvs[q * 2] = t2[0]; uvs[q * 2 + 1] = t2[1]; }
    g.setAttribute('position', new THREE.BufferAttribute(pos.slice(o, o + n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm.slice(o, o + n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setAttribute('aFx', new THREE.BufferAttribute(fx.slice(o, o + n * 3), 3)); g.setIndex(mkIdx(i0, i1, flip));
    return g;
  });
}

/* ---------- ribbon (lava river / fall) along a 3D polyline ---------- */
export function ribbon(pts, width, upHint, follow) {
  // pts: array of [x,y,z]; follow(x,z,y)->y lets cross-section hug the ground
  const n = pts.length, cross = 5, pos = new Float32Array(n * cross * 3), uv = new Float32Array(n * cross * 2);
  let acc = 0; const T = new THREE.Vector3(), S = new THREE.Vector3(), up = upHint || new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(T, up).normalize();
    if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    const w = typeof width === 'function' ? width(i / (n - 1)) : width;
    for (let j = 0; j < cross; j++) {
      const v = j / (cross - 1), o = (v - 0.5) * w * 2;
      let x = pts[i][0] + S.x * o, y = pts[i][1] + S.y * o, z = pts[i][2] + S.z * o;
      if (follow) y = follow(x, z, y, v);
      const k = i * cross + j; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = acc; uv[k * 2 + 1] = v;
    }
  }
  const g = new THREE.BufferGeometry(), idx = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < cross - 1; j++) { const a = i * cross + j, b = a + 1, c = a + cross, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}

/* ---------- instanced props ---------- */
export function boulderGeo(seed, detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.32 * fbm3(x * 1.3 + seed, y * 1.3, z * 1.3, 3);
    p.setXYZ(i, x * k, y * k * 0.72, z * k);
  }
  g.computeVertexNormals();
  const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + p.getZ(i) * 0.7) * 0.6; uv[i * 2 + 1] = p.getY(i) * 0.6; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return ensureRockAttrs(g);
}
export function hexColumnGeo() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), top = new THREE.CircleGeometry(1, 6);
  top.rotateX(-Math.PI / 2); top.translate(0, 0.5, 0);
  // bevel-ish: slightly domed top
  
  const merged = mergeGeos([g, top]);
  const p = merged.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = Math.atan2(p.getZ(i), p.getX(i)) * 0.5 + p.getY(i) * 0.05; uv[i * 2 + 1] = p.getY(i) * 3 + p.getX(i) * 0.3; }
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.computeVertexNormals();
  return ensureRockAttrs(merged);
}
export function mergeGeos(list) {
  let nv = 0, ni = 0; list.forEach(g => { g = g.index ? g : g; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(nv * 3), idx = []; let off = 0;
  list.forEach(g => { pos.set(g.attributes.position.array, off * 3); const ix = g.index ? g.index.array : [...Array(g.attributes.position.count).keys()]; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + off); off += g.attributes.position.count; });
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setIndex(idx); return m;
}
export function crystalGeo(sides = 6, tip = 0.35) {
  // prism with pointed tip, base at y=0, height 1
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1 - tip, sides, 1, false); g.translate(0, (1 - tip) / 2, 0);
  const t = new THREE.ConeGeometry(0.5, tip, sides, 1, true); t.translate(0, 1 - tip / 2, 0);
  const m = mergeGeos([g, t]); m.computeVertexNormals();
  const p = m.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) + p.getZ(i); uv[i * 2 + 1] = p.getY(i); }
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return ensureRockAttrs(m);
}
export function stalactiteGeo() {
  const g = new THREE.ConeGeometry(0.22, 1, 7, 4, true); g.rotateX(Math.PI); g.translate(0, -0.5, 0);   // hangs down from y=0
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = 1 + 0.25 * Math.sin(y * 9 + p.getX(i) * 20); p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w); }
  g.computeVertexNormals(); ensureRockAttrs(g);
  const fx = g.attributes.aFx; for (let i = 0; i < p.count; i++) { const tipK = sstep(-0.55, -1.0, p.getY(i)); fx.setXYZ(i, 0, 0.9, 0.4 + tipK * 1.6); }
  return g;
}
// instanced mesh + per-instance baked light
export function instanced(geo, mat, list, field, opts = {}) {
  geo = geo.clone();
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new THREE.Vector3(), Pp = new THREE.Vector3(), E = new THREE.Euler(), out = [0, 0, 0];
  const IL = new Float32Array(list.length * 3);
  list.forEach((it, i) => {
    if (it.q) Q.copy(it.q); else Q.setFromEuler(E.set(it.rx || 0, it.ry || 0, it.rz || 0));
    Pp.set(it.x, it.y, it.z); Sc.set(it.sx, it.sy, it.sz); M.compose(Pp, Q, Sc); m.setMatrixAt(i, M);
    if (field) { field.sample(it.x, it.y + (opts.lift ?? 0.5), it.z, 0, 1, 0, out); IL[i * 3] = out[0] * (opts.lk ?? 0.7); IL[i * 3 + 1] = out[1] * (opts.lk ?? 0.7); IL[i * 3 + 2] = out[2] * (opts.lk ?? 0.7); }
    if (it.c) m.setColorAt(i, it.c);
  });
  geo.setAttribute('aILight', new THREE.InstancedBufferAttribute(IL, 3));
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}
export { POND };

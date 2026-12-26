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

// push a point out to at least R metres from the whole ride line (path samples every 0.4 m in a 2 m hash, built once)
const CLEAR = new WeakMap();
function rideClearance(curve, L, R = 1.4) {
  let grid = CLEAR.get(curve);
  if (!grid) { grid = new Map(); const n = Math.ceil(L / 0.4), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) { curve.getPointAt(i / n, p); const k = Math.floor(p.x / 2) + ',' + Math.floor(p.y / 2) + ',' + Math.floor(p.z / 2); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(p.x, p.y, p.z); }
    CLEAR.set(curve, grid); }
  return (x, y, z, out) => {
    for (let pass = 0; pass < 2; pass++) {
      const cx = Math.floor(x / 2), cy = Math.floor(y / 2), cz = Math.floor(z / 2); let best = R * R, bx = 0, by = 0, bz = 0, hit = false;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const l = grid.get((cx + i) + ',' + (cy + j) + ',' + (cz + k)); if (!l) continue;
        for (let e = 0; e < l.length; e += 3) { const d = (x - l[e]) ** 2 + (y - l[e + 1]) ** 2 + (z - l[e + 2]) ** 2; if (d < best) { best = d; bx = l[e]; by = l[e + 1]; bz = l[e + 2]; hit = true; } } }
      if (!hit) break;
      const d = Math.sqrt(best), f = R / Math.max(d, 0.05); x = bx + (x - bx) * f; y = by + (y - by) * f; z = bz + (z - bz) * f;
    }
    out[0] = x; out[1] = y; out[2] = z;
  };
}

// open a surface where the ride passes through it: drop every triangle that comes within R metres of the ride line between arc
// lengths s0 and s1 (a tunnel mouth in a hillside, the doorway from one set into the next). Vertices stay, only the index changes.
// Returns the number of triangles removed.
const RIDE = new WeakMap();
export function cutNearRide(geo, curve, L, R, s0 = 0, s1 = L) {
  let pts = RIDE.get(curve);
  if (!pts) { const n = Math.ceil(L / 0.4), p = new THREE.Vector3(); pts = new Float32Array(n * 3); for (let i = 0; i < n; i++) { curve.getPointAt(i / n, p); pts[i * 3] = p.x; pts[i * 3 + 1] = p.y; pts[i * 3 + 2] = p.z; } RIDE.set(curve, pts); }
  const n = pts.length / 3, C = Math.max(2, R), grid = new Map(), K = (i, j, k) => i + ',' + j + ',' + k;
  for (let q = Math.floor(s0 / L * n); q <= Math.ceil(s1 / L * n); q++) { const i = ((q % n) + n) % n, k = K(Math.floor(pts[i * 3] / C), Math.floor(pts[i * 3 + 1] / C), Math.floor(pts[i * 3 + 2] / C)); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); }
  const pa = geo.attributes.position, ix = geo.index.array, keep = [], tri = new THREE.Triangle(), p = new THREE.Vector3(), cp = new THREE.Vector3(), R2 = R * R;
  for (let t = 0; t < ix.length; t += 3) {
    tri.a.fromBufferAttribute(pa, ix[t]); tri.b.fromBufferAttribute(pa, ix[t + 1]); tri.c.fromBufferAttribute(pa, ix[t + 2]); const { a, b, c } = tri; let hit = false;
    const i0 = Math.floor((Math.min(a.x, b.x, c.x) - R) / C), i1 = Math.floor((Math.max(a.x, b.x, c.x) + R) / C), j0 = Math.floor((Math.min(a.y, b.y, c.y) - R) / C), j1 = Math.floor((Math.max(a.y, b.y, c.y) + R) / C), k0 = Math.floor((Math.min(a.z, b.z, c.z) - R) / C), k1 = Math.floor((Math.max(a.z, b.z, c.z) + R) / C);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) * (k1 - k0 + 1) > grid.size * 4) { grid.forEach(l => { if (!hit) for (const e of l) { p.set(pts[e * 3], pts[e * 3 + 1], pts[e * 3 + 2]); if (tri.closestPointToPoint(p, cp).distanceToSquared(p) < R2) { hit = true; break; } } }); }
    else for (let i = i0; i <= i1 && !hit; i++) for (let j = j0; j <= j1 && !hit; j++) for (let k = k0; k <= k1 && !hit; k++) { const l = grid.get(K(i, j, k)); if (!l) continue;
      for (const e of l) { p.set(pts[e * 3], pts[e * 3 + 1], pts[e * 3 + 2]); if (tri.closestPointToPoint(p, cp).distanceToSquared(p) < R2) { hit = true; break; } } }
    if (!hit) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  }
  const cut = (ix.length - keep.length) / 3; if (cut) geo.setIndex(keep); return cut;
}

/* ---------- cave swept along the ride path with a varying cross-section ---------- */
// prof(s) -> { rx, ry, cx, cy, floor, amp, fx:[crust,wet,glow], clampT }
// returns geometry + "anchors" (sample wall points for props: ceiling / floor / wall)
export function sweepCave(curve, L, s0, s1, prof, seg = 48, ds = 1.25) {
  seg = Math.round(seg * 1.75); ds *= 0.62;   // fine enough to carry real relief: broken blocks and ledges, not a smooth pipe
  const nR = Math.max(2, Math.round((s1 - s0) / ds) + 1), cols = seg + 1;
  const pos = new Float32Array(nR * cols * 3), uv = new Float32Array(nR * cols * 2), fx = new Float32Array(nR * cols * 3);
  const P = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), Up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const anchors = { ceil: [], floor: [], wall: [] };
  const clear = rideClearance(curve, L), fix = [0, 0, 0];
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
      let dsp = fbm3(x0 / 7.5, y0 / 7.5, z0 / 7.5, 3) * pr.amp + fbm3(x0 / 2.4, y0 / 2.4, z0 / 2.4, 2) * pr.amp * 0.34
        + (0.16 - Math.abs(fbm3(x0 / 2.9 + 11, y0 / 2.1, z0 / 2.9, 2))) * pr.amp * 0.75 + fbm3(x0 / 1.05, y0 / 1.05 + 5, z0 / 1.05, 2) * 0.26;   // angular breaks + knobs
      if (pr.bench && !isFloor) { const h1 = -0.3 * pr.ry + 0.3 * fbm3(x0 / 9, 0, z0 / 9, 2), h2 = 0.25 * pr.ry; dsp -= pr.bench * (Math.exp(-(((ly - h1) / 0.35) ** 2)) + 0.6 * Math.exp(-(((ly - h2) / 0.3) ** 2))); dsp += pr.bench * 0.5 * sstep(h1, h1 - 0.6, ly) * 0; }
      const fk = isFloor ? 0.14 : 1; let x = x0 + nx * dsp * fk, y = y0 + ny * dsp * fk, z = z0 + nz * dsp * fk;
      if (pr.clampT) { const th2 = terrainH(x, z) - 0.6; if (y > th2) y = th2; }
      const k = (i * cols + j);
      // nothing from any wall (bumps, a ceiling folded down at a tunnel mouth, one tunnel crossing another) may come near the rider's eyes
      clear(x, y, z, fix); x = fix[0]; y = fix[1]; z = fix[2];
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      uv[k * 2] = s / 3.2; uv[k * 2 + 1] = (j / seg) * rep;
      fx[k * 3] = pr.fx[0]; fx[k * 3 + 1] = pr.fx[1] * (isFloor ? 0.5 : 1); fx[k * 3 + 2] = pr.fx[2];
      if ((i % 5) === 0 && (j % 7) === 0) {
        const a = sn > 0.75 ? anchors.ceil : isFloor ? anchors.floor : anchors.wall;
        a.push({ x, y, z, nx: -nx, ny: -ny, nz: -nz, s });
      }
    }
  }
  const geo = gridGeometry(pos, uv, fx, nR, cols, true);
  const mi = Math.floor(nR / 2); curve.getPointAt((((s0 + s1) / 2 / L) % 1 + 1) % 1, P);
  faceToward(geo, mi * cols + Math.floor(seg / 4), P.x, P.y, P.z);
  // the points are all clear of the ride, but a face between two of them can still span it (a ceiling folded flat at a tunnel mouth): drop those faces
  cutNearRide(geo, curve, L, 1.3);
  return { geo, anchors };
}

/* ---------- magma chamber: lumpy ellipsoid with strata, an entrance horn and a collar up into the shaft ---------- */
export function chamberPoint(th, ph, out) {
  const dx = Math.cos(ph) * Math.cos(th), dy = Math.sin(ph), dz = Math.cos(ph) * Math.sin(th);
  const k = 1 + 0.15 * fbm3(dx * 2.1 + 5, dy * 2.1, dz * 2.1, 3) + 0.05 * fbm3(dx * 7, dy * 7, dz * 7, 2);
  let x = dx * CH.rx * k, y = dy * (dy > 0 ? CH.top : CH.bot) * k, z = dz * CH.rx * k;
  const strata = 1 + 0.012 * Math.sin(y * 0.55 + 5 * fbm3(dx * 3, dy * 3, dz * 3, 2)) + 0.05 * fbm3(dx * 11, dy * 8, dz * 11, 3);     // broken, uneven old flows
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
      let r = SHAFT.r * (1 + 0.13 * fbm3(c * 1.6 + 3, y / 9, s * 1.6, 3) + 0.04 * fbm3(c * 5, y / 2.5, s * 5, 2)) * (1 + 0.075 * fbm3(c * 9 + 7, y / 1.7, s * 9, 3));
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

/* ---------- ground sampler: exact height of the built meshes (xz bucket grid of their triangles) ---------- */
// sample(x, z, yMax) -> the highest surface at (x, z) that is not above yMax, or null when there is none
export function heightSampler(geos, cell = 2) {
  const tris = [], grid = new Map(), key = (i, j) => i * 100003 + j;
  geos.forEach(g => { const p = g.attributes.position.array, ix = g.index ? g.index.array : null, n = ix ? ix.length : p.length / 3;
    for (let t = 0; t < n; t += 3) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2, o = tris.length;
      tris.push(p[a * 3], p[a * 3 + 1], p[a * 3 + 2], p[b * 3], p[b * 3 + 1], p[b * 3 + 2], p[c * 3], p[c * 3 + 1], p[c * 3 + 2]);
      const x0 = Math.floor(Math.min(p[a * 3], p[b * 3], p[c * 3]) / cell), x1 = Math.floor(Math.max(p[a * 3], p[b * 3], p[c * 3]) / cell);
      const z0 = Math.floor(Math.min(p[a * 3 + 2], p[b * 3 + 2], p[c * 3 + 2]) / cell), z1 = Math.floor(Math.max(p[a * 3 + 2], p[b * 3 + 2], p[c * 3 + 2]) / cell);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = key(i, j); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(o); } } });
  const T = new Float32Array(tris);
  return (x, z, yMax = Infinity) => {
    const l = grid.get(key(Math.floor(x / cell), Math.floor(z / cell))); if (!l) return null; let best = null;
    for (let q = 0; q < l.length; q++) { const o = l[q];
      const ax = T[o], az = T[o + 2], bx = T[o + 3], bz = T[o + 5], cx = T[o + 6], cz = T[o + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
      const w0 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w1 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const y = w0 * T[o + 1] + w1 * T[o + 4] + w2 * T[o + 7]; if (y <= yMax && (best === null || y > best)) best = y; }
    return best;
  };
}
// rest every rock on the ground: sample the ground under the rock's lowest vertices and sink it a little; drop rocks
// with no ground under them or on faces too steep to hold them. Returns the kept items (y updated in place).
export function seatRocks(geo, list, sample, o = {}) {
  const pa = geo.attributes.position, step = Math.max(1, Math.floor(pa.count / 90)), V = [];
  for (let i = 0; i < pa.count; i += step) V.push(new THREE.Vector3(pa.getX(i), pa.getY(i), pa.getZ(i)));
  const Q = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3(), embed = o.embed ?? 0.14, maxSlope = o.maxSlope ?? 0.95, out = [];
  for (const it of list) {
    if (it.q) Q.copy(it.q); else Q.setFromEuler(E.set(it.rx || 0, it.ry || 0, it.rz || 0));
    const D = V.map(p => v.copy(p).multiply(new THREE.Vector3(it.sx, it.sy, it.sz)).applyQuaternion(Q).toArray());
    let lo = 1e9, hi = -1e9; D.forEach(d => { lo = Math.min(lo, d[1]); hi = Math.max(hi, d[1]); }); const ht = hi - lo;
    const yq = it.y + ht + (o.above ?? 2.5), ys = [], gs = [], xs = []; let miss = 0, n = 0;
    D.forEach(d => { if (d[1] > lo + 0.3 * ht) return; n++; const g = sample(it.x + d[0], it.z + d[2], yq); if (g === null) { miss++; return; } ys.push(g - d[1]); gs.push(g); xs.push(d); });
    if (!ys.length || miss > n * 0.25) continue;
    let w = 0; for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) w = Math.max(w, Math.hypot(xs[a][0] - xs[b][0], xs[a][2] - xs[b][2]));
    if (Math.max(...gs) - Math.min(...gs) > maxSlope * Math.max(w, 0.05) + 0.03) continue;
    ys.sort((a, b) => a - b); it.y = ys[Math.floor(ys.length * 0.5)] - embed * ht; out.push(it);
  }
  return out;
}
// angular basalt block: lumpy core cut by a few flat fracture planes, creased normals (flat faces, soft small bumps),
// box-projected UVs per face so the vesicular basalt texture is not smeared
export function basaltRockGeo(seed, detail = 2, cuts = 5, flat = 0.75) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, r = mulb(seed * 7919 + 13), P = [];
  const planes = []; for (let k = 0; k < cuts; k++) { const n = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 1.4, r() - 0.5).normalize(); planes.push([n, 0.5 + r() * 0.3]); }
  const sc = [1, flat * (0.85 + r() * 0.3), 0.8 + r() * 0.35];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.2 * fbm3(x * 1.4 + seed, y * 1.4, z * 1.4, 3) + 0.05 * fbm3(x * 4.5 - seed, y * 4.5, z * 4.5, 2);
    x *= k; y *= k; z *= k;
    for (const [n, d] of planes) { const s = x * n.x + y * n.y + z * n.z; if (s > d) { x -= (s - d) * n.x; y -= (s - d) * n.y; z -= (s - d) * n.z; } }
    p.setXYZ(i, x * sc[0], y * sc[1], z * sc[2]);
  }
  // creased normals: average face normals over coincident vertices only across shallow edges
  const nV = p.count, fn = new Float32Array(nV * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < nV; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); b.sub(a); c.sub(a); b.cross(c).normalize(); for (let k = 0; k < 3; k++) fn.set([b.x, b.y, b.z], (i + k) * 3); }
  const groups = new Map(); for (let i = 0; i < nV; i++) { const kk = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); let l = groups.get(kk); if (!l) groups.set(kk, l = []); l.push(i); }
  const nrm = new Float32Array(nV * 3), cosT = Math.cos(0.6);
  groups.forEach(l => l.forEach(i => { let x = 0, y = 0, z = 0; l.forEach(j => { const d = fn[i * 3] * fn[j * 3] + fn[i * 3 + 1] * fn[j * 3 + 1] + fn[i * 3 + 2] * fn[j * 3 + 2]; if (d > cosT) { x += fn[j * 3]; y += fn[j * 3 + 1]; z += fn[j * 3 + 2]; } }); const ll = Math.hypot(x, y, z) || 1; nrm.set([x / ll, y / ll, z / ll], i * 3); }));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const uv = new Float32Array(nV * 2);
  for (let i = 0; i < nV; i += 3) { const ax = Math.abs(fn[i * 3]), ay = Math.abs(fn[i * 3 + 1]), az = Math.abs(fn[i * 3 + 2]);
    for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); let u, w; if (ay >= ax && ay >= az) { u = x; w = z; } else if (ax >= az) { u = z; w = y; } else { u = x; w = y; } uv[k * 2] = u * 0.55 + seed * 0.37; uv[k * 2 + 1] = w * 0.55 + seed * 0.21; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return ensureRockAttrs(g);
}
function mulb(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- lava tongue: a convex, curved flow that hugs a surface (normal fn gives the surface normal per point) ---------- */
// pts [x,y,z]; width(t); nrm(i) -> THREE.Vector3 surface normal; bulge: height of the crown as a fraction of the half-width.
// uv.x = arc length, uv.y = 0..1 across (the lava shader cools the edges from uv.y)
export function lavaTongue(pts, width, nrm, bulge = 0.35, cross = 9) {
  const n = pts.length, pos = new Float32Array(n * cross * 3), uv = new Float32Array(n * cross * 2), T = new THREE.Vector3(), S = new THREE.Vector3();
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], N = nrm(i);
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(T, N).normalize();
    if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    const w = typeof width === 'function' ? width(i / (n - 1)) : width;
    for (let j = 0; j < cross; j++) {
      const v = j / (cross - 1), o = (v - 0.5) * 2, h = bulge * w * (1 - o * o) * (0.85 + 0.15 * Math.sin(i * 0.9 + j));
      const k = i * cross + j;
      pos[k * 3] = pts[i][0] + S.x * o * w + N.x * h; pos[k * 3 + 1] = pts[i][1] + S.y * o * w + N.y * h; pos[k * 3 + 2] = pts[i][2] + S.z * o * w + N.z * h;
      uv[k * 2] = acc; uv[k * 2 + 1] = v;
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

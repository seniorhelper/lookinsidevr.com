// Geometry helpers for the Human Body world (all procedural).

// 3D value noise (deterministic)
function h3(x, y, z) { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
}
export const fbm3 = (x, y, z) => (noise3(x, y, z) * 0.57 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.29 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.14);

/* Tube from ring data. rings: array of { p:[x,y,z], x:[..], y:[..], r, s }.
   disp(i, ang, ring) -> radius multiplier. inward=true: normals face the lumen (for riding inside). */
export function ringTube(THREE, rings, radial, o = {}) {
  const n = rings.length, cols = radial + 1;
  const col = o.shade ? new Float32Array(n * cols * 3) : null, pos = new Float32Array(n * cols * 3), uv = new Float32Array(n * cols * 2), aS = new Float32Array(n * cols), aR = new Float32Array(n * cols);
  const around = o.around || 1, texLen = o.texLen || 9;
  for (let i = 0; i < n; i++) {
    const R = rings[i];
    for (let j = 0; j < cols; j++) {
      const a = (j % radial) / radial * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const r = R.r * (o.disp ? o.disp(i, a, R) : 1);
      const k = (i * cols + j);
      if (col) { const sh = o.shade(i, a, R); col[k * 3] = sh; col[k * 3 + 1] = sh; col[k * 3 + 2] = sh; }
      pos[k * 3] = R.p[0] + (R.x[0] * c + R.y[0] * s) * r;
      pos[k * 3 + 1] = R.p[1] + (R.x[1] * c + R.y[1] * s) * r;
      pos[k * 3 + 2] = R.p[2] + (R.x[2] * c + R.y[2] * s) * r;
      uv[k * 2] = R.s / texLen; uv[k * 2 + 1] = j / radial * around + (o.twist ? R.s / texLen * o.twist : 0);
      aS[k] = R.s; aR[k] = R.r;
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * cols + j, b = (i + 1) * cols + j, c = a + 1, d = b + 1;
    if (o.inward) idx.push(a, c, b, c, d, b); else idx.push(a, b, c, c, b, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (o.pulse) { g.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); g.setAttribute('aR', new THREE.BufferAttribute(aR, 1)); }
  g.setIndex(idx); g.computeVertexNormals();
  // weld the seam normals
  const nr = g.attributes.normal.array;
  for (let i = 0; i < n; i++) { const a = (i * cols) * 3, b = (i * cols + radial) * 3; for (let q = 0; q < 3; q++) { const m = (nr[a + q] + nr[b + q]) * 0.5; nr[a + q] = nr[b + q] = m; } }
  // make sure normals face the way we want (lumen for inward)
  const k = Math.floor(n / 2) * cols, P = rings[Math.floor(n / 2)].p;
  const dx = P[0] - pos[k * 3], dy = P[1] - pos[k * 3 + 1], dz = P[2] - pos[k * 3 + 2];
  const dot = dx * nr[k * 3] + dy * nr[k * 3 + 1] + dz * nr[k * 3 + 2];
  if ((dot > 0) !== !!o.inward) {
    for (let q = 0; q < nr.length; q++) nr[q] = -nr[q];
    const ia = g.index.array; for (let q = 0; q < ia.length; q += 3) { const t = ia[q + 1]; ia[q + 1] = ia[q + 2]; ia[q + 2] = t; }
  }
  g.computeBoundingSphere();
  return g;
}

/* rings along a polyline / CatmullRom of points with parallel-transported frames. rFn(t, sMeters) -> radius */
export function curveRings(THREE, pts, step, rFn) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const L = curve.getLength(), n = Math.max(2, Math.ceil(L / step) + 1);
  const fr = curve.computeFrenetFrames(n - 1, false);
  const rings = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), p = curve.getPointAt(t);
    rings.push({ p: [p.x, p.y, p.z], x: fr.normals[i].toArray(), y: fr.binormals[i].toArray(), r: rFn(t, t * L), s: t * L, t });
  }
  return rings;
}

export function mergeGeos(THREE, geos) {
  const names = Object.keys(geos[0].attributes);
  let nv = 0, ni = 0; geos.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const out = new THREE.BufferGeometry(); const idx = new Uint32Array(ni);
  names.forEach(nm => {
    const sz = geos[0].attributes[nm].itemSize, arr = new Float32Array(nv * sz); let o = 0;
    geos.forEach(g => { arr.set(g.attributes[nm].array, o); o += g.attributes[nm].array.length; });
    out.setAttribute(nm, new THREE.BufferAttribute(arr, sz));
  });
  let vo = 0, io = 0;
  geos.forEach(g => { const c = g.attributes.position.count; if (g.index) { const a = g.index.array; for (let q = 0; q < a.length; q++) idx[io++] = a[q] + vo; } else for (let q = 0; q < c; q++) idx[io++] = q + vo; vo += c; });
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere();
  return out;
}

/* lumpy blob (cells): icosahedron displaced by noise */
export function blob(THREE, r, detail, amt, freq, seed = 0, stretch = [1, 1, 1]) {
  let g = new THREE.IcosahedronGeometry(r, detail);
  g = g.index ? g : mergeVerts(THREE, g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.sqrt(x * x + y * y + z * z) || 1;
    const n = fbm3(x / r * freq + seed, y / r * freq + seed * 1.7, z / r * freq - seed);
    const k = 1 + (n - 0.5) * 2 * amt;
    p.setXYZ(i, x / l * r * k * stretch[0], y / l * r * k * stretch[1], z / l * r * k * stretch[2]);
  }
  g.computeVertexNormals(); return g;
}
// weld duplicated vertices of a non-indexed geometry (positions only + normals recomputed)
export function mergeVerts(THREE, g) {
  const p = g.attributes.position, map = new Map(), verts = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const key = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
    let k = map.get(key); if (k === undefined) { k = verts.length / 3; map.set(key, k); verts.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(k);
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  // spherical uv
  const uv = []; for (let i = 0; i < verts.length; i += 3) { const x = verts[i], y = verts[i + 1], z = verts[i + 2], l = Math.hypot(x, y, z) || 1; uv.push(Math.atan2(z, x) / 6.283 + 0.5, Math.acos(y / l) / 3.1416); }
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx); return out;
}

/* biconcave red-cell disc (Evans-Fung profile), lathe around Y. uv.y runs centre-top -> rim -> centre-bottom */
export function rbcGeo(THREE, size, steps, segs) {
  const hh = r => Math.sqrt(Math.max(0, 1 - r * r)) * (0.21 + 2.0 * r * r - 1.12 * r ** 4) * 0.5;
  const pts = [];
  for (let i = 0; i <= steps; i++) { const r = Math.sin(i / steps * Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.0001, r * size), hh(r) * size)); }
  for (let i = steps - 1; i >= 0; i--) { const r = Math.sin(i / steps * Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.0001, r * size), -hh(r) * size)); }
  const g = new THREE.LatheGeometry(pts, segs), nn = g.attributes.normal, row = pts.length;
  for (let i = 0; i <= segs; i++) { const a = i * row, b = a + row - 1; nn.setXYZ(a, 0, Math.sign(nn.getY(a + 1)) || 1, 0); nn.setXYZ(b, 0, Math.sign(nn.getY(b - 1)) || -1, 0); }   // flat poles: no pinch in the dimple
  return g;
}

/* hourglass strut (bone trabecula), unit length along +Y from 0..1, radius 1 at ends */
export function strutGeo(THREE, radial = 8) {
  const pts = []; const n = 8;
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector2(0.62 + 0.38 * Math.pow(Math.abs(t * 2 - 1), 1.6), t)); }
  return new THREE.LatheGeometry(pts, radial);
}

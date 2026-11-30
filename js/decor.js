// Procedural, original scenery and materials. Every shape here is generated in code.
import * as THREE from 'three';

/* shared environment uniforms (time + fog) so every custom material stays in sync */
export const ENV = { uTime: { value: 0 }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.03 } };

export const NOISE = `
float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<3;i++){ s+=a*n3(p); p*=2.03; a*=0.5; } return s/0.875; }`;

/* "soft tissue" material: headlamp light, wet highlight, glowing rim. Works with instancing. */
const SOFT_V = `
varying vec3 vPos; varying vec3 vN; varying vec3 vCol;
uniform float uTime; uniform float uBreath;
void main(){
 #ifdef USE_INSTANCING
  mat4 im = instanceMatrix;
 #else
  mat4 im = mat4(1.0);
 #endif
 vec3 p = position;
 float ph = im[3].x*1.7 + im[3].y*2.3 + im[3].z;
 p *= 1.0 + uBreath*sin(uTime*1.3 + ph);
 vec4 wp = modelMatrix*im*vec4(p,1.0);
 vPos = wp.xyz; vN = normalize(mat3(modelMatrix)*mat3(im)*normal);
 #ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
 #else
  vCol = vec3(1.0);
 #endif
 gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const SOFT_F = `
varying vec3 vPos; varying vec3 vN; varying vec3 vCol;
uniform vec3 uColor; uniform vec3 uRim; uniform vec3 uFog;
uniform float uGloss; uniform float uShine; uniform float uRimAmt; uniform float uEmis; uniform float uOpacity; uniform float uFogD; uniform float uFlat;
void main(){
 vec3 N = normalize(vN);
 if(uFlat>0.5) N = normalize(cross(dFdx(vPos),dFdy(vPos)));
 float d = length(cameraPosition - vPos);
 vec3 V = (cameraPosition - vPos)/d;
 float nv = dot(N,V); if(nv<0.0) nv = -nv;
 vec3 base = uColor*vCol;
 float att = 1.0/(1.0 + d*d*0.008);
 float rim = pow(1.0-nv, 2.5);
 float spec = pow(nv, uShine)*uGloss;
 vec3 col = base*(0.3 + (0.22+0.78*nv)*att*1.15) + uRim*rim*uRimAmt*(0.4+0.6*att) + vec3(spec)*att + base*uEmis;
 float fog = 1.0-exp(-uFogD*uFogD*d*d);
 col = mix(col, uFog, fog);
 float a = uOpacity<0.999 ? mix(uOpacity, min(1.0,uOpacity+0.5), rim) : 1.0;
 gl_FragColor = vec4(col, a);
 #include <colorspace_fragment>
}`;
export function softMat(color, o = {}) {
  const op = o.opacity ?? 1;
  return new THREE.ShaderMaterial({
    uniforms: { uTime: ENV.uTime, uFog: ENV.uFog, uFogD: ENV.uFogD, uColor: { value: new THREE.Color(color) }, uRim: { value: new THREE.Color(o.rim ?? color) },
      uGloss: { value: o.gloss ?? 0.3 }, uShine: { value: o.shine ?? 32 }, uRimAmt: { value: o.rimAmt ?? 0.4 }, uEmis: { value: o.emis ?? 0 },
      uOpacity: { value: op }, uBreath: { value: o.breath ?? 0 }, uFlat: { value: o.flat ? 1 : 0 } },
    vertexShader: SOFT_V, fragmentShader: SOFT_F, transparent: op < 1, depthWrite: op >= 1, side: o.side ?? (op < 1 ? THREE.DoubleSide : THREE.FrontSide)
  });
}

let _glow = null;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); _glow = new THREE.CanvasTexture(c); return _glow;
}
function glowPoints(n, color, size) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex(), color, size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: true }));
  pts.frustumCulled = false; pts.userData.glow = true; return pts;
}
const setPt = (pts, i, v) => { pts.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z); };

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const dummy = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3();
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), SPH = new THREE.SphereGeometry(1, 18, 12), TOR = new THREE.TorusGeometry(1, 0.03, 8, 56);

class Batch {
  constructor(geo, material, max) { this.m = new THREE.InstancedMesh(geo, material, max); this.max = max; this.n = 0; this.m.frustumCulled = false; }
  add(p, s = 1, q = null, color = null) {
    if (this.n >= this.max) return -1;
    dummy.position.copy(p); if (q) dummy.quaternion.copy(q); else dummy.quaternion.identity();
    if (typeof s === 'number') dummy.scale.setScalar(s); else dummy.scale.copy(s);
    dummy.updateMatrix(); this.m.setMatrixAt(this.n, dummy.matrix); if (color) this.m.setColorAt(this.n, color); return this.n++;
  }
  set(i, p, s, q) { dummy.position.copy(p); if (q) dummy.quaternion.copy(q); else dummy.quaternion.identity(); if (typeof s === 'number') dummy.scale.setScalar(s); else dummy.scale.copy(s); dummy.updateMatrix(); this.m.setMatrixAt(i, dummy.matrix); }
  strut(a, b, rad) { tv.subVectors(b, a); const len = tv.length(); if (len < 1e-4) return; tq.setFromUnitVectors(Y, tv.clone().normalize()); return this.add(tv.copy(a).add(b).multiplyScalar(0.5), ts.set(rad, len, rad), tq); }
  done() { this.m.count = this.n; this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; return this.m; }
  flush() { this.m.instanceMatrix.needsUpdate = true; }
}
// random point on a shell band around the z axis, keeping the ride lane (near the axis) clear
function shellPoint(r, R, lane, out = new THREE.Vector3()) {
  for (let k = 0; k < 40; k++) {
    const rad = R * (0.55 + r() * 0.38), th = Math.acos(2 * r() - 1), ph = r() * Math.PI * 2;
    out.set(rad * Math.sin(th) * Math.cos(ph), rad * Math.sin(th) * Math.sin(ph), rad * Math.cos(th));
    if (Math.hypot(out.x, out.y) > lane) return out;
  }
  return out;
}
const randQ = r => new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28));

const GEN = {
  // bone marrow: spongy bone struts with young blood cells budding between them
  lattice({ R, pal, r, lane }) {
    const g = new THREE.Group(); const bone = softMat(pal[0], { gloss: 0.12, rimAmt: 0.25, rim: 0xfff4e0 });
    const struts = new Batch(CYL, bone, 260), nodes = new Batch(SPH, bone, 90), blobs = new Batch(SPH, softMat(pal[1], { gloss: 0.5, rimAmt: 0.7, rim: 0xffd0da, breath: 0.07 }), 60);
    const pts = []; for (let i = 0; i < 80; i++) pts.push(shellPoint(r, R, lane).clone());
    pts.forEach((p, i) => {
      for (let k = 0; k < 3; k++) { const q = pts[(i + 1 + Math.floor(r() * 9)) % pts.length]; if (p.distanceTo(q) < R * 0.6) struts.strut(p, q, 0.16 + r() * 0.2); }
      nodes.add(p, 0.38 + r() * 0.3);
    });
    for (let i = 0; i < 60; i++) blobs.add(shellPoint(r, R * 0.95, lane + 0.8), 0.3 + r() * 0.4);
    g.add(struts.done(), nodes.done(), blobs.done()); return { group: g };
  },
  // heart chamber: muscle bands, cords, and valve flaps that move with a 70 bpm beat
  valves({ R, pal, r, lane }) {
    const g = new THREE.Group(); const muscle = softMat(pal[0], { gloss: 0.45, rimAmt: 0.5, rim: 0xff8a9a });
    const bands = new Batch(new THREE.TorusGeometry(1, 0.022, 8, 64), muscle, 14);
    for (let i = 0; i < 14; i++) bands.add(tv.set(0, 0, 0), R * (0.9 - r() * 0.1), randQ(r));
    const cords = new Batch(CYL, softMat(0xf6e3d6, { gloss: 0.3, rimAmt: 0.5 }), 22);
    for (let i = 0; i < 22; i++) { const a = shellPoint(r, R, lane + 1).clone(), b = a.clone().multiplyScalar(0.6); b.z *= 0.5; if (Math.hypot(b.x, b.y) > lane + 0.5) cords.strut(a, b, 0.05); }
    g.add(bands.done(), cords.done());
    const valve = softMat(pal[1], { opacity: 0.8, gloss: 0.6, rimAmt: 0.6, rim: 0xffffff, side: THREE.DoubleSide }); const flaps = [];
    [-0.62, 0.62].forEach(zf => {
      for (let k = 0; k < 3; k++) {
        const pivot = new THREE.Group(); pivot.position.z = zf * R; pivot.rotation.z = k * (Math.PI * 2 / 3);
        const leaf = new THREE.Mesh(new THREE.CircleGeometry(lane * 0.8, 24, 0, Math.PI), valve); leaf.rotation.z = Math.PI;
        const hinge = new THREE.Group(); hinge.position.y = lane + 0.7; hinge.add(leaf); pivot.add(hinge); g.add(pivot); flaps.push(hinge);
      }
    });
    return { group: g, update: (dt, t) => { const beat = Math.max(0, Math.sin(t * 7.33)); flaps.forEach(f => f.rotation.x = 1.45 - beat * 0.4); } };
  },
  // alveoli, clouds, magma bubbles: translucent sacs, optionally wrapped in capillary rings
  spheres({ R, pal, r, lane, opts }) {
    const g = new THREE.Group(); const n = opts.count || 46;
    const sacs = new Batch(new THREE.SphereGeometry(1, 22, 16), softMat(pal[0], { opacity: opts.opacity ?? 0.55, gloss: 0.6, rimAmt: 0.9, rim: opts.rim ?? 0xffffff, emis: opts.ei ? 0.35 : 0, breath: opts.rise ? 0 : 0.05 }), n);
    const nets = new Batch(TOR, softMat(pal[1], { rimAmt: 0.4 }), n * 2); const items = [];
    for (let i = 0; i < n; i++) {
      const p = shellPoint(r, R, lane + 1.8).clone(), s = 1 + r() * 1.8; sacs.add(p, s); items.push({ p, s });
      if (opts.net !== false) { nets.add(p, s * 1.02, randQ(r)); nets.add(p, s * 1.02, randQ(r)); }
    }
    g.add(sacs.done()); if (opts.net !== false) g.add(nets.done());
    const rise = opts.rise || 0; if (!rise) return { group: g };
    return { group: g, update: (dt) => { items.forEach((it, i) => { it.p.y += rise * dt; if (it.p.y > R * 0.9) it.p.y = -R * 0.9; sacs.set(i, it.p, it.s); }); sacs.flush(); } };
  },
  // neurons, roots, capillaries: branching trees with glowing signals traveling along them
  branches({ R, pal, r, lane, opts }) {
    const g = new THREE.Group(); const limbs = new Batch(CYL, softMat(pal[0], { gloss: 0.3, rimAmt: 0.6, rim: pal[1] }), 900), somas = new Batch(SPH, softMat(pal[1], { emis: 0.7, rimAmt: 0.8 }), 20);
    const paths = [], n = opts.count || 14;
    function grow(p, dir, len, rad, depth) {
      if (depth <= 0 || rad < 0.03) return;
      const q = p.clone().addScaledVector(dir, len);
      if (Math.hypot(q.x, q.y) < lane || q.length() > R * 0.95) return;
      limbs.strut(p, q, rad); paths.push([p.clone(), q.clone()]);
      const k = depth > 2 ? 2 : 1 + (r() > 0.5 ? 1 : 0);
      for (let i = 0; i < k; i++) grow(q, dir.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.3)).normalize(), len * (0.7 + r() * 0.2), rad * 0.7, depth - 1);
    }
    const halo = glowPoints(n, pal[1], 1.8); halo.material.opacity = 0.55;
    for (let i = 0; i < n; i++) {
      const p = shellPoint(r, R, lane + 2).clone(); somas.add(p, opts.soma ?? 0.6); setPt(halo, i, p);
      grow(p, p.clone().multiplyScalar(-1).normalize().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(), R * 0.18, 0.2, 6);
    }
    const np = Math.min(60, paths.length), pulses = glowPoints(np, 0xffffff, 0.9), offs = []; for (let i = 0; i < np; i++) offs.push([paths[(i * 7) % paths.length], r()]);
    g.add(limbs.done(), somas.done(), halo, pulses);
    return { group: g, update: (dt, t) => { offs.forEach((o, i) => { const k = (t * 0.35 + o[1]) % 1; tv.lerpVectors(o[0][0], o[0][1], k); setPt(pulses, i, tv); }); pulses.geometry.attributes.position.needsUpdate = true; } };
  },
  // liver lobules, leaf cells: six-sided cells lining the chamber
  hex({ R, pal, r, lane, opts }) {
    const g = new THREE.Group(); const cells = new Batch(new THREE.CylinderGeometry(0.95, 0.95, 1, 6), softMat(pal[0], { flat: true, gloss: 0.35, rimAmt: 0.35 }), 420);
    const dots = new Batch(SPH, softMat(pal[1], { emis: 0.75, breath: 0.2 }), 420); const o = new THREE.Object3D(), col = new THREE.Color();
    for (let row = -5; row <= 5; row++) {
      const z = row * 1.75; const rr = Math.sqrt(Math.max(0, R * R * 0.78 - z * z)); if (rr < lane + 1.5) continue;
      const n = Math.floor((Math.PI * 2 * rr) / 2.0);
      for (let i = 0; i < n; i++) {
        const a = (i + (row % 2) * 0.5) / n * Math.PI * 2;
        o.position.set(Math.cos(a) * rr, Math.sin(a) * rr, z); o.lookAt(0, 0, z); o.rotateX(Math.PI / 2);
        const sh = 0.8 + r() * 0.4; cells.add(o.position, ts.set(1, 0.5 + r() * 0.6, 1), o.quaternion, col.setRGB(sh, sh, sh));
        if (opts.dots !== false) dots.add(tv.copy(o.position).multiplyScalar(0.965), opts.dotSize || 0.22);
      }
    }
    g.add(cells.done()); if (opts.dots !== false) g.add(dots.done()); return { group: g };
  },
  // kidney nephrons: filter balls with hairpin loops
  loops({ R, pal, r, lane }) {
    const g = new THREE.Group(); const m = softMat(pal[0], { gloss: 0.5, rimAmt: 0.55, rim: 0xffe0c0 }); const gloms = new Batch(new THREE.IcosahedronGeometry(1, 1), softMat(pal[1], { gloss: 0.4, rimAmt: 0.6, breath: 0.04 }), 24);
    for (let i = 0; i < 24; i++) {
      const a = r() * Math.PI * 2, rad = R * (0.62 + r() * 0.25), z = (r() - 0.5) * R * 1.0;
      const base = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, z); if (Math.hypot(base.x, base.y) < lane + 2) continue;
      const inw = new THREE.Vector3(-Math.cos(a), -Math.sin(a), 0), side = new THREE.Vector3(0, 0, 1);
      const pts = [base.clone().addScaledVector(side, -0.9), base.clone().addScaledVector(inw, 2.4).addScaledVector(side, -0.8), base.clone().addScaledVector(inw, 3.4), base.clone().addScaledVector(inw, 2.4).addScaledVector(side, 0.8), base.clone().addScaledVector(side, 0.9)];
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.2, 8), m)); gloms.add(pts[0].clone().addScaledVector(side, -0.6), 0.85);
    }
    g.add(gloms.done()); return { group: g };
  },
  // tree rings, antenna waves
  rings({ R, pal, r, lane, opts }) {
    const g = new THREE.Group(); const list = [], n = opts.count || 12;
    for (let i = 0; i < n; i++) {
      const m = softMat(i % 2 ? pal[0] : pal[1], { emis: opts.ei ? 0.7 : 0, opacity: opts.expand ? 0.9 : 1, rimAmt: 0.4, side: THREE.DoubleSide });
      const t = new THREE.Mesh(new THREE.TorusGeometry(lane + 1.5 + i * ((R * 0.85 - lane - 1.5) / n), 0.16 + r() * 0.12, 8, 80), m);
      t.position.z = opts.flat ? (r() - 0.5) * 1.5 : (r() - 0.5) * R * 0.6; t.userData.i = i; g.add(t); list.push(t);
    }
    if (!opts.expand) return { group: g };
    return { group: g, update: (dt, t) => list.forEach(x => { const k = ((t * 0.12 + x.userData.i / list.length) % 1); x.scale.setScalar(0.4 + k * 1.1); x.material.uniforms.uOpacity.value = 0.9 * (1 - k); }) };
  },
  // xylem vessels, circuit components, transistor blocks
  pillars({ R, pal, r, lane, opts }) {
    const g = new THREE.Group(); const n = opts.count || 60;
    const geo = opts.box ? new THREE.BoxGeometry(1, 1, 1) : new THREE.CylinderGeometry(1, 1, 1, 12, 1, !!opts.hollow);
    const posts = new Batch(geo, softMat(pal[0], { flat: !!opts.box, gloss: opts.box ? 0.7 : 0.25, rimAmt: 0.45, rim: pal[1], side: THREE.DoubleSide }), n * 2);
    const caps = new Batch(geo, softMat(pal[1], { emis: 0.8 }), n * 2); const w = opts.box ? 0.9 : 0.45;
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * R * 1.5, z = (r() - 0.5) * R * 1.5; if (x * x + z * z > R * R * 0.7) continue;
      const h = 1 + r() * (opts.tall || 4), base = side * (lane + 1.2);
      posts.add(tv.set(x, base + side * h / 2, z), ts.set(w, h, w)); caps.add(tv.set(x, base, z), ts.set(w * 1.04, 0.12, w * 1.04));
    }
    g.add(posts.done(), caps.done()); return { group: g };
  },
  // screen subpixels / memory cells
  grid({ R, pal, r, lane, opts }) {
    // low contrast on purpose: a fine, high-contrast checkerboard aliases into a shimmering/flashing wall as you ride past (v1 report)
    const g = new THREE.Group(); const cols = opts.rgb ? [0xff3355, 0x33ff77, 0x3388ff] : [pal[0], new THREE.Color(pal[0]).lerp(new THREE.Color(pal[1]), 0.35).getHex()];
    const geo = new THREE.PlaneGeometry(opts.cell || 0.5, (opts.cell || 0.5) * (opts.rgb ? 2.4 : 1));
    const n = opts.n || 30; const mats = cols.map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: true }));
    const meshes = mats.map(m => new THREE.InstancedMesh(geo, m, n * n * 2)); const counters = meshes.map(() => 0); const span = R * 1.5;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = opts.rgb ? (i % 3) : ((i + j) % 2); const x = -span / 2 + (i / n) * span, y = -span / 2 + (j / n) * span;
      if (Math.hypot(x, y) < lane + 0.5 || Math.hypot(x, y) > R * 0.8) continue;
      [-1, 1].forEach(side => { dummy.position.set(x, y, side * R * 0.55); dummy.quaternion.identity(); dummy.scale.setScalar(1); dummy.updateMatrix(); meshes[k].setMatrixAt(counters[k]++, dummy.matrix); });
    }
    meshes.forEach((m, k) => { m.count = counters[k]; m.frustumCulled = false; g.add(m); }); const c = new THREE.Color();
    return { group: g, update: (dt, t) => mats.forEach((m, k) => m.color.copy(c.set(cols[k])).multiplyScalar(0.8 + 0.1 * Math.sin(t * 0.3 + k * 2.1))) };
  },
  // mantle minerals, cooled rock
  crystals({ R, pal, r, lane, opts }) {
    const g = new THREE.Group(); const n = opts.count || 60;
    const a = new Batch(new THREE.OctahedronGeometry(1, 0), softMat(pal[0], { flat: true, gloss: 0.8, shine: 60, rimAmt: 0.5, emis: opts.ei ?? 0.15 }), n);
    const b = new Batch(new THREE.IcosahedronGeometry(1, 0), softMat(pal[1], { flat: true, gloss: 0.5, emis: 0.6 }), n);
    for (let i = 0; i < n; i++) { const s = 0.5 + r() * 1.2; (i % 4 ? a : b).add(shellPoint(r, R, lane + 1.4), ts.set(s, s * (1 + r() * 1.6), s), randQ(r)); }
    g.add(a.done(), b.done()); return { group: g };
  },
  // battery: two electrode plates with lithium ions drifting across
  ions({ R, pal, r, lane }) {
    const g = new THREE.Group();
    const pA = new THREE.Mesh(new THREE.BoxGeometry(R * 1.0, 0.5, R * 0.9), softMat(pal[0], { flat: true, gloss: 0.8, rimAmt: 0.4 })); pA.position.y = -(lane + 2.2); g.add(pA);
    const pB = new THREE.Mesh(pA.geometry, softMat(pal[1], { flat: true, gloss: 0.8, rimAmt: 0.4 })); pB.position.y = lane + 2.2; g.add(pB);
    const ions = new Batch(SPH, softMat(0xfff27a, { emis: 0.9 }), 80), halo = glowPoints(80, 0xfff27a, 1.0), items = [];
    for (let i = 0; i < 80; i++) { const p = new THREE.Vector3((r() - 0.5) * R * 0.95, 0, (r() - 0.5) * R * 0.85); if (Math.abs(p.x) < lane + 0.6 && Math.abs(p.z) < lane + 0.6) p.x += (lane + 1) * Math.sign(p.x || 1); ions.add(p, 0.18); items.push({ p, o: r() }); }
    g.add(ions.done(), halo);
    return { group: g, update: (dt, t) => { items.forEach((it, i) => { const k = (t * 0.12 + it.o) % 1; it.p.y = -(lane + 1.8) + k * (2 * lane + 3.6); ions.set(i, it.p, 0.18); setPt(halo, i, it.p); }); ions.flush(); halo.geometry.attributes.position.needsUpdate = true; } };
  },
  // eruption: crater rocks and slow lava fountain arcs (no flashing)
  fountain({ R, pal, r, lane }) {
    const g = new THREE.Group(); const rocks = new Batch(new THREE.DodecahedronGeometry(1, 0), softMat(pal[1], { flat: true, gloss: 0.1, rimAmt: 0.5, rim: 0xff6a1a }), 60);
    for (let i = 0; i < 60; i++) { const a = r() * Math.PI * 2; rocks.add(tv.set(Math.cos(a) * R * 0.82, -R * 0.5 + r() * 3, Math.sin(a) * R * 0.6), 1 + r() * 2.2, randQ(r)); }
    const blobs = new Batch(SPH, softMat(pal[0], { emis: 1.0 }), 110), halo = glowPoints(110, 0xff8a2a, 1.6), items = [];
    for (let i = 0; i < 110; i++) { blobs.add(tv.set(0, 0, 0), 0.25); items.push({ a: r() * Math.PI * 2, v: 0.35 + r() * 0.35, o: r(), sp: 2 + r() * 4, s: 0.2 + r() * 0.3 }); }
    g.add(rocks.done(), blobs.done(), halo);
    return { group: g, update: (dt, t) => { items.forEach((u, i) => { const k = (t * u.v * 0.25 + u.o) % 1; const x = Math.cos(u.a) * k * u.sp * 2.2, z = Math.sin(u.a) * k * u.sp * 1.4; tv.set(x + Math.sign(x || 1) * (lane + 0.5), -R * 0.2 + 4 * R * 0.45 * k * (1 - k), z); blobs.set(i, tv, u.s); setPt(halo, i, tv); }); blobs.flush(); halo.geometry.attributes.position.needsUpdate = true; } };
  },
  // white blood cell chasing bacteria (cartoon flyby between stops)
  chase({ R, pal }) {
    const g = new THREE.Group(); const wbc = new THREE.Group();
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 3), softMat(pal[0], { gloss: 0.3, rimAmt: 0.8, rim: 0xcfe8ff }));
    const pos = body.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { tv.fromBufferAttribute(pos, i); tv.multiplyScalar(1 + 0.12 * Math.sin(tv.x * 7) * Math.cos(tv.y * 6)); pos.setXYZ(i, tv.x, tv.y, tv.z); } body.geometry.computeVertexNormals();
    wbc.add(body);
    [-0.35, 0.35].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.position.set(x, 0.3, 0.85); const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); p.position.set(0, 0, 0.18); e.add(p); wbc.add(e); });
    g.add(wbc); const bugs = []; const bm = softMat(pal[1], { gloss: 0.4, rimAmt: 0.7 });
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.6, 4, 8), bm); b.rotation.z = Math.PI / 2; g.add(b); bugs.push(b); }
    return { group: g, update: (dt, t) => {
      const a = t * 0.55, rad = R * 0.62;
      wbc.position.set(Math.cos(a) * rad, Math.sin(a) * rad, Math.sin(t * 0.3) * 3); wbc.lookAt(g.localToWorld(tv.set(Math.cos(a + 0.5) * rad, Math.sin(a + 0.5) * rad, wbc.position.z)));
      bugs.forEach((b, i) => { const aa = a + 0.55 + i * 0.16; b.position.set(Math.cos(aa) * rad, Math.sin(aa) * rad, Math.sin(t * 0.3 + i) * 3); b.rotation.y = t * 3 + i; });
    } };
  }
};

export function buildDecor(name, o) {
  const f = GEN[name] || GEN.spheres;
  return f({ R: o.R, pal: o.pal || [0xffffff, 0xff88aa], r: rng(o.seed || 1), lane: (o.tubeR || 3) * 0.9, opts: o.opts || {} });
}

// Cartoon guide characters (original designs)
export function buildGuide(def) {
  const g = new THREE.Group(); const body = softMat(def.color, { gloss: 0.6, rimAmt: 0.7, rim: 0xffffff, emis: 0.45 });
  let core;
  if (def.shape === 'disc') { core = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 24), body); core.rotation.x = Math.PI / 2; }
  else if (def.shape === 'drop') { core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18), body); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.18, 24), body); tip.position.y = 0.17; g.add(tip); }
  else if (def.shape === 'ember') { core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), softMat(def.color, { emis: 0.9, flat: true })); }
  else { core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18), softMat(def.color, { emis: 0.8 })); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.012, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.rotation.x = 1.2; g.add(ring); g.userData.ring = ring; }
  g.add(core); const eyes = [];
  [-0.055, 0.055].forEach(x => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    e.position.set(x, 0.03, 0.15); const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0x0b0b12 })); p.position.z = 0.03; e.add(p); g.add(e); eyes.push(e);
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 20, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0b0b12 })); smile.position.set(0, -0.035, 0.155); smile.rotation.z = Math.PI; g.add(smile);
  g.userData.update = (dt, t) => {
    g.position.y = 0.42 + Math.sin(t * 1.6) * 0.03; g.rotation.z = Math.sin(t * 1.1) * 0.12;
    const blink = (t % 4.2) < 0.12 ? 0.15 : 1; eyes.forEach(e => e.scale.y = blink);
    if (g.userData.ring) g.userData.ring.rotation.z += dt * 1.5;
  };
  return g;
}

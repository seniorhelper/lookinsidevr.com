// Exhaust side: the catalytic converter (a ceramic honeycomb with a precious-metal washcoat, glowing gently) and the
// muffler (perforated tubes and baffled chambers, with faint, slow sound-wave rings).
import * as THREE from 'three';
import { merge, sweep, withColor, circle, roundRect, carve, worldUV } from '../geo.js';
import { motes, shimmerMat, Glows } from '../fx.js';
import { rng } from '../tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; x.updateMatrix(); return x; };
const line = (x0, x1, step) => { const o = [], n = Math.ceil((x1 - x0) / step); for (let i = 0; i <= n; i++) o.push(V(x0 + (x1 - x0) * i / n, 0, 0)); return o; };

export function cat(K, g) {
  const M = K.M, R = rng(23);
  const rad = x => x < 14 ? 5 + 11 * THREE.MathUtils.smoothstep(x, 0, 14) : x > 76 ? 16 - 11 * THREE.MathUtils.smoothstep(x, 76, 90) : 16;
  const sp = line(-1, 91, 1);
  const shell = sweep(sp, i => circle(rad(sp[i].x), 48), { uvS: 10, col: (i, j, P) => { const x = sp[i].x, k = 0.75 + 0.25 * Math.cos((x - 45) / 45 * Math.PI) * 0.5; return [k, k * 0.92, k * 0.86]; } });
  g.add(mesh(shell, M.hot));
  // the honeycomb brick: thin walls on a 4 m grid (pitch), x 30..62
  const walls = [], C = [-14, -10, -6, -2, 2, 6, 10, 14];
  C.forEach(c => { const w = 2 * Math.sqrt(16 * 16 - c * c) - 0.4;
    const a = withColor(new THREE.BoxGeometry(32, 0.5, w)); a.translate(46, c, 0); walls.push(a);
    const b = withColor(new THREE.BoxGeometry(32, w, 0.5)); b.translate(46, 0, c); walls.push(b); });
  const brick = merge(walls); worldUV(brick, 6);
  { const p = brick.attributes.position, col = brick.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), r = Math.hypot(p.getY(i), p.getZ(i)); const k = (0.7 + 0.3 * Math.min(1, Math.abs(x - 46) / 16)) * (1 - 0.35 * r / 16); col.setXYZ(i, k, k, k); } }
  g.add(mesh(brick, M.wash));
  // warm glow deep in the cells and on the brick face (breathing slowly)
  K.glows.add(V(31, 0, 0), 7, 0xff7a30, 0.22, 0.12); K.glows.add(V(60, 0, 0), 5, 0xff8a40, 0.35, 0.1);
  [[-4, 4], [4, -4], [-8, 0], [8, 0], [0, 8], [0, -8]].forEach(([y, z]) => K.glows.add(V(31, y, z), 2.6, 0xff6a20, 0.16, 0.15));
  // heat shimmer cards along the hot inlet cone and shell
  const cards = []; for (let i = 0; i < 4; i++) { const pg = new THREE.PlaneGeometry(16, 10); pg.rotateY(i % 2 ? 0.25 : -0.25); pg.translate(6 + i * 6, -9 + i * 0.5, (i % 2 ? 1 : -1) * 6); cards.push(pg); }
  const cm = new THREE.Mesh(merge(cards.map(withColor)), shimmerMat(0xff6a30, 0.1)); cm.renderOrder = 5; cm.matrixAutoUpdate = false; cm.updateMatrix(); g.add(cm);
  const mo = motes({ box: new THREE.Box3(V(0, -12, -12), V(90, 12, 12)), n: Math.round(200 * K.q), color: 0xffa060, size: 0.06, drift: [2.2, 0.15, 0], R, alpha: 0.4 });
  g.add(mo); K.scaleable.push([mo, 200]);
  return { update() {} };
}

export function muffler(K, g) {
  const M = K.M, R = rng(29);
  const prof = roundRect(-20, 20, -12, 12, 10, 6);
  const can = sweep(line(6, 66, 3), () => prof, { caps: [true, true], uvS: 12, capRings: 8, ao: (i, j, a, b, s, f) => (f !== undefined ? 0.55 + 0.45 * (1 - f) : 0.85) });
  carve(can, [{ p: V(6, 0, 0), d: V(1, 0, 0), r: 5.2, depth: 2, snap: true }, { p: V(66, 0, 0), d: V(1, 0, 0), r: 5.2, depth: 2, snap: true }]);
  g.add(mesh(can, M.pipe));
  // perforated inlet and outlet tubes (the rider rides inside them)
  g.add(mesh(merge([sweep(line(-1, 30, 1), () => circle(5, 32), { uvS: 6 }), sweep(line(54, 73, 1), () => circle(5, 32), { uvS: 6 })]), M.perf));
  // baffles with a centre hole and smaller side holes
  const baffle = x => { const s = new THREE.Shape(); prof.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
    [[0, 0, 5.2], [12, 5, 2.4], [-12, 5, 2.4], [12, -5, 2.4], [-12, -5, 2.4]].forEach(([z, y, r]) => { const h = new THREE.Path(); h.absarc(z, y, r, 0, Math.PI * 2, true); s.holes.push(h); });
    const b = withColor(new THREE.ShapeGeometry(s, 16)); b.rotateY(Math.PI / 2); b.translate(x, 0, 0); return b; };
  const bf = merge([baffle(34), baffle(50)]); worldUV(bf, 8); g.add(mesh(bf, M.perf));
  // sound waves: faint rings spreading slowly over the baffles
  const ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: K.FX.uT, uFogD: K.FX.uFogD },
    vertexShader: `varying vec2 vP; varying float vFogD; void main(){ vP = position.zy; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFogD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT, uFogD; varying vec2 vP; varying float vFogD;
      void main(){ float r = length(vP * vec2(1.0, 1.5)); float w = sin(r * 0.9 - uT * 1.2) * 0.5 + 0.5; float a = pow(w, 6.0) * smoothstep(20.0, 6.0, r) * smoothstep(5.5, 7.0, r) * 0.08;
        a *= exp(-uFogD * uFogD * vFogD * vFogD); gl_FragColor = vec4(vec3(0.55, 0.75, 1.0) * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const rg = merge([33.6, 49.6].map(x => { const p = withColor(new THREE.PlaneGeometry(40, 24)); p.rotateY(-Math.PI / 2); p.translate(x, 0, 0); return p; }));
  const rings = new THREE.Mesh(rg, ringMat); rings.renderOrder = 5; rings.matrixAutoUpdate = false; rings.updateMatrix(); g.add(rings);
  // the plane geometry was rotated, so the shader's position.xy is (-z, y): fine for concentric rings
  const mo = motes({ box: new THREE.Box3(V(0, -10, -18), V(70, 10, 18)), n: Math.round(160 * K.q), color: 0xc8d4e0, size: 0.06, drift: [1.2, 0.05, 0], R, alpha: 0.3 });
  g.add(mo); K.scaleable.push([mo, 160]);
  return { update() {} };
}
export { Glows };

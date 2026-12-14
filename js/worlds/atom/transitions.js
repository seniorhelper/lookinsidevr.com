// Transition zones between the zoom levels: a "scale portal" ring tunnel that narrows into a glowing haze (the
// world fades its fog to a bright, thick tint at each transition's midpoint, which hides the swap from one set to
// the next) and then opens out again. The last one (back to the desk) is the reverse: the rings widen as you grow.
// Everything is slow: rings drift no faster than 0.25 Hz in brightness, and only over a small part of the view.
import * as THREE from 'three';
import { SETS } from './path.js';
import { sparkleMat, sparklePoints, sign, fogU, FOGK } from './lib.js';
import { labelTex } from './tex.js';

export const TCOL = [0x9fe8ff, 0xb59cff, 0x7fd8ff, 0x6affd8, 0xffc890, 0xff9a70, 0xff80d0, 0xfff0c8];
// where each zoom goes next, with a sense of scale (sizes from FACTS-SOURCES.md; no unsourced zoom factors)
const NEXT = [
  ['Level 2 of 6: ions and molecules', 'next: inside the salt crystal'],
  ['Still level 2: a drop of salty water', 'water molecules crowd around the salt ions'],
  ['Level 3 of 6: a single atom', 'a typical atom: about 0.0000002 mm across'],
  ['Level 4 of 6: the empty atom', 'electrons: about 100,000 nucleus-widths away'],
  ['Level 5 of 6: the nucleus', '11 protons and 12 neutrons, packed tight'],
  ['Level 6 of 6: inside a proton', 'three quarks, held together by gluons'],
  ['The quantum lab', 'where tiny things follow strange rules'],
  ['Growing back to the desk', 'proton → nucleus → atom → crystal → salt grain']];

export function buildTransitions(ctx, uTime, sparkles, R) {
  const { frameAt, mkF } = ctx;
  const f = mkF(), out = [];
  const ringGeo = new THREE.TorusGeometry(1, 0.012, 5, 48);
  SETS.forEach((s, k) => {
    const n = SETS[(k + 1) % SETS.length], ua = s.u1, ub = k === SETS.length - 1 ? 1 : n.u0, um = s.uMid;
    const grow = k === SETS.length - 1, g = new THREE.Group(); g.name = 'transition-' + k;
    const col = new THREE.Color(TCOL[k]);
    // rings: one InstancedMesh, matrices set once here (they never move; only their glow breathes in the shader)
    const NR = Math.round((ub - ua) * ctx.L / 3.2) + 6;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
      uniforms: { ...fogU(), uTime, uColor: { value: col }, uI: { value: 0.85 } },
      vertexShader: `attribute float aK; uniform float uTime; varying float vA; ${FOGK}
        void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
          float wave = 0.65 + 0.35 * sin(6.283 * (aK * 0.6 - uTime * 0.2));
          vA = wave * smoothstep(1.5, 6.0, d) * (1.0 - smoothstep(45.0, 70.0, d)) * max(fogK(d), 0.12); }`,
      fragmentShader: `uniform vec3 uColor; uniform float uI; varying float vA;
        void main(){ gl_FragColor = vec4(uColor * vA * uI, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const rings = new THREE.InstancedMesh(ringGeo, mat, NR), aK = new Float32Array(NR), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), sc = new THREE.Vector3();
    // start a little inside the set (portal ring at the set's exit) and end a little inside the next set
    const u0 = ua - 8 / ctx.L, u1 = ub + 8 / ctx.L;
    for (let i = 0; i < NR; i++) {
      const tt = i / (NR - 1), u = u0 + (u1 - u0) * tt; frameAt(u, f);
      // distance (0..1) to the midpoint, measured along u
      const toMid = Math.min(1, Math.abs(u - um) / Math.max(um - u0, u1 - um));
      let r = grow ? 3.2 + 8 * tt : 3.0 + 6.0 * toMid * toMid;
      if (i === 0 || i === NR - 1) r = grow ? (i === 0 ? 3.6 : 12) : 9.5;   // the two big portal rings
      q.setFromUnitVectors(Z, f.T); sc.set(r, r, r * 4); m4.compose(f.pos, q, sc); rings.setMatrixAt(i, m4); aK[i] = i;
    }
    rings.geometry = ringGeo.clone(); rings.geometry.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 1));
    rings.instanceMatrix.needsUpdate = true; rings.computeBoundingSphere(); rings.frustumCulled = false; g.add(rings);
    // motes lining the tunnel walls, twinkling slowly
    const sm = sparkleMat({ uTime, colA: TCOL[k], colB: 0xffffff, bright: 1.4, near: 2, far: 50, sharp: 5 }); sparkles.push(sm);
    const list = [], NM = 260;
    for (let i = 0; i < NM; i++) {
      const u = u0 + (u1 - u0) * R(); frameAt(u, f);
      const toMid = Math.min(1, Math.abs(u - um) / Math.max(um - u0, u1 - um));
      const rr = (grow ? 4 + 9 * ((u - u0) / (u1 - u0)) : 3.5 + 6 * toMid) * (0.9 + R() * 0.6), a = R() * 6.283;
      list.push(f.pos.x + (f.N.x * Math.cos(a) + f.B.x * Math.sin(a)) * rr, f.pos.y + (f.N.y * Math.cos(a) + f.B.y * Math.sin(a)) * rr, f.pos.z + (f.N.z * Math.cos(a) + f.B.z * Math.sin(a)) * rr,
        R() * 6.283, 0.25 + R() * 0.8, 0.05 + R() * 0.06, R());
    }
    const pts = sparklePoints(list, sm); g.add(pts);
    // a sign at the exit of each set, saying where the zoom goes next
    const lab = sign(labelTex(NEXT[k], 1536, 256, '#' + col.getHexString()), 5.4, 0.9, 70);
    frameAt(ua + 4 / ctx.L, f); lab.position.copy(f.pos); lab.position.y += 3.1;
    frameAt(ua - 6 / ctx.L, f); lab.lookAt(f.pos.x, lab.position.y, f.pos.z); g.add(lab);
    out.push({ g, ua: u0, ub: u1, mat, pts, NM });
  });
  return {
    list: out,
    quality(qv) { out.forEach(o => o.pts.geometry.setDrawRange(0, Math.max(40, Math.round(o.NM * qv)))); }
  };
}

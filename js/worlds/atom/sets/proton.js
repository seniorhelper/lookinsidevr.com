// Set 7: inside a proton. Three quarks (two up, one down) glow with color-charge tints (red, green, blue are just names)
// that slowly trade places as gluons are exchanged. Bundles of gluon field lines join them into a triangle the pod flies
// through, and a calm sea of short-lived particle pairs fades in and out all around (each lasts a few seconds).
import * as THREE from 'three';
import { glowSprite, sign, faceTo, fogU, FOGK } from '../lib.js';
import { labelTex } from '../tex.js';

export async function buildProton(K) {
  const { g, R, uTime } = K;
  const H = new THREE.Vector3(6, -12, 0), CR = 6.9;   // the hoop: quarks on a circle in the plane facing the path
  const QP = [90, 210, 330].map(a => new THREE.Vector3(H.x, H.y + Math.sin(a * Math.PI / 180) * CR, H.z + Math.cos(a * Math.PI / 180) * CR));
  const names = [['Up quark', 'charge +2/3'], ['Up quark', 'charge +2/3'], ['Down quark', 'charge -1/3']];
  const uQ = { value: [new THREE.Color(1, 0.25, 0.25), new THREE.Color(0.25, 1, 0.35), new THREE.Color(0.3, 0.45, 1)] };
  /* quark cores: bright center, soft edge (one shader), plus a halo sprite each */
  const coreMat = i => new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogU(), uQ, uColor: { value: new THREE.Color(0xffffff) } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uQ[3]; uniform vec3 fogColor; uniform float fogDensity; varying vec3 vN; varying vec3 vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV)));
      vec3 c = mix(uQ[${i}] * 1.4, vec3(1.0), pow(f, 3.0) * 0.85); gl_FragColor = vec4(c * (0.6 + 0.9 * f), 1.0); float dd = length(vV);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-fogDensity * fogDensity * dd * dd));
    }` });
  const halos = [];
  QP.forEach((p, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.85, 32, 20), coreMat(i)); m.position.copy(p); g.add(m);
    const h = glowSprite(K.glow, 0xffffff, 7, 0.55); h.position.copy(p); g.add(h); halos.push(h); K.target(m, 'quark', 1.5, 40, i === 2 ? 'down' : 'up');
    const lab = sign(labelTex(names[i], 512, 160, i === 2 ? '#6a8cff' : '#ff7a7a'), 2.4, 0.75); lab.position.copy(p).add(new THREE.Vector3(-1.2, i === 0 ? 1.8 : -1.6, 0)); faceTo(lab, H.x - 18, H.z); g.add(lab); });
  /* gluon field lines: 6 twisting strands per pair, flowing slowly, colored by the two quarks they join */
  const pos = [], uv = [], nor = [], ed = [], idx = []; let base = 0; const tmp = new THREE.Vector3(), ax = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
  [[0, 1], [1, 2], [2, 0]].forEach(([a, b], e) => {
    const A = QP[a], B = QP[b]; ax.subVectors(B, A); const len = ax.length(); ax.normalize(); n1.subVectors(H, A).addScaledVector(ax, -ax.dot(tmp.subVectors(H, A))).normalize().negate(); n2.crossVectors(ax, n1);
    for (let k = 0; k < 6; k++) {
      const ph = k / 6 * 6.283 + R(), rad = 0.25 + R() * 0.45, tw = 1 + R() * 1.5, rt = 0.045 + R() * 0.04, NS = 56, RS = 5, pts = [];
      for (let i = 0; i <= NS; i++) { const t = i / NS, env = Math.sin(Math.PI * t), an = ph + t * tw * 6.283;
        pts.push(new THREE.Vector3().copy(A).addScaledVector(ax, len * t).addScaledVector(n1, (Math.cos(an) * rad + 0.5) * env).addScaledVector(n2, Math.sin(an) * rad * env)); }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), NS, rt, RS, false);
      const P = tube.attributes.position, U = tube.attributes.uv, N = tube.attributes.normal;
      for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); uv.push(U.getX(i), U.getY(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); ed.push(a, b); }
      const I = tube.index.array; for (let i = 0; i < I.length; i++) idx.push(I[i] + base); base += P.count;
    } });
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); fg.setAttribute('aE', new THREE.Float32BufferAttribute(ed, 2)); fg.setIndex(idx);
  const fluxMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, uniforms: { ...fogU(), uTime, uQ, uColor: { value: new THREE.Color(0xffd0ff) } },
    vertexShader: `attribute vec2 aE; uniform vec3 uQ[3]; varying vec2 vUv; varying vec3 vC; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vC = mix(uQ[int(aE.x + 0.5)], uQ[int(aE.y + 0.5)], uv.x); vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform float fogDensity; varying vec2 vUv; varying vec3 vC; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.3); float band = 0.6 + 0.4 * sin(6.283 * (vUv.x * 2.0 - uTime * 0.12));
        float ends = smoothstep(0.0, 0.1, vUv.x) * (1.0 - smoothstep(0.9, 1.0, vUv.x));
        float dd = length(vV); gl_FragColor = vec4((vC * 0.8 + 0.25) * f * band * ends * 0.55 * exp(-fogDensity * fogDensity * dd * dd), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const flux = new THREE.Mesh(fg, fluxMat); flux.renderOrder = 2; g.add(flux);
  /* the sea: pairs that appear, drift apart a little, come back together and vanish (4-7 s each; position changes only
     while invisible, so nothing pops). Two points per pair: quark-ish warm and antiquark-ish cool. */
  const NP = 220, sp = new Float32Array(NP * 2 * 3), ss = new Float32Array(NP * 2 * 4);
  for (let i = 0; i < NP; i++) { const life = 4 + R() * 3, off = R() * life, seed = R() * 100; for (let k = 0; k < 2; k++) { const j = i * 2 + k; ss.set([seed, life, off, k], j * 4); } }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); pg.setAttribute('aP', new THREE.BufferAttribute(ss, 4));
  const seaMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...fogU(), uTime, uPS: { value: 400 }, uH: { value: H.clone() }, uColor: { value: new THREE.Color(0xffc0ff) } },
    vertexShader: `attribute vec4 aP; uniform float uTime, uPS; uniform vec3 uH; varying float vA; varying float vK; ${FOGK}
      float hs(float n){ return fract(sin(n) * 43758.5453); }
      void main(){ float tt = uTime + aP.z; float cyc = floor(tt / aP.y); float k = fract(tt / aP.y);
        float s0 = aP.x + cyc * 7.31; vec3 c = vec3(hs(s0) - 0.5, hs(s0 + 1.7) - 0.5, hs(s0 + 3.3) - 0.5) * vec3(40.0, 24.0, 34.0);
        c += uH + vec3(4.0, 0.0, 0.0);
        if (length(c - uH) < 2.6) c += normalize(c - uH + vec3(0.01)) * 3.0;
        vec3 dir = normalize(vec3(hs(s0 + 5.1) - 0.5, hs(s0 + 6.2) - 0.5, hs(s0 + 7.9) - 0.5) + vec3(0.001));
        float sep = sin(3.14159 * k) * 0.55; vec3 p = c + dir * sep * (aP.w > 0.5 ? 1.0 : -1.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float d = -mv.z;
        vA = pow(sin(3.14159 * k), 2.0) * smoothstep(1.5, 4.0, d) * (1.0 - smoothstep(26.0, 40.0, d)) * fogK(d); vK = aP.w;
        gl_PointSize = clamp(0.3 * uPS / d, 2.5, 16.0); }`,
    fragmentShader: `varying float vA; varying float vK; void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-dot(q, q) * 18.0);
      vec3 c = mix(vec3(1.0, 0.7, 0.45), vec3(0.5, 0.75, 1.0), vK); gl_FragColor = vec4(c * a * vA * 0.9, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const sea = new THREE.Points(pg, seaMat); sea.frustumCulled = false; g.add(sea); K.sparkles.push(seaMat);
  const inner = glowSprite(K.glow, 0xff80d0, 24, 0.12); inner.position.copy(H); g.add(inner);
  const lab = sign(labelTex(['Inside a proton', 'two up quarks + one down quark, glued by gluons'], 1024, 256, '#ff80d0'), 4.4, 1.1); K.place(lab, 7, -3.6, -4.2); g.add(lab);
  // color charge: the three tints trade places slowly and smoothly (one full swap about every 12 s), always one of each
  const base3 = [new THREE.Color(1, 0.28, 0.28), new THREE.Color(0.3, 1, 0.4), new THREE.Color(0.32, 0.48, 1)];
  return { update(dt, t) { const ph = t / 12; for (let i = 0; i < 3; i++) { const x = ph + i / 3 * 3, k = Math.floor(x) % 3, f = x - Math.floor(x), e = f * f * (3 - 2 * f);
      uQ.value[i].copy(base3[k]).lerp(base3[(k + 1) % 3], e); halos[i].material.color.copy(uQ.value[i]); } },
    quality(qq) { pg.setDrawRange(0, Math.floor(NP * 2 * (0.4 + 0.6 * qq))); } };
}

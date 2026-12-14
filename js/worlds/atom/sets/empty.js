// Set 5: the emptiness of the atom. A long, quiet glide down toward a tiny bright nucleus. A ghostly football stadium
// shows the size comparison (from Fermilab): if the nucleus were a marble on the 50-yard line, the atom would be about as
// big as the stadium. The electron cloud is far out at the edges, a faint scatter of slow sparkles.
import * as THREE from 'three';
import { glowCardMat, glowSprite, sparkleMat, sparklePoints, sign, merge } from '../lib.js';
import { labelTex } from '../tex.js';

export async function buildEmpty(K) {
  const { g, R, uTime } = K;
  const F = new THREE.Vector3(48, -15.6, 0);   // center of the field; the marble sits on the 50-yard line
  /* field: 110 m x 49 m, faint glow with yard lines (static, soft edges, low contrast) */
  const fieldMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uColor: { value: new THREE.Color(0x2a8a50) } },
    vertexShader: `varying vec2 vP;
      #include <fog_pars_vertex>
      void main(){ vP = position.xy; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vP;
      #include <fog_pars_fragment>
      float line(float x, float w){ float fw = fwidth(x) + 1e-4; return 1.0 - smoothstep(w, w + fw * 1.5, abs(x)); }
      void main(){ vec2 h = vec2(55.0, 24.4); vec2 a = abs(vP);
        float inside = (1.0 - smoothstep(h.x - 0.5, h.x + 0.5, a.x)) * (1.0 - smoothstep(h.y - 0.5, h.y + 0.5, a.y));
        float yd = 9.144, x = vP.x; float yl = line(mod(x + yd * 0.5, yd) - yd * 0.5, 0.12) * step(a.x, 45.8);
        float mid = line(x, 0.25);
        float edge = line(a.x - h.x, 0.25) * step(a.y, h.y + 0.3) + line(a.y - h.y, 0.25) * step(a.x, h.x + 0.3);
        float glow = inside * 0.05 + yl * 0.12 * inside + mid * 0.35 + edge * 0.25;
        gl_FragColor = vec4(vec3(0.25, 0.85, 0.45) * glow + vec3(0.6, 1.0, 0.8) * mid * 0.2, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef USE_FOG
          float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor.rgb *= 1.0 - fogF;
          gl_FragColor.rgb *= 1.0 - smoothstep(0.012, 0.045, fogDensity);   // the field runs on into the haze: fade it as the haze thickens
        #endif
      }` });
  fieldMat.extensions = { derivatives: true };
  const field = new THREE.Mesh(new THREE.PlaneGeometry(116, 54), fieldMat);   // shader works in the plane's own x,y
  field.rotation.x = -Math.PI / 2; field.position.copy(F); g.add(field);
  /* stands: faint oval tiers rising outward (one merged ribbon geometry, soft glow) */
  const pos = [], uv = [], idx = []; let base = 0;
  for (let t = 0; t < 7; t++) {
    const k = t / 6, ax = 64 + k * 34, az = 36 + k * 30, y = -15 + k * 11, w = 1.6, n = 96;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(F.x + c * ax, y, F.z + s * az, F.x + c * (ax + w), y + 0.5, F.z + s * (az + w)); uv.push(i / n, 0, i / n, 1);
      if (i < n) { const a0 = base + i * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); } }
    base += (n + 1) * 2; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx); sg.computeVertexNormals();
  const stands = new THREE.Mesh(sg, glowCardMat({ color: 0x7fb8ff, intensity: 0.35, mode: 'card', haze: [0.012, 0.045] })); stands.material.uniforms.uI.value = 0.3;
  // card mode fades along uv.y (across the ribbon): soft edges
  g.add(stands);
  /* the marble: the nucleus, tiny and bright */
  const marble = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd6a0 })); marble.position.set(F.x, F.y + 0.34, F.z); g.add(marble);   // sitting on the 50-yard line
  const halo = glowSprite(K.glow, 0xffb070, 3.2, 0.9); marble.add(halo);
  const halo2 = glowSprite(K.glow, 0xff9050, 9, 0.25); marble.add(halo2);
  K.target(marble, 'nucleus', 1.2, 70, 'marble');
  /* the electron cloud, far away at the edges: a faint slow scatter */
  const L = []; for (let i = 0; i < 700; i++) { const u = R() * 2 - 1, a = R() * 6.283, r = 120 + R() * 60, s = Math.sqrt(1 - u * u);
    const x = F.x + Math.cos(a) * s * r, y = F.y + 2.6 + u * r * 0.7, z = F.z + Math.sin(a) * s * r; L.push(x, y, z, R() * 6.28, 0.3 + R() * 0.4, 0.5 + R() * 0.6, R()); }
  const sm = sparkleMat({ uTime, colA: 0x5ad8ff, colB: 0x9a7cff, bright: 0.9, near: 20, far: 240, sharp: 5 }); K.sparkles.push(sm);
  const far = sparklePoints(L, sm); g.add(far);
  const lab = sign(labelTex(['If an atom were a stadium...', '...its nucleus would be a marble on the 50-yard line (drawn bigger here)'], 1536, 256, '#ffd6a0'), 5.4, 0.9); K.place(lab, 9, 3.4, 0); g.add(lab);

  /* yard numbers along both sidelines (10, 20, 30, 40, 50, 40...), one atlas texture, one mesh, read from the pod */
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 128; const cx = cv.getContext('2d');
  cx.fillStyle = '#ffffff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '700 104px system-ui, "Segoe UI", Roboto, Arial, sans-serif';
  for (let i = 0; i < 5; i++) cx.fillText(String((i + 1) * 10), i * 256 + 128, 68, 236);
  const nt = new THREE.CanvasTexture(cv); nt.colorSpace = THREE.SRGBColorSpace; nt.anisotropy = 8; nt.generateMipmaps = true; nt.minFilter = THREE.LinearMipmapLinearFilter;
  const nq = [];
  for (let k = -4; k <= 4; k++) for (const sz of [-1, 1]) { const cell = 4 - Math.abs(k), q = new THREE.PlaneGeometry(3.6, 1.8), uv = q.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (cell + uv.getX(i)) / 5);
    q.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(F.x + k * 9.144, F.y + 0.03, F.z + sz * 15.5); nq.push(q); }
  const numMat = new THREE.MeshBasicMaterial({ map: nt, color: 0x9ff0c0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  numMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor.rgb *= (1.0 - fogF) * (1.0 - smoothstep(0.012, 0.045, fogDensity));
    #endif`); }; numMat.customProgramCacheKey = () => 'atomYardNums';
  g.add(new THREE.Mesh(merge(nq), numMat));

  /* stadium light towers at the four corners: dark poles, glowing light banks and soft beams down onto the field (all static) */
  const poles = [], banks = [], beams = [], dmy = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), qq = new THREE.Quaternion();
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const x = F.x + sx * 96, z = F.z + sz * 66, top = 26, bot = F.y - 1;
    const pole = new THREE.CylinderGeometry(0.5, 0.9, top - bot, 8, 1, true); pole.translate(x, (top + bot) / 2, z); poles.push(pole);
    dmy.position.set(x - sx * 1.2, top + 2.6, z - sz * 1.2); dmy.lookAt(F.x, F.y, F.z); dmy.updateMatrix();
    const bank = new THREE.PlaneGeometry(10, 5); bank.applyMatrix4(dmy.matrix); banks.push(bank);
    const head = glowSprite(K.glow, 0xfff0d0, 30, 0.3); head.position.copy(dmy.position); g.add(head);
    // two crossed soft cards from the light bank down to a spot on the field, part way to the 50-yard line
    // (built from the bank downward, so the glow is strongest near the lights and fades out before it reaches the field)
    const T = new THREE.Vector3(F.x + sx * 20, F.y, F.z + sz * 18), len = T.distanceTo(dmy.position);
    dir.subVectors(T, dmy.position).normalize(); qq.setFromUnitVectors(up, dir);
    for (let c = 0; c < 2; c++) { const b = new THREE.PlaneGeometry(9, len); b.translate(0, len / 2, 0); b.rotateY(c * Math.PI / 2); b.applyQuaternion(qq); b.translate(dmy.position.x, dmy.position.y, dmy.position.z); beams.push(b); }
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.5, metalness: 0.7, envMap: K.env, envMapIntensity: 0.5 });
  g.add(new THREE.Mesh(merge(poles), poleMat));
  const bankM = new THREE.Mesh(merge(banks), glowCardMat({ color: 0xfff2dc, intensity: 1.1, mode: 'card', haze: [0.012, 0.045] })); g.add(bankM);
  const beamM = new THREE.Mesh(merge(beams), glowCardMat({ color: 0xffe8c0, intensity: 0.045, mode: 'shaft', haze: [0.012, 0.045] })); beamM.renderOrder = 1; g.add(beamM);
  return { update() {}, quality(q) { far.geometry.setDrawRange(0, Math.floor(L.length / 7 * (0.4 + 0.6 * q))); } };
}

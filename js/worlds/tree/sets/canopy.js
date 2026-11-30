// SET 5 — the reveal: out of the stoma into a huge sunlit canopy. Sky dome with sun, backlit translucent leaves
// swaying in a breeze, branches, the giant trunk in the haze, god rays, pollen, a butterfly; then clouds and rain.
import * as THREE from 'three';
import { rnd, rr, taperTube, merge, smoothIco, lumpy, translucent, particles, shaft, glowSprite, n3 } from '../util.js';

function leafGeometry(nu = 6, nv = 12) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, w = 0.36 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.85) + 0.012;
    for (let i = 0; i <= nu; i++) {
      const a = i / nu * 2 - 1, x = a * w; const z = Math.abs(a) * w * 0.35 - 0.18 * t * t + 0.03 * Math.sin(a * 3 + t * 9);
      pos.push(x, t, z); uv.push(a * 0.5 + 0.5, t);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function buildCanopy(W) {
  const { T, U, MARKS, frameAt, mkF, dist, time, sunDir, L, ctx } = W;
  const g = new THREE.Group(); g.name = 'canopy';
  const f = mkF(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), col = new THREE.Color();
  const Y = new THREE.Vector3(0, 1, 0);
  const u0 = U.hazeOut - 0.01, u1 = U.stop5 + 0.02;
  const hm = MARKS.canopyMid.h; const fwd = new THREE.Vector3(Math.cos(hm), 0, Math.sin(hm)), left = new THREE.Vector3(Math.sin(hm), 0, -Math.cos(hm));
  const SUN = fwd.clone().multiplyScalar(0.75).addScaledVector(left, 0.45).add(new THREE.Vector3(0, 0.75, 0)).normalize();
  const mid = new THREE.Vector3(MARKS.canopyMid.x, MARKS.canopyMid.y, MARKS.canopyMid.z);

  // --- sky dome (follows you, so it is always "at infinity")
  const sky = new THREE.Mesh(new THREE.SphereGeometry(370, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN }, uFogC: { value: new THREE.Color() }, uFogK: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun; uniform vec3 uFogC; uniform float uFogK; varying vec3 vD;
void main(){ vec3 d = normalize(vD); float y = d.y;
  vec3 zen = vec3(0.10, 0.30, 0.74), hor = vec3(0.52, 0.66, 0.82), gnd = vec3(0.22, 0.30, 0.18);
  vec3 c = y > 0.0 ? mix(hor, zen, pow(y, 0.55)) : mix(hor, gnd, pow(-y, 0.4));
  float sd = max(0.0, dot(d, normalize(uSun)));
  c += vec3(1.0, 0.85, 0.6) * pow(sd, 6.0) * 0.6 + vec3(1.0, 0.95, 0.85) * pow(sd, 400.0) * 6.0;
  c = mix(c, uFogC, uFogK);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, side: THREE.BackSide, depthWrite: false, fog: false
  }));
  sky.renderOrder = -10; sky.userData.dynamic = true; sky.frustumCulled = false;
  const skyG = new THREE.Group(); skyG.name = 'sky'; skyG.add(sky);
  const sunGlow = glowSprite(0xfff0d0, 90, 0.5); sunGlow.userData.dynamic = true; skyG.add(sunGlow);

  // --- the tree itself: a giant trunk in the haze, big limbs reaching across your route, branches, twigs
  const barkMat = new THREE.MeshStandardMaterial({ map: T.bark.map, normalMap: T.bark.normal, normalScale: new THREE.Vector2(1.5, 1.5), color: 0xb8a28c, roughness: 0.9 });
  const trunkPos = mid.clone().addScaledVector(left, -62).addScaledVector(fwd, 12); trunkPos.y = mid.y;
  const trunkG = new THREE.CylinderGeometry(13, 17, 300, 40, 12, true);
  { const P = trunkG.attributes.position, uvA = trunkG.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const k = 1 + 0.06 * (n3(x * 0.1, y * 0.03, z * 0.1, 3) - 0.5); P.setX(i, x * k); P.setZ(i, z * k); uvA.setXY(i, uvA.getX(i) * 8, uvA.getY(i) * 22); } trunkG.computeVertexNormals(); }
  const trunk = new THREE.Mesh(trunkG, barkMat); trunk.position.copy(trunkPos); g.add(trunk);
  const brGeos = [], twigs = [];
  const clear = (pts, r) => pts.every(v => dist(v, u0 - 0.04, u1 + 0.04) > r + 2.4);
  function grow(start, dir, len, r0, r1, depth, steps) {
    const pts = [start.clone()]; const d = dir.clone(), c = start.clone();
    for (let k = 1; k <= steps; k++) { d.x += rr(-0.12, 0.12); d.y += rr(-0.06, 0.1) + (depth ? 0.03 : 0.015); d.z += rr(-0.12, 0.12); d.normalize(); c.addScaledVector(d, len / steps); pts.push(c.clone()); }
    if (!clear(pts, r0)) return null;
    brGeos.push(taperTube(pts, t => r0 + (r1 - r0) * t, depth === 0 ? 16 : depth === 1 ? 8 : 5, { uRep: depth ? 1 : 3, vScale: depth ? 3 : 8, step: depth === 0 ? 2 : depth === 1 ? 1 : 0.6, noise: depth ? 0.03 : 0.08, nFreq: 0.3 }));
    twigs.push({ pts, r1, depth }); return pts;
  }
  for (let i = 0, made = 0; i < 60 && made < 5; i++) {
    const tu = U.hazeOut + (U.stop5 - U.hazeOut) * (made + rnd()) / 5; frameAt(tu, f);
    const tgt = f.pos.clone().add(new THREE.Vector3(rr(-6, 6), rr(-12, 4), rr(-6, 6)));
    const ang = rnd() * 6.28, st = trunkPos.clone().add(new THREE.Vector3(Math.cos(ang) * 13, tgt.y - trunkPos.y - rr(4, 14), Math.sin(ang) * 13));
    const dir = tgt.clone().sub(st); const len = dir.length() + rr(20, 40); dir.normalize();
    const pts = grow(st, dir, len, rr(2.2, 3.2), 0.4, 0, 24); if (!pts) continue; made++;
    for (let k = 6; k < pts.length - 1; k += 2) {
      const bd = new THREE.Vector3(rr(-1, 1), rr(0.1, 0.9), rr(-1, 1)).normalize(); const bp = grow(pts[k], bd, rr(10, 22), 0.55, 0.12, 1, 8); if (!bp) continue;
      for (let j = 2; j < bp.length; j += 2) { const td = bd.clone().add(new THREE.Vector3(rr(-0.9, 0.9), rr(-0.3, 0.6), rr(-0.9, 0.9))).normalize(); grow(bp[j], td, rr(3, 7), 0.12, 0.04, 2, 4); }
    }
  }
  g.add(new THREE.Mesh(merge(brGeos), barkMat));

  // --- leaves: translucent, glowing where the sun shines through them, gently swaying
  const leafMat = translucent(new THREE.MeshStandardMaterial({ map: T.leaf.map, normalMap: T.leaf.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.7 }),
    { color: 0xd0ff60, base: 0.04, rim: 0.08, back: 1.3, sunDir, key: 'leaf', wind: 0.05, time });
  const NL = 1500; const leaves = new THREE.InstancedMesh(leafGeometry(4, 8), leafMat, NL); let lk = 0;
  const addLeaf = (mesh, base, dir, sz, k) => {
    q.setFromUnitVectors(Y, dir); e.set(0, rnd() * 6.28, 0); q.multiply(new THREE.Quaternion().setFromEuler(e));
    mesh.setMatrixAt(k, m4.compose(base, q, s.set(sz, sz, sz))); col.setRGB(rr(0.75, 1.1), rr(0.85, 1.1), rr(0.6, 1)); mesh.setColorAt(k, col);
  };
  for (let pass = 0; pass < 3 && lk < NL; pass++) for (const tw of twigs) {
    if (tw.depth === 0) continue;
    for (let k = Math.floor(tw.pts.length / 2); k < tw.pts.length && lk < NL; k++) for (let m = 0; m < (tw.depth === 2 ? 2 : 1) && lk < NL; m++) {
      const base = tw.pts[k].clone().lerp(tw.pts[k - 1], rnd());
      const dir = new THREE.Vector3(rr(-1, 1), rr(-0.2, 0.7), rr(-1, 1)).normalize(); const sz = rr(1.8, 3.8);
      const ctr = base.clone().addScaledVector(dir, sz * 0.5); if (dist(ctr, u0 - 0.03, u1 + 0.03) < sz * 0.55 + 1.8) continue;
      addLeaf(leaves, base, dir, sz, lk++);
    }
  }
  leaves.count = lk; g.add(leaves);
  // distant foliage: clusters of simple leaves (layers of canopy fading into the haze)
  const farC = []; const NF = 4200; const far = new THREE.InstancedMesh(leafGeometry(2, 4), leafMat, NF); let fk = 0;
  for (let c = 0; c < 110 && fk < NF; c++) {
    const u = u0 + (u1 - u0 + 0.05) * rnd(); frameAt(u, f); const a = rnd() * 6.28, d = rr(28, 130);
    const cc = f.pos.clone().add(new THREE.Vector3(Math.cos(a) * d, rr(-35, 22), Math.sin(a) * d)); if (dist(cc, u0 - 0.05, 1) < 22) continue;
    const R = rr(6, 11); farC.push(cc);
    for (let k = 0; k < 60 && fk < NF; k++) { const v = new THREE.Vector3(rr(-1, 1), rr(-0.6, 1), rr(-1, 1)).normalize(); p.copy(cc).addScaledVector(v, R * Math.cbrt(rnd())); addLeaf(far, p, v.add(new THREE.Vector3(0, 0.4, 0)).normalize(), rr(2.5, 4.5), fk++); }
  }
  far.count = fk; g.add(far);
  // every distant leaf cluster hangs on its own branch reaching back to a trunk (no floating clumps)
  const farBr = [];
  for (const cc of farC) { const back = trunkPos.clone().setY(cc.y - rr(6, 14)).sub(cc); const len = Math.min(45, back.length()); back.normalize();
    const pts = [cc.clone()]; const d = back.clone(), c = cc.clone(); for (let k = 1; k <= 6; k++) { d.x += rr(-0.15, 0.15); d.y += rr(-0.08, 0.04); d.z += rr(-0.15, 0.15); d.normalize(); c.addScaledVector(d, len / 6); pts.push(c.clone()); }
    if (pts.some(v => dist(v, u0 - 0.04, u1 + 0.04) < 5)) continue;
    farBr.push(taperTube(pts, t => 0.12 + 0.4 * t, 5, { uRep: 1, vScale: 3, step: 2.5 })); }
  if (farBr.length) g.add(new THREE.Mesh(merge(farBr), barkMat));
  // --- god rays through the canopy, pollen and dust in the sun
  for (let i = 0; i < 6; i++) {
    const u = u0 + 0.01 + (u1 - u0 - 0.02) * (i + 0.5) / 6; frameAt(u, f); const lat = new THREE.Vector3().crossVectors(f.T, Y).normalize();
    const c = f.pos.clone().addScaledVector(lat, rr(-10, 10)).add(new THREE.Vector3(0, rr(-6, 2), 0));
    g.add(shaft(c.clone().addScaledVector(SUN, 70), c.clone().addScaledVector(SUN, -22), rr(2.5, 4.5), rr(6, 9), time, 0x9a8a68));
  }
  g.add(particles({ count: 1100, size: 0.08, color: 0xffe9a8, span: 12, speed: 0.18, kind: 3, time, opacity: 0.85,
    place: () => { frameAt(u0 + (u1 - u0) * rnd(), f); const v = f.pos.clone().add(new THREE.Vector3(rr(-12, 12), rr(-6, 8), rr(-12, 12))); return [v.x, v.y, v.z]; } }));

  // --- a butterfly drifting by (small, slow wingbeats)
  const bf = new THREE.Group(); bf.userData.dynamic = true;
  const wingMat = new THREE.MeshStandardMaterial({ map: T.wing, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, emissive: 0x3a1a04 });
  const wg = new THREE.PlaneGeometry(0.9, 0.9); wg.translate(0.45, 0, 0); wg.rotateX(-Math.PI / 2);
  const wL = new THREE.Mesh(wg, wingMat), wR = new THREE.Mesh(wg, wingMat); wR.scale.x = -1; wL.userData.dynamic = wR.userData.dynamic = true;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 3, 6), new THREE.MeshStandardMaterial({ color: 0x20160c, roughness: 0.6 })); body.rotation.x = Math.PI / 2;
  bf.add(wL, wR, body); g.add(bf);
  W.targets.push([bf, { tag: 'life', label: 'Butterfly', fact: 'Butterflies sip sugary nectar from flowers through a long, straw-like mouthpart called a proboscis.', radius: 1.2 }]);
  frameAt(U.canopyMid - 8 / L, f); const bfC = f.pos.clone().add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(new THREE.Vector3().crossVectors(f.T, Y).normalize(), 5.5);
  const bfP = new THREE.Vector3(), bfN = new THREE.Vector3();
  const bfAt = (t, out) => out.set(bfC.x + Math.sin(t * 0.17) * 7, bfC.y + Math.sin(t * 0.29) * 2 + Math.sin(t * 1.3) * 0.25, bfC.z + Math.cos(t * 0.13) * 6);

  // --- clouds around the high point, then the rain
  const cg = new THREE.Group(); cg.name = 'clouds';
  const ccv = document.createElement('canvas'); ccv.width = ccv.height = 256; const cx2 = ccv.getContext('2d');
  for (let i = 0; i < 26; i++) { const x = 128 + rr(-70, 70), y = 140 + rr(-40, 40) - Math.abs(x - 128) * 0.15, r = rr(30, 62); const gr = cx2.createRadialGradient(x, y, 0, x, y, r);
    const sh = Math.round(255 - Math.max(0, y - 130) * 1.1);   // lower puffs are in their own shadow
    gr.addColorStop(0, `rgba(${sh},${sh},${Math.min(255, sh + 8)},0.55)`); gr.addColorStop(0.6, `rgba(${sh},${sh},${Math.min(255, sh + 8)},0.24)`); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx2.fillStyle = gr; cx2.fillRect(0, 0, 256, 256); }
  const cloudTex = new THREE.CanvasTexture(ccv); cloudTex.colorSpace = THREE.SRGBColorSpace;
  frameAt(U.stop5, f); const c5 = f.pos.clone();
  for (let cl = 0; cl < 24; cl++) {
    const a = rnd() * 6.28, d = rr(35, 160); p.copy(c5).add(new THREE.Vector3(Math.cos(a) * d, cl < 8 ? rr(-40, -12) : rr(-6, 35), Math.sin(a) * d));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: new THREE.Color().setHSL(0.11, 0.35, rr(0.9, 0.99)), transparent: true, depthWrite: false, fog: true, rotation: rr(-0.2, 0.2) }));
    sp.position.copy(p); const sz = rr(40, 95); sp.scale.set(sz, sz * 0.62, 1); cg.add(sp);
  }
  // raindrops falling with you (they wrap in a box that follows the rider; shader-only motion)
  const rg = new THREE.Group(); rg.name = 'rain';
  const dropG = new THREE.CylinderGeometry(0.012, 0.02, 0.7, 4, 1, true);
  const rainMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uC: { value: new THREE.Vector3() } }]),
    vertexShader: `#include <common>
#include <fog_pars_vertex>
uniform float uTime; uniform vec3 uC; varying float vFade;
void main(){ vec3 o = instanceMatrix[3].xyz; vec3 B = vec3(24.0, 30.0, 24.0);
  vec3 w = mod(o - vec3(0.0, uTime * (9.0 + fract(o.x * 7.1) * 4.0), 0.0) - uC + B * 0.5, B) - B * 0.5 + uC;
  vec3 e = abs(w - uC) / (B * 0.5); vFade = 1.0 - smoothstep(0.6, 0.95, max(max(e.x, e.y), e.z));
  vec4 mvPosition = viewMatrix * vec4(w + position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
varying float vFade;
void main(){ gl_FragColor = vec4(0.85, 0.9, 1.0, 0.35 * vFade);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`, transparent: true, depthWrite: false, fog: true
  });
  rainMat.uniforms.uTime = time;
  const rain = new THREE.InstancedMesh(dropG, rainMat, 500); for (let i = 0; i < 500; i++) rain.setMatrixAt(i, m4.makeTranslation(rr(0, 240), rr(0, 300), rr(0, 240)));
  rain.frustumCulled = false; rg.add(rain);

  return {
    parts: [{ group: g, range: [U.stop4 - 0.01, U.stop5 + 0.05] }, { group: skyG, range: [U.stop4 + 0.005, 0.975] }, { group: cg, range: [U.canopyMid, 0.975] }, { group: rg, range: [U.stop5 + 0.01, 0.995] }],
    sun: [[8, SUN], [9, SUN]],
    update(dt, t, u) {
      const cam = ctx.rig.position;
      if (skyG.visible) { const fo = W.scene.fog; sky.material.uniforms.uFogC.value.copy(fo.color); sky.material.uniforms.uFogK.value = Math.min(1, Math.max(0, (fo.density - 0.009) / 0.03)); sky.position.copy(cam); sunGlow.position.copy(cam).addScaledVector(SUN, 300); }
      if (g.visible) {
        bfAt(t, bfP); bfAt(t + 0.1, bfN); bf.position.copy(bfP); bf.lookAt(bfN);
        const fl = Math.sin(t * 8) * 0.85 + 0.2; wL.rotation.z = fl; wR.rotation.z = -fl;
      }
      if (rg.visible) rainMat.uniforms.uC.value.copy(cam);
    }
  };
}

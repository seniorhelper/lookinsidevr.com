// SET 5 — the reveal: out of the stoma into a huge sunlit canopy. Sky dome with sun, backlit translucent leaves
// swaying in a breeze, branches, the giant trunk in the haze, god rays, pollen, a butterfly; then clouds and rain.
import * as THREE from 'three';
import { rnd, rr, taperTube, merge, smoothIco, lumpy, translucent, particles, shaft, glowSprite, n3 } from '../util.js';

function leafGeometry() {
  const nu = 6, nv = 12, pos = [], uv = [], idx = [];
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
    uniforms: { uSun: { value: SUN } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
void main(){ vec3 d = normalize(vD); float y = d.y;
  vec3 zen = vec3(0.16, 0.42, 0.85), hor = vec3(0.98, 0.9, 0.74), gnd = vec3(0.52, 0.6, 0.42);
  vec3 c = y > 0.0 ? mix(hor, zen, pow(y, 0.55)) : mix(hor, gnd, pow(-y, 0.4));
  float sd = max(0.0, dot(d, normalize(uSun)));
  c += vec3(1.0, 0.85, 0.6) * pow(sd, 8.0) * 0.55 + vec3(1.0, 0.95, 0.85) * pow(sd, 400.0) * 6.0;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, side: THREE.BackSide, depthWrite: false, fog: false
  }));
  sky.renderOrder = -10; sky.userData.dynamic = true; sky.frustumCulled = false;
  const skyG = new THREE.Group(); skyG.name = 'sky'; skyG.add(sky);
  const sunGlow = glowSprite(0xfff0d0, 90, 0.5); sunGlow.userData.dynamic = true; skyG.add(sunGlow);

  // --- branches (wet-free dry bark this time) and twigs, kept clear of the ride line
  const barkMat = new THREE.MeshStandardMaterial({ map: T.bark.map, normalMap: T.bark.normal, normalScale: new THREE.Vector2(1.5, 1.5), color: 0xb09a86, roughness: 0.9 });
  const brGeos = [], twigs = [];
  const tryBranch = (start, dir, len, r0, r1, depth) => {
    const pts = [start.clone()]; const d = dir.clone(); const c = start.clone(); const n = 6;
    for (let k = 1; k <= n; k++) { d.x += rr(-0.15, 0.15); d.y += rr(-0.1, 0.12); d.z += rr(-0.15, 0.15); d.normalize(); c.addScaledVector(d, len / n); pts.push(c.clone()); }
    for (let k = 0; k < pts.length; k++) if (dist(pts[k], u0 - 0.03, u1 + 0.03) < r0 + 2.6) return false;
    brGeos.push(taperTube(pts, t => r0 + (r1 - r0) * t, depth === 0 ? 14 : 7, { uRep: 2, vScale: 5, step: depth === 0 ? 1.2 : 0.8, noise: 0.06, nFreq: 0.5 }));
    twigs.push({ pts, r1, depth });
    if (depth < 2) { const kids = depth === 0 ? 4 : 3; for (let i = 0; i < kids; i++) { const at = pts[2 + Math.floor(rnd() * (pts.length - 3))]; const nd = d.clone().add(new THREE.Vector3(rr(-1, 1), rr(-0.2, 0.8), rr(-1, 1))).normalize(); tryBranch(at, nd, len * rr(0.45, 0.65), r1 * 1.1 + 0.05, r1 * 0.5, depth + 1); } }
    return true;
  };
  for (let i = 0, made = 0; i < 80 && made < 7; i++) {
    const u = u0 + (u1 - u0) * rnd(); frameAt(u, f); const sd = rnd() < 0.5 ? -1 : 1; const lat = new THREE.Vector3().crossVectors(f.T, Y).normalize();
    const start = f.pos.clone().addScaledVector(lat, sd * rr(9, 22)).add(new THREE.Vector3(0, rr(-18, -8), 0));
    const dir = lat.clone().multiplyScalar(-sd * rr(0.1, 0.5)).add(new THREE.Vector3(rr(-0.3, 0.3), 1, rr(-0.3, 0.3))).normalize();
    if (tryBranch(start, dir, rr(26, 40), rr(0.9, 1.4), rr(0.3, 0.45), 0)) made++;
  }
  g.add(new THREE.Mesh(merge(brGeos), barkMat));

  // --- leaves: translucent, glowing where the sun shines through them, gently swaying
  const leafMat = translucent(new THREE.MeshStandardMaterial({ map: T.leaf.map, normalMap: T.leaf.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.7 }),
    { color: 0xd0ff60, base: 0.03, rim: 0.08, back: 1.25, sunDir, key: 'leaf', wind: 0.05, time });
  const LG = leafGeometry(); const NL = 720; const leaves = new THREE.InstancedMesh(LG, leafMat, NL); let lk = 0;
  for (const tw of twigs) {
    if (tw.depth === 0) continue;
    for (let k = 1; k < tw.pts.length && lk < NL; k++) for (let m = 0; m < (tw.depth === 2 ? 4 : 2) && lk < NL; m++) {
      const base = tw.pts[k].clone().lerp(tw.pts[k - 1], rnd());
      const dir = new THREE.Vector3(rr(-1, 1), rr(-0.1, 0.9), rr(-1, 1)).normalize(); const sz = rr(2.2, 4.6);
      const ctr = base.clone().addScaledVector(dir, sz * 0.5); if (dist(ctr, u0 - 0.03, u1 + 0.03) < sz * 0.55 + 2.0) continue;
      q.setFromUnitVectors(Y, dir); e.set(0, rnd() * 6.28, 0); const qr = new THREE.Quaternion().setFromEuler(e); q.multiply(qr);
      leaves.setMatrixAt(lk, m4.compose(base, q, s.set(sz, sz, sz))); col.setRGB(rr(0.8, 1.1), rr(0.85, 1.1), rr(0.6, 1)); leaves.setColorAt(lk++, col);
    }
  }
  leaves.count = lk; g.add(leaves);

  // --- far canopy masses, the giant trunk in the haze
  const massMat = translucent(new THREE.MeshStandardMaterial({ map: T.moss.map, normalMap: T.moss.normal, color: 0x5a8a3a, roughness: 0.95 }), { color: 0x9cd050, base: 0.05, rim: 0.25, back: 0.3, sunDir, key: 'mass' });
  const mass = new THREE.InstancedMesh(lumpy(smoothIco(1, 2), 0.25, 1.4, 61), massMat, 70); let mk = 0;
  for (let i = 0; i < 400 && mk < 70; i++) {
    const u = u0 + (u1 - u0 + 0.06) * rnd(); frameAt(u, f); const a = rnd() * 6.28, d = rr(55, 200); const sz = rr(14, 40);
    p.copy(f.pos).add(new THREE.Vector3(Math.cos(a) * d, rr(-60, -10), Math.sin(a) * d)); if (dist(p, u0 - 0.05, 1) < sz + 12) continue;
    mass.setMatrixAt(mk++, m4.compose(p, q.identity(), s.set(sz, sz * 0.7, sz)));
  }
  mass.count = 0; void mk;
  const trunkPos = mid.clone().addScaledVector(left, -120).addScaledVector(fwd, 40);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(20, 28, 360, 40, 1, true), barkMat.clone()); trunk.material.map = T.bark.map.clone(); trunk.material.map.repeat.set(4, 10); trunk.material.map.needsUpdate = true;
  trunk.position.copy(trunkPos); g.add(trunk);

  // --- god rays through the canopy, pollen and dust in the sun
  for (let i = 0; i < 6; i++) {
    const u = u0 + 0.01 + (u1 - u0 - 0.02) * (i + 0.5) / 6; frameAt(u, f); const lat = new THREE.Vector3().crossVectors(f.T, Y).normalize();
    const c = f.pos.clone().addScaledVector(lat, rr(-10, 10)).add(new THREE.Vector3(0, rr(-6, 2), 0));
    g.add(shaft(c.clone().addScaledVector(SUN, 70), c.clone().addScaledVector(SUN, -22), rr(2.5, 4.5), rr(6, 9), time, 0xfff0c0));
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
  frameAt(U.canopyMid - 8 / L, f); const bfC = f.pos.clone().add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(new THREE.Vector3().crossVectors(f.T, Y).normalize(), 5.5);
  const bfP = new THREE.Vector3(), bfN = new THREE.Vector3();
  const bfAt = (t, out) => out.set(bfC.x + Math.sin(t * 0.17) * 7, bfC.y + Math.sin(t * 0.29) * 2 + Math.sin(t * 1.3) * 0.25, bfC.z + Math.cos(t * 0.13) * 6);

  // --- clouds around the high point, then the rain
  const cg = new THREE.Group(); cg.name = 'clouds';
  const cloudMat = translucent(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8a96a8, emissiveIntensity: 0.6 }), { color: 0xffffff, base: 0.05, rim: 0.5, back: 0.5, sunDir, key: 'cloud' });
  const puff = new THREE.InstancedMesh(lumpy(smoothIco(1, 2), 0.15, 1.2, 71), cloudMat, 110); let pk = 0;
  frameAt(U.stop5, f); const c5 = f.pos.clone();
  for (let cl = 0; cl < 12; cl++) {
    const a = rnd() * 6.28, d = rr(45, 170); const cc = c5.clone().add(new THREE.Vector3(Math.cos(a) * d, rr(-30, 25), Math.sin(a) * d));
    for (let k = 0; k < 9 && pk < 110; k++) { const sz = rr(6, 16); p.copy(cc).add(new THREE.Vector3(rr(-18, 18), rr(-3, 6), rr(-18, 18))); if (dist(p, U.stop5 - 0.06, 1) < sz + 6) continue; puff.setMatrixAt(pk++, m4.compose(p, q.identity(), s.set(sz, sz * 0.7, sz))); }
  }
  puff.count = pk; cg.add(puff);
  // raindrops falling with you (they wrap in a box that follows the rider; shader-only motion)
  const rg = new THREE.Group(); rg.name = 'rain';
  const dropG = new THREE.CylinderGeometry(0.012, 0.02, 0.7, 4, 1, true);
  const rainMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uC: { value: new THREE.Vector3() } }]),
    vertexShader: `#include <common>
#include <fog_pars_vertex>
uniform float uTime; uniform vec3 uC;
void main(){ vec3 o = instanceMatrix[3].xyz; vec3 B = vec3(24.0, 30.0, 24.0);
  vec3 w = mod(o - vec3(0.0, uTime * (9.0 + fract(o.x * 7.1) * 4.0), 0.0) - uC + B * 0.5, B) - B * 0.5 + uC;
  vec4 mvPosition = viewMatrix * vec4(w + position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
void main(){ gl_FragColor = vec4(0.85, 0.9, 1.0, 0.35);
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
      if (skyG.visible) { sky.position.copy(cam); sunGlow.position.copy(cam).addScaledVector(SUN, 300); }
      if (g.visible) {
        bfAt(t, bfP); bfAt(t + 0.1, bfN); bf.position.copy(bfP); bf.lookAt(bfN);
        const fl = Math.sin(t * 11) * 0.9 + 0.2; wL.rotation.z = fl; wR.rotation.z = -fl;
      }
      if (rg.visible) rainMat.uniforms.uC.value.copy(cam);
    }
  };
}

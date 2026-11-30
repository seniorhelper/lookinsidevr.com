// The rider's body in "Behind me" view: a heat-proof explorer pod.
// A ceramic-white hull with a charcoal heat-shield belly (like a re-entry capsule), a gold band and skids,
// a gold-tinted heat-reflecting visor dome over the rider, and soft cyan running lights + thruster glow.
// 3 draw calls (hull, visor, lights), about 6k triangles. Origin = rider's eyes, -Z = ride direction, +Y = up.
export function buildAvatar(ctx) {
  const THREE = ctx.THREE, g = new THREE.Group(); g.name = 'heatPod';
  const parts = [], lights = [];
  const col = new THREE.Color();
  // add a geometry with one flat colour (or a per-vertex colour function) to a merge list
  const add = (list, geo, c, fn, keepUv) => {
    geo = geo.index ? geo.toNonIndexed() : geo; geo.computeVertexNormals();
    const p = geo.attributes.position, cc = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { if (fn) fn(p.getX(i), p.getY(i), p.getZ(i), col); else col.set(c); cc[i * 3] = col.r; cc[i * 3 + 1] = col.g; cc[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    if (!keepUv || !geo.attributes.uv) { const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = 0.01; uv[i * 2 + 1] = 0.99; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    list.push(geo);
  };
  const merge = (list) => {
    let n = 0; list.forEach(q => { n += q.attributes.position.count; }); const UV = new Float32Array(n * 2);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    list.forEach(q => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); C.set(q.attributes.color.array, o * 3); UV.set(q.attributes.uv.array, o * 2); o += q.attributes.position.count; });
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('color', new THREE.BufferAttribute(C, 3)); m.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); return m;
  };

  // --- hull: an egg lying along Z, slim nose forward, blunt tail; the visor dome rises out of its top
  const prof = [], NP = 28;
  for (let i = 0; i <= NP; i++) { const a = i / NP * Math.PI; const r = Math.sin(a) * (0.62 + 0.1 * Math.cos(a)); prof.push(new THREE.Vector2(Math.max(0.001, r), -Math.cos(a) * 1.15)); }
  const hull = new THREE.LatheGeometry(prof, 40); hull.rotateX(-Math.PI / 2); hull.scale(1, 0.72, 1);
  const hl = []; add(hl, hull, 0xffffff, null, true);
  // gold band around the middle and gold rim around the visor opening
  add(hl, new THREE.TorusGeometry(0.625, 0.03, 8, 64).scale(1, 0.72, 1), 0xc99a3a);   // vertical ring (in the XY plane)
  add(hl, (() => { const t = new THREE.TorusGeometry(0.47, 0.04, 8, 48); t.rotateX(Math.PI / 2); t.translate(0, 0.33, -0.05); return t; })(), 0xd4a645);
  // skids: two runners under the belly, with struts
  for (const sx of [-0.38, 0.38]) {
    const rn = new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8); rn.rotateX(Math.PI / 2); rn.translate(sx, -0.64, 0.05); add(hl, rn, 0x8a6a2a);
    for (const sz of [-0.45, 0.5]) { const st = new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6); st.translate(sx * 0.92, -0.53, sz); add(hl, st, 0x5a5650); }
  }
  // tail fins + thruster housings
  for (const s of [-1, 1]) {
    const fin = new THREE.BoxGeometry(0.03, 0.26, 0.42); fin.translate(s * 0.36, 0.12, 0.92); fin.rotateZ(s * -0.35); add(hl, fin, 0xd8d4cc);
    const noz = new THREE.CylinderGeometry(0.09, 0.12, 0.2, 16, 1, true); noz.rotateX(Math.PI / 2); noz.translate(s * 0.22, -0.18, 1.05); add(hl, noz, 0x3a3836);
  }
  // instrument sensor mast on the nose
  { const m = new THREE.CylinderGeometry(0.015, 0.02, 0.32, 6); m.rotateX(-1.2); m.translate(0.18, 0.18, -0.95); add(hl, m, 0x9a9a9a); }
  const hullG = merge(hl);
  // hull skin painted once on a small canvas: white ceramic panels on top, charcoal heat-shield tiles on the belly
  // (lathe u runs around the hull: u = 0 / 1 is the top, u = 0.5 the belly; v runs tail to nose)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c2 = cv.getContext('2d');
  c2.fillStyle = '#d9d5cc'; c2.fillRect(0, 0, 512, 256);
  c2.strokeStyle = 'rgba(60,55,50,0.45)'; c2.lineWidth = 2; for (let x = 0; x <= 512; x += 64) { c2.beginPath(); c2.moveTo(x, 0); c2.lineTo(x, 256); c2.stroke(); }
  for (let y = 16; y < 256; y += 48) { c2.beginPath(); c2.moveTo(0, y); c2.lineTo(512, y); c2.stroke(); }
  const t0 = 150, t1 = 362;
  for (let y = 0; y < 256; y += 16) for (let x = t0; x < t1; x += 16) { const v = 18 + ((x * 7 + y * 13) % 17); c2.fillStyle = 'rgb(' + v + ',' + (v - 1) + ',' + (v - 2) + ')'; c2.fillRect(x + 1, y + 1, 14, 14); }
  const gr = c2.createLinearGradient(t0 - 24, 0, t0, 0); gr.addColorStop(0, 'rgba(120,80,40,0)'); gr.addColorStop(1, 'rgba(120,70,30,0.8)'); c2.fillStyle = gr; c2.fillRect(t0 - 24, 0, 24, 256);
  const gr2 = c2.createLinearGradient(t1, 0, t1 + 24, 0); gr2.addColorStop(0, 'rgba(120,70,30,0.8)'); gr2.addColorStop(1, 'rgba(120,80,40,0)'); c2.fillStyle = gr2; c2.fillRect(t1, 0, 24, 256);
  c2.fillStyle = '#c99a3a'; c2.fillRect(40, 100, 26, 8); c2.fillRect(446, 100, 26, 8);   // small gold markings
  c2.fillStyle = '#ffffff'; c2.fillRect(0, 0, 10, 10);   // pure white texel for the non-hull parts
  const skin = new THREE.CanvasTexture(cv); skin.colorSpace = THREE.SRGBColorSpace; skin.anisotropy = 4; skin.wrapS = THREE.RepeatWrapping;
  const hullM = new THREE.MeshStandardMaterial({ map: skin, vertexColors: true, roughness: 0.5, metalness: 0.1, envMapIntensity: 1.0 });
  const hullMesh = new THREE.Mesh(hullG, hullM); g.add(hullMesh);

  // --- visor dome: gold-tinted glass (heat-reflecting, like an astronaut visor)
  const domeG = new THREE.SphereGeometry(0.47, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5); domeG.scale(1, 0.95, 1.15); domeG.translate(0, 0.33, -0.05);
  const domeM = new THREE.MeshPhysicalMaterial({ color: 0xffd890, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: 2.0 });
  domeM.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ float fres = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
  diffuseColor.a = mix(diffuseColor.a, 0.85, fres); outgoingLight += vec3(1.0, 0.75, 0.4) * fres * 0.25; }
#include <opaque_fragment>`);
  };
  domeM.customProgramCacheKey = () => 'volcPodDome';
  const dome = new THREE.Mesh(domeG, domeM); dome.renderOrder = 6; g.add(dome);

  // --- lights: cyan running strip, two headlamps, thruster glow (one additive mesh, breathing slowly, small area)
  const lg = [];
  { const s = new THREE.TorusGeometry(0.615, 0.012, 4, 64); s.scale(1, 0.72, 1); s.translate(0, 0, 0.12); add(lg, s, 0x40d8ff); }
  for (const sx of [-0.15, 0.15]) { const h = new THREE.CircleGeometry(0.05, 16); h.rotateY(Math.PI); h.translate(sx, -0.05, -1.03); add(lg, h, 0xfff2d0); }
  for (const s of [-1, 1]) { const d = new THREE.CircleGeometry(0.065, 16); d.translate(s * 0.22, -0.18, 1.151); add(lg, d, 0x1e4a80); }
  const glowG = merge(lg);
  const time = { value: 0 };
  const glowM = new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: 'attribute vec3 color; varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * (0.85 + 0.15 * sin(uTime * 1.2)), 1.0); }',
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide
  });
  const glow = new THREE.Mesh(glowG, glowM); glow.renderOrder = 7; g.add(glow);

  // sit the pod under the rider: eyes inside the dome
  g.position.set(0, -0.45, 0.05);
  let bob = 0;
  return {
    obj: g,
    update(dt, t, speed) {
      time.value = t;
      bob += Math.min(dt, 0.1) * (0.6 + Math.min(2, Math.abs(speed || 0)) * 0.3);
      g.position.y = -0.45 + Math.sin(bob * 1.1) * 0.012;           // gentle hover, < 0.3 Hz, 1 cm
      g.rotation.z = Math.sin(bob * 0.7) * 0.012;
    }
  };
}

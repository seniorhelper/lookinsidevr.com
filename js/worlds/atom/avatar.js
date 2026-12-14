// The rider's shrink pod, seen in "Behind me" view: a glass bubble on a brushed-metal hull with a glowing scale ring.
// 3 draw calls: hull + seated rider (merged, vertex colors), glass bubble, additive glow ring. About 9k triangles.
// Origin = the rider's eyes, -Z = ride direction, +Y = up.
import * as THREE from 'three';
import { merge, tint } from './lib.js';

export function buildAvatar(ctx, uTime, env) {
  const g = new THREE.Group(); g.name = 'shrink-pod';
  const parts = [];
  const add = (geo, col, fn) => { if (fn) fn(geo); parts.push(tint(geo, col)); };
  // hull: a lower half shell under the glass, flattened a little, with a thick rim band
  add(new THREE.SphereGeometry(0.86, 48, 16, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), 0x8a93a6, x => { x.scale(1, 0.62, 1.12); x.translate(0, -0.3, 0); });
  add(new THREE.TorusGeometry(0.86, 0.06, 12, 72), 0xc9d2e2, x => { x.rotateX(Math.PI / 2); x.scale(1, 1, 1.12); x.translate(0, -0.33, 0); });
  // four little stabilizer fins and a nose light housing
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.04, 0.22, 0.42, 1, 1, 1), 0x6f7889, x => { x.translate(0, -0.62, 0.62); x.rotateY(Math.PI / 4 + i * Math.PI / 2); });
  add(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 24), 0xdfe6f2, x => { x.rotateX(Math.PI / 2); x.translate(0, -0.36, -0.98); });
  // the seated rider: torso, head, shoulders (simple, dark suit with a pale visor stripe)
  add(new THREE.CapsuleGeometry(0.2, 0.34, 8, 24), 0x34405a, x => x.translate(0, -0.48, 0.12));
  add(new THREE.SphereGeometry(0.15, 28, 18), 0x3c4a66, x => x.translate(0, -0.02, 0.06));
  add(new THREE.SphereGeometry(0.152, 28, 8, Math.PI * 1.12, Math.PI * 0.76, Math.PI * 0.38, Math.PI * 0.2), 0xbfe6ff, x => x.translate(0, -0.02, 0.06));   // visor wraps the front (-Z)
  add(new THREE.CylinderGeometry(0.34, 0.3, 0.1, 32), 0x262c38, x => x.translate(0, -0.66, 0.1));   // seat
  const hullGeo = merge(parts);
  const hull = new THREE.Mesh(hullGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.32, envMap: env, envMapIntensity: 1.1 }));
  g.add(hull);
  // glass bubble (upper part), thin and clear with a strong rim
  const glassGeo = new THREE.SphereGeometry(0.85, 56, 24, 0, Math.PI * 2, 0, Math.PI * 0.53); glassGeo.scale(1, 0.95, 1.1); glassGeo.translate(0, -0.3, 0);
  const glass = new THREE.Mesh(glassGeo, new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.16,
    clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }));
  glass.renderOrder = 2; g.add(glass);
  // glowing scale ring around the hull + a soft nose light, one additive mesh
  const rg = [new THREE.TorusGeometry(0.93, 0.022, 8, 96), new THREE.SphereGeometry(0.07, 16, 10)];
  rg[0].rotateX(Math.PI / 2); rg[0].scale(1, 1, 1.12); rg[0].translate(0, -0.33, 0); rg[1].translate(0, -0.36, -1.05);
  const ringGeo = merge(rg.map(x => tint(x, 0xffffff)));
  const ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime, uColor: { value: new THREE.Color(0x8fe8ff) } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec3 vP;
      void main(){ float a = atan(vP.z, vP.x); float b = 0.7 + 0.3 * sin(a * 3.0 - uTime * 0.9);
        gl_FragColor = vec4(mix(uColor, vec3(0.75, 0.6, 1.0), 0.5 + 0.5 * sin(a + uTime * 0.2)) * b * 1.6, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const ring = new THREE.Mesh(ringGeo, ringMat); g.add(ring);
  let bob = 0;
  return { obj: g, tris: (hullGeo.index.count + glassGeo.index.count + ringGeo.index.count) / 3,
    update(dt, t, speed) { bob = Math.sin(t * 0.7) * 0.025; g.position.y = bob; g.rotation.z = Math.sin(t * 0.45) * 0.02; g.rotation.x = -Math.min(speed || 0, 3) * 0.012; } };
}

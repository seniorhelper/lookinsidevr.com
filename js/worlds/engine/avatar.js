// The rider's "air puff pod": a clear glass bubble with a slowly swirling ribbon of air inside and a machined
// aluminium ring around its middle. Three draw calls, about 5k triangles.
import * as THREE from 'three';

export function makeAvatar(ctx, M) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.34, 40, 28), new THREE.MeshPhysicalMaterial({ color: 0xdfefff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false }));
  glass.renderOrder = 7;
  const swirlMat = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
  const swirl = new THREE.Mesh(new THREE.TorusKnotGeometry(0.17, 0.022, 140, 8, 2, 5), swirlMat); swirl.renderOrder = 6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.028, 14, 64), M ? M.alu : new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2;
  g.add(glass, swirl, ring);
  if (M && !ring.geometry.attributes.color) { const n = ring.geometry.attributes.position.count; ring.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); }
  return { obj: g, update(dt, t, speed) { swirl.rotation.y = t * (0.6 + Math.min(2, Math.abs(+speed || 0)) * 0.4); swirl.rotation.x = Math.sin(t * 0.3) * 0.3; ring.rotation.z = t * 0.2; } };
}

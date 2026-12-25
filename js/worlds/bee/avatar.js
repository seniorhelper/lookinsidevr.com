// The rider's mount: a fluffy forager in flight, seen in "Behind me" view.
import * as THREE from 'three';
import { beeGeometry, wingGeometry, beeMaterial, wingMaterial } from './bee.js';

export function makeAvatar(S) {
  const g = new THREE.Group(); g.name = 'rider-bee';
  const bee = new THREE.Group(); g.add(bee);
  const body = new THREE.Mesh(S.flyGeo || (S.flyGeo = beeGeometry({ hero: true, pollen: true, fly: true })), beeMaterial({ uTime: S.U.uTime, envMap: S.envOut, sun: S.SUN, fuzz: 0.5 }));
  const wings = new THREE.Mesh(wingGeometry({ fly: true }), wingMaterial({ uTime: S.U.uTime, envMap: S.envOut, sun: S.SUN, map: S.wingTex, flap: 0.2 }));
  bee.add(body, wings); body.name = 'rider-body'; wings.name = 'rider-wings';
  // the rider sits on the fuzzy thorax: eyes about 2 m above it, a little behind the head
  bee.position.set(0, -4.4, 1.2);
  [body, wings].forEach(m => { m.frustumCulled = false; });
  return { obj: g, update(dt, t) { bee.rotation.x = S.pitch * 0.8; bee.position.y = -4.4 + Math.sin(t * 1.1) * 0.12; }, mats: [body.material, wings.material] };
}

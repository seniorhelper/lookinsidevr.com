// The rider's mount: a worker bee forager (hero detail, fur shells, soft wing blur), seen in "Behind me" view.
import * as THREE from 'three';
import { shellGeometry, beeMaterial, hairMaterial } from './bee.js';

export function makeAvatar(S) {
  const g = new THREE.Group(); g.name = 'rider-bee';
  const bee = new THREE.Group(); g.add(bee);
  const body = new THREE.Mesh(S.heroGeo, beeMaterial({ uTime: S.U.uTime, envMap: S.envOut, sun: S.SUN, hero: true, fuzz: 0.5 }));
  const fur = new THREE.Mesh(S.shellGeo || (S.shellGeo = shellGeometry(S.heroGeo, 5, 0.13)), hairMaterial({ envMap: S.envOut, sun: S.SUN }));
  const wings = new THREE.Mesh(S.blur, S.blurMat);
  bee.add(body, fur, wings);
  // the rider sits on the fuzzy thorax: eyes about 2 m above it, a little behind the head
  bee.position.set(0, -4.4, 1.2);
  [body, fur, wings].forEach(m => { m.frustumCulled = false; });
  return { obj: g, update(dt, t) { bee.rotation.x = S.pitch * 0.8; bee.position.y = -4.4 + Math.sin(t * 1.1) * 0.12; }, mats: [body.material, fur.material] };
}

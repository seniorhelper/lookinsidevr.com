// The two "pathway outside" tunnels. Indoors they are soft fleece tubes lying on the floor (pet tunnels); where they
// pass the wall they turn into an earthen passage under the grass, the imagination trip to the wild cousins.
// Each tunnel has a dog-leg in the middle: from there neither mouth can be seen, which is where the world swaps
// the kitchen for the grassland (or back), so nothing ever pops into view.
import * as THREE from 'three';
import { ROUTE, TUNNEL1, TUNNEL2, TUBE_R, WALLX } from '../path.js';
import { printedFleece, fleeceNormal, tint } from '../tex.js';

function tubeGeo(pts, R, from, to) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = c.getLength(), n = Math.max(8, Math.round(L / 0.5)), seg = 30;
  const P = c.getSpacedPoints(n), pos = [], nor = [], uv = [], col = [], idx = [], win = [], T = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let s0 = 0; const keep = [];
  for (let i = 0; i <= n; i++) {
    const p = P[i]; if (i > 0) s0 += P[i].distanceTo(P[i - 1]);
    T.copy(P[Math.min(n, i + 1)]).sub(P[Math.max(0, i - 1)]); T.y = 0; T.normalize(); S.crossVectors(T, UP).normalize();
    keep.push(from(p, s0) && to(p, s0));
    for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      let y = p.y + sa * R; const flat = y < 0.15; if (flat) y = 0.15 + (y - 0.15) * 0.08;
      // a soft sag of the fabric and a few lumps make it feel like cloth, not pipe
      const lump = 1 + 0.03 * Math.sin(s0 * 1.7 + a * 3) * Math.sin(a * 2);   // periodic around the ring, so the seam closes
      pos.push(p.x + S.x * ca * R * lump, y, p.z + S.z * ca * R * lump); nor.push(S.x * ca, flat ? -1 : sa, S.z * ca); uv.push(s0 / 6, k / seg); col.push(1, 1, 1); win.push(p.x > -28 && p.x < 9 ? 1 : 0); }
  }
  for (let i = 0; i < n; i++) { if (!keep[i] || !keep[i + 1]) continue; for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + 1, d = a + seg + 1, e = d + 1; idx.push(a, b, d, b, e, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aWin', new THREE.Float32BufferAttribute(win, 1)); g.setIndex(idx);
  return { g, curve: c };
}

export function buildTunnels(ctx, { R, envMap, soil }) {
  const out = { groups: [], extents: [] };
  const fleN = fleeceNormal();
  const starTex = printedFleece(['#2a2f6e', '#3a3f86', '#f6e7a2', '#8fb0ff', '#ffffff'], R, 6); starTex.repeat.set(1, 3);
  const fleece = new THREE.MeshPhysicalMaterial({ map: starTex, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0.55, 0.6, 1), sheenRoughness: 0.5, side: THREE.DoubleSide, normalMap: fleN, normalScale: new THREE.Vector2(0.4, 0.4), envMap, envMapIntensity: 0.35 });
  // round peep holes along the straight indoor stretches (never near a dog-leg), with a darker fabric binding
  fleece.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWin; varying float vWin; varying vec2 vTu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = aWin; vTu = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWin; varying vec2 vTu;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float wl = mod(vTu.x * 6.0, 7.0) - 3.5; float da = min(min(abs(vTu.y), abs(vTu.y - 1.0)), abs(vTu.y - 0.5)) * ${(2 * Math.PI * TUBE_R).toFixed(3)};
        float wd = length(vec2(wl, da)); if (vWin > 0.5 && wd < 1.15) discard;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb *= 0.85; if (vWin > 0.5 && wd < 1.45) diffuseColor.rgb *= 0.45;'); };
  fleece.customProgramCacheKey = () => 'gp-tunfleece';
  soil.map.repeat.set(1, 4); soil.normal.repeat.set(1, 4);
  const earth = new THREE.MeshStandardMaterial({ map: soil.map, normalMap: soil.normal, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.95, side: THREE.DoubleSide, envMap, envMapIntensity: 0.15, color: 0xb59a80 });
  // seen from outside (front faces), the earthen stretch is a grassy bank; inside it is soil
  earth.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWq = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq;').replace('#include <color_fragment>', `#include <color_fragment>
      if (!gl_FrontFacing) { float s = 0.5 + 0.5 * sin(vWq.x * 9.0 + sin(vWq.z * 7.0) * 2.0) * sin(vWq.z * 11.0 + vWq.y * 5.0); diffuseColor.rgb = mix(vec3(0.36, 0.34, 0.17), vec3(0.62, 0.55, 0.3), s); }`); };
  earth.customProgramCacheKey = () => 'gp-earthbank';
  const ringMat = new THREE.MeshPhysicalMaterial({ color: 0x2a2f6e, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0.6, 0.6, 1), envMap, envMapIntensity: 0.3 });
  for (const [a, b, outward] of [[TUNNEL1[0], TUNNEL1[1], -1], [TUNNEL2[0], TUNNEL2[1], 1]]) {
    const pts = ROUTE.slice(a, b + 1).map(p => new THREE.Vector3(p[0], TUBE_R - 0.15, p[1]));
    // reach a little past the last points so the mouths sit just outside the route's ends
    const d0 = pts[0].clone().sub(pts[1]).setY(0).normalize(), d1 = pts[pts.length - 1].clone().sub(pts[pts.length - 2]).setY(0).normalize();
    pts.unshift(pts[0].clone().addScaledVector(d0, 1.2)); pts.push(pts[pts.length - 1].clone().addScaledVector(d1, 1.2));
    const group = new THREE.Group(); group.name = 'tunnel' + (outward < 0 ? 1 : 2);
    const inside = p => p.x > WALLX - 1.5, outside = p => p.x <= WALLX - 1.5 + 3;   // overlap 3 m inside the wall, hidden by it
    const A = tubeGeo(pts, TUBE_R, inside, () => true), B = tubeGeo(pts, TUBE_R * 1.01, outside, () => true);
    group.add(new THREE.Mesh(A.g, fleece), new THREE.Mesh(B.g, earth));
    // fabric binding around the indoor mouth; a ring of roots and soil around the outdoor mouth
    const ends = [pts[0], pts[pts.length - 1]], dirs = [d0, d1];
    ends.forEach((e, i) => { const inRoom = e.x > WALLX; if (!inRoom) return; const tor = new THREE.TorusGeometry(TUBE_R + 0.05, inRoom ? 0.35 : 0.14, 8, 32); const m = new THREE.Mesh(tor, inRoom ? ringMat : earth);
      m.position.copy(e); m.lookAt(e.clone().add(dirs[i])); m.scale.set(1, 1, 1); group.add(m); });
    tint(A.g, 0xffffff);
    ctx.scene.add(group); out.groups.push(group);
    out.extents.push({ a, b, curve: A.curve });
  }
  return out;
}

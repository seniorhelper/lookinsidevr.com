// Animals between the stops: three small groups that wait at open spots (anchors.js SPOTS) along the way. A group moves on to its next spot only
// after the ride has passed it, and only while neither place is in view. Uses the models and the walking rig of life/.
import * as THREE from 'three';
import { SPOTS, groundH } from './anchors.js';
import { Rig } from './life/rig.js';
import { Shadow } from './life/core.js';
export function buildBetween(ctx, life) {
  const sp = n => (life.rigs.find(r => r.mesh.name.startsWith(n)) || {}).sp, dryo = sp('small-dinosaur'), stego = sp('stegosaurus'), S = SPOTS.map((s, i) => ({ ...s, i })).sort((a, b) => a.u - b.u), rigs = [], groups = [];
  const add = (s, seed, scale, lod, tint, name, size) => { const a = s.make({ scale, lod, tint, env: 1.2 }); a.mesh.name = name; const r = new Rig(life.kit, a, { seed, scale, name }); r.size = size; r.shadow = new Shadow(life.kit, s, size, { res: 128, grid: 10, group: [r] }); r.shadow.mesh.name = name + ' shadow'; rigs.push(r); return r; };
  if (dryo) { groups.push({ m: [[add(dryo, 21, 1.02, 0, 0xc6b491, 'path-dinosaur-0', 3.6), 0.2, 0.1, 0], [add(dryo, 24, 0.72, 0, 0xd6c29c, 'path-dinosaur-1', 2.6), -1.3, 0.9, 1.9]] }); }
  if (stego) groups.push({ m: [[add(stego, 27, 0.6, Math.min(1, stego.geo.length - 1), 0xdccfb8, 'path-stegosaurus', 8), 0, 0, 0]] });
  if (dryo) groups.push({ m: [[add(dryo, 31, 0.95, 0, 0xb9a888, 'path-dinosaur-2', 3.4), 0.3, -0.3, 0.4], [add(dryo, 34, 0.66, 0, 0xd8c8a8, 'path-dinosaur-3', 2.4), 1.2, 1.0, 2.6]] });
  // the big animals use their lighter mesh while they are far off (same skin and outline, only fewer triangles)
  const heavy = life.rigs.filter(r => r.mesh.geometry === r.sp.geo[0] && r.sp.geo.length > 1);
  const n = groups.length; if (!n) return null; groups.forEach((g, i) => { g.slots = S.filter((_, k) => k % n === i); g.at = -1; });
  const put = (g, k) => { g.at = k; const s = g.slots[k]; for (const [r, dx, dz, y] of g.m) { r.place(s.pos[0] + dx, s.pos[2] + dz, s.yaw + y); r.settle = 3; } }, fr = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(), rider = new THREE.Vector3(), look = new THREE.Vector3(), cam = ctx.camera, ahead = (a, b) => ((a - b) % 1 + 1) % 1; let frame = 0, first = true;
  const seen = (s, d) => { if (d > 62) return false; ball.center.set(s.pos[0], s.pos[1] + 1, s.pos[2]); ball.radius = 4; return fr.intersectsSphere(ball); }, far = s => Math.hypot(s.pos[0] - rider.x, s.pos[2] - rider.z);
  groups.forEach(g => put(g, 0));
  function update(dt, t, u) { dt = Math.min(dt, 0.1); frame++; cam.getWorldPosition(rider); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const r of heavy) { const d = Math.hypot(r.pos.x - rider.x, r.pos.z - rider.z), g = r.mesh.geometry === r.sp.geo[0] ? (d > 34 ? 1 : 0) : (d < 31 ? 0 : 1); if (r.mesh.geometry !== r.sp.geo[g]) r.mesh.geometry = r.sp.geo[g]; }
    for (let gi = 0; gi < groups.length; gi++) { const g = groups[gi], cur = g.slots[g.at]; let best = g.at, bu = 9; for (let k = 0; k < g.slots.length; k++) { const a = ahead(g.slots[k].u + 0.012, u); if (a < bu) { bu = a; best = k; } }
      if (best !== g.at && !seen(cur, far(cur)) && !seen(g.slots[best], far(g.slots[best]))) put(g, best);
      const d = far(g.slots[g.at]), on = d < 62 || first;
      for (let k = 0; k < g.m.length; k++) { const r = g.m[k][0], q = r.seed; r.mesh.visible = on; r.shadow.mesh.visible = on && d < 38 || first; if (!on) continue; if (!first && r.settle <= 0 && d > 30 && frame % 2) { r.owed = (r.owed || 0) + dt; continue; }
        const c = (t * 0.05 + q * 0.37) % 1, eat = c < 0.55 ? 1 : 0, big = r.size > 5; r.look = !eat && d < 26 ? look.copy(rider) : null; r.side = 0.4; r.want.np = eat * (big ? 0.62 : 0.75); r.want.hp = eat * 0.22; r.want.ny = Math.sin(t * 0.29 + q) * 0.35; r.want.jaw = eat ? Math.max(0, Math.sin(t * 4 + q)) * 0.09 : 0;
        r.update(dt + (r.owed || 0), 0, 0); r.owed = 0; r.shadow.uni.uOp.value = 0.62 * Math.min(1, Math.max(0, (38 - d) / 8)); if (r.settle > 0 || first || (r.shadow.mesh.visible && (frame + k + gi * 2) % 6 === 0)) { r.shadow.draw([r.mesh], r.pos.x, r.pos.z, r.gy); r.settle--; } } }
    first = false; }
  update(0.016, 0, 0); return { update, rigs, groups, targets: rigs.map((r, i) => ({ id: r.size > 5 ? 'steg' : 'small', obj: r.B.spine1 || r.mesh, radius: r.size > 5 ? 1.4 : 0.6 })) };
}

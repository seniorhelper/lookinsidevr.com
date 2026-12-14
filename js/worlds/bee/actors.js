// Everyone in the colony: crowds walking on the comb, the queen and her court, a waggle dancer and her followers,
// nurses, fanners, guards, foragers in the meadow and at the entrance, and Clover, the guide.
import * as THREE from 'three';
import { HIVE, HONEY, CORR_A, CORR_B } from './path.js';
import { beeGeometry, shellGeometry, blurWingGeometry, foldedWingGeometry, beeMaterial, hairMaterial, foldedWingMaterial, blurWingMaterial, Swarm, wallWalker, flyer, poseMatrix } from './bee.js';
import { wingTexture, rng } from './tex.js';
import { ADD_FOG } from './fx.js';

const H = HIVE;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildActors(ctx, envIn, envOut, U, SUN, comb, meadow) {
  const R = rng(99);
  const crowdGeo = beeGeometry({}), pollenGeo = beeGeometry({ pollen: true }), heroGeo = beeGeometry({ hero: true, pollen: true }), queenGeo = beeGeometry({ hero: true, queen: true });
  const folded = foldedWingGeometry(false), blur = blurWingGeometry(9.6, 14), wTex = wingTexture(256);
  const matIn = beeMaterial({ uTime: U.uTime, envMap: envIn, sun: SUN, fuzz: 0.4 }), matOut = beeMaterial({ uTime: U.uTime, envMap: envOut, sun: SUN, fuzz: 0.45 });
  const wingIn = foldedWingMaterial(wTex, envIn), wingOut = foldedWingMaterial(wTex, envOut), blurMat = blurWingMaterial(U.uTime, 1);
  const group = new THREE.Group(); group.name = 'bees';
  const anchors = {}; const updaters = []; const swarms = [];
  // soft contact shade under each bee that stands on a comb face, so the crowds sit on the wax instead of floating
  const shadeGeo = contactShadeGeometry(), shadeMat = contactShadeMaterial();

  // ---- crowds walking on the hero comb faces, one swarm per corridor half
  const faces = comb.faces;                                // [{corr, x, s}]
  const halves = [[-35, -135], [-135, -235], [-235, -335]];
  const STOP_CLEAR = [['A', 27, -88], ['A', 45, -166], ['A', 61, -272], ['B', 66, -301], ['B', HONEY.y, HONEY.z]];   // rider eye at the in-hive stops
  const crowd = {};
  for (const corr of ['A', 'B']) for (let h = 0; h < 3; h++) {
    const sw = new Swarm([{ geo: crowdGeo, mat: matIn }, { geo: folded, mat: wingIn }, { geo: shadeGeo, mat: shadeMat }], 140); sw.group.name = 'crowd' + corr + h; group.add(sw.group); swarms.push(sw);
    sw.meshes[2].renderOrder = -1;   // the shade goes down before the see-through wings
    crowd[corr + h] = sw;
    const [z0, z1] = halves[h];
    for (const f of faces.filter(q => q.corr === corr)) {
      for (let k = 0; k < 56; k++) {
        const y = H.CY0 + 8 + R() * (H.CY1 - H.CY0 - 16), z = z0 - 4 - R() * (z0 - z1 - 8), walker = R() < 0.35, mg = walker ? 1.45 : 1;
        // keep the dance floor and the queen's spot open (their own bees are placed below); walkers wander, so they keep further off
        if (corr === 'A' && f.s < 0 && Math.hypot(y - 46, z + 186) < 22 * mg) continue;
        if (corr === 'B' && f.s < 0 && Math.hypot((y - 62) / 17, (z + 285) / 24) < mg) continue;
        // and leave the comb right beside each stop clear, so the set piece reads and no crowd bee sits at the rider's elbow
        if (STOP_CLEAR.some(c => c[0] === corr && Math.hypot((y - c[1]) / 13, (z - c[2]) / 20) < mg)) continue;
        // the fanner line (far comb) and the wax builders (near comb) at the honey stop get their own patch of comb
        if (corr === 'B' && f.s < 0 && Math.abs(y - HONEY.y) < 10 * mg && z > HONEY.z + 16 && z < HONEY.z + 64) continue;
        if (corr === 'B' && f.s > 0 && Math.hypot((y - HONEY.y - 15) / 12, (z - HONEY.z - 22) / 14) < mg) continue;
        if (walker) sw.add(wallWalker(f.x, f.s, y, z, [y - 14, y + 14, z - 20, z + 20], 0.7 + R() * 0.7, R));
        else { const th = R() * 6.283; sw.add({ p: V(f.x + f.s * 3.0, y, z), f: V(0, Math.sin(th), Math.cos(th)), u: V(f.s, 0, 0), s: 0.92 + R() * 0.12, walk: R() < 0.3 ? 0.25 : 0 }); }
      }
    }
  }
  // nurses at the brood stop: heads down into cells, abdomens sticking out
  // (kept above and below the rider's line, bodies angled down into the cells)
  for (let k = 0; k < 10; k++) { const f = faces[k % 2], y = (k % 4 < 2 ? 36 : 84) + R() * 6, z = -258 - R() * 30, a = 0.75;
    const fw = V(-f.s * Math.cos(a), -Math.sin(a) * 0.6, (R() - 0.5) * 0.3).normalize();
    crowd.A2.add({ p: V(f.x + f.s * 5.2, y, z), f: fw, u: V(f.s * Math.sin(a), Math.cos(a), 0).normalize(), s: 0.95 }); }
  // trophallaxis near the entrance: pairs face to face sharing nectar
  for (let k = 0; k < 3; k++) { const f = faces[1], y = 30 + k * 9, z = -60 - k * 14; crowd.A0.add({ p: V(f.x + f.s * 3, y, z), f: V(0, 0, -1), u: V(f.s, 0, 0) }); crowd.A0.add({ p: V(f.x + f.s * 3, y, z - 13.2), f: V(0, 0, 1), u: V(f.s, 0, 0) }); }
  anchors.nurse = V(faces[0].x + 8, 62, -272);
  // guards on the landing board near the slot, facing out
  const guards = new Swarm([{ geo: crowdGeo, mat: matOut }, { geo: folded, mat: wingOut }], 12); guards.group.name = 'guards'; group.add(guards.group); swarms.push(guards);
  for (let k = 0; k < 9; k++) { const x = -70 + k * 17.5 + (R() - 0.5) * 6, z = 8 + R() * 14; if (Math.abs(x - CORR_A) < 11 || Math.abs(x - CORR_B) < 11) continue;
    guards.add({ p: V(x, 3.0, z), f: V((R() - 0.5) * 0.4, 0, 1).normalize(), u: V(0, 1, 0), walk: 0.15 }); }
  anchors.guard = V(-51, 4, 15);

  // ---- the queen and her retinue (comb 1, corridor B)
  const QX = 49 - H.CT / 2, qp = V(QX - 3.4, 62, -285);
  const queen = new THREE.Mesh(queenGeo, beeMaterial({ uTime: U.uTime, envMap: envIn, sun: SUN, hero: true, fuzz: 0.45 })); queen.name = 'queen'; group.add(queen);
  const qWing = new THREE.Mesh(foldedWingGeometry(true), wingIn); queen.add(qWing);
  const qState = { th: Math.PI * 0.55, y: qp.y, z: qp.z };
  const qm = new THREE.Matrix4(), qf = V(0, 0, 1), qu = V(-1, 0, 0), qpos = V();
  const retinue = [];
  for (let k = 0; k < 10; k++) retinue.push(crowd.B2.add({ p: V(QX - 3, 0, 0), f: V(0, 0, 1), u: V(-1, 0, 0), walk: 0.3, ring: k / 10 * 6.283 + (R() - 0.5) * 0.3, rr: 14 + R() * 1.5, m: new THREE.Matrix4() }));
  updaters.push((dt, t) => {
    // she wanders very slowly, checking cells; her court stays in a ring, heads toward her
    qState.th += Math.sin(t * 0.13) * 0.05 * dt; const sp = 0.35 * (0.5 + 0.5 * Math.sin(t * 0.21));
    qState.y = qp.y + Math.sin(t * 0.05) * 4; qState.z = qp.z + Math.sin(t * 0.037) * 5;
    qf.set(0, Math.sin(qState.th + Math.sin(t * 0.3) * 0.15), Math.cos(qState.th + Math.sin(t * 0.3) * 0.15)); qpos.set(qp.x, qState.y, qState.z);
    poseMatrix(qm, qpos, qf, qu, 1.0); queen.matrix.copy(qm); queen.matrixWorldNeedsUpdate = true; void sp;
    for (const r of retinue) { if (!r) continue; const a = r.ring + Math.sin(t * 0.09 + r.ring) * 0.15; r.p.set(QX - 3, qState.y + Math.sin(a) * r.rr * 0.66, qState.z + Math.cos(a) * r.rr);
      r.f.set(0, qState.y - r.p.y, qState.z - r.p.z).normalize(); poseMatrix(r.m, r.p, r.f, r.u, 1); crowd.B2.im.setMatrixAt(r.i, r.m); }
    crowd.B2.im.instanceMatrix.needsUpdate = true;
  });
  queen.matrixAutoUpdate = false;
  anchors.queen = queen;

  // ---- buzzing bees (body + soft wing-beat discs). Outside: meadow foragers, entrance traffic, entrance fanners and two
  // foragers that fly along with the rider. Inside (its own swarm, so each side is hidden while the rider is on the other):
  // the fanners at the honey stop and the waggle dancer.
  const buzz = new Swarm([{ geo: pollenGeo, mat: matOut }, { geo: blur, mat: blurMat }], 80); buzz.group.name = 'buzz'; group.add(buzz.group); swarms.push(buzz);
  const buzzIn = new Swarm([{ geo: crowdGeo, mat: matIn }, { geo: blur, mat: blurMat }], 12); buzzIn.group.name = 'buzzIn'; group.add(buzzIn.group); swarms.push(buzzIn);
  // meadow loops around flowers (kept away from the ride path)
  const fl = meadow.flowers;
  for (let k = 0; k < 18; k++) { const F = fl[(k * 7 + 3) % fl.length]; buzz.add(flyer(V(F.c.x, F.c.y + F.r * 0.5 + 8, F.c.z), V(F.r * 0.9 + 12, 4, F.r * 0.9 + 12), (R() < 0.5 ? -1 : 1) * (0.09 + R() * 0.07), R() * 6.283, 0.95)); }
  // entrance traffic: slow wide loops in front of the hive, left and right of the landing path
  for (let k = 0; k < 12; k++) { const sx = k % 2 ? -1 : 1; buzz.add(flyer(V(sx * (110 + R() * 60), 40 + R() * 60, 70 + R() * 90), V(30 + R() * 30, 10, 25 + R() * 25), (R() < 0.5 ? -1 : 1) * (0.1 + R() * 0.06), R() * 6.283, 0.95)); }
  // fanners: at the entrance, facing in, and on the comb beside the honey stop
  for (let k = 0; k < 6; k++) { const x = 95 + k * 14, z = 4 + (k % 2) * 6; buzz.add({ p: V(x, 3.0, z), f: V(0, 0, -1), u: V(0, 1, 0), walk: 0 }); }
  for (let k = 0; k < 6; k++) { const x = -95 - k * 14, z = 4 + (k % 2) * 6; buzz.add({ p: V(x, 3.0, z), f: V(0, 0, -1), u: V(0, 1, 0), walk: 0 }); }
  // honey stop: one tidy line of fanners on the far comb, ahead and to the left, all facing the same way (seen
  // edge-on, their wing blur stays a soft haze instead of a wall of discs beside the rider)
  for (let k = 0; k < 5; k++) { const f = faces[3], y = HONEY.y + (k % 2 ? 4 : -3), z = HONEY.z + 24 + k * 7.5;
    buzzIn.add({ p: V(f.x + f.s * 3.0, y, z), f: V(0, -0.2, -1).normalize(), u: V(f.s, 0, 0), walk: 0 }); }
  anchors.fanner = V(faces[3].x - 3, HONEY.y, HONEY.z + 31.5);
  anchors.fanOut = V(110, 4, 6);
  // the waggle dancer on comb 0's left face (corridor A), with followers
  const DX = -H.CT / 2, dc = V(DX - 3.0, 46, -186), ang = 40 * Math.PI / 180;      // run points 40 degrees right of straight up
  const dUp = V(0, Math.cos(ang), -Math.sin(ang));   // on this face (normal -x), "right" of up for a viewer in the corridor is -z
  const dSide = V(0, Math.sin(ang), Math.cos(ang));
  const dpos = V(), dfw = V();
  function dancePos(t, out, fw) {
    const T = 11, c = ((t % T) + T) % T, L = 10, half = L / 2;
    if (c < 2.5 || (c >= 5.5 && c < 8)) { const k = (c < 2.5 ? c : c - 5.5) / 2.5, w = Math.sin(k * 2.5 * 2 * Math.PI * 2.0) * 0.55;
      out.copy(dc).addScaledVector(dUp, -half + k * L).addScaledVector(dSide, w); fw.copy(dUp).addScaledVector(dSide, Math.cos(k * 31.4) * 0.22).normalize(); return 1; }
    const right = c < 5.5, k = (right ? c - 2.5 : c - 8) / 3, a = k * Math.PI, rr = 3.6, sd = right ? 1 : -1;
    const cy = half - k * 0 ; void cy;
    // semicircle from the top of the run back down to the bottom, on one side then the other
    out.copy(dc).addScaledVector(dUp, Math.cos(a) * half).addScaledVector(dSide, Math.sin(a) * rr * sd);
    fw.copy(dUp).multiplyScalar(-Math.sin(a) * half).addScaledVector(dSide, Math.cos(a) * rr * sd).normalize(); return 0;
  }
  const followers = [];
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.4; followers.push(crowd.A1.add({ p: dc.clone(), f: V(0, 1, 0), u: V(-1, 0, 0), walk: 0.4, a, rr: 11 + (k % 2) * 2 })); }
  const tmpM = new THREE.Matrix4();
  buzzIn.add({ p: dc.clone(), f: dUp.clone(), u: V(-1, 0, 0), s: 1, walk: 0.8, fn: (o, t, dt, m) => { dancePos(t, dpos, dfw); o.p.copy(dpos); o.f.copy(dfw); poseMatrix(m, o.p, o.f, o.u, o.s); } });
  updaters.push((dt, t) => { dancePos(t - 0.8, dpos, dfw);
    for (const fo of followers) { if (!fo) continue; const a = fo.a + Math.sin(t * 0.2 + fo.a) * 0.2; fo.p.copy(dc).addScaledVector(dUp, Math.cos(a) * fo.rr).addScaledVector(dSide, Math.sin(a) * fo.rr * 0.8);
      fo.f.subVectors(dpos, fo.p); fo.f.x = 0; fo.f.normalize(); poseMatrix(tmpM, fo.p, fo.f, fo.u, 1); crowd.A1.im.setMatrixAt(fo.i, tmpM); }
    crowd.A1.im.instanceMatrix.needsUpdate = true; });
  anchors.dancer = new THREE.Object3D(); group.add(anchors.dancer);
  updaters.push(() => { anchors.dancer.position.copy(dpos); anchors.dancer.updateMatrixWorld(); });
  // faint glowing trace of the figure eight on the comb
  { const pts = [], P = V(), F = V(); for (let i = 0; i <= 160; i++) { dancePos(i / 160 * 11, P, F); pts.push(P.clone().setX(DX - 0.9)); }
    const pos = [], al = []; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const tn = V().subVectors(b, a).normalize(); const nn = V(-1, 0, 0).cross(tn).normalize();
      pos.push(...pts[i].clone().addScaledVector(nn, 0.3).toArray(), ...pts[i].clone().addScaledVector(nn, -0.3).toArray()); al.push(i / 160, i / 160); }
    const idx = []; for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(al, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, side: THREE.DoubleSide, fog: true,
      uniforms: { ...THREE.UniformsLib.fog, uTime: U.uTime },
      vertexShader: `attribute float aT; varying float vT;
#include <common>
#include <fog_pars_vertex>
void main(){ vT = aT; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float uTime; varying float vT;
#include <common>
#include <fog_pars_fragment>
void main(){ float head = fract(uTime / 11.0); float d = fract(head - vT); float a = 0.04 + 0.2 * exp(-d * 9.0); gl_FragColor = vec4(vec3(1.0, 0.8, 0.4) * a, a);   // a soft glow that follows the dancer once per 11 s circuit
#include <tonemapping_fragment>
#include <colorspace_fragment>
${ADD_FOG}
}` });
    const tr = new THREE.Mesh(g, m); tr.name = 'dance-trace'; tr.renderOrder = 2; group.add(tr); anchors.trace = tr; }

  // ---- still bees outside: foragers resting on flowers, walking in on the landing board with pollen
  const still = new Swarm([{ geo: pollenGeo, mat: matOut }, { geo: folded, mat: wingOut }], 40); still.group.name = 'still'; group.add(still.group); swarms.push(still);
  for (let k = 0; k < 10; k++) { const F = fl[(k * 5 + 1) % fl.length]; const a = R() * 6.283; still.add({ p: V(F.c.x + Math.cos(a) * F.r * 0.45, F.c.y + F.r * 0.12 + 3, F.c.z + Math.sin(a) * F.r * 0.45), f: V(-Math.cos(a), 0, -Math.sin(a)), u: V(0, 1, 0), walk: 0.3 }); }
  // the forager sharing the hero flower with us (close look at compound eyes and pollen baskets)
  const hf = fl[0]; const forager = still.add({ p: V(hf.c.x - 6, hf.c.y + 5.6, hf.c.z - 11), f: V(0.6, -0.1, 0.8).normalize(), u: V(0, 1, 0), walk: 0.35, s: 1 });
  anchors.forager = forager.p.clone().add(V(0, 1, 0));
  for (let k = 0; k < 9; k++) { const x = (k % 2 ? CORR_A : CORR_B) + (R() - 0.5) * 14 + (k % 2 ? -16 : 16), z = 22 + k * 5;
    const w = wallWalker(0, 1, 0, 0, [0, 0, 0, 0], 0, R); w.p.set(x, 3.0, z); w.x0 = x; w.z0 = z; w.ph = R() * 100;
    w.fn = (o, t, dt, m) => { const c = ((t * 0.05 + o.ph) % 1); o.p.set(o.x0 + Math.sin(t * 0.3 + o.ph) * 2, 3.0, o.z0 - c * 40); o.f.set(Math.cos(t * 0.3 + o.ph) * 0.1, 0, -1).normalize(); o.u.set(0, 1, 0);
      const fade = Math.min(1, c * 6, (1 - c) * 6); poseMatrix(m, o.p, o.f, o.u, 0.05 + 0.95 * fade); };
    w.walk = 1; still.add(w); }
  anchors.pollenLand = V(-44, 4, 40);

  // ---- Clover, the guide (hero detail, fur shells, soft wing blur)
  const guide = new THREE.Group(); guide.name = 'guide-clover';
  const gBody = new THREE.Mesh(heroGeo, beeMaterial({ uTime: U.uTime, envMap: envOut, sun: SUN, hero: true, fuzz: 0.5 }));
  const shells = new THREE.Mesh(shellGeometry(heroGeo, 5, 0.13), hairMaterial({ envMap: envOut, sun: SUN }));
  const gWing = new THREE.Mesh(blur, blurMat);
  guide.add(gBody, shells, gWing); group.add(guide);
  return { group, swarms, updaters, anchors, guide, queen, guards, matIn, matOut, wingIn, wingOut, heroGeo, blur, blurMat, crowd, buzz, buzzIn, still };
}

// ---- contact shade: a soft dark oval on the comb under a standing bee. It floats about 0.2 m clear of the raised cell rims (no
// z-fighting), only shows when the bee's back faces straight out of a comb face (bees tilted head-first into cells get
// none), and fades with the fog instead of turning fog colored.
function contactShadeGeometry() {
  const g = new THREE.PlaneGeometry(8.5, 15, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, -2.55, 0.6); return g;
}
function contactShadeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsLib.fog }, fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `varying vec2 vUv; varying float vK;
#include <common>
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 p = vec4(position, 1.0); vec3 n = vec3(1.0, 0.0, 0.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0));
#endif
  vK = smoothstep(0.9, 0.98, abs(n.x));
  vec4 mvPosition = modelViewMatrix * p; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec2 vUv; varying float vK;
#include <common>
#include <fog_pars_fragment>
void main(){ vec2 q = (vUv - 0.5) * 2.0; float r = length(q); float a = 1.0 - smoothstep(0.15, 1.0, r); a = a * a * 0.4 * vK;
#ifdef USE_FOG
#ifdef FOG_EXP2
  a *= exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
#else
  a *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
#endif
#endif
  if (a < 0.004) discard;
  gl_FragColor = vec4(0.03, 0.012, 0.0, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}

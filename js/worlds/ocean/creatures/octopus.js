// Day octopus (Octopus cyanea) at its den on the rubble: mantle about 16 cm, arms about 45 cm. One skinned mesh,
// 1 body bone + 8 arms x 7 bones. Skin colour and texture are worked out in the shader from uniforms, so the change is
// smooth and costs nothing per frame:
//   uCamo  1 = mottled grey-brown matching the rock, skin papillae raised (bumpy); 0 = smooth skin
//   uFlush 0..1 = flushes to a different colour (deep red-brown with pale spots)
// A 32 s cycle: hidden on the rock (camouflaged, arms curled round the den mouth, breathing) -> it flushes colour and
// smooths its skin -> jets a short way (mantle squeezes, arms trail together) -> settles, spreads its arms and matches
// the rock again -> creeps back to the den. Transitions take at least a second: no flashing.
import * as THREE from 'three';
import { creatureMaterial, skinned, ss, lerp, cl, TAU, rng } from './lib.js';

const ML = 0.16, ARM = 0.45, NB = 7;   // mantle length, arm length, bones per arm
function buildGeo() {
  const pos = [], arm = [], idx = [], si = [], sw = [];
  const add = (x, y, z, a, b, c, d, b0, w0, b1) => { pos.push(x, y, z); arm.push(a, b, c, d); si.push(b0, b1); sw.push(w0, 1 - w0); return pos.length / 3 - 1; };
  const grid = (s, nx, ny) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = s + j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } };
  // head + mantle: one smooth lofted sac from the arm crown (front/bottom) up and back to the mantle tip
  { const n = 22, m = 20, s0 = pos.length / 3;
    for (let j = 0; j <= n; j++) { const t = j / n;
      const c = [0, lerp(0.0, 0.11, t) + 0.03 * Math.sin(t * Math.PI), lerp(0.02, -0.15, Math.pow(t, 1.15))];
      const r = 0.012 + 0.05 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.03)), 0.7) * (0.75 + 0.35 * ss(0.3, 0.8, t)) - 0.01 * Math.exp(-(((t - 0.3) / 0.08) ** 2));   // a slight neck behind the eyes
      for (let i = 0; i <= m; i++) { const a = i / m * TAU; add(c[0] + Math.sin(a) * r * 1.05, c[1] + Math.cos(a) * r * 0.92, c[2], -1, t, 0, 0, 0, 1, 0); } }
    grid(s0, m, n); }
  // eyes: raised domes on the sides of the head
  for (const sd of [1, -1]) { const ec = [sd * 0.042, 0.04, 0.0], s0 = pos.length / 3, n = 8, m = 12;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const th = j / n * Math.PI * 0.5, ph = i / m * TAU, r = 0.016;
      add(ec[0] + sd * Math.cos(th) * r * 0.8, ec[1] + Math.sin(th) * Math.cos(ph) * r, ec[2] + Math.sin(th) * Math.sin(ph) * r, -2, sd, 0, 0, 0, 1, 0); }
    grid(s0, m, n); }
  // arms: tapered tubes radiating from under the head, each skinned along its own bone chain
  const bones = [{ name: 'body', parent: -1, pos: [0, 0, 0] }];
  for (let k = 0; k < 8; k++) {
    const th = (k + 0.5) / 8 * TAU, dir = [Math.sin(th), -0.04, Math.cos(th)], l = Math.hypot(...dir); dir[0] /= l; dir[1] /= l; dir[2] /= l;
    const root = [Math.sin(th) * 0.03, -0.012, Math.cos(th) * 0.03 + 0.01], seg = ARM / NB, first = bones.length;
    for (let b = 0; b < NB; b++) bones.push({ name: 'a' + k + '_' + b, parent: b ? first + b - 1 : 0, pos: b ? [dir[0] * seg, dir[1] * seg, dir[2] * seg] : root });
    const n = 30, m = 9, s0 = pos.length / 3;
    const sd = [dir[2], 0, -dir[0]];   // sideways
    for (let j = 0; j <= n; j++) { const t = j / n, r = 0.017 * Math.pow(1 - t, 0.85) + 0.0016, c = [root[0] + dir[0] * ARM * t, root[1] + dir[1] * ARM * t, root[2] + dir[2] * ARM * t];
      const bf = cl(t * NB, 0, NB - 1e-3), bj = Math.floor(bf), fr = bf - bj, b0 = first + bj, b1 = first + Math.min(NB - 1, bj + 1);
      for (let i = 0; i <= m; i++) { const a = i / m * TAU, ca = Math.cos(a), sa = Math.sin(a);
        add(c[0] + sd[0] * sa * r, c[1] + ca * r * 0.85, c[2] + sd[2] * sa * r, t, ca, k, j, b0, 1 - fr, b1); } }
    grid(s0, m, n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aArm', new THREE.Float32BufferAttribute(arm, 4)); g.setIndex(idx); g.computeVertexNormals();
  return { g, bones, si, sw };
}
const OCT_V_PARS = `attribute vec4 aArm; varying vec4 vArm; varying vec3 vOP; uniform float uCamo; uniform float uBreath;
float ocH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float ocN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ocH(i), ocH(i + vec3(1,0,0)), f.x), mix(ocH(i + vec3(0,1,0)), ocH(i + vec3(1,1,0)), f.x), f.y), mix(mix(ocH(i + vec3(0,0,1)), ocH(i + vec3(1,0,1)), f.x), mix(ocH(i + vec3(0,1,1)), ocH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const OCT_V = `vArm = aArm; vOP = position;
  { float pap = pow(ocN(position * 90.0), 3.0) * uCamo * 0.006 * step(-1.5, aArm.x);   // raised papillae when camouflaged
    float br = aArm.x == -1.0 ? sin(uBreath) * 0.08 * smoothstep(0.35, 0.8, aArm.y) : 0.0;  // the mantle breathes
    transformed += normal * pap; transformed.xy *= 1.0 + br * vec2(1.0, 1.0); }`;
const OCT_F_PARS = `varying vec4 vArm; varying vec3 vOP; uniform float uCamo; uniform float uFlush; uniform vec3 uRockA; uniform vec3 uRockB;
float ofH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float ofN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ofH(i), ofH(i + vec3(1,0,0)), f.x), mix(ofH(i + vec3(0,1,0)), ofH(i + vec3(1,1,0)), f.x), f.y), mix(mix(ofH(i + vec3(0,0,1)), ofH(i + vec3(1,0,1)), f.x), mix(ofH(i + vec3(0,1,1)), ofH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const OCT_F = `{
  float n1 = ofN(vOP * 30.0), n2 = ofN(vOP * 95.0), n3 = ofN(vOP * 11.0 + 3.1);
  vec3 rock = mix(uRockA, uRockB, smoothstep(0.35, 0.7, n1 * 0.6 + n3 * 0.4));
  rock = mix(rock, vec3(0.5, 0.47, 0.36), smoothstep(0.62, 0.8, n2) * 0.5);                 // pale bumps
  rock = mix(rock, vec3(0.12, 0.11, 0.08), smoothstep(0.66, 0.82, n3) * 0.45);              // dark blotches
  vec3 calm = mix(vec3(0.28, 0.2, 0.15), vec3(0.42, 0.33, 0.26), n1);                         // plain brown when not hiding
  vec3 flush = mix(vec3(0.20, 0.035, 0.025), vec3(0.32, 0.06, 0.04), n3);                      // deep red-brown
  flush = mix(flush, vec3(0.75, 0.62, 0.52), smoothstep(0.7, 0.78, ofN(vOP * 55.0)) * 0.85);   // with pale spots
  vec3 col = mix(calm, rock, uCamo); col = mix(col, flush, uFlush);
  if (vArm.x >= 0.0) {   // arms: pale suckers in two rows on the underside, paler toward the tips
    float under = smoothstep(-0.55, -0.9, vArm.y);
    float s = fract(vArm.w * 1.5 + step(0.0, vOP.x * 0.0) * 0.5); float suck = (1.0 - smoothstep(0.22, 0.32, abs(s - 0.5))) * under;
    col = mix(col, vec3(0.85, 0.72, 0.66), suck * 0.75);
    col = mix(col, col * 1.25 + 0.05, vArm.x * 0.4);
  }
  if (vArm.x == -2.0) {   // eye: golden iris, dark horizontal slit pupil
    vec3 q = normalize(vOP - vec3(sign(vOP.x) * 0.042, 0.04, 0.0)); float ax = abs(q.x);
    col = mix(vec3(0.55, 0.42, 0.12), vec3(0.75, 0.6, 0.2), q.y * 0.5 + 0.5); col = mix(col, vec3(0.01), (1.0 - smoothstep(0.08, 0.14, abs(q.y))) * smoothstep(0.75, 0.85, ax) * (1.0 - smoothstep(0.2, 0.55, abs(q.z))));
    col = mix(col, col * 0.4, (1.0 - smoothstep(0.55, 0.6, ax)) * uCamo);
  }
  diffuseColor.rgb = col; }`;

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _ax = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
export async function build(K) {
  const S_ = { n: false, nA: false };   // "rider just arrived" flags
  const st = K.stop('octopus'), group = new THREE.Group(); group.name = 'octopus-den';
  const { g, bones, si, sw } = buildGeo();
  const U = { uCamo: { value: 1 }, uFlush: { value: 0 }, uBreath: { value: 0 }, uRockA: { value: new THREE.Color(0x857c68).convertSRGBToLinear() }, uRockB: { value: new THREE.Color(0xa69a80).convertSRGBToLinear() } };
  const mat = creatureMaterial({ roughness: 0.55, metalness: 0, envMapIntensity: 0.8, side: THREE.DoubleSide }, K, { key: 'octopus', extra: sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + OCT_V_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + OCT_V);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + OCT_F_PARS).replace('#include <color_fragment>', '#include <color_fragment>\n' + OCT_F)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.32, 0.7, uCamo);');
  } });
  let k = 0; const rig = skinned(g, bones, () => { const r = [si[k * 2], sw[k * 2], si[k * 2 + 1], sw[k * 2 + 1]]; k++; return r; }, mat);
  rig.mesh.name = 'octopus'; const body = rig.byName.body;
  const O = new THREE.Group(); O.add(rig.mesh); group.add(O);
  // den mouth at the stop's action point, facing the rider
  const den = st.pos.clone(); den.y += 0.06;   // round 2: the den is on a rock ledge (top = anchor), close to the rider
  const toRider = Math.atan2(st.eye.x - den.x, st.eye.z - den.z);
  O.position.copy(den); O.rotation.y = toRider;
  // where it jets to: a short hop to one side and back
  const hop = den.clone().addScaledVector(st.right, 1.0).addScaledVector(st.fwd, -0.15);
  const armAx = []; for (let a = 0; a < 8; a++) { const th = (a + 0.5) / 8 * TAU; armAx.push(new THREE.Vector3(-Math.cos(th), 0, Math.sin(th))); }   // dir x up: positive angles lift the arm
  const ab = []; for (let a = 0; a < 8; a++) { ab.push([]); for (let b = 0; b < NB; b++) ab[a].push(rig.byName['a' + a + '_' + b]); }
  let t = 0; const P = new THREE.Vector3();
  const tg = new THREE.Object3D(); O.add(tg); tg.position.set(0, 0.06, -0.04);
  function arms(curl, spread, trail, wave, time) {
    for (let a = 0; a < 8; a++) { const ax = armAx[a], ph = a * 0.9;
      for (let b = 0; b < NB; b++) { const s = (b + 1) / NB;
        // curl: rolls each arm up toward its tip (hiding), spread: lies flat, trail: all swept back for the jet
        let ang = lerp(0.0, 0.42 * s, curl) + Math.sin(time * 1.3 + ph + b * 0.8) * wave * (0.12 + 0.2 * s);
        ang += trail * (b === 0 ? -0.6 : 0.05);
        _ax.copy(ax); _qa.setFromAxisAngle(_ax, ang);
        let yaw = Math.sin(time * 0.7 + ph * 1.7 + b * 0.5) * wave * 0.15 * s;
        if (b === 0) { const th = (a + 0.5) / 8 * TAU; let d = Math.PI - th; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; yaw += trail * d * 0.85 + (1 - spread) * 0.12 * Math.sign(d); }   // the jet: arms swing back behind the mantle
        _qb.setFromAxisAngle(_Y, yaw); ab[a][b].quaternion.multiplyQuaternions(_qb, _qa);
      } }
  }
  let camo = 1, flush = 0, jetK = 0;
  return {
    group,
    cullables: [{ obj: group, test: () => K.near(den, 70) }],
    actors: { octopus: O },
    targets: [{ id: 'octopus', label: 'Day octopus', obj: tg, radius: 0.3, range: 10 }],
    update(dt) {
      if (!group.visible) return;
      { const near = den.distanceTo(K.rider) < 4.5; if (near && !S_.n) t = 6; S_.n = near; }   // the show starts as the rider arrives
      t += dt; const c = t % 32;
      // phases (seconds): 0-11 hidden, 11-13 flush, 13-15 jet, 15-19 settle + camo, 19-30 creep back, 30-32 tuck in
      let wantC = 1, wantF = 0, curl = 0.85, spread = 0.2, trail = 0, wave = 0.25;
      if (c < 11) { wantC = 1; }
      else if (c < 13) { wantC = 0; wantF = 1; curl = 0.5; wave = 0.4; }
      else if (c < 15.2) { wantC = 0; wantF = 0.8; curl = 0.1; trail = 1; wave = 0.1; }
      else if (c < 19) { wantC = 1; wantF = 0; curl = 0.25; spread = 1; wave = 0.3; }
      else if (c < 30) { wantC = 0.7; curl = 0.35; spread = 0.8; wave = 0.6; }
      else { wantC = 1; curl = 0.85; }
      camo += (wantC - camo) * Math.min(1, dt * 0.9); flush += (wantF - flush) * Math.min(1, dt * 1.1);
      jetK += (trail - jetK) * Math.min(1, dt * 4);
      U.uCamo.value = camo; U.uFlush.value = flush; U.uBreath.value += dt * (c > 13 && c < 15.2 ? 9 : 2.2);
      // position along the hop
      let k = 0; if (c >= 13 && c < 15.2) k = ss(13, 15, c); else if (c >= 15.2 && c < 19) k = 1; else if (c >= 19 && c < 30) k = 1 - ss(19, 30, c);
      P.lerpVectors(den, hop, k); P.y += Math.sin(Math.min(1, Math.max(0, (c - 13) / 2.2)) * Math.PI) * 0.35 * (c < 15.2 ? 1 : 0);
      O.position.copy(P);
      // heading: the jet goes mantle-first (octopus jets backwards); otherwise face the rider
      const jetYaw = Math.atan2(den.x - hop.x, den.z - hop.z), crawlYaw = Math.atan2(den.x - hop.x, den.z - hop.z) + Math.PI;
      const wantYaw = c >= 12.5 && c < 15.2 ? jetYaw : c >= 19 && c < 30 ? crawlYaw : toRider;
      let dy = wantYaw - O.rotation.y; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU; O.rotation.y += dy * Math.min(1, dt * 1.5);
      body.rotation.x = -0.35 * jetK + (c < 11 ? -0.15 : 0);   // mantle tips back while jetting / lies low when hiding
      body.position.y = (c < 11 || c > 30 ? -0.015 : 0.01) * 1;
      arms(curl, spread, jetK, wave, t);
    }
  };
}

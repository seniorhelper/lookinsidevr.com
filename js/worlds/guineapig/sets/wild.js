// The wild grassland (an imagination trip: pet guinea pigs must never be let loose outdoors). Wild cavies (Cavia aperea)
// do not dig burrows: they move along runways and tunnels pressed into dense, tall grass. Here the rider follows those
// runways at cavy height: crumbly soil underfoot, grass towering and arching overhead, a sky that turns from
// golden afternoon to dusk, floating seeds and small insects, a hawk high above the lookout clearing.
import * as THREE from 'three';
import { groundH, EYE } from '../path.js';
import { soilTextures, ss, lerp, fbm2, tint, merge } from '../tex.js';
import { strandGeo } from './home.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const PI = Math.PI;
export const CLEAR = [{ x: -121, z: -7, r: 7.5 }, { x: -104, z: -35.5, r: 10 }];   // grazed patches: the family's lawn and the lookout

// one grass blade: tapered strip, 6 segments, 1 m tall, 1 m wide (scaled per instance); the bend is done in the shader
function bladeGeo() {
  const segs = 5, pos = [], nor = [], col = [], idx = [], uvs = [];
  for (let i = 0; i <= segs; i++) { const v = i / segs, w = 0.5 * (1 - v * v * 0.92) * (v > 0.96 ? 0.2 : 1);
    for (const sx of [-1, 0, 1]) { pos.push(sx * w, v, sx === 0 ? 0.012 : 0); nor.push(sx * 0.45, 0, 1); uvs.push(sx * 0.5 + 0.5, v); const base = ss(0, 0.25, v), e = sx === 0 ? 1.08 : 0.82; col.push(lerp(0.35, 1, base) * e, lerp(0.4, 1, base) * e, lerp(0.3, 1, base) * e); } }
  for (let i = 0; i < segs; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); return g;
}

export function skyMaterial(SKY) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SKY,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun, uTop, uHor, uLow, uGlowC; uniform float uGlow;
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = y > 0.0 ? mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.5)) : mix(uHor, uLow, clamp(-y * 5.0, 0.0, 1.0));
        float s = max(dot(d, uSun), 0.0); c += uGlowC * (pow(s, 5.0) * 0.45 + pow(s, 48.0) * 0.6) * uGlow + vec3(1.0, 0.95, 0.85) * smoothstep(0.9994, 0.9998, s) * 2.5;
        // a few soft cloud bands near the horizon
        float cb = smoothstep(0.02, 0.1, y) * (1.0 - smoothstep(0.12, 0.3, y)) * (0.5 + 0.5 * sin(d.x * 9.0 + d.z * 5.0 + sin(d.z * 13.0)));
        c = mix(c, uHor * 1.15 + uGlowC * 0.2 * s, cb * 0.35);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

export function buildWild(ctx, { R, envMap, pathD, pathInfo, uTime, mats, SKY }) {
  const group = new THREE.Group(); group.name = 'wild';
  const out = { group, finds: [], anchors: {}, chunks: [], updaters: [] };
  /* ---------- sky dome (follows the rider) ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMaterial(SKY)); sky.frustumCulled = false; sky.renderOrder = 1; group.add(sky); out.sky = sky;
  /* ---------- ground: soil, with packed runway soil along the routes (blended in the shader by a vertex attribute) ---------- */
  const soilA = soilTextures(R, false), soilB = soilTextures(R, true); out.soil = soilA;
  for (const t of [soilA.map, soilA.normal, soilB.map, soilB.normal]) t.repeat.set(1, 1);
  const GX = -95, GZ = -15, GW = 300, GD = 260, NX = 150, NZ = 130;
  const gg = new THREE.PlaneGeometry(GW, GD, NX, NZ); gg.rotateX(-PI / 2); gg.translate(GX, 0, GZ);
  const gp = gg.attributes.position, run = new Float32Array(gp.count), far = new Float32Array(gp.count);
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i), d = pathD(x, z); gp.setY(i, groundH(x, z) - 0.05 * (1 - ss(1, 3, d)));
    run[i] = 1 - ss(1.0, 2.6, d); let cl = 0; for (const c of CLEAR) cl = Math.max(cl, 1 - ss(c.r * 0.6, c.r, Math.hypot(x - c.x, z - c.z))); far[i] = Math.max(ss(6, 30, d) * (1 - cl), 0) ; }
  gg.computeVertexNormals(); gg.setAttribute('aRun', new THREE.BufferAttribute(run, 1)); gg.setAttribute('aFar', new THREE.BufferAttribute(far, 1));
  const gm = new THREE.MeshStandardMaterial({ map: soilA.map, normalMap: soilA.normal, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.95, envMap, envMapIntensity: 0.2 });
  gm.onBeforeCompile = sh => { sh.uniforms.tRunA = { value: soilB.map }; sh.uniforms.tRunN = { value: soilB.normal }; sh.uniforms.uHawk = mats.hawk; sh.uniforms.uHawkK = mats.hawkK;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRun; attribute float aFar; varying float vRun; varying float vFar; varying vec2 vWuv; varying vec3 vWP;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvRun = aRun; vFar = aFar; vWuv = (modelMatrix * vec4(position, 1.0)).xz / 9.0; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRunA; uniform sampler2D tRunN; varying float vRun; varying float vFar; varying vec2 vWuv; varying vec3 vWP; uniform vec4 uHawk; uniform float uHawkK;')
      .replace('#include <map_fragment>', `vec4 sA = texture2D(map, vWuv); vec4 sB = texture2D(tRunA, vWuv * 1.3);
        vec4 macro = texture2D(map, vWuv * 0.07);
        vec3 soilC = mix(sA.rgb, sB.rgb, vRun) * (0.75 + 0.5 * macro.r);
        vec3 dry = vec3(0.42, 0.36, 0.2) * (0.8 + 0.4 * sA.g);
        diffuseColor.rgb *= mix(soilC, dry, vFar * 0.85);
        { vec2 hq = vWP.xz - uHawk.xy; hq = vec2(hq.x * uHawk.z + hq.y * uHawk.w, -hq.x * uHawk.w + hq.y * uHawk.z);
          float wing = 1.0 - smoothstep(0.5, 1.2, length(vec2(hq.x / 15.0, (hq.y + abs(hq.x) * 0.12) / 3.6)));
          float body = 1.0 - smoothstep(0.5, 1.2, length(vec2(hq.x / 2.4, hq.y / 8.0)));
          diffuseColor.rgb *= 1.0 - uHawkK * max(wing, body); }`)
      .replace('#include <normal_fragment_maps>', `vec3 mapN = mix(texture2D(normalMap, vWuv).xyz, texture2D(tRunN, vWuv * 1.3).xyz, vRun) * 2.0 - 1.0; mapN.xy *= normalScale;
        normal = normalize(tbn * mapN);`);
  };
  gm.customProgramCacheKey = () => 'gp-ground';
  // the ground mesh uses world-space uv in the shader; make sure the map/normal code paths are compiled in
  const ground = new THREE.Mesh(gg, gm); group.add(ground);
  const hAt = (x, z) => groundH(x, z);

  /* ---------- grass: blades in chunks along the route (one draw each, culled by distance along the ride) ---------- */
  const blade = bladeGeo();
  const bladeMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, envMap, envMapIntensity: 0.4 });
  const sunU = mats.sunU;
  bladeMat.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.uniforms.uSunDir = sunU.dir; sh.uniforms.uSunI = sunU.i; sh.uniforms.uHawk = mats.hawk; sh.uniforms.uHawkK = mats.hawkK;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute float aBend; varying vec3 vWP; varying vec2 vBv;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(objectNormal + vec3(0.0, 0.0, 0.0));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float v = position.y; float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
          float sway = (sin(uTime * 0.9 + ph) * 0.6 + sin(uTime * 2.1 + ph * 1.7) * 0.25) * 0.035;
          transformed.z += (aBend + sway) * v * v; transformed.y -= abs(aBend) * v * v * v * 0.25; }`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vBv = vec2(uv.x, position.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunDir; uniform float uSunI; varying vec3 vWP; varying vec2 vBv; uniform vec4 uHawk; uniform float uHawkK;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float dry = smoothstep(0.62, 1.0, vBv.y) * (0.35 + 0.4 * fract(vWP.x * 3.7 + vWP.z * 1.9)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.53, 0.32), dry);
          float vein = 1.0 - 0.18 * smoothstep(0.12, 0.0, abs(vBv.x - 0.5)) ; diffuseColor.rgb *= vein * (0.92 + 0.08 * sin(vBv.x * 40.0)); }
        { vec2 hq = vWP.xz - uHawk.xy; hq = vec2(hq.x * uHawk.z + hq.y * uHawk.w, -hq.x * uHawk.w + hq.y * uHawk.z);
          float wing = 1.0 - smoothstep(0.5, 1.2, length(vec2(hq.x / 15.0, (hq.y + abs(hq.x) * 0.12) / 3.6)));
          float body = 1.0 - smoothstep(0.5, 1.2, length(vec2(hq.x / 2.4, hq.y / 8.0)));
          diffuseColor.rgb *= 1.0 - uHawkK * max(wing, body); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 vd = normalize(vWP - cameraPosition); float bl = pow(max(dot(vd, uSunDir), 0.0), 3.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.95, 0.55) * (0.03 + 0.9 * bl) * uSunI; }`);
  };
  bladeMat.customProgramCacheKey = () => 'gp-blade';
  const tints = [0x6f7e3a, 0x86884a, 0x9a9452, 0xb5a462, 0xc9b679, 0x7e8a44, 0xa89055, 0x5f7034].map(c => new THREE.Color(c));
  const NCH = pathInfo.chunks, buckets = Array.from({ length: NCH }, () => []);
  const keepClear = (x, y, z) => { const d = pathD(x, z), gy = hAt(x, z); return !(d < 1.75 && y < gy + 4.6) && !(d < 1.2); };
  const add = (x, z, h, w, yaw, bend, tint, ck) => { const ch = pathInfo.chunkOf(x, z); if (ch < 0 || (ck && !ck())) return; buckets[ch].push([x, hAt(x, z) - 0.15, z, h, w, yaw, bend, tint]); };
  const OUTX0 = -175, OUTX1 = -50, OUTZ0 = -95, OUTZ1 = 65;
  const clearK = (x, z) => { let k = 0; for (const c of CLEAR) k = Math.max(k, 1 - ss(c.r * 0.75, c.r + 2, Math.hypot(x - c.x, z - c.z))); return k; };
  const nearN = Math.round(27000 * Math.max(0.6, ctx.quality ?? 1));
  for (let i = 0; i < nearN; i++) {
    const x = OUTX0 + R() * (OUTX1 - OUTX0), z = OUTZ0 + R() * (OUTZ1 - OUTZ0), d = pathD(x, z);
    if (pathInfo.nearTube(x, z, 0.5)) continue; const tubeNear = pathInfo.nearTube(x, z, 4.5);
    const dens = (d < 1.8 && !pathInfo.nearTube(x, z, 6)) ? 0 : d < 6 ? 1 : d < 16 ? 0.6 : d < 30 ? 0.16 : 0.03; if (R() > dens) continue;
    const ck = clearK(x, z); if (ck > 0.5) continue;
    const tall = d < 5 ? 7 + R() * 7 : 8 + R() * 10, patch = fbm2(x * 0.05, z * 0.05, 2, 3);
    let yaw = R() * PI * 2, bend = (R() - 0.5) * 0.5;
    if (d < 6.5) { const [tx, tz] = pathInfo.toward(x, z); yaw = Math.atan2(tx, tz) + (R() - 0.5) * 0.5; bend = (0.6 + R() * 0.5) * ss(7, 3, d); }   // lean over the runway
    if (tubeNear) { const [tx, tz] = pathInfo.toward(x, z); yaw = Math.atan2(-tx, -tz); bend = 0.15 + R() * 0.3; }   // beside a tunnel: lean away from it
    const h = tall * (0.75 + patch * 0.5), w = 0.06 + R() * 0.06;
    // reject blades that would arch through the rider's head
    let ok = true; for (let k = 1; k <= 4; k++) { const v = k / 4, fz = bend * v * v * h, fy = v * h - Math.abs(bend) * v * v * v * 0.25 * h; const px = x + Math.sin(yaw) * fz, pz = z + Math.cos(yaw) * fz; if (!keepClear(px, hAt(x, z) + fy, pz)) { ok = false; break; } }
    if (!ok && !tubeNear) continue;
    add(x, z, h, w, yaw, bend, tints[(R() * tints.length) | 0]);
  }
  // the runway walls: blades rooted 1.6 to 5 m from the middle, arching over to make the grass tunnel
  for (let i = 0; i < 13000 * Math.max(0.6, ctx.quality ?? 1); i++) {
    const sm = pathInfo.randomOut(R), sd = R() < 0.5 ? -1 : 1, off = 1.9 + R() * 3.2, x = sm.x + sm.sx * sd * off + (R() - 0.5) * 2, z = sm.z + sm.sz * sd * off + (R() - 0.5) * 2, d = pathD(x, z);
    if (d < 1.85 || clearK(x, z) > 0.4 || pathInfo.nearTube(x, z, 2.2)) continue;
    const [tx, tz] = pathInfo.toward(x, z), yaw = Math.atan2(tx, tz) + (R() - 0.5) * 0.7, h = 8 + R() * 7, bend = 0.5 + R() * 0.6;
    let ok = true; for (let k = 1; k <= 5; k++) { const v = k / 5, fz = bend * v * v * h, fy = v * h - bend * v * v * v * 0.25 * h; if (!keepClear(x + Math.sin(yaw) * fz, hAt(x, z) + fy, z + Math.cos(yaw) * fz)) { ok = false; break; } }
    if (!ok) continue; add(x, z, h, 0.06 + R() * 0.06, yaw, bend, tints[(R() * tints.length) | 0]);
  }
  // short grazed grass on the two clearings
  for (const c of CLEAR) for (let i = 0; i < 2600; i++) { const a = R() * PI * 2, r = Math.sqrt(R()) * (c.r + 1.5), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (pathD(x, z) < 1.2) continue;
    add(x, z, 0.9 + R() * 1.4, 0.06 + R() * 0.04, R() * PI * 2, (R() - 0.5) * 0.6, tints[(R() * 5) | 0]); }
  // grass where the runway meets the clearings and short tufts on the runway edges
  for (let i = 0; i < 5000; i++) { const x = OUTX0 + R() * (OUTX1 - OUTX0), z = OUTZ0 + R() * (OUTZ1 - OUTZ0), d = pathD(x, z); if (d < 1.3 || d > 2.6 || pathInfo.nearTube(x, z, 1)) continue; add(x, z, 0.6 + R() * 1.6, 0.06, R() * 6.3, (R() - 0.5) * 0.8, tints[3 + ((R() * 4) | 0)]); }
  for (const tb of pathInfo.tubeTops) for (let i = 0; i < 1400; i++) { const k = (R() * tb.length) | 0, [cx, cy, cz, sx, sz] = tb[k], a = 0.25 + R() * (PI - 0.5), x = cx + sx * Math.cos(a) * 3.25, z = cz + sz * Math.cos(a) * 3.25, y = cy + Math.sin(a) * 3.25;
    const ch = pathInfo.chunkOf(x, z); if (ch < 0) continue; buckets[ch].push([x, y - 0.2, z, 3 + R() * 6, 0.06 + R() * 0.05, R() * PI * 2, (R() - 0.5) * 0.7, tints[(R() * tints.length) | 0]]); }
  let bladeTris = 0;
  buckets.forEach((list, k) => { if (!list.length) return; const g = blade.clone(); const ab = new Float32Array(list.length);
    const im = new THREE.InstancedMesh(g, bladeMat, list.length);
    list.forEach(([x, y, z, h, w, yaw, bend, tint], i) => { _q.setFromEuler(_e.set((R() - 0.5) * 0.12, yaw, (R() - 0.5) * 0.12, 'YXZ')); _m.compose(_v.set(x, y, z), _q, _s.set(w, h, h)); im.setMatrixAt(i, _m); im.setColorAt(i, tint); ab[i] = bend; });
    g.setAttribute('aBend', new THREE.InstancedBufferAttribute(ab, 1)); im.computeBoundingSphere(); group.add(im); out.chunks.push({ obj: im, k }); bladeTris += list.length * 20; });
  out.bladeTris = bladeTris; out.tubeBlades = pathInfo.tubeTops.map(t => t.length);
  /* ---------- runway floor detail: pebbles, clods and bits of dry grass, real 3D ---------- */
  {
    const peb = new THREE.IcosahedronGeometry(1, 1); const pp = peb.attributes.position; for (let i = 0; i < pp.count; i++) { const k = 0.8 + 0.4 * Math.sin(pp.getX(i) * 5 + pp.getY(i) * 3) * Math.cos(pp.getZ(i) * 4); pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k * 0.7, pp.getZ(i) * k); }
    { const pn = peb.attributes.normal; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i) / 0.49, z = pp.getZ(i), l = Math.hypot(x, y, z) || 1; pn.setXYZ(i, x / l, y / l, z / l); } }   // smooth, rounded pebbles
    const pm = new THREE.MeshStandardMaterial({ roughness: 0.9, envMap, envMapIntensity: 0.25 }), cols = [0xa89a88, 0x8e7a68, 0xbcae98, 0x7a6656, 0x9a8470].map(c => new THREE.Color(c));
    const n = 450, im = new THREE.InstancedMesh(peb, pm, n);
    for (let i = 0; i < n; i++) { const s = pathInfo.randomOut(R), side = (R() - 0.5) * 2 * (0.4 + R() * 2.4); const x = s.x + s.sx * side, z = s.z + s.sz * side, sz = 0.04 + R() * R() * 0.2;
      _q.setFromEuler(_e.set(R() * 6, R() * 6, R() * 6)); _m.compose(_v.set(x, hAt(x, z) + sz * 0.25 - 0.05, z), _q, _s.setScalar(sz)); im.setMatrixAt(i, _m); im.setColorAt(i, cols[(R() * cols.length) | 0]); }
    group.add(im);
    const dg = strandGeo(3, 0.1), dm = mats.hay, n2 = 1100, im2 = new THREE.InstancedMesh(dg, dm, n2), dry = [0xb8a070, 0x9a8458, 0xc8b688, 0x8a7448].map(c => new THREE.Color(c));
    for (let i = 0; i < n2; i++) { const s = pathInfo.randomOut(R), side = (R() - 0.5) * 2 * (0.3 + R() * 2.8); const x = s.x + s.sx * side, z = s.z + s.sz * side;
      _q.setFromEuler(_e.set(R() * 3, R() * 6.3, (R() - 0.5) * 0.15, 'YXZ')); _m.compose(_v.set(x, hAt(x, z) + 0.03, z), _q, _s.set(1.5 + R() * 3.5, 0.025, 0.04)); im2.setMatrixAt(i, _m); im2.setColorAt(i, dry[(R() * dry.length) | 0]); }
    group.add(im2);
  }
  /* ---------- floating seeds (fluffy) and small insects: one Points draw, drifting around the rider ---------- */
  {
    const n = 520, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * 60; pos[i * 3 + 1] = 0.5 + R() * 14; pos[i * 3 + 2] = (R() - 0.5) * 60; seed[i] = R() * 100; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uC: { value: new THREE.Vector3() }, uScale: { value: 600 }, uSun: sunU.dir, uAmt: { value: 1 } },
      vertexShader: `attribute float aSeed; uniform float uTime, uScale, uAmt; uniform vec3 uC, uSun; varying float vA; varying float vK;
        void main(){ vec3 p = position + vec3(sin(uTime * 0.13 + aSeed) * 3.0 + uTime * 0.35, sin(uTime * 0.21 + aSeed * 1.3) * 1.2, cos(uTime * 0.11 + aSeed * 0.7) * 3.0);
          p.xz = mod(p.xz - uC.xz + 30.0, 60.0) - 30.0 + uC.xz; p.y += uC.y - 2.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
          vK = step(0.82, fract(aSeed * 0.37));   // a few are insects: smaller, darker
          vec3 vd = normalize(p - cameraPosition); float bl = 0.35 + 1.4 * pow(max(dot(vd, uSun), 0.0), 4.0);
          vA = uAmt * bl * smoothstep(1.0, 3.0, d) * (1.0 - smoothstep(18.0, 30.0, d));
          gl_PointSize = clamp(uScale * mix(0.09, 0.035, vK) / d, 2.0, 12.0); }`,
      fragmentShader: `varying float vA; varying float vK; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)); vec3 c = mix(vec3(1.0, 0.96, 0.85), vec3(0.35, 0.3, 0.22), vK); gl_FragColor = vec4(c * a * vA * 0.55, 1.0); }` });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; group.add(pts); out.air = m;
  }
  /* ---------- the hawk: a dark soaring silhouette high over the lookout, and its soft shadow ---------- */
  {
    const body = new THREE.SphereGeometry(1, 10, 8); body.scale(1.6, 1.4, 6);
    const wing = new THREE.Shape(); wing.moveTo(0, 2.6); wing.quadraticCurveTo(9, 4.5, 17, 1.6); wing.lineTo(16.6, 0.6); wing.lineTo(15.4, 0.2); wing.lineTo(14.4, -0.4); wing.lineTo(13.2, -0.8); wing.quadraticCurveTo(6, -2.4, 0, -2.6); wing.lineTo(0, 2.6);
    const wl = new THREE.ShapeGeometry(wing); wl.rotateX(-PI / 2); const wr = wl.clone(); wr.scale(-1, 1, 1);
    const tail = new THREE.Shape(); tail.moveTo(-1, -5); tail.lineTo(1, -5); tail.lineTo(2.6, -10); tail.lineTo(-2.6, -10); tail.lineTo(-1, -5); const tg = new THREE.ShapeGeometry(tail); tg.rotateX(-PI / 2);
    const hg = merge([body, wl, wr, tg].map(g => g.index ? g.toNonIndexed() : g), ['position', 'normal']);
    const hawk = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0x2a2420, side: THREE.DoubleSide, fog: false })); hawk.scale.setScalar(1.0); group.add(hawk); hawk.visible = true;
    const sh = new THREE.Mesh(new THREE.ShapeGeometry([wing, tail].length ? wing : wing), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    // shadow = the same wing shape both sides plus the body, as one soft blob (blurred by scaling a few copies would cost more: keep one)
    const shG = merge([wl.clone(), wr.clone(), (() => { const b = new THREE.CircleGeometry(2.4, 16); b.scale(1, 3.2, 1); b.rotateX(-PI / 2); return b; })()].map(g => g.index ? g.toNonIndexed() : g), ['position', 'normal']);
    sh.geometry.dispose(); sh.geometry = shG; sh.renderOrder = 2; group.add(sh);
    out.hawk = hawk; out.hawkShadow = sh;
  }
  void tint; void EYE;
  out.hAt = hAt;
  return out;
}

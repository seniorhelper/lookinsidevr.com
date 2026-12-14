// Set 8: the quantum ideas lab. A double-slit experiment: an electron source, a wall with two slits and a screen where
// dots land one at a time and slowly build a striped interference pattern (about 10 dots a second, each a small soft dot).
// A wave table under the beam shows the waves spreading from the two slits (slow, low contrast). An uncertainty panel
// shows the trade-off: as "where it is" is squeezed narrow, "how it moves" spreads wide, and back (slow, 16 s).
// Then a tunneling display: a particle's wave (drawn as its chance curve) runs into a barrier; it fades inside the
// barrier, most of it bounces back and a small part gets through, then one detection dot shows where the particle
// was found this time (on the far side about one time in five).
import * as THREE from 'three';
import { glowSprite, sign, faceTo, fogU, FOGK, edgeFog } from '../lib.js';
import { labelTex } from '../tex.js';

export async function buildLab(K) {
  const { g, R, uTime, env } = K;
  // The double slit sits in a sunken bay under the route (Y = its beam height), straight ahead of the stop: the rider looks
  // down over the slit wall at the screen and the wave table, then glides over it (about 3.5 m clear). Slit half-gap D, fringe spacing FR.
  const Y = -20, Z = -1, SRC = -34, WALL = -16, SCR = 12, D = 1.5, FR = 1.5, YT = -12;
  /* floor: dark glossy, reflects the glows a little */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), edgeFog(new THREE.MeshStandardMaterial({ color: 0x0c1226, roughness: 0.38, metalness: 0.3, envMap: env, envMapIntensity: 0.6 }),
    { a0: -76, a1: -58, b0: 66, b1: 96, key: 'labfloor' }));   // fades into the haze at both ends (no pop at the swap)
  floor.position.set(0, Y - 3.6, 0); g.add(floor);
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a6478, roughness: 0.35, metalness: 0.85, envMap: env, envMapIntensity: 1.0 });
  /* source */
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 4, 24).rotateZ(Math.PI / 2), metal); gun.position.set(SRC - 2, Y, Z); g.add(gun);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 3.6, 12), metal); stand.position.set(SRC - 2, Y - 1.8, Z); g.add(stand);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), new THREE.MeshBasicMaterial({ color: 0x9fe8ff })); tip.position.set(SRC, Y, Z); g.add(tip);
  const tipGlow = glowSprite(K.glow, 0x7fd8ff, 4, 0.8); tipGlow.position.copy(tip.position); g.add(tipGlow);
  /* wall with two slits (three blocks), slit edges glow softly */
  const wallH = 8.1, wallW = 18, gap = 0.5;
  const blk = (z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, wallH, z1 - z0), metal); m.position.set(WALL, Y + 0.45, Z + (z0 + z1) / 2); g.add(m); };   // floor to Y + 4.5
  blk(-wallW / 2, -D - gap / 2); blk(-D + gap / 2, D - gap / 2); blk(D + gap / 2, wallW / 2);
  const slitGlow = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  [-D, D].forEach(z => { const s = new THREE.Mesh(new THREE.PlaneGeometry(gap * 1.6, wallH * 0.98), slitGlow); s.position.set(WALL - 0.32, Y + 0.45, Z + z); s.rotation.y = -Math.PI / 2; g.add(s); });
  /* screen */
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.1, 22), new THREE.MeshStandardMaterial({ color: 0x141c34, roughness: 0.6, metalness: 0.1, envMap: env, envMapIntensity: 0.4, emissive: 0x050a18 }));
  screen.position.set(SCR + 0.25, Y + 0.45, Z); g.add(screen);
  // dots: sampled from the two-slit pattern: cos^2 fringes under a soft envelope; revealed one by one, looping every 170 s
  const ND = 1700, dp = new Float32Array(ND * 3), da = new Float32Array(ND);
  for (let i = 0; i < ND; i++) { let z = 0; for (let t = 0; t < 1000; t++) { z = (R() * 2 - 1) * 10.5; const I = Math.cos(Math.PI * z / FR) ** 2 * Math.exp(-((z / 5.5) ** 2)); if (R() < I) break; }
    const y = (R() + R() + R() - 1.5) * 1.7; dp.set([SCR - 0.03, Y + 1 + y, Z + z], i * 3); da[i] = i / ND; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aT', new THREE.BufferAttribute(da, 1));
  const dotMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, uniforms: { ...fogU(), uTime, uPS: { value: 400 }, uColor: { value: new THREE.Color(0x9fffe8) } },
    vertexShader: `attribute float aT; uniform float uTime, uPS; varying float vA; varying float vNew; ${FOGK}
      void main(){ float cyc = 170.0, k = mod(uTime, cyc) / cyc, run = 0.9;   // 90% of the loop fills the screen, then it fades over 17 s
        float born = aT * run, age = (k - born) * cyc; float on = step(0.0, age);
        float fade = 1.0 - smoothstep(run, 1.0, k);
        vNew = on * exp(-max(age, 0.0) * 1.2);
        vA = on * smoothstep(0.0, 0.4, age) * fade;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = -mv.z;
        vA *= fogK(d);
        gl_PointSize = on > 0.0 ? clamp((0.16 + 0.22 * vNew) * uPS / d, 2.0, 14.0) : 0.0; }`,
    fragmentShader: `varying float vA; varying float vNew; void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-dot(q, q) * 16.0);
      gl_FragColor = vec4(mix(vec3(0.45, 1.0, 0.85), vec3(1.0), vNew) * a * vA * (0.8 + 0.6 * vNew), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const dots = new THREE.Points(dg, dotMat); dots.frustumCulled = false; g.add(dots); K.sparkles.push(dotMat);
  K.target(screen, 'wave', 3.5, 45, 'screen');
  /* wave table: circular waves from the source; past the wall, two sets from the slits that add up into stripes */
  const tw = new THREE.Mesh(new THREE.PlaneGeometry(SCR - SRC, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: { ...fogU(), uTime, uColor: { value: new THREE.Color(0x3fa8d8) } },
    vertexShader: `varying vec2 vP; varying float vD; void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform float fogDensity; varying vec2 vP; varying float vD;
      void main(){ float x = vP.x + ${((SCR + SRC) / 2).toFixed(1)}, z = -vP.y; float k = 6.283 / 1.4, w = 6.283 * 0.22;
        float h, amp;
        if (x < ${WALL.toFixed(1)}) { float r = length(vec2(x - ${SRC.toFixed(1)}, z)); h = cos(k * r - uTime * w); amp = 1.0 / (1.0 + r * 0.06); }
        else { float r1 = length(vec2(x - ${WALL.toFixed(1)}, z - ${D.toFixed(1)})), r2 = length(vec2(x - ${WALL.toFixed(1)}, z + ${D.toFixed(1)}));
          float ph = uTime * w - 18.0 * k; h = 0.5 * (cos(k * r1 - uTime * w + 0.6) + cos(k * r2 - uTime * w + 0.6)); amp = 1.25 / (1.0 + (r1 + r2) * 0.03); }
        float crest = smoothstep(0.35, 1.0, h) * amp; float fw = fwidth(k * x) + fwidth(k * z); crest *= 1.0 - smoothstep(0.8, 2.0, fw);
        float edge = smoothstep(0.0, 2.0, 9.0 - abs(z)) * smoothstep(0.0, 1.5, x - ${SRC.toFixed(1)}) * smoothstep(0.0, 0.8, ${SCR.toFixed(1)} - x);
        gl_FragColor = vec4(vec3(0.3, 0.75, 1.0) * crest * edge * 0.32 * exp(-fogDensity * fogDensity * vD * vD), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  tw.rotation.x = -Math.PI / 2; tw.position.set((SCR + SRC) / 2, Y - 2.4, Z); g.add(tw);
  /* tunneling display, on the right */
  const TB = new THREE.Vector3(38, YT - 0.4, 13);
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5, 9), new THREE.MeshPhysicalMaterial({ color: 0x6a4cff, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.45, depthWrite: false, emissive: 0x2a1470, clearcoat: 1, envMap: env, envMapIntensity: 1.2 }));
  barrier.position.copy(TB); g.add(barrier);
  // The chance curve is a closed-form picture (densities, no interference fringes drawn): incoming packet; reflected copy
  // (share RR); inside the barrier the curve dies away exponentially down to the transmitted share TT at the far face;
  // transmitted copy past the barrier. RR + TT = 1, and the decay inside is chosen so the curve joins up at both faces.
  const TT = 0.18, KAP = (-Math.log(TT / (2 - TT)) / 2.4).toFixed(4), RR = (1 - TT).toFixed(3), WP = 21, HP = 4.2;
  const tunMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
    uniforms: { ...fogU(), uTime, uColor: { value: new THREE.Color(0xffd080) } },
    vertexShader: `varying vec2 vP; varying float vD; void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, fogDensity; varying vec2 vP; varying float vD;
      float G(float x){ return exp(-x * x / 1.7); }
      float hs(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
      void main(){
        float T = 11.0, cyc = floor(uTime / T), k = fract(uTime / T), tt = k * T;
        float xb = -0.6, xe = 0.6, v = 1.9, xc = xb + v * (tt - 4.6);       // packet center (meets the barrier at 4.6 s)
        float x = vP.x, rho;
        if (x < xb) rho = G(x - xc) + ${RR} * G(x - (2.0 * xb - xc));
        else if (x < xe) rho = (1.0 + ${RR}) * G(xb - xc) * exp(-2.0 * ${KAP} * (x - xb));
        else rho = ${TT.toFixed(2)} * G(x - (xc + xe - xb));
        float vis = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.9, 1.0, k));
        float y = vP.y + ${(HP / 2).toFixed(2)} - 0.35, h = rho * 1.9;
        float fw = max(fwidth(y - h), 0.004);
        float line = exp(-pow((y - h) / (fw * 1.6 + 0.03), 2.0));
        float fill = step(0.0, y) * step(y, h) * 0.16;
        float base = exp(-pow(y / (fwidth(y) * 1.5 + 0.015), 2.0)) * 0.25;
        float edge = smoothstep(${(WP / 2).toFixed(1)}, ${(WP / 2 - 2).toFixed(1)}, abs(x));
        // detection: once the packet has split, one soft dot shows where the particle was found this time
        float through = step(0.8, hs(cyc + 3.7)), xd = through > 0.5 ? xc + xe - xb : 2.0 * xb - xc;
        xd += (hs(cyc + 9.1) - 0.5) * 1.6;
        float dk = smoothstep(0.68, 0.74, k), dd = length(vec2(x - xd, y - 0.25));
        float dot1 = exp(-dd * dd / 0.05) * dk;
        vec3 col = (vec3(1.0, 0.78, 0.42) * (line * 0.9 + fill) + vec3(0.6, 0.7, 1.0) * base) * vis * edge + vec3(1.0, 0.95, 0.8) * dot1 * vis * 1.1;
        gl_FragColor = vec4(col * exp(-fogDensity * fogDensity * vD * vD), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  tunMat.extensions = { derivatives: true };
  const tun = new THREE.Mesh(new THREE.PlaneGeometry(WP, HP), tunMat); tun.position.set(TB.x, TB.y - 0.3, TB.z); tun.renderOrder = 2; g.add(tun);
  /* uncertainty panel, on the left: two chance curves whose widths trade off (Heisenberg: the more precisely the position is
     pinned down, the more uncertain the momentum, and vice versa). Area under each curve stays the same, so a narrow curve
     is taller; the line brightness never changes. One slow 16 s breath. */
  const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 512; const lx = lc.getContext('2d');
  lx.fillStyle = 'rgba(8,12,28,0.85)'; lx.fillRect(0, 0, 1024, 512); lx.strokeStyle = '#ffd6a0'; lx.lineWidth = 6; lx.strokeRect(4, 4, 1016, 504);
  lx.beginPath(); lx.moveTo(20, 256); lx.lineTo(1004, 256); lx.lineWidth = 2; lx.strokeStyle = 'rgba(255,214,160,0.35)'; lx.stroke();
  lx.fillStyle = '#ffffff'; lx.textAlign = 'left'; lx.textBaseline = 'top'; lx.font = '600 44px system-ui, "Segoe UI", Roboto, Arial, sans-serif';
  lx.fillText('Where it is', 32, 22); lx.fillText('How it is moving', 32, 278);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4; lt.minFilter = THREE.LinearMipmapLinearFilter; lt.generateMipmaps = true;
  const unMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: { ...fogU(), uTime, uLab: { value: lt }, uColor: { value: new THREE.Color(0xffd6a0) } },
    vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, fogDensity; uniform sampler2D uLab; varying vec2 vUv; varying float vD;
      float curve(vec2 p, float sg, vec3 c, inout vec3 acc){ float h = 0.36 * (0.045 / sg) * exp(-p.x * p.x / (2.0 * sg * sg));
        float fw = max(fwidth(p.y - h), 0.002); float ln = exp(-pow((p.y - h) / (fw * 1.5 + 0.006), 2.0));
        acc += c * (ln + step(0.0, p.y) * step(p.y, h) * 0.18); return h; }
      void main(){
        vec4 L = texture2D(uLab, vUv);
        float s = 0.5 + 0.5 * sin(uTime * 6.2832 / 16.0);               // 0..1, slow
        float sx = 0.045 * pow(4.0, s), sp = 0.045 * 0.18 / sx;          // widths 0.045..0.18 and the reverse: product fixed
        vec3 acc = vec3(0.0);
        vec2 p1 = vec2(vUv.x - 0.6, vUv.y - 0.56), p2 = vec2(vUv.x - 0.6, vUv.y - 0.06);
        float in1 = step(0.5, vUv.y) * step(abs(vUv.x - 0.6), 0.37), in2 = step(vUv.y, 0.5) * step(abs(vUv.x - 0.6), 0.37);
        vec3 a1 = vec3(0.0), a2 = vec3(0.0); curve(p1, sx, vec3(1.0, 0.78, 0.45), a1); curve(p2, sp, vec3(0.5, 0.85, 1.0), a2);
        acc = a1 * in1 + a2 * in2;
        vec3 col = L.rgb * L.a + acc * 0.85;
        float a = max(L.a, min(1.0, max(acc.r, acc.b)));
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a *= exp(-fogDensity * fogDensity * vD * vD);
      }` });
  unMat.extensions = { derivatives: true };
  const un = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), unMat); un.position.set(26, YT + 1.6, -11); faceTo(un, 2, 4); un.renderOrder = 3; g.add(un);
  K.target(un, 'wave', 2.6, 40, 'uncertain');
  K.target(barrier, 'wave', 3, 35, 'tunnel');
  /* signs */
  const s1 = sign(labelTex(['Double slit: one electron at a time', 'watch the stripes build up, dot by dot'], 1024, 256, '#7fd8ff'), 5, 1.25);
  s1.position.set(SCR + 0.6, Y + 6, Z - 6); faceTo(s1, -30, 4); g.add(s1);   // on top of the screen, left of the route
  const s2 = sign(labelTex(['Tunneling', 'the wave fades in the barrier, but a little gets through'], 1024, 256, '#a58cff'), 4.4, 1.1);
  s2.position.set(TB.x, YT + 3.9, TB.z); faceTo(s2, TB.x - 20, TB.z - 8); g.add(s2);
  const s3 = sign(labelTex(['Uncertainty principle', 'exactly where AND exactly how fast? never both'], 1024, 256, '#ffd6a0'), 4.4, 1.1); K.place(s3, 10, 3.1, 0); g.add(s3);
  return { update() {} };
}

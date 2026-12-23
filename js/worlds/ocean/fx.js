// Small moving things in the water: drifting plankton and marine snow (one Points draw that wraps around the rider and
// drifts with the current, so you feel the water carrying you), and bubbles: the rider's own breath rising in bursts
// on every exhale. No per-frame allocation; the bubble pool is a fixed ring buffer.
import * as THREE from 'three';

// ---------------- plankton / marine snow ----------------
export function plankton(W, n = 1600, box = 28, size = 1) {
  const R = Math.random, pos = new Float32Array(n * 3), sd = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * box; pos[i * 3 + 1] = (R() - 0.5) * box * 0.65; pos[i * 3 + 2] = (R() - 0.5) * box; sd[i * 2] = R() * 100; sd[i * 2 + 1] = R(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSd', new THREE.BufferAttribute(sd, 2));
  const U = { uTime: W.uTime, uC: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uScale: { value: 600 }, uAmt: { value: 1 }, uSun: W.uSun, uSunCol: W.uSunCol, uN: { value: n }, uFogD: W.uFogD, uBox: { value: box }, uSize: { value: size } };
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec2 aSd; uniform vec3 uC, uDrift, uSun; uniform float uTime, uScale, uAmt, uN, uFogD, uBox, uSize; varying float vA; varying float vK;
      void main(){
        vec3 p = position + uDrift + vec3(sin(uTime * 0.11 + aSd.x) * 0.35, sin(uTime * 0.07 + aSd.x * 1.7) * 0.25 - uTime * 0.02 * aSd.y, cos(uTime * 0.09 + aSd.x * 0.6) * 0.35);
        p.xz = mod(p.xz - uC.xz + uBox * 0.5, uBox) - uBox * 0.5 + uC.xz;
        p.y = mod(p.y - uC.y + uBox * 0.325, uBox * 0.65) - uBox * 0.325 + uC.y;
        p.y = min(p.y, -0.3);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
        vec3 vd = normalize(p - cameraPosition); float fw = pow(max(dot(vd, uSun), 0.0), 4.0);   // forward scattering: brighter looking toward the light
        vA = uAmt * step(float(gl_VertexID), uN - 0.5) * smoothstep(0.4, 1.6, d) * exp(-uFogD * uFogD * d * d * 1.5) * (0.35 + 1.1 * fw) * (0.5 + 0.5 * aSd.y);
        vK = aSd.y;
        gl_PointSize = clamp(uScale * (0.006 + 0.01 * aSd.y * aSd.y) * uSize / d, 1.0, 6.0); }`,
    fragmentShader: `uniform vec3 uSunCol; varying float vA; varying float vK; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(q));
      gl_FragColor = vec4(mix(vec3(0.75, 0.92, 0.9), vec3(1.0, 0.98, 0.92), vK) * uSunCol * a * vA * 0.45, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.name = 'plankton'; pts.userData.U = U; pts.userData.max = n;
  return pts;
}

// ---------------- bubbles ----------------
// Each exhale releases a burst from the regulator (just below and to the side of the eyes). Bubbles wobble, grow as they
// rise (the pressure drops), rise faster when bigger, and vanish at the surface.
export function bubbles(W, sprite, N = 320) {
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aA', new THREE.BufferAttribute(alpha, 1));
  const U = { uTex: { value: sprite }, uScale: { value: 600 }, uFogD: W.uFogD, uSunCol: W.uSunCol };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float aSize, aA; uniform float uScale, uFogD; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
        vA = aA * smoothstep(0.25, 0.6, d) * exp(-uFogD * uFogD * d * d); gl_PointSize = clamp(uScale * aSize / d, 0.0, 48.0); }`,
    fragmentShader: `uniform sampler2D uTex; uniform vec3 uSunCol; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); if (t.a * vA < 0.01) discard;
      gl_FragColor = vec4(mix(vec3(0.7, 0.88, 0.92), vec3(1.0), t.a) * (0.6 + 0.5 * uSunCol.g), t.a * vA * 0.85);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.name = 'bubbles'; pts.renderOrder = 3;
  const B = []; for (let i = 0; i < N; i++) B.push({ x: 0, y: 0, z: 0, r: 0, vy: 0, ph: 0, life: 0, on: false });
  let head = 0, pend = 0, emitT = 0;
  return {
    obj: pts, U,
    // emit n bubbles over the next `dur` seconds from point (x, y, z)
    burst(n) { pend += n; },
    update(dt, t, ox, oy, oz) {
      // pending bubbles leave the regulator over about a second
      if (pend > 0) { emitT += dt; const k = Math.min(pend, Math.floor(emitT * 28)); if (k > 0) { emitT = 0; pend -= k;
        for (let i = 0; i < k; i++) { const b = B[head]; head = (head + 1) % N; b.on = true; const big = Math.random();
          b.x = ox + (Math.random() - 0.5) * 0.08; b.y = oy + (Math.random() - 0.5) * 0.05; b.z = oz + (Math.random() - 0.5) * 0.08;
          b.r = 0.004 + big * big * 0.016; b.vy = 0.25 + big * 0.5; b.ph = Math.random() * 6.28; b.life = 0; } } }
      for (let i = 0; i < N; i++) { const b = B[i], q = i * 3; if (!b.on) { alpha[i] = 0; continue; }
        b.life += dt; b.vy = Math.min(b.vy + dt * 0.6, 0.35 + b.r * 40);
        b.y += b.vy * dt; b.x += Math.sin(t * 7 + b.ph) * 0.05 * dt; b.z += Math.cos(t * 6 + b.ph * 1.3) * 0.05 * dt;
        const grow = 1 + Math.max(0, (b.y - oy)) * 0.015;
        if (b.y > -0.15 || b.life > 40) { b.on = false; alpha[i] = 0; continue; }
        pos[q] = b.x; pos[q + 1] = b.y; pos[q + 2] = b.z; size[i] = b.r * 2.2 * grow; alpha[i] = Math.min(1, b.life * 6);
      }
      g.attributes.position.needsUpdate = true; g.attributes.aSize.needsUpdate = true; g.attributes.aA.needsUpdate = true;
    }
  };
}

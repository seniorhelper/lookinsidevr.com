// Air effects for the ant world, all subtle and slow (flash safety: nothing here changes faster than a slow breath):
//  motes  - drifting dust specks in sunlight / lantern light (one Points draw per volume)
//  Puffs  - occasional small, soft dust puffs where ants dig or walk (one Points draw; GPU animated, sparse)
// The faint humid haze of the deepest rooms is done with the scene fog in world.js (no transparent layers at all).
import * as THREE from 'three';

export function motes({ n, pick, size, color, sunlit, uTime, SUN, renderer, R }) {
  const pos = new Float32Array(n * 3), seed = new Float32Array(n), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { pick(v); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; seed[i] = R() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime, uSize: { value: size * renderer.getPixelRatio() * 300 }, uColor: { value: new THREE.Color(color) }, uSun: { value: SUN }, uSunlit: { value: sunlit ? 1 : 0 } },
    vertexShader: `attribute float aSeed; uniform float uTime, uSize, uSunlit; uniform vec3 uSun; varying float vA;
      void main(){ vec3 p = position + vec3(sin(uTime * 0.11 + aSeed) * 0.9, sin(uTime * 0.07 + aSeed * 1.7) * 0.5, cos(uTime * 0.09 + aSeed * 0.7) * 0.9);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
        vec3 vd = normalize(p - cameraPosition); float bl = mix(1.0, 0.25 + 1.6 * pow(max(dot(vd, uSun), 0.0), 4.0), uSunlit);
        float sz = uSize / d;                                         // never smaller than 2.5 px: a speck fades out instead of flickering
        vA = bl * smoothstep(0.8, 2.5, d) * (1.0 - smoothstep(22.0, 40.0, d)) * (0.7 + 0.3 * sin(uTime * 0.4 + aSeed * 3.0)) * min(1.0, sz / 2.5);
        gl_PointSize = clamp(sz, 2.5, 8.0); }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)); gl_FragColor = vec4(uColor * a * vA * 0.8, 1.0); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}

// Dust puffs. Fixed emitters (diggers) loop on their own long period and are only "on" for a short part of it;
// walker puffs are one-shots placed by kick(). Each puff: a few soft discs that rise a little, spread, and fade in about 3 s.
export class Puffs {
  constructor({ uTime, renderer, max = 96 }) {
    this.n = 0; this.max = max; this.uTime = uTime; this.walk0 = 0; this.rr = 0;
    this.pos = new Float32Array(max * 3); this.a = new Float32Array(max * 4);   // a = (start time, period (0 = one shot), seed, strength)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aP', new THREE.BufferAttribute(this.a, 4));
    this.light = { value: new THREE.Color(0.8, 0.7, 0.55) };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { uTime, uScale: { value: renderer.getPixelRatio() * 520 }, uCol: this.light },
      vertexShader: `attribute vec4 aP; uniform float uTime, uScale; varying float vA;
        void main(){ float age = aP.y > 0.0 ? mod(uTime - aP.x, aP.y) : uTime - aP.x; float life = 3.2; float k = clamp(age / life, 0.0, 1.0);
          float s1 = fract(aP.z * 7.13), s2 = fract(aP.z * 3.71);
          vec3 p = position + vec3((s1 - 0.5) * 0.5, 0.05 + 0.28 * sqrt(k), (s2 - 0.5) * 0.5) * (0.4 + k);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z; gl_Position = projectionMatrix * mv;
          float on = step(0.0, age) * step(age, life) * step(0.001, aP.w);
          vA = on * aP.w * smoothstep(0.0, 0.18, k) * (1.0 - smoothstep(0.35, 1.0, k)) * smoothstep(1.0, 2.2, d) * (1.0 - smoothstep(16.0, 26.0, d));
          gl_PointSize = on > 0.0 ? clamp(uScale * (0.16 + 0.34 * k) / d, 2.0, 72.0) : 0.0; }`,
      fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ if (vA < 0.004) discard; vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.05, length(q)); gl_FragColor = vec4(uCol, a * a * vA); }` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 3; this.geo = g;
  }
  // a digger's spot: a little cloud about every `period` seconds
  emitter(x, y, z, period, R, strength = 0.2) { for (let k = 0; k < 4 && this.n < this.max; k++) { const i = this.n++; this.pos[i * 3] = x + (R() - 0.5) * 0.25; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z + (R() - 0.5) * 0.25; this.a[i * 4] = R() * period - 0.12 * k; this.a[i * 4 + 1] = period; this.a[i * 4 + 2] = R(); this.a[i * 4 + 3] = strength; } this.walk0 = this.n; }
  reserve(count) { this.walkN = Math.min(count, this.max - this.n); for (let k = 0; k < this.walkN; k++) { this.a[(this.n + k) * 4] = -99; this.a[(this.n + k) * 4 + 3] = 0; } this.n += this.walkN; this.geo.setDrawRange(0, this.n); }
  // a walking ant scuffs up a little dust here (reuses the oldest one-shot slot; no allocation)
  kick(x, y, z, strength) { if (!this.walkN) return; for (let k = 0; k < 3; k++) { const i = this.walk0 + this.rr; this.rr = (this.rr + 1) % this.walkN; this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.a[i * 4] = this.uTime.value + k * 0.1; this.a[i * 4 + 1] = 0; this.a[i * 4 + 2] = Math.random(); this.a[i * 4 + 3] = strength; }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aP.needsUpdate = true; }
}

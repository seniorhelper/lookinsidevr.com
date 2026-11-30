// The rider's body in "Behind me" view: an electron sled. A sleek gold-and-graphite sled on copper runners (like a tiny
// surface-mount part with skis), carrying Zip, a softly glowing electron, in a polished cowl. 3 draw calls, about 7k triangles.
// Seat space (world metres): forward is -Z, up is +Y, the board surface is about 1.08 m below the eye.
import { GB, addGeo, vmat, lin } from './lib.js';

export function buildAvatar(ctx) {
  const T = ctx.THREE, g = new T.Group(); g.name = 'electronSled';
  const time = ctx.ENV && ctx.ENV.uTime ? ctx.ENV.uTime : { value: 0 };
  const gb = new GB(), m4 = new T.Matrix4();
  const GOLD = lin('#e8b85a'), COPPER = lin('#c9773f'), GRAPH = lin('#22262d'), WHITE = lin('#e9edf2'), TEAL = lin('#2fb8c8');

  // hull: a lathe pod, long and low, graphite with a gold belly band
  const prof = []; const NP = 26;
  for (let i = 0; i <= NP; i++) { const t = i / NP, a = t * Math.PI; prof.push(new T.Vector2(Math.max(0.001, Math.sin(a) * (0.2 + 0.05 * Math.sin(a * 2 - 0.6))), -Math.cos(a) * 0.48)); }
  const hull = new T.LatheGeometry(prof, 40); hull.rotateX(-Math.PI / 2); hull.scale(1, 0.52, 1);
  addGeo(gb, hull, m4.makeTranslation(0, -0.86, 0.06), (v, n) => { const y = v.y + 0.86; return y < -0.035 ? GOLD : (Math.abs(y + 0.005) < 0.02 ? TEAL : GRAPH); }, (v) => { const y = v.y + 0.86; return y < -0.035 ? [1, 0.22] : (Math.abs(y + 0.005) < 0.02 ? [0, 0.3] : [0.3, 0.32]); });
  // cowl around the electron: a polished ring and a back fairing
  const ring = new T.TorusGeometry(0.15, 0.022, 12, 48); ring.rotateX(Math.PI / 2 - 0.25);
  addGeo(gb, ring, m4.makeTranslation(0, -0.72, -0.2), WHITE, [1, 0.12]);
  const fair = new T.SphereGeometry(0.16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); fair.scale(1, 0.55, 1.3);
  addGeo(gb, fair, m4.makeTranslation(0, -0.8, 0.14), GRAPH, [0.3, 0.28]);
  // runners: copper skis with gold tips, curled up at the front
  for (const sx of [-0.2, 0.2]) {
    const c = new T.CatmullRomCurve3([new T.Vector3(sx, -1.0, 0.5), new T.Vector3(sx, -1.04, 0.2), new T.Vector3(sx, -1.04, -0.3), new T.Vector3(sx, -1.0, -0.52), new T.Vector3(sx, -0.92, -0.6)]);
    addGeo(gb, new T.TubeGeometry(c, 40, 0.018, 8, false), null, v => v.z < -0.45 ? GOLD : COPPER, [1, 0.2]);
    for (const z of [-0.25, 0.25]) { const st = new T.CylinderGeometry(0.012, 0.012, 0.14, 8); st.rotateZ(sx > 0 ? -0.5 : 0.5); addGeo(gb, st, m4.makeTranslation(sx * 0.82, -0.98, z), COPPER, [1, 0.25]); }
  }
  // little tail fins with teal lights (static colour, no blinking)
  for (const sx of [-1, 1]) { const f = new T.BoxGeometry(0.012, 0.09, 0.12); f.rotateZ(sx * 0.4); addGeo(gb, f, m4.makeTranslation(sx * 0.12, -0.76, 0.42), TEAL, [0, 0.35]); }
  const body = new T.Mesh(gb.build(), vmat({ clearcoat: 0.7, ccr: 0.08, env: 1.3 })); g.add(body);

  // Zip, the electron: a soft glowing sphere with a fresnel halo (slow, gentle breathing well under 1 Hz)
  const orbM = new T.ShaderMaterial({ uniforms: { uTime: time, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uTime, uK; varying vec3 vN; varying vec3 vV;
void main(){ float f = abs(dot(normalize(vN), vV)); float core = pow(f, 3.0); float rim = pow(1.0 - f, 2.0);
  float b = 0.9 + 0.1 * sin(uTime * 1.6);
  vec3 c = (vec3(0.55, 1.0, 1.0) * core * 1.1 + vec3(0.15, 0.6, 1.0) * rim * 0.5) * b * uK;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const orb = new T.Mesh(new T.SphereGeometry(0.1, 32, 16), orbM); orb.position.set(0, -0.7, -0.2); orb.renderOrder = 3; g.add(orb);

  // soft light pool on the board under the sled (contact cue)
  const poolM = new T.ShaderMaterial({ uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK; varying vec2 vU; void main(){ float r = length(vU * vec2(1.0, 0.6)) * 2.0; float a = exp(-r * r * 4.0) * 0.16 * uK; gl_FragColor = vec4(vec3(0.3, 0.85, 1.0) * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const pool = new T.Mesh(new T.PlaneGeometry(1.0, 1.6), poolM); pool.rotation.x = -Math.PI / 2; pool.position.set(0, -1.065, -0.05); pool.renderOrder = 2; g.add(pool);

  let sp = 0;
  return {
    obj: g,
    update(dt, t, speed) {
      sp += ((speed || 0) - sp) * Math.min(1, dt * 2);
      orb.position.y = -0.7 + Math.sin(t * 1.2) * 0.012;     // gentle bob
      body.rotation.z = Math.sin(t * 0.7) * 0.012;           // tiny sway, never jerky
      const k = 0.85 + 0.15 * Math.min(1, sp / 1.5); orbM.uniforms.uK.value = k; poolM.uniforms.uK.value = k;
    }
  };
}

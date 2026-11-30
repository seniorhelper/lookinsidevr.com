// The rider's body in "Behind me" view: a water droplet sliding along under you, with a soft caustic glow
// where light focuses inside it and a few tiny drops trailing behind. 3 draw calls, about 5k triangles.
// Forward is -Z (the way the rider faces), up is +Y. The engine parents the group to the seat.

export function buildAvatar(ctx) {
  const THREE = ctx.THREE; const g = new THREE.Group(); g.name = 'droplet';
  const time = ctx.ENV && ctx.ENV.uTime ? ctx.ENV.uTime : { value: 0 };

  // --- the drop: round nose in front, tapering tail behind (a drop sliding along a wet wall)
  const pr = [], N = 40;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI; pr.push(new THREE.Vector2(Math.sin(a) * Math.pow(Math.sin(a / 2), 0.7) * 0.46, Math.cos(a) * 0.62)); }
  const bodyG = new THREE.LatheGeometry(pr, 32); bodyG.rotateX(Math.PI / 2); bodyG.scale(1, 0.86, 1);   // tail toward +Z, a little flattened by gravity
  const bodyM = new THREE.MeshPhysicalMaterial({ color: 0xd4ecff, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.33,
    transparent: true, opacity: 0.38, depthWrite: false, envMapIntensity: 2.2, emissive: 0x0b2c48, emissiveIntensity: 0.5 });
  bodyM.onBeforeCompile = sh => {
    // water is clear head-on and mirror-like at grazing angles (Fresnel): raise alpha and add sky tint at the rim
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ float fres = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
  diffuseColor.a = mix(diffuseColor.a, 0.92, fres); outgoingLight += vec3(0.55, 0.75, 1.0) * fres * 0.35; }
#include <opaque_fragment>`);
  };
  bodyM.customProgramCacheKey = () => 'treeDrop';
  const body = new THREE.Mesh(bodyG, bodyM); body.renderOrder = 6; g.add(body);

  // --- inside the drop: light focused into a soft caustic, drifting slowly (no flashing: < 0.3 Hz, small area)
  const coreG = new THREE.SphereGeometry(0.34, 24, 16); coreG.scale(1, 0.78, 1.25); coreG.translate(0, -0.04, 0.02);
  const coreM = new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ float facing = abs(dot(normalize(vN), vV));
  float t = uTime * 0.25;
  float net = sin(vP.x * 23.0 + sin(vP.z * 17.0 + t) * 1.6) * sin(vP.z * 21.0 + sin(vP.x * 19.0 - t * 0.8) * 1.6);
  float caus = smoothstep(0.55, 0.95, abs(net));
  float low = smoothstep(0.05, -0.25, vP.y);             // light gathers in the lower half, under the sun
  vec3 c = vec3(0.55, 0.85, 1.0) * (0.05 + 0.25 * caus * low) * facing + vec3(1.0, 0.95, 0.8) * 0.18 * pow(low, 3.0) * facing;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const core = new THREE.Mesh(coreG, coreM); core.renderOrder = 5; g.add(core);

  // --- a few tiny drops trailing behind, bobbing smoothly (one instanced draw)
  const NT = 7; const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, roughness: 0.05, clearcoat: 1,
    transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 2.2, emissive: 0x0b2c48, emissiveIntensity: 0.5 }), NT);
  trail.frustumCulled = false; trail.renderOrder = 6; g.add(trail);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const seeds = []; for (let i = 0; i < NT; i++) seeds.push([0.6 + i * 0.22, (i % 3 - 1) * 0.16, ((i * 37) % 7) / 7 * 6.28, 0.035 + 0.025 * ((i * 13) % 5) / 4]);
  const place = t => {
    for (let i = 0; i < NT; i++) { const [z, x, ph, r] = seeds[i];
      p.set(x + Math.sin(t * 0.9 + ph) * 0.05, -0.12 + Math.sin(t * 1.3 + ph * 2) * 0.04, z + Math.sin(t * 0.7 + ph) * 0.06); sc.setScalar(r);
      trail.setMatrixAt(i, m4.compose(p, q, sc)); }
    trail.instanceMatrix.needsUpdate = true;
  };
  place(0);

  g.position.set(0, -0.66, 0.05);
  let sp = 0;
  return {
    obj: g,
    update(dt, t, speed) {
      // surface-tension wobble (shape only, no brightness change) and a gentle stretch with speed
      sp += ((speed || 0) - sp) * Math.min(1, (dt || 0.016) * 2);
      const w = Math.sin(t * 2.1) * 0.022, st = Math.min(0.12, Math.abs(sp) * 0.015);
      body.scale.set(1 + w, 1 - w, 1 + st); core.scale.copy(body.scale);
      place(t);
    }
  };
}

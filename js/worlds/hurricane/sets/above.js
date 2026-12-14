// Set 6: high above the storm. The rider has climbed out over the top: far below lies the whole storm as a great
// spiral disc of cloud, bright white in the sun, with the dark round eye at its centre and long bands curling in.
// Thin cirrus fans out from the top of the storm (turning the other way, clockwise, as the air spreads out high up),
// a few cloud tops bulge up above the rest, and the far horizon bends away: a hint of Earth's curve.
import * as THREE from 'three';
import { bakeShade } from '../clouds.js';

const DC = [700, -420, 0];   // disc centre (local), the eye is right there

function disc(U, tex) {
  const g = new THREE.RingGeometry(1, 1700, 160, 56); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uN: { value: tex.noise }, uSunDir: U.uSunDir, uLit: U.uCLit, uShade: U.uCShade, uCurve: U.uCurve },
    vertexShader: `uniform float uCurve; varying vec2 vP; varying vec3 vW; varying vec2 vC;
#include <common>
#include <fog_pars_vertex>
void main(){ vP = position.xz; vC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz; vec4 w = modelMatrix * vec4(position, 1.0);
  vec2 dd = w.xz - cameraPosition.xz; w.y -= dot(dd, dd) * uCurve;                  // the same bend as the sea
  vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime; uniform sampler2D uN; uniform vec3 uSunDir, uLit, uShade; varying vec2 vP; varying vec3 vW; varying vec2 vC;
#include <common>
#include <fog_pars_fragment>
void main(){
  float r = length(vP), th = -atan(vP.y, vP.x);                                     // angle, counterclockwise seen from above
  // inflow bands: arms that curl inward counterclockwise; the whole pattern turns slowly counterclockwise
  float ph = th + 1.7 * log(r / 90.0) - uTime * 0.004;
  float n1 = texture2D(uN, vec2(ph / 6.2832 * 3.0, r / 520.0)).r;
  float n2 = texture2D(uN, vP / 240.0 + vec2(0.0, uTime * 0.0006)).b;
  float n3 = texture2D(uN, vP / 90.0).g;
  float arms = 0.5 + 0.5 * cos(ph * 3.0 + (n1 - 0.5) * 3.0);
  float cdo = 1.0 - smoothstep(330.0, 720.0, r + (n1 - 0.5) * 220.0);              // the solid central dense overcast
  float band = arms * (1.0 - smoothstep(900.0, 1500.0, r)) * smoothstep(200.0, 500.0, r);
  float d = max(cdo, band * 0.95) + (n2 - 0.5) * 0.35 + (n3 - 0.5) * 0.15;
  float a = smoothstep(0.32, 0.62, d);
  a *= smoothstep(48.0, 95.0, r + (n3 - 0.5) * 20.0);                               // the eye: a clear round hole
  // cirrus outflow: thin streaks fanning outward clockwise at the edge of the storm
  float cph = -th + 0.9 * log(r / 300.0) + uTime * 0.003;
  float ci = texture2D(uN, vec2(cph / 6.2832 * 5.0, r / 900.0)).a;
  float cir = ci * smoothstep(700.0, 1000.0, r) * (1.0 - smoothstep(1350.0, 1700.0, r)) * 0.55;
  a = max(a, cir);
  if (a < 0.004) discard;
  // shading: lumpy tops lit from the sun, the eye's inner walls falling into shade
  float bump = n2 * 0.6 + n3 * 0.4;
  float lit = 0.62 + 0.38 * bump;
  lit *= 0.55 + 0.45 * smoothstep(60.0, 190.0, r);
  // the eye is a deep crater in the cloud: its inner wall on the far side from the sun catches the light, the near
  // side falls into shadow, and the cloud tops around the rim rise a little toward the eye (the central dense overcast)
  vec2 rd = (vW.xz - vC) / max(length(vW.xz - vC), 1e-3);
  float inner = smoothstep(45.0, 75.0, r) * (1.0 - smoothstep(110.0, 230.0, r));
  float face = dot(rd, -normalize(uSunDir.xz + vec2(1e-4, 0.0)));
  lit *= 1.0 + inner * 0.45 * face;
  vec3 c = mix(uShade, uLit, clamp(lit * (0.75 + 0.25 * uSunDir.y), 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'storm-disc'; mesh.position.set(...DC); mesh.frustumCulled = false; mesh.renderOrder = -5;
  return mesh;
}

export async function buildAbove(K) {
  const { R, g } = K;
  g.add(disc(K.U, K.tex));
  // a few overshooting tops: lumps of cloud pushed up above the rest, around the eye
  const tops = [];
  for (let c = 0; c < 9; c++) { const a = R() * 6.283, d = 120 + R() * 220, cx = DC[0] + Math.cos(a) * d, cz = DC[2] + Math.sin(a) * d;
    for (let k = 0; k < 6; k++) tops.push({ x: cx + (R() - 0.5) * 50, y: DC[1] + 10 + R() * 30, z: cz + (R() - 0.5) * 50, s: 22 + R() * 18, rot: R() * 6.28, v: Math.floor(R() * 4), h: 1, pri: R() * 0.8, am: 1 }); }
  bakeShade(tops, K.sunL, { min: 0.5 });
  K.puffs(tops, { name: 'overshooting-tops', near: 30 });
  // faint cirrus veils near the rider's height, never closer than 40 m
  const ci = [];
  for (let i = 0; i < 60; i++) { const x = -250 + R() * 700, y = 100 + R() * 50, z = (R() - 0.5) * 500; if (K.dist(x, y, z) < 70) continue;
    ci.push({ x, y, z, s: 30 + R() * 30, rot: R() * 6.28, v: Math.floor(R() * 4), h: 1, sh: 1, pri: R() * 0.9, am: 0.14 + R() * 0.12 }); }
  K.puffs(ci, { name: 'cirrus', near: 40 });
  return {};
}

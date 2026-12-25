// Light of the hive ride, shared by wax, honey, wood and meadow extras.
// Outside: one low sun and the sky. Inside: soft daylight falling in through the entrance slot, a warm soft light around the rider
// (imagined: a real hive is dark), bounce from wax and wood, and a glow through the thin wax.
import * as THREE from 'three';
import { LIGHT, HIVE } from './anchors.js';
const V = (...a) => new THREE.Vector3(...a);
export function makeUniforms(uTime) {
  return { uTime, uEye: { value: V() }, uLod: { value: V() }, uFill: { value: V(1.0, 0.80, 0.56) }, uSun: { value: V(...LIGHT.sunDir).normalize() }, uSunC: { value: V(...LIGHT.sunColor).multiplyScalar(2.25) },
    uSkyC: { value: V(0.50, 0.62, 0.80) }, uGndC: { value: V(0.30, 0.27, 0.13) }, uFogO: { value: V(0.62, 0.60, 0.42) }, uFogOD: { value: 0.0052 }, uFogI: { value: V(0.105, 0.048, 0.012) }, uFogID: { value: 0.016 }, uGlow: { value: 1 } };
}
const f = x => Number(x).toFixed(3);
export const LIGHT_GLSL = /* glsl */`
uniform vec3 uEye, uFill, uSun, uSunC, uSkyC, uGndC, uFogO, uFogI; uniform float uTime, uFogOD, uFogID, uGlow;
float ss(float a, float b, float x){ return smoothstep(a, b, x); }
float isIn(vec3 P){ return ss(0.2, -2.6, P.z) * step(abs(P.x), ${f(HIVE.X - HIVE.WT + 0.3)}) * step(P.y, ${f(HIVE.CEIL + 0.4)}) * step(-0.3, P.y) * step(${f(HIVE.ZB + HIVE.WT - 0.4)}, P.z); }
float wrp(float d, float w){ return max((d + w) / (1.0 + w), 0.0); }
// sunlight that gets in through the slot (soft edges)
float slotSun(vec3 P){ vec2 k = uSun.xy / uSun.z; vec2 a = P.xy + k * (-P.z), b = P.xy + k * (${f(-HIVE.WT)} - P.z); float s = 0.35 + 0.05 * abs(P.z);
  float t = ss(${f(HIVE.SLOT_H)} + s * 0.2, ${f(HIVE.SLOT_H)} - s, a.y) * ss(${f(HIVE.SLOT_X)} + s, ${f(HIVE.SLOT_X)} - s, abs(a.x)) * ss(${f(HIVE.SLOT_X)} + s, ${f(HIVE.SLOT_X)} - s, abs(b.x)); return P.z > -0.1 ? 1.0 : t; }
vec3 entrance(vec3 P, vec3 N, float w, out vec3 E){ E = vec3(clamp(P.x, -18.0, 18.0), 2.8, -0.6) - P; float d2 = dot(E, E); E /= sqrt(d2 + 0.01); return vec3(1.0, 0.86, 0.64) * (2.2 / (1.0 + d2 / 120.0)) * wrp(dot(N, E), w); }
vec3 fillL(vec3 P, vec3 N, float w, out vec3 F){ F = uEye + vec3(0.0, 2.6, 0.0) - P; float d2 = dot(F, F); F /= sqrt(d2 + 0.01); return uFill * (1.12 / (1.0 + d2 / 50.0)) * wrp(dot(N, F), w); }
vec3 ambIn(vec3 P, vec3 N){ return mix(vec3(0.15, 0.076, 0.028), vec3(0.34, 0.215, 0.105), 0.5 + 0.5 * N.y) * (0.75 + 0.5 * ss(-30.0, -4.0, P.z)); }
// light that comes through the comb from the other side
float through(vec3 P){ return uGlow * (0.30 + 0.62 * ss(-34.0, -7.0, P.z) + 0.28 * ss(-52.0, -70.0, P.z)); }
vec3 envIn(vec3 R, vec3 P){ vec3 E = normalize(vec3(clamp(P.x, -18.0, 18.0), 2.8, -0.6) - P), F = normalize(uEye + vec3(0.0, 2.6, 0.0) - P); vec3 c = mix(vec3(0.06, 0.028, 0.010), vec3(0.42, 0.26, 0.12), ss(-0.6, 0.9, R.y));
  c += vec3(1.0, 0.86, 0.62) * (3.2 * ss(0.90, 0.985, dot(R, F)) + 0.5 * ss(0.4, 1.0, dot(R, F))); c += vec3(1.0, 0.90, 0.72) * 3.0 * ss(0.93, 0.99, dot(R, E)) / (1.0 + length(P.z) * 0.05); return c; }
vec3 fogMix(vec3 c, vec3 P, float ins){ float d = distance(P, cameraPosition); return mix(mix(c, uFogO, 1.0 - exp(-d * uFogOD)), mix(c, uFogI, 1.0 - exp(-d * uFogID)), ins); }
`;
export const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

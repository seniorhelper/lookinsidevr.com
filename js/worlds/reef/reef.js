// Builds the reef: seabed, scanned rocks, coral colonies, seagrass, the wall. Everything is static and merged per stretch of
// the route (one draw each for seabed, rock, wall rock and living cover), because the rider can only ever be on the route:
// every colony's detail level is chosen once, from its closest approach to the rider's eye path. There is ONE version of
// every stretch, always at full size: nothing grows, swaps or fades. A stretch is only switched on or off beyond uMelt.y, where the
// water has taken all of it (see world.js).
import * as THREE from 'three';
import { patchWater } from './water-glsl.js';
import { floorY, routeAt, eyeDist, noise, fbm, ss, wallX, sandK, ROUTE } from './path.js';

export const NCH = 40, NP = ROUTE.length;
const RIM = 0.96, NEAR_LIVE = 11000, NEAR_TURF = 10200, NEAR_ROCK = 5500, OUT_LIVE = 3600, OUT_ROCK = 1500, OUTER = 8, RS = 22;                                    // nothing solid comes closer than this to the eye path (metres)

/* ---------- mesh library ---------- */
export async function loadMeshes(url) {
  const [idx, bin] = await Promise.all([fetch(url + '.json').then(r => { if (!r.ok) throw new Error('no meshes'); return r.json(); }), fetch(url + '.bin').then(r => { if (!r.ok) throw new Error('no meshes'); return r.arrayBuffer(); })]);
  const M = {}; for (const k in idx) { const e = idx[k]; let last = null;
    const L = e.l.map(l => { if (l.i < 60 && last) return last; const o = { n: l.n, ni: l.i, p: new Int16Array(bin, l.p, l.n * 3), q: new Int8Array(bin, l.q, l.n * 4), x: l.n < 65536 ? new Uint16Array(bin, l.x, l.i) : new Uint32Array(bin, l.x, l.i) };
      if (l.u !== undefined) o.u = new Uint16Array(bin, l.u, l.n * 2); if (l.c !== undefined) o.c = new Uint8Array(bin, l.c, l.n * 4); return last = o; });
    const m = { h: e.h, t: e.t, L }; if (L[0].c) { const c = [0, 0, 0], l = L[Math.min(1, L.length - 1)]; for (let i = 0; i < l.n; i++) for (let q = 0; q < 3; q++) c[q] += (l.c[i * 4 + q] / 255) ** 2.2 / l.n; m.mean = c; } M[k] = m; }
  return M;
}

/* ---------- species: size range (m), how far it leans with the slope, detail scale, colours (linear mean albedo; null = as modelled) ---------- */
const TAN = [0.42, 0.29, 0.15], MUST = [0.39, 0.28, 0.08], LAV = [0.37, 0.29, 0.43], MOSS = [0.25, 0.25, 0.13], PINK = [0.44, 0.27, 0.26], CREAM = [0.60, 0.52, 0.37], BLUE = [0.12, 0.22, 0.60], BRN = [0.26, 0.17, 0.10], OLV = [0.30, 0.28, 0.12], ROSE = [0.44, 0.14, 0.16], TEAL = [0.22, 0.28, 0.21], ORG = [0.62, 0.24, 0.05], PURP = [0.26, 0.13, 0.27], RED = [0.40, 0.05, 0.05];
const natural = (c, soft) => { const l = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2, k = soft ? 0.92 : 0.74; return c.map((v, i) => Math.max(0.01, (l + (v - l) * k) * [1.16, 1.06, 0.96][i])); };      // living coral is mostly brown, olive and mauve; soft corals, fans and sponges keep more colour
export const SP = {
  acropora: { s: [0.45, 1.05], lean: 0.35, k: [0, 11, 40], pal: [TAN, PINK, MUST, [0.44, 0.24, 0.46], ROSE, CREAM] },
  staghorn: { s: [0.7, 1.6], lean: 0.25, k: [0, 10, 40], pal: [TAN, MUST, [0.50, 0.30, 0.10], ROSE, [0.42, 0.30, 0.44]] },
  table: { s: [0.7, 1.6], lean: 0.25, k: [3, 5, 63], pal: [[0.20, 0.135, 0.075], [0.17, 0.11, 0.065], [0.19, 0.13, 0.11], [0.16, 0.14, 0.07]], sink: 0.02 },
  whip: { s: [0.35, 0.95], lean: 0.5, k: [0, 16, 30], pal: [[0.55, 0.10, 0.09], [0.46, 0.16, 0.40], [0.60, 0.40, 0.06], ORG, [0.56, 0.20, 0.26]], soft: 0.6 },
  cauliflower: { s: [0.3, 0.65], lean: 0.6, k: [0, 13, 45], pal: [PINK, CREAM, ROSE, TAN, LAV] },
  'birds-nest': { s: [0.25, 0.55], lean: 0.5, k: [0, 13, 35], pal: [PINK, CREAM, LAV, MUST] },
  millepora: { s: [0.35, 0.9], lean: 0.4, k: [0, 12, 40], pal: [ROSE, [0.40, 0.22, 0.42], ORG, TAN, PINK] },
  'finger-montipora': { s: [0.4, 1.0], lean: 0.4, k: [0, 11, 40], pal: [TAN, [0.42, 0.24, 0.40], ORG, MUST, PINK] },
  'cats-paw': { s: [0.35, 0.8], lean: 0.5, k: [0, 13, 40], pal: [[0.40, 0.20, 0.44], PINK, ORG, ROSE, MUST] },
  grooved: { s: [0.5, 1.7], lean: 0.7, k: [1, 3.6, 63], pal: [OLV, TAN, MOSS, MUST, [0.33, 0.33, 0.25]], sink: 0.20, lobe: 0.20 },
  maze: { s: [0.4, 1.3], lean: 0.7, k: [1, 4.6, 63], pal: [MOSS, TAN, BRN, TEAL, OLV], sink: 0.20, lobe: 0.20 },
  honeycomb: { s: [0.35, 1.2], lean: 0.7, k: [2, 3.3, 63], pal: [TAN, OLV, MOSS, ROSE, BRN], sink: 0.20, lobe: 0.20 },
  star: { s: [0.35, 1.3], lean: 0.7, k: [2, 4.4, 63], pal: [TAN, MOSS, OLV, MUST, TEAL], sink: 0.20, lobe: 0.20 },
  scroll: { s: [0.6, 1.6], lean: 0.35, k: [0, 7, 45], pal: [MUST, OLV, TAN, BRN] },
  whorl: { s: [0.4, 1.2], lean: 0.4, k: [0, 8, 40], pal: [ROSE, TAN, OLV, PURP, BRN] },
  hedgehog: { s: [0.5, 1.4], lean: 0.5, k: [2, 6.5, 40], pal: [TEAL, TAN, BRN, LAV, MOSS] },
  'encrusting-montipora': { s: [0.3, 0.75], lean: 1, k: [2, 3.4, 63], pal: [BRN, [0.38, 0.17, 0.08], [0.30, 0.20, 0.26], OLV, TAN], sink: 0.55, lobe: 0.10 },
  mushroom: { s: [0.15, 0.32], lean: 0.8, k: [1, 6, 40], pal: [TAN, ORG, LAV, MOSS] },
  'coral-rubble': { s: [0.4, 1.1], lean: 0.95, k: [0, 9, 45], pal: [[0.40, 0.36, 0.29], [0.33, 0.27, 0.21], [0.36, 0.31, 0.31]], sink: 0.3 },
  'giant-barrel-sponge': { s: [0.4, 0.95], lean: 0.25, k: [3, 2.6, 60], pal: [[0.34, 0.13, 0.10], BRN, ROSE] },
  'blue-tube-sponge': { s: [0.35, 0.8], lean: 0.4, k: [3, 4, 50], pal: [BLUE, LAV, [0.20, 0.30, 0.55]] },
  'elephant-ear': { s: [0.25, 0.7], lean: 0.95, k: [3, 3.2, 55], pal: [ORG, [0.34, 0.11, 0.07], [0.50, 0.20, 0.06]], sink: 0.2 },
  'yellow-tube': { s: [0.16, 0.36], lean: 0.4, k: [3, 5, 50], pal: [[0.62, 0.46, 0.05], ORG] },
  'maxima-clam': { s: [0.18, 0.3], lean: 0.6, k: [3, 4, 25], pal: [null], keep: 1 },
  'fluted-clam': { s: [0.25, 0.42], lean: 0.6, k: [3, 3, 30], pal: [null], keep: 1 },
  'long-spined-urchin': { s: [0.3, 0.45], lean: 0.6, k: [3, 3, 20], pal: [[0.018, 0.016, 0.022]] },
  'red-sea-star': { s: [0.18, 0.3], lean: 0.98, k: [2, 16, 40], pal: [[0.45, 0.10, 0.04], [0.10, 0.16, 0.42]] },
  'red-sea-fan': { s: [0.7, 1.7], lean: 0.6, k: [0, 16, 30], pal: [[0.54, 0.08, 0.10], [0.50, 0.12, 0.26], [0.38, 0.14, 0.42], ORG, [0.60, 0.42, 0.08]], fan: 1, soft: 0.5 },
  sarcophyton: { s: [0.35, 0.9], lean: 0.4, k: [0, 14, 30], pal: [CREAM, TAN, OLV, [0.45, 0.38, 0.24]], soft: 0.32 },
  xenia: { s: [0.3, 0.7], lean: 0.8, k: [3, 4, 18], pal: [[0.55, 0.40, 0.38], CREAM, LAV], soft: 0.4 },
  'star-polyps': { s: [0.35, 0.9], lean: 0.95, k: [3, 4, 18], pal: [null, MOSS], soft: 0.25 },
  zoanthids: { s: [0.3, 0.8], lean: 0.95, k: [3, 4, 18], pal: [null, TEAL], soft: 0.2 },
  hammer: { s: [0.3, 0.7], lean: 0.6, k: [3, 4, 18], pal: [TEAL, OLV, CREAM], soft: 0.3 },
  torch: { s: [0.3, 0.7], lean: 0.6, k: [3, 4, 18], pal: [TAN, OLV, CREAM], soft: 0.35 },
  flowerpot: { s: [0.3, 0.7], lean: 0.6, k: [3, 4, 18], pal: [PINK, TAN, MOSS], soft: 0.3 },
  sun: { s: [0.2, 0.5], lean: 0.8, k: [3, 4, 18], pal: [ORG, [0.60, 0.40, 0.05]], soft: 0.15 },
  'bubble-tip-anemone': { s: [0.4, 0.6], lean: 0.6, k: [3, 4, 18], pal: [[0.40, 0.32, 0.18], [0.42, 0.22, 0.20], null], soft: 0.3 },
  'magnificent-anemone': { s: [0.5, 0.8], lean: 0.6, k: [3, 4, 18], pal: [[0.50, 0.42, 0.25], null], soft: 0.32 },
  'long-tentacle-anemone': { s: [0.4, 0.7], lean: 0.7, k: [3, 4, 18], pal: [[0.36, 0.34, 0.42], [0.40, 0.33, 0.22]], soft: 0.4 },
  'carpet-anemone': { s: [0.4, 0.7], lean: 0.9, k: [3, 4, 18], pal: [[0.26, 0.32, 0.18], [0.40, 0.33, 0.20]], soft: 0.12 },
  'sea-lettuce': { s: [0.12, 0.3], lean: 0.6, k: [3, 4, 18], pal: [[0.14, 0.24, 0.05]], soft: 0.4 },
  meadow: { s: [1, 1.3], lean: 0.5, k: [3, 3, 14], pal: [[0.15, 0.20, 0.055], [0.19, 0.21, 0.07], [0.13, 0.18, 0.06]], soft: 0.42, rich: 1, meadow: 1, sink: 0 },
  turf: { s: [0.5, 0.95], lean: 1, k: [3, 3, 14], pal: [[0.40, 0.31, 0.12], [0.42, 0.24, 0.15], [0.32, 0.34, 0.12], [0.46, 0.26, 0.24], [0.46, 0.37, 0.18], [0.30, 0.20, 0.11]], soft: 0.14, rich: 1, meadow: 1, sink: 0 },
  'turtle-grass': { s: [0.35, 0.62], lean: 0.2, k: [3, 4, 18], pal: [[0.13, 0.20, 0.05], [0.18, 0.22, 0.07], [0.11, 0.17, 0.06]], soft: 0.75, rich: 1 },
  'ribbon-kelp': { s: [0.2, 0.45], lean: 0.2, k: [3, 4, 18], pal: [[0.22, 0.17, 0.05]], soft: 0.8 }
};
for (const k in SP) SP[k].pal = SP[k].pal.map(c => c && natural(c, SP[k].soft || /sponge|tube|ear|star$/.test(k)));

/* ---------- materials ---------- */
export const GROUND = { x: -44, z: -52, w: 160, n: 2048 };                 // the ground shade map (made at load): sun shadows and contact shade of every colony and rock, 8 cm per texel
export function makeMaterials(W, tex) {
  const std = o => new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.95, ...o });
  // everything solid (seabed, scanned rocks, the wall): sand, bare coral rock (scan) and living crust (baked from real 3D growth, see tools/bake_crust.py).
  // aK = (sand, 1 on scanned rock and 0 on the seabed). Vertex colour = tint, alpha = light that reaches the place.
  const RIP = 'p.x*2.5 + p.z*15.0 + 2.2*sin(p.x*0.9 + p.z*0.35) + 1.3*sin(p.x*0.31 - p.z*0.7)';
  const solid = patchWater(std({ vertexColors: true }), W, { key: 'solid', gloss: 0.1, uniforms: { tS: { value: tex.sand }, tSN: { value: tex.sandN }, tR: { value: tex.rock }, tRN: { value: tex.rockN }, tC: { value: tex.crust }, tCN: { value: tex.crustN }, tG: { value: tex.ground } },
    vertexHead: 'attribute vec2 aK; varying vec2 vK; varying vec3 vNw;', vertex: 'vK = aK; vNw = normal;',
    fragmentHead: 'uniform sampler2D tS, tSN, tR, tRN, tC, tCN, tG; varying vec2 vK; varying vec3 vNw; vec3 gN;',
    color: `{ vec3 p = vWaterP, px = dFdx(p), py = dFdy(p), sn0 = normalize(vNw), gn = normalize(cross(px, py)); float vd = length(vViewPosition), calm = 1.0 - 0.8*smoothstep(4.0, 20.0, vd);      // two best projections of three; far away from the smooth shape only (per triangle shimmers there); fine bumps calm down with distance
      gn *= dot(gn, sn0) < 0.0 ? -1.0 : 1.0; vec3 an = abs(normalize(mix(gn, sn0, 0.2 + 0.8*smoothstep(10.0, 20.0, vd))));      // near, the true slope of the face picks the projection, or steep faces smear
      ivec3 ma = (an.x > an.y && an.x > an.z) ? ivec3(0, 1, 2) : (an.y > an.z) ? ivec3(1, 2, 0) : ivec3(2, 0, 1);
      ivec3 mi = (an.x < an.y && an.x < an.z) ? ivec3(0, 1, 2) : (an.y < an.z) ? ivec3(1, 2, 0) : ivec3(2, 0, 1); ivec3 me = ivec3(3) - mi - ma;
      vec2 w2 = clamp((vec2(an[ma.x], an[me.x]) - 0.5773)/(1.0 - 0.5773), 0.0, 1.0); w2 = w2*w2; w2 = (w2 + vec2(1e-3, 0.0))/(w2.x + w2.y + 1e-3); const float F = 0.4167;                                    // one tile = 2.4 m everywhere: the same grain on every rock
      vec2 u1 = vec2(p[ma.y], p[ma.z])*F, d1 = vec2(px[ma.y], px[ma.z])*F, e1 = vec2(py[ma.y], py[ma.z])*F, u2 = vec2(p[me.y], p[me.z])*F + 0.37, d2 = vec2(px[me.y], px[me.z])*F, e2 = vec2(py[me.y], py[me.z])*F;
      vec4 mc = texture2D(tRN, p.xz*0.041 + p.y*vec2(0.031, 0.023)); float macro = mc.b, mac2 = texture2D(tC, p.xz*0.019 + p.y*0.017).g;
      vec3 c1 = textureGrad(tC, u1, d1, e1).rgb, n1 = textureGrad(tCN, u1, d1, e1).rgb, pt = vec3(0.0); vec3 al = c1*2.35; float cv = n1.b; vec2 s1 = n1.xy - 0.5;
      // bare coral rock where the light is poor (steep and hanging faces) and in broad patches; the higher crust wins at the border
      float rkK = smoothstep(0.62, 0.80, macro*0.45 + 0.30*(1.0 - smoothstep(-0.2, 0.75, sn0.y)) + (0.62 - cv)*0.28 + (0.5 - mac2)*0.55 + 0.06*vK.y);
      { vec2 ur = u1.yx*vec2(1.31, -1.31) + 0.21, dr = d1.yx*vec2(1.31, -1.31), er = e1.yx*vec2(1.31, -1.31); vec3 r1 = textureGrad(tR, ur, dr, er).rgb, rn = textureGrad(tRN, ur, dr, er).rgb;
        al = mix(al, r1*r1*vec3(1.02, 0.90, 0.66)*1.35 + vec3(0.020, 0.017, 0.008), rkK); s1 = mix(s1, vec2(-rn.y + 0.5, rn.x - 0.5), rkK); cv = mix(cv, rn.b*0.8, rkK); }
      pt[ma.y] += s1.x*w2.x; pt[ma.z] += s1.y*w2.x;
      if (w2.y > 0.02) { vec3 c2 = textureGrad(tC, u2, d2, e2).rgb, n2 = textureGrad(tCN, u2, d2, e2).rgb; al = mix(al, c2*2.35, w2.y); cv = mix(cv, n2.b, w2.y); pt[me.y] += (n2.x - 0.5)*w2.y; pt[me.z] += (n2.y - 0.5)*w2.y; }
      if (vd < 7.0) { vec3 f1 = textureGrad(tCN, u1*4.3 + 0.13, d1*4.3, e1*4.3).rgb; float nk = 1.0 - smoothstep(3.0, 7.0, vd); al *= 1.0 + (f1.b*1.55 - 0.95)*0.55*nk; pt[ma.y] += (f1.x - 0.5)*0.35*nk; pt[ma.z] += (f1.y - 0.5)*0.35*nk; }      // grain for the last metres
      vec3 tint = vColor.rgb*2.9; al *= mix(vec3(1.0), tint, 0.40)*mix(0.80, 1.22, mac2*1.6);
      float w = smoothstep(0.30, 0.70, clamp((vK.x*1.5 - 0.25) + (0.55 - cv)*1.5*step(0.01, vK.x), 0.0, 1.0))*smoothstep(0.4, 0.65, sn0.y);          // sand fills the hollows first
      gN = pt*1.45; al *= mix(0.70, 1.15, cv);
      if (w > 0.004) { vec2 q0 = p.xz*0.42; vec3 sa = texture2D(tS, q0).rgb, sn = texture2D(tSN, q0).rgb; float rp = ${RIP}, ripA = smoothstep(0.75, 1.0, vK.x);          // small sand ripples made by the swell
        vec3 sc = sa*vec3(0.80, 0.80, 0.78)*mix(0.80, 1.06, macro)*(1.0 - 0.22*ripA*(0.5 - 0.5*sin(rp))); sc *= mix(1.0, 0.72, smoothstep(0.45, 0.75, mac2*1.5 + mc.r*0.3 - 0.1));
        vec3 sg = vec3(sn.x - 0.5, 0.0, sn.y - 0.5); sg.xz += vec2(0.05, 0.30)*cos(rp)*ripA*(1.0 - smoothstep(6.0, 16.0, vd)); al = mix(al, sc, w); gN = mix(gN, sg, w); }
      float gs = mix(texture2D(tG, (p.xz - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)}))/${GROUND.w.toFixed(1)}).r, 1.0, vK.y);
      diffuseColor.rgb = al*vColor.a*gs; diffuseColor.a = 1.0; gN *= calm; }`,
    onCompile: sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(normalize(vNw) + gN - 0.6*normalize(vNw)*dot(gN, normalize(vNw)), 0.0)).xyz);').replace('#include <color_fragment>', ''); } });
  // living cover: corals, sponges, anemones, grass. colour x occlusion in the vertex colour, alpha = metres of softness;
  // aD = (detail scale, detail strength, sway phase, light that passes through)
  const live = patchWater(std({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), W, { key: 'live', gloss: 0.3, uniforms: { tP: { value: tex.skins } },
    vertexHead: 'attribute vec4 aD; varying vec4 vD; varying vec3 vR, vNr;',
    vertex: 'vR = transformed; vD = aD; vNr = normal; if (color.a > 0.004) transformed += waterSurge(transformed*vec3(1.0, 0.35, 1.0), aD.z)*color.a;',
    fragmentHead: 'uniform highp sampler2DArray tP; varying vec4 vD; varying vec3 vR, vNr; vec3 lN;',
    color: `{ vec3 w = pow(abs(normalize(vNr)), vec3(3.0)); w /= w.x + w.y + w.z; float s = vD.x*20.0, L = floor(vD.y*255.0/64.0 + 0.01), kd = (vD.y*255.0 - L*64.0)/63.0, vd = length(vViewPosition); vec3 a = texture(tP, vec3(vR.zy*s, L)).rgb, b = texture(tP, vec3(vR.xz*s, L)).rgb, c = texture(tP, vec3(vR.xy*s, L)).rgb;
      vec3 t = a*w.x + b*w.y + c*w.z; float kk = min(1.0, kd*1.35), hi = t.b*1.6;                                      // hollows between the polyps are darker and browner, ridges paler
      vec3 g = texture(tP, vec3(vR.xz*0.9 + vR.y*0.7, 3.0)).rgb; float blot = clamp((g.b + g.r - 0.95)*1.6 + 0.5, 0.0, 1.0);                     // blotches: algae film, older and younger tissue
      vec3 base = vColor.rgb*mix(vec3(1.0), mix(vec3(0.42, 0.36, 0.30), vec3(1.30, 1.26, 1.20), clamp(hi*0.85 - 0.15, 0.0, 1.0)), kk); base *= mix(vec3(0.74, 0.78, 0.66), vec3(1.12, 1.08, 1.08), blot);
      diffuseColor.rgb = base; diffuseColor.a = 1.0;
      lN = vec3(0.0, a.y - 0.5, a.x - 0.5)*w.x + vec3(b.x - 0.5, 0.0, b.y - 0.5)*w.y + vec3(c.x - 0.5, c.y - 0.5, 0.0)*w.z; lN *= kk*2.4*(1.0 - 0.85*smoothstep(4.0, 16.0, vd)); }`,
    light: `{ vec3 vv = normalize(vWaterP - cameraPosition); float bk = max(dot(-wN, uSun), 0.0)*0.8 + 0.6*pow(max(dot(vv, uSun), 0.0), 3.0) + 0.12; col += vColor.rgb*vColor.rgb*vD.w*bk*2.6; }`,
    onCompile: sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix*vec4(lN, 0.0)).xyz);'); } });
  return { solid, live, ground: tex.ground };
}

const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// the colours of living crust on rock (turf, coralline algae, sponge film)
const CR = [[0.38, 0.33, 0.24], [0.34, 0.33, 0.22], [0.40, 0.31, 0.29], [0.36, 0.30, 0.33], [0.31, 0.33, 0.24], [0.42, 0.36, 0.27], [0.40, 0.31, 0.22], [0.36, 0.35, 0.31]];
const HEROES = { anemone: 0.9, cleaning: 1.7, parrotfish: 1.0, octopus: 1.0 };     // no scattered rocks or corals inside these radii

/* ---------- layout + build ---------- */
export async function buildReef({ M, W, tex, A, tick, prog }) {
  const group = new THREE.Group(), R = rng(4242), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  const gd = new Float32Array(GROUND.n * GROUND.n).fill(1), gdTex = new THREE.DataTexture(new Uint8Array(GROUND.n * GROUND.n), GROUND.n, GROUND.n, THREE.RedFormat); gdTex.generateMipmaps = true; gdTex.minFilter = THREE.LinearMipmapLinearFilter; gdTex.magFilter = THREE.LinearFilter; gdTex.anisotropy = 4;
  const mats = makeMaterials(W, { ...tex, ground: gdTex });
  const X0 = -44, Z0 = -52, CELL = 0.5, NX = 316, NZ = 320;            // height cache (x -44..114, z -52..108)
  const H = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = floorY(X0 + i * CELL, Z0 + j * CELL);
  const TOP = new Float32Array(NX * NZ).fill(-999);                      // top of rocks and corals over each cell
  const cellAt = (x, z) => { const i = Math.round((x - X0) / CELL), j = Math.round((z - Z0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
  const hAt = (x, z) => { const fx = Math.max(0, Math.min(NX - 1.001, (x - X0) / CELL)), fz = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / CELL)), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * NX + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + NX] * (1 - a) + H[k + NX + 1] * a) * b; };
  const nAt = (x, z, o) => o.set(hAt(x - 0.5, z) - hAt(x + 0.5, z), 1, hAt(x, z - 0.5) - hAt(x, z + 0.5)).normalize();
  const SH = new Float32Array(NX * NZ).fill(1);                          // how open to the light the ground is (rocks and corals darken it)
  const shade = (x, z, r, k) => { const i0 = Math.max(0, Math.ceil((x - r - X0) / CELL)), i1 = Math.min(NX - 1, Math.floor((x + r - X0) / CELL)), j0 = Math.max(0, Math.ceil((z - r - Z0) / CELL)), j1 = Math.min(NZ - 1, Math.floor((z + r - Z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X0 + i * CELL - x, Z0 + j * CELL - z) / r; if (d < 1) SH[j * NX + i] *= 1 - k * (1 - d * d); } };
  prog(0.36); await tick();

  if (M['red-sea-fan']) { const f = seaFan(), L = M['red-sea-fan'].L; M['red-sea-fan'].L = [L[0], L[1], f[0], f[1], f[2]]; M.whip = whip(f); }
  if (M.table) { const t = tableCoral(); M.table.L = t.L; M.table.h = t.h; M.table.mean = t.mean; }  M.pillar = pillar();
  const live = [], rocks = [], walls = [];
  // near the route: one group per stretch (detailed + light version). Further out: fixed 22 m squares, one light version
  const RX = Math.ceil(NX * CELL / RS), regOf = (x, z) => NCH + Math.max(0, Math.floor((x - X0) / RS)) + RX * Math.max(0, Math.floor((z - Z0) / RS)), outX = c => X0 + ((c - NCH) % RX) * RS, NG = NCH + RX * Math.ceil(NZ * CELL / RS);
  const chunkOf = (x, z) => Math.min(NCH - 1, Math.floor(routeAt(x, z).k / NP * NCH));
  const lodOf = (d, big) => { const k = d / (big ? 1.35 : 1); return k < 2.1 ? 0 : k < 4.6 ? 1 : k < 11 ? 2 : 3; };
  const Q = new THREE.Quaternion(), QY = new THREE.Quaternion(), T1 = V();
  const SPOTS = []; const hero = (x, z, w) => { for (const p of SPOTS) if (Math.hypot(p[0] - x, p[1] - z) < p[2] + w * 0.5) return true; for (const n in HEROES) if (Math.hypot(A[n].pos[0] - x, A[n].pos[2] - z) < HEROES[n] + w * 0.5) return true; return false; };
  // put one colony down. n = surface normal. Returns false if it would come too near the rider.
  function put(name, x, y, z, n, size, o = {}) {
    const sp = SP[name], m = M[name]; if (!m) return false; const syy = size * (o.sy ?? (0.85 + R() * 0.3)), h = m.h * syy, cy = y + h * 0.45, rad = Math.max(size * 0.5, h * 0.55) * (sp.lobe ? 1.18 : 1.04);
    if ((!o.hero && hero(x, z, size)) || (name === 'table' && n.y < 0.72)) return false;
    const d = eyeDist(x, cy, z) - rad; if (d < (o.rim ?? RIM)) return false;
    T1.copy(n).lerp(UP, 1 - (o.lean ?? sp.lean)).normalize(); Q.setFromUnitVectors(UP, T1); QY.setFromAxisAngle(UP, o.yaw ?? (sp.fan ? (x > 95 || z > 16 ? 0 : 1.57) + (R() - 0.5) * 0.9 : R() * 6.283)); Q.multiply(QY);
    const pal = o.pal !== undefined ? o.pal : sp.pal[(R() * sp.pal.length) | 0], sink = (sp.sink ?? 0.06) * h, into = sp.lobe ? h * 0.22 + size * 0.22 * (1 - Math.max(0, n.y)) : size * 0.05;
    live.push({ mini: o.mini, name, m, sp, l: o.lod ?? lodOf(Math.max(0, d), size > 1.2), q: Q.clone(), s: size, sy: syy, x: x - T1.x * sink - n.x * into, y: y - T1.y * sink - n.y * into, z: z - T1.z * sink - n.z * into, d: Math.max(0.6, d + rad * 0.6), min: o.lod, pal, br: 0.8 + R() * 0.4, ph: R(), c: d > OUTER && o.lod === undefined ? regOf(x, z) : chunkOf(x, z), ao: o.ao ?? 1, sk: sp.k });
    if (o.on) (o.on.kids ||= []).push(live[live.length - 1]);
    const k = cellAt(x, z); if (k >= 0) TOP[k] = Math.max(TOP[k], y + h);
    if (!o.noShade) shade(x, z, size * 0.6 + 0.25, 0.28);
    if (sp.lobe && !o.kid && !o.hero && size > 0.4) for (let i = 0, m2 = 1 + (R() * 3.4 | 0); i < m2; i++) { const a = R() * 6.283, e2 = size * (0.42 + R() * 0.2), s2 = size * (0.32 + R() * 0.4); let ax = Math.cos(a) * e2, az = Math.sin(a) * e2; const ay = -(n.x * ax + n.z * az) / Math.max(0.35, n.y); const l2 = e2 / Math.hypot(ax, ay, az); put(name, x + ax * l2, y + ay * l2, z + az * l2, n, s2, { ...o, kid: 1, pal, noShade: true }); }   // colonies grow in families
    return true;
  }
  const lp = V(); const rp = (rec, l, i, o) => { o.set(l.p[i * 3] * rec.s, l.p[i * 3 + 1] * rec.sy, l.p[i * 3 + 2] * rec.s).multiplyScalar(1.6 / 32767).applyQuaternion(rec.q); o.x += rec.x; o.y += rec.y; o.z += rec.z; return o; };
  // scanned rock; returns the record so corals can be planted on it
  function rock(name, x, y, z, w, o = {}) {
    const m = M[name]; if (!m) return null; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.yaw ?? R() * 6.283, o.rz || 0, 'YXZ'));
    const rec = { m, l: 0, q, s: w, sy: w * (o.sy || 1), x, y, z, crust: o.crust || CR[(R() * 8) | 0], br: 0.85 + R() * 0.3, c: chunkOf(x, z), free: o.free };
    if (o.topAt !== undefined) rec.y += o.topAt - topAt(rec, x, z);                                            // sit so that the top is at this height
    let d = 1e9; const l2 = m.L[Math.min(2, m.L.length - 1)]; for (let i = 0; i < l2.n; i++) { rp(rec, l2, i, lp); d = Math.min(d, eyeDist(lp.x, lp.y, lp.z)); }
    if (d < (o.rim ?? 1.0)) return null;
    rec.d = Math.max(0.8, d); if (d > OUTER) rec.c = regOf(x, z); for (let i = 0; i < l2.n; i++) { rp(rec, l2, i, lp); const k = cellAt(lp.x, lp.z); if (k >= 0) TOP[k] = Math.max(TOP[k], lp.y); }
    (m.t >= 4 ? walls : rocks).push(rec); if (!o.noShade) shade(x, z, w * 0.62, 0.34); return rec;
  }
  function topAt(rec, x, z) { const l = rec.m.L[1]; let y = -1e9, b = 1e9, yb = rec.y; for (let i = 0; i < l.n; i++) { rp(rec, l, i, lp); const d = Math.hypot(lp.x - x, lp.z - z); if (d < 0.22 && lp.y > y) y = lp.y; if (d < b) { b = d; yb = lp.y; } } return y > -1e8 ? y : yb; }
  // random surface points of a rock (world position + normal), biased to faces that see the light
  const SPp = V(), SPn = V();
  function onRock(rec, minY, cb, n) { const l = rec.m.L[Math.min(2, rec.m.L.length - 1)]; for (let k = 0, g = 0; k < n && g < n * 7; g++) { const i = (R() * l.n) | 0; SPn.set(l.q[i * 4] / rec.s, l.q[i * 4 + 1] / rec.sy, l.q[i * 4 + 2] / rec.s).applyQuaternion(rec.q).normalize(); if (SPn.y < minY || l.q[i * 4 + 3] < 45) continue;
    rp(rec, l, i, SPp); if (!rec.free && SPp.y < hAt(SPp.x, SPp.z) + 0.05) continue; k++; SPp.addScaledVector(SPn, -Math.min(0.035 * rec.s, 0.1)); cb(SPp, SPn); } }
  const pick = L => { let t = 0; for (const e of L) t += e[1]; let r = R() * t; for (const e of L) { r -= e[1]; if (r <= 0) return e[0]; } return L[0][0]; };
  const size = (n, k = 1) => { const s = SP[n].s, r = R(); return (s[0] + (s[1] - s[0]) * r * r) * k; };

  const HARD = [['acropora', 13], ['staghorn', 7], ['table', 8], ['cauliflower', 15], ['birds-nest', 9], ['millepora', 13], ['finger-montipora', 12], ['cats-paw', 12], ['grooved', 6], ['maze', 5], ['honeycomb', 6], ['star', 7], ['encrusting-montipora', 4], ['blue-tube-sponge', 4], ['yellow-tube', 4], ['giant-barrel-sponge', 1.5], ['flowerpot', 2], ['red-sea-fan', 9], ['whip', 9], ['maxima-clam', 1], ['fluted-clam', 1], ['long-spined-urchin', 1.4], ['red-sea-star', 0.8]];
  const COVER = [['encrusting-montipora', 4], ['honeycomb', 4], ['star', 4], ['maze', 4], ['grooved', 3], ['finger-montipora', 7], ['millepora', 8], ['cats-paw', 6], ['cauliflower', 6], ['acropora', 5], ['whip', 5]];
  const SMALL = [['cauliflower', 13], ['birds-nest', 8], ['cats-paw', 10], ['encrusting-montipora', 3], ['acropora', 9], ['millepora', 10], ['finger-montipora', 8], ['honeycomb', 4], ['star', 4], ['maze', 3], ['yellow-tube', 4], ['blue-tube-sponge', 3], ['red-sea-fan', 7], ['whip', 8], ['table', 2], ['maxima-clam', 1]];
  const WALL = [['encrusting-montipora', 4], ['red-sea-fan', 14], ['whip', 10], ['yellow-tube', 6], ['blue-tube-sponge', 5], ['giant-barrel-sponge', 2.5], ['sun', 6], ['maze', 3], ['finger-montipora', 4], ['cats-paw', 5], ['star', 4], ['honeycomb', 4], ['cauliflower', 6], ['millepora', 5]];
  const dress = (rec, n, list, k = 1, minY = 0.1, o = {}) => rec && onRock(rec, minY, (p, nn) => { const s = pick(list); put(s, p.x, p.y, p.z, nn, Math.min(size(s, k), rec.s * 0.6), { noShade: true, on: rec, ...o }); }, n);

  /* ---- 1. the hero pieces (staged for the animals) ---- */
  const e = n => V(...A[n].pos), fw = n => V(A[n].fwd[0], 0, A[n].fwd[2]).normalize(), rt = n => { const f = fw(n); return V(-f.z, 0, f.x); };
  const clearOf = (p, r) => (x, z, s) => Math.hypot(x - p.x, z - p.z) > r + s * 0.5;
  function around(name, n, r0, r1, list, k) { const p = e(name), ok = clearOf(p, r0); for (let i = 0; i < n; i++) { const a = R() * 6.283, d = r0 + (r1 - r0) * R(), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, s = pick(list), w = size(s, k); if (!ok(x, z, w)) continue; const c = cellAt(x, z), y = Math.max(hAt(x, z), c >= 0 && TOP[c] > -900 ? TOP[c] - 0.05 : -99); if (y > p.y + 0.15) continue; put(s, x, y, z, UP, w, { hero: 1, noShade: true, rim: 0.8 }); } }
  { const p = e('anemone'), r = rock('boulder_01', p.x, 0, p.z, 1.5, { yaw: 1.2, sy: 1.5, rim: 0.68, topAt: p.y - 0.14 }); if (r) {
    const an = (n, f, s, w, pal) => { const x = p.x + fw('anemone').x * f + rt('anemone').x * s, z = p.z + fw('anemone').z * f + rt('anemone').z * s, y = f || s ? topAt(r, x, z) : p.y - 0.15; put(n, x, y - 0.01, z, UP, w, { pal, lod: w > 0.45 ? 0 : 1, rim: 0.66, noShade: true, ao: 1.05, hero: 1 }); };
    an('magnificent-anemone', 0, 0, 0.56, [0.40, 0.31, 0.15]); an('bubble-tip-anemone', 0.42, 0.28, 0.40, [0.45, 0.25, 0.20]); an('long-tentacle-anemone', -0.05, 0.48, 0.44, [0.36, 0.28, 0.40]); an('magnificent-anemone', 0.38, -0.18, 0.30, [0.40, 0.28, 0.34]); an('long-tentacle-anemone', 0.55, 0.72, 0.42, [0.42, 0.35, 0.22]); an('bubble-tip-anemone', -0.42, 0.36, 0.34, [0.38, 0.33, 0.16]);
    around('anemone', 46, 0.75, 1.9, SMALL, 0.7); } }
  { const p = e('cleaning'), r = rock('coast_rocks_05', p.x + 0.3, 0, p.z + 0.4, 3.0, { yaw: 2.1, sy: 1.1, rim: 0.8, topAt: p.y - 1.75 }); put('grooved', p.x, p.y - 1.86, p.z, UP, 1.9, { rim: 0.8, lod: 0, pal: OLV, sy: 2.25, yaw: 0.4, lean: 0, hero: 1 }); void r; around('cleaning', 60, 1.0, 2.6, HARD, 0.75); }
  { const p = e('parrotfish'), r = rock('boulder_01', p.x, 0, p.z, 1.9, { yaw: 3.4, sy: 1.0, rim: 0.75, topAt: p.y - 0.42 }); void r; put('star', p.x, p.y - 0.50, p.z, UP, 1.05, { rim: 0.68, lod: 0, pal: [0.33, 0.26, 0.13], sy: 1.12, lean: 0, hero: 1 }); around('parrotfish', 50, 0.6, 2.2, HARD, 0.7); }
  { const p = e('octopus'), f = fw('octopus'), s = rt('octopus'); rock('moon_rock_07', p.x, 0, p.z, 1.25, { yaw: 0.6, sy: 1.3, rim: 0.72, topAt: p.y }); let q = p.clone().addScaledVector(s, 1.0).addScaledVector(f, 0.55); rock('stone_01', q.x, p.y - 1.25, q.z, 2.0, { yaw: Math.atan2(f.x, f.z) + 0.3, sy: 1.75, rim: 0.8 }); q = p.clone().addScaledVector(s, 1.1).addScaledVector(f, -1.0); rock('boulder_01', q.x, p.y - 0.75, q.z, 1.7, { rim: 0.8 }); around('octopus', 40, 0.62, 2.0, SMALL, 0.6); }
  // crest: a flowerpot coral with its polyps out (right) and a flat rock for the giant clam (left)
  const at = (n, f, s) => V(...A[n].eye).addScaledVector(fw(n), f).addScaledVector(rt(n), s), polyp = at('crest', 2.35, 1.6), clam = at('crest', 2.5, -1.35);
  { rock('boulder_01', polyp.x, 0, polyp.z, 1.5, { yaw: 0.8, rim: 0.8, topAt: A.crest.eye[1] - 1.12 }); polyp.y = A.crest.eye[1] - 1.17; put('flowerpot', polyp.x, polyp.y, polyp.z, UP, 0.85, { hero: 1, lod: 0, rim: 0.62, pal: PINK, sy: 0.9, lean: 0 }); polyp.y += 0.25; SPOTS.push([polyp.x, polyp.z, 0.6], [clam.x, clam.z, 0.5]);
    clam.y = hAt(clam.x, clam.z) - 0.03; }
  prog(0.42); await tick();

  /* ---- 2. reef rocks: shoulders of the channel, bommies further out ---- */
  const BIG = ['boulder_01', 'stone_01', 'coast_rocks_05', 'moon_rock_07', 'boulder_01', 'coast_rocks_05'], n0 = V();
  const along = (k, off) => { const i0 = Math.floor(k) % NP, a = ROUTE[i0], b = ROUTE[(i0 + 1) % NP], t = k - Math.floor(k), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1; return [a[0] + dx * t - dz / L * off + (R() - 0.5) * 1.6, a[2] + dz * t + dx / L * off + (R() - 0.5) * 1.6]; };
  for (let i = 0; i < 440; i++) { const far = R() < 0.36, [x, z] = along(0.7 + R() * 12.6, (far ? 7 + R() * 22 : 2.4 + R() * 4.2) * (R() < 0.55 ? -1 : 1)); if (x > wallX(z) - 0.5 || sandK(x, z) > 0.5) continue; const w = far ? 2.4 + R() * 4.2 : 1.1 + R() * R() * 2.8; if (hero(x, z, w + 0.6)) continue;
    const y = hAt(x, z); if (y + w > -1.2) continue; nAt(x, z, n0); const r = rock(BIG[(R() * BIG.length) | 0], x, y - w * (0.14 + 0.12 * R() + 0.35 * (1 - n0.y)), z, w, { sy: 0.75 + R() * 0.6, rx: n0.z * 0.6, rz: -n0.x * 0.6 }); if (!r) continue;
    dress(r, Math.round((far ? 3.2 : 9) * w), far ? HARD : R() < 0.5 ? SMALL : HARD, far ? 1.25 : 0.85, 0.12); }
  prog(0.48); await tick();

  /* ---- 3. coral carpet on the seabed between the rocks ---- */
  for (let i = 0; i < 9500; i++) { const near = i < 6800, [x, z] = along((near ? 0.55 : 0.2) + R() * 13, (near ? 1.3 + R() * 5.5 : 6 + R() * 26) * (R() < 0.5 ? -1 : 1)); if (x > wallX(z) + 0.4) continue; const r = routeAt(x, z), sk = sandK(x, z), cov = ss(0.30, 0.55, fbm(x * 0.21 + 4, z * 0.21)); if (sk > 0.35 || r.d < 1.0 || R() > (0.45 + 0.6 * cov) * ss(0.8, 2.2, r.d)) continue;
    const y = hAt(x, z); nAt(x, z, n0); if (n0.y < 0.25) continue; const s = r.d < 1.9 ? pick([['encrusting-montipora', 2], ['cauliflower', 3], ['cats-paw', 2], ['maze', 1]]) : R() < 0.05 ? 'coral-rubble' : R() < 0.42 ? pick(COVER) : pick(HARD); if (!M[s] || y + SP[s].s[1] * M[s].h > -0.7) continue; put(s, x, y, z, n0, size(s, near ? 0.95 : 1.35)); }
  // the way home (route points 25 to 29) passes over low patch reefs
  for (let i = 0; i < 120; i++) { const [x, z] = along(24.2 + R() * 4.9, (2.6 + R() * R() * 16) * (R() < 0.5 ? -1 : 1)), w = 1.5 + R() * 3.4, y = hAt(x, z); if (y + w > -1.4) continue; const r = rock(BIG[(R() * BIG.length) | 0], x, y - w * 0.15, z, w, { sy: 0.7 + R() * 0.6 }); if (r) dress(r, Math.round(6 * w), HARD, 1.05, 0.1); }
  for (let i = 0; i < 900; i++) { const [x, z] = along(24.4 + R() * 4.7, (1 + R() * 20) * (R() < 0.5 ? -1 : 1)), cov = ss(0.42, 0.58, fbm(x * 0.17 + 9, z * 0.17)); if (R() > cov) continue; const y = hAt(x, z); if (y > -2.6) continue; nAt(x, z, n0); const s = R() < 0.05 ? 'coral-rubble' : pick(HARD); put(s, x, y, z, n0, size(s, 1.3)); }
  prog(0.54); await tick();

  const MINI = [['cauliflower', 6], ['birds-nest', 4], ['millepora', 5], ['cats-paw', 5], ['finger-montipora', 4], ['yellow-tube', 1.5], ['encrusting-montipora', 6], ['maze', 3], ['star', 4], ['honeycomb', 3], ['coral-rubble', 5]];
  for (let i = 0; i < 9000; i++) { const [x, z] = along(0.4 + R() * 12.8, (1.5 + R() * 5.2) * (R() < 0.58 ? -1 : 1)); if (x > wallX(z) || sandK(x, z) > 0.3) continue; const r = routeAt(x, z); if (r.d < 1.9) continue; const y = hAt(x, z); nAt(x, z, n0); if (y > -1.7) continue; put(pick(MINI), x, y, z, n0, 0.18 + R() * R() * 0.40, { noShade: true, mini: 1, kid: 1, lean: 0.7 }); }
  for (const r of rocks.slice()) if (r.d < 6) onRock(r, -0.15, (p, nn) => put(pick(MINI), p.x, p.y, p.z, nn, 0.16 + R() * R() * 0.36, { noShade: true, mini: 1, kid: 1, lean: 0.8, on: r }), Math.round(16 * r.s));

  /* ---- 4. the wall: scanned cliff faces hung down the drop-off, corals and fans on them ---- */
  const faceX = (z, y) => { let x = wallX(z) - 1.4; while (hAt(x, z) > y && x < 112) x += 0.2; return x; };
  const onCliff = (z, y, k) => hAt(wallX(z) - 1.4, z) > y + k;                 // is there still a cliff here at this height? (nothing hangs in open water)
  for (let i = 0; i < 215; i++) { const z = i < 110 ? 12 + R() * 36 : i < 150 ? 47 + R() * 24 : -14 + R() * 70, dn = R(), y = -11.5 - dn * dn * (i < 110 ? 24 : 36), w0 = 3.2 + R() * 4.6, nm = R() < 0.5 ? 'boulder_01' : R() < 0.6 ? 'moon_rock_07' : 'stone_01'; if (!M[nm]) continue; const w = w0 * 0.8, x = faceX(z, y); if (!onCliff(z, y, -w * 0.1)) continue;
    const r = rock(nm, x - w0 * 0.10, y - w * M[nm].h * 0.5, z, w, { yaw: R() * 6.28, rz: (R() - 0.5) * 0.25, sy: 1 + R() * 0.7, rim: 1.25, noShade: true, free: true }); if (!r) continue; const de = eyeDist(x, y, z); if (de < 26) dress(r, Math.round((de < 11 ? 20 : 11) * Math.sqrt(w0)), WALL, de < 11 ? 0.9 : 1.3, -0.25); }
  for (const [z, y, s, pal] of [[23.6, -17.4, 1.7, RED], [26.2, -16.2, 1.3, ROSE], [20.2, -18.6, 1.2, PURP], [28.8, -18.8, 1.6, ORG]]) put('red-sea-fan', faceX(z, y) + 0.5, y, z, V(0.9, 0.45, 0).normalize(), s, { pal, lod: 1, yaw: 0.2, lean: 0.55, noShade: true });
  for (let i = 0; i < 1800; i++) { const z = 9 + R() * 56, y = -11.8 - R() * R() * 20, s = pick(WALL), nw = V(0.92, 0.38, (R() - 0.5) * 0.5).normalize(); if (onCliff(z, y, 0.2)) put(s, faceX(z, y) + 0.12, y, z, nw, size(s, 0.95), { noShade: true, mini: i % 3 === 0 && !SP[s].fan ? 1 : undefined, lean: s === 'red-sea-fan' ? 0.6 : 0.75 }); }
  // coral pinnacles standing in the open water, half lost in the haze
  for (const [px, pz, top, w] of [[130, 61, -11, 17], [147, 47, -20, 16]]) { const r = rock('pillar', px, top - w * 1.5, pz, w, { sy: 1, rim: 6, noShade: true, free: true }); if (r) dress(r, 130, WALL, 1.7, -0.3); }
  const redFan = V(faceX(23.6, -17.4) + 0.9, -16.9, 23.6);
  prog(0.6); await tick();

  /* ---- 5. sand flat: seagrass meadow, a few bommies ---- */
  const sp = e('sand'), MD = new Uint8Array(NX * NZ), sv = at('sand', 4.6, 1.7), SEEP = [sv.x, sv.z];
  M.meadow = meadow(); for (let i = 0; i < 9000; i++) { const [x, z] = along(17.6 + R() * 7.4, (R() < 0.7 ? 0.2 + R() * 8 : 8 + R() * 16) * (R() < 0.5 ? -1 : 1)); if (sandK(x, z) < 0.75) continue; const g = ss(0.40, 0.46, fbm(x * 0.085 + 2, z * 0.085 + 5)) * ss(2.3, 3.6, Math.hypot(x - sp.x, z - sp.z)) * ss(0.6, 1.0, Math.hypot(x - SEEP[0], z - SEEP[1])); if (R() > g) continue; const k = cellAt(x, z); if (MD[k]) continue; if (put('meadow', x, hAt(x, z), z, UP, 0.95 + R() * 0.35, { noShade: true, sy: 0.8 + R() * 0.45 })) { MD[k] = 1; shade(x, z, 0.9, 0.22); } }
  for (let i = 0; i < 26; i++) { const [x, z] = along(18 + R() * 8, (3.5 + R() * 13) * (R() < 0.5 ? -1 : 1)); if (Math.hypot(x - sp.x, z - sp.z) < 6) continue; const w = 1.4 + R() * 2.4, r = rock(BIG[(R() * 6) | 0], x, hAt(x, z) - w * 0.12, z, w); if (r) dress(r, Math.round(9 * w), HARD, 1, 0.1); }
  prog(0.64); await tick();

  /* ---- merge ---- */
  const chunks = []; for (let c = 0; c < NG; c++) { const g = new THREE.Group(); g.name = 'reef' + c; chunks.push({ obj: g, tris: {}, outer: c >= NCH }); group.add(g); }
  const fin = (c, at, I, mat, kind) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, new THREE.BufferAttribute(at[k][0], at[k][1], at[k][2])); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = kind === 'live' ? 0 : 0.5; m.userData.kind = kind; chunks[c].obj.add(m); chunks[c].tris[kind + (chunks[c].outer ? 'Out' : '')] = I.length / 3; };
  const v = V(), nn = V(), K = 1.6 / 32767, ALG = [0.17, 0.135, 0.075];      // the foot of a colony is old skeleton under brown turf algae
  // detail where it is seen: each piece gets the triangles its size in the view deserves (lumps need few, branches many);
  // the biggest in view are served first, and what no longer fits the stretch's budget is left out
  const CAP = { whip: 420, 'encrusting-montipora': 260, 'red-sea-fan': 700, 'coral-rubble': 420, cauliflower: 1700, 'birds-nest': 1700, millepora: 1700, 'cats-paw': 1700, acropora: 2300, staghorn: 2000, scroll: 1500, whorl: 1500, hedgehog: 1100, honeycomb: 800, star: 800, maze: 800, grooved: 800, table: 1000, sarcophyton: 560, turf: 110, zoanthids: 420, 'star-polyps': 420, 'finger-montipora': 1800 };
  const PLATE = new Set(['scroll', 'whorl', 'hedgehog'].map(k => SP[k])), LUMP = new Set(['grooved', 'maze', 'honeycomb', 'star', 'encrusting-montipora', 'mushroom', 'elephant-ear', 'zoanthids', 'star-polyps', 'coral-rubble', 'xenia'].map(k => SP[k]));
  const budget = (L, max, far) => { const out = []; let left = max; const a = r => r.s / Math.max(r.d, far); const pr = r => r.mini ? r.s * (0.5 + r.ph) * (0.15 + ss(0.42, 0.66, fbm(r.x * 0.55 + 3, r.z * 0.55 + r.y * 0.5))) / r.d ** 1.6 : a(r) * (r.sp && !LUMP.has(r.sp) && r.s < 1.2 ? 1.7 : r.name === 'coral-rubble' ? 0.55 : 1); L.sort((p, q) => pr(q) - pr(p)); const solid = !L[0].sp, KQ = far ? (solid && L[0].free ? 14000 : solid ? 6000 : 3800) : solid ? 11000 : 5200; let br = max * 0.74, plates = 0;
    for (const r of L) { const isB = r.sp && !LUMP.has(r.sp) && !r.sp.meadow; if (isB && br < 0 && !r.mini) continue; if (!far && r.sp && PLATE.has(r.sp) && a(r) > 0.1 && ++plates > 2) continue; const w = r.mini ? (r.s > 0.3 && r.d < 3 ? 130 : 60) : Math.min(CAP[r.name] || 9999, KQ * a(r) ** 1.3 * (!r.sp ? 1 : r.sp.meadow ? 0.26 : LUMP.has(r.sp) ? 0.36 : 1)), n = r.m.L.length - 1; let l = 0; if (!far && r.min !== undefined) l = r.min; else { while (l < n && r.m.L[l].ni / 3 > w * 1.4) l++; if (solid && !far) l = Math.min(l, n - 1); if (r.sp && !LUMP.has(r.sp) && !r.sp.meadow && !far) l = Math.min(l, r.mini || a(r) < 0.06 || r.sp.fan ? n - 1 : PLATE.has(r.sp) && a(r) > 0.2 ? 1 : n - 2); while (solid && l < (far ? n : n - 1) && r.m.L[l].ni / 3 > left) l++; }
      const t = r.m.L[l].ni / 3; if (t > left && !(r.min !== undefined && !far)) { if (solid) { r.l = far ? n : n - 1; out.push(r); } continue; } left -= t; if (isB) br -= t; r.l = l; if (!far) r.used = t; out.push(r); } return out; };
  const count = L => { let nv = 0, ni = 0; for (const r of L) { const l = r.m.L[r.l]; nv += l.n; ni += l.ni; } return [nv, ni]; };
  const xform = (r, l, i, o, P, N) => { let lb = 1; if (r.sp && r.sp.lobe && l.ni < 9000) { const a = l.p[i * 3] * K, b = l.p[i * 3 + 1] * K, c = l.p[i * 3 + 2] * K, q = r.ph * 97; lb = 1 + r.sp.lobe * 2 * (noise(a * 4.2 + q, c * 4.2 + b * 3.4 - q) - 0.5) + r.sp.lobe * 0.9 * (noise(a * 9 - q, c * 9 + b * 8) - 0.5); } v.set(l.p[i * 3] * K * r.s * lb, l.p[i * 3 + 1] * K * r.sy * lb, l.p[i * 3 + 2] * K * r.s * lb).applyQuaternion(r.q); P[o * 3] = v.x + r.x; P[o * 3 + 1] = v.y + r.y; P[o * 3 + 2] = v.z + r.z; nn.set(l.q[i * 4] / r.s, l.q[i * 4 + 1] / r.sy, l.q[i * 4 + 2] / r.s).normalize().applyQuaternion(r.q); N[o * 4] = nn.x * 127; N[o * 4 + 1] = nn.y * 127; N[o * 4 + 2] = nn.z * 127; };
  // sun shadows and contact shade on the seabed: points of every piece dropped along the sun onto the ground, soft and darker near the foot
  { const S = W.uSun.value, sx = S.x / S.y, sz = S.z / S.y, G = GROUND, PX = G.w / G.n; const drop = (r, np, r0, a0) => { const L = r.m.L, l = L[Math.min(r.sp ? 2 : 1, L.length - 1)], st = Math.max(1, Math.floor(l.n / np)); for (let i = 0; i < l.n; i += st) { rp(r, l, i, lp); let h = lp.y - hAt(lp.x, lp.z); if (h < -0.05 || h > 5) continue; h = Math.max(0, h); const x = lp.x - sx * h, z = lp.z - sz * h, q = (r0 + 0.10 * h) / PX, a = a0 / (1 + h * 0.5), cx = (x - G.x) / PX - 0.5, cz = (z - G.z) / PX - 0.5;
      for (let j = Math.max(0, Math.ceil(cz - q)); j <= Math.min(G.n - 1, cz + q); j++) for (let i2 = Math.max(0, Math.ceil(cx - q)); i2 <= Math.min(G.n - 1, cx + q); i2++) { const d = ((j - cz) ** 2 + (i2 - cx) ** 2) / (q * q); if (d < 1) gd[j * G.n + i2] *= 1 - a * (1 - d); } } };
    let n = 0; for (const r of live) { if (r.sp.meadow || r.y < -40) continue; drop(r, r.mini ? 8 : 34, 0.06 + 0.06 * r.s, r.mini ? 0.30 : 0.24); if (++n % 3000 === 0) await tick(); } for (const r of rocks) drop(r, 260, 0.06 + 0.06 * r.s, 0.24);
    const d = gdTex.image.data; for (let i = 0; i < d.length; i++) d[i] = 255 * (0.30 + 0.70 * gd[i]); gdTex.needsUpdate = true; }
  for (let c = 0; c < NG; c++) { const out = c >= NCH, L0 = live.filter(r => r.c === c), T0 = L0.filter(r => r.mini), G0 = L0.filter(r => !r.mini); if (!L0.length) continue;
    const near = (G0.length ? budget(G0, out ? OUT_LIVE * (outX(c) > 109 ? 2.2 : outX(c) > 88 ? 1.4 : 1) : NEAR_LIVE * (rocks.concat(walls).some(r => r.c === c && r.free) ? 0.62 : 0.9), out ? 8 : 0) : []).concat(T0.length && !out ? budget(T0, NEAR_TURF, 0) : []);
  { const L = near; if (!L.length) continue;
    const [nv, ni] = count(L), P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), D = new Uint8Array(nv * 4), I = new Uint32Array(ni); let a = 0, b = 0;
    for (const r of L) { const l = r.m.L[r.l], mean = r.m.mean, keep = r.pal === null, soft = r.sp.soft || 0, rich = r.sp.rich, ds = r.sk[1] / 20 * 255, dst = r.sk[0] * 64 + r.sk[2], th = Math.min(255, soft * 300);
      for (let i = 0; i < l.n; i++) { xform(r, l, i, a + i, P, N); const o4 = (a + i) * 4, y01 = l.p[i * 3 + 1] * K / r.m.h, mo = rich ? 1 : 0.80 + 0.38 * noise(P[(a + i) * 3] * 4.3 + 7, P[(a + i) * 3 + 2] * 4.3 + P[(a + i) * 3 + 1] * 3.1), ao = mo * (0.30 + 0.70 * (l.q[i * 4 + 3] / 127)) * (r.sp.lobe ? 0.30 + 0.70 * Math.min(1, Math.max(0, y01 - 0.12) * 2.2) : 0.50 + 0.50 * Math.min(1, y01 * 2.6)) * r.ao * r.br * (rich ? 0.55 + 0.75 * y01 : 1), lu = (l.c[i * 4] + l.c[i * 4 + 1] + l.c[i * 4 + 2]) / 765;
        for (let q = 0; q < 3; q++) { let cl = (l.c[i * 4 + q] / 255) ** 2.2; cl = keep ? (cl * 0.8 + lu * lu * 0.2) * 0.8 : r.pal[q] * (0.35 + 0.65 * Math.min(cl / (mean[q] + 0.01), 2.2)); const old = rich ? 0 : (1 - ss(0.05, 0.42, y01)) * 0.75, tip = r.sp.lobe || rich ? 1 : 0.9 + 0.35 * y01 * y01; cl = (cl * (1 - old) + ALG[q] * old) * tip; C[o4 + q] = Math.max(0, Math.min(255, cl * ao * 255)); }
        C[o4 + 3] = Math.min(255, l.c[i * 4 + 3] * soft * r.s * 1.2); D[o4] = ds; D[o4 + 1] = dst; D[o4 + 2] = r.ph * 255; D[o4 + 3] = th; }
      for (let i = 0; i < l.ni; i++) I[b + i] = a + l.x[i]; a += l.n; b += l.ni; }
    fin(c, { position: [P, 3], normal: [N, 4, true], color: [C, 4, true], aD: [D, 4, true]  }, I, mats.live, 'live'); } if (c % 9 === 8) await tick(); }
  prog(0.7); await tick();
  /* ---- seabed: tiles of the height field, finer near the route, joined per stretch ---- */
  const TS = 20, tiles = Array.from({ length: NG }, () => []);          // tile = 20 cells = 10 m
  const SC = new Map(), stepAt = (i, j) => { const key = i * 1024 + j; let v = SC.get(key); if (v === undefined) SC.set(key, v = step0(i, j)); return v; }, step0 = (i, j) => { const x = X0 + (i + TS / 2) * CELL, z = Z0 + (j + TS / 2) * CELL, d = routeAt(x, z).d; return d < 9 || (d < 26 && Math.abs(x - wallX(z)) < 10) ? 1 : d < 20 ? 2 : 4; };
  for (let j = 0; j + TS < NZ; j += TS) for (let i = 0; i + TS < NX; i += TS) { const x = X0 + (i + TS / 2) * CELL, z = Z0 + (j + TS / 2) * CELL, d = routeAt(x, z).d; if (d > 60 || (x > 109 && d > 8)) continue; tiles[regOf(x, z)].push([i, j, stepAt(i, j)]); }
  const ct = [0, 0, 0], col = (x, z, o) => { const a = fbm(x * 0.35, z * 0.35 + 9), b = noise(x * 1.3 + 5, z * 1.3), c = CR[Math.floor(noise(x * 0.5 - 3, z * 0.5) * 7.99)]; for (let q = 0; q < 3; q++) o[q] = (0.33 + (c[q] - 0.33) * (0.55 + 0.6 * a)) * (0.85 + 0.4 * b); };
  for (let c = 0; c < NG; c++) { const out = c >= NCH, P = [], N = [], C = [], S = [], I = [];
    for (const [i0, j0, st] of tiles[c]) { const m = TS / st, base = P.length / 3; for (let j = -1; j <= m + 1; j++) for (let i = -1; i <= m + 1; i++) { const sk = i < 0 || j < 0 || i > m || j > m, ii = i0 + Math.max(0, Math.min(m, i)) * st, jj = j0 + Math.max(0, Math.min(m, j)) * st, k = jj * NX + ii, x = X0 + ii * CELL, z = Z0 + jj * CELL; let y = H[k]; const li = ii - i0, lj = jj - j0, ei = li === 0 ? -1 : li === TS ? 1 : 0, ej = lj === 0 ? -1 : lj === TS ? 1 : 0;
          if (ei) { const q = stepAt(i0 + ei * TS, j0), m0 = lj % q; if (q > st && m0) y = H[(jj - m0) * NX + ii] * (1 - m0 / q) + H[(jj - m0 + q) * NX + ii] * (m0 / q); } if (ej) { const q = stepAt(i0, j0 + ej * TS), m0 = li % q; if (q > st && m0) y = H[k - m0] * (1 - m0 / q) + H[k - m0 + q] * (m0 / q); }
          nAt(x, z, nn); P.push(x, y - (sk ? 0.35 * st : 0), z); N.push(nn.x * 127, nn.y * 127, nn.z * 127, 0); const av = (hAt(x - 1.5, z) + hAt(x + 1.5, z) + hAt(x, z - 1.5) + hAt(x, z + 1.5)) / 4 - y, ao = SH[k] ** 0.8 * Math.max(0.45, Math.min(1, 1 - av * 0.35)), rr = routeAt(x, z), rd = rr.d, low = ss(-0.9, -1.5, y - rr.y);
          const s = Math.max(ss(0.45, 0.95, sandK(x, z)) * ss(0.5, 0.8, nn.y), ss(2.0, 0.9, rd + (noise(x * 0.8, z * 0.8) - 0.5) * 1.8) * ss(0.7, 0.9, nn.y), ss(0.62, 0.72, fbm(x * 0.16 + 20, z * 0.16)) * ss(0.86, 0.95, nn.y) * low); col(x - y * 0.55, z + y * 0.4, ct); C.push(ct[0] * 255, ct[1] * 255, ct[2] * 255, Math.max(0.42, ao) * 255); S.push(s * 255); }
      const w = m + 3; for (let j = 0; j < m + 2; j++) for (let i = 0; i < m + 2; i++) { const a = base + j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
    const L0 = rocks.concat(walls).filter(r => r.c === c);
    const big = L0.some(r => r.free) ? 1.35 : 1;
    { const L = L0.length ? budget(L0.slice(), (out ? OUT_ROCK : NEAR_ROCK) * big, out ? 8 : 0) : []; const g = P.length / 3, gi = I.length; if (!L.length && !gi) continue; const [rv, ri] = count(L), nv = g + rv, p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), cl = new Uint8Array(nv * 4), sa = new Uint8Array(nv * 2), ix = new Uint32Array(gi + ri); p.set(P); n.set(N); cl.set(C); for (let i = 0; i < g; i++) sa[i * 2] = S[i]; ix.set(I); let a = g, b = gi;
      for (const r of L) { const l = r.m.L[r.l], kids = r.kids || []; for (let i = 0; i < l.n; i++) { const j = a + i; xform(r, l, i, j, p, n); sa[j * 2 + 1] = 255; const x = p[j * 3], z = p[j * 3 + 2]; if (!r.free) { const g0 = hAt(x, z), up0 = p[j * 3 + 1] - g0; if (up0 < 0.16) p[j * 3 + 1] -= 0.30 * (1 - Math.max(0, up0) / 0.16) * (1 + Math.max(0, n[j * 4 + 1]) / 127); }   // edges dive into the ground: two surfaces never lie on each other
          const y = p[j * 3 + 1], up = ss(-0.2, 0.7, nn.y), gd = r.free ? 1 : ss(-0.1, 0.7, y - hAt(x, z)), nz = noise(x * 1.1, z * 1.1 + y * 1.7), c2 = CR[(Math.floor(nz * 23) + Math.floor(Math.abs(r.x) * 3)) & 7], w2 = ss(0.45, 0.6, nz);
          for (let q = 0; q < 3; q++) cl[j * 4 + q] = Math.min(255, (r.crust[q] * (1 - w2) + c2[q] * w2) * (0.8 + 0.4 * up) * r.br * 255); cl[j * 4 + 3] = 255 * (0.25 + 0.75 * l.q[i * 4 + 3] / 127) * (0.42 + 0.58 * gd) * (0.62 + 0.38 * up); let ct2 = 1; for (let e = 0; e < kids.length; e++) { const q = kids[e], dx = x - q.x, dz = z - q.z; if (dx > q.s || dx < -q.s || dz > q.s || dz < -q.s) continue; const dy = y - q.y, d2 = (dx * dx + dy * dy + dz * dz) / (0.36 * q.s * q.s + 0.004); if (d2 < 1) ct2 *= 1 - 0.55 * (1 - d2); } cl[j * 4 + 3] *= Math.max(0.35, ct2); }
        for (let i = 0; i < l.ni; i++) ix[b + i] = a + l.x[i]; a += l.n; b += l.ni; }
      fin(c, { position: [p, 3], normal: [n, 4, true], color: [cl, 4, true], aK: [sa, 2, true] }, ix, mats.solid, 'solid'); } if (c % 8 === 7) await tick(); }
  prog(0.82); await tick();
  const topY = (x, z) => { const k = cellAt(x, z), f = hAt(x, z); return k < 0 ? f : Math.max(f, TOP[k]); };
  return { group, chunks, mats, live, hAt, topY, redFan, polyp, clam, colonies: live.length, rocks: rocks.length, walls: walls.length };
}
// a metre of seagrass: ribbon blades, bending and browning towards the tips (own model). Four levels.
function meadow(turf) { const mk = (blades, seg, wide, seed) => { if (turf) { const T = { 5: [90, 2, 1.0], 6: [60, 1, 1.3], 7: [44, 1, 1.6], 8: [34, 1, 1.9], 9: [16, 1, 3] }[seed]; blades = T[0]; seg = T[1]; wide = T[2]; } const r = rng(seed), p = [], q = [], c = [], x = [], K = 32767 / 1.6; for (let b = 0; b < blades; b++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.5, bx = Math.cos(a) * d, bz = Math.sin(a) * d, h = (0.26 + r() * 0.26) * (turf ? 0.19 : 1), f = r() * 6.283, w = (0.0055 + r() * 0.003) * wide, bend = (0.05 + r() * 0.16) * (turf ? 0.6 : 1), ca = Math.cos(f), sa = Math.sin(f), cb = Math.cos(f + 1.2), sb = Math.sin(f + 1.2), br = 0.7 + r() * 0.6, o = p.length / 3;
    for (let s = 0; s <= seg; s++) { const t = s / seg, ww = s === seg ? 0 : w * (1 - 0.35 * t), y = h * (t - 0.12 * t * t), off = bend * t * t; for (const e of s === seg ? [0] : [-1, 1]) { p.push((bx + cb * off + ca * ww * e) * K, y * K, (bz + sb * off + sa * ww * e) * K); q.push(-sa * 60 + cb * 20, 95, ca * 60 + sb * 20, 70 + 57 * t); const old = t > 0.7 && br > 1.05 ? 1 : 0, g = turf ? 1.25 : 1.1; c.push(118 * br * g + 50 * old, 138 * br * g, 80 * br * g, 255 * t ** 1.5); } }
    for (let s = 0; s < seg - 1; s++) { const k = o + s * 2; x.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } const k = o + (seg - 1) * 2; x.push(k, k + 1, k + 2); }
    return { n: p.length / 3, ni: x.length, p: Int16Array.from(p), q: Int8Array.from(q), c: Uint8ClampedArray.from(c), x: Uint16Array.from(x) }; };
  return { h: turf ? 0.16 : 0.5, mean: [0.21, 0.29, 0.10], L: [mk(150, 4, 1, 5), mk(100, 3, 1.4, 6), mk(56, 2, 2.2, 7), mk(34, 1, 3.4, 8), mk(16, 1, 6.5, 9)] }; }
// a table coral: a wavy plate on a short stalk, dark underneath (own model)
function tableCoral() { const K = 32767 / 1.6, mk = (S, rings) => { const p = [], q = [], c = [], x = [], add = (r, y, nyy, br) => { for (let i = 0; i < S; i++) { const a = i / S * 6.2832, w = r * (1 + (r > 0.2 ? 0.10 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5) + 0.04 * Math.sin(a * 11) : 0)), yy = y + (r > 0.12 && y > 0.12 ? 0.022 * Math.sin(a * 2 + 2) * r * 2 + 0.012 * Math.sin(a * 7 + r * 30) : 0); p.push(Math.cos(a) * w * K, yy * K, Math.sin(a) * w * K); const o = nyy === 0 ? 1 : 0.18; q.push(Math.cos(a) * 120 * o, nyy * 120, Math.sin(a) * 120 * o, 127); const b2 = Math.min(1.6, br * (0.78 + 0.5 * noise(Math.cos(a) * r * 15 + 40, Math.sin(a) * r * 15 + 40))); c.push(150 * b2, 150 * b2, 150 * b2, 0); } };
    add(0.11, -0.03, 0, 0.45); add(0.075, 0.12, 0, 0.4); add(0.30, 0.185, -1, 0.35); add(0.5, 0.215, -1, 0.5); add(0.505, 0.235, 0, 1.25); for (let j = 0; j < rings; j++) { const r = 0.49 * (1 - j / rings); add(Math.max(r, 0.01), 0.245 - 0.028 * (1 - r * 2), 1, 1.12 - 0.25 * (1 - r * 2)); } add(0.001, 0.215, 1, 0.9);
    const R = p.length / 3 / S; for (let j = 0; j < R - 1; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; x.push(a, a + S, b, b, a + S, b + S); } return { n: p.length / 3, ni: x.length, p: Int16Array.from(p), q: Int8Array.from(q), c: Uint8ClampedArray.from(c), x: Uint16Array.from(x) }; };
  return { h: 0.25, mean: [0.31, 0.31, 0.31], L: [mk(44, 6), mk(30, 3), mk(26, 2), mk(20, 1), mk(8, 1)] }; }
// a bushy gorgonian: three small fans round one foot
function whip(f) { const three = l => { const n = l.n, o = { n: n * 3, ni: l.ni * 3, p: new Int16Array(n * 9), q: new Int8Array(n * 12), c: new Uint8ClampedArray(n * 12), x: new Uint16Array(l.ni * 3) }; for (let k = 0; k < 3; k++) { const a = k * 2.2 + 0.3, ca = Math.cos(a), sa = Math.sin(a), g = [1, 0.82, 0.9][k]; for (let i = 0; i < n; i++) { const X = l.p[i * 3], Z = l.p[i * 3 + 2] + Math.abs(X) * 0.35, j = k * n + i; o.p[j * 3] = (X * ca + Z * sa) * g * 0.9; o.p[j * 3 + 1] = l.p[i * 3 + 1] * g; o.p[j * 3 + 2] = (Z * ca - X * sa) * g * 0.9; const u = l.q[i * 4], w = l.q[i * 4 + 2]; o.q[j * 4] = u * ca + w * sa; o.q[j * 4 + 1] = 55; o.q[j * 4 + 2] = w * ca - u * sa; o.q[j * 4 + 3] = 100; for (let e = 0; e < 4; e++) o.c[j * 4 + e] = l.c[i * 4 + e]; } for (let i = 0; i < l.ni; i++) o.x[k * l.ni + i] = l.x[i] + k * n; } return o; };
  const L = [three(f[1]), three(f[2]), f[1], f[2]]; return { h: 0.75, mean: [0.31, 0.043, 0.058], L: [L[0], L[0], L[1], L[1], L[3]] }; }
// one coral pinnacle: a single lumpy column with ledges
function pillar() { const K = 32767 / 1.6, mk = (S, H) => { const p = [], q = [], x = [], at = (i, j) => { const a = (i % S) / S * 6.2832, t = j / H, ca = Math.cos(a), sa = Math.sin(a); let r = 0.20 + 0.30 * Math.pow(1 - t, 0.8); r *= 1 + 0.55 * (fbm(ca * 2.1 + 5, sa * 2.1 + t * 5) - 0.5) + 0.35 * (noise(ca * 4 + 9, sa * 4 + t * 13) - 0.5) + 0.16 * (noise(ca * 9, sa * 9 + t * 27) - 0.5); if (t > 0.86) r *= Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) + 0.02; return [ca * r, t * 1.5, sa * r]; };
    for (let j = 0; j <= H; j++) for (let i = 0; i < S; i++) { const o = at(i, j), a = at(i + 1, j), b = at(i + S - 1, j), c = at(i, Math.min(H, j + 1)), d = at(i, Math.max(0, j - 1)), u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], w = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let nx = w[1] * u[2] - w[2] * u[1], ny = w[2] * u[0] - w[0] * u[2], nz = w[0] * u[1] - w[1] * u[0]; const s = nx * o[0] + nz * o[2] < 0 ? -1 : 1, l = s * (Math.hypot(nx, ny, nz) || 1); nx /= l; ny /= l; nz /= l; const r0 = Math.hypot(o[0], o[2]); p.push(o[0] * K, o[1] * K, o[2] * K); q.push(nx * 126, ny * 126, nz * 126, 60 + 60 * Math.min(1, Math.max(0, r0 / (0.20 + 0.30 * Math.pow(1 - j / H, 0.8)) - 0.6) * 1.6)); }
    for (let j = 0; j < H; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; x.push(a, a + S, b, b, a + S, b + S); } return { n: p.length / 3, ni: x.length, p: Int16Array.from(p), q: Int8Array.from(q), x: Uint16Array.from(x) }; };
  const a = mk(44, 60), b = mk(30, 40); return { h: 1.5, t: 0, L: [a, a, b, b, b] }; }
// lighter sea fans: a flat, slightly cupped tree of ribbons (own model). Three levels.
function seaFan() { const mk = (depth, wide) => { const r = rng(77), p = [], q = [], c = [], x = [], K = 32767 / 1.6; const seg = (x0, y0, x1, y1, w0, w1) => { const o = p.length / 3, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; for (const [a, b, w] of [[x0, y0, w0], [x1, y1, w1]]) for (const e of [-1, 1]) { const X = a + nx * w * e, Y = b + ny * w * e; p.push(X * K, Math.max(0, Y) * K, (0.16 * X * X + 0.05 * Math.sin(Y * 5)) * K); q.push(nx * e * 50, 40, 105, 100); c.push(150, 60, 70, 255 * Math.min(1, b * 1.3)); } x.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); };
    const grow = (X, Y, a, len, w, d) => { const a2 = a + (r() - 0.5) * 0.16, X1 = X + Math.sin(a2) * len, Y1 = Y + Math.cos(a2) * len; seg(X, Y, X1, Y1, w, w * 0.8); if (d <= 0) return; const s = 0.20 + r() * 0.16; grow(X1, Y1, a2 - s, len * (0.80 + r() * 0.12), Math.max(w * 0.74, 0.0042 * wide), d - 1); grow(X1, Y1, a2 + s, len * (0.80 + r() * 0.12), Math.max(w * 0.74, 0.0042 * wide), d - 1); };
    grow(0, 0, 0, 0.10, 0.017, 1); for (const a of [-0.95, -0.5, 0, 0.5, 0.95]) grow(Math.sin(a) * 0.03, 0.09, a, 0.155, 0.013, depth); return { n: p.length / 3, ni: x.length, p: Int16Array.from(p), q: Int8Array.from(q), c: Uint8ClampedArray.from(c), x: Uint16Array.from(x) }; };
  return [mk(6, 1), mk(5, 1.35), mk(3, 2.6)]; }
// one colony as its own mesh (for pieces that move)
export function single(m, mat, size, bright = 1) { const l = m.L[0], K = 1.6 / 32767, P = new Float32Array(l.n * 3), C = new Uint8Array(l.n * 4), D = new Uint8Array(l.n * 4);
  for (let i = 0; i < l.n; i++) { for (let q = 0; q < 3; q++) { P[i * 3 + q] = l.p[i * 3 + q] * K * size; C[i * 4 + q] = Math.min(255, (l.c[i * 4 + q] / 255) ** 2.2 * bright * (0.3 + 0.7 * l.q[i * 4 + 3] / 127) * 255); } D[i * 4] = 40; D[i * 4 + 1] = 3 * 64 + 30; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(l.q, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(D, 4, true)); g.setIndex(new THREE.BufferAttribute(l.x, 1)); return new THREE.Mesh(g, mat); }

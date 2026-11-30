// Tissue materials: MeshPhysicalMaterial + a shader patch tuned for a fragment-bound headset GPU.
//  - ONE real light (the set's key / back light). The rider's headlamp is a cheap hand-written term (wrap diffuse + one wet glint).
//  - packed detail texture: normal.rg + roughness (b) + cavity (a) in one sample; cavity dims specular in crevices so flesh never looks like plastic
//  - fake subsurface scattering: wrap light, warm terminator, back-light through thin areas (map alpha = thickness), glow from tissue behind thin walls
//  - heartbeat radial swell (vessel / chamber walls) travelling along the vessel, soft fluid ripples, fresnel opacity for membranes, fork holes, nerve signals

export function makeShared(THREE) {
  return {
    uTime: { value: 0 }, uBeat: { value: 0 },
    uLampPos: { value: new THREE.Vector3() }, uLampCol: { value: new THREE.Color(0xfff0e6) }, uLampI: { value: 1 },
    uBackPos: { value: new THREE.Vector3() }, uBackCol: { value: new THREE.Color(0xff3020) }, uBackI: { value: 1 },
    uCaust: { value: null }, uDetail: { value: null }, uPulseAmp: { value: 0.03 }, uPulseK: { value: 0.04 }
  };
}

const VERT_HEAD = `
uniform float uTime; uniform float uBeat; uniform float uPulseAmp; uniform float uPulseK; uniform float uPulseMode;
varying vec3 vBWP; varying vec3 vBWN; varying vec2 vBUv;
#ifdef BODY_PULSE
attribute float aS; attribute float aR;
#endif
#ifdef BODY_SIGNAL
attribute vec2 aSig;
varying vec2 vSig;
#endif
float bodyPulse(float ph){ ph = fract(ph); float a = 0.5 + 0.5*cos(6.2831853*(ph - 0.18)); return a*a*a; }
`;
const VERT_BEGIN = `
#include <begin_vertex>
#ifdef BODY_PULSE
{
  float f = 1.0;
  if (uPulseMode > 0.5 && uPulseMode < 1.5) f = 1.0 + 0.6*smoothstep(4.0, 9.0, aR);        // heart: chamber squeezes harder
  else if (uPulseMode > 1.5) f = 1.0 - smoothstep(3.5, 6.0, aR);                            // bone cavity: rigid
  float sw = bodyPulse(uBeat - aS*uPulseK);
  transformed -= objectNormal * (uPulseAmp * aR * f * sw);   // normals point inward: swell outward
}
#endif
`;
const VERT_TAIL = `
{
  vec4 bwp = vec4(transformed, 1.0);
  vec3 bn = objectNormal;
#ifdef USE_INSTANCING
  bwp = instanceMatrix * bwp;
  mat3 bim = mat3(instanceMatrix);
  bn /= vec3(dot(bim[0],bim[0]), dot(bim[1],bim[1]), dot(bim[2],bim[2]));
  bn = bim * bn;
#endif
  bwp = modelMatrix * bwp; vBWP = bwp.xyz; vBWN = normalize(mat3(modelMatrix) * bn); vBUv = uv;
#ifdef BODY_SIGNAL
  vSig = aSig;
#endif
}
#include <fog_vertex>
`;
const FRAG_HEAD = `
uniform float uTime; uniform float uBeat;
uniform vec3 uLampPos; uniform vec3 uLampCol; uniform float uLampI; uniform vec3 uBackPos; uniform vec3 uBackCol; uniform float uBackI;
uniform vec3 uSSS; uniform float uSSSAmt; uniform float uThin; uniform float uRimAmt; uniform vec3 uRimCol; uniform vec3 uGlow; uniform float uThinTint;
uniform sampler2D uCaust; uniform float uCausAmt; uniform vec2 uCausScale;
uniform float uOpMin; uniform float uOpMax;
uniform vec4 uHoles[4]; uniform vec4 uCylA[2]; uniform vec3 uCylD[2];
#ifdef BODY_CAPS
uniform vec4 uCapA[12]; uniform vec3 uCapB[12];
#endif
uniform vec3 uSigCol; uniform float uFlow;
varying vec3 vBWP; varying vec3 vBWN; varying vec2 vBUv;
#ifdef BODY_SIGNAL
varying vec2 vSig;
#endif
float bodyCav = 1.0;
uniform sampler2D uDetail; uniform vec3 uDetailS;
#ifdef BODY_DETAIL
vec4 bodyDT;
#endif
#ifdef BODY_PACK
vec4 bodyNT;
#endif
`;
const FRAG_CLIP = `
#include <clipping_planes_fragment>
#ifdef BODY_CUT
#ifdef USE_MAP
if (texture2D(map, vMapUv).a < 0.3) discard;   // sieve wall: real holes you can see through
#endif
#endif
float holeLip = 0.0;
#ifdef BODY_HOLES
for (int i = 0; i < 4; i++) { vec4 h = uHoles[i]; if (h.w > 0.0) { float d = distance(vBWP, h.xyz); if (d < h.w) discard; holeLip = max(holeLip, 1.0 - smoothstep(h.w, h.w*1.5, d)); } }
#endif
float capLip = 1e3;
#ifdef BODY_CAPS
// fork openings: drop any wall that lies inside another vessel's lumen (capsules along each joining vessel)
for (int i = 0; i < 12; i++) { vec4 a = uCapA[i]; if (a.w > 0.0) { vec3 ab = uCapB[i] - a.xyz; float h = clamp(dot(vBWP - a.xyz, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float d = length(vBWP - a.xyz - ab * h) - a.w; if (d < 0.0) discard; capLip = min(capLip, d); } }
#endif
#ifdef BODY_CLIP
for (int i = 0; i < 2; i++) { vec4 c = uCylA[i]; if (c.w > 0.0) { vec3 v = vBWP - c.xyz; float al = dot(v, uCylD[i]); if (length(v - uCylD[i]*al) < c.w && abs(al) < c.w*4.0) discard; } }
#endif
`;
// roughness + cavity come from the packed detail texture (one sample shared with the normal)
const FRAG_ROUGH = `
float roughnessFactor = roughness;
#ifdef BODY_PACK
bodyNT = texture2D(normalMap, vNormalMapUv);
roughnessFactor = clamp(bodyNT.b + roughness - 0.4, 0.14, 1.0);
bodyCav = bodyNT.a;
#endif
#ifdef BODY_DETAIL
// close-up fibre and grain, so a wall half a metre from the eye is never a blur
bodyDT = texture2D(uDetail, vBUv * uDetailS.xy);
diffuseColor.rgb *= 1.0 + (bodyDT.b - 0.5) * uDetailS.z;
roughnessFactor = clamp(roughnessFactor + (0.5 - bodyDT.b) * 0.3 * uDetailS.z, 0.14, 1.0);
#endif
`;
const FRAG_NORMAL = `
#ifdef BODY_PACK
{
  vec2 nxy = bodyNT.xy * 2.0 - 1.0;
#ifdef BODY_DETAIL
  nxy += (bodyDT.xy * 2.0 - 1.0) * uDetailS.z;
#endif
  vec3 mapN = vec3(nxy * normalScale, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
  normal = normalize(tbn * mapN);
}
#else
#include <normal_fragment_maps>
#endif
`;
const FRAG_AO = `
#include <aomap_fragment>
reflectedLight.directSpecular *= bodyCav; reflectedLight.indirectSpecular *= bodyCav; reflectedLight.indirectDiffuse *= 0.55 + 0.45 * bodyCav;
#ifdef USE_CLEARCOAT
clearcoatSpecularDirect *= bodyCav; clearcoatSpecularIndirect *= bodyCav;
#endif
`;
const FRAG_OUT = `
{
  vec3 Vw = normalize(cameraPosition - vBWP);
  vec3 Nw = normalize(vBWN) * (gl_FrontFacing ? 1.0 : -1.0);
  float thick = 0.6;
#ifdef USE_MAP
  thick = texture2D(map, vMapUv).a;
#endif
  float thin = mix(1.0, 1.0 - thick, uThin);
  // key / back light (also the one real light): light that has travelled through the tissue
  vec3 Lb = uBackPos - vBWP; float db = length(Lb); Lb /= max(db, 0.001);
  float attB = uBackI / (1.0 + db*db*0.012);
  float halo = pow(clamp(dot(Vw, -Lb), 0.0, 1.0), 4.0);
  float through = clamp(0.25 - dot(Nw, Lb), 0.0, 1.0);                    // lit from behind: thin sheets glow evenly
  float wrapB = clamp((dot(Nw, Lb) + 0.7) / 1.7, 0.0, 1.0);
  // the rider's headlamp: wrap diffuse, a warm terminator and one wet glint (hand-written, far cheaper than a second PBR light)
  vec3 Ll = uLampPos - vBWP; float dl = length(Ll); Ll /= max(dl, 0.001);
  float attL = uLampI / (1.0 + dl*dl*0.03);
  float ndl = dot(Nw, Ll);
  float wrapL = clamp((ndl + 0.45) / 1.45, 0.0, 1.0);
  vec3 Nv = normalize(normal);
  vec3 Llv = normalize((viewMatrix * vec4(uLampPos, 1.0)).xyz + vViewPosition);
  float ndlv = clamp(dot(Nv, Llv) * 0.75 + 0.25, 0.0, 1.0);
  vec3 lampDiff = diffuseColor.rgb * uLampCol * (attL * ndlv * wrapL * 0.55);
  vec3 Hv = normalize(Llv + normalize(vViewPosition));
  float al = max(roughnessFactor * roughnessFactor, 0.02);
  float sp = 2.0 / (al * al) - 2.0;
  float glint = pow(max(dot(Nv, Hv), 0.0), sp) * (sp + 2.0) * 0.005 * bodyCav;
  vec3 lampSpec = uLampCol * (attL * min(glint, 6.0));
  float term = wrapL * (1.0 - clamp(ndl, 0.0, 1.0));                        // strongest where the lamp light dies away
  vec3 sss = uSSS * uSSSAmt * (uBackCol * attB * ((halo * 0.9 + through * 0.9) * thin + wrapB * 0.22 * (0.4 + 0.6*thin)) + uLampCol * attL * term * 0.4 * (0.35 + 0.65*thin));
  float fres = pow(1.0 - clamp(dot(Nw, Vw), 0.0, 1.0), 3.0);
  outgoingLight += lampDiff + lampSpec + sss + uRimCol * (fres * uRimAmt * (0.25 * attL + 0.12 * attB)) * (0.5 + 0.5 * bodyCav);
  outgoingLight *= 1.0 + uThinTint * (thin - 0.6);                           // thin parts look lighter (a red cell's pale centre), thick parts deeper
  outgoingLight += uGlow * diffuseColor.rgb * thin;                         // tissue glowing through a thin wall
#ifdef BODY_FUZZ
  {   // glycocalyx: the soft sugar-coat fuzz on the vessel lining, seen where the wall turns edge-on
    float fz = pow(1.0 - clamp(dot(Nw, Vw), 0.0, 1.0), 2.0);
    float fzn = texture2D(uDetail, vBUv * vec2(23.0, 19.0) + vec2(uTime * 0.01, 0.0)).b;
    outgoingLight += vec3(1.0, 0.88, 0.72) * (fz * smoothstep(0.3, 0.75, fzn) * 0.22 * (attL + 0.3 * attB));
  }
#endif
#ifdef BODY_CAUSTIC
  float c1 = texture2D(uCaust, vBUv * uCausScale + vec2(uTime*0.021, uTime*0.013)).r;
  float c2 = texture2D(uCaust, vBUv * uCausScale * 0.77 + vec2(-uTime*0.017, uTime*0.019)).r;
  outgoingLight += diffuseColor.rgb * uCausAmt * (c1 * c2) * (attL * 0.9 + attB * 0.3) * bodyCav;
#endif
#ifdef BODY_SIGNAL
  if (vSig.y >= 0.0) {
    float ph = fract(vSig.x * 0.085 - uTime * 0.25 + vSig.y);
    float sig = exp(-pow((ph - 0.5) * 13.0, 2.0));
    outgoingLight += uSigCol * sig * 3.5 + uSigCol * 0.05;
  }
#endif
#ifdef BODY_FLOW
  {
    float fl = texture2D(uCaust, vec2(vBUv.x * 0.35 - uTime * uFlow, vBUv.y * 1.0)).r;
    outgoingLight *= 0.8 + 0.45 * fl;
  }
#endif
  outgoingLight *= 1.0 - 0.6 * holeLip;
#ifdef BODY_CAPS
  {   // the cut edge of a branch opening shows the wall in section: pale intima, muscular media, fibrous adventitia
    float x = capLip;
    float bi = 1.0 - smoothstep(0.03, 0.07, x), bm = smoothstep(0.05, 0.09, x) * (1.0 - smoothstep(0.26, 0.31, x)), ba = smoothstep(0.29, 0.34, x) * (1.0 - smoothstep(0.48, 0.56, x));
    vec3 tint = vec3(1.0, 0.9, 0.86) * bi + vec3(0.62, 0.24, 0.24) * bm + vec3(0.95, 0.8, 0.56) * ba;
    float bw = clamp(bi + bm + ba, 0.0, 1.0);
    outgoingLight = mix(outgoingLight, (outgoingLight + vec3(0.04, 0.02, 0.015)) * tint * 1.25, bw * 0.75);
  }
#endif
#ifdef BODY_FRES_ALPHA
  diffuseColor.a *= mix(uOpMin, uOpMax, pow(1.0 - clamp(abs(dot(normalize(vBWN), Vw)), 0.0, 1.0), 1.6));
#endif
}
#include <opaque_fragment>
`;

export function tissue(THREE, U, o = {}) {
  const pack = !!(o.nmap && o.nmap.userData && o.nmap.userData.pack);
  const m = new THREE.MeshPhysicalMaterial({
    color: o.color ?? 0xffffff, map: o.map || null, normalMap: o.nmap || null,
    normalScale: new THREE.Vector2(o.normal ?? 0.9, o.normal ?? 0.9),
    roughness: o.rough ?? 0.5, metalness: 0,
    clearcoat: o.clearcoat ?? 0, clearcoatRoughness: o.ccRough ?? 0.18,
    sheen: o.sheen ?? 0, sheenColor: new THREE.Color(o.sheenColor ?? 0xff9a9a), sheenRoughness: o.sheenRough ?? 0.5,
    envMapIntensity: o.env ?? 0.8, emissive: new THREE.Color(o.emissive ?? 0x000000), emissiveIntensity: o.emissiveI ?? 1,
    transparent: !!o.transparent, opacity: o.opacity ?? 1, depthWrite: o.depthWrite ?? !o.transparent,
    side: o.side ?? THREE.FrontSide, vertexColors: !!o.vertexColors, alphaMap: o.alphaMap || null
  });
  const defs = [];
  if (pack) defs.push('BODY_PACK');
  if (o.pulse) defs.push('BODY_PULSE');
  if (o.caustic) defs.push('BODY_CAUSTIC');
  if (o.holes) defs.push('BODY_HOLES');
  if (o.clip) defs.push('BODY_CLIP');
  if (o.fresAlpha) defs.push('BODY_FRES_ALPHA');
  if (o.signal) defs.push('BODY_SIGNAL');
  if (o.flow) defs.push('BODY_FLOW');
  if (o.caps) defs.push('BODY_CAPS');
  if (o.cut) defs.push('BODY_CUT');
  if (o.fuzz && U.uDetail.value) defs.push('BODY_FUZZ');
  if (o.detail && pack && U.uDetail.value) defs.push('BODY_DETAIL');
  m.defines = m.defines || {}; defs.forEach(d => m.defines[d] = '');
  const holes = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0));
  const own = {
    uSSS: { value: new THREE.Color(o.sss ?? 0xff2a1a) }, uSSSAmt: { value: o.sssAmt ?? 0.7 }, uThin: { value: o.thin ?? 0.6 },
    uRimAmt: { value: o.rim ?? 0.25 }, uRimCol: { value: new THREE.Color(o.rimCol ?? 0xff6a6a) }, uGlow: { value: new THREE.Color(o.glow ?? 0x000000) }, uThinTint: { value: o.thinTint ?? 0 },
    uCausAmt: { value: o.causAmt ?? 0.5 }, uCausScale: { value: new THREE.Vector2(...(o.causScale || [1.4, 1.4])) },
    uOpMin: { value: o.opMin ?? 0.2 }, uOpMax: { value: o.opMax ?? 0.9 }, uHoles: { value: holes }, uCylA: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uCylD: { value: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)] },
    uSigCol: { value: new THREE.Color(o.sigCol ?? 0x7fe8ff) }, uFlow: { value: o.flowSpeed ?? 0.35 },
    uPulseMode: { value: o.pulseMode ?? 0 }, uDetailS: { value: new THREE.Vector3(...(o.detail || [8, 8, 0.5])) },
    uCapA: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uCapB: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) }
  };
  // a material may carry its own back light (a valve leaflet lit from the far side)
  const back = o.backPos ? { uBackPos: { value: o.backPos }, uBackI: { value: o.backI ?? 1.2 }, uBackCol: { value: new THREE.Color(o.backCol ?? 0xffd0b0) } } : null;
  m.userData.u = own; m.userData.holes = holes;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, own, { uTime: U.uTime, uBeat: U.uBeat, uPulseAmp: U.uPulseAmp, uPulseK: U.uPulseK,
      uLampPos: U.uLampPos, uLampCol: U.uLampCol, uLampI: U.uLampI, uBackPos: U.uBackPos, uBackCol: U.uBackCol, uBackI: U.uBackI, uCaust: U.uCaust, uDetail: U.uDetail }, back || {});
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', VERT_BEGIN).replace('#include <fog_vertex>', VERT_TAIL);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <clipping_planes_fragment>', FRAG_CLIP).replace('#include <roughnessmap_fragment>', FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <aomap_fragment>', FRAG_AO).replace('#include <opaque_fragment>', FRAG_OUT);
  };
  m.customProgramCacheKey = () => 'bodyT4:' + defs.join(',');
  return m;
}

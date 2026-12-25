// Shared pieces for the animals: model files, coat / hair / tack materials, ground shadows.
import * as THREE from 'three';
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const wob = (t, s) => Math.sin(t * .83 + s * 5.1) * .5 + Math.sin(t * 1.71 + s * 2.3) * .3 + Math.sin(t * 2.93 + s * 9.7) * .2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TYPES = { uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array };
const vec = c => Array.isArray(c) ? new THREE.Color(...c) : new THREE.Color(c);

// soft tileable noise for dust, sock edges and fine coat grain
function grain() {
  const N = 128, d = new Uint8Array(N * N * 4), r = rng(5), lay = [8, 16, 32, 64].map(g => ({ g, a: Array.from({ length: g * g }, () => r()) }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = []; for (const { g, a } of lay) { const u = x / N * g, v = y / N * g, i = u | 0, j = v | 0, f = ss(0, 1, u - i), h = ss(0, 1, v - j), q = (p, w) => a[(w % g) * g + p % g]; o.push((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - h) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * h); } const k = (y * N + x) * 4; d[k] = 255 * (o[0] * .5 + o[1] * .3 + o[2] * .2); d[k + 1] = 255 * (o[1] * .3 + o[2] * .4 + o[3] * .3); d[k + 2] = 255 * o[3]; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export class Kit {
  constructor(ctx, env) {
    const L = env.LIGHT; this.ctx = ctx; this.env = env; this.scene = ctx.scene; this.group = new THREE.Group(); this.group.name = 'west-animals'; this.scene.add(this.group);
    this.uSun = { value: V(...L.sunDir).normalize() }; this.uSunCol = { value: vec(L.sunColor).multiplyScalar(L.sunIntensity) }; this.uTime = env.uniforms.uTime; this.uZero = { value: new THREE.Color(0, 0, 0) }; this.uGrain = { value: grain() }; this.uDust = { value: vec(env.dustColor || 0xb39a74) }; this.uWind = { value: .5 };
    this.base = env.base || '/assets/west/animals/'; this.loader = new THREE.TextureLoader(); this.failed = []; this.cacheT = {}; this.mats = {};
  }
  tex(file, srgb) { return this.cacheT[file] ||= new Promise((ok, no) => this.loader.load(this.base + file + '?v=7.4', t => { t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; ok(t); }, undefined, no)); }
  // parts: [name, material kind, normal map?]
  async load(name) {
    try {
      const v = '?v=7.4', [meta, bin] = await Promise.all([fetch(this.base + name + '.json' + v).then(r => r.json()), fetch(this.base + name + '.bin' + v).then(r => r.arrayBuffer())]);
      return new Species(this, name, meta, bin);
    } catch (e) { this.failed.push(name); console.warn('[west-animals] could not load', name, e && e.message); return null; }
  }
}
export class Species {
  constructor(kit, name, meta, bin) {
    this.kit = kit; this.name = name; this.meta = meta; this.info = meta.info || {}; const g = k => { const [o, n, t] = meta.attr[k]; return new TYPES[t](bin, o, n); }, n = meta.verts;
    const q = g('p'), P = new Float32Array(n * 3), pad = s => { const r = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) r[i * 4 + c] = s[i * 3 + c]; return r; }; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] = meta.min[c] + q[i * 3 + c] / 65535 * meta.size[c];
    const at = this.attrs = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(pad(g('n')), 4, true), uv: new THREE.BufferAttribute(g('uv'), 2, true), skinIndex: new THREE.BufferAttribute(g('si'), 4), skinWeight: new THREE.BufferAttribute(g('sw'), 4, true), aM: new THREE.BufferAttribute(g('m'), 2, true) };
    if (meta.attr.h) at.aH = new THREE.BufferAttribute(pad(g('h')), 4, true);
    this.sphere = new THREE.Sphere(V(meta.min[0] + meta.size[0] / 2, meta.min[1] + meta.size[1] / 2, meta.min[2] + meta.size[2] / 2), Math.hypot(...meta.size) * .56);
    this.geo = meta.tris.map((_, i) => { const o = new THREE.BufferGeometry(); for (const k in at) o.setAttribute(k, at[k]); o.setIndex(new THREE.BufferAttribute(g('i' + i), 1)); o.boundingSphere = this.sphere.clone(); return o; });
    this.at = {}; if (meta.bones) for (const b of meta.bones) this.at[b[0]] = b.slice(2);
  }
  make(mat, opt = {}) {
    const B = {}, list = []; for (const [n, p, x, y, z] of this.meta.bones) { const b = new THREE.Bone(); b.name = n; const q = p ? this.at[p] : [0, 0, 0]; b.position.set(x - q[0], y - q[1], z - q[2]); b.userData.rest = b.position.clone(); B[n] = b; list.push(b); if (p) B[p].add(b); }
    const inv = list.map(b => new THREE.Matrix4().makeTranslation(-this.at[b.name][0], -this.at[b.name][1], -this.at[b.name][2])), sk = new THREE.Skeleton(list, inv), m = this.skin(this.geo[opt.lod || 0], mat, sk); m.name = opt.name || this.name; m.add(list[0]); m.scale.setScalar(opt.scale || 1); this.kit.group.add(m); return { mesh: m, B, sp: this, sk };
  }
  skin(geo, mat, sk) { const m = new THREE.SkinnedMesh(geo, mat); m.bind(sk, new THREE.Matrix4()); m.bindMode = 'attached'; m.computeBoundingSphere = () => {}; m.boundingSphere = this.sphere.clone(); m.frustumCulled = true; return m; }
}
// hair, tack: extra skins on the same skeleton
export function attach(animal, sp, mat, lod = 0) { const m = sp.skin(sp.geo[Math.min(lod, sp.geo.length - 1)], mat, animal.sk); m.boundingSphere = animal.sp.sphere.clone(); m.name = sp.name; animal.mesh.add(m); return m; }

// inside a building the sun is replaced by a fixed window light: { key:[x,y,z], keyColor, keyIntensity, ambient, ground }
function lightOf(kit, inn) { if (!inn) return { uSunK: kit.uSun, uSunC: kit.uSunCol, uInA: kit.uZero, uInG: kit.uZero }; return { uSunK: { value: V(...inn.key).normalize() }, uSunC: { value: vec(inn.keyColor).multiplyScalar(inn.keyIntensity) }, uInA: { value: vec(inn.ambient) }, uInG: { value: vec(inn.ground) } }; }
const INFRAG = ` if(uInA.r>0.){ vec3 Lk=normalize((viewMatrix*vec4(uSunK,0.)).xyz); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); reflectedLight.directDiffuse=diffuseColor.rgb*uSunC*max(dot(normal,Lk),0.)*.318; reflectedLight.directSpecular=vec3(0.); reflectedLight.indirectDiffuse=diffuseColor.rgb*mix(uInG,uInA,.5+.5*dot(normal,up))*.62; reflectedLight.indirectSpecular*=.35; }`;
// the town's haze instead of plain fog, when it is offered: { pars, apply, uniforms }
function air(kit, m) { const A = kit.env.mist, old = m.onBeforeCompile, lit = m.userData.u.uLit = { value: 1 }, fade = m.userData.u.uFade = { value: 1 }; m.onBeforeCompile = (sh, r) => { old(sh, r); sh.uniforms.uLit = lit; sh.uniforms.uFade = fade; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit;').replace('vec3 totalDiffuse =', 'reflectedLight.directDiffuse*=uLit; reflectedLight.directSpecular*=uLit; reflectedLight.indirectSpecular*=.45+.55*uLit; vec3 totalDiffuse ='); if (!A) return; for (const k in A.uniforms) if (!(k in sh.uniforms)) sh.uniforms[k] = A.uniforms[k]; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\n' + A.pars).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', A.apply + '\n#include <tonemapping_fragment>'); }; }
export { air };
const VERT = s => s.replace('#include <common>', `#include <common>
attribute vec2 aM; varying vec2 vM; varying vec3 vR; varying vec3 vHd; uniform float uBreath; uniform vec4 uBr; uniform float uTime, uWind;
#ifdef COAT
attribute vec3 aH;
#endif`);
// opt: rough, sock [fl, fr, hl, hr] heights, dust 0..1, gloss 0..1
export function coatMaterial(kit, map, nor, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nor, side: opt.side ?? THREE.FrontSide, roughness: 1, metalness: 0, envMap: kit.env.envMap || null, envMapIntensity: opt.env ?? .75 }); if (opt.tint) m.color.set(opt.tint); m.defines.COAT = ''; m.userData.kit = 1;
  const u = m.userData.u = { ...lightOf(kit, opt.indoor), uTime: kit.uTime, uWind: kit.uWind, uGrain: kit.uGrain, uDust: kit.uDust, uBr: { value: new THREE.Vector4(...(opt.breath || [0, 1, 1, 1])) }, uBreath: { value: 0 }, uSock: { value: new THREE.Vector4(...(opt.sock || [0, 0, 0, 0])) }, uPat: { value: new THREE.Vector4(...(opt.pat || [-9, 1, 0, 0])) }, uPatC: { value: vec(opt.patC || 0xa39480) }, uRoan: { value: opt.roan || 0 }, uK: { value: new THREE.Vector4(opt.rough ?? .62, opt.gloss ?? .5, opt.dust ?? .5, opt.legTop ?? .75) } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); 
    sh.vertexShader = VERT(sh.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\n vM=aM; vR=position; { vec2 q=vec2((position.z-uBr.x)/uBr.z,(position.y-uBr.y)/uBr.w); transformed+=objectNormal*vec3(1.,.3,0.)*uBreath*exp(-dot(q,q)*2.)*(1.-aM.x); }')
      .replace('#include <skinnormal_vertex>', `vec3 hd=aH;
#ifdef USE_SKINNING
 mat4 skM=mat4(0.); skM+=skinWeight.x*boneMatX; skM+=skinWeight.y*boneMatY; skM+=skinWeight.z*boneMatZ; skM+=skinWeight.w*boneMatW; skM=bindMatrixInverse*skM*bindMatrix; objectNormal=vec4(skM*vec4(objectNormal,0.)).xyz; hd=vec4(skM*vec4(hd,0.)).xyz;
#endif
 vHd=normalMatrix*hd;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; varying vec3 vR; varying vec3 vHd; uniform sampler2D uGrain; uniform vec4 uK,uSock,uPat; uniform vec3 uPatC; uniform float uRoan; uniform vec3 uSunK,uSunC,uDust,uInA,uInG; float dnShade; float gDust;')
      .replace('#include <map_fragment>', `#include <map_fragment>
 { dnShade=texture2D(normalMap,vNormalMapUv).b*vM.y; float sk=1.-step(.5,vM.x); vec3 g1=texture2D(uGrain,vR.zy*2.3+vR.x*.7).rgb, g2=texture2D(uGrain,vec2(vR.z+vR.x,vR.y)*9.).rgb;
   float sh=vR.z>0.?(vR.x>0.?uSock.x:uSock.y):(vR.x>0.?uSock.z:uSock.w); float wh=smoothstep(.022,-.018,vR.y-sh+(g1.g-.5)*.10+(g2.b-.5)*.03)*step(.001,sh)*smoothstep(.095,.108,vR.y);
   float lum=dot(diffuseColor.rgb,vec3(.35)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.49,.43)*(.86+.3*g2.r),wh*sk);
   if(uPat.x>-5.||uRoan>0.){ float fl=texture2D(uGrain,vec2(vR.z*1.3+vR.x,vR.y*1.1)*14.).b*.6+texture2D(uGrain,(vR.zy+vR.x)*5.3).g*.4, pn=texture2D(uGrain,(vR.zy+vec2(vR.x*.9,vR.x*.35))*uPat.y+uPat.zw).r+(g1.g-.5)*.16+(fl-.5)*(.10+.5*uRoan)-.10*smoothstep(.95,.6,vR.y); float wm=smoothstep(uPat.x+.03,uPat.x-.03,pn), ro=uRoan*smoothstep(.555,.63,fl+.22*(g1.r-.5)+.10*smoothstep(1.1,.7,vR.y)); diffuseColor.rgb=mix(diffuseColor.rgb,uPatC*(.80+.4*g2.r),max(wm*(1.-.35*smoothstep(.60,.66,fl)),ro*.75)*sk*smoothstep(.10,.13,vR.y)); }
   gDust=uK.z*sk*clamp(smoothstep(uK.w,.05,vR.y)*(.25+.8*g1.r)+.16*g1.g*smoothstep(-.2,.9,normalize(vNormal).y+.3),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(.75+.4*g2.g),gDust*.62); diffuseColor.rgb*=mix(1.,.86+.28*g2.b,sk); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(uK.x+.25*gDust+.12*(1.-dnShade),.38,1.),.45,step(.2,vM.x)); roughnessFactor=mix(roughnessFactor,.08,step(.6,vM.x));')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n tbn[0]*=1./max(length(tbn[0]),1e-7); tbn[1]*=1./max(length(tbn[1]),1e-7);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); mapN.z=sqrt(max(.03,1.-dot(mapN.xy,mapN.xy))); mapN.xy*=normalScale; normal=normalize(tbn*mapN);')
      .replace('#include <aomap_fragment>', INFRAG + ` { float a=dnShade; reflectedLight.indirectDiffuse*=a*1.1; reflectedLight.indirectSpecular*=a*a; float k=.35+.65*smoothstep(.12,.62,a); vec3 Lw=normalize((viewMatrix*vec4(uSunK,0.)).xyz), Vv=normalize(vViewPosition);
   if(vM.x>.6){ k=1.; reflectedLight.indirectDiffuse*=1.6; vec3 Lv=normalize(Lw+vec3(0.,.5,.6)), Hv=normalize(Lv+Vv); reflectedLight.directSpecular+=uSunC*.45*pow(max(dot(normal,Hv),0.),220.); }
   reflectedLight.directDiffuse*=k; reflectedLight.directSpecular*=k*.35;
   if(vM.x<.1){ vec3 T=normalize(vHd-normal*dot(vHd,normal)+1e-5), H=normalize(Lw+Vv); float th=dot(normalize(T+normal*.10),H), nl=smoothstep(-.05,.45,dot(normal,Lw)), s1=pow(sqrt(max(0.,1.-th*th)),26.), tu=dot(T,vec3(0.,1.,0.)), s2=pow(sqrt(max(0.,1.-tu*tu)),6.)*max(0.,normal.y);
     vec3 cc=mix(vec3(1.),diffuseColor.rgb*2.2,.45); reflectedLight.directSpecular+=uSunC*cc*s1*nl*k*uK.y*.034*(1.-gDust); reflectedLight.indirectSpecular+=ambientLightColor*cc*s2*a*uK.y*.05*(1.-gDust);
     float rim=pow(1.-max(dot(normal,Vv),0.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*uSunC*rim*smoothstep(-.4,.6,dot(normal,Lw))*a*.10; } }`);
  };
  air(kit, m); m.customProgramCacheKey = () => 'westcoat'; return m;
}
// strands: grey picture tinted per animal; aM.x = 0 at the root, 1 at the tip
export function hairMaterial(kit, tex, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .72, metalness: 0, side: THREE.DoubleSide, alphaTest: .32, alphaToCoverage: true, envMap: kit.env.envMap || null, envMapIntensity: opt.env ?? .35 });
  const u = m.userData.u = { ...lightOf(kit, opt.indoor), uTime: kit.uTime, uWind: kit.uWind, uBr: { value: new THREE.Vector4(0, 1, 1, 1) }, uBreath: { value: 0 }, uA: { value: vec(opt.root ?? 0x14100d) }, uB: { value: vec(opt.tip ?? 0x2a1f17) }, uVary: { value: opt.vary || .36 }, uSeed: { value: opt.seed || 0 } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); 
    sh.vertexShader = VERT(sh.vertexShader).replace('attribute vec2 aM;', 'attribute vec2 aM; uniform float uSeed;').replace('#include <begin_vertex>', `#include <begin_vertex>
 vM=aM; vR=position; vHd=normalMatrix*vec3(0.,-1.,-.1); { float s=aM.x*aM.x*.045*uWind, p=uTime*1.7+uSeed*3.+position.z*3.+aM.y*2.; transformed+=vec3(sin(p)*.7+.5*sin(p*2.3+aM.y*6.),.12*sin(p*1.9),sin(p*.8+aM.y*4.)*.8)*s; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; varying vec3 vR; varying vec3 vHd; uniform vec3 uSunK,uSunC,uA,uB,uInA,uInG; uniform float uVary; float gS;')
      .replace('#include <map_fragment>', 'vec4 hx=texture2D(map,vMapUv); gS=hx.r; diffuseColor=vec4(mix(uA,uB,smoothstep(.1,1.,vM.x*.8+(hx.r-.5)*.5+(vM.y-.5)*.25))*(.12+2.1*hx.r*hx.r+.35*hx.r)*(1.+uVary*(vM.y-.5)),hx.a*(1.+.35*clamp(length(fwidth(vMapUv))*300.,0.,3.)));')
      .replace('#include <alphatest_fragment>', 'if(diffuseColor.a<.30) discard; diffuseColor.a=clamp((diffuseColor.a-.32)/max(fwidth(diffuseColor.a),.08)+.5,0.,1.);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); { vec3 vv=normalize(vViewPosition); float nv=dot(normal,vv); if(nv<0.) normal=normalize(normal-1.8*nv*vv); normal=normalize(normal+.25*(gS-.5)*vec3(1.,0.,0.)); } vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', INFRAG + ` { vec3 Lw=normalize((viewMatrix*vec4(uSunK,0.)).xyz), Vv=normalize(vViewPosition), T=normalize(vHd), H=normalize(Lw+Vv); float ao=mix(.55,1.,smoothstep(0.,.45,vM.x)); reflectedLight.indirectDiffuse*=ao; reflectedLight.directSpecular*=.15; reflectedLight.indirectSpecular*=.5; float a=dot(normalize(T+normal*(.12+.3*(gS-.5))),H), nl=smoothstep(-.3,.5,dot(normal,Lw)); reflectedLight.directSpecular+=uSunC*pow(sqrt(max(0.,1.-a*a)),50.)*nl*.035*ao*(.4+gS); reflectedLight.directDiffuse+=diffuseColor.rgb*uSunC*.08*smoothstep(.2,-.7,dot(Vv,Lw))*ao; }`);
  };
  air(kit, m); m.customProgramCacheKey = () => 'westhair'; return m;
}
// saddles, straps, harness: aM.x marks metal (.9) and cloth (.2)
export function tackMaterial(kit, map, nor, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nor, roughness: 1, metalness: 0, side: THREE.DoubleSide, envMap: kit.env.envMap || null, envMapIntensity: 1 }); if (opt.tint) m.color.set(opt.tint);
  const u = m.userData.u = { ...lightOf(kit, opt.indoor), uTime: kit.uTime, uWind: kit.uWind, uBr: { value: new THREE.Vector4(0, 1, 1, 1) }, uBreath: { value: 0 }, uDust: kit.uDust, uGrain: kit.uGrain };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); 
    sh.vertexShader = VERT(sh.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\n vM=aM; vR=position; vHd=vec3(0.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; varying vec3 vR; varying vec3 vHd; uniform vec3 uDust,uSunK,uSunC,uInA,uInG; uniform sampler2D uGrain; float dnShade;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n dnShade=texture2D(normalMap,vNormalMapUv).b*vM.y; { float g=texture2D(uGrain,vR.zy*5.+vR.x).r; diffuseColor.rgb=mix(diffuseColor.rgb,uDust,.05+.10*g); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x>.6?.38:(vM.x>.15?.95:.68);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.x>.6?.85:0.;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n tbn[0]*=1./max(length(tbn[0]),1e-7); tbn[1]*=1./max(length(tbn[1]),1e-7);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); mapN.z=sqrt(max(.03,1.-dot(mapN.xy,mapN.xy))); normal=normalize(tbn*mapN);')
      .replace('#include <aomap_fragment>', INFRAG + ' reflectedLight.indirectDiffuse*=dnShade; reflectedLight.indirectSpecular*=dnShade; { float k=.35+.65*smoothstep(.12,.62,dnShade); reflectedLight.directDiffuse*=k; reflectedLight.directSpecular*=k; }');
  };
  air(kit, m); m.customProgramCacheKey = () => 'westtack'; return m;
}

// Sun shadow on the ground: the animal is drawn from the sun into a small picture, and a patch that follows the ground shows it softly.
export class Shadow {
  constructor(kit, species, size, opt = {}) {
    this.kit = kit; this.res = opt.res || 256; this.size = size; const N = this.n = opt.grid || 20; this.rt = new THREE.WebGLRenderTarget(this.res, this.res, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.rt.texture.anisotropy = 2;
    const s = kit.uSun.value, g = new THREE.PlaneGeometry(1, 1, N, N).rotateX(-Math.PI / 2); g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    // skewed frame: a point p casts its shadow at p - sun * p.y / sun.y; the camera sees the ground plane straight on
    this.cam = new THREE.OrthographicCamera(-.5, .5, .5, -.5, -400, 400); this.cam.matrixAutoUpdate = false; this.sk = new THREE.Matrix4(); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.flat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    this.uni = { uMap: { value: this.rt.texture }, uOp: { value: opt.op ?? .62 }, uC: { value: new THREE.Color(.055, .06, .055) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: this.uni, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: 'varying vec2 q; varying float d; void main(){ q=uv; vec4 m=modelViewMatrix*vec4(position,1.); d=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying vec2 q; varying float d; uniform sampler2D uMap; uniform float uOp; uniform vec3 uC; void main(){ vec2 a=abs(q-.5)*2.; float e=(1.-smoothstep(.85,1.,max(a.x,a.y))); float s=texture2D(uMap,q).r*.42+texture2D(uMap,q,2.).r*.33+texture2D(uMap,q,3.5).r*.25; s=smoothstep(.02,.95,s); gl_FragColor=vec4(uC,s*e*uOp*exp(-d*.012)); }' }));
    this.mesh.name = 'animal-shadow'; this.mesh.renderOrder = 1; this.mesh.frustumCulled = false; kit.group.add(this.mesh); this.last = V(1e9, 0, 0); this.cx = this.cz = 0; this.cc = new THREE.Color();
  }
  // animals: list of {mesh, geoLow}; centre x,z of the patch on the ground
  draw(meshes, x, z, y, lift = .05) {
    const k = this.kit, r = k.ctx.renderer, s = k.uSun.value, kk = Math.min(8, 1.45 * Math.hypot(s.x, s.z) / Math.max(.1, s.y)), hl = Math.hypot(s.x, s.z) || 1, S = this.size * .72 + kk, g = k.env.floorH || k.env.groundH, sx = -s.x / s.y, sz = -s.z / s.y; x -= s.x / hl * kk * .5; z -= s.z / hl * kk * .5;
    if (Math.hypot(x - this.cx, z - this.cz) > .02 || this.first === undefined) { this.first = 1; this.cx = x; this.cz = z; const p = this.mesh.geometry.attributes.position, n = this.n + 1; for (let j = 0, i = 0; j < n; j++) for (let q = 0; q < n; q++, i++) { const X = x + (q / this.n - .5) * S, Z = z + (j / this.n - .5) * S; p.setXYZ(i, X, g(X, Z) + lift, Z); } p.needsUpdate = true; }
    // world -> clip: X = (x + sx*(y-gy) - cx)*2/S, Y = -(z + sz*(y-gy) - cz)*2/S  (row 0 of the patch is -z = top of the picture)
    const a = 2 / S; this.cam.projectionMatrix.set(a, a * sx, 0, -a * (x + sx * y), 0, -a * sz, -a, a * (z + sz * y), 0, 0, 0, 0, 0, 0, 0, 1); this.cam.projectionMatrixInverse.identity(); this.cam.matrixWorld.identity(); this.cam.matrixWorldInverse.identity();
    const old = r.getRenderTarget(), xr = r.xr.enabled, sh = r.shadowMap.autoUpdate, ca = r.getClearAlpha(); r.getClearColor(this.cc); r.xr.enabled = false; r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(true, false, false);
    const keep = []; for (const m of meshes) { keep.push([m, m.parent, m.material, m.geometry, m.frustumCulled]); m.updateMatrixWorld(true); m.material = this.flat; m.geometry = m.userData.low || m.geometry; m.frustumCulled = false; this.scene.children.push(m); for (const q of m.children) if (q.isSkinnedMesh && q.name === 'harness') { keep.push([q, q.parent, q.material, q.geometry, q.frustumCulled]); q.geometry = this.empty ||= new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)); q.material = this.flat; } else if (q.isSkinnedMesh) { keep.push([q, q.parent, q.material, q.geometry, q.frustumCulled]); q.frustumCulled = false; q.material = q.name.endsWith('hair') ? (this.kit.flatHair ||= new THREE.MeshBasicMaterial({ map: q.material.map, color: new THREE.Color(5, 5, 5), alphaTest: .3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false })) : this.flat; } }
    const ac = r.autoClear; r.autoClear = false; r.render(this.scene, this.cam); r.autoClear = ac; this.scene.children.length = 0; for (const [m, p, mt, ge, fc] of keep) { m.parent = p; m.material = mt; m.geometry = ge; m.frustumCulled = fc; }
    r.setRenderTarget(old); r.setClearColor(this.cc, ca); r.xr.enabled = xr;
  }
}

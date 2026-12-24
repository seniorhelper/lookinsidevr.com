// Shared pieces for the animals: model files, skin material (one shader program for every animal), ground shadows.
import * as THREE from 'three';
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const wob = (t, s) => Math.sin(t * .83 + s * 5.1) * .5 + Math.sin(t * 1.71 + s * 2.3) * .3 + Math.sin(t * 2.93 + s * 9.7) * .2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// small tileable pebble skin: rg = normal, b = height
function pebbles() {
  const N = 256, G = 15, d = new Uint8Array(N * N * 4), H = new Float32Array(N * N), r = rng(12), pt = []; for (let i = 0; i < G * G; i++) pt.push([.15 + .7 * r(), .15 + .7 * r(), r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * G, v = y / N * G, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, c = 0;
    for (let q = -1; q < 2; q++) for (let w = -1; w < 2; w++) { const p = pt[((j + w + G) % G) * G + (i + q + G) % G], k = Math.hypot(i + q + p[0] - u, j + w + p[1] - v); if (k < a) { b = a; a = k; c = p[2]; } else if (k < b) b = k; }
    H[y * N + x] = ss(0, .34, b - a) * (1 - .4 * a * a) * (.7 + .5 * c); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (X, Y) => H[((Y + N) % N) * N + (X + N) % N], dx = (g(x - 1, y) - g(x + 1, y)) * 2.2, dy = (g(x, y - 1) - g(x, y + 1)) * 2.2, l = 1 / Math.hypot(dx, dy, 1), k = (y * N + x) * 4; d[k] = 127.5 + 127.5 * dx * l; d[k + 1] = 127.5 + 127.5 * dy * l; d[k + 2] = 255 * cl(H[y * N + x]); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export class Kit {
  constructor(ctx, env) {
    const L = env.LIGHT; this.ctx = ctx; this.env = env; this.scene = ctx.scene; this.group = new THREE.Group(); this.group.name = 'dino-life'; this.scene.add(this.group);
    this.uSun = { value: V(...L.sunDir).normalize() }; this.uSunCol = { value: new THREE.Color(...L.sunColor).multiplyScalar(L.sunIntensity) }; this.uTime = env.uniforms.uTime; const U = env.U; if (U) this.place = { uShade: U.uShade, uShadeR: U.uShadeR, uSunFog: U.uSunFog, uMist: U.uMist }; else { const w = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); w.needsUpdate = true; this.place = { uShade: { value: w }, uShadeR: { value: new THREE.Vector4(0, 0, .001, 0) }, uSunFog: { value: new THREE.Color(1.1, 1.02, .82) }, uMist: { value: .24 } }; } this.detail = { value: pebbles() };
    this.base = env.base || '/assets/dino/life/'; this.loader = new THREE.TextureLoader(); this.failed = [];
  }
  tex(url, srgb) { return new Promise((ok, no) => this.loader.load(url, t => { t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; ok(t); }, undefined, no)); }
  async load(name) {
    try {
      const v = '?v=1', [meta, bin, map, nor] = await Promise.all([fetch(this.base + name + '.json' + v).then(r => r.json()), fetch(this.base + name + '.bin' + v).then(r => r.arrayBuffer()), this.tex(this.base + name + '-c.webp' + v, true), this.tex(this.base + name + '-n.jpg' + v, false)]);
      return new Species(this, name, meta, bin, map, nor);
    } catch (e) { this.failed.push(name); console.warn('[dino-life] could not load', name, e && e.message); return null; }
  }
}
const TYPES = { uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array };
export class Species {
  constructor(kit, name, meta, bin, map, nor) {
    this.kit = kit; this.name = name; this.meta = meta; this.info = meta.info; this.map = map; this.nor = nor; const g = k => { const [o, n, t] = meta.attr[k]; return new TYPES[t](bin, o, n); }, n = meta.verts;
    const q = g('p'), P = new Float32Array(n * 3), qn = g('n'), N = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { P[i * 3 + c] = meta.min[c] + q[i * 3 + c] / 65535 * meta.size[c]; N[i * 4 + c] = qn[i * 3 + c]; }
    const at = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), uv: new THREE.BufferAttribute(g('uv'), 2, true), skinIndex: new THREE.BufferAttribute(g('si'), 4), skinWeight: new THREE.BufferAttribute(g('sw'), 4, true), aM: new THREE.BufferAttribute(g('m'), 2, true) };
    const mid = V(meta.min[0] + meta.size[0] / 2, meta.min[1] + meta.size[1] / 2, meta.min[2] + meta.size[2] / 2); this.sphere = new THREE.Sphere(mid, Math.hypot(...meta.size) * .56);
    this.geo = meta.tris.map((_, i) => { const o = new THREE.BufferGeometry(); for (const k in at) o.setAttribute(k, at[k]); o.setIndex(new THREE.BufferAttribute(g('i' + i), 1)); o.boundingSphere = this.sphere.clone(); return o; });
    this.at = {}; for (const b of meta.bones) this.at[b[0]] = b.slice(2);
  }
  // a new animal: its own skeleton, shared geometry and textures
  make(opt = {}) {
    const B = {}, list = []; for (const [n, p, x, y, z] of this.meta.bones) { const b = new THREE.Bone(); b.name = n; const q = p ? this.at[p] : [0, 0, 0]; b.position.set(x - q[0], y - q[1], z - q[2]); b.userData.rest = b.position.clone(); B[n] = b; list.push(b); if (p) B[p].add(b); }
    const inv = list.map(b => new THREE.Matrix4().makeTranslation(-this.at[b.name][0], -this.at[b.name][1], -this.at[b.name][2])), m = new THREE.SkinnedMesh(this.geo[opt.lod || 0], skinMaterial(this.kit, this, opt)); m.name = this.name; m.add(list[0]); m.bind(new THREE.Skeleton(list, inv), new THREE.Matrix4()); m.bindMode = 'attached'; m.computeBoundingSphere = () => {}; m.boundingSphere = this.sphere.clone(); m.frustumCulled = true; m.scale.setScalar(opt.scale || 1); this.kit.group.add(m); return { mesh: m, B, sp: this };
  }
}
// the same mist as the scenery: thicker near the ground, warmer towards the sun
const FOG = `
#ifdef USE_FOG
 { float fd=length(vWp-cameraPosition), ff=1.-exp(-fogDensity*fogDensity*fd*fd); vec3 fv=(vWp-cameraPosition)/max(fd,.001); float low=exp(-max(vWp.y-.6,0.)*.16); ff=1.-(1.-ff)*(1.-uMist*low*(1.-exp(-max(fd-7.,0.)*.017))); float sg=max(dot(fv,uSunW),0.); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uSunFog,sg*sg*sg),ff); }
#endif`;
// opt: tint, rough (0..1), wet, breath: [z, y, length, height]
export function skinMaterial(kit, sp, opt) {
  const m = new THREE.MeshStandardMaterial({ map: sp.map, normalMap: sp.nor, roughness: 1, metalness: 0, side: THREE.DoubleSide, envMap: kit.env.envMap || null, envMapIntensity: opt.env ?? .9 }); m.color.set(opt.tint ?? 0xffffff); m.normalScale.setScalar(opt.bump ?? 1);
  const br = opt.breath || sp.info.breath || [0, 1, 1, 1], tile = sp.info.tile || .15, u = m.userData.u = { uDetail: { value: kit.detail.value }, uK: { value: new THREE.Vector4(sp.meta.mpu / tile, opt.detail ?? .5, opt.rough ?? .74, opt.rim ?? .22) }, uSunW: kit.uSun, uSunC: kit.uSunCol, uBr: { value: new THREE.Vector4(...br) }, uBreath: { value: 0 }, ...kit.place };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aM; varying vec2 vM; uniform vec4 uBr; uniform float uBreath; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vM=aM; { vec2 q=vec2((position.z-uBr.x)/uBr.z,(position.y-uBr.y)/uBr.w); transformed+=objectNormal*vec3(1.,.35,0.)*uBreath*exp(-dot(q,q)*2.)*(1.-aM.x); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; uniform sampler2D uDetail; uniform vec4 uK; uniform vec3 uSunW,uSunC; float dnShade; vec3 dnDet; uniform sampler2D uShade; uniform vec4 uShadeR; uniform vec3 uSunFog; uniform float uMist; varying vec3 vWp; float gSun;')
      .replace('#include <map_fragment>', `#include <map_fragment>
 dnShade=texture2D(normalMap,vNormalMapUv).b*vM.y; vec2 dq=vMapUv*uK.x; dnDet=texture2D(uDetail,dq).rgb; vec3 d2=texture2D(uDetail,dq*.31+.37).rgb; float sk=1.-step(.5,vM.x); dnDet.rg=(dnDet.rg-.5)*2.+(d2.rg-.5)*.9; diffuseColor.rgb*=mix(1.,.80+.34*dnDet.b,sk*uK.y); dnDet.rg*=sk;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(uK.z+.22*(1.-dnShade)-.10*dnDet.b,.38,1.),.40,vM.x*step(vM.x,.6)); roughnessFactor=mix(roughnessFactor,.55,step(.5,vM.x)); roughnessFactor=mix(roughnessFactor,.07,step(.6,vM.x));')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n tbn[0]*=1./max(length(tbn[0]),1e-7); tbn[1]*=1./max(length(tbn[1]),1e-7);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); mapN.z=sqrt(max(.03,1.-dot(mapN.xy,mapN.xy))); mapN.xy=mapN.xy*normalScale+dnDet.rg*uK.y; normal=normalize(tbn*mapN);')
      .replace('#include <aomap_fragment>', ' { vec2 gg=vWp.xz-uSunW.xz/uSunW.y*vWp.y; gSun=mix(mix(.16,1.,texture2D(uShade,clamp((gg-uShadeR.xy)*uShadeR.z+.5,0.,1.)).r),1.,smoothstep(7.,22.,vWp.y)); float a=dnShade; reflectedLight.indirectDiffuse*=a*1.25; reflectedLight.indirectSpecular*=a*a; float k=(.35+.65*smoothstep(.12,.62,a))*gSun; if(vM.x>.6){ k=max(k,.75); reflectedLight.indirectDiffuse*=2.2; vec3 Lv=normalize((viewMatrix*vec4(uSunW,0.)).xyz+vec3(0.,.5,.6)), Hv=normalize(Lv+normalize(vViewPosition)); reflectedLight.directSpecular+=uSunC*.55*pow(max(dot(normal,Hv),0.),180.); } reflectedLight.directDiffuse*=k; reflectedLight.directSpecular*=k; }')
      .replace('#include <opaque_fragment>', ` { vec3 L=normalize((viewMatrix*vec4(uSunW,0.)).xyz), Vv=normalize(vViewPosition); float ndl=dot(normal,L); vec3 oL=outgoingLight; outgoingLight+=diffuseColor.rgb*uSunC*.05*smoothstep(-.6,.2,ndl)*(1.-smoothstep(0.,.6,ndl))*dnShade; if(vM.x>.5&&vM.x<.6) outgoingLight+=diffuseColor.rgb*vec3(1.1,.82,.60)*uSunC*(.06+.17*smoothstep(.15,-.75,ndl)); float fr=pow(1.-max(dot(normal,Vv),0.),3.5); outgoingLight+=diffuseColor.rgb*uSunC*uK.w*fr*smoothstep(-.35,.7,ndl)*dnShade; outgoingLight=oL+(outgoingLight-oL)*gSun; }
#include <opaque_fragment>`).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', FOG + '\n#include <tonemapping_fragment>'); };
  m.customProgramCacheKey = () => 'dinoskin'; return m;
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
    this.mesh.name = 'dino-shadow'; this.mesh.renderOrder = 1; this.mesh.frustumCulled = false; kit.group.add(this.mesh); this.last = V(1e9, 0, 0); this.cx = this.cz = 0; this.cc = new THREE.Color();
  }
  // animals: list of {mesh, geoLow}; centre x,z of the patch on the ground
  draw(meshes, x, z, y, lift = .05) {
    const k = this.kit, r = k.ctx.renderer, s = k.uSun.value, S = this.size, g = k.env.groundH, sx = -s.x / s.y, sz = -s.z / s.y;
    if (Math.hypot(x - this.cx, z - this.cz) > .02 || this.first === undefined) { this.first = 1; this.cx = x; this.cz = z; const p = this.mesh.geometry.attributes.position, n = this.n + 1; for (let j = 0, i = 0; j < n; j++) for (let q = 0; q < n; q++, i++) { const X = x + (q / this.n - .5) * S, Z = z + (j / this.n - .5) * S; p.setXYZ(i, X, g(X, Z) + lift, Z); } p.needsUpdate = true; }
    // world -> clip: X = (x + sx*(y-gy) - cx)*2/S, Y = -(z + sz*(y-gy) - cz)*2/S  (row 0 of the patch is -z = top of the picture)
    const a = 2 / S; this.cam.projectionMatrix.set(a, a * sx, 0, -a * (x + sx * y), 0, -a * sz, -a, a * (z + sz * y), 0, 0, 0, 0, 0, 0, 0, 1); this.cam.projectionMatrixInverse.identity(); this.cam.matrixWorld.identity(); this.cam.matrixWorldInverse.identity();
    const old = r.getRenderTarget(), xr = r.xr.enabled, sh = r.shadowMap.autoUpdate, ca = r.getClearAlpha(); r.getClearColor(this.cc); r.xr.enabled = false; r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(true, false, false);
    const keep = []; for (const m of meshes) { keep.push([m, m.parent, m.material, m.geometry, m.frustumCulled]); m.updateMatrixWorld(true); m.material = this.flat; m.geometry = m.userData.low || m.geometry; m.frustumCulled = false; this.scene.children.push(m); }
    const ac = r.autoClear; r.autoClear = false; r.render(this.scene, this.cam); r.autoClear = ac; this.scene.children.length = 0; for (const [m, p, mt, ge, fc] of keep) { m.parent = p; m.material = mt; m.geometry = ge; m.frustumCulled = fc; }
    r.setRenderTarget(old); r.setClearColor(this.cc, ca); r.xr.enabled = xr;
  }
}

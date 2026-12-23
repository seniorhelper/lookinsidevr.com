// Materials for the garden animals. One lit program for bodies (skinned or herd), one for wings, one for fur shells,
// one for wing-motion fans, one for contact shadows. Sun, sky light and fog come from the scene.
import * as THREE from 'three';

// small tileable noise: r = fine grain, g = medium mottling, b = coarse mottling
export function detailTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), rnd = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(77);
  const grid = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const samp = (g, n, x, y) => { x = x * n / N; y = y * n / N; const x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const a = g[(y0 % n) * n + x0 % n], b = g[(y0 % n) * n + (x0 + 1) % n], c = g[((y0 + 1) % n) * n + x0 % n], e = g[((y0 + 1) % n) * n + (x0 + 1) % n]; return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy; };
  const G = [128, 64, 32, 16, 8].map(n => [grid(n), n]);
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) {
    const o = G.map(([g, n]) => samp(g, n, x, y));
    d[k] = 255 * (o[0] * .6 + o[1] * .4); d[k + 1] = 255 * (o[1] * .3 + o[2] * .45 + o[3] * .25); d[k + 2] = 255 * (o[3] * .5 + o[4] * .5); d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const HERD_PARS = /* glsl */`
#ifdef HERD
uniform sampler2D uBones; uniform vec4 uClipA, uClipB; uniform vec2 uBoneTex; // clip = first row, rows, -, -
attribute vec4 skinIndex; attribute vec4 skinWeight;
attribute vec4 iAnim; // phase A, phase B, weight of B, tint
mat4 herdM(float j, float v){ vec4 a=texture2D(uBones,vec2((j*3.+.5)/uBoneTex.x,v)), b=texture2D(uBones,vec2((j*3.+1.5)/uBoneTex.x,v)), c=texture2D(uBones,vec2((j*3.+2.5)/uBoneTex.x,v));
  return mat4(a.x,b.x,c.x,0., a.y,b.y,c.y,0., a.z,b.z,c.z,0., a.w,b.w,c.w,1.); }
mat4 herdPose(float v){ return herdM(skinIndex.x,v)*skinWeight.x + herdM(skinIndex.y,v)*skinWeight.y; }
#endif
`;
const HERD_BASE = /* glsl */`
#ifdef HERD
  mat4 herd=mat4(0.);
  if(iAnim.z<.999) herd+=herdPose((uClipA.x+.5+iAnim.x*uClipA.y)/uBoneTex.y)*(1.-iAnim.z);
  if(iAnim.z>.001) herd+=herdPose((uClipB.x+.5+iAnim.y*uClipB.y)/uBoneTex.y)*iAnim.z;
#endif
`;

// opt: { herd, fur, sss: color light that shines through, wrap, rim, grain (texture tiles per metre of model), rough, env }
export function bodyMaterial(S, src, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, vertexColors: true, metalness: opt.metal ?? 0, roughness: 1, side: opt.fur ? THREE.FrontSide : THREE.DoubleSide, envMap: S.envMap || null, envMapIntensity: opt.env ?? 1 });
  m.color.set(opt.color ?? 0xffffff); m.normalScale.setScalar(opt.bump ?? .7);
  if (opt.fur) { m.alphaTest = .5; m.alphaToCoverage = true; m.normalMap = null; }
  m.defines = { ...m.defines, ...(opt.herd ? { HERD: 1 } : {}), ...(opt.fur ? { FUR: 1 } : {}) };
  const u = m.userData.u = { uDetail: { value: S.detail }, uGrain: { value: new THREE.Vector4(opt.grain ?? 260, opt.grainAmt ?? .22, opt.rough ?? 1, opt.floor ?? .3) }, uSSS: { value: new THREE.Color(opt.sss ?? 0) }, uLook: { value: new THREE.Vector4(opt.wrap ?? 0, opt.rim ?? 0, opt.furLen ?? .001, opt.furDens ?? 7000) }, uBend: { value: opt.bend || 0 }, uSun: S.uSun, uSunCol: S.uSunCol, ...(opt.uniforms || {}) };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind, vBindN;\nuniform float uBend;\n#ifdef FUR\nattribute float aShell; varying float vShell; uniform vec4 uLook;\n#endif\n' + HERD_PARS)
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor=color*color;\n#ifdef HERD\n vColor*=iAnim.w;\n#endif')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + HERD_BASE + '#ifdef HERD\n objectNormal=mat3(herd)*objectNormal;\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 vBind=position; vBindN=normal;
#ifdef FUR
 vShell=aShell; transformed+=normal*(aShell*uLook.z)+vec3(-1.,-.25,0.)*uLook.z*.55*aShell*aShell;
#endif
#ifdef HERD
 transformed=(herd*vec4(transformed,1.)).xyz;
#endif`);
    const bend = ` if(uBend>0.){ float bw=1.-smoothstep(.02,.45,transformed.y/uBend); float an=transformed.z/uBend; vec3 bp=vec3(transformed.x,(uBend+transformed.y)*cos(an)-uBend,(uBend+transformed.y)*sin(an)); transformed=mix(transformed,bp,bw); }`;
    sh.vertexShader = opt.herd ? sh.vertexShader.replace('#include <project_vertex>', bend + '\n#include <project_vertex>') : sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + bend);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBind, vBindN; uniform sampler2D uDetail; uniform vec4 uGrain, uLook; uniform vec3 uSSS, uSun, uSunCol;
#ifdef FUR
varying float vShell;
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
#endif
float bugGrain;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 { vec3 q=vBind*uGrain.x, w=pow(abs(normalize(vBindN)),vec3(4.)); w/=w.x+w.y+w.z;
   vec3 g=texture2D(uDetail,q.zy).rgb*w.x+texture2D(uDetail,q.xz).rgb*w.y+texture2D(uDetail,q.xy).rgb*w.z;
   bugGrain=(g.r-.5)*.8+(g.g-.5)*.9; diffuseColor.rgb*=1.+(bugGrain+(g.b-.5)*.8)*uGrain.y*2.; }
#ifdef FUR
 { vec3 c=vBind*uLook.w, id=floor(c), r=h33(id); float d=length(fract(c)-.3-r*.4); float w=mix(.46,.10,vShell);
   diffuseColor.a = r.x*.55+.45 < vShell ? 0. : 1.-smoothstep(w*.75,w*1.25,d); vec3 fw=fwidth(vBind); float px=max(fw.x,max(fw.y,fw.z))*uLook.w; diffuseColor.a=mix(diffuseColor.a,1.-vShell*1.05,smoothstep(.30,.75,px)); diffuseColor.rgb*=mix(.42,1.25,vShell)*(.8+.4*r.y); }
#endif`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;
#ifdef USE_NORMALMAP
 roughnessFactor=texture2D(normalMap,vNormalMapUv).b;
#endif
 roughnessFactor=clamp(roughnessFactor*uGrain.z-bugGrain*.10,uGrain.w,1.);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef USE_NORMALMAP_TANGENTSPACE\n tbn[0]*=1./max(length(tbn[0]),1e-7); tbn[1]*=1./max(length(tbn[1]),1e-7);\n#endif')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0,0.); mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));'))
      .replace('#include <opaque_fragment>', `{ vec3 L=normalize((viewMatrix*vec4(uSun,0.)).xyz), V=normalize(vViewPosition);
 float ndl=dot(normal,L); float back=pow(clamp(dot(V,-normalize(L+normal*.35)),0.,1.),2.5);
 outgoingLight+=diffuseColor.rgb*uSunCol*(uSSS*(back*1.6+smoothstep(-.9,.4,ndl)*(1.-smoothstep(0.,.8,ndl))*.55) + uLook.x*smoothstep(-.7,.3,ndl)*(1.-smoothstep(.0,.7,ndl)));
 float fr=pow(1.-abs(dot(normal,V)),3.); outgoingLight+=diffuseColor.rgb*uSunCol*uLook.y*fr*(.35+.65*smoothstep(-.6,.6,ndl)); }
#include <opaque_fragment>`);
    if (opt.patch) opt.patch(sh);
  };
  const key = 'gbug' + (opt.herd ? 'H' : '') + (opt.fur ? 'F' : '') + (opt.key || ''); m.customProgramCacheKey = () => key;
  return m;
}

export function wingMaterial(S, src, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: opt.rough ?? .32, metalness: 0, envMap: S.envMap || null, envMapIntensity: opt.env ?? 1.3 });
  const u = m.userData.u = { uWing: { value: new THREE.Vector4(opt.alpha ?? 1, opt.veins ?? 0, 0, 0) }, uSun: S.uSun, uSunCol: S.uSunCol };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor=color*color;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uWing; uniform vec3 uSun,uSunCol;')
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition),L=normalize((viewMatrix*vec4(uSun,0.)).xyz); float f=1.-abs(dot(normal,V));
 vec3 film=.5+.5*cos(6.283*(vec3(0.,.33,.67)+f*1.7+vMapUv.x*3.)); outgoingLight+=film*(.05+.22*f*f)*uSunCol*.35; outgoingLight+=diffuseColor.rgb*uSunCol*pow(clamp(dot(V,-L),0.,1.),2.)*.8;
 diffuseColor.a=clamp(diffuseColor.a+f*f*.25,0.,.96)*uWing.x; }
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'gwing'; return m;
}

// Fast wings drawn as a soft, steady, see-through fan (the eye sees a blur, never a flicker).
// Geometry: x = 0..1 along the wing, y = -1..1 through the stroke. Instance matrix places the hinge; iFan = half stroke angle, length, opacity, tip dip
export function fanMesh(S, n) {
  const g = new THREE.InstancedBufferGeometry(), A = 20, R = 8, p = [], ix = [];
  for (let i = 0; i <= A; i++) for (let j = 0; j <= R; j++) p.push(j / R, i / A * 2 - 1, 0);
  for (let i = 0; i < A; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const fan = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); fan.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iFan', fan); g.setAttribute('iTint', tint);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: S.uTime, uSunCol: S.uSunCol, uSky: S.uSky },
    vertexShader: `attribute vec4 iFan; attribute vec3 iTint; varying vec2 q; varying float a; varying vec3 tint;
#include <common>
#include <fog_pars_vertex>
void main(){ q=position.xy; a=iFan.z; tint=iTint; float th=q.y*iFan.x, r=q.x*iFan.y; vec3 p=vec3(sin(th)*r, iFan.w*r*(q.y*q.y-.3)*.35, cos(th)*r);
 vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec2 q; varying float a; varying vec3 tint; uniform vec3 uSunCol,uSky; uniform float uTime;
#include <common>
#include <fog_pars_fragment>
void main(){ float ay=abs(q.y); float dens=.30+.55*smoothstep(.55,.93,ay); dens*=1.-smoothstep(.93,1.,ay);
 float chord=smoothstep(0.,.12,q.x)*(1.-smoothstep(.80+.1*(1.-ay),1.,q.x))*(.55+.45*smoothstep(.1,.7,q.x));
 float streak=.86+.14*sin(q.x*34.+sin(q.y*3.)*1.5);
 float al=dens*chord*streak*a*.72; if(al<.004) discard;
 gl_FragColor=vec4(tint*(uSky*.55+uSunCol*.17),al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
  const mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.userData = { fan, tint, used: 0 }; return mesh;
}

// All contact shadows of all animals: one instanced draw of soft dark ovals that lie on the surface.
export function shadowMesh(S, n) {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const op = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); op.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iOp', op);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uShade: S.uShade },
    vertexShader: `attribute float iOp; varying vec2 q; varying float o;
#include <fog_pars_vertex>
void main(){ q=uv*2.-1.; o=iOp; vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position,1.); mvPosition.xyz*=max(.5,1.-.08/length(mvPosition.xyz)); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec2 q; varying float o; uniform vec3 uShade;
#include <fog_pars_fragment>
void main(){ float r=dot(q,q); float a=o*pow(max(0.,1.-r),1.6);
#ifdef USE_FOG
 a*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
#endif
 if(a<.004) discard; gl_FragColor=vec4(uShade,a); }` });
  const mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.userData = { op, used: 0, n }; return mesh;
}

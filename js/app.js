// LookInsideVR ride engine v6 â€” seated, hands-free, recliner-ready, comfort-first. World contract: WORLD-API.md
import * as THREE from 'three';
// ?v= cache key: bump it in ALL places together (play/index.html: app.js, play.css and the modulepreload links; here: the
// imports below and the world import; js/fx/pod.js: its decor.js import). A module loaded under two URLs runs twice.
import { WORLDS, WORLD_LIST } from './worlds.js?v=8.0.1';
import { buildDecor, buildGuide, softMat, ENV, NOISE } from './decor.js?v=8.0.1';
import { createGame } from './game/game.js?v=8.0.1';
import { buildPod } from './fx/pod.js?v=8.0.1';
import { createSfx } from './fx/sfx.js?v=8.0.1';

const params = new URLSearchParams(location.search);
// v2 realism worlds live in js/worlds/<id>/world.js (see WORLD-API.md). ?classic=1 forces the v1 tube.
// ?w= is only used after it matches a known id (it ends up in an import path and on the page)
const W_RAW = (params.get('w') || 'body').toLowerCase(), W_META = WORLD_LIST.find(w => w.id === W_RAW) || null;
const WORLD_ID = W_META ? W_META.id : '';
let WORLD = (W_META && WORLDS[WORLD_ID]) || null, hasV2 = false, loadFail = '';
// Two looks of one ride (WORLD_LIST entries with `look`): the start card shows a switch, menus list the ride once, and the choice is remembered.
// Pairs belong together by their page. The key of the first pair (the ocean) keeps its old name so nobody loses a saved choice.
const lookKey = page => page === '/inside-the-ocean/' ? 'liv-ocean-look' : 'liv-look-' + page.replace(/[^a-z]/g, '');
const looksOf = page => WORLD_LIST.filter(w => w.look && w.page === page);
const lookPick = page => { const L = looksOf(page); let v = null; try { v = localStorage.getItem(lookKey(page)); } catch (e) {} return L.some(w => w.id === v) ? v : L[0].id; };
const LOOKS = W_META && W_META.look ? looksOf(W_META.page) : [];
const lookURL = id => '/play/?w=' + id + (params.get('mode') === 'mission' ? '&mode=mission' : '');
const rememberLook = id => { try { localStorage.setItem(lookKey(WORLD_LIST.find(w => w.id === id).page), id); } catch (e) {} };
document.querySelectorAll('a[data-look]').forEach(a => { const w = WORLD_LIST.find(x => x.id === a.dataset.look) || WORLD_LIST.find(x => x.id === 'reef'); a.href = '/play/?w=' + lookPick(w.page); });
if (W_META && W_META.look) {
  document.getElementById('look').hidden = false;
  document.querySelectorAll('#look [data-w]').forEach((b, i) => { if (LOOKS[i]) b.dataset.w = LOOKS[i].id; });   // the two buttons always read Realistic, Cartoon
  document.querySelectorAll('#look [data-w]').forEach(b => { const on = b.dataset.w === WORLD_ID; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.addEventListener('click', () => { rememberLook(b.dataset.w); if (!on) location.href = lookURL(b.dataset.w); }); });
}
// start card: an honest message and the other worlds, then stop (used for an unknown id, a world still being built, no WebGL)
function haltCard(title, body) {
  document.title = title + ' â€” LookInsideVR';
  document.getElementById('world-name').textContent = title; document.getElementById('world-blurb').textContent = body;
  const l = document.getElementById('loading'); if (l) l.hidden = true;
  document.querySelector('#overlay .row').hidden = true; document.querySelector('#overlay .modes').hidden = true; document.getElementById('back-btn').hidden = true;
  document.getElementById('overlay').hidden = false;
  return new Promise(() => {});   // never resolves: nothing else on this page should run
}
// start the big downloads now, while the modules are still loading (same files the world asks for in build)
const PRELOAD = { ant: { fetch: ['ant_lod0.bin', 'ant_lod1.bin', 'ant_lod2.bin', 'queen_lod0.bin', 'ant_hair.bin'], image: ['ant_col.png', 'ant_nrm.png', 'sand_a.png', 'sand_n.png', 'soil_a.png', 'soil_n.png'] } };
if (PRELOAD[WORLD_ID] && !params.has('classic')) for (const as of ['fetch', 'image']) PRELOAD[WORLD_ID][as].forEach(f => {
  const l = document.createElement('link'); l.rel = 'preload'; l.as = as; l.crossOrigin = 'anonymous'; l.href = `/assets/${WORLD_ID}/${f}`; document.head.appendChild(l); });
if (!W_META) await haltCard('World not found', 'There is no world with that name. Please pick one of the worlds below.');
if (!params.has('classic') || !WORLD) {
  try { const m = await import(`./worlds/${WORLD_ID}/world.js?v=8.0.1`); WORLD = { ...(WORLD || {}), ...m.default }; hasV2 = true; }
  catch (e) { console.warn('[liv] no v2 module for', WORLD_ID, WORLD ? '- using classic' : '', e && e.message);
    // a missing file reads "failed to fetch / import"; anything else (a syntax error in the module) is a real load failure
    if (!/fetch|import|module script/i.test(String(e && e.message))) loadFail = String(e && e.name || 'Error'); }
}
if (!WORLD) {   // e.g. ?w=guineapig before its module ships: say so honestly, never show another world's facts under this title
  await (loadFail ? haltCard('This world could not load', 'Something went wrong while loading it. Please try again later, or pick one of the other worlds below.')
    : haltCard('This world is still being built', 'It is not ready to ride yet. Please pick one of the other worlds below.'));
}
if (!WORLD.particles) WORLD.particles = [];
WORLD.gradient = WORLD.gradient || [[0, '#888888'], [1, '#888888']];
WORLD.membrane = WORLD.membrane ?? 0x222222;
WORLD.audio = { whoosh: 500, drone: 55, ...(WORLD.audio || {}) };
let quality = 1;   // declared before WORLD.build so ctx.quality is readable during build
const MENU = WORLD_LIST.filter(w => !w.look || w.id === lookPick(w.page));   // a ride with two looks once, in the look the rider last chose
const NEXT_RIDE = MENU[(MENU.findIndex(w => w === W_META || (w.look && w.page === W_META.page)) + 1) % MENU.length];
{ const nr = document.getElementById('next-ride'); if (nr && NEXT_RIDE) { const a = document.createElement('a'); a.href = '/play/?w=' + NEXT_RIDE.id; a.textContent = NEXT_RIDE.short;
  nr.textContent = 'Next ride: '; nr.appendChild(a); nr.hidden = false; } }
document.title = WORLD.name + ' â€” LookInsideVR';

/* ---------------- settings (saved per viewer) ---------------- */
// vig: comfort frame (edge vignette). It was never actually drawn before v3 (a comment had swallowed the line that added it),
// so it now defaults to Off to keep the ride looking the way it was approved; riders can turn it on in settings.
const DEFAULTS = { speed: 0, vig: 0, turn: 1, particles: 1, narrate: 0, auto: 0, tour: 0, view: 0, sound: 1 };
let S = { ...DEFAULTS };
// prefers-reduced-motion: a first-time rider who asked their device for less motion starts with the Light comfort frame (still changeable)
try { if (!localStorage.getItem('liv-settings') && matchMedia('(prefers-reduced-motion: reduce)').matches) S.vig = 1; } catch (e) {}
try { S = { ...S, ...JSON.parse(localStorage.getItem('liv-settings') || '{}') }; } catch (e) {}
S.view = 0;   // every visit starts in "My eyes"
const saveSettings = () => { try { localStorage.setItem('liv-settings', JSON.stringify(S)); } catch (e) {} };
const SPEEDS = [1.1, 2.0, 3.2];            // meters per second: Gentle / Cruise / Quick
const SPEED_NAMES = ['Gentle', 'Cruise', 'Quick'];
const FRAME_BASE = [0.0, 0.45, 0.85];      // comfort frame strength
const TURN_RATE = [2.4, 1.1];              // how fast the view follows path turns
const DISP = { organic: 0.9, fiber: 0.45, lava: 1.1, circuit: 0 }[WORLD.pattern];
const WET = { organic: 0.75, fiber: 0.15, lava: 0.3, circuit: 0.55 }[WORLD.pattern];

/* ---------------- renderer / scene ---------------- */
const canvas = document.getElementById('c');
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { console.warn('[liv] WebGL unavailable', e && e.message); return null; } })();
if (!renderer) await haltCard('3D graphics are turned off', 'This browser could not start WebGL, which the ride needs. Try another browser, turn on hardware acceleration, or update your graphics driver.');
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');
renderer.xr.cameraAutoUpdate = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;   // three r160 default; v1 relies on it too
if (WORLD.ownsScene) {
  // v2 only: filmic tone mapping. v1 uses MeshBasic/Points materials that would shift under ACES, so classic stays NoToneMapping.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = WORLD.exposure ?? 1;
}

const scene = new THREE.Scene();
const fogColor = new THREE.Color(WORLD.fog);
scene.background = fogColor.clone();
scene.fog = new THREE.FogExp2(fogColor, WORLD.fogDensity);
ENV.uFog.value.copy(fogColor); ENV.uFogD.value = WORLD.fogDensity;

// flat screens only (XR sets its own projection): tall phones widen the view so the panels fit side to side; very wide screens narrow it a little
const flatFov = a => a < 1 ? Math.max(72, Math.min(105, 2 * Math.atan(Math.tan(Math.PI / 6) / a) * 180 / Math.PI)) : Math.min(72, 2 * Math.atan(Math.tan(52 * Math.PI / 180) / a) * 180 / Math.PI);
const camera = new THREE.PerspectiveCamera(flatFov(innerWidth / innerHeight), innerWidth / innerHeight, 0.05, WORLD.far ?? 400);   // WORLD.far: optional draw distance (m)
// rig = moves along the route. seat = recliner offset so "forward" is wherever you chose to look.
// view = the camera boom: (0,0,0) for "My eyes", up and back for "Behind me". It carries the seat and all UI, so menus stay in front of the eyes.
const rig = new THREE.Group(), view = new THREE.Group(), seat = new THREE.Group(); scene.add(rig); rig.add(view); view.add(seat); seat.add(camera);
const uiAnchor = new THREE.Group(); view.add(uiAnchor);

/* ---------------- path ---------------- */
// Optional route graph (WORLD.segments + WORLD.junctions, see WORLD-API.md "Route graph"): the rider follows one
// segment at a time and picks a branch at each junction. Without segments the classic single closed loop runs unchanged.
const GRAPH = Array.isArray(WORLD.segments) && WORLD.segments.length > 0;
const wrap = u => ((u % 1) + 1) % 1;
const SEGS = [], SEG_IX = {};
let curve, L, frames, P;
const N = 3000;
if (GRAPH) {
  let off = 0;
  WORLD.segments.forEach((d, k) => {
    const c = new THREE.CatmullRomCurve3(d.points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const len = c.getLength(), n = Math.max(16, Math.ceil(len / 0.25)), fr = c.computeFrenetFrames(n, false), pts = [];
    for (let i = 0; i <= n; i++) pts.push(c.getPointAt(i / n));
    SEGS.push({ id: d.id, k, def: d, curve: c, len, off, n, P: pts, T: fr.tangents, NN: fr.normals, next: -1, pred: -1, junction: d.junction || null, label: d.label || d.id });
    SEG_IX[d.id] = k; off += len;
  });
  L = off;
  const J = WORLD.junctions || {};
  SEGS.forEach(s => {
    if (s.junction) { const j = J[s.junction]; if (!j || !j.choices || !j.choices.length) throw new Error('[liv] junction ' + s.junction + ' has no choices');
      j.choices.forEach(c => { if (!(c.seg in SEG_IX)) throw new Error('[liv] junction ' + s.junction + ': unknown segment ' + c.seg); c.k = SEG_IX[c.seg]; }); }
    else s.next = s.def.next in SEG_IX ? SEG_IX[s.def.next] : SEGS.findIndex(o => o.def.start) >= 0 ? SEGS.findIndex(o => o.def.start) : 0;
  });
  SEGS.forEach(s => { s.pred = SEGS.findIndex(o => (!o.junction && o.next === s.k) || (o.junction && J[o.junction].choices.some(c => c.k === s.k))); });
  // ctx.curve stays usable for simple lookups: it walks the global coordinate (segments laid end to end)
  curve = { getLength: () => L, getPointAt: (u, t = new THREE.Vector3()) => { const f = mkF(); frameAt(u, f); return t.copy(f.pos); } };
} else {
  curve = new THREE.CatmullRomCurve3(WORLD.path().map(p => new THREE.Vector3(...p)), true, 'centripetal');
  L = curve.getLength();
  frames = curve.computeFrenetFrames(N, true);
  P = []; for (let i = 0; i <= N; i++) P.push(curve.getPointAt(i / N));
}
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
// frame at metres x along one route segment (clamped to its ends)
function segFrame(s, x, out) {
  const f = Math.max(0, Math.min(1, x / s.len)) * s.n, i = Math.floor(f), k = f - i, j = Math.min(i + 1, s.n);
  out.pos.lerpVectors(s.P[i], s.P[j], k);
  out.T.lerpVectors(s.T[i], s.T[j], k).normalize();
  out.N.lerpVectors(s.NN[i], s.NN[j], k).normalize();
  out.B.crossVectors(out.T, out.N).normalize();
  return out;
}
function segOfGlobal(x) { for (let k = 0; k < SEGS.length; k++) if (x < SEGS[k].off + SEGS[k].len) return SEGS[k]; return SEGS[SEGS.length - 1]; }
function frameAt(u, out) {
  if (GRAPH) { const x = wrap(u) * L, s = segOfGlobal(x); return segFrame(s, x - s.off, out); }
  const f = wrap(u) * N, i = Math.floor(f), k = f - i, j = Math.min(i + 1, N);
  out.pos.lerpVectors(P[i], P[j], k);
  out.T.lerpVectors(frames.tangents[i], frames.tangents[j], k).normalize();
  out.N.lerpVectors(frames.normals[i], frames.normals[j], k).normalize();
  out.B.crossVectors(out.T, out.N).normalize();
  return out;
}
const mkF = () => ({ pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() });
const arcDist = (ua, ub) => { const d = Math.abs(wrap(ua) - wrap(ub)); return Math.min(d, 1 - d) * L; };

function gradientTexture(stops) {
  const w = 256, data = new Uint8Array(w * 4);
  for (let x = 0; x < w; x++) {
    const u = x / (w - 1); let a = stops[0], b = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) if (u >= stops[s][0] && u <= stops[s + 1][0]) { a = stops[s]; b = stops[s + 1]; break; }
    const k = b[0] === a[0] ? 0 : (u - a[0]) / (b[0] - a[0]);
    const c = new THREE.Color(a[1]).lerp(new THREE.Color(b[1]), k).convertLinearToSRGB();
    data[x * 4] = c.r * 255; data[x * 4 + 1] = c.g * 255; data[x * 4 + 2] = c.b * 255; data[x * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, w, 1); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const gradTex = gradientTexture(WORLD.gradient);
const colorAtU = (() => { const img = gradTex.image.data; return (u, out) => { const x = Math.round(wrap(u) * 255) * 4; return out.setRGB(img[x] / 255, img[x + 1] / 255, img[x + 2] / 255, THREE.SRGBColorSpace); }; })();

/* ---------------- wall shader: bumpy, wet, lit by your own headlamp ---------------- */
const wallVert = `
varying vec3 vPos; varying vec3 vN; varying vec3 vLocal; varying float vU; varying vec2 vUv;
uniform float uA; uniform float uB; uniform float uTime; uniform float uPulse; uniform float uDisp; uniform float uIsTube; uniform float uLen;
uniform vec3 uHoleA; uniform vec3 uHoleB; uniform float uHoleR;
${NOISE}
void main(){
  vUv=uv; vU=mix(uA,uB,uv.x); vLocal=position;
  vec4 wp0=modelMatrix*vec4(position,1.0);
  float n=n3(wp0.xyz*0.22)+0.5*n3(wp0.xyz*0.6);
  float w = uIsTube>0.5 ? smoothstep(0.0,0.05,uv.x)*smoothstep(1.0,0.95,uv.x)
                        : smoothstep(uHoleR*1.15,uHoleR*2.4,min(distance(position,uHoleA),distance(position,uHoleB)));
  float beat = uPulse*(0.5+0.5*sin(uTime*7.33 - vU*uLen*0.45));
  vec3 p = position + normal*((n*uDisp + beat*0.07)*w);
  vec4 wp=modelMatrix*vec4(p,1.0); vPos=wp.xyz; vN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const wallFrag = `
varying vec3 vPos; varying vec3 vN; varying vec3 vLocal; varying float vU; varying vec2 vUv;
uniform sampler2D uGrad; uniform float uTime; uniform int uPattern; uniform vec3 uFog; uniform float uFogD; uniform float uLen; uniform vec3 uAccent;
uniform float uIsTube; uniform vec3 uHoleA; uniform vec3 uHoleB; uniform float uHoleR; uniform float uWet;
${NOISE}
vec3 bump(vec3 N, vec3 p, float h, float k){ vec3 dpx=dFdx(p), dpy=dFdy(p); float hx=dFdx(h), hy=dFdy(h);
  vec3 r1=cross(dpy,N), r2=cross(N,dpx); float det=dot(dpx,r1); vec3 g=(hx*r1+hy*r2)*sign(det); return normalize(abs(det)*N - k*g); }
void main(){
  if(uIsTube<0.5 && (distance(vLocal,uHoleA)<uHoleR || distance(vLocal,uHoleB)<uHoleR)) discard;
  vec3 base = texture2D(uGrad, vec2(fract(vU),0.5)).rgb;
  vec3 p = vPos; float d = length(cameraPosition - p); vec3 V = (cameraPosition - p)/d;
  vec3 N = -normalize(vN);
  vec2 st = uIsTube>0.5 ? vec2(vU*uLen, vUv.y) : vec2(vLocal.z, atan(vLocal.y,vLocal.x)/6.2832+0.5);
  vec3 alb; vec3 emis = vec3(0.0); float h;
  if(uPattern==0){ // living tissue: soft mottling, darker vein network, tiny cell texture
    float n=fbm(p*0.4+vec3(uTime*0.02)); float v=pow(1.0-abs(2.0*n3(p*0.42+7.0)-1.0),10.0); float c=n3(p*2.6);
    alb=base*(0.62+0.6*n); alb=mix(alb, base*vec3(0.45,0.16,0.22), v*0.55); alb+=uAccent*0.04*c; h=n*1.3+v*0.25+c*0.12;
  } else if(uPattern==1){ // wood and plant fiber running along the vessel
    float f=n3(vec3(st.x*0.35, st.y*70.0, 1.0)); float f2=n3(vec3(st.x*1.5, st.y*210.0, 3.0)); float n=n3(p*0.5);
    alb=base*(0.62+0.38*f+0.18*f2+0.12*n); h=f+0.45*f2;
  } else if(uPattern==2){ // dark crust with slowly shifting glowing cracks
    float n=fbm(p*0.3+vec3(0.0,uTime*0.03,0.0)); float c=pow(1.0-abs(2.0*n-1.0),16.0);
    alb=vec3(0.16,0.12,0.11)*(0.5+1.0*n3(p*2.0))+base*0.12; emis=uAccent*c*1.6+base*c*0.5; h=n*1.5-c*0.8;
  } else { // circuit board: solder mask, traces, slow signals sliding along them
    // calm version (v1 'flashing wall' fix): thin grid lines fade out with distance so they can't shimmer/moire,
    // and signal pulses are long, slow and dim (well under 1 brightness change per second even at Quick speed)
    vec2 g=abs(fract(vec2(st.x*0.25, st.y*12.0))-0.5); float far=1.0-smoothstep(6.0,22.0,d);
    float line=(1.0-smoothstep(0.0,0.05,min(g.x,g.y)))*(0.35+0.65*far);
    float sig=smoothstep(0.55,1.0,sin(st.x*0.25-uTime*0.5))*line*far;
    alb=base*(0.75+0.25*n3(p*3.0)); alb=mix(alb,uAccent*0.8,line*0.5); emis=uAccent*(line*0.06+sig*0.3); h=line*0.2;
  }
  N = bump(N, p, h, 0.55);
  float nv = max(dot(N,V),0.0);
  float att = 1.0/(1.0+d*d*0.012);
  vec3 col = alb*(0.3 + (0.22+0.95*nv)*att*1.3);
  col += vec3(pow(nv,48.0))*uWet*att*1.1;
  col += alb*pow(1.0-nv,3.0)*0.22 + emis;
  float fog = 1.0-exp(-uFogD*uFogD*d*d);
  gl_FragColor = vec4(mix(col,uFog,fog),1.0);
  #include <colorspace_fragment>
}`;
const PATTERN = { organic: 0, fiber: 1, lava: 2, circuit: 3 }[WORLD.pattern];
const R = WORLD.tubeRadius;
const wallMat = (a, b, isTube, holeA, holeB) => new THREE.ShaderMaterial({
  uniforms: { uA: { value: a }, uB: { value: b }, uGrad: { value: gradTex }, uTime: ENV.uTime, uPattern: { value: PATTERN }, uPulse: { value: WORLD.pulse ? 1 : 0 },
    uFog: ENV.uFog, uFogD: ENV.uFogD, uLen: { value: L }, uAccent: { value: new THREE.Color(WORLD.accent) }, uDisp: { value: DISP }, uWet: { value: WET },
    uIsTube: { value: isTube ? 1 : 0 }, uHoleA: { value: holeA || new THREE.Vector3(0, 0, 999) }, uHoleB: { value: holeB || new THREE.Vector3(0, 0, 999) }, uHoleR: { value: R * 1.02 } },
  vertexShader: wallVert, fragmentShader: wallFrag, side: THREE.BackSide });

/* ---------------- tube segments + chambers ---------------- */
class SubCurve extends THREE.Curve {
  constructor(a, b) { super(); this.a = a; this.b = b; }
  getPoint(t, target = new THREE.Vector3()) { return curve.getPointAt(wrap(this.a + (this.b - this.a) * t), target); }
}
// stops are evenly spaced unless the world gives its own stops[i].u (0..1, ascending along the path)
const stops = WORLD.stops.map((s, i) => ({ ...s, i, u: typeof s.u === 'number' ? wrap(s.u) : (i + 0.5) / WORLD.stops.length }));
const decorUpdates = [], cullables = [], glows = [];
stops.forEach(s => { s.Rc = s.radius || WORLD.chamberRadius; s.du = (s.Rc * 0.86) / L; });
// route graph: each stop sits on a segment (stops[i].seg + .at metres, or .t 0..1); .u becomes its global coordinate
const segStops = SEGS.map(() => []);
if (GRAPH) stops.forEach(s => {
  const g = SEGS[SEG_IX[s.seg]]; if (!g) throw new Error('[liv] stop ' + s.i + ' has no valid seg');
  s.segK = g.k; s.at = Math.max(0, Math.min(g.len, typeof s.at === 'number' ? s.at : (s.t ?? 0.5) * g.len)); s.u = (g.off + s.at) / L;
  segStops[g.k].push(s);
});
segStops.forEach(l => l.sort((a, b) => a.at - b.at));

/* ---------------- route graph runtime (only used when GRAPH) ---------------- */
const JUNC = WORLD.junctions || {};
const chosen = {};                  // junction id -> segment index picked for the next pass (cleared once you leave it)
const taken = {};                   // junction id -> { segIndex: true } branches already ridden this session
let rSeg = GRAPH ? Math.max(0, SEGS.findIndex(s => s.def.start)) : 0, rS = 0, prevSeg = -1, stopPtr = 0;
let blendOn = false, blendLen = 10; const blendP = new THREE.Vector3(), blendT = new THREE.Vector3();
// default branch: the junction's default, but a branch you have not ridden yet goes first, so every lap shows something new
function defaultChoice(jid) {
  const j = JUNC[jid], d = j.default || 0, n = j.choices.length, t = taken[jid] || {};
  if (j.rotate !== false) for (let q = 0; q < n; q++) { const c = j.choices[(d + q) % n]; if (!t[c.k]) return (d + q) % n; }
  return d;
}
function nextSegK(k, forLook) {
  const s = SEGS[k]; if (!s.junction) return s.next;
  if (chosen[s.junction] !== undefined) return chosen[s.junction];
  return JUNC[s.junction].choices[forLook ? (JUNC[s.junction].default || 0) : defaultChoice(s.junction)].k;
}
const _rf = { pos: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), B: new THREE.Vector3() };
// position on segment k at metres s, including the soft blend off the previous segment's end direction (no kink, no snap)
function routeFrame(k, s, out) {
  segFrame(SEGS[k], s, out);
  if (blendOn && k === rSeg && s < blendLen) {
    const w = s / blendLen, e = w * w * (3 - 2 * w);
    tmpA.copy(blendP).addScaledVector(blendT, s); out.pos.lerp(tmpA, 1 - e);
    out.T.lerp(blendT, 1 - e).normalize(); out.B.crossVectors(out.T, out.N).normalize();
  }
  return out;
}
// where is "d metres ahead (or behind, d<0) of the rider" along the route actually being ridden
const relOut = { k: 0, s: 0 };
function relSeg(d, out = relOut) {
  let k = rSeg, s = rS + d, guard = 0;
  while (s > SEGS[k].len && guard++ < 20) { s -= SEGS[k].len; k = nextSegK(k, false); }
  while (s < 0 && guard++ < 20) { const p = (k === rSeg && prevSeg >= 0) ? prevSeg : SEGS[k].pred; if (p < 0) { s = 0; break; } k = p; s += SEGS[k].len; }
  out.k = k; out.s = s; return out;
}
function relFrame(d, out) { relSeg(d); return routeFrame(relOut.k, relOut.s, out); }
function enterSeg(k) {
  const old = SEGS[rSeg];
  segFrame(old, old.len, _rf); blendP.copy(_rf.pos); blendT.copy(_rf.T); blendOn = true; blendLen = Math.min(12, Math.max(5, SEGS[k].len * 0.25));
  if (old.junction) { (taken[old.junction] = taken[old.junction] || {})[k] = true; delete chosen[old.junction]; }
  prevSeg = rSeg; rSeg = k; stopPtr = 0;
}
function graphNextStop() {   // next stop still ahead on the current segment, or -1
  const l = segStops[rSeg]; while (stopPtr < l.length && l[stopPtr].at < rS - 0.5) stopPtr++;
  return stopPtr < l.length ? l[stopPtr].i : -1;
}
function graphUpcomingStop() {   // next stop ahead along the route (looks through the following segments)
  const here = graphNextStop(); if (here >= 0) return here;
  let k = rSeg; for (let g = 0; g < SEGS.length + 2; g++) { k = nextSegK(k, false); if (segStops[k].length) return segStops[k][0].i; }
  return 0;
}
const routeAPI = GRAPH ? {
  segs: SEGS, index: SEG_IX, junctions: JUNC, chosen,
  get seg() { return rSeg; }, get s() { return rS; }, get prev() { return prevSeg; },
  next: k => nextSegK(k, false), frame: (k, s, out) => segFrame(SEGS[k], s, out),
  rel: (d, out) => relSeg(d, out || { k: 0, s: 0 }), relFrame: (d, out) => relFrame(d, out)
} : null;
if (!WORLD.ownsScene) {
for (let i = 0; i < stops.length; i++) {
  const a = stops[i], b = stops[(i + 1) % stops.length];
  const ua = a.u + a.du, ub = (b.u - b.du) + (i === stops.length - 1 ? 1 : 0);
  const geo = new THREE.TubeGeometry(new SubCurve(ua, ub), Math.max(40, Math.round((ub - ua) * L / 1.1)), R, WORLD.radial || 18, false);
  const mesh = new THREE.Mesh(geo, wallMat(ua, ub, true)); mesh.frustumCulled = false; scene.add(mesh);
  cullables.push({ obj: mesh, test: u => { let d = wrap(u) - ua; if (d < -0.5) d += 1; return d * L > -80 && (d - (ub - ua)) * L < 80; } });
}
const fr = mkF();
const rimMat = softMat(WORLD.rim, { gloss: 0.5, rimAmt: 0.5 });
stops.forEach(s => {
  frameAt(s.u, fr);
  const holder = new THREE.Group(), g = new THREE.Group(); holder.add(g); g.position.copy(fr.pos);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.N, fr.B, fr.T)); g.updateMatrixWorld(true);
  // openings where the vessel really enters and leaves, so you can see the tunnel ahead
  const holes = [-1, 1].map(sd => {
    const uh = s.u + sd * s.Rc / L; frameAt(uh, fr);
    const local = g.worldToLocal(fr.pos.clone()).normalize().multiplyScalar(s.Rc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, 0.3, 12, 48), rimMat);
    rim.position.copy(g.localToWorld(local.clone().multiplyScalar(Math.sqrt(s.Rc * s.Rc - R * R) / s.Rc)));
    rim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fr.T); holder.add(rim); return local;
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(s.Rc, 56, 40), wallMat(s.u, s.u, false, holes[0], holes[1])); shell.frustumCulled = false; g.add(shell);
  const d = buildDecor(s.gen, { R: s.Rc, tubeR: R, pal: s.pal, seed: s.i * 97 + 13, opts: s.opts });
  g.add(d.group); if (d.update) decorUpdates.push({ f: d.update, holder });
  scene.add(holder); s.group = holder; cullables.push({ obj: holder, test: u => arcDist(u, s.u) < 85 });
});
(WORLD.events || []).forEach((ev, k) => {
  frameAt(ev.u, fr); const g = new THREE.Group(); g.position.copy(fr.pos);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.N, fr.B, fr.T));
  const d = buildDecor(ev.gen, { R, tubeR: R, pal: ev.pal, seed: 500 + k });
  g.add(d.group); if (d.update) decorUpdates.push({ f: d.update, holder: g }); scene.add(g); cullables.push({ obj: g, test: u => arcDist(u, ev.u) < 60 });
});
} // end classic scene
// v2 world module builds its own scene (sets, materials, lights, effects). Contract: WORLD-API.md
let worldHooks = null, ctx = null, game = null, viewMode = 0;
// ctx.game works during build, before the game layer and its panels exist: early targets are queued and handed over
const earlyTargets = [], qualityFns = [];
const sfx = createSfx({ THREE, camera });
let loadDone = () => {}, loadTick = () => new Promise(r => setTimeout(r, 0)), loadProgress = () => {};
const gameAPI = { target(obj, o) { if (game) game.target(obj, o); else earlyTargets.push([obj, o]); }, get mode() { return game ? game.mode : 'explore'; }, get score() { return game ? game.score : 0; } };
if (WORLD.ownsScene && WORLD.build) {
  const load = document.getElementById('loading'), fill = document.getElementById('load-fill'), pct = document.getElementById('load-pct'), playBtn = document.getElementById('play-screen');
  let shown = 0;
  loadProgress = f => { f = Math.max(shown, Math.min(1, +f || 0)); shown = f; if (fill) fill.style.width = (f * 100).toFixed(1) + '%'; if (pct) pct.textContent = Math.round(f * 100) + '%'; };
  const progress = f => loadProgress(Math.min(1, +f || 0) * 0.9);   // the last tenth is the engine's warm-up
  loadDone = () => { loadProgress(1); if (load) load.hidden = true; };
  if (load) load.hidden = false; if (playBtn) playBtn.disabled = true; progress(0);
  document.getElementById('world-name').textContent = WORLD.name; document.getElementById('world-blurb').textContent = WORLD.blurb || '';
  const _pv2 = new THREE.Vector2();
  const tick = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 50); });
  loadTick = tick;
  await tick();   // let the "Building your world" card paint before heavy work starts
  try {
    ctx = { THREE, scene, camera, rig, renderer, curve, L, R, frameAt, mkF, wrap, arcDist, stops, ENV, softMat, params,
      pmrem: new THREE.PMREMGenerator(renderer), progress, tick, toneMappingSet: true, get quality() { return quality; }, route: routeAPI, sfx: sfx.api,
      game: gameAPI, onQuality(fn) { if (typeof fn === 'function') qualityFns.push(fn); }, get view() { return viewMode ? 'behind' : 'eyes'; },   // v3
      get riderS() { try { return riderS; } catch (e) { return 0; } },                      // metres along the path
      get beat() { try { return beatN + beatT / BEAT; } catch (e) { return 0; } },          // heartbeats since start, same clock as the heartbeat sound
      get pointScale() { const xc = renderer.xr.isPresenting ? renderer.xr.getCamera().cameras[0] : null; const c = xc || camera;   // px per unit for Points size (per eye in XR)
        return c.projectionMatrix.elements[5] * (xc ? xc.viewport.w : renderer.getDrawingBufferSize(_pv2).y) / 2; } };
    worldHooks = (await WORLD.build(ctx)) || {};
  } catch (e) {
    console.error('[liv] world build failed', e);
    if (WORLDS[WORLD_ID]) { location.replace(location.pathname + '?classic=1&w=' + WORLD_ID); await new Promise(() => {}); }
    document.getElementById('world-name').textContent = 'This world could not load';
    document.getElementById('world-blurb').textContent = 'Something went wrong while building it. Please try another world below.';
    if (load) load.hidden = true; document.querySelector('#overlay .row').hidden = true;
    await new Promise(() => {});
  }
  progress(1);
  (worldHooks.cullables || []).forEach(c => cullables.push(c));
}
scene.traverse(o => { if (o.userData.glow) glows.push(o); });

/* ---------------- flowing particles ---------------- */
const particleSets = [];
function discProfile(size, steps) {
  const pts = []; const hh = r => Math.sqrt(Math.max(0, 1 - r * r)) * (0.21 + 2.0 * r * r - 1.12 * r ** 4) * 0.5;
  for (let i = 0; i <= steps; i++) { const r = i / steps; pts.push(new THREE.Vector2(r * size, hh(r) * size)); }
  for (let i = steps; i >= 0; i--) { const r = i / steps; pts.push(new THREE.Vector2(r * size + 0.0001, -hh(r) * size)); }
  return pts;
}
function particleGeo(type, size) {
  if (type === 'rbc') return new THREE.LatheGeometry(discProfile(size, 10), 16);   // true biconcave disc
  if (type === 'box') return new THREE.BoxGeometry(size, size, size);
  if (type === 'ico') return new THREE.IcosahedronGeometry(size, 0);
  if (type === 'drop') { const g = new THREE.SphereGeometry(size, 14, 10); g.scale(1, 1.25, 1); return g; }
  return new THREE.SphereGeometry(size, 12, 8);
}
const particleMat = def => softMat(def.colorByU ? 0xffffff : (def.color || 0xffffff), { gloss: def.type === 'rbc' ? 0.5 : 0.4, shine: 28, rim: def.colorByU ? 0xff5a5a : (def.color || 0xffffff),
  rimAmt: def.colorByU ? 0.3 : 0.55, emis: (def.emissiveIntensity || 0) >= 1 ? 0.9 : 0.04, opacity: def.opacity || 1, flat: def.type === 'box' || def.type === 'ico' });
const WINDOW_BACK = 28, WINDOW_FWD = 70, WINDOW = WINDOW_BACK + WINDOW_FWD;
function buildParticles() {
  particleSets.forEach(ps => { scene.remove(ps.mesh); ps.mesh.geometry.dispose(); ps.mesh.material.dispose(); });
  particleSets.length = 0;
  WORLD.particles.forEach(def => {
    const count = Math.round(def.count * (S.particles ? 1 : 0.4));
    const mesh = new THREE.InstancedMesh(particleGeo(def.type, def.size), particleMat(def), count); mesh.frustumCulled = false;
    const items = [];
    for (let i = 0; i < count; i++) {
      items.push({ d: Math.random() * WINDOW - WINDOW_BACK, r: R * (0.34 + Math.random() * 0.5), a: Math.random() * Math.PI * 2,
        v: 0.85 + Math.random() * 0.35, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).normalize(), ang: Math.random() * 6, sp: 0.3 + Math.random() * 0.7 });
      mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    scene.add(mesh); particleSets.push({ def, mesh, items, full: count });
  });
  applyQuality();
}
function applyQuality() { particleSets.forEach(ps => ps.mesh.count = Math.min(ps.full, Math.max(8, Math.round(ps.full * quality)))); glows.forEach(g => g.visible = quality > 0.5);
  qualityFns.forEach(f => { try { f(quality); } catch (e) {} }); }
const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), ps3 = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3(), pcol = new THREE.Color(), pf = mkF();
function updateParticles(dt, riderS, flow) {
  particleSets.forEach(set => {
    const { def, mesh, items } = set, n = mesh.count;
    for (let i = 0; i < n; i++) {
      const it = items[i];
      it.d += (flow * it.v * (def.flowMul ?? 1) - riderVel) * dt;
      if (it.d < -WINDOW_BACK) it.d += WINDOW; else if (it.d > WINDOW_FWD) it.d -= WINDOW;
      const u = (riderS + it.d) / L; if (GRAPH) relFrame(it.d, pf); else frameAt(u, pf);
      const rr = Math.abs(it.d) < 4.5 ? Math.max(it.r, R * 0.78) : it.r;   // clear bubble around the rider
      pp.copy(pf.pos).addScaledVector(pf.N, Math.cos(it.a) * rr).addScaledVector(pf.B, Math.sin(it.a) * rr);
      it.ang += it.sp * dt; pq.setFromAxisAngle(it.spin, it.ang); pm.compose(pp, pq, ps3); mesh.setMatrixAt(i, pm);
      if (def.colorByU) { colorAtU(u, pcol); mesh.setColorAt(i, pcol); }
    }
    mesh.instanceMatrix.needsUpdate = true; if (def.colorByU && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
}
/* ---------------- comfort frame: a soft cell-membrane edge, measured in viewing angle ---------------- */
const frameMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
  uniforms: { uStrength: { value: 0.4 }, uColor: { value: new THREE.Color(WORLD.membrane) }, uTime: ENV.uTime },
  vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `varying vec3 vDir; uniform float uStrength; uniform vec3 uColor; uniform float uTime;
  void main(){ vec3 dd=normalize(vDir); float ang=acos(clamp(-dd.z,-1.0,1.0));
    float inner=mix(1.05,0.5,uStrength); float a=smoothstep(inner, inner+0.26, ang);
    float az=atan(dd.y,dd.x); float wob=0.5+0.25*sin(az*9.0+uTime*0.4)+0.25*sin(az*23.0-uTime*0.3);
    gl_FragColor=vec4(uColor*(0.5+0.4*wob), a*clamp(uStrength*1.3,0.0,0.97));
    #include <colorspace_fragment>
  }` });
// Only the band of the sphere that can ever be tinted is drawn (0.5 to 1.6 rad off the view axis), so the centre of view costs no fill.
const comfortFrame = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 10, 0, Math.PI * 2, 0.5, 1.1).rotateX(-Math.PI / 2), frameMat);
comfortFrame.renderOrder = 5;   // below the UI (10/20) so menus and buttons are never dimmed by the frame
comfortFrame.frustumCulled = false; comfortFrame.visible = false; camera.add(comfortFrame);
/* view-change fade: a dark shell around the eyes, eased up and down (never a hard cut) */
const fadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.BackSide });
const fadeShell = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), fadeMat); fadeShell.renderOrder = 3000; fadeShell.frustumCulled = false; fadeShell.visible = false; camera.add(fadeShell);

/* ---------------- gaze reticle with dwell ring ---------------- */
const DWELL = 1.1;
const reticleMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
  uniforms: { uProg: { value: 0 }, uHover: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform float uProg; uniform float uHover;
  void main(){ vec2 p=vUv*2.0-1.0; float r=length(p); float ang=atan(-p.x,p.y)/6.2831853+0.5;
    float dot_ = 1.0-smoothstep(0.12,0.18,r);
    float ring = smoothstep(0.62,0.68,r)*(1.0-smoothstep(0.86,0.92,r));
    float filled = step(ang, uProg);
    vec3 col = mix(vec3(1.0), vec3(0.2,1.0,0.85), filled);
    float a = max(dot_*0.95, ring*(uHover>0.5 ? (0.35+0.65*filled) : 0.0));
    gl_FragColor=vec4(col,a); }` });
const reticle = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.06), reticleMat);
reticle.position.z = -2; reticle.scale.setScalar(2 / 1.4); reticle.renderOrder = 1000; camera.add(reticle);
let retDist = 2, pickDist = 2;   // the reticle rides at the depth of what you look at, so it never doubles against a panel

/* ---------------- canvas UI ---------------- */
const interactives = [], uiTex = [];
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Inter, Arial, sans-serif';
function canvasPanel(wM, hM, pxW, pxH) {
  const cv = document.createElement('canvas'); cv.width = pxW; cv.height = pxH;
  const ctx = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
  mesh.renderOrder = 10; uiTex.push(tex);
  return { cv, ctx, tex, mesh };
}
function wrapText(ctx, text, x, y, maxW, lh, maxLines = 99) {
  const words = text.split(' '); let line = ''; let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = words[i]; if (++lines >= maxLines) return y; }
    else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const ACC = WORLD.uiAccent;
const UIK = 2;   // button canvases are drawn at 2x (720 px per metre) so labels stay crisp in the headset
class Button {
  constructor(label, w, h, onSelect) {
    this.label = label; this.onSelect = onSelect; this.hover = false; this.selected = false;
    this.p = canvasPanel(w, h, Math.round(w * 360 * UIK), Math.round(h * 360 * UIK)); this.grow = 1;
    this.mesh = this.p.mesh; this.mesh.renderOrder = 20; this.mesh.userData.button = this; this.draw(); interactives.push(this);
  }
  setLabel(l) { if (l !== this.label) { this.label = l; this.draw(); } }
  draw() {
    const { ctx, cv } = this.p; const W = cv.width / UIK, H = cv.height / UIK; ctx.setTransform(UIK, 0, 0, UIK, 0, 0);
    ctx.clearRect(0, 0, W, H);
    rr(ctx, 4, 4, W - 8, H - 8, 8);
    ctx.fillStyle = this.selected ? ACC : (this.hover ? '#ffffff' : 'rgba(255,255,255,0.92)'); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = this.hover ? ACC : 'rgba(20,30,50,0.25)'; ctx.stroke();
    ctx.fillStyle = this.selected ? '#ffffff' : '#132036';
    let fs = Math.round(H * 0.42); ctx.font = `700 ${fs}px ${FONT}`;
    while (ctx.measureText(this.label).width > W - 24 && fs > 10) { fs -= 2; ctx.font = `700 ${fs}px ${FONT}`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(this.label, W / 2, H / 2 + 2);
    this.p.tex.needsUpdate = true;
  }
  setHover(h) { if (h !== this.hover) { this.hover = h; this.draw(); } }   // the size change is eased in the main loop (no pop)
  setSelected(s) { if (s !== this.selected) { this.selected = s; this.draw(); } }
}

/* info panel */
const info = canvasPanel(1.7, 0.98, 1360, 784);
info.mesh.position.set(0, 0.12, -2.05);
const infoButtons = new THREE.Group();
// The fact card sits in a small dock. In the realistic worlds it opens beside the animal or room, never on top of it: to the left in a headset or on a wide screen, above on a phone held upright.
const REAL_LOOK = ['garden', 'reef', 'cave', 'guineapig', 'dino', 'pyramid', 'west', 'whale', 'hive'].includes(WORLD_ID);
const infoDock = new THREE.Group(), infoSlab = new THREE.Group(); infoDock.add(infoSlab); infoSlab.add(info.mesh, infoButtons); uiAnchor.add(infoDock);
function dockInfo(side) {
  const tall = side && !renderer.xr.isPresenting && innerWidth / innerHeight < 0.85;
  infoDock.rotation.set(tall ? 0.42 : 0, side && !tall ? 0.52 : 0, 0, 'YXZ'); infoSlab.position.set(0, 0, side && !tall ? -0.95 : 0);
}
function layoutRow(group, buttons, y, z, gap = 0.04) {
  group.clear();
  const total = buttons.reduce((s, b) => s + b.mesh.geometry.parameters.width, 0) + gap * (buttons.length - 1);
  let x = -total / 2;
  buttons.forEach(b => { const w = b.mesh.geometry.parameters.width; b.mesh.position.set(x + w / 2, y, z); x += w + gap; group.add(b.mesh); });
}
function drawInfo({ kicker, title, body, footer, page }) {
  const { ctx, cv } = info; const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  rr(ctx, 6, 6, W - 12, H - 12, 18); ctx.fillStyle = 'rgba(250,252,255,0.96)'; ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = ACC; ctx.stroke();
  ctx.fillStyle = ACC; ctx.fillRect(6, 6, W - 12, 16);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ACC; ctx.font = `800 34px ${FONT}`; ctx.fillText((kicker || '').toUpperCase(), 60, 92);
  ctx.fillStyle = '#0f1b2e'; ctx.font = `800 64px ${FONT}`; let y = wrapText(ctx, title || '', 60, 168, W - 120, 70, 2);
  ctx.fillStyle = '#1d2b44'; ctx.font = `500 48px ${FONT}`; y = wrapText(ctx, body || '', 60, y + 30, W - 120, 62, 6);
  if (footer) { ctx.fillStyle = '#5a3fa8'; ctx.font = `italic 600 36px ${FONT}`; wrapText(ctx, footer, 60, H - 92, W - 260, 44, 2); }
  if (page) { ctx.textAlign = 'right'; ctx.fillStyle = '#6b7890'; ctx.font = `700 32px ${FONT}`; ctx.fillText(page, W - 60, H - 48); }
  info.tex.needsUpdate = true;
}
// panels ease in over a quarter second instead of popping (hide is immediate, so state and panel never disagree)
const appearing = [];
const setOpacity = (root, k) => root.traverse(o => { const m = o.material; if (m && m.isMeshBasicMaterial && m.transparent) m.opacity = k; });
function appear(obj) { let a = appearing.find(x => x.obj === obj); if (!a) appearing.push(a = { obj, t: 0 }); a.t = 0; setOpacity(obj, 0); }
function appearTick(dt) { for (let i = appearing.length - 1; i >= 0; i--) { const a = appearing[i]; a.t += dt; const k = Math.min(1, a.t / 0.25); setOpacity(a.obj, k * k * (3 - 2 * k)); if (k >= 1) appearing.splice(i, 1); } }
function showInfo(v) { if (v && !info.mesh.visible) { appear(info.mesh); appear(infoButtons); } info.mesh.visible = v; infoButtons.visible = v; guide.visible = v && !REAL_LOOK; if (v) dockInfo(REAL_LOOK && state === 'stop'); }

/* toast: short messages that float above your view. They ease in and out, and always close by themselves. */
const toastP = canvasPanel(1.0, 0.24, 1000, 240); toastP.mesh.position.set(0, 0.8, -1.9); toastP.mesh.visible = false; uiAnchor.add(toastP.mesh);
const factP = canvasPanel(1.15, 0.39, 1300, 440); factP.mesh.position.set(0, 0.86, -1.9); factP.mesh.visible = false; uiAnchor.add(factP.mesh);   // taller: a title plus a fact of up to three lines
let toastT = 0, toastAge = 0, toastTitle = '', toastMesh = toastP.mesh;
const TOAST_MAX = 10;   // secs is clamped so no caller can make one linger
function raiseToast(mesh, title, secs) {
  const other = mesh === toastP.mesh ? factP.mesh : toastP.mesh; other.visible = false;
  toastAge = mesh.visible ? Math.max(toastAge, 0.25) : 0;   // replacing a toast that is already up never dips its brightness
  toastMesh = mesh; mesh.visible = true; toastT = Math.min(TOAST_MAX, Math.max(0.5, secs)); toastTitle = title;
}
function hideToast() { toastT = 0; toastP.mesh.visible = false; factP.mesh.visible = false; }
function toast(title, sub = '', secs = 4) {
  const { ctx, cv } = toastP; ctx.clearRect(0, 0, cv.width, cv.height); rr(ctx, 4, 4, cv.width - 8, cv.height - 8, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = ACC; ctx.stroke(); ctx.textAlign = 'center';
  let fs = 64; ctx.font = `800 ${fs}px ${FONT}`; while (ctx.measureText(title).width > cv.width - 60 && fs > 30) { fs -= 4; ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.fillStyle = '#0f1b2e'; ctx.fillText(title, cv.width / 2, sub ? 104 : 142);
  if (sub) { fs = 38; ctx.font = `600 ${fs}px ${FONT}`; while (ctx.measureText(sub).width > cv.width - 60 && fs > 22) { fs -= 2; ctx.font = `600 ${fs}px ${FONT}`; } ctx.fillStyle = '#33415c'; ctx.fillText(sub, cv.width / 2, 172); }
  toastP.tex.needsUpdate = true; raiseToast(toastP.mesh, title, secs);
}
function factToast(title, body = '', secs = 7) {
  const { ctx, cv } = factP, W = cv.width, H = cv.height; ctx.clearRect(0, 0, W, H); rr(ctx, 4, 4, W - 8, H - 8, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = ACC; ctx.stroke(); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  let fs = 60; ctx.font = `800 ${fs}px ${FONT}`; while (ctx.measureText(title).width > W - 80 && fs > 30) { fs -= 4; ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.fillStyle = '#0f1b2e'; ctx.fillText(title, W / 2, 96);
  fs = 42; ctx.font = `600 ${fs}px ${FONT}`; while (fs > 28 && ctx.measureText(body).width > (W - 90) * 2.8) { fs -= 2; ctx.font = `600 ${fs}px ${FONT}`; }
  ctx.fillStyle = '#33415c'; wrapText(ctx, body, W / 2, 96 + fs * 1.75, W - 90, fs * 1.28, 3);
  factP.tex.needsUpdate = true; raiseToast(factP.mesh, title, secs);
}

/* guide character */
const guide = buildGuide(WORLD.guide);
if (WORLD.ownsScene) guide.traverse(o => { if (o.material) o.material.toneMapped = false; });
guide.position.set(-1.12, 0.42, -1.95); uiAnchor.add(guide);

/* HUD bar: glance down to use it (easy from a recliner) */
const hud = new THREE.Group(); hud.position.set(0, -0.62, -1.25); hud.rotation.x = -0.55; uiAnchor.add(hud);
const hudPlay = new Button('Pause', 0.24, 0.1, () => togglePause());
const hudSpeed = new Button('Speed: ' + SPEED_NAMES[S.speed], 0.32, 0.1, () => { S.speed = (S.speed + 1) % 3; saveSettings(); syncSettingsUI(); });
const hudSettings = new Button('Settings', 0.26, 0.1, () => { if (state === 'lap') endLap(true); else openSettings(); });
const hudMap = new Button('Map', 0.17, 0.1, () => setMap(!mapPanel.mesh.visible));
const hudView = new Button('View', 0.18, 0.1, () => setView(viewMode ? 0 : 1));
const hudCenter = new Button('Recenter', 0.26, 0.1, () => startRecenter());
let exitArm = 0, exitNeedLeave = false;   // exit takes two separate looks, so a resting gaze can never end the ride
const hudExit = new Button('Exit', 0.22, 0.1, () => { if (exitArm > 0 && !exitNeedLeave) exitRide(); else if (exitArm <= 0) { exitArm = 6; exitNeedLeave = true; hudExit.setLabel('Look again'); hudExit.setSelected(true); } });
layoutRow(hud, [hudPlay, hudSpeed, hudSettings, hudMap, hudView, hudCenter, hudExit], 0, 0, 0.025);

/* map panel */
// route-graph worlds may ask for a bigger, sharper map: WORLD.map.panel = [widthM, heightM], WORLD.map.px = [w, h]
const MAP_M = GRAPH && WORLD.map.panel ? WORLD.map.panel : [0.95, 0.95], MAP_PX = GRAPH && WORLD.map.px ? WORLD.map.px : [640, 640];
const mapPanel = canvasPanel(MAP_M[0], MAP_M[1], MAP_PX[0], MAP_PX[1]);
mapPanel.mesh.position.set(1.5, 0.12, -1.6); mapPanel.mesh.rotation.y = -0.6; mapPanel.mesh.visible = false; uiAnchor.add(mapPanel.mesh);
if (GRAPH) { mapPanel.tex.anisotropy = 8; mapPanel.mesh.position.set(1.45, 0.16, -1.55); }
// The map can never trap the rider: it has its own gaze button, it closes when any panel opens or the ride continues,
// and it closes by itself after MAP_SECS no matter what.
const MAP_SECS = 20; let mapLife = 0, mapTimer = 0;
const btnMapClose = new Button('Close map', 0.34, 0.1, () => setMap(false));
btnMapClose.mesh.position.set(0, -MAP_M[1] / 2 - 0.07, 0.012); mapPanel.mesh.add(btnMapClose.mesh);
function setMap(v) { v = !!v; if (v && !mapPanel.mesh.visible) appear(mapPanel.mesh); mapPanel.mesh.visible = v; hudMap.setSelected(v); mapTimer = 0; mapKey = ''; mapLife = v ? MAP_SECS : 0; }
// graph map: the chart is drawn only when the route changes; a glowing "you are here" marker mesh slides over it every frame
let mapKey = '', mapMarker = null; const mapXY = [0.5, 0.5];
if (GRAPH) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  const gr = c.createRadialGradient(128, 128, 10, 128, 128, 126); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,240,120,1)');
  gr.addColorStop(0.32, 'rgba(255,200,40,0.9)'); gr.addColorStop(0.6, 'rgba(255,170,0,0.35)'); gr.addColorStop(1, 'rgba(255,150,0,0)');
  c.fillStyle = gr; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.lineWidth = 10; c.strokeStyle = '#1b1b1b'; c.beginPath(); c.arc(128, 128, 46, 0, 7); c.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  mapMarker = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  mapMarker.renderOrder = 12; mapPanel.mesh.add(mapMarker);
  const lc = document.createElement('canvas'); lc.width = 512; lc.height = 112; const l = lc.getContext('2d');
  rr(l, 4, 4, 504, 104, 22); l.fillStyle = '#ffd23a'; l.fill(); l.lineWidth = 6; l.strokeStyle = '#1b1b1b'; l.stroke();
  l.fillStyle = '#1b1b1b'; l.font = `900 64px ${FONT}`; l.textAlign = 'center'; l.textBaseline = 'middle'; l.fillText('YOU ARE HERE', 256, 60);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.044), new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  lab.renderOrder = 13; lab.position.set(0, 0.075, 0.001); mapMarker.add(lab); mapMarker.userData.lab = lab;
}
function placeMapMarker(t) {
  const s = SEGS[rSeg]; WORLD.map.pos(s.id, Math.max(0, Math.min(1, rS / s.len)), mapXY);
  mapMarker.position.set((mapXY[0] - 0.5) * MAP_M[0], (0.5 - mapXY[1]) * MAP_M[1], 0.002);
  const k = 1 + 0.12 * Math.sin(t * 4.2); mapMarker.scale.set(k, k, 1); mapMarker.userData.lab.scale.set(1 / k, 1 / k, 1);   // slow gentle pulse, small area
  mapMarker.userData.lab.position.y = mapXY[1] < 0.12 ? -0.075 : 0.075;
}
function drawMap(u) {
  if (GRAPH) {
    let key = SEGS[rSeg].id; for (const j in chosen) key += '|' + j + ':' + chosen[j];
    if (key !== mapKey) {
      mapKey = key; const sel = { seg: SEGS[rSeg].id, prev: prevSeg >= 0 ? SEGS[prevSeg].id : null, chosen: {}, next: SEGS[nextSegK(rSeg, false)].id };
      for (const j in chosen) sel.chosen[j] = SEGS[chosen[j]].id;
      const { ctx, cv } = mapPanel; ctx.clearRect(0, 0, cv.width, cv.height); WORLD.map.draw(ctx, cv.width, cv.height, sel); mapPanel.tex.needsUpdate = true;
    }
    return;
  }
  const { ctx, cv } = mapPanel; const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H); rr(ctx, 4, 4, W - 8, H - 8, 16); ctx.fillStyle = 'rgba(250,252,255,0.94)'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = ACC; ctx.stroke();
  ctx.fillStyle = '#0f1b2e'; ctx.font = `800 34px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('Where you are', 30, 56);
  ctx.save(); ctx.translate(40, 80); const s = W - 80; WORLD.map.draw(ctx, s, H - 120);
  const pts = WORLD.map.route; ctx.strokeStyle = ACC; ctx.lineWidth = 5; ctx.setLineDash([10, 8]); ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p[0] * s, p[1] * (H - 120)) : ctx.moveTo(p[0] * s, p[1] * (H - 120))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  stops.forEach((st, i) => { const m = WORLD.map.stops[i]; if (!m) return; ctx.fillStyle = i === currentStop ? ACC : '#1d2b44'; ctx.beginPath(); ctx.arc(m[0] * s, m[1] * (H - 120), 9, 0, 7); ctx.fill(); });
  const n = stops.length; const f = wrap(u) * n - 0.5; const i0 = ((Math.floor(f) % n) + n) % n, i1 = (i0 + 1) % n, k = f - Math.floor(f);
  const a = WORLD.map.stops[i0], b = WORLD.map.stops[i1]; if (!a || !b) { ctx.restore(); mapPanel.tex.needsUpdate = true; return; }
  const mx = (a[0] + (b[0] - a[0]) * k) * s, my = (a[1] + (b[1] - a[1]) * k) * (H - 120);
  ctx.fillStyle = '#ff2d6f'; ctx.beginPath(); ctx.arc(mx, my, 15, 0, 7); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.restore();
  mapPanel.tex.needsUpdate = true;
}

/* ---------------- audio (all generated in code) ---------------- */
let AC = null, master, whooshGain;
function startAudio() {
  if (AC) { if (AC.state === 'suspended' && !audioHeld) AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = S.sound ? 0.55 : 0; master.connect(AC.destination); sfx.attach(AC, master);
  const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  let last = 0; for (let i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 3; }
  const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = WORLD.audio.whoosh;
  whooshGain = AC.createGain(); whooshGain.gain.value = 0.25; src.connect(lp).connect(whooshGain).connect(master); src.start();
  [1, 1.5].forEach((m, i) => { const o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = WORLD.audio.drone * m; const g = AC.createGain(); g.gain.value = (i ? 0.02 : 0.05) * (WORLD.audio.droneVol ?? 1); o.connect(g).connect(master); o.start(); });
}
const applySound = () => { if (AC) master.gain.setTargetAtTime(S.sound ? 0.55 : 0, AC.currentTime, 0.12); };   // eased, so turning sound off never clicks
let audioHeld = false;   // suspended because the tab / headset view is hidden
function audioPause(v) { audioHeld = v; if (!AC) return; try { v ? AC.suspend() : AC.resume(); } catch (e) {} }
function tone(freq, dur, vol = 0.2, type = 'sine', slide = 0) {
  if (!AC) return; const t = AC.currentTime; const o = AC.createOscillator(); const g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
let beatT = 0, beatN = 0, sparkT = 0; const BEAT = 0.857;
const PENTA = [262, 294, 330, 392, 440, 523, 587];
function audioTick(dt) {
  // heartbeat clock runs even with sound off, so worlds can sync to ctx.beat
  let beatNow = false; beatT += dt; if (beatT > BEAT) { beatT -= BEAT; beatN++; beatNow = true; }
  sfx.tick(dt); if (!AC) return;
  whooshGain.gain.value += ((0.08 + Math.min(1, riderVel / 4) * 0.35) * (WORLD.audio.whooshVol ?? 1) - whooshGain.gain.value) * Math.min(1, dt * 2);
  if (WORLD.audio.heartbeat) { if (beatNow) { tone(58, 0.16, 0.5, 'sine', -18); setTimeout(() => tone(52, 0.14, 0.35, 'sine', -14), 230); } }
  sparkT -= dt;
  if (sparkT < 0) {
    sparkT = 1.5 + Math.random() * 3; const k = WORLD.audio.sparkle;
    if (k === 'chime') tone(PENTA[(Math.random() * 7) | 0] * 2, 1.4, 0.05, 'triangle');
    else if (k === 'bubble') tone(180 + Math.random() * 160, 0.25, 0.08, 'sine', 300);
    else if (k === 'bleep') tone(880 + ((Math.random() * 4) | 0) * 220, 0.09, 0.04, 'square');
  }
}
const click = () => tone(1200, 0.05, 0.08, 'triangle');
function speak(text) {
  if (!S.narrate || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.98; speechSynthesis.speak(u); } catch (e) {}
}
const hush = () => { if ('speechSynthesis' in window) try { speechSynthesis.cancel(); } catch (e) {} };

/* ---------------- ride state ---------------- */
let state = 'intro';      // intro | ride | stop | settings | lap
let prevState = 'intro';
let paused = false;
let riderS = (stops[0].u - stops[0].du - 0.02) * L; if (riderS < 0) riderS += L;
if (GRAPH) { const s0 = segStops[rSeg][0]; rS = s0 ? Math.max(0, s0.at - s0.Rc * 0.86 - 12) : 0; riderS = SEGS[rSeg].off + rS; }
let riderVel = 0;
let currentStop = -1, factIndex = 0, nextStopIdx = 0, stopTimer = 0, lapTime = 0, recenterT = -1, autoRecenterT = -1;
const riderF = mkF(), aheadF = mkF(), targetQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
// the view only ever turns left/right with the route (never tilts or rolls) â€” much easier on the stomach
const riderTargetQuat = (u, out) => {
  if (GRAPH) { relFrame(3, aheadF); routeFrame(rSeg, rS, riderF); tmpB.subVectors(aheadF.pos, riderF.pos); return out.setFromAxisAngle(UP, Math.atan2(-tmpB.x, -tmpB.z)); }
  frameAt(u, riderF); return out.setFromAxisAngle(UP, stopYaw(u, Math.atan2(-riderF.T.x, -riderF.T.z))); };
// a stop may name what it is about: look: [x, y, z]. The ride turns that way (left/right only) while it rolls in, holds it at the stop, and turns back while it rolls out.
const smooth01 = x => (x = Math.max(0, Math.min(1, x))) * x * (3 - 2 * x);
const stopYaw = (u, yaw0) => {
  for (const s of stops) { if (!s.look) continue;
    let d = (u - 0.004 - s.u); d -= Math.round(d); d *= L;                     // metres past the stop (negative: still ahead)
    if (s.lookD === undefined) { frameAt(s.u, aheadF); const y = Math.atan2(aheadF.pos.x - s.look[0], aheadF.pos.z - s.look[2]), y0 = Math.atan2(-aheadF.T.x, -aheadF.T.z);
      s.lookY = y + 0.17; s.lookD = 6 + Math.abs(Math.atan2(Math.sin(y - y0), Math.cos(y - y0))) / Math.PI * 16; }   // bigger turns take more metres
    const w = d < 0 ? smooth01((d + s.lookD + 1.5) / s.lookD) : 1 - smooth01((d - 1) / s.lookD);
    if (w > 0) yaw0 += Math.atan2(Math.sin(s.lookY - yaw0), Math.cos(s.lookY - yaw0)) * w; }
  return yaw0; };
// default loop length (for the 60-second lap): ride the default choices once round from the first junction-free loop
const LOOP_LEN = (() => { if (!GRAPH) return L; const seen = {}; let k = rSeg, g = 0; while (!(k in seen) && g++ < 99) { seen[k] = true; k = nextSegK(k, true); }
  let len = 0, k2 = k; g = 0; do { len += SEGS[k2].len; k2 = nextSegK(k2, true); } while (k2 !== k && g++ < 99); return len; })();

const btnPrev = new Button('Back', 0.3, 0.12, () => { if (factIndex > 0) { factIndex--; renderStop(); } });
const btnNext = new Button('Next fact', 0.38, 0.12, () => { const s = stops[currentStop]; if (factIndex < s.facts.length - 1) { factIndex++; renderStop(); } else continueRide(); });
const btnRead = new Button('Read aloud', 0.38, 0.12, () => { const was = S.narrate; S.narrate = 1; speak(currentText()); S.narrate = was; if (!('speechSynthesis' in window)) toast('Read aloud is not available', 'This browser has no built-in voice'); });
const btnGo = new Button('Continue ride', 0.46, 0.12, () => continueRide());
const btnStart = new Button('Start the ride', 0.5, 0.14, () => beginRide());
const btnIntroSettings = new Button('Comfort settings', 0.46, 0.14, () => openSettings());
const btnIntroCenter = new Button('Recenter', 0.3, 0.14, () => startRecenter());
const btnMode = new Button('Mode: Explore', 0.44, 0.14, () => setMode(game.mode === 'mission' ? 'explore' : 'mission'));

function currentText() { const s = stops[currentStop]; return s ? s.title + '. ' + s.facts[factIndex] : ''; }
function faceHead() {   // swing the panels to wherever the rider is looking
  camera.getWorldQuaternion(tmpQ); const local = rig.quaternion.clone().invert().multiply(tmpQ);
  uiAnchor.rotation.y = new THREE.Euler().setFromQuaternion(local, 'YXZ').y;
}
/* Recliner recenter: makes "straight ahead" (ride direction, panels, menu) match where you are looking,
   even if you are leaned all the way back. */
function recenterNow() {
  if (renderer.xr.isPresenting) {
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    seat.quaternion.setFromEuler(new THREE.Euler(e.x, e.y, 0, 'YXZ')).invert();
    seat.position.copy(camera.position).applyQuaternion(seat.quaternion).negate();
  } else { yaw = pitch = 0; camera.rotation.set(0, 0, 0); seat.quaternion.identity(); seat.position.set(0, 0, 0); }
  uiAnchor.rotation.y = 0;
}
function startRecenter() { recenterT = 3; toast('Look where you want "forward"', 'Recentering in 3â€¦', 1.2); }

function showIntro() {
  state = 'intro'; setMap(false); showInfo(true);
  const mission = game.mode === 'mission';
  drawInfo({ kicker: 'LookInsideVR Â· ' + WORLD.short + (mission ? ' Â· Mission' : ''), title: WORLD.introTitle, body: WORLD.introBody + ' Look at any button for a moment to choose it. No controllers needed.',
    footer: mission ? 'Your missions: ' + game.missions.map(m => m.title).join(' Â· ') : WORLD.guide.name + ': ' + WORLD.introFun, page: '' });
  layoutRow(infoButtons, [btnIntroSettings, btnIntroCenter, btnMode, btnStart], -0.55, -2.0, 0.05);
}
let rideDist = 0, stopReal = false;   // metres ridden this run; false while the stop panel is only the lap summary
/* Explore (calm, the default) or Mission (the learning game). Chosen on the start card or the intro panel. */
const modeEls = { explore: document.getElementById('mode-explore'), mission: document.getElementById('mode-mission'), note: document.getElementById('mode-note') };
function setMode(m) {
  game.setMode(m); rideDist = 0; const mission = game.mode === 'mission';
  btnMode.setLabel(mission ? 'Mode: Mission' : 'Mode: Explore'); btnMode.setSelected(mission);
  for (const k of ['explore', 'mission']) if (modeEls[k]) { const on = k === game.mode; modeEls[k].setAttribute('aria-checked', on ? 'true' : 'false'); modeEls[k].classList.toggle('on', on); }
  if (modeEls.note) { const r = game.saved(); modeEls.note.textContent = mission ? game.missions.map(x => x.title).join(' Â· ') + (r.best ? `. Your best score: ${r.best}${r.badge ? ', badge earned' : ''}.` : '.') : ''; }
  if (state === 'intro') showIntro();
}
function beginRide() {
  riderTargetQuat(riderS / L + 0.004, targetQ); rig.quaternion.copy(targetQ); rig.updateMatrixWorld(true);
  state = 'ride'; showInfo(false); nextStopIdx = 0; faceHead(); game.begin(); rideDist = 0;
  if (game.mode === 'mission') factToast('Your missions', game.missions.map(m => m.title).join(' Â· ') + '. Glance down for the menu and your score.', 9);
  else toast('Glance down for the menu', 'Pause Â· Speed Â· Settings Â· Map Â· View Â· Recenter Â· Exit', 6);
}
function arriveStop(i) {
  settingsGroup.visible = false; setMap(false);
  state = 'stop'; stopReal = true; currentStop = i; factIndex = 0; riderVel = 0; stopTimer = 0; faceHead(); renderStop(); showInfo(true); game.visit(i);
  speak(currentText()); tone(660, 0.18, 0.12, 'triangle'); setTimeout(() => tone(880, 0.22, 0.1, 'triangle'), 140);
}
function renderStop() {
  const s = stops[currentStop];
  drawInfo({ kicker: GRAPH ? (s.kicker || SEGS[s.segK].label) : `Stop ${currentStop + 1} of ${stops.length}`, title: s.title, body: s.facts[factIndex], footer: WORLD.guide.name + ': ' + s.fun, page: `Fact ${factIndex + 1} of ${s.facts.length}` });
  btnNext.setLabel(factIndex < s.facts.length - 1 ? 'Next fact' : 'Done');
  layoutRow(infoButtons, [btnPrev, btnNext, btnRead, btnGo], -0.55, -2.0, 0.05);
  if (factIndex) speak(s.facts[factIndex]);
}
// Leaving a stop. In Mission mode the stop's question comes first, then (once per lap / once per badge) the badge panel.
function openQuiz() { state = 'quiz'; showInfo(false); hush(); faceHead(); game.openQuiz(currentStop); game.quizGroup.visible = true; appear(game.quizGroup); }
function openBadge() { state = 'badge'; showInfo(false); hush(); faceHead(); game.openEnd(); game.endGroup.visible = true; appear(game.endGroup); }
function continueRide() {
  setMap(false);
  if (state === 'stop' && stopReal && game.wantsQuiz(currentStop)) return openQuiz();
  if ((state === 'stop' || state === 'quiz') && stopReal && game.wantsEnd()) return openBadge();
  game.quizGroup.visible = false; game.endGroup.visible = false;
  state = 'ride'; showInfo(false); nextStopIdx = (currentStop + 1) % stops.length; hush(); if (paused) togglePause();
}
function togglePause() { paused = !paused; hudPlay.setLabel(paused ? 'Play' : 'Pause'); hudPlay.setSelected(paused); }

/* ---------------- junctions: choose your path (route graph only) ---------------- */
const CHOICE_SECS = 10, CHOICE_AT = 16, HOLD_BACK = 3;   // auto-pick after 10 s; panel shows 16 m before the fork; you hold 3 m short of it
class ChoiceButton extends Button {   // big two-line button: organ name + one-line teaser
  constructor(w, h, onSelect) { super('', w, h, onSelect); this.teaser = ''; this.badge = ''; }
  set(label, teaser, badge) { this.label = label; this.teaser = teaser; this.badge = badge; this.draw(); }
  draw() {
    const { ctx, cv } = this.p; const W = cv.width / UIK, H = cv.height / UIK; ctx.setTransform(UIK, 0, 0, UIK, 0, 0);
    ctx.clearRect(0, 0, W, H); rr(ctx, 5, 5, W - 10, H - 10, 22);
    ctx.fillStyle = this.selected ? ACC : (this.hover ? '#ffffff' : 'rgba(255,255,255,0.93)'); ctx.fill();
    ctx.lineWidth = this.hover ? 12 : 7; ctx.strokeStyle = this.hover ? ACC : 'rgba(20,30,50,0.3)'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#0f1b2e';
    let fs = Math.round(H * 0.3); ctx.font = `800 ${fs}px ${FONT}`; while (ctx.measureText(this.label || '').width > W - 40 && fs > 16) { fs -= 2; ctx.font = `800 ${fs}px ${FONT}`; }
    ctx.fillText(this.label || '', W / 2, H * 0.36);
    ctx.fillStyle = '#33415c'; ctx.font = `600 ${Math.round(H * 0.12)}px ${FONT}`; wrapText(ctx, this.teaser || '', W / 2, H * 0.62, W - 50, H * 0.14, 2);
    if (this.badge) { ctx.fillStyle = ACC; ctx.font = `800 ${Math.round(H * 0.1)}px ${FONT}`; ctx.fillText(this.badge, W / 2, H * 0.9); }
    this.p.tex.needsUpdate = true;
  }
}
const choiceGroup = new THREE.Group(); choiceGroup.visible = false; uiAnchor.add(choiceGroup);
const choiceHead = GRAPH ? canvasPanel(1.6, 0.26, 1280, 208) : null;
const choiceBtns = GRAPH ? [0, 1, 2, 3].map(q => new ChoiceButton(0.56, 0.36, () => pickChoice(q))) : [];
const choiceRow = new THREE.Group(); choiceGroup.add(choiceRow); if (choiceHead) { choiceHead.mesh.position.set(0, 0.42, -2.05); choiceGroup.add(choiceHead.mesh); }
let choiceJ = null, choiceT = 0, choiceShown = -1, choiceOrder = [], choiceDef = 0;
function drawChoiceHead() {
  const j = JUNC[choiceJ], { ctx, cv } = choiceHead, W = cv.width, H = cv.height, sec = Math.max(0, Math.ceil(choiceT));
  ctx.clearRect(0, 0, W, H); rr(ctx, 6, 6, W - 12, H - 12, 18); ctx.fillStyle = 'rgba(250,252,255,0.95)'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = ACC; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#0f1b2e'; let fs = 62; ctx.font = `800 ${fs}px ${FONT}`;
  while (ctx.measureText(j.title).width > W - 60 && fs > 30) { fs -= 2; ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.fillText(j.title, W / 2, H * 0.36);
  ctx.fillStyle = '#5a3fa8'; ctx.font = `600 40px ${FONT}`; ctx.fillText(`Look at a path to pick it. Auto-pick "${j.choices[choiceDef].label}" in ${sec} s`, W / 2, H * 0.74);
  choiceHead.tex.needsUpdate = true; choiceShown = sec;
}
function openChoice(jid) {
  const j = JUNC[jid], trunk = SEGS[rSeg]; choiceJ = jid; choiceT = CHOICE_SECS; choiceDef = defaultChoice(jid);
  // order the buttons left to right the way the branches really leave the fork
  segFrame(trunk, trunk.len, _rf); tmpA.crossVectors(_rf.T, UP).normalize();
  choiceOrder = j.choices.map((c, q) => { segFrame(SEGS[c.k], Math.min(8, SEGS[c.k].len), _rf); return { q, x: tmpB.subVectors(_rf.pos, SEGS[c.k].P[0]).dot(tmpA) }; }).sort((a, b) => a.x - b.x).map(o => o.q);
  const btns = choiceOrder.map((q, slot) => { const b = choiceBtns[slot], c = j.choices[q]; b.choiceIndex = q; b.setSelected(false); b.set(c.label, c.teaser || '', q === choiceDef ? 'Auto-pick' : ''); return b; });
  choiceBtns.forEach(b => { if (!btns.includes(b)) b.mesh.removeFromParent(); });
  layoutRow(choiceRow, btns, 0.0, -2.05, 0.05);
  drawChoiceHead(); setMap(false); state = 'choose'; faceHead(); choiceGroup.visible = true; appear(choiceGroup);
  tone(523, 0.16, 0.1, 'triangle'); setTimeout(() => tone(659, 0.2, 0.09, 'triangle'), 150);
  speak(j.title + '. ' + j.choices.map(c => c.label).join(', or '));
}
function pickChoice(slot) {
  if (state !== 'choose' || !choiceJ) return;
  const j = JUNC[choiceJ], q = typeof choiceBtns[slot].choiceIndex === 'number' ? choiceBtns[slot].choiceIndex : choiceDef, c = j.choices[q];
  chosen[choiceJ] = c.k; choiceJ = null; choiceGroup.visible = false; state = 'ride'; hush(); mapKey = '';
  toast(c.label, c.teaser || 'Here we go', 4);
}
function autoPick() { const slot = choiceOrder.indexOf(choiceDef); pickChoice(slot >= 0 ? slot : 0); }

/* settings panel */
const settingsGroup = new THREE.Group(); settingsGroup.visible = false; uiAnchor.add(settingsGroup);
const setRows = [];
function optRow(label, key, names) {
  const btns = names.map((n, idx) => new Button(n, 0.34, 0.1, () => { if (key === 'view') { setView(idx); return; } if (key === 'look') { askLook(idx); return; } S[key] = idx; saveSettings(); if (key === 'sound') applySound(); if (key === 'particles') buildParticles(); syncSettingsUI(); }));
  setRows.push({ label, key, btns });
}
optRow('Speed', 'speed', ['Gentle', 'Cruise', 'Quick']);
optRow('Comfort frame', 'vig', ['Off', 'Light', 'Strong']);
optRow('Turn smoothing', 'turn', ['Normal', 'Extra']);
optRow('Particles', 'particles', ['Fewer', 'Normal']);
optRow('Sound', 'sound', ['Off', 'On']);
optRow('Narration', 'narrate', ['Off', 'On']);
optRow('Auto-continue', 'auto', ['Off', 'On']);
optRow('Tour style', 'tour', ['Stop at each', 'Just ride']);
optRow('View', 'view', ['My eyes', 'Behind me']);
if (W_META.look) optRow('Look', 'look', LOOKS.map(w => w.look));
const ROW_H = 0.115, SET_TOP = 0.5;
const setLabels = canvasPanel(0.62, ROW_H * setRows.length, 620, 115 * setRows.length);
const btnLap = WORLD.lap ? new Button('60-second real-speed lap (fast!)', 0.78, 0.11, () => startLap()) : null;
const btnClose = new Button('Close settings', 0.46, 0.11, () => closeSettings());
function layoutSettings() {
  settingsGroup.clear();
  setLabels.mesh.position.set(-0.82, SET_TOP - ROW_H * (setRows.length - 1) / 2, -2.0); settingsGroup.add(setLabels.mesh);
  const { ctx, cv } = setLabels; ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'right'; ctx.font = `800 50px ${FONT}`; ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 10;
  setRows.forEach((r, i) => ctx.fillText(r.label, cv.width - 16, 115 * i + 74));
  setLabels.tex.needsUpdate = true;
  setRows.forEach((r, i) => r.btns.forEach((b, j) => { b.mesh.position.set(-0.28 + j * 0.37, SET_TOP - i * ROW_H, -2.0); settingsGroup.add(b.mesh); }));
  const g2 = new THREE.Group(); settingsGroup.add(g2);
  layoutRow(g2, [btnLap, btnClose].filter(Boolean), SET_TOP - setRows.length * ROW_H - 0.03, -2.0, 0.05);
}
function syncSettingsUI() {
  setRows.forEach(r => r.btns.forEach((b, j) => b.setSelected((r.key === 'look' ? LOOKS.indexOf(W_META) : S[r.key]) === j)));
  hudSpeed.setLabel('Speed: ' + SPEED_NAMES[S.speed]); hudView.setSelected(!!viewMode);
}
// Changing the look loads the other ride, and a page load always leaves VR. Say so first; a second look at the button does it.
let lookArm = 0, lookNeedLeave = false;
function askLook(idx) {
  const w = LOOKS[idx]; if (w === W_META) return;
  if (lookArm > 0) { if (lookNeedLeave) return; rememberLook(w.id); hush(); const go = () => { location.href = lookURL(w.id); }, ses = renderer.xr.getSession();
    if (ses) { ses.addEventListener('end', go, { once: true }); ses.end().catch(go); } else go(); return; }
  lookArm = 9; lookNeedLeave = true;
  toast(`Switch to the ${w.look} look?`, renderer.xr.isPresenting ? 'This leaves VR and reloads the ride. Look at it again to switch.' : 'This reloads the ride. Choose it again to switch.', 9);
}
function openSettings() {
  if (state === 'settings' || state === 'lap') return;
  prevState = state; state = 'settings'; setMap(false); showInfo(false); choiceGroup.visible = false; game.quizGroup.visible = false; game.endGroup.visible = false;
  faceHead(); layoutSettings(); syncSettingsUI(); settingsGroup.visible = true; appear(settingsGroup);
}
function closeSettings() {
  settingsGroup.visible = false; state = prevState;
  if (state === 'intro') showIntro(); else if (state === 'stop') { renderStop(); showInfo(true); }
  else if (state === 'choose') { if (choiceJ) { faceHead(); choiceGroup.visible = true; appear(choiceGroup); } else state = 'ride'; }
  else if (state === 'quiz') { faceHead(); game.quizGroup.visible = true; appear(game.quizGroup); }
  else if (state === 'badge') { faceHead(); game.endGroup.visible = true; appear(game.endGroup); }
}
function startLap() { settingsGroup.visible = false; setMap(false); state = 'lap'; lapTime = 0; lapShown = -1; showInfo(false); hudSettings.setLabel('End lap'); hudSettings.setSelected(true); }
function endLap(early) {   // the lap can always be ended from the HUD (it used to lock you in for 60 s)
  state = 'stop'; stopReal = false; riderVel = 0; hideToast(); setMap(false); hudSettings.setLabel('Settings'); hudSettings.setSelected(false);
  const uNow = wrap(riderS / L); let best = 0; for (let i = 0; i < stops.length; i++) if (stops[i].u > uNow) { best = i; break; }
  currentStop = (best - 1 + stops.length) % stops.length;
  drawInfo(early ? { kicker: 'Lap ended', title: 'Back to a gentle ride', body: WORLD.lapDone, footer: WORLD.guide.name + ': Good call. Slow is nice too.', page: '' }
                 : { kicker: 'Lap complete', title: 'You just did a full lap in 60 seconds', body: WORLD.lapDone, footer: WORLD.guide.name + ': Whew. Again? Maybe slower this time.', page: '' });
  layoutRow(infoButtons, [btnGo], -0.55, -2.0); showInfo(true); faceHead();
}

/* ---------------- game layer (WORLD-API.md "Game layer") ---------------- */
// stops one default lap passes through (used for the auto "visit every stop" mission)
function lapStops() { if (!GRAPH) return stops.length; const seen = {}; let k = rSeg, n = 0, g = 0; while (!(k in seen) && g++ < 99) { seen[k] = true; n += segStops[k].length; k = nextSegK(k, true); } return Math.max(1, n); }
game = createGame({ THREE, WORLD, stops, camera, scene, uiAnchor, hud, canvasPanel, Button, layoutRow, rr, wrapText, FONT, ACC, UIK, toast, factToast, tone, speak,
  later: (f, ms) => setTimeout(f, ms), resume: () => continueRide(), lapStops, lapDone: () => GRAPH && rideDist >= LOOP_LEN * 0.9,
  toastBusy: () => toastT > 0, nextRide: NEXT_RIDE ? NEXT_RIDE.short : '' });
earlyTargets.forEach(([o, opt]) => game.target(o, opt)); earlyTargets.length = 0; game.buildMissions();
[modeEls.explore, modeEls.mission].forEach((el, k) => { if (el) el.addEventListener('click', () => setMode(k ? 'mission' : 'explore')); });
if (params.get('mode') === 'mission') setMode('mission');

/* ---------------- see yourself: "My eyes" / "Behind me" ---------------- */
// The camera rides a rigid boom on the rig (no lag, no extra motion). The switch fades to dark and back, never a cut.
const BOOM = (() => { const sc = +WORLD.scale > 0 ? +WORLD.scale : 1, b = Array.isArray(WORLD.boom) ? WORLD.boom : [1.6 * sc, 0.5 * sc]; return { back: +b[0] || 0, up: +b[1] || 0, sc }; })();
const avatarHolder = new THREE.Group(); avatarHolder.visible = false; rig.add(avatarHolder);
let avatar = null;
try { if (typeof WORLD.avatar === 'function' && ctx) { const a = WORLD.avatar(ctx); avatar = a && a.isObject3D ? { obj: a } : a; } } catch (e) { console.error('[liv] world avatar failed; using the ride pod', e); avatar = null; }
if (!avatar || !avatar.obj || !avatar.obj.isObject3D) avatar = buildPod(ACC || '#ff2d8a', BOOM.sc);
avatarHolder.add(avatar.obj);
const FADE_S = 0.35, FADE_HOLD = 0.12, VIEW_REST = 0.8;   // dark in 0.35 s, hold, back in 0.35 s, then a short rest before the next switch
let viewPhase = 0, viewT = 0, viewWant = 0, viewCool = 0, avatarErr = 0;
function setView(v) {
  v = v ? 1 : 0; if (viewPhase || viewCool > 0 || v === viewMode) { syncSettingsUI(); return false; }
  viewWant = v; viewPhase = 1; viewT = 0; return true;
}
function viewTick(dt) {
  if (viewCool > 0) viewCool -= dt;
  if (!viewPhase) return;
  viewT += dt; let a = 1;
  if (viewPhase === 1) { const k = Math.min(1, viewT / FADE_S); a = k * k * (3 - 2 * k);
    if (k >= 1) { viewMode = viewWant; S.view = viewMode; view.position.set(0, viewMode ? BOOM.up : 0, viewMode ? BOOM.back : 0); avatarHolder.visible = !!viewMode; syncSettingsUI(); viewPhase = 2; viewT = 0; } }
  else if (viewPhase === 2) { if (viewT >= FADE_HOLD) { viewPhase = 3; viewT = 0; } }
  else { const k = Math.min(1, viewT / FADE_S); a = 1 - k * k * (3 - 2 * k); if (k >= 1) { viewPhase = 0; viewCool = VIEW_REST; a = 0; toast(viewMode ? 'View: Behind me' : 'View: My eyes', viewMode ? 'You are the one in front' : '', 3); } }
  fadeMat.opacity = a; fadeShell.visible = a > 0.001;
}

/* ---------------- frame-time governor + ?perf=1 overlay ---------------- */
// GPU is the limit on Quest 3 (see WORLD-API.md). If frames stay late, quality steps down one notch at a time. It may step back up
// once after 30 good seconds; if that fails it stays down for the session, so the picture never see-saws.
const Q_STEPS = [1, 0.8, 0.6, 0.45, 0.3], GOV_TEST = params.has('gov'), adaptive = !params.has('noadapt');
let qStep = 0, govSlow = 0, govGood = 0, govRaised = false, govLocked = false, frameMs = 12, bestMs = 25;
// What this device managed last time in this world: display rate and eye-buffer scale. Both are chosen once, before the session's first
// frame, and learned over whole sessions, so the resolution can never pump during a ride.
const XR_KEY = 'liv-xr', SCALE_MIN = 0.8;
let xrRec = { hz: 90, scale: 1, clean: 0 }, xrRun = null;
try { const v = (JSON.parse(localStorage.getItem(XR_KEY) || '{}'))[WORLD_ID]; if (v) xrRec = { hz: v.hz === 72 ? 72 : 90, scale: Math.max(SCALE_MIN, Math.min(1, +v.scale || 1)), clean: v.clean | 0 }; } catch (e) {}
function setHz(sess, hz) { try { const r = sess.supportedFrameRates; if (!r || !sess.updateTargetFrameRate || !Array.prototype.includes.call(r, hz)) return false;
  if (sess.frameRate === hz) return true; const p = sess.updateTargetFrameRate(hz); if (p && p.catch) p.catch(() => {}); return true; } catch (e) { return false; } }
function xrRunStart(sess) { xrRun = { t: 0, drops: 0, hz: xrRec.hz }; govSlow = govGood = 0; frameMs = 1000 / xrRec.hz; bestMs = 25; if (!setHz(sess, xrRec.hz)) xrRun.hz = 0; }
function xrRunEnd() {   // slow hysteresis: one struggling session lowers a setting, two long clean ones raise one again
  const q = xrRun; xrRun = null; if (!q || q.t < 20 || !adaptive) return;
  if (q.drops) { xrRec.clean = 0; if (q.hz === 72) { xrRec.hz = 72; if (q.drops > 2) xrRec.scale = Math.max(SCALE_MIN, +(xrRec.scale - 0.1).toFixed(2)); } }
  else if (q.t > 90 && ++xrRec.clean >= 2) { xrRec.clean = 0; if (xrRec.scale < 1) xrRec.scale = Math.min(1, +(xrRec.scale + 0.1).toFixed(2)); else xrRec.hz = 90; }
  try { const all = JSON.parse(localStorage.getItem(XR_KEY) || '{}'); all[WORLD_ID] = xrRec; localStorage.setItem(XR_KEY, JSON.stringify(all)); } catch (e) {}
}
function setQStep(k) { qStep = k; quality = Q_STEPS[k]; applyQuality(); }
function govern(rawDt) {
  if (rawDt > 0.2) return;                                   // a pause or tab switch says nothing about load
  frameMs += (rawDt * 1000 - frameMs) * 0.08; if (frameMs < bestMs) bestMs = frameMs;
  const xr = renderer.xr.isPresenting; if (!adaptive || !(xr || GOV_TEST)) return;
  const sess = xr ? renderer.xr.getSession() : null; if (sess && sess.visibilityState && sess.visibilityState !== 'visible') return;
  if (xrRun) xrRun.t += rawDt;
  const budget = GOV_TEST && !xr ? 1000 / 60 : (sess && sess.frameRate ? 1000 / sess.frameRate : bestMs);
  if (frameMs > budget * 1.18) {
    govGood = 0; govSlow += rawDt;
    if (govSlow > 3) { govSlow = 0; if (xrRun) xrRun.drops++;
      // first a lighter scene, then a steady 72 (which beats a wobbling 90), then lighter again
      if (sess && xrRun && xrRun.hz === 90 && qStep > 0 && setHz(sess, 72)) { xrRun.hz = 72; frameMs = 1000 / 72; }
      else if (qStep < Q_STEPS.length - 1) { if (govRaised) govLocked = true; setQStep(qStep + 1); } }
  } else if (frameMs < budget * 1.05) {
    govSlow = Math.max(0, govSlow - rawDt * 0.5); govGood += rawDt;
    if (govGood > 30 && qStep > 0 && !govRaised && !govLocked) { govRaised = true; govGood = 0; setQStep(qStep - 1); }
  } else govGood = 0;
}
const PERF = params.has('perf'); let perfP = null, perfT = 0, perfWorst = 0, perfN = 0, appSum = 0;
const perfLast = { fps: 0, frameMs: 0, worstMs: 0, appMs: 0, calls: 0, tris: 0, textures: 0, geometries: 0, programs: 0 };
if (PERF) { perfP = canvasPanel(0.6, 0.2, 600, 200); perfP.mesh.position.set(-0.6, 0.4, -1.0); perfP.mesh.renderOrder = 900; camera.add(perfP.mesh); }
function perfTick(rawDt, app) {   // called after render, so renderer.info holds this frame (in VR: both eyes together)
  perfN++; appSum += app; if (rawDt * 1000 > perfWorst) perfWorst = rawDt * 1000;
  perfT -= rawDt; if (perfT > 0) return; perfT = 0.5;
  const r = renderer.info.render, m = renderer.info.memory, q = perfLast;
  q.fps = Math.round(fpsAvg); q.frameMs = +frameMs.toFixed(1); q.worstMs = +perfWorst.toFixed(1); q.appMs = +(appSum / perfN).toFixed(1); q.calls = r.calls; q.tris = r.triangles;
  q.textures = m.textures; q.geometries = m.geometries; q.programs = renderer.info.programs ? renderer.info.programs.length : 0; perfWorst = 0; perfN = 0; appSum = 0;
  if (!perfP) return;
  const { ctx: c, cv } = perfP; c.clearRect(0, 0, cv.width, cv.height); rr(c, 2, 2, cv.width - 4, cv.height - 4, 12); c.fillStyle = 'rgba(8,14,26,0.82)'; c.fill();
  c.fillStyle = '#9ff5c6'; c.font = `700 34px ui-monospace, Menlo, Consolas, monospace`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillText(`${q.fps} fps  ${q.frameMs} ms  worst ${q.worstMs}`, 18, 46); c.fillText(`app ${q.appMs} ms  quality ${quality.toFixed(2)}`, 18, 90);
  c.fillText(`calls ${q.calls}  tris ${q.tris > 9999 ? Math.round(q.tris / 1000) + 'k' : q.tris}`, 18, 134); c.fillText(`tex ${q.textures} geo ${q.geometries} prog ${q.programs}`, 18, 178);
  perfP.tex.needsUpdate = true;
}

/* ---------------- exit / XR session ---------------- */
// Fixed foveation (edges of each eye rendered coarser, centre stays sharp) is set BEFORE the session starts: three applies the stored
// value to the projection layer inside setSession. ?fov=0..1 and ?xrscale=0.5..1.5 are test knobs for headset measuring only.
const FOV_LVL = params.has('fov') ? Math.max(0, Math.min(1, +params.get('fov') || 0)) : 1;
renderer.xr.setFoveation(FOV_LVL);
const XR_SCALE = (k => k >= 0.5 && k <= 1.5 ? k : 0)(+params.get('xrscale'));
function exitRide() { hush(); const s = renderer.xr.getSession(); if (s) s.end(); else location.href = WORLD.page; }
const overlay = document.getElementById('overlay');
// "Next ride" on the start card (shown again after Exit / leaving VR) and on the badge panel: the following world in WORLD_LIST order
const vrBtn = document.getElementById('enter-vr');
const screenBtn = document.getElementById('play-screen');
const note = document.getElementById('xr-note');
document.getElementById('world-name').textContent = WORLD.name;
document.getElementById('world-blurb').textContent = WORLD.blurb;
async function setupXR() {
  if (navigator.xr && navigator.xr.isSessionSupported) {
    try { if (await navigator.xr.isSessionSupported('immersive-vr')) { vrBtn.disabled = false; vrBtn.textContent = 'Enter VR'; note.textContent = 'Headset detected. Get comfortable first (recliner welcome), then tap Enter VR.'; return; } } catch (e) {}
  }
  vrBtn.disabled = true; vrBtn.textContent = 'VR needs a headset';
  note.textContent = 'Open this page in the Meta Quest Browser to ride in VR. You can also play right here on screen.';
}
vrBtn.addEventListener('click', async () => {
  if (window.VRPass && !VRPass.ok(WORLD_ID)) { VRPass.ask(null, null); return; }   // VR pass, asleep until Jan 1 2027
  if (renderer.xr.isPresenting) return;
  startAudio();
  try {
    renderer.xr.setFramebufferScaleFactor(XR_SCALE || xrRec.scale);
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['hand-tracking'] });
    await renderer.xr.setSession(session);
    try { renderer.xr.setFoveation(FOV_LVL); } catch (e) {}   // harmless repeat, covers a browser that builds its layer late
    xrRunStart(session);
    hideCard(); camera.rotation.set(0, 0, 0); autoRecenterT = 1.5; exitArm = 0;
    session.addEventListener('end', () => { xrRunEnd(); showCard(); seat.quaternion.identity(); seat.position.set(0, 0, 0); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); yaw = pitch = 0; hoverOff();
      fitFlat(); });
    session.addEventListener('select', () => { if (hovered && !(hovered === lastDwell && dwellAgo < 0.7)) activate(hovered); });   // a pinch that lands just after the gaze already chose is the same choice, not a second one
    // headset taken off or the system menu opened: pause and go quiet; when the rider is back, say how to carry on
    session.addEventListener('visibilitychange', () => { const away = session.visibilityState !== 'visible';
      if (away) { if (!paused) togglePause(); hush(); audioPause(true); } else { audioPause(false); if (paused) toast('Paused', 'Look down and choose Play to carry on', 6); } });
    const refSpace = renderer.xr.getReferenceSpace();
    if (refSpace && refSpace.addEventListener) refSpace.addEventListener('reset', () => { autoRecenterT = 0.4; });
  } catch (e) { note.textContent = 'Could not start VR: ' + e.message; }
});
// the start card covers the ride, so opening it pauses (and goes quiet); closing it resumes only a pause the card itself made
let cardPaused = false;
function showCard() { if (!overlay.hidden) return; overlay.hidden = false; hush(); if (!paused) { togglePause(); cardPaused = true; } (screenBtn.disabled ? overlay.querySelector('a') : screenBtn)?.focus({ preventScroll: true }); }
function hideCard() { overlay.hidden = true; if (cardPaused && paused) togglePause(); cardPaused = false; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
screenBtn.addEventListener('click', () => { if (window.VRPass && !VRPass.ok(WORLD_ID)) { VRPass.ask(null, null); return; } startAudio(); hideCard(); });
document.getElementById('back-btn').addEventListener('click', () => showCard());
// tab hidden (desktop / phone): the draw loop already stops; also stop the sound
document.addEventListener('visibilitychange', () => { if (renderer.xr.isPresenting) return; if (document.hidden) { hush(); audioPause(true); } else audioPause(false); });

/* desktop / phone look controls */
let dragging = false, lx = 0, ly = 0, yaw = 0, pitch = 0, moved = 0;
const mouse = new THREE.Vector2(); let mouseActive = false;
const TAP_RING = [[0, -14], [0, 14], [-14, 0], [14, 0], [-10, -10], [10, -10], [-10, 10], [10, 10]];
canvas.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; moved = 0; });
addEventListener('pointerup', e => {
  if (dragging && moved < 6) { setMouse(e); let hit = pick(true);
    // a fingertip is wide: on touch, also try a few points 14 px around the tap before giving up
    if (!hit && e.pointerType !== 'mouse') for (const [ox, oy] of TAP_RING) { mouse.set(((e.clientX + ox) / innerWidth) * 2 - 1, -((e.clientY + oy) / innerHeight) * 2 + 1); if ((hit = pick(true))) break; }
    if (hit) { exitNeedLeave = lookNeedLeave = false; activate(hit); } }
  dragging = false;
});
addEventListener('pointermove', e => {
  setMouse(e);
  if (!dragging || renderer.xr.isPresenting) return;
  const dx = e.clientX - lx, dy = e.clientY - ly; moved += Math.abs(dx) + Math.abs(dy); lx = e.clientX; ly = e.clientY;
  yaw -= dx * 0.0042; pitch = Math.max(-1.2, Math.min(1.2, pitch - dy * 0.0042));
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
});
function setMouse(e) { mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); mouseActive = e.pointerType === 'mouse'; }
// keyboard: Space pauses while riding (on the start card it presses the focused button instead), Escape opens / closes the start card
addEventListener('keydown', e => {
  if (e.repeat || renderer.xr.isPresenting) return;
  if (e.code === 'Space' && overlay.hidden) { e.preventDefault(); togglePause(); }
  else if (e.code === 'Escape') { if (overlay.hidden) showCard(); else if (!screenBtn.disabled && !screenBtn.parentElement.hidden) screenBtn.click(); }
});
// the flat camera and canvas. Also run when a VR session ends: three leaves the headset's lens shape on the camera, and the window may have changed meanwhile
function fitFlat() { camera.aspect = innerWidth / innerHeight; camera.fov = flatFov(camera.aspect); camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
addEventListener('resize', () => { if (!renderer.xr.isPresenting) fitFlat(); });
function hoverOff() { if (hovered) hovered.setHover(false); hovered = null; dwell = 0; }

/* ---------------- picking ---------------- */
const ray = new THREE.Raycaster(); const camPos = new THREE.Vector3(), camDir = new THREE.Vector3();
let hovered = null, dwell = 0, dwellNeed = DWELL, lastDwell = null, dwellAgo = 9, qaNoDwell = false;
// a button counts only if it is really in the scene and every parent is visible. Buttons removed by layoutRow()
// keep a stale world matrix, and used to stay pickable as invisible ghosts (e.g. 'Start the ride' firing mid-ride).
function visibleDeep(o) { while (o) { if (!o.visible) return false; if (o === scene) return true; o = o.parent; } return false; }
const pickList = [], pickHits = [];   // reused every frame
function pick(useMouse) {
  if (useMouse && !renderer.xr.isPresenting) ray.setFromCamera(mouse, camera);
  else { camera.getWorldPosition(camPos); camera.getWorldDirection(camDir); ray.set(camPos, camDir); }
  pickList.length = pickHits.length = 0; for (let i = 0; i < interactives.length; i++) if (visibleDeep(interactives[i].mesh)) pickList.push(interactives[i].mesh);
  const hits = ray.intersectObjects(pickList, false, pickHits);
  if (hits.length) pickDist = hits[0].distance;
  return hits.length ? hits[0].object.userData.button : null;
}
const activations = []; let actN = 0;   // QA: selection count + last few selections (read via __liv.ui())
function activate(b) { click(); dwell = 0; dwellNeed = DWELL * 2; actN++; activations.push(b.label + "@" + state); if (activations.length > 12) activations.shift(); b.onSelect(); }   // staring at one button repeats slowly, never rapidly

/* ---------------- UI guard: no pop-up can get stuck or lost ---------------- */
const _hq = new THREE.Quaternion(), _hq2 = new THREE.Quaternion(), _he = new THREE.Euler();
function headYaw() { camera.getWorldQuaternion(_hq); _hq2.copy(rig.quaternion).invert().multiply(_hq); return _he.setFromQuaternion(_hq2, 'YXZ').y; }
let awayT = 0, followOn = false, guardWarned = 0;
function uiGuard(dt) {
  // 1) panels always match the ride state (self-heals any double-show / missed hide)
  const wantInfo = state === 'intro' || state === 'stop';
  if (info.mesh.visible !== wantInfo) { if (!guardWarned++) console.warn('[liv] panel did not match state, fixed:', state); showInfo(wantInfo); }
  if (settingsGroup.visible !== (state === 'settings')) settingsGroup.visible = state === 'settings';
  if (choiceGroup.visible !== (state === 'choose')) { choiceGroup.visible = state === 'choose'; if (state === 'choose' && !choiceJ) state = 'ride'; }
  if (game.quizGroup.visible !== (state === 'quiz')) game.quizGroup.visible = state === 'quiz';
  if (game.endGroup.visible !== (state === 'badge')) game.endGroup.visible = state === 'badge';
  if (state !== 'lap' && hudSettings.label === 'End lap') { hudSettings.setLabel('Settings'); hudSettings.setSelected(false); }
  // 2) if a panel is waiting and you have looked well away from it for 1.5 s, it glides back in front of you
  if (info.mesh.visible || settingsGroup.visible || choiceGroup.visible || game.quizGroup.visible || game.endGroup.visible) {
    let d = headYaw() - uiAnchor.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (!followOn) { awayT = Math.abs(d) > 0.9 ? awayT + dt : 0; if (awayT > 1.5) followOn = true; }
    if (followOn) { uiAnchor.rotation.y += d * Math.min(1, dt * 3); if (Math.abs(d) < 0.05) { followOn = false; awayT = 0; } }
  } else { awayT = 0; followOn = false; }
}

/* ---------------- main loop ---------------- */
let hookErr = 0;
const clock = new THREE.Clock(); let cullTimer = 0, fpsAvg = 72, lapShown = -1, frameK = 0, warm = 3;
const SHOW_FPS = params.has('fps'); let fpsT = 0;
uiTex.forEach(t => { try { renderer.initTexture(t); } catch (e) {} });   // upload every panel texture now, so the first stop / toast / quiz never hitches mid-ride
buildParticles(); showIntro(); syncSettingsUI();
/* Warm-up, behind the loading card: every texture, shader and mesh the ride can ever show goes to the graphics chip now,
   so nothing has to be compiled or uploaded (a hitch, or a flash of missing texture) once the rider is moving. */
const warmInfo = { ms: 0, textures: 0, programs: 0, lightSets: 0 };
async function warmUp() {
  const t0 = performance.now(), seen = new Set(), texs = [], add = v => { if (!v) return; if (Array.isArray(v)) { for (const x of v) if (x && x.isTexture) add(x); return; } if (v.isTexture && !seen.has(v)) { seen.add(v); texs.push(v); } };
  add(scene.environment); add(scene.background);
  scene.traverse(o => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { if (seen.has(m)) continue; seen.add(m); for (const k in m) { const v = m[k]; if (v && v.isTexture) add(v); } if (m.uniforms) for (const k in m.uniforms) add(m.uniforms[k] && m.uniforms[k].value); } });
  let last = performance.now();
  for (let i = 0; i < texs.length; i++) { try { renderer.initTexture(texs[i]); } catch (e) {} if (performance.now() - last > 40) { loadProgress(0.9 + 0.03 * i / texs.length); await loadTick(); last = performance.now(); } }
  loadProgress(0.93); await loadTick();
  scene.updateMatrixWorld(true);
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 15000))]); } catch (e) { console.warn('[liv] warm-up compile', e && e.message); }
  loadProgress(0.97); await loadTick();
  // one tiny draw of everything, near or far, shown or hidden. Groups that hold lights keep their own state: showing them would change every shader.
  const back = [], hasLight = new Set(); scene.traverse(o => { if (o.isLight) for (let p = o; p; p = p.parent) hasLight.add(p); });
  scene.traverse(o => { if (hasLight.has(o) && !o.isMesh) return; if (!o.visible) { back.push([o, 'visible', false]); o.visible = true; }
    if (o.frustumCulled) { back.push([o, 'frustumCulled', true]); o.frustumCulled = false; } if (o.isLOD && o.autoUpdate) { back.push([o, 'autoUpdate', true]); o.autoUpdate = false; } });
  const size = renderer.getSize(new THREE.Vector2()), fade = fadeMat.opacity;
  try { renderer.setViewport(0, 0, 4, 4); renderer.setScissor(0, 0, 4, 4); renderer.setScissorTest(true); fadeMat.opacity = 0; renderer.render(scene, camera);
    // worlds that switch lights on and off along the path need one shader set per combination: visit them all now
    const lit = cullables.filter(c => hasLight.has(c.obj)); if (lit.length && !GRAPH) { const sets = new Set();
      for (let i = 0; i < 48; i++) { let key = ''; for (const c of lit) { c.obj.visible = !!c.test(i / 48); key += c.obj.visible ? 1 : 0; } if (sets.has(key)) continue; sets.add(key); renderer.render(scene, camera); await loadTick(); } warmInfo.lightSets = sets.size; }
  } catch (e) { console.warn('[liv] warm-up draw', e && e.message); }
  for (const [o, k, v] of back) o[k] = v; for (const c of cullables) c.obj.visible = c.test(riderS / L);
  fadeMat.opacity = fade; renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y);
  warmInfo.ms = Math.round(performance.now() - t0); warmInfo.textures = renderer.info.memory.textures; warmInfo.programs = renderer.info.programs ? renderer.info.programs.length : 0;
}
riderTargetQuat(riderS / L + 0.004, targetQ); rig.quaternion.copy(targetQ);   // face the ride from the very first frame
if (!params.has('nowarm')) await warmUp();
loadDone(); screenBtn.disabled = false; setupXR().then(() => {
  // "Jump in" from the homepage (&go=1) starts at once on a phone or computer. With a headset the card stays, because Enter VR needs a press.
  if (!params.has('go') || !vrBtn.disabled || overlay.hidden || (window.VRPass && !VRPass.ok(WORLD_ID))) return;
  screenBtn.click(); addEventListener('pointerup', () => startAudio(), { once: true });   // browsers allow sound only after the first touch
}); clock.getDelta();
// Frame time. In the headset it comes from the frame's own time stamp, rounded to whole display refreshes, so the ride glides evenly
// even when this code starts a millisecond early or late.
let lastT = 0, wasXR = false, qaDt = 0, qaVel = -1, qaDraw = true;
function frameDt(time) {
  const xr = renderer.xr.isPresenting; if (!xr) { wasXR = false; return clock.getDelta(); }
  clock.getDelta(); const d = wasXR ? Math.max(0, (time - lastT) / 1000) : 0; lastT = time; if (!wasXR) { wasXR = true; return 0.011; }
  const ses = renderer.xr.getSession(), hz = ses && ses.frameRate; if (!hz) return d; const n = Math.round(d * hz); return n >= 1 && n < 8 && Math.abs(d * hz - n) < 0.4 ? n / hz : d;
}
renderer.setAnimationLoop(frame);
function frame(time) {
  const tApp = performance.now();
  const rawDt = qaDt || Math.min(0.25, frameDt(time)), dt = qaDt || Math.min(0.05, rawDt);
  ENV.uTime.value += dt;
  const justRide = S.tour === 1 && game.mode !== 'mission';   // Mission mode always stops, so its questions can be asked

  // movement
  let target = 0;
  if (qaVel >= 0) target = riderVel = qaVel;   // test tools drive the ride at a fixed speed
  else if (!paused) {
    if (state === 'ride' && GRAPH) {
      target = SPEEDS[S.speed];
      const ni = graphNextStop(); nextStopIdx = ni >= 0 ? ni : graphUpcomingStop();
      if (ni >= 0) {
        const st = stops[ni], remain = st.at - rS;
        if (justRide) {
          if (remain < st.Rc) target = Math.min(target, 1.3);
          if (remain < 0.3) { currentStop = ni; stopPtr++; game.visit(ni); toast(st.title, st.facts[0], 9); speak(st.title + '. ' + st.facts[0]); }
        } else {
          if (remain < 9) target = Math.min(target, Math.max(0.22, remain * 0.32));
          if (remain < 0.08) { rS = st.at; stopPtr++; arriveStop(ni); target = 0; }
        }
      }
      const g = SEGS[rSeg];
      if (state === 'ride' && g.junction && chosen[g.junction] === undefined) {   // a fork ahead: slow down and offer the paths
        const hold = g.len - HOLD_BACK - rS;
        if (hold < 9) target = Math.min(target, Math.max(0.22, hold * 0.32));
        if (hold < CHOICE_AT) openChoice(g.junction);
      }
    } else if (state === 'choose') {
      const hold = SEGS[rSeg].len - HOLD_BACK - rS;
      target = hold > 0.05 ? Math.min(SPEEDS[S.speed], Math.max(0.15, hold * 0.32)) : 0;
      choiceT -= rawDt; if (Math.ceil(Math.max(0, choiceT)) !== choiceShown) drawChoiceHead();
      if (choiceT <= 0) autoPick();
    } else if (state === 'ride') {
      target = SPEEDS[S.speed];
      const st = stops[nextStopIdx]; let remain = st.u * L - riderS; if (remain < -L / 2) remain += L; if (remain > L / 2) remain -= L;
      if (justRide) {              // just ride: drift through each stop without stopping
        if (remain < st.Rc) target = Math.min(target, 1.3);
        if (remain < 0.3) { currentStop = nextStopIdx; game.visit(currentStop); nextStopIdx = (nextStopIdx + 1) % stops.length; toast(st.title, st.facts[0], 9); speak(st.title + '. ' + st.facts[0]); }
      } else {
        if (remain < 9) target = Math.min(target, Math.max(0.22, remain * 0.32));
        if (remain < 0.08) { riderS = st.u * L; arriveStop(nextStopIdx); target = 0; }
      }
    } else if (state === 'lap') {
      target = LOOP_LEN / 60; lapTime += dt; const sec = Math.max(0, Math.ceil(60 - lapTime));
      if (sec !== lapShown) { lapShown = sec; toast(`Real-speed lap: ${sec}s`, 'Look down and choose End lap to stop', 2); }
      if (lapTime >= 60) endLap(false);
    } else if (state === 'quiz') { game.quizTick(rawDt);
    } else if (state === 'badge') { game.endTick(rawDt);
    } else if (state === 'stop' && S.auto) { stopTimer += dt; if (stopTimer > 22) { stopTimer = 0; const s = stops[currentStop]; if (factIndex < s.facts.length - 1) { factIndex++; renderStop(); } else continueRide(); } }
  }
  // short, quick speed changes (long accelerations cause discomfort)
  riderVel += (target - riderVel) * Math.min(1, dt * (target > riderVel ? 2.6 : 3.4));
  rideDist += riderVel * dt;
  if (GRAPH) {
    if (qaVel < 0 && state !== 'lap' && SEGS[rSeg].junction && chosen[SEGS[rSeg].junction] === undefined) rS = Math.min(rS + riderVel * dt, SEGS[rSeg].len - HOLD_BACK + 0.02);   // never ride past an open fork
    else rS += riderVel * dt;
    while (rS > SEGS[rSeg].len) { const left = rS - SEGS[rSeg].len; enterSeg(nextSegK(rSeg, state === 'lap')); rS = left; }
    if (blendOn && rS > blendLen) blendOn = false;
    riderS = SEGS[rSeg].off + rS;
  } else riderS = (riderS + riderVel * dt + L) % L;
  const u = riderS / L;
  if (GRAPH) routeFrame(rSeg, rS, riderF); else frameAt(u, riderF);
  rig.position.copy(riderF.pos);
  riderTargetQuat(u + 0.004, targetQ);
  rig.quaternion.slerp(targetQ, Math.min(1, dt * TURN_RATE[S.turn]));
  viewTick(rawDt);
  rig.updateMatrixWorld(true);
  if (renderer.xr.isPresenting) renderer.xr.updateCamera(camera);

  // timers: recenter countdown, exit confirm, toast
  if (autoRecenterT > 0) { autoRecenterT -= rawDt; if (autoRecenterT <= 0) recenterNow(); }
  if (recenterT > 0) { const before = Math.ceil(recenterT); recenterT -= rawDt; const now = Math.ceil(recenterT);
    if (recenterT <= 0) { recenterNow(); toast('Centered', 'Sit back and enjoy the ride', 2.5); } else if (now !== before) toast('Look where you want "forward"', `Recentering in ${now}â€¦`, 1.2); }
  if (lookArm > 0) lookArm -= rawDt;
  if (exitArm > 0) { exitArm -= rawDt; if (exitArm <= 0) { hudExit.setLabel('Exit'); hudExit.setSelected(false); } }
  if (toastT > 0) { toastT -= rawDt; toastAge += rawDt; toastMesh.material.opacity = Math.max(0, Math.min(1, toastAge / 0.25, toastT / 0.4)); if (toastT <= 0) hideToast(); }
  if (mapLife > 0) { mapLife -= rawDt; if (mapLife <= 0) setMap(false); }
  appearTick(rawDt);

  // comfort frame tightens with speed
  const fBase = state === 'lap' ? 0.95 : (FRAME_BASE[S.vig] || 0);
  frameK += ((fBase === 0 ? 0 : Math.min(0.97, fBase + Math.min(0.35, riderVel / 10))) - frameK) * Math.min(1, rawDt * 2.5);   // eased, never a jump
  frameMat.uniforms.uStrength.value = frameK; comfortFrame.visible = frameK > 0.01 || warm > 0;
  if (warm > 0) { warm--; fadeShell.visible = warm > 0 || viewPhase > 0; }   // first frames draw the hidden overlays once (invisible), so their shaders are ready

  // only draw what is near (keeps the headset frame rate up)
  cullTimer -= rawDt; if (cullTimer < 0) { cullTimer = 0.3; for (let i = 0; i < cullables.length; i++) { const c = cullables[i]; c.obj.visible = c.test(u); } }   // real time, not the capped dt: slow frames still refresh on schedule
  updateParticles(dt, riderS, state === 'stop' || paused ? 0.9 : Math.max(0.9, riderVel * 1.08));
  decorUpdates.forEach(d => { if (d.holder.visible) d.f(dt, ENV.uTime.value); });
  if (worldHooks && worldHooks.update) { try { worldHooks.update(dt, ENV.uTime.value, u, riderVel, state === 'quiz' || state === 'badge' ? 'stop' : state); } catch (e) { if (!hookErr) { hookErr = 1; console.error('[liv] world update failed; ride continues', e); } }
    if (!rig.position.equals(riderF.pos)) { rig.updateMatrixWorld(true); if (renderer.xr.isPresenting) renderer.xr.updateCamera(camera); } }   // a world that floats the rig a little moves the eyes with it, not only the panels
  guide.userData.update && guide.userData.update(dt, ENV.uTime.value);
  if (avatarHolder.visible && avatar.update) { try { avatar.update(dt, ENV.uTime.value, riderVel); } catch (e) { if (!avatarErr) { avatarErr = 1; console.error('[liv] avatar update failed', e); } } }
  audioTick(dt);

  fpsAvg += (1 / Math.max(rawDt, 0.001) - fpsAvg) * 0.05;
  govern(rawDt);
  if (SHOW_FPS) { fpsT -= rawDt; if (fpsT < 0) { fpsT = 1; hudCenter.setLabel(Math.round(fpsAvg) + ' fps'); } }

  // gaze / pointer picking with dwell
  const useMouse = mouseActive && !renderer.xr.isPresenting;
  const hit = pick(useMouse);
  if (hit !== hovered) { if (hovered) hovered.setHover(false); hovered = hit; dwell = 0; dwellNeed = DWELL; exitNeedLeave = lookNeedLeave = false; if (hovered) hovered.setHover(true); }
  dwellAgo += rawDt; if (hovered && !useMouse && !qaNoDwell) { dwell += rawDt; if (dwell >= dwellNeed) { lastDwell = hovered; dwellAgo = 0; activate(hovered); } }
  // things in the world you can find by looking at them (never while a button is under the gaze, never through the stop panel)
  let canFind = !hovered && (state === 'ride' || state === 'stop');
  if (canFind && state === 'stop' && game.targets.length) { pickHits.length = 0; canFind = ray.intersectObject(info.mesh, false, pickHits).length === 0; }
  const gz = game.update(rawDt, ENV.uTime.value, canFind, ray.ray.origin, ray.ray.direction);
  reticleMat.uniforms.uProg.value = hovered ? Math.min(1, dwell / dwellNeed) : gz.prog;
  reticleMat.uniforms.uHover.value = hovered || gz.hover ? 1 : 0;
  reticle.visible = renderer.xr.isPresenting || !mouseActive;
  retDist += ((hovered ? pickDist : gz.hover ? Math.max(1, Math.min(6, gz.dist)) : 2) - retDist) * Math.min(1, rawDt * 6);
  reticle.position.z = -retDist; reticle.scale.setScalar(retDist / 1.4);
  for (let i = 0; i < interactives.length; i++) { const b = interactives[i], want = b.hover ? 1.06 : 1; if (b.grow !== want) { b.grow += (want - b.grow) * Math.min(1, rawDt * 12); if (Math.abs(want - b.grow) < 0.002) b.grow = want; b.mesh.scale.setScalar(b.grow); } }

  if (GRAPH && mapPanel.mesh.visible) placeMapMarker(ENV.uTime.value);
  mapTimer -= dt; if (mapPanel.mesh.visible && mapTimer < 0) { mapTimer = 0.25; try { drawMap(u); } catch (e) { setMap(false); console.error('[liv] map draw failed', e); } }
  uiGuard(rawDt);
  if (qaDraw) renderer.render(scene, camera);
  perfTick(rawDt, performance.now() - tApp);
}

function goSeg(k, s) { if (state === 'choose') { choiceJ = null; state = 'ride'; } rSeg = k; rS = Math.max(0, Math.min(SEGS[k].len, s)); blendOn = false; stopPtr = 0; prevSeg = SEGS[k].pred; riderS = SEGS[k].off + rS; }
/* small hook for automated QA */
window.__liv = { stops,
  // test tools: stop the clock (hold), then run single frames of an exact length (step). vel >= 0 rides at that fixed speed, through stops and forks
  qa: { THREE, scene, camera, rig, renderer, ui: [uiAnchor, reticle, comfortFrame, fadeShell], L, loopLen: LOOP_LEN, u: () => riderS / L, stops, xr: () => ({ ...xrRec, run: xrRun }), warm: warmInfo, sfx, audio: () => AC && ({ state: AC.state, master: master.gain.value }),
    button(label) { const b = interactives.find(x => x.label === label && visibleDeep(x.mesh)); return b ? b.mesh : null; },
    noDwell(v) { qaNoDwell = v; }, press(key, i) { setRows.find(r => r.key === key).btns[i].onSelect(); }, leaveButton() { exitNeedLeave = lookNeedLeave = false; }, begin() { setView(0); showInfo(false); settingsGroup.visible = false; hideToast(); state = 'ride'; if (paused) togglePause(); }, stop(i) { arriveStop(i); },
    hold(v) { renderer.setAnimationLoop(v ? null : frame); }, step(d, vel = -1, draw = true) { qaDt = d; qaVel = vel; qaDraw = draw; try { frame(0); } finally { qaDt = 0; qaVel = -1; qaDraw = true; } } }, hzAt(u) { const f = mkF(); frameAt(u, f); return Math.round(Math.hypot(f.T.x, f.T.z) * 100) / 100; }, yawAt(u) { const f = mkF(); frameAt(u, f); return Math.round(Math.atan2(-f.T.x, -f.T.z) * 180 / Math.PI); }, ru() { return Math.round(riderS / L * 1000) / 1000; }, heading() { const e = new THREE.Euler().setFromQuaternion(rig.quaternion, "YXZ"); const T = riderF.T; if (Math.hypot(T.x, T.z) < 0.5) return 0; const ty = Math.atan2(-T.x, -T.z); let d = e.y - ty; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.round(d * 180 / Math.PI); }, hideUI() { uiAnchor.visible = false; reticle.scale.setScalar(0.0001); document.getElementById('back-btn').style.display = 'none'; },
  jump(i) { if (GRAPH) { goSeg(stops[i].segK, stops[i].at); stopPtr = segStops[rSeg].indexOf(stops[i]) + 1; } else riderS = stops[i].u * L; cullTimer = 0; arriveStop(i); },
  at(u) { if (GRAPH) { const x = wrap(u) * L, g = segOfGlobal(x); goSeg(g.k, x - g.off); } else riderS = wrap(u) * L; cullTimer = 0; },
  // route graph QA: put the rider on a segment (id or index) at metres s; read the route state
  goSeg(id, s = 0) { if (!GRAPH) return false; goSeg(typeof id === 'number' ? id : SEG_IX[id], s); cullTimer = 0; return true; },
  route: GRAPH ? () => ({ seg: SEGS[rSeg].id, s: rS, len: SEGS[rSeg].len, prev: prevSeg >= 0 ? SEGS[prevSeg].id : null, chosen: Object.fromEntries(Object.entries(chosen).map(([j, k]) => [j, SEGS[k].id])),
    choice: choiceJ, choiceT, choices: choiceJ ? JUNC[choiceJ].choices.map(c => ({ label: c.label, seg: c.seg })) : [], def: choiceJ ? JUNC[choiceJ].choices[choiceDef].label : null, loopLen: LOOP_LEN, segs: SEGS.map(g => ({ id: g.id, len: g.len, off: g.off, junction: g.junction })) }) : null, get state() { return state; }, get u() { return riderS / L; }, get fps() { return fpsAvg; },
  settings: () => S, set(k, v) { if (k === 'view') return setView(v); S[k] = v; syncSettingsUI(); }, openSettings, togglePause, recenterNow, info: () => renderer.info.render,
  // v3 QA: view, perf numbers, governor, game layer. game.addTarget puts a small test marker beside the path d metres ahead (tools/game-test.mjs)
  setView, setMode, perf: () => ({ ...perfLast, quality, qStep, govRaised, govLocked, foveation: FOV_LVL, view: viewMode, viewPhase, fade: fadeMat.opacity, frame: frameK }),
  game: { state: () => game.snapshot(),
    // QA: drop the world's own missions, questions and targets so tools/game-test.mjs checks the engine with only its own test items
    isolate() { WORLD.missions = null; stops.forEach(s => { delete s.quiz; }); game.targets.length = 0; game.buildMissions(); return game.missions.length; },
    setQuiz(i, q) { stops[i].quiz = q; game.buildMissions(); },
    addTarget(d = 6, o = {}) { const f = mkF(); if (GRAPH) relFrame(d, f); else frameAt((riderS + d) / L, f);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd23a, fog: false, toneMapped: false })); m.position.copy(f.pos).addScaledVector(f.N, o.side ?? 0.5).addScaledVector(f.B, o.up ?? 0.2);
      scene.add(m); m.updateMatrixWorld(true); game.target(m, { tag: 'test', label: 'Test target', fact: 'This marker only exists in the automated test.', radius: 0.25, ...o }); return game.targets.length - 1; },
    aim(i) { const t = game.targets[i]; if (!t || renderer.xr.isPresenting) return false; mouseActive = false;
      if (t.isObj) t.obj.getWorldPosition(tmpA); else tmpA.copy(t.pos); camera.getWorldPosition(tmpB); camera.parent.getWorldQuaternion(tmpQ); tmpA.sub(tmpB).normalize().applyQuaternion(tmpQ.invert());
      yaw = Math.atan2(-tmpA.x, -tmpA.z); pitch = Math.asin(Math.max(-1, Math.min(1, tmpA.y))); camera.rotation.set(pitch, yaw, 0, 'YXZ'); return true; } },
  seat: () => ({ q: seat.quaternion.toArray(), p: seat.position.toArray() }), showMap() { setMap(true); drawMap(riderS / L); }, hideMap() { setMap(false); },
  // read-only view of every pop-up, for tools/popup-test.mjs
  ui: () => ({ state, paused, info: visibleDeep(info.mesh), settings: visibleDeep(settingsGroup), map: visibleDeep(mapPanel.mesh), mapLife, toast: toastP.mesh.visible || factP.mesh.visible, toastT, toastTitle,
    quiz: visibleDeep(game.quizGroup), badge: visibleDeep(game.endGroup), mode: game.mode, view: viewMode,
    lapTime, currentStop, nextStop: GRAPH ? graphUpcomingStop() : nextStopIdx, choice: visibleDeep(choiceGroup), seg: GRAPH ? SEGS[rSeg].id : null, activations: activations.slice(), actN, hovered: hovered ? hovered.label : null, buttons: interactives.filter(b => visibleDeep(b.mesh)).map(b => b.label), uiYaw: uiAnchor.rotation.y }),
  // QA: point the on-screen gaze at a visible button (dwell then selects it, exactly like a headset)
  aim(label) { const b = interactives.find(x => x.label === label && visibleDeep(x.mesh)); if (!b || renderer.xr.isPresenting) return false; mouseActive = false;
    b.mesh.getWorldPosition(tmpA); camera.getWorldPosition(tmpB); camera.parent.getWorldQuaternion(tmpQ); tmpA.sub(tmpB).normalize().applyQuaternion(tmpQ.invert());
    yaw = Math.atan2(-tmpA.x, -tmpA.z); pitch = Math.asin(Math.max(-1, Math.min(1, tmpA.y))); camera.rotation.set(pitch, yaw, 0, 'YXZ'); return true; },
  look(y, p = 0) { yaw = y; pitch = p; camera.rotation.set(p, y, 0, 'YXZ'); },
  // QA (tools/flat-test.mjs): share of a visible button's rectangle that is inside the flat view, 0..1 (null if no such button)
  onScreen(label) { const b = interactives.find(x => x.label === label && visibleDeep(x.mesh)); if (!b) return null; scene.updateMatrixWorld(true);
    const g = b.mesh.geometry.parameters; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { tmpA.set(sx * g.width / 2, sy * g.height / 2, 0).applyMatrix4(b.mesh.matrixWorld).project(camera); x0 = Math.min(x0, tmpA.x); x1 = Math.max(x1, tmpA.x); y0 = Math.min(y0, tmpA.y); y1 = Math.max(y1, tmpA.y); }
    if (arguments[1] === 'px') return [(x0 + 1) / 2 * innerWidth, (1 - y1) / 2 * innerHeight, (x1 + 1) / 2 * innerWidth, (1 - y0) / 2 * innerHeight].map(Math.round);
    const ix = Math.max(0, Math.min(1, x1) - Math.max(-1, x0)), iy = Math.max(0, Math.min(1, y1) - Math.max(-1, y0)); return +((ix * iy) / Math.max(1e-6, (x1 - x0) * (y1 - y0))).toFixed(3); } };

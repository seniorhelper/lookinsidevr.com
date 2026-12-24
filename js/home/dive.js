// The live dive behind the homepage headline. The film of the three real rides is shown on a flat window inside a three.js scene: the camera can turn
// inside the picture (mouse, sideways swipe, phone tilt), scrolling dives deeper, and petals, pollen, bubbles and dust float past in real 3D in front.
// Loaded by home.js only when the page is idle and the visitor's settings allow motion. The still picture stays underneath as the fallback.
import * as THREE from '/vendor/three/three.module.min.js';

const V = '7.0', CALM = [16.2, 19.4];                           // the seconds between the grass stems play slower: stems passing quickly could flicker
const HALF_V = Math.tan(39 * Math.PI / 180);                    // the rides were filmed with a 78 degree tall view, 4:3
const SHAPES = { wide: { w: HALF_V * 2 * 4 / 3, h: HALF_V * 2 * 5 / 6, zoom: 1.2 }, tall: { w: HALF_V * 2 * 0.75, h: HALF_V * 2, zoom: 1.12 } };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function startDive(box, { onPlace, onFail, legs }) {
  const shape = box.clientWidth > box.clientHeight * 0.95 ? 'wide' : 'tall', S = SHAPES[shape];
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power', stencil: false });
  if (!renderer.getContext()) throw new Error('no webgl');
  let ratio = Math.min(window.devicePixelRatio || 1, 1.75); renderer.setPixelRatio(ratio); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true');

  /* ---- the film ---- */
  const video = document.createElement('video'); video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); video.preload = 'auto'; video.disablePictureInPicture = true;
  const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iphone|ipad/i.test(navigator.userAgent), webm = !safari && video.canPlayType('video/webm; codecs="vp9"') === 'probably';
  video.src = `/assets/home/dive-${shape}.${webm ? 'webm' : 'mp4'}?v=${V}`;
  if (webm) video.addEventListener('error', () => { if (video.src.includes('.webm')) { video.src = `/assets/home/dive-${shape}.mp4?v=${V}`; if (run) play(); } else fail(); }); else video.addEventListener('error', () => fail());

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.05, 20), tex = new THREE.VideoTexture(video);
  tex.colorSpace = THREE.NoColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  // the film is already in screen colors: draw it exactly as it is
  const film = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(map, v).rgb, 1.0); }' }));
  film.renderOrder = -1; film.frustumCulled = false; const window3d = new THREE.Group(); window3d.add(film); film.position.z = -1; scene.add(window3d);

  /* ---- things that drift past, in real depth ---- */
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const time = { value: 0 }, mix3 = { value: new THREE.Vector3(1, 0, 0) }, travel = { value: 0 }, px = { value: 1 };
  // specks: pollen in the garden, plankton in the reef, dust in the cave
  const NP = shape === 'wide' ? 170 : 110, pp = new Float32Array(NP * 3), ps = new Float32Array(NP * 2);
  for (let i = 0; i < NP; i++) { pp[i * 3] = rnd(); pp[i * 3 + 1] = rnd(); pp[i * 3 + 2] = rnd(); ps[i * 2] = 0.5 + rnd() * rnd() * 1.6; ps[i * 2 + 1] = rnd() * 6.28; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('s', new THREE.BufferAttribute(ps, 2));
  const specks = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: time, m: mix3, d: travel, px },
    vertexShader: `attribute vec2 s; uniform float t, d, px; uniform vec3 m; varying float a;
      void main(){ vec3 p = position; p.z = fract(p.z + d * 0.16); float z = mix(3.2, 0.32, p.z); p.y = fract(p.y + d * (0.10 * m.x) + t * (0.012 * m.y - 0.006 * m.z));
        vec2 q = (p.xy - 0.5) * vec2(3.4, 2.6) * (0.35 + 0.65 * z) + 0.02 * vec2(sin(t * 0.7 + s.y), cos(t * 0.5 + s.y * 2.0));
        vec4 v = viewMatrix * vec4(q, -z, 1.0); gl_Position = projectionMatrix * v; float r = 0.0042 * s.x; gl_PointSize = clamp(r * px / z, 1.5, 26.0 * px / 900.0);
        a = smoothstep(0.0, 0.18, p.z) * (1.0 - smoothstep(0.86, 1.0, p.z)) * mix(0.55, 0.16, smoothstep(0.55, 1.0, p.z)) * smoothstep(0.0, 0.1, p.y) * (1.0 - smoothstep(0.9, 1.0, p.y)) * (0.75 * m.x + 0.6 * m.y + 0.4 * m.z); }`,
    fragmentShader: `uniform vec3 m; varying float a; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float k = 1.0 - smoothstep(0.35, 1.0, r); vec3 c = m.x * vec3(1.0, 0.96, 0.74) + m.y * vec3(0.80, 0.95, 1.0) + m.z * vec3(1.0, 0.90, 0.76); gl_FragColor = vec4(c, k * a); }` }));
  specks.frustumCulled = false; specks.renderOrder = 1; scene.add(specks);
  // bubbles: clear balls with a bright rim, only in the reef
  const NB = 16, ball = new THREE.IcosahedronGeometry(1, 3), bg = new THREE.InstancedBufferGeometry(); bg.index = ball.index; bg.attributes.position = ball.attributes.position; bg.instanceCount = NB;
  const bi = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) { bi[i * 4] = (i % 2 ? 1 : -1) * (0.22 + rnd() * 0.78); bi[i * 4 + 1] = rnd(); bi[i * 4 + 2] = 0.55 + rnd() * 1.7; bi[i * 4 + 3] = 0.009 + rnd() * rnd() * 0.034; } bg.setAttribute('i', new THREE.InstancedBufferAttribute(bi, 4));
  const bubbles = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: time, m: mix3 },
    vertexShader: `attribute vec4 i; uniform float t; uniform vec3 m; varying vec3 n; varying float a, h; void main(){ float y = fract(i.y + t * (0.05 + i.w * 2.0)); vec3 c = vec3(i.x * (0.45 + 0.62 * i.z) + 0.02 * sin(t * 1.6 + i.y * 40.0), (y - 0.5) * 2.6 * (0.4 + 0.6 * i.z), -i.z);
        vec3 p = position * vec3(1.0, 0.86 + 0.05 * sin(t * 3.0 + i.y * 30.0), 1.0); n = normalize(mat3(viewMatrix) * p); h = position.y; a = m.y * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.92, 1.0, y)); gl_Position = projectionMatrix * viewMatrix * vec4(c + p * i.w, 1.0); }`,
    fragmentShader: `varying vec3 n; varying float a, h; void main(){ vec3 N = normalize(n); float f = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.2); float g = smoothstep(0.90, 0.97, dot(N, normalize(vec3(-0.45, 0.6, 0.66)))) + 0.35 * smoothstep(0.93, 0.98, dot(N, normalize(vec3(0.5, -0.55, 0.67))));
        vec3 c = mix(vec3(0.45, 0.80, 0.95), vec3(0.93, 0.99, 1.0), clamp(f * 0.7 + 0.3 * h + g, 0.0, 1.0)); gl_FragColor = vec4(c, a * clamp(0.05 + f * 0.75 + g * 0.9, 0.0, 0.92)); }` }));
  bubbles.frustumCulled = false; bubbles.renderOrder = 2; scene.add(bubbles);
  // petals from the daisies, tumbling up past you as you fall; only in the garden
  const NL = 9, leaf = new THREE.PlaneGeometry(0.34, 1, 4, 10), lp = leaf.attributes.position;
  for (let k = 0; k < lp.count; k++) { const y = lp.getY(k) + 0.5, x = lp.getX(k), w = Math.pow(Math.sin(Math.PI * Math.pow(y * 0.94 + 0.03, 0.62)), 0.6); lp.setXYZ(k, x * w, y - 0.5, 0.22 * (y - 0.5) * (y - 0.5) * 4 * 0.5 + 0.5 * x * x * 4); }
  const lg = new THREE.InstancedBufferGeometry(); lg.index = leaf.index; lg.attributes.position = leaf.attributes.position; lg.attributes.uv = leaf.attributes.uv; lg.instanceCount = NL;
  const li = new Float32Array(NL * 4); for (let i = 0; i < NL; i++) { li[i * 4] = (i % 2 ? 1 : -1) * (0.3 + rnd() * 0.7); li[i * 4 + 1] = (i + rnd() * 0.6) / NL; li[i * 4 + 2] = 0.8 + rnd() * 1.5; li[i * 4 + 3] = 0.05 + rnd() * 0.035; } lg.setAttribute('i', new THREE.InstancedBufferAttribute(li, 4));
  const petals = new THREE.Mesh(lg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: time, m: mix3, d: travel },
    vertexShader: `attribute vec4 i; uniform float t, d; uniform vec3 m; varying vec2 u; varying float l, a; mat3 rx(float q){ float c = cos(q), s = sin(q); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); } mat3 rz(float q){ float c = cos(q), s = sin(q); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
      void main(){ u = uv; float ph = i.y * 37.0, y = fract(i.y + d * 0.22 + t * 0.03); mat3 R = rz(ph + 0.5 * sin(t * 0.6 + ph)) * rx(ph * 1.7 + t * (0.5 + 0.5 * fract(ph))); vec3 p = R * position * i.w; vec3 n = R * vec3(0.0, 0.0, 1.0); l = abs(dot(n, normalize(vec3(0.3, 0.85, 0.4))));
        vec3 c = vec3(i.x * (0.4 + 0.62 * i.z) + 0.05 * sin(t * 0.8 + ph), (y - 0.5) * 2.9 * (0.4 + 0.6 * i.z), -i.z); a = smoothstep(0.35, 0.8, m.x) * smoothstep(0.0, 0.06, y) * (1.0 - smoothstep(0.94, 1.0, y)); gl_Position = projectionMatrix * viewMatrix * vec4(c + p, 1.0); }`,
    fragmentShader: `varying vec2 u; varying float l, a; void main(){ float rib = 0.96 + 0.04 * cos((u.x - 0.5) * 34.0); vec3 c = mix(vec3(0.62, 0.66, 0.50), vec3(0.97, 0.96, 0.91), 0.25 + 0.75 * l) * rib * mix(vec3(0.86, 0.88, 0.55), vec3(1.0), smoothstep(0.0, 0.25, u.y)); gl_FragColor = vec4(c, a * smoothstep(0.0, 0.07, u.x) * (1.0 - smoothstep(0.93, 1.0, u.x))); }` }));
  petals.frustumCulled = false; petals.renderOrder = 3; scene.add(petals);

  /* ---- looking around ---- */
  let W = 0, H = 0, maxYaw = 0, maxPitch = 0, viewH = 1; const look = { x: 0, y: 0, tx: 0, ty: 0 }; let sink = 0, sinkT = 0;
  const fit = () => { W = box.clientWidth; H = box.clientHeight; if (!W || !H) return; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); px.value = H * ratio; cam.aspect = W / H; aim(); };
  const aim = () => { const a = cam.aspect; viewH = Math.min(S.h, S.w / a) / (S.zoom + 0.45 * sink); cam.fov = 2 * Math.atan(viewH / 2) * 180 / Math.PI; cam.updateProjectionMatrix();
    maxYaw = Math.max(0, Math.atan(S.w / 2) - Math.atan(viewH * a / 2)) * 0.9; maxPitch = Math.max(0, Math.atan(S.h / 2) - Math.atan(viewH / 2)) * 0.8; };
  const hero = box.closest('section');
  const onMove = e => { if (e.pointerType === 'touch') { if (drag) { look.tx = clamp(drag.x + (drag.px - e.clientX) / W * 2.4, -1, 1); } return; } look.tx = clamp((e.clientX / W) * 2 - 1, -1, 1); look.ty = clamp(((e.clientY - 64) / H) * 2 - 1, -1, 1); };
  let drag = null; const onDown = e => { if (e.pointerType === 'touch') drag = { px: e.clientX, x: look.tx }; }, onUp = () => { drag = null; };
  // phone tilt: only on phones that share it without asking. Nothing here ever asks
  let tilt0 = null; const onTilt = e => { if (e.gamma === null || e.beta === null || drag) return; const land = W > H, g = land ? e.beta : e.gamma, b = land ? e.gamma : e.beta; if (!tilt0) tilt0 = { g, b }; tilt0.g += (g - tilt0.g) * 0.004; tilt0.b += (b - tilt0.b) * 0.004; look.tx = clamp((g - tilt0.g) / 22, -1, 1); look.ty = clamp((b - tilt0.b) / 22, -1, 1); };
  const onScroll = () => { sinkT = clamp(-box.getBoundingClientRect().top / Math.max(1, H) + 64 / Math.max(1, H), 0, 1); };
  hero.addEventListener('pointermove', onMove, { passive: true }); hero.addEventListener('pointerdown', onDown, { passive: true }); for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, onUp, { passive: true });
  window.addEventListener('deviceorientation', onTilt, { passive: true }); window.addEventListener('scroll', onScroll, { passive: true }); const ro = new ResizeObserver(fit); ro.observe(box);

  /* ---- running ---- */
  let run = false, shown = false, raf = 0, last = 0, slow = 0, n = 0, place = -1, dead = false; const fade = [1, 0, 0];
  const fail = () => { if (dead) return; dead = true; run = false; cancelAnimationFrame(raf); canvas.remove(); try { renderer.dispose(); } catch {} onFail && onFail(); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(); });
  const play = () => { const p = video.play(); if (p) p.catch(e => { if (e.name === 'NotAllowedError') window.addEventListener('touchend', () => { if (run) video.play().catch(() => {}); }, { once: true, passive: true }); }); };
  const frame = now => { if (!run) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (video.readyState < 2) return;
    const T = video.currentTime; let k = 0; for (let i = 0; i < legs.length; i++) if (T >= legs[i].from) k = legs[i].id;
    if (k !== place) { place = k; onPlace && onPlace(k); }
    for (let i = 0; i < 3; i++) fade[i] += ((i === k ? 1 : 0) - fade[i]) * Math.min(1, dt * 3.5); mix3.value.set(fade[0], fade[1], fade[2]);
    sink += (sinkT - sink) * Math.min(1, dt * 6); look.x += (look.tx - look.x) * Math.min(1, dt * 3.2); look.y += (look.ty - look.y) * Math.min(1, dt * 3.2);
    time.value += dt; travel.value += dt * (1 + 2.2 * sink); const rate = T > CALM[0] && T < CALM[1] ? 0.75 : 1; if (video.playbackRate !== rate) video.playbackRate = rate;
    aim(); cam.rotation.set(-look.y * maxPitch, -look.x * maxYaw, 0, 'YXZ'); cam.position.set(look.x * 0.07, -look.y * 0.05, 0); window3d.position.copy(cam.position);
    renderer.render(scene, cam);
    if (!shown) { shown = true; box.append(canvas); requestAnimationFrame(() => canvas.classList.add('on')); }
    // a slow machine gets fewer pixels first, then only the film
    n++; if (dt > 0.024) slow++; if (n === 90) { if (slow > 45) { if (ratio > 1) { ratio = 1; fit(); } else { petals.visible = bubbles.visible = specks.visible = false; } } n = slow = 0; } };
  fit(); onScroll();
  return { video, get running() { return run; }, start() { if (dead || run) return; run = true; last = performance.now(); play(); raf = requestAnimationFrame(frame); }, stop() { run = false; cancelAnimationFrame(raf); video.pause(); }, still() { if (shown && !run) renderer.render(scene, cam); } };
}

// Shaders for the cave. Light is baked offline into every vertex (color + main direction), so the rock can answer to its
// scanned normal maps and shine where it is wet without any live shadow maps.
export const COMMON = /* glsl */`
  uniform float uTime; uniform vec4 uRip[10]; // x, z, age, strength
  float ripH(vec2 p, out vec2 g){ g = vec2(0.0); float h = 0.0;
    vec2 a = vec2(p.x * 1.7 + uTime * 0.21, p.y * 1.3 - uTime * 0.17), b = vec2(p.x * -0.9 + p.y * 0.8 + uTime * 0.13, p.x * 0.6 + p.y * 1.1 + uTime * 0.19);
    g += 0.0036 * vec2(cos(a.x + sin(a.y)), cos(a.y + sin(a.x))) + 0.0030 * vec2(cos(b.x * 0.6 + sin(b.y * 0.5)), sin(b.y * 0.6 + cos(b.x * 0.5)));
    for (int i = 0; i < 10; i++) { vec4 r = uRip[i]; if (r.w < 0.001) continue; vec2 d = p - r.xy; float l = length(d) + 1e-3, w = l - r.z * 0.85; float e = r.w * exp(-w * w * 9.0) * exp(-l * 0.35) * smoothstep(0.0, 0.25, l); g += d / l * e * cos(w * 13.0) * 0.16; }
    return h; }`;
const DITHER = /* glsl */`gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;`;

export const ROCK_VS = /* glsl */`
  precision highp float;
  attribute vec4 aN, aL, aD, aT, aM;
  uniform vec3 uEye; uniform float uWY;
  varying vec3 vP, vN, vL, vD, vT; varying vec4 vW; varying vec4 vX;
  ${COMMON}
  void main(){
    vec3 p = position / 256.0; p.y -= 30.0; vP = p;
    vN = aN.xyz * 2.0 - 1.00392; float m = aL.w * aL.w * 6.0; vL = aL.rgb * aL.rgb * m; vD = (aD.xyz * 2.0 - 1.00392) * 1.004;
    vT = aT.rgb * aT.rgb; vW = vec4(aM.x, aM.y, aD.w, aT.w); vX = vec4(aN.w, aM.z, aM.w, 0.0);
    #ifdef MIRROR
      vec3 q = vec3(p.x, 2.0 * uWY - p.y, p.z), e = cameraPosition; float t = clamp((e.y - uWY) / max(0.05, e.y - q.y), 0.0, 1.0); vec2 g; ripH(mix(e.xz, q.xz, t), g);
      float far = length(q - e) * (1.0 - t); q.xz += g * min(far, 26.0) * 2.0; q.y += (g.x + g.y) * min(far, 26.0) * 1.2; p = q;
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;

export const ROCK_FS = /* glsl */`
  precision highp float; precision highp sampler2DArray;
  uniform sampler2DArray tA, tN; uniform sampler2D tDepth; uniform vec4 uRect; uniform samplerCube tEnv0, tEnv1; uniform float uEnvK;
  uniform vec3 uLamp, uLampC, uPing, uPingC, uFogC, uEye; uniform float uFogD, uWY, uFloorL, uBaseL;
  varying vec3 vP, vN, vL, vD, vT; varying vec4 vW; varying vec4 vX;
  vec3 wA; vec3 P0x, P0y; vec3 cA; vec3 nA; float hA;
  void lay(float L, float w, float s){
    vec3 p = vP * s, dx = P0x * s, dy = P0y * s; vec4 a = vec4(0.0); vec3 n = vec3(0.0);
    if (wA.x > 0.0) { vec4 t = textureGrad(tN, vec3(p.zy, L), dx.zy, dy.zy); a += vec4(textureGrad(tA, vec3(p.zy, L), dx.zy, dy.zy).rgb, t.b) * wA.x; n += vec3(0.0, t.g * 2.0 - 1.0, t.r * 2.0 - 1.0) * wA.x; }
    if (wA.y > 0.0) { vec4 t = textureGrad(tN, vec3(p.xz, L), dx.xz, dy.xz); a += vec4(textureGrad(tA, vec3(p.xz, L), dx.xz, dy.xz).rgb, t.b) * wA.y; n += vec3(t.r * 2.0 - 1.0, 0.0, t.g * 2.0 - 1.0) * wA.y; }
    if (wA.z > 0.0) { vec4 t = textureGrad(tN, vec3(p.xy, L), dx.xy, dy.xy); a += vec4(textureGrad(tA, vec3(p.xy, L), dx.xy, dy.xy).rgb, t.b) * wA.z; n += vec3(t.r * 2.0 - 1.0, t.g * 2.0 - 1.0, 0.0) * wA.z; }
    cA += a.rgb * w; hA += a.a * w; nA += n * w; }
  float ggx(float nh, float r){ float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d); }
  void main(){
    #ifdef MIRROR
      // the mirror copy only exists where the line of sight really crosses open water
      { vec3 q = vec3(vP.x, 2.0 * uWY - vP.y, vP.z); float tt = (cameraPosition.y - uWY) / max(cameraPosition.y - q.y, 0.001); vec2 h = (mix(cameraPosition.xz, q.xz, tt) - uRect.xy) * uRect.zw; if (cameraPosition.y < uWY + 0.05 || texture(tDepth, h).r < 0.002) discard; }
      vec3 eye = vec3(cameraPosition.x, 2.0 * uWY - cameraPosition.y, cameraPosition.z);
    #else
      vec3 eye = cameraPosition;
    #endif
    vec3 N = normalize(vN), V = eye - vP; float dist = length(V); V /= dist;
    P0x = dFdx(vP) * 0.62; P0y = dFdy(vP) * 0.62;
    wA = pow(abs(N), vec3(5.0)); wA /= wA.x + wA.y + wA.z; wA = max(wA - 0.12, 0.0); wA /= wA.x + wA.y + wA.z;
    float cal = vW.x, mud = vW.y, moss = vW.z, str = vW.w, tr = vX.z;
    cA = vec3(0.0); nA = vec3(0.0); hA = 0.0;
    #ifdef BARK
      lay(6.0, 1.0 - moss * 0.75, 0.75); if (moss > 0.03) lay(3.0, moss * 0.75, 0.5);
      vec3 tint = vT * 1.6;
    #else
      // height-aware blend keeps the borders between materials broken up like real rock
      float br = texture(tN, vec3(vP.xz * 0.31 + vP.y * 0.17, 0.0)).b - 0.5;
      mud = clamp(mud + br * 1.3 * mud * (1.0 - mud) * 3.0, 0.0, 1.0); moss = clamp(moss + br * 1.6 * moss * (1.0 - moss) * 3.0, 0.0, 1.0); cal = clamp(cal + br * 0.9 * cal * (1.0 - cal) * 3.0, 0.0, 1.0);
      float left = 1.0 - moss, wm = mud * left; left -= wm; float wc = cal * left; left -= wc; float ws = str * left; left -= ws;
      if (left > 0.03) lay(0.0, left, 0.36); if (ws > 0.03) lay(4.0, ws, 0.27); if (wc > 0.03) { lay(1.0, wc, 0.50); if (dist < 22.0) { vec3 k = cA; float hk = hA; lay(0.0, wc * 0.75, 0.62); cA = k; hA = mix(hk, hA - hk * 0.25, 0.6 * wc); } } if (wm > 0.03) lay(uFloorL, wm, uFloorL > 4.5 ? 0.5 : 0.40); if (moss > 0.03) lay(3.0, moss, 0.42);
      float tot = max(0.2, step(0.03, left) * left + step(0.03, ws) * ws + step(0.03, wc) * wc + step(0.03, wm) * wm + step(0.03, moss) * moss); cA /= tot; hA /= tot; nA /= tot;
      vec3 tint = mix(vT * 1.35, vec3(1.0), moss * 0.9);
    #endif
    // a second, finer octave of grain close to the eye
    { float nr = 1.0 - smoothstep(5.0, 13.0, dist); if (nr > 0.0) { vec2 q = wA.y > 0.5 ? vP.xz : (wA.x > wA.z ? vP.zy : vP.xy); vec4 t = texture(tN, vec3(q * 1.73, 0.0)); vec2 g = (t.rg - 0.5) * 1.7 * nr; nA += wA.y > 0.5 ? vec3(g.x, 0.0, g.y) : (wA.x > wA.z ? vec3(0.0, g.y, g.x) : vec3(g.x, g.y, 0.0)); cA *= 1.0 + (t.b - 0.45) * 0.95 * nr; } }
    // large soft patches break up any tiling
    float mac = texture(tN, vec3(vP.xz * 0.043 + vec2(vP.y * 0.031, 0.0), 0.0)).b; tint *= 0.86 + 0.28 * mac;
    #ifndef BARK
      // growth layers: thin darker and lighter bands that wander along the walls
      { float wv = vP.x * 0.035 + vP.z * 0.031, bd = texture(tN, vec3(wv, vP.y * 0.21 + wv * 0.6, 4.0)).b, wl = 1.0 - abs(N.y); tint *= mix(1.0, 0.66 + 0.62 * smoothstep(0.15, 0.80, bd), wl * (1.0 - moss) * 0.85); hA = mix(hA, bd, 0.22 * wl); }
    #endif
    vec3 alb = cA * tint; float wet = clamp(vX.x * 1.15 - moss * 0.35 - 0.10 + (0.5 - hA) * 0.5, 0.0, 1.0);
    #ifdef BARK
      wet *= 0.5;
    #endif
    alb *= mix(1.0, 0.72, wet * (1.0 - 0.6 * cal)); 
    float fade = 1.0 - smoothstep(10.0, 34.0, dist) * 0.6; vec3 n = normalize(N + nA * 1.6 * fade);
    // baked light, re-aimed by the scanned normals
    float dl = length(vD); vec3 D = vD / max(dl, 1e-3); float k = clamp(dl * 1.05, 0.0, 0.95) * (1.0 - 0.65 * tr);
    float ra = mix(1.0, clamp((dot(D, n) + 0.12) / max(dot(D, N) + 0.12, 0.22), 0.05, 2.0), k);
    float cav = mix(0.46, 1.12, smoothstep(0.10, 0.68, hA)); cav = mix(1.0, cav, fade);
    vec3 E = vL * ra * cav; float ao = vX.y; E *= mix(0.50, 1.06, smoothstep(0.12, 0.72, ao));
    // the soft lamp the rider carries, and the light that answers a look
    vec3 l1 = uLamp - vP; float d1 = dot(l1, l1); l1 *= inversesqrt(d1); vec3 e1 = uLampC * (max(dot(n, l1), 0.0) * 0.85 + 0.15) / (1.0 + d1 * 0.10) * (0.35 + 0.65 * ao) * cav;
    vec3 l2 = uPing - vP; float d2 = dot(l2, l2); e1 += uPingC * (max(dot(n, l2 * inversesqrt(d2)), 0.0) * 0.6 + 0.4) * exp(-d2 * 0.22);
    vec3 col = alb * (E + e1);
    // wet shine: main baked light, the lamp, and the cave itself as a reflection
    float r = clamp(mix(0.82, 0.35, wet) + (0.5 - hA) * 0.22, 0.35, 0.95); r = min(1.0, r + smoothstep(6.0, 40.0, dist) * 0.12); float nv = max(dot(n, V), 0.02), F = 0.035 + 0.965 * pow(1.0 - nv, 5.0) * (1.0 - r * 0.75);
    vec3 hb = normalize(D + V); float s1 = min(ggx(max(dot(n, hb), 0.0), r), 7.0) * max(dot(n, D), 0.0) * dl; vec3 hl = normalize(l1 + V); float s2 = min(ggx(max(dot(n, hl), 0.0), r), 6.0) * max(dot(n, l1), 0.0) / (1.0 + d1 * 0.10);
    vec3 R = reflect(-V, n); vec3 env = mix(textureLod(tEnv0, R, r * 6.0).rgb, textureLod(tEnv1, R, r * 6.0).rgb, uEnvK);
    env *= mix(0.30, 1.0, smoothstep(0.0, 0.30, dot(vL, vec3(0.33))));
    col += (0.075 + F * 0.25 + 0.10 * cal * smoothstep(0.62, 0.90, hA)) * wet * (s1 * vL + s2 * uLampC) + env * F * wet * wet * ao * 0.9;
    #ifndef BARK
      col += alb * vL * tr * 0.55 * vec3(1.0, 0.66, 0.36) * pow(1.0 - nv, 2.0);
    #endif
    float f = 1.0 - exp(-dist * uFogD); col = mix(col, uFogC, f);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    ${DITHER}
  }`;

export const CRYSTAL_FS = /* glsl */`
  precision highp float; precision highp sampler2DArray;
  uniform sampler2DArray tN; uniform sampler2D tDepth; uniform vec4 uRect; uniform samplerCube tEnv0, tEnv1; uniform float uEnvK, uTime;
  uniform vec3 uLamp, uLampC, uPing, uPingC, uFogC; uniform float uFogD, uWY; uniform vec4 uHit; // id, amount, reach
  varying vec3 vP, vN, vL, vD, vT; varying vec4 vW; varying vec4 vX;
  vec3 env(vec3 d, float l){ return mix(textureLod(tEnv0, d, l).rgb, textureLod(tEnv1, d, l).rgb, uEnvK); }
  void main(){
    #ifdef MIRROR
      // the mirror copy only exists where the line of sight really crosses open water
      { vec3 q = vec3(vP.x, 2.0 * uWY - vP.y, vP.z); float tt = (cameraPosition.y - uWY) / max(cameraPosition.y - q.y, 0.001); vec2 h = (mix(cameraPosition.xz, q.xz, tt) - uRect.xy) * uRect.zw; if (cameraPosition.y < uWY + 0.05 || texture(tDepth, h).r < 0.002) discard; }
      vec3 eye = vec3(cameraPosition.x, 2.0 * uWY - cameraPosition.y, cameraPosition.z);
    #else
      vec3 eye = cameraPosition;
    #endif
    vec3 N = normalize(vN), V = eye - vP; float dist = length(V); V /= dist; float w = vW.x * 3.0, id = vW.y;
    vec3 ax = normalize(vD), bx = normalize(cross(ax, abs(ax.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), cx = cross(ax, bx);
    vec3 cold = vec3(0.80, 0.92, 1.05); vec3 q = vec3(dot(vP, ax), dot(vP, bx), dot(vP, cx)) + id * 37.0;
    // fine growth striations along the faces
    float near = 1.0 - smoothstep(8.0, 30.0, dist);
    vec4 s0 = texture(tN, vec3(vec2(q.y + q.z * 0.7, q.x * 0.10) * 0.40, 0.0)); vec3 n = normalize(N + (bx * (s0.r - 0.5) + cx * (s0.g - 0.5)) * 0.16 * near);
    vec3 I = refract(-V, n, 0.657); vec3 iq = vec3(dot(I, ax), dot(I, bx), dot(I, cx));
    // walk into the crystal: milky veils, cleavage sheets and healed fractures at five depths, each with real parallax
    float milk = 0.0, sheet = 0.0, acc = 1.0;
    for (int i = 0; i < 5; i++) { float d = w * (0.07 + float(i) * 0.19); vec3 p = q + iq * d; float g = texture(tN, vec3(p.xy * vec2(0.11, 0.26) + p.z * 0.17, 7.0)).b, h = texture(tN, vec3(p.xz * vec2(0.12, 0.21) + 0.37, 0.0)).b;
      milk += smoothstep(0.42, 0.78, g) * acc * 0.42; float pl = abs(fract((p.y * 0.8 + p.x * 0.05 + id * 5.0) / max(w * 0.42, 0.12)) - 0.5); sheet += smoothstep(0.05, 0.0, pl) * smoothstep(0.45, 0.75, h) * acc * 0.30; acc *= 0.80; }
    float nv = max(dot(n, V), 0.0), F = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
    float e = min(vW.z, 1.0 - vW.z), ew = fwidth(vW.z); float edge = (1.0 - smoothstep(0.0, 0.035 + ew * 1.5, e)) * (1.0 - smoothstep(0.10, 0.45, ew));
    float side = abs(vT.x - 0.5) * 2.0; float thick = 0.45 + 0.55 * (1.0 - side * side);
    vec3 thru = env(normalize(-V + I * 0.8), 1.2), deep = env(I, 3.6);
    float lm = dot(vL, vec3(0.3, 0.5, 0.2)); vec3 body = mix(vL, vec3(lm), 0.30) * vec3(0.92, 0.98, 1.04) + vec3(0.02, 0.026, 0.03); float rim = pow(1.0 - nv, 3.0);
    // long growth streaks seen at two depths
    vec3 p1 = q + iq * w * 0.12, p2 = q + iq * w * 0.55; float st = smoothstep(0.58, 0.86, texture(tN, vec3(p1.y * 0.9 + p1.z * 0.7, p1.x * 0.035, 0.0)).b) * 0.55 + smoothstep(0.55, 0.85, texture(tN, vec3(p2.y * 0.6 - p2.z * 0.8, p2.x * 0.03, 0.0)).b) * 0.45;
    float veil = smoothstep(0.30, 1.05, milk), core = thick * (1.0 - veil * 0.6);
    vec3 col = thru * mix(vec3(0.95), vec3(0.52, 0.55, 0.57), core) * (1.0 - 0.45 * veil) + deep * 0.12 + body * (0.02 + 0.24 * veil * veil + 0.34 * sheet + 0.20 * st * (0.4 + 0.6 * near)) + body * edge * 0.75 + cold * rim * (0.10 + lm * 0.75);
    vec3 R = reflect(-V, n); float box = smoothstep(0.62, 0.72, R.y) * 0.8 + smoothstep(0.90, 0.93, dot(R, normalize(vec3(-0.55, 0.35, 0.75)))) * 1.3 + smoothstep(0.88, 0.91, dot(R, normalize(vec3(0.7, 0.25, -0.6)))) * 1.0 + smoothstep(0.92, 0.95, dot(R, normalize(vec3(0.5, -0.1, 0.85)))) * 0.9;
    col = mix(col, env(R, 0.5 + 1.6 * (1.0 - near)) * 1.35 + cold * box * (0.25 + lm), min(1.0, F * 1.1 + 0.10));
    col += cold * pow(max(dot(-V, normalize(vD) * sign(dot(-V, vD))), 0.0), 6.0) * 0.05;
    vec3 l1 = uLamp - vP; float d1 = dot(l1, l1); l1 *= inversesqrt(d1); vec3 h1 = normalize(l1 + V); col += uLampC * (0.10 * milk + 0.05 + 0.22 * pow(max(dot(n, h1), 0.0), 60.0)) / (1.0 + d1 * 0.08);
    // a looked-at crystal fills with light along its length
    float on = uHit.y * (1.0 - smoothstep(0.0, 0.004, abs(id - uHit.x))) * (1.0 - smoothstep(uHit.z - 0.22, uHit.z, vT.z)); col += on * vec3(1.0, 0.80, 0.52) * (0.16 + 0.55 * milk + 0.5 * sheet + 0.3 * edge);
    float f = 1.0 - exp(-dist * uFogD); col = mix(col, uFogC, f);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    ${DITHER}
  }`;

export const WATER_VS = /* glsl */`
  attribute vec4 aDep; attribute vec3 aLit; varying vec3 vLit; varying vec3 vP; varying vec2 vU; varying float vDe; uniform vec4 uRect;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vU = (w.xz - uRect.xy) * uRect.zw;
    #ifdef POOL
      vDe = aDep.x; vLit = aLit;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w; }`;
export const WATER_FS = /* glsl */`
  precision highp float; precision highp sampler2DArray;
  uniform sampler2DArray tA, tN; uniform sampler2D tDepth; uniform samplerCube tEnv0, tEnv1; uniform float uEnvK, uFogD, uAmt, uBedL, uMirr, uBedK; uniform vec3 uLamp, uLampC, uFogC, uDeep;
  varying vec3 vP; varying vec3 vLit; varying vec2 vU; varying float vDe; uniform samplerCube tPool; uniform vec3 uPoolC; ${COMMON}
  vec3 env(vec3 d, float l){ return mix(textureLod(tEnv0, d, l).rgb, textureLod(tEnv1, d, l).rgb, uEnvK); }
  void main(){
    #ifdef POOL
      float dep = max(vDe, 0.004);
    #else
      float c = texture2D(tDepth, vU).r; if (c < 0.002) discard; float dep = max(c * 4.016 - 0.016, 0.004);
    #endif
    vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec2 g; ripH(vP.xz, g); vec3 n = normalize(vec3(-g.x * 2.2, 1.0, -g.y * 2.2));
    float nv = max(dot(n, V), 0.0), R = uMirr + (1.0 - uMirr) * pow(1.0 - nv, 4.2);
    vec3 I = refract(-V, n, 0.752); vec2 b = vP.xz + I.xz / max(-I.y, 0.25) * dep; vec3 bed = texture(tA, vec3(b * 0.42, uBedL)).rgb; float hh = texture(tN, vec3(b * 0.42, uBedL)).b; bed *= 0.45 + 0.9 * hh;
    #ifdef POOL
      bed = mix(vec3(0.52, 0.46, 0.38), bed, 0.25);
    #endif
    vec3 amb = env(vec3(0.0, 1.0, 0.0), 6.0) * 1.5 + env(normalize(vec3(V.x, 0.6, V.z)), 5.0) * 0.6; vec3 l = uLamp - vP; float d2 = dot(l, l); amb += uLampC * 0.8 / (1.0 + d2 * 0.10); amb *= uBedK;
    #ifdef POOL
      amb = vLit * 0.80 + uLampC * 0.5 / (1.0 + d2 * 0.10);
    #endif
    #ifdef POOL
    dep *= 1.25;
    #endif
    float path = dep * (1.0 + 1.0 / max(-I.y, 0.3)); vec3 T = exp(-path * vec3(0.95, 0.34, 0.27)); vec3 col = bed * amb * T + uDeep * amb * (1.0 - T);
    vec3 h = normalize(normalize(l) + V); col += uLampC * 0.25 * pow(max(dot(n, h), 0.0), 500.0);
    #ifdef POOL
      col = mix(vec3(0.74, 0.68, 0.58) * amb, col, smoothstep(0.0, 0.09, vDe));
      vec3 rr = reflect(-V, n); rr.y = abs(rr.y); vec3 q0 = (vP - vec3(73.0, -31.0, -49.0)) / vec3(18.0, 11.0, 24.0), qd = rr / vec3(18.0, 11.0, 24.0); float qa = dot(qd, qd), qb = dot(q0, qd), qc = dot(q0, q0) - 1.0; float qt = (-qb + sqrt(max(qb * qb - qa * qc, 0.0))) / qa; col = mix(col, textureLod(tPool, vP + rr * qt - uPoolC, 0.0).rgb, R); float a = 1.0;
    #else
      float a = 1.0 - R;
    #endif
    float f = 1.0 - exp(-dist * uFogD); col = mix(col, uFogC, f);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    ${DITHER}
  }`;

export const WORM_VS = /* glsl */`
  attribute vec3 aW; uniform float uScale, uAmt, uWY; uniform vec4 uGaze; varying float vA; ${COMMON}
  void main(){ vec3 p = position; float br = aW.x; float far = 1.0;
    if (aW.z > 0.5) { vec3 e = cameraPosition; p.y = 2.0 * uWY - p.y; float t = clamp((e.y - uWY) / max(0.05, e.y - p.y), 0.0, 1.0); vec2 g; vec2 hit = mix(e.xz, p.xz, t); ripH(hit, g); float L = length(p - e) * (1.0 - t); p.xz += g * min(L, 26.0) * 2.0; p.y += (g.x + g.y) * min(L, 26.0) * 1.2; vec3 v = normalize(p - e); far = 0.10 + 0.90 * pow(1.0 - abs(v.y), 1.6); }
    vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; float gz = exp(-dot(position - uGaze.xyz, position - uGaze.xyz) * 0.05) * uGaze.w;
    float breathe = 0.93 + 0.07 * sin(uTime * 0.35 + position.x * 0.35 + position.z * 0.27); vA = uAmt * (0.42 + 0.58 * br) * (1.0 + 1.1 * gz) * breathe * far;
    gl_Position = projectionMatrix * mv; { vec4 q = projectionMatrix * (mv + vec4(0.0, 0.0, min(aW.z > 0.5 ? 2.0 : 1.0, d * 0.16), 0.0)); gl_Position.z = q.z / q.w * gl_Position.w; } /* the light sits half a meter in front of the rock, so it can never flicker in and out of it */ float s = uScale * (0.15 + 0.13 * br) / d; vA *= min(1.0, s * s / 20.0 + 0.30); gl_PointSize = clamp(s, 4.0, 40.0); }`;
export const WORM_FS = /* glsl */`
  varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; float core = smoothstep(0.30, 0.04, r), halo = pow(max(0.0, 1.0 - r), 2.4);
    vec3 c = (vec3(0.16, 0.92, 0.80) * core * 1.7 + vec3(0.02, 0.40, 0.46) * halo * 0.80) * vA; gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export const THREAD_VS = /* glsl */`
  attribute vec3 iP; attribute float iL; uniform float uAmt, uScale, uTime; varying vec2 vU; varying float vA; varying float vL;
  void main(){ float t = 1.0 - uv.y; vec3 p = iP; p.y -= t * iL; p.x += sin(uTime * 0.25 + iP.z * 3.0) * 0.012 * t; vec3 V = cameraPosition - p; float d = length(V); vec3 s = normalize(cross(V, vec3(0.0, 1.0, 0.0))); float w = max(0.006, 1.6 * d / uScale);
    p += s * (uv.x - 0.5) * w * 2.0; vA = uAmt * (0.006 / w) * (1.0 - smoothstep(13.0, 21.0, d)); vU = vec2(uv.x, t); vL = iL; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
export const THREAD_FS = /* glsl */`
  varying vec2 vU; varying float vA; varying float vL; void main(){ float x = abs(vU.x - 0.5) * 2.0; float bead = abs(fract(vU.y * vL / 0.045) - 0.5) * 2.0; bead = smoothstep(0.75, 0.15, bead); float w = mix(0.30, 1.0, bead); float a = smoothstep(w, w * 0.4, x) * (0.35 + 0.65 * bead) * (1.0 - vU.y * 0.55) * vA;
    gl_FragColor = vec4(vec3(0.40, 0.95, 0.92) * a * 1.5, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// ferns, leaf sprays on trees and vines: photo-scanned cutouts, light comes through them
export const LEAF_VS = /* glsl */`
  attribute vec4 iA, iB; // position + size, yaw / pitch / phase / shade
  uniform float uTime, uWind; varying vec2 vUv; varying vec3 vN, vP; varying float vS;
  void main(){ vec3 p = position * iA.w; float cy = cos(iB.x), sy = sin(iB.x), cp = cos(iB.y), sp = sin(iB.y);
    p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
    vec3 n = normal; n = vec3(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp); vN = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
    float h = length(position); p += vec3(sin(uTime * 0.9 + iB.z), 0.35 * sin(uTime * 1.3 + iB.z * 2.0), cos(uTime * 0.8 + iB.z * 1.7)) * uWind * h * iA.w;
    vP = p + iA.xyz; vS = iB.w; 
    #ifdef QUADRANT
      vUv = vec2((uv.x + QUADRANT) * 0.5, uv.y);
    #else
      vUv = uv;
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
export const LEAF_FS = /* glsl */`
  uniform sampler2D tMap; uniform vec3 uSun, uSunC, uSky, uLow, uFogC, uLamp, uLampC; uniform float uFogD; varying vec2 vUv; varying vec3 vN, vP; varying float vS;
  void main(){ vec4 t = texture2D(tMap, vUv); vec2 sz = vec2(textureSize(tMap, 0)); vec2 dx = dFdx(vUv) * sz, dy = dFdy(vUv) * sz; float ml = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); float a = t.a * (1.0 + ml * 0.28); a = clamp((a - 0.5) / max(fwidth(a), 1e-3) + 0.5, 0.0, 1.0); if (a < 0.06) discard;
    vec3 V = cameraPosition - vP; float d = length(V); V /= d; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float sun = smoothstep(-20.0, -42.0, vP.x);
    float dl = dot(N, uSun), wrap = max(0.0, dl * 0.7 + 0.3), back = max(0.0, -dl) * 0.8 + 0.25 * pow(max(dot(-V, uSun), 0.0), 3.0); vec3 amb = mix(uLow, uSky, N.y * 0.35 + 0.65);
    vec3 c = t.rgb * vS * (amb + uSunC * sun * wrap) + t.rgb * vec3(1.25, 1.35, 0.55) * vS * (uSunC * sun * back * 0.8 + uSky * 0.30);
    vec3 l = uLamp - vP; c += t.rgb * uLampC * 0.6 / (1.0 + dot(l, l) * 0.12); c = mix(c, uFogC, 1.0 - exp(-d * uFogD)); gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

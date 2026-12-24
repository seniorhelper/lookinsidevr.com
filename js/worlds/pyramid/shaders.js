// Shaders for the pyramid. All light is traced offline into the vertices (color, main direction, occlusion), so stone can answer
// to its scanned bumps without live shadows. The rider's lamp is the only live light.
export const SKY = /* glsl */`
  uniform vec3 uSun; uniform float uDay, uOpen; uniform vec3 uBg;
  vec3 skyCol(vec3 d){ float h = clamp(d.y, 0.0, 1.0), s = max(dot(d, uSun), 0.0), lo = pow(1.0 - h, 6.0);
    vec3 day = mix(vec3(0.70, 0.60, 0.46), vec3(0.17, 0.30, 0.52), 1.0 - exp(-h * 3.4)); day += vec3(1.0, 0.62, 0.28) * (0.20 * pow(s, 4.0) + 0.45 * pow(s, 24.0)) + vec3(0.30, 0.15, 0.03) * lo * (0.35 + 0.65 * s);
    vec3 e = normalize(vec3(d.x, 0.0, d.z) + 1e-4); float w = 0.5 + 0.5 * dot(e, normalize(vec3(uSun.x, 0.0, uSun.z)));
    vec3 nt = mix(vec3(0.040, 0.052, 0.090), vec3(0.010, 0.017, 0.045), 1.0 - exp(-h * 3.0)); nt += (vec3(0.24, 0.105, 0.045) * exp(-h * 10.0) + vec3(0.055, 0.035, 0.06) * exp(-h * 3.0)) * (0.16 + 0.84 * w * w);
    return mix(uBg, mix(nt, day, uDay), uOpen); }`;
const DITHER = `gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;`;
const END = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n${DITHER}\n`;

export const STONE_VS = /* glsl */`
  precision highp float;
  attribute vec2 aU; attribute vec4 aN, aL, aD, aT; uniform float uScale;
  varying vec3 vP, vN, vL, vD, vT; varying vec2 vU; varying vec4 vX; flat varying float vLay;
  void main(){
    float code = floor(aT.w * 255.0 + 0.5); vLay = floor(code / 16.0); float r = code - vLay * 16.0, gr = step(7.5, r); r -= gr * 8.0;
    vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; mat3 m = mat3(modelMatrix); float sc = length(m[0]);
    vN = m * (aN.xyz * 2.0 - 1.00392) / sc; vD = m * (aD.xyz * 2.0 - 1.00392) / sc; vL = aL.rgb * aL.rgb * (aL.w * aL.w * 8.0); vT = aT.rgb * 1.6; vX = vec4(aN.w, aD.w, r / 7.0, gr);
    vU = gr > 0.5 ? position.xz * sc * vec2(1.0, -1.0) * 0.34 : aU / 1024.0;
    gl_Position = projectionMatrix * viewMatrix * w; }`;

export const STONE_FS = /* glsl */`
  precision highp float; precision highp sampler2DArray;
  uniform sampler2DArray tA, tN; uniform vec3 uLamp, uLampC, uNight, uFill, uFogC; uniform float uGain, uVeil, uHaze, uTime;
  uniform samplerCube tEnv; uniform vec3 uBoxA, uBoxB, uBoxC;
  varying vec3 vP, vN, vL, vD, vT; varying vec2 vU; varying vec4 vX; flat varying float vLay;
  ${SKY}
  float ggx(float nh, float r){ float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d); }
  void main(){
    vec3 N = normalize(vN), V = cameraPosition - vP; float dist = length(V); V /= dist; float ao = vX.y, near = 1.0 - smoothstep(3.0, 9.0, dist);
    vec4 tn = texture(tN, vec3(vU, vLay)); vec3 cA = texture(tA, vec3(vU, vLay)).rgb; vec2 g = tn.rg * 2.0 - 1.0; float h = tn.b;
    bool gran = vLay > 1.5 && vLay < 2.5;
    // large soft patches so no two walls look the same
    float mac = texture(tN, vec3(vU * 0.13 + 0.37, 1.0)).b, mac2 = texture(tN, vec3(vU * 0.041 + 0.11, 0.0)).b;
    if (near > 0.0) { vec4 t2 = texture(tN, vec3(vU * 4.3 + 0.31, gran ? 7.0 : vLay)); g += (t2.rg * 2.0 - 1.0) * near * (gran ? mix(0.95, 0.14, smoothstep(0.2, 0.5, vX.x)) : 0.75); cA *= 1.0 + (t2.b - 0.5) * (gran ? 0.10 : 0.42) * near; }
    if (vX.w > 0.5) { // wind ripples turn into gravelly ground in patches
      float k = smoothstep(0.46, 0.62, mac2 * 0.6 + mac * 0.4); vec4 t3 = texture(tN, vec3(vU * 0.9, 4.0)); cA = mix(cA, texture(tA, vec3(vU * 0.9, 4.0)).rgb, k); g = mix(g * 0.9, t3.rg * 2.0 - 1.0, k); h = mix(h, t3.b, k); float fr = smoothstep(12.0, 60.0, dist) * 0.88; cA = mix(cA, vec3(0.485, 0.405, 0.300), fr); h = mix(h, 0.5, fr); mac = mix(mac, 0.5, fr); }
    #ifdef OUT
      float far = smoothstep(12.0, 55.0, dist); h = mix(h, 0.5, far * 0.85); mac = mix(mac, 0.5, far * 0.6); cA = mix(cA, vec3(0.45, 0.392, 0.312), far * 0.88);
    #endif
    vec3 alb = cA * vT; alb *= gran ? 0.82 + 0.36 * mac : 0.74 + 0.30 * mac + 0.24 * mac2; if (!gran) alb *= mix(vec3(0.97, 1.0, 1.04), vec3(1.05, 0.98, 0.88), smoothstep(0.35, 0.7, mac2));
    alb *= mix(1.0, 0.70 + 0.55 * h, gran ? 0.25 : 0.8); alb *= 1.0 + vX.z * 0.16;
    // tangent frame from the surface itself
    vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 q1 = cross(py, N), q0 = cross(N, px); vec3 T = q1 * ux.x + q0 * uy.x, B = q1 * ux.y + q0 * uy.y; float iv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
    float fade = 1.0 - smoothstep(10.0, 55.0, dist) * 0.9; if (vX.w > 0.5) fade *= 1.0 - smoothstep(6.0, 34.0, dist) * 0.9; vec3 n = normalize(N + (T * g.x + B * g.y) * iv * 1.25 * fade);
    float dl = length(vD); vec3 D = vD / max(dl, 1e-3); float k = clamp(dl, 0.0, 0.96);
    float ra = mix(1.0, clamp((dot(D, n) + 0.06) / max(dot(D, N) + 0.06, 0.16), 0.0, 2.2), k); float cav = mix(0.62, 1.10, smoothstep(0.08, 0.6, h)); cav = mix(1.0, cav, fade * (gran ? 0.3 : 1.0));
    vec3 E = vL * ra * cav * mix(0.62, 1.04, smoothstep(0.08, 0.7, ao)) * uGain; 
    #ifdef OUT
      E = (E + vec3(0.050, 0.058, 0.072)) * mix(uNight, vec3(1.0), uDay);
    #else
      E += uFill * (0.25 + 0.75 * ao) * cav * (0.8 + 0.2 * n.y); E = max(E, vec3(0.085, 0.076, 0.068) * (0.7 + 0.3 * h));   // even the deepest slot keeps its shape
    #endif
    vec3 l = uLamp - vP; float d2 = dot(l, l); l *= inversesqrt(d2); float fall = 1.0 / (1.5 + d2 * 0.38); vec3 eL = uLampC * (max(dot(n, l), 0.0) * 0.86 + 0.14) * fall * (0.30 + 0.70 * ao) * cav;
    vec3 col = alb * (E + eL);
    float gl = vX.x, r = gran ? mix(0.62, 0.36, gl) : mix(0.92, 0.55, gl * smoothstep(0.2, 0.7, h) * (0.6 + 0.8 * mac)); r = min(1.0, r + smoothstep(4.0, 30.0, dist) * 0.10); float nv = max(dot(n, V), 0.03), F = 0.04 + 0.96 * pow(1.0 - nv, 5.0) * (1.0 - r * 0.8);
    vec3 hl = normalize(l + V), hd = normalize(D + V); float s = min(ggx(max(dot(n, hl), 0.0), r), 5.0) * max(dot(n, l), 0.0) * fall; float s2 = min(ggx(max(dot(n, hd), 0.0), r), 5.0) * max(dot(n, D), 0.0) * k;
    col += F * (0.25 + gl) * (uLampC * s + E * s2 * 0.6) * (0.4 + 0.6 * ao);
    #ifdef ROOM
      if (gran && gl > 0.2) { // soft mirror of the room itself, corrected for where you stand
        vec3 nr = normalize(N + (n - N) * 0.35), R = reflect(-V, nr), a = (uBoxB - vP) / R, b = (uBoxA - vP) / R; vec3 mx = max(a, b); float t = max(min(mx.x, min(mx.y, mx.z)), 0.0); vec3 q = vP + R * t - uBoxC;
        vec3 en = textureLod(tEnv, q, 1.2 + (1.0 - gl) * 6.0 + (0.5 - mac) * 1.5).rgb; float fr = 0.105 + 0.62 * pow(1.0 - max(dot(nr, V), 0.0), 4.0); col += en * fr * smoothstep(0.2, 0.8, gl) * (0.35 + 0.65 * ao); }
    #endif
    #ifdef VOID
      { float kd = smoothstep(4.0, 12.5, dist); col = mix(col, uBg, kd); }
    #endif
    vec3 dir = -V;
    #ifdef OUT
      float f = 1.0 - exp(-dist * uHaze); col = mix(col, skyCol(normalize(vec3(dir.x, max(dir.y, 0.015), dir.z))), f);
    #else
      float f = 1.0 - exp(-dist * 0.020); col = mix(col, uBg + uFogC, f);
    #endif
    if (uVeil > 0.0) col = mix(col, skyCol(dir), uVeil);
    gl_FragColor = vec4(col, 1.0);
    ${END}
  }`;

export const SKY_FS = /* glsl */`
  precision highp float; precision highp sampler2DArray; uniform sampler2DArray tN; uniform float uTime; varying vec3 vD; ${SKY}
  void main(){ vec3 d = normalize(vD); vec3 c = skyCol(d); float h = max(d.y, 0.0);
    if (uOpen > 0.0 && d.y > 0.0) { // thin high clouds, combed by the wind
      vec2 p = d.xz / (h + 0.16) * vec2(0.055, 0.15); p = mat2(0.86, 0.5, -0.5, 0.86) * p; p.x += uTime * 0.00025; float n = texture(tN, vec3(p, 7.0), 2.0).b * 0.55 + texture(tN, vec3(p * vec2(2.1, 3.3) + 0.3, 1.0), 2.0).b * 0.45; float cl = smoothstep(0.48, 0.80, n) * smoothstep(0.02, 0.22, h) * (1.0 - smoothstep(0.55, 0.95, h));
      float s = max(dot(d, uSun), 0.0); vec3 lit = mix(vec3(0.05, 0.05, 0.075), mix(vec3(0.95, 0.70, 0.52), vec3(1.5, 1.05, 0.62), pow(s, 3.0)), uDay); c = mix(c, lit, cl * uOpen * mix(0.35, 0.62, uDay));
      c += uDay * uOpen * vec3(5.0, 3.6, 2.0) * smoothstep(0.99965, 0.99992, s); }
    gl_FragColor = vec4(c, 1.0); ${END} }`;

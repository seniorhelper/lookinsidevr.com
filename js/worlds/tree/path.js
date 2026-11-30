// Route for "Inside a Tree": a turtle walk (yaw + climb), so the rider's heading is always well defined.
// MARKS keeps named world positions so the sets can be built around the route.
export const MARKS = {};
export const DEFAULT = { A1: 0.559, A2: 0.396, A3: 0.358, RAY: 62.4, T1: 1.089, TB: 0.475, PAL: 49.8, TP: 0.337, PALB: 42.6, TPB: 0.444, SPG: 66.9, TS: 0.871, CAN: 73.7, T2: 0.655, FIN: 26.4, TF: 0.899 };
export function buildPath(o = {}) {
  const P = { ...DEFAULT, ...o }; const { A1, A2, A3, RAY, T1, TB, PAL, TP, PALB, TPB, SPG, TS, CAN, T2, FIN, TF } = P;
  const pts = []; const st = { x: 0, y: 6, z: 0, h: 0, s: 0 };
  const mark = (name, extra = {}) => { MARKS[name] = { x: st.x, y: st.y, z: st.z, h: st.h, s: st.s, ...extra }; };
  // seg: horizontal length, rise, total turn (rad, + = left), rise easing
  function seg(len, dy, turn, ease = 'lin') {
    const n = Math.max(2, Math.ceil(len / 3.5)); const y0 = st.y, h0 = st.h;
    const E = { lin: t => t, both: t => t * t * (3 - 2 * t), in: t => t * t, out: t => 1 - (1 - t) * (1 - t) }[ease];
    for (let i = 1; i <= n; i++) {
      const hm = h0 + turn * ((i - 0.5) / n), step = len / n;
      const px = st.x, py = st.y, pz = st.z;
      st.x += Math.cos(hm) * step; st.z += Math.sin(hm) * step; st.y = y0 + dy * E(i / n);
      st.s += Math.hypot(st.x - px, st.y - py, st.z - pz);
      pts.push([st.x, st.y, st.z]);
    }
    st.h = h0 + turn;
  }
  const left = (r) => ({ x: st.x - Math.sin(st.h) * r, z: st.z + Math.cos(st.h) * r });
  pts.push([st.x, st.y, st.z]); mark('start');
  // ---- 1. underground: soak down through the soil into the root-hair cavern
  seg(30, -8, A1, 'out'); mark('soilA');
  seg(30, -4, A2, 'both'); mark('stop0');
  seg(34, -1, A3, 'both'); mark('rootIn');
  seg(26, 0, -0.1, 'both'); mark('rootCore');          // squeeze through the root cortex
  seg(14, 2, 0.3, 'in'); mark('xylemIn');
  // ---- 2. the xylem: spiral climb up a giant vessel (exactly two turns)
  const HR = 8, HL = Math.PI * 4 * HR; const c = left(HR); mark('helix', { cx: c.x, cz: c.z, r: HR });
  seg(HL, 30, HL / HR, 'lin'); mark('helixTop');
  // ---- 3. sideways through a ray: growth rings, cambium, phloem, bark crack
  seg(10, 1.5, 0, 'out'); mark('rayIn');
  seg(RAY, 0, 0, 'lin'); mark('stop2');
  seg(20, 2, T1, 'in'); mark('branchIn');
  // ---- 4. up the branch into the leaf
  seg(40, 10, TB, 'lin'); mark('leafIn');
  seg(14, 2, 0, 'out'); mark('palA');
  seg(PAL, 0, TP, 'lin'); mark('stop3');
  seg(PALB, 0, TPB, 'lin'); mark('palB');
  seg(SPG, -14, TS, 'both'); mark('stomaPre');
  seg(14, -2, 0, 'lin'); mark('stop4');
  // ---- 5. out of the stoma into the canopy, up into the clouds
  seg(22, -2, 0, 'lin'); mark('hazeOut');
  seg(CAN, 10, T2, 'both'); mark('canopyMid');
  seg(FIN, 10, TF, 'in'); mark('stop5');
  // ---- 6. fall as rain, back into the soil (cubic bezier home)
  const p0 = [st.x, st.y, st.z], d0 = [Math.cos(st.h), 0, Math.sin(st.h)];
  const p3 = pts[0], d3 = [1, 0, 0]; const dist = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
  const k = dist * 0.42; const p1 = [p0[0] + d0[0] * k, p0[1] - 2, p0[2] + d0[2] * k], p2 = [p3[0] - d3[0] * k, p3[1] + 4, p3[2] - d3[2] * k];
  const n = Math.ceil(dist * 1.2 / 3.5);
  mark('rainStart', { len: dist });
  for (let i = 1; i < n; i++) {
    const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, cc = 3 * (1 - t) * t * t, d = t ** 3;
    pts.push([a * p0[0] + b * p1[0] + cc * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + cc * p2[1] + d * p3[1], a * p0[2] + b * p1[2] + cc * p2[2] + d * p3[2]]);
  }
  return pts;
}

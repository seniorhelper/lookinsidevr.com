// v3 additions on the board: the camera module (lens with coated glass), flex cables (amber polyimide with copper
// showing through), the battery connector stiffener and the battery's protection board. Layout units (see layout.js).
import * as THREE from 'three';
import { rng, lin, GB, rbox, addGeo, canvas, ctex } from './lib.js';

const C_GOLD = lin('#f0c060'), C_LCP = lin('#1c1b1a'), C_STEEL = lin('#9ea3aa'), C_MASK = lin('#0f3a1c');

// a flat ribbon along a curve: width across (horizontal), thickness up. uv.x = metres along / 6, uv.y = 0..1 across
function ribbon(gb, pts, W, t) {
  const T = THREE, c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, 'centripetal'), n = Math.max(8, Math.ceil(c.getLength() / 0.5));
  const P = new T.Vector3(), Tg = new T.Vector3(), S = new T.Vector3(), N = new T.Vector3(), UP = new T.Vector3(0, 1, 0); const C = [1, 1, 1], MR = [0, 0.4];
  const rows = []; let along = 0, prev = null;
  for (let i = 0; i <= n; i++) {
    c.getPointAt(i / n, P); c.getTangentAt(i / n, Tg); S.crossVectors(Tg, UP).normalize(); N.crossVectors(S, Tg).normalize(); if (prev) along += P.distanceTo(prev); prev = P.clone();
    const row = []; for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const v = P.clone().addScaledVector(S, sx * W / 2).addScaledVector(N, sy * t / 2); row.push(v); }
    rows.push({ row, along, N: N.clone(), S: S.clone() });
  }
  const face = (k0, k1, nrm, v0, v1) => { const base = gb.vc; rows.forEach(r => { const nn = nrm(r); gb.v(r.row[k0].x, r.row[k0].y, r.row[k0].z, nn.x, nn.y, nn.z, C, r.along / 6, v0, MR); gb.v(r.row[k1].x, r.row[k1].y, r.row[k1].z, nn.x, nn.y, nn.z, C, r.along / 6, v1, MR); });
    for (let i = 0; i < rows.length - 1; i++) { const a = base + i * 2; gb.quad(a, a + 1, a + 3, a + 2); } };
  face(0, 1, r => r.N, 0, 1); face(2, 3, r => r.N.clone().negate(), 1, 0); face(1, 2, r => r.S, 0.02, 0.02); face(3, 0, r => r.S.clone().negate(), 0.02, 0.02);
}

export function buildExtras(ctx, E, B) {
  const T = THREE, { scene } = ctx; const R = rng(4242); const misc = B.miscGB; const out = { meshes: [], glints: [], spots: {} };
  const add = (m, name, zone) => { m.name = name; m.userData.zone = zone; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); out.meshes.push(m); return m; };
  const CAM = B.CAM, CON = B.CON, CCON = B.CCON;

  /* ---------- camera module: black housing, steel cover, polished bezel, stepped barrel, coated glass ---------- */
  { const h = CAM.h, r = CAM.r, x = CAM.x, z = CAM.z, s = CAM.s;
    rbox(misc, { c: [x, h / 2, z], s: [s, h, s], r: 0.45, col: (px, py) => { const a = 0.55 + 0.45 * Math.min(1, (py + h / 2) / 3); return [0.03 * a, 0.032 * a, 0.036 * a]; }, mr: [0, 0.36] });
    rbox(misc, { c: [x, h + 0.15, z], s: [s - 0.8, 0.3, s - 0.8], r: 0.12, col: C_STEEL, mr: [1, 0.3] });
    const bez = new T.LatheGeometry([new T.Vector2(r + 1.5, h + 0.28), new T.Vector2(r + 1.45, h + 0.9), new T.Vector2(r + 1.0, h + 1.7), new T.Vector2(r + 0.4, h + 1.85), new T.Vector2(r, h + 1.8)], 64);
    bez.translate(x, 0, z); addGeo(misc, bez, null, lin('#d9dde2'), [1, 0.1]);
    const bar = new T.LatheGeometry([new T.Vector2(r, h + 1.8), new T.Vector2(r - 0.5, h + 1.78), new T.Vector2(r - 0.7, h + 1.3), new T.Vector2(r - 1.3, h + 1.25), new T.Vector2(r - 1.45, h + 1.0)], 64);
    bar.translate(x, 0, z); addGeo(misc, bar, null, [0.012, 0.012, 0.014], [0, 0.5]);
    const gr = r - 1.45, dome = 0.45, RS = (gr * gr + dome * dome) / (2 * dome), th = Math.asin(gr / RS);
    const gg = new T.SphereGeometry(RS, 64, 10, 0, Math.PI * 2, 0, th); gg.translate(x, h + 1.0 + dome - RS, z);
    const gm = new T.MeshPhysicalMaterial({ color: 0x0a0c11, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.85, iridescenceIOR: 1.45, iridescenceThicknessRange: [300, 520], envMapIntensity: 2.4 });
    gm.onBeforeCompile = sh => {
      sh.uniforms.uC = { value: new T.Vector3(x, 0, z) }; sh.uniforms.uR = { value: gr };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; uniform vec3 uC; uniform float uR;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  { float q = length(vLP.xz - uC.xz) / uR;   // the lens stack seen through the cover glass: soft rings of inner elements, a dark aperture
    float rings = exp(-pow((q - 0.38) * 26.0, 2.0)) * 0.9 + exp(-pow((q - 0.62) * 22.0, 2.0)) * 0.7 + exp(-pow((q - 0.84) * 20.0, 2.0)) * 0.5;
    diffuseColor.rgb = mix(vec3(0.004, 0.005, 0.008), vec3(0.03, 0.035, 0.05), smoothstep(0.15, 0.95, q)) + vec3(0.05, 0.06, 0.09) * rings; }`);
    };
    gm.customProgramCacheKey = () => 'phone-lens';
    out.lens = add(new T.Mesh(gg, gm), 'lens', 'board');
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.3; out.glints.push([x + Math.cos(a) * (r + 1.2), h + 1.4, z + Math.sin(a) * (r + 1.2), Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5]); }
    // tiny laser-etched outline mark and two alignment holes on the cover
    for (const o of [-1, 1]) { const cy = new T.CylinderGeometry(0.45, 0.45, 0.06, 12); cy.translate(x + o * (s / 2 - 1.6), h + 0.33, z - o * (s / 2 - 1.6)); addGeo(misc, cy, null, [0.01, 0.01, 0.01], [0, 0.6]); }
    out.spots.camera = [x, h + 1.6, z]; out.spots.lens = [x, h + 1.4, z];
  }
  /* ---------- connectors: camera flex receptacle, battery connector stiffener ---------- */
  { const c = CCON; rbox(misc, { c: [c.x, c.h / 2, c.z], s: [c.sx, c.h, c.sz], r: 0.15, col: C_LCP, mr: [0, 0.55] });
    for (let i = 0; i < 14; i++) for (const sg of [-1, 1]) rbox(misc, { c: [c.x - c.sx * 0.42 + i * (c.sx * 0.84 / 13), 0.25, c.z + sg * (c.sz / 2 + 0.3)], s: [0.3, 0.5, 0.7], r: 0.05, col: C_GOLD, mr: [1, 0.22] });
    rbox(misc, { c: [c.x, c.h + 0.35, c.z + 0.6], s: [c.sx - 1.2, 0.5, c.sz + 1.6], r: 0.1, col: C_STEEL, mr: [1, 0.34] });   // flex stiffener on the receptacle
    rbox(misc, { c: [CON.x, CON.h + 0.45, CON.z], s: [CON.sx - 0.6, 0.9, CON.sz - 0.6], r: 0.15, col: C_LCP, mr: [0, 0.55] });   // mating plug on the flex
    rbox(misc, { c: [CON.x, CON.h + 1.42, CON.z], s: [CON.sx + 1.2, 0.5, CON.sz + 1.2], r: 0.12, col: C_STEEL, mr: [1, 0.34] });   // battery flex stiffener plate
    out.spots.connector = [CON.x, CON.h + 1.8, CON.z];
  }
  /* ---------- battery protection board on the pouch floor (where the flex goes) ---------- */
  const PCM = { x: 118, z: 3, sx: 16, sz: 8 };
  { rbox(misc, { c: [PCM.x, 0.4, PCM.z], s: [PCM.sx, 0.8, PCM.sz], r: 0.08, col: C_MASK, mr: [0, 0.3] });
    rbox(misc, { c: [PCM.x + 2, 1.15, PCM.z], s: [4, 0.7, 3.4], r: 0.12, col: [0.02, 0.02, 0.022], mr: [0, 0.5] });
    rbox(misc, { c: [PCM.x - 3.5, 1.05, PCM.z + 1.5], s: [2.6, 0.5, 2], r: 0.1, col: [0.02, 0.02, 0.022], mr: [0, 0.5] });
    for (let i = 0; i < 6; i++) { const px = PCM.x - 6 + i * 2.2, pz = PCM.z - 2.6; rbox(misc, { c: [px, 1.0, pz], s: [1.2, 0.4, 0.6], r: 0.05, col: lin('#b89566'), mr: [0, 0.45] }); rbox(misc, { c: [px - 0.5, 1.0, pz], s: [0.22, 0.42, 0.62], r: 0.04, col: lin('#c9ccd0'), mr: [1, 0.2] }); rbox(misc, { c: [px + 0.5, 1.0, pz], s: [0.22, 0.42, 0.62], r: 0.04, col: lin('#c9ccd0'), mr: [1, 0.2] }); }
    for (const o of [-1, 1]) rbox(misc, { c: [PCM.x + o * 5.5, 0.95, PCM.z + 2.2], s: [3.6, 0.3, 2.4], r: 0.05, col: lin('#d8dbe0'), mr: [1, 0.25] });   // nickel tabs
  }
  /* ---------- flex cables (one draw) ---------- */
  { const gb = new GB();
    ribbon(gb, [[CON.x - 2.5, CON.h + 1.02, CON.z], [CON.x + 4, CON.h + 1.0, CON.z], [CON.x + 9, 2.0, CON.z + 1.2], [104, 0.9, CON.z + 3.2], [109, 0.55, 1.5], [PCM.x - 6, 0.95, PCM.z]], 16, 0.22);
    ribbon(gb, [[CAM.x, 3.2, CAM.z - CAM.s / 2 + 0.3], [CAM.x, 2.2, CAM.z - CAM.s / 2 - 1.2], [CAM.x, 1.95, CCON.z + 3.5], [CAM.x, CCON.h + 0.12, CCON.z + 0.6]], 8.5, 0.2);
    const [cv, cx] = canvas(64, 128); cx.fillStyle = '#7a3a0c'; cx.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 12; i++) { const y = 10 + i * 9.5; cx.fillStyle = '#a65a1c'; cx.fillRect(0, y, 64, 5); cx.fillStyle = 'rgba(255,200,140,0.10)'; cx.fillRect(0, y + 1, 64, 1.5); }
    const tex = ctex(cv); tex.anisotropy = 8;
    const g = gb.build(); g.deleteAttribute('color'); g.deleteAttribute('aMR');
    const fm = new T.MeshPhysicalMaterial({ map: tex, color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.9 });
    add(new T.Mesh(g, fm), 'flex', 'board'); out.spots.flex = [CON.x + 9, 2.4, CON.z + 1.2];
    out.glints.push([CON.x + 6, CON.h + 1.1, CON.z + 4, 0.3, 0.9, 0], [CAM.x + 2, 2.4, CAM.z - CAM.s / 2 - 1.5, 0, 0.9, -0.3]);
  }
  out.spots.pcm = [PCM.x, 1.4, PCM.z];
  return out;
}

// Loads the animal models and builds animals with their coats, hair and tack.
import * as THREE from 'three';
import { Kit, Shadow, attach, coatMaterial, hairMaterial, tackMaterial } from './core.js';
import { Quad } from './rig.js';
export const COATS = {
  bay: { root: 0x0c0a09, tip: 0x231a14 }, brown: { root: 0x0b0908, tip: 0x1a1410 }, sorrel: { root: 0x4a2a17, tip: 0x7d5232, tint: 0xc4b6ae }, buckskin: { root: 0x100c0a, tip: 0x2a2018, tint: 0x9d9084 }, grey: { root: 0x3a3938, tip: 0x8f8b84 }
};
export class Herd {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.kit = new Kit(ctx, env); this.sp = {}; this.shadows = []; this.mat = {}; }
  async load(names = ['horse', 'horse-hair', 'saddle', 'harness', 'steer', 'dog', 'dog-hair']) {
    const K = this.kit, t = {}, one2 = async (k, f, s) => { await one(k, f, s); if (t[k]) this.t[k] = t[k]; }, one = async (k, f, s) => { try { t[k] = await K.tex(f, s); } catch { K.failed.push(f); } };
    await Promise.all([...names.map(async n => { this.sp[n] = await K.load(n); }), ...(names.includes('horse') ? [...Object.keys(COATS).map(c => one('horse-' + c, 'horse-c-' + c + '.webp', true)), one('horse-n', 'horse-n.jpg'), one('hair', 'hair.webp', true)] : [])]); this.t = Object.assign(this.t || {}, t); this.t2 = t;
    for (const n of names) if (this.sp[n] && n !== 'horse' && !n.endsWith('-hair')) { for (const v of this.sp[n].info.variants || ['']) await one2(n + (v && '-' + v), n + '-c' + (v && '-' + v) + '.webp', true); await one2(n + '-n', n + '-n.jpg'); }
  }
  make(kind, o = {}) { return kind === 'horse' ? this.horse(o) : this.beast(kind, o); }
  horse(o) {
    const H = this.sp.horse, T = this.t; if (!H) return null; const coat = COATS[o.coat] ? o.coat : 'bay', c = COATS[coat], mat = coatMaterial(this.kit, T['horse-' + coat], T['horse-n'], { rough: coat === 'grey' ? .7 : .6, gloss: o.gloss ?? .55, dust: o.dust ?? .55, sock: o.sock, breath: H.info.breath, tint: o.tint || c.tint, indoor: o.indoor });
    const a = H.make(mat, { lod: o.lod || 0, scale: o.scale || 1, name: o.name || 'horse' }), g = new Quad(this.kit, a, o); g.mats.push(mat); a.mesh.userData.low = H.geo[H.geo.length - 1];
    if (this.sp['horse-hair'] && T.hair) { const h = hairMaterial(this.kit, T.hair, { ...c, seed: o.seed, indoor: o.indoor }); g.hair = attach(a, this.sp['horse-hair'], h); g.mats.push(h); }
    const tk = this.sp[o.tack]; if (tk) { const m = tackMaterial(this.kit, T[o.tack], T[o.tack + '-n'], { indoor: o.indoor }); g.tack = attach(a, tk, m, o.lod || 0); g.tackSp = tk; g.mats.push(m); }
    return g;
  }
  beast(kind, o) { const S = this.sp[kind]; if (!S) return null; const v = S.info.variants ? (S.info.variants.includes(o.coat) ? o.coat : S.info.variants[0]) : '', mat = coatMaterial(this.kit, this.t[kind + (v && '-' + v)], this.t[kind + '-n'], { rough: .78, gloss: o.gloss ?? .2, dust: o.dust ?? .5, breath: S.info.breath, tint: o.tint, legTop: S.info.legTop, side: kind === 'steer' ? THREE.DoubleSide : THREE.FrontSide, pat: o.pat, patC: o.patC, roan: o.roan }); const a = S.make(mat, { lod: o.lod || 0, scale: o.scale || 1, name: o.name || kind }), g = new Quad(this.kit, a, o); g.mats.push(mat); a.mesh.userData.low = S.geo[S.geo.length - 1]; if (this.sp[kind + '-hair'] && this.t.hair) { const hm = hairMaterial(this.kit, this.t.hair, { root: 0x6a5038, tip: 0x9a7a56, vary: 1.1, seed: o.seed }); g.hair = attach(a, this.sp[kind + '-hair'], hm); g.mats.push(hm); } return g; }
  // send every level of detail and picture to the graphics chip while loading
  warm() { const r = this.ctx.renderer, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(), rt = new THREE.WebGLRenderTarget(4, 4), m = new THREE.MeshBasicMaterial(), old = r.getRenderTarget(), xr = r.xr.enabled; const G = new Set(); for (const k in this.sp) if (this.sp[k]) for (const g of this.sp[k].geo) G.add(g); this.kit.group.traverse(o => { if (o.isMesh) G.add(o.geometry); }); for (const g of G) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); } for (const k in this.t) if (this.t[k]) r.initTexture(this.t[k]); r.xr.enabled = false; r.setRenderTarget(rt); r.render(s, c); r.setRenderTarget(old); r.xr.enabled = xr; rt.dispose(); m.dispose(); }
  // one soft sun shadow picture for a group of animals that stand together
  shadow(rigs, size, o = {}) { const s = new Shadow(this.kit, null, size, o); s.rigs = rigs; this.shadows.push(s); return s; }
  drawShadows(all) { for (const s of this.shadows) if (all || s.mesh.visible) this.drawOne(s); }
  drawOne(s) { let x = 0, z = 0, y = 0; for (const r of s.rigs) { x += r.pos.x; z += r.pos.z; y += r.gy; } const n = s.rigs.length; s.draw(s.rigs.map(r => r.mesh), x / n, z / n, y / n, .02); }
}

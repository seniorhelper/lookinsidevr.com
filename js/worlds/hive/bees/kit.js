// Loading, and the instanced draws that show all bees. One draw per part and level of detail.
import * as THREE from 'three';
import { PARTS } from './rig.js';
import { makeMats } from './mats.js';
export const BASE = '/assets/hive/bees/';
const T = { uint8: [Uint8Array, 1, true], int8: [Int8Array, 1, true], int16: [Int16Array, 2, true], uint16: [Uint16Array, 2, true] };
const NAME = { p: ['aP', 4], o: ['aO', 4], n: ['aN', 4], u: ['aU', 2], b: ['aB', 4], c: ['aC', 4] };
export async function loadBees(base = BASE, v = '') {
  const L = new THREE.TextureLoader(), tx = (n, mip = true) => L.loadAsync(base + n + v).then(t => { t.anisotropy = 4; t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; });
  const [meta, bin, color, normal, hair, wing, pile] = await Promise.all([fetch(base + 'bees.json' + v).then(r => r.json()), fetch(base + 'bees.bin' + v).then(r => r.arrayBuffer()), tx('bee-color.webp'), tx('bee-normal.webp'), tx('hair.webp'), tx('wing.webp'), tx('pile.webp')]); pile.wrapS = pile.wrapT = THREE.RepeatWrapping; pile.needsUpdate = true;
  return { meta, bin, tex: { color, normal, hair, wing, pile }, geo: {} };
}
function geometry(D, name) { if (D.geo[name]) return D.geo[name]; const m = D.meta.parts[name], g = {}; for (const k in m) { const [o, n, t] = m[k], C = T[t]; const a = new C[0](D.bin, o, n); g[k] = k === 'i' ? new THREE.BufferAttribute(a, 1) : new THREE.BufferAttribute(a, NAME[k][1], C[2]); } return D.geo[name] = g; }

export class Draw {
  constructor(D, name, mat, max, order = 0) {
    const g = this.g = new THREE.InstancedBufferGeometry(), s = typeof name === 'string' ? geometry(D, name) : name; for (const k in s) if (k === 'i') g.setIndex(s[k]); else g.setAttribute(NAME[k] ? NAME[k][0] : k, s[k]);
    this.max = max; this.n = 0; this.a = {}; for (const k of ['iM0', 'iM1', 'iM2', 'iA', 'iC']) { const b = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    this.m = [this.a.iM0.array, this.a.iM1.array, this.a.iM2.array]; this.p = this.a.iA.array; this.c = this.a.iC.array; g.instanceCount = 0; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false; this.tris = (g.index ? g.index.count : 0) / 3; }
  begin() { this.n = 0; }
  // M: 3 x 4 row-major; then four numbers for the shader, a colour, and the share of pixels while two models change over
  add(M, a, b, c, d, col, fade = 0) { const i = this.n; if (i >= this.max) return; this.n++; const o = i * 4; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) this.m[r][o + k] = M[r * 4 + k]; const p = this.p; p[o] = a; p[o + 1] = b; p[o + 2] = c; p[o + 3] = d; if (col) { this.c[o] = col[0]; this.c[o + 1] = col[1]; this.c[o + 2] = col[2]; } this.c[o + 3] = fade; }
  end() { this.g.instanceCount = this.n; if (this.n) for (const k in this.a) { const b = this.a[k]; b.clearUpdateRanges ? (b.clearUpdateRanges(), b.addUpdateRange(0, this.n * 4)) : 0; b.needsUpdate = true; } }
}
export function partsTexture(rows) { const t = new THREE.DataTexture(new Float32Array(PARTS * 3 * rows * 4), PARTS * 3, rows, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
export function fanGeometry() { const A = 14, R = 7, p = [], ix = []; for (let i = 0; i <= A; i++) for (let j = 0; j <= R; j++) p.push(j / R, i / A * 2 - 1, 0); for (let i = 0; i < A; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } return { position: new THREE.BufferAttribute(new Float32Array(p), 3), i: new THREE.BufferAttribute(new Uint16Array(ix), 1) }; }
export function quadGeometry() { return { position: new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3), i: new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1) }; }
export { makeMats };

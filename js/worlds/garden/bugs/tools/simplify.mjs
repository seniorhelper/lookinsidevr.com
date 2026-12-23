// node simplify.mjs <modules dir> <in.glb> <out.glb> <target share of triangles> : fewer triangles for animals drawn many times (offline tool)
import fs from 'fs'; import { pathToFileURL } from 'url';
const [, , mods, src, dst, share] = process.argv; const { MeshoptSimplifier: M } = await import(pathToFileURL(mods + '/meshoptimizer/index.js')); await M.ready;
const b = fs.readFileSync(src), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl), p = j.meshes[0].primitives[0];
const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; return [a, v, (v.byteOffset || 0) + (a.byteOffset || 0)]; };
const [ia, iv, io] = acc(p.indices), [pa, , po] = acc(p.attributes.POSITION), [, , uo] = acc(p.attributes.TEXCOORD_0), [, , co] = acc(p.attributes.COLOR_0);
const ix = new Uint32Array(ia.count); for (let i = 0; i < ia.count; i++) ix[i] = bin.readUInt16LE(io + i * 2);
const pos = new Float32Array(pa.count * 3), at = new Float32Array(pa.count * 5); for (let i = 0; i < pa.count; i++) { for (let c = 0; c < 3; c++) { pos[i * 3 + c] = bin.readFloatLE(po + i * 12 + c * 4); at[i * 5 + 2 + c] = bin[co + i * 4 + c] / 255; } at[i * 5] = bin.readUInt16LE(uo + i * 4) / 65535; at[i * 5 + 1] = bin.readUInt16LE(uo + i * 4 + 2) / 65535; }
const [out, err] = M.simplifyWithAttributes(ix, pos, 3, at, 5, [.3, .3, .15, .15, .15], null, Math.floor(ia.count * share / 3) * 3, .05, []);
for (let i = 0; i < out.length; i++) bin.writeUInt16LE(out[i], io + i * 2); ia.count = out.length; iv.byteLength = out.length * 2;
let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const h = Buffer.alloc(20); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); const h2 = Buffer.alloc(8); h2.writeUInt32LE(bin.length); h2.write('BIN\0', 4);
fs.writeFileSync(dst, Buffer.concat([h, js, h2, bin])); console.log(src, ix.length / 3, '->', out.length / 3, 'err', err);

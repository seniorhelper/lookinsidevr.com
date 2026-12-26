# Bakes the "living crust" tile: a 2.4 m square of coral rock overgrown with small colonies, seen from straight above, tileable.
# blender -b -P js/worlds/reef/tools/bake_crust.py -- <raw folder with coral_fort_wall_02_*_2k.jpg> <out folder>   -> crust-col.npy, crust-nrm.npy, crust-ao.npy, crust-h.npy
import bpy, json, sys, os, math, random
import numpy as np
RAW, OUT = sys.argv[sys.argv.index('--') + 1:][:2]; HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', '..', '..', '..', 'assets', 'reef')
RES = 2048; T = 2.4; random.seed(12); rs = np.random.RandomState(5); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
# periodic noise (made in frequency space, so it wraps)
def pn(n, beta, seed, lo=1):
    r = np.random.RandomState(seed); f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = np.where(k < lo, 0, k ** -beta); z = np.fft.ifft2(np.fft.fft2(r.randn(n, n)) * a).real; return (z - z.mean()) / z.std()
N = 512; H = 0.045 * pn(N, 2.0, 1, 2) + 0.012 * pn(N, 1.3, 2, 8)
def hat(x, y): return H[int((y / T % 1) * N) % N, int((x / T % 1) * N) % N]
idx = json.load(open(os.path.join(A, 'reef-meshes.json'))); BIN = open(os.path.join(A, 'reef-meshes.bin'), 'rb').read()
def lib(name, lv=0):
    e = idx[name]['l'][lv]; p = np.frombuffer(BIN, np.int16, e['n'] * 3, e['p']).reshape(-1, 3) * (1.6 / 32767); x = np.frombuffer(BIN, np.uint16 if e['n'] < 65536 else np.uint32, e['i'], e['x']).reshape(-1, 3)
    m = bpy.data.meshes.new(name); m.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], x.tolist()); m.update(); m.shade_smooth(); return m
def lin(c): return (*c, 1)
def mat(name, bump=None, scale=60, strength=0.5, tip=0.35, speck=0.25):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nd, lk = nt.nodes, nt.links; b = nd['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    o = nd.new('ShaderNodeObjectInfo'); tc = nd.new('ShaderNodeTexCoord'); no = nd.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 9; no.inputs['Detail'].default_value = 6; lk.new(tc.outputs['Object'], no.inputs['Vector'])
    vo = nd.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = scale; lk.new(tc.outputs['Object'], vo.inputs['Vector'])
    r1 = nd.new('ShaderNodeMapRange'); r1.inputs[1].default_value = 0.25; r1.inputs[2].default_value = 0.75; r1.inputs[3].default_value = 1 - speck * 1.6; r1.inputs[4].default_value = 1 + speck; lk.new(no.outputs['Fac'], r1.inputs[0])
    r2 = nd.new('ShaderNodeMapRange'); r2.inputs[1].default_value = 0; r2.inputs[2].default_value = 0.7; r2.inputs[3].default_value = 1 - tip if bump == 'pit' else 1 + tip; r2.inputs[4].default_value = 1 + tip * 0.6 if bump == 'pit' else 1 - tip; lk.new(vo.outputs['Distance'], r2.inputs[0])
    mu = nd.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; lk.new(r1.outputs[0], mu.inputs[0]); lk.new(r2.outputs[0], mu.inputs[1]); vm = nd.new('ShaderNodeVectorMath'); vm.operation = 'SCALE'; lk.new(o.outputs['Color'], vm.inputs[0]); lk.new(mu.outputs[0], vm.inputs['Scale']); lk.new(vm.outputs[0], b.inputs['Base Color'])
    if bump: bu = nd.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = strength; bu.inputs['Distance'].default_value = 0.012; bu.invert = bump == 'dot'; lk.new(vo.outputs['Distance'], bu.inputs['Height']); lk.new(bu.outputs[0], b.inputs['Normal'])
    return m
MB, MP, MS = mat('branch', 'dot', 70, 0.5, 0.25, 0.2), mat('pit', 'pit', 26, 0.9, 0.45, 0.25), mat('sponge', 'pit', 40, 0.6, 0.3, 0.3)
# the ground: scanned coral rock, darkened and browned by turf algae in the hollows
g = 640; ax = np.linspace(-T * 0.1, T * 1.1, g); X, Y = np.meshgrid(ax, ax); img = bpy.data.images.load(os.path.join(RAW, 'coral_fort_wall_02_disp_2k.jpg')); w = img.size[0]; D = np.array(img.pixels[:], np.float32).reshape(w, w, 4)[:, :, 0]; fr = np.fft.fftfreq(w) * w; D = np.fft.ifft2(np.fft.fft2(D) * np.exp(-(np.hypot(*np.meshgrid(fr, fr)) / 60) ** 2)).real
u = ((X / T) % 1 * w).astype(int) % w; v = ((Y / T) % 1 * w).astype(int) % w; hi = ((X / T) % 1 * N).astype(int) % N; hj = ((Y / T) % 1 * N).astype(int) % N; Z = H[hj, hi] + 0.07 * (D[v, u] - 0.5)
q = np.arange(g * g).reshape(g, g); F = np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4); m = bpy.data.meshes.new('ground'); m.from_pydata(np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(), [], F.tolist()); m.shade_smooth()
gm = bpy.data.materials.new('ground'); gm.use_nodes = True; nd, lk = gm.node_tree.nodes, gm.node_tree.links; b = nd['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; geo = nd.new('ShaderNodeNewGeometry'); mp = nd.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / T, 1 / T, 1); lk.new(geo.outputs['Position'], mp.inputs['Vector'])
def ti(f, cs): t = nd.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(RAW, f)); t.image.colorspace_settings.name = cs; lk.new(mp.outputs[0], t.inputs['Vector']); return t
dc = ti('coral_fort_wall_02_diff_2k.jpg', 'sRGB'); hm = ti('coral_fort_wall_02_disp_2k.jpg', 'Non-Color'); bp = nd.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6; bp.inputs['Distance'].default_value = 0.06; lk.new(hm.outputs['Color'], bp.inputs['Height']); lk.new(bp.outputs[0], b.inputs['Normal'])
TF = np.clip(0.5 + 0.35 * pn(N, 1.6, 9, 3), 0, 1); TH = pn(N, 1.5, 21, 2); col = np.zeros((N, N, 4), np.float32); a, c, e = np.array([0.42, 0.34, 0.20]), np.array([0.50, 0.34, 0.36]), np.array([0.30, 0.31, 0.19]); k1 = np.clip(TH * 0.8 + 0.2, 0, 1)[..., None]; col[..., :3] = (a * (1 - k1) + (c if 1 else e) * k1) * (1 - TF[..., None] * 0.6) + e * TF[..., None] * 0.6; col[..., 3] = 1
ci = bpy.data.images.new('tint', N, N, float_buffer=True, is_data=True); ci.pixels = col.ravel(); ct = nd.new('ShaderNodeTexImage'); ct.image = ci; lk.new(mp.outputs[0], ct.inputs['Vector']); mx = nd.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; lk.new(dc.outputs['Color'], mx.inputs[6]); lk.new(ct.outputs['Color'], mx.inputs[7]); sc2 = nd.new('ShaderNodeVectorMath'); sc2.operation = 'SCALE'; sc2.inputs['Scale'].default_value = 1.7; lk.new(mx.outputs[2], sc2.inputs[0]); lk.new(sc2.outputs[0], b.inputs['Base Color'])
m.materials.append(gm); o = bpy.data.objects.new('ground', m); sc.collection.objects.link(o)
# the growth. (mesh, material, size range, weight, flatten, colours in linear light)
BR, OL, MV, TN, CR, RO = (0.25, 0.155, 0.085), (0.24, 0.225, 0.095), (0.30, 0.19, 0.25), (0.40, 0.28, 0.145), (0.52, 0.42, 0.27), (0.36, 0.16, 0.14)
K = [('encrusting-montipora', MP, (0.14, 0.34), 9, 0.7, [BR, MV, OL, TN, RO]), ('star', MP, (0.08, 0.24), 8, 0.75, [TN, OL, BR]), ('maze', MP, (0.08, 0.22), 5, 0.75, [OL, TN, BR]), ('cauliflower', MB, (0.06, 0.15), 10, 0.8, [TN, MV, BR, CR]), ('millepora', MB, (0.07, 0.17), 8, 0.7, [BR, TN, OL]),
     ('finger-montipora', MB, (0.07, 0.16), 8, 0.7, [TN, BR, MV]), ('cats-paw', MB, (0.06, 0.14), 6, 0.8, [MV, TN, BR]), ('coral-rubble', MB, (0.12, 0.3), 12, 0.6, [(0.30, 0.25, 0.18), (0.22, 0.17, 0.12)]), ('elephant-ear', MS, (0.06, 0.16), 3, 0.8, [(0.36, 0.13, 0.05), RO]), ('yellow-tube', MS, (0.05, 0.09), 2, 0.9, [(0.45, 0.32, 0.06)]), ('zoanthids', MS, (0.08, 0.2), 4, 0.8, [OL, BR]), ('sea-lettuce', MB, (0.05, 0.1), 5, 0.8, [(0.10, 0.15, 0.04)])]
K = [k for k in K if k[0] in idx]; me = {}
for n, mt, *_ in K: me[n] = lib(n, 0 if idx[n]['l'][0]['i'] < 40000 else 1); me[n].materials.append(mt)
W = [k[3] for k in K]; put = []; cl = pn(N, 1.7, 33, 2); tries = 0
while len(put) < 900 and tries < 30000:
    tries += 1; k = random.choices(K, W)[0]; s = 1.4 * (k[2][0] + (k[2][1] - k[2][0]) * random.random() ** 1.6); x, y = random.random() * T, random.random() * T
    if cl[int(y / T * N) % N, int(x / T * N) % N] < -0.95 and random.random() < 0.8: continue        # bare rock stays in places
    if any(math.hypot((x - q[0] + T / 2) % T - T / 2, (y - q[1] + T / 2) % T - T / 2) < 0.31 * (s + q[2]) for q in put): continue
    put.append((x, y, s)); c = random.choice(k[5]); j = 0.75 + random.random() * 0.5; hx, hy = (hat(x + 0.02, y) - hat(x - 0.02, y)) / 0.04, (hat(x, y + 0.02) - hat(x, y - 0.02)) / 0.04; z = hat(x, y) - s * 0.05; rz = random.random() * 6.28
    for dx in (-T, 0, T):
        for dy in (-T, 0, T):
            if -s < x + dx < T + s and -s < y + dy < T + s:
                o = bpy.data.objects.new(k[0], me[k[0]]); o.location = (x + dx, y + dy, z); o.scale = (s, s, s * k[4]); o.rotation_euler = (math.atan(hy) * 0.7, -math.atan(hx) * 0.7, rz); o.color = (min(1, c[0] * j), min(1, c[1] * j), min(1, c[2] * j * (0.9 + 0.2 * random.random())), 1); sc.collection.objects.link(o)
print('pieces', len(put))
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = T; co = bpy.data.objects.new('c', cam); co.location = (T / 2, T / 2, 5); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 1; sc.render.resolution_x = sc.render.resolution_y = RES; sc.render.resolution_percentage = 100; sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.22; sc.render.threads_mode = 'FIXED'; sc.render.threads = 12
vl = sc.view_layers[0]; vl.use_pass_diffuse_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = vl.use_pass_z = True; sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear(); rl = nt.nodes.new('CompositorNodeRLayers'); fo = nt.nodes.new('CompositorNodeOutputFile'); fo.base_path = OUT; fo.format.file_format = 'OPEN_EXR'; fo.format.color_depth = '32'; fo.file_slots.clear()
for s, n in [('DiffCol', 'col'), ('Normal', 'nrm'), ('AO', 'ao'), ('Depth', 'z')]: fo.file_slots.new(n + '_'); nt.links.new(rl.outputs[s], fo.inputs[-1])
bpy.ops.render.render()
for n in ['col', 'nrm', 'ao', 'z']:
    i = bpy.data.images.load(os.path.join(OUT, f'{n}_0001.exr')); i.colorspace_settings.name = 'Non-Color'; np.save(os.path.join(OUT, f'crust-{n}.npy'), np.array(i.pixels[:], np.float32).reshape(RES, RES, 4)[::-1, :, :3])
print('baked')

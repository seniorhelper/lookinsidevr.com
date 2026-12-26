# Honey bees for the realistic hive, step 1 of 2 (Blender, headless):
#   blender -b -P build_bees.py -- <work dir>        then:  python pack_bees.py <work dir>
# Takes the rigged low-poly bees (src/bees-v1.*), sculpts the thorax, grows tens of thousands of real hair strands and a pitted cuticle on
# them, bakes colour, normal, roughness and occlusion with Cycles into the shared atlas, and grows the real-time coat (fur shells + cards).
import bpy, sys, os, json, time, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = sys.argv[sys.argv.index('--') + 1]; os.makedirs(WORK, exist_ok=True); T0 = time.time()
W, H, Q = 2048, 1024, 1.6; rng = np.random.default_rng(7); log = lambda *a: print('[bees %5.1fs]' % (time.time() - T0), *a, flush=True)
META = json.load(open(HERE + '/src/bees-v1.json')); BIN = open(HERE + '/src/bees-v1.bin', 'rb').read(); REST = json.load(open(HERE + '/src/rest-pose.json')); TY = dict(int16='<i2', int8='i1', uint16='<u2', uint8='u1'); NC = dict(p=4, o=4, n=4, u=2, b=4, c=4, i=3)
def part(name):
    d = {}
    for k, (o, n, t) in META['parts'][name].items(): d[k] = np.frombuffer(BIN, TY[t], n, o).reshape(-1, NC[k]).copy()
    return d
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
nz = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def noise(p, f=1.0, seed=0):
    p = np.asarray(p, float) * f + seed * 17.13; i = np.floor(p).astype(np.int64); q = p - i; q = q * q * (3 - 2 * q); r = 0
    def h(a, b, c): n = (a * 374761393 + b * 668265263 + c * 2147483647 + seed * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): r = r + h(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz) * (q[..., 0] if dx else 1 - q[..., 0]) * (q[..., 1] if dy else 1 - q[..., 1]) * (q[..., 2] if dz else 1 - q[..., 2])
    return r
fbm = lambda p, f, seed=0, o=4: sum(noise(p, f * 2 ** k, seed + k) * .5 ** k for k in range(o)) / sum(.5 ** k for k in range(o))
def vnormals(P, I):
    _, w = np.unique(np.round(P * 2e4).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(N, w[I[:, k]], f)
    return nz(N)[w]

# ---------- the bodies: v1 shapes, with a sculpted thorax (shield, scutellum, collar groove, side plates)
CASTE = ['worker', 'queen', 'drone']; G = {}
def sculpt(P, N, s):
    x, y, z = P.T / s; up = ss(-.02, .10, y); d = np.zeros(len(P)); d += .016 * np.exp(-((x + .150) / .030) ** 2) * up * ss(.17, .10, abs(z)); d -= .013 * np.exp(-((x + .098) / .016) ** 2) * up; d -= .009 * np.exp(-((x - .150) / .016) ** 2) * ss(-.06, .05, y)
    d -= .006 * np.exp(-((np.hypot(z, .0) - .075) / .012) ** 2) * np.exp(-((x + .03) / .06) ** 2) * up; d -= .008 * np.exp(-((y + .005) / .022) ** 2) * ss(.12, .18, abs(z)); d += .006 * np.exp(-(((x - .02) / .07) ** 2 + (z / .07) ** 2)) * up; return P + N * (d * s)[:, None]
for c in CASTE:
    for l in (0, 1):
        g = part(f'{c}{l}'); P = g['p'][:, :3] / 32767 * Q; N = nz(g['n'][:, :3] / 127.0); s = (g['b'][:, 0] == 0) & (g['b'][:, 2] == 120); P2 = P.copy(); P2[s] = sculpt(P[s], N[s], META['rig'][c]['scale'])
        sel = s[g['i'][:, 0]]; old = vnormals(P, g['i'][sel]); sg = np.sign(np.sum(old[s] * N[s], 1).mean()); N2 = N.copy(); N2[s] = vnormals(P2, g['i'][sel])[s] * sg; g['P'], g['N'] = P2, N2; G[c, l] = g
log('bodies ready')

# ---------- occlusion of the whole resting bee, by rays
def occl(c, l, base):
    g = G[c, l]; M = np.array(REST[c]).reshape(50, 3, 4); B = G[base]; pose = lambda g: (np.einsum('nij,nj->ni', M[g['b'][:, 0]][:, :, :3], g['P']) + M[g['b'][:, 0]][:, :, 3], nz(np.einsum('nij,nj->ni', M[g['b'][:, 0]][:, :, :3], g['N'])))
    BP, _ = pose(B); tree = BVHTree.FromPolygons([tuple(p) for p in BP], [tuple(int(k) for k in t) for t in B['i']]); P, N = pose(g); n = 40; u = (np.arange(n) + .5) / n; a = np.arange(n) * 2.39996; r = np.sqrt(u); D = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - u)]; out = np.zeros(len(P)); do = np.isin(g['b'][:, 0], [0, 1, 10, 11, 12, 13, 14, 15])
    for k in np.where(do)[0]:
        nn = Vector(N[k]); t = nn.orthogonal().normalized(); b = nn.cross(t); o = Vector(P[k]) + nn * .004; h = 0.0
        for d in D:
            hit = tree.ray_cast(o, t * d[0] + b * d[1] + nn * d[2], .6)
            if hit[0] is not None: h += 1 - (hit[3] / .6) ** .7
        out[k] = 1 - h / n
    old = g['b'][:, 1] / 255; log('occlusion', c, l, 'match with v1 %.2f' % np.corrcoef(out[do], old[do])[0, 1], 'mean %.2f was %.2f' % (out[do].mean(), old[do].mean())); sh = np.where(do, np.clip(out, .03, 1) ** 1.05, old); return sh
for c in CASTE:
    for l in (0, 1): G[c, l]['S'] = occl(c, l, (c, 1))

# ---------- painting: a position for every texel, then colour, roughness and height of the bare skin
def raster(P, U, I):
    out = np.full((H, W, 3), np.nan, np.float32)
    for t in I:
        q = U[t] * [W, H] - .5; x0, y0 = np.floor(q.min(0)).astype(int); x1, y1 = np.ceil(q.max(0)).astype(int); X, Y = np.meshgrid(np.arange(max(0, x0), min(W, x1 + 1)), np.arange(max(0, y0), min(H, y1 + 1)))
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9: continue
        a = ((q[1, 1] - q[2, 1]) * (X - q[2, 0]) + (q[2, 0] - q[1, 0]) * (Y - q[2, 1])) / d; b = ((q[2, 1] - q[0, 1]) * (X - q[2, 0]) + (q[0, 0] - q[2, 0]) * (Y - q[2, 1])) / d; e = 1 - a - b; m = (a > -.02) & (b > -.02) & (e > -.02)
        out[Y[m], X[m]] = (a[m, None] * P[t[0]] + b[m, None] * P[t[1]] + e[m, None] * P[t[2]])
    return out
C3 = lambda r, g, b: np.array([r, g, b]); mix = lambda a, b, k: a + (b - a) * np.asarray(k)[..., None]
AMBER, AMBER2, DARK, RIM = C3(.665, .440, .195), C3(.560, .335, .130), C3(.150, .100, .072), C3(.36, .215, .12); EXT = [1.02, .74, .52, .28, .08, .0]
wk = G['worker', 0]; RIGW = META['rig']['worker']
def skin(pi, p):                 # display colour, roughness, height
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; n1 = fbm(p, 14, 3); n2 = fbm(p, 60, 5, 3); n3 = noise(p, 260, 9)
    if pi >= 10:
        i = pi - 10; L = abs(RIGW['abdX'][i]); s = -x / L; a = np.abs(np.arctan2(z, y)); dors = ss(2.02, 1.80, a + (n1 - .5) * .10); e = EXT[i] - .10 * np.exp(-(a / .30) ** 2) + (n1 - .5) * .26 + (n2 - .5) * .07 + .05 * ss(.9, 1.7, a)
        dk = ss(e - .10, e + .12, s) * (1 - .0 * a); amb = mix(AMBER, AMBER2, ss(.3, .7, n1)) * (.90 + .20 * n2)[:, None]; dr = DARK * (.80 + .45 * n2)[:, None]; col = mix(amb, dr, dk); rim = ss(.90, .97, s); col = mix(col, RIM * (.9 + .2 * n2)[:, None], rim * .55); col = mix(col, DARK * .8, ss(.985, 1.0, s) * .6)
        lat = np.exp(-((a - 1.70) / .11) ** 2); col = mix(col, DARK, lat * .45 * (n1 > .42)); st = mix(C3(.60, .40, .20) * (.86 + .3 * n1)[:, None], C3(.22, .14, .085), ss(.55, .85, s + (n1 - .5) * .3) * (.4 + .12 * i)); col = mix(st, col, dors)
        r = .50 + .12 * (n2 - .5) + .10 * dk * (n1 - .5) - .07 * rim; h = .55 * np.sin(x * 900 + 5 * n2 + 3 * n1) * .25 + .6 * n3 + .5 * n2; pit = noise(np.c_[x * 1.0, np.arctan2(z, y) * .22, z * 0], 170, 21); h = h - 1.1 * ss(.80, .95, pit); return col, r, h
    if pi == 0: col = C3(.165, .125, .092) * (.75 + .5 * n2)[:, None]; return col, .62 + .1 * (n2 - .5), .9 * n3 + 1.2 * n2
    fr = ss(.02, .10, x); col = C3(.150, .108, .080) * (.75 + .5 * n2)[:, None]; cl = ss(-.045, -.060, y) * ss(.085, .06, abs(z)) * ss(.05, .10, x); col = mix(col, C3(.20, .13, .085) * (.85 + .3 * n1)[:, None], cl); lab = ss(-.108, -.122, y) * ss(.05, .10, x); col = mix(col, C3(.50, .27, .11), lab * .8); sock = np.exp(-(((abs(z) - .030) / .013) ** 2 + ((y - .02) / .013) ** 2)) * fr; col = mix(col, C3(.05, .035, .03), sock * .8)
    return col, .50 - .10 * cl + .1 * (n2 - .5), .8 * n3 + .8 * n2 - 6 * sock - 3 * np.exp(-(z / .0035) ** 2) * ss(.03, .05, y) * fr

# ---------- hair strands as real geometry (ribbons that lie along the body)
def sample(P, N, I, n, dens=None):
    a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; A = np.linalg.norm(np.cross(b - a, c - a), axis=1); A = A * (dens(((a + b + c) / 3)) if dens else 1); t = rng.choice(len(I), n, p=A / A.sum()); r = rng.random((n, 2)); s = r.sum(1) > 1; r[s] = 1 - r[s]; r0 = 1 - r.sum(1)
    w = np.c_[r0, r]; return np.einsum('nk,nkj->nj', w, P[I[t]]), nz(np.einsum('nk,nkj->nj', w, N[I[t]])), t, w
def combed(n, d): t = d - n * np.sum(n * d, -1, keepdims=True); return nz(t)
def strands(p, n, d, L, w, lift, curl, c0, c1, seg=5):
    m = len(p); side = nz(np.cross(d, n)); V, C, F = [], [], []; k = np.linspace(0, 1, seg + 1)
    for j, t in enumerate(k): h = L * lift * np.sin(np.minimum(t * 1.25, 1.15) * 1.57) ; q = p + d * (L * t)[:, None] + n * (h + .0008)[:, None] + side * (curl * L * t * t)[:, None]; ww = w * (1 - .85 * t ** 2) / 2; V += [q - side * ww[:, None], q + side * ww[:, None]]; c = mix(c0, c1, np.full(m, t ** .8)); C += [c, c]
    V = np.stack(V, 1).reshape(-1, 3); C = np.stack(C, 1).reshape(-1, 3); b = np.arange(m)[:, None] * (2 * (seg + 1))
    for j in range(seg): F.append(np.concatenate([b + 2 * j, b + 2 * j + 1, b + 2 * j + 3, b + 2 * j + 2], 1))
    return V, C, np.concatenate(F)
def coat(pi, P, N, I):
    J = lambda a, s: a * (1 + s * (rng.random(len(p)) - .5) * 2)
    if pi >= 10:
        i = pi - 10; L = abs(RIGW['abdX'][i]); sets = []; band = {1: 900, 2: 3300, 3: 3600, 4: 3000}.get(i, 0)
        # short pale felt at the base of each plate, thinning out to nothing
        if band: sets.append((band, lambda q: np.exp(-((np.clip(-q[:, 0] / L, 0, 9) - .06) / .115) ** 2) * (q[:, 0] < .02) * (.25 + .75 * ss(.0, .5, np.abs(np.arctan2(q[:, 2], q[:, 1])))), .030, .0021, .10, C3(.46, .37, .25), C3(.74, .65, .49)))
        sets.append((2300 if i == 0 else 1050, lambda q: (q[:, 0] < .03) * 1.0, .036 if i else .056, .0017, .16, C3(.26, .17, .10), C3(.58, .43, .26)))
        out = []
        for n, dn, ln, wd, li, c0, c1 in sets: p, nn, t, w = sample(P, N, I, n, dn); d = combed(nn, np.array([-1.0, 0, 0]) + rng.normal(0, .22, (n, 3))); tone = J(np.ones(n), .28); out.append(strands(p, nn, d, J(np.full(n, ln), .35), J(np.full(n, wd), .25), li, rng.normal(0, .18, n), c0 * tone[:, None], c1 * tone[:, None]))
        return out
    if pi == 0: n = 30000; p, nn, t, w = sample(P, N, I, n); d = combed(nn, np.array([-.75, -.18, 0]) + rng.normal(0, .42, (n, 3))); top = ss(.02, .16, p[:, 1]); g = fbm(p, 9, 31); tone = J(np.ones(n), .30); c1 = mix(C3(.78, .69, .53), C3(.74, .57, .35), np.clip(top + (g - .5), 0, 1)) * tone[:, None]; return [strands(p, nn, d, J(np.full(n, .046), .4), J(np.full(n, .0030), .3), .34, rng.normal(0, .3, n), c1 * .38, c1)]
    dn = lambda q: 1 - .97 * ss(-.030, -.055, q[:, 1]) * ss(.10, .07, np.abs(q[:, 2])) * ss(.05, .09, q[:, 0]); n = 14000; p, nn, t, w = sample(P, N, I, n, dn); out = np.c_[np.full(n, .3), p[:, 1] - .02, p[:, 2]]; d = combed(nn, nz(out) + rng.normal(0, .35, (n, 3))); tone = J(np.ones(n), .28); c1 = mix(C3(.56, .44, .28), C3(.68, .59, .43), ss(.05, .12, p[:, 0])) * tone[:, None]; return [strands(p, nn, d, J(np.full(n, .030), .4), J(np.full(n, .0024), .3), .30, rng.normal(0, .3, n), c1 * .30, c1)]

# ---------- Cycles
sc = bpy.context.scene; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .06
def mesh(name, V, F, uv=None, C=None):
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], F.tolist()); m.update(); m.shade_smooth()
    if uv is not None: L = m.uv_layers.new(name='UVMap'); li = np.zeros(len(m.loops), np.int32); m.loops.foreach_get('vertex_index', li); q = uv[li].copy(); q[:, 1] = 1 - q[:, 1]; L.data.foreach_set('uv', q.ravel())
    if C is not None: a = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].ravel())
    o = bpy.data.objects.new(name, m); sc.collection.objects.link(o); return o
def image(name, arr=None): im = bpy.data.images.new(name, W, H, float_buffer=True, is_data=True); (im.pixels.foreach_set(np.concatenate([arr[::-1], np.ones((H, W, 1))], 2).astype(np.float32).ravel()) if arr is not None else None); return im
def material(name, build): m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); build(nt, bs); return m
def bake(o, kind, samples):
    im = image('t_' + kind); nd = o.data.materials[0].node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; o.data.materials[0].node_tree.nodes.active = nd; sc.cycles.samples = samples; kw = dict(pass_filter={'COLOR'}) if kind == 'DIFFUSE' else {}
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.055, max_ray_distance=.16, margin=0, use_clear=True, **kw); a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(H, W, 4)[::-1, :, :3].copy()
out = {k: np.zeros((H, W, 3), np.float32) for k in ('DIFFUSE', 'NORMAL', 'ROUGHNESS', 'AO')}; mask = np.zeros((H, W), bool); uvw = wk['u'] / 65535
for pi, kind in [(0, 120), (1, 120)] + [(i, 60) for i in range(10, 16)]:
    s = (wk['b'][:, 0] == pi) & (wk['b'][:, 2] == kind); I = wk['i'][s[wk['i'][:, 0]]]; pos = raster(wk['P'], uvw, I); m = ~np.isnan(pos[..., 0]); col, r, h = skin(pi, pos[m].astype(float)); A = np.full((H, W, 3), .1, np.float32); A[m] = np.clip(col, 0, 1) ** 2; Z = np.zeros((H, W, 3), np.float32); Z[m] = np.c_[h, r, r]
    for _ in range(4):                                                              # spread the skin a little past the seams
        e = ~m & (np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)); acc = np.zeros((H, W, 6), np.float32); cnt = np.zeros((H, W), np.float32)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): k = np.roll(m, d, ax) & e; acc[k] += np.concatenate([np.roll(A, d, ax)[k], np.roll(Z, d, ax)[k]], 1); cnt[k] += 1
        A[e] = acc[e, :3] / cnt[e, None]; Z[e] = acc[e, 3:] / cnt[e, None]; m = m | e
    ids = np.unique(I); re = np.full(len(s), -1); re[ids] = np.arange(len(ids)); P, N, U, F = wk['P'][ids], wk['N'][ids], uvw[ids], re[I]; low = mesh('low', P, F, U); hi = mesh('skin', P, F, U); S = coat(pi, P, N, F); V = np.concatenate([q[0] for q in S]); C = np.concatenate([q[1] for q in S]); off = np.cumsum([0] + [len(q[0]) for q in S])[:-1]; hairs = mesh('hair', V, np.concatenate([q[2] + o for q, o in zip(S, off)]), None, np.clip(C, 0, 1) ** 2)
    def bs_skin(nt, bs):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = image('sc', A); nt.links.new(t.outputs[0], bs.inputs['Base Color']); t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = image('sh', Z); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t2.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], bs.inputs['Roughness']); b = nt.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value = .0011; b.inputs['Strength'].default_value = .8; nt.links.new(sp.outputs[0], b.inputs['Height']); nt.links.new(b.outputs[0], bs.inputs['Normal'])
    def bs_hair(nt, bs): a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; nt.links.new(a.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .80
    hi.data.materials.append(material('skin', bs_skin)); hairs.data.materials.append(material('hair', bs_hair)); low.data.materials.append(material('low', lambda nt, bs: None)); bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); hairs.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
    mm = ~np.isnan(pos[..., 0]); mask |= mm
    for k, n in (('DIFFUSE', 12), ('NORMAL', 12), ('ROUGHNESS', 8), ('AO', 48)): out[k][mm] = bake(low, k, n)[mm]
    log('baked part', pi, 'strands', sum(len(q[2]) for q in S) // 5)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for q in list(coll): coll.remove(q)
np.savez_compressed(WORK + '/bake.npz', mask=mask, **{k: v.astype(np.float16) for k, v in out.items()})

# ---------- the real-time coat
def decimate(P, I, tris):
    _, a, w = np.unique(np.round(P * 2e4).astype(np.int64), axis=0, return_index=True, return_inverse=True); o = mesh('d', P[a], w.ravel()[I]); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(I)); m.use_symmetry = True; m.symmetry_axis = 'Z'; dg = bpy.context.evaluated_depsgraph_get(); q = o.evaluated_get(dg).to_mesh(); q.calc_loop_triangles(); V = np.array([v.co for v in q.vertices]); N = np.array([v.normal for v in q.vertices]); F = np.array([t.vertices for t in q.loop_triangles]); bpy.data.objects.remove(o); return V, N, F
class Fur:
    def __init__(self): self.v = {k: [] for k in 'ponubci'}; self.n = 0
    def add(self, p, root, n, u, b, c, i):
        for k, a in zip('ponubc', (p, p - root, n, u, b, c)): self.v[k].append(np.asarray(a, float))
        self.v['i'].append(np.asarray(i) + self.n); self.n += len(p)
    def tris(self): return sum(len(i) for i in self.v['i'])
def shells(F, pi, V, N, I, L, comb, K, shade, tone, pole, rad, keep):
    ln = L(V); use = (ln[I] > .003).all(1) & keep(V)[I].all(1); I = I[use]; ids, re = np.unique(I, return_inverse=True); I = re.reshape(-1, 3); V, N, ln = V[ids], N[ids], ln[ids]; cd = combed(N, comb(V)); e = V - pole[1]; ax = nz(pole[0]); a = nz(np.cross(ax, [0, 0, 1.0])) ; b = np.cross(ax, a); ce = np.sum(nz(e) * ax, 1); th = np.arccos(np.clip(ce, -1, 1)); ph = np.arctan2(e @ b, e @ a); uv = np.c_[np.cos(ph), np.sin(ph)] * (th * rad / .22)[:, None] + 4 + pi * .37
    for k in range(K, 0, -1): t = (k - .35) / K; lean = .55 * t * t; p = V + N * (ln * t * (1 - .25 * t))[:, None] + cd * (ln * lean)[:, None]; nn = nz(N + cd * .25 * t); F.add(p, V, nn, uv / 8 % 1, np.c_[np.full(len(V), pi), shade(V) * 255, np.full(len(V), t * 255), np.full(len(V), 128)], np.c_[tone(V) * 255, np.full(len(V), 255)], I)
def cards(F, pi, P, N, I, n, dens, L, wid, comb, tilt, shade, tone, tiles, jit=.35):
    p, nn, t, w = sample(P, N, I, n, dens); d = combed(nn, comb(p) + rng.normal(0, jit, (n, 3))); tl = tilt * (1 + rng.normal(0, .25, n)); D = nz(nn * np.cos(tl)[:, None] + d * np.sin(tl)[:, None]); r = nz(rng.normal(0, 1, (n, 3))); side = nz(np.cross(D, nz(nn + r * .9))); ln = L(p) * (1 + rng.normal(0, .24, n)).clip(.45, 1.6); ww = wid * (.7 + .6 * rng.random(n)); tip = p + D * ln[:, None] + d * (ln * .18)[:, None]; a = side * (ww / 2)[:, None]
    V = np.stack([p - a, p + a, tip + a * 1.15, tip - a * 1.15], 1).reshape(-1, 3); R = np.repeat(p, 4, 0); R[0::4] = V[0::4]; R[1::4] = V[1::4]; R[2::4] = V[1::4]; R[3::4] = V[0::4]; ti = rng.choice(tiles, n); fl = rng.random(n) < .5; u0, u1 = (ti % 4) / 4 + .005, (ti % 4) / 4 + .245; u0, u1 = np.where(fl, u1, u0), np.where(fl, u0, u1); v0 = (ti // 4) / 2; vr, vt = v0 + .496, v0 + .004
    U = np.stack([np.c_[u0, vr], np.c_[u1, vr], np.c_[u1, vt], np.c_[u0, vt]], 1).reshape(-1, 2); sh = np.repeat(shade(p) * 255, 4); z = np.tile([0, 0, 255, 255], n); rd = np.repeat(rng.integers(0, 256, n), 4); tn = np.repeat(np.clip(tone(p) * (1 + rng.normal(0, .07, n))[:, None], 0, 1) * 255, 4, 0); F.add(V, R, np.repeat(nz(nn + D * .3), 4, 0), U, np.c_[np.full(4 * n, pi), sh, z, rd], np.c_[tn, np.zeros(4 * n)], (np.arange(n)[:, None, None] * 4 + np.array([[0, 1, 2], [0, 2, 3]])).reshape(-1, 3))
FUR = {}
for c in CASTE:
    sc_ = META['rig'][c]['scale']; lk = dict(worker=1.0, queen=.62, drone=1.10)[c]
    for l in (0, 1):
        g = G[c, l]; F = Fur(); g0 = G[c, 0]; T = lambda pi, kind=None: (lambda s: g0['i'][s[g0['i'][:, 0]]])((g0['b'][:, 0] == pi) & ((g0['b'][:, 2] == kind) if kind else True)); PP, NN = g0['P'], g0['N']
        def near_shade(pi, kind):
            ids = np.where((g0['b'][:, 0] == pi) & (g0['b'][:, 2] == kind))[0]; Q0, S0 = PP[ids], g0['S'][ids]
            return lambda p: np.clip(np.array([S0[np.argsort(((Q0 - q) ** 2).sum(1))[:4]].mean() for q in p]), .30, 1)
        # thorax: worn, shorter pile in the middle of the back, longer and paler on the sides and the collar
        thT = T(0, 120); sh = near_shade(0, 120); topk = lambda p: ss(.04, .16, p[:, 1] / sc_) * ss(.13, .05, abs(p[:, 2]) / sc_) * ss(.13, .06, abs(p[:, 0] / sc_ - .01)); LT = lambda p: lk * sc_ * (.052 - .020 * topk(p) + .012 * ss(.10, .19, p[:, 0] / sc_) + .008 * ss(-.10, -.18, p[:, 0] / sc_)); cT = lambda p: np.c_[np.full(len(p), -.8), np.full(len(p), -.15), p[:, 2] * .8]
        def tT(p): k = np.clip(ss(.0, .15, p[:, 1] / sc_) + (fbm(p, 8, 41, 2) - .5) * .9, 0, 1); q = mix(C3(.76, .67, .50), C3(.70, .535, .33), k); return q * (dict(worker=1, queen=.90, drone=.86)[c]) * (.90 + .22 * fbm(p, 30, 44, 2))[:, None]
        V, N, I = decimate(PP, thT, 330 if l == 0 else 104); keepT = lambda p: (abs(p[:, 0]) < .235 * sc_)
        shells(F, 0, V, N, I, LT, cT, 10 if l == 0 else 4, sh, tT, (np.array([0, 1.0, 0]), np.zeros(3)), .2 * sc_, keepT)
        cards(F, 0, PP, NN, thT, 900 if l == 0 else 150, lambda p: (.35 + ss(.06, -.02, p[:, 1] / sc_) + .9 * ss(.10, .19, abs(p[:, 0]) / sc_)) * (1 - .97 * topk(p)) + 1e-6, lambda p: LT(p) * 1.42, .040 if l == 0 else .068, cT, .62, sh, tT, [0, 1, 2, 3] if l == 0 else [1, 2, 3])
        # head: short dense pile between and around the eyes, bare lower face
        hdT = T(1, 120); shh = near_shade(1, 120); E = PP[(g0['b'][:, 0] == 1) & (g0['b'][:, 2] == 180)][::3]; de = lambda p: np.array([np.sqrt(((E - q) ** 2).sum(1).min()) for q in p]); bare = lambda p: ss(-.025, -.055, p[:, 1]) * ss(.11, .075, abs(p[:, 2])) * ss(.05, .09, p[:, 0]); sock = lambda p: np.exp(-(((abs(p[:, 2]) - .030) / .022) ** 2 + ((p[:, 1] - .02) / .022) ** 2)) * ss(.05, .10, p[:, 0]); LH = lambda p: lk ** .6 * .036 * (1 - bare(p)) * (1 - .8 * sock(p)) * ss(.004, .035, de(p)) * ss(-.02, .02, p[:, 0]); cH = lambda p: np.c_[np.full(len(p), .25), p[:, 1] - .02, p[:, 2]]; tH = lambda p: mix(C3(.60, .47, .30), C3(.70, .61, .45), ss(.04, .12, p[:, 0])) * (dict(worker=1, queen=.9, drone=.88)[c])
        V, N, I = decimate(PP, hdT, 210 if l == 0 else 70); shells(F, 1, V, N, I, LH, cH, 6 if l == 0 else 3, shh, tH, (np.array([.8, .6, 0]), np.array([.05, 0, 0])), .15, lambda p: np.ones(len(p), bool)); cards(F, 1, PP, NN, hdT, 260 if l == 0 else 62, lambda p: (1 - bare(p)) * (1 - .9 * sock(p)) * ss(.01, .04, de(p)) * ss(-.03, .02, p[:, 0]) + 1e-6, lambda p: lk ** .6 * np.where(p[:, 1] > .11, .050, .036), .026 if l == 0 else .042, cH, .55, shh, tH, [1, 2, 3])
        # abdomen: a longer pale coat on the first plate, then sparse low hairs, a little denser at the pale bands
        for i in range(6):
            tT_ = T(10 + i, 60); Lp = abs(META['rig'][c]['abdX'][i]); sa = near_shade(10 + i, 60); vis = lambda p, Lp=Lp: (p[:, 0] < 0) * 1.0; cA = lambda p: np.c_[np.full(len(p), -1.0), np.zeros(len(p)), np.zeros(len(p))]; bandd = lambda p, Lp=Lp, i=i: vis(p) * (.25 + (1.6 if i in (2, 3, 4) else .2) * np.exp(-((-p[:, 0] / Lp - .06) / .10) ** 2)) * (.45 + .55 * ss(.3, 1.2, np.abs(np.arctan2(p[:, 2], p[:, 1])))); pale = lambda p, Lp=Lp, i=i: mix(C3(.60, .44, .26), C3(.82, .74, .58), np.exp(-((-p[:, 0] / Lp - .05) / .13) ** 2) if i else np.full(len(p), .55))
            n = ([170, 110, 120, 120, 100, 60] if c != 'queen' else [90, 26, 26, 26, 26, 20])[i] if l == 0 else ([14, 9, 9, 9, 8, 6] if c != 'queen' else [8, 3, 3, 3, 3, 2])[i]
            cards(F, 10 + i, PP, NN, tT_, n, (lambda p, Lp=Lp: vis(p) * (1.05 - .8 * ss(.1, .8, -p[:, 0] / Lp))) if i == 0 else bandd, lambda p, i=i: np.full(len(p), (.070 if i == 0 else .034 + .010 * (i == 5)) * lk * (sc_ if i else 1)), .030 if l == 0 else .06, cA, 1.05 if i == 0 else 1.28, sa, pale, [3, 7, 4] if i else [2, 3])
        # legs, feelers, jaws, tongue: the fringes of v1 (pollen basket hairs, brushes) stay where they are
        o = part(f'{c}{l}_fur'); s = np.isin(o['b'][:, 0], [2, 3, 6, 7, 8, 9]) | (o['b'][:, 0] >= 16); P = o['p'][:, :3] / 32767 * Q; R = P - o['o'][:, :3] / 32767 * Q; ids = np.where(s)[0]; re = np.full(len(s), -1); re[ids] = np.arange(len(ids)); I = re[o['i'][s[o['i'][:, 0]]]]; F.add(P[s], R[s], o['n'][s, :3] / 127.0, o['u'][s] / 65535, o['b'][s], np.c_[o['c'][s, :3], np.zeros(s.sum())], I); FUR[c, l] = F; log('coat', c, l, 'triangles', F.tris(), 'was', len(o['i']))
np.savez_compressed(WORK + '/geo.npz', **{f'{c}{l}_{k}': G[c, l][k] for c in CASTE for l in (0, 1) for k in ('P', 'N', 'S')}, **{f'{c}{l}_fur_{k}': np.concatenate(v) for (c, l), F in FUR.items() for k, v in F.v.items()})
log('done')

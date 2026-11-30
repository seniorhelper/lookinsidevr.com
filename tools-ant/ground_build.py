# Tileable ground sets for the ant world, simulated in Blender 4.5 and baked high -> plane:
#   sand: mixed-mineral grains (quartz, pink feldspar, dark mafics, iron-stained, mica flecks) + plant litter, dropped into a heap
#   soil: moist clay clumps, half-buried sand grains and pebbles, mandible scrape grooves, rootlets, dug soil pellets
# Each set -> <name>_a.png (RGB albedo*AO, A height) and <name>_n.png (RGB tangent normal, A gloss). Tile = 1 Blender unit.
# Run: blender -b -P tools-ant/ground_build.py -- <repo_root> [--fast]
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector, noise

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ROOT = argv[0] if argv else os.getcwd(); FAST = '--fast' in argv
OUT = os.path.join(ROOT, 'assets', 'ant'); os.makedirs(OUT, exist_ok=True)
SIZE = 1024 if FAST else 2048
T0 = time.time()
def log(*a): print('[ground %.1fs]' % (time.time() - T0), *a, flush=True)
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16 if FAST else 48
    sc.world = bpy.data.worlds.new('W'); sc.world.light_settings.distance = 0.03
    return sc

class Builder:
    """Accumulates all high-detail geometry into one mesh with per-vertex Col / Gloss attributes."""
    def __init__(self): self.V, self.F, self.C, self.G = [], [], [], []; self.n = 0
    def add(self, V, F, col, gloss):
        self.V.append(V); self.F += [tuple(i + self.n for i in f) for f in F]
        self.C.append(np.tile(col, (len(V), 1)) if np.ndim(col) == 1 else col); self.G.append(np.full(len(V), gloss) if np.ndim(gloss) == 0 else gloss); self.n += len(V)
    def obj(self, name):
        V = np.vstack(self.V); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], self.F); me.update()
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        C = np.vstack(self.C); G = np.concatenate(self.G)
        a = me.attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([C, np.ones((len(C), 1))]).astype(np.float32).ravel())
        g = me.attributes.new('Gloss', 'FLOAT_COLOR', 'POINT'); g.data.foreach_set('color', np.stack([G, G, G, np.ones_like(G)], 1).astype(np.float32).ravel())
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

ICO = {}
def ico(sub):
    if sub not in ICO:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
        V = np.array([v.co[:] for v in bm.verts]); F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); ICO[sub] = (V, F)
    return ICO[sub]

def grain(rng, r, angular, flat=1.0):
    V, F = ico(1 if angular else 2); V = V.copy()
    s = np.array([1 + rng.random() * 0.5, 1 + rng.random() * 0.3, (0.55 + rng.random() * 0.35) * flat]); V = V * s
    if angular: V += rng.normal(0, 0.16, V.shape)               # broken, faceted quartz / feldspar
    else:
        o = rng.random(3) * 50; V *= (1 + 0.12 * np.array([noise.noise(Vector(v * 1.6 + o)) for v in V]))[:, None]
    q = rand_rot(rng); return (V @ q.T) * r, F

def rand_rot(rng):
    a, b, c = rng.random(3) * [2 * math.pi, 2 * math.pi, 2 * math.pi]
    Rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    Rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    return Rz @ Rx @ np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])

def tube(pts, r0, r1, sides=5):
    pts = np.array(pts); n = len(pts); V, F = [], []
    for i in range(n):
        t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]; t /= np.linalg.norm(t)
        a = np.cross(t, [0, 0, 1]); a = a / (np.linalg.norm(a) + 1e-9) if np.linalg.norm(a) > 1e-4 else np.array([1, 0, 0]); b = np.cross(t, a)
        r = r0 + (r1 - r0) * i / (n - 1)
        for k in range(sides): ang = k / sides * 2 * math.pi; V.append(pts[i] + (a * math.cos(ang) + b * math.sin(ang)) * r)
    for i in range(n - 1):
        for k in range(sides): k2 = (k + 1) % sides; F.append((i * sides + k, i * sides + k2, (i + 1) * sides + k2, (i + 1) * sides + k))
    return np.array(V), F

class Heap:
    """Wrapped heightfield used to stack grains (a cheap 'drop' simulation)."""
    def __init__(self, N=512, base=None): self.N = N; self.h = np.zeros((N, N)) if base is None else base.copy()
    def idx(self, x, y, r):
        N = self.N; xs = (np.arange(int((x - r) * N), int((x + r) * N) + 1)) % N; ys = (np.arange(int((y - r) * N), int((y + r) * N) + 1)) % N; return xs, ys
    def rest(self, x, y, r):
        xs, ys = self.idx(x, y, r * 0.7); return self.h[np.ix_(ys, xs)].max()
    def put(self, x, y, r, top):
        xs, ys = self.idx(x, y, r); N = self.N
        gx, gy = np.meshgrid(xs, ys); dx = ((gx / N - x + 0.5) % 1) - 0.5; dy = ((gy / N - y + 0.5) % 1) - 0.5
        d = np.sqrt(dx * dx + dy * dy) / r; cap = top - (1 - np.sqrt(np.clip(1 - d * d, 0, 1))) * r * 0.6
        self.h[gy, gx] = np.where(d < 1, np.maximum(self.h[gy, gx], cap), self.h[gy, gx])

def wrapped(b, V, F, col, gloss, x, y, r):
    """Add geometry and copies across the tile edges so the bake tiles seamlessly."""
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            if (ox and not (x + ox * 1 - r < 1 + 0.02 and x + ox + r > -0.02)) or (oy and not (y + oy - r < 1.02 and y + oy + r > -0.02)): continue
            b.add(V + np.array([ox, oy, 0]), F, col, gloss)

def matrix_plane(b, N, hfun, colfun, gloss=0.2):
    xs = np.linspace(-0.05, 1.05, N); X, Y = np.meshgrid(xs, xs); Z = hfun(X % 1, Y % 1)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    F = [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(N - 1) for i in range(N - 1)]
    b.add(V, F, colfun(X.ravel() % 1, Y.ravel() % 1, Z.ravel()), np.full(len(V), gloss))

def tile_noise(X, Y, freqs, rng, amp=1.0):
    out = np.zeros_like(X)
    for f in freqs:
        for _ in range(3):
            kx, ky = rng.integers(-f, f + 1, 2); ph = rng.random() * 6.283
            out += np.sin(2 * math.pi * (kx * X + ky * Y) + ph) / max(1, f) ** 0.8
    return out * amp

def voronoi_wrap(X, Y, pts):
    best = np.full(X.shape, 9.0); second = np.full(X.shape, 9.0)
    for p in pts:
        dx = np.abs(X - p[0]); dx = np.minimum(dx, 1 - dx); dy = np.abs(Y - p[1]); dy = np.minimum(dy, 1 - dy); d = np.sqrt(dx * dx + dy * dy)
        second = np.where(d < best, best, np.minimum(second, d)); best = np.minimum(best, d)
    return best, second

def bake_set(name, hi):
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0.5, 0.5, 0)); lo = bpy.context.active_object; lo.name = 'LO'
    zs = np.zeros(len(hi.data.vertices) * 3, np.float32); hi.data.vertices.foreach_get('co', zs); hmin, hmax = 0.0, float(np.percentile(zs[2::3], 99.7))
    def mat_attr(attr, emit_height=False):
        m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']
        if emit_height:
            geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange')
            mr.inputs['From Min'].default_value = hmin; mr.inputs['From Max'].default_value = hmax
            nt.links.new(geo.outputs['Position'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
            em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(mr.outputs['Result'], em.inputs['Color']); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        else:
            at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = attr; nt.links.new(at.outputs['Color'], bs.inputs['Base Color'])
        return m
    imgs = {}
    def target(key, noncolor):
        img = bpy.data.images.new(name + key, SIZE, SIZE, alpha=False)
        if noncolor: img.colorspace_settings.name = 'Non-Color'
        m = bpy.data.materials.new('t' + key); m.use_nodes = True; tx = m.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = img; m.node_tree.nodes.active = tx
        lo.data.materials.clear(); lo.data.materials.append(m); imgs[key] = img
    bk = dict(use_selected_to_active=True, cage_extrusion=hmax + 0.01, max_ray_distance=hmax + 0.03, margin=0)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    def run(key, typ, attr=None, noncolor=True, emit=False, **kw):
        hi.data.materials.clear(); hi.data.materials.append(mat_attr(attr, emit)); target(key, noncolor)
        sc.cycles.samples = (16 if FAST else 64) if typ == 'AO' else 1
        log('bake', name, key); bpy.ops.object.bake(type=typ, **bk, **kw)
    run('n', 'NORMAL', 'Col', normal_space='TANGENT')
    run('c', 'DIFFUSE', 'Col', noncolor=False, pass_filter={'COLOR'})
    run('g', 'DIFFUSE', 'Gloss', pass_filter={'COLOR'})
    run('h', 'EMIT', emit=True)
    run('o', 'AO', 'Col')
    px = {k: np.array(v.pixels[:], np.float32).reshape(SIZE, SIZE, 4) for k, v in imgs.items()}
    ao = px['o'][..., 0]
    a = px['c'].copy(); a[..., :3] *= (0.45 + 0.55 * ao)[..., None] ** 1.0
    # albedo is stored sRGB-encoded by Blender for the colour image; AO multiply in that space is fine for a bake
    a[..., 3] = px['h'][..., 0]
    n = px['n'].copy(); n[..., 3] = px['g'][..., 0]
    D = SIZE // 1024 if SIZE > 1024 else 1; S2 = SIZE // D
    a = a.reshape(S2, D, S2, D, 4).mean((1, 3)); n = n.reshape(S2, D, S2, D, 4).mean((1, 3))
    v = n[..., :3] * 2 - 1; v /= np.linalg.norm(v, axis=-1, keepdims=True) + 1e-6; n[..., :3] = v * 0.5 + 0.5
    for key, arr in (('_a', a), ('_n', n)):
        img = bpy.data.images.new(name + key + 'out', S2, S2, alpha=True); img.pixels[:] = arr.ravel()
        p = os.path.join(OUT, name + key + '.png'); img.filepath_raw = p; img.file_format = 'PNG'; img.save(); log('saved', p, os.path.getsize(p) // 1024, 'KB')
    return hmax

# ======================================================================= SAND
def build_sand():
    reset(); rng = np.random.default_rng(3); b = Builder(); H = Heap()
    Q = [srgb(c) for c in ('#bdb5aa', '#a9a297', '#cbc4b9', '#9d958a')]                 # quartz: pale, glassy
    FS = [srgb(c) for c in ('#b8927e', '#a88270', '#c4a08a')]                            # pink feldspar
    MF = [srgb(c) for c in ('#4a4440', '#3a3532', '#5a504a')]                            # dark mafic grains
    FE = [srgb(c) for c in ('#a8865e', '#9a7650', '#b89670', '#8a6a4a')]                 # iron-stained / tan
    # fine matrix underneath (always hit by the bake rays)
    matrix_plane(b, 300 if not FAST else 160, lambda X, Y: 0.002 + 0.0012 * tile_noise(X, Y, [8, 16, 32], np.random.default_rng(1)) * 0.3,
                 lambda X, Y, Z: np.tile(srgb('#b39272'), (len(X), 1)) * (0.85 + 0.3 * np.random.default_rng(2).random((len(X), 1))), 0.15)
    H.h[:] = 0.002
    n = 1400 if FAST else 2600
    for i in range(n):
        x, y = rng.random(2); u = rng.random()
        r = 0.006 + 0.026 * rng.random() ** 2.2
        kind = rng.random()
        if kind < 0.45: col, gl, ang = Q[rng.integers(4)], 0.85, rng.random() < 0.7
        elif kind < 0.63: col, gl, ang = FS[rng.integers(3)], 0.45, True
        elif kind < 0.72: col, gl, ang = MF[rng.integers(3)], 0.5, rng.random() < 0.5
        else: col, gl, ang = FE[rng.integers(4)], 0.25, rng.random() < 0.4
        col = np.array(col) * (0.85 + 0.3 * rng.random())
        V, F = grain(rng, r, ang)
        z0 = H.rest(x, y, r) - V[:, 2].min() - r * 0.25
        V = V + np.array([x, y, z0]); H.put(x, y, r, V[:, 2].max())
        # quartz shows a darker translucent core and a bright rim; fake it per-vertex
        if kind < 0.45:
            c = np.tile(col, (len(V), 1)); up = (V[:, 2] - z0) / (r + 1e-9); c = c * (0.75 + 0.35 * np.clip(up, 0, 1))[:, None]; col = c
        cc = np.tile(col, (len(V), 1)) if np.ndim(col) == 1 else col
        o = rng.random(3) * 40; mot = np.array([noise.noise(Vector(v * 90 + o)) for v in V])
        cc = cc * (0.86 + 0.28 * mot)[:, None]
        wrapped(b, V, F, cc, gl, x, y, r)
    for i in range(60 if not FAST else 30):   # mica flecks: thin bright flakes lying flat
        x, y = rng.random(2); r = 0.006 + 0.01 * rng.random(); V, F = grain(rng, r, True, flat=0.12)
        V[:, 2] -= V[:, 2].min(); z0 = H.rest(x, y, r); V += np.array([x, y, z0]); H.put(x, y, r, V[:, 2].max())
        wrapped(b, V, F, np.array(srgb('#e8e0c8')) * 1.1, 1.0, x, y, r)
    for i in range(14 if not FAST else 6):   # plant litter: twigs, dried grass bits, seed husks
        x, y = rng.random(2); a = rng.random() * 6.283; L = 0.06 + rng.random() * 0.14; kind = rng.random()
        pts = [(x + math.cos(a) * L * t, y + math.sin(a) * L * t, 0) for t in np.linspace(-0.5, 0.5, 8)]
        pts = [(p[0], p[1], H.rest(p[0] % 1, p[1] % 1, 0.006) + 0.003 + 0.002 * math.sin(k)) for k, p in enumerate(pts)]
        if kind < 0.5: V, F = tube(pts, 0.004, 0.0025, 5); col = srgb('#8a6a48'); gl = 0.2
        else: V, F = tube(pts, 0.006, 0.002, 4); V[:, 2] = np.maximum(V[:, 2], 0.002); col = srgb('#c8b080'); gl = 0.3
        wrapped(b, V, F, np.array(col), gl, x, y, L)
        for p in pts[::3]: H.put(p[0] % 1, p[1] % 1, 0.006, p[2] + 0.004)
    hi = b.obj('HI'); log('sand verts', len(hi.data.vertices))
    return bake_set('sand', hi)

# ======================================================================= SOIL (tunnel walls)
def build_soil():
    reset(); rng = np.random.default_rng(9); b = Builder()
    cl = rng.random((70, 2)); crumbs = rng.random((260, 2))
    def hfun(X, Y):
        d1, d2 = voronoi_wrap(X, Y, cl)
        clump = np.clip(1 - d1 / 0.11, 0, 1) ** 0.6 * 0.05 - 0.005 * np.clip(1 - (d2 - d1) / 0.012, 0, 1)          # clay clumps with cracks between
        fine = tile_noise(X, Y, [6, 12, 24, 48, 96], np.random.default_rng(4)) * 0.003 + 0.003 * np.clip(1 - voronoi_wrap(X, Y, crumbs)[0] / 0.022, 0, 1) ** 0.7
        scr = 0.0
        for k in range(5):   # mandible scrape marks: short parallel arcs bitten into the wall
            cx, cy = (k * 0.37 + 0.1) % 1, (k * 0.61 + 0.3) % 1; ang = k * 1.3
            dx = ((X - cx + 0.5) % 1) - 0.5; dy = ((Y - cy + 0.5) % 1) - 0.5
            u = dx * math.cos(ang) + dy * math.sin(ang); v = -dx * math.sin(ang) + dy * math.cos(ang)
            mask = np.clip(1 - (np.abs(u) / 0.12) ** 2, 0, 1) * np.clip(1 - (np.abs(v) / 0.06) ** 2, 0, 1)
            scr = scr - mask * 0.006 * (0.5 + 0.5 * np.cos((v + 2 * u * u) * 2 * math.pi / 0.012)) ** 2
        return 0.01 + clump + fine + scr
    def cfun(X, Y, Z):
        base = np.array(srgb('#6b4a32')); dark = np.array(srgb('#3e2a1c')); n = (Z - 0.01) / 0.05
        return dark + (base - dark) * np.clip(n * 1.2 + 0.2, 0, 1)[:, None] * (0.9 + 0.2 * np.random.default_rng(5).random((len(X), 1)))
    matrix_plane(b, 420 if not FAST else 200, hfun, cfun, 0.35)
    N = 512; xs = (np.arange(N) + 0.5) / N; X, Y = np.meshgrid(xs, xs); base = hfun(X, Y)
    H = Heap(N, base)
    Q = [srgb(c) for c in ('#cfc6b8', '#b8ad9e', '#d8a890', '#3a3430', '#a88058')]
    for i in range(700 if not FAST else 300):   # sand grains embedded in the clay (half buried)
        x, y = rng.random(2); r = 0.005 + 0.016 * rng.random() ** 2
        V, F = grain(rng, r, rng.random() < 0.6); z0 = H.rest(x, y, r * 0.5) - r * 0.45
        V = V + np.array([x, y, z0]); wrapped(b, V, F, (np.array(Q[rng.integers(5)]) * 0.45 + np.array(srgb('#6b4a32')) * 0.55) * (0.7 + 0.3 * rng.random()), 0.6, x, y, r)
    for i in range(10):   # pebbles half-buried
        x, y = rng.random(2); r = 0.02 + 0.03 * rng.random(); V, F = grain(rng, r, False)
        z0 = H.rest(x, y, r * 0.3) - r * 0.5; V = V + np.array([x, y, z0]); wrapped(b, V, F, np.array(Q[rng.integers(5)]) * 0.4 + np.array(srgb('#5a3e2a')) * 0.4, 0.45, x, y, r)
    for i in range(70):   # soil pellets the diggers carried and dropped
        x, y = rng.random(2); r = 0.012 + 0.008 * rng.random(); V, F = grain(rng, r, False)
        z0 = H.rest(x, y, r) - V[:, 2].min() - r * 0.1; V = V + np.array([x, y, z0]); H.put(x, y, r, V[:, 2].max())
        wrapped(b, V, F, np.array(srgb('#5e4230')) * (0.8 + 0.3 * rng.random()), 0.3, x, y, r)
    for i in range(9):   # fine rootlets with root hairs lying across the wall
        x, y = rng.random(2); a = rng.random() * 6.283; pts = []
        for t in np.linspace(0, 1, 14):
            a += rng.normal(0, 0.25); x += math.cos(a) * 0.03; y += math.sin(a) * 0.03; pts.append((x, y, H.rest(x % 1, y % 1, 0.004) + 0.001))
        V, F = tube(pts, 0.004, 0.0015, 5); wrapped(b, V, F, np.array(srgb('#c8b494')), 0.4, pts[0][0], pts[0][1], 0.5)
        for p in pts[1::2]:
            for k in range(3):
                d = rng.normal(0, 1, 3); d[2] = abs(d[2]) * 0.5; d /= np.linalg.norm(d)
                V, F = tube([p, np.array(p) + d * (0.012 + 0.01 * rng.random())], 0.0008, 0.0003, 3); wrapped(b, V, F, np.array(srgb('#e0d4bc')), 0.5, p[0], p[1], 0.05)
    hi = b.obj('HI'); log('soil verts', len(hi.data.vertices))
    return bake_set('soil', hi)

hs = build_sand(); hl = build_soil()
log('height ranges (tile units)', hs, hl)

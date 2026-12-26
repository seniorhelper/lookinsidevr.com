# Builds the kitchen around the playpen in Blender: sage green shaker cabinets with brass pulls, oak worktop, handmade-look tiles,
# an oven, a shelf, a fruit bowl, baseboards and window frames, all with soft bevelled edges, then bakes the daylight (sun through
# the patio door, sky light, bounce) with Cycles into the vertices and into a small light map for the floor.
#   bash js/worlds/guineapig/tools/blender.sh js/worlds/guineapig/tools/build_kitchen.py <out.bin> [preview.png]
# Units: the ride's metres (1 = 4 cm in real life). x to the east, y up, z to the south. File: u32 header length, JSON header,
# int16 xyz- (times scale), int8 normal, uint8 colour rgb + light, uint8 surface (roughness, metal, wood, tile), uint32 index, uint8 floor map.
import bpy, sys, os, math, json, struct, numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; RG = np.random.default_rng(3); V = lambda *a: np.array(a, float); PC = []
SAGE, WALL, TRIM, KICK, OAK, BRASS, STEEL, BLACK, TILE, CREAM = V(.170, .235, .165), V(.55, .50, .42), V(.70, .67, .60), V(.045, .042, .038), V(1, 1, 1), V(.70, .47, .20), V(.34, .34, .34), V(.012, .012, .013), V(.66, .63, .56), V(.62, .56, .46)
I4 = np.eye(4); M = [I4]   # current placement
def add(P, F, N, col, rough=.5, metal=0, wood=0, tile=0):
    m = M[-1]; P = np.asarray(P, float) @ m[:3, :3].T + m[:3, 3]; N = np.asarray(N, float) @ m[:3, :3].T; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); F = np.asarray(F, int); e = P[F]; fn = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); bad = (fn * N[F].sum(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; PC.append((P, F, N, np.broadcast_to(col, P.shape).copy(), np.tile([rough, metal, wood, tile], (len(P), 1))))
def box(lo, hi, col, b=.08, cell=5.80, skip='', **k):   # box with softly bevelled edges; faces cut into cells so light can vary across them
    lo, hi = V(*lo), V(*hi); lo, hi = np.minimum(lo, hi), np.maximum(lo, hi); b = min(b, (hi - lo).min() * .45); P, N, F = [], [], []; cor = {}
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        for s in (0, 1):
            nm = '-+'[s] + 'xyz'[ax]; nu, nv = max(1, round((hi[u] - lo[u]) / cell)), max(1, round((hi[v] - lo[v]) / cell)); o = len(P); n = np.zeros(3); n[ax] = 1 if s else -1
            for i in range(nu + 1):
                for j in range(nv + 1): p = np.zeros(3); p[ax] = hi[ax] if s else lo[ax]; p[u] = lo[u] + b + (hi[u] - lo[u] - 2 * b) * i / nu; p[v] = lo[v] + b + (hi[v] - lo[v] - 2 * b) * j / nv; P.append(p); N.append(n)
            if nm not in skip.split(','):
                for i in range(nu):
                    for j in range(nv): a = o + i * (nv + 1) + j; F += [(a, a + 1, a + nv + 1), (a + 1, a + nv + 2, a + nv + 1)]
            for a, i in ((0, 0), (1, nu)):
                for c, j in ((0, 0), (1, nv)): key = [0, 0, 0]; key[ax] = s; key[u] = a; key[v] = c; cor[(tuple(key), ax)] = o + i * (nv + 1) + j
    for ax in range(3):   # the bevels along each edge, and the corners
        u, v = (ax + 1) % 3, (ax + 2) % 3
        for a in (0, 1):
            for c in (0, 1):
                k0 = [0, 0, 0]; k0[u], k0[v] = a, c; k1 = list(k0); k1[ax] = 1; q = [cor[(tuple(k0), u)], cor[(tuple(k1), u)], cor[(tuple(k0), v)], cor[(tuple(k1), v)]]; F += [(q[0], q[1], q[2]), (q[1], q[3], q[2])]
    for a in range(8): cn = (a & 1, a >> 1 & 1, a >> 2 & 1); F.append((cor[(cn, 0)], cor[(cn, 1)], cor[(cn, 2)]))
    add(P, F, N, col, **k)
def lathe(c, prof, col, n=20, axis=None, **k):   # turned shape around y (or along axis: 'x' / 'z')
    pr = np.array(prof, float); t = np.gradient(pr, axis=0); P, N, F = [], [], []; m = len(pr)
    for i in range(n + 1):
        a = i / n * 2 * math.pi
        for j in range(m): P.append((pr[j, 0] * math.cos(a), pr[j, 1], pr[j, 0] * math.sin(a))); q = V(t[j, 1] * math.cos(a), -t[j, 0], t[j, 1] * math.sin(a)); N.append(q / max(np.linalg.norm(q), 1e-9))
    for i in range(n):
        for j in range(m - 1): a = i * m + j; F += [(a, a + 1, a + m), (a + 1, a + m + 1, a + m)]
    P, N = np.array(P), np.array(N)
    if axis == 'x': P, N = P[:, [1, 0, 2]], N[:, [1, 0, 2]]
    if axis == 'z': P, N = P[:, [0, 2, 1]], N[:, [0, 2, 1]]
    add(P + V(*c), F, N, col, **k)
def ball(c, r, col, n=14, **k): r = V(*(r if hasattr(r, '__len__') else (r, r, r))); u, v = np.meshgrid(np.linspace(0, 2 * math.pi, n + 1), np.linspace(0, math.pi, n // 2 + 1), indexing='ij'); q = np.stack([np.cos(u) * np.sin(v), np.cos(v), np.sin(u) * np.sin(v)], -1).reshape(-1, 3); m = n // 2 + 1; F = [f for i in range(n) for j in range(m - 1) for f in ((i * m + j, i * m + j + 1, i * m + m + j), (i * m + j + 1, i * m + m + j + 1, i * m + m + j))]; add(q * r + V(*c), F, q / r, col, **k)
def bar(c, L, vert, col=BRASS): # a rounded brass pull on two posts, standing off the front
    ax = 'y' if vert else 'x'; pr = [(.09, -L / 2), (.17, -L / 2 + .06), (.17, L / 2 - .06), (.09, L / 2)]; lathe((c[0], c[1], c[2] + .85), pr, col, 8, None if vert else 'x', rough=.30, metal=1)
    for s in (-1, 1): o = s * L * .36; lathe((c[0] + (0 if vert else o), c[1] + (o if vert else 0), c[2]), [(.20, 0), (.12, .10), (.115, .85)], col, 5, 'z', rough=.30, metal=1)
def shaker(x0, x1, y0, y1, z, rail=1.45):   # frame and flat recessed panel
    t = .62; k = dict(b=.07, cell=5.22, rough=.42); box((x0, y0, z), (x0 + rail, y1, z + t), SAGE, skip='-z', **k); box((x1 - rail, y0, z), (x1, y1, z + t), SAGE, skip='-z', **k); box((x0 + rail, y0, z), (x1 - rail, y0 + rail, z + t), SAGE, skip='-z,-x,+x', **k); box((x0 + rail, y1 - rail, z), (x1 - rail, y1, z + t), SAGE, skip='-z,-x,+x', **k); box((x0 + rail, y0 + rail, z), (x1 - rail, y1 - rail, z + .30), SAGE * .97, b=.18, cell=4.35, rough=.42, skip='-z,-x,+x,-y,+y')
def slab(x0, x1, y0, y1, z): box((x0, y0, z), (x1, y1, z + .62), SAGE, b=.10, cell=5.22, rough=.42, skip='-z')
def run(plan, W, back):   # plan: list of (kind, width); fronts at z = 0 facing +z, centred on x = 0
    x = -W / 2; box((-W / 2, 2.55, -14.5), (W / 2, 21.2, -.02), SAGE * .55, b=.02, cell=7.25, rough=.6, skip='-z,+y'); box((-W / 2, 0, -14.5), (W / 2, 2.6, -2.1), KICK, b=.02, cell=7.25, rough=.6, skip='-z,+y,-y')
    for kind, w in plan:
        a, b = x + .07, x + w - .07; x += w; m = (a + b) / 2
        if kind == 'drawers':
            for y0, y1 in ((2.75, 8.75), (8.9, 14.9), (15.05, 20.9)): (shaker(a, b, y0, y1, 0, 1.2) if y1 - y0 > 6.5 else slab(a, b, y0, y1, 0)); bar((m, (y0 + y1) / 2 + .6, .62), min(5.2, w * .5), False)
        elif kind == 'oven':
            box((a, 2.75, 0), (b, 20.9, .55), STEEL * .8, b=.08, cell=5.80, rough=.34, metal=1, skip='-z'); box((a + .5, 3.3, .3), (b - .5, 15.9, .95), BLACK, b=.12, cell=5.80, rough=.07, skip='-z'); box((a + 2.0, 5.2, .9), (b - 2.0, 13.4, 1.0), BLACK * 1.8, b=.03, cell=5.80, rough=.05, skip='-z'); bar((m, 15.0, .95), w * .72, False, STEEL)
            for i in range(4): lathe((a + 2.4 + i * (w - 4.94) / 3, 18.5, .5), [(0, .95), (.55, .92), (.66, .80), (.70, .1), (.86, 0)], STEEL, 16, 'z', rough=.3, metal=1)
            # a striped linen towel folded over the oven bar
            nx, ny = 14, 16; P, C = [], []
            for i in range(nx + 1):
                for j in range(ny + 1): u, v = i / nx, j / ny; fold = .20 * math.sin(u * 11 + .8 * math.sin(v * 3)) * (.35 + .65 * v); P.append((m - 3.9 + 3.7 * u + .10 * math.sin(v * 5), 15.25 - 7.6 * v, 2.12 + fold - .10 * v)); st = (abs((v * 17) % 1 - .5) < .17 and v > .60) ; C.append(V(.20, .28, .30) if st else V(.66, .61, .51))
            F = [f for i in range(nx) for j in range(ny) for f in ((i * (ny + 1) + j, i * (ny + 1) + j + 1, (i + 1) * (ny + 1) + j), (i * (ny + 1) + j + 1, (i + 1) * (ny + 1) + j + 1, (i + 1) * (ny + 1) + j))]; P = np.array(P); N = np.zeros_like(P); fn = np.cross(P[np.array(F)][:, 1] - P[np.array(F)][:, 0], P[np.array(F)][:, 2] - P[np.array(F)][:, 0]); fn *= np.sign(fn[:, 2:3]); [np.add.at(N, np.array(F)[:, i], fn) for i in range(3)]; add(P, F, N, np.array(C), rough=.95)
        else:
            shaker(a, b, 2.75, 16.6, 0); slab(a, b, 16.75, 20.9, 0); bar((m, 18.85, .62), 3.6, False); bar((b - .72 if kind == 'L' else a + .72, 13.4, .62), 3.8, True)
    box((-W / 2 - .2, 21.2, -14.6), (W / 2 + .2, 22.5, 1.0), OAK, b=.16, cell=5.80, rough=.42, wood=1, skip='-z')
    x0, x1 = -W / 2 - (20 if back else 9.5), min(W / 2 + (20 if back else 9.5), 58.4)   # tiles: one sheet, the brick pattern and glaze are drawn by the ride's shader
    box((x0, 22.4, -14.9), (x1, 34.1, -14.4), TILE, b=.04, cell=4.93, rough=.16, tile=1, skip='-z,-y,-x,+x'); box((x0, 34.1, -14.9), (x1, 34.5, -14.2), OAK, b=.06, cell=6.00, rough=.42, wood=1, skip='-z,-x,+x'); box((x0, 34.4, -14.9), (x1, 62, -14.4), WALL, b=.05, cell=7.25, rough=.85, skip='-z,-x,+x')
def rotY(a, t): m = np.eye(4); c, s = math.cos(a), math.sin(a); m[:3, :3] = [[c, 0, s], [0, 1, 0], [-s, 0, c]]; m[:3, 3] = t; return m
# ---- north run and east run ----
M.append(rotY(0, (48, 0, -35))); run([('L', 10.6), ('R', 10.6), ('drawers', 11.8), ('L', 10.6), ('R', 10.6), ('drawers', 9.8), ('L', 10.4), ('R', 10.4)], 84.8, True)
# oak shelf with brass brackets, bowls and jars
box((-26, 39.4, -14.4), (22, 40.5, -7.6), OAK, b=.14, cell=5.80, rough=.42, wood=1, skip='-z')
for x in (-22, -2, 18): box((x - .22, 36.2, -14.4), (x + .22, 39.4, -13.9), BRASS, b=.06, rough=.32, metal=1, cell=9.00); box((x - .22, 38.9, -14.0), (x + .22, 39.4, -8.6), BRASS, b=.06, rough=.32, metal=1, cell=9.00)
for i in range(4): lathe((-17, 40.5 + .62 * i, -11), [(1.0, 0), (1.2, .12), (2.1, .9), (2.45, 1.75), (2.36, 1.78), (2.0, 1.0), (0, .4)], [TILE, V(.36, .44, .38), CREAM, V(.52, .33, .22)][i], 22, rough=.22)
for i, (h, c) in enumerate(((4.6, V(.62, .52, .36)), (5.6, V(.50, .28, .12)), (4.0, V(.40, .43, .24)))): x = -9 + i * 3.7; lathe((x, 40.5, -11), [(0, 0), (1.45, 0), (1.55, .15), (1.55, h), (1.35, h + .3)], c, 18, rough=.12); lathe((x, 40.5 + h + .25, -11), [(1.4, 0), (1.5, .1), (1.5, .75), (1.35, .9), (0, .92)], OAK * .9, 18, rough=.5, wood=1)
# fruit bowl whose edge you see from the floor, a crock of wooden spoons, a pot for the trailing plant (leaves are added in home.js)
BX, BZ = -7.0, -4.2; lathe((BX, 22.5, BZ), [(1.5, 0), (1.7, .2), (1.6, .5), (3.2, 1.5), (4.3, 3.1), (4.45, 3.15), (4.35, 2.95), (3.2, 1.7), (0, 1.0)], V(.40, .47, .44), 26, rough=.16)
for x, y, z, r, c in ((-1.6, 3.4, .9, 1.45, (.78, .30, .035)), (1.3, 3.5, 1.2, 1.40, (.80, .33, .04)), (.1, 3.3, -1.7, 1.45, (.62, .055, .035)), (-.2, 5.0, .2, 1.35, (.76, .55, .06)), (2.5, 3.5, -.9, 1.3, (.42, .50, .09)), (-2.6, 3.4, -1.0, 1.3, (.60, .07, .04))): ball((BX + x, 22.5 + y, BZ + z), (r * 1.02, r * .96, r), V(*c), 16, rough=.36)
CXx = 25.5; lathe((CXx, 22.5, -6), [(0, 0), (1.9, 0), (2.1, .2), (2.2, 2.4), (2.05, 4.6), (2.2, 4.9), (2.0, 4.9), (1.8, 4.4), (0, 1)], CREAM, 22, rough=.28)
for i in range(5): a = i * 1.26; x, z = CXx + .7 * math.cos(a), -6 + .7 * math.sin(a); lx, lz = .10 * math.cos(a), .10 * math.sin(a); P0 = M[-1]; t = rotY(a, (x, 24, z)); sh = np.eye(4); sh[0, 1] = .14 + .03 * i; M.append(P0 @ t @ sh); lathe((0, 0, 0), [(.20, 0), (.17, 5.2 + .5 * (i % 3)), (.2, 5.6 + .5 * (i % 3))], OAK * .85, 8, rough=.6, wood=1); ball((0, 6.6 + .5 * (i % 3), 0), (.78, 1.25, .22), OAK * .9, 10, rough=.6, wood=1); M.pop()
lathe((-21, 22.5, -5), [(0, 0), (1.9, 0), (2.0, .15), (2.75, 4.0), (3.0, 4.05), (3.0, 4.9), (2.7, 4.95), (2.6, 4.2), (0, 4.0)], V(.55, .25, .14), 24, rough=.75)
box((36, 22.5, -13.9), (43, 32.5, -13.1), OAK * .8, b=.25, cell=5.80, rough=.5, wood=1); M.pop()
M.append(rotY(-math.pi / 2, (91, 0, 4))); run([('R', 10.6), ('L', 10.6), ('R', 10.6), ('oven', 15.4), ('L', 10.6), ('drawers', 10.8), ('L', 10.6), ('R', 10.6)], 89.8, False); M.pop()
# ---- south wall with a stepped baseboard, west wall round the patio door, ceiling ----
box((-2, 0, 46.3), (98, 62, 47), WALL, b=.02, cell=7.25, rough=.85, skip='+z,-x,+x,-y')
def base(lo, hi, d): # d: 0 wall runs along x facing -z, 1 along z facing +x
    for h0, h1, t in ((0, 3.0, .62), (3.0, 3.55, .42), (3.55, 3.8, .22)): box((lo, h0, 46.35 - t), (hi, h1, 46.35), TRIM, b=.06, cell=6.00, rough=.38, skip='+z') if d == 0 else box((8.1, h0, lo), (8.1 + t, h1, hi), TRIM, b=.06, cell=6.00, rough=.38, skip='-x')
base(8, 98, 0); base(-50, -19.2, 1); base(21.8, 46, 1)
for z0, z1, y0 in ((-50, -19, 0), (21.6, 47, 0), (-19, 21.6, 47.2)): box((7.4, y0, z0), (8.2, 62, z1), WALL, b=.02, cell=7.25, rough=.85, skip='-x')
for z in (-19.0, 20.0): box((7.0, 0, z), (9.0, 48.2, z + 1.8), TRIM, b=.14, cell=7.25, rough=.38)
box((7.0, 46.4, -19.8), (9.0, 48.4, 22.6), TRIM, b=.14, cell=7.25, rough=.38); box((6.6, 0, -.1), (8.0, 46.6, 1.9), TRIM, b=.12, cell=7.25, rough=.38); box((6.4, 0, -17.4), (8.2, 1.1, 20.2), TRIM, b=.1, cell=7.25, rough=.38)
for z in (-17.4, 18.8): box((6.6, 1, z), (7.8, 46.6, z + 1.2), TRIM, b=.1, cell=7.25, rough=.38)
box((-4, 61.5, -50), (108, 62.3, 47), V(.66, .63, .57), b=.02, cell=9.00, rough=.9, skip='+y,-x,+x,-z,+z')
for x in (44, 76):   # wall sockets
    box((x - .95, 6.8, 46.12), (x + .95, 9.9, 46.32), TRIM, b=.08, cell=9.00, rough=.35, skip='+z')
    for y in (7.62, 9.06):
        box((x - .52, y - .47, 46.02), (x + .52, y + .47, 46.15), TRIM * .92, b=.05, cell=9.00, rough=.35, skip='+z')
        for s in (-.2, .2): box((x + s - .05, y - .06, 45.99), (x + s + .05, y + .28, 46.03), BLACK, b=.01, cell=9.00, skip='+z')
# ---- oak table and chair legs ----
for x, z, h in ((62, 33, 30), (84, 33, 30), (62, 43.5, 30), (84, 43.5, 30), (30, 34, 17), (38, 34, 17), (30, 42, 17), (38, 42, 17)): lathe((x, 0, z), [(.52, 0), (.60, .15), (.66, 1.2), (.92, h * .75), (1.0, h)], OAK * .82, 11, rough=.45, wood=1)
box((58, 30, 29.5), (88, 31.5, 46), OAK * .9, b=.2, cell=5.80, rough=.42, wood=1); box((28.4, 17, 32.4), (39.6, 18.2, 43.6), OAK * .88, b=.3, cell=5.80, rough=.42, wood=1)
# ---- bake ----
P = np.concatenate([q[0] for q in PC]); N = np.concatenate([q[2] for q in PC]); C = np.concatenate([q[3] for q in PC]); S4 = np.concatenate([q[4] for q in PC]); o = 0; F = []
for q in PC: F.append(q[1] + o); o += len(q[0])
F = np.concatenate(F); used = np.unique(F); mp = np.full(len(P), -1); mp[used] = np.arange(len(used)); P, N, C, S4, F = P[used], N[used], C[used], S4[used], mp[F]; print('kitchen verts', len(P), 'tris', len(F)); B = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def mesh(name, P, F, N=None, col=None):
    me = bpy.data.meshes.new(name); me.from_pydata(B(P).tolist(), [], F.tolist()); ob = bpy.data.objects.new(name, me); S.collection.objects.link(ob); m = bpy.data.materials.new(name); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = .8; bs.inputs['Specular IOR Level'].default_value = 0; me.materials.append(m)
    if N is not None: me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set_from_vertices(B(N).tolist())
    ca = me.color_attributes.new('alb', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([np.clip(col, 0, .8), np.ones((len(P), 1))], 1).ravel()); at = m.node_tree.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'alb'; m.node_tree.links.new(at.outputs['Color'], bs.inputs['Base Color']); return ob
calb = np.where(S4[:, 2:3] > .5, C * [.36, .22, .12], C); kb = mesh('kitchen', P, F, N, calb); G = 128; gx, gz = np.meshgrid(np.linspace(-5, 105, G), np.linspace(-51, 59, G)); FP = np.stack([gx.ravel(), np.full(G * G, 0.0), gz.ravel()], 1); FF = np.array([f for j in range(G - 1) for i in range(G - 1) for f in ((j * G + i, j * G + G + i, j * G + i + 1), (j * G + i + 1, j * G + G + i, j * G + G + i + 1))]); fb = mesh('floor', FP, FF, np.tile([0, 1, 0], (G * G, 1)), np.tile([.30, .19, .11], (G * G, 1)))
# stand-ins for Fluffles' things, only there to throw their shadows on the floor and walls (never exported)
def solid(ps, fs, col): ps = np.array(ps, float); fs = np.array([f for q in fs for f in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))]); mesh('stand-in', ps, fs, None, np.tile(col, (len(ps), 1)))
def sbox(a, b, col): (x0, y0, z0), (x1, y1, z1) = a, b; solid([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], col)
def mound(x, z, rx, rz, h, col, n=28): solid([(x + rx * r * math.cos(a / n * 2 * math.pi), h * (1 - r ** 1.6) + .02, z + rz * r * math.sin(a / n * 2 * math.pi)) for r in (.02, .35, .7, 1) for a in range(n)], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)], col)
TANC = V(.5, .42, .3); sbox((62.9, .1, 11), (72.1, .4, 24), TANC); sbox((62.9, 8.7, 11), (72.1, 9, 24), TANC); sbox((62.9, .1, 11), (63.2, 9, 24), TANC); sbox((71.8, .1, 11), (72.1, 9, 24), TANC); sbox((62.9, .1, 23.7), (72.1, 9, 24), TANC)
mound(48.5, 21, 7.2, 5.2, 6.4, V(.42, .40, .22)); mound(48.2, -17.2, 6.4, 5.4, 7.0, V(.6, .4, .25)); mound(36.5, 4.8, 2.6, 2.2, 1.6, V(.12, .2, .05)); mound(31.5, 18.6, .5, .5, 1.5, V(.6, .6, .6)); sbox((30.4, 5.0, 17.5), (32.6, 12, 19.7), V(.3, .4, .6))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.85, .93, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 2.2
l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.2; l.angle = math.radians(9); l.color = (1, .92, .8); so = bpy.data.objects.new('sun', l); d = Vector((-.80, -.30, .52)); so.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); S.collection.objects.link(so)
al = bpy.data.lights.new('room', 'AREA'); al.energy = 26000; al.size = 50; al.color = (1, .95, .88); ao = bpy.data.objects.new('room', al); ao.location = (48, 0, 59); S.collection.objects.link(ao)   # the room behind you keeps the far corners readable
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 160; S.cycles.max_bounces = 5; S.render.bake.target = 'VERTEX_COLORS'
def bake(ob):
    ca = ob.data.color_attributes.new('bk', 'FLOAT_COLOR', 'POINT'); ob.data.color_attributes.active_color = ca; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); a = np.empty(len(ob.data.vertices) * 4); ob.data.color_attributes['bk'].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3] @ V(.3, .6, .1)
Lk, Lf = bake(kb), bake(fb); print('light kitchen', np.percentile(Lk, [2, 25, 50, 75, 98]).round(2), 'floor', np.percentile(Lf, [2, 25, 50, 75, 98]).round(2))
tone = lambda x, r: 1 - np.exp(-1.25 * (x / r) ** .75); Q = np.concatenate([np.clip(C, 0, 1) ** (1 / 2.2), tone(Lk, np.percentile(Lk, 78))[:, None]], 1); fl = tone(Lf, np.percentile(Lf, 60)).reshape(G, G)
from numpy.lib.stride_tricks import sliding_window_view as sw; fl = sw(np.pad(fl, 1, mode='edge'), (3, 3)).mean((2, 3))
sc = 110.0; z4 = lambda a, t: np.concatenate([a, np.zeros((len(a), 1))], 1).astype(t); h = json.dumps(dict(n=len(P), ni=int(F.size), scale=sc, floor=G)).encode(); h += b' ' * (-len(h) % 4)
with open(A[0], 'wb') as f:
    f.write(struct.pack('<I', len(h)) + h)
    for a in (z4(np.round(P / sc * 32767), '<i2'), z4(np.round(N * 127), 'i1'), np.round(Q * 255).astype('u1'), np.round(S4 * 255).astype('u1'), F.astype('<u4'), np.round(np.clip(fl, 0, 1) * 255).astype('u1')): f.write(a.tobytes())
print('bytes', os.path.getsize(A[0]))
if len(A) > 1:
    cd = bpy.data.cameras.new('c'); cd.angle = math.radians(75); cd.clip_end = 500; co = bpy.data.objects.new('c', cd); S.collection.objects.link(co); S.camera = co; S.render.resolution_x, S.render.resolution_y = 1000, 640; S.cycles.samples = 24; S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = -.9
    for i, (p, t) in enumerate((((40, 1.8, 6), (44, 16, -35)), ((52, 1.8, -4), (91, 14, 6)), ((60, 2, -20), (8, 14, 4)))): co.location = B(V(*p)[None])[0]; co.rotation_euler = (Vector(B(V(*t)[None])[0]) - co.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = A[1].replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)

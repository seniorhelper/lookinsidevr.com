# Builds Fluffles in Blender, from nothing: sculpted signed-distance body and head, a separate lower jaw with a real mouth (teeth,
# tongue, dark inside), split upper lip, nose with nostrils, petal ears, feet with toes and nails, combed fur cards, his own coat
# marking, baked ambient occlusion and bone weights. Writes assets/guineapig/fluffles.bin (format: cavybin.py, loader: cavy.js).
#   bash js/worlds/guineapig/tools/blender.sh js/worlds/guineapig/tools/build_fluffles.py <out.bin>
# Model units: 1 = his length; x = HIS OWN left, y up, z = where he looks.
import bpy, sys, os, math, numpy as np, openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cavybin
OUT = sys.argv[sys.argv.index('--') + 1]
# ---------------------------------------------------------------- the one flag for the stripe
STRIPE_SIDE = +1     # +1: the stripe starts on HIS LEFT of the nose = the RIGHT when you face him (family photos). -1 mirrors it.
# ----------------------------------------------------------------
RG = np.random.default_rng(7); SCALE = 0.62; V = lambda *a: np.array(a, float)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(a): return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def ell(p, c, r, pitch=0):   # ellipsoid; pitch > 0 tips its front down
    q = p - V(*c); a = math.radians(pitch); y, z = q[..., 1] * math.cos(a) + q[..., 2] * math.sin(a), -q[..., 1] * math.sin(a) + q[..., 2] * math.cos(a); q = np.stack([q[..., 0], y, z], -1); r = V(*r)
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cap(p, a, b, ra, rb): a, b = V(*a), V(*b); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def mir(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return q
BR = [(o, n) for o, n in []]
# ---- shapes ----
EYE_R = 0.0255; EAX = unit(V(.955, .20, .22))
def head0(p):   # head and body without mouth and eyes
    m = mir(p)
    b = ell(p, (0, .238, -.248), (.207, .243, .250), -6); b = smin(b, ell(p, (0, .238, -.07), (.199, .242, .26)), .06); b = smin(b, ell(p, (0, .210, .090), (.162, .204, .185)), .06)
    h = ell(p, (0, .292, .190), (.126, .132, .150), 14); h = smin(h, ell(p, (0, .264, .290), (.107, .112, .128), 20), .045); h = smin(h, ell(p, (0, .230, .385), (.076, .088, .100), 10), .045)
    h = smin(h, ell(m, (.056, .198, .285), (.074, .092, .116)), .045)   # full cheeks
    h = smin(h, ell(p, (0, .150, .270), (.076, .070, .100)), .05)       # under the cheeks, where the jaw hangs
    d = smin(b, h, .075)
    d = smin(d, ell(m, (.0265, .184, .440), (.032, .033, .041), 6), .020)   # whisker pads: the two halves of the upper lip
    d = smin(d, ell(p, (0, .2110, .4805), (.0200, .0110, .0105), -12), .012)     # nose pad
    d = smax(d, -cap(p, (0, .203, .4965), (0, .158, .484), .0026, .0045), .007)   # philtrum: the split under the nose
    d = smax(d, -cap(m, (.0070, .2085, .4945), (.0185, .2130, .4840), .0034, .0024), .003)   # nostrils: two commas
    for a, s in [((.092, .150, .085), 1)]: d = smin(d, ell(m, a, (.052, .085, .062)), .05)   # shoulders
    d = smin(d, ell(m, (.122, .135, -.215), (.075, .105, .115)), .05)   # thighs
    return d
def oral(p): return ell(p, (0, .160, .392), (.0128, .0225, .054), -4)   # the hollow of the mouth
def jaw0(p):
    d = ell(p, (0, .139, .383), (.0185, .0245, .052), -16); d = smin(d, ell(p, (0, .146, .310), (.046, .046, .060), -8), .022); d = smin(d, ell(p, (0, .1475, .4270), (.0115, .0110, .0120)), .010); return d   # last: the rounded lower lip
def skinS(p):
    d = head0(p); m = mir(p); d = smax(d, -(jaw0(p) - .0015) - 40 * np.clip(.335 - p[..., 2], 0, 1) ** 1.0 * .6, .006); d = smax(d, -oral(p), .006)
    e = np.linalg.norm(m - EYE_C, axis=-1); d = smin(d, np.sqrt((e - EYE_R * 1.03) ** 2 + ((m - EYE_C) @ EAX - EYE_R * .56) ** 2) - .0026, .006); return smax(d, -(e - EYE_R * .985), .002)
def jawS(p):
    lid = p[..., 1] - (.1545 + .02 * (p[..., 2] - .40)) ; d = smax(jaw0(p), lid, .006); return smax(d, -(ell(p, (0, .158, .385), (.0108, .0175, .050), -4)), .003)
def grad(f, p, e=6e-4): return unit(np.stack([f(p + V(*o) * e) - f(p - V(*o) * e) for o in np.eye(3)], -1))
def project(f, p, n=6, lim=.004):
    for _ in range(n): g = grad(f, p); p = p - g * np.clip(f(p), -lim, lim)[:, None]
    return p
def surf(f, o, d, a, b):   # where a ray from inside leaves the shape
    t = np.linspace(a, b, 400); v = f(V(*o) + t[:, None] * V(*d)); return V(*o) + t[np.argmax(v > 0)] * V(*d)
EYE_C = V(0, 0, 0); EYE_C = surf(head0, (0, .285, .262), EAX, .02, .2) - EAX * EYE_R * .46; print('eye', EYE_C.round(4))
def polygonise(f, lo, hi, vx):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / vx).astype(int) + 1; A = np.empty(n, 'f4'); y, z = np.meshgrid(lo[1] + vx * np.arange(n[1]), lo[2] + vx * np.arange(n[2]), indexing='ij')
    for i in range(n[0]): A[i] = f(np.stack([np.full_like(y, lo[0] + vx * i), y, z], -1))
    g = vdb.FloatGrid(1.0); g.copyFromArray(np.clip(A, -4 * vx, 4 * vx)); p, t, q = g.convertToPolygons(0.0, 0.0); F = np.concatenate([t, q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(int); p = lo + p * vx; e = p[F]
    if np.einsum('ij,ij->i', e[:, 0], np.cross(e[:, 1], e[:, 2])).sum() < 0: F = F[:, ::-1]
    return p.astype(float), F
def decimate(p, F, target, dens=None):   # dens: 0..1, how much detail to keep there
    me = bpy.data.meshes.new('d'); me.from_pydata(p.tolist(), [], F.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / len(F)); m.use_collapse_triangulate = True
    if dens is not None:
        vg = ob.vertex_groups.new(name='g'); q = np.round(dens * 20).astype(int)
        for k in range(21): i = np.flatnonzero(q == k); vg.add(i.tolist(), k / 20, 'REPLACE') if len(i) else None
        m.vertex_group = 'g'; m.invert_vertex_group = True; m.vertex_group_factor = 1.0
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); M = ev.to_mesh(); P = np.empty(len(M.vertices) * 3); M.vertices.foreach_get('co', P); M.calc_loop_triangles(); T = np.empty(len(M.loop_triangles) * 3, int); M.loop_triangles.foreach_get('vertices', T); bpy.data.objects.remove(ob); return P.reshape(-1, 3), T.reshape(-1, 3)
bpy.ops.wm.read_factory_settings(use_empty=True)
# ---- pieces: every piece adds its vertices to one list ----
PC = []   # dicts: P N T vkind white rnd bare lin(colour) ao uv SI SW F name
def piece(name, P, F, N, kind, col, white=0, bare=0, uv=None, T=None, rnd=.5, ao=1, W=None, flip=None):
    n = len(P); f = lambda a, k=None: np.broadcast_to(np.asarray(a, float), (n,) if k is None else (n, k)).copy()
    PC.append(dict(name=name, P=np.asarray(P, float), F=np.asarray(F, int), N=np.asarray(N, float), T=f([0, 0, -1] if T is None else T, 3), kind=f(kind), col=f(col, 3), white=f(white), bare=f(bare), uv=f([.5, .5] if uv is None else uv, 2), rnd=f(rnd), ao=f(ao), W=W)); return PC[-1]
PINK, NOSEC, WETD, TOOTH, TONG, NAIL = V(.50, .32, .27), V(.070, .044, .043), V(.034, .0095, .0095), V(.50, .41, .27), V(.17, .062, .058), V(.36, .29, .24)
# ---- bones ----
HINGE = V(0, .205, .262); EB = surf(head0, (0, .285, .145), unit(V(.72, .69, -.02)), .02, .2); BONES = [('root', -1, V(0, 0, 0)), ('hips', 0, V(0, .2, -.25)), ('chest', 1, V(0, .2, .02)), ('head', 2, V(0, .25, .15)), ('jaw', 3, HINGE), ('nose', 3, V(0, .2, .455)), ('earL', 3, EB), ('earR', 3, EB * [-1, 1, 1]), ('lidL', 3, EYE_C), ('lidR', 3, EYE_C * [-1, 1, 1]),
  ('flL', 2, V(.092, .14, .10)), ('flR', 2, V(-.092, .14, .10)), ('ffL', 10, V(.086, .032, .148)), ('ffR', 11, V(-.086, .032, .148)), ('hlL', 1, V(.128, .13, -.215)), ('hlR', 1, V(-.128, .13, -.215)), ('hfL', 14, V(.128, .028, -.225)), ('hfR', 15, V(-.128, .028, -.225)), ('lipL', 3, V(.022, .195, .42)), ('lipR', 3, V(-.022, .195, .42))]
BI = {b[0]: i for i, b in enumerate(BONES)}
def weights(p):   # smooth bone weights for the skin and the fur that grows on it
    W = np.zeros((len(p), len(BONES))); x, y, z = p.T; hd = ss(-.03, .235, z + .25 * (y - .25)); ch = ss(-.17, .03, z); W[:, BI['head']] = hd; W[:, BI['chest']] = (1 - hd) * ch; W[:, BI['hips']] = (1 - hd) * (1 - ch)
    mv = lambda b, w: (W.__imul__(1 - w[:, None]), W[:, BI[b]].__iadd__(w))
    mv('jaw', .75 * ss(.290, .345, z) * ss(.170, .135, y) * ss(.07 - .042 * ss(.32, .36, z), .045 - .031 * ss(.32, .36, z), np.abs(x)) + .30 * ss(.20, .29, z) * ss(.18, .12, y) * ss(.355, .33, z)); nz = ss(.030, .010, np.linalg.norm((p - V(0, .206, .486)) * [1, 1, .8], axis=1)); mv('nose', nz)
    for s, S in ((1, 'L'), (-1, 'R')):
        X = x * s; mv('lip' + S, .8 * ss(.050, .018, np.linalg.norm((np.stack([X, y, z], 1) - V(.030, .180, .450)), axis=1)) * ss(-.004, .010, X)); fl = ss(.145, .075, y) * ss(.02, .05, X) * ss(.02, .05, z) * ss(.24, .20, z); mv('fl' + S, fl); mv('ff' + S, fl * ss(.050, .030, y)); hl = ss(.150, .070, y) * ss(.03, .07, X) * ss(-.36, -.30, z) * ss(-.07, -.12, z); mv('hl' + S, hl); mv('hf' + S, hl * ss(.050, .028, y))
    return W
def solo(n, bone): W = np.zeros((n, len(BONES))); W[:, BI[bone]] = 1; return W
# ---- his coat: how white the hair is at a place. All of it from the family's photos ----
def stripeC(z):   # the stripe's middle line, metres of model to his left, and its half width: starts just above the nose, slightly to one side, and drifts gently across to the other
    c = np.interp(z, [-.02, .02, .08, .135, .175, .22, .27, .33, .39, .44, .475], [-.080, -.069, -.050, -.027, -.0140, -.0060, .0010, .0070, .0118, .0148, .0160]); w = np.interp(z, [-.02, .030, .055, .09, .135, .165, .182, .205, .245, .30, .36, .42, .455, .474, .490], [0, .0050, .0100, .0125, .0095, .0030, .0014, .0042, .0100, .0122, .0112, .0092, .0082, .0074, 0]); return c, w
def white(p, jaw=False):
    x, y, z = p.T; zz = z + .30 * (y - .33) * ss(.40, .30, z); c, w = stripeC(zz); n = .0030 * np.sin(z * 190 + x * 60) + .0022 * np.sin(z * 430 + 1.3); xs = x * STRIPE_SIDE; fr = ss(.09, .0, zz); fork = .010 * fr * np.sin(xs * 520 + 1) ; d = np.abs(xs - c - .3 * n) - w - n * (.75 + 1.0 * fr) - fork
    st = ss(.0040 + .004 * fr, -.0040 - .004 * fr, d) * ss(.217, .226, y + .35 * np.clip(z - .45, 0, 1) * 0) ; st = np.where(w <= .0005, 0, st)
    a = np.arctan2(-x, y - .22); e = .006 * np.sin(y * 70 + 1) + .003 * np.sin(y * 190 + z * 40); zf, zb = -.050 + .36 * (.42 - y) + e, -.235 + .24 * (.42 - y) - e; top = -.050 + .010 * np.sin(z * 120) + .006 * np.sin(z * 260)   # the big patch on his right side
    pt = ss(.010, -.010, z - zf) * ss(-.010, .010, z - zb) * ss(.008, -.012, x - top); chin = .52 * ss(.034, .004, np.abs(x)) * ss(.150, .128, y) * ss(.27, .34, z) * ss(.432, .398, z) * (1 if jaw else ss(.395, .360, z) * ss(.150, .136, y)); chest = .50 * ss(.095, .055, np.abs(x)) * ss(.155, .095, y) * ss(.02, .10, z) * ss(.33, .25, z); lip = 0 * ss(.166, .156, y) * ss(.40, .43, z); belly = .28 * ss(.085, .05, y) * ss(.2, .1, z) * ss(-.30, -.2, z)
    paw = ss(.075, .045, y) * ss(.02, .06, np.abs(x)) * (ss(.03, .08, z) + .6 * ss(-.08, -.12, z)); return np.clip(np.maximum.reduce([st, pt, chin, chest, lip, belly, paw]), 0, 1)
# ---- body skin ----
p, F = polygonise(skinS, (-.24, -.01, -.52), (.24, .50, .53), .0044); print('raw skin', len(p), len(F)); r = np.linalg.norm((p - V(0, .195, .46)), axis=1); eyeD = np.linalg.norm(mir(p) - EYE_C, axis=1)
dens = np.clip(.10 + .50 * ss(.17, .04, r) + .35 * ss(.05, .02, np.linalg.norm(p - V(0, .205, .488), axis=1)) + .55 * ss(.055, .03, eyeD), 0, 1); p, F = decimate(p, F, 9200, dens); p = project(skinS, p); N = grad(skinS, p); x, y, z = p.T
noseb = ss(.0245, .0165, np.linalg.norm((p - V(0, .2100, .484)) * [.95, 1.45, .8], axis=1)); inside = ss(.0030, -.0005, oral(p)) * ss(.182, .176, y) + ss(.0035, .0008, jaw0(p)) * ss(.330, .345, z) * ss(-.35, -.75, N[:, 1]) * ss(.028, .022, np.abs(x)); inside = np.clip(np.maximum(inside, ss(.0055, .0030, jaw0(p)) * ss(.322, .336, z)), 0, 1) * ss(.126, .139, y); lipr = ss(.0040, .0015, oral(p)) * (1 - inside); er = ss(EYE_R * 1.30, EYE_R * 1.10, np.linalg.norm(mir(p) - EYE_C, axis=1)); nos = ss(.0068, .0036, np.minimum(cap(mir(p), (.0070, .2085, .4945), (.0185, .2130, .4840), 0, 0), 9)); 
bare = np.clip(np.maximum.reduce([noseb, inside, lipr * .30, er * .85]), 0, 1); col = np.where(inside[:, None] > .4, WETD, np.where(noseb[:, None] > .02, NOSEC * (1 - .85 * nos[:, None]), np.where(er[:, None] > .02, V(.030, .022, .020), V(.028, .018, .017))))
SK = piece('skin', p, F, N, 0, col, white=white(p), bare=bare, ao=1 - .55 * inside, W=weights(p), T=[0, 0, -1])
# ---- lower jaw ----
p, F = polygonise(jawS, (-.07, .09, .23), (.07, .19, .46), .0022); p, F = decimate(p, F, 1700); p = project(jawS, p, 5, .002); N = grad(jawS, p); x, y, z = p.T; keep = z > .262; F = F[keep[F].all(1)]
ins = ss(-.0005, .0025, y - .1505) * ss(.0, .5, N[:, 1]) + ss(.0035, .0010, ell(p, (0, .158, .385), (.0108, .0175, .050), -4)); ins = np.clip(ins, 0, 1); lp = ss(.142, .150, y) * ss(.408, .425, z) * (1 - ins); W = solo(len(p), 'jaw'); b = ss(.335, .285, z); W[:, BI['jaw']] = 1 - .85 * b; W[:, BI['head']] = .85 * b
JW = piece('jaw', p, F, N, 0, np.where(ins[:, None] > .4, WETD, V(.12, .062, .055)), white=white(p, True), bare=np.maximum(ins, lp * .30), ao=1 - .45 * ins, W=W)
# ---- teeth: two long upper and two lower front teeth, curved, chisel ended ----
def tooth(root, tip, bend, w, d, bone):
    n, k = 7, 8; root, tip = V(*root), V(*tip); P = []; ax = tip - root
    for i in range(n):
        t = i / (n - 1); c = root + ax * t + V(0, 0, bend) * 4 * t * (1 - t); ww, dd = w * (1 - .10 * t) * (1 - .42 * ss(.78, 1, t)), d * (1 - .82 * ss(.55, 1, t)); back = -d * .45 * ss(.55, 1, t) * 0
        for j in range(k): a = j / k * 2 * math.pi; cs, sn = math.cos(a), math.sin(a); P.append(c + V(np.sign(cs) * abs(cs) ** .8 * ww, 0, np.sign(sn) * abs(sn) ** .85 * dd + (d - dd) * .9 + back))
    P.append(tip + V(0, 0, d * .8)); F = [];
    for i in range(n - 1):
        for j in range(k): a, b = i * k + j, i * k + (j + 1) % k; F += [(a, b, a + k), (b, b + k, a + k)]
    F += [((n - 1) * k + j, (n - 1) * k + (j + 1) % k, n * k) for j in range(k)]; P = np.array(P); F = np.array(F); e = P[F]; fn = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); cen = P.mean(0)
    if (fn * (e.mean(1) - cen)).sum() < 0: F = F[:, ::-1]; fn = -fn
    N = np.zeros_like(P); [np.add.at(N, F[:, i], fn) for i in range(3)]; g = np.clip(np.repeat(np.linspace(0, 1, n), k), 0, 1); g = np.append(g, 1); gap = ss(.0004, .0019, np.abs(P[:, 0])); piece('tooth', P, F, unit(N), 52, TOOTH * (.55 + .50 * g[:, None]) * (.38 + .62 * gap[:, None]), ao=.55 + .45 * g, W=solo(len(P), bone))
for s in (-1, 1): tooth((s * .0032, .190, .4270), (s * .0030, .1310, .4180), .0050, .0032, .0032, 'head'); tooth((s * .0027, .130, .4000), (s * .0025, .1725, .4100), .0050, .0026, .0028, 'jaw')
# tongue
def ellmesh(c, r, nu, nv, pitch):
    P = [];
    for i in range(nv + 1):
        for j in range(nu): a, b = j / nu * 2 * math.pi, i / nv * math.pi; P.append((math.cos(a) * math.sin(b) * r[0], math.sin(a) * math.sin(b) * r[1], math.cos(b) * r[2]))
    P = np.array(P); N = unit(P / (V(*r) ** 2)); a = math.radians(-pitch); R = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]).T; F = [f for i in range(nv) for j in range(nu) for f in ((i * nu + j, (i + 1) * nu + j, i * nu + (j + 1) % nu), (i * nu + (j + 1) % nu, (i + 1) * nu + j, (i + 1) * nu + (j + 1) % nu))]; return P @ R + V(*c), np.array(F), N @ R
P, F, N = ellmesh((0, .1465, .384), (.0078, .0050, .030), 12, 8, -6); P[:, 1] -= .0022 * np.exp(-(P[:, 0] / .003) ** 2) * (N[:, 1] > 0); piece('tongue', P, F, N, 52, TONG, ao=.8, W=solo(len(P), 'jaw'))
# ---- eyes and lids ----
def frame(e): u = unit(np.cross(V(0, 1, 0), e)); return u, np.cross(e, u)
for s, S in ((1, 'L'), (-1, 'R')):
    e = EAX * [s, 1, 1]; c = EYE_C * [s, 1, 1]; u, v = frame(e); nr, na = 12, 28; P, UV, F = [], [], []
    for i in range(nr + 1):
        a = i / nr * 1.75
        for j in range(na): b = j / na * 2 * math.pi; P.append(e * math.cos(a) * (1.06 if a < .9 else 1.06 - .06 * min(1, (a - .9) / .5)) + (u * math.cos(b) + v * math.sin(b)) * math.sin(a)); UV.append((a / math.pi, j / na))
    for i in range(nr):
        for j in range(na): q, r2 = i * na + j, i * na + (j + 1) % na; F += [(q, q + na, r2), (r2, q + na, r2 + na)]
    P = np.array(P); piece('eye', c + P * EYE_R, F, unit(P), 80, V(.02, .012, .008), uv=np.array(UV), T=e, W=solo(len(P), 'head'))
    ax = unit(np.cross(V(0, 1, 0), e)); up = np.cross(e, ax); P, F = [], []; nv, nu = 8, 16   # upper lid: a shell that rests up under the brow and swings down over the eye
    for i in range(nv + 1):
        for j in range(nu + 1): a = math.radians(50 + 88 * i / nv); b = math.radians(-78 + 156 * j / nu); P.append((e * math.cos(a) + up * math.sin(a)) * math.cos(b) + ax * math.sin(b))
    for i in range(nv):
        for j in range(nu): q = i * (nu + 1) + j; F += [(q, q + 1, q + nu + 1), (q + 1, q + nu + 2, q + nu + 1)]
    P = np.array(P); F = np.array(F); E = P[F]; F = F if np.einsum('ij,ij->i', E[:, 0], np.cross(E[:, 1], E[:, 2])).sum() > 0 else F[:, ::-1]; piece('lid', c + P * EYE_R * 1.095, F, unit(P), 42, V(.035, .026, .024), W=solo(len(P), 'lid' + S))
# ---- ears: thin petals that stand out and fold over, bare enough for light and veins to show ----
def ear(s):   # t runs along the base from front to back, v from the base to the rim
    nu, nv = 14, 12; P, C, A = [], [], []; b0 = EB - unit(V(.72, .69, 0)) * .006; along = unit(V(-.16, -.20, 1.0)); outw = unit(V(.86, .52, -.10)); upw = unit(np.cross(along, outw)); upw = upw * np.sign(upw[1])
    for j in range(nv + 1):
        v = j / nv
        for i in range(nu + 1):
            t = i / nu * 2 - 1; w = .040 + .060 * math.sin(math.pi * min(1, .12 + .62 * v)) - .018 * v; L = .128 * (1 - .30 * t * t * v - .05 * math.cos(t * 7) * v * v); q = v * L; fold = 1.75 * ss(.18, 1.0, v); k = max(1e-3, fold)   # stands out, then folds over and hangs
            o2 = q * math.sin(k) / k; dn = q * (1 - math.cos(k)) / k; cup = .020 * (1 - t * t) * math.sin(math.pi * min(1, v * 1.1)); base = -.022 * t * t * (1 - v)
            P.append(b0 + along * (t * w * (1 - .22 * v * v) - .022 * v) + outw * (o2 + base * .4) + upw * (cup + base) + V(.10, -1, 0) * dn * .92 + V(0, .004 * math.sin(v * 7 + t * 4) * v, 0)); vein = max(0, math.sin(t * 9 + v * 4 * np.sign(t))) ** 8 * .5 * ss(.05, .3, v) * ss(1, .6, v) + .5 * math.exp(-(t / .07) ** 2) * ss(1, .3, v); C.append(V(.030, .025, .026) * (1 - .38 * vein) * (1 - .25 * v)); A.append(.45 + .55 * ss(0, .35, v))
    P = np.array(P); F = [f for j in range(nv) for i in range(nu) for f in ((j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i), (j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i))]; F = np.array(F); P = P * [s, 1, 1]; F = F if s > 0 else F[:, ::-1]; e = P[F]; fn = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])
    if fn.mean(0)[1] < 0: F = F[:, ::-1]; fn = -fn
    N = np.zeros_like(P); [np.add.at(N, F[:, i], fn) for i in range(3)]; return P, F, unit(N), np.array(C), np.array(A)
EARS = {}
for s, S in ((1, 'L'), (-1, 'R')):
    P, F, N, C, A = ear(s); W = solo(len(P), 'ear' + S); r = np.repeat(1 - np.linspace(0, 1, 13), 15); hw = ss(.88, 1, r); W[:, BI['ear' + S]] = 1 - hw; W[:, BI['head']] = hw; piece('ear', P, F, N, 44, C, ao=A, W=W); EARS[s] = (P, F, N)
# ---- feet: four toes in front, three behind, with little nails ----
def foot(s, front):
    if front: a, h, toes, r0, L, sp, y0 = V(.088, .085, .108), V(.086, .022, .152), 4, .0072, .034, 15, .0105
    else: a, h, toes, r0, L, sp, y0 = V(.126, .080, -.215), V(.130, .021, -.150), 3, .0086, .034, 13, .0115
    tp = [];
    for i in range(toes): t = i - (toes - 1) / 2; an = math.radians(t * sp + 4); st = h + V(t * (.0088 if front else .0105), -.004, .006); ln = L * (1 - .09 * abs(t) - (.18 if front and i == toes - 1 else 0)); mid = st + V(math.sin(an), .10, math.cos(an)) * ln * .5; en = st + V(math.sin(an), 0, math.cos(an)) * ln; en[1] = y0 - .002; tp.append((st, mid, en))
    def f(p):
        d = smin(cap(p, a, h, .030 if front else .034, .0135 if front else .015), ell(p, h + V(0, -.004, .002), (.0195, .0115, .021)) if front else ell(p, V(.129, .0165, -.180), (.0185, .0125, .052)), .016)
        for st, mid, en in tp: d = smin(d, smin(cap(p, st, mid, r0, r0 * .95), cap(p, mid, en, r0 * .95, r0 * .86), .004), .0045)
        return d
    lo = np.minimum(a, h) - V(.05, .05, .10); hi = np.maximum(a, h) + V(.05, .05, .07); p, F = polygonise(f, lo, hi, .0022); p, F = decimate(p, F, 760 if front else 720); p = project(f, p, 4, .001); N = grad(f, p); p[:, 1] = np.maximum(p[:, 1], .0008); fl = F if s > 0 else F[:, ::-1]; m = V(s, 1, 1); u = ss(.052, .030, p[:, 1]); nail = [(en, unit(en - mid)) for _, mid, en in tp]
    k = 'f' if front else 'h'; W = weights(p * m); S = 'L' if s > 0 else 'R'; W = solo(len(p), k + 'f' + S); up = ss(.028, .060, p[:, 1]); W[:, BI[k + 'f' + S]] = 1 - up; W[:, BI[k + 'l' + S]] = up; piece('foot', p * m, fl, N * m, 0, PINK * (.86 + .14 * np.sin(p[:, 2:3] * 260)), white=white(p * m), bare=u, W=W)
    for en, d in nail:
        n, kk = 5, 6; P = [];
        for i in range(n):
            t = i / n; c = en + d * (r0 * .45 + t * .0125) + V(0, .0028 * math.sin(t * 2.2) - .0062 * t * t, 0); r = r0 * .50 * (1 - t) ** .8
            for j in range(kk): b = j / kk * 2 * math.pi; q = unit(np.cross(V(0, 1, 0), d)); P.append(c + (q * math.cos(b) * .8 + V(0, 1, 0) * math.sin(b)) * r)
        P.append(en + d * (r0 * .45 + .0125) + V(0, -.0040, 0)); P = np.array(P); P[:, 1] = np.maximum(P[:, 1], .0006); F2 = [f3 for i in range(n - 1) for j in range(kk) for f3 in ((i * kk + j, (i + 1) * kk + j, i * kk + (j + 1) % kk), (i * kk + (j + 1) % kk, (i + 1) * kk + j, (i + 1) * kk + (j + 1) % kk))] + [((n - 1) * kk + j, n * kk, (n - 1) * kk + (j + 1) % kk) for j in range(kk)]; F2 = np.array(F2); e = P[F2]; fn = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])
        if (fn * (e.mean(1) - P.mean(0))).sum() < 0: F2 = F2[:, ::-1]; fn = -fn
        N2 = np.zeros_like(P); [np.add.at(N2, F2[:, i], fn) for i in range(3)]; piece('nail', P * m, F2 if s > 0 else F2[:, ::-1], unit(N2) * m, 48, NAIL, W=solo(len(P), k + 'f' + S))
for s in (1, -1): foot(s, True); foot(s, False)
# ---- ambient occlusion, baked by Cycles onto the finished parts standing on the floor ----
def bake():
    P = np.concatenate([q['P'] for q in PC]); o = 0; F = []
    for q in PC: F.append(q['F'] + o); o += len(q['P'])
    F = np.concatenate(F); N = np.concatenate([q['N'] for q in PC]); me = bpy.data.meshes.new('ao'); me.from_pydata(P.tolist(), [], F.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set_from_vertices(N.tolist()); ob = bpy.data.objects.new('ao', me); S = bpy.context.scene; S.collection.objects.link(ob); m = bpy.data.materials.new('m'); m.use_nodes = True; me.materials.append(m)
    ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca; bpy.ops.mesh.primitive_plane_add(size=4, rotation=(-math.pi / 2, 0, 0)); fl = bpy.context.object; S.world = bpy.data.worlds.new('w'); S.world.light_settings.distance = .22
    S.render.engine = 'CYCLES'; S.cycles.samples = 48; S.cycles.device = 'CPU'; S.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='AO'); c = np.empty(len(P) * 4); me.color_attributes['ao'].data.foreach_get('color', c); return c.reshape(-1, 4)[:, 0]
AO = bake(); print('ao', AO.min().round(3), AO.mean().round(3)); o = 0
for q in PC: n = len(q['P']); a = np.clip(.10 + .98 * AO[o:o + n] ** .9, 0, 1); q['ao'] = q['ao'] * (np.maximum(a, .75) if q['name'] in ('eye', 'lid') else np.maximum(a, .55) if q['name'] == 'tooth' else a); o += n
# ---- fur: hairs grouped in fine cards, combed the way a short guinea pig coat lies ----
def flow(p, n):   # from the nose back over the head, down the sides, slightly up the cheeks behind the mouth
    x, y, z = p.T; f = np.stack([.25 * np.sign(x) * ss(.0, .05, np.abs(x)), -.55 * ss(.36, .12, y) * ss(.36, .15, z) - .10, -np.ones(len(p))], 1); hd = ss(.36, .44, z); f += hd[:, None] * np.stack([.7 * np.sign(x) * ss(0, .02, np.abs(x)), .55 * ss(.19, .23, y) - (.35 + .9 * ss(.045, .02, np.abs(x))) * ss(.19, .16, y), np.zeros(len(p))], 1)
    m = mir(p) - EYE_C; e = np.linalg.norm(m, axis=1); f += (np.sign(np.stack([x, np.ones(len(p)), np.ones(len(p))], 1)) * m / np.maximum(e, 1e-6)[:, None]) * (1.1 * ss(.060, .028, e))[:, None]; leg = ss(.09, .05, y); f = f * (1 - leg[:, None]) + leg[:, None] * V(0, -1, -.25)
    f = f - (f * n).sum(1, keepdims=True) * n; return unit(f)
def scatter(q, spacing, ok):   # evenly spread random points: throw many, keep those that are far enough from the ones already kept
    P, F, N = q['P'], q['F'], q['N']; e = P[F]; ar = np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1) / 2; M = int(ar.sum() / (spacing.min() ** 2) * 5); t = RG.choice(len(F), M, p=ar / ar.sum()); a, b = RG.random(M), RG.random(M); fl = a + b > 1; a[fl], b[fl] = 1 - a[fl], 1 - b[fl]; B = np.stack([1 - a - b, a, b], 1)
    g = lambda v: (v[F[t]] * (B if v.ndim == 1 else B[..., None])).sum(1); pts = g(P); sp = g(spacing); keep = g(ok) > .5; cells = {}; out = []; c0 = spacing.max()
    for i in np.flatnonzero(keep):
        p, s = pts[i], sp[i]; k = tuple((p / c0).astype(int)); bad = False
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for w in cells.get((k[0] + dx, k[1] + dy, k[2] + dz), ()):
                        if (w[0] - p[0]) ** 2 + (w[1] - p[1]) ** 2 + (w[2] - p[2]) ** 2 < s * s: bad = True; break
                    if bad: break
                if bad: break
            if bad: break
        if not bad: cells.setdefault(k, []).append(p); out.append(i)
    out = np.array(out); return pts[out], unit(g(N)[out]), g(q['ao'])[out], g(q['W'])[out]
def fur(q, nseg_face=1):
    P, N = q['P'], q['N']; r = np.linalg.norm(P - V(0, .19, .46), axis=1); face = ss(.30, .06, r); foot = q['name'] == 'foot'; sp = .0107 - .0065 * face if not foot else np.full(len(P), .0085); ok = (q['bare'] < .35).astype(float) * (q['name'] != 'ear')
    if q['name'] == 'skin': ok *= (np.linalg.norm(mir(P) - EYE_C, axis=1) > EYE_R * 1.22)
    if q['name'] == 'jaw': ok *= ((head0(P) > -.006) & (P[:, 2] > .29))
    if foot: ok *= (P[:, 1] > .030)
    p, n, ao, W = scatter(q, sp, ok); f = flow(p, n); face = ss(.30, .05, np.linalg.norm(p - V(0, .19, .46), axis=1)); m = len(p); L = (.0460 - .0345 * face) * (.82 + .36 * RG.random(m)); L *= (1 - .35 * ss(.10, .03, p[:, 1])) * (1 - .62 * ss(.052, .030, np.linalg.norm(mir(p) - EYE_C, axis=1))); wd = (.0205 - .0115 * face) * (.85 + .3 * RG.random(m)); lift = .20 + .10 * RG.random(m) + .06 * face
    if foot: L, wd = np.full(m, .016), np.full(m, .0125)
    if q['name'] == 'jaw': L *= .85
    ang = (RG.random(m) - .5) * .34 * (1 - .4 * face); f0 = f; b = np.cross(n, f); f = unit(f * np.cos(ang)[:, None] + b * np.sin(ang)[:, None]); b = np.cross(n, f); fs = np.maximum(face, .65)[:, None]; sheen = unit(f0 * fs + f * (1 - fs)); segs = 2 if len(p) and not foot else 1; wh = white(p, q['name'] == 'jaw'); rd = RG.random(m); st = RG.integers(0, 4, m)
    for two in (True, False):
        s = np.flatnonzero((L > .026) == two) if not foot else (np.arange(m) if not two else np.array([], int)); k = 3 if two else 2
        if not len(s): continue
        rows = []; nr = [];
        for i in range(k): t = i / (k - 1); h = L[s] * (lift[s] * t - .10 * t * t) - .0003 * (1 - t) + .0010 * t + .0006; c = p[s] + f[s] * (L[s] * t)[:, None] + n[s] * h[:, None]; ww = wd[s] * (1 - .30 * t) * .5; rows += [c - b[s] * ww[:, None], c + b[s] * ww[:, None]]; nn = unit(n[s] + f[s] * (.10 + .12 * t)); nr += [unit(nn - b[s] * .22), unit(nn + b[s] * .22)]
        A = np.stack(rows, 1).reshape(-1, 3); B = np.stack(nr, 1).reshape(-1, 3); nq = 2 * k; o = np.arange(len(s))[:, None] * nq; F = np.concatenate([o + np.array(t) for i in range(k - 1) for t in ([2 * i, 2 * i + 1, 2 * i + 2], [2 * i + 1, 2 * i + 3, 2 * i + 2])]); R = lambda v: np.repeat(v[s], nq, 0)
        u = np.stack([(st[s] + (.02 if j % 2 == 0 else .98)) * .25 for j in range(nq)], 1).ravel(); v = np.tile(np.repeat(np.linspace(0 if two else .22, 1, k), 2), len(s)); tipao = np.tile(np.repeat(np.linspace(.80, 1, k), 2), len(s)); e = A[F]; fn = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])
        if (fn * B[F[:, 0]]).sum() < 0: F = F[:, ::-1]
        piece('fur', A, F, B, 20, V(.012, .012, .012), white=R(wh), bare=R(face) * (not foot), rnd=R(rd), uv=np.stack([u, v], 1), T=R(sheen), ao=np.clip(R(ao) * 1.05, 0, 1) * tipao, W=R(W))
    print('fur on', q['name'], m)
for q in list(PC):
    if q['name'] in ('skin', 'jaw', 'foot'): fur(q); q['T'] = flow(q['P'], q['N'])   # skin catches the light along the same hair direction as the fur on it
# ---- whiskers ----
for s, S in ((1, 'L'), (-1, 'R')):
    for i in range(12):
        r, c = divmod(i, 4); r *= 1.3; c *= 4 / 3; a = V(.036 + .010 * c * .5 + .004 * r, .166 + .0085 * r, .468 - .012 * c); a = project(skinS, a[None])[0]; L = (.034 + .072 * (c / 4) ** .8) * (.60 + .65 * RG.random()); bow = .14 + .26 * RG.random(); d = unit(V(1.0, -.10 + .16 * (r - 1.3) + .10 * (RG.random() - .5), .42 - .30 * c / 4 + .12 * (RG.random() - .5))); k = 10; t = np.linspace(0, 1, k); C = a + d * (t * L)[:, None] + V(0, -1, -.75) * (L * bow * t ** 2)[:, None]; T = unit(np.gradient(C, axis=0)); C = C * [s, 1, 1]; T = T * [s, 1, 1]; pale = RG.random() < .6
        piece('whisker', np.repeat(C, 2, 0), [f for j in range(k - 1) for f in ((2 * j, 2 * j + 1, 2 * j + 2), (2 * j + 1, 2 * j + 3, 2 * j + 2))], np.repeat(unit(np.cross(T, V(0, 1, 0))), 2, 0), 120, V(.62, .58, .52) if pale else V(.05, .045, .04), uv=np.stack([np.tile([0, 1], k), np.repeat(t, 2)], 1), T=np.repeat(T, 2, 0), rnd=RG.random(), W=solo(2 * k, 'lip' + S))
for s, S in ((1, 'L'), (-1, 'R')):   # a few over the eyes
    for i in range(3): a = project(skinS, (EYE_C + V(0, .034, -.010 + .012 * i))[None])[0]; d = unit(V(.7, .75, -.2 + .2 * i)); t = np.linspace(0, 1, 5); L = .06; C = (a + d * (t * L)[:, None] + V(0, -.2, -.5) * (L * .3 * t ** 2)[:, None]) * [s, 1, 1]; T = unit(np.gradient(C, axis=0)); piece('whisker', np.repeat(C, 2, 0), [f for j in range(4) for f in ((2 * j, 2 * j + 1, 2 * j + 2), (2 * j + 1, 2 * j + 3, 2 * j + 2))], np.repeat(unit(np.cross(T, V(0, 1, 0))), 2, 0), 120, V(.05, .045, .04), uv=np.stack([np.tile([0, 1], 5), np.repeat(t, 2)], 1), T=np.repeat(T, 2, 0), W=solo(10, 'head'))
# ---- a guinea pig's short, blunt, rounded muzzle: everything in front of the eyes is shortened, widened and slightly arched, mouth and teeth with it ----
Z0, KZ, SOFT = .285, .70, .02
def warp(p):
    x, y, z = p.T; t = np.maximum(z - Z0, 0); return np.stack([x * (1 + .23 * ss(.17, .41, z)), y + .013 * ss(.29, .37, z) * ss(.50, .41, z) * ss(.215, .285, y), np.where(z > Z0, Z0 + KZ * t + (1 - KZ) * SOFT * (1 - np.exp(-t / SOFT)), z)], 1)
def warpN(p, n):   # normals turn with the shape: cross products of two warped directions
    a = unit(np.cross(n, np.where(np.abs(n[:, :1]) > .8, V(0, 1, 0), V(1, 0, 0)))); b = np.cross(n, a); e = 5e-4; w = warp(p); r = unit(np.cross(warp(p + a * e) - w, warp(p + b * e) - w)); return r * np.sign((r * n).sum(1, keepdims=True) + 1e-9)
for q in PC:
    if q['name'] in ('foot', 'nail'): continue
    p = q['P']; q['N'] = warpN(p, q['N']); q['T'] = unit(warp(p + q['T'] * 5e-4) - warp(p)); q['P'] = warp(p)
BONES = [(n, p_, warp(v[None])[0]) for n, p_, v in BONES]; EYE_C = warp(EYE_C[None])[0]
# ---- pack ----
PC.sort(key=lambda q: 0 if q['name'] != 'whisker' else 1); o = 0; I = []
for q in PC: I.append(q['F'] + o); o += len(q['P'])
cat = lambda k: np.concatenate([q[k] for q in PC]); W = cat('W'); top = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); wi = np.floor(w * 255); wi[:, 0] += 255 - wi.sum(1); srgb = np.clip(cat('col'), 0, 1) ** (1 / 2.2) * 255
hd = dict(scale=SCALE, bones=[dict(n=n, p=p_, v=[round(float(a), 5) for a in v]) for n, p_, v in BONES], eye=[round(float(a), 5) for a in EYE_C], eyeR=EYE_R, eyeAx=[round(float(a), 5) for a in EAX], lidA=1.5, jawMax=.36, stripe='his left' if STRIPE_SIDE > 0 else 'his right')
d = dict(P=cat('P'), N=cat('N'), T=cat('T'), C=np.concatenate([np.round(srgb), np.round(cat('ao')[:, None] * 255)], 1), U=np.clip(cat('uv'), 0, 1), M=np.round(np.stack([cat('kind'), cat('rnd') * 255, cat('white') * 255, cat('bare') * 255], 1)), SI=np.where(wi > 0, top, 0), SW=wi, I=np.concatenate(I)); cavybin.write(OUT, hd, d)
T = {};
for q in PC: T[q['name']] = T.get(q['name'], 0) + len(q['F'])
print('verts', len(d['P']), 'tris', len(d['I']), T, 'bytes', os.path.getsize(OUT))

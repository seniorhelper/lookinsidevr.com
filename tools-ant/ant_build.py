# Red harvester ant (Pogonomyrmex barbatus) worker + queen, studio pipeline in Blender 4.5 (headless):
#   procedural lofted anatomy -> high-poly with sculpt-level displacement (rugae, facets, striae, plate overlaps)
#   -> game mesh (UV atlas) -> bake normal (2048) + albedo*AO + gloss (1024) -> LOD1/LOD2 -> hair strands
#   -> custom binary meshes for WebGL (+ Cycles reference render).
# Run: blender -b -P tools-ant/ant_build.py -- <repo_root> [--norender] [--fast]
# Blender axes here: X = side, Y = forward (head), Z = up, ground Z = 0. Exporter converts to game (x=-X, y=Z, z=Y).
import bpy, bmesh, sys, os, math, json, struct, time
import numpy as np
from mathutils import noise, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ROOT = argv[0] if argv else os.getcwd()
FAST = '--fast' in argv
RENDER = '--norender' not in argv
SHOTS = 'C:/Users/zachw/Sites/lookinsidevr-shots/v3-ant'
OUT = os.path.join(ROOT, 'assets', 'ant'); TMP = os.path.join(ROOT, 'tools-ant', 'out')
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
T0 = time.time()
def log(*a): print('[ant %.1fs]' % (time.time() - T0), *a, flush=True)
RNG = np.random.default_rng(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ helpers
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def catmull(keys, x):
    """Smooth interpolation of tabulated (x, values...) keys; keys sorted by x."""
    k = np.array(keys, dtype=float); xs = k[:, 0]; ys = k[:, 1:]
    x = np.clip(np.asarray(x, dtype=float), xs[0], xs[-1])
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    t = ((x - xs[i]) / (xs[i + 1] - xs[i]))[:, None]
    p0 = ys[np.maximum(i - 1, 0)]; p1 = ys[i]; p2 = ys[i + 1]; p3 = ys[np.minimum(i + 2, len(xs) - 1)]
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)

def frames(P, up_hint=(0, 0, 1)):
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    n = len(P); U = np.zeros_like(P); S = np.zeros_like(P)
    u = np.array(up_hint, float); u = u - T[0] * np.dot(u, T[0])
    if np.linalg.norm(u) < 1e-6: u = np.array([1.0, 0, 0]) - T[0] * T[0][0]
    u /= np.linalg.norm(u)
    for i in range(n):
        u = u - T[i] * np.dot(u, T[i]); u /= np.linalg.norm(u) + 1e-12
        U[i] = u; S[i] = np.cross(T[i], u)
    return T, S, U

class Part:
    """A lofted, closed surface: grid of rings along a path with pole caps. Keeps (t, theta) for detail functions."""
    def __init__(self, name, P, section, nt, nth, up_hint=(0, 0, 1), rig=(-1, 0, 0), piv=(0, 0, 0), piv2=(0, 0, 0), kind='body', wfun=None, cluster=0.35):
        self.name, self.kind = name, kind
        T, S, U = frames(P, up_hint)
        u_ = np.linspace(0, 1, nt)[1:-1]; t = (1 - cluster) * u_ + cluster * (0.5 - 0.5 * np.cos(np.pi * u_));   # rings gather at the ends (crisp joints)
        th = np.linspace(0, 2 * math.pi, nth, endpoint=False)
        Pi = interp_path(P, t); Si = interp_path(S, t); Ui = interp_path(U, t)
        Si /= np.linalg.norm(Si, axis=1)[:, None]; Ui /= np.linalg.norm(Ui, axis=1)[:, None]
        tt, hh = np.meshgrid(t, th, indexing='ij')
        a, b = section(tt, hh)
        V = Pi[:, None, :] + Si[:, None, :] * a[..., None] + Ui[:, None, :] * b[..., None]
        self.grid = V; self.t = tt; self.th = hh; self.nt = nt - 2; self.nth = nth
        self.p0 = V[0].mean(0) + (P[0] - Pi[0]); self.p1 = V[-1].mean(0) + (P[-1] - Pi[-1])
        self.rig = rig; self.piv = np.array(piv, float); self.piv2 = np.array(piv2, float); self.wfun = wfun
    def mesh_data(self):
        nr, nc = self.nt, self.nth
        V = self.grid.reshape(-1, 3)
        verts = np.vstack([V, self.p0[None], self.p1[None]]); i0 = nr * nc; i1 = i0 + 1
        faces, uvs = [], []
        L = np.linalg.norm(np.diff(self.grid[:, 0, :], axis=0), axis=1).sum() + 1e-6
        C = np.linalg.norm(np.diff(np.vstack([self.grid[nr // 2], self.grid[nr // 2][:1]]), axis=0), axis=1).sum() + 1e-6
        for r in range(nr - 1):
            for c in range(nc):
                c2 = (c + 1) % nc
                faces.append((r * nc + c, r * nc + c2, (r + 1) * nc + c2, (r + 1) * nc + c))
                v0, v1 = (r + 1) / (nr + 1) * L, (r + 2) / (nr + 1) * L
                u0, u1 = c / nc * C, (c + 1) / nc * C
                uvs.append(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
        for c in range(nc):
            c2 = (c + 1) % nc
            faces.append((i0, c2, c)); uvs.append((((c + .5) / nc * C, 0), ((c + 1) / nc * C, L / (nr + 1)), (c / nc * C, L / (nr + 1))))
            faces.append(((nr - 1) * nc + c, (nr - 1) * nc + c2, i1)); uvs.append(((c / nc * C, nr / (nr + 1) * L), ((c + 1) / nc * C, nr / (nr + 1) * L), ((c + .5) / nc * C, L)))
        return verts, faces, uvs

def interp_path(P, t):
    s = np.linspace(0, 1, len(P)); return np.stack([np.interp(t, s, P[:, k]) for k in range(3)], 1)

def spline(points, n=64):
    """Centripetal-ish Catmull-Rom through points -> dense polyline."""
    pts = np.array(points, float); out = []
    ext = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for t in np.linspace(0, 1, max(2, n // (len(pts) - 1)), endpoint=False):
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1]); return np.array(out)

def superellipse(a, b, th, e):
    c, s = np.cos(th), np.sin(th)
    return np.sign(c) * np.abs(c) ** (2 / e) * a, np.sign(s) * np.abs(s) ** (2 / e) * b

# ------------------------------------------------------------------ anatomy (one function builds any resolution)
SOCK = None
def build_parts(res, queen=False):
    """res: 'hi' | 'lo' | 'l2'. Returns list of Part."""
    R = {'hi': 1.0, 'lo': 0.0, 'l2': -1.0}[res]
    def n(hi, lo, l2): return hi if res == 'hi' else (lo if res == 'lo' else l2)
    parts = []
    qm = 1.18 if queen else 1.0     # queen: heavier mesosoma
    qg = 1.32 if queen else 1.0     # queen: swollen gaster
    NECK = (0, 0.30, 0.245)
    HEAD = (8, 0, 0)

    def body_loft(name, keys, e, nt, nth, rig=(-1, 0, 0), piv=(0, 0, 0), sx=1.0, sz=1.0, zc=None, kind='body'):
        ys = np.array([k[0] for k in keys]); y0, y1 = ys.min(), ys.max()
        P = np.stack([np.zeros(64), np.linspace(y0, y1, 64), np.zeros(64)], 1)
        def sec(tt, hh):
            y = y0 + tt * (y1 - y0)
            v = catmull(keys, y.ravel()).reshape(y.shape + (3,))
            top, bot, w = v[..., 0], v[..., 1], v[..., 2] * sx
            cz = (top + bot) / 2; hz = (top - bot) / 2 * sz
            if zc is not None: cz = cz + (zc - cz) * (sz - 1) * 0.0
            a, b = superellipse(w, hz, hh - math.pi / 2, e)   # theta 0 points down: seam underneath
            # frame: S = cross(T=+Y, U=+Z) = +X  -> a is X, b is Z
            return a, cz + b
        p = Part(name, P, sec, nt, nth, up_hint=(0, 0, 1), rig=rig, piv=piv, kind=kind)
        return p

    # ---- head: a deep, boxy capsule (quadrate in face view, about two thirds as deep as long), wider than the mesosoma
    head_keys = [(0.283, 0.262, 0.226, 0.03), (0.292, 0.29, 0.196, 0.10), (0.31, 0.308, 0.178, 0.138), (0.34, 0.317, 0.170, 0.150),
                 (0.42, 0.322, 0.166, 0.155), (0.50, 0.312, 0.174, 0.150), (0.54, 0.298, 0.184, 0.136), (0.562, 0.276, 0.198, 0.095), (0.574, 0.252, 0.210, 0.03)]
    # lofted side to side (poles hidden under the compound eyes), so the face and dorsum have no pinch point
    HW, HL, HH, HC = 0.155, 0.145, 0.093, (0.43, 0.250)
    Ph = np.stack([np.linspace(-HW, HW, 64), np.full(64, HC[0]), np.full(64, HC[1])], 1)
    def hsec(tt, hh):
        x = (tt * 2 - 1); k = np.clip(1 - np.abs(x) ** 4.5, 0, 1) ** (1 / 4.5)
        a, b = superellipse(HL * k, HH * (0.6 + 0.4 * k), hh - math.pi / 2, 2.35)
        return a, b
    head = Part('head', Ph, hsec, n(260, 26, 6), n(260, 24, 6), up_hint=(0, 0, 1), rig=HEAD, piv=NECK, kind='head')
    g = head.grid
    yy = g[..., 1]; zz = g[..., 2]
    g[..., 2] = HC[1] + (zz - HC[1]) * (1 - 0.10 * ss(0.47, 0.575, yy))          # the face stays tall: a blunt front, not a bill
    g[..., 1] -= 0.016 * ss(0.5, 0.575, yy) * ss(0.02, 0.09, zz - HC[1])           # forehead leans back a little above the antennae
    g[..., 2] = HC[1] - 0.006 + (g[..., 2] - HC[1] + 0.006) * (1 - 0.16 * ss(0.41, 0.29, yy))   # lower toward the back of the head
    back = ss(0.335, 0.29, yy); g[..., 1] += 0.03 * back * np.clip(1 - (g[..., 0] / 0.15) ** 2, 0, 1) * ss(0.2, 0.24, zz)
    parts.append(head)
    global SOCK
    if res == 'hi' or SOCK is None:   # antennal sockets: points on the face, low between the eyes (same for every LOD)
        Gh = head.grid.reshape(-1, 3); SOCK = [Gh[np.argmin(np.sum((Gh - np.array([s * 0.046, 0.575, 0.258])) ** 2, 1))].copy() for s in (1, -1)]
    # clypeus: low plate on the front of the face, between the antennal sockets
    if res != 'l2':
        # clypeus: a low flat plate on the front of the face, front margin slightly concave
        cly_keys = [(0.530, 0.236, 0.214, 0.02), (0.542, 0.242, 0.200, 0.066), (0.560, 0.240, 0.190, 0.076), (0.572, 0.232, 0.188, 0.07), (0.580, 0.222, 0.192, 0.02)]
        cl = body_loft('clypeus', cly_keys, 2.6, n(90, 8, 4), n(120, 10, 4), rig=HEAD, piv=NECK, kind='clypeus')
        cl.grid[..., 1] -= 0.008 * np.clip(1 - (cl.grid[..., 0] / 0.072) ** 2, 0, 1) * ss(0.555, 0.58, cl.grid[..., 1])
        parts.append(cl)
    # compound eyes, oval, at the middle of the head sides
    for s in (1, -1):
        cx = s * 0.147
        P = np.stack([np.full(32, cx), np.linspace(0.40, 0.475, 32), np.full(32, 0.258)], 1)
        def sec(tt, hh, s=s):
            k = np.sqrt(np.clip(1 - (2 * tt - 1) ** 2, 0, 1))
            return superellipse(0.023 * k, 0.033 * k, hh, 2.0)
        parts.append(Part('eye', P, sec, n(120, 9, 4), n(140, 10, 4), rig=HEAD, piv=NECK, kind='eye'))
    # mandibles: stout toothed triangles hinged at the lower front corners of the head, angled forward and down, tips crossing
    for s in (1, -1):
        base, mid, tip = np.array([s * 0.074, 0.552, 0.186]), np.array([s * 0.058, 0.612, 0.160]), np.array([-s * 0.010, 0.652, 0.140])
        P = spline([base, mid, tip], 48)
        def sec(tt, hh, s=s):
            lat = 0.052 * (1 - tt) ** 0.9 + 0.004
            teeth = 0.0
            if res == 'hi' or res == 'lo':
                ph = np.clip((tt - 0.12) / 0.88, 0, 1) * 6.5
                saw = (ph - np.floor(ph)); teeth = 0.013 * (1 - saw) ** 1.6 * (tt > 0.12) * (0.6 + 0.4 * tt)
            med = 0.004 + teeth
            thick = 0.03 * (1 - 0.5 * tt) * (1 - 0.6 * ss(0.85, 1.0, tt))
            c, sn = np.cos(hh), np.sin(hh)
            side = -s   # the frame's S axis points +X for this path direction only roughly; resolve with sign below
            a = np.where(c * s > 0, c * lat, c * med)
            b = sn * thick * (1 - 0.4 * np.abs(c))
            return a, b
        parts.append(Part('mandible', P, sec, n(200, 18, 3), n(90, 10, 4), up_hint=(0, 0, 1), rig=HEAD, piv=NECK, kind='mandible'))

    # ---- mesosoma: humped pronotum, mesonotum, metanotal groove, propodeum with short spines
    meso_keys = [(-0.092, 0.228, 0.212, 0.018), (-0.078, 0.262, 0.200, 0.050), (-0.05, 0.300, 0.188, 0.068), (-0.01, 0.312, 0.180, 0.068),
                 (0.02, 0.300, 0.176, 0.062), (0.05, 0.322, 0.170, 0.068), (0.10, 0.336, 0.168, 0.076), (0.15, 0.356, 0.165, 0.095),
                 (0.22, 0.356, 0.166, 0.105), (0.275, 0.312, 0.180, 0.085), (0.305, 0.262, 0.208, 0.04), (0.315, 0.245, 0.222, 0.015)]
    if queen:   # heavier, taller mesosoma (flight muscle box) with a bigger scutum
        meso_keys = [(k[0], 0.19 + (k[1] - 0.19) * 1.22, k[2] - 0.01, k[3] * 1.15) for k in meso_keys]
    parts.append(body_loft('meso', meso_keys, 2.4, n(280, 26, 7), n(220, 20, 6), kind='meso'))
    if res != 'l2':
        for s in (1, -1):   # propodeal spines
            P = spline([(s * 0.038, -0.045, 0.297 * (1.07 if queen else 1)), (s * 0.052, -0.07, 0.318 * (1.07 if queen else 1)), (s * 0.064, -0.094, 0.336 * (1.07 if queen else 1))], 16)
            def sec(tt, hh): r = 0.02 * (1 - tt) ** 1.4 + 0.002; return r * np.cos(hh), r * np.sin(hh)
            parts.append(Part('spine', P, sec, n(40, 5, 3), n(40, 6, 3), kind='spine'))
        if queen:   # wing scars: small dark sclerites where the wings were shed
            for s in (1, -1):
                for yy, zz in ((0.12, 0.392), (0.03, 0.37)):
                    P = np.stack([np.full(8, s * 0.07), np.linspace(yy - 0.03, yy + 0.03, 8), np.full(8, zz)], 1)
                    def sec(tt, hh): k = np.sqrt(np.clip(1 - (2 * tt - 1) ** 2, 0, 1)); return 0.018 * k * np.cos(hh), 0.012 * k * np.sin(hh)
                    parts.append(Part('scar', P, sec, n(30, 6, 3), n(30, 6, 3), kind='scar'))
    # ---- waist: petiole (stalk + node) and postpetiole, two distinct beads
    pet_keys = [(-0.205, 0.240, 0.216, 0.02), (-0.185, 0.285, 0.205, 0.040), (-0.158, 0.302, 0.200, 0.042), (-0.132, 0.272, 0.202, 0.03),
                (-0.11, 0.232, 0.206, 0.02), (-0.088, 0.226, 0.208, 0.017)]
    parts.append(body_loft('petiole', pet_keys, 2.2, n(130, 12, 4), n(130, 12, 4), kind='waist'))
    post_keys = [(-0.295, 0.248, 0.214, 0.025), (-0.278, 0.282, 0.198, 0.05), (-0.25, 0.296, 0.190, 0.058), (-0.218, 0.282, 0.196, 0.046), (-0.198, 0.246, 0.214, 0.02)]
    parts.append(body_loft('postpet', post_keys, 2.2, n(120, 12, 4), n(140, 14, 4), rig=(-1, 0, 0.6), kind='waist'))
    # ---- gaster: smooth glossy oval; tergite overlaps are sculpted in detail()
    gk = [(-0.705, 0.244, 0.214, 0.01), (-0.685, 0.282, 0.180, 0.05), (-0.635, 0.332, 0.138, 0.11), (-0.55, 0.372, 0.108, 0.15),
          (-0.45, 0.386, 0.098, 0.165), (-0.36, 0.376, 0.112, 0.155), (-0.30, 0.340, 0.148, 0.12), (-0.272, 0.272, 0.218, 0.04)]
    if queen:
        gk = [(-0.27 + (k[0] + 0.27) * 1.28, 0.242 + (k[1] - 0.242) * qg, 0.242 + (k[2] - 0.242) * qg, k[3] * qg) for k in gk]
        gk[-1] = (gk[-1][0], 0.272, 0.218, 0.04)
    parts.append(body_loft('gaster', gk, 2.05, n(260, 22, 6), n(300, 26, 6), rig=(-1, 0, 1), kind='gaster'))

    # ---- legs: coxa -> trochanter -> club femur -> tibia (+ apical spur) -> 5 tarsomeres -> 2 claws
    LEGS = [  # hip, coxa end, trochanter end, knee, ankle, tarsus tip
        [(0.040, 0.245, 0.178), (0.072, 0.300, 0.105), (0.088, 0.306, 0.094), (0.215, 0.405, 0.245), (0.275, 0.53, 0.032), (0.305, 0.665, 0.004)],
        [(0.045, 0.090, 0.176), (0.085, 0.088, 0.122), (0.100, 0.088, 0.112), (0.300, 0.150, 0.272), (0.430, 0.105, 0.032), (0.525, 0.055, 0.004)],
        [(0.046, -0.018, 0.182), (0.090, -0.046, 0.124), (0.104, -0.052, 0.114), (0.292, -0.082, 0.292), (0.385, -0.355, 0.032), (0.425, -0.545, 0.004)],
    ]
    for pr, L in enumerate(LEGS):
        for si, s in enumerate((1, -1)):
            pts = [np.array([s * p[0], p[1], p[2]]) for p in L]
            if queen: pts = [p * np.array([1.06, 1.0, 1.04]) for p in pts]
            hip, cox, tro, knee, ank, tip = pts
            rid = pr * 2 + si; reach = np.linalg.norm(tip - hip)
            def seg(name, a, b, rfun, nt, nth, bend=None, kind='leg'):
                P = spline([a, (a + b) / 2 + (bend if bend is not None else 0), b], 24)
                def sec(tt, hh): r = rfun(tt); return r * np.cos(hh), r * np.sin(hh) * 0.8   # slightly flattened shafts
                p = Part(name, P, sec, nt, nth, up_hint=(0, 0, 1), rig=(rid, 0, 0), piv=hip, piv2=knee, kind=kind, cluster=1.0)
                p.wfun = lambda V: np.clip(np.linalg.norm(V - hip, axis=-1) / reach, 0, 1)
                parts.append(p)
            # narrow proximal neck (condyle, dark membrane) -> tapered shaft -> distal socket rim, closed flat
            def J(tt, r, neck=0.42):
                nk = neck + (1 - neck) * ss(0.015, 0.09, tt); cup = 1 + 0.12 * ss(0.86, 0.95, tt)
                close = np.sqrt(np.clip(1 - ((np.clip(tt, 0.975, 1) - 0.975) / 0.025) ** 2, 0, 1)) * np.sqrt(np.clip(1 - ((0.015 - np.clip(tt, 0, 0.015)) / 0.015) ** 2, 0, 1))
                return r * nk * cup * close + 0.0008
            cap = lambda tt, k=0.12: np.sqrt(np.clip(1 - ((np.clip(tt, 0, k) - k) / k) ** 2, 0, 1)) * np.sqrt(np.clip(1 - ((np.clip(tt, 1 - k, 1) - (1 - k)) / k) ** 2, 0, 1))
            rc = 0.040 if pr == 0 else 0.032
            seg('coxa', hip, cox, lambda tt: J(tt, rc - 0.008 * tt, 0.75), n(60, 7, 3), n(56, 7, 3))
            if res != 'l2': seg('troch', cox, tro + (tro - cox) * 0.6, lambda tt: J(tt, 0.02, 0.6), n(30, 5, 3), n(40, 6, 3))
            seg('femur', tro, knee, lambda tt: J(tt, 0.015 + 0.017 * np.sin(np.clip(tt * 1.2, 0, 1) * math.pi) ** 1.2 * (1 - 0.35 * tt)), n(140, 12, 3), n(64, 9, 3),
                bend=np.array([0, 0, 0.012]))
            seg('tibia', knee, ank, lambda tt: J(tt, 0.0105 + 0.0055 * tt ** 1.5), n(140, 11, 3), n(48, 8, 3), bend=np.array([0, 0, 0.01]))
            if res == 'l2':
                seg('tarsus', ank, tip, lambda tt: 0.009 * cap(tt, 0.2) + 0.001, 4, 3)
                continue
            # tibial spur (pectinate in Pogonomyrmex): short pointed spine at the apex
            d = (ank - knee) / np.linalg.norm(ank - knee)
            seg('spur', ank - d * 0.01, ank + d * 0.03 + np.array([0, 0, -0.012]), lambda tt: 0.005 * (1 - tt) + 0.0006, n(24, 4, 3), n(16, 4, 3), kind='spur')
            fr = [0, 0.38, 0.58, 0.72, 0.84, 1.0]
            for k in range(5):
                a = ank + (tip - ank) * (fr[k] - 0.01 * (k > 0)); b = ank + (tip - ank) * (fr[k + 1] - 0.004)
                a[2] += 0.006 * (1 - fr[k]); b[2] += 0.006 * (1 - fr[k + 1])
                r0 = 0.0072 - k * 0.0005
                seg('tarsus', a, b, lambda tt, r0=r0: J(tt, r0 * (0.8 + 0.3 * tt), 0.55), n(40, 6, 3), n(36, 6, 3), kind='tarsus')
            for c in (-1, 1):   # paired tarsal claws
                fwd = (tip - ank) / np.linalg.norm(tip - ank); side = np.cross(fwd, [0, 0, 1]); side /= np.linalg.norm(side)
                cb = tip - fwd * 0.004; ce = tip + fwd * 0.016 + side * c * 0.007 + np.array([0, 0, -0.006])
                seg('claw', cb, ce, lambda tt: 0.002 * (1 - tt) ** 0.8 + 0.0003, n(24, 4, 3), n(16, 4, 3), bend=np.array([0, 0, 0.004]), kind='claw')
    # ---- antennae (geniculate): ball-jointed scape rising from a socket on the face, elbow above the eye, then ONE continuous
    # funiculus of 12 segments (pedicel + 11) that only narrows a little at each joint and thickens into a 4-segment club.
    for si, s in enumerate((1, -1)):
        sock, elbow = SOCK[si].copy(), np.array([s * 0.214, 0.462, 0.368])
        rid = 6 + si
        def aseg(a, b, rfun, nt, nth, w, kind='antenna', bend=None):
            P = spline([a, (a + b) / 2 + (bend if bend is not None else 0), b], 16)
            def sec(tt, hh): r = rfun(tt); return r * np.cos(hh), r * np.sin(hh)
            parts.append(Part('ant', P, sec, nt, nth, rig=(rid, w, 0), piv=sock, piv2=elbow, kind=kind, cluster=1.0))
        endc = lambda tt, k=0.06: np.sqrt(np.clip(1 - ((np.clip(tt, 1 - k, 1) - (1 - k)) / k) ** 2, 0, 1))
        # scape: basal bulb seated in the socket, a short neck, then a shaft that thickens slightly toward the elbow
        aseg(sock, elbow, lambda tt: (0.0070 + 0.0042 * tt ** 1.5) * (1 - 0.28 * np.exp(-((tt - 0.1) / 0.04) ** 2)) * endc(tt) + 0.0052 * np.exp(-(tt / 0.05) ** 2) + 0.0012,
             n(120, 9, 3), n(48, 8, 3), 0.3, bend=np.array([s * 0.006, 0.012, 0.014]))
        fun = spline([elbow, np.array([s * 0.262, 0.61, 0.378]), np.array([s * 0.305, 0.765, 0.305]), np.array([s * 0.325, 0.85, 0.232])], 200)
        cum = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fun, axis=0), axis=1))]); Lf = cum[-1]
        if res == 'l2':
            aseg(elbow, fun[-1], lambda tt: 0.008, 3, 3, 1.0, bend=np.array([0, 0, 0.05]))
            continue
        # segment lengths: pedicel, 7 short, then the club (longer, wider)
        lens = np.array([1.1, 0.8, 0.75, 0.75, 0.75, 0.78, 0.8, 0.85, 1.0, 1.05, 1.1, 1.5]); joints = (np.cumsum(lens) / lens.sum())[:-1]
        def frad(tt):
            base = 0.0062 + 0.0012 * np.exp(-(tt / 0.07) ** 2) + 0.0034 * ss(0.6, 0.9, tt)
            groove = sum(np.exp(-((tt - j) / 0.0055) ** 2) for j in joints)
            start = 0.55 + 0.45 * np.sqrt(np.clip(1 - ((0.03 - np.clip(tt, 0, 0.03)) / 0.03) ** 2, 0, 1))
            return base * (1 - 0.17 * groove) * endc(tt, 0.035) * start + 0.0012
        def fsec(tt, hh): r = frad(tt); return r * np.cos(hh), r * np.sin(hh)
        parts.append(Part('ant', fun, fsec, n(560, 30, 3), n(36, 6, 3), rig=(rid, 1.0, 0), piv=sock, piv2=elbow, kind='antenna', cluster=0.0))
    return parts

# ------------------------------------------------------------------ sculpt-level surface detail (high only)
def detail(p, V, N):
    """Displacement in metres along the normal for every vertex of part p."""
    k = p.kind; n = len(V)
    out = np.zeros(n)
    def nz(sc, basis='PERLIN_ORIGINAL', off=(0, 0, 0)):
        return np.array([noise.noise(Vector(((v[0] + off[0]) * sc, (v[1] + off[1]) * sc, (v[2] + off[2]) * sc)), noise_basis=basis) for v in V])
    def cell(sc, stretch=(1, 1, 1)):  # Voronoi F2-F1: thin ridges on cell borders (rugose reticulation)
        return np.array([noise.noise(Vector((v[0] * sc * stretch[0], v[1] * sc * stretch[1], v[2] * sc * stretch[2])), noise_basis='VORONOI_F2F1') for v in V])
    th = np.concatenate([p.th.ravel(), [0, 0]]); tt = np.concatenate([p.t.ravel(), [0, 1]])
    if k == 'head':
        warp = nz(9) * 0.9 + nz(23, off=(3, 1, 2)) * 0.3
        x, y, z = V[:, 0], V[:, 1], V[:, 2]
        # longitudinal rugae on the dorsum, arching around the eyes and the antennal fossae on the sides
        # angle about an axis well below the head: longitudinal on the dorsum, no convergence point on the face
        ang = np.arctan2(z + 0.02, x) + 0.05 * np.exp(-((y - 0.44) / 0.06) ** 2 - ((np.abs(x) - 0.14) / 0.05) ** 2)
        rid = 0.5 + 0.5 * np.cos(ang * 175 + warp * 2.2)
        rid = rid ** 2.2 * ss(0.575, 0.53, y) * (0.4 + 0.6 * ss(0.28, 0.33, y))   # rugae fade out on the face / occiput poles
        fine = cell(160, (1, 0.35, 1))
        vent = ss(0.20, 0.17, z)                               # underside: much weaker sculpture
        eyezone = np.exp(-((y - 0.4375) / 0.05) ** 2 - ((np.abs(x) - 0.145) / 0.03) ** 2 - ((z - 0.258) / 0.04) ** 2)
        rid2 = (0.5 + 0.5 * np.cos(ang * 410 + warp * 4.0)) ** 3 * ss(0.575, 0.53, y)
        pits = ss(0.13, 0.0, np.array([noise.noise(Vector(v * 260), noise_basis='VORONOI_F1') for v in V]))
        out = (0.0028 * rid + 0.0009 * rid2 + 0.0008 * (1 - ss(0.0, 0.12, fine))) * (1 - 0.7 * vent) * (1 - eyezone) + 0.0004 * nz(80) - 0.0008 * pits * (1 - eyezone)
        # antennal sockets: a shallow dish around each scape base (no deep pit, no ring)
        for sk in SOCK:
            out -= 0.0035 * np.exp(-np.sum((V - sk) ** 2, 1) / 0.022 ** 2)
    elif k == 'clypeus':
        out = 0.0006 * (0.5 + 0.5 * np.cos(V[:, 0] * 420 + nz(30) * 2)) ** 2 + 0.0004 * nz(90)
    elif k == 'eye':
        # ommatidia: hexagonal lattice of small domes over the eye surface
        x, y, z = V[:, 1] - V[:, 1].mean(), V[:, 2] - 0.258, V[:, 0]
        f = 0.0041; q = (2 / 3 * x) / f; r = (-1 / 3 * x + math.sqrt(3) / 3 * y) / f
        cx, cz = q, r; cy = -cx - cz
        rx, ry, rz = np.round(cx), np.round(cy), np.round(cz)
        dx, dy, dz = np.abs(rx - cx), np.abs(ry - cy), np.abs(rz - cz)
        m1 = (dx > dy) & (dx > dz); rx = np.where(m1, -ry - rz, rx); m2 = ~m1 & (dy > dz); ry = np.where(m2, -rx - rz, ry); rz = np.where(~m1 & ~m2, -rx - ry, rz)
        hx = f * 1.5 * rx; hy = f * math.sqrt(3) * (rz + rx / 2)
        d = np.sqrt((x - hx) ** 2 + (y - hy) ** 2) / (f * 0.9)
        out = 0.0011 * np.clip(1 - d * d, 0, 1) ** 0.7
    elif k == 'mandible':
        out = (0.0014 * (0.5 + 0.5 * np.cos(th * 14 + nz(20) * 1.5 + tt * 3)) ** 2 + 0.0004 * nz(90)) * np.sin(np.pi * np.clip(tt, 0, 1)) ** 0.5
    elif k in ('meso', 'waist'):
        sc = 34 if k == 'meso' else 52
        net = cell(sc, (1, 0.55, 1.2)); net2 = cell(sc * 2.3, (1, 1, 1))
        ridge = 1 - ss(0.0, 0.16, net)
        net3 = cell(sc * 5.5)
        pits = ss(0.13, 0.0, np.array([noise.noise(Vector(v * 240), noise_basis='VORONOI_F1') for v in V]))
        out = 0.005 * ridge + 0.0016 * (1 - ss(0.0, 0.12, net2)) + 0.0007 * (1 - ss(0.0, 0.1, net3)) + 0.0006 * nz(70) - 0.0007 * pits
        if k == 'meso':
            y = V[:, 1]   # transverse arcs on the pronotum
            arcs = (0.5 + 0.5 * np.cos((y - 0.2 * V[:, 0] ** 2 * 10) * 230 + nz(12) * 2)) ** 2
            out = out * 0.7 + 0.0022 * arcs * ss(0.1, 0.2, y)
    elif k == 'gaster':
        y = V[:, 1]; y0, y1 = y.min(), y.max(); g = (y1 - y) / (y1 - y0)          # 0 at front, 1 at tip
        out = np.zeros(n)
        for b in (0.30, 0.52, 0.70, 0.84):                                         # tergite overlaps: rim raised, step down
            dd = g - b
            out += np.where(dd < 0, 0.0042 * np.exp(dd / 0.05), -0.0015 * np.exp(-dd / 0.02))
        out += 0.0004 * nz(45) + 0.00025 * nz(160)
        out -= 0.0006 * ss(0.1, 0.0, np.array([noise.noise(Vector(v * 150), noise_basis='VORONOI_F1') for v in V]))   # hair pits
        pits = cell(140)                                                           # hair pits (piligerous punctures)
        out -= 0.0006 * (1 - ss(0.0, 0.05, 1 - pits)) * 0
    elif k in ('leg', 'tarsus', 'antenna'):
        out = (0.0007 * (0.5 + 0.5 * np.cos(th * 16 + nz(18) * 1.2)) ** 2 + 0.0003 * nz(120)) * np.sin(np.pi * np.clip(tt, 0, 1)) ** 0.6
    elif k == 'scar':
        out = 0.001 * nz(60)
    return out

# ------------------------------------------------------------------ colour + gloss per vertex (linear RGB)
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c])
RUST, RUST_D, GAS, LEGC, JOINT, EYE, MAND_T, SCAR = srgb('#7c2a12'), srgb('#5a1e0c'), srgb('#46160a'), srgb('#7a2c14'), srgb('#9a4420'), srgb('#0e0908'), srgb('#120604'), srgb('#2a0d06')

def colour(p, V, D):
    n = len(V); k = p.kind
    var = np.array([noise.noise(Vector((v[0] * 14, v[1] * 14, v[2] * 14))) for v in V])[:, None]
    tt = np.concatenate([p.t.ravel(), [0, 1]])[:, None]
    ridge = np.clip(D[:, None] / 0.004, -1, 1)
    gloss = np.full(n, 0.5)
    if k in ('head', 'clypeus'):
        c = RUST * (0.86 + 0.3 * var) * (1 + 0.3 * ridge); gloss[:] = 0.34 + 0.26 * ridge[:, 0]
        c = c * (1 - 0.25 * ss(0.21, 0.17, V[:, 2:3]))
    elif k == 'eye': c = np.tile(EYE, (n, 1)) * (1 + 0.4 * var); gloss[:] = 0.95
    elif k == 'mandible':
        tip = ss(0.655, 0.695, V[:, 1:2]); edge = ss(0.004, 0.0, np.abs(D[:, None])) * 0
        c = RUST * 0.85 * (1 - tip) + MAND_T * tip; c = c * (0.85 + 0.3 * var) * (1 + 0.3 * np.clip(D[:, None] / 0.002, -1, 1)); gloss[:] = 0.55
    elif k in ('meso', 'waist', 'spine'):
        c = RUST * (0.86 + 0.3 * var) * (1 + 0.32 * ridge); gloss[:] = 0.3 + 0.28 * ridge[:, 0]
    elif k == 'gaster':
        c = GAS * (0.9 + 0.25 * var); g = np.clip(D[:, None] / 0.004, 0, 1); c = c * (1 + 0.25 * g)
        gloss[:] = 0.6 + 0.15 * np.clip(D / 0.004, -1, 1)
    elif k in ('leg', 'tarsus', 'antenna', 'spur', 'claw'):
        memb = ss(0.075, 0.03, tt) * (0.3 if k == 'antenna' else 1.0); rim = ss(0.84, 0.93, tt) * (0.3 if k == 'antenna' else 1.0)
        c = (LEGC * (1 - rim) + JOINT * rim) * (0.88 + 0.24 * var) * (1 + 0.25 * ridge)
        c = c * (1 - memb) + np.array(srgb('#2a0e06')) * memb; gloss[:] = 0.42 + 0.2 * ridge[:, 0] - 0.2 * memb[:, 0]
        if k in ('spur', 'claw'): c = np.tile(MAND_T * 1.6, (n, 1)); gloss[:] = 0.7
    elif k == 'scar': c = np.tile(SCAR, (n, 1)); gloss[:] = 0.6
    else: c = np.tile(RUST, (n, 1))
    return np.clip(c, 0, 1), np.clip(gloss, 0, 1)

# ------------------------------------------------------------------ Blender objects
def make_object(name, parts, res, with_detail):
    verts_all, faces_all, uv_all, col_all, gl_all, rig_all, piv_all, piv2_all, kinds = [], [], [], [], [], [], [], [], []
    off = 0
    for p in parts:
        V, F, UV = p.mesh_data()
        D = np.zeros(len(V))
        if with_detail:
            # normals from the grid (central differences), then displace
            Nn = vertex_normals(V, F)
            D = detail(p, V, Nn); V = V + Nn * D[:, None]
        c, g = colour(p, V, D)
        rid, w, gz = p.rig
        W = p.wfun(V) if p.wfun is not None else np.full(len(V), w)
        rig = np.stack([np.full(len(V), rid), W, np.full(len(V), gz)], 1)
        verts_all.append(V); col_all.append(c); gl_all.append(g); rig_all.append(rig)
        piv_all.append(np.tile(p.piv, (len(V), 1))); piv2_all.append(np.tile(p.piv2, (len(V), 1)))
        faces_all += [tuple(i + off for i in f) for f in F]; uv_all += UV; off += len(V)
        kinds.append((p.kind, len(V)))
    V = np.vstack(verts_all)
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], faces_all); me.update()
    uvl = me.uv_layers.new(name='UVMap'); flat = [c for f in uv_all for c in f]
    uvl.data.foreach_set('uv', np.array(flat, dtype=np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    def attr(nm, typ, arr, size):
        a = me.attributes.new(nm, typ, 'POINT'); key = 'vector' if typ == 'FLOAT_VECTOR' else ('color' if typ == 'FLOAT_COLOR' else 'value')
        a.data.foreach_set(key, np.ascontiguousarray(arr, dtype=np.float32).ravel())
    C = np.vstack(col_all); G = np.concatenate(gl_all)
    attr('Col', 'FLOAT_COLOR', np.hstack([C, np.ones((len(C), 1))]), 4)
    attr('Gloss', 'FLOAT_COLOR', np.stack([G, G, G, np.ones_like(G)], 1), 4)
    attr('rigA', 'FLOAT_VECTOR', np.vstack(rig_all), 3)
    attr('piv', 'FLOAT_VECTOR', np.vstack(piv_all), 3)
    attr('piv2', 'FLOAT_VECTOR', np.vstack(piv2_all), 3)
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob)
    return ob

def vertex_normals(V, F):
    N = np.zeros_like(V)
    tri = []
    for f in F:
        if len(f) == 4: tri += [(f[0], f[1], f[2]), (f[0], f[2], f[3])]
        else: tri.append(f)
    T = np.array(tri); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3): np.add.at(N, T[:, k], fn)
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    return N

# ------------------------------------------------------------------ hairs (strands placed along surface normals, combed)
def make_hairs(parts_hi, queen=False):
    strands = []   # list of (points[K,3], width0, rig(3), piv, piv2)
    K = 3
    def comb_dir(p, P, N):
        k = p.kind
        if k in ('leg', 'tarsus', 'antenna'):
            # distal along the segment
            d = p.grid[-1].mean(0) - p.grid[0].mean(0); d /= np.linalg.norm(d) + 1e-9
            return np.tile(d, (len(P), 1))
        return np.tile(np.array([0, -1.0, 0.25]), (len(P), 1))   # body: backward and a little up
    zones = {'head': (520, 0.016, 0.03, 0.5), 'meso': (480, 0.018, 0.034, 0.6), 'waist': (90, 0.02, 0.034, 0.65), 'gaster': (1100, 0.02, 0.038, 0.5),
             'leg': (25, 0.01, 0.02, 0.35), 'tarsus': (6, 0.006, 0.012, 0.3), 'antenna': (5, 0.004, 0.008, 0.15), 'mandible': (20, 0.008, 0.016, 0.4), 'clypeus': (20, 0.012, 0.022, 0.5)}
    for p in parts_hi:
        if p.kind not in zones: continue
        cnt, l0, l1, erect = zones[p.kind]
        G = p.grid; nr, nc = G.shape[:2]
        dt = np.linalg.norm(np.gradient(G, axis=0), axis=2); dth = np.linalg.norm(np.gradient(G, axis=1), axis=2)
        area = (dt * dth).ravel(); pr = area / area.sum()
        # density: total count for the part scales with area for big parts; fixed per segment for limbs
        idx = RNG.choice(len(pr), size=cnt, p=pr)
        V = G.reshape(-1, 3); Nn = vertex_normals(*p.mesh_data()[:2])[:nr * nc]
        P0 = V[idx]; N0 = Nn[idx]
        if p.kind == 'head':   # keep the head's underside for the psammophore and dorsum sparser near the eyes
            keep = (P0[:, 2] > 0.2) | (RNG.random(len(P0)) < 0.3); P0, N0, idx = P0[keep], N0[keep], idx[keep]
        C = comb_dir(p, P0, N0)
        for i in range(len(P0)):
            n0 = N0[i]; c = C[i] - n0 * np.dot(C[i], n0); c /= np.linalg.norm(c) + 1e-9
            L = (l0 + (l1 - l0) * RNG.random()) * (1.0 + 0.7 * (n0[2] < -0.3)); e = erect * (0.7 + 0.6 * RNG.random())
            d = n0 * e + c * (1 - e); d /= np.linalg.norm(d)
            pts = [P0[i] - n0 * 0.0015]; cur = pts[0].copy()
            for s in range(K - 1):
                d = d + c * 0.22 + RNG.normal(0, 0.06, 3); d /= np.linalg.norm(d)   # curve over toward the comb direction
                cur = cur + d * L / (K - 1); pts.append(cur.copy())
            W = p.wfun(np.array(pts[:1]))[0] if p.wfun is not None else p.rig[1]
            strands.append((np.array(pts), 0.0009 if p.kind not in ('antenna', 'tarsus', 'leg') else 0.0006, (p.rig[0], W, p.rig[2]), p.piv, p.piv2))
    # psammophore: basket of long J-shaped hairs under the head (and the mandible bases)
    head = [p for p in parts_hi if p.kind == 'head'][0]
    for i in range(150 if not queen else 160):
        u = RNG.random(); a = (RNG.random() - 0.5) * 2
        root = np.array([a * 0.115 * (1 - 0.3 * u), 0.33 + u * 0.22, 0.0])
        # find the head underside height at (x, y) from the grid
        G = head.grid.reshape(-1, 3); m = (G[:, 2] < 0.20)
        j = np.argmin(np.sum((G[m][:, :2] - root[:2]) ** 2, 1)); root = G[m][j].copy()
        L = 0.085 + 0.045 * RNG.random() * (0.6 + 0.4 * u)
        pts = [root + np.array([0, 0, 0.002])]; d = np.array([a * 0.15, 0.12, -1.0]); d /= np.linalg.norm(d)
        for s in range(4):
            t = (s + 1) / 4
            d = d * (1 - 0.55 * t) + np.array([0, 1.0, 0.25]) * 0.55 * t; d /= np.linalg.norm(d)   # J-curve: down, then forward and up
            pts.append(pts[-1] + d * L / 4)
        strands.append((np.array(pts), 0.0011, (8, 0, 0), np.array([0, 0.30, 0.245]), np.zeros(3)))
    return strands

def qdeform(co, body):
    """Queen reshaping shared by her mesh and her hair: swollen gaster, heavier mesosoma (game-mesh space, Blender axes)."""
    co = co.copy(); gas = body & (co[:, 1] < -0.27); meso = body & (co[:, 1] > -0.095) & (co[:, 1] < 0.32)
    c0 = np.array([0, -0.27, 0.242]); s_ = co[gas] - c0; s_[:, 1] *= 1.42; s_[:, 0] *= 1.3; s_[:, 2] *= 1.3; co[gas] = c0 + s_
    m = co[meso]; m[:, 2] = 0.19 + (m[:, 2] - 0.19) * (1 + 0.24 * ss(0.17, 0.3, m[:, 2])); m[:, 0] *= 1.14; co[meso] = m
    return co

def queen_hairs(strands):
    out = []
    for pts, w, rig, piv, piv2 in strands:
        if rig[0] < -0.5: pts = qdeform(pts, np.ones(len(pts), bool))
        out.append((pts, w, rig, piv, piv2))
    return out

def hair_curves(strands, name):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.0009; cu.bevel_resolution = 1
    for pts, w, *_ in strands:
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            sp.points[i].co = (p[0], p[1], p[2], 1); sp.points[i].radius = (w / 0.0018) * (1 - 0.85 * i / (len(pts) - 1))
    ob = bpy.data.objects.new(name, cu); scene.collection.objects.link(ob); return ob

# ------------------------------------------------------------------ export (game axes, custom binary)
def to_game(a): return np.stack([-a[:, 0], a[:, 2], a[:, 1]], 1)

def write_bin(path, attrs, index):
    hdr = {'v': int(len(attrs[0][1])), 'attrs': [[n, int(a.shape[1])] for n, a in attrs], 'index': 'u16' if index.max() < 65536 else 'u32', 'icount': int(len(index))}
    js = json.dumps(hdr).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    with open(path, 'wb') as f:
        f.write(b'LIVM'); f.write(struct.pack('<I', len(js))); f.write(js)
        for n, a in attrs: f.write(np.ascontiguousarray(a, dtype=np.float32).tobytes())
        f.write(np.ascontiguousarray(index, dtype=np.uint16 if hdr['index'] == 'u16' else np.uint32).tobytes())
    log('wrote', os.path.basename(path), hdr['v'], 'verts', len(index) // 3, 'tris', os.path.getsize(path) // 1024, 'KB')

def export_mesh(ob, path, extra_color=False):
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); me = ev.to_mesh()
    me.calc_loop_triangles()
    nv = len(me.vertices)
    co = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    nrm = np.zeros(nv * 3, np.float32); me.vertex_normals.foreach_get('vector', nrm); nrm = nrm.reshape(-1, 3)
    def pa(nm, size, key='vector'):
        a = np.zeros(nv * size, np.float32); me.attributes[nm].data.foreach_get(key, a); return a.reshape(-1, size)
    rig, piv, piv2 = pa('rigA', 3), pa('piv', 3), pa('piv2', 3)
    col = pa('Tint', 4, 'color')[:, :3] if extra_color and 'Tint' in me.attributes else None
    nt = len(me.loop_triangles); tl = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl)
    lv = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    key = np.stack([lv[tl], np.round(uv[tl, 0] * 8192), np.round(uv[tl, 1] * 8192)], 1).astype(np.int64)
    uniq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
    first = np.zeros(len(uniq), np.int64); first[inv] = np.arange(len(inv))
    vi = lv[tl][first]; uvo = uv[tl][first]
    attrs = [('position', to_game(co[vi])), ('normal', to_game(nrm[vi])), ('uv', uvo), ('aRig', rig[vi]), ('aPivot', to_game(piv[vi])), ('aPivot2', to_game(piv2[vi]))]
    if col is not None: attrs.append(('color', col[vi]))
    write_bin(path, attrs, inv.astype(np.int64))
    ev.to_mesh_clear()
    return nt

def export_hairs(strands, path):
    P, TG, H, RG, PV, PV2, IDX = [], [], [], [], [], [], []
    for si, (pts, w, rig, piv, piv2) in enumerate(strands):
        K = len(pts); base = len(P)
        seed = RNG.random()
        for i in range(K):
            t = pts[min(i + 1, K - 1)] - pts[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-9
            for side in (-1, 1):
                P.append(pts[i]); TG.append(t); H.append((side, i / (K - 1), w, seed)); RG.append(rig); PV.append(piv); PV2.append(piv2)
        for i in range(K - 1):
            a = base + i * 2; IDX += [a, a + 1, a + 3, a, a + 3, a + 2]
    A = lambda x: np.array(x, np.float32)
    write_bin(path, [('position', to_game(A(P))), ('aTan', to_game(A(TG))), ('aHair', A(H)), ('aRig', A(RG)), ('aPivot', to_game(A(PV))), ('aPivot2', to_game(A(PV2)))], np.array(IDX))

# ------------------------------------------------------------------ bake
def setup_cycles(samples):
    scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    if scene.world is None: scene.world = bpy.data.worlds.new('W')
    scene.world.light_settings.distance = 0.06

def attr_material(name, attr_name, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    bs = nt.nodes['Principled BSDF']; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = attr_name
    nt.links.new(at.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = rough
    return m

def bake_target(ob, img):
    m = bpy.data.materials.new('bake_' + img.name); m.use_nodes = True; nt = m.node_tree
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
    ob.data.materials.clear(); ob.data.materials.append(m)

def select_only(*obs, active=None):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or obs[0]

def build_and_bake():
    log('building parts')
    hiP = build_parts('hi'); loP = build_parts('lo'); l2P = build_parts('l2')
    HI = make_object('ANT_HI', hiP, 'hi', True); log('hi verts', len(HI.data.vertices))
    LO = make_object('ANT_LO', loP, 'lo', False); log('lo verts', len(LO.data.vertices), 'polys', len(LO.data.polygons))
    L2 = make_object('ANT_L2', l2P, 'l2', False)
    # UV atlas for the game mesh: keep the lofts' own unwraps (seams underneath), pack by world area
    for ob in (LO, L2):
        select_only(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        if ob is LO: bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004, scale_to_bounds=False)
        else: bpy.ops.uv.pack_islands(rotate=True, margin=0.01)
        bpy.ops.object.mode_set(mode='OBJECT')
    # AO on the high mesh into a colour attribute (vertex bake), then albedo*AO for the colour bake
    setup_cycles(48 if not FAST else 8)
    aoA = HI.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
    HI.data.color_attributes.active_color = aoA
    HI.data.materials.append(attr_material('hiAO', 'Col'))
    LO.hide_render = True; L2.hide_render = True
    select_only(HI); log('baking AO to vertices')
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    nv = len(HI.data.vertices)
    ao = np.zeros(nv * 4, np.float32); HI.data.attributes['AO'].data.foreach_get('color', ao); ao = ao.reshape(-1, 4)[:, 0]
    col = np.zeros(nv * 4, np.float32); HI.data.attributes['Col'].data.foreach_get('color', col); col = col.reshape(-1, 4)
    aoS = 0.35 + 0.65 * ao ** 0.8
    bakeC = col.copy(); bakeC[:, :3] *= aoS[:, None]
    bc = HI.data.attributes.new('BakeCol', 'FLOAT_COLOR', 'POINT'); bc.data.foreach_set('color', bakeC.ravel())
    LO.hide_render = False
    S_N = 1024 if FAST else 2048; S_C = 1024
    imgN = bpy.data.images.new('ant_nrm', S_N, S_N, alpha=False); imgN.colorspace_settings.name = 'Non-Color'
    imgC = bpy.data.images.new('ant_col', S_C, S_C, alpha=False)
    imgG = bpy.data.images.new('ant_gloss', S_C, S_C, alpha=False); imgG.colorspace_settings.name = 'Non-Color'
    bk = dict(use_selected_to_active=True, cage_extrusion=0.006, max_ray_distance=0.014, margin=10)
    scene.cycles.samples = 1
    HI.data.materials.clear(); HI.data.materials.append(attr_material('hiCol', 'BakeCol'))
    select_only(HI, LO, active=LO)
    bake_target(LO, imgN); log('baking normal'); bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', **bk)
    bake_target(LO, imgC); log('baking colour'); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, **bk)
    HI.data.materials.clear(); HI.data.materials.append(attr_material('hiGl', 'Gloss'))
    bake_target(LO, imgG); log('baking gloss'); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, **bk)
    # pack: RGB = albedo*AO (sRGB), A = gloss
    c = np.array(imgC.pixels[:]).reshape(S_C, S_C, 4); gl = np.array(imgG.pixels[:]).reshape(S_C, S_C, 4)
    out = bpy.data.images.new('ant_cg', S_C, S_C, alpha=True)
    c[..., 3] = gl[..., 0]; out.pixels[:] = c.ravel()
    save_png(out, os.path.join(OUT, 'ant_col.png'), alpha=True)
    save_png(imgN, os.path.join(OUT, 'ant_nrm.png'))
    # L2: borrow UVs from the nearest point on the game mesh so it can share the colour atlas
    transfer_uv(LO, L2)
    return HI, LO, L2, hiP

def save_png(img, path, alpha=False):
    img.filepath_raw = path; img.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; scene.render.image_settings.compression = 100
    img.save(); log('saved', os.path.basename(path), os.path.getsize(path) // 1024, 'KB')

def transfer_uv(src, dst):
    bm = bmesh.new(); bm.from_mesh(src.data); bm.faces.ensure_lookup_table(); bvh = BVHTree.FromBMesh(bm)
    uvl = bm.loops.layers.uv.active
    me = dst.data; uvd = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            loc, nrm, fi, d = bvh.find_nearest(v)
            f = bm.faces[fi]
            # inverse-distance weights of the face corners
            ws = [1 / ((l.vert.co - loc).length + 1e-5) for l in f.loops]; s = sum(ws)
            u = sum(w * l[uvl].uv.x for w, l in zip(ws, f.loops)) / s; vv = sum(w * l[uvl].uv.y for w, l in zip(ws, f.loops)) / s
            uvd[li].uv = (u, vv)
    bm.free()

def queen_from(LO, hiP):
    """Queen game mesh: the worker's game mesh (same UV atlas) reshaped: heavier mesosoma, swollen gaster, wing scars as tint."""
    q = LO.copy(); q.data = LO.data.copy(); q.name = 'QUEEN'; scene.collection.objects.link(q)
    me = q.data; nv = len(me.vertices)
    co = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    rig = np.zeros(nv * 3, np.float32); me.attributes['rigA'].data.foreach_get('vector', rig); rig = rig.reshape(-1, 3)
    piv = np.zeros(nv * 3, np.float32); me.attributes['piv'].data.foreach_get('vector', piv); piv = piv.reshape(-1, 3)
    piv2 = np.zeros(nv * 3, np.float32); me.attributes['piv2'].data.foreach_get('vector', piv2); piv2 = piv2.reshape(-1, 3)
    body = rig[:, 0] < -0.5; gas = body & (co[:, 1] < -0.27); meso = body & (co[:, 1] > -0.095) & (co[:, 1] < 0.32)
    c0 = np.array([0, -0.27, 0.242])
    s = co[gas] - c0; s[:, 1] *= 1.42; s[:, 0] *= 1.3; s[:, 2] *= 1.3; co[gas] = c0 + s
    m = co[meso]; m[:, 2] = 0.19 + (m[:, 2] - 0.19) * (1 + 0.24 * ss(0.17, 0.3, m[:, 2])); m[:, 0] *= 1.14; co[meso] = m
    # legs a little sturdier, set slightly wider; tint array marks wing-scar sclerites
    tint = np.ones((nv, 4), np.float32)
    for s_ in (1, -1):
        for yy, zz in ((0.13, 0.40), (0.04, 0.375)):
            d = np.sqrt(((co[:, 0] - s_ * 0.075) / 0.026) ** 2 + ((co[:, 1] - yy) / 0.034) ** 2 + ((co[:, 2] - zz) / 0.03) ** 2)
            k = np.clip(1.4 - d, 0, 1) * meso; tint[:, :3] *= (1 - 0.7 * k)[:, None]
            co += (np.clip(1 - d, 0, 1) * meso * 0.006)[:, None] * np.array([s_, 0, 1])
    me.vertices.foreach_set('co', co.ravel()); me.update()
    a = me.attributes.new('Tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', tint.ravel())
    return q

def decimated(LO, ratio, name):
    d = LO.copy(); d.data = LO.data.copy(); d.name = name; scene.collection.objects.link(d)
    mod = d.modifiers.new('dec', 'DECIMATE'); mod.ratio = ratio; mod.use_collapse_triangulate = True
    return d

# ------------------------------------------------------------------ reference render
def reference_render(HI, strands, path, cam_loc, cam_look, lens=55):
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 64 if not FAST else 16; scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1280, 800
    scene.view_settings.view_transform = 'Filmic' if 'Filmic' in [x.identifier for x in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'AgX'
    m = bpy.data.materials.new('chitin'); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Col'; nt.links.new(at.outputs['Color'], bs.inputs['Base Color'])
    gl = nt.nodes.new('ShaderNodeAttribute'); gl.attribute_name = 'Gloss'
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 0.85; nt.links.new(gl.outputs['Fac'], inv.inputs[1])
    nt.links.new(inv.outputs[0], bs.inputs['Roughness'])
    bs.inputs['Coat Weight'].default_value = 0.6; bs.inputs['Coat Roughness'].default_value = 0.2
    bs.inputs['Subsurface Weight'].default_value = 0.05; bs.inputs['Subsurface Radius'].default_value = (0.01, 0.003, 0.001)
    HI.data.materials.clear(); HI.data.materials.append(m)
    hc = hair_curves(strands, 'HAIR')
    hm = bpy.data.materials.new('hair'); hm.use_nodes = True; hb = hm.node_tree.nodes['Principled BSDF']
    hb.inputs['Base Color'].default_value = (0.75, 0.5, 0.2, 1); hb.inputs['Roughness'].default_value = 0.35
    hb.inputs['Transmission Weight'].default_value = 0.3
    hc.data.materials.append(hm)
    # ground: pale sand plane
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0)); gp = bpy.context.active_object
    gm = bpy.data.materials.new('sand'); gm.use_nodes = True; gb = gm.node_tree.nodes['Principled BSDF']
    nz = gm.node_tree.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60
    ramp = gm.node_tree.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (0.45, 0.33, 0.24, 1); ramp.color_ramp.elements[1].color = (0.7, 0.56, 0.42, 1)
    gm.node_tree.links.new(nz.outputs['Fac'], ramp.inputs['Fac']); gm.node_tree.links.new(ramp.outputs['Color'], gb.inputs['Base Color']); gb.inputs['Roughness'].default_value = 0.9
    gp.data.materials.append(gm)
    # lights: warm low sun + sky fill
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.5; sun.color = (1.0, 0.88, 0.72); sun.angle = 0.05
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so); so.rotation_euler = (math.radians(58), 0, math.radians(-130))
    scene.world.use_nodes = True; bg = scene.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.42, 0.55, 0.75, 1); bg.inputs['Strength'].default_value = 0.9
    cam = bpy.data.cameras.new('cam'); cam.lens = lens; cam.dof.use_dof = False
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co); scene.camera = co
    co.location = cam_loc; d = Vector(cam_look) - Vector(cam_loc); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = path; scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGB'
    for o in scene.objects:
        if o.name.startswith('ANT_LO') or o.name.startswith('ANT_L2') or o.name in ('QUEEN', 'LOD1', 'LOD2'): o.hide_render = True
    log('rendering', path); bpy.ops.render.render(write_still=True); log('render done')

# ------------------------------------------------------------------ main
HI, LO, L2, hiP = build_and_bake()
n0 = export_mesh(LO, os.path.join(OUT, 'ant_lod0.bin'))
LOD1 = decimated(LO, 3200 / n0, 'LOD1'); export_mesh(LOD1, os.path.join(OUT, 'ant_lod1.bin'))
export_mesh(L2, os.path.join(OUT, 'ant_lod2.bin'))
Q = queen_from(LO, hiP); export_mesh(Q, os.path.join(OUT, 'queen_lod0.bin'), extra_color=True)
strands = make_hairs(hiP); export_hairs(strands, os.path.join(OUT, 'ant_hair.bin')); log('hair strands', len(strands))
if RENDER:
    reference_render(HI, strands, os.path.join(SHOTS, 'cycles_ref_front.png'), (0.7, 1.55, 0.36), (0, 0.42, 0.26), 62)
log('done')

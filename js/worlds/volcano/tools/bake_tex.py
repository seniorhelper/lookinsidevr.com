# Volcano world: bake the tileable lava-crust (original, procedural) and rock texture sets (from CC0 scans). No downloads.
#   python js/worlds/volcano/tools/bake_tex.py <repo root>
# Needs numpy + Pillow. Writes assets/volcano/crust_a.png, crust_n.png and {basalt,cinder,flows}_{a,n}.webp
#   crust_a: R = distance to the nearest plate seam (0 on the seam, 1 = 4 % of the tile inside the plate), G = plate id, B = skin height
#   crust_n: RG = tangent normal of the wrinkled skin (x, y), B = tileable smooth noise (used for warps and the heat field)
import sys, os, numpy as np
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'volcano'); os.makedirs(OUT, exist_ok=True)
S = 1024
rs = np.random.RandomState(1150)
yy, xx = np.meshgrid(np.arange(S) / S, np.arange(S) / S, indexing='ij')

def pnoise(P, seed):
    """periodic value noise, P cells per tile, smooth interpolation, range 0..1"""
    g = np.random.RandomState(seed).rand(P, P)
    u = xx * P; v = yy * P; xi = np.floor(u).astype(int) % P; yi = np.floor(v).astype(int) % P
    xf = u - np.floor(u); yf = v - np.floor(v); xf = xf * xf * xf * (xf * (xf * 6 - 15) + 10); yf = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    x1 = (xi + 1) % P; y1 = (yi + 1) % P
    return (g[yi, xi] * (1 - xf) + g[yi, x1] * xf) * (1 - yf) + (g[y1, xi] * (1 - xf) + g[y1, x1] * xf) * yf

def fbm(P, oct, seed, gain=0.5):
    s = np.zeros((S, S)); a = 1.0; n = 0.0
    for o in range(oct): s += a * pnoise(P << o, seed + o * 17); n += a; a *= gain
    return s / n

def vnoise(u, v):
    """non-periodic value noise of arbitrary coordinates (used inside plates, where the tile seam never shows)"""
    xi = np.floor(u); yi = np.floor(v); xf = u - xi; yf = v - yi; xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf)
    def hsh(x, y): return np.modf(np.sin(x * 127.1 + y * 311.7) * 43758.5453)[0] % 1.0
    return (hsh(xi, yi) * (1 - xf) + hsh(xi + 1, yi) * xf) * (1 - yf) + (hsh(xi, yi + 1) * (1 - xf) + hsh(xi + 1, yi + 1) * xf) * yf

def wrapd(d): return d - np.round(d)          # shortest signed distance on the unit torus

def normal_from(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    l = np.sqrt(dx * dx + dy * dy + 1)
    return -dx / l, -dy / l, 1 / l

def blur(a, r):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum(); out = a
    for ax in (0, 1):
        acc = np.zeros_like(out)
        for i, w in enumerate(k): acc += w * np.roll(out, i - 3 * r, ax)
        out = acc
    return out

def save(name, r, g, b):
    a = np.stack([np.clip(c, 0, 1) for c in (r, g, b)], -1); Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name), optimize=True)
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

def voronoi(px, py, sx, sy, w):
    """additively weighted toroidal Voronoi: returns f1, f2 (weighted distances) and the index of the nearest seed"""
    f1 = np.empty((S, S)); f2 = np.empty((S, S)); idx = np.empty((S, S), int)
    for r0 in range(0, S, 32):
        dx = wrapd(px[r0:r0 + 32, :, None] - sx[None, None, :]); dy = wrapd(py[r0:r0 + 32, :, None] - sy[None, None, :])
        d = np.sqrt(dx * dx + dy * dy) - w[None, None, :]
        i1 = np.argmin(d, -1); idx[r0:r0 + 32] = i1; part = np.partition(d, 1, -1); f1[r0:r0 + 32] = part[..., 0]; f2[r0:r0 + 32] = part[..., 1]
    return f1, f2, idx

# ------------------------------------------------------------------ lava crust plates
def crust():
    # seeds: variable-density dart throwing (big rafts beside fields of small broken plates), plus small plates strung along two rifts
    dens = fbm(2, 2, 5)
    sx, sy, sr = [], [], []
    for _ in range(6000):
        x, y = rs.rand(), rs.rand(); k = dens[int(y * S), int(x * S)]
        rad = 0.07 + 0.36 * np.clip((k - 0.36) * 3.0, 0, 1) ** 1.3
        if all(np.hypot(wrapd(x - a), wrapd(y - b)) > 0.5 * (rad + c) for a, b, c in zip(sx, sy, sr)): sx.append(x); sy.append(y); sr.append(rad)
    for (x0, y0, ang) in ((0.2, 0.3, 0.5), (0.7, 0.8, 2.1)):
        for i in range(9):
            t = i / 9; x = (x0 + np.cos(ang) * t * 0.6 + 0.04 * np.sin(t * 9) + rs.randn() * 0.012) % 1; y = (y0 + np.sin(ang) * t * 0.6 + 0.04 * np.cos(t * 7) + rs.randn() * 0.012) % 1
            sx.append(x); sy.append(y); sr.append(0.03)
    sx, sy, sr = np.array(sx), np.array(sy), np.array(sr); n = len(sx); print('plates', n)
    w = (sr - sr.mean()) * 0.42 + rs.randn(n) * 0.012
    # warped lookup: wiggly, torn edges instead of straight Voronoi lines
    wx = xx + (fbm(3, 3, 11) - 0.5) * 0.17 + (fbm(12, 3, 12) - 0.5) * 0.05 + (fbm(48, 2, 15) - 0.5) * 0.012
    wy = yy + (fbm(3, 3, 13) - 0.5) * 0.17 + (fbm(12, 3, 14) - 0.5) * 0.05 + (fbm(48, 2, 16) - 0.5) * 0.012
    f1, f2, idx = voronoi(wx, wy, sx, sy, w)
    edge = (f2 - f1) * 0.5
    sdf = np.clip(edge / 0.04, 0, 1)
    heal = np.clip((fbm(6, 3, 17) - 0.47) * 7, 0, 1)                          # long stretches of seam have welded shut
    sdf = np.clip(sdf + heal * 0.55 * (1 - sdf), 0, 1)
    pinch = fbm(17, 2, 18); sdf = np.clip(sdf * (0.45 + 1.5 * pinch), 0, 1)    # and the open ones pinch and widen
    pid = rs.rand(n)[idx]
    # per plate: ropy pahoehoe folds (curved, piled toward the downstream edge), a slight tilt, a thick upturned lip
    dxp = wrapd(wx - sx[idx]); dyp = wrapd(wy - sy[idx]); ang = (rs.rand(n) * 6.283)[idx]
    a = dxp * np.cos(ang) + dyp * np.sin(ang); b = -dxp * np.sin(ang) + dyp * np.cos(ang); size = sr[idx]
    # fine wrinkled skin: short crinkles across the flow (ridged noise stretched along the plate's own axis), never long contours
    off = (rs.rand(n) * 500)[idx]
    wr = 1 - np.abs(vnoise(a * 260 + off, b * 70 + off * 0.7) * 2 - 1); wr2 = 1 - np.abs(vnoise(a * 520 - off, b * 150 + off) * 2 - 1)
    crinkle = (wr ** 3 * 0.65 + wr2 ** 3 * 0.35) * np.clip(vnoise(a * 40 + off, b * 40) * 1.6 - 0.2, 0.25, 1)
    # ropy folds only as short arcs piled against the downstream lip, broken up by noise
    ropy = (rs.rand(n) ** 0.6)[idx]; curv = (2 + rs.rand(n) * 7)[idx] / np.maximum(size, 0.03)
    phase = (a + curv * b * b * 0.5 + (fbm(9, 2, 19) - 0.5) * 0.06) * (190 + 130 * ropy)
    lipband = np.clip((a / np.maximum(size, 0.03) + 0.35) * 2, 0, 1) * np.clip(sdf * 6, 0, 1)
    ropes = (0.5 + 0.5 * np.sin(phase)) ** 1.5 * lipband * ropy * np.clip((vnoise(a * 30 + off, b * 13) - 0.3) * 3, 0, 1)
    # vesicles (gas pits, some with a raised rim) and a few blisters, some burst open
    ves = np.zeros((S, S))
    for k in range(9000):
        cx, cy, rr = rs.randint(S), rs.randint(S), 1.2 + rs.rand() ** 2 * 3.2
        R = int(rr * 2) + 2; ys_, xs_ = np.mgrid[-R:R + 1, -R:R + 1]; d = np.hypot(xs_, ys_) / rr
        ves[np.ix_((cy + np.arange(-R, R + 1)) % S, (cx + np.arange(-R, R + 1)) % S)] += -np.clip(1 - d * d, 0, 1) * 0.9 + 0.25 * np.exp(-((d - 1.15) / 0.25) ** 2)
    for k in range(700):
        cx, cy, rr = rs.randint(S), rs.randint(S), 3 + rs.rand() * 6
        R = int(rr * 1.5) + 2; ys_, xs_ = np.mgrid[-R:R + 1, -R:R + 1]; d = np.hypot(xs_, ys_) / rr
        bl = np.sqrt(np.clip(1 - d * d, 0, 1)) * 0.6 - (rs.rand() < 0.35) * np.clip(1 - (d / 0.45) ** 2, 0, 1) * 0.9
        ves[np.ix_((cy + np.arange(-R, R + 1)) % S, (cx + np.arange(-R, R + 1)) % S)] += bl
    ves *= np.clip(sdf * 4, 0, 1)
    tilt = (a / np.maximum(size, 0.03)) * (rs.rand(n) * 0.5)[idx]
    lip = np.exp(-((sdf - 0.22) / 0.14) ** 2) * 0.55 * (0.5 + pid)
    seam = -1.1 * (1 - np.clip(sdf / 0.1, 0, 1)) ** 2
    # cooling cracks inside plates (fine polygons) and gritty skin
    cs = 28; cx = (np.arange(cs)[None, :] + 0.5 + (rs.rand(cs, cs) - 0.5) * 0.8) / cs; cy = (np.arange(cs)[:, None] + 0.5 + (rs.rand(cs, cs) - 0.5) * 0.8) / cs
    g1, g2, _ = voronoi(wx + (fbm(20, 2, 31) - 0.5) * 0.01, wy + (fbm(20, 2, 32) - 0.5) * 0.01, cx.ravel(), cy.ravel(), np.zeros(cs * cs))
    fine = np.clip((g2 - g1) / 0.004, 0, 1); fineK = (fbm(4, 2, 41) > 0.5) * np.clip((sdf - 0.3) * 3, 0, 1)
    grit = fbm(48, 3, 51) - 0.5
    h = 0.5 + 0.07 * crinkle + 0.12 * ropes + 0.1 * tilt + 0.2 * lip + 0.3 * seam - 0.12 * (1 - fine) * fineK + 0.05 * grit + 0.1 * (fbm(8, 2, 61) - 0.5) + 0.12 * ves
    h = np.clip(h, 0, 1)
    nx, ny, _ = normal_from(blur(h, 1), 5.5 * S / 1024 * 4)
    save('crust_a.png', sdf, pid, h)
    save('crust_n.png', nx * 0.5 + 0.5, ny * 0.5 + 0.5, fbm(4, 5, 71))

# ------------------------------------------------------------------ rock sets from CC0 scans already on the site
# Sources: the cave ride's scans in assets/cave (CC0, see js/worlds/volcano/ASSET-CREDITS.md). Re-graded here to fresh
# basalt, cinder and jointed flow walls. <set>_a.webp: albedo. <set>_n.webp: RG = normal x/y, B = occlusion (1 = open).
def scan(n, ch):
    im = Image.open(os.path.join(ROOT, 'assets', 'cave', 'l%d_%s.webp' % (n, ch))).convert('RGB').resize((S, S), Image.LANCZOS)
    return np.asarray(im).astype(np.float64) / 255

def grade(a, base, contrast, tint_var, tv_col):
    lum = a @ np.array([0.3, 0.55, 0.15]); lum = (lum - lum.mean()) / (lum.std() + 1e-5)
    v = np.clip(base * np.exp(lum * contrast), 0.015, 0.72)
    col = v[..., None] * np.array([1.0, 0.975, 0.955])
    k = np.clip((fbm(3, 4, 303) - 0.52) * 5, 0, 1)[..., None] * tint_var          # weathered / oxidised patches
    return col * (1 - k) + k * col * np.array(tv_col), lum

def occl(h):
    h = (h - h.mean()) / (h.std() + 1e-5)
    wide = h - (blur_fft(h, 24)); near = h - blur_fft(h, 5)
    return np.clip(0.82 + wide * 0.22 + near * 0.35, 0.08, 1)

def blur_fft(a, r):
    fy = np.fft.fftfreq(S)[:, None]; fx = np.fft.rfftfreq(S)[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)), s=(S, S))

def webp(name, a, q):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, name), quality=q, method=6)
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

def rockset(name, a, n, h, base, contrast, ns, tint=0.3, tvc=(1.18, 0.93, 0.8), pits=0.0):
    col, lum = grade(a, base, contrast, tint, tvc)
    ao = occl(h); nx = (n[..., 0] - 0.5) * ns; ny = (n[..., 1] - 0.5) * ns
    if pits:                                                                      # gas pits: scoriaceous basalt is full of holes
        r2 = np.random.RandomState(5); ph = np.zeros((S, S))
        for k in range(int(pits)):
            cx, cy, rr = r2.randint(S), r2.randint(S), 1.6 + r2.rand() ** 3 * 6
            R = int(rr) + 2; ys_, xs_ = np.mgrid[-R:R + 1, -R:R + 1]; d = np.hypot(xs_, ys_) / rr
            ix = np.ix_((cy + np.arange(-R, R + 1)) % S, (cx + np.arange(-R, R + 1)) % S); ph[ix] = np.minimum(ph[ix], -np.clip(1 - d * d, 0, 1))
        ph *= np.clip(fbm(5, 3, 311) * 3 - 1.1, 0, 1)
        px, py, _ = normal_from(blur_fft(ph, 0.8), 2.2)
        nx = nx + px * 0.6; ny = ny - py * 0.6
        ao = ao * (1 + 0.5 * ph); col = col * (1 + 0.45 * ph)[..., None]
    col = col * (0.55 + 0.45 * ao)[..., None] * 1.12
    webp(name + '_a.webp', col, 86)
    webp(name + '_n.webp', np.stack([0.5 + nx, 0.5 + ny, ao], -1), 92)

def rocks():
    # dense to scoriaceous basalt (Rock 048)
    a0, n0 = scan(0, 'a'), scan(0, 'n')
    rockset('basalt', a0, n0, n0[..., 2], 0.205, 0.25, 1.35, tint=0.22, pits=5200)
    # cinder / scoria ground (Brown Mud Rocks 01)
    a2, n2 = scan(2, 'a'), scan(2, 'n')
    rockset('cinder', a2, n2, n2[..., 2], 0.195, 0.36, 1.2, tint=0.18)
    # jointed lava flows in a wall (Rock 023), broken up with the rough rock so the layers never read as stripes
    a4, n4 = scan(4, 'a'), scan(4, 'n')
    m = np.clip((fbm(4, 3, 331) - 0.5) * 5 + 0.3, 0, 1)[..., None]
    lum = lambda x: (x - x.mean()) / (x.std() + 1e-5) * 0.16 + 0.55
    rl = lambda x: np.roll(x, (211, 387), (0, 1))
    wa = lum(a4) * (1 - m) + lum(rl(a0)) * m; wn = n4 * (1 - m) + rl(n0) * m; wh = n4[..., 2] * (1 - m[..., 0]) + rl(n0)[..., 2] * m[..., 0]
    rockset('flows', wa, wn, wh, 0.185, 0.34, 1.4, tint=0.35, tvc=(1.3, 0.9, 0.72))

which = sys.argv[2] if len(sys.argv) > 2 else 'all'
if which in ('all', 'crust'): crust()
if which in ('all', 'rocks'): rocks()

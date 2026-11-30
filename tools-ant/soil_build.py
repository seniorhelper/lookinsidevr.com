# Tileable packed nest soil for the ant world (sandy loam seen at ant scale), built as a height field in numpy.
# Layers, bottom to top: compacted damp matrix -> half-buried sand grains of mixed minerals (most with a clay film) ->
# loose crumbs and aggregates -> rounded pellets the ants carry -> a few small pebbles -> root hairs -> mandible scrapes.
# Occlusion is computed from the height field at three scales, so crumbs sit in soft contact shadow instead of on a flat print.
# Output: assets/ant/soil_a.png (RGB albedo*AO, A height) and soil_n.png (RGB tangent normal, A gloss), 1024 px.
# One tile is about 1.8 m in the scene (about 9 mm of real soil). Original, generated data only.
# Run: python tools-ant/soil_build.py <repo_root>     (needs numpy + Pillow; no Blender needed for this set)
import sys, os, math, numpy as np
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'ant'); S = 1024
rng = np.random.default_rng(20261130)
fy, fx = np.meshgrid(np.fft.fftfreq(S), np.fft.fftfreq(S), indexing='ij'); FR = np.hypot(fx, fy)

def fbm(beta, lo=0.0, hi=1.0):
    """periodic noise with a 1/f^beta spectrum between two cut-offs, normalised to 0..1"""
    sp = np.fft.fft2(rng.standard_normal((S, S))); f = np.maximum(FR, 1.0 / S)
    sp *= f ** (-beta / 2) * (FR >= lo / S) * (FR <= hi * 0.5 + (hi >= 1)); n = np.fft.ifft2(sp).real
    n -= n.min(); return n / n.max()
def blur(a, sigma): return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (math.pi * sigma * FR) ** 2)).real
def lin(r, g, b): c = np.array([r, g, b]) / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def enc(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)

# ---- compacted matrix: gentle hollows and rises, fine silt texture, colour drifting between redder and greyer loam
H = fbm(2.6, 2) * 7.0 + fbm(1.6, 20) * 1.6 + fbm(0.6, 90) * 0.7
tone, hue = fbm(2.2, 2), fbm(2.0, 3)
SOIL = lin(110, 86, 66); RED = lin(118, 82, 60); GREY = lin(102, 90, 76)
C = (SOIL[None, None, :] * (1 - hue[..., None]) + (RED * 0.6 + GREY * 0.4)[None, None, :] * hue[..., None]) * (0.78 + 0.44 * tone[..., None])
C *= (0.9 + 0.2 * fbm(0.8, 60))[..., None]
G = np.full((S, S), 0.12); BUMP = fbm(1.2, 12)

def stamp(cx, cy, rx, ry, rot, z_rel, hmax, col, gloss, power=0.5, lumpy=0.0, rim=0.25, ang=0.0):
    """ellipsoid cap; kept where it rises above what is already there (so grains bed into the matrix and into each other)"""
    global H, C, G
    R = int(math.ceil(max(rx, ry) * 1.15)) + 1
    ys, xs = np.mgrid[-R:R + 1, -R:R + 1]; cs, sn = math.cos(rot), math.sin(rot)
    lx, ly = (xs * cs + ys * sn) / rx, (-xs * sn + ys * cs) / ry; d2 = lx * lx + ly * ly
    if ang:                                                  # broken, angular outline instead of a neat ellipse
        th = np.arctan2(ly, lx); p1, p2, p3 = rng.random(3) * 6.283
        d2 = d2 / (1 + ang * (0.5 * np.cos(2 * th + p1) + 0.3 * np.cos(3 * th + p2) + 0.2 * np.cos(5 * th + p3))) ** 2
    iy, ix = (int(cy) + ys) % S, (int(cx) + xs) % S
    prof = np.clip(1 - d2, 0, 1) ** power
    if lumpy: prof = prof * (1 - lumpy + 2 * lumpy * BUMP[(iy * 3 + int(cx)) % S, (ix * 3 + int(cy)) % S])
    base = H[int(cy) % S, int(cx) % S]
    h = base + z_rel + hmax * prof
    m = (d2 < 1) & (h > H[iy, ix])
    if not m.any(): return
    shade = (1 - rim) + rim * np.clip(1 - d2, 0, 1)          # a little soil clings round the foot of every grain
    H[iy[m], ix[m]] = h[m]; C[iy[m], ix[m]] = col[None, :] * shade[m][:, None]; G[iy[m], ix[m]] = gloss

MINERALS = [  # linear albedo, gloss, weight
    (lin(176, 168, 154), 0.62, 9), (lin(198, 192, 180), 0.7, 5),      # quartz, milky quartz
    (lin(178, 134, 112), 0.42, 5), (lin(190, 164, 126), 0.38, 5),     # pink feldspar, cream feldspar
    (lin(52, 48, 46), 0.5, 4), (lin(84, 74, 66), 0.4, 3),             # dark mafic grains
    (lin(160, 100, 58), 0.3, 4), (lin(132, 84, 52), 0.25, 3),         # iron-stained
    (lin(196, 178, 140), 0.9, 1)]                                     # a mica flake now and then
MW = np.array([m[2] for m in MINERALS], float); MW /= MW.sum()

# ---- sand grains, half buried, most of them filmed with clay
for i in range(5200):
    r = 2.6 + rng.random() ** 2.2 * 7.5; k = rng.choice(len(MINERALS), p=MW); col, gl = MINERALS[k][0], MINERALS[k][1]
    dirty = rng.random() ** 0.7 * 0.8; c = col * (1 - dirty) + SOIL * 1.15 * dirty; c = c * (0.85 + rng.random() * 0.3)
    flat = 0.45 if k == 8 else 0.7 + rng.random() * 0.4
    stamp(rng.random() * S, rng.random() * S, r * (1 + rng.random() * 0.5), r, rng.random() * math.pi, -r * (0.25 + rng.random() * 0.4), r * flat, c, gl * (1 - 0.6 * dirty), power=0.5 if k != 8 else 0.2, ang=0.22)
# ---- loose crumbs and aggregates (same soil, drier and paler on top), lumpy
for i in range(1300):
    r = 4 + rng.random() ** 2.2 * 19; t = rng.random()
    c = (SOIL * (1 - t) + RED * t) * (0.9 + rng.random() * 0.5)
    stamp(rng.random() * S, rng.random() * S, r * (1 + rng.random() * 0.4), r, rng.random() * math.pi, -r * 0.15, r * (0.55 + rng.random() * 0.35), c, 0.08, power=0.55, lumpy=0.4, rim=0.35, ang=0.38)
# ---- pellets: the rounded balls of damp soil a digger carries out in her psammophore
for i in range(150):
    r = 8 + rng.random() * 6
    stamp(rng.random() * S, rng.random() * S, r, r * (0.9 + rng.random() * 0.15), rng.random() * math.pi, -r * 0.1, r * 0.95, SOIL * (0.8 + rng.random() * 0.25), 0.22, power=0.5, lumpy=0.12, rim=0.3)
# ---- a few small pebbles bedded in
for i in range(7):
    r = 18 + rng.random() * 20; k = rng.choice([0, 2, 4, 5, 6]); c = MINERALS[k][0] * (0.7 + rng.random() * 0.3) * 0.5 + SOIL * 0.6
    stamp(rng.random() * S, rng.random() * S, r * (1 + rng.random() * 0.5), r, rng.random() * math.pi, -r * 0.45, r * 0.75, c, 0.3, power=0.42, lumpy=0.1, rim=0.3, ang=0.25)
# ---- small grains scattered over everything (the loose top layer)
for i in range(2600):
    r = 1.8 + rng.random() ** 2 * 3.2; k = rng.choice(len(MINERALS), p=MW); dirty = rng.random() * 0.6
    c = MINERALS[k][0] * (1 - dirty) + SOIL * 1.15 * dirty
    stamp(rng.random() * S, rng.random() * S, r * (1 + rng.random() * 0.4), r, rng.random() * math.pi, -r * 0.2, r * 0.8, c * (0.85 + rng.random() * 0.3), MINERALS[k][1] * (1 - 0.5 * dirty), ang=0.2)
# ---- root hairs: pale threads lying on the soil, wandering
ROOTC = lin(150, 124, 92)
for i in range(5):
    x, y, a = rng.random() * S, rng.random() * S, rng.random() * 2 * math.pi; w = 1.1 + rng.random() * 0.9
    for s in range(int(90 + rng.random() * 200)):
        a += rng.normal(0, 0.09); x += math.cos(a) * 1.4; y += math.sin(a) * 1.4
        stamp(x, y, w, w, 0, 0.6, w * 1.3, ROOTC * (0.8 + 0.3 * rng.random()), 0.3, power=0.5, rim=0.1)
        if rng.random() < 0.012:                                   # a side hair
            bx, by, ba = x, y, a + rng.choice([-1, 1]) * (0.7 + rng.random() * 0.6)
            for t in range(int(20 + rng.random() * 50)): ba += rng.normal(0, 0.12); bx += math.cos(ba) * 1.2; by += math.sin(ba) * 1.2; stamp(bx, by, 1.2, 1.2, 0, 0.4, 1.4, ROOTC * 0.9, 0.3, rim=0.1)
# ---- mandible scrapes: short bundles of shallow parallel grooves where a digger worked the wall
for i in range(26):
    x0, y0, a = rng.random() * S, rng.random() * S, rng.random() * math.pi; ln = 26 + rng.random() * 40
    for g in range(3 + int(rng.random() * 3)):
        ox, oy = -math.sin(a) * g * 5.5, math.cos(a) * g * 5.5
        for s in range(int(ln)):
            px, py = int(x0 + ox + math.cos(a) * s) % S, int(y0 + oy + math.sin(a) * s) % S; k = math.sin(math.pi * s / ln)
            ys, xs = np.mgrid[-2:3, -2:3]; H[(py + ys) % S, (px + xs) % S] -= 0.5 * k * np.exp(-(xs * xs + ys * ys) / 2.5)

# ---- occlusion (three scales), normal, packing
occ = np.zeros((S, S))
for sig, wgt in ((2.5, 0.5), (7, 0.45), (20, 0.35)): occ += wgt * np.clip((blur(H, sig) - H) / (sig * 0.9), 0, 1)
ao = np.clip(1 - 0.95 * occ, 0.3, 1.0)
dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * 0.5; dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * 0.5
sl = 0.85; l = np.sqrt((dx * sl) ** 2 + (dy * sl) ** 2 + 1)
nrm = np.stack([-dx * sl / l * 0.5 + 0.5, dy * sl / l * 0.5 + 0.5, 1 / l * 0.5 + 0.5, np.clip(blur(G, 0.7), 0, 1)], -1)
lo, hi = np.percentile(H, 2), np.percentile(H, 98)
alb = np.concatenate([enc(C * ao[..., None]), np.clip((H - lo) / (hi - lo), 0, 1)[..., None]], -1)
def q(a, bits): a = np.clip(a * 255 + 0.5, 0, 255).astype(np.int32); s = 8 - bits; return (((a >> s) << s) + ((1 << s) >> 1) if s else a).clip(0, 255).astype(np.uint8)
A8 = np.concatenate([q(alb[..., :3], 6), q(alb[..., 3:], 8)], -1); N8 = np.concatenate([q(nrm[..., :3], 6), q(nrm[..., 3:], 5)], -1)
Image.fromarray(A8, 'RGBA').save(os.path.join(OUT, 'soil_a.png'), optimize=True)
Image.fromarray(N8, 'RGBA').save(os.path.join(OUT, 'soil_n.png'), optimize=True)
print('soil set written:', [(n, os.path.getsize(os.path.join(OUT, n)) // 1024) for n in ('soil_a.png', 'soil_n.png')], 'mean albedo', (A8[..., :3].reshape(-1, 3).mean(0)).round(1))

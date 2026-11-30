# Volcano world: bake the tileable lava-crust and crater-wall texture sets (original, procedural, no downloads).
#   python js/worlds/volcano/tools/bake_tex.py <repo root>
# Needs numpy + Pillow. Writes assets/volcano/crust_a.png, crust_n.png, wall_a.png, wall_n.png, wall_o.png
#   crust_a: R = distance to the nearest plate seam (0 on the seam, 1 = 4 % of the tile inside the plate), G = plate id, B = skin height
#   crust_n: RG = tangent normal of the wrinkled skin (x, y), B = tileable smooth noise (used for warps and the heat field)
#   wall_a:  albedo of stacked lava flows (dense jointed cores, rubbly clinker tops, baked red soil between flows)
#   wall_n:  tangent normal;  wall_o: R = ambient occlusion, G = roughness, B = joint / crack mask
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
        rad = 0.045 + 0.16 * np.clip((k - 0.3) * 2.2, 0, 1) ** 1.5
        if all(np.hypot(wrapd(x - a), wrapd(y - b)) > 0.5 * (rad + c) for a, b, c in zip(sx, sy, sr)): sx.append(x); sy.append(y); sr.append(rad)
    for (x0, y0, ang) in ((0.2, 0.3, 0.5), (0.7, 0.8, 2.1)):
        for i in range(16):
            t = i / 16; x = (x0 + np.cos(ang) * t * 0.6 + 0.04 * np.sin(t * 9) + rs.randn() * 0.012) % 1; y = (y0 + np.sin(ang) * t * 0.6 + 0.04 * np.cos(t * 7) + rs.randn() * 0.012) % 1
            sx.append(x); sy.append(y); sr.append(0.03)
    sx, sy, sr = np.array(sx), np.array(sy), np.array(sr); n = len(sx); print('plates', n)
    w = (sr - sr.mean()) * 0.35 + rs.randn(n) * 0.006
    # warped lookup: wiggly, torn edges instead of straight Voronoi lines
    wx = xx + (fbm(3, 3, 11) - 0.5) * 0.085 + (fbm(14, 2, 12) - 0.5) * 0.014
    wy = yy + (fbm(3, 3, 13) - 0.5) * 0.085 + (fbm(14, 2, 14) - 0.5) * 0.014
    f1, f2, idx = voronoi(wx, wy, sx, sy, w)
    edge = (f2 - f1) * 0.5
    sdf = np.clip(edge / 0.04, 0, 1)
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
    phase = (a + curv * b * b * 0.5) * (300 + 200 * ropy)
    lipband = np.clip((a / np.maximum(size, 0.03) - 0.35) * 3, 0, 1) * np.clip(sdf * 6, 0, 1)
    ropes = (0.5 + 0.5 * np.sin(phase)) ** 1.5 * lipband * ropy * (vnoise(a * 60 + off, b * 25) > 0.45)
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
    h = 0.5 + 0.07 * crinkle + 0.1 * ropes + 0.1 * tilt + 0.2 * lip + 0.3 * seam - 0.12 * (1 - fine) * fineK + 0.05 * grit + 0.1 * (fbm(8, 2, 61) - 0.5) + 0.12 * ves
    h = np.clip(h, 0, 1)
    nx, ny, _ = normal_from(blur(h, 1), 5.5 * S / 1024 * 4)
    save('crust_a.png', sdf, pid, h)
    save('crust_n.png', nx * 0.5 + 0.5, ny * 0.5 + 0.5, fbm(4, 5, 71))

# ------------------------------------------------------------------ crater / chamber wall: stacked lava flows (u = along the wall, v = up)
def wall():
    v = 1 - yy                                            # v up
    und = (fbm(3, 3, 101) - 0.5) * 0.08                    # flow contacts undulate along the wall
    vv = (v + und) % 1
    # flow thicknesses: a few thick ponded flows between stacks of thin ones (periodic in v)
    th = np.array([0.05, 0.12, 0.04, 0.03, 0.17, 0.05, 0.08, 0.04, 0.14, 0.05, 0.035, 0.11, 0.085]); th = th / th.sum(); b0 = np.concatenate([[0], np.cumsum(th)])
    li = np.clip(np.searchsorted(b0, vv, side='right') - 1, 0, len(th) - 1); t = (vv - b0[li]) / th[li]; thick = th[li]
    lr = np.random.RandomState(7).rand(len(th), 4)
    dm = np.minimum(t, 1 - t) * thick                      # distance to the nearest contact (tile units)
    # dense core: columnar cooling joints (vertical, a little wavy), blocky cross joints
    cols = (14 + lr[li, 0] * 18) / np.sqrt(thick / 0.08)
    ju = xx * cols + lr[li, 1] * 7 + (fbm(7, 3, 111) - 0.5) * 0.9
    jf = np.abs(ju - np.round(ju)); colid = np.floor(ju + 0.5)
    hj = np.abs(((t * (1 + np.floor(lr[li, 3] * 3)) + (np.sin(colid * 12.9898 + li) * 43758.5453) % 1) % 1) - 0.5)
    hk = ((np.sin(colid * 91.7 + li * 5.3) * 43758.5453) % 1) > 0.55
    joint = np.minimum(np.clip(jf / 0.07, 0, 1) ** 0.6, np.where(hk, np.clip((0.5 - hj) / 0.03, 0, 1), 1.0))
    colh = 0.5 + 0.5 * np.sin(colid * 78.233 + li * 3.1)   # each column stands in or out a little
    core = np.clip((t - 0.1) / 0.08, 0, 1) * np.clip((0.86 - t) / 0.08, 0, 1) * np.clip(thick / 0.05, 0.5, 1)
    # rubble (a'a clinker) at the top and base of each flow
    rub = fbm(40, 3, 121); rub2 = fbm(90, 2, 122)
    clink = np.clip(1.3 - 2.2 * np.abs(rub - 0.5) * 2, 0, 1) * 0.55 + 0.45 * rub2
    h = (1 - core) * (0.3 + 0.28 * clink) + core * (0.62 + 0.14 * colh + 0.05 * (fbm(24, 2, 131) - 0.5)) * (0.72 + 0.28 * joint)
    h += 0.12 * (fbm(5, 3, 141) - 0.5)
    h -= 0.2 * np.exp(-(dm / 0.006) ** 2)                 # recessed baked soil at every contact
    h = np.clip(h, 0, 1)
    hb = blur(h, 1); nx, ny, _ = normal_from(hb, 9.0)
    ao = np.clip(0.7 + (h - blur(h, 10)) * 1.8 + (h - blur(h, 3)) * 1.0, 0.25, 1)
    # albedo (sRGB-encoded values): grey-black dense basalt, rusty clinker, brick-red baked contacts, pale ash dust on rubble
    tone = 0.8 + 0.4 * lr[li, 2]
    g = (0.115 + 0.06 * fbm(30, 3, 151)) * tone
    coreC = np.stack([g * 0.99, g * 1.0, g * 1.04], -1)                      # dense basalt: dark, faintly blue-grey
    rubC = np.stack([0.075 + 0.07 * clink, 0.072 + 0.066 * clink, 0.072 + 0.064 * clink], -1)   # clinker: near black
    col = coreC * core[..., None] + rubC * (1 - core[..., None])
    # thin oxidised (red-brown) crust on top of some flows, just under the contact with the flow above
    topd = (1 - t) * thick; ox = (lr[li, 1] > 0.5) * np.exp(-(topd / 0.007) ** 2) * np.clip(fbm(6, 2, 181) * 2.2 - 0.4, 0, 1)
    ox = ox[..., None] * 0.85
    col = col * (1 - ox) + ox * np.stack([0.27 + 0.06 * rub, 0.13 + 0.03 * rub, 0.08 + 0 * rub], -1)
    # pale grey-yellow sulfur / ash staining that streaks down the face in places
    streak = np.clip(pnoise(9, 163) * 2.2 - 1.15, 0, 1) * np.clip(blur(fbm(40, 2, 164), 1) * 1.2, 0, 1) * (0.6 + 0.4 * np.roll(fbm(3, 2, 165), 0, 0))
    stain = (streak * (0.5 + 0.5 * pnoise(64, 166)))[..., None]
    col = col * (1 - 0.6 * stain) + 0.6 * stain * np.array([0.5, 0.48, 0.36])
    col *= (0.6 + 0.4 * ao)[..., None] * (0.82 + 0.18 * fbm(3, 3, 191))[..., None] / 0.9
    rough = np.clip(0.9 - 0.32 * core * joint * (0.5 + 0.5 * fbm(16, 2, 171)) + 0.08 * (1 - core), 0.4, 1)
    crack = core * (1 - joint) + (1 - core) * np.clip(1 - clink * 2.2, 0, 1) * 0.6
    save('wall_a.png', col[..., 0], col[..., 1], col[..., 2])
    save('wall_n.png', nx * 0.5 + 0.5, ny * 0.5 + 0.5, np.ones((S, S)))
    save('wall_o.png', ao, rough, blur(crack, 1))

which = sys.argv[2] if len(sys.argv) > 2 else 'all'
if which in ('all', 'crust'): crust()
if which in ('all', 'wall'): wall()

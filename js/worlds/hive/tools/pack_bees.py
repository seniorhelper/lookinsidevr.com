# Honey bees for the realistic hive, step 2 of 2 (plain Python with numpy + Pillow):  python pack_bees.py <work dir>
# Packs what build_bees.py baked into assets/hive/bees: bees.bin/json (same format as v1), the atlas, the hair cards and the fur pile map.
import json, os, sys, numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = sys.argv[1]; OUT = os.path.normpath(HERE + '/../../../../assets/hive/bees') + '/'; Q = 1.6; rng = np.random.default_rng(3)
B = np.load(WORK + '/bake.npz'); G = np.load(WORK + '/geo.npz'); META = json.load(open(HERE + '/src/bees-v1.json')); BIN = open(HERE + '/src/bees-v1.bin', 'rb').read(); TY = dict(int16='<i2', int8='i1', uint16='<u2', uint8='u1'); NC = dict(p=4, o=4, n=4, u=2, b=4, c=4, i=3)

# ---------- atlas: colour is stored as its square root, the blue channel of the normal map is roughness
f = {k: B[k].astype(np.float32) for k in ('DIFFUSE', 'NORMAL', 'ROUGHNESS', 'AO')}; m = B['mask'] & (f['NORMAL'].sum(2) > .1) & (f['DIFFUSE'].sum(2) > 0)
# hairs all lean the same way, which would tilt the light on the whole body: keep only what is finer than about 40 texels
def blur(a, r=20):
    for ax in (0, 1):
        for _ in range(2): q = np.cumsum(np.concatenate([np.zeros_like(np.take(a, [0], ax)), a], ax), ax); n = a.shape[ax]; hi, lo = np.minimum(np.arange(n) + r + 1, n), np.maximum(np.arange(n) - r, 0); a = (np.take(q, hi, ax) - np.take(q, lo, ax))
    return a
w = blur(m.astype(np.float64)); wm = np.maximum(w, 1e-6)
for ch in (0, 1): f['NORMAL'][..., ch] -= .85 * (blur(np.where(m, f['NORMAL'][..., ch] - .5, 0).astype(np.float64)) / wm).astype(np.float32)
for _ in range(6):
    e = np.zeros_like(m); add = {k: np.zeros_like(v) for k, v in f.items()}; n = np.zeros(m.shape, np.float32)
    for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
        k = np.roll(m, d, ax) & ~m; n[k] += 1; e |= k
        for q in f: add[q][k] += np.roll(f[q], d, ax)[k]
    for q in f: f[q][e] = add[q][e] / n[e, None]
    m = m | e
c0 = np.asarray(Image.open(HERE + '/src/bee-color-v1.webp').convert('RGB')).astype(np.float32) / 255; n0 = np.asarray(Image.open(HERE + '/src/bee-normal-v1.webp').convert('RGB')).astype(np.float32) / 255
c = np.sqrt(np.clip(f['DIFFUSE'], 0, 1)) * (.35 + .65 * np.clip(f['AO'][..., :1], 0, 1) ** .8); nm = np.dstack([f['NORMAL'][..., 0], f['NORMAL'][..., 1], f['ROUGHNESS'][..., 0]]); k = m[..., None]
lum = c0.mean(2, keepdims=True); c0b = lum + (c0 - lum) * .82                                  # legs and feelers: a little less red
save = lambda a, n, q: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + n, quality=q, method=6)
save(np.where(k, c, c0b), 'bee-color.webp', 90); save(np.where(k, nm, n0), 'bee-normal.webp', 88)

# ---------- hair cards: 8 tiles of fine, branched hairs (bee hair is feathery), drawn 4 times too large
S = 4; TW, TH = 256 * S, 256 * S; A = Image.new('L', (1024 * S, 512 * S)); L = Image.new('L', (1024 * S, 512 * S), 150)
def tile(i, n, w, hmin, hmax, spread, bend, barbs):
    ox, oy = (i % 4) * TW, (i // 4) * TH; da, dl = Image.new('L', (TW, TH)), Image.new('L', (TW, TH), 150); D, E = ImageDraw.Draw(da), ImageDraw.Draw(dl)
    for j in range(n):
        x0 = TW * (.18 + .64 * (j + rng.random()) / n); h = TH * rng.uniform(hmin, hmax); lean = (x0 / TW - .5) * spread * TW + rng.normal(0, .06) * TW; b = rng.normal(0, bend) * TW; t = np.linspace(0, 1, 26); x = x0 + lean * t + b * t * t; y = TH - 2 - h * t; g = int(rng.uniform(95, 235))
        for q in range(25): r = max(1.0, w * S * (1 - .80 * t[q] ** 1.6) / 2); D.line([x[q], y[q], x[q + 1], y[q + 1]], fill=255, width=int(round(2 * r))); E.line([x[q], y[q], x[q + 1], y[q + 1]], fill=g, width=int(round(2 * r + 8)))
        for q in range(4, 25, 1):
            if rng.random() > barbs: continue
            s = 1 if q % 2 else -1; l = TW * .022 * (1 - .5 * t[q]); D.line([x[q], y[q], x[q] + s * l, y[q] - l * 1.1], fill=230, width=max(3, int(S * .9)))
    A.paste(da, (ox, oy)); L.paste(dl, (ox, oy))
for a in [(0, 26, 4.2, .55, .97, .34, .05, .75), (1, 20, 4.2, .50, .97, .40, .07, .75), (2, 15, 4.4, .50, .97, .46, .08, .8), (3, 9, 4.6, .45, .97, .50, .10, .8), (4, 7, 4.6, .55, .97, .40, .08, .15), (5, 8, 5.0, .60, .97, .30, .16, 0), (6, 28, 4.0, .45, .95, .30, .05, .5), (7, 5, 4.6, .5, .97, .5, .10, .7)]: tile(*a)
a = np.asarray(A.resize((1024, 512), Image.LANCZOS)); g = np.asarray(L.resize((1024, 512), Image.LANCZOS)); Image.fromarray(np.dstack([g, g, g, a])).save(OUT + 'hair.webp', quality=88, method=6, alpha_quality=90, exact=True)

# ---------- fur pile: R = how high the hair standing here reaches (0..1), G = its own tone. Tiles.
N = 512; pile = np.zeros((N, N), np.float32); tone = np.full((N, N), .5, np.float32); K = 34; cell = N / K
for i in range(K):
    for j in range(K):
        for extra in range(2):
            x, y = (i + rng.random()) * cell, (j + rng.random()) * cell; h = rng.uniform(.45, 1) if extra else rng.uniform(.2, .75); r = cell * rng.uniform(.30, .46); R = int(r + 2); X, Y = np.meshgrid(np.arange(-R, R + 1), np.arange(-R, R + 1)); d = np.hypot(X + int(x) - x, Y + int(y) - y) / r; v = h * (1 - d ** 1.7).clip(0); ix, iy = (X + int(x)) % N, (Y + int(y)) % N; k = v > pile[iy, ix]; pile[iy[k], ix[k]] = v[k]; tone[iy[k], ix[k]] = rng.random()
clump = sum(np.sin(2 * np.pi * (a * np.arange(N)[None] + b * np.arange(N)[:, None]) / N + p) for a, b, p in [(2, 1, .3), (-1, 3, 1.7), (3, -2, 4.0), (1, 4, 2.2)]) / 4
tuft = sum(np.sin(2 * np.pi * (a * np.arange(N)[None] + b * np.arange(N)[:, None]) / N + p) for a, b, p in [(5, 3, .3), (-4, 6, 1.7), (7, -5, 4.0), (3, 8, 2.2), (9, 2, .9)]) / 5
save(np.dstack([pile * (.86 + .14 * clump), np.clip(.5 + (tone - .5) * .75 + .24 * tuft, 0, 1), np.zeros_like(tone)]), 'pile.webp', 92)

# ---------- geometry
parts, blob = {}, bytearray()
def put(name, d):
    parts[name] = {}
    for k in ('p', 'o', 'n', 'u', 'b', 'c', 'i'):
        if k not in d: continue
        t = dict(p='int16', o='int16', n='int8', u='uint16', b='uint8', c='uint8', i='uint16')[k]; a = np.ascontiguousarray(d[k]).astype(TY[t]).ravel()
        while len(blob) % 4: blob.append(0)
        parts[name][k] = [len(blob), int(a.size), t]; blob.extend(a.tobytes())
v1 = lambda name: {k: np.frombuffer(BIN, TY[t], n, o).reshape(-1, NC[k]).copy() for k, (o, n, t) in META['parts'][name].items()}
q16 = lambda a: np.c_[np.round(np.clip(a / Q, -1, 1) * 32767), np.zeros(len(a))]; q8 = lambda a: np.c_[np.round(np.clip(a, -1, 1) * 127), np.zeros(len(a))]
for name in META['parts']:
    c, l = name[:-1], name[-1]
    if name.endswith('_fur'):
        g = lambda k: G[f'{name}_{k}']; i = g('i'); assert len(g('p')) < 65536; put(name, dict(p=q16(g('p')), o=q16(g('o')), n=q8(g('n')), u=np.round(np.clip(g('u'), 0, 1) * 65535), b=np.round(np.clip(g('b'), 0, 255)), c=np.round(np.clip(g('c'), 0, 255)), i=i))
    elif f'{name}_P' in G: d = v1(name); d['p'] = q16(G[name + '_P']); d['n'] = q8(G[name + '_N']); d['b'][:, 1] = np.round(G[name + '_S'] * 255); put(name, d)
    else: put(name, v1(name))
open(OUT + 'bees.bin', 'wb').write(blob); json.dump(dict(q=Q, rig=META['rig'], parts=parts), open(OUT + 'bees.json', 'w'), separators=(',', ':'))
for n in ('bees.bin', 'bees.json', 'bee-color.webp', 'bee-normal.webp', 'hair.webp', 'pile.webp'): print(n, os.path.getsize(OUT + n))
for n in parts: print(n, parts[n]['i'][1] // 3, end='  ')

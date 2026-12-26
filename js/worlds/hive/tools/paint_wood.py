# White hive paint from a scan: Poly Haven "Wood Peeling Paint Weathered" (CC0). python paint_wood.py <folder with the 2k jpgs>
# The dark blue paint of the scan becomes old white paint; cracks, chips, bare wood, relief and shade are the scan's own.
import sys, os, numpy as np
from PIL import Image, ImageFilter
R = sys.argv[1] + '/wood_peeling_paint_weathered_'; OUT = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/../../../../assets/hive/env') + '/'; N = 1024
L = lambda k: np.asarray(Image.open(R + k + '_2k.jpg').convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32) / 255
d, m, n, ao = L('diff'), L('mask')[..., :1], L('nor_gl'), L('ao')[..., :1]; x = np.arange(N) / N * 2 * np.pi; X, Y = np.meshgrid(x, x)
field = sum(a * np.sin(X * i + Y * j + p) for a, i, j, p in [(1, 1, 1, .4), (.8, 2, -1, 2.0), (.7, 1, 3, 4.1), (.5, 3, 2, 1.3), (.4, -2, 5, .2)]); field = (field - field.min()) / np.ptp(field); keep = np.clip((field - .54) / .16, 0, 1)[..., None]     # where the weather got at the paint
blur = lambda a, r: np.asarray(Image.fromarray((np.clip(np.pad(a[..., 0], 64, mode='wrap'), 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)[64:-64, 64:-64, None] / 255
chip = (1 - m) * keep; crack = (1 - m) * (1 - keep); lum = d.mean(2, keepdims=True); lp = (lum - blur(lum, 24)) * 1.4; halo = np.clip(blur(chip, 5) * 1.6, 0, 1) * (1 - chip)
paint = np.array([.865, .850, .800]) * (1 + lp * .55) * (1 - .10 * blur(1 - m, 14)); paint = paint * (1 - crack * .13) * (1 - halo * np.array([.05, .09, .16])); wl = lum / max(lum[m[..., 0] < .3].mean(), .01); wood = np.array([.49, .415, .330]) * (.62 + .38 * wl)
c = paint * (1 - chip) + wood * chip; c = c * (.60 + .40 * ao); Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(OUT + 'paint_c.webp', quality=86, method=6)
n[..., :2] = .5 + (n[..., :2] - .5) * (1.0 + .5 * chip); n[..., 2:] = 1 - chip; Image.fromarray((np.clip(n, 0, 1) * 255).astype(np.uint8)).save(OUT + 'paint_n.webp', quality=86, method=6)      # blue = where paint is left
print('paint_c', os.path.getsize(OUT + 'paint_c.webp'), 'paint_n', os.path.getsize(OUT + 'paint_n.webp'))

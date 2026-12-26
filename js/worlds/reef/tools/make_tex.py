# Packs the reef's ground textures. python make_tex.py <raw folder> <crust folder from bake_crust.py> <assets/reef>
# *-n.webp: red/green = slope along u and v (v runs down the picture), blue = occlusion. waves-n.webp: slopes of a wrapped wind sea.
import sys, os, numpy as np
from PIL import Image
RAW, CR, OUT = sys.argv[1:4]; R = 1024
s2l = lambda x: np.where(x < 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4); l2s = lambda x: np.where(x < 0.0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - 0.055)
def down(a, n=R): k = a.shape[0] // n; return a.reshape(n, k, n, k, -1).mean((1, 3))
def save(n, a, q): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, n), quality=q, method=6); print(n, os.path.getsize(os.path.join(OUT, n)) // 1024, 'KB', a.reshape(-1, 3).mean(0).round(3))
c, n, ao = (np.load(os.path.join(CR, f'crust-{k}.npy')) for k in ('col', 'nrm', 'ao')); ao = down(ao)[..., :1]; c = down(c); g0 = c.mean(-1, keepdims=True); c = g0 + (c - g0) * 0.78; nl = down(n)      # living reef is less colourful than paint
save('crust.webp', l2s(c * (0.45 + 0.55 * ao)), 84); save('crust-n.webp', np.concatenate([nl[..., :1] * 0.5 + 0.5, -nl[..., 1:2] * 0.5 + 0.5, ao], -1), 82)
f = lambda m: np.asarray(Image.open(os.path.join(RAW, f'coral_fort_wall_02_{m}_2k.jpg')).convert('RGB'), np.float32) / 255
d = down(s2l(f('diff'))); g = down(f('nor_gl')); a = down(f('arm'))[..., :1]; l = d.mean(-1, keepdims=True); d = d * 0.75 + l * 0.25
save('coralrock.webp', l2s(d), 84); save('coralrock-n.webp', np.concatenate([g[..., :1], 1 - g[..., 1:2], a], -1), 82)
# wind sea: directional spectrum, periodic
N = 512; r = np.random.RandomState(4); k = np.fft.fftfreq(N) * N; kx, ky = np.meshgrid(k, k); km = np.hypot(kx, ky); km[0, 0] = 1; sp = np.exp(-(7 / km) ** 2) * km ** -2.6 * np.exp(-(km / 34) ** 2) * (0.45 + 0.55 * ((kx * 0.9 + ky * 0.43) / km) ** 2); sp[0, 0] = 0
h = np.fft.fft2(r.randn(N, N)) * sp; gx, gy = np.fft.ifft2(1j * kx * h).real, np.fft.ifft2(1j * ky * h).real; s = np.hypot(gx, gy).std() * 5; save('waves-n.webp', np.stack([gx / s + 0.5, gy / s + 0.5, np.full_like(gx, 0.5)], -1), 88)

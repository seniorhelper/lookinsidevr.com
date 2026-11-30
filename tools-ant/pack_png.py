# Shrink the runtime PNGs for the 12 MB budget: drop the lowest bits of noisy channels (invisible on these
# grain/normal textures) so deflate works, keep height/gloss alpha at 8 bits. Run after the Blender bakes.
import sys, os, numpy as np
from PIL import Image
D = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '.', 'assets', 'ant')
BITS = {'ant_nrm.png': (6, None), 'ant_col.png': (6, 7), 'sand_a.png': (6, 8), 'sand_n.png': (6, 6), 'soil_a.png': (6, 8), 'soil_n.png': (6, 6)}
for name, (rb, ab) in BITS.items():
    p = os.path.join(D, name); im = Image.open(p); a = np.array(im)
    if name == 'ant_nrm.png':   # texels where the bake ray hit a back face / missed: tangent normal points inward -> flat
        n = a[..., :3].astype(float) / 255 * 2 - 1; bad = (n[..., 2] < 0.25) | (np.linalg.norm(n, axis=-1) < 0.7)
        a[bad, 0] = 128; a[bad, 1] = 128; a[bad, 2] = 255; print('fixed normal texels', int(bad.sum()))
    def q(x, b): s = 8 - b; return ((x.astype(np.int32) >> s) << s) + (1 << s >> 1) if s else x
    a[..., :3] = np.clip(q(a[..., :3], rb), 0, 255)
    if a.shape[-1] == 4 and ab: a[..., 3] = np.clip(q(a[..., 3], ab), 0, 255)
    b0 = os.path.getsize(p); Image.fromarray(a).save(p, optimize=True); print(name, b0 // 1024, '->', os.path.getsize(p) // 1024, 'KB')

# Reads and writes the ride's cavy model file (see loadCavy in cavy.js): u32 header length, JSON header, then planar attributes.
import json, struct, numpy as np
FIELDS = [('P', '<i2', 4), ('N', 'i1', 4), ('T', 'i1', 4), ('C', 'u1', 4), ('U', '<u2', 2), ('M', 'u1', 4), ('SI', 'u1', 4), ('SW', 'u1', 4)]
def read(path):
    b = open(path, 'rb').read(); l = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + l]); n = h['n']; o = 4 + l; d = {}
    for k, t, c in FIELDS: a = np.frombuffer(b, t, n * c, o).reshape(n, c); o += a.nbytes; d[k] = a.copy()
    d['I'] = np.frombuffer(b, '<u4', h['ni'], o).reshape(-1, 3).copy(); d['P'] = d['P'][:, :3] / 32767 * h['scale']; d['N'] = d['N'][:, :3] / 127; d['T'] = d['T'][:, :3] / 127; d['U'] = d['U'] / 65535; return h, d
def write(path, h, d):
    n = len(d['P']); z = lambda a, s, t: np.concatenate([np.clip(np.round(a * s), -s, s), np.zeros((n, 1))], 1).astype(t)
    h = {**h, 'n': n, 'ni': int(d['I'].size)}; j = json.dumps(h, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    un = lambda a: a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
    with open(path, 'wb') as f:
        f.write(struct.pack('<I', len(j)) + j)
        for a in [z(d['P'] / h['scale'], 32767, '<i2'), z(un(d['N']), 127, 'i1'), z(un(d['T']), 127, 'i1'), d['C'].astype('u1'), np.clip(np.round(d['U'] * 65535), 0, 65535).astype('<u2'), d['M'].astype('u1'), d['SI'].astype('u1'), d['SW'].astype('u1'), d['I'].astype('<u4')]: f.write(a.tobytes())

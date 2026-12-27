"""Reader for the CC0 MakeHuman data packs (npm: ara3d-data). Only parses files, runs nothing from the package."""
import gzip, json, struct
import numpy as np

DT = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint8Array': 'u1', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Int8Array': 'i1', 'Int32Array': '<i4'}


def load(path):
    b = gzip.decompress(open(path, 'rb').read())
    n = struct.unpack('<I', b[4:8])[0]
    h = json.loads(b[8:8 + n])
    base = (8 + n + 3) // 4 * 4
    total = max(a['offset'] + a['length'] * np.dtype(DT[a['type']]).itemsize for a in h['arrays'])
    base = max(base, len(b) - (total + 7) // 1) if base + total > len(b) else base
    return h['meta'], {a['name']: np.frombuffer(b, DT[a['type']], a['length'], base + a['offset']) for a in h['arrays']}


class Human:
    """Base mesh plus weighted shape targets; fits clothes and hair to it the way MakeHuman does."""

    def __init__(self, root, shape):
        self.root = root
        self.meta, r = load(f'{root}/base.pack')
        self.raw = r
        P = r['positions'].reshape(-1, 3).astype('f8').copy()
        tm, tr = load(f'{root}/targets.pack')
        self.tmeta = tm
        def i16(k, o, n):
            v = tr[k + 'lo'][o:o + n].astype('i4') | tr[k + 'hi'][o:o + n].astype('i4') << 8
            return np.cumsum(v.astype('i2').astype('i4'))
        for name, w in shape.items():
            o, n, scale = tm['targets'][name]
            idx = np.cumsum(tr['idx'][o:o + n].astype('i8'))
            P[idx] += np.stack([i16(k, o, n) for k in 'xyz'], 1) * scale * w
        self.P = P
        self.regions = r['regions']
        self.faces = r['faceVerts'].reshape(-1, 4)
        self.fuv = r['faceUVs'].reshape(-1, 4)
        self.uv = r['uvs'].reshape(-1, 2)

    def joint(self, name):
        return self.P[self.meta['joints'][name]].mean(0)

    def fit(self, file):
        m, r = load(f'{self.root}/{file}')
        ref, w = r['refs'].reshape(-1, 3), r['weights'].reshape(-1, 3).astype('f8')
        # accessories are scaled by three reference distances on the body
        s = np.array([abs(self.P[a][k] - self.P[b][k]) / d for k, (a, b, d) in enumerate(m['scale'])])
        V = (self.P[ref] * w[..., None]).sum(1) + r['offsets'].reshape(-1, 3) * s
        sizes = r['faceSizes']
        F, U, o = [], [], 0
        fv, fu = r['faceVerts'], r['faceUVs']
        if len(fv) == len(sizes) * 4:
            F, U = fv.reshape(-1, 4), fu.reshape(-1, 4)
        else:
            for k in sizes:
                a, b = list(fv[o:o + k]), list(fu[o:o + k]); o += k
                F.append(a + [a[-1]] * (4 - k)); U.append(b + [b[-1]] * (4 - k))
            F, U = np.array(F), np.array(U)
        return dict(V=V, F=F, U=U, uv=r['uvs'].reshape(-1, 2), ref=ref, w=w, meta=m, delete=r.get('deleteVerts'))

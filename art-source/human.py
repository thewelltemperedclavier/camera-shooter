# Bodies and clothes from the public-domain MakeHuman data (CC0), as plain numpy arrays: shape, bones, weights, posing, clothes that fit.
# Unpacked from the npm package ara3d-data (CC0). Units: metres, z up, facing -y, feet on z = 0. The left hand is at +x.
import gzip, struct, json, os, math
import numpy as np
DATA = '/home/user/work/human/ara/package/assets/'; TEX = DATA + 'textures/'
def pack(name):
    b = gzip.decompress(open(DATA + name, 'rb').read()); assert b[:4] == b'MHP1'; n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); at = 8 + n; out = {}
    T = dict(Uint32Array='<u4', Float32Array='<f4', Uint8Array='u1', Uint16Array='<u2', Int16Array='<i2', Int32Array='<i4', Int8Array='i1')
    for a in h['arrays']: out[a['name']] = np.frombuffer(b, T[a['type']], a['length'], at + a['offset']).copy()
    return h['meta'], out
_B = _T = None
def base():
    global _B
    if _B is None: _B = pack('base.pack')
    return _B
def targets():
    global _T
    if _T is None:
        m, a = pack('targets.pack'); s = lambda lo, hi: (a[lo].astype(np.uint16) | a[hi].astype(np.uint16) << 8).astype(np.int16); _T = m['targets'], a['idx'], np.stack([s('xlo', 'xhi'), s('ylo', 'yhi'), s('zlo', 'zhi')], 1)
    return _T
to_z = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1) * .1      # MakeHuman is y up, facing +z, in decimetres
def rot(axis, ang):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + math.sin(ang) * K + (1 - math.cos(ang)) * K @ K
def between(a, b):      # the turn that brings direction a to b the short way
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c); d = a @ b; return np.eye(3) if s < 1e-9 else rot(c, math.atan2(s, d))

class Human:
    def __init__(s, **shape):      # shape: target name -> how much
        m, a = base(); V = a['positions'].reshape(-1, 3).astype(float).copy(); T, idx, d = targets()
        for k, w in shape.items():
            at, n, unit = T[k]; V[np.cumsum(idx[at:at + n].astype(np.int64))] += np.cumsum(d[at:at + n].astype(np.int64), 0).astype(np.int16) * unit * w
        s.raw = V; s.V = to_z(V); s.F = a['faceVerts'].reshape(-1, 4); s.UV = a['uvs'].reshape(-1, 2); s.FUV = a['faceUVs'].reshape(-1, 4)
        J = {k: s.V[v].mean(0) for k, v in m['joints'].items()}; s.bones = [b['name'] for b in m['bones']]; s.parent = {b['name']: b['parent'] for b in m['bones']}; s.head = {b['name']: J[b['head']] for b in m['bones']}; s.tail = {b['name']: J[b['tail']] for b in m['bones']}
        W = np.zeros((len(V), len(s.bones)), np.float32); off = a['wOff']; own = np.repeat(np.arange(len(V)), np.diff(off)); np.add.at(W, (own, a['wBone']), a['wVal']); s.W = W / np.maximum(W.sum(1, keepdims=True), 1e-6)
        body = np.zeros(len(V), bool); body[:13380] = True; s.body = body; s.floor = s.V[body, 2].min(); s.regions = a['regions']
        for k in s.head: s.head[k] = s.head[k] - [0, 0, s.floor]; s.tail[k] = s.tail[k] - [0, 0, s.floor]
        s.V[:, 2] -= s.floor
    # turn: bone -> 3x3, in the world, on top of what its parent does. move: where the root goes. Returns bone -> (R, where its head is)
    def pose(s, turn={}, move=(0, 0, 0)):
        out = {}
        def get(b):
            if b in out: return out[b]
            p = s.parent[b]
            if p: R, h = get(p); at = h + R @ (s.head[b] - s.head[p])
            else: R, at = np.eye(3), s.head[b] + np.asarray(move, float)
            out[b] = (turn[b] @ R if b in turn else R, at); return out[b]
        for b in s.bones: get(b)
        return out
    def skin(s, V, W, P):
        A = np.stack([P[b][0] for b in s.bones]); t = np.stack([P[b][1] - P[b][0] @ s.head[b] for b in s.bones]); M = np.einsum('vb,bij->vij', W, A); return np.einsum('vij,vj->vi', M, V) + W @ t
    def where(s, P, b, end='tail'): R, h = P[b]; return h if end == 'head' else h + R @ (s.tail[b] - s.head[b])
    # Clothes, hair, teeth, eyes: every corner hangs on three of the body's
    def wear(s, name):
        m, a = pack(f'proxies/{name}.pack'); n = m['vertexCount']; r = a['refs'].reshape(n, 3); w = a['weights'].reshape(n, 3); o = a['offsets'].reshape(n, 3); k = np.array([abs(s.raw[z[0]][i] - s.raw[z[1]][i]) / z[2] if z else 1. for i, z in enumerate(m['scale'] or [None] * 3)])
        V = (s.raw[r] * w[..., None]).sum(1) + o * k; V = to_z(V); V[:, 2] -= s.floor; W = (s.W[r] * w[..., None]).sum(1); W = np.maximum(W, 0); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
        fs = a['faceSizes']; four, fuv = (np.split(x, np.cumsum(fs)[:-1]) if len(x) == fs.sum() else x.reshape(len(fs), -1) for x in (a['faceVerts'], a['faceUVs']))
        return dict(name=name, V=V, W=W, F=[tuple(f[:k]) for f, k in zip(four, fs)], UV=a['uvs'].reshape(-1, 2), FUV=[tuple(f[:k]) for f, k in zip(fuv, fs)], hides=a['deleteVerts'], mat=m.get('material', {}))
    def faces(s, hidden=()):      # the body's own faces, without the parts that only help with fitting, and without what clothes cover
        gone = np.zeros(len(s.V), bool); gone[13380:] = True
        for h in hidden: gone[h] = True
        keep = ~gone[s.F].all(1) if len(hidden) else (s.F < 13380).all(1); keep &= (s.F < 13380).all(1); return s.F[keep], s.FUV[keep]
# Two bones that reach for a place: where the middle joint goes. pole: which way it bends.
def elbow(a, c, l1, l2, pole):
    d = c - a; l = np.linalg.norm(d); d = d / l; l = min(l, (l1 + l2) * .999); x = (l1 * l1 - l2 * l2 + l * l) / (2 * l); h = math.sqrt(max(0, l1 * l1 - x * x)); p = np.asarray(pole, float); p = p - d * (p @ d); p /= np.linalg.norm(p); return a + d * x + p * h, a + d * l
MACRO = lambda sex='male', age='young', race='caucasian', muscle='averagemuscle', weight='averageweight': {f'macrodetails/{race}-{sex}-{age}': 1., f'macrodetails/universal-{sex}-{age}-{muscle}-{weight}': 1.}
if __name__ == '__main__':
    h = Human(**MACRO(muscle='maxmuscle')); print('high', h.V[h.body].max(0), h.V[h.body].min(0)); print(h.bones); print({b: (h.head[b].round(3).tolist(), h.tail[b].round(3).tolist()) for b in ('head', 'neck01', 'upperarm01.L', 'lowerarm01.L', 'wrist.L', 'upperleg01.L', 'lowerleg01.L', 'foot.L') if b in h.head}); print(sorted(targets()[0])[:40], len(targets()[0]))

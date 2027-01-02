# One kind of the dead with a file of its own (the spitter, the warden): its body and two pictures. Its movements are those of the others, in zombies.bin. python -I packone.py <who>
import sys, pickle, json, struct, gzip, os, numpy as np
from PIL import Image
OUT = '/home/user/work/art/out/'; DST = '/home/user/camera-shooter/art/'; CHUNKS = []; who = sys.argv[1]; T3 = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)      # Blender axes to three.js axes
def put(a): b = np.ascontiguousarray(a).tobytes(); off = sum(map(len, CHUNKS)); CHUNKS.append(b + b'\0' * (-len(b) % 4)); return [off, int(np.asarray(a).size)]
d = pickle.load(open(f'{OUT}zom_{who}.pkl', 'rb')); P, N, UV, W, I, n = [], [], [], [], [], 0
def halves(d, name, other, mid):      # a piece of armor that comes off in two: what lies further back than `mid` belongs to `other` from now on
    a = next(p for p in d['parts'] if p['kind'] == 'armor'); k = d['names'].index(name); T = a['I']; back = (a['W'][T][:, :, k] > .5).all(1) & (a['P'][T][:, :, 1].mean(1) > mid); assert len(np.unique(T)) == T.size      # each corner belongs to one triangle
    for p in d['parts']: p['W'] = np.pad(p['W'], ((0, 0), (0, 1)))
    at = T[back].ravel(); a['W'][at, k] = 0; a['W'][at, -1] = 1; d['names'] = list(d['names']) + [other]; old = next(x for x in d['more']['pieces'] if x['name'] == name); d['more']['pieces'].append(dict(old, name=other))
    for x, c in ((old, k), (d['more']['pieces'][-1], len(d['names']) - 1)): q = a['P'][a['W'][:, c] > .5]; lo, hi = q.min(0), q.max(0); m = (lo + hi) / 2; h = (hi - lo) / 2; d['joints'][d['names'][c]] = m; x['half'] = [round(float(v), 4) for v in (h[0], h[2], h[1])]
if who == 'warden': halves(d, 'vest', 'back', 0.)
for p in d['parts']: P.append(p['P']); N.append(p['N']); UV.append(p['UV']); W.append(p['W']); I.append(p['I'] + n); n += len(p['P'])
P, N, UV, W, I = map(np.concatenate, (P, N, UV, W, I)); top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); top = np.where(q > 0, top, 0)
key = np.concatenate([np.round(P, 5), np.round(N, 1), np.round(UV, 4), np.argmax(W, 1)[:, None] * (W.max(1)[:, None] > .99)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); idx = inv.reshape(-1)[I.ravel()]; seen = {}; new = np.empty(len(idx), np.uint32)
for k, i in enumerate(idx): new[k] = seen.setdefault(i, len(seen))
at = first[np.fromiter(seen, np.int64, len(seen))]; p3, n3, uv, top, q = T3(P[at]), T3(N[at]), UV[at], top[at], q[at]; lo, hi = p3.min(0), p3.max(0); m = dict(name=who, nv=len(at), ni=len(new), lo=lo.round(5).tolist(), hi=hi.round(5).tolist())
m['at'] = dict(p=put(np.round((p3 - lo) / (hi - lo) * 65535).astype(np.uint16)), n=put(np.round(n3 / np.maximum(np.linalg.norm(n3, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)), uv=put(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)), bi=put(top.astype(np.uint8)), bw=put(q.astype(np.uint8)), i=put(new.astype(np.uint16)))
m['joints'] = [T3(np.asarray(d['joints'][k])).round(4).tolist() for k in d['names']]; m['mark'] = {k.replace('.', ''): T3(np.asarray(v, float)).round(4).tolist() for k, v in d['mark'].items() if k in ('eye.L', 'eye.R', 'mouth', 'head', 'finger3-3.L', 'finger3-3.R', 'sac') or k.startswith('at_')}
info = dict(meshes=[m], bones=d['names'], **d.get('more', {})); head = json.dumps(info, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); raw = struct.pack('<I', len(head)) + head + b''.join(CHUNKS); open(f'{DST}{who}.bin', 'wb').write(gzip.compress(raw, 9)); print(who, 'corners', len(at), 'triangles', len(new) // 3, 'zipped', os.path.getsize(f'{DST}{who}.bin') // 1024, 'KB')
c = Image.open(f'{OUT}zom_{who}_c.png'); c.save(f'{DST}{who}_c.webp', 'WEBP', quality=80, method=6, exact=True, alpha_quality=85); n = Image.open(f'{OUT}zom_{who}_n.png').convert('RGB'); n.resize((768, 768), Image.LANCZOS).save(f'{DST}{who}_n.webp', 'WEBP', quality=74, method=6)
print('colour', os.path.getsize(f'{DST}{who}_c.webp') // 1024, 'KB, bumps', os.path.getsize(f'{DST}{who}_n.webp') // 1024, 'KB')

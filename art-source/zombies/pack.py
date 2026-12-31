# The zombies, small enough for the phone: one file with bodies, bones and movements, and two pictures for each of them. python -I pack.py
import pickle, json, struct, gzip, os, numpy as np
from PIL import Image
OUT = '/home/user/work/art/out/'; DST = '/home/user/camera-shooter/art/'; CHUNKS, META = [], []
WHO = ['suit', 'worker', 'drifter', 'gown']; T3 = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)      # Blender axes to three.js axes
def put(a): b = np.ascontiguousarray(a).tobytes(); off = sum(map(len, CHUNKS)); CHUNKS.append(b + b'\0' * (-len(b) % 4)); return [off, int(np.asarray(a).size)]
def pack(who):
    d = pickle.load(open(f'{OUT}zom_{who}.pkl', 'rb')); P, N, UV, W, I, n = [], [], [], [], [], 0
    for p in d['parts']: P.append(p['P']); N.append(p['N']); UV.append(p['UV']); W.append(p['W']); I.append(p['I'] + n); n += len(p['P'])
    P, N, UV, W, I = map(np.concatenate, (P, N, UV, W, I)); top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); top = np.where(q > 0, top, 0)
    key = np.concatenate([np.round(P, 5), np.round(N, 1), np.round(UV, 4)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); idx = inv.reshape(-1)[I.ravel()]; seen = {}; new = np.empty(len(idx), np.uint32)
    for k, i in enumerate(idx): new[k] = seen.setdefault(i, len(seen))
    at = first[np.fromiter(seen, np.int64, len(seen))]; p3, n3, uv, top, q = T3(P[at]), T3(N[at]), UV[at], top[at], q[at]; lo, hi = p3.min(0), p3.max(0); m = dict(name=who, nv=len(at), ni=len(new), lo=lo.round(5).tolist(), hi=hi.round(5).tolist())
    m['at'] = dict(p=put(np.round((p3 - lo) / (hi - lo) * 65535).astype(np.uint16)), n=put(np.round(n3 / np.maximum(np.linalg.norm(n3, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)), uv=put(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)), bi=put(top.astype(np.uint8)), bw=put(q.astype(np.uint8)), i=put(new.astype(np.uint16)))
    m['joints'] = [T3(np.asarray(d['joints'][k])).round(4).tolist() for k in d['names']]; m['mark'] = {k.replace('.', ''): T3(np.asarray(d['mark'][k])).round(4).tolist() for k in ('eye.L', 'eye.R', 'mouth', 'head', 'finger3-3.L', 'finger3-3.R')}; META.append(m); print(who, 'corners', len(at), 'triangles', len(new) // 3); return d
D = [pack(w) for w in WHO][0]; names = D['names']; up = [names.index(D['up'][k]) if D['up'][k] else -1 for k in names]
C = pickle.load(open(OUT + 'zom_clips.pkl', 'rb')); clips = {}; Q, H = [], []; at = 0
for k, c in C['clips'].items(): n = len(c['y']); clips[k] = dict(at=at, n=n, T=round(c['T'], 4), loop=c['loop'], total=np.round(c['total'], 4).tolist()); at += n; Q.append(c['q']); H.append(np.concatenate([c['y'][:, None], c['go']], 1))
q = np.concatenate(Q); q = np.where(q[..., 3:] < 0, -q, q); info = dict(meshes=META, bones=names, up=up, clips=clips, moved=C['names'], turns=put(np.round(q * 32767).astype(np.int16)), hips=put(np.round(np.concatenate(H) * 4000).astype(np.int16)))
head = json.dumps(info, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); raw = struct.pack('<I', len(head)) + head + b''.join(CHUNKS); open(DST + 'zombies.bin', 'wb').write(gzip.compress(raw, 9)); print('frames', at, 'raw', len(raw), 'zipped', os.path.getsize(DST + 'zombies.bin'))
for w in WHO:
    c = Image.open(f'{OUT}zom_{w}_c.png'); c.save(f'{DST}zom_{w}_c.webp', 'WEBP', quality=80, method=6, exact=True, alpha_quality=70); n = Image.open(f'{OUT}zom_{w}_n.png').convert('RGB'); n.resize((768, 768), Image.LANCZOS).save(f'{DST}zom_{w}_n.webp', 'WEBP', quality=74, method=6)
    print(w, 'colour', os.path.getsize(f'{DST}zom_{w}_c.webp') // 1024, 'KB, bumps', os.path.getsize(f'{DST}zom_{w}_n.webp') // 1024, 'KB')

# Pack the models for the phone: one small file with rounded-off numbers, plus the pictures as WebP.
import sys, json, struct, gzip; from kit import *; from PIL import Image; import cv2
from scipy.ndimage import distance_transform_edt
DST = '/home/user/camera-shooter/art'; os.makedirs(DST, exist_ok=True)
CHUNKS, META = [], []
def T3(v): v = np.asarray(v, np.float64); return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)          # Blender axes to three.js axes
def add(name, tex, P, N, UV, I, morph=None, ao=None):
    # P, N, UV per corner; weld equal corners
    key = np.concatenate([np.round(P, 5), np.round(N, 2), np.round(UV, 5)] + ([np.round(morph[0], 5)] if morph else []), 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); first = first[order]; idx = rank[inv][I.reshape(-1)]
    # draw order that reuses vertices: renumber by first use
    seen = {}; new = np.empty(len(idx), np.uint32)
    for k, i in enumerate(idx):
        if i not in seen: seen[i] = len(seen)
        new[k] = seen[i]
    perm = np.empty(len(seen), np.int64)
    for i, k in seen.items(): perm[k] = first[i]
    P, N, UV = T3(P[perm]), T3(N[perm]), UV[perm]; lo, hi = P.min(0), P.max(0); m = dict(name=name, tex=tex, nv=len(perm), ni=len(new), lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), at={})
    def put(k, a): b = a.tobytes(); off = sum(map(len, CHUNKS)); CHUNKS.append(b + b'\0' * (-len(b) % 4)); m['at'][k] = [off, len(a.reshape(-1))]
    q = lambda P, lo, hi: np.round((P - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype(np.uint16)
    put('p', q(P, lo, hi)); put('n', np.round(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)); put('uv', np.round(np.clip(UV, 0, 1) * 65535).astype(np.uint16))
    if ao is not None: put('ao', np.round(np.clip(ao[perm], 0, 1) * 255).astype(np.uint8))
    if morph: MP, MN = T3(morph[0][perm]), T3(morph[1][perm]); l2, h2 = MP.min(0), MP.max(0); m['mlo'], m['mhi'] = l2.round(5).tolist(), h2.round(5).tolist(); put('mp', q(MP, l2, h2)); put('mn', np.round(MN / np.maximum(np.linalg.norm(MN, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8))
    put('i', new.astype(np.uint16 if len(perm) < 65536 else np.uint32)); META.append(m); print(name, 'verts', len(perm), 'tris', len(new) // 3)
def corners(o):
    me = o.data; n = len(me.loops); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); N = np.array([l.vector for l in me.corner_normals], np.float32); uv = np.zeros(n * 2, np.float32)
    if me.uv_layers.active: me.uv_layers.active.data.foreach_get('uv', uv)
    me.calc_loop_triangles(); I = np.array([t.loops for t in me.loop_triangles], np.int64); return co[vi], N, uv.reshape(-1, 2), I
def mesh(name, o, tex): P, N, UV, I = corners(o); add(name, tex, P, N, UV, I); return UV, I
def write(fn, extra=None):
    head = json.dumps(dict(meshes=META, **(extra or {})), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); raw = struct.pack('<I', len(head)) + head + b''.join(CHUNKS); open(f'{DST}/{fn}', 'wb').write(gzip.compress(raw, 9)); print(fn, 'raw', len(raw), 'zipped', os.path.getsize(f'{DST}/{fn}')); CHUNKS.clear(); META.clear()
# fill the empty space between the pieces with the nearest painted pixel, so shrinking the picture never bleeds black into the edges
def pictures(name, uvs, sizes=dict(base=2048, normal=2048, orm=1024), quality=dict(base=86, normal=86, orm=80)):
    big = Image.open(f'{OUT}/{name}_base.png'); S = big.size[0]; mask = np.zeros((S, S), np.uint8)
    for UV, I in uvs: t = (UV[I] * [S, -S] + [0, S]); cv2.fillPoly(mask, [q for q in np.round(t * 16).astype(np.int32)], 1, shift=4) if False else [cv2.fillConvexPoly(mask, q, 1, shift=4) for q in np.round(t * 16).astype(np.int32)]
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8)); ij = distance_transform_edt(mask == 0, return_distances=False, return_indices=True)
    for k, sz in sizes.items():
        a = np.asarray(Image.open(f'{OUT}/{name}_{k}.png').convert('RGB')); a = a[ij[0], ij[1]].copy()
        if name == 'hands' and k == 'orm': a[..., 0] = ((a[..., 0] / 255.) ** .55 * 255).astype(np.uint8)
        im = Image.fromarray(a); im = im.resize((sz, sz), Image.LANCZOS) if sz != S else im; f = f'{DST}/{name}_{k}.webp'; im.save(f, 'WEBP', quality=quality[k], method=6, use_sharp_yuv=True); print(f, os.path.getsize(f) // 1024, 'KB')
# how much of the sky each corner sees when the other things are around it: soft contact shadows for hands on the gun
from mathutils.bvhtree import BVHTree
def tree(parts):
    V, F, k = [], [], 0
    for v, f in parts: V.append(np.asarray(v)); F += [tuple(int(i) + k for i in q) for q in f]; k += len(v)
    V = np.concatenate(V); return BVHTree.FromPolygons([Vector(v) for v in V], F), V.min(0), V.max(0)
_r = np.random.default_rng(3); _u = np.stack([(np.arange(40) + .5) / 40, (np.arange(40) * .61803) % 1], 1); DIRS = np.stack([np.sqrt(_u[:, 0]) * np.cos(_u[:, 1] * 2 * np.pi), np.sqrt(_u[:, 0]) * np.sin(_u[:, 1] * 2 * np.pi), np.sqrt(1 - _u[:, 0])], 1)
def shade(P, N, T, reach=1.1, off=.012):
    bvh, lo, hi = T; key = np.concatenate([np.round(P, 3), np.round(N, 1)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); out = np.ones(len(first))
    for q, i in enumerate(first):
        p, n = P[i], N[i]
        if (p < lo - reach).any() or (p > hi + reach).any(): continue
        n = n / (np.linalg.norm(n) + 1e-9); t = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t); b = np.cross(n, t); o = Vector(p + n * off); s = 0.
        for d in DIRS @ np.stack([t, b, n]):
            h = bvh.ray_cast(o, Vector(d), reach)
            if h[0] is not None: s += 1 - (h[3] / reach) ** 1.5
        out[q] = 1 - s / len(DIRS)
    return out[inv.reshape(-1)]
def smooth_normals(V, F):
    V = np.asarray(V); N = np.zeros_like(V)
    for t in range(1, max(map(len, F)) - 1):
        T = np.array([(f[0], f[t], f[t + 1]) for f in F if len(f) > t + 1]); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(N, T[:, k], n) for k in range(3)]
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
_C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]])
def four(R, T): M = np.eye(4); M[:3, :3] = R; M[:3, 3] = T; return M
def three(M): return (_C @ M @ _C.T).round(5).reshape(-1).tolist()          # rows first
if __name__ == '__main__':
    from pose_all import *; what = sys.argv[1:] or ['rifle', 'hands', 'drone']; t0 = time.time()
    guns = [g for g in ('shotgun', 'railgun', 'launcher', 'arcgun', 'freezer', 'minigun', 'gravgun', 'bladegun') if g in what]
    if guns:
        G = Glove().dress(); PO = poses(G.J); T = []
        for fn, p in ((left_hold, PO[0]), (right_trig, PO[2])):
            X, (V, F, i) = fn(G, p); T.append(tree(list(zip(X, [G.F] + [q['F'] for q in G.parts])) + [(V, F)]))
        print('hands ready', round(time.time() - t0), flush=True)
    for g in guns:
        M = __import__(g); bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{g}.blend'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; C = {k: corners(o) for k, o in O.items() if k != 'screen'}; at3 = lambda p: [round(float(v), 4) for v in (p[0], p[2], -p[1])]
        for k in ('body', 'slide', 'bolt', 'trigger', 'mag', 'drum'):
            if k not in C: continue
            P, N, UV, I = C[k]; Q = P + [0, getattr(M, 'DY', 0), M.DZ] if k == 'drum' else P; add(k, g, P, N, UV, I, ao=np.stack([shade(Q, N, t) for t in T], 1))
        for k in ('glow', 'magglow', 'glass', 'glass2', 'ball', 'gauge', 'ice'):
            if k in C and (g, k) != ('gravgun', 'ball'): add(k, '', *C[k])      # the black hole between the claws is drawn by gun.js
        lo = min(c[0][:, 1].min() for c in C.values()); hi = max(c[0][:, 1].max() for c in C.values())
        write(g + '.bin', dict(sight=M.SIGHT, muzzle=at3(M.MUZZLE), port=at3(getattr(M, 'PORT', (.3, .4, 0))), drum=getattr(M, 'DZ', 0), **({'ahead': M.DY} if hasattr(M, 'DY') else {}), screen=dict(launcher=.17, minigun=.05).get(g, 0), long=[round(float(lo), 3), round(float(hi), 3)])); print(g, 'shaded', round(time.time() - t0), flush=True)
        if os.path.exists(f'{OUT}/{g}_normal.png') and 'nopics' not in what: pictures(g, [(C[k][2], C[k][3]) for k in ('body', 'slide', 'bolt', 'trigger', 'mag', 'drum') if k in C], dict(base=1536, normal=1536, orm=768), dict(base=84, normal=84, orm=78))
    if 'rifle' in what or 'hands' in what:
        bpy.ops.wm.open_mainfile(filepath=OUT + '/rifle.blend'); R = {k: bpy.data.objects[k] for k in ('near', 'far', 'bolt', 'handle', 'trigger', 'mag', 'glass')}; C = {k: corners(o) for k, o in R.items()}; raw = lambda k: ([v.co for v in R[k].data.vertices], [p.vertices for p in R[k].data.polygons])
        gun = [raw(k) for k in ('near', 'far', 'mag', 'handle', 'trigger')]
        G = Glove().dress(); PO = poses(G.J); uv = np.load(OUT + '/hands_uv.npz'); H = {}
        for name, fn, p in (('hold', left_hold, PO[0]), ('magh', left_mag, PO[1]), ('trig', right_trig, PO[2])):
            X, (V, F, i) = fn(G, p); fl = name == 'trig'; Ps, Ns, Us, Is, geo, base = [], [], [], [], [], 0
            for k, (x, f) in enumerate(list(zip(X, [G.F] + [q['F'] for q in G.parts])) + [(V, F)]):
                f = [tuple(map(int, q)) for q in f]; f2 = [q[::-1] for q in f] if (fl and k < len(X)) else f; n = smooth_normals(x, f2)
                if k == len(X): m = len(i['N']); s = np.sign((i['N'] * n[:m]).sum(1).mean()); n[:m] = i['N'] * s
                li = uv[f'f{k}']; cnt = uv[f'n{k}'][0]; P_, N_, U_ = x[li], n[li], uv[f'uv{k}']; q = np.arange(len(li)).reshape(-1, cnt); q = q if cnt == 3 else np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
                fn_ = np.cross(P_[q[:, 1]] - P_[q[:, 0]], P_[q[:, 2]] - P_[q[:, 0]]); wrong = (fn_ * N_[q[:, 0]]).sum(1).mean() < 0; q = q[:, ::-1] if wrong else q
                Ps.append(P_); Ns.append(N_); Us.append(U_); Is.append(q + base); base += len(li); geo.append((x, f))
            H[name] = [np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Is), geo]; print(name, 'corners', base, round(time.time() - t0), flush=True)
        lh, mh, th = (tree(H[k][4]) for k in ('hold', 'magh', 'trig'))
        # the gun: (shade from the left hand, shade from the right hand)
        for k in ('near', 'far', 'bolt', 'handle', 'trigger', 'mag'):
            P, N, UV, I = C[k]; a = np.stack([shade(P, N, lh), shade(P, N, th)], 1); add(k, 'rifle_b' if k in ('far', 'mag') else 'rifle_a', P, N, UV, I, ao=a)
        add('glass', '', *C['glass']); print('gun shaded', round(time.time() - t0), flush=True)
        # the hands: the left one carries both of its poses
        a = np.stack([shade(H['hold'][0], H['hold'][1], tree(gun[:2] + H['hold'][4][:1]), .8, .02), shade(H['magh'][0], H['magh'][1], tree(gun[2:3] + H['magh'][4][:1]), .8, .02)], 1); 
        # the left hand is stored around its own wrist, so the game can move it as a whole and only bend the fingers
        loc = lambda k, po: ((H[k][0] - po[1]) @ po[0], H[k][1] @ po[0]); (hp, hn), (mp, mn) = loc('hold', PO[0]), loc('magh', PO[1]); add('left', 'hands', hp, hn, H['hold'][2], H['hold'][3], morph=(mp, mn), ao=a)
        a = np.stack([np.ones(len(H['trig'][0])), shade(H['trig'][0], H['trig'][1], tree(gun[:1] + gun[2:] + H['trig'][4][:1]), .8, .02)], 1); add('right', 'hands', *H['trig'][:4], ao=a); print('hands shaded', round(time.time() - t0), flush=True)
        write('gun.bin', dict(sight=.848, muzzle=[0, 0, -6.42], port=[.29, -.03, -.38], hold=three(np.array(hold())), left=three(four(*PO[0][:2])), leftMag=three(four(*PO[1][:2]))))
        pictures('rifle_a', [(C[k][2], C[k][3]) for k in ('near', 'bolt', 'handle', 'trigger')]); pictures('rifle_b', [(C[k][2], C[k][3]) for k in ('far', 'mag')]); pictures('hands', [(H['hold'][2], H['hold'][3])], quality=dict(base=84, normal=70, orm=80))
    if 'drone' in what:
        bpy.ops.wm.open_mainfile(filepath=OUT + '/drone.blend'); D = {k: bpy.data.objects[{'arm1': 'arm0.001', 'arm3': 'arm2.001'}.get(k, k)] for k in ('body', 'arm0', 'arm1', 'arm2', 'arm3', 'rotor', 'eye', 'glow')}; D['rotor'].location = (0, 0, 0); C = {k: corners(o) for k, o in D.items()}
        for k, c in C.items(): add(k, '' if k in ('eye', 'glow') else 'drone', *c)
        write('drone.bin', dict(ducts=[[float(x), float(z) + .035, -float(y)] for x, y, z in __import__('drone').DUCT]))
        pictures('drone', [(C[k][2], C[k][3]) for k in ('body', 'arm0', 'arm1', 'arm2', 'arm3', 'rotor')], dict(base=1024, normal=1024, orm=512))
    if 'foes' in what:
        bpy.ops.wm.open_mainfile(filepath=OUT + '/foes.blend'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; core = next(o for o in O.values() if [m.name for m in o.data.materials if m] == ['core']); C = {}
        def merged(*names):
            P, N, U, I, base = [], [], [], [], 0
            for n in names: p, q, u, i = corners(O[n]); P.append(p); N.append(q); U.append(u); I.append(i + base); base += len(p)
            return [np.concatenate(k) for k in (P, N, U, I)]
        for k in ('dart', 'crawler', 'femur', 'tibia', 'heavy', 'shieldr', 'shieldl', 'gun'): C[k] = corners(O[k]); add(k, 'foes', *C[k])
        for k, parts in (('dartlit', ('dartglow', 'darteye')), ('crawlerlit', ('crawlerglow', 'crawlereye')), ('heavylit', ('heavyglow',))): add(k, '', *merged(*parts))
        add('core', '', *corners(core)); write('foes.bin'); pictures('foes', [(c[2], c[3]) for c in C.values()], dict(base=1024, normal=1024, orm=512))

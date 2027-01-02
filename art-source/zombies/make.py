# One zombie: body, clothes, teeth, eyes and hair as fine meshes with painted-on death, a light copy with bones, and the pictures baked from one to the other.
import sys, os; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/zom']
from paint import *; from shape import *; from mathutils.bvhtree import BVHTree
import paint
BONES = [('hips', 'root'), ('spine1', 'spine04'), ('spine2', 'spine03'), ('chest', 'spine02'), ('neck', 'neck01'), ('head', 'head'), ('jaw', 'jaw')] + [(a + s, b + s) for s in ('.L', '.R') for a, b in (('clav', 'clavicle'), ('arm', 'upperarm01'), ('fore', 'lowerarm01'), ('hand', 'wrist'), ('fingers', 'finger3-1'), ('thigh', 'upperleg01'), ('shin', 'lowerleg01'), ('foot', 'foot'))]
UP = dict(hips=None, spine1='hips', spine2='spine1', chest='spine2', neck='chest', head='neck', jaw='head'); [UP.update({'clav' + s: 'chest', 'arm' + s: 'clav' + s, 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'fingers' + s: 'hand' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s}) for s in ('.L', '.R')]
MH = {b: a for a, b in BONES}; NAMES = [a for a, _ in BONES]
def owner(h, b):       # which of the few game bones a MakeHuman bone goes with
    s = b[-2:] if b[-2:] in ('.L', '.R') else ''
    if b.startswith(('finger2', 'finger3', 'finger4', 'finger5')): return 'fingers' + s
    while b not in MH:
        b = h.parent[b]
        if b is None: return 'hips'
    return MH[b]
def few(h, W): out = np.zeros((len(W), len(NAMES)), np.float32); [out.__setitem__((slice(None), NAMES.index(owner(h, b))), out[:, NAMES.index(owner(h, b))] + W[:, i]) for i, b in enumerate(h.bones)]; return out
CUTS = dict(      # ragged ends: bone, how far along it the cloth stops, how uneven (m)
    suit=[('lowerarm01.L', .35, .05), ('upperleg02.R', 1.5, .05), ('lowerarm01.R', 1.8, .02)], worker=[('lowerleg01.L', .35, .06), ('upperarm01.R', .9, .05)], drifter=[('lowerarm01.R', .2, .06), ('lowerleg01.R', 1.0, .06)], gown=[])
CUTS['warden'] = [('lowerarm01.L', .55, .07), ('lowerarm01.R', 1.25, .05)]
CUTS['spitter'] = [('lowerleg01.L', .3, .07), ('upperleg02.R', .85, .06)]
def boundary(V, F):
    from collections import Counter
    c = Counter(); [c.update([tuple(sorted((f[i], f[(i + 1) % len(f)])))]) for f in F for i in range(len(f))]; return np.unique(np.array([e for e, n in c.items() if n == 1]).ravel())
def ends(V, F, who=''):          # the open edges where a piece of cloth ends, but not where it begins (a waistband under a jacket, a collar)
    from collections import Counter
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    E = np.array([sorted((f[i], f[(i + 1) % len(f)])) for f in F for i in range(len(f))]); n = len(V); part = cc(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)), False)[1]; c = Counter(map(tuple, E)); B = np.array([e for e, k in c.items() if k == 1])
    if not len(B): return np.zeros(0, int)
    loop = cc(coo_matrix((np.ones(len(B)), (B[:, 0], B[:, 1])), (n, n)), False)[1]; out = []
    for l in np.unique(loop[B[:, 0]]):
        q = np.unique(B[loop[B[:, 0]] == l]); mine = part == part[q[0]]
        m = V[q].mean(0); ok = m[2] < V[mine, 2].mean() + .1
        if who == 'worker': ok = len(q) > 9 and (abs(m[0]) > .2 or m[2] < .3)
        if who == 'gown': ok = m[2] < .6 and np.ptp(V[q, 2]) > .02
        if ok: out.append(q)
    return np.concatenate(out) if out else np.zeros(0, int)
def nearest(P, Q):
    from scipy.spatial import cKDTree
    return cKDTree(Q).query(P)[0]
def weld(V, F):        # same place, same corner: some clothes are split along their seams
    _, first, inv = np.unique(np.round(V, 5), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); return first, inv
def claw(h):           # fingers bent for good
    P = {}
    for s, k in (('.L', 1), ('.R', -1)):
        for f in range(1, 6):
            for j, a in ((1, .28), (2, .62), (3, .5)):
                b = f'finger{f}-{j}{s}'; d = h.tail[b] - h.head[b]; d /= np.linalg.norm(d); side = h.head['finger5-1' + s] - h.head['finger2-1' + s]; side /= np.linalg.norm(side)
                ax = side if f > 1 else np.cross(d, side); P[b] = rot(ax, a * k * (1 if f > 1 else -.35) * (.8 + .12 * f))
    return P
def turned(h, spec):     # chained turns: each bone's own, carried by its parents
    out = {}
    def get(b):
        if b in out: return out[b]
        p = h.parent[b]
        if p: R, at = get(p); at = at + R @ (h.head[b] - h.head[p])
        else: R, at = np.eye(3), h.head[b]
        out[b] = (R @ spec[b] if b in spec else R, at); return out[b]
    [get(b) for b in h.bones]; return out
from sick import trim, grow
def pieces(name, tall=None):
    h, w = build(name); H = h.V[h.body][:, 2].max(); k = (tall or 1.78) / H; P = turned(h, claw(h)); out = []; hid = []; far = np.full(len(h.V), 9.)
    for n in w['wear']:
        c = trim(name, h, h.wear(n)); hid.append(c['hides']); b = boundary(c['V'], c['F']); first, inv = weld(c['V'], c['F']); F2 = [tuple(inv[list(f)]) for f in c['F']]; Vw = c['V'][first]; b2 = ends(Vw, F2, name); hem = nearest(c['V'], Vw[b2]) if len(b2) else np.full(len(c['V']), 9.)
        if not n.startswith('shoes'):
            low = c['V'][:, 2] < h.head['neck01'][2] - .12; cut = np.full(len(c['V']), 9.); E = Vw[b2]; E = E[E[:, 2] < h.head['neck01'][2] - .1]; hem = nearest(c['V'], E) if len(E) else hem; far = np.minimum(far, nearest(h.V, E)) if len(E) else far
            for bone, t, rough in CUTS[name]:
                a, e = h.head[bone], h.tail[bone]; d = e - a; L = np.linalg.norm(d); d /= L; s = 1 if bone[-1] == 'L' else -1
                def along(V, W): own = W[:, [i for i, q in enumerate(h.bones) if q.endswith(bone[-2:]) and (q.startswith(('lowerarm', 'upperarm', 'wrist', 'finger', 'metacarp', 'shoulder')) if 'arm' in bone else q.startswith(('lowerleg', 'upperleg', 'foot', 'toe')))]].sum(1); return np.where(own > .5, t * L - (V - a) @ d, 9.)
                cut = np.minimum(cut, along(c['V'], c['W'])); far = np.minimum(far, np.where(along(h.V, h.W) < .1, 0, far))
            if name == 'gown': hem = np.where(c['V'][:, 2] < .8 / k, hem, 9.)          # only the skirt is in rags, the rest of the dress is whole
            hem = np.minimum(hem, cut)
        out.append(dict(kind='shoe' if n.startswith('shoes') else 'cloth', hem=hem, **c))
    gone = np.zeros(len(h.V), bool); [gone.__setitem__(q, True) for q in hid]; gone &= far > .11; gone[13380:] = True; keep = ~gone[h.F].all(1) & (h.F < 13380).all(1)
    out.insert(0, dict(kind='skin', name='body', V=h.V, W=h.W, F=[tuple(f) for f in h.F[keep]], UV=h.UV, FUV=[tuple(f) for f in h.FUV[keep]], mat=dict(diffuse=w['skin']), hem=np.full(len(h.V), 9.)))
    for n, kd in ((w['hair'], 'hair'), ('teeth_teeth_base', 'teeth'), ('eyes_low-poly', 'eye')):
        if n: c = h.wear(n); out.append(dict(kind=kd, hem=np.full(len(c['V']), 9.), **c))
    for p in out: p['V'] = h.skin(p['V'], p['W'], P) * k; p['G'] = few(h, p['W']); p['hem'] = p['hem'] * k
    J = {g: P[m][1] * k for g, m in BONES}; mark = {m: h.where(P, m, 'tail') * k for m in ('head', 'jaw', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R', 'finger3-3.L', 'finger3-3.R', 'eye.L', 'eye.R')}; mark['mouth'] = (P['jaw'][1] * k + mark['jaw']) / 2
    grow(name, h, P, k, out, J, mark); return h, w, out, J, mark

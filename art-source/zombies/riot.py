# What the warden wears over its uniform: a helmet with a broken visor, a vest, shoulder pads and shin guards, all worn and dirty. Each of them
# hangs on a bone of its own, so that the game can take it off. Every plate is cut out of the surface of the clothed body, lifted off it and
# given an edge. Metres, z up, facing -y. python riot.py look|low   for a picture of it
import sys; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/zom']
from low import *; import kit, paint as pt
from mathutils.bvhtree import BVHTree
K = 10.      # painted at ten times its size, like the guns, so the same paints fit
PIECES = [('helmet', 'head'), ('visor', 'head'), ('vest', 'chest'), ('pad.L', 'arm.L'), ('pad.R', 'arm.R'), ('guard.L', 'shin.L'), ('guard.R', 'shin.R')]; ALL = NAMES + [a for a, _ in PIECES]; IX = {n: i for i, n in enumerate(NAMES)}
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12); PARTS_ = []
def normals(V, F): N = np.zeros_like(V); a = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); [np.add.at(N, F[:, i], a) for i in range(4)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def relax(V, F, k, n):
    from scipy.sparse import coo_matrix
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]); E = np.unique(np.sort(E[E[:, 0] != E[:, 1]], 1), axis=0); m = len(V); A = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (m, m)).tocsr(); d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]; k = np.broadcast_to(np.asarray(k, float), (m,))[:, None]
    for i in range(n):
        for s in (.55, -.57): V = V + (A @ V / d - V) * k * s
    return V
def put_on(h, ps, J_, mark_):      # the surface to cut from: the body with its clothes on, smooth
    global VP, NP, FB, FACE_C, FACE_N, FACE_W, W23, J, M_
    J, M_ = J_, mark_; FB = h.F[(h.F < 13380).all(1)]; V = ps[0]['V'].copy(); W23 = few(h, h.W); N = normals(V, FB); CV, CF, n = [], [], 0
    for p in ps:
        if p['kind'] in ('cloth', 'shoe'): CV.append(p['V']); CF += [tuple(int(i) + n for i in f) for f in p['F']]; n += len(p['V'])
    CV = np.concatenate(CV); T = BVHTree.FromPolygons([Vector(v) for v in CV], CF); up = np.zeros(len(V))
    for i in np.unique(FB):
        hit = T.ray_cast(Vector(V[i] + N[i] * .07), Vector(-N[i]), .085)
        if hit[0] is not None and abs(hit[1].dot(Vector(N[i]))) > .35: up[i] = max(0, .07 - hit[3])
    V = relax(V + N * up[:, None], FB, 1., 260); VP = V + normals(V, FB) * .004; NP = normals(VP, FB); FACE_C = VP[FB].mean(1); FACE_N = np.cross(VP[FB[:, 2]] - VP[FB[:, 0]], VP[FB[:, 3]] - VP[FB[:, 1]]); FACE_N /= np.maximum(np.linalg.norm(FACE_N, axis=1, keepdims=True), 1e-12); FACE_W = W23[FB].mean(1)
def tube(o, v, n, bones, lo, hi, wide=math.pi, nk=5, nj=4, least=.5):      # how far the clothed body reaches round an axis, as one smooth shape that stays outside of it. Gives a place for (turn from n, how far along, how far out)
    o = np.asarray(o, float); v = unit(v); n = np.asarray(n, float); n = unit(n - v * (n @ v)); u = np.cross(v, n); ids = np.unique(FB); Q = VP[ids] - o; w = W23[ids][:, [IX[b] for b in bones]].sum(1); t = Q @ v; a = np.arctan2(Q @ u, Q @ n); ok = (w > least) & (t > lo - .02) & (t < hi + .02) & (np.abs(a) < wide)
    def basis(a, t): t = (np.atleast_1d(t) - (lo + hi) / 2) / ((hi - lo) / 2); a = np.atleast_1d(a); return np.stack([f(k * a) * t ** j for k in range(nk) for f in ((np.cos, np.sin) if k else (np.cos,)) for j in range(nj)], 1)
    A = basis(a[ok], t[ok]); r = np.hypot(Q @ u, Q @ n)[ok]; W = np.ones(len(r)); I = np.eye(A.shape[1]) * 1e-3
    for i in range(14): c = np.linalg.solve(A.T @ (A * W[:, None]) + I, A.T @ (r * W)); W = np.where(r > A @ c, 1., .22)
    print('tube', bones[0], len(r), 'off by', (r - A @ c).min().round(3), (r - A @ c).max().round(3))
    return lambda a, t, g=0.: o + v * t + (n * math.cos(a) + u * math.sin(a)) * (float((basis(a, t) @ c)[0]) + g)
def moulded(tb, TS, AS, lift, thick, mat, bulge=0., bevel=.006, name='moulded', turn=0., nu=40, nv=5, nl=8):      # a plate that follows such a shape: how far round it goes at each height
    k = len(TS) - 1
    def fn(s, t): z = np.interp(t, np.linspace(0, 1, k + 1), TS); a = (2 * s - 1) * np.interp(z, TS, AS); return tb(a + turn, z, lift + bulge * (1 - (2 * s - 1) ** 4) * (1 - (2 * t - 1) ** 4))
    return sheet(fn, few_(nu, nl), few_(nv, 1) * k, mat, thick, bevel, name, mid=tb(turn, (TS[0] + TS[-1]) / 2, -.06))
def keep(o, piece):
    if o is not None: PARTS_.append((o, piece))
    return o
def both_(o, piece): keep(o, piece); return keep(dup(o, mirror='x'), piece.replace('.L', '.R')) if o is not None else None
def frame(o, along, out): v = unit(along); n = np.asarray(out, float); n = unit(n - v * (n @ v)); return np.asarray(o, float), np.cross(v, n), v, n
def plate(fr, pts, bones, lift=.008, thick=.016, mat='plate', bevel=.004, seg=2, facing=.12, deep=.3, swell=0., flare=None, name='plate', fine=0):
    o, u, v, n = fr; pts = np.array(pts, float); nx_ = np.roll(pts, -1, 0); area = (pts[:, 0] * nx_[:, 1] - pts[:, 1] * nx_[:, 0]).sum()
    if area < 0: pts = pts[::-1]
    pick = (FACE_N @ n > facing) & (FACE_W[:, [IX[b] for b in bones]].sum(1) > .3) & (np.abs((FACE_C - o) @ n) < deep); r = (FACE_C - o); m = .05; uu, vv = r @ u, r @ v; pick &= (uu > pts[:, 0].min() - m) & (uu < pts[:, 0].max() + m) & (vv > pts[:, 1].min() - m) & (vv < pts[:, 1].max() + m); fs = FB[pick]
    ids, inv = np.unique(fs, return_inverse=True); inv = inv.reshape(-1, 4); P = VP[ids]; Nn = NP[ids]; q = P - o; a, b = q @ u, q @ v; c0 = pts.mean(0); half = np.ptp(pts, axis=0) / 2; bow = np.clip(1 - ((a - c0[0]) / half[0]) ** 2, 0, 1) * np.clip(1 - ((b - c0[1]) / half[1]) ** 2, 0, 1); up = lift + swell * bow
    if flare: up = up + flare(a, b)
    P = P + (Nn * .55 + n * .45) * np.broadcast_to(up, (len(P),))[:, None]; bm = bmesh.new(); vs = [bm.verts.new(p) for p in P]
    for f in inv:
        k = list(dict.fromkeys(f.tolist()))
        if len(k) > 2:
            try: bm.faces.new([vs[i] for i in k])
            except ValueError: pass
    if fine and not LIGHT[0]: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=fine, use_grid_fill=True, smooth=.6)
    for i in range(len(pts)):
        p, e = pts[i], pts[(i + 1) % len(pts)] - pts[i]; no = u * e[1] - v * e[0]; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=o + u * p[0] + v * p[1], plane_no=no, clear_outer=True, dist=1e-5)
    left = set(bm.faces); best = None
    while left:
        f0 = left.pop(); grp = [f0]; st = [f0]
        while st:
            f = st.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if g in left: left.discard(g); grp.append(g); st.append(g)
        s = sum(g.calc_area() for g in grp); d = min((np.linalg.norm([(np.array(g.calc_center_median()) - o) @ u - c0[0], (np.array(g.calc_center_median()) - o) @ v - c0[1]]) for g in grp)); k = s / (1 + d * 30)
        if best is None or k > best[0]: best = (k, grp)
    if best is None: print('nothing left of', name); bm.free(); return None
    keepf = set(best[1]); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keepf], context='FACES'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0028); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=.0015); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.dot(Vector(n)) * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return edged(bm, n, thick, mat, bevel, seg, name)
def edged(bm, n, thick, mat, bevel, seg, name):      # edges: straight down towards the body. n: out of it, or None for along each corner's own normal
    B = [e for e in bm.edges if len(e.link_faces) == 1]; ring = {}
    for e in B:
        for w in e.verts:
            if w not in ring: q = np.array(w.normal); ring[w] = bm.verts.new(np.array(w.co) - (q if n is None else q * .5 + n * .5) * thick)
    for e in B: f = e.link_faces[0]; l = next(l for l in f.loops if l.edge == e); a_, b_ = l.vert, l.link_loop_next.vert; bm.faces.new((b_, a_, ring[a_], ring[b_]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o_ = setmat(obj(me, name), mat)
    if bevel and not LIGHT[0]: kit.round_(o_, bevel, seg, 38)
    else: kit.smooth(o_, 40)
    return o_
# A sheet over a grid: fn(s, t) gives a place, s and t from 0 to 1.
def sheet(fn, nu, nv, mat, thick=.008, bevel=.002, name='sheet', ok=None, mid=None):      # mid: a place on its inner side
    bm = bmesh.new(); G = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            if ok is None or ok((i + .5) / nu, (j + .5) / nv): bm.faces.new((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.normal_update()
    if mid is not None and sum(f.normal.dot(f.calc_center_median() - Vector(mid)) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.normal_update()
    if thick: return edged(bm, None, thick, mat, bevel, 2, name)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return kit.smooth(setmat(obj(me, name), mat), 60)
def slab(x, y, z, w, d, hgt, mat, bev, rot=None): return kit.box(x, y, z, w, d, hgt, mat, 0 if LIGHT[0] else bev, 2, rot, 'slab')
def warp_(o, fn): V = np.array([v.co for v in o.data.vertices]); o.data.vertices.foreach_set('co', np.asarray(fn(V), float).ravel()); o.data.update(); return o
def skin_at(a, z): q = VP[np.unique(FB)]; q = q[(np.abs(q[:, 2] - z) < .014) & (np.abs(q[:, 0]) < .25)]; c = np.array([0, np.median(q[:, 1])]); d = q[:, :2] - c; b = np.arctan2(d[:, 0], -d[:, 1]); near = np.abs(np.angle(np.exp(1j * (b - a)))) < .16; r = np.hypot(*d[near].T).max() if near.any() else .15; return np.array([c[0] + np.sin(a) * r, c[1] - np.cos(a) * r, z])
TORSO = ['hips', 'spine1', 'spine2', 'chest', 'neck', 'clav.L', 'clav.R', 'arm.L', 'arm.R']; UPZ = (0, 0, 1.); even = lambda pts: pts + [(-x, f) for x, f in pts[::-1] if abs(x) > 1e-6]
LIGHT = [False]; few_ = lambda a, b: b if LIGHT[0] else a
# ---- the helmet. A shell round the skull, open in front, with a rail for the visor, ridges on top and a guard for the neck
HC = np.array([0, -.050, 1.787]); HR = np.array([.129, .151, .142])
def dome(a, t, grow=0.):      # a: round from the front towards its left; t: from the top (0) over the widest place (.5) down to the rim (1)
    if t < .5: th = t * math.pi; r, z = math.sin(th), math.cos(th) * HR[2]
    else: q = (t - .5) * 2; r, z = 1 - .035 * q * q, -.150 * q
    return HC + [math.sin(a) * r * (HR[0] + grow), -math.cos(a) * r * (HR[1] + grow), z + (grow if t < .5 else 0) * (math.cos(t * math.pi) if t < .5 else 0)]
def helmet():
    n = few_(64, 18); rows_ = few_(30, 7)
    bm = bmesh.new(); ts = [0] + [.5 * ((i + 1) / rows_) ** .9 for i in range(rows_)] + [.5 + .5 * (i + 1) / few_(14, 3) for i in range(few_(14, 3))]; R_ = []
    for t in ts: R_.append([bm.verts.new(dome(0, 0))] * n if t == 0 else [bm.verts.new(dome(i / n * 2 * math.pi, t)) for i in range(n)])
    for A, B in zip(R_, R_[1:]):
        for i in range(n): f = list(dict.fromkeys((A[i], B[i], B[(i + 1) % n], A[(i + 1) % n]))); bm.faces.new(f) if len(f) > 2 else None
    bm.normal_update()
    if sum(f.normal.dot(Vector(f.calc_center_median() - Vector(HC))) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new('shell'); bm.to_mesh(me); bm.free(); o = setmat(obj(me, 'shell'), 'plate'); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .011; m.offset = -1; m.use_even_offset = True; apply_mods(o)
    Y, Z = HC[1], HC[2]; kit.cut(o, kit.prism([(Y - .30, Z + .030), (Y - .085, Z + .030), (Y - .052, Z + .006), (Y - .030, Z - .050), (Y - .024, Z - .105), (Y - .040, Z - .20), (Y - .30, Z - .20)], 'x', -.3, .3, 'rubber', 0))
    if not LIGHT[0]: kit.round_(o, .0035, 2, 38)
    else: kit.smooth(o, 42)
    o.name = 'shell'; keep(o, 'helmet')
    band = lambda a0, a1, t0, t1, g, mat, thick, name, nu=24, nv=3, bev=.0025: keep(sheet(lambda s, t: dome(a0 + (a1 - a0) * s, t1 + (t0 - t1) * t, g), few_(nu, max(3, nu // 3)), few_(nv, 1), mat, thick, bev, name, mid=HC), 'helmet')
    T = lambda z: math.acos(min(1, z / HR[2])) / math.pi      # which row is this high above the widest place
    band(-1.55, 1.55, T(.072), T(.018), .0115, 'rubber', .013, 'rail', 36); band(-.30, .30, T(.108), T(.078), .0085, 'plate2', .010, 'badge', 12)
    for x0, w, g in ((0, .020, .011), (.050, .011, .008), (-.050, .011, .008)):      # ridges from front to back
        def ridge(s, t, x0=x0, w=w, g=g): x = x0 + (t - .5) * w; th = -1.02 + s * 2.35; r = math.sqrt(max(0, 1 - (x / (HR[0] + g)) ** 2)); return HC + [x, (HR[1] + g) * r * math.sin(th), (HR[2] + g) * r * math.cos(th)]
        keep(sheet(ridge, few_(30, 7), 2, 'accent' if x0 == 0 else 'plate', .016, .003, 'ridge', mid=HC), 'helmet')
    for s in (-1, 1):
        at = HC + [s * .137, -.012, .020]; keep(kit.cyl(*at, .030, .020, 'x', 'plate2', few_(28, 9), bevel=few_(.004, 0)), 'helmet'); keep(kit.cyl(*(at + [s * .010, 0, 0]), .017, .014, 'x', 'steel', few_(20, 7), bevel=few_(.003, 0)), 'helmet')
    def neck(s, t): a = math.pi - 1.25 + 2.5 * s; r = .985 + .16 * t ** 1.4; return HC + [math.sin(a) * r * HR[0], -math.cos(a) * r * HR[1], -.128 - .075 * t]
    keep(sheet(neck, few_(30, 9), few_(6, 2), 'rubber', .010, .003, 'nape', mid=HC - [0, 0, .15]), 'helmet'); band(math.pi - 1.1, math.pi + 1.1, T(.030), .5 + .17, .0065, 'plate2', .008, 'rear', 22)
VA, VZ = 1.34, (1.838, 1.606)      # the visor: how far round it goes on each side, and from where to where
def sight(s, t): a = (s - .5) * 2 * VA; b = .007 * math.sin(t * math.pi); z = VZ[0] + (VZ[1] - VZ[0]) * t; k = 1 - .05 * max(0, t - .45) ** 1.5; return np.array([math.sin(a) * (.157 + b) * k, -.050 - math.cos(a) * (.180 + b) * k, z])
def visor():
    o = sheet(sight, few_(56, 12), few_(18, 4), 'glass', 0 if LIGHT[0] else .005, 0 if LIGHT[0] else .0012, 'glass', mid=HC - [0, 0, .07]); me = o.data; l = me.uv_layers.new(name='vis'); V = np.array([v.co for v in me.vertices]); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); a = np.arctan2(V[:, 0] / .157, -(V[:, 1] + .050) / .180); l.data.foreach_set('uv', np.stack([a / (2 * VA) + .5, (V[:, 2] - VZ[1]) / (VZ[0] - VZ[1])], 1)[vi].astype(np.float32).ravel()); keep(o, 'visor')
    edge = lambda t0, t1, g, mat, name: keep(sheet(lambda s, t: (lambda p: p + unit([p[0], p[1] + .05, 0]) * g)(sight(s, t1 + (t0 - t1) * t)), few_(56, 12), 1, mat, .009, .0025, name, mid=HC - [0, 0, .07]), 'visor'); edge(-.01, .085, .0045, 'plate2', 'top'); edge(.965, 1.02, .004, 'rubber', 'bottom')
# ---- the vest: a plate in front and one behind, straps over the shoulders, webbing round the sides, pouches and a collar
def vest():
    tb = tube((0, 0, 0), (0, 0, 1), (0, -1, 0), ['hips', 'spine1', 'spine2', 'chest', 'neck', 'clav.L', 'clav.R'], 1.05, 1.55, least=.85, nk=6)
    keep(moulded(tb, [1.148, 1.172, 1.235, 1.345, 1.440, 1.500, 1.530], [.60, .80, 1.13, 1.17, .95, .70, .56], .010, .026, 'plate', .012, .008, 'breast'), 'vest'); keep(moulded(tb, [1.388, 1.402, 1.462, 1.476], [.66, .72, .72, .66], .024, .010, 'plate2', .010, .003, 'panel', nv=3, nl=6), 'vest')
    for z, m_ in ((1.296, 'boot'), (1.334, 'tape')): keep(moulded(tb, [z, z + (.024 if m_ == 'boot' else .030)], [1.02, 1.02], .0235, .006, m_, .008, .0015, 'web', nv=3), 'vest')
    for a, w, d in ((-.62, .066, .040), (-.20, .074, .046), (.24, .074, .046), (.68, .058, .036)):
        n = np.array([math.sin(a), -math.cos(a), 0]); at = lambda z, out: np.array([*(tb(a, 1.215, .020) + n * out)[:2], z]); keep(slab(*at(1.210, d / 2), w, d, .100, 'boot', .008, (0, 0, a)), 'vest'); keep(slab(*at(1.244, d * .62), w * 1.07, d * .92, .040, 'boot', .005, (0, 0, a)), 'vest'); keep(slab(*at(1.229, d * 1.10), .013, .004, .016, 'steel', .001, (0, 0, a)), 'vest')
    keep(moulded(tb, [1.148, 1.172, 1.235, 1.345, 1.460, 1.520, 1.556], [.60, .80, 1.10, 1.14, 1.00, .78, .56], .008, .024, 'plate', .010, .008, 'spine', math.pi), 'vest'); keep(moulded(tb, [1.392, 1.408, 1.490, 1.506], [.74, .80, .80, .74], .020, .010, 'plate2', .008, .003, 'panel2', math.pi, nv=3, nl=6), 'vest')
    for z, m_ in ((1.205, 'boot'), (1.256, 'tape')): keep(moulded(tb, [z, z + (.026 if m_ == 'boot' else .034)], [.98, .98], .020, .006, m_, .007, .0015, 'web2', math.pi, nv=3), 'vest')
    for z in (1.180, 1.264):
        for s_ in (1, -1): keep(sheet(lambda s, t, s_=s_: tb(s_ * (1.00 + 1.12 * s), z + .060 * t, .012), few_(20, 4), few_(4, 1), 'boot', .010, .002, 'girth', mid=(0, 0, z)), 'vest')
    sd = tube((0, .004, 1.455), (1, 0, 0), (0, 0, 1), ['spine2', 'chest', 'neck', 'clav.L', 'arm.L'], .055, .165, 1.85, 5, 3, least=.4)      # over the shoulder, from front to back
    both_(sheet(lambda s, t: sd(1.50 - 2.94 * s, .104 + .010 * math.sin(s * math.pi) + (t - .5) * (.072 - .010 * abs(2 * s - 1)), .004 + .010 * math.sin(s * math.pi)), few_(36, 8), few_(6, 1), 'plate', .016, .005, 'strap', mid=(.108, 0, 1.45)), 'vest'); both_(sheet(lambda s, t: sd(.62 - 1.10 * s, .114 + (t - .5) * .044, .023), few_(16, 3), few_(4, 1), 'plate2', .010, .002, 'strap2', mid=(.108, 0, 1.45)), 'vest')
    c = kit.lathe([(0, .126), (.040, .117), (.070, .112), (.075, .107), (.070, .101), (.020, .108), (0, .118), (0, .126)], (0, 0, 0), 'z', 'plate', few_(44, 14)); warp_(c, lambda V: np.stack([V[:, 0] * .96, V[:, 1] * .98 + .012 - V[:, 2] * .55, V[:, 2] * np.where(V[:, 1] < 0, 1 + V[:, 1] * 4.2, 1.) + V[:, 1] * .36 + 1.545], 1)); keep(c, 'vest')
# ---- what stays on it: a belt with a guard in front
def belt():
    for a in np.linspace(-math.pi, math.pi, 15)[:-1]:
        p = skin_at(a, 1.005); n = unit([math.sin(a), -math.cos(a), 0]); keep(slab(*(p + n * .007), .098, .010, .048, 'boot', .002, (0, 0, a)), 'hips')
    for a, w, d, hgt, m in ((0, .060, .016, .050, 'steel'), (.62, .060, .034, .078, 'boot'), (-.62, .060, .034, .078, 'boot'), (1.25, .050, .036, .100, 'boot'), (2.4, .070, .038, .080, 'boot'), (-2.4, .070, .038, .080, 'boot')): p = skin_at(a, 1.0); n = unit([math.sin(a), -math.cos(a), 0]); keep(slab(*(p + n * (d / 2 + .010) - [0, 0, .010]), w, d, hgt, m, .005, (0, 0, a)), 'hips')
    p = skin_at(-1.45, 1.0) + [-.030, 0, 0]; keep(kit.cyl(p[0], p[1], .865, .017, .36, 'z', 'rubber', few_(18, 7), bevel=few_(.005, 0)), 'hips'); keep(kit.cyl(p[0], p[1], 1.030, .024, .020, 'z', 'steel', few_(18, 7), bevel=few_(.003, 0)), 'hips')      # a truncheon
def pads():
    a, e = J['arm.L'], J['fore.L']; tb = tube(a, e - a, (.62, -.10, .78), ['arm.L', 'clav.L', 'fore.L', 'chest', 'neck'], -.10, .235, 1.75, 4, 4)
    both_(moulded(tb, [-.088, -.066, -.010, .062, .112, .146], [.52, .86, 1.30, 1.30, 1.02, .40], .012, .024, 'plate', .018, .007, 'cup', nu=30, nl=6), 'pad.L')
    both_(moulded(tb, [-.058, -.042, .002, .050, .084], [.46, .66, .88, .84, .46], .034, .012, 'plate2', .012, .004, 'cup2', nu=22, nl=4), 'pad.L')
    both_(moulded(tb, [.124, .138, .196, .222], [1.12, 1.24, 1.16, .66], .006, .016, 'plate2', .006, .005, 'lame', nu=26, nl=5), 'pad.L')
def guards():
    a, e = J['shin.L'], J['foot.L']; tb = tube(a + [0, 0, .01], e - a, (.10, -1, 0), ['shin.L', 'thigh.L', 'foot.L'], -.08, .43, nk=5)
    both_(moulded(tb, [-.072, -.052, .002, .050, .080], [.72, 1.02, 1.28, 1.06, .48], .010, .024, 'plate', .022, .007, 'knee', nu=26, nl=6), 'guard.L'); both_(moulded(tb, [-.040, -.026, .016, .032], [.46, .62, .62, .46], .0365, .010, 'plate2', .007, .003, 'knee2', nu=16, nl=3, nv=4), 'guard.L')
    both_(moulded(tb, [.088, .104, .200, .320, .398, .428], [1.06, 1.20, 1.28, 1.20, 1.00, .44], .006, .022, 'plate', .010, .006, 'shin', nu=26, nl=6), 'guard.L'); both_(moulded(tb, [.118, .240, .382], [.30, .27, .24], .020, .010, 'tape', .006, .004, 'keel', nu=8, nl=1, nv=7), 'guard.L')
    for z in (.135, .300): both_(moulded(tb, [z, z + .034], [1.95, 1.95], .006, .007, 'boot', 0, .0015, 'tie', math.pi, nu=30, nl=6, nv=3), 'guard.L')
def everything():
    PARTS_.clear(); helmet(); visor(); vest(); belt(); pads(); guards()
    if LIGHT[0]: [lighten(o) for o, _ in PARTS_]
    return list(PARTS_)
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def lighten(o):      # joins what is flat, but keeps the corners
    if o.name.startswith('glass'): return
    m = o.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(7. if o.name.startswith('shell') else 3.); m.delimit = {'SHARP', 'MATERIAL'}; apply_mods(o); kit.smooth(o, 42)
# ---- the paint. Lettering and claw marks are seen from the front and from behind; metres, x to its own left (the reader's right)
TD = '/home/user/work/art/zom/tex/'
def letters():
    from PIL import Image, ImageDraw, ImageFont, ImageFilter; X, Z = 1.3, 2.0; px = 1000; out = {}; R = np.random.default_rng(7)
    for side in ('f', 'b'):
        im = [Image.new('L', (int(X * px), int(Z * px))) for _ in range(3)]; d = [ImageDraw.Draw(i) for i in im]; at = lambda x, z: ((x + X / 2) * px, (Z - z) * px); f = lambda s, w='700': ImageFont.truetype(f'/home/user/work/art/font-{w}.ttf', int(s * px)); t = lambda c, x, z, s, size, w='700': d[c].text(at(x, z), s, 255, f(size, w), 'mm')
        def claws(x, z, dx, dz, n, gap, wide):      # n gouges side by side, each thin at both ends
            v = unit([dx, dz]); q = np.array([-v[1], v[0]]); L = math.hypot(dx, dz)
            for i in range(n):
                a = np.array([x, z]) + q * gap * i + v * R.uniform(-.02, .02); k = R.uniform(.72, 1.1); P = [(a + v * L * k * s + q * (math.sin(s * 3 + i) * .004), wide * math.sin(math.pi * min(1, s * 1.0 + .03)) ** .6 * (1 - .25 * s)) for s in np.linspace(0, 1, 24)]; d[1].polygon([at(*(c + q * w / 2)) for c, w in P] + [at(*(c - q * w / 2)) for c, w in P[::-1]], 255)
        if side == 'f':
            t(0, 0, 1.433, 'WARDEN', .058); t(0, 0, 1.787 + .093, '07', .026); claws(.118, 1.502, -.150, -.170, 4, .019, .0062); claws(-.060, 1.935, -.045, -.10, 3, .014, .005); claws(.085, .36, .05, -.09, 3, .012, .004)
        else: t(0, 0, 1.449, 'WARDEN', .074); t(0, 0, 1.777, '07', .070); claws(-.13, 1.40, .17, -.13, 3, .022, .006)
        im[1] = im[1].filter(ImageFilter.GaussianBlur(.6)); Image.merge('RGB', im).save(TD + f'riot_{side}.png'); out[side] = TD + f'riot_{side}.png'
    return out
HOLE = (.244, 1.748)      # where the visor is broken: in front of its left eye (turn to its left, height)
def cracks():      # r: cracks, g: what is left of the glass (0 in the hole), b: crazed glass round the hole
    from PIL import Image, ImageDraw, ImageFilter; W, H = 2048, 1056; m = W / (2 * VA * .168); R = np.random.default_rng(23); c = np.array([(.5 + HOLE[0] / (2 * VA)) * W, (1 - (HOLE[1] - VZ[1]) / (VZ[0] - VZ[1])) * H]); im = [Image.new('L', (W, H), v) for v in (0, 255, 0)]; d = [ImageDraw.Draw(i) for i in im]; n = 15; A = np.sort(np.linspace(0, 2 * math.pi, n, endpoint=False) + R.uniform(-.13, .13, n)); r0 = R.uniform(.026, .056, n); r0[::3] *= 1.25; p = lambda a, r: tuple(c + m * r * np.array([math.cos(a), math.sin(a)])); rays = []
    for a, r in zip(A, r0):
        L = R.uniform(.10, .30); q = []; b = a
        for s in np.linspace(0, 1, 14): b += R.normal(0, .035); q.append((b, r * .96 + (L - r) * s))
        rays.append(q); [d[0].line([p(*q[i]), p(*q[i + 1])], 255, max(1, int(round(5.5 - 4.2 * i / 13)))) for i in range(13)]
        if R.random() < .7: i = R.integers(4, 9); b0, r1 = q[i]; w = R.choice([-1, 1]) * R.uniform(.25, .5); d[0].line([p(b0, r1), p(b0 + w * .35, r1 + .03), p(b0 + w * .6, r1 + .07)], 210, 2)
    for k, r1 in enumerate((.066, .088, .118, .160)):      # rings from ray to ray, not all of them whole
        for i in range(n):
            if R.random() < (.16, .2, .34, .5)[k]: continue
            f = lambda q: min(q, key=lambda w: abs(w[1] - r1 * R.uniform(.93, 1.07))); u, v = f(rays[i]), f(rays[(i + 1) % n]); b1 = v[0] + (2 * math.pi if v[0] < u[0] - 1 else 0); d[0].line([p(*u), p((u[0] + b1) / 2, (u[1] + v[1]) / 2 * .965), p(b1, v[1])], 235, 3 if k < 2 else 2)
    d[1].polygon([w for i in range(n) for w in (p(A[i], r0[i]), p((A[i] + A[(i + 1) % n] + (2 * math.pi if i == n - 1 else 0)) / 2, min(r0[i], r0[(i + 1) % n]) * R.uniform(.80, 1.0)))], 0); yy, xx = np.mgrid[0:H, 0:W]; e = np.hypot(xx - c[0], yy - c[1]) / m; im[2] = Image.fromarray((np.clip(1 - (e - .035) / .10, 0, 1) ** 1.6 * 255).astype(np.uint8)); Image.merge('RGB', im).save(TD + 'riot_glass.png'); return TD + 'riot_glass.png'
def marks(g, P, geo):
    L = letters(); x, y, z = [g.n('ShaderNodeSeparateXYZ', {'Vector': P}).outputs[i] for i in range(3)]; ny = g.n('ShaderNodeSeparateXYZ', {'Vector': geo.outputs['Normal']}).outputs[1]; r = []
    for side, s in (('f', 1.), ('b', -1.)):
        u = g.m('ADD', g.m('MULTIPLY', x, s / 13.), .5); v = g.m('DIVIDE', z, 20.); im = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: u, 1: v}).outputs[0]}, image=pt.image(L[side]), extension='CLIP', interpolation='Cubic'); c = g.n('ShaderNodeSeparateColor', {'Color': im.outputs[0]}).outputs; face = g.ramp(g.m('MULTIPLY', ny, -s), .25, .45); r.append([g.m('MULTIPLY', c[i], face) for i in range(3)])
    k = [g.m('MAXIMUM', r[0][i], r[1][i]) for i in range(3)]; return dict(white=k[0], accent=0., engrave=k[1])
def old(amount, tone=(.020, .0095, .007)):      # what has dried on it: runs from above, and dust that settled on what faces up
    def over(g, P, geo, base, rgh, met, height, q):
        up = g.n('ShaderNodeSeparateXYZ', {'Vector': geo.outputs['Normal']}).outputs[2]; run = g.ramp(g.noise(g.mapping(P, (3.1, 3.1, .22), loc=(2, 7, 1)), 1., 4, .55), .47, .55, smooth=True); big = g.ramp(g.noise(g.mapping(P, loc=(11, 3, 5)), .42, 4, .62), .44, .56, smooth=True); spots = g.ramp(g.noise(g.mapping(P, loc=(4, 9, 2)), 5.5, 3, .5), .665, .70)
        s = g.m('MULTIPLY', g.m('MAXIMUM', g.m('MULTIPLY', run, big), g.m('MULTIPLY', spots, .9)), amount, clamp=True); base = g.mix(s, base, tone); rgh = g.fmix(s, rgh, .42); met = g.fmix(s, met, 0.); dust = g.m('MULTIPLY', g.ramp(up, .35, .95), g.ramp(q['nB'], .35, .65, .10, .34)); base = g.mix(dust, base, (.15, .135, .11)); rgh = g.fmix(dust, rgh, .9); return base, rgh, met, height
    return over
def glass(mat):
    g = pt.Graph(mat); P = g.n('ShaderNodeTexCoord').outputs['Object']; im = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeUVMap', uv_map='vis')}, image=pt.image(cracks()), extension='EXTEND', interpolation='Cubic'); c = g.n('ShaderNodeSeparateColor', {'Color': im.outputs[0]}).outputs; cr, left, craze = c[0], c[1], c[2]; n = g.noise(P, 1.3, 5, .6); sm = g.ramp(g.noise(g.mapping(P, (1., 1., .3), loc=(5, 2, 8)), 1.1, 5, .62), .5, .68); sc = g.m('MAXIMUM', g.ramp(g.noise(g.mapping(P, (1.2, 1.2, 46.), (.2, .5, .3)), 1.5, 2), .69, .72), g.ramp(g.noise(g.mapping(P, (40., 1.3, 1.3), (.2, .9, .6)), 1.5, 2), .70, .73))
    base = g.mix(g.m('MULTIPLY', sm, .5), (.012, .0155, .018), (.055, .054, .047)); base = g.mix(g.m('MULTIPLY', craze, .30), base, (.16, .18, .18)); base = g.mix(g.m('MULTIPLY', sc, .5), base, (.14, .15, .15)); base = g.mix(g.m('MULTIPLY', cr, .9), base, (.52, .57, .56)); run = g.m('MULTIPLY', g.ramp(g.noise(g.mapping(P, (4.2, 4.2, .25), loc=(1, 3, 6)), 1., 4, .55), .56, .61, smooth=True), g.ramp(g.noise(g.mapping(P, loc=(6, 1, 4)), .5, 3), .47, .58)); base = g.mix(g.m('MULTIPLY', run, .92), base, (.024, .0085, .006))
    rgh = g.fmix(sm, .09, .34); rgh = g.fmix(g.m('MULTIPLY', craze, .5), rgh, .4); rgh = g.fmix(g.m('MAXIMUM', cr, g.m('MULTIPLY', sc, .6)), rgh, .62); rgh = g.fmix(run, rgh, .36); h = g.m('SUBTRACT', g.m('MULTIPLY', g.noise(P, .55, 2), .6), cr); bump = g.n('ShaderNodeBump', {'Strength': 1., 'Distance': .035, 'Height': h})
    b = g.n('ShaderNodeBsdfPrincipled', {'Base Color': base, 'Roughness': rgh, 'Normal': bump, 'Alpha': left}); em = g.n('ShaderNodeEmission'); out = g.n('ShaderNodeOutputMaterial'); pt.PAINTED[mat.name] = dict(g=g, base=base, orm=g.n('ShaderNodeCombineColor', {0: 1., 1: rgh, 2: 0.}).outputs[0], bsdf=b, em=em, out=out, tex=g.n('ShaderNodeTexImage'), hole=left)
def paints():
    M = kit.MATS; common = dict(bumpdist=.03, edge=.05); pt.CHIP[:] = [.60, .70]; grey = dict(bare_metal=0., bare_rough=.62)
    pt.paint(M['plate'], (.050, .057, .063), 0., .50, wear=.72, bare=(.20, .205, .21), scratches=.9, marks=marks, white=(.72, .71, .65), stipple=(20, .03), over=old(.95), dirt_amt=.7, **grey, **common); pt.paint(M['plate2'], (.098, .106, .112), 0., .54, wear=.66, bare=(.27, .275, .28), scratches=.9, marks=marks, white=(.78, .77, .70), over=old(.9), dirt_amt=.7, **grey, **common)
    pt.paint(M['accent'], (.58, .125, .016), 0., .50, wear=.8, bare=(.09, .095, .10), scratches=.9, over=old(.8), dirt_amt=.75, **grey, **common); pt.paint(M['steel'], (.34, .345, .35), 0., .36, wear=.3, bare=(.5, .5, .5), scratches=1., over=old(.7), dirt_amt=.8, bare_metal=0., **common)
    pt.paint(M['boot'], (.026, .027, .025), 0., .82, wear=.3, bare=(.075, .075, .07), scratches=.2, grain=(30, .05), over=old(.6), dirt_amt=.6, **grey, **common); pt.paint(M['rubber'], (.014, .0145, .015), 0., .60, wear=.2, bare=(.05, .05, .052), scratches=.4, over=old(.5), dirt_amt=.6, **grey, **common)
    pt.paint(M['tape'], (.40, .41, .395), 0., .44, wear=.45, bare=(.10, .10, .095), scratches=.6, stipple=(9, .02), over=old(.85), dirt_amt=.75, **grey, **common); glass(M['glass'])
    for k, q in pt.PAINTED.items():      # how much it throws the light of a lamp back, and where there is nothing
        g = q['g']; shine = 0.
        if k == 'tape': shine = g.ramp(g.n('ShaderNodeRGBToBW', {'Color': q['base']}).outputs[0], .12, .34)
        q['lamp'] = g.n('ShaderNodeCombineColor', {0: shine, 1: q.get('hole', 1.), 2: 0.}).outputs[0]
# ---- flat pictures of the light version, and the bake
FLATS = ('breast', 'spine', 'panel', 'panel2', 'web', 'web2', 'girth', 'strap', 'strap2', 'cup', 'cup2', 'lame', 'knee', 'knee2', 'shin', 'keel', 'tie', 'rail', 'badge', 'ridge', 'nape', 'rear', 'top', 'bottom', 'glass')
def lid(o):      # a plate opens up like the lid of a box: its top, with the edges folded out
    bm = bmesh.new(); bm.from_mesh(o.data); rims = {f for f in bm.faces if any(len(e.link_faces) == 1 for e in f.edges)}
    for e in bm.edges: e.seam = len(e.link_faces) == 2 and all(f in rims for f in e.link_faces) and e.calc_face_angle(0) > math.radians(9)
    bm.to_mesh(o.data); bm.free()
def open_up(o):
    flat = o.name.split('.')[0] in FLATS
    if flat and not o.name.startswith('glass'): lid(o)
    m = o.modifiers.new('t', 'TRIANGULATE'); m.keep_custom_normals = True; apply_mods(o); [o.data.uv_layers.remove(l) for l in list(o.data.uv_layers)]; o.data.uv_layers.new(name='atlas'); select(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0) if flat else bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0, area_weight=0., correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
def sized(o, piece):      # as large in the picture as it is on the body, times how much it is looked at
    from bpy_extras.mesh_utils import mesh_linked_uv_islands
    me = o.data; co = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['atlas'].data.foreach_get('uv', co); co = co.reshape(-1, 2); look = dict(helmet=1.45, visor=1.75, vest=1.15, hips=.75).get(piece, 1.15 if piece[:3] == 'pad' else .85)
    for isl in mesh_linked_uv_islands(me):
        P = [me.polygons[i] for i in isl]; area = sum(q.area for q in P) or 1e-9; loops = np.array([l for q in P for l in q.loop_indices]); U = co[loops].reshape(-1, 3, 2); a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; ua = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2 or 1e-9; n = sum((q.normal * q.area for q in P), Vector()) / area; c = sum((q.center * q.area for q in P), Vector()) / area
        co[loops] = (co[loops] - co[loops].mean(0)) * math.sqrt(area / ua) * look * (.72 if n.y > .5 else 1.) * (.5 if piece == 'helmet' and n.dot(c - Vector(HC)) < 0 else 1.)      # its back and the inside of the helmet get less
    me.uv_layers['atlas'].data.foreach_set('uv', co.ravel())
def worn(h, ps, J_, mark_):      # the light armor as one object, with its flat picture; which piece each corner belongs to goes along
    put_on(h, ps, J_, mark_); LIGHT[0] = True; L = everything(); LIGHT[0] = False; box = {}
    for o, piece in L:
        open_up(o); sized(o, piece); g = o.vertex_groups.new(name=piece); g.add(list(range(len(o.data.vertices))), 1., 'REPLACE'); V = np.array([v.co for v in o.data.vertices]); box.setdefault(piece, []).append(V)
    at = {k: (lambda V: ((V.min(0) + V.max(0)) / 2, np.ptp(V, axis=0) / 2))(np.concatenate(v)) for k, v in box.items()}; select(*[o for o, _ in L]); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = 'low_armor'; print('light armor', tris(o), flush=True); return o, at
def baked(lp, size, t0):      # paints the real armor and bakes it into pictures of its own, in the places the light one has
    PARTS_.clear(); H = [o for o, _ in everything()]; [(o.data.transform(Matrix.Scale(K, 4)), o.data.update()) for o in H]; paints(); select(*H); bpy.ops.object.join(); hp = bpy.context.view_layer.objects.active; lp.data.transform(Matrix.Scale(K, 4)); lp.data.update(); s = bpy.context.scene; out = {}
    for o in bpy.data.objects: o.hide_render = o not in (hp, lp)
    lp.visible_shadow = lp.visible_diffuse = lp.visible_glossy = lp.visible_camera = lp.visible_transmission = False; m = bpy.data.materials.new('low'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); lp.data.materials.clear(); lp.data.materials.append(m); lp.data.polygons.foreach_set('material_index', [0] * len(lp.data.polygons)); m.node_tree.nodes.active = t; lp.data.uv_layers.active = lp.data.uv_layers['atlas']; print('armor painted', round(time.time() - t0, 1), flush=True)
    for kind, n in (('base', 8), ('orm', 14), ('lamp', 4), ('normal', 8)):
        im = bpy.data.images.new('p_' + kind, size, size, alpha=True, float_buffer=kind == 'base'); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); s.cycles.samples = n; pt_mode(kind); t.image = im
        select(lp, hp); bpy.context.view_layer.objects.active = lp; bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False, margin=0, use_selected_to_active=True, cage_extrusion=.065, max_ray_distance=.19); out['p_' + kind] = np.array(im.pixels[:], np.float32).reshape(size, size, 4)[::-1]; print('armor baked', kind, round(time.time() - t0, 1), flush=True)
    lp.data.transform(Matrix.Scale(1 / K, 4)); lp.data.update(); return out
def pt_mode(kind):
    for k, q in pt.PAINTED.items():
        if k not in kit.MATS: continue
        t = q['g'].t
        if kind == 'normal': [t.links.remove(l) for l in list(q['bsdf'].inputs['Alpha'].links)]; t.links.new(q['bsdf'].outputs[0], q['out'].inputs[0])
        else: t.links.new(q[kind], q['em'].inputs[0]); t.links.new(q['em'].outputs[0], q['out'].inputs[0])
if __name__ == '__main__':
    WHAT = sys.argv[1] if len(sys.argv) > 1 else 'look'; reset(); t0 = time.time(); h, w, ps, J, mark = pieces('warden', TALL['warden']); put_on(h, ps, J, mark); LIGHT[0] = WHAT == 'low'; L = everything(); print('made', len(L), round(time.time() - t0, 1), 's'); COL = dict(accent=(.6, .12, .02), tape=(.7, .7, .68), plate=(.07, .08, .09), plate2=(.16, .17, .17), boot=(.03, .032, .03), rubber=(.015, .015, .016), steel=(.5, .5, .5), glass=(.02, .03, .035))
    from collections import Counter; c = Counter(); [c.update({p: sum(len(q.vertices) - 2 for q in o.data.polygons)}) for o, p in L]; print(dict(c), sum(c.values())); n_ = Counter(); [n_.update({o.name.split('.')[0]: tris(o)}) for o, _ in L]; print(n_.most_common(40)); [print(o.name, p, np.array([v.co for v in o.data.vertices]).min(0).round(3), np.array([v.co for v in o.data.vertices]).max(0).round(3)) for o, p in L if p in ('helmet', 'visor')]
    if WHAT == 'paint':
        [(o.data.transform(Matrix.Scale(K, 4)), o.data.update()) for o, _ in L]; paints(); pt.mode('lit', None); ao_of(ps); print('painted', round(time.time() - t0, 1), flush=True)
        for p in ps: o = solid(p, 'warden', mark, w); o.scale = (K, K, K)
        from see_outfits import shoot, world; world(strength=.9); S_ = '/home/user/work/shots/'; v = lambda *q: tuple(x * K for x in q); which = sys.argv[2] if len(sys.argv) > 2 else 'fhb'
        for n, a in dict(f=((1.35, -4.6, 1.35), (0, 0, .95), 24, (620, 900), 16), h=((.75, -1.45, 1.86), (0, -.03, 1.66), 26, (760, 900), 20), b=((-1.9, 4.3, 1.6), (0, 0, .95), 24, (620, 900), 16)).items():
            if n in which: shoot(S_ + f'wp_{n}.jpg', v(*a[0]), v(*a[1]), *a[2:])
        print('seen', round(time.time() - t0, 1), 's'); sys.exit()
    for k, m in kit.MATS.items(): m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*COL[k], 1); b.inputs['Roughness'].default_value = .2 if k == 'glass' else .55
    for p in ps:
        if p['kind'] in ('hair',): continue
        me = bpy.data.meshes.new(p['name']); me.from_pydata(p['V'].tolist(), [], [tuple(int(i) for i in f) for f in p['F']]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = obj(me, p['name']); m = bpy.data.materials.new('b'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = dict(skin=(.3, .33, .28, 1), cloth=(.035, .045, .06, 1), teeth=(.6, .5, .3, 1), eye=(1, .5, 0, 1), shoe=(.03, .03, .03, 1))[p['kind']]; o.data.materials.append(m)
    from see_outfits import shoot, world; world(strength=.9); S_ = '/home/user/work/shots/'; shoot(S_ + 'wd_f.jpg', (1.35, -4.6, 1.35), (0, 0, .95), 24, (620, 900), 10); shoot(S_ + 'wd_h.jpg', (.75, -1.45, 1.86), (0, -.03, 1.66), 26, (760, 900), 10); shoot(S_ + 'wd_b.jpg', (-1.9, 4.3, 1.6), (0, 0, .95), 24, (620, 900), 10)
    from PIL import Image; a = [Image.open(S_ + f'wd_{k}.jpg') for k in 'fhb']; o = Image.new('RGB', (2000, 900)); x = 0
    for i in a: o.paste(i, (x, 0)); x += i.width
    o.save(S_ + 'wd.jpg', quality=90); print('seen', round(time.time() - t0, 1), 's')

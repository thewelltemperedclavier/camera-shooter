# The cloaker: a tall hunter in graphite armour over a ribbed suit, one glowing slit for eyes and a blade on the right forearm.
# The body under it is a public-domain MakeHuman one; every plate is cut out of its own surface, lifted and given an edge. Metres, z up, facing -y.
import sys; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/zom']
from paint import *; from human import *; from make import few, BONES, UP, NAMES, MH
def both(k, v): return {k.replace('/', '/l-', 1): v, k.replace('/', '/r-', 1): v}
SHAPE = {**MACRO('male', 'young', 'caucasian', 'maxmuscle', 'minweight'), 'torso/torso-vshape-incr': .75, 'torso/torso-scale-horiz-incr': .25, 'torso/torso-scale-vert-incr': .15, 'armslegs/upperlegs-height-incr': .55, 'armslegs/lowerlegs-height-incr': .75, 'hip/hip-scale-horiz-decr': .35, 'stomach/stomach-tone-incr': .6, 'neck/neck-scale-vert-incr': .3, **both('armslegs/lowerarm-scale-vert-incr', .5), **both('armslegs/upperarm-scale-vert-incr', .35)}
h = Human(**SHAPE); TALL = 1.93 / h.V[h.body][:, 2].max(); W23 = few(h, h.W); IX = {n: i for i, n in enumerate(NAMES)}
J = {g: h.head[m].copy() for g, m in BONES}; unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
END = {'hand.L': h.tail['finger3-3.L'], 'hand.R': h.tail['finger3-3.R'], 'foot.L': h.tail['foot.L'], 'foot.R': h.tail['foot.R'], 'head': h.tail['head']}
def normals(V, F):
    N = np.zeros_like(V); a = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); [np.add.at(N, F[:, i], a) for i in range(4)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def relax(V, F, k, n):     # smooths a surface; k: how much each corner gives way
    from scipy.sparse import coo_matrix
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]); E = np.unique(np.sort(E[E[:, 0] != E[:, 1]], 1), axis=0); m = len(V); A = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (m, m)).tocsr(); d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]; k = np.asarray(k)[:, None]
    for i in range(n):
        for s in (.55, -.57): V = V + (A @ V / d - V) * k * s
    return V
FB = h.F[(h.F < 13380).all(1)]
def suit_surface():
    w = W23; hand = w[:, [IX['hand.L'], IX['hand.R'], IX['fingers.L'], IX['fingers.R']]].sum(1); V = relax(h.V.copy(), FB, 1 - .85 * hand, 26); N = normals(V, FB); return V + N * (.005 - .0025 * hand)[:, None]
VS = suit_surface(); NS = normals(VS, FB)
def calm_surface():
    w = W23; hand = w[:, [IX['hand.L'], IX['hand.R'], IX['fingers.L'], IX['fingers.R']]].sum(1); V = relax(h.V.copy(), FB, 1 - .8 * hand, 170); return V + normals(V, FB) * (.0075 - .004 * hand)[:, None]
VP = calm_surface(); NP = normals(VP, FB)
FACE_C = VP[FB].mean(1); FACE_N = np.cross(VP[FB[:, 2]] - VP[FB[:, 0]], VP[FB[:, 3]] - VP[FB[:, 1]]); FACE_N /= np.maximum(np.linalg.norm(FACE_N, axis=1, keepdims=True), 1e-12); FACE_W = W23[FB].mean(1)
PARTS_ = []        # (object, the bone it is fixed to, or None when it bends with the body)
def keep(o, bone): PARTS_.append((o, bone)); return o
def frame(o, along, out):      # across, along, out of the surface
    v = unit(along); n = np.asarray(out, float); n = unit(n - v * (n @ v)); return np.asarray(o, float), np.cross(v, n), v, n
def limb(a, b, out): p = J[a]; q = J[b] if b in J else END[a]; return frame(p, q - p, out), float(np.linalg.norm(q - p))
# A plate: the outline (across, along; seen from outside, counterclockwise, no dents) is cut out of the body's surface, lifted off it and given a thickness.
def plate(fr, pts, bones, lift=.012, thick=.012, mat='plate', bevel=.0035, seg=2, facing=.12, deep=.3, swell=0., flare=None, name='plate', fine=0):
    o, u, v, n = fr; pts = np.array(pts, float); nx_ = np.roll(pts, -1, 0); area = (pts[:, 0] * nx_[:, 1] - pts[:, 1] * nx_[:, 0]).sum()
    if area < 0: pts = pts[::-1]
    pick = (FACE_N @ n > facing) & (FACE_W[:, [IX[b] for b in bones]].sum(1) > .3) & (np.abs((FACE_C - o) @ n) < deep); r = (FACE_C - o); m = .05; uu, vv = r @ u, r @ v; pick &= (uu > pts[:, 0].min() - m) & (uu < pts[:, 0].max() + m) & (vv > pts[:, 1].min() - m) & (vv < pts[:, 1].max() + m); fs = FB[pick]
    ids, inv = np.unique(fs, return_inverse=True); inv = inv.reshape(-1, 4); P = VP[ids]; Nn = NP[ids]; q = P - o; a, b = q @ u, q @ v; c0 = pts.mean(0); half = np.ptp(pts, axis=0) / 2; bow = np.clip(1 - ((a - c0[0]) / half[0]) ** 2, 0, 1) * np.clip(1 - ((b - c0[1]) / half[1]) ** 2, 0, 1); up = lift + swell * bow
    if flare: up = up + flare(a, b)
    P = P + (Nn * .55 + n * .45) * up[:, None]; bm = bmesh.new(); vs = [bm.verts.new(p) for p in P]
    for f in inv:
        k = list(dict.fromkeys(f.tolist()))
        if len(k) > 2:
            try: bm.faces.new([vs[i] for i in k])
            except ValueError: pass
    if fine: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=fine, use_grid_fill=True, smooth=.6)
    for i in range(len(pts)):
        p, e = pts[i], pts[(i + 1) % len(pts)] - pts[i]; no = u * e[1] - v * e[0]; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=o + u * p[0] + v * p[1], plane_no=no, clear_outer=True, dist=1e-5)
    # only the piece nearest to the middle of the outline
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
    # edges: straight down towards the body
    B = [e for e in bm.edges if len(e.link_faces) == 1]; ring = {}
    for e in B:
        for w in e.verts:
            if w not in ring: ring[w] = bm.verts.new(np.array(w.co) - (np.array(w.normal) * .5 + n * .5) * thick)
    for e in B: a_, b_ = e.verts; f = e.link_faces[0]; l = next(l for l in f.loops if l.edge == e); a_, b_ = l.vert, l.link_loop_next.vert; bm.faces.new((b_, a_, ring[a_], ring[b_]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o_ = setmat(obj(me, name), mat)
    if bevel: round_(o_, bevel, seg, 38)
    else: smooth(o_, 40)
    return o_
def mirrored(o, bone):      # the same on the right side
    m = dup(o, mirror='x'); return keep(m, bone.replace('.L', '.R') if bone else bone)
def pair(o, bone):
    if o is None: return
    keep(o, bone); mirrored(o, bone)

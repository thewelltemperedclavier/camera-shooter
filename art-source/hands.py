# Gloves and sleeves on the posed hands. Everything on the glove is built flat, then bent with the hand.
from grip_left import *
from mathutils.bvhtree import BVHTree
from mathutils import noise as mnoise

def mesh_np(V, F, name, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V).tolist(), [], [tuple(int(i) for i in f) for f in F]); me.validate(); [setattr(p, 'use_smooth', True) for p in me.polygons]; return setmat(obj(me, name), mat)
class Glove:
    def __init__(s, level=1):
        V, F, W, names, J = load(); s.names, s.J = names, J
        nrm = lambda f: (lambda n: n / (np.linalg.norm(n) + 1e-12))(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])); F = [f for f in F if not (V[list(f)].mean(0)[0] < -.12 and abs(nrm(f)[0]) > .85)]
        o = mesh_np(V, F, 'rest', 'glove')
        for n in names: o.vertex_groups.new(name=n)
        for i, w in enumerate(W):
            for j in np.nonzero(w)[0]: o.vertex_groups[j].add([i], float(w[j]), 'REPLACE')
        bm = bmesh.new(); bm.from_mesh(o.data); loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context='VERTS'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=.7, angle_shape_threshold=.9); bm.to_mesh(o.data); bm.free()
        bm = bmesh.new(); bm.from_mesh(o.data); dl = bm.verts.layers.deform.active; wi = names.index('wrist')
        for step in range(3):
            ed = [e for e in bm.edges if e.is_boundary]; r = bmesh.ops.extrude_edge_only(bm, edges=ed); nv = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]; c = sum((v.co for v in nv), Vector()) / len(nv)
            for v in nv: v.co.x -= .2; v.co.y = c.y + (v.co.y - c.y) * .97; v.co.z = c.z + (v.co.z - c.z) * .99; v[dl].clear(); v[dl][wi] = 1.
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = level; m.subdivision_type = 'CATMULL_CLARK'; apply_mods(o); me = o.data
        s.V = np.array([v.co for v in me.vertices]); s.N = np.array([v.normal for v in me.vertices]); s.F = [tuple(p.vertices) for p in me.polygons]; s.W = np.zeros((len(s.V), len(names)))
        for v in me.vertices:
            for g in v.groups: s.W[v.index, g.group] = g.weight
        s.W /= s.W.sum(1, keepdims=True)
        if (s.N * (s.V - s.V.mean(0))).sum(1).mean() < 0: s.N *= -1; s.F = [f[::-1] for f in s.F]
        cuff = np.clip((-.55 - s.V[:, 0]) / .3, 0, 1); s.V0 = s.V.copy(); s.V = s.V + s.N * (.02 + .012 * cuff)[:, None]
        bpy.data.objects.remove(o, do_unlink=True)
        s.tri = [t for f in s.F for t in ([f] if len(f) == 3 else [(f[0], f[1], f[2]), (f[0], f[2], f[3])])]; s.bvh = BVHTree.FromPolygons([Vector(v) for v in s.V], s.tri); s.parts = []
        s.along()
    def along(s):           # which finger, and how far along it: 0 knuckle, 1 middle joint, 2 end joint, 3 tip
        fam = {f: [i for i, n in enumerate(s.names) if n.startswith(f) and 'metacarpal' not in n] for f in FING + ['thumb']}; s.fid = np.full(len(s.V), -1); s.al = np.full(len(s.V), -1.); big = np.zeros(len(s.V))
        for k, (f, ix) in enumerate(fam.items()):
            w = s.W[:, ix].sum(1); ch = CH[f][1:] if f != 'thumb' else CH[f]; P = [s.J[c] for c in ch]; best = np.full(len(s.V), 1e9); a = np.zeros(len(s.V))
            for i, (p, q) in enumerate(zip(P, P[1:])):
                e = q - p; t = ((s.V - p) @ e) / (e @ e); tc = np.clip(t, 0, 1 if i < len(P) - 2 else 1.6); d = np.linalg.norm(s.V - p - tc[:, None] * e, axis=1); m = d < best; best[m] = d[m]; a[m] = (i + tc)[m]
            if f == 'thumb': a = a
            m = (w > .35) & (w > big); s.fid[m] = k; s.al[m] = a[m]; big[m] = w[m]
    def bary(s, loc, ti):
        a, b, c = (s.V[i] for i in s.tri[ti]); v0, v1, v2 = b - a, c - a, np.asarray(loc) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dn = d00 * d11 - d01 * d01 or 1e-9; v = (d11 * d20 - d01 * d21) / dn; w = (d00 * d21 - d01 * d20) / dn
        k = np.clip([1 - v - w, v, w], 0, 1); k /= k.sum(); return k
    # a raised pad following the glove: `at(u, v)` gives a start point, shot at the glove along `ray`; `height(u, v)` its thickness; u, v in -1..1
    def pad(s, nu, nv, at, ray, height, mat, name='pad', flip=False):
        G = []; ok = True; ray = np.array(ray, float); ray /= np.linalg.norm(ray)
        for i in range(nu + 1):
            for j in range(nv + 1):
                u, v = i / nu * 2 - 1, j / nv * 2 - 1; q = np.array(at(u, v), float); hit = s.bvh.ray_cast(Vector(q - ray * 1.2), Vector(ray)); hit = hit if hit[0] is not None else s.bvh.find_nearest(Vector(q - ray * .12)); G.append((u, v, hit))
        last = None; X, Wt, Nn = [], [], []
        for u, v, (loc, n, ti, d) in G:
            if loc is None: loc, n, ti = last
            last = (loc, n, ti); k = s.bary(loc, ti); nn = sum(k[c] * s.N[s.tri[ti][c]] for c in range(3)); nn /= np.linalg.norm(nn); X.append(np.array(loc) + nn * height(u, v)); Wt.append(sum(k[c] * s.W[s.tri[ti][c]] for c in range(3))); Nn.append(nn)
        F = [((nv + 1) * i + j, (nv + 1) * (i + 1) + j, (nv + 1) * (i + 1) + j + 1, (nv + 1) * i + j + 1) for i in range(nu) for j in range(nv)]
        X = np.array(X); a, b, c = X[F[len(F) // 2][0]], X[F[len(F) // 2][1]], X[F[len(F) // 2][2]]
        if np.cross(b - a, c - a) @ -ray < 0: F = [f[::-1] for f in F]
        s.parts.append(dict(V=X, F=F, W=np.array(Wt), mat=mat, name=name)); return s
    def band(s, f0, f1, thick, mat, nseg=48, nw=6, name='band', bulge=None):      # a strap right round the wrist
        X, Wt = [], []; c = np.array([0, (s.V0[abs(s.V0[:, 0] - (f0 + f1) / 2) < .15, 1].max() + s.V0[abs(s.V0[:, 0] - (f0 + f1) / 2) < .15, 1].min()) / 2, (s.V0[abs(s.V0[:, 0] - (f0 + f1) / 2) < .15, 2].max() + s.V0[abs(s.V0[:, 0] - (f0 + f1) / 2) < .15, 2].min()) / 2])
        for i in range(nseg):
            a = i / nseg * 2 * math.pi; r = np.array([0, math.cos(a), math.sin(a)])
            for j in range(nw + 1):
                w = j / nw * 2 - 1; f = (f0 + f1) / 2 + w * (f1 - f0) / 2; o = np.array([f, c[1], c[2]]); loc, n, ti, d = s.bvh.ray_cast(Vector(o + r * 2), Vector(-r)); (loc, n, ti, d) = (loc, n, ti, d) if loc is not None else s.bvh.find_nearest(Vector(o + r * .4)); e = 1 - abs(w); t = thick * (1 - (1 - min(1, e / .22)) ** 3) - (.03 if e < 1e-6 else 0)
                if bulge: t += bulge(a, w)
                loc = o + r * .4 if loc is None else np.array(loc); X.append(loc + r * t); Wt.append(sum(s.bary(loc, ti)[c_] * s.W[s.tri[ti][c_]] for c_ in range(3)) if ti is not None else np.eye(len(s.names))[s.names.index('wrist')])
        F = [(i * (nw + 1) + j, ((i + 1) % nseg) * (nw + 1) + j, ((i + 1) % nseg) * (nw + 1) + j + 1, i * (nw + 1) + j + 1) for i in range(nseg) for j in range(nw)]; X = np.array(X); f = F[0]
        if np.cross(X[f[1]] - X[f[0]], X[f[2]] - X[f[0]]) @ (X[f[0]] - c) < 0: F = [q[::-1] for q in F]
        s.parts.append(dict(V=X, F=F, W=np.array(Wt), mat=mat, name=name))
    def dress(s):
        J = s.J; ts = [J[f + '-proximal'][1] for f in FING][::-1]; fs = [J[f + '-proximal'][0] for f in FING][::-1]; edge = lambda u, v, p=5: (abs(u) ** p + abs(v) ** p) ** (1 / p)
        lip = lambda u, v, H, w=.22: -.03 if edge(u, v) > .985 else H * (1 - (1 - min(1, (1 - edge(u, v)) / w)) ** 3)
        # knuckle guard: one shell, a hump over each knuckle, grooves across the humps
        def guard(u, v):
            t = -.565 + (u + 1) / 2 * (.445 + .565); h = lip(u, v, .05, .16)
            if h > 0:
                hump = max(math.exp(-((t - k) / .088) ** 2) for k in ts); h += .06 * hump * (1 - abs(v) ** 2.4)
                for g in (-.5, -.17, .17, .5): h -= .016 * hump * math.exp(-((v - g) / .045) ** 2)
            return h
        s.pad(72, 22, lambda u, v: (np.interp(-.565 + (u + 1) / 2 * 1.01, ts, fs) - .015 + v * (.2 - .03 * abs(u) ** 3), -.565 + (u + 1) / 2 * 1.01, 0), (0, 0, 1), guard, 'tpr', 'guard')
        for f in FING:
            for a, b, hl, hw, k in ((f + '-proximal', f + '-intermediate', .145, .072, .6), (f + '-intermediate', f + '-distal', .092, .064, .47)):
                p, q = J[a], J[b]; d = (q - p); L = np.linalg.norm(d); d = d / L; side_ = np.cross(d, P_); side_ /= np.linalg.norm(side_); c = p + (q - p) * k; z = (.84 if f == 'pinky' else 1.)
                def hh(u, v, H=.026): h = lip(u, v, H, .3); return h - (.013 * sum(math.exp(-((u - g) / .07) ** 2) for g in (-.45, 0, .45)) if h > .01 else 0)
                s.pad(16, 8, lambda u, v, c=c, d=d, sd=side_, hl=hl * z, hw=hw * z: c + d * u * hl + sd * v * hw, (0, 0, 1), hh, 'tpr', 'fpad')
        # back-of-hand panel with a raised chevron
        def panel(u, v):
            h = lip(u, v, .02, .1)
            if h > .015:
                x, y = u * 1.15, v; ch = abs(y + .15 - abs(x) * .75); ch2 = abs(y + .52 - abs(x) * .75)
                if abs(x) < .62: h += .016 * (max(0, 1 - ch / .1) > .3) + .016 * (max(0, 1 - ch2 / .1) > .3)
            return h
        s.pad(48, 40, lambda u, v: (.565 + v * .2, -.06 + u * (.25 + .04 * v), 0), (0, 0, 1), panel, 'patch', 'panel')
        p, q = J['thumb-proximal'], J['thumb-distal']; d = (q - p) / np.linalg.norm(q - p); ray = np.array([-.18, -.62, .76]); ray = np.array([.1, -.86, .1]); sd = np.cross(d, ray); sd /= np.linalg.norm(sd)
        s.pad(16, 8, lambda u, v: p + (q - p) * .62 + d * u * .15 + sd * v * .09, ray, lambda u, v: (lambda h: h - (.014 * sum(math.exp(-((u - g) / .07) ** 2) for g in (-.45, 0, .45)) if h > .01 else 0))(lip(u, v, .03, .3)), 'tpr', 'tpad')
        s.band(-.2, .05, .036, 'strap', bulge=lambda a, w: .02 * (1 - (1 - min(1, (1 - abs(w)) / .2)) ** 3) if 3.3 < a < 5.3 else 0)
        return s
    def pose(s, R, T, ang, relax=6):          # returns world positions for the glove and each pad
        M = fk(s.J, ang); out = []; X = skin(s.V, s.W, s.names, s.J, M)
        # ease the creases at bent joints
        if not hasattr(s, 'nb'):
            nb = [set() for _ in s.V]
            for f in s.F:
                for a, b in zip(f, f[1:] + f[:1]): nb[a].add(b); nb[b].add(a)
            k = max(map(len, nb)); s.nb = np.array([list(n) + [i] * (k - len(n)) for i, n in enumerate(nb)])
            lap0 = s.V[s.nb].mean(1) - s.V; s.lap0 = lap0
        bent = (s.W ** 2).sum(1) < .92
        for _ in range(relax): L = X[s.nb].mean(1) - X; X = X + .45 * L * bent[:, None]
        out.append(X)
        for p in s.parts: out.append(skin(p['V'], p['W'], s.names, s.J, M))
        return [(R @ x.T).T + T for x in out], M

FOLDS = np.load(OUT + '/folds.npy')
from scipy.ndimage import map_coordinates
FOLDP = np.pad(FOLDS, ((0, 0), (0, 0), (6, 6)), mode='wrap')
def fold(k, arc, ang, L=3.6):
    y = (float(arc) / L) % 2; y = (2 - y if y > 1 else y) * 255
    return map_coordinates(FOLDP[k], [np.full(len(ang), y), (np.asarray(ang) % 1) * 192 + 6], order=1, mode='nearest')
from scipy.ndimage import gaussian_filter as _gf
FOLDP = np.stack([_gf(f, 1.6) for f in FOLDP])
ARM = 4.5; NU, NV = 100, 76; ARCS = ARM * np.linspace(0, 1, NU + 1) ** 1.15
def sleeve(wrist, back, toward, r0=(.405, .335), r1=(.66, .6), up=(0, 0, 1), shift=0., grow=.95):
    # a cloth tube from the wrist (leaving along `back`) heading `toward` the elbow, wearing the simulated folds
    wrist, back, toward = map(lambda q: np.array(q, float), (wrist, back, toward)); back /= np.linalg.norm(back); d_ = toward - wrist; elbow = wrist + d_ / np.linalg.norm(d_) * ARM * 1.02; L = ARM; c1 = wrist + back * L * .2; c2 = elbow + (wrist - elbow) * .5
    tt = np.linspace(0, 1.06, 900); CC = np.stack([(1 - tt) ** 3 * wrist[i] + 3 * (1 - tt) ** 2 * tt * c1[i] + 3 * (1 - tt) * tt ** 2 * c2[i] + tt ** 3 * elbow[i] for i in range(3)], 1); AA = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(CC, axis=0), axis=1))])
    def surf(arcs, nv):
        C = np.stack([np.interp(arcs, AA, CC[:, i]) for i in range(3)], 1); D = np.gradient(C, arcs, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True); K = np.gradient(D, arcs, axis=0); n = np.array(up, float); nu = len(arcs) - 1; V = np.zeros((nu + 1, nv, 3)); an = np.arange(nv) / nv
        for i in range(nu + 1):
            d = D[i]; n = n - d * (n @ d); n /= np.linalg.norm(n); b = np.cross(d, n); q = arcs[i]; k = min(1, q / (L * .75)) ** .8; ra, rb = r0[0] + (r1[0] - r0[0]) * k, r0[1] + (r1[1] - r0[1]) * k; ca, sa = np.cos(an * 2 * np.pi)[:, None], np.sin(an * 2 * np.pi)[:, None]; dirv = b * ca + n * sa; rad = ra * rb / np.sqrt((rb * ca) ** 2 + (ra * sa) ** 2)
            h = (fold(0, q + shift, an + shift * .37) * 1.2 + fold(1, q * 1.15 + shift, an + .4 + shift * .2) * .8 + fold(2, q * 1.3 + shift, an + .1) * 1.1) * grow; inner = np.maximum(0, (dirv @ K[i])); h = h * (1 + np.minimum(1.2, inner * .9)) - inner * .03
            h = h * (1 - .85 * math.exp(-(q / .42) ** 2)) + (.03 if q < .24 else .03 * math.exp(-((q - .24) / .025) ** 2)); V[i] = C[i] + dirv * (rad + h[:, None])
        return V, C, D
    fine = np.interp(np.linspace(0, NU, NU * 3 + 1), np.arange(NU + 1), ARCS); HV, HC, _ = surf(fine, NV * 3); HN = np.cross(np.gradient(HV, axis=0), np.roll(HV, -1, 1) - np.roll(HV, 1, 1)); HN /= np.linalg.norm(HN, axis=2, keepdims=True); V, C, D = surf(ARCS, NV); N = HN[::3, ::3]
    if ((V - C[:, None]) * N).sum() < 0: N = -N
    lips = []; d = D[0]
    for dr, df in ((-.03, -.012), (-.05, .05), (-.06, .5)):
        r = V[0] - C[0]; ax = (r @ d)[:, None] * d; rr = r - ax; l = np.linalg.norm(rr, axis=1, keepdims=True); lips.append(C[0] + ax + rr / l * (l + dr) + d * df)
    nv, nu = NV, NU; base = (nu + 1) * nv; allV = np.concatenate([V.reshape(-1, 3)] + lips); F = [(i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j) for i in range(nu) for j in range(nv)]; prev = 0
    for q in range(3): F += [(base + q * nv + j, base + q * nv + (j + 1) % nv, prev + (j + 1) % nv, prev + j) for j in range(nv)]; prev = base + q * nv
    f = F[nv * 5]
    if np.cross(allV[f[1]] - allV[f[0]], allV[f[2]] - allV[f[0]]) @ (allV[f[0]] - C[5]) < 0: F = [q[::-1] for q in F]
    return allV, F, dict(N=N.reshape(-1, 3))

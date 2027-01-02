# What is wrong with the spitter: boils on its back, its shoulder, its belly and one arm, a sac under its chin, and a shirt that is long gone.
import numpy as np
from scipy.spatial import cKDTree
def trim(name, h, c):      # only the trousers of the clothes it came in
    if name != 'spitter': return c
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    V, F = c['V'], c['F']; _, inv = np.unique(np.round(V, 5), axis=0, return_inverse=True); inv = inv.reshape(-1); E = np.array([(inv[f[i]], inv[f[(i + 1) % len(f)]]) for f in F for i in range(len(f))]); n = inv.max() + 1; part = cc(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)), False)[1][inv]
    legs = {p for p in np.unique(part) if V[part == p, 2].mean() < h.head['spine05'][2] and np.ptp(V[part == p, 2]) > .3}; keep = [i for i, f in enumerate(F) if part[f[0]] in legs]; top = max(V[part == p, 2].max() for p in legs); c = dict(c); c['F'] = [F[i] for i in keep]; c['FUV'] = [c['FUV'][i] for i in keep]; hd = np.asarray(c['hides']); hd = np.nonzero(hd)[0] if hd.dtype == bool else hd; rim = np.unique([v for v in top_edge(V, c['F'], h) ]); T = cKDTree(V[rim, :2]); c['hides'] = hd[h.V[hd, 2] < V[rim, 2][T.query(h.V[hd, :2])[1]] - .045]
    print('trousers', len(keep), 'of', len(F), 'up to', round(float(top), 2)); return c
def top_edge(V, F, h):      # the open edge of the waistband
    from collections import Counter
    k = np.unique(np.round(V, 5), axis=0, return_inverse=True)[1].reshape(-1); c = Counter(tuple(sorted((k[f[i]], k[f[(i + 1) % len(f)]]))) for f in F for i in range(len(f))); e = {v for p, n in c.items() if n == 1 for v in p}; return [v for v in {q for f in F for q in f} if k[v] in e and V[v, 2] > h.head['upperleg01.L'][2]]
def ico(n):
    t = (1 + 5 ** .5) / 2; V = [np.array(v, float) / np.linalg.norm(v) for v in [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]]; F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(n):
        mid = {}; G = []
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in mid: v = V[a] + V[b]; mid[k] = len(V); V.append(v / np.linalg.norm(v))
            return mid[k]
        for a, b, c in F: x, y, z = m(a, b), m(b, c), m(c, a); G += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        F = G
    return np.array(V), np.array(F)
def dome(at, n, r, level):      # one boil: a little wider than high, never quite round
    V, F = ico(level); t = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t); b = np.cross(n, t); ph = at[:2] * 900 % 6.28; k = 1 + .07 * np.sin(V[:, 0] * 3.1 + ph[0]) + .06 * np.sin(V[:, 1] * 2.7 + ph[1]); L = V * k[:, None] * r; up = V[:, 2]; keep = (up[F] > -.42).all(1) if level > 1 else (up[F].mean(1) > -.35)
    a = np.arccos(np.clip(up, -1, 1)) / 2.1; d = np.hypot(V[:, 0], V[:, 1]) + 1e-9; flat = V[:, :2] / d[:, None] * a[:, None] * .5 + .5
    return at + n * r * .12 + L[:, :1] * t + L[:, 1:2] * b + L[:, 2:] * n * .86, F[keep], np.clip(up * .5 + .5, 0, 1), flat
def grow(name, h, P, k, out, J, mark):
    if name != 'spitter': return
    rng = np.random.default_rng(11); s = out[0]; V = s['V']; F = np.array(s['F']); used = np.unique(F); N = np.zeros_like(V); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, c - a); [np.add.at(N, F[:, i], n) for i in range(4)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; H = V[used, 2].max()
    # the back bends over and swells, and under the chin hangs the sac
    hump = np.array([.05, V[used][(np.abs(V[used, 0]) < .03) & (np.abs(V[used, 2] - .80 * H) < .02)][:, 1].max(), .815 * H]); w = np.exp(-((V - hump) ** 2 / np.array([.17, .24, .115]) ** 2).sum(1)) * np.clip(N[:, 1] * 2 + N[:, 2] * .8, 0, 1); V += (N * .6 + np.array([0, .30, .28])) * w[:, None] * .115
    sh = J['arm.L']; w = np.exp(-((V - sh - [-.01, 0, .05]) ** 2 / np.array([.11, .13, .09]) ** 2).sum(1)) * np.clip(N[:, 2] + .5, 0, 1); V += (N * .7 + np.array([.02, 0, .5])) * w[:, None] * .05; N = np.zeros_like(V); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, c - a); [np.add.at(N, F[:, i], n) for i in range(4)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    front = V[used][(np.abs(V[used, 0]) < .03) & (np.abs(V[used, 2] - (J['neck'][2] * .35 + mark['mouth'][2] * .65 - .03)) < .02)]; throat = np.array([0, front[:, 1].min(), J['neck'][2] * .35 + mark['mouth'][2] * .65 - .045]); d = V - throat; sac = np.exp(-(d ** 2 / np.array([.075, .09, .062]) ** 2).sum(1)) * np.clip(-N[:, 1] * 1.6 + .35, 0, 1); V += sac[:, None] * np.array([0, -.052, -.012]); s['sac'] = np.clip(sac * 1.15, 0, 1); mark['sac'] = throat + [0, -.03, -.01]
    T = cKDTree(V[used]); pick = lambda p: used[T.query(p)[1]]; spots = []
    def add(p, r, out_=None):
        p = np.array(p, float); cand = used if out_ is None else used[(N[used] @ np.array(out_)) > .35]; i = cand[np.argmin(((V[cand] - p) ** 2).sum(1))]; spots.append((i, r))
    for x, z, r in ((.055, .895, .088), (-.095, .865, .064), (.155, .845, .070), (-.01, .800, .092), (-.150, .800, .050), (.115, .765, .062), (-.085, .735, .046), (.190, .785, .040), (-.185, .855, .034), (.03, .700, .036), (-.03, .665, .020), (.10, .695, .022)): add((x, .4, z * H), r, (0, 1, .15))
    add(sh + [-.005, .01, .16], .074, (0, 0, 1)); add(sh + [-.085, -.01, .14], .050, (-.3, 0, 1)); add(sh + [.085, .015, .10], .054, (.5, 0, .9)); add(sh + [.03, -.13, .07], .036, (0, -1, .3)); add(sh + [-.045, -.12, .10], .024, (0, -1, .5)); add(J['neck'] + [.09, 0, .035], .038, (1, 0, .1)); add(J['neck'] + [.085, .035, .085], .026, (1, 0, 0)); add(mark['head'] + [.06, .03, -.03], .022, (1, .2, .8))
    for x, z, r in ((-.17, .62, .050), (-.11, .655, .034), (-.205, .665, .030), (-.15, .565, .028)): add((x, -.4, z * H), r, (0, -1, 0))
    f, e = J['fore.L'], J['hand.L']; add(f * .75 + e * .25 + [0, .05, .03], .031, (0, .7, .5)); add(f * .5 + e * .5 + [0, .05, .03], .024, (0, .7, .5)); add(f * .62 + e * .38 + [0, -.05, .05], .020, (0, -.5, .7)); add(mark['mouth'] + [-.06, .0, -.02], .019, (-.8, -.3, 0)); add(mark['mouth'] + [-.07, .03, .015], .013, (-.8, -.3, 0))
    big = [(i, r) for i, r in spots]; C = np.array([V[i] for i, _ in big]); R = np.array([r for _, r in big]); near = ((np.linalg.norm(V[:, None] - C[None], axis=2) - R[None])).min(1); hand = np.minimum(np.linalg.norm(V - mark['finger3-3.L'], axis=1), np.linalg.norm(V - mark['finger3-3.R'], axis=1)) < .2; face = np.linalg.norm(V - mark['mouth'] - [0, 0, .06], axis=1) < .11
    pr = np.where(hand | face | (sac > .25), 0, np.exp(-np.clip(near, 0, 1) / .07))[used]; small = [(i, rng.uniform(.005, .0135)) for i in rng.choice(used, 120, False, pr / pr.sum())]; small = [(i, r) for i, r in small if near[i] > r * .9]
    Cs = np.array([V[i] for i, _ in small]); Rs = np.array([r for _, r in small]); s['near'] = np.minimum(near, (np.linalg.norm(V[:, None] - Cs[None], axis=2) - Rs[None]).min(1) + .012); W = s['G']
    for label, L, level in (('boil', big, 3), ('spots', small, 2)):
        Vs, Fs, U, G, lo, k_ = [], [], [], [], [], 0
        for i, r in L: v, fc, up, _ = dome(V[i], N[i], r, level); Vs.append(v); Fs.append(fc + k_); U.append(up); G.append(np.repeat(W[i:i + 1], len(v), 0)); k_ += len(v)
        q = dict(kind=label, name=label, V=np.concatenate(Vs), F=[tuple(f) for f in np.concatenate(Fs)], G=np.concatenate(G), up=np.concatenate(U), mat={}); q['UV'] = np.zeros((len(q['V']), 2)); q['FUV'] = q['F']; q['hem'] = np.full(len(q['V']), 9.)
        if label == 'boil':      # the light ones for the phone
            Vs, Fs, G, Us, k_ = [], [], [], [], 0
            for i, r in L: v, fc, up, u = dome(V[i], N[i], r * 1.03, 1); Us.append(u); Vs.append(v); Fs.append(fc + k_); G.append(np.repeat(W[i:i + 1], len(v), 0)); k_ += len(v)
            q['light'] = (np.concatenate(Vs), np.concatenate(Fs), np.concatenate(G), np.concatenate(Us))
        out.append(q)
    print('boils', len(big), 'and', len(small), 'high', round(float(H), 3))

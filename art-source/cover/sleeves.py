# The cloth simulation leaves long ribs on the forearms. This irons them out and puts in the folds a pushed-up sleeve really has: slanting ones that cross each other round the arm.
from operator_ import *
from human import *
def neighbours(F, n):
    a = np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))]); a = np.vstack([a, a[:, ::-1]]); a = np.unique(a, axis=0); from scipy.sparse import csr_matrix; M = csr_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (n, n)); d = np.asarray(M.sum(1)).ravel(); from scipy.sparse import diags; return diags(1 / np.maximum(d, 1)) @ M
def normals(V, F):
    N = np.zeros_like(V); Q = [f for f in F if len(f) == 4]; q = np.array(Q); n = np.cross(V[q[:, 2]] - V[q[:, 0]], V[q[:, 3]] - V[q[:, 1]]); [np.add.at(N, q[:, i], n) for i in range(4)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def blob(x, y, z, seed):       # soft bumps, repeatable
    r = np.random.default_rng(seed); s = 0
    for k in range(7): a = r.normal(size=3); a /= np.linalg.norm(a); s = s + np.sin((x * a[0] + y * a[1] + z * a[2]) * r.uniform(16, 42) + r.uniform(0, 6.28))
    return s / 3.2
if __name__ == '__main__':
    import contextlib, io
    reset(); R, t = stance(); gl, wl, wr = hands(R, t); P = pose_body(R, t, wl, wr); z = np.load(OUT + '/op_shirt2c.npz'); V, F = z['V'].astype(float), [tuple(int(i) for i in f) for f in z['F']]; M = neighbours(F, len(V)); N0 = normals(V, F); out = V.copy()
    for s in 'LR':
        S, E, C = P[f'upperarm01.{s}'][1], P[f'lowerarm01.{s}'][1], P[f'wrist.{s}'][1]; side = 1 if s == 'L' else -1
        def along(A, B):
            ax = B - A; L = np.linalg.norm(ax); ax = ax / L; t_ = (V - A) @ ax; r = V - A - t_[:, None] * ax; return ax, L, t_, r
        ax, L, tt, r = along(E, C); d = np.linalg.norm(r, axis=1); fore = np.clip((tt + .03) / .07, 0, 1) * np.clip((L * 1.06 - tt) / .05, 0, 1) * np.clip((.115 - d) / .025, 0, 1)
        ax2, L2, t2, r2 = along(S, E); d2 = np.linalg.norm(r2, axis=1); up = np.clip((t2 - .10) / .06, 0, 1) * np.clip((L2 + .03 - t2) / .05, 0, 1) * np.clip((.12 - d2) / .025, 0, 1); near = np.maximum(fore, up * .7); near *= (np.sign(V[:, 0]) == side) | (fore > .5); print(s, 'corners', int((near > .1).sum()), 'forearm', round(L, 3))
        X = out.copy()
        for k in range(60): X = X + (M @ X - X) * (near * .62)[:, None]      # ironed
        # ironing thins the sleeve: give it its width back
        def wide(Y): q = (Y - E) - ((Y - E) @ ax)[:, None] * ax; return np.linalg.norm(q, axis=1)
        m = fore > .4; f = (wide(out)[m].mean() + .002) / max(wide(X)[m].mean(), 1e-6); q = (X - E) - ((X - E) @ ax)[:, None] * ax; X = X + q * (f - 1) * fore[:, None]
        n = normals(X, F); u = np.cross(ax, [0, 0, 1]); u /= np.linalg.norm(u); w = np.cross(ax, u)
        def folds(A, a, T, k1, k2, amp, seed):
            g = np.arctan2((X - A) @ w, (X - A) @ u); b = blob(X[:, 0], X[:, 1], X[:, 2], seed); s1 = np.sin(T * k1 + g + b * 1.5); s2 = np.sin(T * k1 * 1.18 - g * 2 - b * 1.7 + 2.); ridge = lambda q: (1 - np.abs(q)) ** 1.6; return amp * (ridge(s1) * .75 + ridge(s2) * .55 - .55 + .25 * b * .5)
        X = X + n * (folds(E, ax, tt, 58., 0, .0085, 3 + side) * fore * (1.15 - .45 * np.clip(tt / L, 0, 1)))[:, None] + n * (folds(S, ax2, t2, 44., 0, .0065, 9 + side) * up * (1 - fore))[:, None]
        out = out * (1 - near[:, None]) + X * near[:, None]
    np.savez_compressed(OUT + '/op_shirt2d.npz', V=out.astype(np.float32), F=z['F']); print('moved by up to', np.linalg.norm(out - V, axis=1).max().round(3))

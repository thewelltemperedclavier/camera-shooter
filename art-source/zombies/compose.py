# From the raw bakes to the two pictures the phone loads: colour with holes, and bumps with roughness in the third channel.
import sys, pickle, numpy as np, cv2; from PIL import Image; from scipy.ndimage import distance_transform_edt
sys.path.insert(0, '/home/user/work/art'); TEX = '/home/user/work/human/ara/package/assets/textures/'; O = '/home/user/work/art/out/'
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
def noise(shape, cell, seed):
    r = np.random.default_rng(seed); g = r.random((shape[0] // cell + 3, shape[1] // cell + 3)).astype(np.float32); return cv2.resize(g, (g.shape[1] * cell, g.shape[0] * cell), interpolation=cv2.INTER_CUBIC)[:shape[0], :shape[1]]
def have_near(have): return cv2.dilate(have.astype(np.float32), np.ones((9, 9), np.float32))
def run(who, size=1024):
    z = np.load(O + f'zom_{who}.npz'); d = pickle.load(open(O + f'zom_{who}.pkl', 'rb')); b, o, n = (z[k].astype(np.float32) for k in ('base', 'orm', 'normal')); S = b.shape[0]; have = b[..., 3] > .5; C = b[..., :3].copy(); A = np.where(have, o[..., 1], 1.); R = o[..., 0].copy(); N = np.where(have[..., None], n[..., :3], [.5, .5, 1.]).astype(np.float32); Lm = z['lamp'].astype(np.float32)[..., 0] * have if 'lamp' in z else None
    if 'p_base' in z:      # the armor was painted in pictures of its own
        pb, po, pl, pn = (z['p_' + k].astype(np.float32) for k in ('base', 'orm', 'lamp', 'normal')); m = pb[..., 3] > .5; C[m] = pb[..., :3][m] * (.5 + .5 * po[..., :1][m]); R[m] = po[..., 1][m]; A[m] = pl[..., 1][m]; N[m] = pn[..., :3][m]; Lm = pl[..., 0] * m; have = have | m
    ij = distance_transform_edt(~have, return_distances=False, return_indices=True); C, R, A, N = C[ij[0], ij[1]], R[ij[0], ij[1]], A[ij[0], ij[1]], N[ij[0], ij[1]]
    yy, xx = np.mgrid[0:S, 0:S]; uv = np.stack([(xx + .5) / S, 1 - (yy + .5) / S], -1)
    for p in d['parts']:
        if p['quad'] is None: continue
        Q = p['quad']; e1, e2 = Q[1] - Q[0], Q[3] - Q[0]; M = np.linalg.inv(np.stack([e1, e2], 1)); f = (uv - Q[0]) @ M.T; m = (f[..., 0] > -.03) & (f[..., 0] < 1.03) & (f[..., 1] > -.03) & (f[..., 1] < 1.03); f = np.clip(f, 0, 1); lo, hi = p['lo'], p['hi']; U = lo + f * (hi - lo)
        if p['kind'] == 'eye':
            r = np.hypot(f[..., 0] - .5, f[..., 1] - .5) * 2; a = np.arctan2(f[..., 1] - .5, f[..., 0] - .5); iris = np.clip(1 - np.abs(r - .3) / .3, 0, 1); c = np.stack([.95 * iris + .3, .5 * iris + .12, .03 + .02 * iris], -1); c = c * (.75 + .25 * np.sin(a * 11 + r * 9))[..., None]; c = np.where((r < .1)[..., None], .03, c); c = np.where((r > .82)[..., None], [.10, .035, .02], c); C[m] = c[m]; A[m] = 1; R[m] = .2; N[m] = [.5, .5, 1]; continue
        im = np.asarray(Image.open(TEX + p['tex']).convert('RGBA')).astype(np.float32) / 255; h, w = im.shape[:2]; k = max(1., (hi - lo)[0] * w / max(1, np.linalg.norm(e1) * S)); im2 = cv2.resize(np.dstack([im[..., :3] * im[..., 3:], im[..., 3]]), (max(8, int(w / k)), max(8, int(h / k))), interpolation=cv2.INTER_AREA); h, w = im2.shape[:2]
        sm = cv2.remap(im2, (U[..., 0] * w - .5).astype(np.float32), ((1 - U[..., 1]) * h - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); al = sm[..., 3]; c = lin(np.clip(sm[..., :3] / np.maximum(al, .02)[..., None], 0, 1)); g = c.mean(-1, keepdims=True); nn = noise((S, S), max(4, S // 96), 5) * .6 + noise((S, S), max(3, S // 256), 6) * .4
        if p['kind'] == 'hair': c = (c * .4 + g * .6) * dict(suit=3.2, drifter=.8, gown=.55).get(who, 1.); c = c + (np.array([.075, .062, .045]) - c) * np.clip((nn - .35) * 2.2, .05, .6)[..., None]; A[m] = al[m]; R[m] = .55; gy = cv2.Sobel(cv2.GaussianBlur(g[..., 0], (0, 0), 1.), cv2.CV_32F, 1, 0) * 6; gx = cv2.Sobel(cv2.GaussianBlur(g[..., 0], (0, 0), 1.), cv2.CV_32F, 0, 1) * 6; nr = np.stack([.5 - np.clip(gy, -.35, .35), .5 + np.clip(gx, -.35, .35), np.full_like(gx, .9)], -1); N[m] = nr[m]
        else: c = c * [.62, .48, .27]; c = c + (np.array([.045, .024, .014]) - c) * np.clip((nn - .42) * 3, .1, .85)[..., None]; A[m] = 1; R[m] = .35; N[m] = [.5, .5, 1]
        C[m] = c[m]
    # smaller: average light, not screen values
    k = S // size; dn = lambda a: cv2.resize(a.astype(np.float32), (size, size), interpolation=cv2.INTER_AREA) if k > 1 else a; w = np.clip(A, .02, 1)[..., None]; C = dn(C * w) / dn(w[..., 0])[..., None]; A = dn(A); R = dn(R); N = dn(N * 2 - 1); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-6
    A = np.clip((A - .5) * 1.6 + .5, 0, 1)
    if Lm is not None: L = dn(Lm[ij[0], ij[1]] * have_near(have)); A = np.where(A >= .5, .55 + .45 * np.clip(L, 0, 1), A * .9)      # from just above the edge of a hole: how much it shines
    rgba = np.dstack([srgb(np.clip(C, 0, 1)), A]); Image.fromarray((np.clip(rgba, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(O + f'zom_{who}_c.png'); Image.fromarray((np.clip(np.dstack([N[..., :2] * .5 + .5, R]), 0, 1) * 255 + .5).astype(np.uint8)).save(O + f'zom_{who}_n.png'); print(who, 'filled', have.mean().round(2))
if __name__ == '__main__': [run(x) for x in sys.argv[1:]]

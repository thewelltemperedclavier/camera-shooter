# Turn the simulated cloth tubes into height maps round the arm: rows along the arm, columns round it.
import numpy as np; from scipy.interpolate import griddata; from scipy.ndimage import gaussian_filter
OUT = '/home/user/work/art/out'
def one(seed, y0, y1, H=256, W=192):
    P = np.load(f'{OUT}/cloth{seed}.npy').reshape(-1, 3); a = np.arctan2(P[:, 2], P[:, 0]) / (2 * np.pi) % 1; r = np.hypot(P[:, 0], P[:, 2]); y = (P[:, 1] - y0) / (y1 - y0); X = np.concatenate([np.stack([y, a + k], 1) for k in (-1, 0, 1)]); R = np.tile(r, 3); m = (X[:, 1] > -.2) & (X[:, 1] < 1.2) & (X[:, 0] > -.15) & (X[:, 0] < 1.15); gy, ga = np.meshgrid(np.linspace(0, 1, H), np.arange(W) / W, indexing='ij'); Z = griddata(X[m], R[m], (gy, ga), 'linear'); Z = np.where(np.isnan(Z), np.nanmean(Z), Z); return Z - gaussian_filter(Z, (60, 40), mode=('nearest', 'wrap'))
A, B, C = one(3, .55, 4.1), one(4, .9, 3.9), one(2, .3, 3.6); print([round(float(x.std()), 4) for x in (A, B, C)])
np.save(OUT + '/folds.npy', np.stack([A, B, C]))

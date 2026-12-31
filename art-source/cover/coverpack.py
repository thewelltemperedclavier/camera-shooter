# Packs the light pictures of the main screen for the game: python coverpack.py <out dir> [wall width] [quality]
import sys, json, os, numpy as np
from PIL import Image
from scipy.ndimage import label, center_of_mass
S = '/home/user/work/shots/'; out = sys.argv[1]; WW = int(sys.argv[2]) if len(sys.argv) > 2 else 2200; Q = int(sys.argv[3]) if len(sys.argv) > 3 else 80
T = np.linspace(0, 1, 4096); C = T * T * (T * .2 + .8); store = lambda x: np.interp(np.clip(x, 0, 1), C, T)       # the shader's lin() the other way round
load = lambda n: np.load(S + f'k_{n}.npy').astype(np.float32)
def save(name, rgb, k, a=None, size=None, q=Q):
    im = (store(rgb / k) * 255 + .5).astype(np.uint8); im = Image.fromarray(im) if a is None else Image.fromarray(np.dstack([im, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)]), 'RGBA')
    if size: im = im.resize(size, Image.LANCZOS)
    p = f'{out}/{name}.webp'; im.save(p, quality=q, method=6, alpha_quality=88); print(name, im.size, os.path.getsize(p) // 1024, 'KB, scale', round(k, 3))
top = lambda x, p=99.9: float(max(np.percentile(x.max(-1), p), .05)); info = {}
wf, wc = load('wall_fire'), load('wall_fill'); h, w = wf.shape[:2]; hh = round(WW * h / w); info['wall_fire'] = top(wf[..., :3]); info['wall_cool'] = top(wc[..., :3], 99.98); sz = (WW, hh) if WW != w else None
save('cover_wall_fire', wf[..., :3], info['wall_fire'], None, sz); save('cover_wall_cool', wc[..., :3], info['wall_cool'], wc[..., 3], sz)
mf, mc = load('man_fire'), load('man_fill'); a = mc[..., 3]; ys, xs = np.nonzero(a > .02); x0, x1, y1 = max(0, xs.min() - 4), min(a.shape[1], xs.max() + 5), a.shape[0]; y0 = max(0, ys.min() - 4); px = 4.4 / w; X = -2.2 + round(.50 * w) * px; Z = .10
info['man'] = [X + x0 * px, Z + (a.shape[0] - y1) * px, (x1 - x0) * px, (y1 - y0) * px]; hot = (mc[..., 1] > 1.2) & (mc[..., 2] > mc[..., 0]); lab, n = label(hot); big = sorted(range(1, n + 1), key=lambda i: -(lab == i).sum())[:4]; eyes = sorted(center_of_mass(lab == i) for i in big); eyes = sorted(eyes, key=lambda e: e[1]); info['eyes'] = [[X + e[1] * px, Z + (a.shape[0] - e[0]) * px] for e in eyes]; print('goggles', np.round(info['eyes'], 3).tolist(), [int((lab == i).sum()) for i in big])
mf, mc, a = mf[y0:y1, x0:x1], mc[y0:y1, x0:x1], a[y0:y1, x0:x1]; info['man_fire'] = top(mf[..., :3]); info['man_cool'] = top(mc[..., :3], 99.0) * 1.6; f = WW / w; ms = (round(a.shape[1] * f), round(a.shape[0] * f)) if WW != w else None; save('cover_man_fire', mf[..., :3], info['man_fire'], None, ms); save('cover_man_cool', mc[..., :3], info['man_cool'], a, ms); json.dump({k: ([round(q, 4) for q in v] if not isinstance(v[0], list) else [[round(z, 4) for z in q] for q in v]) if isinstance(v, list) else round(v, 4) for k, v in info.items()}, open(out + '/cover.json', 'w')); print(open(out + '/cover.json').read())

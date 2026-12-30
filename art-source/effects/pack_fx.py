# Flipbooks to grey WebP pictures: heat, cover (how solid) and shade (how lit), 8 x 8 frames.
import numpy as np, os; from PIL import Image
DST = '/home/user/camera-shooter/art/'
def save(name, a, q): f = DST + name + '.webp'; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'L').convert('RGB').save(f, 'WEBP', quality=q, method=6); print(name, a.shape, os.path.getsize(f) // 1024, 'KB')
def grid(F, n=8): return np.concatenate([np.concatenate(list(F[i * n:i * n + n]), 1) for i in range(len(F) // n)], 0)
def window(s, w): x = np.clip((1 - np.abs(np.linspace(-1, 1, s))) / w, 0, 1); x = x * x * (3 - 2 * x); return x[:, None] * x[None]
d = np.load('blast_full.npz'); w = window(256, .16); H, A, B, C = (d[k] for k in 'HABC'); S = (B * .68 + C * .32) / np.maximum(A, .02); S = np.where(A > .02, S, S[A > .3].mean())
save('blast_heat', grid(np.sqrt(np.clip(H * w / 5.4, 0, 1))), 80); save('blast_cover', grid(A * w), 80); save('blast_shade', grid(np.sqrt(np.clip(S, 0, 1))), 74)
d = np.load('puff.npz'); w = window(128, .2); A, B, C = (d[k] for k in 'ABC'); S = (B * .68 + C * .32) / np.maximum(A, .02); S = np.where(A > .02, S, S[A > .3].mean()); g = 1 / max(.6, np.percentile(A[4:20].max((1, 2)), 90)); save('puff_cover', grid(np.clip(A * w * g, 0, 1)), 82); save('puff_shade', grid(np.sqrt(np.clip(S, 0, 1))), 76)
if os.path.exists('flash.npz'): H = np.load('flash.npz')['H']; save('flash_heat', grid(np.sqrt(np.clip(H / np.percentile(H, 99.7), 0, 1)), 2), 86)

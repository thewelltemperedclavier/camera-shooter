# The painted wall behind the rifle on the start screen: roller texture, trowel marks, scuffs, chips. Tiles in both directions.
import numpy as np; from scipy.ndimage import gaussian_filter, distance_transform_edt; from PIL import Image
n = 1024; r = np.random.default_rng(9)
def noise(s, sy=None): q = gaussian_filter(r.normal(size=(n, n)), (sy or s, s), mode='wrap'); return q / q.std()
h = noise(1.6) * .30 + noise(3.5) * .22 + noise(60) * .55 + noise(150) * .5 + noise(26, 9) * .28 + noise(90, 14) * .2          # stipple, waves, horizontal trowel strokes
yy, xx = np.mgrid[0:n, 0:n]; scuff = np.zeros((n, n))
for i in range(38):
    x, y, a, L, w = r.random() * n, r.random() * n, r.normal() * .5, 20 + r.random() ** 2 * 190, .5 + r.random() * 1.1; dx, dy = (xx - x + n / 2) % n - n / 2, (yy - y + n / 2) % n - n / 2; u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a) + np.sin(dx / 60) * 2; scuff = np.maximum(scuff, np.exp(-(v / w) ** 2) * (np.abs(u) < L) * np.sqrt(np.clip(1 - np.abs(u) / L, 0, 1)) * (.4 + .6 * r.random()))
m = noise(4.2) + .55 * noise(1.7) + .75 * noise(70)          # chipped paint: ragged little islands, in a few clusters
chip = np.clip((m - 3.95) / .28, 0, 1)
h = h - scuff * 1.1 - chip * 4.2
hs = gaussian_filter(h, .7, mode='wrap'); H = (hs - hs.min()) / (np.percentile(hs, 99.9) - hs.min()); g = lambda a, ax: (np.roll(a, -1, ax) - np.roll(a, 1, ax)) * .5; sl = np.clip(.5 + (-g(hs, 1) * .75 - g(hs, 0) * 1.0) * .55, 0, 1)      # relief lit from the upper left
A = np.clip(.5 + noise(70) * .10 + noise(12) * .05 - scuff * .28, 0, 1)
save = lambda name, a, q: (Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'L').convert('RGB').save(f'/home/user/camera-shooter/art/{name}.webp', 'WEBP', quality=q, method=6))
# red: relief; green: tone; blue: bare plaster in the chips. Kept as three grey pictures side by side in one file
save('wall', np.concatenate([sl, A, np.clip(chip, 0, 1)], 1), 80); import os; print(os.path.getsize('/home/user/camera-shooter/art/wall.webp') // 1024, 'KB')
Image.fromarray((np.clip(np.stack([sl * .5 + A * .4] * 3, -1) * [.62, .66, .56] + chip[..., None] * .3, 0, 1) * 255).astype(np.uint8)).save('/home/user/work/shots/wall.jpg')

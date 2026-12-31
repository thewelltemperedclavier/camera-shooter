# Grades the icon's picture: warm fire, dark wall, and goggles that glow. python -I iconmix.py <out dir>
import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
a = np.load('/home/user/work/shots/icon_raw.npy').astype(np.float32)[..., :3]; n = a.shape[0]; half, zc = .315, 1.640; info = np.load('/home/user/work/shots/icon_eyes.npy')      # where the goggles are, in the picture
Y, X = np.mgrid[0:n, 0:n]; col = a * np.array([.62, .46, .36]); l = col.mean(-1, keepdims=True); col = l + (col - l) * 1.25; col = np.maximum(col, 0)
b = np.maximum(col - .7, 0); col = col * .92 + sum(np.stack([gaussian_filter(b[..., i], s * n / 1024) for i in range(3)], -1) * k for s, k in ((10, .20), (40, .16), (110, .10)))
for x, y, r in info:
    d = np.hypot((X - x), (Y - y)) / r; col = col * (1 - .85 * np.clip(1.25 - d, 0, 1)[..., None]); col += np.array([.55, 1., .94]) * 2.6 * np.exp(-(d * 1.15) ** 4)[..., None] + np.array([.03, .80, .72]) * (.60 * np.exp(-(d / 1.45) ** 2) + .055 * np.exp(-(d / 4.2) ** 2))[..., None]
    col += np.array([.10, .75, .70]) * (.12 * np.exp(-((Y - y) / (r * .30)) ** 2 - ((X - x) / (r * 7)) ** 2))[..., None]
col *= (1 - .45 * np.clip(np.hypot(X / n - .5, Y / n - .5) - .42, 0, 1) / .28)[..., None]; x = np.maximum(col, 0) * .85; t = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); im = Image.fromarray((t * 255 + .5).astype(np.uint8))
for s in (180, 512): im.resize((s, s), Image.LANCZOS).save(f'{sys.argv[1]}/icon-{s}.png', optimize=True)
im.save('/home/user/work/shots/icon_done.png'); o = Image.new('RGB', (1024 + 200, 1024), (30, 30, 32)); o.paste(im.resize((1024, 1024)), (0, 0)); y = 10
for s in (180, 120, 87, 60, 40): o.paste(im.resize((s, s), Image.LANCZOS), (1034, y)); y += s + 14
o.save('/home/user/work/shots/icon_see.jpg', quality=90)

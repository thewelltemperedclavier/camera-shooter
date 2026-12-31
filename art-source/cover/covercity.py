# The burning city behind the main screen's wall, thrown out of focus the way a lens does it: every light becomes a soft disc.
import numpy as np, sys, cv2
from PIL import Image
from scipy.signal import fftconvolve
a = np.asarray(Image.open('/home/user/work/art/out/city.png').convert('RGB')).astype(np.float32) / 255; a = a ** 2.2; l = a.max(-1, keepdims=True); a = a * (1 + 7 * np.clip(l - .42, 0, 1) ** 1.5); pad = 40; b = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
def disc(r, rim=.35): n = int(r + 2); y, x = np.mgrid[-n:n + 1, -n:n + 1]; d = np.hypot(x, y); k = np.clip(r + .5 - d, 0, 1) * (1 + rim * np.clip(1 - np.abs(d - r + 1.5) / 2, 0, 1)); return k / k.sum()
o = np.stack([fftconvolve(b[..., i], disc(13), mode='same') for i in range(3)], -1)[pad:-pad, pad:-pad]; o = np.maximum(o, 0); print('brightest', o.max((0, 1)), np.percentile(o, [50, 90, 99, 99.9]))
K = float(np.percentile(o.max(-1), 99.95)); T = np.linspace(0, 1, 4096); C = T * T * (T * .2 + .8); s = np.interp(np.clip(o / K, 0, 1), C, T); im = Image.fromarray((s * 255 + .5).astype(np.uint8)).resize((512, 512), Image.LANCZOS); im.save(sys.argv[1], quality=86, method=6); import os; print('scale', round(K, 4), os.path.getsize(sys.argv[1]) // 1024, 'KB'); im.save('/home/user/work/shots/ccity.png')

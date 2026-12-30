# Muzzle flash, seen from behind the gun: flame petals out of the slots of the muzzle device. Four different ones.
import numpy as np; from scipy.ndimage import gaussian_filter, map_coordinates; from PIL import Image; from sheet_ramp import ramp
SZ = 256; SS = 2; n = SZ * SS; y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]; out = []
def fbm(r, base, octs=5):
    f = 0; a = 1.
    for o in range(octs): q = gaussian_filter(r.normal(size=(n, n)), base / 2 ** o, mode='wrap'); f = f + a * q / q.std(); a *= .55
    return f / 1.6
for seed in range(4):
    r = np.random.default_rng(40 + seed); wx, wy, d = fbm(r, 46), fbm(r, 46), fbm(r, 18); X = x + wx * .035 * (.3 + np.hypot(x, y) * 1.6); Y = y + wy * .035 * (.3 + np.hypot(x, y) * 1.6); H = np.zeros((n, n)); k = 5 + seed % 2; a0 = r.random() * 6.28
    for j in range(k * 2):
        big = j % 2 == 0; a = a0 + j / (k * 2) * 6.283 + r.normal() * .1; L = (.62 + .34 * r.random()) if big else (.26 + .2 * r.random()); w = (.075 + .03 * r.random()) if big else .06; u = (X * np.cos(a) + Y * np.sin(a)) / L; v = (-X * np.sin(a) + Y * np.cos(a)); t = np.clip(u, 0, 1); wid = w * (.35 + 1.5 * t ** .8) * (1 - t ** 2.2) + 1e-4
        e = np.exp(-(v / wid) ** 2 * 1.4) * (u > 0) * (1 - t) ** 1.15 * (.5 + 1.1 * np.clip(1 - t * 1.6, 0, 1)); strk = .62 + .38 * np.clip(d * .7 + .5 + .4 * np.sin(v / w * 9 + wx * 2), 0, 1.4); H += e * strk * (2.1 if big else 1.6)
    R = np.hypot(X, Y); H += 3.4 * np.exp(-(R / .13) ** 2) + 1.1 * np.exp(-(R / .26) ** 1.6); H *= np.clip((1 - np.hypot(x, y)) / .1, 0, 1); H = np.maximum(0, H - .035); out.append(H.reshape(SZ, SS, SZ, SS).mean((1, 3)).astype(np.float32))
np.savez_compressed('flash.npz', H=np.stack(out)); bg = np.array([.1, .095, .09]); f = lambda H: (lambda c: (np.clip(1 - np.exp(-c * 1.1), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))(bg + ramp(H * 1.6) * 2.)
Image.fromarray(np.concatenate([f(h) for h in out], 1)).save('/home/user/work/shots/fx4.jpg', quality=92)

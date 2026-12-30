# what the game will do with it: colour the heat, light the smoke, over a grey room
import numpy as np, sys; from PIL import Image
d = np.load(sys.argv[1]); H, A, B, C = d['H'], d['A'], d['B'], d['C']; n = len(H); cols = int(sys.argv[3]) if len(sys.argv) > 3 else 8; pick = np.linspace(0, n - 1, int(sys.argv[4]) if len(sys.argv) > 4 else min(n, 32)).round().astype(int)
def ramp(h):          # linear light
    h = np.maximum(h, 0); return np.stack([h * 1.0, np.maximum(0, h - .02) ** 1.35 * .42, np.maximum(0, h - .25) ** 1.8 * .11], -1)
print('heat max', [round(float(H[i].max()), 2) for i in pick], 'cover', [round(float(A[i].max()), 2) for i in pick])
def shot(i):
    a = A[i][..., None]; sh = B[i][..., None] * np.array([.62, .6, .57]) * .9 + C[i][..., None] * np.array([.3, .33, .38]) * .45 + a * .035; alb = np.array([.34, .32, .3]); bg = np.array([.16, .15, .14]); c = bg * (1 - a) + sh * alb + ramp(H[i]) * 2.2; c = c / (1 + c * .55) * 1.25; return (np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
s = [shot(i) for i in pick]; rows = [np.concatenate(s[i:i + cols] + [np.zeros_like(s[0])] * (cols - len(s[i:i + cols])), 1) for i in range(0, len(s), cols)]; Image.fromarray(np.concatenate(rows, 0)).save(sys.argv[2], quality=90)

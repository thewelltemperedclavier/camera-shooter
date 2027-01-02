# Puts the pictures for the upgrade cards into one strip, the coin beside it, and makes the soft picture behind the cards.
# python -I pack_gear.py <folder of the pictures> <art folder of the game>
import sys, os; import numpy as np; from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1:3]
def small(im, w, h):      # with the see-through part taken into account, so that no dark edge appears
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255; a[..., :3] = a[..., :3] ** 2.2 * a[..., 3:]; c = [np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]; al = np.clip(c[3], 0, 1); rgb = np.stack([np.clip(x / np.maximum(al, 1e-4), 0, 1) ** (1 / 2.2) for x in c[:3]], -1); return Image.fromarray((np.dstack([rgb, al]) * 255 + .5).astype(np.uint8), 'RGBA')
def crisp(im): a = im.getchannel('A'); r = im.convert('RGB').filter(ImageFilter.UnsharpMask(1.1, 60, 2)); r.putalpha(a); return r
def cell(name, size, fill, drop=0, blur=0, dark=0):
    im = Image.open(f'{SRC}/{name}.png').convert('RGBA'); im = im.crop(im.getbbox()); k = size * fill / max(im.size); s = crisp(small(im, round(im.width * k), round(im.height * k)))
    o = Image.new('RGBA', (size, size)); at = ((size - s.width) // 2, (size - s.height) // 2 - drop // 2)
    if dark: a = Image.new('L', (size, size)); a.paste(s.getchannel('A'), (at[0], at[1] + drop)); o.putalpha(a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * dark)))
    o.alpha_composite(s, at); return o
def save(im, name, q, **k): im.save(f'{OUT}/{name}.webp', quality=q, method=6, **k); print(name, im.size, round(os.path.getsize(f'{OUT}/{name}.webp') / 1024, 1), 'KB')
S = 312; C = [cell(n, S, .95, 8, 8, .6) for n in ['vest', 'stim', 'tags', 'light', 'rounds', 'drum', 'hands', 'missile', 'focus', 'shock', 'suit', 'wingman', 'bounty', 'scavenge']]; o = Image.new('RGBA', (S, S * len(C))); [o.paste(c, (0, i * S)) for i, c in enumerate(C)]; save(o, 'gear-2', 84, alpha_quality=90); save(cell('coin', 108, .98), 'coin', 88, alpha_quality=92)
w = Image.open(f'{OUT}/cover_still.webp').convert('RGB'); w = w.resize((480, round(480 * w.height / w.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(9)); a = np.asarray(w).astype(np.float32) / 255; H, W = a.shape[:2]; y, x = np.mgrid[0:H, 0:W]; k = .52 * (1 - .35 * (abs(x / W - .5) * 2) ** 2) * (1 - .25 * (y / H)); a = a * k[..., None]; g = a @ [.3, .59, .11]; a = a * .9 + g[..., None] * .1; rng = np.random.default_rng(1); a = a + rng.normal(0, 1.1 / 255, a.shape); save(Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)), 'shop', 72)

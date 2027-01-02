# Puts the pictures for the buttons into strips, one below the other, with a soft shadow under each.  python -I pack.py <folder of the pictures> <where to>
import sys; import numpy as np; from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1:3]; GUNS = ['rifle', 'shotgun', 'railgun', 'launcher', 'arcgun', 'freezer', 'minigun', 'gravgun', 'bladegun']
def small(im, w, h):      # with the see-through part taken into account, so that no dark edge appears
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255; a[..., :3] = a[..., :3] ** 2.2 * a[..., 3:]; c = [np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]; al = np.clip(c[3], 0, 1); rgb = np.stack([np.clip(x / np.maximum(al, 1e-4), 0, 1) ** (1 / 2.2) for x in c[:3]], -1); return Image.fromarray((np.dstack([rgb, al]) * 255 + .5).astype(np.uint8), 'RGBA')
def cell(name, w, h, fill, drop, blur, dark, tune=None):
    im = Image.open(f'{SRC}/{name}.png').convert('RGBA'); im = im.crop(im.getbbox()); k = min(w * fill / im.width, h * fill / im.height); s = small(im, round(im.width * k), round(im.height * k))
    if tune: s = tune(s)
    o = Image.new('RGBA', (w, h)); at = ((w - s.width) // 2, (h - s.height) // 2); a = Image.new('L', (w, h)); a.paste(s.getchannel('A'), (at[0], at[1] + drop)); a = a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * dark)); o.putalpha(a); o.alpha_composite(s, at); return o
def crisp(im):      # a little more bite at this size
    a = im.getchannel('A'); r = im.convert('RGB').filter(ImageFilter.UnsharpMask(1.1, 70, 2)); r.putalpha(a); return r
def grey(im):
    a = np.asarray(im).astype(np.float32); l = a[..., :3] @ [.299, .587, .114]; a[..., :3] = (l * .98)[..., None] * np.array([.97, 1., 1.]); a[..., 3] *= .82; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
def strip(name, cells, q=86): w, h = cells[0].size; o = Image.new('RGBA', (w, h * len(cells))); [o.paste(c, (0, i * h)) for i, c in enumerate(cells)]; o.save(f'{OUT}/{name}.webp', quality=q, method=6, alpha_quality=92, exact=False); import os; print(name, o.size, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
strip('btn_guns-2', [cell('gun_' + g, 432, 180, .965, 4, 4, .55, crisp) for g in GUNS]); strip('btn_rounds-2', [cell('round_' + g, 216, 216, .93, 6, 6, .6, crisp) for g in GUNS]); strip('btn_mags-2', [cell('mag_' + g, 144, 144, .94, 4, 4, .6, crisp) for g in GUNS])
strip('btn_missile', [cell('round_missile', 144, 144, .95, 4, 4, .6, lambda s: grey(crisp(s))), cell('round_missile', 144, 144, .95, 4, 4, .6, crisp)])

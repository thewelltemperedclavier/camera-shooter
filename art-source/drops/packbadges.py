# python -I packbadges.py <folder of the pictures> <where to>      gift_volt.png is `volt` of buttons/gear.py
import sys; import numpy as np; from PIL import Image, ImageEnhance, ImageFilter
SRC, OUT = sys.argv[1:3]; S = 132
def cell(name):
    im = Image.open(f'{SRC}/{name}.png').convert('RGBA'); im = im.crop(im.getbbox()); k = S * .95 / max(im.size); a = np.asarray(im).astype(np.float32) / 255; a[..., :3] = a[..., :3] ** 2.2 * a[..., 3:]; w, h = round(im.width * k), round(im.height * k)
    c = [np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]; al = np.clip(c[3], 0, 1); rgb = np.stack([np.clip(x / np.maximum(al, 1e-4), 0, 1) ** (1 / 2.2) for x in c[:3]], -1); s = Image.fromarray((np.dstack([rgb, al]) * 255 + .5).astype(np.uint8), 'RGBA')
    q = s.convert('RGB').filter(ImageFilter.UnsharpMask(1.1, 70, 2)); q = ImageEnhance.Color(q.point(lambda v: round(255 * (v / 255) ** 1.35))).enhance(1.45); q.putalpha(s.getchannel('A')); o = Image.new('RGBA', (S, S)); at = ((S - w) // 2, (S - h) // 2); d = Image.new('L', (S, S)); d.paste(s.getchannel('A'), (at[0], at[1] + 4)); o.putalpha(d.filter(ImageFilter.GaussianBlur(4)).point(lambda v: int(v * .6))); o.alpha_composite(q, at); return o
o = Image.new('RGBA', (S, S * 3)); [o.paste(cell(n), (0, i * S)) for i, n in enumerate(['gift_twice', 'gift_hot', 'gift_volt'])]; o.save(f'{OUT}/btn_gifts-2.webp', quality=86, method=6, alpha_quality=92); o.resize((S * 2, S * 6)).save('/home/user/work/shots/gifts.png')

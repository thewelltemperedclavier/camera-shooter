# Painted and engraved markings, drawn flat and projected onto the sides of the rifle. R: white paint, G: engraving, B: accent paint.
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import glob, random, os
F = {}
def font(sz, w='700'):
    p = f'/home/user/work/art/font-{w}.ttf'; return ImageFont.truetype(p, sz)
PX = 380; Y0, Y1, Z0, Z1 = -4.1, 6.5, -2.5, 1.4
def sheet():
    return Image.new('RGB', (int((Y1 - Y0) * PX), int((Z1 - Z0) * PX)))
def side(sgn):
    im = sheet(); ch = [Image.new('L', im.size) for _ in range(3)]; d = [ImageDraw.Draw(c) for c in ch]
    # on the left side forward is to the left when you look at it, so text runs from the muzzle end backwards
    X = (lambda y: (Y1 - y) * PX) if sgn < 0 else (lambda y: (y - Y0) * PX); Z = lambda z: (Z1 - z) * PX
    def text(c, y, z, s, size, w='700', anchor='lm', track=0):
        f = font(int(size * PX), w); x = X(y)
        if track:
            for chh in s: d[c].text((x, Z(z)), chh, 255, f, 'lm'); x += f.getlength(chh) + track * PX
        else: d[c].text((x, Z(z)), s, 255, f, anchor)
    if sgn < 0:
        text(0, .58, -.0, 'VANTAGE', .15, track=.02); text(0, -.22, .0, 'MK7', .15); text(1, .56, -.105, 'CAL 6.8  SER 04-1187  LOT 22', .058, '600', track=.008)
        for y, s in ((-.42, 'AUTO'), (-.66, 'SEMI'), (-.92, 'SAFE')): text(0, y, -.355, s, .055, '600')
        d[2].ellipse([X(-.38) - 9, Z(-.355) - 9, X(-.38) + 9, Z(-.355) + 9], 255)
        text(0, -2.45, -.07, '07', .24); text(0, -2.95, -.045, 'K-SEVEN WORKS', .062, '600', track=.006); text(0, -2.95, -.13, 'STOCK ASSY  M7-S', .05, '500', track=.004)
        text(1, 4.1, -.2, 'FREE FLOAT / DO NOT OVERTIGHTEN', .05, '600', track=.006); text(0, 1.72, -.2, 'M7-HG', .06, '600')
        # chevron emblem on the magazine well
        cx, cz = .66, -.585
        text(0, 1.0, -1.02, '30 RND', .07, '600')
        d[0].polygon([(X(.33), Z(.845)), (X(.5), Z(.845)), (X(.5), Z(.8)), (X(.33), Z(.8))], 0)
        text(0, .58, .53, 'HS-2', .06, '600')
    else:
        text(0, -1.0, .14, 'VANTAGE MK7', .11, track=.012); text(1, -1.3, -.12, 'MULTI  CHECK CHAMBER BEFORE USE', .05, '600', track=.006)
        text(0, -3.35, -.07, '07', .24); text(0, 2.3, -.2, 'M7-HG', .06, '600')
    # accent: tape band round the stock and a stripe on the handguard
    d[2].rectangle([min(X(-3.62), X(-3.5)), Z(.3), max(X(-3.62), X(-3.5)), Z(-1.2)], fill=255)
    d[2].polygon([(X(3.78), Z(.3)), (X(3.68), Z(.3)), (X(3.5), Z(-.4)), (X(3.6), Z(-.4))], 255)
    return Image.merge('RGB', ch)
def top():
    w, h = int((4.6 + 1.6) * 600), 240; im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); f = font(38, '600')
    for i in range(31):
        y = -1.29 + i * .188; x = (y + 1.6) * 600
        if i % 2 == 0: t = Image.new('L', (90, 40)); ImageDraw.Draw(t).text((45, 20), f'T{i // 2 + 1}', 255, f, 'mm'); r = t.rotate(-90, expand=True); im.paste(r, (int(x - r.width / 2), int(h / 2 - 55 - r.height / 2)))
    return im
if __name__ == '__main__':
    O = '/home/user/work/art/out/'; side(-1).save(O + 'marks_l.png'); side(1).save(O + 'marks_r.png'); top().save(O + 'marks_t.png'); print(side(-1).size)

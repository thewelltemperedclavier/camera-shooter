# Lettering and stripes for the three new guns, drawn flat, then projected from the left, the right, the top, and round the drum.
# R: paint in the first colour, G: engraving, B: paint in the second colour.
from PIL import Image, ImageDraw
import math
from marks import font, PX, Y0, Y1, Z0, Z1
O = '/home/user/work/art/out/'
class Side:
    def __init__(s, sgn):
        s.sgn = sgn; s.w, s.h = int((Y1 - Y0) * PX), int((Z1 - Z0) * PX); s.ch = [Image.new('L', (s.w, s.h)) for _ in range(3)]; s.d = [ImageDraw.Draw(c) for c in s.ch]
    def X(s, y): return (Y1 - y) * PX if s.sgn < 0 else (y - Y0) * PX
    def Z(s, z): return (Z1 - z) * PX
    # y: where the text starts for the reader
    def text(s, c, y, z, t, size, w='700', track=0., slant=0.):
        f = font(int(size * PX), w); x = s.X(y); im = Image.new('L', (int(sum(f.getlength(q) + track * PX for q in t)) + 40, int(size * PX * 1.5))); d = ImageDraw.Draw(im); k = 10
        for q in t: d.text((k, im.size[1] // 2), q, 255, f, 'lm'); k += f.getlength(q) + track * PX
        if slant: im = im.transform(im.size, Image.AFFINE, (1, slant, -slant * im.size[1] / 2, 0, 1, 0), Image.BICUBIC)
        s.ch[c].paste(255, (int(x - 10), int(s.Z(z) - im.size[1] / 2)), im)
    def poly(s, c, pts, v=255): s.d[c].polygon([(s.X(a), s.Z(b)) for a, b in pts], v)
    def save(s, name): Image.merge('RGB', s.ch).save(O + name)
TX, TY = (-.5, .5), (-1.8, 5.2)
class Top:      # seen from above, the player at the bottom of the sheet
    def __init__(s, px=420): s.px = px; s.w, s.h = int((TX[1] - TX[0]) * px), int((TY[1] - TY[0]) * px); s.ch = [Image.new('L', (s.w, s.h)) for _ in range(3)]; s.d = [ImageDraw.Draw(c) for c in s.ch]
    def at(s, x, y): return ((x - TX[0]) * s.px, (TY[1] - y) * s.px)
    def text(s, c, x, y, t, size, w='700'): s.d[c].text(s.at(x, y), t, 255, font(int(size * s.px), w), 'mm')
    def poly(s, c, pts, v=255): s.d[c].polygon([s.at(a, b) for a, b in pts], v)
    def save(s, name): Image.merge('RGB', s.ch).save(O + name)

def shotgun():
    for sgn in (-1, 1):
        s = Side(sgn)
        if sgn > 0:
            s.text(0, -1.27, -.055, 'MAUL', .2, track=.012); s.text(2, -.68, -.055, '12', .2); s.text(1, -1.27, -.235, '12 GA  2 3/4 IN SHELLS', .058, '600', track=.008); s.text(1, -.1, -.245, 'MAUL ARMS CO  SER 12-0482', .055, '600', track=.008)
            y, z, r = -3.35, -.42, .2
        else:
            s.text(0, 1.31, .02, 'M12', .1); s.text(1, -1.02, -.02, 'SER 12-0482', .055, '600'); y, z, r = -3.35, -.42, .2
        # a brand burnt into the stock
        X, Z = s.X(y), s.Z(z); d = s.d[1]; R = r * PX; d.ellipse([X - R, Z - R, X + R, Z + R], None, 255, 9); d.ellipse([X - R * .8, Z - R * .8, X + R * .8, Z + R * .8], None, 255, 4); d.text((X, Z), '12', 255, font(int(.2 * PX)), 'mm'); s.save(f'shotgun_{"l" if sgn < 0 else "r"}.png')
    t = Top(); t.save('shotgun_t.png')
def railgun():
    for sgn in (-1, 1):
        s = Side(sgn); far = lambda y, w: y if sgn > 0 else y + w      # same spot on both sides
        s.text(2, far(-.03, .52), .11, 'LANCE', .115, track=.008) if False else None
        s.text(2, far(-1.36, .3), .125, 'R9', .1); s.text(2, far(.66, .5), .125, 'COIL  1-5', .06, '600', track=.004); s.text(2, .2 if sgn < 0 else -.24, -.21, 'HIGH VOLTAGE', .05, '600', track=.002)
        s.text(2, far(1.68, .9), .155, 'LANCE R9', .1, track=.008); s.poly(0, [(2.62, .1), (3.62, .1), (3.62, .13), (2.62, .13)]); s.text(0, far(-.1, .7), .665, 'LR-24', .075, '600')
        # warning triangle on the front shell, and a band on the stock
        c = far(.66, 0) if sgn > 0 else .66; s.poly(0, [(.72, -.2), (.86, -.2), (.79, -.09)] if sgn > 0 else [(.72, -.2), (.86, -.2), (.79, -.09)]); s.poly(0, [(.76, -.185), (.82, -.185), (.79, -.13)], 0)
        s.poly(0, [(-3.42, .3), (-3.3, .3), (-3.3, -.15), (-3.42, -.15)]); s.text(2, far(-3.1, .55), .03, 'LANCE', .13, track=.01); s.text(2, far(-3.7, .1), -.6, '09', .12); s.save(f'railgun_{"l" if sgn < 0 else "r"}.png')
    t = Top(); t.text(2, 0, .22, '24', .1); t.save('railgun_t.png')
def launcher():
    for sgn in (-1, 1):
        s = Side(sgn); far = lambda y, w: y if sgn > 0 else y + w
        s.text(0, far(-1.16, .8), .0, 'ANVIL', .17, track=.012) if sgn < 0 else s.text(0, -.88, .0, 'ANVIL', .15, track=.01); s.text(1, far(-1.1, .75), -.135, '40 MM  6 SHOT', .055, '600', track=.006) if sgn < 0 else None
        for i in range(-2, 24): y = -.62 + i * .1; s.poly(2, [(y, .24), (y + .05, .24), (y + .05 + .2, .44), (y + .2, .44)]) if False else None
        s.text(0, far(1.9, .8), .3, 'ANVIL 40', .12, track=.01); s.text(0, far(-3.72, .1), -.45, '40', .13); s.save(f'launcher_{"l" if sgn < 0 else "r"}.png')
    t = Top()
    # hazard stripes on the slope up to the strap, where the player looks
    for i in range(-4, 10): y = -.66 + i * .085; t.poly(2, [(-.2, y), (.2, y + .24), (.2, y + .2825), (-.2, y + .0425)])
    m = Image.new('L', (t.w, t.h)); ImageDraw.Draw(m).rectangle([*t.at(-.165, -.27), *t.at(.165, -.6)], 255); z = Image.new('L', (t.w, t.h)); t.ch[2] = Image.composite(t.ch[2], z, m); t.d[2] = ImageDraw.Draw(t.ch[2])
    t.text(0, 0, .98, '40', .16); t.text(0, 0, .84, 'MM', .09); t.text(0, 0, -1.02, '40 MM', .1); t.text(0, 0, -1.15, 'CHECK CHAMBERS', .042, '600'); t.save('launcher_t.png')
    # round the drum: a number on each chamber, a band, and marks to line it up
    w, h = 2400, 760; ch = [Image.new('L', (w, h)) for _ in range(3)]; d = [ImageDraw.Draw(c) for c in ch]; P = h / 1.4
    for i in range(6):
        x = (i + .5) * w / 6; q = Image.new('L', (200, 200)); ImageDraw.Draw(q).text((100, 100), str(i + 1), 255, font(int(.2 * P)), 'mm'); ch[0].paste(255, (int(x - 100), int(h - .8 * P - 100)), q)
        d[2].rectangle([x - w / 12 * .62, h - 1.22 * P, x + w / 12 * .62, h - 1.15 * P], 255); d[0].rectangle([x - 5, h - .4 * P, x + 5, h - .2 * P], 255)
    Image.merge('RGB', ch).save(O + 'launcher_d.png')
if __name__ == '__main__': shotgun(); railgun(); launcher(); print('drawn')

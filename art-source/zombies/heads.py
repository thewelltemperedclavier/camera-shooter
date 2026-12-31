import sys; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/zom']
from see_outfits import *; from shape import *
reset()
for i, n in enumerate(WHO):
    h, w = build(n); T = TEX; names = w['wear'] + ([w['hair']] if w['hair'] else []) + ['teeth_teeth_base', 'eyes_low-poly']
    top = h.V[h.body][:, 2].max(); print(n, 'high', round(top, 3)); wearing(h, names, w['skin'], at=(i * .42 if len(sys.argv) < 2 else i * 1.1, 0, 1.75 - top))
world(strength=1.)
if len(sys.argv) < 2: shoot('/home/user/work/shots/zheads.jpg', (.63, -3.4, 1.62), (.63, 0, 1.58), 27, (1800, 620), 16)
else: shoot('/home/user/work/shots/zbodies.jpg', (1.65, -9, 1.1), (1.65, 0, .93), 28, (1800, 860), 12)

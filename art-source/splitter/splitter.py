# The splitter: a rolling armoured ball of three shells round a hot core. It opens like a jaw, and shot apart it becomes three small ones.
# Faces -y, x right, z up, in metres, its middle at 0. It rolls round the x axis. One shell is made; the game turns it to the other two places.
import sys; sys.path.insert(0, '/home/user/work/art')
from kit import *
R = .28; rad = math.radians
def on(o, step=14.):      # flat (along the roll, across, from the middle) in degrees and metres, laid on to the ball
    bm = bmesh.new(); bm.from_mesh(o.data); k = R * rad(step)
    for ax in (0, 1):
        lo, hi = min(v.co[ax] for v in bm.verts), max(v.co[ax] for v in bm.verts); n = max(1, round((hi - lo) / k))
        for i in range(1, n): no = Vector((ax == 0, ax == 1, 0)); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6, plane_co=no * (lo + (hi - lo) * i / n), plane_no=no)
    for v in bm.verts: a, b, r = v.co[0] / R, v.co[1] / R, v.co[2]; v.co = Vector((r * math.sin(b), -r * math.cos(b) * math.cos(a), r * math.cos(b) * math.sin(a)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.update(); return o
def under(o, r, keep_below=False):      # without the faces nobody sees: those that look inwards and lie closer to the middle than r
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().length < r and f.normal.dot(f.calc_center_median().normalized()) < -.7], context='FACES'); bm.to_mesh(o.data); bm.free(); o.data.update(); return o
def shell(pts, lo, hi, mat, bevel=0, step=14., closed=False):
    o = on(prism([(R * rad(a), R * rad(b)) for a, b in pts], 'z', lo, hi, mat, 0), step); o = o if closed else under(o, lo + .003); return weighted(round_(o, bevel, 1, 32)) if bevel else smooth(o, 32)
def quad(w, h, cx=0, cy=0): return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]
def turned(o, a, axis='X'): o.data.transform(Matrix.Rotation(rad(a), 4, axis)); o.data.update(); return o      # up from the front
EDGE = 57.; SIDE = 60.
def lobe():      # its middle at the front
    b = [shell(quad(EDGE * 2, SIDE * 2), .222, .252, 'hull', 0, closed=True)]
    for a0, a1 in ((-55.5, -20.), (-17.5, 17.5), (20., 55.5)):      # the tread
        m = (a0 + a1) / 2; b.append(shell(chamfer_rect(a1 - a0, 50, 5, m, 0), .247, .277, 'plate', .004, 18)); b += [shell(quad(7.2, 40, m + d, 0), .274, .2905, 'black', .003, 20) for d in (-9, 9)] + [shell(quad(4, 3.4, m, s * 21), .2755, .2812, 'steel', 0, 20) for s in (-1, 1)]
    for s in (-1, 1):      # the shoulders
        for a0, a1 in ((-55.5, -29.), (-26.5, 26.5), (29., 55.5)):
            c = (a0 + a1) / 2; w = (a1 - a0) / 2; b.append(shell([(c - w, s * 28), (c + w, s * 28), (c + w, s * 47), (c + w - 9, s * 58), (c - w + 9, s * 58), (c - w, s * 47)][::s], .247, .271, 'shell', .0035, 18))
        b.append(shell(quad(EDGE * 2 - 8, 1.8, 0, s * 26.5), .2505, .2565, 'gunmetal', 0)); b.append(shell(quad(15, 5, 0, s * 39), .2695, .2752, 'black', 0, 20))
    b += [shell([(EDGE - 3, t - 7), (EDGE + 6.5, t - 4), (EDGE + 6.5, t + 4), (EDGE - 3, t + 7)], .228, .2585, 'steel', .002, 30, True) for t in (-37, -12.5, 12.5, 37)]      # teeth that lock into those of the next shell
    b += [shell([(-EDGE + 3, t + 7), (-EDGE - 6.5, t + 4), (-EDGE - 6.5, t - 4), (-EDGE + 3, t - 7)], .228, .2585, 'steel', .002, 30, True) for t in (-49, -24.5, 0, 24.5, 49)]
    b += [shell(quad(8, 92, a, 0), .207, .224, 'gunmetal', 0, 16, True) for a in (-36, 0, 36)] + [shell(quad(96, 7, 0, s * 30), .211, .2235, 'gunmetal', 0, 16, True) for s in (-1, 1)]      # ribs inside
    return join(b, 'lobe')
def six(r, k=0, squash=1.): return [(r * math.sin(i * math.pi / 3 + k), r * math.cos(i * math.pi / 3 + k) * squash) for i in range(6)]
def core():
    b, glow = [], []
    b.append(lathe([(-.10, .120), (-.076, .148), (-.04, .160), (.04, .160), (.076, .148), (.10, .120)], (0, 0, 0), 'x', 'gunmetal', 30, angle=30))
    for a in (120, 240):      # what glows through the gaps between the shells
        for s in (-1, 1): b.append(turned(shell(quad(17, 50, 0, s * 27), .150, .186, 'black', 0, 16), a)); glow.append(turned(shell([(-3.4, s * 3), (3.4, s * 3), (2.4, s * 49), (-2.4, s * 49)][::s], .1855, .1885, 'glow', 0, 16), a))
    for a in (62, 180, 298): b.append(turned(shell(chamfer_rect(38 if a != 180 else 60, 46, 6, 0, 0), .156, .177, 'hull', .003, 16), a)); b += [turned(shell(quad(24, 5, 0, t), .176, .182, 'steel', 0, 20), a) for t in (-11, 0, 11)]
    # its hot front: six sides, three wedges, and gills to the left and right
    b.append(prism(six(.098, math.pi / 6), 'y', -.196, -.13, 'gunmetal', .008, 1, holes=[six(.066, math.pi / 6)])); b.append(prism(six(.072, math.pi / 6), 'y', -.160, -.13, 'black', 0))
    for k in range(3):
        a = k * 120; w = prism([(-.013, .016), (.013, .016), (.034, .050), (-.034, .050)], 'y', -.178, -.155, 'eye', .003, 1); glow.append(turned(w, a, 'Y')); b.append(turned(prism([(-.0055, .0), (.0055, .0), (.0055, -.064), (-.0055, -.064)], 'y', -.190, -.155, 'steel', .0015, 1), a, 'Y'))
        b.append(turned(box(0, -.198, .0835, .030, .010, .013, 'steel', .002, 1), a, 'Y')); b.append(turned(box(0, -.197, -.0835, .044, .008, .008, 'black', 0), a, 'Y'))
    b.append(cyl(0, -.176, 0, .0135, .036, 'y', 'steel', 6, bevel=.002, bseg=1))
    for s in (-1, 1):
        b.append(shell(quad(56, 24, 0, s * 42), .146, .181, 'black', .003, 16)); glow += [shell([(d - 2, s * 33), (d + 2, s * 33), (d * 1.12 + 1.6, s * 51), (d * 1.12 - 1.6, s * 51)][::s], .1805, .1835, 'glow', 0, 20) for d in (-17, 0, 17)]
    # hubs: the round ends it rolls between
    for s in (-1, 1):
        P = lambda q: [(s * a, r) for a, r in q]
        b.append(lathe(P([(.196, .062), (.200, .112), (.207, .1225), (.227, .1235), (.237, .1155), (.238, .098)]), (0, 0, 0), 'x', 'plate', 32, angle=28)); glow.append(lathe(P([(.2355, .0985), (.2385, .096), (.2385, .088), (.2355, .0855)]), (0, 0, 0), 'x', 'glow', 32)); b.append(lathe(P([(.2355, .085), (.2415, .083), (.2435, .070), (.228, .061), (.228, .036), (.2445, .034), (.2475, .026), (.2475, .0)]), (0, 0, 0), 'x', 'gunmetal', 28, angle=28))
        b += [turned(box(s * .2415, 0, .049, .017, .017, .025, 'steel', 0), k * 72) for k in range(5)] + [turned(box(s * .2385, 0, .1085, .006, .010, .010, 'steel', 0), k * 60 + 30) for k in range(6)]
    return join(b, 'core'), join(glow, 'coreglow')
HINGE = Vector((0, -.232 * math.cos(rad(60 + 57)), .232 * math.sin(rad(60 + 57))))      # where the upper shell turns when it opens. The lower one: the same below
def opened(o, k, a):      # the shell k = 0 up, 1 back, 2 down; open by a degrees: up and down turn round their back edge, like jaws
    n = dup(o); m = Matrix.Rotation(rad(-60 - 120 * k), 4, 'X')
    if k != 1: h = HINGE if k == 0 else Vector((0, HINGE.y, -HINGE.z)); m = Matrix.Translation(h) @ Matrix.Rotation(rad(-a if k == 0 else a), 4, 'X') @ Matrix.Translation(-h) @ m
    n.data.transform(m); return n
if __name__ == '__main__':
    reset(); l = lobe(); c, g = core(); print('triangles: shell', tri_count(l), 'core', tri_count(c), 'glow', tri_count(g))

# The blade gun: throws spinning saw blades. Orange like a power tool, a blade that shows between two rails at the front, and a stack of blades in the magazine.
import sys; from parts import *
DY, DZ, BLADE = 4.72, .235, .93          # where the blade lies that is thrown next, and how big it is

def saw(r, h, mat='steel', teeth=20, hole=.1, seg=3, slots=5):
    # a saw blade lying flat: teeth that lean forward, a hole in the middle, and a few slots
    pts = []
    for i in range(teeth): a = 2 * math.pi * i / teeth; s = 2 * math.pi / teeth; pts += [(math.cos(a) * r * .87, math.sin(a) * r * .87), (math.cos(a + s * .55) * r * .9, math.sin(a + s * .55) * r * .9), (math.cos(a + s * .86) * r, math.sin(a + s * .86) * r)]
    o = prism(pts, 'z', -h / 2, h / 2, mat, 0); cut(o, cyl(0, 0, 0, hole, 1, 'z', mat, 24))
    for i in range(slots):
        a = 2 * math.pi * i / slots; q = prism(rounded(r * .34, r * .07, r * .034, 3), 'z', -1, 1, mat, 0); q.data.transform(Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r * .55, 0, 0)) @ Matrix.Rotation(.6, 4, 'Z')); cut(o, q)
    return o

def build():
    A = []; x2 = lambda s, a, b: sorted((a * s, b * s))
    # ---------------------------------------------------------------- the housing: a rounded orange shell, split along its middle, on a black core
    core = prism([(-.19, .26), (.19, .26), (.24, .14), (.24, -.36), (-.24, -.36), (-.24, .14)][::-1], 'y', -1.5, 1.5, 'black', 0); A.append(round_(core, .02, 2))
    for s in (-1, 1):
        sh = prism([(-1.48, -.33), (-1.5, -.06), (-1.36, .16), (-1.1, .25), (.86, .25), (1.2, .14), (1.42, -.06), (1.42, -.33)], 'x', *x2(s, .17, .335), 'orange', 0)
        cut(sh, prism([(-1.24, -.18), (-1.16, .06), (-.62, .06), (-.5, -.18)], 'x', *x2(s, .3, .6), 'orange', 0))
        for i in range(6): cut(sh, prism([(.0 + i * .12, -.2), (.055 + i * .12, -.2), (.12 + i * .12, .1), (.065 + i * .12, .1)], 'x', *x2(s, .25, .6), 'black', 0))
        A.append(round_(sh, .045, 4)); A += [screw(.336 * s, y, z, .034, .016, 'x', s) for y, z in ((-1.38, -.22), (-.34, .12), (.9, .1), (1.3, -.22), (-.3, -.24))]
        for y, z in ((-.33, -.55), (-.72, -.55), (1.0, -.54), (.42, -.56)): A.append(screw(.222 * s, y, z, .036, .02, 'x', s, 'steel', .42))
    A.append(round_(prism([(-1.46, -.3), (1.2, -.3), (1.24, -.84), (.2, -.9), (.08, -.7), (-1.0, -.7), (-1.3, -.62), (-1.46, -.48)], 'x', -.22, .22, 'black', 0), .03, 2)); A.append(prism([(1.04, -.6), (1.25, -.6), (1.27, -.95), (.15, -1.02), (.14, -.84), (1.04, -.8)], 'x', -.28, .28, 'orange', .035)); grip(A, 'rubber', 'orange', 'black')
    for s in (-1, 1): A.append(prism([(-1.0, -.72), (-.72, -.72), (-.86, -1.16), (-.96, -1.5), (-1.14, -1.44), (-1.08, -1.0)], 'x', *x2(s, .18, .212), 'orange', .02))
    # on top: the flywheel's cover with a small window, and a lever
    A.append(lathe([(.2, 0), (.2, .25), (.29, .25), (.33, .22), (.345, .17), (.345, 0)], (0, -.98, 0), 'z', 'gunmetal', 44, angle=30)); A += [screw(math.cos(a) * .2, -.98 + math.sin(a) * .2, .335, .02, .012, 'z', 1) for a in (math.radians(30 + 60 * i) for i in range(6))]; A.append(cyl(0, -.98, .35, .08, .03, 'z', 'accent', 24, bevel=.008))
    # ---------------------------------------------------------------- fore-end in black rubber with orange collars
    fe = prism(OCT[::-1], 'y', 1.5, 3.52, 'black', 0)
    for s in (-1, 1): cut(fe, prism([(1.72, -.16), (1.72, .05), (3.26, .05), (3.38, -.04), (3.38, -.16)], 'x', *x2(s, .285, .6), 'rubber', 0))
    A.append(round_(fe, .024, 3))
    for s in (-1, 1):
        for i in range(10): A.append(prism([(1.78 + i * .15, -.145), (1.85 + i * .15, -.145), (1.85 + i * .15, .035), (1.78 + i * .15, .035)], 'x', *x2(s, .283, .308), 'rubber', .012))
    for i in range(7): A.append(prism([(-.13, .235), (.13, .235), (.1, .29), (-.1, .29)][::-1], 'y', 1.72 + i * .25, 1.84 + i * .25, 'rubber', .016))
    A.append(prism(scaled(OCT, 1.07)[::-1], 'y', 1.38, 1.56, 'orange', .018, holes=[scaled(OCT, .7)]))
    # ---------------------------------------------------------------- the head: a wide flat block with a slot across it, and two rails that the blade runs between
    hd = prism([(-.3, 3.4), (.3, 3.4), (.56, 3.66), (.74, 4.0), (.74, 4.7), (.6, 4.86), (-.6, 4.86), (-.74, 4.7), (-.74, 4.0), (-.56, 3.66)], 'z', -.22, .13, 'orange', 0); cut(hd, prism([(-.3, 4.5), (.3, 4.5), (.42, 5.0), (-.42, 5.0)], 'z', -1, 1, 'orange', 0)); cut(hd, prism([(-.44, 3.72), (.44, 3.72), (.56, 3.96), (-.56, 3.96)], 'z', .09, 1, 'black', 0)); A.append(round_(hd, .035, 3))
    for i in range(5): A.append(box(-.32 + i * .16, 3.84, .1, .07, .16, .03, 'black', .01)); 
    A.append(lathe([(-.3, 0), (-.3, .27), (-.27, .3), (-.2, .3), (-.2, 0)], (0, 3.98, 0), 'z', 'gunmetal', 40, angle=30)); A.append(lathe([(.1, 0), (.1, .2), (.16, .2), (.19, .15), (.19, 0)], (0, DY, 0), 'z', 'gunmetal', 36, angle=30)); A.append(prism([(-.14, 4.1), (.14, 4.1), (.1, 4.9), (-.1, 4.9)], 'z', .0, .1, 'gunmetal', .02))
    for s in (-1, 1):
        rl = prism([(.64 * s, 3.9), (.82 * s, 4.06), (.82 * s, 5.56), (.74 * s, 5.86), (.64 * s, 5.86)][::s], 'z', -.13, .335, 'black', 0); cut(rl, prism([(.3 * s, 3.98), (1. * s, 3.98), (1. * s, 5.64), (.3 * s, 5.64)][::s], 'z', DZ - .045, DZ + .045, 'steel', 0)); A.append(round_(rl, .022, 2))
        A.append(prism([(4.2, -.09), (5.46, -.09), (5.6, .04), (5.52, .165), (4.3, .165), (4.12, .06)], 'x', *x2(s, .812, .85), 'orange', .014)); A += [screw(.852 * s, y, .04, .034, .014, 'x', s) for y in (4.44, 5.36)]
        for i in range(5): A.append(box(.73 * s, 4.36 + i * .24, .34, .08, .1, .02, 'accent' if i % 2 else 'steel', .005, 1))
        A.append(cyl(.73 * s, 5.74, .13, .05, .5, 'z', 'steel', 20, bevel=.008))
    # what holds the blade from above: an arm from behind, with a bearing at its end
    A.append(prism([(3.5, .2), (3.66, .2), (3.9, .42), (4.5, .46), (4.56, .5), (4.5, .55), (3.84, .53), (3.5, .32)], 'x', -.085, .085, 'black', .02)); A.append(lathe([(.3, 0), (.3, .13), (.33, .15), (.5, .15), (.54, .11), (.54, 0)], (0, DY - .0, 0), 'z', 'black', 32, angle=30)); A.append(prism([(4.4, .4), (4.72, .4), (4.72, .5), (4.4, .52)], 'x', -.085, .085, 'black', .016)); A.append(screw(0, DY, .54, .06, .02, 'z', 1)); A.append(lathe([(.42, .152), (.47, .152)], (0, DY, 0), 'z', 'accent', 32))
    A.append(tube([(-.66, 5.4, -.1), (-.46, 5.5, -.2), (.46, 5.5, -.2), (.66, 5.4, -.1)], .035, 'steel', res=6))
    torch(A, -.42, 2.7, -.3, .8); A.append(prism([(-.52, -.21), (-.39, -.2), (-.2, -.14), (-.16, -.28), (-.32, -.41), (-.51, -.4)][::-1], 'y', 2.9, 3.04, 'gunmetal', .018))
    # ---------------------------------------------------------------- the sight: a flat wide window under a roll bar
    oy, oz = .28, .25; cz = oz + .5; S = lambda pts: [(a + oy, b + oz) for a, b in pts]
    A.append(prism(S([(-.42, -.04), (.5, -.04), (.54, .05), (.46, .13), (-.36, .13), (-.42, .08)]), 'x', -.2, .2, 'optic', .018)); A += [screw(.2 * s, oy + y, oz + .045, .036, .016, 'x', s) for s in (-1, 1) for y in (-.26, .32)]
    h = prism(chamfer_rect(.9, .6, .13, 0, cz)[::-1], 'y', oy - .04, oy + .24, 'optic', 0); cut(h, prism(chamfer_rect(.76, .47, .1, 0, cz), 'y', -3, 3, 'optic', 0)); A.append(round_(h, .018, 3, 25)); A.append(prism([(-.16, oz + .1), (.16, oz + .1), (.22, oz + .22), (-.22, oz + .22)][::-1], 'y', oy - .02, oy + .2, 'optic', .02))
    A.append(tube([(-.52, oy + .46, oz - .02), (-.52, oy + .3, cz + .1), (-.42, oy + .16, cz + .36), (0, oy + .12, cz + .4), (.42, oy + .16, cz + .36), (.52, oy + .3, cz + .1), (.52, oy + .46, oz - .02)], .034, 'orange', seg=12, res=10)); scr = ammo_screen(A)
    # ---------------------------------------------------------------- stock: an orange frame with a battery slid on to it
    A.append(prism([(-1.56, .06), (-1.46, .14), (-1.46, -.5), (-1.56, -.46)], 'x', -.22, .22, 'gunmetal', .025)); fr = prism([(-1.5, .1), (-3.6, .12), (-3.7, .04), (-3.76, -1.02), (-3.5, -1.04), (-3.3, -.8), (-1.9, -.5), (-1.5, -.44)], 'x', -.14, .14, 'orange', 0); cut(fr, prism([(-1.74, -.06), (-3.36, -.06), (-3.42, -.66), (-2.0, -.38), (-1.74, -.34)], 'x', -1, 1, 'orange', 0)); A.append(round_(fr, .035, 3))
    A.append(round_(prism([(-2.0, .06), (-3.1, .06), (-3.16, -.02), (-3.14, -.5), (-2.06, -.3), (-1.96, -.2)], 'x', -.2, .2, 'black', 0), .035, 3)); [A.append(prism(rounded(.5, .16, .04, 4, cx=-2.56, cy=-.14), 'x', *x2(s, .19, .212), 'accent', .008)) for s in (-1, 1)]; A.append(prism([(-3.68, .1), (-3.86, .06), (-3.89, -.5), (-3.86, -1.0), (-3.7, -1.04)], 'x', -.19, .19, 'rubber', .045, 3)); A.append(prism([(-1.9, .1), (-3.3, .1), (-3.3, .17), (-2.0, .17)], 'x', -.13, .13, 'rubber', .03))
    # ---------------------------------------------------------------- the magazine: blades stacked in a cage, and a handle below
    L, R = mag_sides(.31); mg = []; e, f_ = L[4], R[4]
    def along(k): j = min(3, int(k)); f = k - j; l, r = (tuple(P[j][q] + (P[j + 1][q] - P[j][q]) * f for q in (0, 1)) for P in (L, R)); return (l[0] + r[0]) / 2, (l[1] + r[1]) / 2, math.atan2(r[1] - l[1], r[0] - l[0])
    hb = prism(between(L, R, .0)[2:] + between(L, R, 1.)[2:][::-1], 'x', -.17, .17, 'mag', 0); mg.append(round_(hb, .04, 3))
    for i in range(7): cy, cz_, an = along(.16 + i * .27); b = saw(.37, .03, 'steel', 18, .07); b.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X') @ Matrix.Rotation(i * .7, 4, 'Z')); mg.append(b)
    for k, h_ in ((.02, .07), (2.06, .1)): cy, cz_, an = along(k); q = lathe([(-h_ / 2, 0), (-h_ / 2, .36), (-h_ / 2 + .015, .385), (h_ / 2 - .015, .385), (h_ / 2, .36), (h_ / 2, 0)], (0, 0, 0), 'z', 'orange' if k > 1 else 'gunmetal', 48, angle=30); q.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); mg.append(q)
    for a in (25, 155, 205, 335):
        t = math.radians(a); mg.append(tube([(math.cos(t) * .37, along(k)[0] + math.sin(t) * .37 * math.cos(along(k)[2]), along(k)[1] + math.sin(t) * .37 * math.sin(along(k)[2])) for k in (.02, .7, 1.4, 2.06)], .026, 'gunmetal', res=6))
    mg.append(prism([(e[0] - .05, e[1] + .08), (e[0] - .06, e[1] - .08), (f_[0] + .04, f_[1] - .12), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .08)], 'x', -.2, .2, 'orange', .035, 3))
    d = [saw(BLADE, .035, 'blade', 30, .07, slots=6), lathe([(.016, .3), (.02, .3), (.02, .4), (.016, .4)], (0, 0, 0), 'z', 'accent', 56, angle=30), lathe([(-.03, 0), (-.03, .2), (.03, .2), (.045, .17), (.045, 0)], (0, 0, 0), 'z', 'gunmetal', 36, angle=30)]
    return dict(body=join(A, 'body'), trigger=trigger(), mag=join(mg, 'mag'), drum=join(d, 'drum'), glass=pane(.74, .45, .06, oy + .1, cz, tilt=0), screen=scr)
SIGHT, MUZZLE = .75, (0, 5.5, DZ)

if __name__ == '__main__':
    from preview import *
    COL.update(orange=(.72, .2, .02, 0, .45), blade=(.6, .6, .62, 1, .22), accent=(.85, .8, .7, 0, .45)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    P['drum'].data.transform(Matrix.Translation((0, DY, DZ)))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/bladegun_geo.blend'); simple(); studio(); shots('bl', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

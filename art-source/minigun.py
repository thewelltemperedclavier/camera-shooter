# The minigun: six barrels that an electric motor turns, a box of linked cartridges under it, sand paint, and a ring sight like on an old anti-aircraft gun.
import sys; from parts import *
from arcgun import hoop
DZ, RING, BR = .08, .31, .1          # the axis the barrels turn about, how far they sit from it, and how thick they are

def build():
    A = []; x2 = lambda s, a, b: sorted((a * s, b * s))
    # ---------------------------------------------------------------- the housing: thick, with its corners cut off, and a lid over the feed
    sec = [(-.2, -.36), (.2, -.36), (.33, -.22), (.33, .17), (.22, .3), (-.22, .3), (-.33, .17), (-.33, -.22)]
    up = prism(sec[::-1], 'y', -1.5, 1.34, 'sand', 0)
    for s in (-1, 1):
        cut(up, prism([(-1.3, -.2), (-1.22, .1), (-.5, .1), (-.4, .0), (-.4, -.2)], 'x', *x2(s, .3, .6), 'sand', 0))
        for i in range(4): cut(up, prism(rounded(.3, .04, .018, 3, cx=.98, cy=-.14 + i * .085), 'x', *x2(s, .28, .6), 'black', 0))
    cut(up, prism([(.0, -.19), (.0, .16), (.62, .16), (.62, -.19)], 'x', -.6, -.16, 'dark', 0))            # where the belt goes in, on the left
    A.append(round_(up, .03, 3)); A.append(round_(prism([(-1.46, -.3), (1.3, -.3), (1.34, -.6), (1.1, -.78), (.2, -.84), (.06, -.7), (-1.0, -.7), (-1.3, -.62), (-1.46, -.48)], 'x', -.228, .228, 'black', 0), .03, 2))
    grip(A, 'grip', 'black', 'black')
    for s in (-1, 1):
        for y, z, r in ((-.3, -.54, .036), (-.72, -.55, .036), (1.1, -.5, .036), (-1.14, -.46, .045)): A.append(screw(.229 * s, y, z, r, .02, 'x', s, 'steel', .42))
        for y, z in ((-1.4, .05), (1.24, .17), (1.24, -.26), (-.28, .12)): A.append(screw(.331 * s, y, z, .03, .014, 'x', s))
    lid = prism([(-.34, .26), (1.16, .26), (1.16, .34), (1.06, .385), (-.24, .385), (-.34, .34)], 'x', -.25, .25, 'black', 0)
    for i in range(3): cut(lid, prism(rounded(.4, .05, .02, 3, cx=0, cy=.98 - i * .11), 'z', .36, .6, 'black', 0))
    A.append(round_(lid, .018, 2)); A += [cyl(.0, y, .3, .05, .56, 'x', 'steel', 20, bevel=.01) for y in (-.3,)]; A.append(prism([(1.12, .3), (1.24, .3), (1.26, .36), (1.14, .42)], 'x', -.1, .1, 'accent', .014))
    # the motor on the right, lying along the gun, with cooling fins and a cable
    A.append(lathe([(-.98, 0), (-.98, .09), (-.94, .14), (-.86, .155), (-.84, .17), (.86, .17), (.9, .155), (1.0, .15), (1.04, .1), (1.04, 0)], (.43, 0, .2), 'y', 'gunmetal', 36, angle=32))
    for i in range(11): A.append(lathe([(-.66 + i * .13, .16), (-.66 + i * .13, .205), (-.62 + i * .13, .205), (-.62 + i * .13, .16)], (.43, 0, .2), 'y', 'gunmetal', 32, angle=30))
    A.append(lathe([(-.8, .165), (-.8, .18), (-.72, .18), (-.72, .165)], (.43, 0, .2), 'y', 'copper', 32, angle=30)); A.append(prism([(.28, .06), (.5, .06), (.5, .12), (.28, .2)], 'y', -.7, .7, 'black', .016)); A.append(tube([(.43, -.96, .2), (.43, -1.16, .2), (.4, -1.34, .1), (.34, -1.52, -.02)], .038, 'rubber', res=8)); A.append(screw(.43, -.985, .2, .05, .02, 'y', -1))
    # ---------------------------------------------------------------- the belt: cartridges that come up out of the box and go in on the left
    P = [(-.235, .31, -.78), (-.36, .31, -.56), (-.43, .31, -.3), (-.41, .31, -.08), (-.3, .31, .06)]; n = 9
    def on(k): j = min(len(P) - 2, int(k)); f = k - j; return tuple(P[j][q] + (P[j + 1][q] - P[j][q]) * f for q in range(3))
    for i in range(n):
        x, y, z = on(i / (n - 1) * (len(P) - 1)); A.append(lathe([(-.24, 0), (-.24, .034), (-.225, .04), (-.21, .036), (.1, .036), (.14, .022), (.19, .021), (.26, .01), (.28, 0)], (x, y, z), 'y', 'brass', 12, angle=32)); A.append(prism([(x - .05, z - .05), (x + .05, z - .05), (x + .05, z + .05), (x - .05, z + .05)], 'y', y - .11, y - .05, 'steel', .008)) if i % 2 else None
    ch = [(-.3, -.72), (-.45, -.5), (-.52, -.28), (-.49, -.02), (-.36, .12)]; c2 = [(a - .035, b + .02) for a, b in ch]
    for y0, y1 in ((.0, .05), (.57, .62)): A.append(prism(ch + c2[::-1], 'y', y0, y1, 'gunmetal', .008)); 
    for k in (1, 2, 3): a, b = ch[k]; A.append(box(a - .02, .31, b, .03, .6, .05, 'gunmetal', .006))
    # ---------------------------------------------------------------- fore-end with rubber pads, and a collar at each end of it
    fe = prism(OCT[::-1], 'y', 1.5, 3.62, 'sand', 0)
    for s in (-1, 1): cut(fe, prism([(1.74, -.16), (1.74, .05), (3.3, .05), (3.42, -.04), (3.42, -.16)], 'x', *x2(s, .285, .6), 'rubber', 0))
    cut(fe, prism([(-.085, .1), (.085, .1), (.085, .4), (-.085, .4)][::-1], 'y', 1.66, 3.5, 'black', 0)); A.append(round_(fe, .024, 3))
    for s in (-1, 1):
        for i in range(8): A.append(prism([(1.81 + i * .19, -.14), (1.91 + i * .19, -.14), (1.91 + i * .19, .035), (1.81 + i * .19, .035)], 'x', *x2(s, .283, .306), 'rubber', .016))
    for i in range(6): A.append(cyl(0, 1.84 + i * .3, .15, .05, .03, 'z', 'black', 16))
    A.append(prism(scaled(OCT, 1.08)[::-1], 'y', 1.32, 1.56, 'gunmetal', .018, holes=[scaled(OCT, .6)]))
    # ---------------------------------------------------------------- the bearing the barrels turn in: a wide ring with holes, hazard paint, and a guard over the top
    hs = lathe([(3.4, .2), (3.4, .36), (3.44, .4), (3.66, .56), (3.72, .575), (4.24, .575), (4.3, .55), (4.3, .48), (4.06, .46), (3.96, .2)], (0, 0, DZ), 'y', 'sand', 64, angle=24)
    for i in range(10): a = math.radians(18 + 36 * i); c = cyl(0, 3.96, 0, .105, .5, 'z', 'black', 20); c.data.transform(Matrix.Translation((math.cos(a) * .64, 0, DZ + math.sin(a) * .64)) @ Matrix.Rotation(math.pi / 2 - a, 4, 'Y')); cut(hs, c)
    A.append(hs); A.append(lathe([(4.14, .579), (4.22, .579)], (0, 0, DZ), 'y', 'accent', 64)); A += [screw(math.cos(a) * .48, 3.545, DZ + math.sin(a) * .48, .03, .03, 'y', -1) for a in (math.radians(20 + 40 * i) for i in range(9))]
    A.append(prism([(3.1, .2), (3.5, .2), (3.66, .5), (3.8, .62), (4.3, .64), (4.34, .68), (4.3, .735), (3.72, .73), (3.5, .6), (3.16, .3)], 'x', -.1, .1, 'black', .02)); A.append(tube([(.0, 3.3, .33), (.0, 3.44, .62), (.0, 3.7, .78), (0, 4.2, .79), (0, 4.28, .7)], .035, 'steel', res=7))
    torch(A, -.44, 2.9, -.28, .82); A.append(prism([(-.54, -.2), (-.4, -.18), (-.2, -.12), (-.16, -.28), (-.33, -.41), (-.53, -.38)][::-1], 'y', 3.1, 3.24, 'gunmetal', .018))
    # ---------------------------------------------------------------- the sight: two rings and spokes round a pane of glass
    oy, oz = .3, .385; cz = oz + .5; S = lambda pts: [(a + oy, b + oz) for a, b in pts]
    A.append(prism(S([(-.38, -.02), (.42, -.02), (.46, .05), (.38, .11), (-.3, .11), (-.38, .07)]), 'x', -.17, .17, 'optic', .018)); A += [screw(.17 * s, oy + y, oz + .045, .036, .016, 'x', s) for s in (-1, 1) for y in (-.24, .28)]
    A.append(prism([(-.1, oz + .08), (.1, oz + .08), (.07, oz + .2), (-.07, oz + .2)][::-1], 'y', oy - .1, oy + .18, 'optic', .016))
    A.append(lathe([(oy - .07, .345), (oy - .07, .385), (oy - .05, .4), (oy + .15, .4), (oy + .17, .385), (oy + .17, .345), (oy + .15, .335), (oy - .05, .335), (oy - .07, .345)], (0, 0, cz), 'y', 'optic', 56, angle=32))
    for a in (45, 135, 225, 315): t = math.radians(a); A.append(box(math.cos(t) * .4, oy + .05, cz + math.sin(t) * .4, .05, .15, .07, 'sand', .01, 2, (0, -t, 0)))
    A.append(cyl(.42, oy + .05, cz, .055, .07, 'x', 'gunmetal', 20, bevel=.01)); scr = ammo_screen(A, z=.05)
    # ---------------------------------------------------------------- at the back: the battery that drives it, two tubes and a pad
    bt = round_(prism([(-2.5, .1), (-1.56, .1), (-1.5, .04), (-1.5, -.5), (-1.56, -.56), (-2.44, -.66), (-2.5, -.6)], 'x', -.25, .25, 'black', 0), .035, 3); A.append(bt)
    for s in (-1, 1):
        for i in range(5): A.append(box(.252 * s, -2.34 + i * .1, -.22, .03, .045, .4, 'gunmetal', .008))
        A.append(prism(rounded(.3, .24, .05, 4, cx=-1.72, cy=-.16), 'x', *x2(s, .24, .262), 'sand', .01)); A.append(box(.262 * s, -1.72, -.16, .012, .16, .05, 'accent', .003, 1)); A.append(box(.262 * s, -1.72, -.16, .012, .05, .16, 'accent', .003, 1))
    for i in range(3): A.append(box(-.1 + i * .1, -1.78, .105, .055, .1, .02, 'accent' if i == 0 else 'dark', .005, 1))
    for z in (-.05, -.42): A.append(cyl(0, -3.0, z, .06, 1.1, 'y', 'steel', 20, bevel=.008))
    A.append(round_(prism([(-3.36, .1), (-3.62, .12), (-3.7, .04), (-3.74, -1.0), (-3.54, -1.02), (-3.42, -.7), (-3.36, -.56)], 'x', -.16, .16, 'sand', 0), .035, 3)); A.append(prism([(-3.68, .1), (-3.84, .06), (-3.87, -.45), (-3.84, -.98), (-3.68, -1.02)], 'x', -.19, .19, 'rubber', .045, 3)); A.append(prism([(-2.54, .07), (-3.34, .05), (-3.34, .14), (-2.6, .15)], 'x', -.13, .13, 'rubber', .035))
    # ---------------------------------------------------------------- what turns: six barrels, the plates that hold them, and a shaft. About its own axis, from y = 0.
    D = []
    for i in range(6):
        t = math.radians(90 + 60 * i); x, z = math.cos(t) * RING, math.sin(t) * RING
        D.append(lathe([(3.84, 0), (3.84, BR), (4.5, BR), (4.54, BR * .86), (6.06, BR * .86), (6.08, BR * 1.06), (6.2, BR * 1.06), (6.22, BR * .96), (6.22, BR * .6), (6.1, BR * .55), (6.1, 0)], (x, 0, z), 'y', 'barrel', 18, angle=30))
    def plate(y, h, r, mat='gunmetal'):
        c = lathe([(y, 0), (y, r - .012), (y + .012, r), (y + h - .012, r), (y + h, r - .012), (y + h, 0)], (0, 0, 0), 'y', mat, 48, angle=30)
        for i in range(6): t = math.radians(60 + 60 * i); cut(c, cyl(math.cos(t) * r * 1.06, y + h / 2, math.sin(t) * r * 1.06, .1, h + .2, 'y', mat, 16))
        D.append(c); [D.append(screw(math.cos(t) * r * .42, y + h, math.sin(t) * r * .42, .022, .014, 'y', 1)) for t in (math.radians(30 + 120 * i) for i in range(3))]
    plate(4.38, .1, .455); plate(5.1, .13, .465, 'barrel'); plate(5.88, .15, .47); D.append(cyl(0, 4.95, 0, .1, 2.1, 'y', 'steel', 18)); D.append(lathe([(6.0, 0), (6.0, .12), (6.07, .1), (6.12, 0)], (0, 0, 0), 'y', 'steel', 18, angle=30))
    D.append(lathe([(5.1 + .035, .467), (5.1 + .095, .467)], (0, 0, 0), 'y', 'accent', 48))
    drum = join(D, 'drum')
    # ---------------------------------------------------------------- the box: wider than any other magazine, with a window that shows the belt
    L, R = mag_sides(.37); mb = prism(L + R[::-1], 'x', -.235, .235, 'mag', 0); cut(mb, prism(between(L, R, .24)[1:4] + between(L, R, .42)[1:4][::-1], 'x', -.6, -.17, 'dark', 0)); mg = [round_(mb, .04, 3)]; e, f_ = L[4], R[4]
    def along(k): j = min(3, int(k)); f = k - j; l, r = (tuple(p[j][q] + (p[j + 1][q] - p[j][q]) * f for q in (0, 1)) for p in (L, R)); return (l[0] + r[0]) / 2, (l[1] + r[1]) / 2, math.atan2(r[1] - l[1], r[0] - l[0]), l, r
    for i in range(10): cy, cz_, an, l, r = along(1.05 + i * .205); y, z = l[0] + (r[0] - l[0]) * .33, l[1] + (r[1] - l[1]) * .33; mg.append(lathe([(-.075, 0), (-.075, .032), (.05, .032), (.075, .016), (.1, 0)], (-.175, y, z), 'y', 'brass', 10, angle=32))
    for k in (.72, 3.5):
        cy, cz_, an, *_ = along(k); q = prism([(-.395, -.055), (.395, -.055), (.395, .055), (-.395, .055)], 'x', -.254, .254, 'gunmetal', .016); q.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); mg.append(q)
    for s in (-1, 1): cy, cz_, an, *_ = along(2.1); q = prism(rounded(.26, .5, .04, 4, .12, 0), 'x', *x2(s, .225, .248), 'sand', .01); q.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); mg.append(q)
    mg.append(prism([(e[0] - .05, e[1] + .08), (e[0] - .06, e[1] - .08), (f_[0] + .04, f_[1] - .12), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .08)], 'x', -.262, .262, 'black', .035, 3))
    me = bpy.data.meshes.new('glass'); c = [(math.cos(t) * .34, oy + .05, cz + math.sin(t) * .34) for t in (2 * math.pi * i / 40 for i in range(40))]; me.from_pydata(c, [], [tuple(range(40))]); uv = me.uv_layers.new(name='UVMap')
    for li, lp in enumerate(me.loops): uv.data[li].uv = (c[lp.vertex_index][0] / .68 + .5, (c[lp.vertex_index][2] - cz) / .68 + .5)
    return dict(body=join(A, 'body'), trigger=trigger(), mag=join(mg, 'mag'), drum=drum, glass=setmat(obj(me, 'glass'), 'glass'), screen=scr)
SIGHT, MUZZLE, PORT = .885, (0, 6.35, DZ + RING), (.34, .5, -.1)

if __name__ == '__main__':
    from preview import *
    COL.update(sand=(.42, .32, .19, 0, .5), barrel=(.045, .045, .05, .85, .35), copper=(.6, .27, .12, 1, .3), brass=(.6, .4, .15, 1, .3), accent=(.75, .1, .04, 0, .45)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    P['drum'].data.transform(Matrix.Translation((0, 0, DZ)))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/minigun_geo.blend'); simple(); studio(); shots('mn', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

# The shotgun: a short pump gun with wooden furniture, a slotted heat shield and red shells carried on its left side.
import sys; from parts import *

def build():
    A = []
    # ---------------------------------------------------------------- receiver
    sec = [(-.15, .31), (.15, .31), (.262, .225), (.295, .06), (.295, -.36), (-.295, -.36), (-.295, .06), (-.262, .225)]
    up = prism(sec[::-1], 'y', -1.5, 1.36, 'receiver', 0)
    cut(up, prism(rounded(1.16, .29, .07, cx=.4, cy=-.02), 'x', .15, .5, 'black', 0))                              # ejection port
    cut(up, prism([(-1.7, .08), (-1.7, .5), (-1.34, .5)], 'x', -1, 1, 'receiver', 0))                              # rear top corner taken off
    for s in (-1, 1): cut(up, prism(rounded(.62, .035, .016, 3, cx=.98 if s < 0 else -.86, cy=.13), 'x', *sorted((.25 * s, .5 * s)), 'black', 0))
    A.append(round_(up, .03, 3))
    lo = prism([(-1.46, -.34), (1.24, -.34), (1.3, -.86), (.2, -.93), (.08, -.71), (-1.0, -.71), (-1.3, -.63), (-1.46, -.5)], 'x', -.232, .232, 'receiver', 0)
    for s in (-1, 1): cut(lo, prism([(.4, -.44), (1.06, -.44), (1.1, -.76), (.42, -.81)], 'x', *sorted((.2 * s, .6 * s)), 'receiver', 0))
    A.append(round_(lo, .03, 2))
    for s in (-1, 1):
        for i in range(3): A.append(prism([(.5 + i * .19, -.49), (.585 + i * .19, -.49), (.605 + i * .19, -.73), (.52 + i * .19, -.735)], 'x', *sorted((.196 * s, .226 * s)), 'receiver', .01))
    A.append(prism([(1.18, -.66), (1.35, -.66), (1.37, -.98), (.14, -1.05), (.12, -.88), (1.18, -.84)], 'x', -.29, .29, 'receiver', .035))                # flared well
    for y, z, r in ((1.0, -.24, .055), (-1.18, -.47, .05), (-.33, -.55, .036), (-.72, -.55, .036), (1.12, -.36, .036)):
        for s in (-1, 1): A.append(screw((.233 if z < -.4 else .296) * s, y, z, r, .02, 'x', s, 'steel', .42))
    A.append(cyl(0, -.98, -.52, .062, .56, 'x', 'steel', 24, bevel=.012)); A.append(cyl(-.26, -.98, -.52, .064, .03, 'x', 'accent', 24))                  # push-through safety
    A.append(prism([(.08, -.78), (.2, -.78), (.23, -.98), (.14, -1.06), (.06, -1.0)], 'x', -.1, .1, 'black', .018))                                        # catch in front of the guard
    grip(A, 'wood', 'steel', 'gunmetal')
    A.append(prism([(-1.55, .02), (-1.46, .1), (-1.46, -.52), (-1.55, -.46)], 'x', -.26, .26, 'gunmetal', .025))                                          # plate at the back
    for s in (-1, 1): A.append(screw(.15 * s, -1.55, -.12, .045, .02, 'y', -1))
    # ---------------------------------------------------------------- shells on the left, brass up
    A.append(prism(rounded(1.72, .5, .06, 4, cx=-.13, cy=-.12), 'x', -.352, -.29, 'black', .014))
    for y in (-.93, .67): A.append(screw(-.352, y, -.12, .036, .014, 'x', -1))
    for i in range(5):
        y, dz = -.71 + i * .29, (0, .012, -.01, .006, -.004)[i]; x = -.485
        A.append(lathe([(-.6, 0), (-.6, .085), (-.585, .108), (-.55, .116), (.045, .116), (.05, .112)], (x, y, dz), 'z', 'shell', 26, angle=30))
        A.append(lathe([(.045, .119), (.2, .121), (.206, .128), (.212, .134), (.232, .134), (.238, .128), (.238, .056), (.226, .052), (.226, 0)], (x, y, dz), 'z', 'brass', 28, angle=28)); A.append(lathe([(.226, .044), (.232, .044), (.232, .012), (.224, 0)], (x, y, dz), 'z', 'copper', 16))
        A.append(lathe([(-.31, .121), (-.31, .139), (-.3, .144), (-.13, .144), (-.12, .139), (-.12, .121)], (x, y, 0), 'z', 'rubber', 26)); A.append(box(-.35, y, -.215, .06, .16, .19, 'rubber', .012))
    # ---------------------------------------------------------------- barrel, heat shield, magazine tube
    bz, tz = .12, -.2
    A.append(lathe([(1.3, .2), (1.56, .2), (1.6, .165), (4.9, .155), (5.0, .155)], (0, 0, bz), 'y', 'gunmetal', 36)); a0, a1 = math.radians(-14), math.radians(194); arc = lambda r, n=18: [(math.cos(a0 + (a1 - a0) * i / n) * r, bz + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + 1)]
    sh = prism(arc(.24) + arc(.212)[::-1], 'y', 1.66, 4.74, 'black', 0, angle=60)
    for i in range(9):
        for an in (38, 90, 142):
            c = prism(rounded(.085 if an == 90 else .1, .22, .042, 4), 'z', -.1, .1, 'dark', 0); t = math.radians(an); place(c, (math.cos(t) * .23, 1.9 + i * .32 + (.0 if an == 90 else .16), bz + math.sin(t) * .23), (0, math.pi / 2 - t, 0)); 
            if not (an != 90 and i == 8): cut(sh, c)
            else: drop(c)
    A.append(round_(sh, .007, 1, 40))
    for y in (1.72, 4.68): A.append(prism(arc(.252) + arc(.236)[::-1], 'y', y - .035, y + .035, 'gunmetal', .006, 1))
    A.append(cyl(0, 2.95, tz, .13, 3.3, 'y', 'gunmetal', 32)); A.append(lathe([(4.52, 0), (4.52, .15), (4.55, .165), (4.8, .165), (4.86, .13), (4.88, .07), (4.88, 0)], (0, 0, tz), 'y', 'black', 32, angle=25))
    for i in range(18): t = i / 18 * 2 * math.pi; A.append(box(math.cos(t) * .163, 4.67, tz + math.sin(t) * .163, .018, .18, .022, 'black', .004, 1, (0, -t, 0)))
    cl = prism(rounded(.46, .74, .2, 6, 0, -.03), 'y', 4.2, 4.38, 'gunmetal', .02); A.append(cl); A += [screw(.23 * s, 4.29, -.04, .042, .02, 'x', s) for s in (-1, 1)]
    A.append(prism([(4.36, .35), (4.64, .35), (4.6, .47), (4.5, .5), (4.44, .47)], 'x', -.045, .045, 'black', .012)); A.append(cyl(0, 4.5, .49, .034, .2, 'y', 'accent', 16, bevel=.006))      # bead
    # muzzle: a toothed collar
    mz = lathe([(4.98, .16), (4.98, .2), (5.01, .215), (5.62, .215), (5.62, .122), (5.35, .118), (5.3, .105), (5.3, 0)], (0, 0, bz), 'y', 'gunmetal', 40, angle=28)
    for i in range(8):
        t = (i + .5) / 8 * 2 * math.pi; c = prism([(-.05, -.12), (.05, -.12), (.028, .12), (-.028, .12)], 'z', -.2, .2, 'dark', 0); place(c, (0, 0, 0), (math.pi, 0, 0)); c.data.transform(Matrix.Translation((0, 5.6, bz)) @ Matrix.Rotation(-t, 4, 'Y') @ Matrix.Translation((0, 0, .2))); cut(mz, c)
        c = cyl(0, 0, 0, .042, .3, 'z', 'dark', 14); c.data.transform(Matrix.Translation((0, 5.22, bz)) @ Matrix.Rotation(-t, 4, 'Y') @ Matrix.Translation((0, 0, .2))); cut(mz, c)
    A.append(round_(mz, .008, 1, 40)); A.append(lathe([(4.9, .17), (4.9, .205), (4.98, .205), (4.98, .17)], (0, 0, bz), 'y', 'steel', 12, angle=20))
    # light under the clamp, on the left
    torch(A, -.36, 3.82, -.2, .8); A.append(prism([(-.47, -.1), (-.3, -.1), (-.12, -.06), (-.12, -.34), (-.3, -.31), (-.47, -.31)][::-1], 'y', 4.0, 4.14, 'gunmetal', .02)); A.append(screw(-.37, 4.07, -.1, .034, .016, 'z', 1))
    # ---------------------------------------------------------------- rail and reflex sight
    rail(A, -1.3, 1.3, .452); oy, oz = .1, .45; S = lambda pts: [(a + oy, b + oz) for a, b in pts]
    A.append(prism(S([(-.46, .0), (.46, .0), (.5, .07), (.44, .14), (-.4, .14), (-.46, .1)]), 'x', -.2, .2, 'optic', .02))
    for s in (-1, 1): A.append(prism(S([(-.32, -.1), (.36, -.1), (.36, .05), (-.32, .05)]), 'x', *sorted((.165 * s, .215 * s)), 'black', .012)); A += [screw(.215 * s, oy + y, oz - .02, .042, .018, 'x', s) for y in (-.18, .22)]
    hd = prism(rounded(.74, .62, .17, 7, 0, oz + .4), 'y', oy + .02, oy + .46, 'optic', 0); cut(hd, prism(rounded(.6, .47, .1, 6, 0, oz + .415), 'y', -2, 2, 'optic', 0)); cut(hd, prism(S([(-.1, .5), (-.1, .9), (.2, .9)]), 'x', -1, 1, 'optic', 0))
    for s in (-1, 1): cut(hd, prism(S([(.14, .24), (.36, .24), (.36, .52), (.2, .52)]), 'x', *sorted((.33 * s, .6 * s)), 'optic', 0))
    A.append(round_(hd, .018, 3, 25))
    A.append(prism(S([(-.4, .12), (-.12, .12), (-.12, .2), (-.18, .24), (-.36, .24), (-.4, .2)]), 'x', -.13, .13, 'optic', .02)); A.append(cyl(0, oy - .11, oz + .19, .038, .03, 'y', 'lens', 18)); A.append(cyl(.21, oy - .24, oz + .08, .06, .06, 'x', 'gunmetal', 24, bevel=.012))
    for i in range(2): A.append(cyl(-.205, oy - .28 + i * .17, oz + .075, .042, .03, 'x', 'rubber', 18, bevel=.01))
    scr = ammo_screen(A)
    # ---------------------------------------------------------------- stock
    st = prism([(-1.52, .06), (-1.75, .04), (-2.2, -.04), (-3.9, -.03), (-3.95, -.3), (-3.88, -1.12), (-3.6, -1.17), (-2.7, -.78), (-2.05, -.6), (-1.75, -.56), (-1.52, -.52)], 'x', -.2, .2, 'wood', .085, 4, angle=20); A.append(st)
    A.append(prism([(-3.87, -.02), (-4.04, -.05), (-4.08, -.55), (-4.04, -1.1), (-3.84, -1.14)], 'x', -.205, .205, 'rubber', .05, 3)); A.append(prism([(-3.82, -.02), (-3.88, -.02), (-3.86, -1.13), (-3.8, -1.13)], 'x', -.206, .206, 'steel', .008))
    for i in range(6): A.append(box(0, -4.055, -.2 - i * .15, .34, .05, .05, 'rubber', .012))
    # ---------------------------------------------------------------- moving parts
    bolt = join([box(.2, .4, -.02, .12, 1.06, .24, 'steel', .025), box(.262, .78, -.02, .03, .1, .15, 'black', .01), prism(rounded(.5, .1, .04, 4, cx=.22, cy=-.02), 'x', .24, .264, 'gunmetal', .008)], 'bolt')
    # the pump: the shape the hand is fitted to, open at the top for the barrel, ringed with grooves
    y0, y1 = 1.76, 3.72; body = [(-.14, -.37), (.14, -.37), (.31, -.2), (.31, .1), (.292, .185), (.262, .185), (.262, -.06), (-.262, -.06), (-.262, .185), (-.292, .185), (-.31, .1), (-.31, -.2)]
    pu = prism(body[::-1], 'y', y0, y1, 'wood', 0); big = [(-.6, -.7), (.6, -.7), (.6, .5), (-.6, .5)]
    for i in range(11): cut(pu, prism(big, 'y', y0 + .19 + i * .158, y0 + .235 + i * .158, 'wood', 0, holes=[scaled(OCT, .93)]))
    cut(pu, prism([(3.42, -.6), (3.9, -.6), (3.9, -.05)], 'x', -1, 1, 'wood', 0)); sl = [round_(pu, .02, 2)]
    for y in (y0 + .02, y1 - .05): sl.append(prism([(a * 1.02, b * 1.02) for a, b in body][::-1], 'y', y - .035, y + .035, 'gunmetal', .008)) if y < 3 else None
    for s in (-1, 1): sl.append(box(.2 * s, 1.5, -.2, .035, .9, .1, 'steel', .01))                                    # the bars that work the bolt
    slide = join(sl, 'slide')
    # the box of shells, with a window on each side
    L, R = mag_sides(.33); mb = prism(L + R[::-1], 'x', -.165, .165, 'mag', 0)
    for s in (-1, 1): cut(mb, prism(between(L, R, .2)[1:4] + between(L, R, .84)[1:4][::-1], 'x', *sorted((.14 * s, .5 * s)), 'window', 0))
    mg = [round_(mb, .03, 3)]
    for i in range(4):
        k = 1.12 + i * .56; j = int(k); f = k - j; l, r = (tuple(P[j][q] + (P[min(4, j + 1)][q] - P[j][q]) * f for q in (0, 1)) for P in (L, R)); an = math.atan2(r[1] - l[1], r[0] - l[0]); at = lambda q: (l[0] + (r[0] - l[0]) * q, l[1] + (r[1] - l[1]) * q)
        for q, n, m_ in ((.3, .13, 'brass'), (.62, .3, 'shell')):
            y, z = at(q)
            for s in (-1, 1): mg.append(cyl(.045 * s, y, z, .112 if m_ == 'shell' else .115, n, 'y', m_, 20, rot=(an, 0, 0)))
    e, f_ = L[4], R[4]; mg.append(prism([(e[0] - .05, e[1] + .1), (e[0] - .06, e[1] - .1), (f_[0] + .04, f_[1] - .14), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .1)], 'x', -.205, .205, 'mag', .035, 3))
    mg.append(cyl(0, .5, -.62, .116, .16, 'y', 'brass', 20)); mg.append(cyl(0, .74, -.62, .112, .34, 'y', 'shell', 20))
    mag = join(mg, 'mag')
    return dict(body=join(A, 'body'), slide=slide, bolt=bolt, trigger=trigger(), mag=mag, glass=pane(.6, .47, .1, oy + .24, oz + .415), screen=scr)
SIGHT, MUZZLE, PORT = .865, (0, 5.64, .12), (.3, .42, .0)

if __name__ == '__main__':
    from preview import *
    COL.update(wood=(.2, .085, .035, 0, .45), shell=(.42, .02, .012, 0, .3)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/shotgun_geo.blend'); simple(); studio(); shots('sg', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

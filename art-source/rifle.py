# The rifle: a made-up near-future carbine. x right, y forward, z up; barrel axis on z = 0. One unit is about 8 cm.
from kit import *

def build():
    A, B = [], []          # A: what the player looks at up close.  B: the front half and everything under it
    mir = lambda pts: [(-a, b) for a, b in pts][::-1]
    # ---------------------------------------------------------------- upper receiver
    up = prism([(-.19, .245), (.19, .245), (.275, .15), (.285, -.2), (.22, -.34), (-.22, -.34), (-.285, -.2), (-.275, .15)][::-1], 'y', -1.5, 1.5, 'receiver', 0)
    cut(up, prism(rounded(1.02, .27, .05, cx=.38, cy=-.03), 'x', .17, .5, 'black', 0))                          # ejection port
    cut(up, prism([(-1.32, -.14), (-1.18, .055), (.62, .055), (.74, -.03), (.74, -.14)], 'x', -.5, -.258, 'receiver', 0))   # long recessed panel, left
    for i in range(5): cut(up, prism([(p[0] + i * .115, p[1]) for p in [(.92, -.13), (.965, -.13), (1.055, .06), (1.01, .06)]], 'x', -.5, -.245, 'black', 0))  # slanted vents
    cut(up, prism([(-1.7, .05), (-1.7, .4), (-1.36, .4)], 'x', -1, 1, 'receiver', 0))                             # rear top corner taken off
    A.append(round_(up, .022, 2))
    A.append(box(.292, .38, -.215, .035, 1.0, .06, 'receiver', .012))                                             # port cover hinge
    A.append(prism([(-.62, .13), (-.24, .13), (-.24, -.16), (-.42, -.16)], 'x', .24, .37, 'receiver', .02))       # brass deflector
    A.append(cyl(.33, -.86, .0, .072, .2, 'y', 'receiver', 20, bevel=.012, rot=(0, 0, -.35)))                     # forward assist
    A.append(cyl(.362, -.965, .0, .055, .05, 'y', 'black', 20, bevel=.01, rot=(0, 0, -.35)))
    # layered side plates
    for s in (-1, 1):
        p = prism([(-1.46, -.2), (-1.46, -.02), (-1.3, .09), (-1.02, .09), (-.9, -.02), (-.9, -.2)], 'x', .262, .315, 'receiver', .014)
        if s < 0: p = dup_m(p)
        A.append(p); A += [screw(.315 * s, -1.33, -.09, .036, .014, 'x', s), screw(.315 * s, -1.03, -.09, .036, .014, 'x', s)]
    # ---------------------------------------------------------------- lower receiver
    lo = prism([(-1.46, -.3), (1.1, -.3), (1.15, -.84), (.24, -.9), (.1, -.7), (-1.0, -.7), (-1.3, -.62), (-1.46, -.48)], 'x', -.225, .225, 'receiver', 0)
    for s in (-1, 1):
        c = prism([(.3, -.4), (.96, -.4), (1.0, -.74), (.36, -.78)], 'x', .195, .6, 'receiver', 0)
        cut(lo, c if s > 0 else dup_m(c))
    A.append(round_(lo, .03, 2))
    for s in (-1, 1):
        for i in range(4): A.append(prism([(.42 + i * .135, -.44), (.475 + i * .135, -.44), (.505 + i * .135, -.71), (.45 + i * .135, -.71)], 'x', *sorted((.19 * s, .222 * s)), 'receiver', .008))
    A.append(prism([(1.04, -.64), (1.19, -.64), (1.2, -.93), (.18, -1.0), (.17, -.85), (1.04, -.81)], 'x', -.272, .272, 'receiver', .03))      # flared well
    for y, z, r in ((1.27, -.41, .05), (-1.12, -.44, .05), (-.33, -.55, .034), (-.68, -.55, .034)):
        for s in (-1, 1): A.append(screw(.226 * s, y, z, r, .02, 'x', s, 'steel', .42))
    A.append(cyl(-.245, -.76, -.46, .078, .05, 'x', 'black', 24, bevel=.01)); A.append(prism([(-.82, -.42), (-.8, -.5), (-.46, -.47), (-.44, -.42), (-.5, -.39)], 'x', -.31, -.255, 'black', .014))     # selector
    A.append(prism([(-.06, -.36), (.1, -.36), (.12, -.5), (.06, -.62), (-.02, -.62), (-.07, -.5)], 'x', -.29, -.22, 'black', .016))                                  # catch paddle
    A.append(prism(rounded(.2, .13, .04, cx=.04, cy=-.56), 'x', .2, .275, 'black', .012))
    # trigger guard and grip
    A.append(prism([(-.54, -.66), (.16, -.66), (.2, -1.02), (.06, -1.12), (-.36, -1.15), (-.52, -1.02)], 'x', -.07, .07, 'black', .02, holes=[[(-.44, -.7), (.08, -.7), (.11, -.98), (.03, -1.05), (-.33, -1.075), (-.43, -.98)]]))
    g = prism([(-1.02, -.58), (-.5, -.6), (-.56, -.82), (-.585, -.98), (-.66, -1.12), (-.7, -1.3), (-.8, -1.72), (-1.36, -1.6), (-1.27, -1.25), (-1.16, -.92)], 'x', -.195, .195, 'grip', .085, 4, angle=20); A.append(g)
    A.append(prism([(-.79, -1.7), (-1.37, -1.575), (-1.385, -1.65), (-.8, -1.79)], 'x', -.21, .21, 'black', .025))
    # charging handle housing
    A.append(box(0, -1.53, -.05, .5, .1, .46, 'black', .03))
    # ---------------------------------------------------------------- buffer tube and stock
    A.append(cyl(0, -2.3, -.1, .16, 1.7, 'y', 'black', 32, bevel=.01)); A.append(lathe([(-1.72, .16), (-1.72, .22), (-1.7, .235), (-1.6, .235), (-1.58, .22), (-1.58, .16)], (0, 0, -.1), 'y', 'steel', 12, angle=20))
    for i in range(6): cut(A[-2], box(0, -1.95 - i * .2, -.27, .1, .1, .08, 'black', 0))
    st = prism([(-2.15, .1), (-2.3, .17), (-3.7, .21), (-3.84, .1), (-3.86, -.2), (-3.8, -1.08), (-3.5, -1.12), (-3.02, -.6), (-2.3, -.43), (-2.15, -.34)], 'x', -.2, .2, 'tan', 0, holes=[[(-2.92, -.4), (-3.5, -.42), (-3.52, -.86)]])
    for s in (-1, 1):
        c = prism([(-2.36, .02), (-3.3, .05), (-3.42, -.06), (-3.42, -.2), (-2.36, -.2)], 'x', .17, .5, 'black', 0); cut(st, c if s > 0 else dup_m(c))
    A.append(round_(st, .035, 3)); A.append(prism([(-.13, .14), (.13, .14), (.22, .03), (.22, -.06), (-.22, -.06), (-.22, .03)], 'y', -3.62, -2.4, 'rubber', .03)); A[-1].data.transform(Matrix.Translation((0, 0, .12)))
    A.append(prism([(-3.83, .17), (-3.97, .13), (-4.0, -.5), (-3.96, -1.06), (-3.79, -1.1)], 'x', -.215, .215, 'rubber', .045, 3))
    for i in range(7): A.append(box(0, -3.99 + abs(i - 3) * .006, .02 - i * .15, .36, .03, .05, 'rubber', .01))
    A.append(lathe([(0, .0), (.0, .055), (.03, .055), (.03, .085), (-.05, .085), (-.05, 0)], (-.2, -2.62, -.3), 'x', 'steel', 20))        # sling socket
    # ---------------------------------------------------------------- handguard: shell over a dark core
    oct_ = [(-.14, -.37), (.14, -.37), (.31, -.2), (.31, .09), (.2, .245), (-.2, .245), (-.31, .09), (-.31, -.2)]
    hg = prism(oct_[::-1], 'y', 1.54, 4.5, 'tan', 0, holes=[[(a * .8, b * .8) for a, b in oct_]])
    cut(hg, prism([(3.9, -.6), (4.8, -.6), (4.8, .02)], 'x', -1, 1, 'tan', 0))                                    # raked front
    slot = lambda y, s, w=.34, h=.115: prism(rounded(w, h, h / 2 - .002, 5, cx=y, cy=-.055), 'x', *sorted((.2 * s, .5 * s)), 'black', 0)
    for i in range(6):
        for s in (-1, 1): cut(hg, slot(1.88 + i * .465, s))
    dx, dz = .255, .1675; ang = math.atan2(.155, .11)       # the two upper slopes, which the player sees most
    for i in range(7):
        for s in (-1, 1):
            c = prism([(-.15, -.028), (.1, -.028), (.16, .028), (-.09, .028)], 'z', -.12, .12, 'black', 0); c.data.transform(Matrix.Rotation(math.radians(90), 4, 'Z'))
            place(c, (dx * s, 1.83 + i * .4, dz), (0, s * (math.pi / 2 - ang + .35), 0)); cut(hg, c)
    for i in range(5):
        for s in (-1, 1): c = place(prism(rounded(.34, .1, .045, 4), 'z', -.1, .1, 'black', 0), (0, 0, 0), (0, 0, math.pi / 2)); place(c, (.225 * s, 1.88 + i * .465, -.285), (0, s * -.785, 0)); cut(hg, c)
    B.append(round_(hg, .018, 2)); B.append(cyl(0, 3.0, -.05, .2, 2.95, 'y', 'dark', 24))
    B.append(prism([(a * 1.045, b * 1.045) for a, b in oct_][::-1], 'y', 1.5, 1.68, 'receiver', .015, holes=[[(a * .7, b * .7) for a, b in oct_]]))         # collar where it meets the receiver
    B.append(prism([(a * 1.03, b * 1.03) for a, b in oct_][::-1], 'y', 4.2, 4.27, 'black', .01, holes=[[(a * .8, b * .8) for a, b in oct_]]))
    for y in (1.59,):
        for s in (-1, 1): B.append(screw(.324 * s, y, -.06, .042, .016, 'x', s))
    for y in (1.72, 4.36):
        for s in (-1, 1): B.append(screw(.312 * s, y, .02, .034, .014, 'x', s))
    # ---------------------------------------------------------------- top rail
    A.append(prism([(-.1, .2), (.1, .2), (.1, .3), (-.1, .3)], 'y', -1.36, 1.5, 'black', .006)); B.append(prism([(-.1, .2), (.1, .2), (.1, .3), (-.1, .3)], 'y', 1.5, 4.46, 'black', .006))
    tooth = prism([(-.11, .287), (.11, .287), (.168, .343), (.132, .388), (-.132, .388), (-.168, .343)][::-1], 'y', -.052, .052, 'black', .012, 1)
    for i in range(31): (A if i < 16 else B).append(dup(tooth, (0, -1.29 + i * .188, 0)))
    bpy.data.objects.remove(tooth, do_unlink=True)
    # ---------------------------------------------------------------- barrel, gas block, muzzle
    B.append(lathe([(4.3, .12), (4.75, .12), (4.78, .1), (5.4, .092), (5.42, .115), (5.5, .115), (5.52, .092), (5.6, .092)], (0, 0, 0), 'y', 'black', 32))
    B.append(box(0, 4.72, .05, .25, .26, .3, 'black', .03)); B.append(cyl(0, 4.45, .16, .035, .5, 'y', 'steel', 16))
    mz = lathe([(5.55, .1), (5.55, .15), (5.58, .165), (5.7, .165), (5.72, .15), (5.76, .15), (5.79, .172), (6.36, .172), (6.42, .15), (6.42, .075), (6.3, .062), (6.3, 0)], (0, 0, 0), 'y', 'gunmetal', 40, angle=28)
    for i in range(3):
        for s in (-1, 1): cut(mz, prism([(5.87 + i * .165, -.075), (5.94 + i * .165, -.075), (5.99 + i * .165, .075), (5.92 + i * .165, .075)], 'x', *sorted((.09 * s, .4 * s)), 'dark', 0))
        cut(mz, box(0, 5.93 + i * .165, .17, .13, .05, .12, 'dark', 0))
    B.append(round_(mz, .008, 1, 40))
    # front sight, folded
    B.append(prism([(3.98, .37), (4.42, .37), (4.4, .44), (4.32, .475), (4.06, .475), (3.98, .43)], 'x', -.13, .13, 'black', .018)); B.append(cyl(0, 4.06, .44, .032, .3, 'x', 'steel', 14))
    # ---------------------------------------------------------------- light on the left, with its cable
    B.append(lathe([(3.42, 0), (3.42, .085), (3.45, .1), (3.62, .1), (3.64, .088), (3.7, .088), (3.72, .1), (4.02, .1), (4.1, .135), (4.13, .142), (4.32, .142), (4.35, .13), (4.35, .108), (4.3, .1)], (-.445, 0, .06), 'y', 'black', 36, angle=24))
    for i in range(14):
        t = i / 14 * 2 * math.pi; B.append(box(-.445 + math.cos(t) * .1, 3.88, .06 + math.sin(t) * .1, .02, .2, .02, 'black', .004, 1, (0, -t, 0)))
    B.append(lathe([(4.29, 0), (4.29, .1), (4.31, .1)], (-.445, 0, .06), 'y', 'lens', 28))
    B.append(prism([(-.56, .12), (-.5, .19), (-.38, .19), (-.3, .1), (-.3, -.08), (-.38, -.08), (-.5, -.07), (-.56, 0)][::-1], 'y', 3.6, 3.76, 'gunmetal', .018)); B.append(screw(-.44, 3.68, .19, .035, .016, 'z', 1))
    B.append(tube([(-.445, 3.42, .06), (-.445, 3.28, .06), (-.4, 3.1, .2), (-.24, 2.9, .285), (-.2, 2.6, .29), (-.21, 2.2, .285), (-.2, 1.9, .29)], .022, 'rubber'))
    B.append(prism(rounded(.12, .5, .05, 5, cx=-.215, cy=1.95), 'z', .235, .32, 'rubber', .018))                   # touch pad on the rail's edge
    for y in (2.35, 2.85): B.append(prism([(-.26, .2), (-.17, .2), (-.17, .325), (-.26, .325)], 'y', y - .03, y + .03, 'black', .01))
    # ---------------------------------------------------------------- holographic sight
    ox, oy, oz = 0, .15, .386; S = lambda pts: [(a + oy, b + oz) for a, b in pts]
    A.append(prism(S([(-.4, .0), (.5, .0), (.52, .08), (.46, .15), (-.32, .15), (-.4, .1)]), 'x', -.2, .2, 'black', .02))
    for s in (-1, 1): A.append(prism(S([(-.3, -.1), (.4, -.1), (.4, .06), (-.3, .06)]), 'x', *sorted((.165 * s, .215 * s)), 'black', .012))
    A.append(prism(S([(-.22, -.075), (.2, -.075), (.3, -.02), (.2, .03), (-.22, .03)]), 'x', -.265, -.215, 'gunmetal', .014)); A += [screw(.215, oy + y, oz - .02, .045, .02, 'x', 1) for y in (-.16, .24)]
    hd = prism(S([(-.42, .12), (.5, .12), (.56, .24), (.47, .845), (.4, .88), (-.12, .88), (-.2, .85), (-.38, .62), (-.44, .4)]), 'x', -.33, .33, 'optic', 0)
    cut(hd, prism(rounded(.545, .575, .1, 6, 0, oz + .462), 'y', -2, 2, 'optic', 0))
    for s in (-1, 1):
        c = prism(S([(-.02, .3), (.4, .3), (.35, .7), (.06, .7)]), 'x', .2, .6, 'optic', 0); cut(hd, c if s > 0 else dup_m(c))
        c = prism(S([(-.33, .26), (-.12, .26), (-.06, .74), (-.15, .74), (-.31, .56)]), 'x', .308, .6, 'optic', 0); cut(hd, c if s > 0 else dup_m(c))
    A.append(round_(hd, .02, 3, 25))
    for s in (-1, 1): A += [screw(.33 * s, oy + .47, oz + .2, .034, .014, 'x', s), screw(.33 * s, oy + .4, oz + .79, .03, .012, 'x', s)]
    for y in (.0, .2): A.append(box(0, oy + .06 + y, oz + .885, .34, .06, .03, 'optic', .01))
    A.append(prism(S([(-.62, .02), (-.42, .02), (-.42, .15), (-.56, .15), (-.62, .1)]), 'x', -.2, .2, 'optic', .02))               # button block at the back
    for s in (-1, 1): A.append(place(prism(rounded(.12, .07, .03, 4), 'y', -.02, .02, 'rubber', .01), (.095 * s, oy - .615, oz + .062), (-.0, 0, 0)))
    kn = lathe([(0, 0), (0, .09), (.02, .1), (.07, .1), (.09, .085), (.09, .05), (.075, .04), (.075, 0)], (0, 0, 0), 'x', 'gunmetal', 28, angle=25); A.append(dup(kn, (.33, oy + .06, oz + .5))); A.append(place(dup_m(kn), (-.33, oy - .1, oz + .42)))
    for s, y, z in ((1, .06, .5), (-1, -.1, .42)):
        for i in range(16):
            t = i / 16 * 2 * math.pi; A.append(box((.33 + .045) * s, oy + y + math.cos(t) * .1, oz + z + math.sin(t) * .1, .045, .017, .017, 'gunmetal', .003, 1, (t, 0, 0)))
    # ---------------------------------------------------------------- ammo screen beside the sight, facing the player
    A.append(box(-.24, -.86, .27, .34, .12, .07, 'black', .014)); A.append(cyl(-.2, -.86, .315, .03, .04, 'z', 'steel', 14, bevel=.006))
    tilt = -.3; T = Matrix.Translation((-.44, -.98, .33)) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Scale(.74, 4)
    sc = prism(chamfer_rect(.6, .4, .05), 'y', -.05, .075, 'optic', 0); cut(sc, prism(rounded(.5, .3, .025, 3), 'y', -.2, -.03, 'dark', 0)); round_(sc, .014, 2); sc.data.transform(T); A.append(sc)
    for sx in (-1, 1):
        for sz in (-1, 1): q = screw(0, 0, 0, .016, .008, 'y', -1); q.data.transform(T @ Matrix.Translation((.275 * sx, -.05, .16 * sz))); A.append(q)
    for i in range(3): q = box(-.13 + i * .13, .08, 0, .05, .04, .3, 'optic', .008); q.data.transform(T); A.append(q)
    scr = prism([(-.25, -.15), (.25, -.15), (.25, .15), (-.25, .15)], 'y', -.031, -.0305, 'screen', 0, name='screen'); scr.data.transform(T)

    # ---------------------------------------------------------------- moving parts
    bolt = join([box(.2, .36, -.03, .12, .92, .22, 'steel', .02), cyl(.235, .36, .03, .05, .9, 'y', 'steel', 16), box(.265, .72, -.03, .03, .1, .14, 'black', .01)], 'bolt')
    hd2 = [prism([(-.3, -1.6), (-.3, -1.68), (-.22, -1.74), (.22, -1.74), (.3, -1.68), (.3, -1.6), (.12, -1.56), (-.12, -1.56)], 'z', .1, .2, 'gunmetal', .02), prism([(-.32, -1.585), (-.42, -1.62), (-.42, -1.72), (-.3, -1.7)], 'z', .09, .21, 'accent', .02), box(0, -1.4, .16, .2, .4, .07, 'gunmetal', .015)]
    handle = join(hd2, 'handle')
    trig = prism([(-.17, -.66), (-.05, -.66), (.01, -.8), (-.01, -.95), (-.055, -.97), (-.075, -.84), (-.14, -.76)], 'x', -.036, .036, 'steel', .014, name='trigger')
    # magazine, curved, with a smoked window and rounds inside
    path = [(0, .61, -.7), (1, .635, -1.0), (2, .69, -1.35), (3, .775, -1.7), (4, .89, -2.05), (5, .99, -2.28)]
    half = .32; L = [(y - half * math.cos(a), z - half * math.sin(a)) for (i, y, z), a in zip(path, (0, .05, .12, .19, .27, .3))]; R = [(y + half * math.cos(a), z + half * math.sin(a)) for (i, y, z), a in zip(path, (0, .05, .12, .19, .27, .3))]
    body = prism(L + R[::-1], 'x', -.165, .165, 'mag', 0)
    for s in (-1, 1):
        ins = lambda k: ([(a + (c - a) * k, b + (d - b) * k) for (a, b), (c, d) in zip(L[1:5], R[1:5])], [(a + (c - a) * (1 - k), b + (d - b) * (1 - k)) for (a, b), (c, d) in zip(L[1:5], R[1:5])])
        a, b = ins(.62), None; c = prism(a[0] + [(x + (X - x) * .82, z + (Z - z) * .82) for (x, z), (X, Z) in zip(L[1:5], R[1:5])][::-1], 'x', .145, .5, 'window', 0); cut(body, c if s > 0 else dup_m(c))
        for q in range(4):
            i = q * .82 + .55; k0 = int(i); f = i - k0; P = lambda A_, B_: (A_[k0][0] + (A_[k0 + 1][0] - A_[k0][0]) * f, A_[k0][1] + (A_[k0 + 1][1] - A_[k0][1]) * f); l, r = P(L, R), P(R, L); an = math.atan2(r[1] - l[1], r[0] - l[0])
            rb = prism([(-.17, -.05), (.17, -.05), (.13, .05), (-.13, .05)], 'x', *sorted((.13 * s, .185 * s)), 'mag', .014); place(rb, (0, l[0] + (r[0] - l[0]) * .33, l[1] + (r[1] - l[1]) * .33), (an, 0, 0))
    round_(body, .035, 3); mg = [body]
    bot = prism([(L[5][0] - .06, L[5][1] + .1), (L[5][0] - .09, L[5][1] - .06), (R[5][0] + .02, R[5][1] - .12), (R[5][0] + .07, R[5][1] + .05), (R[5][0] + .03, R[5][1] + .1)], 'x', -.205, .205, 'mag', .035, 3); mg.append(bot)
    mg.append(tube([(-.0, L[5][0] + .1, L[5][1] - .05), (-.0, L[5][0] + .08, L[5][1] - .28), (.0, L[5][0] + .3, L[5][1] - .38), (.0, L[5][0] + .52, L[5][1] - .24), (.0, L[5][0] + .52, L[5][1] + .02)], .034, 'accent', res=8))
    for i in range(9):
        k = .35 + i * .43; k0 = int(k); f = k - k0
        if k0 > 4: break
        l = (L[k0][0] + (L[k0 + 1][0] - L[k0][0]) * f, L[k0][1] + (L[k0 + 1][1] - L[k0][1]) * f); r = (R[k0][0] + (R[k0 + 1][0] - R[k0][0]) * f, R[k0][1] + (R[k0 + 1][1] - R[k0][1]) * f); m_ = (l[0] * .4 + r[0] * .6, l[1] * .4 + r[1] * .6)
        for s in (-1, 1): mg.append(cyl(.09 * s, m_[0], m_[1], .058, .34, 'y', 'brass', 12, rot=(math.atan2(r[1] - l[1], r[0] - l[0]), 0, 0)))
    mg.append(cyl(.04, .55, -.66, .06, .34, 'y', 'brass', 16)); mg.append(lathe([(0, .056), (.1, .045), (.2, .012), (.22, 0)], (.04, .72, -.66), 'y', 'copper', 16))
    mag = join(mg, 'mag')
    gl = bpy.data.meshes.new('glass'); w, h, r = .272, .287, .1; pts = rounded(.545, .575, .1, 6, 0, 0)
    gl.from_pydata([(a, oy + .12 - b * .12, oz + .462 + b) for a, b in pts], [], [tuple(range(len(pts)))]); uv = gl.uv_layers.new(name='UVMap')
    for li, lp in enumerate(gl.loops): a, b = pts[lp.vertex_index]; uv.data[li].uv = (a / .545 + .5, b / .575 + .5)
    glass = setmat(obj(gl, 'glass'), 'glass')
    return dict(near=join(A, 'near'), far=join(B, 'far'), bolt=bolt, handle=handle, trigger=trig, mag=mag, glass=glass, screen=scr)

def dup_m(o):       # mirror to the other side, replacing the original
    o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); o.data.flip_normals(); return o

if __name__ == '__main__':
    reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o), [m.name for m in o.data.materials])
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/rifle_geo.blend')

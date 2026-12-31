# The grenade launcher: a six-shot drum between two plates, a fat short barrel, olive paint. The whole drum is swapped when reloading.
import sys; from parts import *
BZ, DZ, RING = .12, -.25, .37          # height of the barrel, of the middle of the drum, and how far the chambers sit from it

def build():
    A = []; turn = lambda i: math.radians(90 + 60 * i); spot = lambda i, r=RING: (math.cos(turn(i)) * r, DZ + math.sin(turn(i)) * r)
    # ---------------------------------------------------------------- back half of the frame
    sec = [(-.2, .3), (.2, .3), (.285, .2), (.3, -.05), (.26, -.36), (-.26, -.36), (-.3, -.05), (-.285, .2)]
    up = prism(sec[::-1], 'y', -1.5, -.1, 'olive', 0); cut(up, prism([(-1.7, .06), (-1.7, .5), (-1.36, .5)], 'x', -1, 1, 'olive', 0))
    for s in (-1, 1):
        cut(up, prism([(-1.24, -.18), (-1.16, .08), (-.42, .08), (-.32, -.04), (-.32, -.18)], 'x', *sorted((.262 * s, .6 * s)), 'olive', 0))
        for i in range(3): cut(up, prism(rounded(.2, .035, .016, 3, cx=-.96, cy=-.12 + i * .075), 'x', *sorted((.235 * s, .6 * s)), 'black', 0))
    A.append(round_(up, .028, 3)); A.append(round_(prism([(-1.46, -.32), (.02, -.32), (.02, -.72), (-1.0, -.72), (-1.3, -.63), (-1.46, -.5)], 'x', -.222, .222, 'olive', 0), .03, 2))
    grip(A, 'grip', 'black', 'black'); A.append(cyl(-.232, -.76, -.47, .075, .05, 'x', 'black', 24, bevel=.01)); A.append(prism([(-.82, -.43), (-.8, -.51), (-.46, -.48), (-.44, -.43), (-.5, -.4)], 'x', -.3, -.24, 'accent', .014))
    for y, z, r in ((-.3, -.56, .036), (-1.12, -.47, .05), (-.62, -.56, .036)):
        for s in (-1, 1): A.append(screw(.223 * s, y, z, r, .02, 'x', s, 'steel', .42))
    A.append(prism([(-1.55, .02), (-1.46, .1), (-1.46, -.5), (-1.55, -.44)], 'x', -.25, .25, 'gunmetal', .025))
    # the plate the cartridges rest against, with two openings on the left and one on the right that show them
    pts = [(math.cos(math.radians(a)) * .7, DZ + math.sin(math.radians(a)) * .7) for a in range(-30, 211, 12)] + [(-.3, DZ - .5), (.3, DZ - .5)]
    pl = prism(pts[::-1], 'y', -.12, .02, 'olive', 0)
    for i in (1, 5): x, z = spot(i); cut(pl, cyl(x * 1.02, -.05, z, .215, .5, 'y', 'black', 28))
    A.append(round_(pl, .022, 2, 40))
    for a in (62, 118): t = math.radians(a); A.append(screw(math.cos(t) * .6, -.12, DZ + math.sin(t) * .6, .045, .02, 'y', -1))
    # ---------------------------------------------------------------- top strap over the drum, with hazard paint, and the front plate
    A.append(round_(prism([(-.62, .24), (-.44, .3), (-.24, .46), (1.56, .46), (1.72, .4), (1.72, .56), (1.6, .6), (-.3, .6), (-.62, .4)], 'x', -.19, .19, 'olive', 0), .024, 3))
    for s in (-1, 1):
        A.append(prism([(-.2, .49), (1.48, .49), (1.48, .57), (-.2, .57)], 'x', *sorted((.185 * s, .205 * s)), 'black', .006)); A += [screw(.206 * s, y, .53, .028, .012, 'x', s) for y in (-.12, .64, 1.4)]
    fp = [(math.cos(math.radians(a)) * .46, BZ + math.sin(math.radians(a)) * .46) for a in range(-10, 191, 12)] + [(-.34, -.42), (-.16, -.5), (.16, -.5), (.34, -.42)]
    A.append(round_(prism(fp[::-1], 'y', 1.46, 1.62, 'olive', 0), .025, 3)); A += [screw(.37 * s, 1.46, .1, .04, .02, 'y', -1) for s in (-1, 1)]
    for s in (-1, 1): A.append(tube([(.55 * s, -.05, DZ + .36), (.62 * s, .2, DZ + .37), (.62 * s, 1.2, DZ + .37), (.42 * s, 1.5, DZ + .37)], .03, 'steel'))       # guard rods
    # ---------------------------------------------------------------- fore-end: rubber ribs under a fat barrel
    body = [(-.14, -.37), (.14, -.37), (.31, -.2), (.31, .09), (.3, .14), (-.3, .14), (-.31, .09), (-.31, -.2)]; fe = prism(body[::-1], 'y', 1.6, 3.72, 'black', 0); big = [(-.6, -.7), (.6, -.7), (.6, .5), (-.6, .5)]
    for i in range(13): cut(fe, prism(big, 'y', 1.76 + i * .14, 1.80 + i * .14, 'rubber', 0, holes=[scaled(OCT, .92)]))
    cut(fe, prism([(3.42, -.6), (3.9, -.6), (3.9, -.08)], 'x', -1, 1, 'black', 0)); A.append(round_(fe, .02, 2)); A.append(prism(scaled(OCT, 1.05)[2:7][::-1] + [(-.33, -.2), (-.14, -.39), (.14, -.39)][::-1], 'y', 3.6, 3.68, 'gunmetal', .01)) if False else None
    A.append(lathe([(1.55, .335), (1.75, .335), (1.78, .3), (3.72, .3), (3.76, .34), (3.92, .34), (3.95, .3), (4.02, .3), (4.05, .33), (4.13, .33), (4.16, .3), (4.23, .3), (4.26, .33), (4.34, .33), (4.37, .3), (4.42, .3), (4.46, .37), (4.56, .39), (4.8, .39), (4.86, .36), (4.86, .262), (4.8, .25), (3.4, .25), (3.4, 0)], (0, 0, BZ), 'y', 'gunmetal', 48, angle=28))
    A.append(lathe([(4.575, .393), (4.66, .393)], (0, 0, BZ), 'y', 'accent', 48)); 
    for i in range(6): t = math.radians(30 + 60 * i); A.append(box(math.cos(t) * .345, 3.84, BZ + math.sin(t) * .345, .05, .12, .1, 'black', .01, 1, (0, -t, 0)))
    A.append(prism([(2.0, .4), (3.4, .4), (3.36, .47), (2.04, .47)], 'x', -.09, .09, 'black', .014))
    for i in range(7): A.append(box(0, 2.12 + i * .19, .48, .2, .08, .05, 'black', .012))
    torch(A, -.4, 3.5, -.12, .85); A.append(prism([(-.52, -.02), (-.4, .0), (-.26, .06), (-.24, -.12), (-.4, -.24), (-.52, -.2)][::-1], 'y', 3.72, 3.86, 'gunmetal', .018)); A.append(screw(-.42, 3.79, .0, .034, .016, 'z', 1))
    # ---------------------------------------------------------------- sight: a tall window on a bracket, with a ladder of ranges beside it
    oy, oz = .2, .6; S = lambda pts: [(a + oy, b + oz) for a, b in pts]; cz = oz + .43
    A.append(prism(S([(-.4, -.02), (.46, -.02), (.5, .05), (.44, .12), (-.34, .12), (-.4, .08)]), 'x', -.18, .18, 'optic', .018)); A += [screw(.18 * s, oy + y, oz + .05, .036, .016, 'x', s) for s in (-1, 1) for y in (-.22, .28)]
    hd = prism(rounded(.72, .62, .1, 5, 0, cz), 'y', oy - .02, oy + .3, 'optic', 0); cut(hd, prism(rounded(.58, .48, .06, 5, 0, cz), 'y', -2, 2, 'optic', 0)); cut(hd, prism(S([(-.1, .45), (-.1, .9), (.16, .9)]), 'x', -1, 1, 'optic', 0)); A.append(round_(hd, .018, 3, 25))
    lad = prism(rounded(.1, .56, .02, 3, -.43, cz), 'y', oy + .04, oy + .1, 'black', .008); A.append(lad)
    for i in range(6): A.append(box(-.43, oy + .035, cz - .22 + i * .088, .07 if i % 2 else .045, .02, .016, 'accent', .002, 1))
    A.append(cyl(.385, oy + .14, cz, .085, .06, 'x', 'gunmetal', 28, bevel=.014)); A.append(cyl(.42, oy + .14, cz, .05, .04, 'x', 'black', 20, bevel=.008)); A.append(prism(S([(-.3, .1), (-.06, .1), (-.06, .18), (-.12, .22), (-.26, .22), (-.3, .18)]), 'x', -.11, .11, 'optic', .016))
    scr = ammo_screen(A, z=.17); A.append(prism([(-.3, .1), (-.18, .22), (-.18, .42), (-.24, .44), (-.34, .44), (-.36, .3)], 'y', -.93, -.79, 'black', .014))
    # ---------------------------------------------------------------- stock: two tubes and a pad
    A.append(cyl(0, -2.5, -.02, .085, 2.1, 'y', 'black', 26, bevel=.01)); A.append(tube([(0, -1.5, -.38), (0, -2.0, -.46), (0, -3.2, -.86), (0, -3.7, -.95)], .055, 'black')); A.append(round_(prism([(-3.5, .1), (-3.72, .1), (-3.78, .02), (-3.8, -1.08), (-3.6, -1.1), (-3.5, -.9)], 'x', -.15, .15, 'olive', 0), .035, 3))
    A.append(prism([(-3.76, .1), (-3.92, .05), (-3.95, -.5), (-3.92, -1.06), (-3.76, -1.1)], 'x', -.19, .19, 'rubber', .045, 3)); A.append(prism([(-2.1, .04), (-3.4, .04), (-3.4, .14), (-2.2, .14)], 'x', -.14, .14, 'rubber', .035))
    # ---------------------------------------------------------------- the drum, about its own axis, and six grenades in it
    dr = lathe([(.1, 0), (.1, .58), (.14, .63), (.42, .63), (.45, .61), (.52, .61), (.55, .63), (1.3, .63), (1.36, .57), (1.36, 0)], (0, 0, 0), 'y', 'drum', 72, angle=28)
    for i in range(6):
        t = turn(i) + math.radians(30); c = cyl(0, .98, 0, .15, 1.1, 'y', 'drum', 24); place(c, (math.cos(t) * .7, 0, math.sin(t) * .7)); cut(dr, c)
    for i in range(6): t = turn(i); cut(dr, cyl(math.cos(t) * RING, .7, math.sin(t) * RING, .222, 2.0, 'y', 'black', 30))
    D = [round_(dr, .016, 2, 32)]
    for i in range(6):
        t = turn(i); x, z = math.cos(t) * RING, math.sin(t) * RING
        D.append(lathe([(.075, 0), (.075, .05), (.09, .056), (.09, .17), (.075, .18), (.075, .214), (.09, .222), (.13, .222), (.14, .21), (.5, .21)], (x, 0, z), 'y', 'brass', 32, angle=28)); D.append(lathe([(.082, 0), (.07, .012), (.07, .046), (.082, .05)], (x, 0, z), 'y', 'accent', 18))
        D.append(lathe([(1.0, .21), (1.12, .2), (1.16, .205), (1.2, .2), (1.32, .165), (1.4, .1), (1.43, .05), (1.43, 0)], (x, 0, z), 'y', 'nose', 28, angle=28)); D.append(cyl(math.cos(t) * .632, 1.12, math.sin(t) * .632, .03, .02, 'z', 'steel', 10, rot=(0, math.pi / 2 - t, 0)))
    D.append(lathe([(.04, 0), (.04, .1), (.07, .13), (.12, .13)], (0, 0, 0), 'y', 'steel', 28, angle=28)); D.append(lathe([(1.34, .13), (1.42, .12), (1.45, .08), (1.45, 0)], (0, 0, 0), 'y', 'steel', 28, angle=28))
    drum = join(D, 'drum')
    # ---------------------------------------------------------------- the cradle it sits in, with a handle to pull it out by
    ring = [(math.cos(math.radians(a)) * .665, DZ + math.sin(math.radians(a)) * .665) for a in range(218, 323, 8)]; ring2 = [(math.cos(math.radians(a)) * .73, DZ + math.sin(math.radians(a)) * .73) for a in range(218, 323, 8)]
    cr = prism(ring2 + ring[::-1], 'y', .2, 1.28, 'olive', 0, angle=60)
    for y in (.5, .98): cut(cr, prism(rounded(.62, .26, .1, 5, 0, y), 'z', -2, 0, 'olive', 0))
    L, R = mag_sides(.31); L = [(-0 + a, b) for a, b in L]; hb = prism([(L[0][0] - .1, -.93), (R[0][0] + .1, -.93), (R[0][0] + .06, -1.08)] + R[1:] + L[1:][::-1] + [(L[0][0] - .06, -1.08)], 'x', -.165, .165, 'mag', 0); mg = [round_(cr, .016, 2, 40)]
    for s in (-1, 1):
        for i in range(5): j = 1.35 + i * .5; k = min(3, int(j)); f = j - k; l, r = (tuple(P[k][q] + (P[k + 1][q] - P[k][q]) * f for q in (0, 1)) for P in (L, R)); an = math.atan2(r[1] - l[1], r[0] - l[0]); c = box(0, 0, 0, .06, .5, .07, 'rubber', 0); c.data.transform(Matrix.Translation((.165 * s, (l[0] + r[0]) / 2, (l[1] + r[1]) / 2)) @ Matrix.Rotation(an, 4, 'X')); cut(hb, c)
    mg.append(round_(hb, .035, 3)); e, f_ = L[4], R[4]; mg.append(prism([(e[0] - .05, e[1] + .08), (e[0] - .06, e[1] - .08), (f_[0] + .04, f_[1] - .12), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .08)], 'x', -.2, .2, 'black', .035, 3)); mg += [screw(.166 * s, .69, -1.02, .04, .016, 'x', s) for s in (-1, 1)]
    return dict(body=join(A, 'body'), trigger=trigger(), mag=join(mg, 'mag'), drum=drum, glass=pane(.58, .48, .06, oy + .14, cz), screen=scr)
SIGHT, MUZZLE = 1.03, (0, 4.9, BZ)

if __name__ == '__main__':
    from preview import *
    COL.update(olive=(.13, .145, .075, 0, .5), drum=(.03, .031, .033, .6, .45), nose=(.72, .47, .04, 0, .4), accent=(.8, .5, .03, 0, .5)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    P['drum'].data.transform(Matrix.Translation((0, 0, DZ)))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/launcher_geo.blend'); simple(); studio(); shots('gl', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

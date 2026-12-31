# The arc gun: a chipped yellow machine that makes lightning. A glass ball with a spark in it behind the sight, porcelain, copper, and three prongs.
import sys; from parts import *
BALL, BR = (0, -.93, .2), .285          # the glass ball and how big it is

def sphere(r, c, mat, seg=40, n=22, lo=-90, hi=90, angle=60):
    return lathe([(math.sin(math.radians(lo + (hi - lo) * i / n)) * r, max(0, math.cos(math.radians(lo + (hi - lo) * i / n)) * r)) for i in range(n + 1)], c, 'z', mat, seg, angle=angle)
def hoop(R, r, c, axis, mat, seg=44, n=12):
    return lathe([(math.sin(i / n * 2 * math.pi) * r, R + math.cos(i / n * 2 * math.pi) * r) for i in range(n + 1)], c, axis, mat, seg, angle=60)

def build():
    A, G, M = [], [], []                 # A: solid. G: lit pieces, each with its place along the gun. M: lit bars on the battery
    def lit(o, at): o['at'] = at; G.append(o)
    # ---------------------------------------------------------------- receiver: two thick yellow side plates on a black core
    core = prism([(-.18, .22), (.18, .22), (.235, .12), (.235, -.36), (-.235, -.36), (-.235, .12)][::-1], 'y', -1.5, 1.5, 'black', 0); cut(core, sphere(BR + .035, BALL, 'black', 32, 16)); cut(core, prism([(-1.7, .04), (-1.7, .4), (-1.38, .4)], 'x', -1, 1, 'black', 0)); A.append(round_(core, .02, 2))
    A.append(round_(prism([(-1.46, -.3), (1.18, -.3), (1.22, -.84), (.2, -.9), (.08, -.7), (-1.0, -.7), (-1.3, -.62), (-1.46, -.48)], 'x', -.215, .215, 'black', 0), .03, 2))
    for s in (-1, 1):
        x = lambda a, b: sorted((a * s, b * s))
        pl = prism([(-1.47, -.33), (-1.47, .0), (-1.3, .13), (-1.24, .13), (-.62, .13), (-.5, .24), (1.02, .24), (1.4, .04), (1.4, -.2), (1.24, -.33)], 'x', *x(.2, .318), 'yellow', 0)
        cut(pl, cyl(.3 * s, BALL[1], BALL[2], .235, .6, 'x', 'yellow', 36))                                                                                       # room for the ball
        cut(pl, prism(rounded(.86, .15, .07, 5, cx=.5, cy=-.03), 'x', *x(.27, .6), 'black', 0))                                                                  # a slot with a copper bar in it
        for i in range(4): cut(pl, prism([(-.36 + i * .11, -.22), (-.3 + i * .11, -.22), (-.24 + i * .11, .02), (-.3 + i * .11, .02)], 'x', *x(.29, .6), 'black', 0)) if i < 2 else None
        A.append(round_(pl, .03, 3)); A.append(prism(rounded(.8, .075, .036, 5, cx=.5, cy=-.03), 'x', *x(.24, .292), 'copper', .006))
        for i in range(3): A.append(prism([(.2 + i * .3 - .035, -.1), (.2 + i * .3 + .035, -.1), (.2 + i * .3 + .035, .045), (.2 + i * .3 - .035, .045)], 'x', *x(.25, .305), 'black', .01))
        for y, z in ((-1.36, -.23), (1.27, -.05), (-.02, .14), (1.12, -.25), (-.52, -.25)): A.append(screw(.319 * s, y, z, .038, .016, 'x', s))
        for y, z in ((-.33, -.55), (-.72, -.55), (1.0, -.52), (.42, -.55)): A.append(screw(.216 * s, y, z, .036, .02, 'x', s, 'steel', .42))
    A.append(prism([(1.06, -.64), (1.24, -.64), (1.26, -.95), (.16, -1.02), (.15, -.86), (1.06, -.82)], 'x', -.275, .275, 'yellow', .035))                       # well
    grip(A, 'grip', 'black', 'black'); A.append(prism([(-1.55, .0), (-1.46, .08), (-1.46, -.5), (-1.55, -.44)], 'x', -.25, .25, 'gunmetal', .025))
    # ---------------------------------------------------------------- the ball: a steel collar, claws that hold it, and the metal pin the spark comes from
    bx, by, bz = BALL
    A.append(hoop(BR + .02, .034, (bx, by, bz + .02), 'z', 'steel', 48))
    for i in range(8): t = i / 8 * 2 * math.pi + .39; A.append(cyl(bx + math.cos(t) * (BR + .035), by + math.sin(t) * (BR + .035), bz + .052, .026, .03, 'z', 'gunmetal', 6, bevel=.006))
    for a in (45, 135, 225, 315):
        t = math.radians(a); arc = [(math.cos(math.radians(e)) * (BR + .028), math.sin(math.radians(e)) * (BR + .028)) for e in (2, 14, 27, 40)]
        A.append(tube([(bx + math.cos(t) * q, by + math.sin(t) * q, bz + z) for q, z in arc], .024, 'steel', res=5)); q, z = arc[-1]; A.append(sphere(.036, (bx + math.cos(t) * q, by + math.sin(t) * q, bz + z), 'copper', 14, 8))
    A.append(lathe([(-.3, 0), (-.3, .16), (-.24, .16), (-.2, .07), (-.07, .05), (-.05, .075), (.02, .085), (.075, .055), (.095, 0)], (bx, by, bz), 'z', 'copper', 26, angle=40))
    # ---------------------------------------------------------------- behind the ball: a volt meter that faces the player, and two switches
    m = Matrix.Translation((.14, -1.42, .3)) @ Matrix.Rotation(-.42, 4, 'X')
    def on_dial(o): o.data.transform(m); A.append(o)
    on_dial(lathe([(-.02, 0), (-.02, .125), (.0, .138), (.1, .138), (.12, .12), (.12, 0)], (0, 0, 0), 'y', 'black', 32, angle=30)); on_dial(lathe([(-.012, .104), (-.034, .112), (-.034, .134), (.02, .142)], (0, 0, 0), 'y', 'brass', 32, angle=30)); on_dial(lathe([(-.024, 0), (-.024, .106)], (0, 0, 0), 'y', 'dial', 32))
    nd = prism([(-.007, -.022), (.007, -.022), (.0035, .088), (-.0035, .088)], 'y', -.034, -.03, 'accent', 0); nd.data.transform(Matrix.Rotation(.62, 4, 'Y')); on_dial(nd); on_dial(cyl(0, -.03, 0, .014, .012, 'y', 'black', 12))
    for i in range(11): a = math.radians(-125 + 25 * i); q = prism([(-.0045, .074 if i % 5 else .064), (.0045, .074 if i % 5 else .064), (.0045, .094), (-.0045, .094)], 'y', -.0275, -.0235, 'black' if i < 8 else 'accent', 0); q.data.transform(Matrix.Rotation(a, 4, 'Y')); on_dial(q)
    for x_ in (-.13,):
        A.append(cyl(x_, -1.44, .2, .04, .05, 'z', 'steel', 16, bevel=.008)); A.append(tube([(x_, -1.44, .21), (x_, -1.47, .3)], .014, 'steel')); A.append(sphere(.028, (x_, -1.475, .31), 'accent', 14, 8))
    # ---------------------------------------------------------------- fore-end: black, ribbed, with two copper bars in a channel along its top
    fe = prism(OCT[::-1], 'y', 1.52, 3.66, 'black', 0); cut(fe, prism([(-.13, .12), (.13, .12), (.13, .4), (-.13, .4)][::-1], 'y', 1, 4, 'black', 0))
    for s in (-1, 1): cut(fe, prism([(1.72, -.16), (1.72, .05), (3.3, .05), (3.42, -.04), (3.42, -.16)], 'x', *sorted((.285 * s, .6 * s)), 'rubber', 0))
    A.append(round_(fe, .02, 2))
    for s in (-1, 1):
        A.append(cyl(.062 * s, 2.6, .175, .042, 2.3, 'y', 'copper', 18))
        for i in range(9): A.append(prism([(1.79 + i * .175, -.145), (1.86 + i * .175, -.145), (1.86 + i * .175, .04), (1.79 + i * .175, .04)], 'x', *sorted((.283 * s, .308 * s)), 'rubber', .012))
    for i in range(6): A.append(lathe([(-.05, .0), (-.05, .06), (-.03, .072), (.03, .072), (.05, .06), (.05, 0)], (0, 1.78 + i * .34, .175), 'y', 'porcelain', 20, angle=30) if False else prism([(-.128, .13), (.128, .13), (.128, .205), (.1, .232), (-.1, .232), (-.128, .205)][::-1], 'y', 1.74 + i * .34, 1.84 + i * .34, 'porcelain', .016, 2))
    A.append(prism(scaled(OCT, 1.06)[::-1], 'y', 1.45, 1.6, 'yellow', .018, holes=[scaled(OCT, .7)])); A.append(prism(scaled(OCT, 1.08)[::-1], 'y', 3.6, 3.76, 'yellow', .018, holes=[scaled(OCT, .6)]))
    # ---------------------------------------------------------------- flange with bolts, a stack of porcelain, windings, and the big copper ring
    A.append(lathe([(3.74, 0), (3.74, .36), (3.77, .39), (3.88, .39), (3.91, .36), (3.91, 0)], (0, 0, 0), 'y', 'steel', 44, angle=28))
    for i in range(8): t = (i + .5) / 8 * 2 * math.pi; A.append(cyl(math.cos(t) * .325, 3.745, math.sin(t) * .325, .034, .05, 'y', 'gunmetal', 6, bevel=.008))
    pr = [(3.9, 0), (3.9, .22)]
    for i, R in enumerate((.42, .4, .38, .36)):
        y = 3.93 + i * .17; pr += [(y, .225), (y + .045, .25), (y + .075, R - .03), (y + .092, R), (y + .115, R + .004), (y + .135, R - .02), (y + .14, .26), (y + .155, .225)]
    pr += [(4.64, .22), (4.64, 0)]; A.append(lathe(pr, (0, 0, 0), 'y', 'porcelain', 52, angle=26))
    A.append(cyl(0, 4.9, 0, .19, .6, 'y', 'black', 32))
    n = 11 * 14; A.append(tube([(math.cos(i / 14 * 2 * math.pi) * .212, 4.68 + i / n * .36, math.sin(i / 14 * 2 * math.pi) * .212) for i in range(n + 1)], .0165, 'coil', seg=6, res=2))
    A.append(hoop(.33, .125, (0, 5.2, 0), 'y', 'copper', 56, 20)); A.append(lathe([(5.08, .0), (5.08, .3), (5.32, .3), (5.32, 0)], (0, 0, 0), 'y', 'gunmetal', 44, angle=28))
    for i in range(6): t = i / 6 * 2 * math.pi; A.append(screw(math.cos(t) * .2, 5.32, math.sin(t) * .2, .034, .016, 'y', 1))
    # ---------------------------------------------------------------- three prongs that bend in to where the lightning starts
    for a in (90, 210, 330):
        t = math.radians(a); c, s_ = math.cos(t), math.sin(t); P = [(.2, 5.3), (.42, 5.4), (.56, 5.62), (.54, 5.92), (.34, 6.12), (.15, 6.2)]
        A.append(tube([(c * r, y, s_ * r) for r, y in P], .036, 'steel', seg=10, res=7)); A.append(lathe([(5.3, 0), (5.3, .075), (5.36, .07), (5.4, .045), (5.4, 0)], (c * .2, 0, s_ * .2), 'y', 'porcelain', 18, angle=40)); A.append(sphere(.062, (c * .13, 6.21, s_ * .13), 'copper', 18, 10))
    A.append(lathe([(5.3, 0), (5.3, .1), (5.36, .1), (5.42, .062), (5.5, .062), (5.52, .09), (5.55, .09), (5.57, .06), (5.62, .06), (5.64, .08), (5.67, .08), (5.69, .05), (5.7, 0)], (0, 0, 0), 'y', 'porcelain', 26, angle=30)); lit(sphere(.075, (0, 5.76, 0), 'glow', 20, 10), .96)
    lit(hoop(.265, .016, (0, 5.335, 0), 'y', 'glow', 44, 6), .8)
    # ---------------------------------------------------------------- cables from the ball to the coil, clipped to the left side
    A.append(tube([(-.2, -1.3, .16), (-.3, -1.36, .02), (-.36, -1.1, -.2), (-.365, -.4, -.25), (-.355, .6, -.25), (-.35, 1.3, -.22), (-.375, 1.9, -.21), (-.38, 3.0, -.2), (-.37, 3.6, -.12), (-.33, 3.75, -.05)], .042, 'rubber', res=9))
    A.append(tube([(.26, 1.38, .1), (.33, 1.6, .16), (.35, 2.3, .15), (.34, 3.3, .15), (.3, 3.72, .1)], .036, 'accent', res=8))
    for y in (-.62, .28, 1.12): A.append(prism([(y - .035, -.31), (y + .035, -.31), (y + .035, -.18), (y - .035, -.18)], 'x', -.415, -.31, 'gunmetal', .014))
    torch(A, .4, 2.9, -.3, .8); A.append(prism([(.5, -.21), (.37, -.2), (.2, -.14), (.16, -.28), (.3, -.41), (.49, -.4)], 'y', 3.1, 3.24, 'gunmetal', .018))
    # ---------------------------------------------------------------- a round sight
    rail(A, -.42, 1.4, .43); oy, oz = .22, .43; S = lambda pts: [(a + oy, b + oz) for a, b in pts]; cz = oz + .43
    A.append(prism(S([(-.4, -.02), (.46, -.02), (.5, .05), (.42, .11), (-.34, .11), (-.4, .07)]), 'x', -.19, .19, 'optic', .018)); A += [screw(.19 * s, oy + y, oz + .045, .036, .016, 'x', s) for s in (-1, 1) for y in (-.24, .3)]
    hd = lathe([(oy - .1, .285), (oy - .1, .335), (oy - .08, .352), (oy + .22, .352), (oy + .24, .335), (oy + .24, .285), (oy + .2, .276), (oy - .06, .276), (oy - .1, .285)], (0, 0, cz), 'y', 'optic', 52, angle=28); A.append(hd); A.append(prism([(-.13, oz + .08), (.13, oz + .08), (.17, oz + .16), (-.17, oz + .16)][::-1], 'y', oy - .07, oy + .21, 'optic', .02))
    A.append(lathe([(oy - .125, .29), (oy - .125, .322), (oy - .1, .33)], (0, 0, cz), 'y', 'yellow', 52, angle=28))
    for a in (30, 90, 150): t = math.radians(a); A.append(cyl(math.cos(t) * .352, oy + .07, cz + math.sin(t) * .352, .036, .05, 'z', 'gunmetal', 16, bevel=.008, rot=(0, math.pi / 2 - t, 0)))
    scr = ammo_screen(A)
    # ---------------------------------------------------------------- stock: two tubes, a yellow cheek piece and a pad
    A.append(cyl(0, -2.5, -.02, .085, 2.1, 'y', 'black', 26, bevel=.01)); A.append(tube([(0, -1.5, -.38), (0, -2.0, -.46), (0, -3.2, -.86), (0, -3.7, -.95)], .055, 'black')); A.append(round_(prism([(-3.5, .12), (-3.74, .12), (-3.8, .04), (-3.82, -1.08), (-3.6, -1.1), (-3.5, -.9)], 'x', -.15, .15, 'black', 0), .035, 3))
    A.append(prism([(-3.78, .12), (-3.94, .07), (-3.97, -.5), (-3.94, -1.06), (-3.78, -1.1)], 'x', -.19, .19, 'rubber', .045, 3)); A.append(round_(prism([(-1.72, -.2), (-1.72, .1), (-1.82, .16), (-3.28, .16), (-3.42, .08), (-3.42, -.2)], 'x', -.155, .155, 'yellow', 0), .035, 3))
    for i in range(3): A.append(hoop(.1, .02, (0, -1.6 - i * 0.045, -.02), 'y', 'copper', 24, 8)) if i < 2 else None
    # ---------------------------------------------------------------- the battery that goes in from below
    L, R = mag_sides(.32); mb = prism(L + R[::-1], 'x', -.165, .165, 'mag', 0); mg = [round_(mb, .03, 3)]; e, f_ = L[4], R[4]
    def along(k): j = min(3, int(k)); f = k - j; l, r = (tuple(P[j][q] + (P[j + 1][q] - P[j][q]) * f for q in (0, 1)) for P in (L, R)); return (l[0] + r[0]) / 2, (l[1] + r[1]) / 2, math.atan2(r[1] - l[1], r[0] - l[0])
    for k in (1.05, 3.5):
        cy, cz_, an = along(k); q = prism([(-.35, -.07), (.35, -.07), (.35, .07), (-.35, .07)], 'x', -.182, .182, 'yellow', .016); q.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); mg.append(q)
    for i in range(6):
        cy, cz_, an = along(1.36 + i * .36)
        for s in (-1, 1): b = prism(rounded(.12, .075, .03, 3, cx=.12), 'x', *sorted((.14 * s, .172 * s)), 'glow', .004, 1); b.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); b['at'] = 1 - i / 6; M.append(b)
    for s in (-1, 1):
        for i in range(5): cy, cz_, an = along(1.36 + i * .44); q = box(0, 0, 0, .05, .3, .06, 'rubber', .014); q.data.transform(Matrix.Translation((.165 * s, cy, cz_)) @ Matrix.Rotation(an, 4, 'X') @ Matrix.Translation((0, -.12, 0))); mg.append(q)
    mg.append(prism([(e[0] - .05, e[1] + .1), (e[0] - .06, e[1] - .1), (f_[0] + .04, f_[1] - .14), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .1)], 'x', -.205, .205, 'black', .035, 3))
    for s in (-1, 1): mg.append(box(.1 * s, .62, -.6, .05, .36, .16, 'copper', .01))
    def lamps(parts, name):      # lit pieces carry their place in the charge as their picture coordinate
        for o in parts:
            for l_ in list(o.data.uv_layers): o.data.uv_layers.remove(l_)
            uv = o.data.uv_layers.new(name='UVMap'); [setattr(d, 'uv', (o['at'], .5)) for d in uv.data]
        return join(parts, name)
    ball = sphere(BR, BALL, 'glass', 40, 22); ball.name = 'ball'
    return dict(body=join(A, 'body'), trigger=trigger(), mag=join(mg, 'mag'), glow=lamps(G, 'glow'), magglow=lamps(M, 'magglow'), ball=ball, glass=pane(.55, .55, .274, oy + .1, cz, tilt=0), screen=scr)
SIGHT, MUZZLE = .86, (0, 6.2, 0)

if __name__ == '__main__':
    from preview import *
    COL.update(yellow=(.68, .36, .02, 0, .45), porcelain=(.16, .045, .018, 0, .12), copper=(.6, .27, .12, 1, .3), coil=(.6, .27, .12, 1, .35), dial=(.75, .73, .66, 0, .5), brass=(.6, .4, .15, 1, .3), accent=(.7, .05, .03, 0, .4), glow=(.5, .45, 1., 0, .3)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/arcgun_geo.blend'); simple(); studio()
    m = bpy.data.materials['glow']; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Emission Color'].default_value = (.45, .4, 1., 1); b.inputs['Emission Strength'].default_value = 6
    shots('ag', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

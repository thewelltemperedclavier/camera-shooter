# The gravity gun: a small black hole held between three claws. Dark plum shell, titanium frames, rings of pink light, and a spinning cage in a round window.
import sys; from parts import *
from arcgun import hoop, sphere
CORE, CR = (0, .34, -.03), .27          # the cage in the window: its middle, and how big it is

def claw(a, mat='hull'):
    # one claw, built lying above the barrel and then turned round it: thick where it starts, and pointed
    out = [(4.16, .2), (4.3, .36), (4.62, .55), (5.0, .66), (5.4, .67), (5.8, .55), (6.08, .36), (6.24, .17)]; inn = [(6.2, .14), (6.0, .25), (5.72, .41), (5.38, .51), (5.0, .5), (4.72, .4), (4.5, .24), (4.4, .1)]
    o = prism(out + inn, 'x', -.085, .085, mat, 0); big = prism([(4.0, .0), (4.9, .0), (4.9, 1.), (4.0, 1.)], 'x', .05, .2, mat, 0); round_(o, .03, 3, 40); drop(big)
    strip = prism([(y - .012, r - .016) for y, r in inn[1:6]] + [(y, r + .03) for y, r in inn[1:6]][::-1], 'x', -.03, .03, 'glow', 0); cap = prism([(4.3, .33), (4.62, .52), (4.96, .635), (4.96, .7), (4.6, .61), (4.26, .42)], 'x', -.1, .1, 'titan', .016)
    bolts = [screw(.1 * s, y, r, .026, .012, 'x', s) for s in (-1, 1) for y, r in ((4.48, .46), (4.84, .62))]; M = Matrix.Rotation(-math.radians(a - 90), 4, 'Y')
    for q in [o, strip, cap] + bolts: q.data.transform(M)
    return [o, cap] + bolts, strip

def build():
    A, G, M = [], [], []; x2 = lambda s, a, b: sorted((a * s, b * s))
    def lit(o, at, to=G): o['at'] = at; to.append(o)
    # ---------------------------------------------------------------- the shell, smooth and sloping, with a round window through it
    sec = [(-.21, -.36), (.21, -.36), (.31, -.2), (.315, .05), (.2, .27), (-.2, .27), (-.315, .05), (-.31, -.2)]
    up = prism(sec[::-1], 'y', -1.5, 1.38, 'hull', 0); cut(up, prism([(-1.7, .0), (-1.7, .5), (-1.3, .5)], 'x', -1, 1, 'hull', 0)); cut(up, prism([(1.02, .5), (1.6, .5), (1.6, .05)], 'x', -1, 1, 'hull', 0))
    cut(up, cyl(CORE[0], CORE[1], CORE[2], CR + .03, 2, 'x', 'dark', 44))
    for s in (-1, 1):
        cut(up, prism([(-1.34, -.2), (-1.2, .08), (-.34, .08), (-.16, -.2)], 'x', *x2(s, .285, .6), 'hull', 0))
        for i in range(3): cut(up, prism([(-1.0 + i * .17, -.16), (-.92 + i * .17, -.16), (-.85 + i * .17, .03), (-.93 + i * .17, .03)], 'x', *x2(s, .25, .6), 'black', 0))
    A.append(round_(up, .03, 3)); A.append(round_(prism([(-1.46, -.3), (1.24, -.3), (1.26, -.82), (.2, -.88), (.08, -.7), (-1.0, -.7), (-1.3, -.62), (-1.46, -.48)], 'x', -.218, .218, 'black', 0), .03, 2))
    A.append(prism([(1.06, -.62), (1.25, -.62), (1.27, -.94), (.16, -1.01), (.15, -.85), (1.06, -.81)], 'x', -.275, .275, 'titan', .035)); grip(A, 'grip', 'titan', 'black')
    for s in (-1, 1):
        for y, z in ((-.33, -.55), (-.72, -.55), (1.02, -.52), (.42, -.58)): A.append(screw(.219 * s, y, z, .036, .02, 'x', s, 'steel', .42))
        for y, z in ((-1.38, -.25), (1.24, -.1), (1.24, -.27), (-.06, .1)): A.append(screw(.316 * s, y, z, .03, .014, 'x', s))
        # the window's frame, and what turns inside of it
        A.append(lathe([(.27 * s, CR + .01), (.27 * s, CR + .07), (.33 * s, CR + .07), (.35 * s, CR + .05), (.35 * s, CR + .02), (.33 * s, CR)], (0, CORE[1], CORE[2]), 'x', 'titan', 52, angle=30))
        for i in range(8): t = math.radians(22.5 + 45 * i); A.append(screw(.349 * s, CORE[1] + math.cos(t) * (CR + .038), CORE[2] + math.sin(t) * (CR + .038), .017, .01, 'x', s))
        lit(hoop(CR - .035, .014, (.245 * s, CORE[1], CORE[2]), 'x', 'glow', 44, 6), .14)
    A.append(hoop(.19, .022, CORE, 'x', 'titan', 44, 8)); r = hoop(.15, .018, (0, 0, 0), 'z', 'titan', 40, 8); r.data.transform(Matrix.Translation(CORE) @ Matrix.Rotation(.5, 4, 'X') @ Matrix.Rotation(.35, 4, 'Y')); A.append(r); lit(sphere(.085, CORE, 'glow', 22, 12), .05)
    for a in (35, 155, 275): t = math.radians(a); A.append(tube([(0, CORE[1] + math.cos(t) * .19, CORE[2] + math.sin(t) * .19), (0, CORE[1] + math.cos(t) * .31, CORE[2] + math.sin(t) * .31)], .016, 'steel'))
    # ---------------------------------------------------------------- fore-end: three frames over a dark tube, and rings of light between them
    fe = prism(OCT[::-1], 'y', 1.52, 3.62, 'black', 0); cut(fe, prism([(-.15, .1), (.15, .1), (.15, .4), (-.15, .4)][::-1], 'y', 1.66, 3.52, 'black', 0))
    for s in (-1, 1): cut(fe, prism([(1.74, -.16), (1.74, .05), (3.3, .05), (3.42, -.04), (3.42, -.16)], 'x', *x2(s, .285, .6), 'rubber', 0))
    A.append(round_(fe, .024, 3)); A.append(cyl(0, 2.6, .13, .075, 2.1, 'y', 'titan', 22))
    for i in range(5): y = 1.86 + i * .37; lit(hoop(.095, .018, (0, y, .13), 'y', 'glow', 26, 6), .2 + i * .1)
    for i in range(4): y = 2.045 + i * .37; A.append(prism([(-.148, .12), (.148, .12), (.148, .2), (.1, .25), (-.1, .25), (-.148, .2)][::-1], 'y', y - .055, y + .055, 'hull', .014))
    for s in (-1, 1):
        for i in range(8): A.append(prism([(1.81 + i * .19, -.14), (1.91 + i * .19, -.14), (1.95 + i * .19, .035), (1.85 + i * .19, .035)], 'x', *x2(s, .283, .306), 'rubber', .014))
    A.append(prism(scaled(OCT, 1.07)[::-1], 'y', 1.36, 1.56, 'titan', .018, holes=[scaled(OCT, .7)])); A.append(prism(scaled(OCT, 1.09)[::-1], 'y', 3.56, 3.76, 'titan', .018, holes=[scaled(OCT, .6)]))
    # ---------------------------------------------------------------- the neck: plates and light in turns, narrowing to the cup the black hole sits in front of
    nk = [(3.74, 0), (3.74, .3)]
    for i in range(3): y = 3.78 + i * .15; R = .385 - i * .035; nk += [(y, .28), (y + .012, R - .012), (y + .03, R), (y + .07, R), (y + .088, R - .012), (y + .1, .28)]; lit(hoop(.285, .018, (0, y + .125, 0), 'y', 'glow', 44, 6), .72 + i * .06) if i < 2 else None
    A.append(lathe(nk + [(4.2, .26), (4.34, .3), (4.5, .24), (4.56, .2), (4.52, .15), (4.42, .1), (4.38, 0)], (0, 0, 0), 'y', 'titan', 52, angle=28)); lit(sphere(.07, (0, 4.42, 0), 'glow', 20, 10), .9)
    for a in (90, 210, 330): solid, strip = claw(a); A += solid; lit(strip, .96)
    for a in (30, 150, 270): t = math.radians(a); A.append(tube([(math.cos(t) * .3, 4.1, math.sin(t) * .3), (math.cos(t) * .44, 4.32, math.sin(t) * .44), (math.cos(t) * .47, 4.56, math.sin(t) * .47)], .03, 'copper', res=6)); A.append(sphere(.045, (math.cos(t) * .47, 4.59, math.sin(t) * .47), 'steel', 14, 8))
    # a cable, and the light under it
    A.append(tube([(.2, 1.2, .1), (.35, 1.42, .17), (.355, 2.2, .14), (.355, 3.2, .14), (.34, 3.62, .1), (.28, 3.82, .05)], .036, 'rubber', res=8)); torch(A, -.42, 2.9, -.3, .8); A.append(prism([(-.52, -.21), (-.39, -.2), (-.2, -.14), (-.16, -.28), (-.32, -.41), (-.51, -.4)][::-1], 'y', 3.1, 3.24, 'gunmetal', .018))
    # ---------------------------------------------------------------- the sight: an open hook, one side of it missing
    rail(A, -.34, .98, .42); A.append(prism([(-.11, .2), (.11, .2), (.11, .33), (-.11, .33)][::-1], 'y', -.36, 1.0, 'black', .01)); oy, oz = .22, .42; S = lambda pts: [(a + oy, b + oz) for a, b in pts]; cz = oz + .45
    A.append(prism(S([(-.4, -.02), (.46, -.02), (.5, .05), (.42, .11), (-.34, .11), (-.4, .07)]), 'x', -.19, .19, 'optic', .018)); A += [screw(.19 * s, oy + y, oz + .045, .036, .016, 'x', s) for s in (-1, 1) for y in (-.24, .3)]
    hd = prism(rounded(.72, .68, .3, 9, 0, cz), 'y', oy - .04, oy + .26, 'hull', 0); cut(hd, prism(rounded(.57, .53, .235, 9, 0, cz), 'y', -3, 3, 'optic', 0)); cut(hd, prism(S([(.1, .5), (.6, .5), (.6, .95), (-.08, .95)]), 'x', -1, 1, 'hull', 0)); A.append(round_(hd, .018, 3, 25)); A.append(prism([(-.15, oz + .08), (.15, oz + .08), (.2, oz + .15), (-.2, oz + .15)][::-1], 'y', oy - .03, oy + .2, 'optic', .02))
    A.append(prism(rounded(.61, .57, .25, 9, 0, cz), 'y', oy - .065, oy - .03, 'titan', .008, holes=[rounded(.55, .51, .225, 9, 0, cz)]))
    for s in (-1, 1): A.append(cyl(.365 * s, oy + .1, cz, .055, .04, 'x', 'titan', 22, bevel=.01))
    scr = ammo_screen(A)
    # ---------------------------------------------------------------- stock: two bows that meet at the shoulder
    A.append(tube([(0, -1.4, .0), (0, -1.9, .02), (0, -2.9, .04), (0, -3.5, .02), (0, -3.72, -.12)], .085, 'titan', seg=14, res=8)); A.append(tube([(0, -1.4, -.4), (0, -1.9, -.52), (0, -2.9, -.86), (0, -3.5, -1.0), (0, -3.72, -.94)], .065, 'titan', seg=12, res=8))
    A.append(round_(prism([(-2.16, .16), (-3.42, .18), (-3.5, .12), (-3.46, -.1), (-3.3, -.18), (-2.3, -.14), (-2.1, -.02)], 'x', -.14, .14, 'hull', 0), .035, 3)); A.append(round_(prism([(-3.54, .12), (-3.74, .1), (-3.8, -.02), (-3.82, -1.02), (-3.62, -1.06), (-3.56, -.6)], 'x', -.15, .15, 'hull', 0), .035, 3)); A.append(prism([(-3.77, .09), (-3.92, .05), (-3.95, -.5), (-3.92, -1.0), (-3.77, -1.04)], 'x', -.19, .19, 'rubber', .045, 3))
    A.append(prism([(-1.56, .06), (-1.46, .12), (-1.46, -.5), (-1.56, -.46)], 'x', -.22, .22, 'titan', .025))
    # ---------------------------------------------------------------- the canister: glass between two caps, something dark turning in it
    L, R = mag_sides(.31); mb = prism(L + R[::-1], 'x', -.165, .165, 'mag', 0); mg = [round_(mb, .05, 4)]; e, f_ = L[4], R[4]
    def along(k): j = min(3, int(k)); f = k - j; l, r = (tuple(P[j][q] + (P[j + 1][q] - P[j][q]) * f for q in (0, 1)) for P in (L, R)); return (l[0] + r[0]) / 2, (l[1] + r[1]) / 2, math.atan2(r[1] - l[1], r[0] - l[0])
    for k, c in ((.9, 'titan'), (2.2, 'titan'), (3.5, 'titan')):
        cy, cz_, an = along(k); q = prism([(-.335, -.06), (.335, -.06), (.335, .06), (-.335, .06)], 'x', -.184, .184, c, .018); q.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); mg.append(q)
    for j, k in enumerate((1.55, 2.86)):
        cy, cz_, an = along(k); T = Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')
        for s in (-1, 1):
            for rr, at in ((.115, .25), (.06, .1)): b = hoop(rr, .013, (.168 * s, 0, 0), 'x', 'glow', 30, 6); b.data.transform(T); lit(b, at + j * .5, M)
    mg.append(prism([(e[0] - .05, e[1] + .1), (e[0] - .06, e[1] - .1), (f_[0] + .04, f_[1] - .14), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .1)], 'x', -.205, .205, 'black', .035, 3))
    def lamps(parts, name):      # lit pieces carry their place in the charge as their picture coordinate
        for o in parts:
            for l_ in list(o.data.uv_layers): o.data.uv_layers.remove(l_)
            uv = o.data.uv_layers.new(name='UVMap'); [setattr(d, 'uv', (o['at'], .5)) for d in uv.data]
        return join(parts, name)
    hole = sphere(.21, (0, 5.3, 0), 'hole', 32, 18); hole.name = 'ball'
    return dict(body=join(A, 'body'), trigger=trigger(), mag=join(mg, 'mag'), glow=lamps(G, 'glow'), magglow=lamps(M, 'magglow'), ball=hole, glass=pane(.55, .51, .22, oy + .08, cz, tilt=0), screen=scr)
SIGHT, MUZZLE = .87, (0, 5.3, 0)

if __name__ == '__main__':
    from preview import *
    COL.update(hull=(.075, .03, .085, .15, .32), titan=(.5, .47, .46, 1, .3), copper=(.6, .27, .12, 1, .3), glow=(1., .3, .75, 0, .3), hole=(.0, .0, .0, 0, .05)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/gravgun_geo.blend'); simple(); studio()
    m = bpy.data.materials['glow']; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Emission Color'].default_value = (1., .25, .7, 1); b.inputs['Emission Strength'].default_value = 5
    shots('gg', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

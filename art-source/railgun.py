# The rail gun: two long rails through five coils, white ceramic shells over a dark core, and light that shows how charged it is.
import sys; from parts import *

def build():
    A, G, M = [], [], []                 # A: solid. G: lit strips, each with its place along the gun. M: lit bars on the battery
    def lit(o, at): o['at'] = at; G.append(o)
    # ---------------------------------------------------------------- dark core
    core = prism([(-.17, .24), (.17, .24), (.235, .16), (.235, -.36), (-.235, -.36), (-.235, .16)][::-1], 'y', -1.5, 1.5, 'black', 0); cut(core, prism([(-1.7, -.02), (-1.7, .4), (-1.4, .4)], 'x', -1, 1, 'black', 0)); A.append(round_(core, .02, 2))
    A.append(round_(prism([(-1.46, -.3), (1.16, -.3), (1.2, -.84), (.22, -.9), (.09, -.7), (-1.0, -.7), (-1.3, -.62), (-1.46, -.48)], 'x', -.215, .215, 'black', 0), .03, 2))
    A.append(prism([(1.06, -.64), (1.24, -.64), (1.26, -.95), (.16, -1.02), (.15, -.86), (1.06, -.82)], 'x', -.275, .275, 'ceramic', .035))                                    # well
    for y, z in ((-.33, -.55), (-.72, -.55), (.98, -.52), (.42, -.55)):
        for s in (-1, 1): A.append(screw(.216 * s, y, z, .036, .02, 'x', s, 'steel', .42))
    grip(A, 'grip', 'ceramic', 'black'); A.append(prism([(-.06, -.36), (.1, -.36), (.12, -.5), (.06, -.62), (-.02, -.62), (-.07, -.5)], 'x', -.275, .275, 'gunmetal', .016))
    # ---------------------------------------------------------------- ceramic side shells in three pieces with lit seams between them
    def shell_l():
        out = []
        for pts in ([(-1.44, -.26), (-1.44, .06), (-1.28, .2), (-.62, .2), (-.86, -.26)], [(-.76, -.26), (-.52, .2), (.5, .2), (.26, -.26)], [(.36, -.26), (.6, .2), (1.18, .2), (1.4, .02), (1.4, -.26)]):
            p = prism(pts, 'x', .2, .325, 'ceramic', 0); out.append(p)
        cut(out[0], prism(rounded(.34, .13, .05, 4, cx=-1.12, cy=-.06), 'x', .285, .6, 'black', 0))
        for i in range(4): cut(out[1], prism([(-.4 + i * .13, -.16), (-.35 + i * .13, -.16), (-.27 + i * .13, .08), (-.32 + i * .13, .08)], 'x', .285, .6, 'black', 0))
        cut(out[2], prism(rounded(.42, .16, .07, 5, cx=.98, cy=-.04), 'x', .27, .6, 'black', 0))
        return [round_(o, .028, 3) for o in out]
    for s in (-1, 1):
        for o in shell_l(): A.append(o if s > 0 else flip(o))
        for y in (-1.36, 1.3): A.append(screw(.326 * s, y, -.17, .034, .014, 'x', s))
        for a, at in ((-.80, .06), (.32, .2)):
            q = prism([(a - .035, -.23), (a + .205, .185), (a + .245, .185), (a + .005, -.23)], 'x', .24, .292, 'glow', .004, 1); lit(q if s > 0 else flip(q), at)
        q = prism(rounded(.32, .05, .024, 4, cx=.98, cy=-.04), 'x', .268, .285, 'glow', 0); lit(q if s > 0 else flip(q), .28)
    # ---------------------------------------------------------------- three charge cells at the back, the first thing the player sees
    A.append(prism([(-.33, .2), (.33, .2), (.33, .27), (.27, .33), (-.27, .33), (-.33, .27)][::-1], 'y', -1.36, -.52, 'black', .015))
    for i, x in enumerate((-.2, 0, .2)):
        lit(cyl(x, -.94, .375, .062, .56, 'y', 'glow', 20), .02 + i * .02)
        for y in (-1.27, -.6): A.append(lathe([(y - .07, 0), (y - .07, .07), (y - .05, .088), (y + .05, .088), (y + .07, .07), (y + .07, 0)], (x, 0, .375), 'y', 'steel', 22, angle=25))
        for k in range(3): A.append(lathe([(-.012, .064), (-.012, .08), (.012, .08), (.012, .064)], (x, -1.12 + k * .17, .375), 'y', 'gunmetal', 20))
    A.append(prism([(-.31, .3), (.31, .3), (.31, .42), (.24, .475), (-.24, .475), (-.31, .42)][::-1], 'y', -1.42, -1.33, 'ceramic', .02)); A.append(prism([(-.31, .3), (.31, .3), (.31, .42), (.24, .475), (-.24, .475), (-.31, .42)][::-1], 'y', -.54, -.45, 'ceramic', .02))
    for x in (-.1, .1): A.append(tube([(x, -1.4, .2), (x, -1.52, .22), (x * 1.4, -1.56, .05), (x * 1.6, -1.5, -.12)], .026, 'rubber'))
    # ---------------------------------------------------------------- fore-end with a lit channel along its top
    fe = prism(OCT[::-1], 'y', 1.52, 3.78, 'ceramic', 0); cut(fe, prism([(-.085, .13), (.085, .13), (.11, .4), (-.11, .4)][::-1], 'y', 1, 4, 'black', 0))
    for s in (-1, 1):
        cut(fe, prism([(1.72, -.16), (1.72, .06), (3.3, .06), (3.44, -.04), (3.44, -.16)], 'x', *sorted((.285 * s, .6 * s)), 'rubber', 0))
        c = place(prism(rounded(1.9, .15, .06, 4), 'z', -.1, .1, 'rubber', 0), (0, 0, 0), (0, 0, math.pi / 2)); place(c, (.225 * s, 2.62, -.285), (0, s * -.785, 0)); c.data.transform(Matrix.Translation((.065 * s, 0, -.065))); cut(fe, c)
    A.append(round_(fe, .02, 2)); lit(box(0, 2.66, .15, .1, 2.0, .05, 'glow', .004, 1), .34)
    for i in range(6): A.append(prism([(-.1, .13), (.1, .13), (.1, .215), (-.1, .215)][::-1], 'y', 1.83 + i * .33, 1.87 + i * .33, 'gunmetal', .008))
    for s in (-1, 1):
        for i in range(9): A.append(prism([(1.8 + i * .17, -.14), (1.86 + i * .17, -.14), (1.86 + i * .17, .04), (1.8 + i * .17, .04)], 'x', *sorted((.283 * s, .305 * s)), 'rubber', .01))
    A.append(prism(scaled(OCT, 1.05)[::-1], 'y', 1.46, 1.6, 'black', .015, holes=[scaled(OCT, .7)])); A.append(prism(scaled(OCT, 1.05)[::-1], 'y', 3.7, 3.84, 'black', .015, holes=[scaled(OCT, .6)]))
    # ---------------------------------------------------------------- two rails with copper faces, through five coils
    for s in (-1, 1):
        r = prism([(3.7, -.17), (3.7, .17), (6.5, .17), (6.98, .05), (6.98, -.05), (6.5, -.17)], 'x', *sorted((.085 * s, .235 * s)), 'gunmetal', 0)
        for i in range(5): cut(r, prism(rounded(.3, .07, .034, 4, cx=4.3 + i * .55, cy=0), 'x', *sorted((.215 * s, .5 * s)), 'black', 0))
        A.append(round_(r, .022, 2)); A.append(box(.07 * s, 5.3, 0, .032, 3.1, .24, 'copper', .008))
    A.append(box(0, 5.0, -.2, .3, 2.5, .07, 'black', .015))
    hole = chamfer_rect(.52, .41, .06)
    for i in range(5):
        y = 4.12 + i * .55; sc = 1 - i * .035; ow, oh = .86 * sc, .72 * sc
        for a in (-.15, .09): A.append(prism(chamfer_rect(ow, oh, .17 * sc)[::-1], 'y', y + a, y + a + .06, 'ceramic', .014, holes=[hole]))
        A.append(prism(chamfer_rect(ow - .1, oh - .1, .14 * sc)[::-1], 'y', y - .1, y + .1, 'coil', .0, holes=[hole]))
        for k in range(5): A.append(prism(chamfer_rect(ow - .072, oh - .072, .15 * sc)[::-1], 'y', y - .078 + k * .037, y - .052 + k * .037, 'coil', .006, 1, holes=[chamfer_rect(ow - .14, oh - .14, .13 * sc)]))
        lit(prism(chamfer_rect(ow - .02, oh - .02, .165 * sc)[::-1], 'y', y + .15, y + .172, 'glow', 0, holes=[hole]), .46 + i * .12)
        A.append(prism([(y - .2, -.3), (y + .2, -.3), (y + .14, -.41 * sc), (y - .14, -.41 * sc)], 'x', -.1, .1, 'black', .012))
        for s in (-1, 1): A.append(screw((ow / 2 + .0) * s, y - .12, 0, .03, .012, 'x', s))
    lit(box(0, 6.72, 0, .11, .16, .07, 'glow', .01, 1), 1.)
    A.append(tube([(.0, 3.8, -.3), (.0, 4.0, -.42), (0, 4.6, -.44), (0, 5.6, -.42), (0, 6.35, -.3), (0, 6.4, -.2)], .03, 'rubber', res=8))
    torch(A, -.38, 3.0, -.36, .8); A.append(prism([(-.49, -.27), (-.36, -.26), (-.2, -.2), (-.16, -.32), (-.3, -.47), (-.48, -.46)][::-1], 'y', 3.2, 3.34, 'gunmetal', .018))
    # ---------------------------------------------------------------- long sight, open right through
    rail(A, -.36, 1.4, .43); oy, oz = .28, .43; S = lambda pts: [(a + oy, b + oz) for a, b in pts]
    A.append(prism(S([(-.52, .0), (.7, .0), (.74, .07), (.68, .14), (-.46, .14), (-.52, .09)]), 'x', -.2, .2, 'optic', .02))
    for s in (-1, 1): A.append(prism(S([(-.4, -.1), (.58, -.1), (.58, .05), (-.4, .05)]), 'x', *sorted((.165 * s, .215 * s)), 'black', .012)); A += [screw(.215 * s, oy + y, oz - .02, .042, .018, 'x', s) for y in (-.24, .1, .44)]
    cz = oz + .43; hd = prism(chamfer_rect(.72, .62, .13, 0, cz)[::-1], 'y', oy - .5, oy + .72, 'optic', 0); cut(hd, prism(chamfer_rect(.56, .46, .08, 0, cz), 'y', -3, 3, 'dark', 0))
    cut(hd, prism(S([(.3, .8), (.9, .4), (.9, .9)]), 'x', -1, 1, 'optic', 0))
    for s in (-1, 1):
        for i in range(3): cut(hd, prism([(a + i * .2, b) for a, b in S([(-.3, .3), (-.2, .3), (-.12, .56), (-.22, .56)])], 'x', *sorted((.33 * s, .6 * s)), 'optic', 0))
    A.append(round_(hd, .02, 3, 25)); A.append(prism(chamfer_rect(.8, .7, .15, 0, cz)[::-1], 'y', oy - .56, oy - .44, 'ceramic', .02, holes=[chamfer_rect(.58, .48, .08, 0, cz)]))
    pl = prism(S([(-.3, .7), (.24, .7), (.18, .8), (-.24, .8)]), 'x', -.17, .17, 'ceramic', .02); A.append(pl); lit(box(0, oy - .03, oz + .803, .2, .05, .012, 'glow', 0), .1)
    kn = lathe([(0, 0), (0, .09), (.02, .105), (.08, .105), (.1, .09), (.1, 0)], (0, 0, 0), 'x', 'gunmetal', 28, angle=25); A.append(dup(kn, (.355, oy + .1, cz))); A.append(place(flip(kn), (-.355, oy + .1, cz)))
    scr = ammo_screen(A)
    # ---------------------------------------------------------------- open stock
    st = prism([(-1.5, .1), (-3.72, .16), (-3.86, .06), (-3.86, -1.08), (-3.56, -1.14), (-3.3, -.98), (-2.1, -.5), (-1.5, -.44)], 'x', -.17, .17, 'ceramic', 0, holes=[[(-2.0, -.12), (-3.5, -.12), (-3.52, -.84), (-3.32, -.8), (-2.2, -.38)]]); A.append(round_(st, .035, 3))
    A.append(prism([(-3.83, .12), (-3.98, .08), (-4.0, -.5), (-3.97, -1.04), (-3.8, -1.08)], 'x', -.19, .19, 'rubber', .045, 3)); A.append(prism([(-2.5, .12), (-3.5, .15), (-3.5, .24), (-2.6, .22)], 'x', -.15, .15, 'rubber', .03)); A.append(cyl(0, -2.5, -.2, .07, .9, 'y', 'copper', 20))
    # ---------------------------------------------------------------- the battery that goes in from below
    L, R = mag_sides(.32); mb = prism(L + R[::-1], 'x', -.165, .165, 'mag', 0)
    for s in (-1, 1): cut(mb, prism(between(L, R, .16)[1:5] + between(L, R, .84)[1:5][::-1], 'x', *sorted((.145 * s, .5 * s)), 'mag', 0))
    mg = [round_(mb, .03, 3)]; e, f_ = L[4], R[4]
    for i in range(5):
        k = 1.12 + i * .56; j = min(3, int(k)); f = k - j; l, r = (tuple(P[j][q] + (P[j + 1][q] - P[j][q]) * f for q in (0, 1)) for P in (L, R)); an = math.atan2(r[1] - l[1], r[0] - l[0]); cy, cz_ = (l[0] + r[0]) / 2, (l[1] + r[1]) / 2
        for s in (-1, 1): b = prism(rounded(.36, .1, .03, 3), 'x', *sorted((.14 * s, .158 * s)), 'glow', .004, 1); place(b, (0, 0, 0)); b.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); b['at'] = 1 - i * .2; M.append(b)
    mg.append(prism([(e[0] - .05, e[1] + .1), (e[0] - .06, e[1] - .1), (f_[0] + .04, f_[1] - .14), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .1)], 'x', -.205, .205, 'ceramic', .035, 3))
    for s in (-1, 1): mg.append(box(.1 * s, .62, -.6, .05, .36, .16, 'copper', .01))
    # lit pieces carry their place in the charge as their picture coordinate
    def lamps(parts, name):
        for o in parts:
            for l_ in list(o.data.uv_layers): o.data.uv_layers.remove(l_)
            uv = o.data.uv_layers.new(name='UVMap'); [setattr(d, 'uv', (o['at'], .5)) for d in uv.data]
        return join(parts, name)
    return dict(body=join(A, 'body'), trigger=trigger(), mag=join(mg, 'mag'), glow=lamps(G, 'glow'), magglow=lamps(M, 'magglow'), glass=pane(.56, .46, .08, oy + .3, cz, tilt=0), glass2=pane(.56, .46, .08, oy - .42, cz, 'glass2', tilt=0), screen=scr)
SIGHT, MUZZLE = .86, (0, 7.05, 0)

if __name__ == '__main__':
    from preview import *
    COL.update(ceramic=(.6, .59, .56, 0, .42), coil=(.55, .24, .11, 1, .35), glow=(.1, .9, .8, 0, .3)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/railgun_geo.blend'); simple(); studio()
    m = bpy.data.materials['glow']; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Emission Color'].default_value = (.1, .9, .75, 1); b.inputs['Emission Strength'].default_value = 5
    shots('rg', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

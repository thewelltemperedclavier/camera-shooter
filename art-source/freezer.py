# The freeze gun: a steel tank of something very cold, wrapped in frost, with a hand wheel, a gauge, a finned pipe and a wide nozzle grown over with ice.
import sys, random; from parts import *
from arcgun import sphere, hoop
TZ, TR = -.02, .3          # the tank: how high its middle sits, and how big it is

def crystal(at, way, l, r, mat='ice', rnd=random):
    # a six-sided ice needle, a little bent out of true
    o = lathe([(-.06, 0), (-.06, r * .8), (l * .1, r), (l * .62, r * .8), (l, 0)], (0, 0, 0), 'y', mat, 6, angle=10); d = Vector(way).normalized(); o.data.transform(Matrix.Translation(at) @ Vector((0, 1, 0)).rotation_difference(d).to_matrix().to_4x4() @ Matrix.Rotation(rnd.random() * 6, 4, 'Y')); return o

def build():
    A, G, M, I, S_ = [], [], [], [], []; rnd = random.Random(7)      # A: solid. G: lit pieces. M: lit bars on the canister. I: clear ice. S_: the level of the tank
    def lit(o, at, to=G): o['at'] = at; to.append(o)
    # ---------------------------------------------------------------- the tank, lying where a receiver would be, with a domed end towards the player
    prof = [(-1.5 + (1 - math.cos(math.radians(a))) * .19, math.sin(math.radians(a)) * TR) for a in range(0, 91, 9)] + [(1.2, TR), (1.26, TR - .015), (1.3, TR - .06), (1.3, 0)]
    A.append(lathe(prof, (0, 0, TZ), 'y', 'tank', 56, angle=32))
    for y in (-1.12, -.1, .94):      # straps
        A.append(lathe([(y - .062, TR - .01), (y - .062, TR + .018), (y - .05, TR + .026), (y + .05, TR + .026), (y + .062, TR + .018), (y + .062, TR - .01)], (0, 0, TZ), 'y', 'blue', 56, angle=30))
        for s in (-1, 1): A.append(box((TR + .02) * s, y, TZ + .02, .07, .17, .13, 'gunmetal', .016)); A.append(screw((TR + .055) * s, y, TZ + .02, .034, .014, 'x', s))
    A.append(lathe([(-1.54, 0), (-1.54, .06), (-1.52, .075), (-1.47, .075), (-1.46, 0)], (0, 0, TZ), 'y', 'gunmetal', 28, angle=30))
    # a white shell under it, the frame, the grip
    for s in (-1, 1):
        x = lambda a, b: sorted((a * s, b * s)); sh = prism([(-1.4, -.34), (-1.4, -.12), (-1.24, -.02), (-1.02, -.02), (-.92, -.12), (-.3, -.12), (-.2, -.02), (.0, -.02), (.1, -.12), (.74, -.12), (.84, -.02), (1.22, -.02), (1.38, -.14), (1.38, -.34)], 'x', *x(.18, .345), 'white', 0)
        for i in range(3): cut(sh, prism(rounded(.05, .13, .024, 4, cx=.32 + i * .1, cy=-.235), 'x', *x(.31, .6), 'black', 0))
        A.append(round_(sh, .03, 3))
        for y, z in ((-1.3, -.24), (1.28, -.24), (-.1, -.27), (.84, -.27), (-1.02, -.27)): A.append(screw(.346 * s, y, z, .034, .016, 'x', s))
        for y, z in ((-.33, -.55), (-.72, -.55), (1.0, -.52), (.42, -.55)): A.append(screw(.216 * s, y, z, .036, .02, 'x', s, 'steel', .42))
    A.append(round_(prism([(-1.46, -.3), (1.18, -.3), (1.22, -.84), (.2, -.9), (.08, -.7), (-1.0, -.7), (-1.3, -.62), (-1.46, -.48)], 'x', -.215, .215, 'black', 0), .03, 2))
    A.append(prism([(1.06, -.64), (1.24, -.64), (1.26, -.95), (.16, -1.02), (.15, -.86), (1.06, -.82)], 'x', -.275, .275, 'white', .035)); grip(A, 'grip', 'blue', 'black')
    # ---------------------------------------------------------------- on top at the back: the gauge that faces the player, and the hand wheel of the valve
    m = Matrix.Translation((.1, -1.18, .42)) @ Matrix.Rotation(-.5, 4, 'X')
    def on_dial(o): o.data.transform(m); A.append(o)
    A.append(cyl(.1, -1.1, .29, .05, .2, 'z', 'brass', 20)); A.append(cyl(.1, -1.1, .27, .075, .06, 'z', 'brass', 6, bevel=.01))
    on_dial(lathe([(-.02, 0), (-.02, .13), (.0, .145), (.1, .145), (.12, .125), (.12, 0)], (0, 0, 0), 'y', 'steel', 36, angle=30)); on_dial(lathe([(-.012, .11), (-.036, .118), (-.036, .14), (.02, .148)], (0, 0, 0), 'y', 'steel', 36, angle=30)); on_dial(lathe([(-.024, 0), (-.024, .112)], (0, 0, 0), 'y', 'dial', 36))
    nd = prism([(-.008, -.025), (.008, -.025), (.004, .092), (-.004, .092)], 'y', -.034, -.03, 'accent', 0); nd.data.transform(Matrix.Rotation(-1.9, 4, 'Y')); on_dial(nd); on_dial(cyl(0, -.03, 0, .015, .012, 'y', 'black', 12))
    for i in range(11): a = math.radians(-125 + 25 * i); q = prism([(-.0045, .074 if i % 5 else .064), (.0045, .074 if i % 5 else .064), (.0045, .094), (-.0045, .094)], 'y', -.0275, -.0235, 'black' if i < 8 else 'accent', 0); q.data.transform(Matrix.Rotation(a, 4, 'Y')); on_dial(q)
    wx, wy, wz = .0, -.7, .46
    A.append(cyl(wx, wy, .36, .045, .2, 'z', 'brass', 20)); A.append(cyl(wx, wy, .3, .085, .07, 'z', 'brass', 6, bevel=.012)); w = [hoop(.17, .024, (0, 0, 0), 'z', 'blue', 40, 10), cyl(0, 0, 0, .045, .055, 'z', 'blue', 20, bevel=.01)]
    for i in range(5): t = i / 5 * 2 * math.pi + .3; w.append(tube([(math.cos(t) * .03, math.sin(t) * .03, .005), (math.cos(t) * .1, math.sin(t) * .1, -.012), (math.cos(t) * .165, math.sin(t) * .165, 0)], .015, 'blue', seg=6, res=4))
    for o in w: o.data.transform(Matrix.Translation((wx, wy, wz)) @ Matrix.Rotation(.14, 4, 'X')); A.append(o)
    A.append(screw(wx, wy, wz + .03, .024, .012, 'z', 1))
    # the level: a glass tube on the left with something blue in it
    A.append(prism(rounded(1.02, .15, .07, 5, cx=.42, cy=.075), 'x', -.352, -.28, 'gunmetal', .012)); 
    for i in range(12): lit(cyl(-.352, -.02 + i * .08, .075, .04, .066, 'y', 'glow', 14), 1 - i / 12 if False else i / 12 * .9 + .06, S_)
    for y in (-.09, .93): A.append(lathe([(y - .05, 0), (y - .05, .055), (y - .035, .066), (y + .035, .066), (y + .05, .055), (y + .05, 0)], (-.352, 0, .075), 'y', 'steel', 20, angle=30))
    for y in (.25, .59): A.append(hoop(.045, .012, (-.352, y, .075), 'y', 'steel', 18, 6))
    # ---------------------------------------------------------------- fore-end: white foam jacket with grey bands, a frosted pipe along its top
    fe = prism(OCT[::-1], 'y', 1.52, 3.72, 'white', 0); cut(fe, prism([(-.1, .12), (.1, .12), (.12, .4), (-.12, .4)][::-1], 'y', 1, 4, 'black', 0))
    for s in (-1, 1): cut(fe, prism([(1.76, -.16), (1.76, .05), (3.3, .05), (3.42, -.04), (3.42, -.16)], 'x', *sorted((.285 * s, .6 * s)), 'rubber', 0))
    A.append(round_(fe, .024, 3))
    for s in (-1, 1):
        for i in range(8): A.append(prism([(1.83 + i * .19, -.14), (1.93 + i * .19, -.14), (1.93 + i * .19, .035), (1.83 + i * .19, .035)], 'x', *sorted((.283 * s, .306 * s)), 'rubber', .016))
    A.append(cyl(0, 2.6, .2, .062, 2.5, 'y', 'tank', 22))
    for y in (1.8, 2.45, 3.1): A.append(prism([(-.13, .12), (.13, .12), (.13, .2), (.075, .285), (-.075, .285), (-.13, .2)][::-1], 'y', y - .06, y + .06, 'gunmetal', .014)); A.append(screw(0, y, .285, .026, .012, 'z', 1))
    A.append(prism(scaled(OCT, 1.06)[::-1], 'y', 1.4, 1.58, 'blue', .018, holes=[scaled(OCT, .7)])); A.append(prism(scaled(OCT, 1.07)[::-1], 'y', 3.64, 3.8, 'blue', .018, holes=[scaled(OCT, .6)]))
    # ---------------------------------------------------------------- steel bellows, a pipe with thin fins, and the nozzle
    be = [(3.76, 0), (3.76, .3), (3.84, .3), (3.86, .25)]
    for i in range(7): y = 3.88 + i * .085; be += [(y, .215), (y + .02, .225), (y + .035, .27), (y + .05, .27), (y + .065, .225)]
    A.append(lathe(be + [(4.5, .215), (4.52, .27), (4.6, .27), (4.62, .2), (4.62, 0)], (0, 0, 0), 'y', 'steel', 44, angle=35)); A.append(cyl(0, 5.0, 0, .125, .9, 'y', 'tank', 30))
    for i in range(8): y = 4.7 + i * .085; A.append(lathe([(y - .012, .1), (y - .012, .325 - i * .008), (y, .333 - i * .008), (y + .012, .325 - i * .008), (y + .012, .1)], (0, 0, 0), 'y', 'fin', 44, angle=30))
    for a in (45, 135, 225, 315): t = math.radians(a); A.append(cyl(math.cos(t) * .24, 5.0, math.sin(t) * .24, .022, .86, 'y', 'steel', 12)); A.append(cyl(math.cos(t) * .24, 5.42, math.sin(t) * .24, .038, .04, 'y', 'gunmetal', 6, bevel=.006))
    A.append(lathe([(5.4, 0), (5.4, .29), (5.43, .31), (5.5, .31), (5.53, .28), (5.56, .2), (5.66, .2), (5.92, .345), (6.0, .37), (6.05, .375), (6.06, .35), (6.0, .33), (5.7, .17), (5.62, .1), (5.62, 0)], (0, 0, 0), 'y', 'gunmetal', 52, angle=26)); lit(hoop(.245, .02, (0, 5.835, 0), 'y', 'glow', 44, 6), 1.); lit(sphere(.075, (0, 5.66, 0), 'glow', 18, 10), .95)
    for a in (30, 150, 270): t = math.radians(a); A.append(box(math.cos(t) * .3, 5.72, math.sin(t) * .3, .035, .34, .06, 'blue', .01, 2, (0, -t, 0)))
    # ice that has grown on the nozzle, on the fins, and under the pipe
    for c_, n, big in ((1.95, 8, 1.35), (.75, 6, 1.), (2.9, 5, .85), (3.9, 5, .8), (5.6, 6, .9), (4.75, 4, 1.1)):      # in clumps: one long needle with shorter ones leaning away from it
        for i in range(n):
            t = c_ + rnd.gauss(0, .2) * (i > 0); y = 5.99 + rnd.uniform(-.14, .03); r = .33 + (y - 6) * .5; l = big * (.4 if i == 0 else rnd.uniform(.1, .26)); lean = (t - c_) * 1.6; I.append(crystal((math.cos(t) * r, y, math.sin(t) * r), (math.cos(t + lean), rnd.uniform(.25, 1.1) if i else .75, math.sin(t + lean)), l, l * (.13 if i == 0 else rnd.uniform(.16, .26)), 'ice', rnd))
    for i in range(16):
        t = rnd.uniform(.2, 2.95); y = rnd.uniform(4.7, 5.35); I.append(crystal((math.cos(t) * .3, y, math.sin(t) * .3), (math.cos(t), rnd.uniform(.1, .9), math.sin(t)), rnd.uniform(.05, .15), rnd.uniform(.018, .034), 'ice', rnd))
    for i in range(9): y = rnd.uniform(3.9, 5.9); l = rnd.uniform(.12, .34); I.append(crystal((rnd.uniform(-.06, .06), y, -.24 - (.08 if y > 5.7 else 0)), (rnd.uniform(-.1, .1), rnd.uniform(-.1, .1), -1), l, .03, 'ice', rnd))
    # ---------------------------------------------------------------- hose from the tank to the bellows, a light under it
    A.append(tube([(.16, 1.28, .12), (.33, 1.5, .17), (.35, 2.2, .15), (.35, 3.2, .15), (.32, 3.7, .12), (.24, 3.86, .1)], .042, 'rubber', res=8))
    torch(A, -.4, 2.9, -.3, .8); A.append(prism([(-.5, -.21), (-.37, -.2), (-.2, -.14), (-.16, -.28), (-.3, -.41), (-.49, -.4)][::-1], 'y', 3.1, 3.24, 'gunmetal', .018))
    # ---------------------------------------------------------------- an eight-sided sight
    rail(A, -.34, 1.36, .43); A.append(prism([(-.11, .2), (.11, .2), (.11, .34), (-.11, .34)][::-1], 'y', -.36, 1.38, 'black', .01)); oy, oz = .24, .43; S = lambda pts: [(a + oy, b + oz) for a, b in pts]; cz = oz + .43
    A.append(prism(S([(-.4, -.02), (.46, -.02), (.5, .05), (.42, .11), (-.34, .11), (-.4, .07)]), 'x', -.19, .19, 'optic', .018)); A += [screw(.19 * s, oy + y, oz + .045, .036, .016, 'x', s) for s in (-1, 1) for y in (-.24, .3)]
    hd = prism(chamfer_rect(.74, .66, .22, 0, cz)[::-1], 'y', oy - .08, oy + .3, 'white', 0); cut(hd, prism(chamfer_rect(.58, .5, .17, 0, cz), 'y', -3, 3, 'optic', 0)); cut(hd, prism(S([(.16, .5), (.6, .5), (.6, .95), (-.0, .95)]), 'x', -1, 1, 'white', 0)); A.append(round_(hd, .018, 3, 25))
    A.append(prism(chamfer_rect(.62, .54, .184, 0, cz)[::-1], 'y', oy - .1, oy - .06, 'optic', .01, holes=[chamfer_rect(.55, .47, .16, 0, cz)])); A.append(prism([(-.13, oz + .08), (.13, oz + .08), (.17, oz + .15), (-.17, oz + .15)][::-1], 'y', oy - .07, oy + .21, 'optic', .02))
    for s in (-1, 1): A.append(cyl(.375 * s, oy + .08, cz, .06, .04, 'x', 'blue', 22, bevel=.01)); A.append(screw(.395 * s, oy + .08, cz, .026, .012, 'x', s))
    scr = ammo_screen(A)
    # ---------------------------------------------------------------- stock: a second, slimmer tank in a white frame
    A.append(prism([(-1.52, .04), (-1.44, .12), (-1.44, -.5), (-1.52, -.46)], 'x', -.2, .2, 'gunmetal', .025)) if False else None
    A.append(lathe([(-3.36, 0), (-3.36, .06), (-3.33, .13), (-3.26, .165), (-1.86, .165), (-1.78, .14), (-1.72, .08), (-1.5, .08), (-1.5, 0)], (0, 0, -.1), 'y', 'tank', 36, angle=32))
    for y in (-3.02, -2.1): A.append(hoop(.165, .022, (0, y, -.1), 'y', 'blue', 36, 8))
    A.append(tube([(0, -1.4, -.42), (0, -1.9, -.5), (0, -3.2, -.86), (0, -3.68, -.94)], .055, 'black')); A.append(round_(prism([(-3.3, .1), (-3.68, .12), (-3.76, .04), (-3.8, -1.06), (-3.58, -1.08), (-3.46, -.6), (-3.3, -.34)], 'x', -.15, .15, 'white', 0), .035, 3)); A.append(prism([(-3.74, .1), (-3.9, .06), (-3.93, -.5), (-3.9, -1.04), (-3.74, -1.08)], 'x', -.19, .19, 'rubber', .045, 3))
    A.append(prism([(-1.96, .05), (-3.3, .05), (-3.3, .13), (-2.04, .13)], 'x', -.13, .13, 'rubber', .035))
    # ---------------------------------------------------------------- the canister that goes in from below
    L, R = mag_sides(.31); mb = prism(L + R[::-1], 'x', -.165, .165, 'tank', 0); mg = [round_(mb, .06, 4)]; e, f_ = L[4], R[4]
    def along(k): j = min(3, int(k)); f = k - j; l, r = (tuple(P[j][q] + (P[j + 1][q] - P[j][q]) * f for q in (0, 1)) for P in (L, R)); return (l[0] + r[0]) / 2, (l[1] + r[1]) / 2, math.atan2(r[1] - l[1], r[0] - l[0])
    for k, c in ((1.0, 'gunmetal'), (3.55, 'blue')):
        cy, cz_, an = along(k); q = prism([(-.335, -.08), (.335, -.08), (.335, .08), (-.335, .08)], 'x', -.184, .184, c, .02); q.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); mg.append(q)
    for i in range(6):
        cy, cz_, an = along(1.38 + i * .35)
        for s in (-1, 1): b = prism(rounded(.3, .07, .03, 3), 'x', *sorted((.15 * s, .172 * s)), 'glow', .004, 1); b.data.transform(Matrix.Translation((0, cy, cz_)) @ Matrix.Rotation(an, 4, 'X')); b['at'] = 1 - i / 6; M.append(b)
    mg.append(prism([(e[0] - .05, e[1] + .1), (e[0] - .06, e[1] - .1), (f_[0] + .04, f_[1] - .14), (f_[0] + .08, f_[1] + .02), (f_[0] + .03, f_[1] + .1)], 'x', -.205, .205, 'black', .035, 3)); mg.append(cyl(0, .62, -.62, .1, .3, 'z', 'brass', 6, bevel=.012))
    def lamps(parts, name):      # lit pieces carry their place in the charge as their picture coordinate
        for o in parts:
            for l_ in list(o.data.uv_layers): o.data.uv_layers.remove(l_)
            uv = o.data.uv_layers.new(name='UVMap'); [setattr(d, 'uv', (o['at'], .5)) for d in uv.data]
        return join(parts, name)
    pn = pane(.55, .47, .15, oy + .06, cz, tilt=0)
    return dict(body=join(A, 'body'), trigger=trigger(), mag=join(mg, 'mag'), glow=lamps(G, 'glow'), magglow=lamps(M, 'magglow'), gauge=lamps(S_, 'gauge'), ice=join(I, 'ice'), glass=pn, screen=scr)
SIGHT, MUZZLE = .86, (0, 6.1, 0)

if __name__ == '__main__':
    from preview import *
    COL.update(tank=(.55, .57, .59, 1, .24), white=(.62, .66, .68, 0, .42), blue=(.03, .17, .36, 0, .4), fin=(.6, .62, .64, 1, .3), copper=(.6, .27, .12, 1, .3), dial=(.75, .73, .66, 0, .5), brass=(.6, .4, .15, 1, .3), accent=(.7, .05, .03, 0, .4), ice=(.6, .82, .95, 0, .08), glow=(.3, .8, 1., 0, .3)); reset(); t = time.time(); P = build(); print('built in', round(time.time() - t, 1))
    for k, o in P.items(): print(k, tri_count(o))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/freezer_geo.blend'); simple(); studio()
    m = bpy.data.materials['glow']; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Emission Color'].default_value = (.25, .75, 1., 1); b.inputs['Emission Strength'].default_value = 5
    shots('fz', list(P.values()), SIGHT, shoot, 6, sys.argv[1] if len(sys.argv) > 1 else '')

# The other machines of level 2: a diving dart, a six-legged crawler and a heavy gunship. They face -y. x right, z up, in metres.
from drone import *
def turn(o, a, axis='Y'): o.data.transform(Matrix.Rotation(a, 4, axis)); o.data.update(); return o
def ring(y, r0, r1, w, mat, c=(0, 0, 0), axis='y', seg=32): return lathe([(y, r0), (y, r1), (y + w, r1), (y + w, r0), (y, r0)], c, axis, mat, seg, angle=30)

def dart():
    b, glow, eye = [], [], []
    b.append(lathe([(-.335, .012), (-.32, .024), (-.27, .043), (-.262, .043), (-.262, .038), (-.245, .038), (-.245, .046), (-.17, .054), (-.05, .056), (-.045, .05), (-.03, .05), (-.025, .056), (.08, .054), (.17, .042), (.2, .03), (.2, 0)], (0, 0, 0), 'y', 'shell', 28, angle=28))
    glow.append(ring(-.261, .034, .0405, .015, 'glow', seg=28)); eye.append(lathe([(-.342, 0), (-.3415, .0085), (-.334, .0135), (-.33, .0125)], (0, 0, 0), 'y', 'eye', 20)); b.append(ring(-.337, .012, .019, .016, 'gunmetal', seg=20))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2; f = prism([(.045, -.12), (.20, -.235), (.285, -.262), (.292, -.235), (.262, -.09), (.10, .10), (.045, .135)], 'z', -.0055, .0055, 'hull', .003, 1); b.append(turn(f, a))
        f = prism([(.06, -.10), (.195, -.205), (.24, -.215), (.222, -.11), (.10, .045), (.06, .07)], 'z', -.0085, .0085, 'shell', .002, 1); b.append(turn(f, a)); f = prism([(.262, -.25), (.284, -.257), (.288, -.236), (.268, -.13), (.252, -.105)], 'z', -.0095, .0095, 'accent', .002, 1); b.append(turn(f, a))
        c = Matrix.Rotation(a, 4, 'Y') @ Vector((.292, 0, 0)); b.append(lathe([(-.24, .0), (-.236, .006), (-.20, .0115), (-.12, .0125), (-.075, .010), (-.075, .008), (-.09, 0)], c, 'y', 'gunmetal', 14, angle=30)); glow.append(lathe([(-.088, 0), (-.088, .0085), (-.08, .009)], c, 'y', 'glow', 12))
        s = prism([(.03, .13), (.118, .17), (.118, .2), (.03, .19)], 'z', -.004, .004, 'gunmetal', .0015, 1); b.append(turn(s, a + math.pi / 4)); b.append(turn(box(.0, -.14 + .05, .056, .018, .05, .006, 'black', .0015, 1), a + math.pi / 4))
    b.append(lathe([(.145, .112), (.142, .118), (.15, .131), (.205, .131), (.222, .122), (.222, .113), (.205, .109), (.145, .112)], (0, 0, 0), 'y', 'shell', 36, angle=30)); b.append(ring(.17, .130, .134, .012, 'accent', seg=36))
    for k in range(5): f = prism([(.018, -.012), (.106, -.006), (.106, .008), (.018, .012)], 'z', -.0015, .0015, 'black', 0); f.data.transform(Matrix.Rotation(k / 5 * 2 * math.pi, 4, 'Y') @ Matrix.Translation((0, .185, 0)) @ Matrix.Rotation(.9, 4, 'X')); b.append(f)
    return dict(dart=join(b, 'dart'), dartglow=join(glow, 'dartglow'), darteye=join(eye, 'darteye'))

HIPS = [(.135, -.175, .0), (.158, .0, .0), (.135, .175, .0)]; FEMUR, TIBIA = .30, .43
def crawler():
    b, glow, eye = [], [], []
    b.append(loft([(-.30, .06, .045, -.035, .4, .4), (-.25, .105, .075, -.055, .4, .4), (-.08, .145, .10, -.07, .4, .42), (.12, .14, .10, -.065, .4, .42), (.25, .095, .075, -.04, .45, .45), (.33, .04, .04, -.005, .45, .5)], 'hull', .010))
    for secs in ([(-.262, .085, .092, .03, .4, .1), (-.22, .135, .122, .012, .42, .1), (-.10, .160, .146, .010, .42, .1), (-.085, .150, .134, .016, .42, .1)], [(-.066, .152, .138, .014, .42, .1), (-.05, .167, .152, .006, .42, .1), (.07, .167, .154, .006, .42, .1), (.085, .156, .14, .014, .42, .1)], [(.104, .15, .136, .016, .42, .1), (.12, .161, .148, .010, .42, .1), (.23, .118, .118, .012, .44, .1), (.31, .06, .074, .018, .45, .1)]): b.append(loft(secs, 'plate', .006, 2))
    for y, w, z in ((-.0755, .145, .128), (.0945, .147, .13)): glow.append(loft([(y - .008, w, z, .03, .42, .1), (y + .008, w, z, .03, .42, .1)], 'glow', 0))
    for i in range(3): b.append(prism([(-.17 + i * .145, .13), (-.155 + i * .145, .185 - i * .012), (-.115 + i * .145, .165 - i * .014), (-.10 + i * .145, .13)], 'x', -.008, .008, 'steel', .003, 1))
    b.append(prism([(-.075, .05), (.075, .05), (.10, .018), (.07, -.042), (-.07, -.042), (-.10, .018)][::-1], 'y', -.335, -.27, 'visor', .010))
    b.append(prism([(-.352, .05), (-.345, .032), (-.29, .055), (-.2, .10), (-.2, .115), (-.3, .078)], 'x', -.085, .085, 'plate', .005)); b.append(prism([(-.345, -.026), (-.35, -.046), (-.27, -.07), (-.2, -.065), (-.2, -.05), (-.28, -.05)], 'x', -.06, .06, 'gunmetal', .004))
    for x, z, r in ((0, .004, .026), (-.047, .012, .0145), (.047, .012, .0145), (-.071, -.008, .008), (.071, -.008, .008)): b.append(ring(-.349, r * .82, r * 1.25, .02, 'gunmetal', (x, 0, z), seg=24)); eye.append(lathe([(-.3465, 0), (-.3455, r * .5), (-.342, r * .83)], (x, 0, z), 'y', 'eye', 20))
    b += both(lambda: prism([(.045, -.33), (.075, -.42), (.052, -.468), (.03, -.485), (.05, -.42), (.022, -.335)], 'z', -.052, -.034, 'steel', .004, 1)); b += both(lambda: cyl(.05, -.325, -.043, .016, .034, 'z', 'gunmetal', 16, bevel=.003))
    b += both(lambda: lathe([(.26, .012), (.27, .022), (.335, .024), (.342, .018), (.32, .014), (.32, 0)], (.045, 0, .012), 'y', 'gunmetal', 18, angle=28)); glow += both(lambda: lathe([(.3225, 0), (.3225, .013)], (.045, 0, .012), 'y', 'glow', 14))
    for x, y, z in HIPS: b += both(lambda x=x, y=y, z=z: join([cyl(x + .012, y, z, .036, .055, 'x', 'gunmetal', 22, bevel=.005), ring(x + .03, .02, .029, .012, 'accent', (0, y, z), 'x', 20)], 'hip'))
    for i in range(4): b += both(lambda i=i: box(.10, -.13 + i * .085, -.062, .03, .045, .02, 'black', .004, 1))
    # legs stand along z from their upper joint
    F = [prism([(-.030, -.012), (.030, -.012), (.036, .10), (.026, .27), (.016, FEMUR + .014), (-.016, FEMUR + .014), (-.024, .27), (-.030, .10)], 'x', -.017, .017, 'hull', .006), prism([(-.040, .02), (.02, .015), (.036, .06), (.036, .13), (.022, .245), (-.022, .255), (-.040, .12)], 'x', -.025, .025, 'plate', .006), cyl(0, 0, 0, .031, .052, 'x', 'gunmetal', 20, bevel=.004), cyl(0, 0, FEMUR, .024, .056, 'x', 'gunmetal', 20, bevel=.004), cyl(0, .034, .15, .008, .2, 'z', 'steel', 10), ring(-.0285, .013, .020, .057, 'accent', (0, 0, FEMUR), 'x', 18)]
    T = [prism([(-.022, -.02), (.018, -.02), (.026, .05), (.018, .22), (.008, .36), (0, TIBIA), (-.008, .36), (-.020, .2), (-.028, .05)], 'x', -.012, .012, 'gunmetal', .005), prism([(-.034, .035), (.004, .02), (.024, .06), (.014, .20), (-.020, .215)], 'x', -.019, .019, 'plate', .005), prism([(.012, .10), (.030, .13), (.024, .2), (.012, .21)], 'x', -.004, .004, 'steel', .002, 1)]
    return dict(crawler=join(b, 'crawler'), crawlerglow=join(glow, 'crawlerglow'), crawlereye=join(eye, 'crawlereye'), femur=join(F, 'femur'), tibia=join(T, 'tibia'))

FAN = (.98, .06, .14); FR = .40; GUN = (.33, -.12, -.34); CORE = (0, -.585, -.01)
def heavy():
    b, glow = [], []
    b.append(loft([(-.56, .20, .17, -.18, .4, .4), (-.46, .29, .23, -.25, .4, .4), (-.12, .36, .30, -.28, .4, .42), (.32, .33, .29, -.20, .4, .45), (.60, .20, .21, -.08, .45, .5), (.80, .09, .14, .02, .45, .5)], 'hull', .02))
    # the socket of the core, and the armour round it
    b.append(lathe([(-.50, .235), (-.585, .245), (-.60, .225), (-.585, .20), (-.53, .185), (-.50, .10), (-.50, 0)], (0, 0, -.01), 'y', 'gunmetal', 44, angle=28)); core = lathe([(-.150, 0), (-.145, .035), (-.125, .08), (-.09, .118), (-.04, .143), (.03, .15), (.06, .14)], CORE, 'y', 'core', 36, angle=60)
    for k in range(6): t = k / 6 * 2 * math.pi; o = box(.17, 0, 0, .055, .035, .022, 'steel', .005); o.data.transform(Matrix.Translation((0, -.575, -.01)) @ Matrix.Rotation(t, 4, 'Y')); b.append(o)
    b.append(prism([(-.62, .20), (-.60, .165), (-.40, .22), (-.1, .30), (.05, .305), (.05, .345), (-.12, .345), (-.42, .285)], 'x', -.20, .20, 'plate', .014)); b.append(prism([(-.60, -.20), (-.57, -.25), (-.3, -.31), (.0, -.31), (.0, -.27), (-.3, -.26), (-.5, -.2)], 'x', -.18, .18, 'plate', .012))
    b.append(prism([(.08, .30), (.08, .35), (.16, .385), (.55, .30), (.84, .19), (.84, .15), (.55, .235)], 'x', -.11, .11, 'plate', .014)); b += both(lambda: prism([(-.40, .02), (-.30, .13), (.05, .16), (.12, .04), (.06, -.13), (-.26, -.17), (-.38, -.08)], 'x', .345, .385, 'plate', .012))
    b += both(lambda: prism([(.18, .08), (.44, .08), (.56, .02), (.48, -.07), (.24, -.12), (.14, -.03)], 'x', .315, .345, 'plate', .012))
    for i in range(4): b += both(lambda i=i: prism([(-.24 + i * .07, .06), (-.205 + i * .07, .06), (-.225 + i * .07, -.07), (-.26 + i * .07, -.07)], 'x', .38, .392, 'black', .004))
    b += both(lambda: prism([(.56, .15), (.86, .42), (.96, .42), (.84, .12), (.7, .08)], 'x', .10, .125, 'plate', .008)); b += both(lambda: prism([(.852, .40), (.868, .425), (.965, .425), (.95, .39)], 'x', .097, .128, 'accent', .003))
    for i in range(5): b.append(box(0, .2 + i * .075, .372 - i * .0165, .15, .04, .022, 'black', .005, rot=(-.215, 0, 0)))
    b += both(lambda: lathe([(.60, .04), (.63, .068), (.80, .075), (.82, .066), (.82, .056), (.75, .05), (.75, 0)], (.155, 0, .04), 'y', 'gunmetal', 28, angle=25)); glow += both(lambda: lathe([(.753, 0), (.753, .047), (.757, .049)], (.155, 0, .04), 'y', 'glow', 22))
    # shoulders: racks of small missiles
    def rack():
        p = [box(.33, -.02, .345, .26, .42, .15, 'plate', .014), box(.33, -.02, .262, .2, .3, .05, 'hull', .008), box(.33, .2, .345, .2, .03, .1, 'black', .005)]
        for i in range(3):
            for j in range(2): p.append(ring(-.252, .024, .034, .03, 'gunmetal', (.255 + i * .075, 0, .312 + j * .068), seg=18)); p.append(lathe([(-.238, 0), (-.236, .006), (-.215, .02), (-.2, .022)], (.255 + i * .075, 0, .312 + j * .068), 'y', 'accent', 14))
        return join(p, 'rack')
    b += both(rack)
    # fans on arms
    def fan():
        c = FAN; R_ = FR; p = [lathe([(-.10, R_ - .015), (-.11, R_ + .006), (-.09, R_ + .05), (.0, R_ + .062), (.075, R_ + .05), (.10, R_ + .02), (.105, R_ - .004), (.075, R_ - .02), (0, R_ - .014), (-.10, R_ - .015)], c, 'z', 'plate', 60, angle=32), lathe([(-.02, R_ + .060), (-.02, R_ + .070), (.025, R_ + .070), (.025, R_ + .060)], c, 'z', 'black', 60, angle=30), lathe([(-.09, 0), (-.08, .05), (-.03, .085), (.03, .085), (.05, .07), (.05, 0)], c, 'z', 'gunmetal', 30, angle=30)]
        for k in range(4): p.append(place(prism([(.05, -.02), (R_ - .008, -.011), (R_ - .008, .011), (.05, .02)], 'z', -.055, -.02, 'hull', .004), c, (0, 0, k / 4 * 2 * math.pi + .5)))
        L = c[0] - R_ - .27; p.append(prism([(.26, -.14), (.26 + L * .6, -.10), (.26 + L + .06, -.075), (.26 + L + .06, .105), (.26 + L * .6, .13), (.26, .17)], 'z', .07, .165, 'hull', .014)); p.append(prism([(.36, -.10), (.30 + L * .6, -.07), (.24 + L, -.05), (.24 + L, .08), (.30 + L * .6, .10), (.36, .13)], 'z', .155, .19, 'plate', .010)); p.append(cyl(.27 + L * .5, -.02, .045, .024, L + .06, 'x', 'steel', 14)); p.append(cyl(.27 + L * .5, .07, .045, .017, L + .06, 'x', 'steel', 12))
        for a in (-.5, .0, .5): p.append(place(box(math.cos(a) * (R_ + .06), math.sin(a) * (R_ + .06), 0, .03, .11, .06, 'black', .006, rot=(0, 0, a)), c))
        return join(p, 'fan')
    b += both(fan); glow += both(lambda: join([place(box(math.cos(a) * (FR + .077), math.sin(a) * (FR + .077), 0, .006, .075, .024, 'glow', 0, rot=(0, 0, a)), FAN) for a in (-.5, .0, .5)], 'fl')); glow += both(lambda: prism([(-.20, -.095), (.02, -.075), (.02, -.092), (-.20, -.112)], 'x', .384, .389, 'glow', 0))
    # the two halves of the shield that swing open when it charges, hinged on their outer edges
    def shield():
        o = prism([(.012, .20), (.15, .235), (.265, .15), (.30, .0), (.265, -.16), (.15, -.245), (.012, -.21), (.012, -.055), (.05, -.03), (.05, .03), (.012, .055)], 'y', -.035, .0, 'plate', .010); p = [o, prism([(.07, .155), (.14, .175), (.215, .11), (.235, .0), (.215, -.12), (.14, -.185), (.07, -.165)], 'y', -.052, -.03, 'hull', .008), prism([(.10, .12), (.135, .13), (.19, .08), (.205, .0), (.19, -.09), (.135, -.14), (.10, -.125)], 'y', -.064, -.045, 'accent', .005), box(.285, .01, 0, .05, .07, .2, 'gunmetal', .01)]
        o = join(p, 'shield'); o.data.transform(Matrix.Translation((0, -.735, -.01))); return o
    sr = shield(); sl = dup(sr); sl.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); sl.data.flip_normals()
    # a rotary gun, its hinge at 0, 0, 0
    g = [box(0, .02, 0, .13, .30, .13, 'hull', .014), box(0, -.04, .072, .09, .22, .03, 'plate', .006), cyl(0, -.17, 0, .062, .05, 'y', 'gunmetal', 28, bevel=.006), cyl(0, -.47, 0, .055, .03, 'y', 'gunmetal', 28, bevel=.004), cyl(0, -.60, 0, .052, .035, 'y', 'gunmetal', 28, bevel=.004), tube([(0, .15, .03), (0, .26, .08), (0, .26, .18), (0, .16, .24)], .026, 'rubber'), cyl(0, 0, .085, .04, .09, 'z', 'steel', 20, bevel=.004)]
    for k in range(6): t = k / 6 * 2 * math.pi; g.append(lathe([(-.64, .0085), (-.64, .0135), (-.17, .0135)], (math.cos(t) * .034, 0, math.sin(t) * .034), 'y', 'steel', 12, angle=30))
    return dict(heavy=join(b, 'heavy'), heavyglow=join(glow, 'heavyglow'), core=core, shieldr=join([sr], 'shieldr'), shieldl=join([sl], 'shieldl'), gun=join(g, 'gun'))
def build_all(): P = {**dart(), **crawler(), **heavy()}; print({k: tri_count(o) for k, o in P.items()}, flush=True); return P
if __name__ == '__main__':
    from preview import *
    reset(); P = build_all(); COL.update(hull=(.03, .032, .036, .5, .45), shell=(.2, .21, .22, .2, .45), plate=(.17, .15, .115, .1, .5), visor=(.005, .005, .006, 0, .08), eye=(1, .05, .01, 0, .5), glow=(1, .15, .02, 0, .5), core=(1, .3, .05, 0, .5)); simple()
    for n, st in (('eye', 14), ('glow', 6), ('core', 9)): b = bpy.data.materials[n].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .07, .015, 1) if n == 'eye' else (1, .2, .03, 1); b.inputs['Emission Strength'].default_value = st
    for k in ('dart', 'dartglow', 'darteye'): P[k].location = (-.9, 0, .55); P[k].rotation_euler = (0, 0, .5)
    M = lambda o, m: setattr(o, 'matrix_world', m)
    for k in ('crawler', 'crawlerglow', 'crawlereye'): P[k].location = (-.95, 0, -.25); P[k].rotation_euler = (0, 0, .6)
    base = Matrix.Translation((-.95, 0, -.25)) @ Matrix.Rotation(.6, 4, 'Z')
    for s in (-1, 1):
        for x, y, z in HIPS:
            a = Vector((s * (x + .03), y, z)); out = Vector((s, y * 1.6, 0)).normalized(); k = a + out * .19 + Vector((0, 0, .22)); foot = a + out * .40 + Vector((0, 0, -.18))
            for n, p, q in (('femur', a, k), ('tibia', k, foot)): o = dup(P[n]); d = (q - p); z_ = d.normalized(); x_ = Vector((0, 0, 1)).cross(out).normalized(); y_ = z_.cross(x_); o.matrix_world = base @ Matrix.Translation(p) @ Matrix((x_, y_, z_)).transposed().to_4x4()
    for n in ('femur', 'tibia'): P[n].hide_render = True
    H = Matrix.Translation((.75, .3, .15)) @ Matrix.Rotation(-.35, 4, 'Z')
    for k in ('heavy', 'heavyglow', 'core', 'shieldl', 'shieldr'): P[k].matrix_world = H
    for s in (-1, 1): o = dup(P['gun']); o.matrix_world = H @ Matrix.Translation((s * GUN[0], GUN[1], GUN[2]))
    P['gun'].hide_render = True; world(strength=1.1); S = '/home/user/work/shots/'; shoot(S + 'f1.jpg', (-.1, -4.2, .5), (-.05, 0, .1), 30, (1500, 900), 8); shoot(S + 'f2.jpg', (-1.6, -1.5, .45), (-.95, 0, .1), 38, (760, 700), 8); shoot(S + 'f3.jpg', (2.4, -2.3, 1.1), (.75, .3, .1), 34, (760, 700), 8)

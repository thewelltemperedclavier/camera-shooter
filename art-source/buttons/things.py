# What the buttons show besides the guns: a round for each gun, its magazine, a scope, and the missile of the airstrike.
# python things.py <name> <out.png> [size] [samples]     names: round-<gun> mag-<gun> missile. The black hole of the gravity gun is drawn by hole.mjs instead.
import sys, random; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/btn'); from paint import *; import paint as pt; from light import *
def wavy(o, y0, y1, n, k, phase=0.):      # ribs along the length
    for v in o.data.vertices:
        x, y, z = v.co
        if y0 < y < y1: a = math.atan2(z, x); s = 1 + k * math.cos(n * a + phase); v.co.x = x * s; v.co.z = z * s
    o.data.update(); return smooth(o, 60)
def emit(name, color, k, body=None):
    m = mat_slot(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*(body or color), 1); b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = k; b.inputs['Roughness'].default_value = .3; return m
def glassy(name, color, alpha=.16, rough=.03):
    m = mat_slot(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Alpha'].default_value = alpha; b.inputs['Specular IOR Level'].default_value = .9; return m
def metals():
    P = lambda n, *a, **k: paint(MATS[n], *a, **k) if n in MATS else None
    P('brass', (.66, .41, .115), 1., .2, .12, (.8, .58, .28), dirt_amt=.25, scratches=.55, vary=.12, dirt=(.1, .045, .015)); P('copper', (.62, .255, .115), 1., .22, .1, (.8, .42, .24), dirt_amt=.25, scratches=.4, vary=.12); P('steel', (.42, .43, .45), 1., .26, .3, (.62, .62, .63), dirt_amt=.35)
    P('gunmetal', (.09, .094, .105), .9, .34, .6, (.55, .55, .56), dirt_amt=.4, vary=.2); P('black', (.02, .0205, .022), .25, .48, .6, (.35, .35, .36), dirt_amt=.3); P('rubber', (.018, .018, .019), 0., .75, .05, dirt_amt=.3)
    P('red', (.62, .022, .012), 0., .3, .15, (.7, .16, .1), 0., .5, grain=(70, .02), scratches=.3, dirt_amt=.3); P('olive', (.15, .17, .075), 0., .5, .6, (.42, .41, .39), dirt=(.05, .04, .026), dirt_amt=.5, vary=.18); P('gold', (.86, .5, .03), 0., .36, .3, (.45, .4, .3), dirt_amt=.35)
    P('cream', (.74, .7, .6), 0., .4, .55, (.4, .39, .38), dirt=(.12, .09, .06), dirt_amt=.55, vary=.08, scratches=.5); P('signal', (.86, .15, .02), 0., .42, .45, (.5, .47, .42), dirt_amt=.4); P('ceramic', (.6, .59, .55), 0., .34, .6, (.06, .06, .065), 0., .5, dirt_amt=.5, vary=.08)
    P('porcelain', (.2, .05, .02), 0., .1, .1, dirt_amt=.3); P('yellow', (.78, .39, .015), 0., .42, .6, (.35, .34, .33), dirt_amt=.5); P('blue', (.02, .17, .42), 0., .34, .5, (.5, .5, .52), dirt_amt=.35, vary=.12)
S_ = lambda prof, k=1.: [(a * k, r * k) for a, r in prof]
def cartridge():
    lathe([(0, 0), (0, .37), (.03, .47), (.06, .5), (.13, .5), (.16, .485), (.18, .41), (.27, .41), (.36, .505), (.4, .52), (2.42, .478), (2.5, .465), (2.68, .355), (2.76, .34), (3.06, .335), (3.08, .325), (3.08, .29), (2.8, .29)], (0, 0, 0), 'y', 'brass', 64)
    lathe([(2.8, .28), (3.12, .296), (3.3, .292), (3.56, .262), (3.82, .2), (3.98, .14)], (0, 0, 0), 'y', 'copper', 56); lathe([(3.98, .14), (4.1, .085), (4.17, .04), (4.19, 0)], (0, 0, 0), 'y', 'steel', 48)
# five rounds of a belt, held side by side by black links
def belt():
    P = [(-.55 + .55 * i) * 2.1 for i in range(3)]
    for x in P:
        before = set(bpy.data.objects); cartridge(); new = [o for o in bpy.data.objects if o not in before]
        for o in new: o.data.transform(Matrix.Translation((x, .16 * abs(x) ** 1.3 * (-1 if x < 0 else 1) * .0, 0)))
        for y in (.98, 1.9): l = lathe([(y - .2, .5), (y - .2, .56), (y - .16, .585), (y + .16, .585), (y + .2, .56), (y + .2, .5)], (0, 0, 0), 'y', 'black', 56); l.data.transform(Matrix.Translation((x, 0, 0)))
    for a, b in zip(P, P[1:]): box((a + b) / 2, 1.44, .0, b - a - .9, 1.02, .34, 'black', .04); box((a + b) / 2, 1.44, .2, b - a - .72, .3, .2, 'black', .04)
def shell():
    lathe([(0, 0), (0, .5), (.02, .55), (.05, .57), (.12, .57), (.15, .55), (.17, .515), (.95, .515), (.99, .505), (.99, .4)], (0, 0, 0), 'y', 'brass', 72)
    h = lathe([(.9, .47), (.96, .497)] + [(.96 + i * .085, .497) for i in range(1, 24)] + [(2.98, .497), (3.06, .485), (3.1, .455), (3.095, .42), (3.02, .4)], (0, 0, 0), 'y', 'red', 144); wavy(h, .97, 2.95, 24, .013)
    c = lathe([(3.02, .41), (3.0, .33), (2.97, .22), (2.95, .1), (2.95, 0)], (0, 0, 0), 'y', 'red', 96)
    for v in c.data.vertices:
        x, y, z = v.co; r = math.hypot(x, z); a = math.atan2(z, x); v.co.y = y + .085 * abs(math.cos(3 * a)) ** 3 * min(1, r / .2)
    c.data.update(); smooth(c, 25)
def dart():
    lathe([(-.1, 0), (-.1, .1), (.1, .13), (3.1, .13), (3.6, .1), (4.3, .02), (4.32, 0)], (0, 0, 0), 'y', 'steel', 48)
    for i in range(4):
        f = prism([(-.12, .1), (.95, .1), (.55, .5), (-.02, .56), (-.12, .54)], 'x', -.022, .022, 'gunmetal', .008); f.data.transform(Matrix.Rotation(math.radians(45 + 90 * i), 4, 'Y'))
    lathe([(1.18, .13), (1.18, .36), (1.24, .43), (1.5, .45), (1.52, .4), (1.6, .4), (1.62, .45), (2.05, .45), (2.07, .4), (2.15, .4), (2.17, .45), (2.42, .43), (2.62, .3), (2.74, .2), (2.74, .13)], (0, 0, 0), 'y', 'ceramic', 64)
    for y in (1.56, 2.11): lathe([(y - .035, .395), (y - .035, .432), (y + .035, .432), (y + .035, .395)], (0, 0, 0), 'y', 'glow', 64)
    for i in range(4):      # the seams of the shoe, which falls away in four parts
        b = box(0, 1.84, 0, .02, 1.36, 2, 'black', 0); b.data.transform(Matrix.Rotation(math.radians(90 * i), 4, 'Y')); bpy.data.objects.remove(b, do_unlink=True)
    emit('glow', (.05, .9, .78), 2.6)
def grenade():
    lathe([(0, 0), (0, .62), (.03, .67), (.13, .67), (.16, .645), (.2, .6), (.28, .6), (.32, .64), (1.55, .64), (1.58, .625), (1.58, .5)], (0, 0, 0), 'y', 'olive', 80); lathe([(1.5, .5), (1.55, .628), (1.6, .655), (1.76, .655), (1.8, .63), (1.8, .5)], (0, 0, 0), 'y', 'brass', 80)
    lathe([(1.75, .5), (1.78, .615), (1.95, .615), (2.2, .59), (2.5, .5), (2.74, .36), (2.86, .22), (2.9, .12), (2.905, 0)], (0, 0, 0), 'y', 'gold', 80); lathe([(.98, .636), (.98, .648), (1.08, .648), (1.08, .636)], (0, 0, 0), 'y', 'gold', 80)
# something that glows and fades towards its edges: a flame, a haze
def soft(name, prof, y0, y1, far, near, k0, k1, edge, along, most=1.):
    f = lathe(prof, (0, 0, 0), 'y', name, 48); g = Graph(mat_slot(name)); y = g.n('ShaderNodeSeparateXYZ', {0: g.n('ShaderNodeTexCoord').outputs['Object']}).outputs[1]; k = g.ramp(y, y0, y1); e = g.n('ShaderNodeEmission', {'Color': g.mix(k, far, near), 'Strength': g.ramp(k, 0, 1, k0, k1)})
    face = g.m('SUBTRACT', 1., g.n('ShaderNodeLayerWeight', {'Blend': .5}).outputs['Facing']); a = g.m('MULTIPLY', g.m('MULTIPLY', g.m('POWER', face, edge), g.m('POWER', k, along)), most); mx = g.n('ShaderNodeMixShader', {0: a, 1: g.n('ShaderNodeBsdfTransparent'), 2: e}); g.n('ShaderNodeOutputMaterial', {0: mx}); f.name = name; return f
def cell():
    for a, m in ((0, 1), (3.5, -1)):
        q = lambda prof: [(a + m * y, r) for y, r in prof]
        lathe(q([(0, 0), (0, .2), (.02, .22), (.2, .22), (.22, .3), (.24, .62), (.29, .66), (.5, .66), (.54, .63), (.54, .5)]), (0, 0, 0), 'y', 'copper', 72); lathe(q([(.52, .5), (.54, .585), (.6, .6), (.66, .57), (.7, .585), (.76, .6), (.82, .57), (.86, .5)]), (0, 0, 0), 'y', 'porcelain', 72)
        lathe(q([(.8, 0), (.8, .3), (.9, .3), (.98, .2), (1.04, .1), (1.06, 0)]), (0, 0, 0), 'y', 'copper', 48)
    g = lathe([(.78, .52), (2.72, .52)], (0, 0, 0), 'y', 'tube', 72); glassy('tube', (.62, .62, 1.), .16, .03); rnd = random.Random(5)
    def bolt(p, q, r, n, wild, deep=0):
        pts = [Vector(p)]
        for i in range(1, n): k = i / n; pts.append(Vector(p).lerp(Vector(q), k) + Vector((rnd.uniform(-1, 1), rnd.uniform(-.3, .3), rnd.uniform(-1, 1))) * wild * math.sin(math.pi * k) ** .5)
        pts.append(Vector(q))
        for a, b in zip(pts, pts[1:]): d = b - a; o = cyl(0, 0, 0, r, d.length * 1.04, 'y', 'bolt', 10); o.data.transform(Matrix.Translation((a + b) / 2) @ d.to_track_quat('Y', 'Z').to_matrix().to_4x4())
        if deep:
            for i in rnd.sample(range(2, n - 1), deep): e = pts[i] + Vector((rnd.uniform(-.2, .2), rnd.uniform(.25, .5), rnd.uniform(.12, .34) * rnd.choice((-1, 1)))); bolt(pts[i], e, r * .55, 4, .07)
    bolt((0, 1.0, 0), (0, 2.5, 0), .026, 17, .17, 4); bolt((0, 1.0, 0), (0, 2.5, .02), .015, 19, .27, 3); emit('bolt', (.62, .5, 1.), 9, (1, 1, 1)); soft('haze', [(.95, .1), (1.2, .3), (1.75, .38), (2.3, .3), (2.55, .1)], .95, 2.55, (.2, .07, 1.), (.28, .12, 1.), 2.6, 3., 1.2, .0, .8)
    for i in range(3): t = i * 2.0944 + .5; o = cyl(math.cos(t) * .6, 1.75, math.sin(t) * .6, .035, 2.5, 'y', 'steel', 14)
def frosty(g, P, geo, base, rgh, met, height, d):
    y = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs[1]; big = g.noise(P, 2.1, 6, .68, 1.2); tiny = g.noise(P, 60, 3, .7); a = g.m('ADD', g.ramp(y, .2, 1.2, .42, 0.), g.ramp(y, 2.5, 3.2, 0., .35)); a = g.m('ADD', a, g.m('MULTIPLY', g.m('SUBTRACT', big, .5), 1.7)); m = g.ramp(a, .18, .5, smooth=True)
    return g.mix(g.m('MULTIPLY', m, .92), base, g.mix(tiny, (.55, .74, .9), (.95, .98, 1.))), g.fmix(m, rgh, .55), g.fmix(m, met, 0.), g.m('ADD', height, g.m('MULTIPLY', m, .7))
def tank():
    lathe([(0, 0), (0, .3), (.02, .44), (.1, .55), (.24, .62), (.4, .64), (2.5, .64), (2.7, .61), (2.85, .53), (2.96, .4), (3.0, .26), (3.0, 0)], (0, 0, 0), 'y', 'shine', 80); lathe([(1.0, .635), (1.0, .665), (1.55, .665), (1.55, .635)], (0, 0, 0), 'y', 'blue', 80)
    for y in (.42, 2.34): lathe([(y, .635), (y, .69), (y + .03, .705), (y + .13, .705), (y + .16, .69), (y + .16, .635)], (0, 0, 0), 'y', 'gunmetal', 72)
    lathe([(2.95, .25), (3.05, .26), (3.1, .2), (3.3, .2), (3.32, .3), (3.46, .3), (3.48, .16), (3.62, .15), (3.62, 0)], (0, 0, 0), 'y', 'brass', 48); emit('glow', (.08, .62, 1.), 3.2)
    w = prism(rounded(.16, .95, .075, 5, 0, 1.92), 'z', .1, .665, 'glow', .01); w.data.transform(Matrix.Rotation(math.radians(62), 4, 'Y')); mat_slot('shine'); paint(MATS['shine'], (.6, .62, .65), 1., .2, .1, (.75, .75, .77), grain=(40, .004), dirt_amt=.3, vary=.1, over=frosty)
    import freezer; rnd = random.Random(3)
    for i in range(9): t = rnd.uniform(0, 6.28); at = Vector((math.cos(t) * .62, rnd.choice((.12, .3, 2.75)) + rnd.uniform(-.1, .1), math.sin(t) * .62)); freezer.crystal(tuple(at), tuple(Vector((math.cos(t), rnd.uniform(-.6, .4), math.sin(t)))), rnd.uniform(.16, .34), rnd.uniform(.045, .075), 'ice', rnd)
    m = glassy('ice', (.72, .92, 1.), .72, .08); m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (.3, .7, 1, 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .35
def missile():
    R = .46; L = lambda prof, m, n=72: lathe([(y, r * R / .335) for y, r in prof], (0, 0, 0), 'y', m, n)
    L([(3.3, .335), (3.5, .33), (3.85, .29), (4.15, .215), (4.3, .165)], 'signal'); L([(4.28, .17), (4.35, .155), (4.43, .11), (4.47, .05), (4.48, 0)], 'eye', 48); glassy('eye', (.01, .012, .015), 1., .05)
    L([(.3, 0), (.3, .22), (.34, .3), (.5, .335), (3.12, .335), (3.14, .315), (3.19, .315), (3.21, .335), (3.3, .335)], 'cream'); L([(2.5, .336), (2.5, .343), (2.86, .343), (2.86, .336)], 'signal'); L([(1.3, .336), (1.3, .342), (1.4, .342), (1.4, .336)], 'black')
    L([(.42, .2), (.16, .25), (.02, .29), (.0, .27), (.14, .2), (.4, .12)], 'gunmetal', 56)
    for i in range(4):
        r = Matrix.Rotation(math.radians(45 + 90 * i), 4, 'Y')
        for pts, t, m in (([(.4, .4), (1.5, .4), (.84, 1.28), (.34, 1.32)], .036, 'gunmetal'), ([(1.95, .4), (2.42, .4), (2.2, .82), (1.98, .84)], .026, 'gunmetal')): f = prism(pts, 'x', -t, t, m, .014); f.data.transform(r)
    soft('flame', [(.12, .3), (-.1, .38), (-.5, .4), (-1.0, .33), (-1.6, .17), (-2.1, .0)], -2.1, .1, (1, .1, .003), (1, .33, .04), 2.6, 6.5, .9, .4); soft('core', [(.1, .2), (-.2, .22), (-.7, .14), (-1.2, 0)], -1.2, .1, (1, .5, .1), (1, .8, .45), 6, 14, 1.1, .4)
INK = dict(rifle=(1, .56, .2), shotgun=(1, .3, .12), railgun=(.2, .95, .82), launcher=(1, .62, .12), arcgun=(.42, .34, 1), freezer=(.3, .78, 1), minigun=(1, .34, .2), gravgun=(1, .3, .78), bladegun=(.62, .95, .22))
ROUND = dict(rifle=cartridge, shotgun=shell, railgun=dart, launcher=grenade, arcgun=cell, freezer=tank, minigun=belt)
if __name__ == '__main__':
    name, path = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 256; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 48; kind, _, gun = name.partition('-')
    if kind == 'mag':
        import guns; guns.GLOW = {k: (c, 2.) for k, (c, _) in guns.GLOW.items()}; O = guns.openup(gun); use = [o for n, o in O.items() if (n in ('mag', 'magglow') or n.startswith('prism')) and gun != 'launcher' or gun == 'launcher' and n == 'drum']
        for n, o in O.items(): o.hide_render = o not in use
        V = corners(use); mid, r = (V.min(0) + V.max(0)) / 2, np.ptp(V, 0).max() / 2; lights(mid, r * 1.15, INK[gun], key=1.1); yaw, rise, roll = (-58, 14, 0) if gun == 'launcher' else (-24, 16, 6) if gun == 'bladegun' else (-24, 10, 6); picture(path, use, yaw=yaw, rise=rise, roll=roll, W=W, H=W, spp=spp, pad=.03, exposure=dict(freezer=-1., launcher=-.25, rifle=-.35).get(gun, -.6), look='AgX - High Contrast')
    elif gun == 'bladegun':      # the blade itself, seen from above
        import guns; O = guns.openup(gun); use = [O['drum']]
        for n, o in O.items(): o.hide_render = o not in use
        V = corners(use); mid, r = (V.min(0) + V.max(0)) / 2, np.ptp(V, 0).max() / 2; lights(mid, r * 1.3, INK[gun], key=1.1); picture(path, use, yaw=-20, rise=62, roll=14, W=W, H=W, spp=spp, pad=.02, exposure=-3.6, look='AgX - High Contrast')
    else:
        reset(); (missile if kind == 'missile' else ROUND[gun])(); metals(); pt.mode('lit', None); use = [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'tube']; V = corners(use); mid, r = (V.min(0) + V.max(0)) / 2, np.ptp(V, 0).max() / 2; lights(mid, r * 1.1, INK.get(gun, (1, .5, .15)))
        yaw, rise, roll, ex = dict(cartridge=(-14, 8, 48, -.35), shell=(-34, 12, 48, -1.55), dart=(-22, 10, 46, -1.5), grenade=(-26, 10, 48, -1.35), cell=(-16, 12, 48, -.6), tank=(-20, 10, 48, -.95), belt=(-62, 34, 30, -.5), missile=(-24, 12, -138, -1.45)).get((missile if kind == 'missile' else ROUND[gun]).__name__); F = kind != 'missile'
        [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type == 'LIGHT']; lights(mid, r * 1.1, INK.get(gun, (1, .5, .15)), flip=F); picture(path, use, yaw=yaw, rise=rise, roll=roll, W=W, H=W, spp=spp, pad=.02, exposure=ex, look='AgX - Punchy' if gun in ('shotgun', 'launcher') or not F else 'AgX - High Contrast', flip=F)

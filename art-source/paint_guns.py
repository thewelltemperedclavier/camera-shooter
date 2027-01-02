# Paints, bakes and saves one of the new guns.  python paint_guns.py shotgun|railgun|launcher <size> <samples> [look]
import sys, importlib; from paint import *; import paint as pt, marks as mk, marks_guns as mg
gun = sys.argv[1]; G_ = importlib.import_module(gun)
def flat(g, path, u, v):
    t = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: u, 1: v}).outputs[0]}, extension='CLIP'); t.image = image(f'{OUT}/{gun}_{path}.png'); return g.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs
def marked(g, P, geo):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; N = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs; v = g.ramp(z, mk.Z0, mk.Z1)
    L, R = flat(g, 'l', g.ramp(y, mk.Y1, mk.Y0), v), flat(g, 'r', g.ramp(y, mk.Y0, mk.Y1), v); T = flat(g, 't', g.ramp(x, *mg.TX), g.ramp(y, *mg.TY)); ml, mr, mt = g.ramp(N[0], -.62, -.78), g.ramp(N[0], .62, .78), g.ramp(N[2], .5, .7)
    both = [g.m('MAXIMUM', g.m('MAXIMUM', g.m('MULTIPLY', L[i], ml), g.m('MULTIPLY', R[i], mr)), g.m('MULTIPLY', T[i], mt)) for i in range(3)]; return dict(white=both[0], engrave=both[1], accent=both[2])
def round_drum(g, P, geo):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; a = g.m('ARCTAN2', x, z); u = g.m('FRACT', g.m('ADD', g.m('DIVIDE', a, 2 * math.pi), .5 + 1 / 12)); r = g.m('SQRT', g.m('ADD', g.m('MULTIPLY', x, x), g.m('MULTIPLY', z, z)))
    c = flat(g, 'd', u, g.ramp(y, 0., 1.4)); k = g.m('MULTIPLY', g.ramp(r, .585, .6), g.ramp(g.m('ABSOLUTE', g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[1]), .5, .3)); return dict(white=g.m('MULTIPLY', c[0], k), engrave=0., accent=g.m('MULTIPLY', c[2], k))
def grain(g, P, geo, base, rgh, met, height, bare, d):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; sq = lambda v: g.m('MULTIPLY', v, v); wander = g.noise(g.mapping(P, (1.3, .3, 1.3)), 2.1, 3, .5); fine = g.noise(g.mapping(P, (30, 1.3, 30)), 1., 4, .65); pores = g.ramp(g.noise(g.mapping(P, (64, 4., 64)), 1., 2, .5), .62, .72)
    r = g.m('SQRT', g.m('ADD', sq(g.m('ADD', x, g.m('MULTIPLY_ADD', wander, .9, .15))), sq(g.m('ADD', z, g.m('MULTIPLY_ADD', wander, 1.1, .5))))); ring = g.m('MULTIPLY_ADD', g.m('SINE', g.m('MULTIPLY_ADD', r, 30., g.m('MULTIPLY', fine, 2.2))), .5, .5)
    k = g.m('ADD', g.m('MULTIPLY', ring, .55), g.m('MULTIPLY', fine, .55)); col = g.mix(g.ramp(k, .2, .85), (.062, .021, .0075), (.24, .092, .03)); col = g.mix(g.m('MULTIPLY', pores, .7), col, (.03, .011, .005)); col = g.mix(g.ramp(d['nA'], .35, .7, 0., .35), col, (.13, .042, .014)); return col, g.m('ADD', rgh, g.m('MULTIPLY', pores, .15)), met, g.m('SUBTRACT', height, g.m('MULTIPLY', pores, .12)), bare
# frost: thickest at the nozzle, along the straps and in the corners, thin and feathered elsewhere
FROST = [0.]
def frost(g, P, geo, base, rgh, met, height, d):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; nz = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]; big = g.noise(P, 2.3, 6, .68, 1.4); fine = g.noise(P, 21, 5, .7, .8); tiny = g.noise(P, 95, 3, .7)
    far = g.m('ADD', g.ramp(y, 3.55, 4.3, 0., .3), g.ramp(y, 4.6, 5.9, 0., .5)); strap = None
    for q in (-1.12, -.1, .94): k = g.ramp(g.m('ABSOLUTE', g.m('SUBTRACT', y, q)), .07, .34, .34, 0.); strap = k if strap is None else g.m('MAXIMUM', strap, k)
    strap = g.m('MULTIPLY', strap, g.ramp(y, 1.3, 1.5, 1., 0.)); a = g.m('ADD', g.m('ADD', far, strap), g.m('MULTIPLY', d['cav'], .22)); a = g.m('ADD', a, g.m('MULTIPLY', nz, .1)); a = g.m('ADD', a, FROST[0])
    a = g.m('ADD', a, g.m('ADD', g.m('MULTIPLY', g.m('SUBTRACT', big, .5), 1.5), g.m('MULTIPLY', g.m('SUBTRACT', fine, .5), .7))); m = g.ramp(a, .3, .62, smooth=True); m = g.m('MULTIPLY', m, g.ramp(g.m('ADD', a, g.m('SUBTRACT', tiny, .5)), .25, .75, .45, 1.))
    base = g.mix(g.m('MULTIPLY', m, .93), base, g.mix(tiny, (.5, .66, .78), (.92, .97, 1.))); rgh = g.fmix(m, rgh, g.m('MULTIPLY_ADD', tiny, .35, .5)); met = g.fmix(m, met, 0.); height = g.m('ADD', height, g.m('MULTIPLY', m, g.m('MULTIPLY_ADD', fine, .55, g.m('MULTIPLY', tiny, .4)))); return base, rgh, met, height
def colours():
    q = lambda n, *a, **k: paint(MATS[n], *a, **k) if n in MATS else None; soil = dict(dirt=(.05, .042, .032))
    q('black', (.0145, .0147, .016), .25, .5, .7, (.3, .3, .31), marks=marked, dirt_amt=.35, **soil); q('gunmetal', (.07, .073, .08), .9, .36, .5, (.5, .5, .51), marks=marked, dirt_amt=.5, vary=.25); q('steel', (.33, .33, .34), 1., .32, .3, (.55, .55, .56), dirt=(.03, .022, .015), dirt_amt=.8)
    q('optic', (.0165, .017, .0185), .2, .47, .62, (.36, .36, .37), marks=marked, dirt_amt=.35, edge=.022, **soil); q('grip', (.017, .0172, .018), .0, .68, .12, (.05, .05, .05), 0., .5, stipple=(62, .32), scratches=.1, dirt=(.06, .05, .037), dirt_amt=.5, bumpdist=.012)
    q('rubber', (.012, .012, .0125), .0, .82, .08, (.05, .05, .05), 0., .7, dirt=(.07, .06, .045), dirt_amt=.45, scratches=.05); q('dark', (.003, .003, .003), .0, .9, 0., dirt_amt=0.); q('window', (.022, .017, .012), .0, .16, 0., scratches=.35, dirt_amt=.2); q('lens', (.35, .42, .5), .0, .06, 0., scratches=0., dirt_amt=.15)
    q('mag', (.019, .0192, .02), .0, .55, .25, (.07, .07, .07), 0., .45, grain=(40, .05), marks=marked, dirt=(.06, .05, .037), dirt_amt=.45, scratches=.45); q('brass', (.55, .33, .1), 1., .26, .2, (.7, .5, .25), dirt_amt=.45); q('copper', (.5, .2, .1), 1., .3, .2, (.6, .3, .2))
    if gun == 'shotgun':      # blued steel gone silver on its edges, walnut, red plastic
        q('receiver', (.026, .029, .038), .8, .34, .85, (.48, .48, .49), marks=marked, dirt=(.045, .034, .022), dirt_amt=.45, vary=.28, accent=(.55, .035, .015)); q('wood', (.2, .08, .03), .0, .36, .55, (.34, .2, .1), 0., .62, grain=(30, .02), marks=marked, dirt=(.03, .018, .01), dirt_amt=.55, scratches=.45, extra=grain, bumpdist=.016)
        q('shell', (.42, .016, .01), .0, .3, .25, (.55, .12, .08), 0., .5, grain=(70, .03), scratches=.45, dirt_amt=.4); q('accent', (.8, .16, .02), .0, .5, .1, dirt_amt=.35)
    if gun == 'railgun':      # ceramic that shows dark where it chips
        pt.CHIP[:] = [.68, .78]; q('ceramic', (.52, .51, .475), .0, .36, .85, (.045, .045, .05), 0., .5, grain=(60, .006), marks=marked, dirt=(.1, .08, .058), dirt_amt=.95, vary=.1, scratches=.5, accent=(.028, .029, .032), white=(.72, .16, .02)); pt.CHIP[:] = [.5, .6]; q('coil', (.55, .23, .1), 1., .3, .3, (.7, .36, .2), dirt=(.05, .025, .012), dirt_amt=.8, vary=.2)
    if gun == 'launcher':     # army paint, chipped to the metal
        q('olive', (.105, .118, .056), .0, .55, .8, (.38, .37, .35), marks=marked, dirt=(.05, .04, .026), dirt_amt=.7, vary=.2, scratches=.85, accent=(.72, .4, .02)); q('drum', (.026, .027, .029), .7, .42, .8, (.42, .42, .43), marks=round_drum, dirt=(.04, .033, .024), dirt_amt=.6, vary=.24, accent=(.72, .4, .02))
        q('nose', (.72, .42, .025), .0, .4, .3, (.4, .36, .28), dirt_amt=.45); q('accent', (.74, .42, .02), .0, .5, .35, (.4, .36, .28), dirt_amt=.45)
    if gun == 'arcgun':       # machine yellow, chipped and greasy, brown porcelain, a lot of copper
        pt.CHIP[:] = [.7, .8]; q('yellow', (.7, .345, .014), .0, .46, .82, (.3, .29, .28), marks=marked, dirt=(.05, .034, .02), dirt_amt=.9, vary=.14, scratches=.75, accent=(.018, .018, .02), white=(.74, .7, .6)); q('porcelain', (.13, .032, .013), .0, .1, .2, (.55, .5, .42), 0., .55, grain=(20, .004), scratches=.12, dirt=(.05, .04, .03), dirt_amt=.55, vary=.22); pt.CHIP[:] = [.5, .6]
        q('copper', (.56, .225, .1), 1., .24, .25, (.75, .38, .2), dirt=(.06, .03, .015), dirt_amt=.8, vary=.3); q('coil', (.55, .21, .085), 1., .27, .3, (.75, .38, .2), dirt=(.04, .02, .01), dirt_amt=.9, vary=.2); q('dial', (.66, .63, .54), .0, .45, 0., scratches=.2, dirt_amt=.5); q('accent', (.52, .018, .01), .0, .38, .35, (.4, .38, .36), dirt_amt=.45)
    if gun == 'freezer':      # steel, white and blue enamel, frost over all of it
        pt.CHIP[:] = [.7, .8]; q('tank', (.5, .515, .535), 1., .2, .1, (.7, .7, .72), grain=(40, .004), scratches=.35, dirt=(.05, .06, .07), dirt_amt=.35, vary=.14, over=frost); q('fin', (.55, .57, .6), 1., .25, .1, dirt_amt=.3, over=frost); q('white', (.6, .635, .655), .0, .4, .78, (.3, .3, .31), marks=marked, dirt=(.09, .085, .075), dirt_amt=.8, vary=.1, scratches=.55, accent=(.02, .12, .28), white=(.7, .06, .03), over=frost)
        pt.CHIP[:] = [.5, .6]; q('blue', (.022, .145, .33), .0, .38, .8, (.45, .45, .46), dirt=(.03, .03, .03), dirt_amt=.6, vary=.2, scratches=.6, over=frost); q('gunmetal', (.07, .073, .08), .9, .36, .5, (.5, .5, .51), marks=marked, dirt_amt=.5, vary=.25, over=frost); q('steel', (.42, .43, .45), 1., .28, .3, (.6, .6, .62), dirt=(.03, .025, .02), dirt_amt=.6, over=frost)
        q('dial', (.7, .69, .64), .0, .4, 0., scratches=.15, dirt_amt=.4); q('accent', (.55, .02, .012), .0, .4, .2, dirt_amt=.3)
    if gun == 'minigun':      # desert paint, chipped to the metal, and barrels that have been hot
        q('sand', (.335, .24, .13), .0, .56, .82, (.37, .36, .34), marks=marked, dirt=(.07, .05, .03), dirt_amt=.85, vary=.2, scratches=.85, accent=(.03, .027, .025), white=(.56, .06, .025)); q('barrel', (.032, .031, .035), .9, .33, .75, (.42, .42, .43), dirt=(.06, .035, .02), dirt_amt=.7, vary=.3, scratches=.6); q('accent', (.6, .05, .02), .0, .45, .4, (.4, .38, .36), dirt_amt=.5)
    if gun == 'gravgun':      # plum lacquer over metal, brushed titanium
        q('hull', (.066, .0165, .078), .45, .25, .8, (.44, .42, .44), marks=marked, dirt=(.035, .03, .035), dirt_amt=.55, vary=.16, scratches=.6, accent=(.86, .3, .6), white=(.62, .58, .62)); q('titan', (.4, .375, .365), 1., .28, .4, (.62, .6, .6), grain=(50, .006), marks=marked, dirt=(.05, .04, .04), dirt_amt=.6, vary=.16, scratches=.5)
    if gun == 'bladegun':     # the orange of a power tool, with sawdust in its corners
        q('orange', (.64, .145, .01), .0, .43, .8, (.33, .32, .31), marks=marked, dirt=(.16, .11, .06), dirt_amt=.75, vary=.14, scratches=.7, accent=(.02, .02, .022), white=(.72, .7, .64)); q('blade', (.5, .5, .515), 1., .2, .35, (.75, .75, .77), grain=(60, .005), dirt=(.06, .03, .02), dirt_amt=.45, vary=.2, scratches=.6); q('accent', (.7, .67, .58), .0, .45, .4, (.4, .38, .36), dirt_amt=.5)
# more of the picture for what the player looks at: the back, the top and the left, close to the eye
def weight(c, n):
    near = 1.35 if c.y < 1.0 else 1.1 if c.y < 2. else .85 if c.y < 3.8 else .66
    if c.y < -1.7: near = .55
    k = 1.55 if n.y < -.45 else 1.2 if (n.z > .35 or n.x < -.35) else .4 if n.y > .6 else .5 if n.z < -.5 else .74
    return near * k * (1.15 if c.z > .25 and c.y < 1.3 else .7 if c.z < -.85 else 1.)
if __name__ == '__main__':
    size, k = int(sys.argv[2]), float(sys.argv[3]); getattr(mg, gun)(); reset(); P = G_.build(); colours(); src = [P[n] for n in ('body', 'slide', 'bolt', 'trigger', 'mag', 'drum') if n in P]; t = time.time()
    if len(sys.argv) > 4:
        from preview import *; mode('lit', None); studio = importlib.import_module('parts'); dz = getattr(G_, 'DZ', 0)
        for m in bpy.data.materials:
            c = COL.get(m.name) if m.name in ('glass', 'screen') else (.1, .9, .75, 0, .3) if m.name == 'glow' else None
            if c: m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Roughness'].default_value = c[4]; b.inputs['Alpha'].default_value = .1 if m.name == 'glass' else 1
            if c and m.name == 'glow': b.inputs['Emission Color'].default_value = (.1, .9, .75, 1); b.inputs['Emission Strength'].default_value = 5
        if 'drum' in P: P['drum'].data.transform(Matrix.Translation((0, 0, dz)))
        studio.studio(); studio.shots(sys.argv[4], list(P.values()), G_.SIGHT, shoot, 5, sys.argv[5] if len(sys.argv) > 5 else ''); sys.exit()
    unwrap(src, weight, margin=.0022); print('unwrapped', round(time.time() - t, 1), flush=True); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{gun}.blend')
    bake(src, gun, size, [max(1, int(m * k)) for m in (12, 24, 12)]); mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{gun}.blend')

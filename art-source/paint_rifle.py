import sys; from paint import *; import rifle, marks as mk
def rifle_marks(g, P, geo):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; nx = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[0]; v = g.ramp(z, mk.Z0, mk.Z1); out = None
    for path, u, mask in (('marks_l', g.ramp(y, mk.Y1, mk.Y0), g.ramp(nx, -.75, -.9)), ('marks_r', g.ramp(y, mk.Y0, mk.Y1), g.ramp(nx, .75, .9))):
        t = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: u, 1: v}).outputs[0]}, extension='CLIP'); t.image = image(f'{OUT}/{path}.png'); c = g.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs
        w = [g.m('MULTIPLY', c[i], mask) for i in (0, 1)]; a = g.m('MULTIPLY', c[2], g.ramp(g.m('ABSOLUTE', nx), .3, .5)) if False else c[2]
        a = g.m('MULTIPLY', a, g.ramp(nx, 0, -.1) if path == 'marks_l' else g.ramp(nx, -.1, 0)); w.append(a); out = w if out is None else [g.m('MAXIMUM', p, q) for p, q in zip(out, w)]
    nz = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]
    t = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: g.ramp(y, -1.6, 4.6), 1: g.ramp(x, .2, -.2)}).outputs[0]}, extension='CLIP'); t.image = image(f'{OUT}/marks_t.png'); m = g.m('MULTIPLY', g.ramp(nz, .8, .95), g.ramp(z, .37, .38)); m = g.m('MULTIPLY', m, g.ramp(z, .42, .4))
    return dict(white=g.m('MAXIMUM', out[0], g.m('MULTIPLY', t.outputs[0], g.m('MULTIPLY', m, .8))), engrave=out[1], accent=out[2])
only_paint = lambda g, P, geo: {**rifle_marks(g, P, geo), 'accent': 0.}
def colours():
    M = MATS; q = lambda n, *a, **k: paint(M[n], *a, **k) if n in M else None
    q('receiver', (.034, .036, .041), .35, .46, .6, (.4, .4, .41), marks=only_paint, dirt=(.05, .042, .032), dirt_amt=.38, vary=.2)
    q('black', (.014, .0142, .0155), .25, .5, .7, (.3, .3, .31), marks=only_paint, dirt=(.05, .042, .032), dirt_amt=.35)
    q('gunmetal', (.075, .078, .085), .9, .36, .5, (.5, .5, .51), dirt_amt=.5, vary=.25)
    q('steel', (.33, .33, .34), 1., .32, .3, (.55, .55, .56), dirt=(.03, .022, .015), dirt_amt=.8)
    q('tan', (.212, .142, .079), .0, .58, .55, (.36, .35, .34), marks=rifle_marks, dirt=(.045, .032, .02), dirt_amt=.6, vary=.14, scratches=.7)
    q('optic', (.0165, .017, .0185), .2, .47, .62, (.36, .36, .37), marks=only_paint, dirt=(.05, .043, .034), dirt_amt=.35, edge=.022)
    q('grip', (.017, .0172, .018), .0, .68, .12, (.05, .05, .05), 0., .5, stipple=(62, .32), scratches=.1, dirt=(.06, .05, .037), dirt_amt=.5, bumpdist=.012)
    q('mag', (.019, .0192, .02), .0, .55, .25, (.07, .07, .07), 0., .45, grain=(40, .05), marks=only_paint, dirt=(.06, .05, .037), dirt_amt=.45, scratches=.45)
    q('rubber', (.012, .012, .0125), .0, .82, .08, (.05, .05, .05), 0., .7, dirt=(.07, .06, .045), dirt_amt=.45, scratches=.05)
    q('dark', (.003, .003, .003), .0, .9, 0., dirt_amt=0.); q('window', (.022, .017, .012), .0, .16, 0., scratches=.35, dirt_amt=.2)
    q('lens', (.35, .42, .5), .0, .06, 0., scratches=0., dirt_amt=.15); q('accent', (.62, .1, .012), .0, .62, .1, (.4, .16, .08), 0., .6, grain=(70, .06), dirt_amt=.4)
    q('brass', (.55, .33, .1), 1., .28, .2, (.7, .5, .25), dirt_amt=.5); q('copper', (.5, .2, .1), 1., .3, .2, (.6, .3, .2))
near_imp = lambda c, n: (1.75 if n.y < -.45 else 1.25 if (n.z > .35 or n.x < -.35) else .42 if n.y > .6 else .8) * (1.3 if c.z > .25 and c.y < .8 else .62 if (c.y < -1.75 or c.z < -.9) else 1.)
far_imp = lambda c, n: (1.25 if (n.z > .3 or n.x < -.3 or n.y < -.5) else .45 if n.y > .6 else .85) * (.8 if c.y > 4.4 else 1.)
if __name__ == '__main__':
    size, k = int(sys.argv[1]), float(sys.argv[2]); reset(); P = rifle.build(); colours()
    A = [P['near'], P['bolt'], P['handle'], P['trigger']]; B = [P['far'], P['mag']]; t = time.time()
    unwrap(A, near_imp); unwrap(B, far_imp); print('unwrapped', round(time.time() - t, 1), flush=True)
    if len(sys.argv) > 3:
        mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/rifle.blend'); sys.exit()
    spp = [max(1, int(n * k)) for n in (12, 24, 12)]; bake(A, 'rifle_a', size, spp); bake(B, 'rifle_b', size, spp); mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/rifle.blend')

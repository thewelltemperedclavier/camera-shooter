import sys; from hands import *; from paint import *
def colours():
    A = lambda g, n: g.n('ShaderNodeAttribute', attribute_name=n).outputs['Fac']
    def glove(g, P, geo, base, rgh, met, height, bare, q):
        f, t, p = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; nz = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs; al = A(g, 'al'); th = A(g, 'thumb')
        wob = g.m('MULTIPLY', g.m('SUBTRACT', q['nA'], .5), .25); s1 = g.m('ADD', nz[2], wob)                                   # palm side of the seams
        tip = g.m('MULTIPLY', g.m('SUBTRACT', al, 2.28), 3.); web = g.m('SUBTRACT', .2, g.n('ShaderNodeVectorMath', {0: g.n('ShaderNodeVectorMath', {0: P, 1: (.72, .42, .2)}, operation='SUBTRACT').outputs[0]}, operation='LENGTH').outputs['Value']); web = g.m('MULTIPLY', web, 4.)
        tpalm = g.m('MULTIPLY', g.m('SUBTRACT', th, .5), 2.); sd = g.m('MAXIMUM', g.m('MAXIMUM', g.m('SUBTRACT', s1, .12), tip), web); sued = g.ramp(sd, -.02, .02); seam = g.ramp(g.m('ABSOLUTE', sd), 0., .1, 1., 0., True); st = g.m('ABSOLUTE', g.m('SUBTRACT', g.m('ABSOLUTE', sd), .19)); stp = g.ramp(g.m('SINE', g.m('MULTIPLY', g.m('ADD', f, g.m('MULTIPLY', t, .8)), 165.)), -.1, .35); stitch = g.m('MULTIPLY', g.ramp(st, .04, .012), stp)
        sc = g.mix(g.ramp(q['nB'], .35, .65), (.058, .062, .063), (.094, .098, .097)); kn = g.mix(g.ramp(q['nB'], .3, .7), (.022, .023, .024), (.036, .037, .037)); base = g.mix(sued, kn, sc); base = g.mix(g.m('MULTIPLY', seam, .75), base, (.012, .011, .009)); base = g.mix(g.m('MULTIPLY', stitch, .85), base, (.55, .15, .03))
        w = 0.
        for c, amp, wid in ((.0, .55, .16), (1., 1., .15), (2., .7, .12)): d = g.m('SUBTRACT', al, c); w = g.m('ADD', w, g.m('MULTIPLY', g.m('MULTIPLY', g.ramp(g.m('SINE', g.m('ADD', g.m('MULTIPLY', al, 46.), g.m('MULTIPLY', q['nA'], 9.))), -1., 1.), g.ramp(g.m('ABSOLUTE', d), 0., wid, 1., 0., True)), amp))
        weave = g.m('MULTIPLY', g.noise(P, 85, 2, .5), g.fmix(sued, .5, .22)); height = g.m('ADD', g.m('ADD', weave, g.m('MULTIPLY', w, .8)), g.m('SUBTRACT', g.m('MULTIPLY', stitch, .7), g.m('MULTIPLY', seam, 1.3)))
        base = g.mix(g.m('MULTIPLY', w, .25), base, (.02, .018, .015)); return base, g.fmix(sued, .93, .78), 0., height, 0.
    paint(MATS['glove'], (.05, .05, .045), rough=.9, wear=0., scratches=0., dirt=(.09, .07, .048), dirt_amt=.35, extra=glove, bumpdist=.012, edge=.01)
    paint(MATS['tpr'], (.0135, .0135, .0145), rough=.5, wear=.35, bare=(.055, .055, .055), bare_metal=0., bare_rough=.65, scratches=.35, dirt=(.075, .06, .042), dirt_amt=.55, grain=(70, .05), edge=.02)
    def patch(g, P, geo, base, rgh, met, height, bare, q):
        f, t, p = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; v = g.m('DIVIDE', g.m('SUBTRACT', f, .565), .2); u = g.m('DIVIDE', g.m('ADD', t, .06), g.m('ADD', .25, g.m('MULTIPLY', v, .04))); x = g.m('MULTIPLY', g.m('ABSOLUTE', u), 1.15 * .75); m = 0.
        for o in (.15, .52): m = g.m('MAXIMUM', m, g.ramp(g.m('ABSOLUTE', g.m('SUBTRACT', g.m('ADD', v, o), x)), .085, .06))
        m = g.m('MULTIPLY', m, g.ramp(g.m('ABSOLUTE', u), .55, .52)); e = g.m('MAXIMUM', g.m('ABSOLUTE', u), g.m('ABSOLUTE', v)); stt = g.m('MULTIPLY', g.ramp(g.m('ABSOLUTE', g.m('SUBTRACT', e, .86)), .035, .015), g.ramp(g.m('SINE', g.m('MULTIPLY', g.m('ADD', f, t), 125.)), -.1, .3))
        base = g.mix(g.m('MULTIPLY', m, .92), base, (.62, .115, .014)); base = g.mix(g.m('MULTIPLY', stt, .8), base, (.24, .19, .13)); return base, g.fmix(m, .85, .55), 0., g.m('ADD', g.m('MULTIPLY', g.noise(P, 85, 2, .5), .4), g.m('MULTIPLY', stt, .6)), 0.
    paint(MATS['patch'], (.028, .028, .027), rough=.85, wear=0., scratches=0., dirt=(.09, .07, .048), dirt_amt=.3, extra=patch, edge=.01, bumpdist=.012)
    def strap(g, P, geo, base, rgh, met, height, bare, q):
        f, t, p = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; r = g.m('SINE', g.m('MULTIPLY', f, 210.)); return base, .88, 0., g.m('ADD', g.m('MULTIPLY', r, .25), g.m('MULTIPLY', g.noise(P, 85, 2, .5), .3)), 0.
    paint(MATS['strap'], (.02, .02, .0205), rough=.85, wear=0., scratches=0., dirt=(.09, .07, .048), dirt_amt=.4, extra=strap, edge=.01, bumpdist=.012)
    def camo(g, P, geo, base, rgh, met, height, bare, q):
        Q = g.mapping(P, (.8, 1.15, 1.15)); b = (.2, .165, .108)
        def blob(seed, scale, th, soft=.012): return g.ramp(g.noise(g.mapping(Q, (1, 1, 1), (0, 0, 0), (seed, seed * 1.7, -seed)), scale, 3, .62, .35), th, th + soft)
        c = g.mix(blob(3.1, 1.5, .53), b, (.088, .1, .061)); c = g.mix(blob(8.7, 1.9, .57), c, (.082, .056, .035)); c = g.mix(blob(15.2, 2.4, .62), c, (.33, .285, .2)); c = g.mix(blob(23.9, 3.2, .655), c, (.026, .026, .02))
        c = g.mix(1., c, g.n('ShaderNodeCombineColor', {0: g.ramp(q['nB'], .3, .7, .82, 1.15), 1: g.ramp(q['nB'], .3, .7, .82, 1.15), 2: g.ramp(q['nB'], .3, .7, .82, 1.15)}).outputs[0], 'MULTIPLY'); f = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs[0]; ang = A(g, 'ang'); st = 0.
        for x in (-.60, -.635): st = g.m('MAXIMUM', st, g.m('MULTIPLY', g.ramp(g.m('ABSOLUTE', g.m('SUBTRACT', f, x)), .012, .005), g.ramp(g.m('SINE', g.m('MULTIPLY', ang, 6.2832 * 46)), -.2, .2)))
        c = g.mix(g.m('MULTIPLY', st, .8), c, (.3, .26, .18)); rip = g.m('MAXIMUM', g.ramp(g.m('SINE', g.m('MULTIPLY', f, 128.)), .92, .99), g.ramp(g.m('SINE', g.m('MULTIPLY', ang, 6.2832 * 70)), .92, .99))
        return c, .93, 0., g.m('ADD', g.m('ADD', g.m('MULTIPLY', g.noise(P, 60, 3, .6), .3), g.m('MULTIPLY', rip, .16)), g.m('MULTIPLY', st, .6)), 0.
    paint(MATS['sleeve'], (.2, .165, .108), rough=.93, wear=0., scratches=0., dirt=(.05, .04, .026), dirt_amt=.5, extra=camo, edge=.01, bumpdist=.012)
def rest_parts(G):
    objs = [mesh_np(G.V, G.F, 'glove', 'glove')]; me = objs[0].data; a = me.attributes.new('al', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.where(G.fid == 4, G.al + .0, np.where(G.fid >= 0, G.al, -1)).astype(np.float32)); a = me.attributes.new('thumb', 'FLOAT', 'POINT'); a.data.foreach_set('value', (G.fid == 4).astype(np.float32))
    for i, p in enumerate(G.parts): objs.append(mesh_np(p['V'], p['F'], f'pad{i}', p['mat']))
    V, F, i = sleeve((-.4, 0, .01), (-1, 0, 0), (-9, 0, .01), up=(0, 0, 1)); o = mesh_np(V, F, 'sleeve', 'sleeve'); objs.append(o); a = o.data.attributes.new('ang', 'FLOAT', 'CORNER'); ang = []
    for f in F:
        v = [q % NV for q in f]; 
        if max(v) - min(v) > NV / 2: v = [q + NV if q < NV / 2 else q for q in v]
        ang += [q / NV for q in v]
    a.data.foreach_set('value', np.array(ang, np.float32)); return objs, np.array(ang)
if __name__ == '__main__':
    size, k = int(sys.argv[1]), float(sys.argv[2]); reset(); G = Glove().dress(); objs, ang = rest_parts(G); colours(); sl = objs[-1]; rest = objs[:-1]
    # the sleeve unrolls into a clean strip; everything else is unwrapped by angle, into the space above it
    me = sl.data; uv = me.uv_layers.new(name='UVMap'); li = 0; SH = .36
    for p in me.polygons:
        for l, vi in zip(p.loop_indices, p.vertices):
            row = vi // NV; a_ = ang[l]; u = ARCS[row] / ARM * .97 + .028 if row <= NU else (.028 - .009 * (row - NU)); uv.data[l].uv = (.002 + u * .994, .004 + a_ * (SH - .008))
    imp = lambda c, n: 1.25 if (n.z < -.2 or c.y > .3) else .85
    for o in rest: smooth(o, 180)
    unwrap(rest, imp, angle=66)
    for o in rest:
        u = o.data.uv_layers.active.data; co = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', co); co = co.reshape(-1, 2); co[:, 0] = co[:, 0]; co[:, 1] = SH + .004 + co[:, 1] * (1 - SH - .004); u.foreach_set('uv', co.ravel())
    np.savez(OUT + '/hands_uv.npz', **{f'uv{i}': (lambda c: (o.data.uv_layers.active.data.foreach_get('uv', c), c)[1])(np.empty(len(o.data.loops) * 2, np.float32)).reshape(-1, 2) for i, o in enumerate(objs)}, **{f'f{i}': np.array([[l.vertex_index for l in o.data.loops]]).reshape(-1) for i, o in enumerate(objs)}, **{f'n{i}': np.array([p.loop_total for p in o.data.polygons]) for i, o in enumerate(objs)}, count=len(objs))
    if len(sys.argv) > 3: mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/hands.blend'); sys.exit()
    bake(objs, 'hands', size, [max(1, int(n * k)) for n in (12, 24, 12)]); mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/hands.blend')

# What death does to skin, cloth, hair, teeth and eyes. Colours are linear.
from make import *
DYE = dict(warden=dict(sat=.25, val=.30, tint=(.86, .95, 1.1)), suit=dict(sat=.7, val=1.25, tint=(1.0, .97, .9)), worker=dict(sat=.62, val=.62, tint=(.95, .92, .82)), drifter=dict(sat=.7, val=1.05, tint=(1., .96, .86)), gown=dict(sat=.22, val=.78, tint=(1., .95, .84)), spitter=dict(sat=.55, val=.8, tint=(1., .95, .8)))
SKIN = dict(warden=(.60, .64, .58, .40), suit=(.62, .6, .5, .30), worker=(.95, 1.0, .9, .42), drifter=(.56, .58, .44, .36), gown=(.66, .72, .66, .32), spitter=(.80, .84, .60, .30))      # tint, how grey
SEED = dict(warden=41.3, suit=0., worker=7.3, drifter=13.1, gown=21.7, spitter=31.9)
def tex(g, path, uv, data=False): return g.n('ShaderNodeTexImage', {'Vector': uv}, image=image(path, data), interpolation='Cubic')
def attr(g, n): return g.n('ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def dist(g, P, c): o = g.n('ShaderNodeVectorMath', operation='DISTANCE'); g.put(P, o.inputs[0]); o.inputs[1].default_value = tuple(c); return o.outputs['Value']
def axis(g, P): return g.n('ShaderNodeSeparateXYZ', {'Vector': P}).outputs
ACID = (.42, 1., .05)
def finish(g, mat, base, rgh, height, alpha, ao, dist_=.01, nrm=None, lamp=None):
    bump = g.n('ShaderNodeBump', {'Strength': 1., 'Distance': dist_, 'Height': height, **({'Normal': nrm} if nrm else {})}); bsdf = g.n('ShaderNodeBsdfPrincipled', {'Base Color': base, 'Roughness': rgh, 'Normal': bump}); em = g.n('ShaderNodeEmission'); out = g.n('ShaderNodeOutputMaterial')
    if alpha is not None: g.put(alpha, bsdf.inputs['Alpha'])
    if lamp is not None: bsdf.inputs['Emission Color'].default_value = (*ACID, 1); g.put(g.m('MULTIPLY', lamp, float(os.environ.get('LAMP', .3))), bsdf.inputs['Emission Strength'])
    orm = g.n('ShaderNodeCombineColor', {0: rgh, 1: 1. if alpha is None else alpha, 2: ao}).outputs[0]; t = g.n('ShaderNodeTexImage'); PAINTED[mat.name] = dict(g=g, base=base, orm=orm, bsdf=bsdf, em=em, out=out, tex=t, lamp=g.n('ShaderNodeCombineColor', {0: 0. if lamp is None else lamp, 1: 0., 2: 0.}).outputs[0]); g.t.links.new(bsdf.outputs[0], out.inputs[0])
def skin(mat, who, path, mark):
    g = Graph(mat); P = g.n('ShaderNodeTexCoord').outputs['Object']; Q = g.mapping(P, loc=(SEED[who], 0, 0)); uv = g.n('ShaderNodeUVMap', uv_map='src'); c = tex(g, path, uv).outputs[0]; ao = attr(g, 'ao'); x, y, z = axis(g, P)[:3]
    n1, n2, n3, n4 = g.noise(Q, 7, 5, .6), g.noise(Q, 24, 5, .62), g.noise(Q, 95, 4, .6), g.noise(Q, 420, 3, .6); r, gg, b, grey = SKIN[who]
    lum = g.n('ShaderNodeRGBToBW', {'Color': c}).outputs[0]; c = g.mix(grey + .3, c, g.n('ShaderNodeCombineColor', {0: lum, 1: lum, 2: lum}).outputs[0]); c = g.mix(1., c, (r, gg, b), 'MULTIPLY')
    if who == 'worker': c = g.mix(.45, c, (.17, .18, .15))
    c = g.mix(g.m('MULTIPLY', g.ramp(n1, .5, .68), .6), c, (.105, .062, .066)); c = g.mix(g.m('MULTIPLY', g.ramp(g.noise(g.mapping(Q, loc=(3, 5, 1)), 5, 4, .6), .52, .7), .5), c, (.235, .235, .125)); c = g.mix(g.m('MULTIPLY', g.ramp(n2, .52, .7), .35), c, (.07, .055, .048)); c = g.mix(g.m('MULTIPLY', g.ramp(n3, .55, .72), .3), c, (.32, .3, .24))
    v = g.m('ABSOLUTE', g.m('SUBTRACT', g.noise(Q, 13, 3, .5, 1.2), .5)); vein = g.m('MULTIPLY', g.ramp(v, .0, .02, 1., 0.), g.ramp(g.noise(g.mapping(Q, loc=(9, 2, 4)), 6, 2), .42, .58)); c = g.mix(g.m('MULTIPLY', vein, .55), c, (.055, .06, .085))
    ey = g.m('MINIMUM', dist(g, P, mark['eye.L']), dist(g, P, mark['eye.R'])); soc = g.ramp(g.m('ADD', ey, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .02)), .016, .046, 1., 0., True); c = g.mix(g.m('MULTIPLY', soc, .9), c, (.022, .014, .015))
    m = dist(g, g.mapping(P, (1., .6, 1.)), mark['mouth'] * np.array([1., .6, 1.])); mo = g.ramp(g.m('ADD', m, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .09)), .034, .062, 1., 0., True); mz = float(mark['mouth'][2])
    drip = g.m('MULTIPLY', g.m('MULTIPLY', g.ramp(g.noise(g.mapping(Q, (75, 75, 5)), 1., 3, .5), .5, .58), g.ramp(z, mz - .26, mz - .03)), g.m('MULTIPLY', g.ramp(z, mz - .02, mz + .012, 1., 0.), g.ramp(g.m('ABSOLUTE', x), .03, .075, 1., 0.))); st = g.m('MAXIMUM', mo, drip, clamp=True); c = g.mix(g.m('MULTIPLY', st, .93), c, (.030, .0125, .009) if who != 'spitter' else (.034, .026, .009)); lamp = None
    if who == 'spitter': c, lamp, wet = sick(g, c, P, Q, x, y, z, n2, n3, mo, mz)
    hd = g.m('MINIMUM', dist(g, P, mark['finger3-3.L']), dist(g, P, mark['finger3-3.R'])); gr = g.ramp(g.m('ADD', hd, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .16)), .05, .17, 1., 0.); c = g.mix(g.m('MULTIPLY', gr, .8), c, (.042, .028, .021))
    wo = g.noise(g.mapping(Q, loc=(1, 8, 6)), 8.5, 3, .55); w = g.ramp(wo, .655, .672); rim = g.m('SUBTRACT', g.ramp(wo, .63, .655), w, clamp=True); c = g.mix(g.m('MULTIPLY', rim, .6), c, (.30, .24, .17)); c = g.mix(w, c, g.mix(g.ramp(n3, .4, .6), (.028, .010, .008), (.085, .036, .022)))
    c = g.mix(1., c, g.n('ShaderNodeCombineColor', {0: g.ramp(ao, .1, .9, .22, 1.), 1: g.ramp(ao, .1, .9, .18, 1.), 2: g.ramp(ao, .1, .9, .18, 1.)}).outputs[0], 'MULTIPLY')
    rgh = g.m('ADD', .5, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .5)); rgh = g.fmix(g.m('MAXIMUM', w, g.m('MULTIPLY', st, .7)), rgh, .3); rgh = g.fmix(wet, rgh, .16) if who == 'spitter' else rgh; wr = g.noise(g.mapping(Q, (30, 30, 150)), 1., 4, .6)
    hgt = g.m('ADD', g.m('MULTIPLY', n3, .16), g.m('MULTIPLY', n4, .07)); hgt = g.m('ADD', hgt, g.m('MULTIPLY', wr, .12)); hgt = g.m('ADD', hgt, g.m('MULTIPLY', vein, .1)); hgt = g.m('ADD', hgt, g.m('MULTIPLY', rim, .12)); hgt = g.m('SUBTRACT', hgt, g.m('MULTIPLY', w, g.m('ADD', .28, g.m('MULTIPLY', n3, .3)))); hgt = g.m('ADD', hgt, g.m('MULTIPLY', n2, .25)); finish(g, mat, c, rgh, hgt, None, ao, lamp=lamp)
def sick(g, c, P, Q, x, y, z, n2, n3, mo, mz):      # sore skin round the boils, thin skin over the sac, and what runs out of the mouth
    near, sac = attr(g, 'near'), attr(g, 'sac'); e = g.m('ADD', near, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .035)); v = g.m('ABSOLUTE', g.m('SUBTRACT', g.noise(g.mapping(Q, loc=(6, 1, 3)), 22, 3, .5, 1.6), .5)); web = g.ramp(v, .0, .035, 1., 0.)
    c = g.mix(g.m('MULTIPLY', g.ramp(e, .015, .085, 1., 0.), .5), c, (.30, .27, .085)); c = g.mix(g.m('MULTIPLY', g.ramp(e, .0, .034, 1., 0., True), .8), c, (.155, .030, .028)); c = g.mix(g.m('MULTIPLY', g.m('MULTIPLY', web, g.ramp(e, .02, .10, 1., 0.)), .7), c, (.050, .012, .030))
    thin = g.ramp(sac, .18, .72, smooth=True); c = g.mix(g.m('MULTIPLY', thin, .85), c, (.47, .44, .085)); c = g.mix(g.m('MULTIPLY', g.m('MULTIPLY', thin, web), .85), c, (.095, .020, .018))
    run = g.m('MULTIPLY', g.ramp(g.noise(g.mapping(Q, (62, 62, 3.4), loc=(2, 7, 0)), 1., 3, .5), .53, .575), g.m('MULTIPLY', g.m('MULTIPLY', g.ramp(z, mz - .42, mz - .06), g.ramp(z, mz - .03, mz, 1., 0.)), g.m('MULTIPLY', g.ramp(g.m('ABSOLUTE', x), .035, .085, 1., 0.), g.ramp(y, .0, -.05)))); wet = g.m('MAXIMUM', run, g.m('MULTIPLY', g.ramp(mo, .72, .98), g.ramp(n3, .42, .56)), clamp=True); c = g.mix(g.m('MULTIPLY', wet, .9), c, (.50, .56, .06))
    return c, g.m('MAXIMUM', g.m('MULTIPLY', g.m('MULTIPLY', thin, .62), g.m('SUBTRACT', 1., g.m('MULTIPLY', web, .85))), g.m('MULTIPLY', wet, .8)), wet
def boil(mat, who):
    g = Graph(mat); P = g.n('ShaderNodeTexCoord').outputs['Object']; up, ao = attr(g, 'up'), attr(g, 'ao'); n2, n3 = g.noise(P, 46, 4, .6), g.noise(P, 190, 3, .6); u = g.m('ADD', up, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .42)); v = g.m('ABSOLUTE', g.m('SUBTRACT', g.noise(P, 34, 3, .5, 1.5), .5)); web = g.m('MULTIPLY', g.ramp(v, 0., .045, 1., 0.), g.ramp(up, .55, .92, 1., 0.))
    c = g.mix(g.ramp(u, .24, .60, smooth=True), (.150, .026, .024), (.36, .315, .060)); c = g.mix(g.m('MULTIPLY', g.ramp(g.noise(P, 11, 3, .5), .46, .62), .5), c, (.25, .15, .035)); c = g.mix(g.ramp(u, .84, 1.06, smooth=True), c, (.74, .68, .30)); c = g.mix(g.m('MULTIPLY', web, .8), c, (.085, .016, .014)); c = g.mix(1., c, g.n('ShaderNodeCombineColor', {0: g.ramp(ao, .05, .8, .3, 1.), 1: g.ramp(ao, .05, .8, .25, 1.), 2: g.ramp(ao, .05, .8, .25, 1.)}).outputs[0], 'MULTIPLY')
    lamp = g.m('MULTIPLY', g.ramp(u, .34, .86, smooth=True), g.m('SUBTRACT', 1., g.m('MULTIPLY', web, .8))); finish(g, mat, c, g.m('ADD', .17, g.m('MULTIPLY', n3, .16)), g.m('ADD', g.m('MULTIPLY', n3, .07), g.m('MULTIPLY', web, .10)), None, ao, lamp=lamp)
def cloth(mat, who, path, npath, mark, shoe=False):
    g = Graph(mat); P = g.n('ShaderNodeTexCoord').outputs['Object']; Q = g.mapping(P, loc=(SEED[who] + 3, 0, 0)); uv = g.n('ShaderNodeUVMap', uv_map='src'); c = tex(g, path, uv).outputs[0]; ao = attr(g, 'ao'); hem = attr(g, 'hem'); x, y, z = axis(g, P)[:3]; D = DYE[who]
    n1, n2, n3, n4 = g.noise(Q, 5, 5, .6), g.noise(Q, 21, 5, .64), g.noise(Q, 90, 4, .6), g.noise(Q, 500, 2, .6); c = g.n('ShaderNodeHueSaturation', {'Saturation': D['sat'], 'Value': D['val'], 'Color': c}).outputs[0]; c = g.mix(1., c, D['tint'], 'MULTIPLY')
    c = g.mix(g.m('MULTIPLY', g.ramp(n2, .42, .7), .4), c, (.125, .098, .068)); c = g.mix(g.m('MULTIPLY', g.ramp(n3, .5, .75), .25), c, (.2, .17, .125)); lo = g.ramp(g.m('ADD', z, g.m('MULTIPLY', g.m('SUBTRACT', n1, .5), .7)), .05, .75, 1., 0.); c = g.mix(g.m('MULTIPLY', lo, .62), c, (.052, .04, .028))
    s = g.ramp(g.noise(g.mapping(Q, (1, 1, .6), loc=(4, 1, 7)), 4.2, 5, .62), .55, .63, smooth=True); c = g.mix(g.m('MULTIPLY', s, .8), c, (.030, .017, .012)); mz = float(mark['mouth'][2])
    if not shoe:
        bib = g.m('MULTIPLY', g.ramp(g.m('ADD', g.m('ABSOLUTE', x), g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .2)), .05, .15, 1., 0.), g.m('MULTIPLY', g.ramp(g.m('ADD', z, g.m('MULTIPLY', g.m('SUBTRACT', g.noise(g.mapping(Q, (45, 45, 4)), 1., 3), .5), .5)), mz - .46, mz - .2), g.ramp(y, -.02, -.06))); c = g.mix(g.m('MULTIPLY', bib, .88), c, (.028, .013, .0095))
    k = 0. if shoe else 1.; sl = None
    for rot_, sc, th in (((.4, .5, .2), (7, 7, 42), .69), ((1.1, -.4, .9), (6, 6, 36), .7)): q = g.noise(g.mapping(Q, sc, rot_), 1., 3, .55); sl = q if sl is None else g.m('MAXIMUM', sl, q)
    hole = g.m('MAXIMUM', g.ramp(sl, .675, .69), g.ramp(g.noise(g.mapping(Q, loc=(2, 2, 9)), 9., 5, .62), .69, .703)); hole = g.m('MULTIPLY', hole, k); fr = g.m('SUBTRACT', g.m('MAXIMUM', g.ramp(sl, .64, .675), g.ramp(g.noise(g.mapping(Q, loc=(2, 2, 9)), 9., 5, .62), .66, .69)), hole, clamp=True); fr = g.m('MULTIPLY', fr, k)
    c = g.mix(g.m('MULTIPLY', fr, .45), c, (.24, .2, .15)); under = g.mix(g.ramp(n3, .4, .62), (.022, .014, .012), (.12, .105, .078)); c = g.mix(hole, c, under)
    slit = g.noise(g.mapping(Q, (34, 34, 3.2)), 1., 3, .55); lim = g.m('ADD', g.m('MULTIPLY', g.ramp(slit, .42, .72), .11), g.m('MULTIPLY', g.m('SUBTRACT', n2, .38), .05)); alpha = None
    if not shoe: alpha = g.ramp(g.m('SUBTRACT', hem, lim), -.0007, .0007); e = g.ramp(g.m('SUBTRACT', hem, lim), .0, .03, 1., 0.); c = g.mix(g.m('MULTIPLY', e, .6), c, (.045, .033, .025))
    c = g.mix(1., c, g.n('ShaderNodeCombineColor', {0: g.ramp(ao, .1, .95, .2, 1.), 1: g.ramp(ao, .1, .95, .19, 1.), 2: g.ramp(ao, .1, .95, .19, 1.)}).outputs[0], 'MULTIPLY')
    rgh = g.m('ADD', .82 if not shoe else .6, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .3)); rgh = g.fmix(g.m('MULTIPLY', s, .5), rgh, .5); fold = g.noise(g.mapping(Q, (6.5, 6.5, 4)), 1., 2, .45, .5); fold = g.m('ABSOLUTE', g.m('SUBTRACT', fold, .5)); fold = g.m('ADD', g.m('MULTIPLY', g.ramp(fold, 0., .09, 0., 1., True), .4), g.m('MULTIPLY', n2, .5)); hgt = g.m('ADD', g.m('MULTIPLY', fold, .85 * (k or .3)), g.m('MULTIPLY', n3, .12)); hgt = g.m('ADD', hgt, g.m('MULTIPLY', n4, .05)); hgt = g.m('SUBTRACT', hgt, g.m('MULTIPLY', hole, .45)); hgt = g.m('ADD', hgt, g.m('MULTIPLY', fr, .12)); nrm = None
    if npath: nrm = g.n('ShaderNodeNormalMap', {'Color': tex(g, npath, uv, True).outputs[0], 'Strength': 1.}, uv_map='src').outputs[0]
    finish(g, mat, c, rgh, hgt, alpha, ao, .012, nrm)
def plain(mat, who, kind, path):
    g = Graph(mat); uv = g.n('ShaderNodeUVMap', uv_map='src'); P = g.n('ShaderNodeTexCoord').outputs['Object']; n = g.noise(P, 60, 4); ao = attr(g, 'ao'); a = None
    if kind == 'hair': t = tex(g, path, uv); c = g.n('ShaderNodeHueSaturation', {'Saturation': .45, 'Value': dict(suit=2.2, drifter=.55, gown=.35).get(who, 1.), 'Color': t.outputs[0]}).outputs[0]; c = g.mix(g.ramp(n, .4, .7, .1, .55), c, (.075, .062, .045)); a = t.outputs['Alpha']; r = .6
    elif kind == 'teeth': t = tex(g, path, uv); c = g.mix(1., t.outputs[0], (.62, .5, .3), 'MULTIPLY'); c = g.mix(g.ramp(n, .4, .62, .15, .85), c, (.05, .028, .016)); r = .35
    else: d = g.n('ShaderNodeEmission'); c = (.75, .42, .05); r = .2
    finish(g, mat, g.mix(0., c, c), r, n, a, ao, .001)
def ao_of(ps, reach=.22, rays=28):
    V, F, k = [], [], 0
    for p in ps:
        if p['kind'] in ('hair',): continue
        V.append(p['V']); ok = p['hem'] > .02; F += [tuple(int(i) + k for i in f) for f in p['F'] if ok[list(f)].all()]; k += len(p['V'])
    V = np.concatenate(V); T = BVHTree.FromPolygons([Vector(v) for v in V], F); u = np.stack([(np.arange(rays) + .5) / rays, (np.arange(rays) * .61803) % 1], 1); D = np.stack([np.sqrt(u[:, 0]) * np.cos(u[:, 1] * 6.2832), np.sqrt(u[:, 0]) * np.sin(u[:, 1] * 6.2832), np.sqrt(1 - u[:, 0])], 1)
    for p in ps:
        N = np.zeros_like(p['V'])
        for f in p['F']: a, b, c = p['V'][list(f[:3])]; n = np.cross(b - a, c - a); N[list(f)] += n
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; p['N'] = N; out = np.ones(len(N)); used = np.unique(np.concatenate([np.array(f) for f in p['F']]))
        for i in used:
            n = N[i]; t = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t) + 1e-12; b = np.cross(n, t); o = Vector(p['V'][i] + n * .004); s = 0.
            for d in D @ np.stack([t, b, n]):
                h = T.ray_cast(o, Vector(d), reach)
                if h[0] is not None: s += 1 - (h[3] / reach) ** 1.3
            out[i] = 1 - s / rays
        p['ao'] = out
def solid(p, who, mark, w):      # the fine mesh in Blender, with its paint
    me = bpy.data.meshes.new(p['name']); me.from_pydata(p['V'].tolist(), [], [tuple(int(i) for i in f) for f in p['F']]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); l = me.uv_layers.new(name='src'); l.data.foreach_set('uv', p['UV'][np.concatenate([np.asarray(f) for f in p['FUV']])].astype(np.float32).ravel())
    for k in ('hem', 'ao', 'near', 'sac', 'up'):
        if k in p: me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', p[k].astype(np.float32))
    o = obj(me, p['name']); m = bpy.data.materials.new(p['name']); o.data.materials.append(m); mt = p['mat']; d, n = mt.get('diffuse'), mt.get('normal'); kd = p['kind']
    if kd == 'skin': skin(m, who, TEX + d, mark)
    elif kd in ('boil', 'spots'): boil(m, who)
    elif kd in ('cloth', 'shoe'): cloth(m, who, TEX + d, TEX + n if n else None, mark, kd == 'shoe')
    else: plain(m, who, kd, TEX + d if d else None)
    return o
if __name__ == '__main__':
    who = sys.argv[1]; reset(); t = time.time(); h, w, ps, J, mark = pieces(who, dict(suit=1.8, worker=1.86, drifter=1.76, gown=1.68, spitter=1.74)[who]); ao_of(ps); print('ao', round(time.time() - t, 1)); os_ = [solid(p, who, mark, w) for p in ps]
    from see_outfits import shoot, world; world(strength=float(os.environ.get('SKY', .55))); top = max(p['V'][:, 2].max() for p in ps)
    import json; a = sys.argv[2:] or ['all']
    if 'head' in a: shoot(f'/home/user/work/shots/z_{who}_head.jpg', (.42, -1.15, mark['mouth'][2] + .06), (0, -.06, mark['mouth'][2] + .015), 60, (760, 900), 24)
    if 'back' in a: shoot(f'/home/user/work/shots/z_{who}_back.jpg', (-1.7, 3.9, 1.7), (0, 0, .90), 26, (640, 1000), 20)
    if 'side' in a: shoot(f'/home/user/work/shots/z_{who}_side.jpg', (3.9, -1.2, 1.35), (0, 0, .90), 26, (640, 1000), 20)
    if 'all' in a: shoot(f'/home/user/work/shots/z_{who}.jpg', (.9, -4.2, 1.25), (0, 0, .90), 26, (640, 1000), 20)

# The pictures on the upgrade cards, and the coin.  python gear.py <name> <out.png> [size] [samples]     names: vest stim tags light rounds drum hands missile coin focus shock suit wingman bounty scavenge
import sys, random; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/btn']; from things import *; import things
FONT = '/home/user/work/fonts/'
def turn(objs, ax, deg, at=(0, 0, 0)):
    m = Matrix.Translation(at) @ Matrix.Rotation(math.radians(deg), 4, ax) @ Matrix.Translation(-Vector(at))
    for o in objs: o.data.transform(m); o.data.update()
def new(fn, *a, **k):      # what fn adds
    old = set(bpy.data.objects); fn(*a, **k); return [o for o in bpy.data.objects if o not in old]
def words(t, font, size, at, mat, up=.03, axis='x', align='CENTER', spacing=1.):      # raised letters, facing +x
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = bpy.data.fonts.load(FONT + font); c.size = size; c.extrude = up; c.bevel_depth = min(.012, up * .4); c.bevel_resolution = 1; c.align_x = align; c.align_y = 'CENTER'; c.space_character = spacing
    o = link(bpy.data.objects.new('t', c)); select(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.view_layer.objects.active; o.data.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); setmat(o, mat); return place(o, at)
def band(path, wide, t, mat, seg=28, side=(0, 1, 0), bevel=.02):      # a strap along a smooth path; wide may change along it
    P = [Vector(p) for p in path]; n = len(P) - 1; w = wide if callable(wide) else (lambda k: wide); s = Vector(side).normalized(); bm = bmesh.new(); rows = []
    def at(u):
        u = min(max(u, 0), 1) * n; i = min(int(u), n - 1); f = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n)]
        return .5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    for i in range(seg + 1):
        k = i / seg; p = at(k); d = (at(k + .01) - at(k - .01)).normalized(); q = s; nn = d.cross(q).normalized(); h = w(k) / 2; rows.append([bm.verts.new(p + q * a * h + nn * b * t / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for A, B in zip(rows, rows[1:]):
        for i in range(4): bm.faces.new((A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('band'); bm.to_mesh(me); bm.free(); o = setmat(obj(me, 'band'), mat); round_(o, bevel, 2, 40); return o
def fine(o, most=.05):      # cut into small pieces, so that it can be bent round something
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(8):
        e = [x for x in bm.edges if x.calc_length() > most]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.to_mesh(o.data); bm.free(); return o
def ring_of(pts, inner, x0, x1, mat, bevel=.02): return prism(pts, 'x', x0, x1, mat, bevel, 2, holes=(inner,))
def balls(pts, r, mat, gap):      # a ball chain along a path
    P = [Vector(p) for p in pts]; cu = tube(pts, .001, mat, 4, res=24); V = None; bpy.data.objects.remove(cu, do_unlink=True); L = [P[0]]; acc = 0; bm = bmesh.new(); n = 1200
    def at(u):
        u = u * (len(P) - 1); i = min(int(u), len(P) - 2); f = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]; return .5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    last = at(0); spots = [last]
    for i in range(1, n + 1):
        p = at(i / n); acc += (p - last).length; last = p
        if acc >= gap: spots.append(p); acc = 0
    for a, b in zip(spots, spots[1:]): c = bmesh.ops.create_cone(bm, segments=8, radius1=r * .3, radius2=r * .3, depth=(b - a).length); bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=c['verts'])
    for p in spots: s = bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r); bmesh.ops.translate(bm, vec=p, verts=s['verts'])
    me = bpy.data.meshes.new('chain'); bm.to_mesh(me); bm.free(); return smooth(setmat(obj(me, 'chain'), mat), 60)

def vest():
    out = [(-1.5, -1.75), (1.5, -1.75), (1.62, -1.2), (1.58, -.1), (1.3, .55), (1.05, 1.1), (1.0, 1.62), (.5, 1.6), (.36, 1.42), (-.36, 1.42), (-.5, 1.6), (-1.0, 1.62), (-1.05, 1.1), (-1.3, .55), (-1.58, -.1), (-1.62, -1.2)]
    prism(out, 'x', 0, .3, 'cloth', .09, 3); prism([(a * 1.02, b * 1.02 + .03) for a, b in out], 'x', -1.62, -1.3, 'cloth', .09, 3)
    prism([(-1.12, -1.5), (1.12, -1.5), (1.24, -1.35), (1.24, .42), (.78, 1.22), (-.78, 1.22), (-1.24, .42), (-1.24, -1.35)], 'x', .2, .62, 'cloth', .13, 4)
    for z in (1.03, .80): box(.64, 0, z, .05, 1.26 if z > .9 else 1.62, .15, 'web', .012); [box(.665, y, z, .03, .035, .17, 'web', .006) for y in np.arange(-3, 4) * .27 if abs(y) < (.6 if z > .9 else .82)]
    p = box(.69, 0, .52, .04, 1.1, .29, 'signal', .03); words('BREACH', 'big-shoulders-stencil-display-800.ttf', .27, (.712, 0, .515), 'ink', .008)
    for i in (-1, 0, 1):
        y = i * .8; b = box(.92, y, -.92, .5, .73, 1.12, 'pouch', .085, 3); box(1.175, y, -1.02, .03, .2, .86, 'web', .01); m = prism(rounded(.55, .98, .07, 4, y, -.16), 'x', .80, 1.04, 'black', .035, 2); [box(1.045, y, z, .03, .4, .05, 'black', .01) for z in (.02, .14, .24)]; box(1.12, y, -.52, .12, .3, .26, 'pouch', .035); lathe([(1.18, 0), (1.18, .06), (1.21, .06), (1.225, .03), (1.225, 0)], (0, y, -.54), 'x', 'steel', 20)
    for s in (-1, 1):
        band([(.18, s * .78, 1.25), (.24, s * .8, 1.7), (.06, s * .84, 2.12), (-.42, s * .87, 2.33), (-.95, s * .87, 2.2), (-1.36, s * .84, 1.7), (-1.46, s * .82, 1.2)], lambda k: .58 + .14 * math.sin(math.pi * k), .17, 'cloth', bevel=.05); band([(.30, s * .78, 1.0), (.36, s * .8, 1.6), (.22, s * .83, 2.02), (.0, s * .85, 2.24)], .27, .05, 'web', bevel=.012); r = ring_of(rounded(.42, .3, .05, 3, s * .8, 1.52), rounded(.27, .12, .03, 3, s * .8, 1.52), .37, .45, 'gunmetal', .02)
        band([(.12, s * 1.45, -.75), (-.25, s * 1.92, -.75), (-.8, s * 2.06, -.75), (-1.3, s * 1.75, -.75), (-1.45, s * 1.45, -.75)], 1.35, .16, 'cloth', side=(0, 0, 1), bevel=.05); [band([(.2, s * 1.47, z), (-.25, s * 2.02, z), (-.8, s * 2.16, z), (-1.3, s * 1.85, z)], .15, .05, 'web', side=(0, 0, 1), bevel=.01) for z in (-.32, -.72, -1.12)]
    for o in list(bpy.data.objects):      # it goes round a chest
        for v in o.data.vertices:
            if v.co.x > -.05: v.co.x -= .11 * v.co.y ** 2
        o.data.update()
    P = lambda n, *a, **k: paint(MATS[n], *a, **k)
    P('cloth', (.135, .13, .085), 0., .88, .22, (.24, .22, .16), 0., .9, grain=(95, .05), stipple=(150, .03), scratches=.0, dirt_amt=.7, vary=.2); P('pouch', (.205, .165, .1), 0., .88, .22, (.32, .27, .18), 0., .9, grain=(95, .05), stipple=(150, .03), scratches=0., dirt_amt=.7, vary=.2); P('web', (.085, .083, .058), 0., .82, .25, (.2, .19, .14), 0., .85, grain=(120, .06), scratches=0., dirt_amt=.6); P('ink', (.03, .024, .02), 0., .6, 0.)
def stim():
    c = lathe([(-2.45, 0), (-2.45, .24), (-2.4, .31), (-2.3, .36), (-1.5, .40), (-1.38, .40), (-1.34, .37), (-1.34, .2)], (0, 0, 0), 'y', 'signal', 96); wavy(c, -2.28, -1.52, 16, .022); lathe([(-1.36, .3), (-1.36, .385), (-1.22, .385), (-1.22, .3)], (0, 0, 0), 'y', 'gunmetal', 72)
    lathe([(-1.2, 0), (-1.2, .285), (.42, .285), (.42, 0)], (0, 0, 0), 'y', 'fluid', 72); g = lathe([(-1.24, .36), (.78, .36)], (0, 0, 0), 'y', 'tube', 72); g.name = 'tube'; lathe([(.42, 0), (.42, .3), (.5, .31), (.58, .3), (.58, .08), (1.0, .08)], (0, 0, 0), 'y', 'black', 48)
    for a in (28, 152, 270): b = box(0, -.22, .372, .1, 2.02, .045, 'gunmetal', .012); turn([b], 'Y', a)
    lathe([(.74, .3), (.74, .42), (.78, .45), (2.02, .45), (2.12, .40), (2.12, .0)], (0, 0, 0), 'y', 'cream', 96); lathe([(1.72, .445), (1.72, .458), (1.86, .458), (1.86, .445)], (0, 0, 0), 'y', 'signal', 72); [lathe([(y - .028, .44), (y - .02, .475), (y + .02, .475), (y + .028, .44)], (0, 0, 0), 'y', 'black', 72) for y in (.9, 1.0, 1.1)]
    lathe([(2.1, .26), (2.42, .26), (2.5, .22), (2.52, 0)], (0, 0, 0), 'y', 'signal', 48); w = words('STIM', 'barlow-condensed-900.ttf', .42, (.0, 1.42, 0), 'ink', .01); fine(w); [setattr(v.co, 'x', math.sqrt(max(.0, .452 ** 2 - v.co.z ** 2)) + v.co.x * .3) for v in w.data.vertices]; w.data.update()
    for i in range(6): t = lathe([(-.95 + i * .24 - .012, .361), (-.95 + i * .24 - .012, .367), (-.95 + i * .24 + .012, .367), (-.95 + i * .24 + .012, .361)], (0, 0, 0), 'y', 'white', 48)
    emit('white', (.9, 1, .95), .5); P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('ink', (.03, .024, .02), 0., .6, 0.); glassy('tube', (.75, 1., .92), .12, .02)
    m = mat_slot('fluid'); m.use_nodes = True; gr = Graph(m); y = gr.n('ShaderNodeSeparateXYZ', {0: gr.n('ShaderNodeTexCoord').outputs['Object']}).outputs[1]; k = gr.noise(gr.n('ShaderNodeTexCoord').outputs['Object'], 2.2, 4, .6); e = gr.n('ShaderNodeEmission', {'Color': gr.mix(gr.ramp(k, .35, .65), (.0, .5, .22), (.12, 1., .5)), 'Strength': gr.ramp(k, .3, .75, 3.5, 11.)}); gr.n('ShaderNodeOutputMaterial', {0: e})
def tags():
    def tag(at, roll, front):
        def make():
            out, inn = rounded(1.62, 2.86, .8, 12), rounded(1.42, 2.66, .7, 12); hole = [(math.cos(t) * .13, 1.08 + math.sin(t) * .13) for t in np.linspace(0, 6.283, 25)[:-1]]
            prism(rounded(1.5, 2.74, .74, 12), 'x', -.04, .04, 'tag', .015, 2, holes=(hole,)); prism(out, 'x', -.085, .085, 'rubber', .04, 3, holes=(inn,)); lathe([(-.055, .13), (-.055, .19), (.055, .19), (.055, .13)], (0, 0, 1.08), 'x', 'steel', 32)
            if front:
                words('BREACH', 'big-shoulders-stencil-display-800.ttf', .46, (.045, 0, .46), 'raised', .02)
                for i, t in enumerate(('SECOND', 'CHANCE', 'O POS')): words(t, 'barlow-condensed-900.ttf', .33, (.045, 0, .08 - i * .34), 'raised', .016, spacing=1.06)
        o = new(make); turn(o, 'X', roll, (0, 0, 1.08)); [place(x, at) for x in o]
    tag((0, .12, 0), 9, True); tag((-.24, -.34, .02), -17, False)
    balls([(.0, .12, 1.08), (.12, .16, 1.24), (.06, .3, 1.7), (-.02, .78, 2.05), (-.1, 1.0, 2.5), (-.2, .62, 2.9), (-.3, -.1, 2.86), (-.35, -.62, 2.55), (-.34, -.6, 2.1), (-.3, -.42, 1.55), (-.26, -.34, 1.1)], .072, 'steel', .165)
    P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('tag', (.44, .45, .47), 1., .3, .3, (.7, .7, .71), scratches=.9, dirt_amt=.5, vary=.12, grain=(60, .01)); P('raised', (.72, .72, .73), 1., .22, .2, (.85, .85, .86), scratches=.4, dirt_amt=.0)
def light():
    h = lathe([(.52, .3), (.52, .44), (.8, .62), (.92, .69), (1.02, .7), (2.02, .7), (2.1, .67), (2.22, .67), (2.22, .575), (2.02, .56)], (0, 0, 0), 'y', 'gunmetal', 96)
    for i in range(6): b = box(0, 2.24, .62, .24, .17, .3, 'gunmetal', .02); turn([b], 'Y', 60 * i); cut(h, b)
    for i in range(12): b = box(0, 1.5, .725, .13, .62, .12, 'gunmetal', .03); turn([b], 'Y', 30 * i + 15); cut(h, b)
    lathe([(2.0, .565), (1.86, .5), (1.62, .33), (1.52, .13)], (0, 0, 0), 'y', 'mirror', 72); lathe([(1.53, .15), (1.56, .14), (1.58, 0)], (0, 0, 0), 'y', 'led', 32); lathe([(2.06, .57), (2.08, .4), (2.085, 0)], (0, 0, 0), 'y', 'lens', 72).name = 'tube'; lathe([(1.98, .56), (1.98, .59), (2.0, .59), (2.0, .56)], (0, 0, 0), 'y', 'signal', 64)
    b = lathe([(-1.72, .3), (-1.72, .44), (-1.66, .46), (.5, .46), (.56, .44), (.56, .3)], (0, 0, 0), 'y', 'black', 144); wavy(b, -1.2, .15, 18, .03)
    for y in (-1.42, -1.3, .28, .4): lathe([(y - .03, .45), (y - .02, .49), (y + .02, .49), (y + .03, .45)], (0, 0, 0), 'y', 'gunmetal', 72)
    lathe([(-2.12, .0), (-2.12, .4), (-2.06, .47), (-1.78, .47), (-1.72, .44), (-1.72, .3)], (0, 0, 0), 'y', 'gunmetal', 96); lathe([(-2.22, 0), (-2.21, .2), (-2.16, .27), (-2.1, .28)], (0, 0, 0), 'y', 'signal', 48)
    box(0, -.45, -.56, .5, 1.5, .26, 'gunmetal', .05); box(0, -.45, -.78, .74, 1.3, .24, 'gunmetal', .05); [cyl(.42, y, -.74, .1, .14, 'x', 'steel', 24, bevel=.02) for y in (-.85, -.05)]; [box(0, y, -.93, .7, .16, .1, 'gunmetal', .02) for y in (-.9, -.62, -.34, -.06)]
    emit('led', (1, .93, .78), 60, (1, 1, 1)); glassy('lens', (.9, .97, 1.), .06, .02); m = mat_slot('mirror'); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; q.inputs['Metallic'].default_value = 1; q.inputs['Roughness'].default_value = .12; q.inputs['Base Color'].default_value = (.9, .88, .84, 1)
    soft('ray', [(2.14, .55), (2.6, .78), (3.1, 1.02), (3.6, 1.24)], 3.55, 2.1, (1, .7, .36), (1, .9, .68), .8, 9., .9, 1.5, .9)
def rounds():
    def one(at, z, tilt=0):
        o = new(cartridge); [bpy.data.objects.remove(x, do_unlink=True) for x in o[-1:]]; o = o[:-1]
        o += new(lathe, [(3.32, .292), (3.33, .3), (3.5, .285), (3.62, .254), (3.84, .197), (4.0, .14), (4.12, .085), (4.19, .04), (4.21, 0)], (0, 0, 0), 'y', 'signal', 56) + new(lathe, [(3.2, .292), (3.2, .302), (3.3, .302), (3.3, .292)], (0, 0, 0), 'y', 'black', 56); turn(o, 'X', 90); turn(o, 'Z', z); turn(o, 'X', tilt); [place(x, at) for x in o]
    one((.55, 0, 0), 40); one((-.35, -.98, .0), 100); one((-.35, .98, .0), 200)
def drum():
    lathe([(-.62, 0), (-.62, 1.2), (-.54, 1.36), (.46, 1.36), (.56, 1.27), (.56, 1.12), (.5, 1.08), (.5, .5), (.56, .46), (.56, 0)], (0, 0, 0), 'x', 'poly', 128)
    for i in range(16): b = box(-.04, 0, 1.385, .86, .13, .09, 'poly', .03); turn([b], 'X', 22.5 * i)
    for i in range(8): b = box(.515, 0, .8, .1, .15, .66, 'poly', .03); turn([b], 'X', 45 * i + 22.5)
    for i in range(16):
        if i % 2 == 0 or True: a = math.radians(22.5 * i + 11.25 * 0); r = .82 if i % 2 else .82; y, z = math.sin(a) * r, math.cos(a) * r
        if i % 2 == 0: h = lathe([(.44, 0), (.5, .2), (.53, .245), (.545, .245), (.545, .215), (.525, .2), (.525, .1), (.51, .08), (.51, 0)], (0, y, z), 'x', 'brass', 40)
    lathe([(.55, 0), (.55, .4), (.6, .43), (.68, .4), (.7, .34), (.7, 0)], (0, 0, 0), 'x', 'gunmetal', 48); box(.74, 0, 0, .12, .5, .12, 'steel', .025); lathe([(.53, 1.17), (.565, 1.17), (.565, 1.21), (.53, 1.21)], (0, 0, 0), 'x', 'signal', 96)
    prism([(-.52, 1.0), (.52, 1.0), (.47, 2.3), (-.47, 2.3)], 'x', -.42, .36, 'poly', .05, 3); [box(-.03, 0, z, .84, 1.05 - .05 * i, .07, 'poly', .02) for i, z in enumerate((1.62, 1.84, 2.06))]; [box(-.03, s * .43, 2.36, .74, .1, .24, 'gunmetal', .03) for s in (-1, 1)]
    for y, z in ((-.17, 2.42), (.19, 2.27)): o = new(cartridge); [x.data.transform(Matrix.Scale(.27, 4)) for x in o]; turn(o, 'Z', -90); [place(x, (-.42, y, z)) for x in o]
    P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('poly', (.038, .04, .038), 0., .55, .55, (.12, .12, .115), 0., .5, grain=(60, .03), stipple=(26, .06), scratches=.5, dirt=(.09, .07, .05), dirt_amt=.5, vary=.2)
def hands_():      # the glove that pushes the next magazine in
    import hands, pose_all; from hands import Glove, mesh_np
    bpy.ops.wm.open_mainfile(filepath=OUT + '/rifle.blend'); MATS.clear(); G = Glove().dress(); P = pose_all.poses(G.J); X, (V, F, i) = pose_all.left_mag(G, P[1]); mag = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('mag')]; print('mag', [o.name for o in mag])
    for o in list(bpy.data.objects):
        if o not in mag: bpy.data.objects.remove(o, do_unlink=True)
    h = [mesh_np(x, q, 'g', m) for x, (q, m) in zip(X, [(G.F, 'glove')] + [(q['F'], q['mat']) for q in G.parts])] + [mesh_np(V, F, 'sl', 'sleeve')]; [smooth(o, 60) for o in h]; sl = h[-1]; w_ = P[1][1] if len(P[1]) > 1 else 0; c = np.mean([v.co[:] for v in h[0].data.vertices], 0); bm = bmesh.new(); bm.from_mesh(sl.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (np.array(v.co) - c) @ (np.array(v.co) - c) > 2.55 ** 2], context='VERTS'); bm.to_mesh(sl.data); bm.free()
    Q = lambda n, *a, **k: paint(mat_slot(n), *a, **k)
    Q('glove', (.12, .115, .1), 0., .8, .25, (.26, .24, .2), 0., .85, grain=(80, .05), stipple=(60, .05), scratches=0., dirt_amt=.7, vary=.25); Q('tpr', (.02, .02, .021), 0., .42, .35, (.1, .1, .1), 0., .5, dirt_amt=.5); Q('patch', (.05, .048, .044), 0., .7, .3, (.16, .15, .13), 0., .8, stipple=(50, .06), scratches=0.); Q('strap', (.03, .03, .03), 0., .7, .2, (.1, .1, .1), 0., .8, scratches=0.); Q('sleeve', (.17, .15, .105), 0., .92, .15, (.26, .24, .18), 0., .95, grain=(90, .05), scratches=0., dirt_amt=.7, vary=.35)
def coin():
    e = lathe([(-.13, 0), (-.13, .95), (-.10, 1.), (.10, 1.), (.15, .955), (.15, .85), (.125, .815), (.04, .79), (.04, .70)], (0, 0, 0), 'x', 'shine_', 200)
    for v in e.data.vertices:
        r = math.hypot(v.co.y, v.co.z)
        if r > .985: k = 1 - .03 * (.5 + .5 * math.cos(math.atan2(v.co.z, v.co.y) * 60)); v.co.y *= k; v.co.z *= k
    e.data.update(); smooth(e, 40)
    lathe([(-.05, .79), (.035, .79), (.05, .5), (.055, 0)], (0, 0, 0), 'x', 'gold_', 120)
    words('B', 'big-shoulders-stencil-display-900.ttf', 1.78, (.10, 0, -.0), 'shine_', .07)
    P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('gold_', (.33, .115, .012), 1., .36, .4, (.5, .2, .03), dirt=(.05, .015, .002), dirt_amt=.6, scratches=.25, vary=.1, grain=(60, .012)); P('shine_', (1., .62, .16), 1., .2, .5, (1., .78, .36), dirt=(.25, .09, .01), dirt_amt=.35, scratches=.3, vary=.05)
# the six upgrades of version 31: slow motion, the shock vest, the blast suit, the wingman, bounty and scavenger
def focus():      # a stopwatch: the part of the dial that the hand has left behind is filled in
    T = lambda a, r: (math.sin(math.radians(a)) * r, math.cos(math.radians(a)) * r)
    c = lathe([(-.36, 0), (-.36, 1.2), (-.3, 1.36), (-.16, 1.46), (.06, 1.48), (.2, 1.44), (.3, 1.36), (.34, 1.28), (.32, 1.21), (.24, 1.18), (.14, 1.17), (.14, 1.0)], (0, 0, 0), 'x', 'chrome', 200); lathe([(.13, 1.19), (.15, 1.19), (.155, .6), (.155, 0)], (0, 0, 0), 'x', 'dial', 160); lathe([(-.1, 1.47), (-.08, 1.515), (.0, 1.515), (.02, 1.47)], (0, 0, 0), 'x', 'black', 160)
    for i in range(60): a, big = i * 6, i % 5 == 0; b = box(.165, 0, 1.06 if big else 1.09, .02, .055 if big else .022, .17 if big else .09, 'ink', .0); turn([b], 'X', -a)
    for t, a in (('60', 0), ('15', 90), ('30', 180), ('45', 270)): y, z = T(a, .72); words(t, 'barlow-condensed-900.ttf', .38, (.18, y, z), 'ink', .004)
    A = 128; prism([(0, 0)] + [T(a, .93) for a in np.linspace(0, A, 40)], 'x', .158, .176, 'signal', .0, 1)
    h = prism([(-.045, -.26), (.045, -.26), (.03, 1.04), (0, 1.1), (-.03, 1.04)], 'x', .2, .235, 'ink', .008, 1); turn([h], 'X', -A); lathe([(.16, .0), (.16, .12), (.24, .12), (.265, .08), (.27, 0)], (0, 0, 0), 'x', 'chrome', 48)
    k = lathe([(1.42, 0), (1.42, .2), (1.56, .17), (1.6, .17), (1.6, .27), (1.64, .3), (1.92, .3), (1.97, .26), (1.98, 0)], (0, 0, 0), 'z', 'signal', 120)
    for v in k.data.vertices:
        x, y, z = v.co
        if 1.63 < z < 1.95: r = 1 - .045 * (.5 + .5 * math.cos(math.atan2(y, x) * 24)); v.co.x = x * r; v.co.y = y * r
    k.data.update(); smooth(k, 40)
    for s in (-1, 1): q = lathe([(1.4, 0), (1.4, .13), (1.56, .12), (1.56, .17), (1.6, .19), (1.74, .19), (1.78, .16), (1.79, 0)], (0, 0, 0), 'z', 'chrome', 48); turn([q], 'X', s * 38)
    tube([(0, math.sin(t) * .36, 2.2 - math.cos(t) * .36) for t in np.linspace(.0, 2 * math.pi, 40)], .06, 'chrome', 16).name = 'ring'
    g = lathe([(.3, 1.2), (.36, 1.05), (.41, .6), (.42, 0)], (0, 0, 0), 'x', 'tube', 96); g.name = 'tube'; glassy('tube', (.9, .97, 1.), .07, .02)
    P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('chrome', (.50, .50, .51), 1., .2, .25, (.8, .8, .81), scratches=.5, dirt_amt=.4, vary=.08, grain=(60, .006)); P('dial', (.78, .75, .66), 0., .5, .0, dirt_amt=.25, vary=.05, scratches=.1); P('ink', (.02, .02, .02), 0., .5, 0.)
def plates(back=True):      # the shape of the vest without anything on it
    out = [(-1.5, -1.75), (1.5, -1.75), (1.62, -1.2), (1.58, -.1), (1.3, .55), (1.05, 1.1), (1.0, 1.62), (.5, 1.6), (.36, 1.42), (-.36, 1.42), (-.5, 1.6), (-1.0, 1.62), (-1.05, 1.1), (-1.3, .55), (-1.58, -.1), (-1.62, -1.2)]
    prism(out, 'x', 0, .3, 'cloth', .09, 3); prism([(a * 1.02, b * 1.02 + .03) for a, b in out], 'x', -1.62, -1.3, 'cloth', .09, 3)
    for s in (-1, 1):
        band([(.18, s * .78, 1.25), (.24, s * .8, 1.7), (.06, s * .84, 2.12), (-.42, s * .87, 2.33), (-.95, s * .87, 2.2), (-1.36, s * .84, 1.7), (-1.46, s * .82, 1.2)], lambda k: .58 + .14 * math.sin(math.pi * k), .17, 'cloth', bevel=.05); band([(.30, s * .78, 1.0), (.36, s * .8, 1.6), (.22, s * .83, 2.02), (.0, s * .85, 2.24)], .27, .05, 'web', bevel=.012)
        band([(.12, s * 1.45, -.75), (-.25, s * 1.92, -.75), (-.8, s * 2.06, -.75), (-1.3, s * 1.75, -.75), (-1.45, s * 1.45, -.75)], 1.35, .16, 'cloth', side=(0, 0, 1), bevel=.05)
def chest(objs=None):      # it goes round a chest
    for o in objs or list(bpy.data.objects):
        for v in o.data.vertices:
            if v.co.x > -.05: v.co.x -= .11 * v.co.y ** 2
        o.data.update()
def spark(p, q, r, n, wild, rnd, out=(1, 0, 0), high=0., forks=0):      # a flash of lightning from p to q
    P = [Vector(p).lerp(Vector(q), i / n) + Vector(out) * high * math.sin(math.pi * i / n) + (Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * wild * math.sin(math.pi * i / n) ** .5 if 0 < i < n else Vector()) for i in range(n + 1)]
    for a, b in zip(P, P[1:]): d = b - a; o = cyl(0, 0, 0, r, d.length * 1.06, 'y', 'bolt', 10); o.data.transform(Matrix.Translation((a + b) / 2) @ d.to_track_quat('Y', 'Z').to_matrix().to_4x4())
    for i in rnd.sample(range(1, n), forks): spark(P[i], P[i] + Vector((rnd.uniform(.0, .3), rnd.uniform(-.5, .5), rnd.uniform(-.5, .5))), r * .55, 4, .07, rnd)
def shock():      # black, with two coils that are about to go off
    plates(); prism([(-1.12, -1.5), (1.12, -1.5), (1.24, -1.35), (1.24, .42), (.78, 1.22), (-.78, 1.22), (-1.24, .42), (-1.24, -1.35)], 'x', .2, .56, 'pouch', .13, 4)
    for z in (-1.28, .66, .92): box(.575, 0, z, .05, {-1.28: 2.1, .66: 1.9, .92: 1.5}[z], .13, 'web', .012)
    prism(rounded(.62, .62, .12, 5, 0, -.28), 'x', .5, .78, 'gunmetal', .05, 3); prism([(.10, .24), (-.17, -.05), (-.02, -.05), (-.10, -.24), (.17, .06), (.02, .06)], 'x', .78, .82, 'bolt', .005, 1, holes=()).data.transform(Matrix.Translation((0, 0, -.28)))
    for s in (-1, 1):
        y = s * .78; lathe([(-1.16, 0), (-1.16, .24), (-1.1, .29), (-.92, .29), (-.88, .24), (-.88, 0)], (.84, y, 0), 'z', 'gunmetal', 56); lathe([(.3, 0), (.3, .24), (.34, .29), (.5, .29), (.56, .22), (.58, 0)], (.84, y, 0), 'z', 'gunmetal', 56)
        lathe([(-.9, .135), (.32, .135)], (.84, y, 0), 'z', 'core', 32); [lathe([(z - .045, .18), (z - .03, .24), (z, .262), (z + .03, .24), (z + .045, .18)], (.84, y, 0), 'z', 'copper', 56) for z in np.linspace(-.78, .2, 9)]; lathe([(.56, .0), (.57, .1), (.68, .1), (.72, .14), (.80, .14), (.85, .08), (.86, 0)], (.84, y, 0), 'z', 'copper', 40)
        box(.56, y, -.3, .12, .2, 1.5, 'gunmetal', .03); tube([(.84, y, -1.14), (.86, y * .93, -1.36), (.84, y * .55, -1.42), (.8, y * .22, -1.15), (.74, y * .12, -.6)], .05, 'rubber', 14)
    chest(); rnd = random.Random(11); X = .84 - .11 * .78 ** 2
    spark((X, -.78, .84), (X, .78, .84), .034, 15, .15, rnd, (0, 0, 1), .34, 3); spark((X, -.78, .84), (X + .05, .78, .84), .018, 17, .22, rnd, (0, 0, 1), .2, 2)
    for s, a, b in ((-1, (1.1, -1.9, .5), 7), (1, (1.0, 1.95, .2), 7)): spark((X, s * .78, .84), a, .02, b, .12, rnd, (0, 0, 1), .15, 1)
    emit('bolt', (.40, .31, 1.), 5.5, (1, 1, 1)); emit('core', (.36, .24, 1.), 5); P = lambda n, *a, **k: paint(MATS[n], *a, **k)
    P('cloth', (.045, .047, .055), 0., .85, .22, (.14, .14, .16), 0., .9, grain=(95, .05), stipple=(150, .03), scratches=.0, dirt_amt=.5, vary=.2); P('pouch', (.032, .034, .042), 0., .7, .25, (.12, .12, .14), 0., .85, grain=(95, .05), stipple=(150, .03), scratches=0., dirt_amt=.5, vary=.2); P('web', (.075, .075, .09), 0., .8, .25, (.2, .2, .22), 0., .85, grain=(120, .06), scratches=0., dirt_amt=.5)
def wrap(o, R, at=0.):      # what was flat in front goes round something of radius R
    for v in fine(o, .09).data.vertices: x, y, z = v.co; a = y / R; v.co.x = (R + x) * math.cos(a) + at; v.co.y = (R + x) * math.sin(a)
    o.data.update(); return smooth(o, 50)
def suit():      # the helmet and collar of somebody who clears bombs
    h = lathe([(-.98, .8), (-.98, 1.02), (-.9, 1.09), (-.5, 1.19), (-.05, 1.23), (.4, 1.18), (.8, 1.0), (1.08, .74), (1.24, .42), (1.3, .12), (1.3, 0)], (0, 0, 0), 'z', 'shell', 128)
    for v in h.data.vertices: v.co.x *= 1.1 if v.co.x < 0 else 1.0
    h.data.update(); ridge = band([(1.17, 0, .62), (.93, 0, 1.03), (.5, 0, 1.33), (0, 0, 1.42), (-.55, 0, 1.33), (-1.05, 0, .96), (-1.3, 0, .4), (-1.34, 0, -.3)], .5, .16, 'shell', bevel=.05); band([(1.19, 0, .66), (.96, 0, 1.06), (.52, 0, 1.39), (0, 0, 1.49), (-.57, 0, 1.4), (-1.1, 0, 1.0)], .16, .1, 'signal', bevel=.02)
    wrap(prism(rounded(2.36, 1.28, .34, 8, 0, -.12), 'x', -.02, .17, 'black', .05, 3, holes=(rounded(2.02, .94, .24, 8, 0, -.12),)), 1.23)
    v_ = lathe([(z, 1.28 + .055 * (1 - ((z + .12) / .56) ** 2)) for z in np.linspace(-.66, .42, 25)], (0, 0, 0), 'z', 'visor', 256); bm = bmesh.new(); bm.from_mesh(v_.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x < .82], context='VERTS'); bm.to_mesh(v_.data); bm.free(); smooth(v_, 60)
    for s in (-1, 1):
        lathe([(1.13, 0), (1.13, .42), (1.24, .42), (1.3, .36), (1.3, .26), (1.26, .24), (1.26, 0)], (-.12, 0, -.12), 'y', 'black', 64).data.transform(Matrix.Scale(s, 4, (0, 1, 0))); q = lathe([(1.25, .0), (1.33, .0), (1.33, .15), (1.25, .17)], (-.12, 0, -.12), 'y', 'steel', 6); q.data.transform(Matrix.Scale(s, 4, (0, 1, 0)))
    c = lathe([(-1.62, 1.72), (-1.5, 1.8), (-1.0, 1.68), (-.62, 1.56), (-.52, 1.5), (-.52, 1.38), (-.62, 1.32), (-1.1, 1.36), (-1.5, 1.4)], (0, 0, 0), 'z', 'cloth', 128)
    for v in c.data.vertices: f = max(0., v.co.x) / 1.7; v.co.z -= .5 * f * f * (1 if v.co.z > -1.2 else .2); v.co.x *= .94
    c.data.update(); b = lathe([(-2.5, 1.9), (-2.45, 2.06), (-2.0, 2.05), (-1.62, 1.86), (-1.5, 1.66), (-1.5, 1.3)], (0, 0, 0), 'z', 'cloth', 128)
    for v in b.data.vertices: v.co.y *= 1.12; v.co.x *= .86
    b.data.update(); [band([(.0, s * 1.28, -1.42), (.6, s * 1.5, -1.52), (1.2, s * 1.2, -1.66), (1.6, s * .8, -1.95), (1.74, s * .62, -2.4)], .34, .1, 'web', side=(0, 1, .25), bevel=.02) for s in (-1, 1)]; t = wrap(prism(rounded(1.02, .32, .05, 4, 0, -2.1), 'x', .0, .07, 'signal', .03, 2), 1.79); w = fine(words('BREACH', 'big-shoulders-stencil-display-800.ttf', .29, (.085, 0, -2.105), 'ink', .008)); wrap(w, 1.79)
    P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('shell', (.15, .155, .085), 0., .5, .5, (.35, .34, .26), 0., .6, grain=(60, .03), scratches=.7, dirt_amt=.6, vary=.16); P('cloth', (.135, .13, .085), 0., .88, .22, (.24, .22, .16), 0., .9, grain=(95, .05), stipple=(150, .03), scratches=.0, dirt_amt=.7, vary=.2)
    P('web', (.085, .083, .058), 0., .82, .25, (.2, .19, .14), 0., .85, grain=(120, .06), scratches=0., dirt_amt=.6); P('visor', (.035, .085, .09), .6, .06, .0, dirt_amt=.1, scratches=.12, vary=.05, grain=(20, .0)); P('ink', (.03, .024, .02), 0., .6, 0.)
def wingman():      # the game's own drone in the colours of a friend
    bpy.ops.wm.open_mainfile(filepath=OUT + '/drone.blend'); import drone; r = bpy.data.objects['rotor']; r.location = (0, 0, 0); r.rotation_euler = (0, 0, 0)
    for i, (sx, sy, z) in enumerate(drone.DUCT): dup(r, (sx, sy, z + .035), (0, 0, .5 + sx * 3 + sy))
    bpy.data.objects.remove(r, do_unlink=True)
    for m in bpy.data.materials:      # the same two changes as in scene.js: olive to light grey, orange to blue
        if not m.use_nodes: continue
        t, b = m.node_tree, m.node_tree.nodes.get('Principled BSDF')
        if not b: continue
        if m.name in ('eye', 'glow'): b.inputs['Emission Color'].default_value = (.05, .85, 1, 1); b.inputs['Emission Strength'].default_value = 16 if m.name == 'eye' else 7; b.inputs['Base Color'].default_value = (.1, .8, 1, 1); continue
        sock = b.inputs['Base Color']; f = sock.links[0].from_socket if sock.links else None; g = Graph.__new__(Graph); g.nt = g.t = t
        sep, comb, mixn = t.nodes.new('ShaderNodeSeparateColor'), t.nodes.new('ShaderNodeCombineColor'), t.nodes.new('ShaderNodeMix'); mixn.data_type = 'RGBA'
        if f: t.links.new(f, sep.inputs[0])
        else: sep.inputs[0].default_value = sock.default_value
        def M(op, a, b_): n = t.nodes.new('ShaderNodeMath'); n.operation = op; [t.links.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b_))]; return n.outputs[0]
        R, G_, B = sep.outputs; l = M('ADD', M('ADD', M('MULTIPLY', R, .3), M('MULTIPLY', G_, .5)), M('MULTIPLY', B, .2)); light_ = M('MINIMUM', M('ADD', M('MULTIPLY', l, 3.), .03), .66); [t.links.new(light_, comb.inputs[i]) for i in range(3)]
        hue = t.nodes.new('ShaderNodeMapRange'); t.links.new(M('SUBTRACT', R, B), hue.inputs[0]); hue.inputs[1].default_value, hue.inputs[2].default_value = .1, .26; t.links.new(hue.outputs[0], mixn.inputs[0]); t.links.new(comb.outputs[0], mixn.inputs[6]); mixn.inputs[7].default_value = (.02, .30, .62, 1); t.links.new(mixn.outputs[2], sock)
    for o in list(bpy.data.objects):
        if o.type == 'MESH': bpy.context.view_layer.update(); o.data = o.data.copy(); o.data.transform(Matrix.Rotation(math.radians(90), 4, 'Z') @ o.matrix_world); o.matrix_world = Matrix(); o.data.update()
        elif o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o, do_unlink=True)
def bounty():      # a pile of the game's own coins, one of them on its edge
    first = new(coin_shape); flat = [o for o in first]; turn(flat, 'Y', -90)
    def more(at, spin, tip=0):
        L = [dup(o) for o in flat]; [setattr(o, 'data', o.data.copy()) for o in L]; turn(L, 'Z', spin); tip and turn(L, 'X', tip); [o.data.transform(Matrix.Translation(at)) for o in L]; return L
    for i in range(6): more((math.sin(i * 2.1) * .06, math.cos(i * 1.7) * .07 + .62, i * .27), i * 47)
    for i in range(3): more((.12 + math.sin(i * 1.3) * .05, -1.3 + math.cos(i * 2.3) * .06, i * .27), i * 71 + 20)
    L = more((0, 0, 0), 0); turn(L, 'Y', 90); turn(L, 'X', -14); turn(L, 'Y', -14); [o.data.transform(Matrix.Translation((1.1, -.32, .88))) for o in L]; L = more((1.25, 1.35, .05), 35, -7)
    [bpy.data.objects.remove(o, do_unlink=True) for o in flat]; P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('gold_', (.33, .115, .012), 1., .36, .4, (.5, .2, .03), dirt=(.05, .015, .002), dirt_amt=.6, scratches=.25, vary=.1, grain=(60, .012)); P('shine_', (1., .62, .16), 1., .2, .5, (1., .78, .36), dirt=(.25, .09, .01), dirt_amt=.6, scratches=.3, vary=.08, grain=(60, .008))
def coin_shape():
    e = lathe([(-.13, 0), (-.13, .95), (-.10, 1.), (.10, 1.), (.15, .955), (.15, .85), (.125, .815), (.04, .79), (.04, .70)], (0, 0, 0), 'x', 'shine_', 180)
    for v in e.data.vertices:
        r = math.hypot(v.co.y, v.co.z)
        if r > .985: k = 1 - .03 * (.5 + .5 * math.cos(math.atan2(v.co.z, v.co.y) * 60)); v.co.y *= k; v.co.z *= k
    e.data.update(); smooth(e, 40); lathe([(-.05, .79), (.035, .79), (.05, .5), (.055, 0)], (0, 0, 0), 'x', 'gold_', 96); words('B', 'big-shoulders-stencil-display-900.ttf', 1.78, (.10, 0, -.0), 'shine_', .07)
def scavenge():      # a box of ammunition, done up like a present
    box(0, 0, 0, 1.5, 2.9, 1.75, 'olive', .09, 3); box(0, 0, 1.0, 1.62, 3.02, .34, 'olive', .07, 3); box(0, 0, .8, 1.66, 3.06, .07, 'gunmetal', .02)
    for s in (-1, 1): prism(rounded(.86, 1.05, .1, 5, s * .83, -.06), 'x', .74, .80, 'olive', .035, 3); box(.0, s * 1.5, .62, .6, .1, .7, 'gunmetal', .03); cyl(0, s * 1.56, .34, .05, .7, 'x', 'steel', 20); box(0, s * 1.47, -.45, .9, .06, .5, 'olive', .03)
    for s, t in ((-1, '7.62'), (1, 'X 200')): words(t, 'big-shoulders-stencil-display-800.ttf', .36, (.803, s * .83, .1), 'stencil', .004); words('LOT 31' if s < 0 else 'BREACH', 'barlow-condensed-900.ttf', .2, (.803, s * .83, -.24), 'stencil', .004)
    box(0, 0, .03, 1.69, .42, 1.84, 'ribbon', .03); box(0, 0, 1.02, 1.72, .42, .4, 'ribbon', .03); box(0, 0, 1.19, 1.0, 3.08, .05, 'none', 0) if 0 else None; band([(.0, -1.55, .1), (.0, -1.56, .9), (.0, -1.5, 1.2), (.0, 0, 1.22), (.0, 1.5, 1.2), (.0, 1.56, .9), (.0, 1.55, .1)], .42, .05, 'ribbon', 40, (1, 0, 0), .015)
    for s in (-1, 1): band([(.0, s * .05, 1.27), (.08, s * .45, 1.66), (.12, s * .95, 2.02), (.1, s * 1.34, 1.94), (.04, s * 1.32, 1.56), (.0, s * .75, 1.33), (.0, s * .06, 1.3)], lambda k: .2 + .34 * math.sin(math.pi * k) ** .7, .05, 'ribbon', 40, (1, 0, .12), .015); band([(.05, s * .05, 1.3), (.35, s * .3, 1.42), (.7, s * .52, 1.32), (.98, s * .62, 1.08), (1.02, s * .72, .7)], lambda k: .2 + .22 * k, .05, 'ribbon', 28, (.0, 1, .1), .012)
    prism(rounded(.42, .36, .12, 5, 0, 1.38), 'x', -.24, .24, 'ribbon', .08, 3)
    P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('ribbon', (.86, .15, .02), 0., .5, .12, (.95, .35, .12), 0., .5, grain=(110, .03), scratches=0., dirt_amt=.35, vary=.1); P('stencil', (.72, .66, .42), 0., .6, 0., dirt_amt=.3, scratches=.0)
AMBER, TEAL = (1, .56, .2), (.25, .95, .8)
# name: what builds it, the colour of the light from below, yaw, rise, roll, exposure, look
def grown(pts, d):      # the same outline, d further out on every side
    out = []; n = len(pts); turn = 1 if sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n)) > 0 else -1
    for i in range(n):
        a, b, c = (Vector((*pts[(i + k) % n], 0)) for k in (-1, 0, 1)); u, v = (b - a).normalized(), (c - b).normalized(); m, w = Vector((u.y, -u.x, 0)) * turn, Vector((v.y, -v.x, 0)) * turn; k = (m + w) / max(.35, 1 + m.dot(w)); q = b + k * d; out.append((q.x, q.y))
    return out
def volt():      # the badge of the shock vest, in the manner of the "×2" that stands beside it
    shape = [(.50, 1.5), (-.98, -.26), (-.20, -.26), (-.50, -1.5), (.98, .34), (.20, .34)]; prism(grown(shape, .13), 'x', 0, .32, 'dark_', .05, 3); prism(grown(shape, -.02), 'x', .30, .56, 'shine_', .09, 4)
    P = lambda n, *a, **k: paint(MATS[n], *a, **k); P('dark_', (.018, .014, .04), .6, .4, .5, (.12, .10, .2), dirt_amt=.2, scratches=.3); P('shine_', (.60, .55, 1.), 1., .22, .5, (.8, .76, 1.), dirt=(.10, .07, .4), dirt_amt=.25, scratches=.3, vary=.05)
SETS = dict(volt=(volt, (.5, .42, 1.), -16, 10, 0, .15, 'AgX - Punchy'), vest=(vest, AMBER, -24, 12, 0, -1.35, 'AgX - High Contrast'), stim=(stim, TEAL, -14, 10, 50, -1.5, 'AgX - Punchy'), tags=(tags, AMBER, -22, 6, 0, -1.9, 'AgX - High Contrast'), light=(light, AMBER, -30, 12, 28, -.95, 'AgX - High Contrast'), rounds=(rounds, AMBER, 0, 14, 0, -1.45, 'AgX - Punchy'), drum=(drum, AMBER, -30, 16, 0, -1.1, 'AgX - High Contrast'), hands=(hands_, AMBER, -22, 8, -6, -1.5, 'AgX - High Contrast'), coin=(coin, AMBER, -20, 8, 0, -1.25, 'AgX - Punchy'),
    focus=(focus, AMBER, -24, 10, 0, -1.3, 'AgX - High Contrast'), shock=(shock, (.5, .42, 1.), -24, 12, 0, -1.0, 'AgX - High Contrast'), suit=(suit, AMBER, -28, 8, 0, -1.3, 'AgX - High Contrast'), wingman=(wingman, TEAL, -32, 34, -10, -1.45, 'AgX - High Contrast'), bounty=(bounty, AMBER, -8, 24, 0, -.85, 'AgX - Punchy'), scavenge=(scavenge, AMBER, -30, 22, 0, -1.1, 'AgX - High Contrast'))
if __name__ == '__main__':
    name, path = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 256; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 24; fn, ink, yaw, rise, roll, ex, look = SETS[name]; more = [float(x) for x in sys.argv[5:8]]; yaw, rise, roll = more if more else (yaw, rise, roll)
    if name not in ('hands', 'wingman'): reset()
    fn(); metals(); pt.mode('lit', None); use = [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'tube' and not o.name.startswith('beam')]; V = corners(use); mid, r = (V.min(0) + V.max(0)) / 2, np.ptp(V, 0).max() / 2; lights(mid, r * 1.1, ink); picture(path, use, yaw=yaw, rise=rise, roll=roll, W=W, H=W, spp=spp, pad=.03, exposure=ex, look=look)

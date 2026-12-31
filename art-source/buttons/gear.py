# The pictures on the upgrade cards, and the coin.  python gear.py <name> <out.png> [size] [samples]     names: vest stim tags light rounds drum hands missile coin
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
AMBER, TEAL = (1, .56, .2), (.25, .95, .8)
# name: what builds it, the colour of the light from below, yaw, rise, roll, exposure, look
SETS = dict(vest=(vest, AMBER, -24, 12, 0, -1.35, 'AgX - High Contrast'), stim=(stim, TEAL, -14, 10, 50, -1.5, 'AgX - Punchy'), tags=(tags, AMBER, -22, 6, 0, -1.9, 'AgX - High Contrast'), light=(light, AMBER, -30, 12, 28, -.95, 'AgX - High Contrast'), rounds=(rounds, AMBER, 0, 14, 0, -1.45, 'AgX - Punchy'), drum=(drum, AMBER, -30, 16, 0, -1.1, 'AgX - High Contrast'), hands=(hands_, AMBER, -22, 8, -6, -1.5, 'AgX - High Contrast'), coin=(coin, AMBER, -20, 8, 0, -1.25, 'AgX - Punchy'))
if __name__ == '__main__':
    name, path = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 256; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 24; fn, ink, yaw, rise, roll, ex, look = SETS[name]; more = [float(x) for x in sys.argv[5:8]]; yaw, rise, roll = more if more else (yaw, rise, roll)
    if name != 'hands': reset()
    fn(); metals(); pt.mode('lit', None); use = [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'tube' and not o.name.startswith('beam')]; V = corners(use); mid, r = (V.min(0) + V.max(0)) / 2, np.ptp(V, 0).max() / 2; lights(mid, r * 1.1, ink); picture(path, use, yaw=yaw, rise=rise, roll=roll, W=W, H=W, spp=spp, pad=.03, exposure=ex, look=look)

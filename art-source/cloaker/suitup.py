# Paints the cloaker and bakes the paint onto a light copy for the phone: python -B suitup.py low|look|bake [size]
import sys; WHAT = sys.argv[1] if len(sys.argv) > 1 else 'low'; SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 2048; sys.argv = sys.argv[:1] + ['none']
from design import *; import kit, paint as pt, cloaker, design, pickle, re
S_ = '/home/user/work/shots/'; K = 10.      # painted at ten times its size, like the guns, so the same paints fit
MODS = (kit, pt, cloaker, design)
def patch(name, fn): [setattr(m, name, fn) for m in MODS if hasattr(m, name)]
def light_mode():      # the same parts without rounded edges and with fewer sides
    c0, l0, t0 = kit.cyl, kit.lathe, design.tube; patch('round_', lambda o, width=.02, seg=2, angle=30: kit.smooth(o, 40))
    def c1(*a, **k):
        a = list(a); k.pop('bevel', None)
        if len(a) > 7: a[7] = max(6, int(round(a[7] * .45)))
        else: k['seg'] = 8
        return c0(*a, **k)
    def l1(p, at, axis='y', mat='metal', seg=36, **k): return l0(p, at, axis, mat, 16, **k)
    patch('cyl', c1); patch('lathe', l1); design.tube = lambda pts, r, mat='rubber', seg=8, n=20: t0(pts, r, mat, 5, 7)
def thin(o, angle=9.):      # joins what is nearly flat, but keeps the corners and the outline
    m = o.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(angle); m.delimit = {'SHARP', 'MATERIAL'}; m2 = o.modifiers.new('t', 'TRIANGULATE'); m2.min_vertices = 4; apply_mods(o); return o
def lid(o):      # a plate opens up like the lid of a box: its top, with the edges folded out
    bm = bmesh.new(); bm.from_mesh(o.data); rims = {f for f in bm.faces if any(len(e.link_faces) == 1 for e in f.edges)}
    for e in bm.edges: e.seam = len(e.link_faces) == 2 and all(f in rims for f in e.link_faces) and e.calc_face_angle(0) > math.radians(9)
    bm.to_mesh(o.data); bm.free()
def open_up(o, plate_, angle=46):      # its own flat picture, still at any size
    for m_ in ('t',): m = o.modifiers.new(m_, 'TRIANGULATE'); m.keep_custom_normals = True; apply_mods(o)
    if o.name.startswith('suit'): return
    for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
    if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    select(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0) if plate_ else bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, area_weight=0., correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
def spread(objs, importance, margin):      # every piece as large as it is on the body, times how much it matters, and all of them in one picture
    from bpy_extras.mesh_utils import mesh_linked_uv_islands
    n_ = 0
    for o in objs:
        me = o.data; uv = me.uv_layers.active.data; n = len(uv); co = np.empty(n * 2, np.float32); uv.foreach_get('uv', co); co = co.reshape(-1, 2)
        for isl in mesh_linked_uv_islands(me):
            n_ += 1; polys = [me.polygons[i] for i in isl]; area = sum(p.area for p in polys) or 1e-9; loops = np.array([l for p in polys for l in p.loop_indices]); U = co[loops].reshape(-1, 3, 2); a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; ua = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2 or 1e-9
            c = sum((p.center * p.area for p in polys), Vector()) / area; nn = sum((p.normal * p.area for p in polys), Vector()) / area; k = math.sqrt(area / ua) * importance(c, nn) * (.74 if o.name.startswith('suit') else 1.); mid = co[loops].mean(0); co[loops] = (co[loops] - mid) * k + mid
        uv.foreach_set('uv', co.ravel())
    select(*objs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); cover = 0
    for o in objs: me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); U = uv.reshape(-1, 3, 2); a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; cover += np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2
    print('pieces', n_, 'cover', round(float(cover), 3), flush=True)
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
def groups_of(o, bone):
    n = len(o.data.vertices); W = np.zeros((n, len(NAMES)), np.float32)
    if bone: W[:, IX[bone]] = 1; return W
    from scipy.spatial import cKDTree; ok = np.unique(FB); V = np.array([v.co for v in o.data.vertices]); d, i = cKDTree(VS[ok]).query(V, k=4); w = 1 / (d + 1e-4); W = (W23[ok][i] * w[..., None]).sum(1); return W / W.sum(1, keepdims=True)
PLATES = set(re.findall(r"name='(\w+)'", open('/home/user/work/art/cloak/design.py').read())) - {'helmet', 'suit'}
def build_low():
    light_mode(); PARTS_.clear(); design.everything(); out = []
    for o, bone in PARTS_:
        if o.name.startswith('suit') or bone is None:
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 3700 / tris(o); m.use_collapse_triangulate = True; apply_mods(o); kit.smooth(o, 180)
        else:
            pl = o.name.split('.')[0] in PLATES; m = o.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(11. if tris(o) > 60 else 4.); m.delimit = {'SHARP', 'MATERIAL'}; apply_mods(o); lid(o) if pl else None; kit.smooth(o, 40)
        open_up(o, bone and o.name.split('.')[0] in PLATES)
        out.append((o, bone))
    return out
if __name__ == '__main__':
    t0 = time.time(); reset(); PARTS_.clear()
    if WHAT == 'low':
        L = build_low(); n = [(tris(o), o.name, b) for o, b in L]; print('light', sum(a for a, *_ in n), 'parts', len(n), round(time.time() - t0, 1), 's'); print(sorted(n, reverse=True, key=lambda q: q[0])[:26])
        plain(); from preview import shoot, world; world('lythwood_room', strength=.25); lights(); shoot(S_ + 'cl_f.jpg', (1.3, -4.6, 1.35), (0, 0, .90), 27, (620, 960), 10); shoot(S_ + 'cl_h.jpg', (.62, -1.5, 1.72), (0, -.02, 1.52), 30, (760, 960), 10)
    def hexes(path, n=512, cells=8, soft=.10, dome=False):      # a picture that repeats: six-sided cells, `cells` of them across
        if os.path.exists(path): return path
        from PIL import Image; H = int(round(n * 2 / 3 ** .5 / 2)) * 2; yy, xx = np.mgrid[0:H, 0:n]; x = (xx + .5) / n * cells; rows = max(2, int(round(cells * H / n / (3 ** .5 / 2) / 2)) * 2); y = (yy + .5) / H * rows; best = np.full(x.shape, 9.); second = best.copy()
        for r in range(-1, rows + 2):
            cx = (np.round(x - (r % 2) * .5) + (r % 2) * .5); dx = x - cx; dy = (y - r) * 3 ** .5 / 2
            for s in (-1, 0, 1): d = np.hypot(dx + s, dy); second = np.where(d < best, best, np.minimum(second, d)); best = np.minimum(best, d)
        e = (second - best); v = np.clip(e / soft, 0, 1) if not dome else np.clip(1 - (best / .56) ** 2, 0, 1) ** .6; Image.fromarray((v * 255).astype(np.uint8)).save(path); return path
    T_ = '/home/user/work/art/cloak/tex/'; os.makedirs(T_, exist_ok=True)
    def tiled(g, path, P, size): k = 1 / size; im = g.n('ShaderNodeTexImage', {'Vector': g.mapping(P, (k, k, k * 3 ** .5 / 2))}, image=pt.image(path), projection='BOX', projection_blend=.25, interpolation='Cubic'); return im.outputs[0]
    def rim(o, fr, pts):      # how far each corner of a plate is from its outline, so a groove can follow the shape
        org, u, v, n = fr; V = np.array([w.co for w in o.data.vertices]); q = V - org; a, b = q @ u, q @ v; p = np.array(pts, float); e = np.roll(p, -1, 0) - p
        if (p[:, 0] * np.roll(p, -1, 0)[:, 1] - p[:, 1] * np.roll(p, -1, 0)[:, 0]).sum() < 0: p = p[::-1]; e = np.roll(p, -1, 0) - p
        l = np.hypot(e[:, 0], e[:, 1]); d = np.min([(-(a - p[i, 0]) * e[i, 1] + (b - p[i, 1]) * e[i, 0]) / l[i] for i in range(len(p))], 0); at = o.data.attributes.new('rim', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.clip(d, 0, .2).astype(np.float32) * 100)
    # ---- lettering, seen from the front and from behind; metres, x to its own left (the reader's right)
    def letters():
        from PIL import Image, ImageDraw, ImageFont; X, Z = 1.3, 2.0; px = 1000; out = {}
        for side in ('f', 'b'):
            im = [Image.new('L', (int(X * px), int(Z * px))) for _ in range(3)]; d = [ImageDraw.Draw(i) for i in im]; at = lambda x, z: ((x + X / 2) * px, (Z - z) * px); f = lambda s, w='700': ImageFont.truetype(f'/home/user/work/art/font-{w}.ttf', int(s * px))
            t = lambda c, x, z, s, size, w='700', an='mm': d[c].text(at(x, z), s, 255, f(size, w), an); poly = lambda c, pts: d[c].polygon([at(*p) for p in pts], 255)
            if side == 'f':
                t(0, .098, Z_(.835), '07', .050); poly(2, [(-.128, Z_(.800)), (-.052, Z_(.800)), (-.056, Z_(.788)), (-.126, Z_(.788))]); t(0, -.092, Z_(.832), 'CLK', .022, '600')
                for i in range(4): poly(2, [(.262 + i * .013, Z_(1.0) - .10 - i * .010), (.268 + i * .013, Z_(1.0) - .10 - i * .010), (.262 + i * .013, Z_(1.0) - .125 - i * .010), (.256 + i * .013, Z_(1.0) - .125 - i * .010)])
                for x in (.115, -.115): z = J['shin.L'][2] - .20; [poly(0, [(x - .016 + i * .012, z), (x - .010 + i * .012, z), (x - .010 + i * .012, z - .030), (x - .016 + i * .012, z - .030)]) for i in range(3)]
                t(0, .125, J['thigh.L'][2] - .24, 'II', .040)
            else:
                t(0, 0, Z_(.735) + .078, 'DANGER', .020); t(0, 0, Z_(.735) - .082, 'OPTICAL FIELD', .0125, '600'); t(0, -.115, Z_(.80), '07', .045)
            Image.merge('RGB', im).save(T_ + f'marks_{side}.png'); out[side] = T_ + f'marks_{side}.png'
        return out
    Z_ = Z
    def marks(g, P, geo):
        L = letters(); x, y, z = [g.n('ShaderNodeSeparateXYZ', {'Vector': P}).outputs[i] for i in range(3)]; ny = g.n('ShaderNodeSeparateXYZ', {'Vector': geo.outputs['Normal']}).outputs[1]; r = []
        for side, s in (('f', 1.), ('b', -1.)):
            u = g.m('ADD', g.m('MULTIPLY', x, s / 13.), .5); v = g.m('DIVIDE', z, 20.); im = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: u, 1: v}).outputs[0]}, image=pt.image(L[side]), extension='CLIP', interpolation='Cubic'); c = g.n('ShaderNodeSeparateColor', {'Color': im.outputs[0]}).outputs; face = g.ramp(g.m('MULTIPLY', ny, -s), .25, .45); r.append([g.m('MULTIPLY', c[i], face) for i in range(3)])
        k = [g.m('MAXIMUM', r[0][i], r[1][i]) for i in range(3)]; a = g.n('ShaderNodeAttribute', attribute_name='rim').outputs['Fac']; groove = g.m('MULTIPLY', g.ramp(a, .55, .72, smooth=True), g.ramp(a, .92, 1.10, 1., 0., smooth=True)); return dict(white=k[0], accent=k[2], engrave=g.m('MAXIMUM', k[1], groove))
    def plated(size, amount, tint):      # a faint pattern of cells in the paint: what hides it
        path = hexes(T_ + 'hex.png')
        def extra(g, P, geo, base, rgh, met, height, bare, q):
            h = tiled(g, path, P, size); line = g.m('SUBTRACT', 1., h); a = g.n('ShaderNodeAttribute', attribute_name='rim').outputs['Fac']; inside = g.ramp(a, 1.1, 1.5); some = g.m('MULTIPLY', inside, g.ramp(q['nA'], .40, .56)); l = g.m('MULTIPLY', line, some)
            base = g.mix(g.m('MULTIPLY', l, .75), base, tint); rgh = g.m('ADD', rgh, g.m('MULTIPLY', g.m('SUBTRACT', h, .5), g.m('MULTIPLY', some, -.10))); return base, rgh, met, g.m('SUBTRACT', height, g.m('MULTIPLY', l, amount)), bare
        return extra
    def cushioned(size, amount):
        path = hexes(T_ + 'dome.png', cells=6, dome=True)
        def extra(g, P, geo, base, rgh, met, height, bare, q):
            h = tiled(g, path, P, size); base = g.mix(g.m('MULTIPLY', g.ramp(h, 0., .45, 1., 0.), .7), base, (.004, .004, .0045)); rgh = g.m('SUBTRACT', rgh, g.m('MULTIPLY', h, .16)); return base, rgh, met, g.m('ADD', height, g.m('MULTIPLY', h, amount)), bare
        return extra
    def shining(mat, color):
        g = pt.Graph(mat); em = g.n('ShaderNodeEmission', {'Color': color, 'Strength': 1.}); out = g.n('ShaderNodeOutputMaterial'); b = g.n('ShaderNodeBsdfPrincipled', {'Base Color': color, 'Roughness': .3, 'Emission Color': color, 'Emission Strength': 7.}); rgb = g.n('ShaderNodeCombineColor', {0: color[0], 1: color[1], 2: color[2]}).outputs[0]; pt.PAINTED[mat.name] = dict(g=g, base=rgb, orm=g.n('ShaderNodeCombineColor', {0: 1., 1: .3, 2: 0.}).outputs[0], bsdf=b, em=em, out=out, tex=g.n('ShaderNodeTexImage'), glow=1.)
    def paints():
        M = kit.MATS; common = dict(dirt_amt=.55, bumpdist=.03, edge=.05); pt.CHIP[:] = [.46, .58]
        pt.paint(M['plate'], (.040, .046, .050), .25, .46, wear=.62, bare=(.34, .35, .36), scratches=.75, marks=marks, extra=plated(1.9, .10, (.012, .014, .016)), white=(.50, .50, .47), accent=(.72, .13, .015), **common)
        pt.paint(M['plate2'], (.092, .100, .104), .25, .50, wear=.58, bare=(.42, .43, .44), scratches=.75, marks=marks, extra=plated(1.9, .08, (.045, .050, .053)), white=(.55, .55, .52), accent=(.72, .13, .015), **common)
        pt.paint(M['trim'], (.36, .19, .085), 1., .34, wear=.4, bare=(.62, .40, .24), scratches=.6, **common); pt.paint(M['steel'], (.33, .35, .37), 1., .27, wear=.3, bare=(.6, .61, .62), scratches=1., grain=(30, .006), **common)
        pt.paint(M['suit'], (.019, .020, .0215), 0., .66, wear=0., scratches=0., extra=cushioned(1.15, .55), dirt_amt=.6, bumpdist=.05, edge=.02); pt.paint(M['boot'], (.024, .025, .026), 0., .62, wear=.25, bare=(.07, .072, .075), bare_metal=0., bare_rough=.5, scratches=.4, stipple=(26, .05), **common); pt.paint(M['rubber'], (.014, .0145, .015), 0., .58, wear=.12, bare=(.05, .05, .052), bare_metal=0., scratches=.2, **common); pt.paint(M['dark'], (.006, .006, .006), 0., .8, wear=0., scratches=0., **common)
        shining(M['glow'], (1., .13, .014)); shining(M['hot'], (1., .30, .05))
    def build_high():
        p0 = cloaker.plate
        def p1(fr, pts, *a, **k):
            o = p0(fr, pts, *a, **k)
            if o: rim(o, fr, pts)
            return o
        patch('plate', p1); design.everything(); H = [o for o, _ in PARTS_]; patch('plate', p0); [(o.data.transform(Matrix.Scale(K, 4)), o.data.update()) for o in H]; paints(); return H
    if WHAT == 'look':
        H = build_high(); pt.mode('lit', None); from preview import shoot, world; world('lythwood_room', strength=.25); b0 = lights; lights(); [(setattr(o, 'location', o.location * K), setattr(o.data, 'energy', o.data.energy * K * K), setattr(o.data, 'size', o.data.size * K)) for o in bpy.data.objects if o.type == 'LIGHT']; v = lambda *p: tuple(q * K for q in p)
        for n, a in (('cp_f', ((1.3, -4.6, 1.35), (0, 0, .90), 27, (620, 960), 24)), ('cp_h', ((.62, -1.5, 1.72), (0, -.02, 1.52), 30, (760, 960), 24)), ('cp_b', ((-1.9, 4.3, 1.5), (0, 0, .90), 27, (620, 960), 24))): shoot(S_ + n + '.jpg', v(*a[0]), v(*a[1]), *a[2:])
    if WHAT in ('bake', 'flat'):
        import pickle; from paint import unwrap
        H = build_high(); print('painted', round(time.time() - t0, 1), flush=True); HS = [o for o in H if o.name.startswith('suit')]; HP = [o for o in H if not o.name.startswith('suit')]
        L = build_low(); T = J['head'][2]
        # what lies under a plate that is fixed to the same bone is never seen
        from mathutils.bvhtree import BVHTree
        suit_o = next(o for o, b in L if o.name.startswith('suit')); bmS = bmesh.new(); bmS.from_mesh(suit_o.data); dead = []; WS = groups_of(suit_o, None); own = {}
        for o, b in L:
            if o is suit_o or not b: continue
            own.setdefault(b, []).append(o)
        trees = {}
        for b, os_ in own.items():
            V, F, n = [], [], 0
            for o in os_: V += [v.co.copy() for v in o.data.vertices]; F += [tuple(i + n for i in p.vertices) for p in o.data.polygons]; n = len(V)
            trees[b] = BVHTree.FromPolygons(V, F)
        for f in bmS.faces:
            w = WS[[v.index for v in f.verts]].mean(0); b = NAMES[int(w.argmax())]
            if w.max() < .8 or b not in trees: continue
            c = f.calc_center_median(); pts = [c] + [c * .25 + v.co * .75 for v in f.verts]
            if all(trees[b].ray_cast(p + f.normal * .001, f.normal, .045)[0] is not None for p in pts): dead.append(f)
        print('hidden', len(dead), 'of', len(bmS.faces)); bmesh.ops.delete(bmS, geom=dead, context='FACES'); bmS.to_mesh(suit_o.data); bmS.free(); suit_o.data.update()
        G = [(o, groups_of(o, b)) for o, b in L]
        for o, W in G:
            for i, nm in enumerate(NAMES):
                if W[:, i].max() > 0: g = o.vertex_groups.new(name=nm); [g.add([int(k)], float(W[k, i]), 'REPLACE') for k in np.nonzero(W[:, i] > .004)[0]]
            o.data.transform(Matrix.Scale(K, 4)); o.data.update()
        [setattr(o.data.uv_layers[0], 'name', 'UVMap') for o, _ in G]; LS, LP = [suit_o], [o for o, _ in G if o is not suit_o]; select(*LP); bpy.ops.object.join(); lp = bpy.context.view_layer.objects.active; select(*HP); bpy.ops.object.join(); hp = bpy.context.view_layer.objects.active; hs = HS[0]; low = [lp, suit_o]
        hands = [Vector(END[k]) * K for k in ('hand.L', 'hand.R')]; hd = Vector(J['head']) * K
        def matter_of(c, n):
            z = c.z / K; k = 1.; d = (c - hd - Vector((0, 0, .5))).length / K
            if d < .20: k = 1.75
            elif z > zh + .1 and abs(c.x) < 3.2: k = 1.15
            elif min((c - h_).length for h_ in hands) < 1.6: k = 1.1
            elif z < .14: k = .72
            else: k = .92
            return k * (.8 if n.y > .55 and d > .2 else 1.) * (.45 if n.z < -.85 else 1.)
        spread(low, matter_of, .0020); print('light', [tris(o) for o in low], round(time.time() - t0, 1), flush=True)
        if WHAT == 'flat':
            from PIL import Image, ImageDraw
            im = Image.new('RGB', (1000, 1000), (20, 22, 21)); d = ImageDraw.Draw(im)
            for o, col in zip(low, ((210, 160, 90), (90, 170, 180))):
                me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); [d.polygon([(float(q[0]) * 1000, (1 - float(q[1])) * 1000) for q in t], col, (30, 30, 30)) for t in uv.reshape(-1, 3, 2)]
            im.save(S_ + 'flat.png'); sys.exit()
        for o in low: o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False; o.visible_camera = False; o.visible_transmission = False
        s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.use_denoising = False; s.render.bake.use_selected_to_active = True; s.view_settings.view_transform = 'Standard'; imgs = {}
        for o in low: m = bpy.data.materials.new('low'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); o.data.materials.clear(); o.data.materials.append(m); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); o['t'] = t.name
        glow_ = lambda q: q.get('glow', 0.)
        for q in pt.PAINTED.values(): q['lamp'] = q['g'].n('ShaderNodeCombineColor', {0: glow_(q), 1: 0., 2: 0.}).outputs[0]
        for kind, n in (('base', 8), ('orm', 16), ('lamp', 4), ('normal', 8)):
            im = bpy.data.images.new(kind, SIZE, SIZE, alpha=True, float_buffer=kind == 'base'); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); imgs[kind] = im; s.cycles.samples = n; pt.mode(kind, None); t = time.time()
            for o, hi, ext, ray in ((lp, hp, .045, .14), (suit_o, hs, .12, .30)):
                nt = o.data.materials[0].node_tree; nt.nodes[o['t']].image = im; nt.nodes.active = nt.nodes[o['t']]; select(o, hi); bpy.context.view_layer.objects.active = o
                bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False, margin=0, use_selected_to_active=True, cage_extrusion=ext, max_ray_distance=ray)
            print('baked', kind, round(time.time() - t, 1), 's', flush=True)
        px = {k: np.array(im.pixels[:], np.float32).reshape(SIZE, SIZE, 4)[::-1] for k, im in imgs.items()}; np.savez('/home/user/work/art/out/cloaker.npz', **{k: v.astype(np.float16) for k, v in px.items()}); out = []
        for o in low:
            me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); V = np.array([v.co for v in me.vertices]) / K; N = np.array([l.vector for l in me.corner_normals]); W = np.zeros((len(V), len(NAMES)), np.float32); ix = {g.index: NAMES.index(g.name) for g in o.vertex_groups if g.name in NAMES}
            for v in me.vertices:
                for g in v.groups: W[v.index, ix[g.group]] = g.weight
            W /= np.maximum(W.sum(1, keepdims=True), 1e-6); out.append(dict(P=V[vi], N=N, UV=uv.reshape(-1, 2), W=W[vi], I=np.array([list(p.loop_indices) for p in me.polygons])))
        c = np.array([0, J['head'][1] + .004, J['head'][2] + .052]); e, w = J['fore.R'], J['hand.R']; d = unit(w - e)
        mark = {'eye.L': c + [.034, -.112, .018], 'eye.R': c + [-.034, -.112, .018], 'mouth': c + [0, -.14, -.07], 'head': c + [0, 0, .135], 'foot.L': END['foot.L'], 'foot.R': END['foot.R'], 'finger3-3.L': END['hand.L'], 'finger3-3.R': END['hand.R'], 'pack': np.array([0, skin_at(math.pi, Z(.72))[1] + .07, Z(.735)])}
        pickle.dump(dict(who='cloaker', parts=out, joints={k: np.asarray(v) for k, v in J.items()}, mark={k: np.asarray(v) for k, v in mark.items()}, up=UP, names=NAMES), open('/home/user/work/art/out/cloaker.pkl', 'wb')); print('done', round(time.time() - t0, 1), 's', [len(p['I']) for p in out])

# What shows through a hole in the wall: a city at dusk, on fire. Rendered with Blender, then haze, smoke and glow are painted over it.
import sys; from kit import *
N = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
def render():
    s = reset(); r = np.random.default_rng(11); s.render.resolution_x = s.render.resolution_y = N; s.cycles.samples = 64; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .13, .22, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .3
    m = bpy.data.materials.new('wall'); m.use_nodes = True; t = m.node_tree; n = t.nodes; b = n['Principled BSDF']; co = n.new('ShaderNodeTexCoord'); info = n.new('ShaderNodeObjectInfo'); geo = n.new('ShaderNodeNewGeometry')
    def math_(op, a, b_=0., c=0.):
        q = n.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate((a, b_, c)):
            if isinstance(v, bpy.types.NodeSocket): t.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    sep = n.new('ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Position'], sep.inputs[0]); x, y, z = sep.outputs; nr = n.new('ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Normal'], nr.inputs[0])
    along = math_('MULTIPLY_ADD', x, math_('ABSOLUTE', nr.outputs[1]), math_('MULTIPLY', y, math_('ABSOLUTE', nr.outputs[0]))); u = math_('DIVIDE', along, 1.9); v = math_('DIVIDE', z, 2.7)
    fu, fv = math_('FRACT', u), math_('FRACT', v); win = math_('MULTIPLY', math_('MULTIPLY', math_('GREATER_THAN', fu, .22), math_('LESS_THAN', fu, .82)), math_('MULTIPLY', math_('GREATER_THAN', fv, .28), math_('LESS_THAN', fv, .8)))
    cell = n.new('ShaderNodeCombineXYZ'); t.links.new(math_('FLOOR', u), cell.inputs[0]); t.links.new(math_('FLOOR', v), cell.inputs[1]); t.links.new(math_('MULTIPLY', info.outputs['Random'], 97.), cell.inputs[2]); wn = n.new('ShaderNodeTexWhiteNoise'); t.links.new(cell.outputs[0], wn.inputs[0])
    floor_ = n.new('ShaderNodeCombineXYZ'); t.links.new(math_('FLOOR', v), floor_.inputs[0]); t.links.new(math_('MULTIPLY', info.outputs['Random'], 31.), floor_.inputs[1]); wf = n.new('ShaderNodeTexWhiteNoise'); t.links.new(floor_.outputs[0], wf.inputs[0])
    on = math_('MULTIPLY', win, math_('GREATER_THAN', math_('ADD', wn.outputs[0], math_('MULTIPLY', wf.outputs[0], .35)), 1.2)); side = math_('LESS_THAN', math_('ABSOLUTE', nr.outputs[2]), .5); on = math_('MULTIPLY', on, side)
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; t.links.new(math_('MULTIPLY', win, side), mix.inputs[0]); mix.inputs[6].default_value = (.045, .042, .042, 1); mix.inputs[7].default_value = (.008, .01, .014, 1); t.links.new(mix.outputs[2], b.inputs['Base Color'])
    t.links.new(math_('MULTIPLY_ADD', win, -.6, .8), b.inputs['Roughness']); b.inputs['Emission Color'].default_value = (1, .62, .28, 1); t.links.new(math_('MULTIPLY', on, math_('MULTIPLY', wn.outputs[0], 1.9)), b.inputs['Emission Strength'])
    MATS['wall'] = m; objs = []
    for row, (d, count, lo, hi) in enumerate(((62, 4, 10, 31), (95, 7, 16, 52), (150, 11, 24, 84), (230, 16, 30, 118), (340, 22, 40, 150), (500, 32, 50, 185))):
        for i in range(count):
            wide = d * .92; X = (i + .5) / count * 2 * wide - wide + r.uniform(-.3, .3) * wide / count; h = r.uniform(lo, hi) * (1. if abs(X) > d * .12 or row > 2 else .55); W, D_ = r.uniform(.35, .85) * wide / count * 1.5, r.uniform(12, 30); base = box(X, d + r.uniform(-.1, .1) * d, h / 2 - 34, W, D_, h, 'wall', 0); base.name = f'b{row}_{i}'; objs.append(base)
            if r.random() < .55: objs.append(box(X + r.uniform(-.2, .2) * W, d, h - 34 + r.uniform(1, 5), W * r.uniform(.3, .7), D_ * .5, r.uniform(4, 16), 'wall', 0))
            if r.random() < .3: objs.append(cyl(X, d, h - 34 + 12, .35, 26, 'z', 'wall', 6))
            if r.random() < .34:       # bitten by a blast
                c = bpy.data.objects.new('c', bpy.data.meshes.new('c')); link(c); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
                for q in bm.verts: q.co *= 1 + r.uniform(-.22, .22)
                k = r.uniform(.35, .7) * W; bm.transform(Matrix.Translation((X + r.choice([-1, 1]) * W * .45, d - D_ * .3, h - 34 - r.uniform(0, .3) * h)) @ Matrix.Diagonal((k, D_, k * r.uniform(.8, 1.7), 1))); bm.to_mesh(c.data); bm.free(); setmat(c, 'wall'); cut(base, c)
    box(0, 300, -36, 1600, 1200, 2, 'wall', 0)
    for b_ in [q for q in objs if q.name.startswith(('b0_', 'b1_'))]:      # clutter on the near roofs
        v_ = [q.co for q in b_.data.vertices]; X0, X1, Y0_, Y1_, top = min(q.x for q in v_), max(q.x for q in v_), min(q.y for q in v_), max(q.y for q in v_), max(q.z for q in v_)
        for k in range(9): a_ = r.uniform(.8, 3.4); box(r.uniform(X0 + 2, X1 - 2), r.uniform(Y0_ + 2, Y1_ - 2), top + a_ * .3, a_ * r.uniform(.7, 1.8), a_, a_ * .7, 'wall', 0)
        for k in range(3): cyl(r.uniform(X0 + 1, X1 - 1), r.uniform(Y0_ + 1, Y1_ - 1), top + 3, .12, r.uniform(4, 9), 'z', 'wall', 6)
    for i in range(26):      # fires between the houses
        d = r.choice([70, 105, 160, 250, 360]); L = bpy.data.lights.new('f', 'POINT'); L.energy = r.uniform(.3, 1.3) * d * d * 5.5; L.color = (1, .34, .07); L.shadow_soft_size = 3; o = link(bpy.data.objects.new('f', L)); o.location = (r.uniform(-.7, .7) * d, d + r.uniform(-14, 22), r.uniform(-28, 6))
    sun = bpy.data.lights.new('s', 'SUN'); sun.energy = .55; sun.color = (1, .42, .2); sun.angle = .1; so = link(bpy.data.objects.new('s', sun)); so.rotation_euler = (math.radians(82), 0, math.radians(158))
    cam = bpy.data.cameras.new('c'); cam.angle = math.radians(46); cam.clip_end = 5000; c = link(bpy.data.objects.new('c', cam)); c.rotation_euler = (math.radians(90.5), 0, 0); s.camera = c
    t0 = time.time(); s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.render.filepath = OUT + '/city_c.exr'; bpy.ops.render.render(write_still=True)
    far = bpy.data.materials.new('far'); far.use_nodes = True; g = far.node_tree; g.nodes.clear(); e = g.nodes.new('ShaderNodeEmission'); k = g.nodes.new('ShaderNodeCameraData'); o = g.nodes.new('ShaderNodeOutputMaterial'); g.links.new(k.outputs['View Z Depth'], e.inputs['Strength']); g.links.new(e.outputs[0], o.inputs[0])
    s.view_layers[0].material_override = far; w.node_tree.nodes['Background'].inputs[1].default_value = 0; s.cycles.samples = 4; s.cycles.use_denoising = False; s.render.filepath = OUT + '/city_z.exr'; bpy.ops.render.render(write_still=True); print('rendered', round(time.time() - t0), 's', flush=True)
def pixels(path): im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'; W, H = im.size; return np.array(im.pixels[:], np.float32).reshape(H, W, -1)[::-1, :, :3]
def grey(shape, scale, seed, octaves=6, warp=0):
    import cv2; r = np.random.default_rng(seed); H, W = shape; out = np.zeros(shape, np.float32); amp, total = 1., 0.
    for o in range(octaves): k = scale * 2 ** o; g = r.random((int(k) + 3, int(k) + 3)).astype(np.float32); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); out += amp * cv2.remap(g, xx / W * k + 1, yy / H * k + 1, cv2.INTER_CUBIC); total += amp; amp *= .52
    return out / total
def paint_over():
    import cv2; from PIL import Image; c, z = pixels(OUT + '/city_c.exr'), pixels(OUT + '/city_z.exr')[..., 0]; far = z < 1; z = np.where(far, 5000, z)
    H, W = z.shape; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); up = 1 - yy / H; x = xx / W; smooth_ = lambda v, lo, hi: (lambda q: q * q * (3 - 2 * q))(np.clip((v - lo) / (hi - lo), 0, 1))
    n1, n2 = grey((H, W), 3, 1), grey((H, W), 5, 2); sky = np.array([.035, .05, .11]) * (1 - .3 * up[..., None]) + np.array([1.0, .30, .06]) * (np.exp(-((up - .44) / .13) ** 2) * (.55 + .7 * n1) * np.exp(-((x - .62) / .42) ** 2))[..., None] * .95 + np.array([.42, .11, .07]) * (np.exp(-((up - .56) / .2) ** 2) * n2)[..., None]
    cloud = smooth_(grey((H, W * 1), 4, 5) * .8 + .25 * up, .45, .78); sky = sky * (1 - .62 * cloud[..., None]) + np.array([.22, .06, .035]) * (cloud * np.exp(-((up - .55) / .25) ** 2))[..., None]
    fog = 1 - np.exp(-np.maximum(0, z - 40) / 210); low = np.exp(-np.maximum(0, up - .34) / .16); haze = np.array([.5, .135, .035]) * (low * (.55 + .8 * n1))[..., None] + np.array([.06, .055, .085])
    out = np.where(far[..., None], sky, c * 1.15 * (1 - fog[..., None]) + (haze * .5 + sky * .5) * fog[..., None])
    r = np.random.default_rng(4)
    for i in range(7):      # smoke rising from the fires, lit from below, drifting to one side
        X, Y, s = r.uniform(.05, .95), r.uniform(.24, .42), r.uniform(.6, 1.25); h = np.maximum(0, up - Y); mid = X + h * .32 + np.sin(h * 9 + i) * .02; wide = .012 + h * .2 * s; d = (x - mid) / wide; w = grey((H, W), 7 + i, 20 + i, 6); body = np.exp(-d * d * 1.3) * (up > Y) * smooth_(h, 0, .02) * np.exp(-h * 1.3); a_ = np.clip(smooth_(w + .3 * body, .46, .7) * body * 2.2, 0, .96); depth_ok = np.where(z > [80, 120, 180, 260][i % 4], 1, 0); depth_ok = cv2.GaussianBlur(depth_ok.astype(np.float32), (0, 0), 1.2); a_ *= depth_ok
        lit = np.exp(-h / .07)[..., None] * np.array([1.9, .5, .08]) * (w[..., None] ** 2) * 2.2 + np.array([.05, .032, .034]) + np.array([.28, .08, .03]) * np.exp(-h / .3)[..., None] * smooth_(w, .4, .75)[..., None]; out = out * (1 - a_[..., None]) + lit * a_[..., None]
        out += np.array([1.5, .42, .07]) * (np.exp(-(((x - X) / .05) ** 2 + ((up - Y) / .035) ** 2)) * depth_ok * .8)[..., None]
    glow = cv2.GaussianBlur(np.minimum(out, 4).astype(np.float32), (0, 0), W / 60); out = out + glow * .35; e = r.random((H, W)); e = cv2.GaussianBlur((e > .99987).astype(np.float32), (0, 0), 1.1); out += np.array([6., 1.9, .3]) * (e / max(e.max(), 1e-6) * (up < .75))[..., None]
    out = out * (.55 + .45 * smooth_(up, .0, .3))[..., None]; out = 1 - np.exp(-out * 1.25); out = out * out * (3 - 2 * out) * .55 + out * .38; im = (np.clip(out, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8); Image.fromarray(im).save(OUT + '/city.png'); Image.fromarray(im).save(os.path.dirname(os.path.abspath(__file__)) + '/../art/city.webp', 'WEBP', quality=84, method=6); print('city.png', im.mean(), flush=True)
if __name__ == '__main__':
    if len(sys.argv) < 3: render()
    paint_over()

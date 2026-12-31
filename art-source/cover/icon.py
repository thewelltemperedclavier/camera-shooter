# The app icon: the soldier behind a jagged hole in the wall, fire behind him, goggles glowing. No gun, no letters.
import breachwall as B; from breachwall import *; from scipy.ndimage import gaussian_filter
import soldier as S
def build(size=1024, spp=48, half=.315, zc=1.640, out='/home/user/work/shots/icon_raw.exr', eyes=1.28):
    B.HOLE = (0., 1.655, .262, .262); B.X0, B.X1, B.Z0, B.Z1 = -.60, .60, 1.10, 2.20; B.TITLE = (-9, -8, -9, -8); reset(); black(); s = bpy.context.scene
    pm, bm_ = materials(); X, Z, H, keep, at = face(.0022, seed=5); o = grid(X, Z, H, keep, at, 'face'); o.data.materials.append(pm); loose(bm_, 9); core(bm_)
    old = set(bpy.data.objects); B.man(X=0., Y=WY + .60, yaw=-.30, look=.27); new = set(bpy.data.objects) - old
    # brighter, bigger goggles, so that they read when the icon is small
    for m in bpy.data.materials:
        if m.name.startswith('lens') and m.node_tree: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.
    # a wall of fire light far behind
    n = 512; Y, Xx = np.mgrid[0:n, 0:n] / (n - 1.); r = np.hypot(Xx - .5, (Y - .40) * 1.05); sm = noise((n, n), 90, 3, 5); g = np.clip(1.25 - r * 2.3 + sm * .16, 0, 1.6)[..., None]; c = np.array([1., .36, .06]) * g ** 1.6 * 2.6 + np.array([1., .74, .36]) * np.clip(g - .72, 0, 1) ** 1.5 * 6.; c = np.concatenate([c, np.ones((n, n, 1))], -1).astype(np.float32); im = bpy.data.images.new('fire', n, n, float_buffer=True); im.pixels.foreach_set(c.ravel())
    m = bpy.data.materials.new('fire'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); x = t.nodes.new('ShaderNodeTexImage'); x.image = im; ou = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(x.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs[0], ou.inputs[0]); y = WY + 2.6; w = 2.3; me = bpy.data.meshes.new('fire'); me.from_pydata([(-w / 2, y, zc - w / 2), (w / 2, y, zc - w / 2), (w / 2, y, zc + w / 2), (-w / 2, y, zc + w / 2)], [], [(0, 1, 2, 3)]); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); q = obj(me, 'fire'); q.data.materials.append(m); q.visible_diffuse = q.visible_glossy = False
    HOT = (1, .52, .2); COOL = (.45, .66, .85); by = WY + .60
    area('back', (0, WY + 2.4, 1.9), (0, WY, 1.65), (1.4, 1.2), 190, HOT); area('rL', (-.8, by + .75, 2.15), (0, by, 1.62), (.35, .5), 95, HOT); area('rR', (.85, by + .7, 2.0), (0, by, 1.6), (.35, .5), 95, HOT); area('fill', (-1.6, -2.2, 3.0), (0, WY, 1.7), (1.2, 1.2), 62, COOL); area('front', (.5, -1.5, 1.9), (0, by, 1.62), (.5, .5), 9, COOL)
    # where the four goggles are in the picture, for their glow
    pts = []
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        ids = {i for i, m in enumerate(o.material_slots) if m.material and m.material.name.startswith('lens')}
        if ids: vs = {v for p in o.data.polygons if p.material_index in ids for v in p.vertices}; pts += [o.matrix_world @ o.data.vertices[v].co for v in vs]
    P = np.array([p[:] for p in pts]); P = P[P[:, 2] > 1.6]; D = 5.4; k = D / (P[:, 1] - (WY - D)); px = np.stack([(P[:, 0] * k / (2 * half) + .5) * size, (.5 - (P[:, 2] - zc) * k / (2 * half)) * size], 1); order = np.argsort(px[:, 0]); q = px[order]; cut = np.sort(np.argsort(np.diff(q[:, 0]))[-3:]) + 1; E = [(g.min(0) + g.max(0)) / 2 for g in np.split(q, cut)]; R = [np.ptp(g[:, 1]) / 2 for g in np.split(q, cut)]; np.save('/home/user/work/shots/icon_eyes.npy', np.array([[*e, r] for e, r in zip(E, R)])); print('goggles', np.round(E, 1).tolist(), np.round(R, 1).tolist())
    c = bpy.data.cameras.new('c'); co = link(bpy.data.objects.new('c', c)); D = 5.4; co.location = (0, WY - D, zc); co.rotation_euler = (math.pi / 2, 0, 0); c.sensor_width = 36; c.lens = 36 * D / (2 * half); s.camera = co; s.render.resolution_x = s.render.resolution_y = size; s.render.resolution_percentage = 100; render(out, spp, exr=True, clear=False)
if __name__ == '__main__': build(int(sys.argv[1]), int(sys.argv[2]))

# Small pictures of "×2" and the red-hot round, for the badges beside the player's health.  python badges.py, then python -I packbadges.py
import sys; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/btn', '/home/user/camera-shooter/art-source/buttons']
from light import *
which = sys.argv[1]; SRC = '/home/user/work/art/out/'; bpy.ops.wm.open_mainfile(filepath=SRC + 'drops.blend')
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA') or o.type == 'MESH' and o.name not in (which, which + '_lit'): bpy.data.objects.remove(o)
m = bpy.data.materials.new('see'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; P = {}
for k in ('base', 'orm', 'normal'): P[k] = t.nodes.new('ShaderNodeTexImage'); P[k].image = bpy.data.images.load(f'{SRC}drops_{k}.png'); P[k].image.colorspace_settings.name = 'sRGB' if k == 'base' else 'Non-Color'
s = t.nodes.new('ShaderNodeSeparateColor'); n = t.nodes.new('ShaderNodeNormalMap'); L = t.links.new; L(P['orm'].outputs[0], s.inputs[0]); L(P['base'].outputs[0], b.inputs['Base Color']); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); L(P['normal'].outputs[0], n.inputs['Color']); L(n.outputs[0], b.inputs['Normal'])
g = bpy.data.materials.new('lit'); g.use_nodes = True; q = g.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (1, .1, .02, 1); q.inputs['Emission Color'].default_value = (1, .1, .01, 1); q.inputs['Emission Strength'].default_value = 1.1
objs = [o for o in bpy.data.objects if o.type == 'MESH']
for o in objs:
    o.hide_render = False; o.location = (0, 0, 0); o.data.materials.clear(); o.data.materials.append(g if o.name.endswith('_lit') else m)
    if which == 'hot': o.data.transform(Euler((math.radians(90), 0, 0)).to_matrix().to_4x4())
bpy.context.view_layer.update(); V = corners(objs); mid = (V.min(0) + V.max(0)) / 2; r = np.linalg.norm(V - mid, axis=1).max()
lights(tuple(mid), r, (1, .55, .2) if which == 'twice' else (1, .3, .1), key=1.15); picture(f'{SRC}gift_{which}.png', objs, *dict(twice=(-16, 10, 0), hot=(-24, 12, -24))[which], W=384, spp=48)

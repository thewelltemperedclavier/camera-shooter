# The painted splitter: closed, half open, open, from two sides.
import sys; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/split')
from splitter import *; import preview
bpy.ops.wm.open_mainfile(filepath=OUT + '/splitter.blend'); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
for o in O.values(): o.location = (0, 0, 0)
m = bpy.data.materials.new('baked'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; im = lambda k, d: bpy.data.images.load(f'{OUT}/splitter_{k}.png')
def tex(k): n = t.nodes.new('ShaderNodeTexImage'); n.image = im(k, 0); n.image.colorspace_settings.name = 'sRGB' if k == 'base' else 'Non-Color'; return n
t.links.new(tex('base').outputs[0], b.inputs['Base Color']); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex('orm').outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic']); n = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex('normal').outputs[0], n.inputs[1]); t.links.new(n.outputs[0], b.inputs['Normal'])
g = bpy.data.materials.new('hot'); g.use_nodes = True; q = g.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (0, 0, 0, 1); q.inputs['Emission Color'].default_value = (1, .2, .02, 1); q.inputs['Emission Strength'].default_value = 7
for k, mat in (('lobe', m), ('core', m), ('coreglow', g)): O[k].data.materials.clear(); O[k].data.materials.append(mat); O[k].data.polygons.foreach_set('material_index', [0] * len(O[k].data.polygons))
def ball(at, a, yaw, roll, lift=0):
    parts = [opened(O['lobe'], k, a) for k in range(3)] + [dup(O['core']), dup(O['coreglow'])]
    for o in parts: o.data.transform(Matrix.Translation(Vector(at) + Vector((0, 0, lift))) @ Matrix.Rotation(rad(yaw), 4, 'Z') @ Matrix.Rotation(rad(roll), 4, 'X'))
ball((-.74, 0, .29), 0, 38, 24); ball((0, 0, .29), 40, -6, 0, .11); ball((.76, 0, .29), 44, -40, 0, .12)
for o in O.values(): o.hide_render = True
bpy.ops.mesh.primitive_plane_add(size=20); p = bpy.context.object; f = bpy.data.materials.new('floor'); f.use_nodes = True; p.data.materials.append(f); f.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .11, .1, 1)
preview.world('lythwood_room', 1.0); preview.shoot('/home/user/work/shots/sp1.png', (0, -2.0, .62), (0, 0, .34), fov=52, res=(1500, 640), spp=16)

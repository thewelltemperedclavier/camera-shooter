import sys; from preview import *
bpy.ops.wm.open_mainfile(filepath=OUT + '/rifle.blend'); s = bpy.context.scene; s.render.engine = 'CYCLES'
for m in bpy.data.materials:
    if m.name in ('glass', 'screen'):
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); c = COL[m.name]; b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Roughness'].default_value = c[4]
        if m.name == 'glass': b.inputs['Alpha'].default_value = .1
world(strength=.8); S = '/home/user/work/shots/'
l = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'AREA'))); l.data.energy = 900; l.data.size = 4; l.location = (-5, -3, 8); l.rotation_euler = (Vector((0, 0, 0)) - l.location).to_track_quat('-Z', 'Y').to_euler()
shoot(S + 'r_hip.jpg', (-1.3, -4.6, 1.5), (-.6, 0, .35), 50, (402, 874), 16)
shoot(S + 'r_ads.jpg', (0, -2.9, .848), (0, 0, .848), 50, (402, 874), 16)
shoot(S + 'r_side.jpg', (-12.5, .6, 1.2), (0, .9, -.55), 28, (1300, 560), 16)
shoot(S + 'r_close.jpg', (-3.4, -1.4, 1.3), (0, .15, -.1), 36, (1000, 700), 16)

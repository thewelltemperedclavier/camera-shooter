from preview import *; import drone
bpy.ops.wm.open_mainfile(filepath=OUT + '/drone.blend'); s = bpy.context.scene; s.render.engine = 'CYCLES'; r = bpy.data.objects['rotor']; r.location = (0, 0, 0)
for sx, sy, z in drone.DUCT: dup(r, (sx, sy, z + .035), (0, 0, sx * 3 + sy))
r.hide_render = True
for n, st in (('eye', 14), ('glow', 6)): m = bpy.data.materials[n]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .07, .015, 1) if n == 'eye' else (1, .2, .03, 1); b.inputs['Emission Strength'].default_value = st
world(strength=1.); S = '/home/user/work/shots/'; shoot(S + 'd1.jpg', (.5, -2.4, .35), (0, 0, .0), 32, (900, 620), 10); shoot(S + 'd2.jpg', (-1.2, -1.5, 1.1), (0, 0, .0), 38, (800, 620), 10)

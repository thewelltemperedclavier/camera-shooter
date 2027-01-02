# The two machines with their painted sheets, as they will be in the game. python see_mach.py <turn> <views: f s u b>
import sys; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/mach')
from kit import *; from machines import *; from preview import *
bpy.ops.wm.open_mainfile(filepath=OUT + '/mach.blend'); Q = {n: bpy.data.objects[n] for n in ('hull', 'hullteal', 'hulleye', 'arm', 'armteal', 'fan', 'wing', 'wingglow', 'wingeye', 'claw', 'bomb', 'bombglow')}
m = bpy.data.materials.new('sheet'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; P = {}
for k in ('base', 'orm', 'normal'): n = P[k] = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'{OUT}/mach_{k}.png'); n.image.colorspace_settings.name = 'sRGB' if k == 'base' else 'Non-Color'
s = t.nodes.new('ShaderNodeSeparateColor'); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(P['orm'].outputs[0], s.inputs[0]); t.links.new(P['base'].outputs[0], b.inputs['Base Color']); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic']); t.links.new(P['normal'].outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], b.inputs['Normal'])
for n in ('hull', 'arm', 'fan', 'wing', 'claw', 'bomb'): Q[n].data.materials.clear(); Q[n].data.materials.append(m)
for n, c, st in (('hullteal', (.12, .85, 1, 1), 7), ('armteal', (.12, .85, 1, 1), 7), ('hulleye', (1, .07, .015, 1), 14), ('wingglow', (1, .2, .03, 1), 6), ('wingeye', (1, .07, .015, 1), 14), ('bombglow', (1, .35, .04, 1), 12)):
    e = bpy.data.materials.new(n); e.use_nodes = True; q = e.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (0, 0, 0, 1); q.inputs['Emission Color'].default_value = c; q.inputs['Emission Strength'].default_value = st; Q[n].data.materials.clear(); Q[n].data.materials.append(e)
A, B, C = placed(Q); turn = float(sys.argv[1]) if len(sys.argv) > 1 else 0
for o, *_ in A: o.location = (-.62, 0, 0); o.rotation_euler = (0, 0, turn)
for o, *_ in B: o.location = (.70, 0, .12); o.rotation_euler = (0, 0, turn)
r = Matrix.Rotation(turn, 4, 'Z')
for o, *_ in C: o.location = r @ Vector(BOMB) + Vector((.70, 0, .12)); o.rotation_euler = (0, 0, turn)
world(strength=1.1); S = '/home/user/work/shots/'; k = sys.argv[2] if len(sys.argv) > 2 else 'f'
for c, eye in (('f', (0, -3.4, -.1)), ('s', (-.4, -3.1, 1.0)), ('u', (.1, -2.9, -1.3)), ('b', (.2, 3.1, .8))):
    if c in k: shoot(S + f'mp_{c}.jpg', eye, (0, 0, .02), 24, (1800, 840), 16)

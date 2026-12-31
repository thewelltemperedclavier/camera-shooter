import sys; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/split')
from splitter import *; import preview
reset(); l = lobe(); c, g = core(); MATS['glow'].use_nodes = True
def flat(m, col, metal, rough, em=None):
    m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if em: b.inputs['Emission Color'].default_value = (*em, 1); b.inputs['Emission Strength'].default_value = 9
for n, v in dict(plate=((.15, .132, .098), .0, .5), shell=((.185, .195, .205), 0, .46), hull=((.02, .021, .023), 0, .5), gunmetal=((.075, .078, .085), .9, .34), steel=((.33, .33, .34), 1, .3), black=((.012, .012, .013), 0, .6), glow=((0, 0, 0), 0, .5, (1, .22, .02)), eye=((0, 0, 0), 0, .5, (1, .35, .06))).items():
    if n in MATS: flat(MATS[n], *v)
def ball(at, a, yaw, roll, lift=0):
    parts = [opened(l, k, a) for k in range(3)] + [dup(c), dup(g)]
    for o in parts: o.data.transform(Matrix.Translation(Vector(at) + Vector((0, 0, lift))) @ Matrix.Rotation(rad(yaw), 4, 'Z') @ Matrix.Rotation(rad(roll), 4, 'X'))
ball((-.62, 0, .29), 22, 24, 0, .05); ball((0, 0, .29), 40, -6, 0, .11); ball((.68, 0, .29), 40, -38, 0, .11)
for o in (l, c, g): o.hide_render = True
bpy.ops.mesh.primitive_plane_add(size=20); p = bpy.context.object; m = bpy.data.materials.new('floor'); p.data.materials.append(m); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .11, .1, 1)
preview.world('lythwood_room', 1.0); preview.shoot('/home/user/work/shots/sp0.png', (0, -2.2, .75), (0, 0, .33), fov=46, res=(1500, 640), spp=20)

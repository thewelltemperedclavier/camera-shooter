# Pictures of the nine guns for the buttons.  python guns.py <gun> <out.png> [width] [samples]
import sys; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/btn'); from preview import *; from light import *
INKS = dict(rifle=(1, .56, .2), shotgun=(1, .3, .12), railgun=(.2, .95, .82), launcher=(1, .62, .12), arcgun=(.42, .34, 1), freezer=(.3, .78, 1), minigun=(1, .34, .2), gravgun=(1, .3, .78), bladegun=(.62, .95, .22))
EXP = dict(railgun=-.95, arcgun=-.7, freezer=-.8, gravgun=-.7)
GLOW = dict(railgun=((.06, .9, .75), 3), arcgun=((.42, .32, 1.), 7), freezer=((.15, .68, 1.), 3), gravgun=((1., .16, .62), 3.4))
def openup(gun):
    bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{gun}.blend'); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    for m in bpy.data.materials:
        if m.name in ('glass', 'screen', 'glow', 'ice'):
            m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF') or t.nodes.new('ShaderNodeBsdfPrincipled'); out = t.nodes.get('Material Output') or t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(b.outputs[0], out.inputs[0])
            if m.name == 'glass': b.inputs['Base Color'].default_value = (.5, .7, .8, 1); b.inputs['Roughness'].default_value = .05; b.inputs['Alpha'].default_value = .22
            if m.name == 'screen': b.inputs['Base Color'].default_value = (.01, .008, .005, 1); b.inputs['Roughness'].default_value = .2
            if m.name == 'glow': c, k = GLOW.get(gun, ((1, .6, .2), 3)); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = k
            if m.name == 'ice': b.inputs['Base Color'].default_value = (.75, .92, 1, 1); b.inputs['Roughness'].default_value = .12; b.inputs['Transmission Weight'].default_value = .55; b.inputs['IOR'].default_value = 1.31
    O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    if gun == 'launcher' and abs(O['drum'].location.z) < .01 and abs(np.mean([v.co.z for v in O['drum'].data.vertices])) < .05: O['drum'].location.z = -.25; bpy.context.view_layer.update()
    if gun in ('minigun', 'bladegun') and abs(np.mean([v.co.z for v in O['drum'].data.vertices])) < .05 and O['drum'].location.length < .01: O['drum'].location = (0, 4.72, .235) if gun == 'bladegun' else (0, 0, .08); bpy.context.view_layer.update()
    if 'screen' in O: O['screen'].hide_render = True
    return O
if __name__ == '__main__':
    gun, path = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 768; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 32
    O = openup(gun); use = [o for o in O.values() if not o.hide_render]; lights((0, 1.1, -.2), 5.2, INKS[gun]); picture(path, use, yaw=-16, rise=9, W=W, spp=spp, exposure=EXP.get(gun, -.55), look='AgX - High Contrast')

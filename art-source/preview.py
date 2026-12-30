import sys
from kit import *
COL = dict(receiver=(.05, .052, .058, .85, .42), black=(.018, .018, .02, .5, .5), steel=(.45, .46, .48, 1, .3), grip=(.02, .02, .021, 0, .7), tan=(.24, .165, .095, .1, .55), rubber=(.012, .012, .012, 0, .8), gunmetal=(.11, .115, .125, 1, .34), optic=(.02, .021, .023, .6, .45), dark=(.004, .004, .004, 0, .9), lens=(.5, .6, .8, 0, .05), accent=(.75, .16, .02, 0, .6), brass=(.62, .4, .14, 1, .28), copper=(.6, .27, .14, 1, .3), mag=(.02, .02, .021, 0, .55), window=(.03, .025, .02, 0, .15), glass=(.3, .5, .6, 0, .02), screen=(.0, .3, .25, 0, .4),
           shell=(.09, .095, .1, .7, .42), armor=(.16, .165, .17, .5, .45), glove=(.05, .05, .048, 0, .85), pad=(.02, .02, .02, 0, .5), sleeve=(.16, .15, .1, 0, .9), leather=(.16, .11, .065, 0, .6))
def simple():
    for m in bpy.data.materials:
        c = COL.get(m.name.split('.')[0]);
        if not c: continue
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Metallic'].default_value = c[3]; b.inputs['Roughness'].default_value = c[4]
        if m.name.startswith('glass'): b.inputs['Alpha'].default_value = .12
def world(hdr='lythwood_room', strength=1.0, rot=0, bg=None):
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n = w.node_tree; e = n.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(f'/home/user/work/art/hdr/{hdr}.hdr')
    mp = n.nodes.new('ShaderNodeMapping'); tc = n.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2] = rot; n.links.new(tc.outputs['Generated'], mp.inputs['Vector']); n.links.new(mp.outputs['Vector'], e.inputs['Vector'])
    b = n.nodes['Background']; b.inputs['Strength'].default_value = strength; n.links.new(e.outputs['Color'], b.inputs['Color'])
    s.render.film_transparent = bg is not None
def shoot(path, eye, at, fov=50, res=(600, 900), spp=24, up='Z', roll=0):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c)); o.location = eye; o.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); c.clip_start = .02
    s.camera = o; s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100; s.cycles.samples = spp; s.view_settings.view_transform = 'AgX' ; s.view_settings.look = 'AgX - Medium High Contrast'
    try: s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: s.cycles.use_denoising = False
    s.render.filepath = path; s.render.image_settings.file_format = 'JPEG'; t = time.time(); bpy.ops.render.render(write_still=True); print('shot', path, round(time.time() - t, 1), 's')
if __name__ == '__main__':
    bpy.ops.wm.open_mainfile(filepath=OUT + '/rifle_geo.blend'); s = bpy.context.scene; s.render.engine = 'CYCLES'; simple(); world(strength=.8)
    l = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'AREA'))); l.data.energy = 900; l.data.size = 4; l.location = (-5, -3, 8); l.rotation_euler = (Vector((0, 0, 0)) - l.location).to_track_quat('-Z', 'Y').to_euler()
    S = '/home/user/work/shots/'
    shoot(S + 'r_hip.jpg', (-1.05, -5.2, 1.45), (-1.05 + .55, 0, .55), 50, (402, 874))
    shoot(S + 'r_ads.jpg', (0, -2.9, .848), (0, 0, .848), 50, (402, 874))
    shoot(S + 'r_side.jpg', (-12.5, .6, 1.2), (0, .9, -.55), 28, (1300, 560))
    shoot(S + 'r_34.jpg', (-4.2, -4.6, 2.6), (0, .8, -.2), 40, (1000, 700))

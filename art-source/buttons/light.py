# The light all pictures on the buttons share, and a camera that fits the thing tightly into a see-through picture.
from kit import *
from mathutils import Quaternion
def area(name, at, to, size, watts, color=(1, 1, 1)):
    l = link(bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA'))); l.data.energy = watts; l.data.size = size; l.data.color = color; l.location = at; l.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return l
# at: middle of the thing; r: about its half length. The camera looks along -x, with y to the right and z up.
def lights(at, r, ink, key=1., rim=1., fill=1., flip=False):      # flip: for a picture that is turned round left to right afterwards
    a = Vector(at); k = r * r; f = lambda x, y, z: a + Vector((x, -y if flip else y, z)) * r
    area('key', f(1.5, -.55, 1.7), a, r * .9, 150 * k * key, (1, .95, .88)); area('top', f(-.5, .1, 2.0), a, r * 1.6, 160 * k * rim, (.92, .97, 1)); area('fill', f(2.2, .9, .1), a, r * 2.2, 62 * k * fill, (.86, .93, 1))
    area('under', f(-.9, .2, -1.5), a, r * 1.4, 95 * k * rim, ink); area('back', f(-1.3, -1.5, .7), a, r * .9, 120 * k * rim, (1, .96, .9))
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n = w.node_tree; e = n.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load('/home/user/work/art/hdr/lythwood_room.hdr'); n.links.new(e.outputs[0], n.nodes['Background'].inputs[0]); n.nodes['Background'].inputs[1].default_value = .55
def corners(objs):
    V = []
    for o in objs:
        me = o.data; n = len(me.vertices); a = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', a); M = np.array(o.matrix_world); V.append(a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
    return np.concatenate(V)
# yaw: turned so that the front (y) comes towards the camera when below 0; rise: seen from above; roll: turned in the picture, against the clock
def picture(path, objs, yaw=0, rise=0, roll=0, W=512, H=None, spp=48, pad=.02, flip=False, fov=14, exposure=0., look='AgX - Medium High Contrast'):
    s = bpy.context.scene; V = corners(objs); mid = (V.min(0) + V.max(0)) / 2
    d = Quaternion((0, 0, 1), math.radians(-yaw)) @ Vector((1, 0, 0)); ax = Vector((0, 0, 1)).cross(d); d = Quaternion(ax, math.radians(-rise)) @ d      # from the thing to the camera
    q = (-d).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), math.radians(-roll)); R = np.array(q.to_matrix()); P = (V - mid) @ R; far = np.ptp(V, 0).max() / 2 / math.tan(math.radians(fov / 2)) * 1.25
    px, py = P[:, 0] / (far - P[:, 2]), P[:, 1] / (far - P[:, 2]); x0, x1, y0, y1 = px.min(), px.max(), py.min(), py.max(); w, h = (x1 - x0) * (1 + pad * 2), (y1 - y0) * (1 + pad * 2)
    if H is None: H = max(8, round(W * h / w))
    if W / H > w / h: w = h * W / H
    else: h = w * H / W
    c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c)); o.location = Vector(mid) + d * far; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 / w; big = max(W, H)
    c.shift_x = (x0 + x1) / 2 / w; c.shift_y = (y0 + y1) / 2 / w; c.clip_start = .01; c.clip_end = 1000
    s.camera = o; r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.film_transparent = True; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 6; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '8'; r.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True)
    if flip: from PIL import Image, ImageOps; ImageOps.mirror(Image.open(path)).save(path)
    print('shot', path, W, H, round(time.time() - t, 1), 's')

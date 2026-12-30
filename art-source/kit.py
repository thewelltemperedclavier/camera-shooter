# Small modelling kit on top of Blender: bevelled hard-surface parts, painted materials, baking, export.
import bpy, bmesh, math, os, time
import numpy as np
from mathutils import Vector, Matrix, Euler
OUT = '/home/user/work/art/out'; os.makedirs(OUT, exist_ok=True)
MATS = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'AUTO'
    return s

def link(o):
    bpy.context.scene.collection.objects.link(o); return o
def obj(me, name='part'):
    return link(bpy.data.objects.new(name, me))
def select(*os_):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]
def apply_mods(o):
    select(o)
    for m in list(o.modifiers):
        try: bpy.ops.object.modifier_apply(modifier=m.name)
        except Exception as e: print('mod failed', o.name, m.name, e); o.modifiers.remove(m)
    return o
def setmat(o, mat):
    o.data.materials.clear(); o.data.materials.append(mat_slot(mat)); return o
def mat_slot(name):
    if name not in MATS: MATS[name] = bpy.data.materials.new(name)
    return MATS[name]

# polygon given as 2D points, pushed out along an axis from lo to hi.  axis 'x': points are (y,z); 'y': (x,z); 'z': (x,y)
def prism(pts, axis, lo, hi, mat='metal', bevel=.02, seg=2, holes=(), name='prism', angle=30):
    bm = bmesh.new()
    def P(a, b, c): return {'x': (c, a, b), 'y': (a, c, b), 'z': (a, b, c)}[axis]
    bot = [bm.verts.new(P(a, b, lo)) for a, b in pts]; top = [bm.verts.new(P(a, b, hi)) for a, b in pts]
    bm.faces.new(bot); bm.faces.new(top[::-1]); n = len(pts)
    for i in range(n): bm.faces.new((bot[i], top[i], top[(i + 1) % n], bot[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = setmat(obj(me, name), mat)
    for h in holes: cut(o, prism(h, axis, lo - 1, hi + 1, mat, 0))
    if bevel: round_(o, bevel, seg, angle)
    return o
def box(cx, cy, cz, sx, sy, sz, mat='metal', bevel=.02, seg=2, rot=None, name='box'):
    x, y, z = sx / 2, sy / 2, sz / 2
    o = prism([(-x, -y), (x, -y), (x, y), (-x, y)], 'z', -z, z, mat, bevel, seg, name=name)
    return place(o, (cx, cy, cz), rot)
def cyl(cx, cy, cz, r, length, axis='y', mat='metal', seg=32, r2=None, bevel=.0, rot=None, name='cyl', caps=True, bseg=2):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=length)
    m = {'y': Matrix.Rotation(-math.pi / 2, 4, 'X'), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'z': Matrix.Identity(4)}[axis]
    bm.transform(m); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = setmat(obj(me, name), mat)
    if bevel: round_(o, bevel, bseg, 40)
    return place(o, (cx, cy, cz), rot)
def lathe(profile, axis_pt, axis='y', mat='metal', seg=36, name='lathe', angle=35):
    # profile: (along, radius) pairs, open or closed on the axis
    bm = bmesh.new(); rings = []
    for a, r in profile:
        ring = []
        for i in range(seg):
            t = i / seg * 2 * math.pi; c, s = math.cos(t) * r, math.sin(t) * r
            ring.append(bm.verts.new({'y': (c, a, s), 'x': (a, c, s), 'z': (c, s, a)}[axis]) if r > 1e-6 or i == 0 else ring[0])
        rings.append(ring)
    for A, B in zip(rings, rings[1:]):
        for i in range(seg):
            f = []; [f.append(v) for v in (A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]) if v not in f]
            if len(f) > 2:
                try: bm.faces.new(f)
                except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = setmat(obj(me, name), mat); smooth(o, angle); return place(o, axis_pt)
def place(o, loc=(0, 0, 0), rot=None):
    m = Matrix.Translation(loc)
    if rot: m = m @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    o.data.transform(m); o.data.update(); return o
def rounded(w, h, r, n=5, cx=0, cy=0):
    pts = []
    for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append((cx + sx * (w / 2 - r) + math.cos(a) * r, cy + sy * (h / 2 - r) + math.sin(a) * r))
    return pts
def chamfer_rect(w, h, c, cx=0, cy=0):
    x, y = w / 2, h / 2
    return [(cx - x + c, cy - y), (cx + x - c, cy - y), (cx + x, cy - y + c), (cx + x, cy + y - c), (cx + x - c, cy + y), (cx - x + c, cy + y), (cx - x, cy + y - c), (cx - x, cy - y + c)]

def smooth(o, angle=30):
    select(o); bpy.ops.object.shade_auto_smooth(angle=math.radians(angle)) if False else None
    me = o.data; bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(angle)
    bm.to_mesh(me); bm.free(); return o
def weighted(o):
    m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.mode = 'FACE_AREA'; m.weight = 80; m.keep_sharp = True; return apply_mods(o)
def round_(o, width=.02, seg=2, angle=30):
    m = o.modifiers.new('b', 'BEVEL'); m.width = width; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle); m.use_clamp_overlap = True; m.harden_normals = False; m.miter_outer = 'MITER_ARC'
    apply_mods(o)
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5); bm.to_mesh(me); bm.free()
    smooth(o, 50); return weighted(o)
def cut(o, cutter, op='DIFFERENCE', keep=False):
    m = o.modifiers.new('c', 'BOOLEAN'); m.object = cutter; m.operation = op; m.solver = 'EXACT'
    try: m.material_mode = 'TRANSFER'
    except Exception: pass
    apply_mods(o)
    if not keep: bpy.data.objects.remove(cutter, do_unlink=True)
    return o
def dup(o, loc=(0, 0, 0), rot=None, scale=None, mirror=None):
    n = o.copy(); n.data = o.data.copy(); link(n)
    if mirror: n.data.transform(Matrix.Scale(-1, 4, {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[mirror])); n.data.flip_normals()
    if scale: n.data.transform(Matrix.Scale(scale, 4))
    return place(n, loc, rot)
def join(parts, name):
    parts = [p for p in parts if p]; select(*parts); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o
def tube(points, r, mat='rubber', seg=10, name='tube', res=6):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = seg // 4 + 1; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS'); sp.points.add(len(points) - 1); sp.use_endpoint_u = True; sp.order_u = min(4, len(points))
    for p, q in zip(sp.points, points): p.co = (*q, 1)
    o = link(bpy.data.objects.new(name, cu)); select(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.view_layer.objects.active; setmat(o, mat); return smooth(o, 60)
def screw(x, y, z, r=.03, depth=.02, axis='x', side=1, mat='steel', hexr=.5):
    p = [(0, 0), (0, r * hexr), (depth * .5, r * hexr), (depth * .5, 0)]
    prof = [(-depth, 0), (-depth, r), (depth * .6, r), (depth, r * .82), (depth, r * hexr), (depth * .1, r * hexr * .92), (depth * .1, 0)]
    o = lathe([(a * side, b) for a, b in prof], (x, y, z), axis, mat, seg=18, angle=40); return o
def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)

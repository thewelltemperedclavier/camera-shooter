# Pieces every gun shares with the rifle, in the same places, so the same two hands fit: grip, trigger, fore-end, ammo screen, rail, light.
from kit import *
OCT = [(-.14, -.37), (.14, -.37), (.31, -.2), (.31, .09), (.2, .245), (-.2, .245), (-.31, .09), (-.31, -.2)]       # the fore-end the left hand is fitted to
def flip(o): o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); o.data.flip_normals(); return o                     # to the other side
def both(fn): return [fn(), flip(fn())]
def scaled(pts, k, kz=None, dz=0): return [(a * k, b * (kz or k) + dz) for a, b in pts]
def drop(o): bpy.data.objects.remove(o, do_unlink=True)

def grip(A, mat='grip', cap='black', guard='black'):
    A.append(prism([(-.54, -.66), (.16, -.66), (.2, -1.02), (.06, -1.12), (-.36, -1.15), (-.52, -1.02)], 'x', -.07, .07, guard, .02, holes=[[(-.44, -.7), (.08, -.7), (.11, -.98), (.03, -1.05), (-.33, -1.075), (-.43, -.98)]]))
    A.append(prism([(-1.02, -.58), (-.5, -.6), (-.56, -.82), (-.585, -.98), (-.66, -1.12), (-.7, -1.3), (-.8, -1.72), (-1.36, -1.6), (-1.27, -1.25), (-1.16, -.92)], 'x', -.195, .195, mat, .085, 4, angle=20))
    A.append(prism([(-.79, -1.7), (-1.37, -1.575), (-1.385, -1.65), (-.8, -1.79)], 'x', -.21, .21, cap, .025))
def trigger(mat='steel'):
    return prism([(-.17, -.66), (-.05, -.66), (.01, -.8), (-.01, -.95), (-.055, -.97), (-.075, -.84), (-.14, -.76)], 'x', -.036, .036, mat, .014, name='trigger')

def ammo_screen(A, frame='optic', mount='black', z=0):
    # the little screen on the left at the back, facing the player. z: how much higher it sits than on the rifle
    A.append(box(-.24, -.86, .27 + z, .34, .12, .07, mount, .014)); A.append(cyl(-.2, -.86, .315 + z, .03, .04, 'z', 'steel', 14, bevel=.006))
    T = Matrix.Translation((-.44, -.98, .33 + z)) @ Matrix.Rotation(-.3, 4, 'X') @ Matrix.Scale(.74, 4)
    sc = prism(chamfer_rect(.6, .4, .05), 'y', -.05, .075, frame, 0); cut(sc, prism(rounded(.5, .3, .025, 3), 'y', -.2, -.03, 'dark', 0)); round_(sc, .014, 2); sc.data.transform(T); A.append(sc)
    for sx in (-1, 1):
        for sz in (-1, 1): q = screw(0, 0, 0, .016, .008, 'y', -1); q.data.transform(T @ Matrix.Translation((.275 * sx, -.05, .16 * sz))); A.append(q)
    for i in range(3): q = box(-.13 + i * .13, .08, 0, .05, .04, .3, frame, .008); q.data.transform(T); A.append(q)
    scr = prism([(-.25, -.15), (.25, -.15), (.25, .15), (-.25, .15)], 'y', -.031, -.0305, 'screen', 0, name='screen'); scr.data.transform(T); return scr

def rail(A, y0, y1, top, mat='black'):
    # a toothed rail whose teeth end at height `top`
    A.append(prism([(-.1, top - .188), (.1, top - .188), (.1, top - .088), (-.1, top - .088)], 'y', y0, y1, mat, .006))
    tooth = prism([(-.11, top - .101), (.11, top - .101), (.168, top - .045), (.132, top), (-.132, top), (-.168, top - .045)][::-1], 'y', -.052, .052, mat, .012, 1); n = int((y1 - y0 - .1) / .188) + 1
    for i in range(n): A.append(dup(tooth, (0, y0 + .07 + i * .188, 0)))
    drop(tooth)

def torch(A, x, y, z, k=.86, mat='black'):
    # the light that comes on in the dark: y is its back end
    p = lambda q: [(y + (a - 3.42) * k, b * k) for a, b in q]
    A.append(lathe(p([(3.42, 0), (3.42, .085), (3.45, .1), (3.62, .1), (3.64, .088), (3.7, .088), (3.72, .1), (4.02, .1), (4.1, .135), (4.13, .142), (4.32, .142), (4.35, .13), (4.35, .108), (4.3, .1)]), (x, 0, z), 'y', mat, 32, angle=24))
    for i in range(12): t = i / 12 * 2 * math.pi; A.append(box(x + math.cos(t) * .1 * k, y + .46 * k, z + math.sin(t) * .1 * k, .02, .2 * k, .02, mat, .004, 1, (0, -t, 0)))
    A.append(lathe(p([(4.29, 0), (4.29, .1), (4.31, .1)]), (x, 0, z), 'y', 'lens', 24))

def pane(w, h, r, y, z, name='glass', tilt=.12):
    me = bpy.data.meshes.new(name); pts = rounded(w, h, r, 6, 0, 0); me.from_pydata([(a, y - b * tilt, z + b) for a, b in pts], [], [tuple(range(len(pts)))]); uv = me.uv_layers.new(name='UVMap')
    for li, lp in enumerate(me.loops): a, b = pts[lp.vertex_index]; uv.data[li].uv = (a / w + .5, b / h + .5)
    return setmat(obj(me, name), 'glass')

# the box the left hand pulls out when reloading: half as wide, as deep and at the same slant as the rifle's magazine
MAG_PATH = [(.61, -.7, 0), (.635, -1.0, .05), (.69, -1.35, .12), (.775, -1.7, .19), (.89, -2.05, .27)]
def mag_sides(half=.32, path=MAG_PATH):
    return [(y - half * math.cos(a), z - half * math.sin(a)) for y, z, a in path], [(y + half * math.cos(a), z + half * math.sin(a)) for y, z, a in path]
def between(P, Q, k): return [(a + (c - a) * k, b + (d - b) * k) for (a, b), (c, d) in zip(P, Q)]

# hip and sight pictures as the phone shows them, held sideways
def shots(name, objs, sight, shoot, spp=10, only=''):
    from gun_pose import HIP, eye_shot
    S = '/home/user/work/shots/'; land = dict(HIP, at=(1.45, 4.0, -1.51))
    if not only or 'h' in only: eye_shot(f'{S}{name}_hip.jpg', objs, shoot, p=land, res=(1311, 603), spp=spp)
    if not only or 'a' in only: shoot(f'{S}{name}_ads.jpg', (0, -2.5, sight), (0, 0, sight), 41, (1311, 603), spp)
    if not only or 's' in only: shoot(f'{S}{name}_side.jpg', (12.5, .9, 1.2), (0, .9, -.45), 26, (1400, 560), spp)
    if not only or 'l' in only: shoot(f'{S}{name}_left.jpg', (-5.2, -2.6, 2.4), (0, .9, -.35), 40, (1200, 700), spp)
    if 'c' in only: shoot(f'{S}{name}_close.jpg', (-3.2, -2.9, 1.9), (0, .1, .0), 34, (1200, 700), spp)
def studio():
    from preview import world
    world(strength=.8); l = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'AREA'))); l.data.energy = 900; l.data.size = 4; l.location = (-5, -3, 8); l.rotation_euler = (Vector((0, 0, 0)) - l.location).to_track_quat('-Z', 'Y').to_euler()

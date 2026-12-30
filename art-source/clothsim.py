# Squash a cloth tube along an arm to get real folds; saved as a height map around the arm.
from preview import *
def run(seed, squash, frames=46, nu=130, nv=96, L=5.2, r=.58, bend=.35, mass=.12):
    reset(); s = bpy.context.scene; s.gravity = (0, 0, -1.2); s.frame_start = 1; s.frame_end = frames; rng = np.random.default_rng(seed)
    V = []; F = []
    for i in range(nu + 1):
        for j in range(nv):
            a = j / nv * 2 * math.pi; rr = r * (1.06 + .012 * math.sin(3 * a + i * .13 + seed) + .008 * rng.normal()); V.append((rr * math.cos(a), i / nu * L, rr * math.sin(a)))
    F = [(i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j) for i in range(nu) for j in range(nv)]
    me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); o = obj(me, 't'); vg = o.vertex_groups.new(name='pin'); vg.add([j for j in range(nv)] + [nu * nv + j for j in range(nv)], 1., 'REPLACE')
    o.shape_key_add(name='Basis'); k = o.shape_key_add(name='sq'); co = np.array(V); L1 = L * (1 - squash); tw = .5 * (1 if seed % 2 else -1)
    c, s_ = math.cos(tw), math.sin(tw); mv = co.copy()
    for j in range(nv): q = nu * nv + j; x, y, z = co[q]; mv[q] = (x * c - z * s_, L1, x * s_ + z * c)
    k.data.foreach_set('co', mv.ravel()); k.value = 0; k.keyframe_insert('value', frame=1); k.value = 1; k.keyframe_insert('value', frame=int(frames * .8))
    arm = lathe([(-.5, .36), (.2, .38), (L * .4, .42), (L * .7, .45), (L + .5, .45)], (0, 0, 0), 'y', 'x', 48); arm.modifiers.new('c', 'COLLISION'); arm.collision.thickness_outer = .012; arm.collision.cloth_friction = 1.5
    m = o.modifiers.new('cl', 'CLOTH'); cs = m.settings; cs.quality = 6; cs.mass = mass; cs.tension_stiffness = 12; cs.compression_stiffness = 12; cs.shear_stiffness = 4; cs.bending_stiffness = bend; cs.air_damping = 2; cs.vertex_group_mass = 'pin'; m.collision_settings.use_collision = True; m.collision_settings.distance_min = .012; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = False
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; t = time.time()
    for f in range(1, frames + 1): s.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); P = np.array([v.co for v in e.data.vertices]).reshape(nu + 1, nv, 3); print('sim', seed, round(time.time() - t, 1), 's', P[..., 1].min().round(2), P[..., 1].max().round(2), np.hypot(P[..., 0], P[..., 2]).min().round(3), np.hypot(P[..., 0], P[..., 2]).max().round(3), flush=True)
    return P, L1, o, e
if __name__ == '__main__':
    P, L1, o, e = run(int(sys.argv[1]), float(sys.argv[2]), bend=float(sys.argv[3])); np.save(OUT + f'/cloth{sys.argv[1]}.npy', P)
    for k in list(bpy.data.objects): bpy.data.objects.remove(k, do_unlink=True)
    nu, nv = P.shape[0] - 1, P.shape[1]; F = [(i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j) for i in range(nu) for j in range(nv)]; me = bpy.data.meshes.new('t'); me.from_pydata(P.reshape(-1, 3).tolist(), [], F); [setattr(p, 'use_smooth', True) for p in me.polygons]; o = setmat(obj(me, 't'), 'sleeve'); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1; simple(); world(strength=1.); bpy.context.scene.render.engine = 'CYCLES'
    shoot(f'/home/user/work/shots/cl{sys.argv[1]}.jpg', (-5, L1 / 2, 2.5), (0, L1 / 2, 0), 40, (700, 420), 6)

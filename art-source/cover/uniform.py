# The soldier's shirt and trousers: a plain fitted shape, made a little too big, then simulated as cloth while the body moves into its pose, so the folds are real.
from operator_ import *
def quat(R): return Matrix(R.tolist()).to_quaternion()
def mix(R, k): q = Matrix.Identity(3).to_quaternion().slerp(quat(R), k); return np.array(q.to_matrix())
def pieces(F, n):      # which connected piece each corner belongs to
    p = np.arange(n)
    def find(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for f in F:
        for a in f[1:]: p[find(a)] = find(f[0])
    return np.array([find(i) for i in range(n)])
def subdivide(V, W, F, times=1):      # simple halves, with the weights carried along
    for _ in range(times):
        mid = {}; V = list(V); W = list(W); G = []
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in mid: mid[k] = len(V); V.append((V[a] + V[b]) / 2); W.append((W[a] + W[b]) / 2)
            return mid[k]
        for f in F:
            n = len(f); c = len(V); V.append(np.mean([V[i] for i in f], 0)); W.append(np.mean([W[i] for i in f], 0)); e = [m(f[i], f[(i + 1) % n]) for i in range(n)]
            G += [(f[i], e[i], c, e[i - 1]) for i in range(n)]
        F = G; V = np.array(V); W = np.array(W)
    return V, W, F
def keyed(o, base, shots, every):      # the way through the pose, as a chain of shapes
    o.shape_key_add(name='Basis'); ks = []
    for i, X in enumerate(shots):
        k = o.shape_key_add(name=f's{i}'); k.data.foreach_set('co', X.ravel()); at = 1 + (i + 1) * every
        for f, v in ((at - every, 0), (at, 1), (at + every, 0)):
            if i == len(shots) - 1 and f > at: continue
            k.value = v; k.keyframe_insert('value', frame=f)
        ks.append(k)
    act = o.data.shape_keys.animation_data.action
    for fc in (act.fcurves if hasattr(act, 'fcurves') else [f for l in act.layers for s in l.strips for b in s.channelbags for f in b.fcurves]):
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
def pushed(V, W, P, k):
    X = h.skin(V, W, P)
    for s_ in 'LR':
        a, b = h.head[f'lowerarm01.{s_}'], h.head[f'wrist.{s_}']; ax = b - a; L = np.linalg.norm(ax); ax /= L; t = np.clip((V - a) @ ax / L, 0, 1.15); near = np.linalg.norm(V - a - ((V - a) @ ax)[:, None] * ax, axis=1) < .11; near &= np.sign(V[:, 0]) == np.sign(a[0]); near &= np.abs(V[:, 0]) > .22; A, B = P[f'lowerarm01.{s_}'][1], P[f'wrist.{s_}'][1]; X[near] += ((A - B) / np.linalg.norm(A - B))[None] * (.055 * k * t[near] ** 1.5)[:, None]
        a2, b2 = h.head[f'upperarm01.{s_}'], a
    return X
def simulate(name, V, W, F, pin, P_of, steps=14, every=3, settle=26, grow=.07, bend=.6, mass=.25, gravity=-9.8):
    reset(); s = bpy.context.scene; s.gravity = (0, 0, gravity); shots = [pushed(V, W, P_of((i + 1) / steps), (i + 1) / steps) if name == 'shirt' else h.skin(V, W, P_of((i + 1) / steps)) for i in range(steps)]
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F); o = obj(me, name); g = o.vertex_groups.new(name='pin')
    for i in np.nonzero(pin > 0)[0]: g.add([int(i)], float(pin[i]), 'REPLACE')
    keyed(o, V, shots, every); B, _ = h.faces(); used = np.unique(B); rn = np.full(len(h.V), -1); rn[used] = np.arange(len(used)); bV, bW, bF = h.V[used], h.W[used], rn[B]
    mb = bpy.data.meshes.new('b'); mb.from_pydata(bV.tolist(), [], bF.tolist()); b = obj(mb, 'b'); keyed(b, bV, [h.skin(bV, bW, P_of((i + 1) / steps)) for i in range(steps)], every)
    b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = .004; b.collision.thickness_inner = .02; b.collision.cloth_friction = 6
    m = o.modifiers.new('cl', 'CLOTH'); c = m.settings; c.quality = 7; c.mass = mass; c.tension_stiffness = 18; c.compression_stiffness = 18; c.shear_stiffness = 6; c.bending_stiffness = bend; c.air_damping = 1.; c.vertex_group_mass = 'pin'; c.pin_stiffness = 1; c.shrink_min = -grow
    k = m.collision_settings; k.collision_quality = 3; k.distance_min = .003; k.use_self_collision = True; k.self_distance_min = .003; k.self_friction = 5
    end = 1 + steps * every + settle; s.frame_start = 1; s.frame_end = end; m.point_cache.frame_start = 1; m.point_cache.frame_end = end; t = time.time()
    for f in range(1, end + 1): s.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); X = np.array([v.co for v in o.evaluated_get(dg).data.vertices]); print(name, len(V), 'corners,', round(time.time() - t), 's, moved from the plain pose by up to', np.linalg.norm(X - shots[-1], axis=1).max().round(3)); return X
if __name__ == '__main__':
    which = sys.argv[1]; R, t = stance(); import io, contextlib; reset(); gl, wl, wr = hands(R, t); T = {}; end = pose_body(R, t, wl, wr)
    turns = {b: end[b][0] @ np.linalg.inv(end[h.parent[b]][0]) if h.parent[b] else end[b][0] for b in h.bones}; P_of = lambda k: h.pose({b: mix(r, k) for b, r in turns.items() if not np.allclose(r, np.eye(3))})
    c = h.wear('outfit_male_casualsuit02'); V, W, F = c['V'], c['W'], [tuple(map(int, f)) for f in c['F']]; p = pieces(F, len(V)); ids = np.unique(p); info = {int(i): (int((p == i).sum()), V[p == i].min(0).round(2).tolist(), V[p == i].max(0).round(2).tolist()) for i in ids}; print(info)
    top = max((i for i in ids if V[p == i][:, 2].max() > 1.4), key=lambda i: (p == i).sum()); low = max((i for i in ids if V[p == i][:, 2].max() < 1.3), key=lambda i: (p == i).sum())
    keep = p == (top if which == 'shirt' else low); rn = np.full(len(V), -1); rn[keep] = np.arange(keep.sum()); F = [tuple(int(rn[i]) for i in f) for f in F if keep[f[0]]]; V, W = V[keep], W[keep]; V, W, F = subdivide(V, W, F, int(sys.argv[2])); V = V.copy()
    hand = np.linalg.norm(V - h.head['wrist.L'], axis=1); hand = np.minimum(hand, np.linalg.norm(V - h.head['wrist.R'], axis=1))
    if which == 'shirt': pin = np.clip((1.035 - V[:, 2]) / .02, 0, 1) + (hand < .035) + np.clip((V[:, 2] - 1.53) / .02, 0, 1); a = dict(grow=float(sys.argv[3]) if len(sys.argv) > 3 else .085, bend=float(sys.argv[4]) if len(sys.argv) > 4 else .35, mass=.2)
    else: pin = np.clip((V[:, 2] - .97) / .02, 0, 1) + (V[:, 2] < .12); a = dict(grow=.09, bend=.6, mass=.3)
    X = simulate(which, V, W, F, np.clip(pin, 0, 1), P_of, **a); np.savez(OUT + f'/op_{which}{sys.argv[2]}{sys.argv[5] if len(sys.argv) > 5 else ''}.npz', V=X, F=np.array(F), rest=V)

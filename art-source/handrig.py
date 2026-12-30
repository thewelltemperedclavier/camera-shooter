# Takes a rigged hand (MIT licence, WebXR generic hand) and closes it round a shape. Hand frame: f along the fingers, t towards the thumb, p out of the palm.
from kit import *
from scipy.optimize import least_squares
S = 12.5                      # metres to rifle units
FING = ['index', 'middle', 'ring', 'pinky']
def load():
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath='/home/user/work/npm/node_modules/@webxr-input-profiles/assets/dist/profiles/generic-hand/left.glb'); new = [o for o in bpy.data.objects if o not in before]
    m = [o for o in new if o.name.startswith('l_hand')][0]; a = [o for o in new if o.type == 'ARMATURE'][0]
    to = lambda v: np.array([-v[2], v[1], v[0]]) * S          # hand frame: (f, t, p)
    J = {b.name.replace('-finger', '').replace('-phalanx', ''): to(b.head_local) for b in a.data.bones}; names = [g.name.replace('-finger', '').replace('-phalanx', '') for g in m.vertex_groups]
    V = np.array([to(v.co) for v in m.data.vertices]); W = np.zeros((len(V), len(names)))
    for v in m.data.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    W /= W.sum(1, keepdims=True); F = [tuple(p.vertices) for p in m.data.polygons]; o0 = J['wrist'].copy(); V -= o0; J = {k: v - o0 for k, v in J.items()}
    # weld the seams the file format leaves, so it can be subdivided smoothly
    key = {}; idx = []; keep = []
    for i, v in enumerate(V):
        k = tuple(np.round(v, 3)); 
        if k not in key: key[k] = len(keep); keep.append(i)
        idx.append(key[k])
    F = [f for f in (tuple(dict.fromkeys(idx[i] for i in f)) for f in F) if len(f) > 2]; V, W = V[keep], W[keep]
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    return V, F, W, names, J
def rot(axis, a):
    axis = np.asarray(axis, float); axis = axis / np.linalg.norm(axis); K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
P_ = np.array([0, 0, 1.])
CH = {f: [f'{f}-metacarpal', f'{f}-proximal', f'{f}-intermediate', f'{f}-distal', f'{f}-tip'] for f in FING}; CH['thumb'] = ['thumb-metacarpal', 'thumb-proximal', 'thumb-distal', 'thumb-tip']
# angles: finger -> [curl at knuckle, middle joint, end joint, spread, metacarpal cupping];  thumb -> [towards palm, across, twist, bend, bend end]
def fk(J, ang):
    M = {'wrist': (np.eye(3), np.zeros(3))}      # each bone: rotation and new joint position
    for f in FING:
        c = CH[f]; a = ang[f]; R = np.eye(3); pos = J[c[0]].copy()
        if a[4]: R = rot([1, 0, 0], a[4]) @ R
        M[c[0]] = (R, pos)
        for i, th in zip((1, 2, 3), a[:3]):
            pos = pos + R @ (J[c[i]] - J[c[i - 1]]); d = J[c[i + 1]] - J[c[i]]; ax = np.cross(d, P_); R2 = rot(ax, th)
            if i == 1: R2 = R2 @ rot(P_, a[3])
            R = R @ R2; M[c[i]] = (R, pos)
        M[c[4]] = (R, pos + R @ (J[c[4]] - J[c[3]]))
    c = CH['thumb']; a = ang['thumb']; d = J[c[1]] - J[c[0]]; R = rot([1, 0, 0], a[0]) @ rot(P_, a[1]) @ rot(d, a[2]); pos = J[c[0]].copy(); M[c[0]] = (R, pos); flex = np.cross(J[c[2]] - J[c[1]], np.array([.2, -.75, .62]))
    for i, th in zip((1, 2), a[3:5]):
        pos = pos + R @ (J[c[i]] - J[c[i - 1]]); R = R @ rot(flex, th); M[c[i]] = (R, pos)
    M[c[3]] = (R, pos + R @ (J[c[3]] - J[c[2]])); return M
def quat(R):
    q = Matrix(R.tolist()).to_quaternion(); return np.array([q.w, q.x, q.y, q.z])
def qmul(a, b):
    w1, x1, y1, z1 = np.moveaxis(a, -1, 0); w2, x2, y2, z2 = np.moveaxis(b, -1, 0)
    return np.stack([w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2, w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2], -1)
def skin(V, W, names, J, M, N=None):           # dual quaternion skinning, so bent joints keep their volume
    Q0, Q1 = [], []
    for n in names:
        R, p = M[n]; t = p - R @ J[n]; q = quat(R); Q0.append(q); Q1.append(.5 * qmul(np.array([0, *t]), q))
    Q0, Q1 = np.array(Q0), np.array(Q1); ref = Q0[names.index('wrist')]; s = np.where(Q0 @ ref < 0, -1, 1)[:, None]; Q0 *= s; Q1 *= s
    a, b = W @ Q0, W @ Q1; n = np.linalg.norm(a, axis=1, keepdims=True); a /= n; b /= n; c = a * [1, -1, -1, -1]; v4 = np.concatenate([np.zeros((len(V), 1)), V], 1)
    r = qmul(qmul(a, v4), c)[:, 1:]; t = 2 * qmul(b, c)[:, 1:]; return r + t
def poly_sdf(P, p):         # signed distance to a 2D polygon, negative inside
    P = np.asarray(P, float); d = 1e9; ins = False; n = len(P)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; e = b - a; w = p - a; q = w - e * np.clip(w @ e / (e @ e), 0, 1); d = min(d, q @ q)
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]: ins = not ins
    return -math.sqrt(d) if ins else math.sqrt(d)
def orient(yaw, pitch, roll, base):
    return Euler((pitch, roll, yaw), 'XYZ').to_matrix() @ base

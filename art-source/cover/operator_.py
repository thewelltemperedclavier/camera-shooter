# The soldier of the main screen: a public-domain body and clothes, posed round the game's own rifle and gloves, with gear built here.
import sys; from hands import *; from human import *; from pose_all import poses, dressed
from preview import COL, world, shoot, simple
U = .0815                                   # one unit of the rifle's file, in metres
h = Human(**MACRO(muscle='maxmuscle', weight='averageweight'), **{'macrodetails/height/male-young-maxmuscle-averageweight-maxheight': .1} if 'macrodetails/height/male-young-maxmuscle-averageweight-maxheight' in targets()[0] else {})
def turn_frame(fwd, up):                     # the rifle's own axes (y to the muzzle, z up) in the world
    y = np.array(fwd, float); y /= np.linalg.norm(y); z = np.array(up, float); z -= y * (z @ y); z /= np.linalg.norm(z); return np.stack([np.cross(y, z), y, z], 1)
# Where the rifle is: held low across the body, muzzle down to the soldier's left
def stance(at=(-.115, -.335, 1.175), fwd=(.60, -.52, -.60), up=(-.25, -.55, .80)):
    R = turn_frame(fwd, up); t = np.array(at, float); return R, t
def solve_arms(P0, R, t, wl, wr):
    # wrists in the world, then both arms by where the elbows have to be
    turn = {}
    for s, w, pole in (('L', wl, (.55, .35, -.75)), ('R', wr, (-.75, .45, -.55))):
        S = h.where(P0, f'upperarm01.{s}', 'head'); a, b, c = h.head[f'upperarm01.{s}'], h.head[f'lowerarm01.{s}'], h.head[f'wrist.{s}']; l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b); E, C = elbow(S, w, l1, l2, pole); print(s, 'reach', np.linalg.norm(w - S).round(3), 'of', round(l1 + l2, 3), 'elbow', E.round(3))
        turn[s] = (S, E, C)
    return turn
def pose_body(R, t, wl, wr, torso=.0, head=0.):
    T = {'spine05': rot((0, 0, 1), torso * .25), 'spine04': rot((0, 0, 1), torso * .25), 'spine03': rot((0, 0, 1), torso * .25), 'spine02': rot((0, 0, 1), torso * .25), 'neck01': rot((0, 0, 1), head * .5), 'head': rot((0, 0, 1), head * .5)}
    for s, k in (('L', 1), ('R', -1)): T[f'upperleg01.{s}'] = rot((0, 1, 0), k * .05); T[f'clavicle.{s}'] = rot((0, 0, 1), -k * .10)
    P0 = h.pose(T); A = solve_arms(P0, R, t, wl, wr)
    for s in 'LR':
        S, E, C = A[s]; Rs = P0[f'upperarm01.{s}'][0] @ np.linalg.inv(T.get(f'upperarm01.{s}', np.eye(3))); a, b, c = h.head[f'upperarm01.{s}'], h.head[f'lowerarm01.{s}'], h.head[f'wrist.{s}']
        up = between(Rs @ (b - a), E - S); T[f'upperarm01.{s}'] = up; Ru = up @ Rs; T[f'lowerarm01.{s}'] = between(Ru @ (c - b), C - E)
    return h.pose(T)

from see_outfits import add
def world_of(R, t): return lambda X: np.asarray(X) * U @ R.T + t
def rifle(R, t):      # the painted rifle, brought into the scene
    with bpy.data.libraries.load(OUT + '/rifle.blend') as (a, b): b.objects = list(a.objects)
    M = Matrix(((*(R[0] * U), t[0]), (*(R[1] * U), t[1]), (*(R[2] * U), t[2]), (0, 0, 0, 1))); out = []
    for o in b.objects:
        if o.type == 'MESH': link(o); o.matrix_world = M @ o.matrix_world; out.append(o)
    return out
def hands(R, t):
    G = Glove().dress(); P = poses(G.J); go = world_of(R, t); out = []; mir = np.array([-1, 1, 1]); (Rl, Tl, _), (Rr, Tr, _) = P[0], P[2]
    wl = go((Rl @ np.array([-.4, 0, .01]) + Tl)[None])[0]; wr = go(((Rr @ np.array([-.4, 0, .01]) + Tr) * mir)[None])[0]
    for p, fl in ((P[0], False), (P[2], True)):
        X, M = G.pose(*p); X = [x * mir for x in X] if fl else X
        for x, (q, m) in zip(X, [(G.F, 'glove')] + [(q['F'], q['mat']) for q in G.parts]): out.append(mesh_np(go(x), [f[::-1] for f in q] if fl else q, 'glove', m))
    return out, wl, wr
def body(P, skin='skin_young_caucasian_male.jpg', outfit='male_casualsuit01'):
    out = []; hid = []
    for n in ('outfit_' + outfit, 'shoes_shoes01'):
        c = h.wear(n); hid.append(c['hides']); mt = c['mat']; out.append(add(n, h.skin(c['V'], c['W'], P), c['F'], c['UV'], c['FUV'], TEX + mt['diffuse'], TEX + mt['normal'] if mt.get('normal') else None, rough=mt['roughness']))
    hand = h.W[:, [i for i, b in enumerate(h.bones) if b.startswith(('finger', 'metacarpal', 'wrist'))]].sum(1) > .5; F, FUV = h.faces(hid + [np.nonzero(hand)[0]]); out.append(add('body', h.skin(h.V, h.W, P), F, h.UV, FUV, TEX + skin)); return out
if __name__ == '__main__':
    print('tall', h.V[h.body].max(0)); reset(); R, t = stance(); guns = rifle(R, t); gl, wl, wr = hands(R, t); P = pose_body(R, t, wl, wr); body(P)
    COL.update(tpr=(.018, .018, .019, 0, .5), patch=(.05, .05, .05, 0, .7), strap=(.03, .03, .03, 0, .8), glove=(.075, .072, .066, 0, .85))
    for m in bpy.data.materials:
        c = COL.get(m.name.split('.')[0])
        if c and not m.use_nodes: m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Metallic'].default_value = c[3]; b.inputs['Roughness'].default_value = c[4]
    world(strength=1.); S = '/home/user/work/shots/'; shoot(S + 'op1.jpg', (.35, -3.4, 1.45), (0, 0, 1.15), 27, (760, 900), 8); shoot(S + 'op2.jpg', (-2.6, -2.2, 1.6), (0, -.1, 1.15), 27, (760, 900), 8)

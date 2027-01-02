# The light copy for the phone: fewer triangles, 23 bones, one picture for everything.
from skinpaint import *
TALL = dict(warden=1.88, suit=1.8, worker=1.86, drifter=1.76, gown=1.68, spitter=1.74)
TRIS = dict(warden=dict(skin=1900, cloth=1900, shoe=300, teeth=240, eye=100), suit=dict(skin=2500, cloth=2700, shoe=300, hair=900, teeth=260, eye=100), worker=dict(skin=3000, cloth=2300, shoe=300, teeth=260, eye=100), drifter=dict(skin=2700, cloth=2300, shoe=300, hair=1500, teeth=260, eye=100), gown=dict(skin=2900, cloth=2700, hair=1700, teeth=260, eye=100), spitter=dict(skin=3100, cloth=1000, teeth=240, eye=100))
def light(p, who, mark):
    if p['kind'] == 'boil': return domes(p)
    V, F = p['V'], p['F']; first, inv = weld(V, F); me = bpy.data.meshes.new('low_' + p['name']); keep = [(i, tuple(inv[list(f)])) for i, f in enumerate(F)]; keep = [(i, f) for i, f in keep if len(set(f)) == len(f)]
    if p['kind'] == 'cloth': keep = [(i, f) for i, f in keep if p['hem'][list(F[i])].max() > -.012]
    seen = set(); K = []
    for i, f in keep:
        s = frozenset(f)
        if s not in seen: seen.add(s); K.append((i, f))
    me.from_pydata(V[first].tolist(), [], [tuple(int(q) for q in f) for _, f in K]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); l = me.uv_layers.new(name='src'); l.data.foreach_set('uv', p['UV'][np.concatenate([np.asarray(p['FUV'][i]) for i, _ in K])].astype(np.float32).ravel())
    o = obj(me, 'low_' + p['name']); G = p['G'][first]; me.validate()
    for b, n in enumerate(NAMES):
        g = o.vertex_groups.new(name=n); [g.add([int(i)], float(G[i, b]), 'REPLACE') for i in np.nonzero(G[:, b] > .003)[0]]
    select(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT'); V1 = np.array([v.co for v in me.vertices])
    want = TRIS[who][p['kind']]
    if p['kind'] == 'skin':      # face, hands and the rest apart: the face keeps the most
        c = np.array([q.center for q in me.polygons]); face = c[:, 2] > J_NECK[0]; hand = np.minimum(np.linalg.norm(c - mark['finger3-3.L'], axis=1), np.linalg.norm(c - mark['finger3-3.R'], axis=1)) < .2; part = np.where(face, 1, np.where(hand, 2, 0)); out = []
        for k, share in ((0, .2), (1, .56), (2, .24)):
            q = o.copy(); q.data = o.data.copy(); link(q); bm = bmesh.new(); bm.from_mesh(q.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if part[f.index] != k], context='FACES'); bm.to_mesh(q.data); bm.free(); out.append(thin(q, int(want * share)))
        bpy.data.objects.remove(o); select(*out); bpy.ops.object.join(); o = out[0]
    else: thin(o, want)
    m = o.modifiers.new('t', 'TRIANGULATE'); apply_mods(o); me = o.data; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return o
J_NECK = [1.5]
def domes(p):      # the large boils have a light shape of their own; each one's picture is a disc, seen from its top
    V, F, G, U = p['light']; me = bpy.data.meshes.new('low_boil'); me.from_pydata(V.tolist(), [], [tuple(int(i) for i in f) for f in F]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); l = me.uv_layers.new(name='src'); l.data.foreach_set('uv', U[F.ravel()].astype(np.float32).ravel()); o = obj(me, 'low_boil')
    for b, n in enumerate(NAMES):
        if G[:, b].max() > .003: g = o.vertex_groups.new(name=n); [g.add([int(i)], float(G[i, b]), 'REPLACE') for i in np.nonzero(G[:, b] > .003)[0]]
    return o
def thin(o, want):
    now = sum(len(q.vertices) - 2 for q in o.data.polygons)
    if want < now: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / now; m.use_collapse_triangulate = True; apply_mods(o)
    return o
def groups(o): W = np.zeros((len(o.data.vertices), len(NAMES)), np.float32); ix = {g.index: NAMES.index(g.name) for g in o.vertex_groups if g.name in NAMES}; [W.__setitem__((v.index, ix[g.group]), g.weight) for v in o.data.vertices for g in v.groups if g.group in ix]; return W / np.maximum(W.sum(1, keepdims=True), 1e-6)
if __name__ == '__main__':
    who = sys.argv[1]; reset(); h, w, ps, J, mark = pieces(who, TALL[who]); J_NECK[0] = float(J['neck'][2]) - .05; [p.update(ao=np.ones(len(p['V']))) for p in ps]; os_ = []
    for p in ps:
        if p['kind'] == 'spots': continue
        o = light(p, who, mark); V = np.array([v.co for v in o.data.vertices]); T = np.array([q.vertices[:] for q in o.data.polygons]); c = V[T].mean(1); m = np.linalg.norm(c - (np.array(mark['mouth']) + [0, 0, .06]), axis=1) < .15; hd = np.minimum(np.linalg.norm(c - mark['finger3-3.L'], axis=1), np.linalg.norm(c - mark['finger3-3.R'], axis=1)) < .16; print(p['kind'], len(T), 'head', m.sum(), 'hands', hd.sum()); os_.append(o)
        mat = bpy.data.materials.new('w'); mat.use_nodes = True; mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = dict(skin=(.5, .55, .45, 1), cloth=(.2, .22, .3, 1), hair=(.1, .08, .06, 1), teeth=(.8, .7, .5, 1), eye=(1, .6, 0, 1), shoe=(.15, .1, .08, 1), boil=(.4, .6, .05, 1))[p['kind']]; o.data.materials.clear(); o.data.materials.append(mat)
    from see_outfits import shoot, world; world(strength=.55); shoot(f'/home/user/work/shots/l_{who}_head.jpg', (.42, -1.15, mark['mouth'][2] + .06), (0, -.06, mark['mouth'][2] + .015), 60, (760, 900), 10); shoot(f'/home/user/work/shots/l_{who}.jpg', (.9, -4.2, 1.25), (0, 0, .92), 80, (640, 900), 10)

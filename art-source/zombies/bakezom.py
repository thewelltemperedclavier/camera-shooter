# Bakes the painted zombie onto its light copy and saves everything the packer needs: python bakezom.py <who> [size]
from low import *; import cv2; from PIL import Image
who = sys.argv[1]; S = int(sys.argv[2]) if len(sys.argv) > 2 else 2048; t0 = time.time(); reset(); h, w, ps, J, mark = pieces(who, TALL[who]); J_NECK[0] = float(J['neck'][2]) - .05; ao_of(ps); print('ao', round(time.time() - t0, 1), flush=True)
def used_box(p): U = p['UV'][np.unique(np.concatenate([np.asarray(f) for f in p['FUV']]))]; return np.clip(U.min(0) - .004, 0, 1), np.clip(U.max(0) + .004, 0, 1)
QUAD = dict(hair=.5, teeth=.13, eye=.045)      # how long a side of their own corner of the picture is, in metres of ordinary cloth
low, high, quads = [], [], []
extra = [solid(p, who, mark, w) for p in ps if p['kind'] in ('spots', 'boil')]; ps = [p for p in ps if p['kind'] != 'spots']; AC = dict(cage_extrusion=.019, max_ray_distance=.042) if extra else dict(cage_extrusion=.012, max_ray_distance=.03)      # spots are only painted on
for p in ps:
    o = light(p, who, mark); me = o.data; low.append(o)
    if p['kind'] in QUAD:
        lo, hi = used_box(p) if p['kind'] != 'eye' else (np.zeros(2), np.ones(2)); r = (hi - lo); r = r / math.sqrt(r[0] * r[1]) * QUAD[p['kind']] * (1. if p['kind'] != 'hair' or who != 'suit' else .7); q = bpy.data.meshes.new('q'); q.from_pydata([(0, 0, 0), (r[0], 0, 0), (r[0], r[1], 0), (0, r[1], 0)], [], [(0, 1, 2, 3)]); q.uv_layers.new(name='atlas').data.foreach_set('uv', [0, 0, r[0], 0, r[0], r[1], 0, r[1]]); quads.append((obj(q, 'q_' + p['kind']), lo, hi, o, p)); high.append(None); continue
    from scipy.spatial import cKDTree; T_ao = cKDTree(p['V'])
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['src'].data.foreach_get('uv', uv); co = uv.reshape(-1, 2).copy(); me.uv_layers.active = me.uv_layers['src']
    for isl in mesh_linked_uv_islands(me):
        P = [me.polygons[i] for i in isl]; loops = np.array([l for q in P for l in q.loop_indices]); area = sum(q.area for q in P) or 1e-9; U = co[loops].reshape(-1, 3, 2); a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; ua = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2 or 1e-9; c = sum((q.center * q.area for q in P), Vector()) / area
        k = math.sqrt(area / ua)
        if p['kind'] == 'skin': d = (Vector(mark['mouth']) - c).length; hd = min((Vector(mark['finger3-3.L']) - c).length, (Vector(mark['finger3-3.R']) - c).length); k *= 2.5 if d < .2 else 1.35 if hd < .2 else .8
        elif p['kind'] == 'shoe': k *= .8
        elif p['kind'] == 'boil': k *= 1.25
        near = T_ao.query(np.array([q.center for q in P]))[1]; k *= min(1., max(.3, float(np.average(p['ao'][near], weights=[q.area for q in P])) * 1.7))      # what nobody sees (inside the mouth, under a jacket) gets less
        co[loops] = (co[loops] - co[loops].mean(0)) * k
    me.uv_layers.new(name='atlas').data.foreach_set('uv', co.ravel()); me.uv_layers.active = me.uv_layers['atlas']; me.uv_layers['atlas'].active_render = True; high.append(next(o for o in extra if o.name.startswith('boil')) if p['kind'] == 'boil' else solid(p, who, mark, w))
if who == 'warden': import riot; ARM, AT = riot.worn(h, ps, J, mark)      # its armor lies in the same picture
else: ARM = None
flat = [o for o, p in zip(low, ps) if p['kind'] not in QUAD] + [q[0] for q in quads] + ([ARM] if ARM else []); select(*flat); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=.003, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); print('packed', round(time.time() - t0, 1), flush=True)
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.use_denoising = False; s.render.bake.margin = 0; s.render.bake.use_selected_to_active = True; s.render.bake.cage_extrusion = .012; s.render.bake.max_ray_distance = .03; s.view_settings.view_transform = 'Standard'; imgs = {}
for kind, n in (('base', 6), ('orm', 6), *([('lamp', 4)] if extra else []), ('normal', 6)):
    im = bpy.data.images.new(kind, S, S, alpha=True, float_buffer=kind == 'base'); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); imgs[kind] = im; s.cycles.samples = n
    for o, hi, p in zip(low, high, ps):
        if hi is None: continue
        if kind == 'base':
            m = bpy.data.materials.new('low'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); o.data.materials.clear(); o.data.materials.append(m); o['t'] = t.name
        t = o.data.materials[0].node_tree.nodes[o['t']]; t.image = im; o.data.materials[0].node_tree.nodes.active = t; src = [hi, *([e for e in extra if e is not hi] if p['kind'] == 'skin' else [])]
        for h_ in src:
            q = PAINTED[h_.data.materials[0].name]; g = q['g'].t
            if kind == 'normal': g.links.new(q['bsdf'].outputs[0], q['out'].inputs[0]); [g.links.remove(l) for l in list(q['bsdf'].inputs['Alpha'].links)]
            else: g.links.new(q[kind], q['em'].inputs[0]); g.links.new(q['em'].outputs[0], q['out'].inputs[0])
        select(o, *src); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False, margin=0, use_selected_to_active=True, **AC)
    print('baked', kind, round(time.time() - t0, 1), flush=True)
px = {k: np.array(im.pixels[:], np.float32).reshape(S, S, 4)[::-1] for k, im in imgs.items()}
if ARM: px.update(riot.baked(ARM, S, t0))
np.savez(f'/home/user/work/art/out/zom_{who}.npz', **{k: v.astype(np.float16) for k, v in px.items()})
out = []
for o, p in zip(low, ps):
    me = o.data; uv = np.zeros(len(me.loops) * 2, np.float32); q = next((q for q in quads if q[3] is o), None)
    if q:
        U = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['src'].data.foreach_get('uv', U); U = U.reshape(-1, 2); lo, hi = q[1], q[2]; Q = np.empty(8, np.float32); q[0].data.uv_layers['atlas'].data.foreach_get('uv', Q); Q = Q.reshape(4, 2)
        if p['kind'] == 'eye': V = np.array([v.co for v in me.vertices]); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); X = V[vi]; c = np.where(X[:, :1] > 0, [mark['eye.L']], [mark['eye.R']]); c = np.where(X[:, :1] > 0, V[V[:, 0] > 0].mean(0)[None], V[V[:, 0] < 0].mean(0)[None]); r = np.abs(X - c).max(); U = np.stack([(X[:, 0] - c[:, 0]) / r * .5 + .5, (X[:, 2] - c[:, 2]) / r * .5 + .5], 1); U = np.where((X[:, 1] > c[:, 1])[:, None], .02, U)
        f = (U - lo) / (hi - lo); uv = Q[0] + f[:, :1] * (Q[1] - Q[0]) + f[:, 1:] * (Q[3] - Q[0]); quad = Q
    else: me.uv_layers['atlas'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); quad = None
    vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); V = np.array([v.co for v in me.vertices]); N = np.array([l.vector for l in me.corner_normals]); tri = np.array([list(t.loop_indices) for t in me.polygons]); out.append(dict(kind=p['kind'], P=V[vi], N=N, UV=uv, W=groups(o)[vi], I=tri, quad=quad, lo=q[1] if q else None, hi=q[2] if q else None, tex=p['mat'].get('diffuse')))
names, more = NAMES, {}
if ARM:      # each piece of armor hangs on a bone of its own, in the middle of it
    names = riot.ALL; me = ARM.data; n = len(me.loops); uv = np.empty(n * 2, np.float32); me.uv_layers['atlas'].data.foreach_get('uv', uv); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); V = np.array([v.co for v in me.vertices]); G = {g.index: names.index(g.name) for g in ARM.vertex_groups}; own = np.array([G[v.groups[0].group] for v in me.vertices]); W = np.zeros((len(V), len(names)), np.float32); W[np.arange(len(V)), own] = 1
    for p in out: p['W'] = np.pad(p['W'], ((0, 0), (0, len(names) - p['W'].shape[1])))
    out.append(dict(kind='armor', P=V[vi], N=np.array([l.vector for l in me.corner_normals]), UV=uv.reshape(-1, 2), W=W[vi], I=np.array([list(t.loop_indices) for t in me.polygons]), quad=None, lo=None, hi=None, tex=None)); J = {**J, **{k: a for k, (a, _) in AT.items() if k not in J}}; more = dict(pieces=[dict(name=k, on=b, half=[round(float(AT[k][1][i]), 4) for i in (0, 2, 1)]) for k, b in riot.PIECES])
import pickle; pickle.dump(dict(who=who, parts=out, joints=J, mark=mark, up=UP, names=names, more=more), open(f'/home/user/work/art/out/zom_{who}.pkl', 'wb')); print('done', who, round(time.time() - t0, 1), 's', {p['kind']: len(p['I']) for p in out})

import os
# Painted materials built from noise, edge wear, dirt in the creases and projected markings, then baked to pictures.
from kit import *
from bpy_extras.mesh_utils import mesh_linked_uv_islands

class Graph:
    def __init__(s, mat):
        mat.use_nodes = True; s.t = mat.node_tree; s.t.nodes.clear(); s.mat = mat
    def n(s, kind, ins=None, **props):
        o = s.t.nodes.new(kind)
        for k, v in props.items(): setattr(o, k, v)
        for k, v in (ins or {}).items(): s.put(v, o.inputs[k])
        return o
    def put(s, v, sock):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], sock)
        else: sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and len(sock.default_value) == 4 else v
    def m(s, op, a, b=0.0, c=0.0, clamp=False):
        o = s.t.nodes.new('ShaderNodeMath'); o.operation = op; o.use_clamp = clamp
        for i, v in enumerate((a, b, c)): s.put(v, o.inputs[i])
        return o.outputs[0]
    def ramp(s, v, a, b, x=0.0, y=1.0, smooth=False):
        o = s.t.nodes.new('ShaderNodeMapRange'); o.interpolation_type = 'SMOOTHSTEP' if smooth else 'LINEAR'; o.clamp = True
        for i, q in enumerate((v, a, b, x, y)): s.put(q, o.inputs[i])
        return o.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        o = s.t.nodes.new('ShaderNodeMix'); o.data_type = 'RGBA'; o.blend_type = mode; o.clamp_factor = True
        s.put(f, o.inputs[0]); s.put(a, o.inputs[6]); s.put(b, o.inputs[7]); return o.outputs[2]
    def fmix(s, f, a, b):
        o = s.t.nodes.new('ShaderNodeMix'); o.data_type = 'FLOAT'; s.put(f, o.inputs[0]); s.put(a, o.inputs[2]); s.put(b, o.inputs[3]); return o.outputs[0]
    def noise(s, vec, scale, detail=4, rough=.55, dist=0.0):
        return s.n('ShaderNodeTexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}, noise_dimensions='3D').outputs[0]
    def mapping(s, vec, scale=(1, 1, 1), rot=(0, 0, 0), loc=(0, 0, 0)):
        return s.n('ShaderNodeMapping', {'Vector': vec, 'Scale': scale, 'Rotation': rot, 'Location': loc}).outputs[0]

def image(path, data=True):
    im = bpy.data.images.load(path, check_existing=True); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return im

# spec: color, metal, rough, wear (0..1), bare (colour under the paint), bare_metal, bare_rough, grain (scale, height), stipple, scratches, marks (function g -> {white, engrave, accent}), dirt
def paint(mat, color, metal=0., rough=.5, wear=.5, bare=(.42, .42, .43), bare_metal=1., bare_rough=.34, grain=(55, .012), stipple=None, scratches=.5, marks=None, dirt=(.03, .025, .02), dirt_amt=.5, vary=.16, edge=.03, bumpdist=.02, accent=(.7, .13, .015), extra=None, white=(.56, .56, .53), over=None):
    g = Graph(mat); P = g.n('ShaderNodeTexCoord').outputs['Object']; geo = g.n('ShaderNodeNewGeometry')
    nA, nB, nC = g.noise(P, .9, 5, .6), g.noise(P, 6.5, 8, .66), g.noise(P, 34, 4, .6)
    bev = g.n('ShaderNodeBevel', {'Radius': edge}, samples=6).outputs[0]
    dot = g.n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); g.put(bev, dot.inputs[0]); g.put(geo.outputs['Normal'], dot.inputs[1])
    ed = g.ramp(g.m('SUBTRACT', 1., dot.outputs['Value']), .004, .16)
    ao = g.n('ShaderNodeAmbientOcclusion', {'Distance': .45 * AOS[0]}, samples=8).outputs['AO']; cav = g.ramp(ao, .25, .85, 1., 0.)
    convex = g.ramp(ao, .5, .8)
    w = g.m('MULTIPLY', ed, convex); w = g.m('MULTIPLY_ADD', w, .62 + .5 * wear, g.m('MULTIPLY', g.m('SUBTRACT', nB, .52), 1.5)); w = g.m('ADD', w, g.m('MULTIPLY', g.m('SUBTRACT', nC, .5), .5))
    w = g.m('MULTIPLY', g.ramp(w, .5, .62, smooth=True), g.ramp(ed, .02, .12)); w = g.m('MULTIPLY', w, min(1., wear * 1.6))
    sc = None
    for rot, sl, th in (((.3, .9, .2), (1.1, 1.1, 60), .7), ((1.2, .1, .7), (1.4, 1.4, 85), .715), ((.0, .35, 1.9), (.8, .8, 48), .71)):
        s_ = g.ramp(g.noise(g.mapping(P, sl, rot), 1.6, 2, .5), th, th + .03); sc = s_ if sc is None else g.m('MAXIMUM', sc, s_)
    sc = g.m('MULTIPLY', sc, g.m('MULTIPLY', g.ramp(nB, .48, .62), scratches))
    bare_mask = g.m('MAXIMUM', w, g.m('MULTIPLY', sc, .75))
    base = g.mix(1., color, g.n('ShaderNodeCombineColor', {0: g.ramp(nA, .3, .7, 1 - vary, 1 + vary), 1: g.ramp(nA, .3, .7, 1 - vary, 1 + vary), 2: g.ramp(nA, .3, .7, 1 - vary * .8, 1 + vary * .8)}).outputs[0], 'MULTIPLY')
    base = g.mix(g.m('MULTIPLY', g.ramp(nB, .45, .7), .22), base, tuple(min(1., c * 1.5 + .006) for c in color))                      # rubbed, dusty patches
    rgh = g.m('ADD', rough, g.m('MULTIPLY', g.m('SUBTRACT', nB, .5), .34)); rgh = g.m('ADD', rgh, g.m('MULTIPLY', g.m('SUBTRACT', nC, .5), .14)); met = metal; h = None
    height = g.m('MULTIPLY', g.noise(P, grain[0], 3, .6), grain[1])
    if stipple:
        vo = g.n('ShaderNodeTexVoronoi', {'Vector': P, 'Scale': stipple[0]}).outputs['Distance']; st = g.ramp(vo, .15, .5, 1., 0., True); height = g.m('ADD', height, g.m('MULTIPLY', st, stipple[1])); base = g.mix(g.m('MULTIPLY', st, .25), base, tuple(c * 1.7 + .01 for c in color))
    if extra: base, rgh, met, height, bare_mask = extra(g, P, geo, base, rgh, met, height, bare_mask, dict(nA=nA, nB=nB, nC=nC, ao=ao, ed=ed, cav=cav))
    if marks:
        k = marks(g, P, geo); chip = g.ramp(g.m('ADD', g.m('MULTIPLY', nB, .7), g.m('MULTIPLY', nC, .5)), CHIP[0], CHIP[1], .94, .12)
        a = g.m('MULTIPLY', k['accent'], chip); base = g.mix(a, base, accent); met = g.fmix(a, met, 0.); rgh = g.fmix(a, rgh, .58)
        a = g.m('MULTIPLY', k['white'], chip); base = g.mix(a, base, white); met = g.fmix(a, met, 0.); rgh = g.fmix(a, rgh, .6)
        base = g.mix(g.m('MULTIPLY', k['engrave'], .85), base, tuple(c * .3 for c in color)); height = g.m('SUBTRACT', height, g.m('MULTIPLY', k['engrave'], .5))
    base = g.mix(bare_mask, base, bare); met = g.fmix(bare_mask, met, bare_metal); rgh = g.fmix(bare_mask, rgh, bare_rough)
    d = g.m('MULTIPLY', g.m('MULTIPLY', cav, g.ramp(nB, .3, .6, .35, 1.)), dirt_amt); base = g.mix(d, base, dirt); rgh = g.fmix(d, rgh, .85); met = g.fmix(g.m('MULTIPLY', d, .7), met, 0.)
    height = g.m('SUBTRACT', height, g.m('MULTIPLY', bare_mask, .06))
    if over: base, rgh, met, height = over(g, P, geo, base, rgh, met, height, dict(nA=nA, nB=nB, nC=nC, ao=ao, ed=ed, cav=cav))      # something lying on top of it all
    bump = g.n('ShaderNodeBump', {'Strength': 1., 'Distance': bumpdist, 'Height': height, 'Normal': bev})
    bsdf = g.n('ShaderNodeBsdfPrincipled', {'Base Color': base, 'Metallic': met, 'Roughness': rgh, 'Normal': bump}); em = g.n('ShaderNodeEmission'); out = g.n('ShaderNodeOutputMaterial')
    aob = g.n('ShaderNodeAmbientOcclusion', {'Distance': 1.1 * AOS[0]}, samples=12).outputs['AO']
    orm = g.n('ShaderNodeCombineColor', {0: aob, 1: g.m('ADD', rgh, 0., clamp=True), 2: g.m('ADD', met, 0., clamp=True)}).outputs[0]
    tex = g.n('ShaderNodeTexImage'); mat['keys'] = 1
    PAINTED[mat.name] = dict(g=g, base=base, orm=orm, bsdf=bsdf, em=em, out=out, tex=tex)
PAINTED = {}
AOS = [1.]
CHIP = [.5, .6]
def mode(kind, img):
    for name, q in PAINTED.items():
        g = q['g']; t = g.t; q['tex'].image = img; t.nodes.active = q['tex']; q['tex'].select = True
        if kind == 'lit': t.links.new(q['bsdf'].outputs[0], q['out'].inputs[0]); continue
        if kind == 'normal': t.links.new(q['bsdf'].outputs[0], q['out'].inputs[0])
        else: t.links.new(q[kind], q['em'].inputs[0]); t.links.new(q['em'].outputs[0], q['out'].inputs[0])

# ---- unwrap everything into one picture; `importance(center, normal)` gives parts close to the player more pixels
def unwrap(objs, importance=None, margin=.0025, angle=60):
    for o in objs:
        select(o); m = o.modifiers.new('t', 'TRIANGULATE'); m.keep_custom_normals = True; apply_mods(o)
        for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    select(*objs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, area_weight=0., correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:
        me = o.data; uv = me.uv_layers.active.data; n = len(uv); co = np.empty(n * 2, np.float32); uv.foreach_get('uv', co); co = co.reshape(-1, 2)
        for isl in mesh_linked_uv_islands(me):
            polys = [me.polygons[i] for i in isl]; area = sum(p.area for p in polys) or 1e-9; loops = np.array([l for p in polys for l in p.loop_indices])
            U = co[loops].reshape(-1, 3, 2); a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; ua = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2 or 1e-9
            c = sum((p.center * p.area for p in polys), Vector()) / area; nn = sum((p.normal * p.area for p in polys), Vector()) / area
            k = math.sqrt(area / ua) * (importance(c, nn) if importance else 1.); mid = co[loops].mean(0); co[loops] = (co[loops] - mid) * k + mid
        uv.foreach_set('uv', co.ravel())
    select(*objs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    cover = 0
    for o in objs:
        me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); U = uv.reshape(-1, 3, 2); a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; cover += np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2
    print('uv cover', round(float(cover), 3), flush=True)

def bake(objs, name, size=2048, spp=(12, 24, 12), margin=6):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.use_denoising = False; s.render.bake.margin = margin; s.render.bake.margin_type = 'EXTEND'; s.view_settings.view_transform = 'Standard'
    for kind, n in zip(('base', 'orm', 'normal'), spp):
        if kind not in os.environ.get('ONLY', 'base orm normal').split(): continue
        im = bpy.data.images.new(f'{name}_{kind}', size, size, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if kind == 'base' else 'Non-Color'
        im.generated_color = {'base': (.05, .05, .05, 1), 'orm': (1, .5, 0, 1), 'normal': (.5, .5, 1, 1)}[kind]; mode(kind, im); s.cycles.samples = n; t = time.time(); select(*objs)
        s.render.bake.use_clear = False
        bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False, margin=margin)
        im.filepath_raw = f'{OUT}/{name}_{kind}.png'; im.file_format = 'PNG'; im.save(); print('baked', name, kind, round(time.time() - t, 1), 's', flush=True)

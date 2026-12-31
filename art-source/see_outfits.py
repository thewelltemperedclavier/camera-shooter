# A look at the clothes there are, on one body.
import sys; from preview import *; from human import *
def add(name, V, F, UV=None, FUV=None, tex=None, normal=None, color=(.8, .8, .8), rough=.8, alpha=False):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V).tolist(), [], [tuple(int(i) for i in f) for f in F]); [setattr(p, 'use_smooth', True) for p in me.polygons]
    if UV is not None:
        l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', UV[np.concatenate([np.asarray(f) for f in FUV])].ravel())
    o = obj(me, name); m = bpy.data.materials.new(name); m.use_nodes = True; o.data.materials.append(m); n = m.node_tree; b = n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Base Color'].default_value = (*color, 1)
    if tex:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex, check_existing=True); n.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if alpha: n.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if normal:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(normal, check_existing=True); t.image.colorspace_settings.name = 'Non-Color'; k = n.nodes.new('ShaderNodeNormalMap'); n.links.new(t.outputs['Color'], k.inputs['Color']); n.links.new(k.outputs['Normal'], b.inputs['Normal'])
    return o
def wearing(h, names, skin, P=None, at=(0, 0, 0), turn=0.):
    R = rot((0, 0, 1), turn); go = lambda V, W: (h.skin(V, W, P) if P else V) @ R.T + np.array(at); hid = []; out = []
    for n in names:
        c = h.wear(n); hid.append(c['hides']); mt = c['mat']; f = mt.get('diffuse', ''); nm = mt.get('normal'); out.append(add(n, go(c['V'], c['W']), c['F'], c['UV'], c['FUV'], TEX + f if f else None, TEX + nm if nm else None, rough=mt.get('roughness', .8), alpha=mt.get('alpha') == 'mask'))
    F, FUV = h.faces(hid); out.append(add('body', go(h.V, h.W), F, h.UV, FUV, TEX + skin, rough=.55)); return out
if __name__ == '__main__':
    reset(); m = Human(**MACRO()); w = Human(**MACRO('female')); i = 0
    for n in ['male_casualsuit01', 'male_casualsuit02', 'male_casualsuit03', 'male_casualsuit04', 'male_casualsuit05', 'male_casualsuit06', 'male_elegantsuit01', 'male_worksuit01', 'toigo_suit_with_jacket_and_bowtie']:
        wearing(m, ['outfit_' + n, 'shoes_shoes0%d' % (i % 6 + 1)], 'skin_middleage_caucasian_male.jpg', at=(i * 1.05, 0, 0)); i += 1
    j = 0
    for n in ['female_casualsuit01', 'female_casualsuit02', 'female_elegantsuit01', 'female_sportsuit01', 'aethelraed_flapper_dress', 'toigo_cut_out_dress', 'toigo_halter_dress_midi', 'toigo_female_suit', 'toigo_dress_with_tiered_skirt']:
        wearing(w, ['outfit_' + n], 'skin_young_caucasian_female.jpg', at=(j * 1.05, 0, -2.0)); j += 1
    world(strength=1.1); shoot('/home/user/work/shots/outfits.jpg', (4.2, -14, .9), (4.2, 0, -.13), 17, (1900, 860), 12)

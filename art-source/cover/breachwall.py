# The wall of the main screen: painted plaster over bricks, blown open. A finely displaced face plus real loose bricks round the hole.
from preview import *
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
WY = 1.2                      # how far behind the soldier the wall stands
X0, X1, Z0, Z1 = -2.35, 2.35, .02, 2.68
HOLE = (.84, 1.08, .86, .965)      # middle and half sizes
TITLE = (-1.74, .16, 1.545, 2.11)  # where the word is painted: left, right, bottom, top
def noise(shape, cell, seed, octaves=4, gain=.5):      # smooth noise, about -1 to 1
    rng = np.random.default_rng(seed); out = np.zeros(shape); a = 1.; tot = 0
    for o in range(octaves):
        c = max(1.5, cell / 2 ** o); g = rng.normal(size=(int(shape[0] / c) + 4, int(shape[1] / c) + 4)); I, J = np.meshgrid(np.arange(shape[0]) / c + 1, np.arange(shape[1]) / c + 1, indexing='ij'); out += a * map_coordinates(g, [I, J], order=3, mode='wrap'); tot += a * a; a *= gain
    return out / math.sqrt(tot) / 1.0
def rim(ang, seed=11):
    rng = np.random.default_rng(seed); r = np.ones_like(ang)
    for k in range(2, 22): r += rng.normal() * (.055 if k < 5 else .30 / k ** 1.25 * .55) * np.cos(k * ang + rng.uniform(0, 6.28))
    return r
def hole(x, z):               # metres to the edge of the hole, negative inside
    dx, dz = (x - HOLE[0]) / HOLE[2], (z - HOLE[1]) / HOLE[3]; a = np.arctan2(dz, dx); return (np.hypot(dx, dz) - rim(a)) * (HOLE[2] + HOLE[3]) / 2
BW, BH, MO = .215, .068, .010
def brick_of(x, z):          # row, column, and the place inside the brick (0..1)
    r = np.floor(z / (BH + MO)); u = x / (BW + MO) + .5 * (r % 2); c = np.floor(u); return r, c, u - c, z / (BH + MO) - r
def centre(r, c): return (c + .5 - .5 * (r % 2)) * (BW + MO), (r + .5) * (BH + MO)
def hashed(r, c, k=0): v = np.sin(r * 127.1 + c * 311.7 + k * 74.7) * 43758.5453; return v - np.floor(v)
def gone(r, c): x, z = centre(r, c); return hole(x, z) < .02 + .07 * (hashed(r, c) - .5)
def face(step=.004, seed=3):
    xs, zs = np.arange(X0, X1, step), np.arange(Z0, Z1, step); X, Z = np.meshgrid(xs, zs, indexing='ij'); sh = X.shape; d = hole(X, Z); rng = np.random.default_rng(seed); px = lambda m: m / step
    warp_ = noise(sh, px(.12), 5, 3) * .018, noise(sh, px(.12), 6, 3) * .018
    # the plaster comes off in angular plates
    pts = rng.uniform([X0 - .2, Z0 - .2], [X1 + .2, Z1 + .2], (int((X1 - X0 + .4) * (Z1 - Z0 + .4) / .0062), 2)); T = cKDTree(pts); q = np.stack([X + warp_[0], Z + warp_[1]], -1).reshape(-1, 2); D, I = T.query(q, k=2); I = I.reshape(*sh, 2); D = D.reshape(*sh, 2); own = I[..., 0]; dc = hole(pts[:, 0], pts[:, 1])
    big = noise(sh, px(.55), 8, 3); bigc = map_coordinates(big, [(pts[:, 0] - X0) / step, (pts[:, 1] - Z0) / step], order=1, mode='nearest'); left = np.clip((.5 - pts[:, 0]) / 1.6, 0, 1)
    off = dc < .10 + .075 * bigc + .09 * rng.uniform(-1, 1, len(pts)) ; bare = off[own]
    # a few far patches too, away from the word
    rp = np.random.default_rng(12); hits = np.zeros(sh); chips = np.zeros(sh); wob = noise(sh, px(.02), 23, 3)
    for hx, hz, hr in [(-1.55, 1.36, .017), (-1.18, 1.27, .020), (-.93, 1.44, .015), (-.42, 1.30, .021), (-.28, 1.43, .016), (-.05, 1.18, .019), (-1.36, 1.72, .017), (-.66, 1.93, .018), (-.98, 2.20, .020), (-.35, 2.26, .017), (1.92, 1.72, .021), (1.86, 1.35, .018), (2.02, 1.95, .016), (1.80, .92, .019), (-1.72, .92, .018), (-.60, .80, .020)]:
        rr_ = np.hypot(X - hx, Z - hz) * (1 + .22 * wob); chips = np.maximum(chips, np.clip((hr * 1.55 - rr_) / .004, 0, 1)); hits = np.maximum(hits, np.clip(1 - rr_ / hr, 0, 1))
    near = np.exp(-np.maximum(d, 0) / .33); tilt = rng.normal(size=(len(pts), 2)) * .035; lift = rng.uniform(0, 1, len(pts)); rel = q.reshape(*sh, 2) - pts[own]
    plate = near * (lift[own] * .0045 + (rel * tilt[own]).sum(-1) * 1.3); seam = np.minimum(1, (D[..., 1] - D[..., 0]) / .0045); crack = (1 - seam) * np.clip(near * 1.9 - .35 + .45 * rng.uniform(-1, 1, len(pts))[own], 0, 1)
    pts2 = rng.uniform([X0 - .2, Z0 - .2], [X1 + .2, Z1 + .2], (60, 2)); w2 = noise(sh, px(.2), 31, 4) * .05, noise(sh, px(.2), 32, 4) * .05; D2, I2 = cKDTree(pts2).query(np.stack([X + w2[0], Z + w2[1]], -1).reshape(-1, 2), k=2); D2 = D2.reshape(*sh, 2); long = np.clip(1 - (D2[..., 1] - D2[..., 0]) / .0055, 0, 1) * np.clip(.2 + 1.1 * np.exp(-np.maximum(d, 0) / .75) + .35 * noise(sh, px(.4), 33, 2), 0, 1)
    crack = np.maximum(crack, long); bump = noise(sh, px(.25), 9, 4) * .0016 + noise(sh, px(.03), 10, 3) * .00035
    H = -.022 + bump - plate * .62 + crack * .0012 + chips * .0035 + hits * .016
    H = np.where(bare, 0, H - 0)
    r, c, u, v = brick_of(X + warp_[0] * .06, Z + warp_[1] * .06); eu, ev = np.minimum(u, 1 - u) * (BW + MO), np.minimum(v, 1 - v) * (BH + MO); e = np.minimum(eu, ev); m = 1 - np.clip((e - MO / 2) / .005, 0, 1); chip = noise(sh, px(.05), 14, 4); m = np.maximum(m, np.clip((chip - 1.25) * 1.2, 0, 1) * .6)
    br = .0 - hashed(r, c, 1) * .006 + m * .0085 + chip * .0008 + noise(sh, px(.012), 15, 2) * .0006; H = np.where(bare, br, H); H = np.where(bare, H, H); lost = gone(r, c); keep = ~(lost & (d < .16))
    edge = np.maximum(gaussian_filter(bare.astype(float), px(.006)) * (~bare), chips * .42 * (1 - hits))
    an = np.arctan2(Z - HOLE[1], X - HOLE[0]); streak = noise((720, 4), 9, 27, 3)[((an + math.pi) / (2 * math.pi) * 719).astype(int), 1]; soot = np.clip(np.exp(-np.maximum(d, 0) / (.36 + .10 * streak)) * (1.10 + .35 * noise(sh, px(.3), 17, 4) + .22 * streak), 0, 1); soot = np.maximum(soot, np.clip(hits * 1.6, 0, 1))
    return X, Z, H, keep, dict(bare=bare.astype(float), mortar=m * bare, edge=np.clip(edge * 2.2, 0, 1), soot=soot, tone=hashed(r, c, 2), crack=crack, stain=np.clip(.5 + .33 * noise(sh, px(.7), 18, 4), 0, 1), dirt=np.clip(.5 + .33 * noise(sh, px(.09), 19, 5), 0, 1))
def cracks(px=.0013, seed=3, path='/home/user/work/shots/cracks.png'):       # fine cracks as a picture: light = open
    from PIL import Image
    xs, zs = np.arange(X0, X1, px), np.arange(Z0, Z1, px); X, Z = np.meshgrid(xs, zs, indexing='ij'); sh = X.shape; d = hole(X, Z); m = lambda v: v / px; rng = np.random.default_rng(seed + 50); w = [noise(sh, m(.09), 61 + k, 5) * .013 for k in range(2)]; out = np.zeros(sh)
    for n, seed2, width, reach, base in ((90, 1, .0022, .95, .30), (420, 2, .0016, .34, -.05)):
        r2 = np.random.default_rng(seed2 + 70); p = r2.uniform([X0 - .2, Z0 - .2], [X1 + .2, Z1 + .2], (n, 2)); D, I = cKDTree(p).query(np.stack([X + w[0] * (3 if n < 100 else 1.5), Z + w[1] * (3 if n < 100 else 1.5)], -1).reshape(-1, 2), k=2, workers=-1); D = D.reshape(*sh, 2); I = np.sort(I.reshape(*sh, 2), -1); pair = np.sin(I[..., 0] * 12.9898 + I[..., 1] * 78.233) * 43758.5453; pair -= np.floor(pair)
        amt = np.clip(base + 1.15 * np.exp(-np.maximum(d, 0) / reach) - pair * .95 + .22 * noise(sh, m(.3), 80 + n, 2), 0, 1) * (pair < .62); out = np.maximum(out, np.clip(1.25 - (D[..., 1] - D[..., 0]) / (width * (.45 + 1.1 * amt)), 0, 1) * np.clip(amt * 3, 0, 1))
    Image.fromarray((np.clip(out, 0, 1).T[::-1] * 255).astype(np.uint8)).save(path); return path
def grid(X, Z, H, keep, at, name):
    n, m = X.shape; k = keep[:-1, :-1] & keep[1:, :-1] & keep[1:, 1:] & keep[:-1, 1:]; id_ = np.arange(n * m).reshape(n, m); Q = np.stack([id_[:-1, :-1], id_[1:, :-1], id_[1:, 1:], id_[:-1, 1:]], -1)[k]; used = np.zeros(n * m, bool); used[Q] = True; rn = np.cumsum(used) - 1; Q = rn[Q]; V = np.stack([X, WY + H, Z], -1).reshape(-1, 3)[used]
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(Q.size); me.loops.foreach_set('vertex_index', Q.astype(np.int32).ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(0, Q.size, 4, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(Q), bool)); me.update(calc_edges=True); me.validate()
    for a, v in at.items(): t = me.attributes.new(a, 'FLOAT', 'POINT'); t.data.foreach_set('value', v.reshape(-1)[used].astype(np.float32))
    print(name, len(V), 'corners'); return obj(me, name)
class N:                      # short words for building a material
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.b = s.t.nodes['Principled BSDF']; s.o = s.t.nodes['Material Output']
    def n(s, k, **a): x = s.t.nodes.new('ShaderNode' + k); [setattr(x, i, v) for i, v in a.items()]; return x
    def l(s, a, b): s.t.links.new(a, b); return b
    def at(s, name): return s.n('Attribute', attribute_name=name).outputs['Fac']
    def math(s, op, a, b=0., c=None, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b) if c is None else (a, b, c)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: s.l(v, x.inputs[i])
        return x.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.n('Mix', data_type='RGBA', blend_type=mode)
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            elif isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: s.l(v, x.inputs[i])
        return x.outputs[2]
    def noise(s, scale, detail=4, rough=.55, co=None, dist=0.): x = s.n('TexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist; s.l(co or s.n('TexCoord').outputs['Object'], x.inputs['Vector']); return x.outputs['Fac']
    def ramp(s, f, lo, hi, a=0., b=1.): x = s.n('MapRange', clamp=True); x.inputs[1].default_value = lo; x.inputs[2].default_value = hi; x.inputs[3].default_value = a; x.inputs[4].default_value = b; s.l(f, x.inputs[0]); return x.outputs[0]
    def bump(s, h, dist=.001, strength=1., over=None):
        x = s.n('Bump'); x.inputs['Distance'].default_value = dist; x.inputs['Strength'].default_value = strength; s.l(h, x.inputs['Height'])
        if over: s.l(over, x.inputs['Normal'])
        return x.outputs[0]
def title_mask(path='/home/user/work/shots/title.png', px=1400):      # the word as worn paint
    from PIL import Image, ImageDraw, ImageFont
    w, hgt = TITLE[1] - TITLE[0], TITLE[3] - TITLE[2]; W, Hh = int(w * px), int(hgt * px); F = ImageFont.truetype('/home/user/work/fonts/big-shoulders-stencil-display-900.ttf', 1000); d = ImageDraw.Draw(Image.new('L', (10, 10))); gap = 34; xs = []; x = 0
    for ch in 'BREACH': bb = d.textbbox((0, 0), ch, font=F); xs.append((ch, x - bb[0])); x += bb[2] - bb[0] + gap + (-14 if ch in 'EA' else 0)
    top = min(d.textbbox((0, 0), c, font=F)[1] for c in 'BREACH'); bot = max(d.textbbox((0, 0), c, font=F)[3] for c in 'BREACH'); im = Image.new('L', (x - gap, bot - top), 0); d = ImageDraw.Draw(im); [d.text((p, -top), ch, font=F, fill=255) for ch, p in xs]; print('word', im.size, 'needs height', round(w * im.size[1] / im.size[0], 3)); im.resize((W, Hh), Image.LANCZOS).save(path); return path
def materials():
    # painted plaster: green-grey above, darker below, stains, soot, bare plaster where it broke, and the word in worn white
    p = N('plaster'); co = p.n('TexCoord').outputs['Object']; xyz = p.n('SeparateXYZ'); p.l(co, xyz.inputs[0]); fine = p.noise(9, 8, .62); grit = p.noise(140, 3, .6); c = p.mix(p.ramp(fine, .3, .7), (.088, .100, .082), (.126, .138, .112)); low = p.ramp(xyz.outputs[2], 1.170, 1.176); c = p.mix(low, p.mix(p.ramp(fine, .3, .7), (.040, .050, .044), (.056, .066, .057)), c)
    line = p.math('MULTIPLY', p.ramp(xyz.outputs[2], 1.176, 1.179), p.ramp(xyz.outputs[2], 1.196, 1.193)); c = p.mix(line, c, (.045, .04, .034)); c = p.mix(p.math('MULTIPLY', p.ramp(p.at('stain'), .45, 1.05), .5), c, (.075, .062, .042))
    tx = p.n('TexImage', image=bpy.data.images.load(title_mask()), extension='CLIP', interpolation='Cubic'); tx.image.colorspace_settings.name = 'Non-Color'; mp = p.n('CombineXYZ'); p.l(p.math('DIVIDE', p.math('SUBTRACT', xyz.outputs[0], TITLE[0]), TITLE[1] - TITLE[0]), mp.inputs[0]); p.l(p.math('DIVIDE', p.math('SUBTRACT', xyz.outputs[2], TITLE[2]), TITLE[3] - TITLE[2]), mp.inputs[1]); p.l(mp.outputs[0], tx.inputs['Vector'])
    wear = p.math('ADD', p.math('MULTIPLY', p.noise(26, 9, .68), .62), p.math('MULTIPLY', p.noise(4.5, 5, .6, dist=.4), .38)); word = p.math('MULTIPLY', tx.outputs['Color'], p.ramp(wear, .395, .435)); c = p.mix(word, c, p.mix(p.ramp(fine, .35, .65), (.70, .68, .60), (.88, .86, .78)))
    c = p.mix(p.math('MULTIPLY', p.ramp(p.at('dirt'), .45, 1.0), .30), c, (.05, .044, .034)); c = p.mix(p.at('edge'), c, (.50, .47, .41)); ck = p.n('TexImage', image=bpy.data.images.load(cracks()), extension='EXTEND', interpolation='Cubic'); ck.image.colorspace_settings.name = 'Non-Color'; mc = p.n('CombineXYZ'); p.l(p.math('DIVIDE', p.math('SUBTRACT', xyz.outputs[0], X0), X1 - X0), mc.inputs[0]); p.l(p.math('DIVIDE', p.math('SUBTRACT', xyz.outputs[2], Z0), Z1 - Z0), mc.inputs[1]); p.l(mc.outputs[0], ck.inputs['Vector']); c = p.mix(p.math('MULTIPLY', ck.outputs['Color'], .9), c, (.016, .013, .010)); c = p.mix(p.math('MULTIPLY', p.at('crack'), .55), c, (.03, .026, .02)); c = p.mix(p.math('MULTIPLY', p.at('soot'), .80), c, (.016, .013, .011), 'MIX')
    # bricks under it
    b = p.mix(p.at('tone'), (.17, .066, .042), (.30, .135, .085)); b = p.mix(p.ramp(p.noise(38, 8, .7), .35, .75), b, (.12, .052, .036)); b = p.mix(p.ramp(p.noise(12, 6, .7), .60, .74), b, (.42, .37, .31)); b = p.mix(p.at('mortar'), b, p.mix(p.ramp(grit, .3, .7), (.20, .18, .15), (.33, .30, .25))); b = p.mix(p.math('MULTIPLY', p.at('soot'), .62), b, (.02, .015, .012)); out = p.mix(p.at('bare'), c, b)
    p.l(out, p.b.inputs['Base Color']); p.l(p.ramp(p.math('SUBTRACT', fine, p.math('MULTIPLY', p.at('soot'), -.5)), .2, 1.1, .55, .95), p.b.inputs['Roughness']); bm = p.bump(p.math('ADD', p.math('MULTIPLY', grit, .5), p.math('MULTIPLY', p.noise(420, 2), .3)), .0011, 1.); bm = p.bump(word, .0007, 1., bm); bm = p.bump(p.math('SUBTRACT', 1., ck.outputs['Color']), .0022, 1., bm); p.l(bm, p.b.inputs['Normal']); p.b.inputs['Specular IOR Level'].default_value = .32
    k = N('brick'); r = k.n('ObjectInfo').outputs['Random']; g = k.mix(r, (.165, .064, .041), (.30, .135, .085)); g = k.mix(k.ramp(k.noise(38, 8, .7), .35, .75), g, (.11, .048, .034)); g = k.mix(k.ramp(k.noise(14, 6, .7), .56, .70), g, (.36, .32, .27)); g = k.mix(k.ramp(k.noise(6, 5, .6), .45, .75, 0, .6), g, (.02, .016, .013)); k.l(g, k.b.inputs['Base Color']); k.b.inputs['Roughness'].default_value = .93; k.l(k.bump(k.noise(170, 4, .65), .0016), k.b.inputs['Normal']); return p.m, k.m
def loose(mat, seed=7):        # real bricks at the hole's edge, two deep, knocked askew, some broken
    rng = np.random.default_rng(seed); out = []; protos = []
    for k in range(10):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(BW, .102, BH), verts=bm.verts)
        if k >= 5:           # broken: cut twice at a slant
            for j in range(2): no = Vector((rng.choice([-1, 1]), rng.uniform(-.9, .9), rng.uniform(-.9, .9))).normalized(); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=no * rng.uniform(.0, .055), plane_no=no, clear_outer=True); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
        me = bpy.data.meshes.new(f'b{k}'); bm.to_mesh(me); bm.free(); o = obj(me, f'b{k}'); m = o.modifiers.new('b', 'BEVEL'); m.width = .0045; m.segments = 2; m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0036; m.use_smooth_shade = True; apply_mods(o); V = np.array([v.co for v in o.data.vertices]); Nn = np.array([v.normal for v in o.data.vertices])
        f = np.zeros(len(V)); ph = rng.uniform(0, 6.28, (14, 1)); K = rng.normal(size=(14, 3)) * np.linspace(30, 260, 14)[:, None]; f = (np.sin(V @ K.T + ph.T) * np.linspace(1, .28, 14)).sum(1); o.data.vertices.foreach_set('co', (V + Nn * (f * .00042)[:, None]).ravel()); o.data.update(); o.data.materials.clear(); o.data.materials.append(mat); protos.append(o.data); bpy.data.objects.remove(o)
    rr = np.arange(int(Z0 / (BH + MO)) - 1, int(Z1 / (BH + MO)) + 1); cc = np.arange(int(X0 / (BW + MO)) - 1, int(X1 / (BW + MO)) + 2)
    for wy in range(2):
        for r in rr:
            for c in cc:
                cr = c + (.5 if wy else 0); x, z = centre(r, cr); d = float(hole(np.array(x), np.array(z)))
                if d < .02 + .07 * (float(hashed(r, cr, wy * 3)) - .5) + .02 * wy or d > .42: continue
                e = max(0, 1 - d / .13); broke = rng.uniform() < .55 * e; o = link(bpy.data.objects.new('brick', protos[rng.integers(5, 10) if broke else rng.integers(0, 5)])); o.location = (x + rng.normal() * .006 * e, WY + .052 + .115 * wy + rng.normal() * .012 * e + (.004 if d > .16 and not wy else 0), z + rng.normal() * .003 * e); o.rotation_euler = (rng.normal() * .10 * e, rng.normal() * .07 * e, rng.normal() * .13 * e); out.append(o)
                if not wy and d > .16: o.location[1] += .02
    print(len(out), 'loose bricks'); return out
def core(mat):                # mortar behind the face, so no light leaks between bricks
    X, Z = np.meshgrid(np.arange(X0, X1, .012), np.arange(Z0, Z1, .012), indexing='ij'); d = hole(X, Z) + noise(X.shape, 6, 44, 3) * .012; o = grid(X, Z, np.full(X.shape, .06) + noise(X.shape, 3, 45, 3) * .006, d > .035, {}, 'core'); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .17; m.offset = -1; o.data.materials.append(mat); return o
def wires(seed=5):
    rng = np.random.default_rng(seed); out = []; R = N('rebar'); R.b.inputs['Base Color'].default_value = (.12, .055, .03, 1); R.b.inputs['Roughness'].default_value = .8; R.b.inputs['Metallic'].default_value = .4; C = N('cable'); C.b.inputs['Base Color'].default_value = (.012, .012, .012, 1); C.b.inputs['Roughness'].default_value = .5
    edge = lambda a: np.array([HOLE[0] + math.cos(a) * HOLE[2] * float(rim(np.array([a]))[0]), HOLE[1] + math.sin(a) * HOLE[3] * float(rim(np.array([a]))[0])])
    for a, ln, turn_, y in ((2.55, .17, .35, .07), (2.80, .11, -.5, .12), (.60, .19, -.45, .08), (.28, .13, .3, .12), (3.35, .15, .4, .06), (1.25, .13, .7, .10), (-.35, .14, .2, .08)):
        p = edge(a); n = -np.array([math.cos(a), math.sin(a)]); q = np.array([n[0] * math.cos(turn_) - n[1] * math.sin(turn_), n[0] * math.sin(turn_) + n[1] * math.cos(turn_)]); P = [p - n * .10, p + n * .02, p + n * .02 + (n + q) * .5 * ln * .6, p + n * .02 + (n + q) * .25 * ln + q * ln * .75]
        o = tube([(P[0][0], WY + y, P[0][1]), (P[1][0], WY + y - .005, P[1][1]), (P[2][0], WY + y - .03, P[2][1]), (P[3][0], WY + y - .075, P[3][1])], .0055, 'rebar', 10); o.data.materials.clear(); o.data.materials.append(R.m); out.append(o)
    T_ = lambda a: edge(a) + [0, .06]
    for a, dx, ln in ((1.12, .05, .40), (1.02, .09, .56), (2.02, -.04, .30)):
        t0 = T_(a); pts = [(t0[0], t0[1], .07), (t0[0] + dx * .5, t0[1] - ln * .35, .03), (t0[0] + dx * .1, t0[1] - ln * .68, .0), (t0[0] + dx, t0[1] - ln * .92, -.01), (t0[0] + dx * 1.3, t0[1] - ln, -.02)]
        o = tube([(x, WY + y, z) for x, z, y in pts], .0042, 'cable', 10); o.data.materials.clear(); o.data.materials.append(C.m); out.append(o)
    return out
def area(name, at, to, size, power, color, spread=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = color; l.size = size[0]; l.shape = 'RECTANGLE'; l.size_y = size[1]; o = link(bpy.data.objects.new(name, l)); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    if spread: l.spread = math.radians(spread)
    o.visible_camera = False; return o
CAM = dict(z=1.345, back=4.2)
def camera(res, view=(-2.2, 2.2, .10, 2.60)):       # the window of the wall that the picture shows, seen from the player's place
    c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c)); D = CAM['back'] + WY; o.location = (0, -CAM['back'], CAM['z']); o.rotation_euler = (math.pi / 2, 0, 0); w, hgt = view[1] - view[0], view[3] - view[2]; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 * D / w; c.shift_x = (view[0] + view[1]) / 2 / w; c.shift_y = ((view[2] + view[3]) / 2 - CAM['z']) / w; s = bpy.context.scene; s.camera = o; s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100; return o
def lights(which, who='wall', at=(.62, 0)):
    W = (1, .47, .16); H = (1, .60, .28); C = (.42, .62, .82); x, y = at
    if which == 'fire': area('back', (.9, WY + 2.6, 1.5), (.9, WY, 1.2), (2.6, 2.4), 420, H)
    if which == 'fire' and who == 'wall': area('rake', (.36, WY - .30, .95), (-1.2, WY, 1.8), (.25, .5), 30, W); area('low', (1.5, WY - .5, .1), (.6, WY, 1.2), (.6, .3), 16, W)
    if which == 'fire' and who == 'man': area('rimL', (x - .95, y + 1.0, 2.25), (x, y, 1.45), (.5, .5), 130, H); area('rimR', (x + 1.15, y + 1.0, 1.9), (x, y, 1.35), (.4, .8), 80, H); area('top', (x + .1, y + .9, 2.9), (x, y, 1.7), (.6, .4), 60, H); area('under', (x, y + .9, .15), (x, y, .9), (.8, .3), 22, W)
    if which == 'fill' and who == 'wall': area('cool', (-2.2, -2.8, 2.7), (-.5, WY, 1.5), (1.6, 1.2), 125, C)
    if which == 'fill' and who == 'man': area('key', (x - 1.5, y - 2.6, 2.6), (x, y, 1.45), (.7, .7), 60, C); area('cool', (-2.2, -2.8, 2.7), (-.5, WY, 1.5), (1.6, 1.2), 60, C)
def black():
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)
def to_npy(path):
    i = bpy.data.images.load(path); a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); np.save(path[:-4] + '.npy', a.reshape(i.size[1], i.size[0], 4)[::-1].astype(np.float16)); print('kept', i.size[:])
def render(path, spp, exr=False, clear=True):
    s = bpy.context.scene; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.render.film_transparent = clear; s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.sample_clamp_indirect = 4; s.view_settings.view_transform = 'Standard' if exr else 'AgX'; s.view_settings.look = 'None' if exr else 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'OPEN_EXR' if exr else 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print('rendered', path, round(time.time() - t), 's'); exr and to_npy(path)
def wall(step=.004):
    pm, bm_ = materials(); X, Z, H, keep, at = face(step); o = grid(X, Z, H, keep, at, 'face'); o.data.materials.append(pm); L = loose(bm_); c = core(bm_); return [o, c, *L, *wires()]
def backdrop(strength=1.):      # the burning city outside, out of focus
    from PIL import Image
    a = np.asarray(Image.open(OUT + '/city.png').convert('RGB')).astype(np.float32) / 255; a = np.stack([gaussian_filter(a[..., i], 3.2) for i in range(3)], -1); h_, w_ = a.shape[:2]; im = bpy.data.images.new('cityblur', w_, h_, float_buffer=True); im.pixels.foreach_set(np.concatenate([a[::-1], np.ones((h_, w_, 1), np.float32)], -1).astype(np.float32).ravel())
    m = bpy.data.materials.new('city'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); x = t.nodes.new('ShaderNodeTexImage'); x.image = im; e.inputs['Strength'].default_value = strength; o_ = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(x.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs[0], o_.inputs[0])
    y = WY + 3.4; w = 5.2; me = bpy.data.meshes.new('city'); me.from_pydata([(.95 - w / 2, y, -.85), (.95 + w / 2, y, -.85), (.95 + w / 2, y, -.85 + w), (.95 - w / 2, y, -.85 + w)], [], [(0, 1, 2, 3)]); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); o = obj(me, 'city'); o.data.materials.append(m); o.visible_diffuse = o.visible_glossy = False; return o
def man(X=.585, Y=-.35, yaw=-.34, look=.30, level='2d'):       # the soldier in his place
    import soldier as S
    R, t = S.stance(); old = set(bpy.data.objects); S.rifle(R, t); gl, wl, wr = S.hands(R, t); S.pose_body(R, t, wl, wr)
    for w in ('shirt', 'pants'): z = np.load(OUT + f'/op_{w}{level}.npz'); o = S.add(w, z['V'], [tuple(f) for f in z['F']]); o.data.materials.clear(); o.data.materials.append(mat_slot('cloth'))
    S.carrier(); S.torso(); S.belt(); mid = set(bpy.data.objects); S.scarf(); sc = set(bpy.data.objects) - mid; S.helmet(); S.headset(); S.goggles(); S.mask(); head = set(bpy.data.objects) - mid - sc; S.materials()
    piv = Vector((0, -.03, 1.585)); H_ = Matrix.Translation(piv) @ Matrix.Rotation(look, 4, 'Z') @ Matrix.Rotation(.10, 4, 'X') @ Matrix.Scale(.94, 4) @ Matrix.Translation(-piv)
    for o in head: o.matrix_world = H_ @ o.matrix_world
    M = Matrix.Translation((X, Y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
    for o in set(bpy.data.objects) - old: o.matrix_world = M @ o.matrix_world
    return set(bpy.data.objects) - old
if __name__ == '__main__':       # breachwall.py wall|man fire|fill width samples
    who, which, wide, spp = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); reset(); black(); s = bpy.context.scene
    if who == 'wall': wall(.004 if wide > 2000 else .007)
    else:
        man(); s.render.film_transparent = True
        for m in bpy.data.materials:
            if m.name.startswith('lens') and which == 'fire' and m.node_tree: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    lights(which, who, (.585, -.35)); camera((wide, round(wide * 2.5 / 4.4)))
    if who == 'man': b = s.render; b.use_border = b.use_crop_to_border = True; b.border_min_x, b.border_max_x, b.border_min_y, b.border_max_y = .50, .82, 0, .86
    render(f'/home/user/work/shots/k_{who}_{which}.exr', spp, exr=True)

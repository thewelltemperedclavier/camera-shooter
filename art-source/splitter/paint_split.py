# Worn paint and markings for the splitter, on one sheet. python paint_split.py <size> <quality>
import sys; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/split')
from paint import *; import paint as pt; from splitter import *
from PIL import Image, ImageDraw, ImageFont
W, H, Q = 360, 180, 10      # the markings, laid out by how far round the roll and how far to the side, in degrees
def marks():
    ch = [Image.new('L', (W * Q, H * Q)) for _ in range(3)]; d = [ImageDraw.Draw(c) for c in ch]; X, Y = (lambda a: (a + W / 2) * Q), (lambda b: (H / 2 - b) * Q); f = lambda s, k='700': ImageFont.truetype(f'/home/user/work/art/font-{k}.ttf', s)
    for s in (-1, 1):
        for i in range(9): a = -31 + i * 7.6; d[1].polygon([(X(a), Y(s * 48.5)), (X(a + 4), Y(s * 48.5)), (X(a + 9.5), Y(s * 59)), (X(a + 5.5), Y(s * 59))], fill=255)      # stripes on the shoulders
        d[0].line([X(-23), Y(s * 46.9), X(23), Y(s * 46.9)], 255, 7)
        for a0, a1 in ((-52, -33), (33, 52)):
            m = (a0 + a1) / 2; d[1].rectangle([X(a0), min(Y(s * 31), Y(s * 33)), X(a1), max(Y(s * 31), Y(s * 33))], fill=255)
            t = Image.new('L', (400, 200)); ImageDraw.Draw(t).text((200, 100), 'S-3' if s * m > 0 else '03', 255, f(82), 'mm'); t = t.crop(t.getbbox()); t = t if s > 0 else t.rotate(180); ch[0].paste(t, (int(X(m) - t.size[0] / 2), int(Y(s * 39.5) - t.size[1] / 2)))
        for i in range(3): d[1].rectangle([X(-180 + i * 120 + 8), min(Y(s * 62), Y(s * 68.5)), X(-180 + i * 120 + 42), max(Y(s * 62), Y(s * 68.5))], fill=255)      # round the hubs, so that they can be seen turning
        for i in range(36): d[0].rectangle([X(-180 + i * 10 - .5), min(Y(s * 66.6), Y(s * 68)), X(-180 + i * 10 + .5), max(Y(s * 66.6), Y(s * 68))], fill=230)
    for m in (-37.75, 37.75): d[0].rectangle([X(m - 1.2), Y(6), X(m + 1.2), Y(-6)], fill=255)
    Image.merge('RGB', ch).save(OUT + '/marks_s.png')
def mk(g, P, geo):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; turn = g.m('ARCTAN2', z, g.m('MULTIPLY', y, -1.)); side = g.m('ARCTAN2', x, g.m('SQRT', g.m('ADD', g.m('MULTIPLY', y, y), g.m('MULTIPLY', z, z)))); t = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: g.m('MULTIPLY_ADD', turn, 1 / (2 * math.pi), .5), 1: g.m('MULTIPLY_ADD', side, 1 / math.pi, .5)}).outputs[0]}, extension='CLIP'); t.image = image(OUT + '/marks_s.png'); c = g.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs
    return dict(white=c[0], accent=c[1], engrave=0.)
def colours():
    s = dict(grain=(420, .01), bumpdist=.0016, dirt=(.03, .025, .02)); q = lambda n, *a, **k: paint(MATS[n], *a, **{**s, **k}) if n in MATS else None
    q('plate', (.112, .108, .098), .0, .5, .95, (.36, .35, .34), marks=mk, edge=.004, vary=.2, dirt_amt=.9, scratches=1.); q('shell', (.205, .205, .20), .0, .46, .85, (.4, .4, .41), marks=mk, edge=.004, vary=.18, dirt_amt=.8, scratches=1.); q('hull', (.020, .0215, .0245), .45, .44, .65, (.3, .3, .31), edge=.004, dirt_amt=.45); q('black', (.013, .013, .014), .2, .58, .7, (.24, .24, .25), edge=.004, dirt_amt=.5, scratches=.8)
    q('gunmetal', (.075, .078, .085), .9, .34, .5, (.5, .5, .51), edge=.003, dirt_amt=.55); q('steel', (.33, .33, .34), 1., .3, .3, (.55, .55, .56), edge=.002, dirt_amt=.5)
if __name__ == '__main__':
    size, k = int(sys.argv[1]), float(sys.argv[2]); marks(); reset(); pt.AOS[0] = .13; pt.CHIP[:] = [.655, .74]; n0 = pt.Graph.noise; pt.Graph.noise = lambda s, vec, scale, detail=4, rough=.55, dist=0.0: n0(s, vec, scale * (1 if scale > 200 else 9), detail, rough, dist)
    l = lobe(); c, g = core(); colours(); c.location = (3, 0, 0); bpy.context.view_layer.update(); who = {l.data.name: 'lobe', c.data.name: 'core'}; now = ['']; u0 = pt.mesh_linked_uv_islands
    def islands(me): now[0] = who.get(me.name, ''); return u0(me)
    pt.mesh_linked_uv_islands = islands
    unwrap([l, c], lambda p, n: ((1.12 if p.length > .243 and n.dot(p.normalized()) > -.2 else .5) if now[0] == 'lobe' else (1. if p.y < -.13 else .85 if abs(p.x) > .19 else .55)), margin=.002)
    bake([l, c], 'splitter', size, [max(1, int(m * k)) for m in (12, 24, 12)]); mode('lit', None); g.location = c.location; bpy.ops.wm.save_as_mainfile(filepath=OUT + '/splitter.blend'); print('done')

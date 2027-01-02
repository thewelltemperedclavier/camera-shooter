# Worn paint and markings for the bulwark, the bomber and its bombs, on one sheet.  python paint_mach.py <size> <quality>
import sys; sys.path.insert(0, '/home/user/work/art'); sys.path.insert(0, '/home/user/work/art/mach')
from paint import *; import paint as pt; from machines import *
from PIL import Image, ImageDraw, ImageFont
font = lambda s, k='700': ImageFont.truetype(f'/home/user/work/art/font-{k}.ttf', s)
def sheet(n): ch = [Image.new('L', (2400, 1600)) for _ in range(3)]; return ch, [ImageDraw.Draw(c) for c in ch]
def write(c, text, x, y, size, turn=0, flip=False, fill=255): t = Image.new('L', (900, 400)); ImageDraw.Draw(t).text((450, 200), text, fill, font(size), 'mm'); t = t.crop(t.getbbox()); t = t.transpose(Image.FLIP_TOP_BOTTOM) if flip else t; t = t.rotate(turn, expand=True); c.paste(255, (int(x - t.size[0] / 2), int(y - t.size[1] / 2)), t)
# The bomber from above and from below: 1.2 m across and .8 m deep. Red: bone white, green: black.
def bomber_marks(below):
    ch, d = sheet(0); X, Y = (lambda x: (x + .6) * 2000), (lambda y: (.4 - y) * 2000); pol = lambda k, P, f=255: d[k].polygon([(X(x), Y(y)) for x, y in P], fill=f); line = lambda k, P, w: d[k].line([(X(x), Y(y)) for x, y in P], 255, w)
    for s in (-1, 1):
        for i in range(7): a = .098 + i * .030; pol(1, [(s * a, -.232), (s * (a + .0145), -.232), (s * (a + .0145 + .052), -.118), (s * (a + .052), -.118)])      # stripes along the front of the wing
        line(1, [(s * .10, -.114), (s * .262, -.114), (s * .288, -.146)], 7); line(1, [(s * .31, -.108), (s * .425, -.012), (s * .498, .088)], 6)
        pol(1, [(s * .300, .136), (s * .184, .208), (s * .100, .224), (s * .100, .196), (s * .178, .180), (s * .282, .122)])
        write(ch[1], '07', X(s * .408), Y(-.040 if not below else -.020), 118, turn=-s * 33 if not below else s * 33, flip=below); write(ch[1], 'NO STEP', X(s * .163), Y(.132), 44, flip=below)
        for i in range(4): pol(1, [(s * (.430 + i * .026), .112), (s * (.441 + i * .026), .112), (s * (.455 + i * .026), .150), (s * (.444 + i * .026), .150)])
    if not below:
        pol(1, [(0, -.345), (.062, -.262), (.062, -.222), (0, -.305), (-.062, -.222), (-.062, -.262)]); pol(1, [(0, -.285), (.062, -.202), (.062, -.187), (0, -.270), (-.062, -.187), (-.062, -.202)]); write(ch[1], '07', X(0), Y(-.145), 150); line(1, [(-.060, -.082), (.060, -.082)], 9); line(1, [(-.060, -.070), (.060, -.070)], 4)
        for i in range(5): write(ch[1], '✕' if False else 'X', X(-.046 + i * .023), Y(-.050), 40)
    Image.merge('RGB', ch).save(f'{OUT}/marks_bomber{int(below)}.png')
# The bulwark: its cheeks from the side (.4 m wide, .267 m high) and its brow from above (the same), one over the other. Red: dark, green: orange
def bulwark_marks():
    ch, d = sheet(0); k = 6000; X, Y = (lambda x: (x + .2) * k), (lambda y, top: (.1333 - y) * k * .5 + (0 if top else 800)); k_ = k * .5
    def rect(c, x0, y0, x1, y1, top): d[c].rectangle([X(x0), Y(y1, top), X(x1), Y(y0, top)], fill=255)
    def text(c, t, x, y, size, top): q = Image.new('L', (1800, 800)); ImageDraw.Draw(q).text((900, 400), t, 255, font(size), 'mm'); q = q.crop(q.getbbox()); q = q.resize((q.size[0], max(1, q.size[1] // 2)), Image.LANCZOS); ch[c].paste(255, (int(X(x) - q.size[0] / 2), int(Y(y, top) - q.size[1] / 2)), q)
    text(0, 'BW 12', .035, .033, 190, True); rect(1, -.150, -.047, -.118, .047, True); rect(0, -.113, -.048, -.109, .048, True); rect(0, .020, -.040, .078, -.036, True)
    for i in range(3): rect(1, .084 + i * .013, -.030, .091 + i * .013, .030, True)
    text(0, '12', 0, -.075, 420, False); rect(1, -.062, -.048, -.034, .060, False); rect(1, .034, -.048, .062, .060, False); rect(0, -.0300, -.048, -.0275, .060, False); rect(0, .0275, -.048, .0300, .060, False); text(0, 'KEEP CLEAR', 0, -.114, 100, False)
    Image.merge('RGB', ch).save(f'{OUT}/marks_bulwark.png')
def look_up(g, name, u, v): t = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: u, 1: v}).outputs[0]}, extension='CLIP'); t.image = image(f'{OUT}/{name}.png'); return g.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs
def mk2(g, P, geo):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; nz = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]; u, v = g.m('MULTIPLY_ADD', x, 1 / 1.2, .5), g.m('MULTIPLY_ADD', y, 1 / .8, .5); a, b = look_up(g, 'marks_bomber0', u, v), look_up(g, 'marks_bomber1', u, v); up, down = g.ramp(nz, .3, .5), g.ramp(nz, -.5, -.3, 1., 0.); mix = lambda i: g.m('ADD', g.m('MULTIPLY', a[i], up), g.m('MULTIPLY', b[i], down))
    return dict(white=mix(0), accent=mix(1), engrave=0.)
def mk1(g, P, geo):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; n = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs; side = g.m('SIGN', x); u = g.m('MULTIPLY_ADD', g.m('MULTIPLY', y, side), 2.5, .5); v = g.m('MULTIPLY_ADD', z, 1 / .2667 * .5, .75); a = look_up(g, 'marks_bulwark', u, v); b = look_up(g, 'marks_bulwark', g.m('MULTIPLY_ADD', x, 2.5, .5), g.m('MULTIPLY_ADD', y, 1 / .2667 * .5, .25))
    far = g.m('GREATER_THAN', g.m('ABSOLUTE', x), .13); k = g.m('MULTIPLY', g.ramp(g.m('ABSOLUTE', n[0]), .6, .8), far); t = g.m('MULTIPLY', g.ramp(n[2], .5, .7), g.m('GREATER_THAN', z, .12)); near = g.m('LESS_THAN', g.m('ABSOLUTE', x), .18); mix = lambda i: g.m('MULTIPLY', g.m('ADD', g.m('MULTIPLY', a[i], k), g.m('MULTIPLY', b[i], t)), near)
    return dict(white=mix(0), accent=mix(1), engrave=0.)
def stripes(g, P, geo): x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; return dict(white=0., engrave=0., accent=g.m('GREATER_THAN', g.m('SINE', g.m('MULTIPLY', g.m('ADD', g.m('ADD', x, y), z), 190.)), 0.))
def colours():
    s = dict(grain=(420, .01), bumpdist=.0016, dirt=(.03, .025, .02)); q = lambda n, *a, **k: paint(MATS[n], *a, **{**s, **k}) if n in MATS else None
    q('plate', (.290, .282, .258), .0, .43, .8, (.13, .13, .135), bare_metal=.5, marks=mk1, edge=.004, vary=.14, dirt_amt=.85, scratches=.9, white=(.028, .029, .031), accent=(.66, .135, .018)); q('plate2', (.335, .190, .026), .0, .45, .9, (.34, .33, .32), marks=mk2, edge=.004, vary=.2, dirt_amt=.95, scratches=1., accent=(.014, .014, .015)); q('bay', (.335, .190, .026), .0, .5, .9, (.34, .33, .32), marks=stripes, edge=.003, accent=(.012, .012, .013))
    q('hull', (.0235, .0255, .0295), .45, .43, .6, (.3, .3, .31), edge=.004, dirt_amt=.45); q('black', (.012, .012, .013), .2, .58, .6, (.24, .24, .25), edge=.003, dirt_amt=.5, scratches=.8); q('gunmetal', (.075, .078, .085), .9, .34, .5, (.5, .5, .51), edge=.003, dirt_amt=.5); q('steel', (.33, .33, .34), 1., .3, .3, (.55, .55, .56), edge=.002, dirt_amt=.5)
    q('accent', (.66, .135, .018), .0, .45, .8, (.34, .33, .32), edge=.003, dirt_amt=.6); q('casing', (.030, .032, .034), .6, .38, .7, (.34, .34, .35), edge=.004, dirt_amt=.5, scratches=1.); q('visor', (.004, .004, .005), .0, .09, .05, (.02, .02, .02), edge=.001, dirt_amt=.15, scratches=.2)
if __name__ == '__main__':
    size, k = int(sys.argv[1]), float(sys.argv[2]); bulwark_marks(); bomber_marks(False); bomber_marks(True); reset(); pt.AOS[0] = .13; pt.CHIP[:] = [.655, .74]; n0 = pt.Graph.noise; pt.Graph.noise = lambda s, vec, scale, detail=4, rough=.55, dist=0.0: n0(s, vec, scale * (1 if scale > 200 else 9), detail, rough, dist)
    Q = {**bulwark(), **bomber(), **bomb()}; colours(); names = ['hull', 'arm', 'fan', 'wing', 'claw', 'bomb']; objs = [Q[n] for n in names]
    for i, n in enumerate(names): Q[n].location = (i * 3, 0, 0)
    bpy.context.view_layer.update(); who = {Q[n].data.name: n for n in names}; now = ['']; u0 = pt.mesh_linked_uv_islands
    def islands(me): now[0] = who.get(me.name, ''); return u0(me)
    pt.mesh_linked_uv_islands = islands
    def worth(p, n):      # how large each part is painted: what the player sees from the front and from below counts most
        w = now[0]
        if w == 'hull': return 1.1 if p.y < -.05 and n.y < .2 else .55 if p.y > .12 or n.y > .6 else .85
        if w == 'arm': return .8 if n.y < .5 else .6
        if w == 'fan': return .5
        if w == 'wing': return .55 if n.y > .6 or (abs(p.x) < .13 and p.y > .1) else 1. if n.z > .5 or n.y < -.4 else .9
        return .75 if w == 'bomb' else .5
    unwrap(objs, worth, margin=.0022); bake(objs, 'mach', size, [max(1, int(m * k)) for m in (12, 24, 12)]); mode('lit', None)
    for n in names: Q[n].location = (0, 0, 0)
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/mach.blend'); print('done')

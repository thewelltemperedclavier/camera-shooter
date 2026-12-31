# Worn paint and markings for the machines in foes.py, all on one sheet. python paint_foes.py <size> <quality> [look]
import sys; from paint import *; import foes, paint as pt
from PIL import Image, ImageDraw, ImageFont
W, H, PX = 3.2, 2.0, 640             # everything seen from above, laid out side by side: see AT
AT = dict(dart=(-1.3, .55), crawler=(-1.25, -.35), heavy=(.35, 0.))
def marks():
    w, h = int(W * PX), int(H * PX); ch = [Image.new('L', (w, h)) for _ in range(2)]; d = [ImageDraw.Draw(c) for c in ch]; f = lambda s, k='700': ImageFont.truetype(f'/home/user/work/art/font-{k}.ttf', s)
    def bar(x0, y0, x1, y1): d[1].rectangle([min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)], fill=255)
    def at(k): ox, oy = AT[k]; return (lambda x: (x + ox + W / 2) * PX), (lambda y: (H / 2 - (y + oy)) * PX)
    X, Y = at('heavy'); r = (foes.FR + .045) * PX
    for s in (-1, 1):
        cx, cy = X(s * foes.FAN[0]), Y(foes.FAN[1])
        for k in range(9): a = (180 if s < 0 else 0) - 58 + k * 13.4; d[1].arc([cx - r, cy - r, cx + r, cy + r], a, a + 7, 255, 26)
        for k in range(36): t = k / 36 * 2 * math.pi; d[0].line([cx + math.cos(t) * r * .92, cy + math.sin(t) * r * .92, cx + math.cos(t) * r * .95, cy + math.sin(t) * r * .95], 210, 2)
        t = Image.new('L', (300, 150)); ImageDraw.Draw(t).text((150, 75), 'R4' if s > 0 else 'L4', 255, f(64), 'mm'); t = t.rotate(180); ch[0].paste(t.crop(t.getbbox()), (int(X(s * .33) - 26), int(Y(.06) - 24)))
        bar(X(s * .33 - .125), Y(-.19), X(s * .33 + .125), Y(-.215))
    t = Image.new('L', (400, 160)); ImageDraw.Draw(t).text((200, 80), '31', 255, f(120), 'mm'); t = t.rotate(180); t = t.crop(t.getbbox()); ch[0].paste(t, (int(X(0) - t.size[0] / 2), int(Y(-.36))))
    for i in range(5): d[1].polygon([(X(-.2 + i * .09), Y(-.56)), (X(-.155 + i * .09), Y(-.56)), (X(-.125 + i * .09), Y(-.485)), (X(-.17 + i * .09), Y(-.485))], fill=255)
    X, Y = at('crawler'); bar(X(-.012), Y(.31), X(.012), Y(-.05)); bar(X(-.08), Y(-.205), X(.08), Y(-.222)); t = Image.new('L', (200, 90)); ImageDraw.Draw(t).text((100, 45), 'C-12', 255, f(26), 'mm'); t = t.rotate(180); t = t.crop(t.getbbox()); ch[0].paste(t, (int(X(.05)), int(Y(.0))))
    X, Y = at('dart'); bar(X(-.06), Y(-.19), X(.06), Y(-.165))
    Image.merge('RGB', (ch[0], ch[1], Image.new('L', (w, h)))).save(OUT + '/marks_f.png')
def mk(g, P, geo):
    # objects are moved to their place on the sheet, so markings use places in the world
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Position']}).outputs; nz = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]; t = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: g.ramp(x, -W / 2, W / 2), 1: g.ramp(y, -H / 2, H / 2)}).outputs[0]}, extension='CLIP'); t.image = image(OUT + '/marks_f.png'); c = g.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs; m = g.ramp(nz, .25, .45); return dict(white=g.m('MULTIPLY', c[0], m), accent=g.m('MULTIPLY', c[1], g.ramp(nz, .0, .15)), engrave=0.)
def colours():
    s = dict(grain=(420, .01), bumpdist=.0016, dirt=(.03, .025, .02)); q = lambda n, *a, **k: paint(MATS[n], *a, **{**s, **k}) if n in MATS else None
    q('plate', (.150, .132, .098), .0, .5, .85, (.36, .35, .34), marks=mk, edge=.004, vary=.2, dirt_amt=.85, scratches=1.); q('shell', (.185, .195, .205), .0, .46, .75, (.4, .4, .41), marks=mk, edge=.003, vary=.16, dirt_amt=.7, scratches=.9); q('hull', (.020, .0215, .0245), .45, .44, .65, (.3, .3, .31), edge=.004, dirt_amt=.45); q('black', (.011, .011, .012), .2, .55, .5, (.22, .22, .23), edge=.003, dirt_amt=.3)
    q('gunmetal', (.075, .078, .085), .9, .34, .5, (.5, .5, .51), edge=.003, dirt_amt=.55); q('steel', (.33, .33, .34), 1., .3, .3, (.55, .55, .56), edge=.002, dirt_amt=.5); q('visor', (.004, .004, .005), .0, .07, 0., scratches=.25, dirt_amt=.1); q('rubber', (.012, .012, .0125), .0, .8, .0, dirt_amt=.3, scratches=0.); q('accent', (.7, .13, .015), .0, .5, .5, edge=.003, dirt_amt=.6)
SOLID = ['dart', 'crawler', 'femur', 'tibia', 'heavy', 'shieldl', 'shieldr', 'gun']; LIT = ['dartglow', 'darteye', 'crawlerglow', 'crawlereye', 'heavyglow', 'core']
WHERE = {**{k: AT['dart'] for k in ('dart', 'dartglow', 'darteye')}, **{k: AT['crawler'] for k in ('crawler', 'crawlerglow', 'crawlereye')}, **{k: AT['heavy'] for k in ('heavy', 'heavyglow', 'core', 'shieldl', 'shieldr')}, 'femur': (-.75, 5), 'tibia': (-.6, 5), 'gun': (0, 7)}
if __name__ == '__main__':
    size, k = int(sys.argv[1]), float(sys.argv[2]); marks(); reset(); pt.AOS[0] = .16; pt.CHIP[:] = [.655, .74]; n0 = pt.Graph.noise; pt.Graph.noise = lambda s, vec, scale, detail=4, rough=.55, dist=0.0: n0(s, vec, scale * (1 if scale > 200 else 9), detail, rough, dist)
    P = foes.build_all(); colours()
    for n, o in P.items(): o.location = (*WHERE[n], 0)
    bpy.context.view_layer.update(); src = [P[n] for n in SOLID]; for_ = {o.data.name: n for n, o in P.items()}
    # more of the sheet for what the player sees: fronts, tops, and the small machines that come close
    big = {'dart': 1.15, 'crawler': 1.35, 'femur': 1.25, 'tibia': 1.25, 'heavy': .82, 'shieldl': 1.1, 'shieldr': 1.1, 'gun': .8}
    u0 = pt.mesh_linked_uv_islands; now = ['']
    def islands(me): now[0] = for_.get(me.name, ''); return u0(me)
    pt.mesh_linked_uv_islands = islands; unwrap(src, lambda c, n: big.get(now[0], 1.) * (1.35 if n.y < -.3 else 1.1 if n.z > .3 else .85 if n.y < .5 else .55), margin=.0018)
    if len(sys.argv) <= 3: bake(src, 'foes', size, [max(1, int(m * k)) for m in (12, 24, 12)])
    mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/foes.blend')

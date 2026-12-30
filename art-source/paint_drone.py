import sys; from paint import *; import drone
from PIL import Image, ImageDraw, ImageFont
W, H, PX = 1.84, 1.6, 1100          # seen from above: x -.92...92, y -.8...8
def top_marks():
    w, h = int(W * PX), int(H * PX); ch = [Image.new('L', (w, h)) for _ in range(2)]; d = [ImageDraw.Draw(c) for c in ch]; X = lambda x: (x + W / 2) * PX; Y = lambda y: (H / 2 - y) * PX      # drawn so that the drone's front is up when read from the front
    f = lambda s, k='700': ImageFont.truetype(f'/home/user/work/art/font-{k}.ttf', s)
    for sx, sy, _ in drone.DUCT:
        cx, cy = X(sx), Y(sy); r = (drone.R + .04) * PX; a0 = math.degrees(math.atan2(-sy, sx)); 
        if sy < 0:
            for k in range(6): d[1].arc([cx - r, cy - r, cx + r, cy + r], a0 - 33 + k * 12, a0 - 33 + k * 12 + 6.5, 255, 60)
        else: d[1].arc([cx - r, cy - r, cx + r, cy + r], a0 - 14, a0 + 14, 255, 60)
        for k in range(24): t = k / 24 * 2 * math.pi; d[0].line([cx + math.cos(t) * r * .93, cy + math.sin(t) * r * .93, cx + math.cos(t) * r * .965, cy + math.sin(t) * r * .965], 200, 3)
    d[1].rectangle([X(-.115), Y(-.31), X(.115), Y(-.36)], fill=255); d[1].rectangle([X(-.115), Y(-.285), X(.115), Y(-.295)], fill=255)
    t = Image.new('L', (400, 160)); ImageDraw.Draw(t).text((200, 80), '07', 255, f(130), 'mm'); ch[0].paste(t.crop(t.getbbox()), (int(X(-.055)), int(Y(-.05))))
    d[0].text((X(0), Y(-.225)), 'HORNET', 255, f(38, '600'), 'mm'); d[0].text((X(.158), Y(-.2)), 'NO STEP', 230, f(22, '600'), 'mm'); d[0].text((X(0), Y(.13)), 'UNIT 07-3', 230, f(20, '600'), 'mm'); d[1].rectangle([X(-.075), Y(.47), X(.075), Y(.44)], fill=255)
    im = Image.merge('RGB', (ch[0], ch[1], Image.new('L', (w, h)))); im.save(OUT + '/marks_d.png')
def mk(g, P, geo):
    x, y, z = g.n('ShaderNodeSeparateXYZ', {0: P}).outputs; nz = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]; t = g.n('ShaderNodeTexImage', {'Vector': g.n('ShaderNodeCombineXYZ', {0: g.ramp(x, -W / 2, W / 2), 1: g.ramp(y, -H / 2, H / 2)}).outputs[0]}, extension='CLIP'); t.image = image(OUT + '/marks_d.png'); c = g.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs; m = g.ramp(nz, .25, .45); return dict(white=g.m('MULTIPLY', c[0], m), accent=g.m('MULTIPLY', c[1], g.ramp(nz, .0, .15)), engrave=0.)
def colours():
    s = dict(grain=(420, .01), bumpdist=.0016, dirt=(.03, .025, .02)); S = 11.        # the noise was tuned for rifle units, so scale it to metres
    q = lambda n, *a, **k: paint(MATS[n], *a, **{**s, **k}) if n in MATS else None
    q('shell', (.185, .195, .205), .0, .46, .75, (.4, .4, .41), marks=mk, edge=.0035, vary=.16, dirt_amt=.7, scratches=.9); q('hull', (.022, .0235, .0265), .4, .46, .6, (.3, .3, .31), edge=.0035, dirt_amt=.4); q('black', (.011, .011, .012), .2, .55, .5, (.22, .22, .23), edge=.003, dirt_amt=.3)
    q('gunmetal', (.075, .078, .085), .9, .34, .45, (.5, .5, .51), edge=.003, dirt_amt=.5); q('steel', (.33, .33, .34), 1., .3, .3, (.55, .55, .56), edge=.002); q('visor', (.004, .004, .005), .0, .07, 0., scratches=.25, dirt_amt=.1); q('rubber', (.012, .012, .0125), .0, .8, .0, dirt_amt=.3, scratches=0.); q('accent', (.7, .13, .015), .0, .5, .3, edge=.002)
if __name__ == '__main__':
    size, k = int(sys.argv[1]), float(sys.argv[2]); top_marks(); reset(); import paint as pt; pt.AOS[0] = .13; pt.CHIP[:] = [.655, .74]
    # paint() works in rifle-sized units; feed it coordinates scaled up from metres
    n0 = pt.Graph.noise; pt.Graph.noise = lambda s, vec, scale, detail=4, rough=.55, dist=0.0: n0(s, vec, scale * (1 if scale > 200 else 11), detail, rough, dist)
    P = drone.build(); 
    import types
    src = [P['body'], P['arm0'], P['arm1'], P['arm2'], P['arm3'], P['rotor']]; colours()
    for q in ('eye', 'glow'): pass
    P['rotor'].location = (0, 0, 3); bpy.context.view_layer.update()
    unwrap(src, lambda c, n: 1.5 if n.y < -.3 else 1.2 if n.z > .3 else .9 if n.y < .5 else .6, margin=.002)
    if len(sys.argv) > 3: mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/drone.blend'); sys.exit()
    bake(src, 'drone', size, [max(1, int(m * k)) for m in (12, 24, 12)]); mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/drone.blend')

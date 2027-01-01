# What the dead leave behind: a stim shot, "×2", a red-hot round, a missile, a coin and boards nailed together. All of them share one sheet.
# python drops.py <size> <quality>     and then python packdrops.py
import sys; sys.path[:0] = ['/home/user/work/art', '/home/user/work/art/btn']
import kit; lathe0, round0 = kit.lathe, kit.round_
kit.round_ = lambda o, width=.02, seg=2, angle=30: round0(o, width, 1, angle)      # for the phone: fewer corners than in the pictures
import things, gear; from gear import *; import paint as pt
CAP = [32]
def lathe(profile, at, axis='y', mat='metal', seg=36, **k): return lathe0(profile, at, axis, mat, min(seg, CAP[0]), **k)
things.lathe = gear.lathe = lathe; fine0 = gear.fine; gear.fine = lambda o, most=.05: fine0(o, .3); glow = ('fluid', 'hot')
def words(t, font, size, at, mat, up=.03, bevel=.02, off=0., spacing=1.):      # as in gear.py, with few corners
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = bpy.data.fonts.load(FONT + font); c.size = size; c.extrude = up; c.offset = off; c.bevel_depth = min(bevel, up * .5); c.bevel_resolution = 0; c.resolution_u = 3; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.space_character = spacing
    o = link(bpy.data.objects.new('t', c)); select(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.view_layer.objects.active; o.data.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); setmat(o, mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=.004); bm.to_mesh(o.data); bm.free(); return smooth(place(o, at), 35)
gear.words = words
def drop_(*names):      # leaves these out
    for o in list(bpy.data.objects):
        if o.data.materials and o.data.materials[0].name in names or o.name in names: bpy.data.objects.remove(o, do_unlink=True)
def twice():
    layer = lambda size, off, up, mat, x: words('×2', 'big-shoulders-stencil-display-900.ttf', size, (x, 0, 0), mat, up, .035, off, 1.06)
    layer(3., .075, .2, 'dark_', -.03); layer(3., -.012, .3, 'shine_', 0)
def hot():
    o = new(cartridge); [bpy.data.objects.remove(x, do_unlink=True) for x in o[1:]]; lathe([(2.84, .30), (2.84, .345), (3.02, .348), (3.06, .32), (3.06, .29)], (0, 0, 0), 'y', 'gunmetal', 56)
    lathe([(2.9, .28), (3.12, .296), (3.3, .292), (3.56, .262), (3.82, .2), (3.98, .14), (4.1, .085), (4.17, .04), (4.19, 0)], (0, 0, 0), 'y', 'hot', 56)
def coin2():
    for side in (0, 180):
        def half():
            e = lathe0([(0, 1.), (.10, 1.), (.15, .955), (.15, .85), (.125, .815), (.04, .79), (.04, .70)], (0, 0, 0), 'x', 'shine_', 96)
            for i, v in enumerate(e.data.vertices):
                r = math.hypot(v.co.y, v.co.z)
                if r > .985: k = 1 - .034 * (round(math.atan2(v.co.z, v.co.y) / (2 * math.pi / 96)) % 2); v.co.y *= k; v.co.z *= k
            e.data.update(); smooth(e, 40); lathe0([(.035, .79), (.05, .5), (.055, 0)], (0, 0, 0), 'x', 'gold_', 40); words('B', 'big-shoulders-stencil-display-900.ttf', 1.78, (.10, 0, 0), 'shine_', .07)
        turn(new(half), 'Z', side)
def boards():
    def plank(name, y, z, deg, x, long, high):
        def make():
            b = box(x, 0, 0, .2, long, high, name, .03)
            for v in b.data.vertices: v.co.z += .035 * math.sin(v.co.y * 2.1 + x * 9); v.co.x += .02 * math.sin(v.co.y * 1.3)
            for s in (-1, 1):
                for h in (-1, 1): lathe([(x + .10, .0), (x + .10, .055), (x + .125, .055), (x + .135, .03), (x + .136, 0)], (0, s * (long / 2 - .25), h * high * .24), 'x', 'steel', 12); lathe([(x - .10, .0), (x - .10, .055), (x - .125, .055), (x - .136, 0)], (0, s * (long / 2 - .25), h * high * .24), 'x', 'steel', 12)
        o = new(make); turn(o, 'X', deg); [place(q, (0, y, z)) for q in o]
    plank('wood0', .05, .86, 2.5, 0, 3.3, .78); plank('wood1', -.08, .01, -3.5, .02, 3.05, .8); plank('wood3', .06, -.85, 1.5, 0, 3.25, .76); plank('wood2', 0, 0, 25, .24, 3.3, .56)
def wood(name, deg, seed, tone):      # planed long ago, grey where the weather got at it
    def grain(g, P, geo, base, rgh, met, height, bare, k):
        q = g.mapping(P, (1, 1, 1), (-math.radians(deg), 0, 0), (0, seed, seed * .37)); r = g.noise(g.mapping(q, (2.2, .55, 11)), 1.6, 5, .6, .5); f = g.noise(g.mapping(q, (4, 1.1, 46)), 1.6, 3, .6); st = g.noise(g.mapping(q, (1, .5, 1.6)), 1.7, 4, .6)
        c = g.mix(g.ramp(g.m('ADD', g.m('MULTIPLY', r, .7), g.m('MULTIPLY', f, .3)), .36, .62), (.10 * tone, .052 * tone, .026 * tone), (.46 * tone, .285 * tone, .15 * tone)); c = g.mix(g.ramp(st, .5, .7, 0, .55), c, (.33, .31, .275)); return c, g.ramp(f, .3, .7, .7, .92), 0., g.m('MULTIPLY_ADD', f, .35, g.m('MULTIPLY', r, .5)), g.m('MULTIPLY', bare, .0)
    paint(MATS[name], (.3, .2, .1), 0., .8, .2, (.55, .4, .25), 0., .8, scratches=0., dirt_amt=.55, extra=grain, bumpdist=.05)
def missile2(): things.missile(); drop_('flame', 'core', 'eye'); lathe([(4.28, .2335), (4.35, .213), (4.43, .151), (4.47, .069), (4.48, 0)], (0, 0, 0), 'y', 'black', 32)
def stim2(): gear.stim(); drop_('tube', 'white')
# name: what builds it, and how it hangs in the air: first round x, then round y, then round z, in degrees
ITEMS = dict(stim=(stim2, (-90, 0, 0)), twice=(twice, (0, 0, 0)), hot=(hot, (90, 0, 0)), missile=(missile2, (90, 0, 0)), coin=(coin2, (0, 0, 0)), boards=(boards, (0, 0, 0)))
def build():
    out = {}
    for n, (fn, _) in ITEMS.items():
        o = new(fn); [x for x in o]; lit = [x for x in o if x.data.materials[0].name in glow]; rest = [x for x in o if x not in lit]
        for x in rest: select(x); apply_mods(x)
        out[n] = (join(rest, n), join(lit, n + '_lit') if lit else None); m = out[n][0]; m.data.calc_loop_triangles(); print(n, 'tris', len(m.data.loop_triangles), [round(v, 2) for v in m.dimensions], flush=True)
    return out
if __name__ == '__main__':
    size, k = int(sys.argv[1]), float(sys.argv[2]); reset(); O = build(); metals(); P = lambda n, *a, **q: paint(MATS[n], *a, **q)
    P('ink', (.03, .024, .02), 0., .6, 0.); P('gold_', (.33, .115, .012), 1., .36, .4, (.5, .2, .03), dirt=(.05, .015, .002), dirt_amt=.6, scratches=.25, vary=.1, grain=(60, .012)); P('shine_', (1., .62, .16), 1., .24, .5, (1., .78, .36), dirt=(.25, .09, .01), dirt_amt=.35, scratches=.5, vary=.07); P('dark_', (.03, .027, .024), .7, .42, .6, (.5, .42, .3), dirt_amt=.3)
    for n, d, s, t in (('wood0', 2.5, 1.3, 1.), ('wood1', -3.5, 5.1, .84), ('wood3', 1.5, 14.3, .94), ('wood2', 25, 9.7, 1.16)): wood(n, d, s, t)
    who = {m.data.name: n for n, (m, _) in O.items()}; now = ['']; u0 = pt.mesh_linked_uv_islands; big = {n: max(m.dimensions) for n, (m, _) in O.items()}
    def islands(me): now[0] = who.get(me.name, ''); return u0(me)
    pt.mesh_linked_uv_islands = islands; more = dict(twice=1.15, coin=1.1, boards=1.1, stim=1.3, hot=1.3, missile=1.1)
    use = [m for m, _ in O.values()]
    for i, m in enumerate(use): m.location = (i * 20, 0, 0)
    for n, (_, l) in O.items():
        if l: l.hide_render = True
    bpy.context.view_layer.update(); unwrap(use, lambda p, n: more[now[0]] / big[now[0]], margin=.002); bake(use, 'drops', size, [max(1, int(m * k)) for m in (12, 24, 12)]); pt.mode('lit', None); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/drops.blend'); print('done')

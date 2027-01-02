# Two machines that come in the dark. The bulwark stretches a shield of light between its four arms, in front of itself and of whoever is
# behind it. The bomber is a flying wing that throws bombs. They face -y, x right, z up, in metres. Each moving part is a mesh of its own, in
# its place; HINGE says what it turns round.
import sys; sys.path.insert(0, '/home/user/work/art')
from drone import *
rad = math.radians
def rot(o, a, axis='Y'): o.data.transform(Matrix.Rotation(rad(a), 4, axis)); o.data.update(); return o
def move(o, x=0, y=0, z=0): o.data.transform(Matrix.Translation((x, y, z))); o.data.update(); return o
def ring(y, r0, r1, w, mat, c=(0, 0, 0), axis='y', seg=32): return lathe([(y, r0), (y, r1), (y + w, r1), (y + w, r0), (y, r0)], c, axis, mat, seg, angle=30)
def fan(R, n=5, mat='black', hub='plate'):      # five twisted blades and a cap
    out = []
    for k in range(n):
        bm = bmesh.new(); vs = []; N = 5
        for i in range(N):
            r = R * .14 + R * .82 * i / (N - 1); tw = .8 - .45 * i / (N - 1); w = R * (.13 + .07 * math.sin(i / (N - 1) * 2.6))
            for e in (-1, 1): vs.append(bm.verts.new((r, e * w * math.cos(tw), e * w * math.sin(tw))))
        for i in range(N - 1): bm.faces.new((vs[2 * i], vs[2 * i + 2], vs[2 * i + 3], vs[2 * i + 1]))
        me = bpy.data.meshes.new('bl'); bm.to_mesh(me); bm.free(); o = setmat(obj(me, 'bl'), mat); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .0035; apply_mods(o); smooth(o, 40); out.append(rot(o, k * 360 / n, 'Z'))
    return out + [lathe([(R * .17, 0), (R * .15, R * .08), (R * .08, R * .15), (-R * .05, R * .17)], (0, 0, 0), 'z', hub, 16)]

# ---- the bulwark
ARM = .150; HY = -.035; ANGLES = (45, 135, 225, 315); POD = (.345, .155, .012); TILT = 16; PR = .112; FAN = PR - .008
def at_arm(o, a): return move(rot(move(o, 0, HY, ARM), a), 0, 0, 0)      # from an arm standing straight up to its place
def bulwark_arm():
    b, teal = [], []
    b.append(prism([(.030, -.030), (.034, .10), (.020, .22), (-.030, .33), (-.100, .405), (-.118, .392), (-.075, .315), (-.030, .215), (-.022, .10), (-.028, -.030)], 'x', -.016, .016, 'hull', .004, 1))
    b.append(prism([(.029, .035), (.047, .060), (.049, .115), (.035, .218), (-.010, .318), (-.030, .303), (.011, .207), (.026, .10)], 'x', -.029, .029, 'plate', .006, 2))
    b.append(prism([(.0505, .128), (.0478, .150), (.028, .150), (.030, .128)], 'x', -.0305, .0305, 'accent', .002, 1))
    b.append(prism([(.016, .262), (-.002, .300), (-.018, .292), (.000, .254)], 'x', -.0315, .0315, 'black', .002, 1))
    b.append(cyl(0, 0, 0, .033, .060, 'x', 'gunmetal', 20, bevel=.004)); b += [cyl(s * .034, 0, 0, .018, .012, 'x', 'steel', 6, bevel=.002, bseg=1) for s in (-1, 1)]
    b += [cyl(s * .0225, .022, .075, .0065, .13, 'z', 'steel', 8) for s in (-1, 1)]
    tip = Vector((0, -.109, .399)); q = [lathe([(-.030, .010), (-.024, .019), (.010, .021), (.016, .014)], (0, 0, 0), 'y', 'gunmetal', 12, angle=30)] + [prism([(-.058, .010), (-.030, .021), (-.010, .021), (-.010, .014), (-.030, .013)], 'x', -.0035, .0035, 'steel', 0)]
    q += [rot(dup(q[1]), 120), rot(dup(q[1]), 240)]; cr = lathe([(-.078, 0), (-.046, .0105), (-.026, .0085), (-.022, 0)], (0, 0, 0), 'y', 'teal', 6, angle=10)
    for o in q: b.append(move(rot(o, -24, 'X'), *tip))
    teal.append(move(rot(cr, -24, 'X'), *tip))
    teal.append(prism([(-.0235, .030), (-.0240, .10), (-.0320, .214), (-.0770, .3145), (-.0815, .3125), (-.0365, .212), (-.0285, .10), (-.0280, .030)], 'x', -.0055, .0055, 'teal', 0))
    return join(b, 'arm'), join(teal, 'armteal')
def bulwark():
    b, teal, eye = [], [], []
    b.append(loft([(-.150, .118, .118, -.118, .5, .5), (-.090, .150, .148, -.148, .44, .44), (.060, .158, .155, -.148, .42, .42), (.150, .125, .125, -.105, .45, .45)], 'hull', .010, 1))
    # the coils behind: what feeds the shield
    b.append(lathe([(.13, .104), (.165, .108), (.170, .094), (.184, .094), (.189, .102), (.212, .100), (.217, .086), (.231, .086), (.236, .092), (.262, .084), (.285, .056), (.292, .0)], (0, 0, .008), 'y', 'gunmetal', 28, angle=28)); teal += [ring(y, .078, r, .0135, 'teal', (0, 0, .008), seg=28) for y, r in ((.1703, .0965), (.2173, .0885))]
    for k in range(6): a = k * 60 + 30; b.append(move(rot(box(0, .205, .104, .020, .115, .011, 'hull', .003, 1), a), 0, 0, .008))
    # the eye: a ring of teeth round a dark lens. Behind it sits the gun, which only shows when the shield is open
    b.append(lathe([(-.140, .126), (-.176, .130), (-.196, .122), (-.200, .106), (-.186, .094), (-.160, .090), (-.150, .0)], (0, 0, 0), 'y', 'gunmetal', 32, angle=28)); b.append(lathe([(-.168, .028), (-.172, .060), (-.162, .088), (-.150, .092)], (0, 0, 0), 'y', 'visor', 28))
    for k in range(8): b.append(rot(box(0, -.194, .114, .028, .022, .021, 'plate' if k % 2 else 'steel', .003, 1), k * 45 + 22.5))
    eye.append(ring(-.1785, .072, .0805, .010, 'eye', seg=28)); eye.append(lathe([(-.2235, 0), (-.2225, .0115), (-.215, .0125)], (0, 0, 0), 'y', 'eye', 14)); b.append(lathe([(-.214, .012), (-.226, .0155), (-.226, .0235), (-.212, .0265), (-.196, .0265), (-.190, .034), (-.160, .036)], (0, 0, 0), 'y', 'steel', 18, angle=30))
    for k in range(3): b.append(rot(prism([(-.0045, .030), (.0045, .030), (.0060, .088), (-.0060, .088)], 'y', -.186, -.165, 'gunmetal', 0), k * 120 + 60))
    # armour between the arms: a brow, a chin and two cheeks
    brow = [(-.172, .136), (-.160, .118), (-.060, .149), (.070, .155), (.130, .128), (.138, .142), (.080, .180), (-.055, .180)]
    b.append(prism(brow, 'x', -.066, .066, 'plate', .007, 2)); b.append(prism([(y, -z) for y, z in brow][::-1], 'x', -.056, .056, 'plate', .007, 2)); b.append(prism([(-.040, .177), (-.030, .190), (.050, .190), (.066, .180), (.060, .172), (-.034, .172)], 'x', -.022, .022, 'black', .003, 1))
    b += both(lambda: prism([(-.160, .050), (-.060, .066), (.070, .060), (.125, .030), (.125, -.030), (.070, -.060), (-.060, -.066), (-.160, -.050)], 'x', .139, .167, 'plate', .007, 2)); b += both(lambda: prism([(-.120, .012), (.030, .012), (.040, 0), (.030, -.012), (-.120, -.012), (-.130, 0)], 'x', .1665, .1705, 'black', 0))
    for i in range(3): b += both(lambda i=i: box(.168, -.095 + i * .05, 0, .008, .028, .009, 'steel', .002, 1))
    # what the arms turn in
    for a in ANGLES: b += [at_arm(prism([(.040, -.060), (.044, .010), (.016, .030), (-.016, .030), (-.040, .010), (-.040, -.060)], 'x', s * .041 - .007, s * .041 + .007, 'hull', .003, 1), a) for s in (-1, 1)]
    # pods with the fans that carry it
    def pod():
        R = PR; q = [lathe([(-.034, R - .006), (-.038, R + .004), (-.030, R + .019), (.0, R + .023), (.026, R + .018), (.036, R + .006), (.034, R - .003), (.0, R - .005), (-.034, R - .006)], (0, 0, 0), 'z', 'plate', 32, angle=32), ring(-.008, R + .020, R + .0265, .016, 'black', (0, 0, 0), 'z', 32), cyl(0, 0, -.018, .023, .030, 'z', 'gunmetal', 14, bevel=.004, bseg=1)]
        q += [rot(prism([(.018, -.007), (R - .002, -.0045), (R - .002, .0045), (.018, .007)], 'z', -.026, -.012, 'hull', 0), k * 120 + 30, 'Z') for k in range(3)]; q += [rot(box(R + .020, 0, 0, .014, .050, .030, 'accent', .003, 1), a, 'Z') for a in (-32, 32)]
        o = join(q, 'pod'); return move(rot(o, TILT), *POD)
    b += both(pod); b += both(lambda: prism([(.120, .060), (.170, .066), (.262, .105), (.262, .195), (.150, .215), (.100, .180)], 'z', -.022, .030, 'hull', .006, 1)); b += both(lambda: prism([(.150, .082), (.235, .116), (.235, .178), (.155, .192)], 'z', .024, .040, 'plate', .005, 1))
    gl = lambda: move(rot(box(PR + .0268, 0, 0, .003, .040, .010, 'teal', 0), TILT), *POD); teal += both(gl)
    # a keel, and two short aerials
    b.append(prism([(.040, -.150), (.090, -.215), (.170, -.225), (.160, -.160), (.120, -.110)], 'x', -.008, .008, 'plate', .003, 1)); b += both(lambda: cyl(.045, .095, .215, .0032, .085, 'z', 'steel', 6, rot=(-.35, 0, 0)))
    arm, glow = bulwark_arm(); return dict(hull=join(b, 'hull'), hullteal=join(teal, 'hullteal'), hulleye=join(eye, 'hulleye'), arm=arm, armteal=glow, fan=join(fan(FAN, hub='gunmetal'), 'fan'))

# ---- the bomber
DUCT2 = (.285, .005); DR = .108; BOMB = (0, .035, -.150); BR = .076
def gull(x): x = abs(x); return .055 * math.sin(min(1., max(0., (x - .08) / .22)) * math.pi / 2) - .16 * max(0., x - .33) ** 1.25      # how high the wing is there: up from the body, then down to the tip
def warp(o):
    bm = bmesh.new(); bm.from_mesh(o.data); lo, hi = min(v.co.x for v in bm.verts), max(v.co.x for v in bm.verts); n = max(1, round((hi - lo) / .05))
    for i in range(1, n): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6, plane_co=(lo + (hi - lo) * i / n, 0, 0), plane_no=(1, 0, 0))
    for v in bm.verts: v.co.z = v.co.z * (1 - .5 * max(0, (abs(v.co.x) - .1) / .45)) + gull(v.co.x)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.update(); return o
def circle(c, r, n=32): return [(c[0] + math.cos(i / n * 2 * math.pi) * r, c[1] + math.sin(i / n * 2 * math.pi) * r) for i in range(n)]
def arc(a0, a1, r0, r1, n=6): f = lambda r, a: (r * math.sin(rad(a)), -r * math.cos(rad(a))); return [f(r1, a0 + (a1 - a0) * i / n) for i in range(n + 1)] + [f(r0, a1 - (a1 - a0) * i / n) for i in range(n + 1)]
def bomber():
    b, red, eye = [], [], []
    b.append(loft([(-.330, .052, .018, -.030, .5, .5), (-.270, .100, .046, -.052, .45, .45), (-.090, .128, .078, -.062, .42, .42), (.130, .120, .074, -.056, .42, .45), (.290, .066, .052, -.020, .45, .5), (.370, .026, .036, .006, .5, .5)], 'hull', .008, 1))
    W = [(.085, -.235), (.165, -.232), (.300, -.172), (.445, -.050), (.560, .120), (.556, .195), (.500, .182), (.415, .132), (.300, .172), (.185, .228), (.085, .245)]
    b += both(lambda: smooth(warp(prism(W, 'z', -.017, .012, 'hull', .003, 1, holes=[circle(DUCT2, DR + .006)])), 28))
    for P in ([(.100, -.216), (.165, -.214), (.292, -.158), (.262, -.118), (.184, -.086), (.100, -.080)], [(.306, -.150), (.432, -.040), (.520, .088), (.440, .080), (.408, .020), (.372, -.072), (.296, -.118)], [(.100, .070), (.172, .078), (.246, .122), (.300, .136), (.292, .154), (.184, .208), (.100, .224)], [(.408, .068), (.436, .096), (.536, .106), (.546, .176), (.506, .164), (.418, .114), (.330, .148), (.322, .132), (.376, .100)]):
        b += both(lambda P=P: smooth(warp(prism(P, 'z', .010, .0225, 'plate2', .003, 1)), 28))
        if P[0][0] != .100: b += both(lambda P=P: smooth(warp(prism(P, 'z', -.024, -.015, 'plate2', .003, 1)), 28))      # and below, where the player sees it from
    def duct():
        R = DR; z = gull(DUCT2[0]); q = [lathe([(-.040, R - .004), (-.044, R + .006), (-.032, R + .014), (.022, R + .013), (.030, R + .004), (.026, R - .004), (-.006, R - .006), (-.040, R - .004)], (0, 0, 0), 'z', 'gunmetal', 32, angle=32), cyl(0, 0, -.020, .022, .028, 'z', 'gunmetal', 14, bevel=.004, bseg=1)]
        q += [rot(prism([(.018, -.007), (R - .002, -.0045), (R - .002, .0045), (.018, .007)], 'z', -.030, -.016, 'hull', 0), k * 120 + 90, 'Z') for k in range(3)]; return move(join(q, 'duct'), *DUCT2, z)
    b += both(duct); red += both(lambda: move(ring(-.0455, DR + .001, DR + .0055, .0035, 'glow', (0, 0, 0), 'z', 32), *DUCT2, gull(DUCT2[0])))
    # the edge in front glows, and the tips are bent up
    edge = [(.165, -.236), (.302, -.176), (.449, -.053), (.541, .083), (.536, .086), (.445, -.047), (.299, -.169), (.164, -.228)]; red += both(lambda: warp(prism(edge, 'z', -.004, .003, 'glow', 0)))
    b += both(lambda: move(rot(prism([(.060, 0), (.215, 0), (.245, .088), (.190, .092), (.120, .030)], 'x', -.005, .005, 'plate2', .002, 1), 20), .552, 0, gull(.552) - .004)); b += both(lambda: move(rot(prism([(.178, .066), (.238, .066), (.2455, .0885), (.190, .0925)], 'x', -.0062, .0062, 'accent', .001, 1), 20), .552, 0, gull(.552) - .004))
    # the head: a dark bar of eyes under a brow
    b.append(move(rot(prism([(-.082, .010), (.082, .010), (.098, -.010), (.070, -.036), (-.070, -.036), (-.098, -.010)][::-1], 'y', -.028, .030, 'visor', .005, 1), 8, 'X'), 0, -.322, .002)); b.append(prism([(-.372, .020), (-.366, .006), (-.300, .030), (-.160, .082), (.000, .088), (.000, .102), (-.165, .100), (-.300, .060)], 'x', -.078, .078, 'plate2', .006, 2))
    for x, z, r in ((0, -.014, .0185), (-.041, -.011, .0105), (.041, -.011, .0105), (-.068, -.008, .0065), (.068, -.008, .0065)): b.append(ring(-.354, r * .84, r * 1.3, .016, 'gunmetal', (x, 0, z), seg=16)); eye.append(lathe([(-.3525, 0), (-.3515, r * .5), (-.348, r * .84)], (x, 0, z), 'y', 'eye', 14))
    b += both(lambda: prism([(-.345, -.012), (-.335, -.034), (-.240, -.060), (-.150, -.066), (-.150, -.050), (-.260, -.040)], 'x', .052, .066, 'plate2', .004, 1))
    # a spine, vents, and two exhausts
    b.append(prism([(.020, .084), (.020, .104), (.090, .112), (.250, .086), (.360, .050), (.360, .036), (.240, .062)], 'x', -.040, .040, 'plate2', .006, 2)); b += [box(0, .075 + i * .045, .1135 - i * .0072, .052, .020, .008, 'black', .002, 1, rot=(-.16, 0, 0)) for i in range(4)]
    b += both(lambda: lathe([(.270, .018), (.284, .029), (.352, .031), (.360, .026), (.360, .021), (.330, .019), (.330, 0)], (.062, 0, .016), 'y', 'gunmetal', 16, angle=25)); red += both(lambda: lathe([(.3325, 0), (.3325, .0175)], (.062, 0, .016), 'y', 'glow', 12))
    # what holds the bomb: a frame with stripes, and below two pairs of claws
    b.append(box(0, BOMB[1], -.062, .112, .190, .022, 'bay', .005, 1)); b.append(cyl(0, BOMB[1], -.074, .034, .016, 'z', 'gunmetal', 18, bevel=.003, bseg=1)); b += [box(s * .050, BOMB[1] + t * .062, -.074, .022, .034, .020, 'gunmetal', .003, 1) for s in (-1, 1) for t in (-1, 1)]
    claws = []
    for s in (1,):      # the other one is its mirror image
        q = []
        for t in (-1, 1): q += [move(prism(arc(s * 128, s * 42, BR + .004, BR + .015)[::s], 'y', -.008, .008, 'gunmetal', .002, 1), BOMB[0], BOMB[1] + t * .034, BOMB[2]), move(prism(arc(s * 54, s * 40, BR + .001, BR + .019, 2)[::s], 'y', -.011, .011, 'accent', .002, 1), BOMB[0], BOMB[1] + t * .034, BOMB[2])]
        q.append(cyl(s * .060, BOMB[1], -.090, .008, .092, 'y', 'steel', 8)); claws.append(join(q, 'claw'))
    return dict(wing=join(b, 'wing'), wingglow=join(red, 'wingglow'), wingeye=join(eye, 'wingeye'), claw=claws[0])
def bomb():      # its middle at 0
    R = BR; n = 7; half = lambda s: [(s * R * math.sin(rad(8 + 82 * i / n)), R * math.cos(rad(8 + 82 * i / n))) for i in range(n + 1)]; b = [lathe(half(1), (0, 0, 0), 'z', 'casing', 20, angle=30), lathe(half(-1), (0, 0, 0), 'z', 'casing', 20, angle=30), lathe([(-.0105, R * .990), (-.0105, R * .93), (.0105, R * .93), (.0105, R * .990)], (0, 0, 0), 'z', 'black', 20, angle=30)]
    for k in range(6):
        for s in (-1, 1): o = lathe([(R + .010, 0), (R + .010, .006), (R + .003, .0115), (R - .010, .0125)], (0, 0, 0), 'x', 'steel', 8, angle=30); b.append(rot(rot(o, s * -38), k * 60 + (30 if s > 0 else 0), 'Z'))
    b += [cyl(0, 0, s * (R + .002), .022, .012, 'z', 'gunmetal', 12, bevel=.002, bseg=1) for s in (-1, 1)]; g = [lathe([(-.0075, R * .955), (-.006, R * .968), (.006, R * .968), (.0075, R * .955)], (0, 0, 0), 'z', 'fuse', 24), lathe([(R + .0085, 0), (R + .0085, .011), (R + .007, .0125)], (0, 0, 0), 'z', 'fuse', 10)]
    return dict(bomb=join(b, 'bomb'), bombglow=join(g, 'bombglow'))
HINGE = [{**{f'arm{i}': (ARM * math.sin(rad(a)), HY, ARM * math.cos(rad(a))) for i, a in enumerate(ANGLES)}, **{f'fan{i}': (s * POD[0], POD[1], POD[2]) for i, s in enumerate((1, -1))}}, {**{f'fan{i}': (s * DUCT2[0], DUCT2[1], gull(DUCT2[0])) for i, s in enumerate((1, -1))}, 'claw0': (.060, BOMB[1], -.090), 'claw1': (-.060, BOMB[1], -.090), 'bomb': BOMB}]
# Everything of the two machines and the bomb in its place, each piece under the name of the bone that moves it: [object, bone, lamp].
# Lamps: 1 the light of the shield, 2 the bulwark's eye, 3 the bomber's edges, 4 its eyes, 5 the bomb's band.
def placed(Q):
    A, B, C = [], [], [[Q['bomb'], 'bomb', 0], [Q['bombglow'], 'bomb', 5]]; A += [[Q['hull'], 'hull', 0], [Q['hullteal'], 'hull', 1], [Q['hulleye'], 'hull', 2]]; B += [[Q['wing'], 'wing', 0], [Q['wingglow'], 'wing', 3], [Q['wingeye'], 'wing', 4]]
    for i, a in enumerate(ANGLES): A += [[at_arm(dup(Q['arm']), a), f'arm{i}', 0], [at_arm(dup(Q['armteal']), a), f'arm{i}', 1]]
    for i, s in enumerate((1, -1)): A.append([move(rot(move(dup(Q['fan']), 0, 0, .008), s * TILT), s * POD[0], POD[1], POD[2]), f'fan{i}', 0]); B.append([move(dup(Q['fan'], scale=(DR - .008) / FAN), s * DUCT2[0], DUCT2[1], gull(DUCT2[0]) - .002), f'fan{i}', 0]); B.append([dup(Q['claw'], mirror='x') if i else dup(Q['claw']), f'claw{i}', 0])
    for k in ('arm', 'armteal', 'fan', 'claw'): bpy.data.objects.remove(Q[k], do_unlink=True)
    return A, B, C
if __name__ == '__main__':
    from preview import *
    reset(); Q = {**bulwark(), **bomber(), **bomb()}; print({k: tri_count(o) for k, o in Q.items()}); A, B, C = placed(Q); n = lambda P: sum(tri_count(o[0]) for o in P); print('triangles: bulwark', n(A), 'bomber', n(B), 'bomb', n(C))
    COL.update(hull=(.028, .030, .034, .3, .5), plate=(.36, .345, .31, 0, .45), plate2=(.33, .20, .035, 0, .5), visor=(.005, .005, .006, 0, .08), casing=(.05, .052, .056, .2, .42), bay=(.33, .20, .035, 0, .5), eye=(1, .05, .01, 0, .5), glow=(1, .15, .02, 0, .5), teal=(.1, .8, .8, 0, .5), fuse=(1, .3, .02, 0, .5)); simple()
    for n_, st, c in (('eye', 14, (1, .07, .015, 1)), ('glow', 6, (1, .2, .03, 1)), ('teal', 7, (.12, .85, 1, 1)), ('fuse', 12, (1, .35, .04, 1))): q = bpy.data.materials[n_].node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value = c; q.inputs['Emission Strength'].default_value = st
    for o, *_ in A: o.location = (-.62, 0, 0); o.rotation_euler = (0, 0, float(sys.argv[1]) if len(sys.argv) > 1 else 0)
    for o, *_ in B: o.location = (.70, 0, .12); o.rotation_euler = (0, 0, float(sys.argv[1]) if len(sys.argv) > 1 else 0)
    for o, *_ in C: o.location = Vector(BOMB) + Vector((.70, 0, .12)); 
    world(strength=1.1); S = '/home/user/work/shots/'; k = sys.argv[2] if len(sys.argv) > 2 else 'f'
    if 'f' in k: shoot(S + 'ma_f.jpg', (0, -3.4, -.1), (0, 0, .02), 24, (1500, 700), 10)
    if 's' in k: shoot(S + 'ma_s.jpg', (-.4, -3.1, 1.0), (0, 0, .02), 24, (1500, 700), 10)
    if 'u' in k: shoot(S + 'ma_u.jpg', (.1, -2.9, -1.3), (0, 0, .02), 24, (1500, 700), 10)

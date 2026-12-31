# What the cloaker wears: python design.py [front|all] for a look at it
from cloaker import *
zh, zn = J['hips'][2], J['neck'][2]; Z = lambda f: zh + f * (zn - zh); UPZ = (0, 0, 1.)
front = frame((0, 0, 0), UPZ, (0, -1, 0)); back = frame((0, 0, 0), UPZ, (0, 1, 0)); TORSO = ['hips', 'spine1', 'spine2', 'chest', 'neck', 'clav.L', 'clav.R', 'arm.L', 'arm.R', 'thigh.L', 'thigh.R']
F_ = lambda pts: [(x, Z(f)) for x, f in pts]; B_ = lambda pts: [(-x, Z(f)) for x, f in pts]
even = lambda pts: pts + [(-x, f) for x, f in pts[::-1] if abs(x) > 1e-6]      # half an outline, bottom to top on the left side, made whole
def slab(x, y, z, w, d, hgt, mat, bev, rot=None): return box(x, y, z, w, d, hgt, mat, bev, 2, rot, 'slab')
def skin_at(a, z, V=None):       # the body's surface at a height, seen from the middle in the direction a (0: front, positive: its left)
    V = VP if V is None else V; q = V[(np.abs(V[:, 2] - z) < .012) & (np.abs(V[:, 0]) < .23)]; c = np.array([0, np.median(q[:, 1])]); d = q[:, :2] - c; b = np.arctan2(d[:, 0], -d[:, 1]); near = np.abs(np.angle(np.exp(1j * (b - a)))) < .16; r = np.hypot(*d[near].T).max() if near.any() else .13; return np.array([c[0] + np.sin(a) * r, c[1] - np.cos(a) * r, z])
def torso():
    # a breastplate with a keel, a second skin on it, and lames over the belly that slide under each other
    keep(plate(front, F_(even([(0, .575), (.070, .590), (.135, .655), (.162, .755), (.140, .860), (.085, .905), (.040, .862)])), TORSO, .016, .018, swell=.006, bevel=.005, flare=lambda a, b: .010 * np.exp(-(a / .022) ** 2), name='breast'), 'chest')
    pair(plate(front, F_([(.022, .640), (.066, .628), (.108, .690), (.104, .745), (.022, .722)]), TORSO, .030, .009, 'plate2', bevel=.003, name='vent'), 'chest')
    pair(plate(front, F_([(.022, .745), (.106, .768), (.138, .772), (.122, .850), (.084, .882), (.030, .832)]), TORSO, .029, .010, 'plate2', bevel=.0035, swell=.003, name='breast2'), 'chest')
    for x, a in ((.050, .30), (.072, .30), (.094, .30)):
        for s in (-1, 1): p = skin_at(s * x / .125, Z(.700)); keep(slab(s * x, p[1] - .030, Z(.683 + x * .16), .0085, .012, .040, 'dark', .001, (0, s * -a, 0)), 'chest')
    keep(slab(0, skin_at(0, Z(.735))[1] - .029, Z(.735), .0065, .010, .066, 'glow', .001), 'chest')
    for i, (f0, f1, w, b) in enumerate(((.262, .372, .085, 'spine1'), (.345, .452, .092, 'spine1'), (.425, .530, .100, 'spine2'), (.503, .607, .110, 'spine2'))): keep(plate(front, F_(even([(0, f0 - .022), (w * .55, f0), (w, f0 + .034), (w + .006, f1), (0, f1 - .012)])), TORSO, .010 + .0022 * (3 - i), .012, 'plate' if i % 2 else 'plate2', bevel=.003, facing=.0, name='lame'), b)
    fr = frame((0, 0, 0), UPZ, (1, -.12, 0)); pair(plate(fr, [(-.080, Z(.60)), (.082, Z(.585)), (.075, Z(.68)), (-.066, Z(.74))], TORSO, .010, .012, name='rib', facing=.25), 'chest'); pair(plate(fr, [(-.066, Z(.50)), (.070, Z(.485)), (.076, Z(.572)), (-.072, Z(.586))], TORSO, .008, .011, 'plate2', name='rib2', facing=.25), 'spine2')
    # belt with boxes, a plate that hangs before it and one on each hip
    for a, w, d, hgt, m in ((0, .062, .020, .046, 'plate'), (.42, .034, .022, .050, 'plate2'), (.72, .030, .026, .058, 'boot'), (1.05, .040, .024, .052, 'boot'), (1.9, .044, .030, .066, 'boot'), (2.35, .040, .024, .050, 'plate2'), (2.75, .036, .022, .046, 'boot')):
        for s in ((1, -1) if a else (1,)): p = skin_at(s * a, Z(.232)); n = unit([math.sin(s * a), -math.cos(s * a), 0]); keep(slab(*(p + n * (d / 2 + .004)), w, d, hgt, m, .004, (0, 0, s * a)), 'hips')
    keep(plate(front, F_(even([(0, -.085), (.026, -.070), (.050, .06), (.058, .196), (0, .205)])), TORSO, .026, .014, swell=.010, bevel=.004, name='apron', facing=-.2), 'hips'); keep(plate(front, F_(even([(0, -.03), (.014, -.02), (.026, .07), (.030, .165), (0, .170)])), TORSO, .040, .008, 'plate2', swell=.008, bevel=.003, name='apron2', facing=-.2), 'hips')
    fr = frame((0, 0, 0), UPZ, (.95, -.30, 0)); pair(plate(fr, [(-.070, Z(.03)), (-.030, Z(-.10)), (.040, Z(-.085)), (.078, Z(.03)), (.072, Z(.185)), (-.064, Z(.180))], TORSO, .030, .018, swell=.010, bevel=.005, name='hip', facing=.05), 'hips')
    # back: a spine of overlapping pieces, shoulder blades, and the pack that keeps it hidden
    for i, (f0, f1, b) in enumerate(((.262, .352, 'hips'), (.340, .430, 'spine1'), (.418, .508, 'spine1'), (.496, .590, 'spine2'))): keep(plate(back, B_(even([(0, f0 - .012), (.030, f0), (.090, f0 + .026), (.094, f1), (0, f1 - .012)])), TORSO, .010 + .0022 * (3 - i), .012, 'plate' if i % 2 else 'plate2', bevel=.003, facing=0., name='loin'), b)
    pair(plate(back, B_([(.010, .575), (.085, .570), (.150, .640), (.172, .760), (.140, .870), (.060, .905), (.010, .880)]), TORSO, .013, .016, swell=.004, bevel=.005, name='shoulderblade'), 'chest')
    y = skin_at(math.pi, Z(.72))[1]; pts = [(-.046, -.115), (.046, -.115), (.066, -.06), (.066, .070), (.044, .118), (-.044, .118), (-.066, .070), (-.066, -.06)]; keep(place(prism(pts, 'y', 0, .052, 'plate', .008, 2), (0, y + .012, Z(.735))), 'chest'); keep(place(prism([(x * .62, z * .72) for x, z in pts], 'y', 0, .012, 'plate2', .004, 2), (0, y + .062, Z(.735))), 'chest')
    for x in (-.0165, .0165): keep(slab(x, y + .074, Z(.735), .0075, .006, .118, 'glow', .0015), 'chest')
    for s in (-1, 1): keep(cyl(s * .078, y + .040, Z(.70), .021, .150, 'z', 'boot', 20, bevel=.006), 'chest'); [keep(cyl(s * .078, y + .040, Z(.70) + dz, .0235, .012, 'z', 'trim', 20, bevel=.002), 'chest') for dz in (-.05, .05)]
    for s in (-1, 1): keep(tube([(s * .078, y + .040, Z(.70) + .07), (s * .082, y + .048, Z(.70) + .125), (s * .108, y + .020, Z(.70) + .175), (s * .150, y - .030, Z(.70) + .155)], .008, 'rubber', 10), 'chest'); keep(tube([(s * .030, y + .036, Z(.735) + .110), (s * .040, y + .050, Z(.735) + .165), (s * .048, y + .015, Z(.735) + .215), (s * .040, y - .055, Z(.735) + .245)], .0085, 'rubber', 10), 'chest')
    # collar and the tops of the shoulders
    c = lathe([(0, .108), (.030, .102), (.066, .089), (.070, .084), (.066, .079), (.0, .090), (0, .108)], (0, 0, 0), 'z', 'plate', 36); warp_(c, lambda V: np.stack([V[:, 0] * .98, V[:, 1] * .92 + J['neck'][1] + .016 - V[:, 2] * .30, V[:, 2] * np.where(V[:, 1] < 0, .72, 1.) + V[:, 1] * .42 + Z(.945)], 1)); keep(c, 'chest')
    p = J['clav.L']; fr = frame(p, (1, .05, -.18), (.12, .10, 1)); pair(plate(fr, [(-.060, .075), (-.020, .058), (.052, .070), (.058, .150), (-.050, .158)], TORSO, .012, .014, 'plate', bevel=.004, name='trap', facing=.25), 'clav.L')
def warp_(o, fn): V = np.array([v.co for v in o.data.vertices]); o.data.vertices.foreach_set('co', np.asarray(fn(V), float).ravel()); o.data.update(); return o
def tube(pts, r, mat='rubber', seg=8, n=20):
    from scipy.interpolate import CubicSpline
    P = np.array(pts, float); s = CubicSpline(np.arange(len(P)), P); k = np.linspace(0, len(P) - 1, n); C = s(k); T = s(k, 1); T /= np.linalg.norm(T, axis=1)[:, None]; u = unit(np.cross(T[0], (0, .3, 1))); V = []
    for i in range(n): u = unit(u - T[i] * (u @ T[i])); w = np.cross(T[i], u); V += [C[i] + (u * math.cos(a) + w * math.sin(a)) * r for a in np.arange(seg) / seg * 2 * math.pi]
    F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)]; me = bpy.data.meshes.new('tube'); me.from_pydata([tuple(v) for v in V], [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = setmat(obj(me, 'tube'), mat); return smooth(o, 60)
def arm():
    ARM = ['arm.L', 'clav.L', 'fore.L', 'chest']; a, e, w = J['arm.L'], J['fore.L'], J['hand.L']; d = e - a; L = np.linalg.norm(d); out = np.array([.62, -.12, .78])
    fr = frame(a, d, out); pair(plate(fr, [(-.078, .100), (-.092, .00), (-.050, -.070), (.050, -.075), (.094, -.005), (.080, .10), (0, .150)], ARM, .030, .024, swell=.026, bevel=.007, name='shoulder', facing=-.1), 'arm.L')
    pair(plate(fr, [(-.066, .058), (-.066, -.01), (-.034, -.052), (.034, -.054), (.066, -.01), (.066, .055), (0, .092)], ARM, .050, .012, 'plate2', swell=.024, bevel=.004, name='shoulder2', facing=0.), 'arm.L')
    pair(plate(fr, [(-.070, .118), (.070, .118), (.060, .182), (0, .205), (-.060, .182)], ARM, .018, .014, 'plate2', swell=.008, bevel=.004, name='shoulder3', facing=0.), 'arm.L')
    fr = frame(a, d, (.75, .1, .5)); pair(plate(fr, [(-.044, .195), (.044, .195), (.040, L - .050), (0, L - .032), (-.040, L - .050)], ['arm.L', 'fore.L'], .010, .012, swell=.004, name='upper', facing=.1), 'arm.L')
    d = w - e; L = np.linalg.norm(d); fr = frame(e, d, (.62, .25, .75)); pair(plate(fr, [(-.058, .010), (.058, .010), (.056, L * .45), (.038, L - .015), (-.038, L - .015), (-.056, L * .45)], ['fore.L', 'hand.L'], .022, .022, swell=.012, bevel=.006, name='fore', facing=-.1), 'fore.L')
    pair(plate(fr, [(-.030, .040), (.030, .040), (.028, L * .5), (.018, L - .05), (-.018, L - .05), (-.028, L * .5)], ['fore.L', 'hand.L'], .041, .010, 'plate2', swell=.006, bevel=.0035, name='fore2', facing=.3), 'fore.L')
    fr = frame(e, d, (-.62, -.25, -.75)); pair(plate(fr, [(-.040, .05), (.040, .05), (.030, L - .03), (-.030, L - .03)], ['fore.L', 'hand.L'], .010, .012, 'plate2', name='under', facing=.05), 'fore.L')
    fr = frame(e, unit(e - a) + unit(w - e), unit(e - a) - unit(w - e)); pair(plate(fr, [(-.040, -.030), (0, -.052), (.040, -.030), (.040, .030), (0, .050), (-.040, .030)], ['fore.L', 'arm.L'], .018, .016, swell=.016, name='elbow', facing=.0), 'fore.L')
    hnd = END['hand.L'] - w; side = h.head['finger5-1.L'] - h.head['finger2-1.L']; n = np.cross(hnd, side); n = n if n[2] > 0 else -n; fr = frame(w, hnd, n); pair(plate(fr, [(-.038, .010), (.038, .010), (.043, .085), (-.040, .094)], ['hand.L', 'fingers.L'], .007, .010, name='hand', facing=.15, bevel=.003), 'hand.L')
    for f in range(1, 6):
        t, r = h.tail[f'finger{f}-3.L'], h.head[f'finger{f}-3.L']; dd = unit(t - r); c = cyl(0, 0, 0, .0085, .044, 'z', 'steel', 8, r2=.0006); c.data.transform(Matrix.Translation(Vector(t + dd * .006)) @ Vector(dd - np.array([0, 0, .25])).to_track_quat('Z', 'Y').to_matrix().to_4x4()); pair(smooth(c, 50), 'fingers.L' if f > 1 else 'hand.L')
def leg():
    LEG = ['thigh.L', 'shin.L', 'hips']; a, k, f = J['thigh.L'], J['shin.L'], J['foot.L']; d = k - a; L = np.linalg.norm(d)
    fr = frame(a, d, (.22, -1, 0)); pair(plate(fr, [(-.060, .165), (.076, .125), (.090, .20), (.066, L - .10), (.030, L - .070), (-.030, L - .070), (-.055, L - .12)], LEG, .016, .018, swell=.010, bevel=.006, name='thigh', facing=0.), 'thigh.L')
    pair(plate(fr, [(-.026, .215), (.050, .190), (.052, .27), (.026, L - .13), (-.022, L - .13)], LEG, .033, .010, 'plate2', swell=.005, bevel=.0035, name='thigh2', facing=.4), 'thigh.L')
    fr = frame(a, d, (.55, 1, 0)); pair(plate(fr, [(-.066, .14), (.066, .15), (.050, L - .11), (-.050, L - .11)], LEG, .010, .013, 'plate2', swell=.006, name='ham', facing=.1), 'thigh.L')
    d2 = f - k; L2 = np.linalg.norm(d2); fr = frame(k, unit(d) + unit(d2), (.10, -1, 0)); pair(plate(fr, [(-.050, .040), (-.056, -.030), (-.028, -.075), (.028, -.075), (.056, -.030), (.050, .040), (0, .072)], ['thigh.L', 'shin.L'], .026, .022, swell=.026, bevel=.006, name='knee', facing=-.1), 'shin.L')
    fr = frame(k, d2, (.10, -1, 0)); pair(plate(fr, [(-.056, .090), (0, .068), (.056, .090), (.062, .18), (.046, L2 - .03), (0, L2 - .005), (-.046, L2 - .03), (-.062, .18)], ['shin.L', 'foot.L'], .018, .020, swell=.010, bevel=.006, flare=lambda a_, b_: .012 * np.exp(-(a_ / .016) ** 2), name='shin', facing=-.1), 'shin.L')
    fr = frame(k, d2, (.10, 1, 0)); pair(plate(fr, [(-.056, .055), (.056, .055), (.062, .15), (.046, L2 - .06), (-.046, L2 - .06), (-.062, .15)], ['shin.L', 'foot.L'], .013, .016, 'plate2', swell=.010, bevel=.005, name='calf', facing=.05), 'shin.L')
def boots():       # built, not worn: sole, heel, toe cap, instep and an ankle that turns with the foot
    c = h.wear('shoes_shoes02'); V = c['V']; L_ = V[:, 0] > 0; A = J['foot.L']; toe = np.array([V[L_][V[L_][:, 1].argmin()][0], V[L_][:, 1].min()]); heel = V[L_][:, 1].max(); ln = heel - toe[1] + .02; x0 = A[0] + .004; tw = math.atan2(toe[0] - A[0], A[1] - toe[1]); out = []
    foot = lambda s: [(-.036, 0), (.030, 0), (.040, .03), (.034, .10), (.046, .17), (.044, .225), (.020, .285), (-.010, .295), (-.036, .265), (-.044, .20), (-.036, .10), (-.042, .03)]
    sole = prism([(x * 1.12, -y * ln / .295) for x, y in foot(1)], 'z', 0, .026, 'boot', .005, 2); out.append(sole)
    up = [(-.034, .012), (.030, .012), (.034, .10), (.042, .175), (.036, .235), (.016, .272), (-.008, .280), (-.032, .250), (-.040, .19), (-.034, .10)]; body = prism([(x * 1.06, -y * ln / .295) for x, y in up], 'z', .02, .115, 'boot', 0); slice_z(body); warp_(body, lambda V: np.stack([V[:, 0] * (1 - .28 * np.clip((V[:, 2] - .03) / .085, 0, 1)), V[:, 1], np.where(V[:, 2] > .03, .03 + (V[:, 2] - .03) * np.interp(-V[:, 1] / ln, [0, .30, .52, .80, 1.], [1.15, 1.10, .72, .36, .22]), V[:, 2])], 1)); round_(body, .007, 2, 28); out.append(body)
    cap = prism([(x * 1.18, -y * ln / .295) for x, y in [(.045, .205), (.038, .240), (.018, .285), (-.010, .293), (-.034, .262), (-.043, .210)]], 'z', .012, .060, 'plate', 0); slice_z(cap); warp_(cap, lambda V: np.stack([V[:, 0] * (1 - .25 * np.clip((V[:, 2] - .02) / .04, 0, 1)), V[:, 1], np.where(V[:, 2] > .03, .03 + (V[:, 2] - .03) * np.interp(-V[:, 1] / ln, [.68, 1.], [1.10, .25]), V[:, 2])], 1)); round_(cap, .004, 2, 28); out.append(cap)
    inst = prism([(-.030, -.55), (.030, -.55), (.036, -.30), (.026, -.20), (-.026, -.20), (-.036, -.30)], 'z', 0, .014, 'plate', 0); warp_(inst, lambda V: np.stack([V[:, 0], V[:, 1] * ln, V[:, 2] + np.interp(-V[:, 1], [.20, .55], [.128, .078])], 1)); round_(inst, .004, 2, 28); out.append(inst)
    hb = prism([(-.044, .008), (-.040, -.04), (.040, -.04), (.044, .008), (.026, .020), (-.026, .020)], 'z', .010, .085, 'plate2', .006, 2); out.append(hb)
    for s in (-1, 1): out.append(cyl(s * .040, -.055, .088, .020, .020, 'x', 'trim', 20, bevel=.003))
    M = Matrix.Translation((x0, heel + .006, 0)) @ Matrix.Rotation(tw, 4, 'Z')
    for o in out: o.data.transform(M); o.data.update(); pair(o, 'foot.L')
    return c['hides']
def slice_z(o, n=5):
    bm = bmesh.new(); bm.from_mesh(o.data); z = [v.co.z for v in bm.verts]; y = [v.co.y for v in bm.verts]
    for i in range(1, n): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, min(z) + (max(z) - min(z)) * i / n), plane_no=(0, 0, 1))
    for i in range(1, 9): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, min(y) + (max(y) - min(y)) * i / 9, 0), plane_no=(0, 1, 0))
    bm.to_mesh(o.data); bm.free(); return o
# The helmet, corner by corner (cm from its middle, one half): from the crown down, each row from the front round to the back.
HEAD = [[(0, -3.5, 13.6), (3.4, -3.0, 13.2), (5.2, 1.0, 13.0), (4.8, 6.5, 12.4), (3.2, 12.5, 10.4), (0, 14.0, 10.2)],
        [(0, -11.6, 8.4), (4.0, -10.6, 8.8), (8.0, -4.4, 8.8), (8.8, 3.6, 8.6), (6.2, 14.2, 6.2), (0, 17.0, 5.4)],
        [(0, -14.4, 2.4), (4.6, -12.9, 4.0), (9.0, -5.6, 5.8), (9.8, 3.0, 5.6), (7.0, 14.8, 2.4), (0, 18.0, 1.2)],
        [(0, -11.4, 1.6), (4.3, -10.6, 3.1), (8.3, -4.9, 4.9), (9.6, 3.0, 3.0), (7.0, 13.6, -.6), (0, 16.4, -2.0)],
        [(0, -11.4, .2), (4.3, -10.6, 1.9), (8.3, -4.9, 3.9), (9.5, 3.0, 1.6), (6.9, 12.8, -2.0), (0, 15.4, -3.4)],
        [(0, -13.7, -.9), (4.2, -12.3, .6), (8.7, -5.4, 2.7), (9.3, 2.6, .0), (6.7, 11.6, -3.6), (0, 14.0, -5.0)],
        [(0, -14.2, -6.4), (3.0, -12.8, -6.0), (7.2, -5.8, -4.6), (8.6, 1.8, -5.0), (6.2, 8.8, -7.4), (0, 11.0, -8.6)],
        [(0, -12.4, -11.6), (2.2, -11.4, -11.4), (5.2, -5.6, -10.2), (6.8, .6, -9.8), (5.4, 6.4, -10.6), (0, 8.4, -11.2)],
        [(0, -8.6, -12.6), (1.6, -8.0, -12.4), (4.0, -4.6, -11.4), (5.4, .4, -10.8), (4.4, 5.0, -11.2), (0, 6.6, -11.6)]]
def helmet():
    c = np.array([0, J['head'][1] + .004, J['head'][2] + .052]); G = np.array(HEAD) * .0104; R, C_ = G.shape[:2]; V = [tuple(G[r, k]) for r in range(R) for k in range(C_)] + [(-G[r, k][0], G[r, k][1], G[r, k][2]) for r in range(R) for k in range(1, C_ - 1)]
    L = lambda r, k: r * C_ + k; M = lambda r, k: L(r, k) if k in (0, C_ - 1) else R * C_ + r * (C_ - 2) + k - 1; F, mt = [], []
    for r in range(R - 1):
        for k in range(C_ - 1):
            kind = 1 if r in (5, 6) and k < 2 else 2 if r in (2, 4) and k < 2 else 3 if r == 3 and k < 2 else 0
            F.append((L(r, k), L(r + 1, k), L(r + 1, k + 1), L(r, k + 1))); mt.append(kind); F.append((M(r, k), M(r, k + 1), M(r + 1, k + 1), M(r + 1, k))); mt.append(kind)
    F.append(tuple([L(0, k) for k in range(C_)] + [M(0, k) for k in range(C_ - 2, 0, -1)])); mt.append(0)
    me = bpy.data.meshes.new('helmet'); me.from_pydata(V, [], F); o = obj(me, 'helmet'); [me.materials.append(mat_slot(n)) for n in ('plate', 'plate2', 'dark', 'glow')]; me.polygons.foreach_set('material_index', mt); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for s in (-1, 1):       # two bars break the slit up, and there are slots to breathe through
        keep(place(box(s * .0465, -.1165, .031, .0075, .022, .036, 'plate2', .002, 2, (0, s * .16, s * .50)), c), 'head')
        for i in range(3): keep(place(box(s * (.040 + i * .0135), -.105 + i * .0165, -.052 + i * .004, .0055, .012, .030, 'dark', .001, 1, (.10, s * .10, s * .92)), c), 'head')
        keep(place(cyl(s * .101, .014, .022, .026, .016, 'x', 'plate2', 24, bevel=.004), c), 'head'); keep(place(cyl(s * .108, .014, .022, .015, .012, 'x', 'trim', 20, bevel=.002), c), 'head')
        keep(tube([c + (s * .050, -.098, -.098), c + (s * .092, -.070, -.115), c + (s * .100, .010, -.105), c + (s * .070, .080, -.090)], .0095, 'rubber', 10), 'head')
    round_(o, .0032, 2, 14); place(o, c); keep(o, 'head')
    for i, (y_, z_) in enumerate(((-.040, .085), (-.012, .095), (.016, .100))): keep(place(box(-.0905 + i * .001, y_, z_ - .012, .018, .020, .012, 'plate2', .003, 2, (0, .42, 0)), c), 'head')
    keep(place(prism([(-.075, .118), (.02, .150), (.135, .120), (.165, .060), (.14, .056), (.10, .098), (.02, .126), (-.06, .102)], 'x', -.0075, .0075, 'plate2', .004, 2), c), 'head')
def blade():
    e, w = J['fore.R'], J['hand.R']; d = w - e; L = np.linalg.norm(d); o, u, v, n = frame(e, d, (-.62, .25, .75)); M = np.stack([n, v, u], 1); B4 = Matrix([[*M[i], o[i]] for i in range(3)] + [[0, 0, 0, 1]])
    def put(p): p.data.transform(B4); p.data.update(); return keep(p, 'fore.R')
    put(prism([(.045, .02), (.082, .01), (.096, .05), (.096, L - .06), (.082, L - .01), (.045, L - .02)], 'z', -.021, .021, 'plate', .006, 2)); put(prism([(.060, .05), (.102, .06), (.102, L - .08), (.060, L - .06)], 'z', -.013, .013, 'plate2', .004, 2)); put(cyl(.080, .065, 0, .015, .054, 'z', 'trim', 20, bevel=.002)); put(cyl(.080, L - .075, 0, .012, .052, 'z', 'trim', 20, bevel=.002))
    put(prism([(.070, .06), (.108, .07), (.116, L * .8), (.112, L + .24), (.090, L + .46), (.056, L + .60), (.068, L + .34), (.074, L + .05)], 'z', -.0048, .0048, 'steel', .0032, 2)); put(prism([(.1000, .10), (.1130, .10), (.1215, L * .8), (.1175, L + .24), (.0955, L + .465), (.0565, L + .614), (.0545, L + .586), (.0830, L + .450), (.1040, L + .235), (.1080, L * .8)], 'z', -.0060, .0060, 'hot', 0))
def suit(hides=()):
    gone = np.zeros(len(VS), bool); gone[13380:] = True; hd = W23[:, IX['head']] + W23[:, IX['jaw']]; gone |= hd > .62; gone[hides] = True; f = FB[~gone[FB].any(1)]; me = bpy.data.meshes.new('suit'); ids, inv = np.unique(f, return_inverse=True); me.from_pydata(VS[ids].tolist(), [], inv.reshape(-1, 4).tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); fu = h.FUV[(h.F < 13380).all(1)][~gone[FB].any(1)]; me.uv_layers.new(name='UVMap').data.foreach_set('uv', h.UV[fu].astype(np.float32).ravel()); return keep(setmat(obj(me, 'suit'), 'suit'), None)
def everything(): hid = boots(); suit(hid); torso(); arm(); leg(); helmet(); blade(); return PARTS_
C = dict(plate=(.028, .034, .038, .55, .40), plate2=(.052, .060, .064, .55, .44), trim=(.20, .11, .055, 1, .38), suit=(.016, .017, .018, 0, .74), steel=(.30, .32, .34, 1, .25), dark=(.004, .004, .004, 0, .85), boot=(.018, .019, .020, .05, .62), rubber=(.012, .012, .012, 0, .7))
def plain():
    for m in bpy.data.materials:
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); k = m.name.split('.')[0]
        if k in C: b.inputs['Base Color'].default_value = (*C[k][:3], 1); b.inputs['Metallic'].default_value = C[k][3]; b.inputs['Roughness'].default_value = C[k][4]
        elif k in ('glow', 'hot'): b.inputs['Emission Color'].default_value = (1, .13, .012, 1); b.inputs['Emission Strength'].default_value = 7
def lights():
    for at, e, s, col in (((-3, -3, 3.4), 260, 1.4, (1, .93, .84)), ((3.2, 2.4, 2.6), 420, 1.2, (.55, .75, 1)), ((-2.4, 3, 1.2), 160, 1.2, (.6, .8, 1))): l = link(bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA'))); l.data.energy = e; l.data.size = s; l.data.color = col; l.location = at; l.rotation_euler = (Vector((0, 0, 1.1)) - l.location).to_track_quat('-Z', 'Y').to_euler()
if __name__ == '__main__':
    from preview import shoot, world; reset(); PARTS_.clear(); t0 = time.time(); everything(); print('built', round(time.time() - t0, 1), 's', 'all triangles', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o, _ in PARTS_), 'parts', len(PARTS_)); plain(); world('garage' if os.path.exists('/home/user/work/art/hdr/garage.hdr') else 'lythwood_room', strength=.25); lights(); S = '/home/user/work/shots/'; what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('all', 'front'): shoot(S + 'ck_f.jpg', (1.3, -4.6, 1.35), (0, 0, .90), 27, (620, 960), 14)
    if what in ('all', 'back'): shoot(S + 'ck_b.jpg', (-1.9, 4.3, 1.5), (0, 0, .90), 27, (620, 960), 14)
    if what in ('all', 'head'): shoot(S + 'ck_h.jpg', (.62, -1.5, 1.72), (0, -.02, 1.52), 30, (760, 960), 14)

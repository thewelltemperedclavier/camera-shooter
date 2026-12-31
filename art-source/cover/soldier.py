# The soldier's gear: plate carrier, pouches, helmet, headset, night-vision goggles, scarf, belt. Metres, on the body's resting torso.
from operator_ import *
from mathutils.bvhtree import BVHTree
tree = lambda V, F: BVHTree.FromPolygons(np.asarray(V).tolist(), [tuple(int(i) for i in f) for f in F])
def tris(o): m = o.data; return np.array([v.co for v in m.vertices]), [tuple(p.vertices) for p in m.polygons]
def slice_(o, axis, lo, hi, n):       # more corners along one way, so a part can be bent
    bm = bmesh.new(); bm.from_mesh(o.data); no = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]
    for i in range(1, n): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=[c * (lo + (hi - lo) * i / n) for c in no], plane_no=no)
    bm.to_mesh(o.data); bm.free(); return o
def warp(o, fn):
    V = np.array([v.co for v in o.data.vertices]); o.data.vertices.foreach_set('co', np.asarray(fn(V), float).ravel()); o.data.update(); return o
def ribbon(pts, out, width, thick, mat='web', n=60, bevel=.001, name='strap', wav=0.):      # a flat strap along a path; out: which way its face looks at each point
    pts = np.array(pts, float); out = np.array(out, float); k = np.linspace(0, len(pts) - 1, n)
    from scipy.interpolate import CubicSpline
    s = CubicSpline(np.arange(len(pts)), pts); q = CubicSpline(np.arange(len(pts)), out); P = s(k); T = s(k, 1); T /= np.linalg.norm(T, axis=1)[:, None]; N = q(k); N -= T * (N * T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; S = np.cross(T, N); V = []; F = []
    sec = [(-.5, 0), (-.5, .7), (-.42, 1), (0, 1.08), (.42, 1), (.5, .7), (.5, 0)]; m = len(sec)
    for i in range(n): V += [P[i] + S[i] * a * width + N[i] * b * thick for a, b in sec]
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)] + [tuple(range(m)), tuple(range((n - 1) * m, n * m))]; o = mesh_np(np.array(V), F, name, mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return smooth(o, 45)
CURVE = 3.0     # how strongly plates bend round the chest: y += x*x*CURVE/2
def onchest(o, z0, y0, lean=.0):       # a part made flat (x across, z up, y = 0 the body side, -y out) is bent and put on the chest
    return warp(o, lambda V: np.stack([V[:, 0], V[:, 1] + V[:, 0] ** 2 * CURVE / 2 + y0 + (V[:, 2]) * lean, V[:, 2] + z0], 1))
def plate(w, hgt, cutx, cutz, t, mat='cordura', r=.012):
    a, b = w / 2, hgt / 2; pts = [(-a, -b + .02), (-a + .02, -b), (a - .02, -b), (a, -b + .02), (a, b - cutz), (a - cutx, b), (-a + cutx, b), (-a, b - cutz)]
    o = prism(pts, 'y', -t, 0, mat, r, 4); slice_(o, 'x', -a, a, 14); return o
def molle(w, z, y, n, mat='web', h_=.025):       # one row of webbing with its stitches: it stands off a little between them
    o = box(0, y - .0012, z, w, .0024, h_, mat, .0006, 1); slice_(o, 'x', -w / 2, w / 2, n * 6); s = w / n
    return warp(o, lambda V: np.stack([V[:, 0], V[:, 1] - .0016 * np.sin(np.pi * ((V[:, 0] + w / 2) / s % 1)) ** .7, V[:, 2]], 1))
def pouch(x, z, y, w, hgt, d, mat='cordura', flap=False, mag=True, tab=True):
    out = []; o = box(x, y - d / 2, z, w, d, hgt, mat, .008, 3); slice_(o, 'z', z - hgt / 2, z + hgt / 2, 8); bulge = lambda V: np.stack([V[:, 0], np.where(V[:, 1] < y - d * .6, V[:, 1] - .004 * np.cos(np.clip((V[:, 2] - z) / hgt, -.5, .5) * np.pi), V[:, 1]), V[:, 2]], 1); out.append(warp(o, bulge))
    for k in (-.25, .0, .25): out.append(warp(molle(w * .98, z + k * hgt * .95 - .01, y - d - .003, 2, h_=.02), lambda V: V + [x, 0, 0]))
    if mag:
        out.append(box(x, y - d / 2 - .001, z + hgt / 2 + .016, w * .82, d * .66, .06, 'poly', .004, 3)); out += [box(x + s * w * .2, y - d / 2 - .0175, z + hgt / 2 + .018, .004, .002, .05, 'poly', .0008, 1) for s in (-1, 0, 1)]
        out.append(tube([(x - w * .47, y - d / 2, z + hgt * .36), (x - w * .3, y - d * .75, z + hgt * .5 + .012), (x, y - d - .001, z + hgt / 2 + .03), (x + w * .3, y - d * .75, z + hgt * .5 + .012), (x + w * .47, y - d / 2, z + hgt * .36)], .0022, 'bungee', 8))
        if tab: out.append(box(x, y - d - .003, z + hgt / 2 + .022, .017, .003, .04, 'web', .001, 1, (.12, 0, 0)))
    if flap:
        f = box(x, y - d / 2 - .002, z + hgt / 2 - .012, w * 1.05, d * 1.12, .05, mat, .006, 3); out.append(f); out.append(box(x, y - d - .006, z + hgt / 2 - .03, .022, .004, .05, 'web', .001, 1)); out.append(box(x, y - d - .009, z + hgt / 2 - .05, .026, .007, .016, 'poly', .002, 2))
    return out
def buckle(x, y, z, s=1., rot=None): return [box(x, y, z, .03 * s, .009 * s, .034 * s, 'poly', .003, 2, rot), box(x, y - .003 * s, z + .004 * s, .016 * s, .008 * s, .016 * s, 'poly', .002, 2, rot)]
def carrier():
    out = []; y0 = -.163; lean = -.05; zc = 1.275
    out.append(onchest(plate(.268, .325, .062, .085, .034), zc, y0, lean))
    out += [onchest(molle(w, z, -.0345, n), zc, y0, lean) for w, z, n in ((.17, .118, 5), (.21, .080, 6), (.25, .042, 7), (.25, .004, 7))]
    out.append(onchest(box(0, -.0355, .083, .1, .003, .05, 'velcro', .001, 1), zc, y0, lean))                      # the patch field, left empty
    for x in (-.082, 0, .082): out += [onchest(o, zc - .085, y0 - .036, lean) for o in pouch(x, 0, 0, .078, .128, .032)]
    out += [onchest(o, zc + .062, y0 - .036, lean) for o in pouch(.052, 0, 0, .11, .07, .02, flap=False, mag=False)]        # a flat admin pouch
    out.append(onchest(box(-.075, -.044, .075, .034, .014, .062, 'poly', .004, 3), zc, y0, lean)); out.append(onchest(cyl(-.075, -.053, .088, .009, .012, 'y', 'rubber', 20, bevel=.002), zc, y0, lean)); out += [onchest(cyl(-.075 + dx, -.052, .062, .003, .006, 'y', 'rubber', 10), zc, y0, lean) for dx in (-.008, .008)]        # push-to-talk box
    for s in (-1, 1):                                                                                                # shoulder straps with pads, buckles
        pth = [(s * .092, -.186, 1.405), (s * .098, -.158, 1.46), (s * .104, -.108, 1.515), (s * .106, -.05, 1.557), (s * .106, .012, 1.562), (s * .102, .066, 1.523), (s * .1, .104, 1.46), (s * .098, .122, 1.38)]; o_ = [(0, -1, .3), (0, -1, .5), (0, -.7, .8), (0, -.15, 1), (0, .25, 1), (0, .8, .7), (0, 1, .25), (0, 1, 0)]
        out.append(ribbon(pth, o_, .064, .014, 'cordura', 70)); out.append(ribbon([np.array(p) + np.array(n) / np.linalg.norm(n) * .0145 for p, n in zip(pth, o_)], o_, .026, .003, 'web', 70)); out += buckle(s * .096, -.178, 1.452, 1., (-.35, 0, 0))
        out.append(tube([(s * .118, -.17, 1.44), (s * .13, -.12, 1.508), (s * .128, -.05, 1.562), (s * .118, .03, 1.566), (s * .11, .1, 1.5)], .0035, 'rubber', 10))
    return out
def band(z, hgt, rx, ry, cy, a0, a1, thick, mat, n=60, wob=0., name='band'):       # part of a ring round the body
    A = np.linspace(a0, a1, n); pts = [(math.sin(a) * rx, cy - math.cos(a) * ry, z) for a in A]; out = [(math.sin(a) / rx, -math.cos(a) / ry, 0) for a in A]; return ribbon(pts, out, hgt, thick, mat, n, name=name)
def torso():
    out = []; rx, ry, cy = .186, .142, -.03
    for s in (-1, 1):       # the wide side bands
        a0, a1 = (.85, 2.6) if s > 0 else (-2.6, -.85); out.append(band(1.185, .15, rx, ry, cy, a0, a1, .012, 'cordura', 50))
        for z in (1.235, 1.197, 1.159, 1.125): out.append(band(z, .025, rx + .0125, ry + .0125, cy, a0, a1, .0024, 'web', 50))
    # radio on the soldier's left side with its antenna, a small pouch on the right
    a = 1.62; c = np.array([math.sin(a) * (rx + .03), cy - math.cos(a) * (ry + .03), 1.2]); T = a - math.pi / 2; g = [box(0, 0, 0, .062, .042, .15, 'cordura', .008, 3), box(0, 0, .09, .054, .034, .06, 'poly', .005, 3), cyl(-.014, 0, .125, .009, .022, 'z', 'poly', 20, bevel=.002), cyl(.012, 0, .13, .008, .03, 'z', 'poly', 16, bevel=.002), molle(.06, .02, -.022, 2), molle(.06, -.03, -.022, 2)]
    out += [place(o, c, (0, 0, math.pi / 2 * .9)) for o in g]; b = c + np.array([.0, .012, .145]); out.append(tube([b, b + [.012, .012, .1], b + [.035, .02, .24], b + [.075, .025, .40]], .0042, 'rubber', 12))
    g = pouch(0, 0, .02, .1, .11, .045, flap=True, mag=False); out += [place(o, (-rx - .012, cy + .02, 1.18), (0, 0, -math.pi / 2)) for o in g]
    return out
def belt():
    out = [band(1.005, .05, .176, .137, -.035, -math.pi, math.pi, .007, 'cordura', 120), band(1.005, .038, .183, .144, -.035, -math.pi, math.pi, .003, 'web', 120)]; out += buckle(0, -.187, 1.005, 1.3)
    out += [place(o, (.155, -.12, .985), (0, 0, .95)) for o in pouch(0, 0, .01, .075, .1, .034)]; out += [place(o, (-.15, -.125, .985), (0, 0, -.9)) for o in pouch(0, 0, .01, .09, .1, .05, flap=True, mag=False)]; return out
HC = np.array([0, -.058, 1.700]); HR = np.array([.112, .136, .152])        # the helmet: middle and half sizes
def shell_at(th, ph, grow=0.):       # th: round the head from the front (0) to the left (+), ph: down from the crown
    n = 2.25; sx, cx = math.sin(th), math.cos(th); sp, cp = math.sin(ph), math.cos(ph); f = lambda v, e: math.copysign(abs(v) ** e, v); e = 2 / n
    p = np.array([f(sp, e) * f(sx, e), -f(sp, e) * f(cx, e), f(cp, e)]); return HC + p * (HR + grow)
def brim(th):       # how low the helmet reaches: brow, high over the ears, low at the back
    a = abs(th); k = np.interp(a, [0, .35, .62, .95, 1.25, 1.75, 2.05, 2.4, math.pi], [1.752, 1.752, 1.748, 1.772, 1.782, 1.778, 1.715, 1.672, 1.664]); return k
def down(th, z, grow=0.):
    lo, hi = 0., math.pi * .75
    for _ in range(30):
        m = (lo + hi) / 2
        if shell_at(th, m, grow)[2] > z: lo = m
        else: hi = m
    return lo
def shell(grow, thick, mat, z_up=None, a=(-math.pi, math.pi), nu=96, nv=26, name='shell', inset=0.):      # a piece of the helmet's skin between the crown and the brim
    V = []; F = []; ths = np.linspace(a[0], a[1], nu + 1)
    for th in ths:
        p1 = down(th, brim(th) + inset, grow); p0 = .0 if z_up is None else down(th, z_up, grow)
        for j in range(nv + 1): V.append(shell_at(th, p0 + (p1 - p0) * j / nv, grow))
    F = [(i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1) for i in range(nu) for j in range(nv)]; o = mesh_np(np.array(V), F, name, mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = thick; m.offset = 1; m.use_rim = True; apply_mods(o); return smooth(o, 40)
def patch(th0, th1, z0, z1, grow, mat, thick=.0016, n=16):       # cloth stuck on the shell
    V = []; F = []
    for i in range(n + 1):
        th = th0 + (th1 - th0) * i / n; pa, pb = down(th, z1, grow), down(th, z0, grow)
        for j in range(n + 1): V.append(shell_at(th, pa + (pb - pa) * j / n, grow))
    F = [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(n) for j in range(n)]; o = mesh_np(np.array(V), F, 'patch', mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = thick; m.offset = 1; apply_mods(o); return smooth(o, 40)
def helmet():
    out = [shell(0, .006, 'helmet')]; ths = np.linspace(-math.pi, math.pi, 121)[:-1]; edge = [shell_at(t, down(t, brim(t), .003), .003) for t in ths]; e = tube([*edge, edge[0]], .0042, 'rubber', 10, res=2); out.append(e)
    out += [patch(-.55, .55, 1.80, 1.842, .0062, 'velcro'), patch(math.pi - .75, math.pi + .75, 1.70, 1.80, .0062, 'velcro')] + [patch(s * a, s * b, 1.80, 1.835, .0062, 'velcro') for s in (-1, 1) for a, b in ((.95, 1.75),)]
    for s in (-1, 1):       # side rails with their slots
        r = patch(s * 1.02, s * 2.02, 1.782, 1.80, .006, 'poly', .007); out.append(r); out += [patch(s * (1.1 + k * .15), s * (1.17 + k * .15), 1.786, 1.796, .013, 'dark', .001, 4) for k in range(6)]
        p = shell_at(s * .95, down(s * .95, 1.79, .008), .008); out.append(cyl(*p, .0055, .006, 'x', 'steel', 16, bevel=.001))
    p = shell_at(0, down(0, 1.785, .006), .006); out.append(box(0, p[1] - .002, 1.786, .046, .009, .044, 'poly', .004, 3, (-.12, 0, 0))); out.append(box(0, p[1] - .009, 1.786, .03, .01, .03, 'metal', .003, 2, (-.12, 0, 0)))
    out += [cyl(s * .016, p[1] - .0065, 1.802, .003, .004, 'y', 'steel', 12) for s in (-1, 1)]
    q = shell_at(math.pi, down(math.pi, 1.755, .006), .006); out.append(box(0, q[1] + .013, 1.755, .085, .03, .06, 'cordura', .008, 3)); out.append(box(0, q[1] + .03, 1.755, .05, .004, .02, 'web', .001, 1))        # battery box at the back
    q = shell_at(math.pi - .75, down(math.pi - .75, 1.825, .008), .008); out.append(box(*q, .026, .05, .02, 'poly', .005, 3, (.3, 0, .6)))                         # marker light
    for s in (-1, 1): out.append(ribbon([(s * .1, -.075, 1.775), (s * .088, -.09, 1.70), (s * .066, -.108, 1.635), (s * .034, -.145, 1.592), (0, -.158, 1.586)], [(s, -.2, 0), (s, -.3, 0), (s, -.4, -.4), (s * .4, -.5, -1), (0, -.4, -1)], .018, .002, 'web', 40)); out.append(ribbon([(s * .1, .0, 1.775), (s * .09, -.03, 1.69), (s * .070, -.098, 1.63)], [(s, 0, 0), (s, 0, 0), (s, -.3, -.2)], .016, .002, 'web', 30))
    return out
def headset():
    out = []
    for s in (-1, 1):
        c = np.array([s * .094, -.045, 1.712]); pr = [(0, .026), (.004, .034), (.012, .037), (.018, .0375), (.02, .034), (.022, .0345), (.034, .033), (.041, .028), (.044, .018), (.045, 0)]; cup = lathe([(a, r) for a, r in pr], (0, 0, 0), 'x', 'poly', 40)
        if s < 0: V = np.array([v.co for v in cup.data.vertices]) * [-1, 1, 1]; cup.data.vertices.foreach_set('co', V.ravel()); cup.data.flip_normals()
        out.append(warp(cup, lambda V: np.stack([V[:, 0], V[:, 1] * .92, V[:, 2] * 1.16], 1) + c)); out.append(box(c[0] + s * .043, c[1], c[2] + .004, .004, .03, .036, 'metal', .003, 2)); out.append(cyl(c[0] + s * .02, c[1] - .036, c[2] + .014, .006, .012, 'y', 'rubber', 16, bevel=.002))
        out.append(tube([(c[0] + s * .012, c[1] + .005, c[2] + .035), (c[0] + s * .014, c[1] + .004, c[2] + .06), (c[0] + s * .012, c[1] - .004, c[2] + .08)], .004, 'steel', 8))
    out.append(tube([(.112, -.078, 1.692), (.108, -.12, 1.668), (.085, -.165, 1.640), (.045, -.196, 1.628)], .0024, 'rubber', 8)); out.append(place(lathe([(-.016, 0), (-.015, .006), (-.004, .0085), (.006, .0085), (.014, .005), (.015, 0)], (0, 0, 0), 'x', 'foam', 20), (.036, -.199, 1.627), (0, 0, .35)))       # microphone
    out.append(tube([(-.112, -.02, 1.690), (-.118, .0, 1.65), (-.105, .03, 1.60), (-.1, .06, 1.55)], .0028, 'rubber', 8)); return out
def goggles():
    out = []; prof = [(-.036, 0), (-.036, .0155), (-.034, .0175), (-.018, .0178), (-.017, .0160), (-.012, .0160), (-.011, .0205), (.004, .0212), (.005, .0195), (.008, .0195), (.009, .0225), (.030, .0232), (.0335, .0225), (.0335, .0185), (.0225, .0172)]
    for x, ang in ((-.029, -.03), (.029, .03), (-.071, -.50), (.071, .50)):
        R = (0, 0, ang); y = -.232 if abs(x) < .05 else -.218; z = 1.712; g = [lathe([(-a, r) for a, r in prof], (0, 0, 0), 'y', 'tubes', 48), lathe([(-.0225, .0172), (-.0238, .012), (-.0245, .006), (-.0248, 0)], (0, 0, 0), 'y', 'lens', 48)]
        g += [box(math.cos(k * math.pi / 8) * .0212, .0035, math.sin(k * math.pi / 8) * .0212, .0022, .012, .0022, 'tubes', .0005, 1, (0, -k * math.pi / 8, 0)) for k in range(16)]; out += [place(o, (x, y, z), R) for o in g]
    out.append(warp(slice_(box(0, 0, 1.739, .170, .034, .016, 'tubes', .005, 3), 'x', -.085, .085, 16), lambda V: V + np.stack([V[:, 0] * 0, -.232 + 3.2 * V[:, 0] ** 2, -1.1 * V[:, 0] ** 2], 1)))           # the bridge over the four tubes
    out += [box(0, -.226, 1.756, .034, .03, .02, 'metal', .004, 3), box(0, -.222, 1.775, .022, .018, .036, 'metal', .003, 2, (.25, 0, 0)), cyl(0, -.226, 1.765, .007, .04, 'x', 'steel', 20, bevel=.001), box(0, -.207, 1.79, .024, .022, .018, 'metal', .003, 2, (-.15, 0, 0))]
    out += [cyl(s * .052, -.222, 1.753, .0065, .012, 'z', 'poly', 18, bevel=.001) for s in (-1, 1)]; out.append(tube([(.03, -.215, 1.757), (.05, -.19, 1.79), (.075, -.15, 1.815), (.085, -.06, 1.838), (.05, .05, 1.81), (.02, .085, 1.77)], .0022, 'rubber', 8)); return out
def mask():      # a knitted cover over head and neck: the head's outline seen from outside, smoothed, a little thicker
    from scipy.ndimage import gaussian_filter, median_filter
    F, _ = h.faces(); T = tree(h.V, F); nu, nv = 144, 84; A = np.linspace(-math.pi, math.pi, nu + 1)[:-1]; Zs = np.linspace(1.515, 1.819, nv); R = np.zeros((nv, nu)); yc = np.interp(Zs, [1.5, 1.57, 1.62, 1.70, 1.83], [-.028, -.040, -.066, -.066, -.066])
    for i, z in enumerate(Zs):
        for j, an in enumerate(A):
            d = Vector((math.sin(an), -math.cos(an), 0)); p = T.ray_cast(Vector((0, yc[i], z)) + d * .24, -d, .24); R[i, j] = .24 - p[3] if p[0] is not None else (R[i - 1, j] if i else .07)
    R = np.minimum(R, .118); R = median_filter(np.concatenate([R[:, -8:], R, R[:, :8]], 1), (9, 7), mode='nearest')[:, 8:-8]; R = gaussian_filter(R, (2.6, 2.2), mode=('nearest', 'wrap')) + .0055; V = [(math.sin(an) * R[i, j], yc[i] - math.cos(an) * R[i, j], Zs[i]) for i in range(nv) for j, an in enumerate(A)]
    F = [(i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j) for i in range(nv - 1) for j in range(nu)] + [tuple((nv - 1) * nu + j for j in range(nu))]; return mesh_np(np.array(V), F, 'mask', 'knit')
def scarf(seed=4):      # a cloth wound round the neck: a ring with slanting folds
    rng = np.random.default_rng(seed); nu, nv = 260, 46; A = np.linspace(-math.pi, math.pi, nu + 1)[:-1]; V = []
    Z = np.zeros((nu, nv + 1))
    for k in range(26): a0, z0, sl, w, amp = rng.uniform(-math.pi, math.pi), rng.uniform(-.1, 1.1), rng.uniform(-.28, .28), rng.uniform(.045, .10), rng.uniform(.35, 1.); ln = rng.uniform(.5, 1.6); d = (A[:, None] - a0 + math.pi) % (2 * math.pi) - math.pi; v = np.linspace(0, 1, nv + 1)[None]; Z = np.maximum(Z, amp * np.exp(-((v - z0 - sl * d) / w) ** 2) * np.exp(-(d / ln) ** 4))
    for i, a in enumerate(A):
        for j in range(nv + 1):
            v = j / nv; f = max(0., math.cos(a)); z = 1.485 + .105 * v - .035 * f * (1 - v) + .012 * math.cos(a); r = np.interp(v, [0, .12, .5, .85, 1], [.080, .1, .098, .083, .066]); V.append((math.sin(a) * (r * 1.02 + .017 * Z[i, j]), -.028 - .012 * v - math.cos(a) * (r * 1.06 + .017 * Z[i, j] + .012 * f), z))
    F = [(i * (nv + 1) + j, ((i + 1) % nu) * (nv + 1) + j, ((i + 1) % nu) * (nv + 1) + j + 1, i * (nv + 1) + j + 1) for i in range(nu) for j in range(nv)]; return mesh_np(np.array(V), F, 'scarf', 'scarf')
PAINT = dict(tpr=(.018, .018, .019, 0, .5), patch=(.05, .05, .05, 0, .7), strap=(.03, .03, .03, 0, .8), glove=(.05, .048, .042, 0, .85), cordura=(.085, .082, .062, 0, .9), web=(.075, .072, .054, 0, .85), poly=(.018, .018, .018, 0, .45), bungee=(.02, .02, .02, 0, .8), velcro=(.06, .058, .045, 0, 1), rubber=(.012, .012, .012, 0, .7), helmet=(.095, .09, .068, 0, .75), metal=(.03, .031, .033, .8, .42), steel=(.3, .3, .3, 1, .35), dark=(.004, .004, .004, 0, .6), foam=(.012, .012, .012, 0, 1), tubes=(.022, .022, .021, .2, .5), lens=(.01, .02, .02, .1, .08), knit=(.040, .038, .034, 0, .95), scarf=(.10, .085, .058, 0, .95))
def paint_simple():
    COL.update(PAINT)
    for m in bpy.data.materials:
        c = COL.get(m.name.split('.')[0]); b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
        if c and b and not b.inputs['Base Color'].links: b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Metallic'].default_value = c[3]; b.inputs['Roughness'].default_value = c[4]
        if m.name.startswith('lens'): b.inputs['Emission Color'].default_value = (.35, 1, .95, 1); b.inputs['Emission Strength'].default_value = 2.5
def materials():        # cloth, webbing, plastic and paint with dirt in the folds and wear on the edges
    from breachwall import N
    for m in [m for m in bpy.data.materials if m.name.split('.')[0] in PAINT or m.name.split('.')[0] == 'cloth']:
        k = m.name.split('.')[0]
        if m.node_tree and any(b.inputs['Base Color'].links for b in m.node_tree.nodes if b.type == 'BSDF_PRINCIPLED'): continue
        c = PAINT.get(k, (.07, .07, .06, 0, .9)); g = N(k + '_'); co = g.n('TexCoord').outputs['Object']; ge = g.n('NewGeometry'); point = g.ramp(ge.outputs['Pointiness'], .44, .56); hi = g.ramp(ge.outputs['Pointiness'], .53, .62); lo = g.ramp(ge.outputs['Pointiness'], .49, .40); n1 = g.noise(7, 6, .6, co); n2 = g.noise(60, 5, .65, co); n3 = g.noise(900, 2, .5, co)
        if k in ('cloth', 'helmet'):       # broken green, brown and grey patches
            a, b, d, e = ((.085, .088, .062), (.115, .096, .064), (.042, .048, .036), (.024, .023, .019)); w = g.n('Mapping'); w.inputs['Scale'].default_value = (1, 1, 2.1); g.l(co, w.inputs[0]); w = w.outputs[0]; col = g.mix(g.ramp(g.noise(8.5, 3, .55, w, .8), .50, .515), a, b); col = g.mix(g.ramp(g.noise(10.5, 3, .55, w, 1.1), .56, .575), col, d); col = g.mix(g.ramp(g.noise(15, 3, .5, w, 1.3), .635, .65), col, e)
        else: col = c[:3]
        soft = k in ('cloth', 'helmet', 'cordura', 'web', 'scarf', 'velcro', 'knit', 'glove', 'strap', 'bungee', 'foam'); col = g.mix(g.math('MULTIPLY', g.ramp(n1, .35, .75), .45), col, (.10, .082, .055) if soft else (.05, .044, .034)); col = g.mix(g.math('MULTIPLY', lo, .7), col, (.012, .011, .009)); wear = g.math('MULTIPLY', hi, g.ramp(n2, .35, .65)); col = g.mix(g.math('MULTIPLY', wear, .55 if soft else .8), col, (.19, .165, .12) if soft else (.17, .16, .15))
        g.l(col, g.b.inputs['Base Color']); g.b.inputs['Metallic'].default_value = c[3]; g.l(g.ramp(n2, .2, .8, max(.05, c[4] - .12), min(1, c[4] + .1)), g.b.inputs['Roughness']); g.b.inputs['Specular IOR Level'].default_value = .25 if soft else .5
        if soft: g.b.inputs['Sheen Weight'].default_value = .35; g.b.inputs['Sheen Roughness'].default_value = .5; g.b.inputs['Sheen Tint'].default_value = (.6, .55, .45, 1)
        bm = g.bump(n3, .0007 if soft else .0002); bm = g.bump(g.noise(32, 5, .6, co, .6), .0016 if k in ('cloth', 'scarf') else .0012 if soft else .0004, 1., bm); g.l(bm, g.b.inputs['Normal'])
        if k == 'lens': g.b.inputs['Base Color'].links and g.t.links.remove(g.b.inputs['Base Color'].links[0]); g.b.inputs['Base Color'].default_value = (.01, .02, .02, 1); lw = g.n('LayerWeight'); lw.inputs['Blend'].default_value = .5; g.l(g.mix(g.ramp(lw.outputs['Facing'], .02, .42), (.75, 1., .97), (.06, .55, .52)), g.b.inputs['Emission Color']); g.b.inputs['Emission Strength'].default_value = 3.
        m.user_remap(g.m)
if __name__ == '__main__':
    reset(); only = len(sys.argv) > 1 and sys.argv[1] == 'head'; R, t = stance(); rifle(R, t); gl, wl, wr = hands(R, t); P = pose_body(R, t, wl, wr); lev = 1
    for w, c in (('shirt', (.075, .078, .062)), ('pants', (.07, .07, .062))): z = np.load(OUT + f'/op_{w}{lev}.npz'); o = add(w, z['V'], [tuple(f) for f in z['F']], color=c, rough=.92); m = o.modifiers.new('s', 'SUBSURF'); m.render_levels = 1
    carrier(); torso(); belt(); helmet(); headset(); goggles(); mask(); scarf(); paint_simple()
    world(strength=1.3); S = '/home/user/work/shots/'
    if only: shoot(S + 'so1.jpg', (.15, -2.2, 1.74), (0, -.06, 1.70), 13, (760, 900), 12); shoot(S + 'so2.jpg', (-1.6, -1.45, 1.80), (0, -.06, 1.70), 13, (760, 900), 12)
    else: shoot(S + 'so1.jpg', (.25, -3.2, 1.42), (0, 0, 1.36), 19.5, (760, 900), 10); shoot(S + 'so2.jpg', (-2.4, -2.1, 1.6), (0, -.05, 1.36), 19.5, (760, 900), 10)
